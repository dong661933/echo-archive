import type { Condition } from '../content/schema'
import { CONTENT } from '../content'
import { globalRng, type RNG } from '../core/rng'
import type { SaveState } from '../state/types'
import { collectedSetCount } from '../state/selectors'
import { midnight, now } from '../state/util'
import { evalCondition } from './conditions'
import { applyReward, type Grant } from './reward'

/* ============================================================
 * 进度结算：成就、每日/每周任务、共鸣层级、叙事解锁。
 * ============================================================ */

/** 检测并解锁达成的成就(不自动领奖) */
export function syncAchievements(draft: SaveState): string[] {
  const newly: string[] = []
  for (const ach of Object.values(CONTENT.achievements)) {
    const st = draft.achievements[ach.id]
    if (st?.unlocked) continue
    if (evalCondition(draft, ach.condition)) {
      draft.achievements[ach.id] = { unlocked: true, claimed: false, at: now() }
      newly.push(ach.id)
    }
  }
  return newly
}

export function claimAchievement(draft: SaveState, id: string, rng: RNG = globalRng): Grant[] {
  const ach = CONTENT.achievements[id]
  const st = draft.achievements[id]
  if (!ach || !st?.unlocked || st.claimed) return []
  st.claimed = true
  return ach.reward.map((r) => applyReward(draft, r, rng))
}

/** 同步共鸣套组层级 + 自动解锁剧情碎片 */
export function syncResonance(draft: SaveState): string[] {
  const fragments: string[] = []
  for (const set of Object.values(CONTENT.resonanceSets)) {
    const collected = collectedSetCount(draft, set.id)
    let reached = 0
    for (const t of set.tiers) {
      if (collected >= t.need) {
        reached++
        if (t.fragmentId && !draft.narrativeSeen.includes(t.fragmentId)) {
          draft.narrativeSeen.push(t.fragmentId)
          fragments.push(t.fragmentId)
        }
      }
    }
    const cur = draft.resonance[set.id]?.tier ?? 0
    if (!draft.resonance[set.id]) draft.resonance[set.id] = { tier: reached, claimed: [] }
    else if (reached > cur) draft.resonance[set.id].tier = reached
  }
  return fragments
}

/** 自动揭开符合条件的主线/叙事碎片 */
export function syncNarrative(draft: SaveState): string[] {
  const opened: string[] = []
  for (const frag of Object.values(CONTENT.narrative)) {
    if (frag.thread !== 'main' && frag.thread !== 'lore') continue
    if (draft.narrativeSeen.includes(frag.id)) continue
    if (frag.unlock && !evalCondition(draft, frag.unlock)) continue
    if (!frag.unlock) continue // 无条件的由剧情节点显式触发
    draft.narrativeSeen.push(frag.id)
    opened.push(frag.id)
  }
  return opened
}

// ---- 每日 / 每周 ----
export function refreshDailyWeekly(draft: SaveState): void {
  const t = now()
  if (t >= draft.tasks.dailyResetAt) {
    draft.tasks.daily = {}
    draft.tasks.dailyClaimed = []
    draft.tasks.dailyResetAt = midnight(t) + 86_400_000
  }
  if (t >= draft.tasks.weeklyResetAt) {
    draft.tasks.weekly = {}
    draft.tasks.weeklyClaimed = []
    draft.tasks.activity = 0
    draft.tasks.activityClaimed = []
    draft.tasks.weeklyResetAt = midnight(t) + 7 * 86_400_000
  }
}

/** 推进任务计数(按条件类型) */
export function bumpTasks(draft: SaveState, kind: Condition['kind'], amount = 1): void {
  for (const task of CONTENT.tasks) {
    if (task.condition.kind !== kind) continue
    const bucket = task.period === 'daily' ? draft.tasks.daily : draft.tasks.weekly
    const target = 'gte' in task.condition ? task.condition.gte : 1
    bucket[task.id] = Math.min(target, (bucket[task.id] ?? 0) + amount)
  }
}

export function taskProgress(draft: SaveState, taskId: string): number {
  const task = CONTENT.tasks.find((t) => t.id === taskId)
  if (!task) return 0
  const bucket = task.period === 'daily' ? draft.tasks.daily : draft.tasks.weekly
  return bucket[taskId] ?? 0
}

export function claimTask(draft: SaveState, taskId: string, rng: RNG = globalRng): Grant[] {
  const task = CONTENT.tasks.find((t) => t.id === taskId)
  if (!task) return []
  const claimed = task.period === 'daily' ? draft.tasks.dailyClaimed : draft.tasks.weeklyClaimed
  if (claimed.includes(taskId)) return []
  const target = 'gte' in task.condition ? task.condition.gte : 1
  const bucket = task.period === 'daily' ? draft.tasks.daily : draft.tasks.weekly
  if ((bucket[taskId] ?? 0) < target) return []
  claimed.push(taskId)
  draft.tasks.activity += task.points
  return task.reward.map((r) => applyReward(draft, r, rng))
}

/** 一次性同步全部被动进度(成就/共鸣/叙事/日常重置) */
export function syncProgress(draft: SaveState): { achievements: string[]; fragments: string[]; narrative: string[] } {
  refreshDailyWeekly(draft)
  const achievements = syncAchievements(draft)
  const fragments = syncResonance(draft)
  const narrative = syncNarrative(draft)
  return { achievements, fragments, narrative }
}
