import type { RarityId, RuneId } from '../content/schema'
import { RARITIES } from '../content/data/rarities'
import { CONTENT, getRuneBase } from '../content'
import { rollStatMod } from '../core/affix'
import { pick, type RNG } from '../core/rng'
import type { OwnedRune } from '../state/types'
import { uid } from '../state/util'

/* 符文实例化：掉落/打造时按基底 + 稀有度滚出主/副词条 */

export function runeMaxLevel(rarity: RarityId): number {
  return (RARITIES[rarity].tier + 1) * 3
}

export function initialSubCount(rarity: RarityId): number {
  return Math.min(4, Math.max(1, RARITIES[rarity].tier))
}

export function createRuneInstance(opts: {
  baseId?: RuneId
  rarity: RarityId
  rng: RNG
}): OwnedRune {
  const baseId = opts.baseId ?? pick(opts.rng, Object.keys(CONTENT.runeBases))
  const base = getRuneBase(baseId)
  const rarity = opts.rarity
  const maxLevel = runeMaxLevel(rarity)
  const pool = base?.mainStatPool ?? ['atkPct', 'hpPct', 'defPct']
  const subPool = base?.subStatPool ?? ['hp', 'atk', 'def', 'spd', 'crit', 'critDmg']

  const mainStat = rollStatMod(pool, rarity, 0, maxLevel, true, opts.rng)
  const subStats = []
  const exclude = [mainStat.key]
  const subN = initialSubCount(rarity)
  for (let i = 0; i < subN; i++) {
    const s = rollStatMod(subPool, rarity, 0, maxLevel, false, opts.rng, exclude)
    exclude.push(s.key)
    subStats.push(s)
  }
  return {
    uid: uid('r'),
    baseId,
    rarity,
    level: 0,
    mainStat,
    subStats,
    equippedTo: null,
    locked: false,
  }
}
