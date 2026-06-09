import type { EchoId, GachaPool, RarityId } from '../content/schema'
import { RARITY_IDS } from '../content/schema'
import { getEcho } from '../content'
import { RARITIES } from '../content/data/rarities'
import { pityBoost } from '../core/formulas'
import { weightedPick, type RNG } from '../core/rng'
import type { PoolProgress, SaveState } from '../state/types'
import { addCurrency, grantEcho, type Grant } from './reward'

/* ============================================================
 * 调谐(抽卡)：不重复——抽到即从该池移除(且排除已在图鉴中的残响)，故必为新归档；
 * 有保底(软+硬)；池子抽空 → 给回响碎片/音叉并标记可轮换。
 * ============================================================ */

export interface PullOutcome {
  kind: 'echo' | 'empty'
  echoId?: EchoId
  rarity?: RarityId
  emptyGrant?: Grant
  pity: number
}

function ensureProgress(draft: SaveState, poolId: string): PoolProgress {
  if (!draft.pools[poolId]) {
    draft.pools[poolId] = { obtained: [], pity: 0, totalPulls: 0, emptied: false }
  }
  return draft.pools[poolId]
}

function availableEntries(draft: SaveState, pool: GachaPool) {
  const prog = draft.pools[pool.id]
  return pool.entries.filter(
    (e) => !draft.codex[e.echoId]?.discovered && !prog.obtained.includes(e.echoId),
  )
}

const tier = (r: RarityId) => RARITIES[r].tier

function chooseRarity(
  rng: RNG,
  pool: GachaPool,
  availRarities: Set<RarityId>,
  pity: number,
  forced: boolean,
): RarityId {
  const floor = pool.pity.rarityFloor
  const floorTier = tier(floor)

  if (forced) {
    // 取可用中 >= floor 的最低稀有度；若无则取可用最高
    const atOrAbove = [...availRarities].filter((r) => tier(r) >= floorTier).sort((a, b) => tier(a) - tier(b))
    if (atOrAbove.length) return atOrAbove[0]
    return [...availRarities].sort((a, b) => tier(b) - tier(a))[0]
  }

  // 软保底：以 boost 概率直接给 floor 档
  const boost = pityBoost(pool.pity, pity - 1)
  if (boost > 0 && rng() < boost) {
    const atOrAbove = [...availRarities].filter((r) => tier(r) >= floorTier)
    if (atOrAbove.length) return atOrAbove.sort((a, b) => tier(a) - tier(b))[0]
  }

  // 按 rates 在可用稀有度间加权
  const candidates = RARITY_IDS.filter((r) => availRarities.has(r) && (pool.rates[r] ?? 0) > 0)
  if (!candidates.length) {
    return [...availRarities].sort((a, b) => tier(a) - tier(b))[0]
  }
  return weightedPick(rng, candidates, (r) => pool.rates[r] ?? 0)
}

export function pullOnce(draft: SaveState, pool: GachaPool, rng: RNG): PullOutcome {
  const prog = ensureProgress(draft, pool.id)
  const avail = availableEntries(draft, pool)

  if (avail.length === 0) {
    prog.emptied = true
    // 抽空补偿
    let emptyGrant: Grant = { type: 'nothing' }
    if (pool.emptyReward) {
      addCurrency(draft, pool.emptyReward.currency, pool.emptyReward.amount)
      emptyGrant = { type: 'currency', currency: pool.emptyReward.currency, amount: pool.emptyReward.amount }
    }
    return { kind: 'empty', emptyGrant, pity: prog.pity }
  }

  prog.totalPulls += 1
  prog.pity += 1
  const forced = prog.pity >= pool.pity.hard

  const availRarities = new Set<RarityId>(avail.map((e) => getEcho(e.echoId)?.rarity ?? 'linger'))
  const rarity = chooseRarity(rng, pool, availRarities, prog.pity, forced)

  // 命中 floor 及以上 → 重置保底计数
  if (tier(rarity) >= tier(pool.pity.rarityFloor)) prog.pity = 0

  // 该稀有度的候选
  let ofRarity = avail.filter((e) => getEcho(e.echoId)?.rarity === rarity)
  // rate-up 偏置
  if (pool.rateUp && pool.rateUp.length) {
    const up = ofRarity.filter((e) => pool.rateUp!.includes(e.echoId))
    if (up.length && rng() < 0.5) ofRarity = up
  }
  if (!ofRarity.length) ofRarity = avail

  const entry = weightedPick(rng, ofRarity, (e) => e.weight ?? 1)
  prog.obtained.push(entry.echoId)
  grantEcho(draft, entry.echoId)

  return { kind: 'echo', echoId: entry.echoId, rarity: getEcho(entry.echoId)?.rarity, pity: prog.pity }
}

export interface PullSession {
  outcomes: PullOutcome[]
  newCount: number
  bestRarity: RarityId | null
}

export function pull(draft: SaveState, pool: GachaPool, count: number, rng: RNG): PullSession {
  const outcomes: PullOutcome[] = []
  let best: RarityId | null = null
  let newCount = 0
  for (let i = 0; i < count; i++) {
    const o = pullOnce(draft, pool, rng)
    outcomes.push(o)
    if (o.kind === 'echo') {
      newCount++
      if (o.rarity && (!best || tier(o.rarity) > tier(best))) best = o.rarity
    }
  }
  draft.stats.pullsTotal += count
  return { outcomes, newCount, bestRarity: best }
}

/** 池子是否已抽空 */
export function isPoolEmpty(draft: SaveState, pool: GachaPool): boolean {
  if (!draft.pools[pool.id]) return false
  return availableEntriesCount(draft, pool) === 0
}

export function availableEntriesCount(draft: SaveState, pool: GachaPool): number {
  ensureProgress(draft, pool.id)
  return availableEntries(draft, pool).length
}

/** 一次性预览池子里剩余可获取的稀有度分布(UI 展示) */
export function poolRemaining(draft: SaveState, pool: GachaPool): Record<RarityId, number> {
  ensureProgress(draft, pool.id)
  const out = {} as Record<RarityId, number>
  for (const r of RARITY_IDS) out[r] = 0
  for (const e of availableEntries(draft, pool)) {
    const r = getEcho(e.echoId)?.rarity
    if (r) out[r] += 1
  }
  return out
}
