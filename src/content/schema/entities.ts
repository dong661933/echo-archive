/* ============================================================
 * 回响档案馆 · 内容 Schema · 实体定义
 * 所有系统围绕「残响(Echo)」展开。这里的类型是静态内容模板；
 * 玩家拥有的「实例」(带等级/觉醒/镶嵌)定义在 state 层。
 * ============================================================ */
import type {
  Amount,
  AchievementId,
  CategoryId,
  Condition,
  CurrencyId,
  DropTableId,
  EchoFilter,
  EchoId,
  EchoVisual,
  EnemyId,
  EquipmentId,
  EventId,
  GlobalBonus,
  NarrativeId,
  PoolId,
  RarityId,
  RecipeId,
  ResonanceSetId,
  Reward,
  RuneId,
  RuneSetId,
  SkillId,
  StageId,
  StatBlock,
  StatMod,
} from './primitives'

// ---- 分类元数据 ----
export interface CategoryMeta {
  id: CategoryId
  name: string // 焰/汐/…
  romaji: string
  essence: string // 一句话本质
  hue: number
  glyphPool: string[] // 该相常用的图标字
  patternBias: string[] // 偏好的图案
}

// ---- 稀有度元数据 ----
export interface RarityMeta {
  id: RarityId
  name: string // 微响/余响/…
  tier: number // 0..5
  hue: number
  color: string // hex，用于光效
  /** 基础数值倍率(同模板下越稀有越强) */
  statMult: number
  /** 抽卡基础权重(越稀有越低) */
  gachaWeight: number
  /** 重复转化获得的回响碎片 */
  salvageShards: number
  /** 觉醒上限 */
  maxAwaken: number
  /** 等级上限 */
  maxLevel: number
}

// ---- 货币元数据 ----
export interface CurrencyMeta {
  id: CurrencyId
  name: string
  symbol: string // 单字符/符号(零素材图标)
  hue: number
  source: string // 产出口说明(经济建模/UI 用)
  sink: string // 消耗口说明
  premium?: boolean
}

// ---- 状态效果(战斗中的 buff/debuff/dot/控制) ----
export type StatusKind =
  | 'burn' // 灼烧 dot
  | 'corrode' // 潮蚀 dot(随时间增强)
  | 'bleed' // 蚀血 dot
  | 'freeze' // 冻结：跳过行动
  | 'silence' // 失语：不可用技能
  | 'stun' // 眩晕：跳过行动
  | 'atkUp'
  | 'atkDown'
  | 'defUp'
  | 'defDown'
  | 'spdUp'
  | 'spdDown'
  | 'shield' // 护盾(吸收伤害)
  | 'regen' // 再生
  | 'vuln' // 易伤(受到伤害增加)
  | 'mark' // 标记(被标记目标受额外伤害)
  | 'evade' // 闪避提升
  | 'taunt' // 嘲讽
  | 'cleanseImmune' // 净化免疫/驱散抗性

export interface SkillEffect {
  status: StatusKind
  /** 强度：dot 为攻击力百分比；buff/debuff 为数值百分比；shield 为攻/生命百分比 */
  magnitude: number
  duration: number // 回合
  chance?: number // 命中概率 0..1，默认 1
  target?: SkillTarget // 默认随技能 target
}

export type SkillTarget =
  | 'enemy'
  | 'all-enemies'
  | 'random-enemy'
  | 'self'
  | 'ally'
  | 'all-allies'
  | 'lowest-ally' // 血量最低友方
  | 'dead-ally' // 复活用

export type SkillKind = 'attack' | 'ultimate' | 'buff' | 'debuff' | 'heal' | 'passive'

export interface Skill {
  id: SkillId
  name: string
  kind: SkillKind
  target: SkillTarget
  /** 伤害/治疗系数(占 scaling 数值的百分比)；可多段 */
  power?: number
  hits?: number // 多段攻击次数
  scaling?: 'atk' | 'def' | 'maxhp'
  category?: CategoryId // 技能元素(默认随残响分类)
  cooldown?: number // 主动技冷却(回合)
  /** 大招充能消耗(0..100)；ultimate 用 */
  ultCost?: number
  /** 命中此技能为本队充能 */
  ultGain?: number
  effects?: SkillEffect[]
  /** 被动：在战斗特定时机触发 */
  passive?: PassiveTrigger
  flavor?: string
  desc?: string // 数据驱动生成的说明(可被覆盖)
}

