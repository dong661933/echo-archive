import type { DifficultyTier, Stage } from '../../content/schema'
import { getEnemy, getStage } from '../../content'
import { DIFFICULTIES } from '../../content/data/world.seed'
import { makeGrowth } from '../../content/data/_authoring'
import { statAtLevel } from '../../core/formulas'
import type { SaveState, Team, TeamSnapshot } from '../../state/types'
import { teamUnits } from '../../state/selectors'
import { BattleSim, type BattleUnitInit } from './engine'

/* ============================================================
 * 战斗布阵：把队伍/关卡/快照转成战斗单位。
 * ============================================================ */

export function makeAllyInits(save: SaveState, team: Team): BattleUnitInit[] {
  return teamUnits(save, team).map((d) => ({
    id: d.uid,
    side: 'ally' as const,
    name: d.echo.name,
    sourceId: d.echo.id,
    category: d.echo.category,
    rarity: d.echo.rarity,
    visual: d.echo.visual,
    atk: d.stats.atk,
    def: d.stats.def,
    spd: d.stats.spd,
    crit: d.stats.crit,
    critDmg: d.stats.critDmg,
    maxHp: d.stats.hp,
    skillIds: d.skills,
    ai: 'player' as const,
  }))
}

export function makeEnemyWaves(stage: Stage, difficultyId: DifficultyTier['id']): BattleUnitInit[][] {
  const diff = DIFFICULTIES[difficultyId] ?? DIFFICULTIES.whisper
  return stage.waves.map((wave, wi) =>
    wave.enemies.map((slot, si) => {
      const enemy = getEnemy(slot.enemyId)
      const level = Math.max(1, Math.round(slot.level * diff.levelMult))
      const base = enemy?.base ?? { hp: 500, atk: 40, def: 30, spd: 90, crit: 0.05, critDmg: 1.5 }
      const g = makeGrowth(base)
      const sm = diff.statMult
      return {
        id: `enemy-${wi}-${si}-${slot.enemyId}`,
        side: 'enemy' as const,
        name: enemy?.name ?? '遗忘造物',
        sourceId: slot.enemyId,
        category: enemy?.category ?? 'umbra',
        rarity: undefined,
        visual: enemy?.visual ?? { hue: 280, pattern: 'veil', glyph: '翳', seed: 1 },
        atk: Math.round(statAtLevel(base.atk, g.atk, level) * sm),
        def: Math.round(statAtLevel(base.def, g.def, level) * sm),
        spd: Math.round(statAtLevel(base.spd, g.spd, level)),
        crit: base.crit,
        critDmg: base.critDmg,
        maxHp: Math.round(statAtLevel(base.hp, g.hp, level) * sm),
        skillIds: enemy?.skills ?? ['sk.strike'],
        ai: enemy?.ai ?? 'balanced',
        isBoss: enemy?.isBoss,
      }
    }),
  )
}

export interface BattleSetup {
  sim: BattleSim
  stage: Stage
  difficulty: DifficultyTier['id']
}

export function makeStageBattle(
  save: SaveState,
  stageId: string,
  difficultyId: DifficultyTier['id'],
  seed: string | number,
): BattleSetup | null {
  const stage = getStage(stageId)
  if (!stage) return null
  const allies = makeAllyInits(save, save.teams.find((t) => t.id === save.activeTeamId) ?? save.teams[0])
  if (!allies.length) return null
  const waves = makeEnemyWaves(stage, difficultyId)
  return { sim: new BattleSim(allies, waves, seed), stage, difficulty: difficultyId }
}

// ---- PvP：从队伍快照构建敌方 ----
export function makeSnapshotInits(snapshot: TeamSnapshot): BattleUnitInit[][] {
  const units = snapshot.members.map((m, i) => ({
    id: `ghost-${i}-${m.uid}`,
    side: 'enemy' as const,
    name: m.echoId,
    sourceId: m.echoId,
    category: m.category,
    rarity: m.rarity,
    visual: { hue: 280, pattern: 'echo' as const, glyph: '响', seed: i + 1 },
    atk: m.stats.atk,
    def: m.stats.def,
    spd: m.stats.spd,
    crit: m.stats.crit,
    critDmg: m.stats.critDmg,
    maxHp: m.stats.hp,
    skillIds: m.skills,
    ai: 'balanced' as const,
  }))
  return [units]
}
