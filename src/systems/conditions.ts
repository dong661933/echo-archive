import type { Condition } from '../content/schema'
import { CONTENT } from '../content'
import type { SaveState } from '../state/types'
import { collectedSetCount, discoveredCount } from '../state/selectors'
import { gameDay } from '../state/util'

/* 条件 DSL 求值：成就/解锁/叙事/事件共用 */
export function evalCondition(save: SaveState, c: Condition): boolean {
  switch (c.kind) {
    case 'codexCount': {
      let n = 0
      for (const [id, e] of Object.entries(save.codex)) {
        if (!e.discovered) continue
        const echo = CONTENT.echoes[id]
        if (!echo) continue
        if (c.rarity && echo.rarity !== c.rarity) continue
        if (c.category && echo.category !== c.category) continue
        n++
      }
      return n >= c.gte
    }
    case 'ownEcho':
      return Object.values(save.echoes).some((o) => o.echoId === c.echoId)
    case 'echoLevel':
      return Object.values(save.echoes).some((o) => o.level >= c.gte)
    case 'echoAwaken':
      return Object.values(save.echoes).some((o) => o.awaken >= c.gte)
    case 'stageClear':
      return save.stages[c.stageId]?.cleared ?? false
    case 'chapterClear': {
      const ch = CONTENT.chapters.find((x) => x.id === c.chapter)
      if (!ch) return false
      return ch.stageIds.every((sid) => save.stages[sid]?.cleared)
    }
    case 'pulls':
      if (c.poolId) return (save.pools[c.poolId]?.totalPulls ?? 0) >= c.gte
      return save.stats.pullsTotal >= c.gte
    case 'battlesWon':
      return save.stats.battlesWon >= c.gte
    case 'setComplete': {
      const set = CONTENT.resonanceSets[c.setId]
      if (!set) return false
      return collectedSetCount(save, c.setId) >= set.members.length
    }
    case 'setCount': {
      let n = 0
      for (const set of Object.values(CONTENT.resonanceSets)) {
        if (collectedSetCount(save, set.id) >= set.members.length) n++
      }
      return n >= c.gte
    }
    case 'fusions':
      return save.stats.fusions >= c.gte
    case 'forgeLevels':
      return save.stats.forgeLevels >= c.gte
    case 'runesEquipped':
      return save.stats.runesEquipped >= c.gte
    case 'spend':
      return (save.stats.spend[c.currency] ?? 0) >= c.gte
    case 'prestige':
      return save.prestige.count >= c.gte
    case 'pvpWins':
      return save.stats.pvpWins >= c.gte
    case 'playDays':
      return gameDay(save.epochDay0) + 1 >= c.gte
    case 'flag':
      return Boolean(save.flags[c.flag])
    case 'all':
      return c.of.every((x) => evalCondition(save, x))
    case 'any':
      return c.of.some((x) => evalCondition(save, x))
    default:
      return false
  }
}

/** 估算条件完成进度 0..1(UI 进度条用) */
export function conditionProgress(save: SaveState, c: Condition): number {
  switch (c.kind) {
    case 'codexCount':
      return Math.min(1, discoveredCount(save) / c.gte)
    case 'battlesWon':
      return Math.min(1, save.stats.battlesWon / c.gte)
    case 'pulls':
      return Math.min(1, save.stats.pullsTotal / c.gte)
    case 'fusions':
      return Math.min(1, save.stats.fusions / c.gte)
    case 'forgeLevels':
      return Math.min(1, save.stats.forgeLevels / c.gte)
    default:
      return evalCondition(save, c) ? 1 : 0
  }
}
