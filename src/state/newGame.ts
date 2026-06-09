import { CURRENCY_IDS } from '../content/schema'
import type { CurrencyId, EchoId } from '../content/schema'
import { getEcho } from '../content'
import { TUNING } from '../core/formulas'
import { DEFAULT_SETTINGS, SAVE_VERSION, type OwnedEcho, type SaveState } from './types'
import { gameDay, midnight, now, uid } from './util'

/* ============================================================
 * 新档构建。emptySaveSkeleton 用于迁移时补默认值(确定性、无随机)；
 * createNewSave 用于真正开新游戏(赠初始残响与资源)。
 * ============================================================ */

function zeroCurrencies(): Record<CurrencyId, number> {
  return CURRENCY_IDS.reduce(
    (acc, c) => {
      acc[c] = 0
      return acc
    },
    {} as Record<CurrencyId, number>,
  )
}

export function makeOwnedEcho(echoId: EchoId): OwnedEcho {
  const def = getEcho(echoId)
  const slots = def?.slots ?? 1
  return {
    uid: uid('e'),
    echoId,
    level: 1,
    awaken: 0,
    runes: Array(slots).fill(null),
    equipment: [null, null, null],
    locked: false,
    favorite: false,
    obtainedAt: now(),
  }
}

function nextMidnight(ts = now()): number {
  return midnight(ts) + 86_400_000
}
function nextWeek(ts = now()): number {
  return midnight(ts) + 7 * 86_400_000
}

/** 确定性的空骨架——迁移健壮性用 */
export function emptySaveSkeleton(): SaveState {
  const t0 = midnight(0)
  return {
    version: SAVE_VERSION,
    createdAt: 0,
    updatedAt: 0,
    playerName: '守馆人',
    epochDay0: t0,
    currencies: zeroCurrencies(),
    stamina: TUNING.staminaMax,
    staminaUpdatedAt: 0,
    echoes: {},
    runes: {},
    equipment: {},
    codex: {},
    teams: [{ id: 'team-1', name: '初队', members: [null, null, null, null, null] }],
    activeTeamId: 'team-1',
    pools: {},
    rotatedPools: [],
    stages: {},
    chapterProgress: 0,
    resonance: {},
    achievements: {},
    tasks: {
      daily: {},
      weekly: {},
      dailyClaimed: [],
      weeklyClaimed: [],
      dailyResetAt: 0,
      weeklyResetAt: 0,
      activity: 0,
      activityClaimed: [],
    },
    narrativeSeen: [],
    flags: {},
    prestige: { count: 0, points: 0, perks: {} },
    stats: {
      battlesWon: 0,
      battlesLost: 0,
      pullsTotal: 0,
      fusions: 0,
      forgeLevels: 0,
      awakenings: 0,
      runesEquipped: 0,
      pvpWins: 0,
      pvpLosses: 0,
      spend: {},
      earned: {},
      echoesObtained: 0,
      playDays: 1,
      lastPlayDay: 0,
    },
    events: {},
    settings: { ...DEFAULT_SETTINGS },
    sync: { enabled: false },
  }
}

/** 真正开新游戏 */
export function createNewSave(playerName = '守馆人'): SaveState {
  const ts = now()
  const save = emptySaveSkeleton()
  save.createdAt = ts
  save.updatedAt = ts
  save.playerName = playerName
  save.epochDay0 = midnight(ts)
  save.staminaUpdatedAt = ts
  save.tasks.dailyResetAt = nextMidnight(ts)
  save.tasks.weeklyResetAt = nextWeek(ts)
  save.stats.lastPlayDay = gameDay(save.epochDay0, ts)

  // 初始资源(慷慨但克制，足够开局体验抽卡/锻造/镶嵌)
  save.currencies = {
    cinder: 1000,
    shard: 60,
    tuning: 30,
    runedust: 60,
    catalyst: 3,
    astra: 5,
  }

  // 赠予第一缕残响：初萌(随 nr.m02 漂入)
  const starter = makeOwnedEcho('ech.sig.firstgreen')
  save.echoes[starter.uid] = starter
  save.teams[0].members[0] = starter.uid
  save.codex['ech.sig.firstgreen'] = { discovered: true, count: 1, firstSeen: ts }
  save.stats.echoesObtained = 1

  return save
}
