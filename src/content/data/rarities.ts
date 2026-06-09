import type { RarityId, RarityMeta } from '../schema'
import { RARITY_IDS } from '../schema'

/* ============================================================
 * 六阶稀有度。名字取「响」之渐强：微响→…→绝响(不可复现的最后一响)。
 * ============================================================ */
export const RARITIES: Record<RarityId, RarityMeta> = {
  faint: {
    id: 'faint',
    name: '微响',
    tier: 0,
    hue: 220,
    color: '#8a93a6',
    statMult: 1,
    gachaWeight: 0, // 微响不进卡池(仅探索/掉落)，抽卡最低为余响
    salvageShards: 2,
    maxAwaken: 3,
    maxLevel: 40,
  },
  linger: {
    id: 'linger',
    name: '余响',
    tier: 1,
    hue: 150,
    color: '#7fb89a',
    statMult: 1.35,
    gachaWeight: 0.6,
    salvageShards: 5,
    maxAwaken: 4,
    maxLevel: 50,
  },
  clear: {
    id: 'clear',
    name: '清响',
    tier: 2,
    hue: 210,
    color: '#6f9bd6',
    statMult: 1.85,
    gachaWeight: 0.27,
    salvageShards: 12,
    maxAwaken: 5,
    maxLevel: 60,
  },
  resonant: {
    id: 'resonant',
    name: '共响',
    tier: 3,
    hue: 276,
    color: '#b08ad8',
    statMult: 2.55,
    gachaWeight: 0.1,
    salvageShards: 30,
    maxAwaken: 6,
    maxLevel: 70,
  },
  sounding: {
    id: 'sounding',
    name: '鸣响',
    tier: 4,
    hue: 44,
    color: '#e0b25c',
    statMult: 3.5,
    gachaWeight: 0.026,
    salvageShards: 80,
    maxAwaken: 6,
    maxLevel: 80,
  },
  last: {
    id: 'last',
    name: '绝响',
    tier: 5,
    hue: 172,
    color: '#6fe3d0',
    statMult: 4.8,
    gachaWeight: 0.004,
    salvageShards: 200,
    maxAwaken: 6,
    maxLevel: 90,
  },
}

export const RARITY_LIST: RarityMeta[] = RARITY_IDS.map((id) => RARITIES[id])

export const rarityTier = (id: RarityId): number => RARITIES[id].tier
export const rarityByTier = (tier: number): RarityMeta =>
  RARITY_LIST.find((r) => r.tier === tier) ?? RARITIES.faint
