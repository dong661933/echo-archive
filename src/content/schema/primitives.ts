/* ============================================================
 * 回响档案馆 · 内容 Schema · 基础原语
 * 这里定义贯穿所有系统的最小公共词汇：ID、枚举、数值块、奖励、条件。
 * 所有「固定且小」的集合(分类/稀有度/货币)用字面量联合以获得类型安全；
 * 「会被海量生成」的实体 ID(残响/符文/技能…)用开放 string 别名，避免生成内容时的类型摩擦。
 * ============================================================ */

// ---- 开放 ID(生成内容用) ----
export type EchoId = string
export type SkillId = string
export type RuneId = string
export type RuneSetId = string
export type EquipmentId = string
export type EnemyId = string
export type StageId = string
export type PoolId = string
export type DropTableId = string
export type RecipeId = string
export type ResonanceSetId = string
export type AchievementId = string
export type NarrativeId = string
export type EventId = string

// ---- 分类(相) = 战斗属性。八相，固定。 ----
export const CATEGORY_IDS = [
  'ember', // 焰 — 温度与热望，被冷却的事物
  'tide', // 汐 — 时间与记忆之流
  'verdure', // 茵 — 生长与生命
  'terra', // 垠 — 土石、场所、废墟
  'gale', // 翎 — 声与风、歌与言
  'lumen', // 曜 — 光、荣耀、欢愉
  'umbra', // 翳 — 暗、秘密、哀恸
  'aether', // 枢 — 结构、知识、抽象、机械
] as const
export type CategoryId = (typeof CATEGORY_IDS)[number]

// ---- 稀有度。六阶，固定。 ----
export const RARITY_IDS = [
  'faint', // 微响
  'linger', // 余响
  'clear', // 清响
  'resonant', // 共响
  'sounding', // 鸣响
  'last', // 绝响 — 不可复现的最后一响
] as const
export type RarityId = (typeof RARITY_IDS)[number]

// ---- 货币。闭环经济，每种都有明确产出口与消耗口。 ----
export const CURRENCY_IDS = [
  'cinder', // 余烬 — 软通货：战斗/日常产出，用于锻造与商店
  'shard', // 回响碎片 — 重复残响转化，用于融合/锻造强化
  'tuning', // 共鸣音叉 — 调谐(抽卡)货币
  'runedust', // 符文尘 — 符文升级
  'catalyst', // 凝晶催化 — 融合催化，通往更高稀有
  'astra', // 觉醒星砂 — 觉醒升星
] as const
export type CurrencyId = (typeof CURRENCY_IDS)[number]

// ---- 战斗数值块 ----
export interface StatBlock {
  hp: number
  atk: number
  def: number
  spd: number
  /** 暴击率 0..1 */
  crit: number
  /** 暴击伤害倍率，基准 1.5 表示暴击造成 150% 伤害 */
  critDmg: number
}

export const ZERO_STATS: StatBlock = { hp: 0, atk: 0, def: 0, spd: 0, crit: 0, critDmg: 0 }

export const BASE_CRIT = 0.05
export const BASE_CRIT_DMG = 1.5

export type CoreStatKey = 'hp' | 'atk' | 'def' | 'spd'
export type StatKey = keyof StatBlock

/** 词条键：核心四维既可加固定值(flat)也可加百分比(Pct)，加上暴击两项 */
export type StatModKey =
  | 'hp'
  | 'atk'
  | 'def'
  | 'spd'
  | 'hpPct'
  | 'atkPct'
  | 'defPct'
  | 'spdPct'
  | 'crit'
  | 'critDmg'

export interface StatMod {
  key: StatModKey
  /** flat 词条为绝对值；Pct/crit/critDmg 为小数(0.12 = +12%) */
  value: number
}

// ---- 奖励(掉落/任务/首通/事件通用) ----
export type Amount = number | [number, number] // 固定或区间

export type Reward =
  | { type: 'currency'; currency: CurrencyId; amount: Amount }
  | { type: 'echo'; echoId: EchoId }
  | { type: 'echo-random'; filter: EchoFilter }
  | { type: 'rune'; baseId?: RuneId; rarity?: RarityId; category?: CategoryId }
  | { type: 'rune-random'; rarity?: RarityId }
  | { type: 'nothing' }

export interface EchoFilter {
  rarity?: RarityId | RarityId[]
  category?: CategoryId | CategoryId[]
  tag?: string
  setId?: ResonanceSetId
}

// ---- 视觉配置(零素材：全程序化 SVG/CSS) ----
export type PatternKind =
  | 'echo' // 同心回波
  | 'flame' // 焰
  | 'tide' // 汐 波纹
  | 'leaf' // 茵 叶脉
  | 'strata' // 垠 地层
  | 'plume' // 翎 羽/声纹
  | 'rays' // 曜 光芒
  | 'veil' // 翳 帷帐
  | 'lattice' // 枢 格阵
  | 'orbit' // 轨

export interface EchoVisual {
  /** 主色相 0..360 */
  hue: number
  /** 次色相(可选) */
  accent?: number
  pattern: PatternKind
  /** 图标核心：一个 CJK 字或符号，零素材的「图案」之眼 */
  glyph: string
  /** 决定性随机种子，驱动图案细节(保证同一残响每次渲染一致) */
  seed: number
}

// ---- 条件 DSL(成就/解锁/叙事/事件通用，数据驱动) ----
export type Condition =
  | { kind: 'codexCount'; gte: number; rarity?: RarityId; category?: CategoryId }
  | { kind: 'ownEcho'; echoId: EchoId }
  | { kind: 'echoLevel'; gte: number; any?: boolean }
  | { kind: 'echoAwaken'; gte: number }
  | { kind: 'stageClear'; stageId: StageId }
  | { kind: 'chapterClear'; chapter: number }
  | { kind: 'pulls'; gte: number; poolId?: PoolId }
  | { kind: 'battlesWon'; gte: number }
  | { kind: 'setComplete'; setId: ResonanceSetId }
  | { kind: 'setCount'; gte: number }
  | { kind: 'fusions'; gte: number }
  | { kind: 'forgeLevels'; gte: number }
  | { kind: 'runesEquipped'; gte: number }
  | { kind: 'spend'; currency: CurrencyId; gte: number }
  | { kind: 'prestige'; gte: number }
  | { kind: 'pvpWins'; gte: number }
  | { kind: 'playDays'; gte: number }
  | { kind: 'flag'; flag: string }
  | { kind: 'all'; of: Condition[] }
  | { kind: 'any'; of: Condition[] }

// ---- 全局被动加成(共鸣套组/轮回/成就给) ----
export interface GlobalBonus {
  /** 全队核心数值百分比加成 */
  stats?: Partial<Record<'hpPct' | 'atkPct' | 'defPct' | 'spdPct', number>>
  /** 指定分类的伤害/数值加成 */
  categoryBoost?: { category: CategoryId; atkPct?: number; allPct?: number }
  /** 掉落/经济加成 */
  dropBoost?: number // 掉落量 +x%
  cinderBoost?: number // 余烬产出 +x%
  shardBoost?: number
  /** 抽卡更省 / 保底更快 等 */
  pityReduce?: number
  /** 说明文本 */
  note?: string
}

export const isRange = (a: Amount): a is [number, number] => Array.isArray(a)
