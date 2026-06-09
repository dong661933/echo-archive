import type {
  Achievement,
  Chapter,
  ContentDB,
  DropTable,
  Echo,
  Enemy,
  Equipment,
  GachaPool,
  GameEvent,
  NarrativeFragment,
  Recipe,
  ResonanceSet,
  RuneBase,
  RuneSet,
  Skill,
  Stage,
} from './schema'

import { CATEGORIES } from './data/categories'
import { RARITIES } from './data/rarities'
import { CURRENCIES } from './data/currencies'
import { SEED_SKILLS } from './data/skills.seed'
import { ANCHOR_ECHOES } from './data/echoes.anchor'
import { SEED_RUNE_BASES, SEED_RUNE_SETS } from './data/runes.seed'
import { SEED_ENEMIES } from './data/enemies.seed'
import { SEED_CHAPTERS, SEED_DROP_TABLES, SEED_STAGES } from './data/world.seed'
import { SEED_POOLS } from './data/pools.seed'
import { SEED_RESONANCE_SETS } from './data/resonance.seed'
import { SEED_NARRATIVE } from './data/narrative.seed'
import { SEED_RECIPES } from './data/recipes.seed'
import { SEED_ACHIEVEMENTS, SEED_EVENTS, SEED_TASKS } from './data/meta.seed'
import { GENERATED, GENERATED_META } from './data/generated'

export * from './schema'

function byId<T extends { id: string | number }>(arr: T[]): Record<string, T> {
  const r: Record<string, T> = {}
  for (const it of arr) r[String(it.id)] = it
  return r
}

/** 合并：先生成内容，后种子(种子/锚点优先覆盖同 id) */
function merge<T extends { id: string | number }>(
  seed: Record<string, T>,
  generated: T[],
): Record<string, T> {
  return { ...byId(generated), ...seed }
}

const echoes = merge<Echo>(byId(ANCHOR_ECHOES), GENERATED.echoes)
const skills = merge<Skill>(SEED_SKILLS, GENERATED.skills)
const runeBases = merge<RuneBase>(SEED_RUNE_BASES, GENERATED.runeBases)
const runeSets = merge<RuneSet>(SEED_RUNE_SETS, GENERATED.runeSets)
const enemies = merge<Enemy>(SEED_ENEMIES, GENERATED.enemies)
const stages = merge<Stage>(SEED_STAGES, GENERATED.stages)
const dropTables = merge<DropTable>(SEED_DROP_TABLES, GENERATED.dropTables)
const pools = merge<GachaPool>(SEED_POOLS, GENERATED.pools)
const recipes = merge<Recipe>(SEED_RECIPES, GENERATED.recipes)
const resonanceSets = merge<ResonanceSet>(SEED_RESONANCE_SETS, GENERATED.resonanceSets)
const achievements = merge<Achievement>(SEED_ACHIEVEMENTS, GENERATED.achievements)
const narrative = merge<NarrativeFragment>(SEED_NARRATIVE, GENERATED.narrative)
const events = merge<GameEvent>(SEED_EVENTS, GENERATED.events)
const equipment: Record<string, Equipment> = {}

const chapters: Chapter[] = [...SEED_CHAPTERS, ...GENERATED.chapters]
  .filter((c, i, arr) => arr.findIndex((x) => x.id === c.id) === i)
  .sort((a, b) => a.id - b.id)

export const CONTENT: ContentDB = {
  categories: CATEGORIES,
  rarities: RARITIES,
  currencies: CURRENCIES,
  echoes,
  skills,
  runeBases,
  runeSets,
  equipment,
  enemies,
  stages,
  chapters,
  pools,
  dropTables,
  recipes,
  resonanceSets,
  achievements,
  tasks: SEED_TASKS,
  narrative,
  events,
}

// ---- 便捷访问 ----
export const allEchoes = (): Echo[] => Object.values(echoes)
export const getEcho = (id: string): Echo | undefined => echoes[id]
export const getSkill = (id: string): Skill | undefined => skills[id]
export const getEnemy = (id: string): Enemy | undefined => enemies[id]
export const getStage = (id: string): Stage | undefined => stages[id]
export const getPool = (id: string): GachaPool | undefined => pools[id]
export const getDropTable = (id: string): DropTable | undefined => dropTables[id]
export const getRuneBase = (id: string): RuneBase | undefined => runeBases[id]
export const getResonanceSet = (id: string): ResonanceSet | undefined => resonanceSets[id]
export const getNarrative = (id: string): NarrativeFragment | undefined => narrative[id]

export const CONTENT_STATS = {
  echoes: Object.keys(echoes).length,
  skills: Object.keys(skills).length,
  enemies: Object.keys(enemies).length,
  stages: Object.keys(stages).length,
  chapters: chapters.length,
  pools: Object.keys(pools).length,
  resonanceSets: Object.keys(resonanceSets).length,
  recipes: Object.keys(recipes).length,
  runeBases: Object.keys(runeBases).length,
  generated: GENERATED_META,
}

/** 开发期内容一致性检查：引用完整性(技能/敌人/掉落表/套组成员) */
export function validateContent(): string[] {
  const issues: string[] = []
  for (const e of Object.values(echoes)) {
    for (const sk of e.skills) if (!skills[sk]) issues.push(`残响 ${e.id} 引用了不存在的技能 ${sk}`)
    if (e.setId && !resonanceSets[e.setId]) issues.push(`残响 ${e.id} 属于不存在的套组 ${e.setId}`)
  }
  for (const en of Object.values(enemies)) {
    for (const sk of en.skills) if (!skills[sk]) issues.push(`敌人 ${en.id} 引用了不存在的技能 ${sk}`)
  }
  for (const st of Object.values(stages)) {
    if (!dropTables[st.dropTableId]) issues.push(`关卡 ${st.id} 引用了不存在的掉落表 ${st.dropTableId}`)
    for (const w of st.waves)
      for (const en of w.enemies)
        if (!enemies[en.enemyId]) issues.push(`关卡 ${st.id} 引用了不存在的敌人 ${en.enemyId}`)
  }
  for (const s of Object.values(resonanceSets)) {
    for (const m of s.members) if (!echoes[m]) issues.push(`套组 ${s.id} 含不存在的成员 ${m}`)
  }
  return issues
}
