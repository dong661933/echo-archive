import type { RuneBase, RuneId, RuneSet, RuneSetId } from '../schema'

/* ============================================================
 * 种子符文：套组(2/4 件套)+ 基底原型。实例化时按掉落/打造赋予稀有度与随机词条(见 core/affix.ts)。
 * ============================================================ */

export const SEED_RUNE_SETS: Record<RuneSetId, RuneSet> = {
  'runeset.cinderheart': {
    id: 'runeset.cinderheart',
    name: '炽心',
    bonuses: [
      { pieces: 2, mods: [{ key: 'atkPct', value: 0.15 }], desc: '2 件：攻击 +15%' },
      { pieces: 4, mods: [{ key: 'critDmg', value: 0.25 }], desc: '4 件：暴击伤害 +25%' },
    ],
  },
  'runeset.tideflow': {
    id: 'runeset.tideflow',
    name: '潮汐',
    bonuses: [
      { pieces: 2, mods: [{ key: 'spd', value: 14 }], desc: '2 件：速度 +14' },
      { pieces: 4, mods: [{ key: 'spdPct', value: 0.12 }], desc: '4 件：速度 +12%' },
    ],
  },
  'runeset.bulwark': {
    id: 'runeset.bulwark',
    name: '磐垒',
    bonuses: [
      { pieces: 2, mods: [{ key: 'defPct', value: 0.16 }], desc: '2 件：防御 +16%' },
      { pieces: 4, mods: [{ key: 'hpPct', value: 0.15 }], desc: '4 件：生命 +15%' },
    ],
  },
  'runeset.solace': {
    id: 'runeset.solace',
    name: '慰藉',
    bonuses: [
      { pieces: 2, mods: [{ key: 'hpPct', value: 0.15 }], desc: '2 件：生命 +15%' },
      {
        pieces: 4,
        mods: [
          { key: 'hpPct', value: 0.12 },
          { key: 'defPct', value: 0.08 },
        ],
        desc: '4 件：生命 +12%、防御 +8%',
      },
    ],
  },
}

const SUB_COMMON: RuneBase['subStatPool'] = [
  'hp',
  'atk',
  'def',
  'spd',
  'hpPct',
  'atkPct',
  'defPct',
  'spdPct',
  'crit',
  'critDmg',
]

export const SEED_RUNE_BASES: Record<RuneId, RuneBase> = {
  'rune.cinderheart': {
    id: 'rune.cinderheart',
    name: '炽核',
    rarity: 'clear',
    setId: 'runeset.cinderheart',
    mainStatPool: ['atkPct', 'atk', 'critDmg'],
    subStatPool: SUB_COMMON,
    maxLevel: 18,
    glyph: '烬',
    hue: 18,
    effect: { desc: '暴击时附加少量灼烧', kind: 'onCrit' },
  },
  'rune.current': {
    id: 'rune.current',
    name: '潮纹',
    rarity: 'clear',
    setId: 'runeset.tideflow',
    mainStatPool: ['spd', 'spdPct'],
    subStatPool: SUB_COMMON,
    maxLevel: 18,
    glyph: '潮',
    hue: 202,
  },
  'rune.bulwark': {
    id: 'rune.bulwark',
    name: '磐石',
    rarity: 'clear',
    setId: 'runeset.bulwark',
    mainStatPool: ['defPct', 'def', 'hpPct'],
    subStatPool: SUB_COMMON,
    maxLevel: 18,
    glyph: '磐',
    hue: 34,
  },
  'rune.vital': {
    id: 'rune.vital',
    name: '生息',
    rarity: 'clear',
    setId: 'runeset.solace',
    mainStatPool: ['hpPct', 'hp'],
    subStatPool: SUB_COMMON,
    maxLevel: 18,
    glyph: '茵',
    hue: 132,
  },
  'rune.keen': {
    id: 'rune.keen',
    name: '锋砺',
    rarity: 'linger',
    mainStatPool: ['crit', 'critDmg'],
    subStatPool: SUB_COMMON,
    maxLevel: 18,
    glyph: '锋',
    hue: 0,
  },
  'rune.flux': {
    id: 'rune.flux',
    name: '流变',
    rarity: 'linger',
    mainStatPool: ['atkPct', 'defPct', 'hpPct'],
    subStatPool: SUB_COMMON,
    maxLevel: 18,
    glyph: '变',
    hue: 268,
  },
}

export const SEED_RUNE_BASE_IDS = Object.keys(SEED_RUNE_BASES)
