/* ============================================================
 * 存档数据模型(动态)。与内容模板(静态)分离：
 *   内容 = 残响/符文/技能…的「模板」(/src/content)
 *   存档 = 玩家拥有的「实例」(带等级/觉醒/镶嵌)与全部进度
 * 存档带 version，升级自动迁移(见 migrate.ts)。
 * ============================================================ */
import type {
  AchievementId,
  CurrencyId,
  EchoId,
  EquipmentId,
  EventId,
  PoolId,
  RarityId,
  ResonanceSetId,
  RuneId,
  StageId,
  StatMod,
} from '../content/schema'

export const SAVE_VERSION = 1

// ---- 拥有的实例 ----
export interface OwnedEcho {
  uid: string
  echoId: EchoId
  level: number
  awaken: number
  runes: (string | null)[] // 每个插槽一个 OwnedRune uid
  equipment: (string | null)[] // 器/饰/纹 三槽
  locked: boolean
  favorite: boolean
  obtainedAt: number
}

export interface OwnedRune {
  uid: string
  baseId: RuneId
  rarity: RarityId
  level: number
  mainStat: StatMod
  subStats: StatMod[]
  equippedTo: string | null // OwnedEcho uid
  locked: boolean
}

export interface OwnedEquipment {
  uid: string
  baseId: EquipmentId
  level: number
  affixes: StatMod[]
  runes: (string | null)[]
  equippedTo: string | null
}

export interface Team {
  id: string
  name: string
  members: (string | null)[] // 最多 5 个 OwnedEcho uid
}

export interface PoolProgress {
  obtained: EchoId[] // 已从该池抽到(不重复)
  pity: number // 距上次保底的抽数
  totalPulls: number
  emptied: boolean
}

export interface CodexEntry {
  discovered: boolean
  count: number
  firstSeen: number
}

export interface StageProgress {
  cleared: boolean
  stars: number
  bestDifficulty: string
  clears: number
}

export interface PlayerStats {
  battlesWon: number
  battlesLost: number
  pullsTotal: number
  fusions: number
  forgeLevels: number
  awakenings: number
  runesEquipped: number
  pvpWins: number
  pvpLosses: number
  spend: Partial<Record<CurrencyId, number>>
  earned: Partial<Record<CurrencyId, number>>
  echoesObtained: number
  playDays: number
  lastPlayDay: number
}

export interface Settings {
  theme: 'dark' | 'paper'
  reduceMotion: boolean
  audioMaster: number // 0..1
  audioMusic: number
  audioSfx: number
  muted: boolean
  highContrast: boolean
  locale: 'zh'
  confirmActions: boolean
  battleSpeed: 1 | 2 | 3
  autoBattle: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  reduceMotion: false,
  audioMaster: 0.7,
  audioMusic: 0.6,
  audioSfx: 0.8,
  muted: true, // 默认静音，首次交互后由用户开启(浏览器自动播放策略 + 尊重用户)
  highContrast: false,
  locale: 'zh',
  confirmActions: true,
  battleSpeed: 1,
  autoBattle: false,
}

export interface PrestigeState {
  count: number
  points: number // 可分配的轮回点
  perks: Record<string, number> // perkId -> 等级
}

export interface SyncMeta {
  enabled: boolean
  lastPush?: number
  lastPull?: number
  remoteVersion?: number
  syncCode?: string
}

export interface SaveState {
  version: number
  createdAt: number
  updatedAt: number
  playerName: string
  /** 第 0 天的本地午夜时间戳，事件日历以此推算(离线确定性) */
  epochDay0: number

  currencies: Record<CurrencyId, number>
  stamina: number
  staminaUpdatedAt: number

  echoes: Record<string, OwnedEcho>
  runes: Record<string, OwnedRune>
  equipment: Record<string, OwnedEquipment>

  codex: Record<EchoId, CodexEntry>

  teams: Team[]
  activeTeamId: string

  pools: Record<PoolId, PoolProgress>
  rotatedPools: PoolId[] // 已轮换替换掉的池

  stages: Record<StageId, StageProgress>
  chapterProgress: number

  resonance: Record<ResonanceSetId, { tier: number; claimed: number[] }>

  achievements: Record<AchievementId, { unlocked: boolean; claimed: boolean; at?: number }>
  tasks: {
    daily: Record<string, number>
    weekly: Record<string, number>
    dailyClaimed: string[]
    weeklyClaimed: string[]
    dailyResetAt: number
    weeklyResetAt: number
    activity: number
    activityClaimed: number[]
  }

  narrativeSeen: string[]
  flags: Record<string, boolean | number>

  prestige: PrestigeState

  stats: PlayerStats

  events: Record<EventId, { seen: boolean; claimedLogin: number; progress: number }>

  settings: Settings

  sync: SyncMeta
}

// ---- PvP 快照(异步对战：存别人/自己队伍的快照) ----
export interface BattleStatLine {
  uid: string
  echoId: EchoId
  level: number
  awaken: number
  stats: import('../content/schema').StatBlock
  skills: string[]
  category: import('../content/schema').CategoryId
  rarity: import('../content/schema').RarityId
}

export interface TeamSnapshot {
  ownerName: string
  power: number
  members: BattleStatLine[]
  createdAt: number
  ghost?: boolean // AI/幽灵队伍
}
