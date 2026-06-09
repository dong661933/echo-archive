import type { RarityId, StatMod, StatModKey } from '../content/schema'
import { RARITIES } from '../content/data/rarities'
import type { RNG } from './rng'
import { pick, randFloat } from './rng'

/* ============================================================
 * 词条数值统一模型：符文主/副词条、装备词条的数值由「词条键 × 稀有度 × 等级」决定。
 * 配平 = 改这张表。
 * ============================================================ */

// 各词条键在「tier 0、满级」时的基准数值；flat 为绝对值，Pct/crit/critDmg 为小数。
const STAT_BASE: Record<StatModKey, number> = {
  hp: 240,
  atk: 24,
  def: 18,
  spd: 9,
  hpPct: 0.14,
  atkPct: 0.14,
  defPct: 0.16,
  spdPct: 0.1,
  crit: 0.09,
  critDmg: 0.16,
}

// 主词条相对副词条更强
const MAIN_MULT = 2.4

export const STAT_LABEL: Record<StatModKey, string> = {
  hp: '生命',
  atk: '攻击',
  def: '防御',
  spd: '速度',
  hpPct: '生命%',
  atkPct: '攻击%',
  defPct: '防御%',
  spdPct: '速度%',
  crit: '暴击率',
  critDmg: '暴击伤害',
}

export const isPercentKey = (k: StatModKey): boolean =>
  k.endsWith('Pct') || k === 'crit' || k === 'critDmg'

function rarityScale(rarity: RarityId): number {
  return 1 + RARITIES[rarity].tier * 0.5
}

/** 词条数值：tier×稀有度×等级(0..maxLevel)×随机浮动 */
export function statModValue(
  key: StatModKey,
  rarity: RarityId,
  level: number,
  maxLevel: number,
  isMain: boolean,
  rng?: RNG,
): number {
  const base = STAT_BASE[key] * rarityScale(rarity) * (isMain ? MAIN_MULT : 1)
  const levelFactor = 0.35 + 0.65 * (maxLevel > 0 ? level / maxLevel : 1)
  const jitter = rng ? randFloat(rng, 0.88, 1.12) : 1
  const raw = base * levelFactor * jitter
  return isPercentKey(key) ? +raw.toFixed(3) : Math.round(raw)
}

export function rollStatMod(
  pool: StatModKey[],
  rarity: RarityId,
  level: number,
  maxLevel: number,
  isMain: boolean,
  rng: RNG,
  exclude: StatModKey[] = [],
): StatMod {
  const choices = pool.filter((k) => !exclude.includes(k))
  const key = pick(rng, choices.length ? choices : pool)
  return { key, value: statModValue(key, rarity, level, maxLevel, isMain, rng) }
}

export function formatStatMod(m: StatMod): string {
  const label = STAT_LABEL[m.key]
  if (isPercentKey(m.key)) return `${label} +${(m.value * 100).toFixed(1)}%`
  return `${label} +${m.value}`
}
