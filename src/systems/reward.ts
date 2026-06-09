import type { CurrencyId, EchoFilter, EchoId, RarityId, Reward } from '../content/schema'
import { CONTENT, getEcho } from '../content'
import { RARITIES } from '../content/data/rarities'
import { pick, rollAmount, type RNG } from '../core/rng'
import type { OwnedRune, SaveState } from '../state/types'
import { makeOwnedEcho } from '../state/newGame'
import { now } from '../state/util'
import { createRuneInstance } from './runeFactory'

/* ============================================================
 * 奖励/经济管线：把抽象 Reward 落成具体发放，处理重复残响转碎片、符文实例化。
 * 所有产出/消耗都经此，便于经济建模与统计。
 * ============================================================ */

export type Grant =
  | { type: 'currency'; currency: CurrencyId; amount: number }
  | { type: 'echo'; echoId: EchoId; isNew: boolean; shards?: number; astra?: number }
  | { type: 'rune'; rune: OwnedRune }
  | { type: 'nothing' }

export function addCurrency(draft: SaveState, currency: CurrencyId, amount: number): void {
  if (amount <= 0) return
  draft.currencies[currency] = (draft.currencies[currency] ?? 0) + amount
  draft.stats.earned[currency] = (draft.stats.earned[currency] ?? 0) + amount
}

export function canAfford(draft: SaveState, currency: CurrencyId, amount: number): boolean {
  return (draft.currencies[currency] ?? 0) >= amount
}

export function spendCurrency(draft: SaveState, currency: CurrencyId, amount: number): boolean {
  if (!canAfford(draft, currency, amount)) return false
  draft.currencies[currency] -= amount
  draft.stats.spend[currency] = (draft.stats.spend[currency] ?? 0) + amount
  return true
}

/** 归档一件残响。已拥有→转碎片(及高稀有少量星砂)；新获得→进图鉴+建实例。 */
export function grantEcho(draft: SaveState, echoId: EchoId): Grant {
  const echo = getEcho(echoId)
  if (!echo) return { type: 'nothing' }
  const codex = draft.codex[echoId]
  const tier = RARITIES[echo.rarity].tier

  if (codex?.discovered) {
    codex.count += 1
    const shards = echo.salvage.amount
    addCurrency(draft, echo.salvage.currency, shards)
    let astra = 0
    if (tier >= 4) {
      astra = Math.max(1, Math.round(shards / 12))
      addCurrency(draft, 'astra', astra)
    }
    return { type: 'echo', echoId, isNew: false, shards, astra }
  }

  draft.codex[echoId] = { discovered: true, count: 1, firstSeen: now() }
  const inst = makeOwnedEcho(echoId)
  draft.echoes[inst.uid] = inst
  draft.stats.echoesObtained += 1
  return { type: 'echo', echoId, isNew: true }
}

function matchFilter(echoId: EchoId, filter: EchoFilter): boolean {
  const e = getEcho(echoId)
  if (!e) return false
  if (filter.rarity) {
    const rs = Array.isArray(filter.rarity) ? filter.rarity : [filter.rarity]
    if (!rs.includes(e.rarity)) return false
  }
  if (filter.category) {
    const cs = Array.isArray(filter.category) ? filter.category : [filter.category]
    if (!cs.includes(e.category)) return false
  }
  if (filter.tag && !e.tags.includes(filter.tag)) return false
  if (filter.setId && e.setId !== filter.setId) return false
  return true
}

export function pickEchoByFilter(filter: EchoFilter, rng: RNG): EchoId | null {
  const matches = Object.keys(CONTENT.echoes).filter((id) => matchFilter(id, filter))
  if (!matches.length) return null
  return pick(rng, matches)
}

export function grantRune(
  draft: SaveState,
  opts: { baseId?: string; rarity: RarityId },
  rng: RNG,
): Grant {
  const rune = createRuneInstance({ baseId: opts.baseId, rarity: opts.rarity, rng })
  draft.runes[rune.uid] = rune
  return { type: 'rune', rune }
}

/** 落实单条奖励(dropMult 缩放货币产出) */
export function applyReward(draft: SaveState, reward: Reward, rng: RNG, dropMult = 1): Grant {
  switch (reward.type) {
    case 'currency': {
      const amt = Math.round(rollAmount(rng, reward.amount) * dropMult)
      addCurrency(draft, reward.currency, amt)
      return { type: 'currency', currency: reward.currency, amount: amt }
    }
    case 'echo':
      return grantEcho(draft, reward.echoId)
    case 'echo-random': {
      const id = pickEchoByFilter(reward.filter, rng)
      return id ? grantEcho(draft, id) : { type: 'nothing' }
    }
    case 'rune':
      return grantRune(draft, { baseId: reward.baseId, rarity: reward.rarity ?? 'linger' }, rng)
    case 'rune-random':
      return grantRune(draft, { rarity: reward.rarity ?? 'linger' }, rng)
    case 'nothing':
    default:
      return { type: 'nothing' }
  }
}

/** 抽取并落实一张掉落表 */
export function rollDropTable(draft: SaveState, tableId: string, rng: RNG, dropMult = 1): Grant[] {
  const table = CONTENT.dropTables[tableId]
  if (!table) return []
  const grants: Grant[] = []

  if (table.guaranteed) {
    for (const r of table.guaranteed) grants.push(applyReward(draft, r, rng, dropMult))
  }

  const rolls = rollAmount(rng, table.rolls)
  const weighted = table.entries.filter((e) => e.chance === undefined)
  const independent = table.entries.filter((e) => e.chance !== undefined)

  // 独立概率条目
  for (const e of independent) {
    if (rng() < (e.chance ?? 0)) grants.push(applyReward(draft, e.reward, rng, dropMult))
  }
  // 加权抽取
  const totalW = weighted.reduce((s, e) => s + e.weight, 0)
  for (let i = 0; i < rolls && totalW > 0; i++) {
    let r = rng() * totalW
    for (const e of weighted) {
      r -= e.weight
      if (r < 0) {
        grants.push(applyReward(draft, e.reward, rng, dropMult))
        break
      }
    }
  }
  return grants.filter((g) => g.type !== 'nothing')
}

/** 把若干 Grant 聚合成简明摘要(UI 结算用) */
export function summarizeGrants(grants: Grant[]): {
  currencies: Partial<Record<CurrencyId, number>>
  echoes: { echoId: EchoId; isNew: boolean }[]
  runes: number
  shards: number
} {
  const currencies: Partial<Record<CurrencyId, number>> = {}
  const echoes: { echoId: EchoId; isNew: boolean }[] = []
  let runes = 0
  let shards = 0
  for (const g of grants) {
    if (g.type === 'currency') currencies[g.currency] = (currencies[g.currency] ?? 0) + g.amount
    else if (g.type === 'echo') {
      echoes.push({ echoId: g.echoId, isNew: g.isNew })
      if (g.shards) shards += g.shards
    } else if (g.type === 'rune') runes += 1
  }
  return { currencies, echoes, runes, shards }
}
