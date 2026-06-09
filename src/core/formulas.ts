import type { RarityId, StatBlock } from '../content/schema'
import { RARITIES } from '../content/data/rarities'

/* ============================================================
 * 全局可配置公式：成长曲线、强化消耗、觉醒、抽卡保底、战力评分。
 * 配平 = 改这里的常数(或内容数据)，不改各系统代码。
 * ============================================================ */

export const TUNING = {
  // 锻造(升级)
  forgeBaseCinder: 14,
  forgeLevelFactor: 4.2,
  forgeQuadFactor: 0.7,
  forgeRarityStep: 0.4,
  // 突破(每 10 级)需要碎片
  breakthroughEvery: 10,
  breakthroughShardBase: 18,
  // 觉醒
  awakenAstraBase: 6,
  awakenShardBase: 24,
  // 体力(馆灯)
  staminaMax: 120,
  staminaRegenSec: 300, // 每 5 分钟回 1
  // 战力权重
  power: { hp: 0.11, atk: 1, def: 0.62, spd: 1.5, crit: 220, critDmg: 90 },
}

/** 升 1 级(curLevel → curLevel+1)消耗的余烬 */
export function levelUpCinder(curLevel: number, rarity: RarityId): number {
  const tier = RARITIES[rarity].tier
  const base =
    TUNING.forgeBaseCinder +
    curLevel * TUNING.forgeLevelFactor +
    curLevel * curLevel * TUNING.forgeQuadFactor
  return Math.round(base * (1 + tier * TUNING.forgeRarityStep))
}

/** 累计从 1 级升到 targetLevel 的总余烬 */
export function cumulativeCinder(targetLevel: number, rarity: RarityId): number {
  let sum = 0
  for (let l = 1; l < targetLevel; l++) sum += levelUpCinder(l, rarity)
  return sum
}

/** 是否为突破级(每 10 级一道坎，需碎片) */
export function isBreakthroughLevel(level: number): boolean {
  return level > 0 && level % TUNING.breakthroughEvery === 0
}

export function breakthroughShards(level: number, rarity: RarityId): number {
  const tier = RARITIES[rarity].tier
  return Math.round(
    TUNING.breakthroughShardBase * (level / TUNING.breakthroughEvery) * (1 + tier * 0.5),
  )
}

/** 觉醒(curStar → curStar+1)消耗 */
export function awakenCost(curStar: number, rarity: RarityId): { astra: number; shard: number } {
  const tier = RARITIES[rarity].tier
  return {
    astra: Math.round(TUNING.awakenAstraBase * (curStar + 1) * (1 + tier * 0.6)),
    shard: Math.round(TUNING.awakenShardBase * (curStar + 1) * (1 + tier * 0.3)),
  }
}

/** 觉醒带来的全数值百分比加成(每星 +x%) */
export function awakenStatBonus(star: number): number {
  return star * 0.08
}

/** 觉醒解锁技能的星级阈值 */
export const AWAKEN_SKILL_STARS = [2, 4]

/** 等级带来的成长：base + growth*(level-1) */
export function statAtLevel(base: number, growth: number, level: number): number {
  return base + growth * (level - 1)
}

/* ---- 抽卡保底 ---- */
export interface PityState {
  /** 距上次最高保底稀有度的抽数 */
  sinceFloor: number
  /** 总抽数 */
  total: number
}

/**
 * 软保底：到达 soft 后，每抽提升获得保底稀有度的概率，直到 hard 必出。
 * 返回本抽是否强制保底命中。
 */
export function pityForce(pity: { soft?: number; hard: number }, sinceFloor: number): boolean {
  return sinceFloor + 1 >= pity.hard
}

export function pityBoost(pity: { soft?: number; hard: number }, sinceFloor: number): number {
  const soft = pity.soft ?? pity.hard
  const cur = sinceFloor + 1
  if (cur < soft) return 0
  // 软保底区间线性拉升到 1
  const span = Math.max(1, pity.hard - soft)
  return Math.min(1, (cur - soft + 1) / span)
}

/* ---- 战力评分 ---- */
export function powerScore(s: StatBlock): number {
  const w = TUNING.power
  return Math.round(
    s.hp * w.hp +
      s.atk * w.atk +
      s.def * w.def +
      s.spd * w.spd +
      s.crit * w.crit +
      (s.critDmg - 1.5) * w.critDmg,
  )
}

/** 体力随时间恢复 */
export function regenStamina(current: number, lastUpdate: number, now: number): number {
  if (current >= TUNING.staminaMax) return current
  const elapsed = Math.max(0, (now - lastUpdate) / 1000)
  const gained = Math.floor(elapsed / TUNING.staminaRegenSec)
  return Math.min(TUNING.staminaMax, current + gained)
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}
