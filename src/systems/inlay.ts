import type { RarityId } from '../content/schema'
import { RARITIES } from '../content/data/rarities'
import { isPercentKey, rollStatMod, statModValue } from '../core/affix'
import { makeRng, type RNG } from '../core/rng'
import type { SaveState } from '../state/types'
import { canAfford, grantRune, spendCurrency, type Grant } from './reward'
import { runeMaxLevel } from './runeFactory'

/* ============================================================
 * 镶嵌：把符文嵌入残响插槽、升级、打造、分解。
 * ============================================================ */

export function runeUpgradeCost(level: number, rarity: RarityId): number {
  const tier = RARITIES[rarity].tier
  return Math.round(18 * (level + 1) * (1 + tier * 0.6))
}

export function runeCraftCost(rarity: RarityId): { shard: number; runedust: number } {
  const tier = RARITIES[rarity].tier
  return { shard: 10 + tier * 18, runedust: 30 + tier * 40 }
}

export function equipRune(draft: SaveState, echoUid: string, slot: number, runeUid: string): boolean {
  const echo = draft.echoes[echoUid]
  const rune = draft.runes[runeUid]
  if (!echo || !rune) return false
  if (slot < 0 || slot >= echo.runes.length) return false

  // 若该符文已镶在别处，先卸下
  if (rune.equippedTo && rune.equippedTo !== echoUid) {
    const prev = draft.echoes[rune.equippedTo]
    if (prev) {
      const idx = prev.runes.indexOf(runeUid)
      if (idx >= 0) prev.runes[idx] = null
    }
  }
  // 该槽原有符文卸下
  const existing = echo.runes[slot]
  if (existing && draft.runes[existing]) draft.runes[existing].equippedTo = null

  echo.runes[slot] = runeUid
  rune.equippedTo = echoUid
  draft.stats.runesEquipped += 1
  return true
}

export function unequipRune(draft: SaveState, echoUid: string, slot: number): boolean {
  const echo = draft.echoes[echoUid]
  if (!echo) return false
  const runeUid = echo.runes[slot]
  if (!runeUid) return false
  echo.runes[slot] = null
  if (draft.runes[runeUid]) draft.runes[runeUid].equippedTo = null
  return true
}

export interface RuneUpgradeResult {
  ok: boolean
  levelsGained: number
  spent: number
  reason?: string
}

/** 升级符文：每级耗符文尘；每 +3 级新增/强化一条副词条，主词条随等级走高 */
export function upgradeRune(draft: SaveState, runeUid: string, times = 1): RuneUpgradeResult {
  const rune = draft.runes[runeUid]
  if (!rune) return { ok: false, levelsGained: 0, spent: 0, reason: '符文不存在' }
  const maxLevel = runeMaxLevel(rune.rarity)
  if (rune.level >= maxLevel) return { ok: false, levelsGained: 0, spent: 0, reason: '已满级' }

  let gained = 0
  let spent = 0
  for (let i = 0; i < times && rune.level < maxLevel; i++) {
    const cost = runeUpgradeCost(rune.level, rune.rarity)
    if (!canAfford(draft, 'runedust', cost)) break
    spendCurrency(draft, 'runedust', cost)
    rune.level += 1
    spent += cost
    gained += 1

    // 主词条随等级走高
    rune.mainStat.value = statModValue(rune.mainStat.key, rune.rarity, rune.level, maxLevel, true)

    // 每 3 级强化副词条
    if (rune.level % 3 === 0) {
      if (rune.subStats.length < 4) {
        const used = [rune.mainStat.key, ...rune.subStats.map((s) => s.key)]
        const sub = rollStatMod(
          ['hp', 'atk', 'def', 'spd', 'hpPct', 'atkPct', 'defPct', 'spdPct', 'crit', 'critDmg'],
          rune.rarity,
          rune.level,
          maxLevel,
          false,
          makeRng(`${rune.uid}:sub:${rune.level}`),
          used,
        )
        rune.subStats.push(sub)
      } else {
        // 随机强化一条已有副词条
        const idx = Math.floor(makeRng(`${rune.uid}:boost:${rune.level}`)() * rune.subStats.length)
        const s = rune.subStats[idx]
        const inc = statModValue(s.key, rune.rarity, 3, maxLevel, false) * 0.5
        s.value = isPercentKey(s.key) ? +(s.value + inc).toFixed(3) : Math.round(s.value + inc)
      }
    }
  }
  return { ok: gained > 0, levelsGained: gained, spent, reason: gained ? undefined : '符文尘不足' }
}

export function craftRune(draft: SaveState, rarity: RarityId, rng: RNG): Grant | null {
  const cost = runeCraftCost(rarity)
  if (!canAfford(draft, 'shard', cost.shard) || !canAfford(draft, 'runedust', cost.runedust)) return null
  spendCurrency(draft, 'shard', cost.shard)
  spendCurrency(draft, 'runedust', cost.runedust)
  return grantRune(draft, { rarity }, rng)
}

export function dismantleRune(draft: SaveState, runeUid: string): number {
  const rune = draft.runes[runeUid]
  if (!rune || rune.locked) return 0
  if (rune.equippedTo) {
    const echo = draft.echoes[rune.equippedTo]
    if (echo) {
      const idx = echo.runes.indexOf(runeUid)
      if (idx >= 0) echo.runes[idx] = null
    }
  }
  const tier = RARITIES[rune.rarity].tier
  const refund = Math.round((20 + tier * 30) * (1 + rune.level * 0.2))
  delete draft.runes[runeUid]
  // 退还部分符文尘
  draft.currencies.runedust += refund
  return refund
}