export interface PassiveTrigger {
  when: 'battle-start' | 'turn-start' | 'on-hit' | 'on-crit' | 'on-ally-down' | 'on-low-hp' | 'on-kill'
  effect: SkillEffect | { selfStat: Partial<StatBlock> } | { heal: number } | { gainUlt: number }
  threshold?: number // on-low-hp 阈值等
}

// ---- 残响成长 ----
export interface StatGrowth {
  hp: number
  atk: number
  def: number
  spd: number
}

export type EchoSource =
  | 'gacha'
  | 'drop'
  | 'fusion'
  | 'explore'
  | 'event'
  | 'shop'
  | 'achievement'
  | 'story'

// ---- 残响：核心实体 ----
export interface Echo {
  id: EchoId
  name: string
  title?: string // 称号/别名
  lore: string // 来历/背景故事
  whisper?: string // 拟人化「低语」(残响拟人叙事)
  rarity: RarityId
  category: CategoryId // 分类 = 战斗属性
  setId?: ResonanceSetId // 所属共鸣套组
  origin?: string // 来自哪个逝去世界/谁的一生/哪桩事件
  visual: EchoVisual
  base: StatBlock // 1 级 0 觉醒基础数值
  growth: StatGrowth // 每级成长
  skills: SkillId[]
  slots: number // 镶嵌插槽
  maxLevel: number
  maxAwaken: number
  salvage: { currency: CurrencyId; amount: number } // 作为材料/重复时的转化产物
  variantOf?: EchoId
  variants?: EchoId[]
  tags: string[]
  sources: EchoSource[]
}

// ---- 装备/遗器(可选深度层：装备到残响，自带词条与子插槽) ----
export interface Equipment {
  id: EquipmentId
  name: string
  rarity: RarityId
  slotType: 'vessel' | 'ornament' | 'sigil' // 器/饰/纹
  affixes: StatMod[]
  runeSlots: number
  setId?: RuneSetId
  glyph: string
  hue: number
  lore?: string
}

// ---- 符文(镶嵌进插槽) ----
export interface RuneBase {
  id: RuneId
  name: string
  rarity: RarityId
  setId?: RuneSetId
  slotIndex?: number // 限定插槽位(可选)
  mainStatPool: StatMod['key'][] // 主词条候选(实例化时定一个)
  subStatPool: StatMod['key'][]
  maxLevel: number
  effect?: RuneEffect
  glyph: string
  hue: number
}

export interface RuneEffect {
  desc: string
  // 简化：以全局/战斗钩子表达
  kind: 'onCrit' | 'onHit' | 'battleStart' | 'lowHp' | 'flat'
  payload?: SkillEffect | { selfStat: Partial<StatBlock> }
}

export interface RuneSet {
  id: RuneSetId
  name: string
  /** 2/4 件套加成：直接给词条(并入残响数值)，外加一句描述 */
  bonuses: { pieces: number; mods: StatMod[]; desc: string }[]
}

// ---- 敌人(遗忘造物 / 被腐蚀的残响) ----
export interface Enemy {
  id: EnemyId
  name: string
  category: CategoryId
  base: StatBlock
  skills: SkillId[]
  visual: EchoVisual
  corruptedFrom?: EchoId
  ai: 'aggressive' | 'support' | 'balanced' | 'trickster'
  isBoss?: boolean
  desc?: string
}

// ---- 关卡/章节/楼层/地牢/Boss ----
export interface Wave {
  enemies: { enemyId: EnemyId; level: number }[]
}

export interface DifficultyTier {
  id: 'whisper' | 'echo' | 'dirge' | 'oblivion' // 低语/回响/挽歌/湮灭
  name: string
  levelMult: number // 敌人等级倍率
  statMult: number
  dropMult: number
  unlockAfter?: 'whisper' | 'echo' | 'dirge'
}

export type StageKind = 'story' | 'floor' | 'dungeon' | 'boss' | 'event'

export interface Stage {
  id: StageId
  chapter: number
  index: number
  kind: StageKind
  name: string
  description: string
  waves: Wave[]
  dropTableId: DropTableId
  baseEnemyLevel: number
  staminaCost: number
  recommendedPower: number
  firstClearReward: Reward[]
  difficulties: DifficultyTier['id'][]
  narrativeId?: NarrativeId
  unlock?: Condition
  bossId?: EnemyId
}

