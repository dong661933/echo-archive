import type { CategoryId, Echo, StatBlock, StatMod } from '../content/schema'
import { CONTENT, getEcho, getRuneBase } from '../content'
import { computeEchoStats } from '../core/stats'
import { powerScore } from '../core/formulas'
import { perkEconBoosts, perkStatMods } from '../core/prestige'
import type { OwnedEcho, OwnedRune, SaveState, Team } from './types'

/* ============================================================
 * 派生层：把存档实例解析为战斗就绪单位。统一汇聚
 *   符文 + 符文套组 + 共鸣套组(全局) + 轮回 perk → 有效数值。
 * 这是战斗/队伍/图鉴一致的数值真相来源。
 * ============================================================ */

export function discoveredCount(save: SaveState): number {
  return Object.values(save.codex).filter((c) => c.discovered).length
}

export function collectedSetCount(save: SaveState, setId: string): number {
  const set = CONTENT.resonanceSets[setId]
  if (!set) return 0
  return set.members.filter((m) => save.codex[m]?.discovered).length
}

/** 某套组当前达到的层级(0=未达成) */
export function resonanceTierReached(save: SaveState, setId: string): number {
  const set = CONTENT.resonanceSets[setId]
  if (!set) return 0
  const collected = collectedSetCount(save, setId)
  let reached = 0
  for (const t of set.tiers) if (collected >= t.need) reached++
  return reached
}

/** 共鸣套组的全局加成词条(针对指定分类) */
export function resonanceModsForCategory(save: SaveState, category: CategoryId): StatMod[] {
  const mods: StatMod[] = []
  for (const set of Object.values(CONTENT.resonanceSets)) {
    const collected = set.members.filter((m) => save.codex[m]?.discovered).length
    for (const tier of set.tiers) {
      if (collected < tier.need) continue
      const b = tier.bonus
      if (b.stats) {
        if (b.stats.hpPct) mods.push({ key: 'hpPct', value: b.stats.hpPct })
        if (b.stats.atkPct) mods.push({ key: 'atkPct', value: b.stats.atkPct })
        if (b.stats.defPct) mods.push({ key: 'defPct', value: b.stats.defPct })
        if (b.stats.spdPct) mods.push({ key: 'spdPct', value: b.stats.spdPct })
      }
      if (b.categoryBoost && b.categoryBoost.category === category) {
        if (b.categoryBoost.atkPct) mods.push({ key: 'atkPct', value: b.categoryBoost.atkPct })
        const all = b.categoryBoost.allPct ?? 0
        if (all) {
          mods.push({ key: 'hpPct', value: all })
          mods.push({ key: 'atkPct', value: all })
          mods.push({ key: 'defPct', value: all })
          mods.push({ key: 'spdPct', value: all })
        }
      }
    }
  }
  return mods
}

/** 残响所镶嵌符文的套组加成(2/4 件套) */
export function runeSetMods(save: SaveState, owned: OwnedEcho): StatMod[] {
  const counts: Record<string, number> = {}
  for (const ru of owned.runes) {
    if (!ru) continue
    const inst = save.runes[ru]
    if (!inst) continue
    const base = getRuneBase(inst.baseId)
    if (base?.setId) counts[base.setId] = (counts[base.setId] ?? 0) + 1
  }
  const mods: StatMod[] = []
  for (const [setId, n] of Object.entries(counts)) {
    const def = CONTENT.runeSets[setId]
    if (!def) continue
    for (const b of def.bonuses) if (n >= b.pieces) mods.push(...b.mods)
  }
  return mods
}

export function resolveRunes(save: SaveState, owned: OwnedEcho): OwnedRune[] {
  const out: OwnedRune[] = []
  for (const ru of owned.runes) {
    if (!ru) continue
    const inst = save.runes[ru]
    if (inst) out.push(inst)
  }
  return out
}

export interface DerivedEcho {
  uid: string
  echo: Echo
  level: number
  awaken: number
  stats: StatBlock
  power: number
  runes: OwnedRune[]
  skills: string[]
}

export function deriveEcho(save: SaveState, owned: OwnedEcho): DerivedEcho | null {
  const echo = getEcho(owned.echoId)
  if (!echo) return null
  const runes = resolveRunes(save, owned)
  const extraMods: StatMod[] = [
    ...runeSetMods(save, owned),
    ...resonanceModsForCategory(save, echo.category),
    ...perkStatMods(save.prestige.perks),
  ]
  const stats = computeEchoStats({ echo, level: owned.level, awaken: owned.awaken, runes, extraMods })
  return {
    uid: owned.uid,
    echo,
    level: owned.level,
    awaken: owned.awaken,
    stats,
    power: powerScore(stats),
    runes,
    skills: echo.skills,
  }
}

export function deriveEchoByUid(save: SaveState, uid: string): DerivedEcho | null {
  const o = save.echoes[uid]
  return o ? deriveEcho(save, o) : null
}

export function teamUnits(save: SaveState, team: Team): DerivedEcho[] {
  const out: DerivedEcho[] = []
  for (const uid of team.members) {
    if (!uid) continue
    const d = deriveEchoByUid(save, uid)
    if (d) out.push(d)
  }
  return out
}

export function activeTeam(save: SaveState): Team {
  return save.teams.find((t) => t.id === save.activeTeamId) ?? save.teams[0]
}

export function teamPower(save: SaveState, team: Team): number {
  return teamUnits(save, team).reduce((s, u) => s + u.power, 0)
}

export function econBoosts(save: SaveState): { dropBoost: number; cinderBoost: number; shardBoost: number } {
  const out = perkEconBoosts(save.prestige.perks)
  for (const set of Object.values(CONTENT.resonanceSets)) {
    const collected = set.members.filter((m) => save.codex[m]?.discovered).length
    for (const tier of set.tiers) {
      if (collected < tier.need) continue
      out.dropBoost += tier.bonus.dropBoost ?? 0
      out.cinderBoost += tier.bonus.cinderBoost ?? 0
      out.shardBoost += tier.bonus.shardBoost ?? 0
    }
  }
  return out
}

export function ownedEchoesList(save: SaveState): OwnedEcho[] {
  return Object.values(save.echoes)
}

export function ownedRunesList(save: SaveState): OwnedRune[] {
  return Object.values(save.runes)
}
