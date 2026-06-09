import { PERK_BY_ID, prestigeGain } from '../core/prestige'
import { discoveredCount } from '../state/selectors'
import type { SaveState } from '../state/types'

/* ============================================================
 * 轮回系统(写存档)：购买 perk、执行轮回(重置部分进度换永久加成)。
 * 收藏(图鉴)、符文、成就、perk 永久保留；残响等级/觉醒、关卡进度、部分货币重置。
 * ============================================================ */

export function buyPerk(draft: SaveState, perkId: string): boolean {
  const def = PERK_BY_ID[perkId]
  if (!def) return false
  const cur = draft.prestige.perks[perkId] ?? 0
  if (cur >= def.maxLevel) return false
  const cost = def.cost(cur)
  if (draft.prestige.points < cost) return false
  draft.prestige.points -= cost
  draft.prestige.perks[perkId] = cur + 1
  return true
}

export function prestigePreview(draft: SaveState): number {
  return prestigeGain({
    codexCount: discoveredCount(draft),
    chapterProgress: draft.chapterProgress,
    battlesWon: draft.stats.battlesWon,
  })
}

export function performPrestige(draft: SaveState): number {
  const gain = prestigePreview(draft)
  if (gain <= 0) return 0

  // 重置残响成长(保留收藏)
  for (const o of Object.values(draft.echoes)) {
    o.level = 1
    o.awaken = 0
    o.runes = o.runes.map(() => null)
    o.equipment = o.equipment.map(() => null)
  }
  // 卸下所有符文(保留符文本体)
  for (const r of Object.values(draft.runes)) r.equippedTo = null

  // 关卡进度重置(图鉴/成就/共鸣保留)
  draft.stages = {}
  draft.chapterProgress = 0

  // 货币重置为基线
  draft.currencies = { cinder: 500, shard: 0, tuning: 10, runedust: 0, catalyst: 0, astra: 0 }
  draft.stamina = 120
  draft.staminaUpdatedAt = Date.now()

  draft.prestige.count += 1
  draft.prestige.points += gain
  return gain
}