export interface Chapter {
  id: number
  name: string
  subtitle: string
  intro: string // 章节叙事引子
  stageIds: StageId[]
  hue: number
}

// ---- 卡池(调谐/抽卡) ----
export interface PoolEntry {
  echoId: EchoId
  weight?: number // 同稀有度内的相对权重
}

export interface GachaPool {
  id: PoolId
  name: string
  description: string
  kind: 'standard' | 'themed' | 'event' | 'beginner'
  currency: CurrencyId
  cost: number
  multiCost?: number // 十连价(默认 cost*10)
  entries: PoolEntry[]
  /** 各稀有度出率(和应 = 1) */
  rates: Partial<Record<RarityId, number>>
  pity: { soft?: number; hard: number; rarityFloor: RarityId }
  rateUp?: EchoId[]
  /** 抽空后行为：转碎片 / 轮换 / 两者 */
  onEmpty: 'shards' | 'rotate' | 'both'
  emptyReward?: { currency: CurrencyId; amount: number }
  rotateTo?: PoolId
  featured?: boolean
  eventId?: EventId
}

// ---- 掉落表 ----
export interface DropEntry {
  weight: number
  reward: Reward
  /** 独立概率(若设则按概率独立判定，不参与 weight 抽取) */
  chance?: number
}

export interface DropTable {
  id: DropTableId
  /** 加权抽取次数(区间则随机) */
  rolls: Amount
  entries: DropEntry[]
  /** 保底每次必给的奖励 */
  guaranteed?: Reward[]
}

// ---- 配方(融合/锻造/觉醒/符文打造) ----
export type RecipeKind = 'fusion' | 'awaken' | 'rune-craft' | 'forge-equip'

export interface RecipeInput {
  kind: 'echo' | 'echo-filter' | 'currency' | 'rune' | 'equipment'
  echoId?: EchoId
  filter?: EchoFilter
  currency?: CurrencyId
  count: number
}

export interface Recipe {
  id: RecipeId
  kind: RecipeKind
  name: string
  description: string
  inputs: RecipeInput[]
  output: Reward
  /** 命名融合(集齐特定残响→特定稀有产物，收集钩子) */
  signature?: boolean
  hidden?: boolean // 需发现才显示
  unlock?: Condition
}

// ---- 共鸣套组 ----
export interface ResonanceTier {
  need: number
  title: string
  bonus: GlobalBonus
  fragmentId?: NarrativeId
}

export interface ResonanceSet {
  id: ResonanceSetId
  name: string
  kind: 'world' | 'life' | 'event' // 一个逝去世界 / 一个人的一生 / 一桩被遗忘事件
  theme: string
  loreIntro: string
  members: EchoId[]
  tiers: ResonanceTier[]
  hue: number
}

// ---- 成就 / 日常 / 周常 ----
export interface Achievement {
  id: AchievementId
  name: string
  description: string
  category: 'collection' | 'battle' | 'progress' | 'economy' | 'mastery' | 'hidden'
  condition: Condition
  reward: Reward[]
  hidden?: boolean
  tier?: number // 阶梯成就的层级
  series?: string // 同系列成就分组
}

export interface RecurringTask {
  id: string
  name: string
  period: 'daily' | 'weekly'
  condition: Condition
  reward: Reward[]
  points: number // 计入活跃度
}

// ---- 叙事碎片 ----
export interface NarrativeFragment {
  id: NarrativeId
  title: string
  body: string // 诗性正文(可多段，以 \n\n 分段)
  thread: 'main' | 'resonance' | 'whisper' | 'event' | 'lore'
  order?: number
  speaker?: string // 拟人叙事：谁在说
  unlock?: Condition
  setId?: ResonanceSetId
  tags?: string[]
}

// ---- 动态事件 / 限时活动(以玩家自身游戏日历驱动，离线确定性) ----
export interface GameEvent {
  id: EventId
  name: string
  description: string
  kind: 'pool' | 'stage' | 'challenge' | 'login' | 'rush'
  /** 自首次游玩起的第几天开启，持续天数；轮换事件用 cycle */
  startDay: number
  durationDays: number
  cycleDays?: number // 若设则按周期轮换重复
  hue: number
  poolId?: PoolId
  stageIds?: StageId[]
  rewards?: Reward[]
  loginRewards?: Reward[][] // 逐日登录奖励
  narrativeId?: NarrativeId
}
