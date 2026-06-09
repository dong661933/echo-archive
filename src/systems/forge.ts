import { getEcho } from '../content'
import {
  breakthroughShards,
  isBreakthroughLevel,
  levelUpCinder,
} from '../core/formulas'
import type { Echo } from '../content/schema'
import type { SaveState } from '../state/types'
import { canAfford, spendCurrency } from './reward'

/* ============================================================
 * 锻造：消耗余烬升级残响等级；每 10 级一道突破坎，额外耗碎片。
 * 等级上限由觉醒阶决定(锻造↔觉醒互相牵引)。
 * ============================================================ */

export function levelCap(echo: Echo, awaken: number): number {
  const base = 20
  if (awaken >= echo.maxAwaken) return echo.maxLevel
  const step = Math.ceil((echo.maxLevel - base) / Math.max(1, echo.maxAwaken))
  return Math.min(echo.maxLevel, base + step * awaken)
}

export interface ForgeStep {
  cinder: number
  shard: number
}

/** 升 1 级所需(到 nextLevel) */
export function stepCost(echo: Echo, curLevel: number): ForgeStep {
  const cinder = levelUpCinder(curLevel, echo.rarity)
  const shard = isBreakthroughLevel(curLevel + 1) ? breakthroughShards(curLevel + 1, echo.rarity) : 0
  return { cinder, shard }
}

export interface ForgeResult {
  ok: boolean
  levelsGained: number
  spentCinder: number
  spentShard: number
  reason?: string
}

/** 升级残响。toLevel 不填则升一级；填则尽量升到该级(受上限/资源限制) */
export function levelUpEcho(draft: SaveState, uid: string, toLevel?: number): ForgeResult {
  const owned = draft.echoes[uid]
  if (!owned) return { ok: false, levelsGained: 0, spentCinder: 0, spentShard: 0, reason: '残响不存在' }
  const echo = getEcho(owned.echoId)
  if (!echo) return { ok: false, levelsGained: 0, spentCinder: 0, spentShard: 0, reason: '残响数据缺失' }

  const cap = levelCap(echo, owned.awaken)
  const target = Math.min(toLevel ?? owned.level + 1, cap)
  if (owned.level >= cap) {
    return {
      ok: false,
      levelsGained: 0,
      spentCinder: 0,
      spentShard: 0,
      reason: owned.level >= echo.maxLevel ? '已达等级上限' : '需先觉醒以提升等级上限',
    }
  }

  let gained = 0
  let spentCinder = 0
  let spentShard = 0
  while (owned.level < target) {
    const cost = stepCost(echo, owned.level)
    if (!canAfford(draft, 'cinder', cost.cinder) || (cost.shard > 0 && !canAfford(draft, 'shard', cost.shard))) {
      break
    }
    spendCurrency(draft, 'cinder', cost.cinder)
    if (cost.shard > 0) spendCurrency(draft, 'shard', cost.shard)
    owned.level += 1
    spentCinder += cost.cinder
    spentShard += cost.shard
    gained += 1
  }
  draft.stats.forgeLevels += gained
  return {
    ok: gained > 0,
    levelsGained: gained,
    spentCinder,
    spentShard,
    reason: gained === 0 ? '余烬/碎片不足' : undefined,
  }
}

/** 预览：当前资源最多能升到几级 */
export function maxAffordableLevel(draft: SaveState, uid: string): number {
  const owned = draft.echoes[uid]
  if (!owned) return 0
  const echo = getEcho(owned.echoId)
  if (!echo) return 0
  const cap = levelCap(echo, owned.awaken)
  let cinder = draft.currencies.cinder
  let shard = draft.currencies.shard
  let lvl = owned.level
  while (lvl < cap) {
    const cost = stepCost(echo, lvl)
    if (cinder < cost.cinder || shard < cost.shard) break
    cinder -= cost.cinder
    shard -= cost.shard
    lvl += 1
  }
  return lvl
}
