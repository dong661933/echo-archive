import type {
  Achievement,
  Chapter,
  DropTable,
  Echo,
  Enemy,
  GachaPool,
  GameEvent,
  NarrativeFragment,
  Recipe,
  ResonanceSet,
  RuneBase,
  RuneSet,
  Skill,
  Stage,
} from '../../schema'

/* 生成内容的结构契约。Python 生成器(scripts/generate_content.py)产出符合此形状的 index.ts。 */
export interface GeneratedContent {
  echoes: Echo[]
  skills: Skill[]
  runeBases: RuneBase[]
  runeSets: RuneSet[]
  enemies: Enemy[]
  stages: Stage[]
  chapters: Chapter[]
  pools: GachaPool[]
  dropTables: DropTable[]
  recipes: Recipe[]
  resonanceSets: ResonanceSet[]
  achievements: Achievement[]
  narrative: NarrativeFragment[]
  events: GameEvent[]
}
