import type { StatMod } from '../content/schema'

/* ============================================================
 * 轮回 / Prestige：重置部分进度换永久加成。perk 目录数据驱动。
 * ============================================================ */

export interface PerkDef {
  id: string
  name: string
  desc: string
  maxLevel: number
  cost: (level: number) => number // 升到下一级所需轮回点
  /** 每级提供的词条(乘以等级) */
  mod?: (level: number) => StatMod
  /** 非数值类加成(经济等)：每级数值 */
  econ?: { kind: 'dropBoost' | 'cinderBoost' | 'shardBoost'; per: number }
}

export const PRESTIGE_PERKS: PerkDef[] = [
  {
    id: 'might',
    name: '不灭之念',
    desc: '全队攻击 +2% / 级',
    maxLevel: 10,
    cost: (l) => 1 + l,
    mod: (l) => ({ key: 'atkPct', value: 0.02 * l }),
  },
  {
    id: 'vitality',
    name: '长明之火',
    desc: '全队生命 +2% / 级',
    maxLevel: 10,
    cost: (l) => 1 + l,
    mod: (l) => ({ key: 'hpPct', value: 0.02 * l }),
  },
  {
    id: 'aegis',
    name: '守夜之墙',
    desc: '全队防御 +2.5% / 级',
    maxLevel: 8,
    cost: (l) => 1 + l,
    mod: (l) => ({ key: 'defPct', value: 0.025 * l }),
  },
  {
    id: 'swiftness',
    name: '潮汐之速',
    desc: '全队速度 +1.5% / 级',
    maxLevel: 6,
    cost: (l) => 2 + l,
    mod: (l) => ({ key: 'spdPct', value: 0.015 * l }),
  },
  {
    id: 'fortune',
    name: '拾遗之运',
    desc: '掉落产出 +3% / 级',
    maxLevel: 10,
    cost: (l) => 1 + l,
    econ: { kind: 'dropBoost', per: 0.03 },
  },
  {
    id: 'embertide',
    name: '余烬丰盈',
    desc: '余烬产出 +4% / 级',
    maxLevel: 8,
    cost: (l) => 1 + l,
    econ: { kind: 'cinderBoost', per: 0.04 },
  },
]

export const PERK_BY_ID: Record<string, PerkDef> = PRESTIGE_PERKS.reduce(
  (acc, p) => {
    acc[p.id] = p
    return acc
  },
  {} as Record<string, PerkDef>,
)

/** 由 perk 等级算出数值词条加成 */
export function perkStatMods(perks: Record<string, number>): StatMod[] {
  const mods: StatMod[] = []
  for (const p of PRESTIGE_PERKS) {
    const lvl = perks[p.id] ?? 0
    if (lvl > 0 && p.mod) mods.push(p.mod(lvl))
  }
  return mods
}

export function perkEconBoosts(perks: Record<string, number>): {
  dropBoost: number
  cinderBoost: number
  shardBoost: number
} {
  const out = { dropBoost: 0, cinderBoost: 0, shardBoost: 0 }
  for (const p of PRESTIGE_PERKS) {
    const lvl = perks[p.id] ?? 0
    if (lvl > 0 && p.econ) out[p.econ.kind] += p.econ.per * lvl
  }
  return out
}

/** 触发轮回可得的点数(基于当前进度的某种度量) */
export function prestigeGain(metric: { codexCount: number; chapterProgress: number; battlesWon: number }): number {
  return Math.floor(
    metric.codexCount / 25 + metric.chapterProgress * 2 + metric.battlesWon / 50,
  )
}
