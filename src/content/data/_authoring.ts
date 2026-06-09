import type {
  CategoryId,
  Echo,
  EchoVisual,
  RarityId,
  StatBlock,
  StatGrowth,
} from '../schema'
import { BASE_CRIT, BASE_CRIT_DMG } from '../schema'
import { RARITIES } from './rarities'
import { CATEGORIES } from './categories'
import { makeRng } from '../../core/rng'

/* ============================================================
 * 残响创作辅助：数值原型、成长、视觉。
 * 锚点残响(人工)与 Python 生成器(海量)遵循同一套规则，保证手感一致、可配平。
 * ============================================================ */

export type Role = 'striker' | 'guardian' | 'mystic' | 'mender' | 'skirmisher'

const REF: StatBlock = { hp: 820, atk: 62, def: 46, spd: 96, crit: BASE_CRIT, critDmg: BASE_CRIT_DMG }

const ROLE_MULT: Record<Role, { hp: number; atk: number; def: number; spd: number }> = {
  striker: { hp: 0.85, atk: 1.35, def: 0.85, spd: 1.15 },
  guardian: { hp: 1.42, atk: 0.8, def: 1.42, spd: 0.82 },
  mystic: { hp: 1.0, atk: 1.16, def: 0.95, spd: 1.05 },
  mender: { hp: 1.26, atk: 0.86, def: 1.04, spd: 0.98 },
  skirmisher: { hp: 0.9, atk: 1.12, def: 0.86, spd: 1.36 },
}

const GROWTH_FACTOR = { hp: 0.09, atk: 0.075, def: 0.072, spd: 0.02 }

export function makeStats(rarity: RarityId, role: Role): StatBlock {
  const m = ROLE_MULT[role]
  const mult = RARITIES[rarity].statMult
  return {
    hp: Math.round(REF.hp * m.hp * mult),
    atk: Math.round(REF.atk * m.atk * mult),
    def: Math.round(REF.def * m.def * mult),
    spd: Math.round(REF.spd * m.spd),
    crit: BASE_CRIT + RARITIES[rarity].tier * 0.005,
    critDmg: BASE_CRIT_DMG,
  }
}

export function makeGrowth(base: StatBlock): StatGrowth {
  return {
    hp: Math.round(base.hp * GROWTH_FACTOR.hp),
    atk: +(base.atk * GROWTH_FACTOR.atk).toFixed(1),
    def: +(base.def * GROWTH_FACTOR.def).toFixed(1),
    spd: +(base.spd * GROWTH_FACTOR.spd).toFixed(2),
  }
}

export function makeVisual(id: string, category: CategoryId): EchoVisual {
  const rng = makeRng(id)
  const cat = CATEGORIES[category]
  const hueJitter = Math.round((rng() - 0.5) * 36)
  const patterns = cat.patternBias
  const pattern = patterns[Math.floor(rng() * patterns.length)] as EchoVisual['pattern']
  const glyph = cat.glyphPool[Math.floor(rng() * cat.glyphPool.length)]
  return {
    hue: (cat.hue + hueJitter + 360) % 360,
    accent: (cat.hue + 40 + Math.round(rng() * 60)) % 360,
    pattern,
    glyph,
    seed: Math.floor(rng() * 1e9),
  }
}

/** 选择残响角色定位(由分类倾向，便于队伍配置直觉) */
export const CATEGORY_ROLE_BIAS: Record<CategoryId, Role[]> = {
  ember: ['striker', 'striker', 'mystic'],
  tide: ['mystic', 'skirmisher', 'mender'],
  verdure: ['mender', 'guardian', 'mystic'],
  terra: ['guardian', 'guardian', 'striker'],
  gale: ['skirmisher', 'skirmisher', 'striker'],
  aether: ['mystic', 'mystic', 'mender'],
  lumen: ['striker', 'mystic', 'mender'],
  umbra: ['skirmisher', 'striker', 'mystic'],
}

export interface DefineEchoArgs {
  id: string
  name: string
  category: CategoryId
  rarity: RarityId
  role: Role
  lore: string
  title?: string
  whisper?: string
  setId?: string
  origin?: string
  skills?: string[]
  tags?: string[]
  sources?: Echo['sources']
}

export function defineEcho(a: DefineEchoArgs): Echo {
  const base = makeStats(a.rarity, a.role)
  const rar = RARITIES[a.rarity]
  return {
    id: a.id,
    name: a.name,
    title: a.title,
    lore: a.lore,
    whisper: a.whisper,
    rarity: a.rarity,
    category: a.category,
    setId: a.setId,
    origin: a.origin,
    visual: makeVisual(a.id, a.category),
    base,
    growth: makeGrowth(base),
    skills: a.skills ?? [],
    slots: Math.min(4, 1 + rar.tier),
    maxLevel: rar.maxLevel,
    maxAwaken: rar.maxAwaken,
    salvage: { currency: 'shard', amount: rar.salvageShards },
    tags: a.tags ?? [],
    sources: a.sources ?? ['gacha', 'drop'],
  }
}
