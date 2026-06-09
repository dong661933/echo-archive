import { getEcho } from '../content'
import { awakenCost } from '../core/formulas'
import type { SaveState } from '../state/types'
import { canAfford, spendCurrency } from './reward'
import { levelCap } from './forge'

/* ============================================================
 * 觉醒(升星)：消耗星砂 + 碎片；要求当前等级已达本阶上限。
 * 觉醒提升数值并解锁更高等级上限。
 * ============================================================ */

export interface AwakenResult {
  ok: boolean
  newStar?: number
  reason?: string
  spent?: { astra: number; shard: number }
}

export function canAwaken(draft: SaveState, uid: string): { ok: boolean; reason?: string } {
  const owned = draft.echoes[uid]
  if (!owned) return { ok: false, reason: '残响不存在' }
  const echo = getEcho(owned.echoId)
  if (!echo) return { ok: false, reason: '数据缺失' }
  if (owned.awaken >= echo.maxAwaken) return { ok: false, reason: '已达觉醒上限' }
  if (owned.level < levelCap(echo, owned.awaken)) return { ok: false, reason: '需先将等级练满至本阶上限' }
  const cost = awakenCost(owned.awaken, echo.rarity)
  if (!canAfford(draft, 'astra', cost.astra)) return { ok: false, reason: '觉醒星砂不足' }
  if (!canAfford(draft, 'shard', cost.shard)) return { ok: false, reason: '回响碎片不足' }
  return { ok: true }
}

export function awakenEcho(draft: SaveState, uid: string): AwakenResult {
  const check = canAwaken(draft, uid)
  if (!check.ok) return { ok: false, reason: check.reason }
  const owned = draft.echoes[uid]
  const echo = getEcho(owned.echoId)!
  const cost = awakenCost(owned.awaken, echo.rarity)
  spendCurrency(draft, 'astra', cost.astra)
  spendCurrency(draft, 'shard', cost.shard)
  owned.awaken += 1
  draft.stats.awakenings += 1
  return { ok: true, newStar: owned.awaken, spent: cost }
}
