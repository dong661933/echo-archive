/* ============================================================
 * 内容 Schema 汇总 + 静态内容总装类型 ContentDB
 * ============================================================ */
export * from './primitives'
export * from './entities'

import type {
  AchievementId,
  CategoryId,
  CurrencyId,
  DropTableId,
  EchoId,
  EnemyId,
  EquipmentId,
  EventId,
  NarrativeId,
  PoolId,
  RarityId,
  RecipeId,
  ResonanceSetId,
  RuneId,
  RuneSetId,
  SkillId,
  StageId,
} from './primitives'
import type {
  Achievement,
  CategoryMeta,
  Chapter,
  CurrencyMeta,
  DropTable,
  Echo,
  Enemy,
  Equipment,
  GachaPool,
  GameEvent,
  NarrativeFragment,
  RarityMeta,
  Recipe,
  RecurringTask,
  ResonanceSet,
  RuneBase,
  RuneSet,
  Skill,
  Stage,
} from './entities'

/** 整个游戏的静态内容数据库——只读、数据驱动、可无限扩张。 */
export interface ContentDB {
  categories: Record<CategoryId, CategoryMeta>
  rarities: Record<RarityId, RarityMeta>
  currencies: Record<CurrencyId, CurrencyMeta>
  echoes: Record<EchoId, Echo>
  skills: Record<SkillId, Skill>
  runeBases: Record<RuneId, RuneBase>
  runeSets: Record<RuneSetId, RuneSet>
  equipment: Record<EquipmentId, Equipment>
  enemies: Record<EnemyId, Enemy>
  stages: Record<StageId, Stage>
  chapters: Chapter[]
  pools: Record<PoolId, GachaPool>
  dropTables: Record<DropTableId, DropTable>
  recipes: Record<RecipeId, Recipe>
  resonanceSets: Record<ResonanceSetId, ResonanceSet>
  achievements: Record<AchievementId, Achievement>
  tasks: RecurringTask[]
  narrative: Record<NarrativeId, NarrativeFragment>
  events: Record<EventId, GameEvent>
}
