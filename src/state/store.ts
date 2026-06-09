import { create } from 'zustand'
import { produce } from 'immer'
import type { DifficultyTier, RarityId } from '../content/schema'
import { CONTENT, CONTENT_STATS, getPool, getStage, validateContent } from '../content'
import { globalRng } from '../core/rng'
import { regenStamina } from '../core/formulas'
import { SAVE_VERSION, type Settings, type SaveState } from './types'
import { createNewSave } from './newGame'
import { loadSave, writeSave, clearSave, parseImportJSON, downloadSave } from './persist'
import { activeTeam, econBoosts } from './selectors'
import { syncProgress, bumpTasks, claimAchievement, claimTask } from '../systems/progress'
import { pull as gachaPull, type PullSession } from '../systems/gacha'
import { applyReward, rollDropTable, summarizeGrants, type Grant } from '../systems/reward'
import { buyPerk as buyPerkSys, performPrestige } from '../systems/prestige'
import { levelUpEcho } from '../systems/forge'
import { awakenEcho } from '../systems/awaken'
import { fuse as fuseRecipe } from '../systems/fusion'
import { craftRune, dismantleRune, equipRune, unequipRune, upgradeRune } from '../systems/inlay'
import { makeAllyInits, makeSnapshotInits, makeStageBattle } from '../systems/battle/setup'
import { BattleSim, type BattleEvent } from '../systems/battle/engine'
import { generateGhostTeam } from '../systems/pvp'
import { gleaningInfo } from '../systems/explore'
import { gameDay, uid } from './util'

/* ============================================================
 * 中央状态：唯一 SaveState + 临时 UI 态。所有变更经 mutate(immer)，
 * 自动存档(防抖)。战斗会话为临时态(不入档)。
 * ============================================================ */

export type ViewId =
  | 'home'
  | 'codex'
  | 'gacha'
  | 'team'
  | 'map'
  | 'battle'
  | 'forge'
  | 'inlay'
  | 'fusion'
  | 'resonance'
  | 'achievements'
  | 'events'
  | 'pvp'
  | 'prestige'
  | 'archive'
  | 'settings'

export interface Toast {
  id: string
  text: string
  kind: 'info' | 'good' | 'warn' | 'rarity'
  rarity?: RarityId
}

export interface BattleSummary {
  winner: 'ally' | 'enemy'
  grants: Grant[]
  firstClear: boolean
  stars: number
  narrativeId?: string
}

export interface BattleSession {
  sim: BattleSim
  stageId: string
  difficulty: DifficultyTier['id']
  isPvp?: boolean
  ghostName?: string
  log: BattleEvent[]
  tick: number
  over: boolean
  winner: 'ally' | 'enemy' | null
  summary: BattleSummary | null
}

interface GameStore {
  save: SaveState
  loaded: boolean
  view: ViewId
  toasts: Toast[]
  battle: BattleSession | null
  lastPull: { poolId: string; session: PullSession } | null
  pendingFragments: string[]

  init: () => Promise<void>
  setView: (v: ViewId) => void
  toast: (text: string, kind?: Toast['kind'], rarity?: RarityId) => void
  dismissToast: (id: string) => void

  mutate: (fn: (d: SaveState) => void, opts?: { flush?: boolean; silent?: boolean }) => void

  // gacha
  doPull: (poolId: string, count: number) => PullSession | null
  clearLastPull: () => void

  // forge / awaken
  forge: (uid: string, toLevel?: number) => void
  awaken: (uid: string) => void

  // fusion
  fuse: (recipeId: string, echoUids: string[]) => Grant | null

  // inlay
  equipRune: (echoUid: string, slot: number, runeUid: string) => void
  unequipRune: (echoUid: string, slot: number) => void
  upgradeRune: (runeUid: string, times?: number) => void
  craftRune: (rarity: RarityId) => void
  dismantleRune: (runeUid: string) => void
  toggleLockEcho: (uid: string) => void
  toggleFavoriteEcho: (uid: string) => void
  toggleLockRune: (uid: string) => void

  // team
  setTeamMember: (slot: number, uid: string | null) => void
  renameTeam: (name: string) => void

  // battle
  startBattle: (stageId: string, difficulty: DifficultyTier['id']) => boolean
  startPvp: () => boolean
  battleStep: (action?: { skillId: string; targetId?: string }) => void
  battleAutoAll: () => void
  endBattle: () => void
  leaveBattle: () => void
  claimLogin: (eventId: string) => void
  collectGleaning: () => void

  // meta
  claimAchievement: (id: string) => void
  claimTask: (id: string) => void
  markNarrativeSeen: (id: string) => void
  popFragment: () => void
  showFragment: (id: string) => void
  buyPerk: (perkId: string) => void
  doPrestige: () => void

  // settings / save mgmt
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void
  exportSave: () => void
  importSave: (text: string) => { ok: boolean; error?: string }
  hardReset: () => Promise<void>
}

// ---- 自动存档(防抖) ----
let saveTimer: ReturnType<typeof setTimeout> | null = null
function scheduleSave(save: SaveState) {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => void writeSave(save), 700)
}

export const useGame = create<GameStore>((set, get) => ({
  save: createNewSave(),
  loaded: false,
  view: 'home',
  toasts: [],
  battle: null,
  lastPull: null,
  pendingFragments: [],

  init: async () => {
    let save = await loadSave()
    const isNew = !save
    if (!save) save = createNewSave()
    // 体力随时间恢复
    save.stamina = regenStamina(save.stamina, save.staminaUpdatedAt, Date.now())
    save.staminaUpdatedAt = Date.now()
    // 登录日 + 进度同步
    const d = gameDay(save.epochDay0)
    if (d > save.stats.lastPlayDay) {
      save.stats.lastPlayDay = d
      save.stats.playDays += 1
    }
    save.version = SAVE_VERSION
    set({ save, loaded: true })
    get().mutate((s) => {
      if (isNew && !s.narrativeSeen.includes('nr.m01')) s.narrativeSeen.push('nr.m01')
    }, { flush: true })
    // 应用主题
    document.documentElement.dataset.theme = save.settings.theme
    if (save.settings.reduceMotion) document.documentElement.classList.add('reduce-motion')
  },

  setView: (v) => set({ view: v }),

  toast: (text, kind = 'info', rarity) => {
    const id = uid('t')
    set((s) => ({ toasts: [...s.toasts, { id, text, kind, rarity }] }))
    setTimeout(() => get().dismissToast(id), 3600)
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  mutate: (fn, opts) => {
    let unlocked: string[] = []
    let fragments: string[] = []
    const next = produce(get().save, (d) => {
      fn(d)
      const r = syncProgress(d)
      unlocked = r.achievements
      fragments = [...r.fragments, ...r.narrative]
      d.updatedAt = Date.now()
    })
    set({ save: next })
    if (opts?.flush) void writeSave(next)
    else scheduleSave(next)
    if (!opts?.silent) {
      for (const id of unlocked) {
        const a = CONTENT.achievements[id]
        if (a) get().toast(`成就达成 · ${a.name}`, 'good')
      }
      if (fragments.length) set((s) => ({ pendingFragments: [...s.pendingFragments, ...fragments] }))
    }
  },

  // ---- 抽卡 ----
  doPull: (poolId, count) => {
    const pool = getPool(poolId)
    if (!pool) return null
    const cost = count === 1 ? pool.cost : pool.multiCost ?? pool.cost * count
    if ((get().save.currencies[pool.currency] ?? 0) < cost) {
      get().toast('共鸣音叉不足', 'warn')
      return null
    }
    let session: PullSession | null = null
    get().mutate((d) => {
      d.currencies[pool.currency] -= cost
      d.stats.spend[pool.currency] = (d.stats.spend[pool.currency] ?? 0) + cost
      session = gachaPull(d, pool, count, globalRng)
      bumpTasks(d, 'pulls', count)
    }, { flush: true })
    if (session) set({ lastPull: { poolId, session } })
    return session
  },
  clearLastPull: () => set({ lastPull: null }),

  // ---- 锻造 / 觉醒 ----
  forge: (id, toLevel) => {
    let msg = ''
    get().mutate((d) => {
      const r = levelUpEcho(d, id, toLevel)
      msg = r.ok ? `强化 +${r.levelsGained}` : r.reason ?? '强化失败'
    })
    get().toast(msg, msg.startsWith('强化 +') ? 'good' : 'warn')
  },
  awaken: (id) => {
    let ok = false
    let reason = ''
    get().mutate((d) => {
      const r = awakenEcho(d, id)
      ok = r.ok
      reason = r.reason ?? ''
    })
    get().toast(ok ? '觉醒成功 · 升起一星' : reason || '觉醒失败', ok ? 'good' : 'warn')
  },

  // ---- 融合 ----
  fuse: (recipeId, echoUids) => {
    let grant: Grant | null = null
    let reason = ''
    get().mutate((d) => {
      const r = fuseRecipe(d, recipeId, echoUids, globalRng)
      if (r.ok && r.grant) grant = r.grant
      else reason = r.reason ?? '融合失败'
    }, { flush: true })
    if (grant) {
      const g = grant as Grant
      if (g.type === 'echo')
        get().toast(`融合得到 · ${CONTENT.echoes[g.echoId]?.name ?? '残响'}`, g.isNew ? 'good' : 'info')
      else get().toast('融合完成', 'good')
    } else get().toast(reason, 'warn')
    return grant
  },

  // ---- 镶嵌 ----
  equipRune: (echoUid, slot, runeUid) => get().mutate((d) => void equipRune(d, echoUid, slot, runeUid)),
  unequipRune: (echoUid, slot) => get().mutate((d) => void unequipRune(d, echoUid, slot)),
  upgradeRune: (runeUid, times) => {
    let msg = ''
    get().mutate((d) => {
      const r = upgradeRune(d, runeUid, times)
      msg = r.ok ? `符文 +${r.levelsGained}` : r.reason ?? '升级失败'
    })
    get().toast(msg, msg.startsWith('符文 +') ? 'good' : 'warn')
  },
  craftRune: (rarity) => {
    let ok = false
    get().mutate((d) => {
      const g = craftRune(d, rarity, globalRng)
      ok = Boolean(g)
    }, { flush: true })
    get().toast(ok ? '打造出一枚新符文' : '材料不足', ok ? 'good' : 'warn')
  },
  dismantleRune: (runeUid) => {
    let refund = 0
    get().mutate((d) => {
      refund = dismantleRune(d, runeUid)
    })
    if (refund > 0) get().toast(`分解符文，回收 ${refund} 符文尘`, 'info')
  },
  toggleLockEcho: (id) =>
    get().mutate((d) => {
      const o = d.echoes[id]
      if (o) o.locked = !o.locked
    }),
  toggleFavoriteEcho: (id) =>
    get().mutate((d) => {
      const o = d.echoes[id]
      if (o) o.favorite = !o.favorite
    }),
  toggleLockRune: (id) =>
    get().mutate((d) => {
      const r = d.runes[id]
      if (r) r.locked = !r.locked
    }),

  // ---- 队伍 ----
  setTeamMember: (slot, memberUid) =>
    get().mutate((d) => {
      const team = d.teams.find((t) => t.id === d.activeTeamId) ?? d.teams[0]
      if (memberUid) {
        const exist = team.members.indexOf(memberUid)
        if (exist >= 0) team.members[exist] = null
      }
      team.members[slot] = memberUid
    }),
  renameTeam: (name) =>
    get().mutate((d) => {
      const team = d.teams.find((t) => t.id === d.activeTeamId) ?? d.teams[0]
      team.name = name.slice(0, 16) || team.name
    }),

  // ---- 战斗 ----
  startBattle: (stageId, difficulty) => {
    const save = get().save
    const stage = getStage(stageId)
    if (!stage) return false
    if (save.stamina < stage.staminaCost) {
      get().toast('馆灯将熄——体力不足', 'warn')
      return false
    }
    const team = activeTeam(save)
    if (!team.members.some(Boolean)) {
      get().toast('请先编入至少一件残响', 'warn')
      return false
    }
    const seed = `${stageId}:${difficulty}:${Date.now()}:${Math.floor(Math.random() * 1e9)}`
    const setup = makeStageBattle(save, stageId, difficulty, seed)
    if (!setup) return false
    get().mutate((d) => {
      d.stamina = Math.max(0, d.stamina - stage.staminaCost)
      d.staminaUpdatedAt = Date.now()
    })
    set({
      battle: {
        sim: setup.sim,
        stageId,
        difficulty,
        log: [],
        tick: 0,
        over: false,
        winner: null,
        summary: null,
      },
      view: 'battle',
    })
    return true
  },

  startPvp: () => {
    const save = get().save
    const team = activeTeam(save)
    if (!team.members.some(Boolean)) {
      get().toast('请先编入至少一件残响', 'warn')
      return false
    }
    const allies = makeAllyInits(save, team)
    const ghost = generateGhostTeam(save)
    const waves = makeSnapshotInits(ghost)
    const seed = `pvp:${Date.now()}:${Math.floor(Math.random() * 1e9)}`
    set({
      battle: {
        sim: new BattleSim(allies, waves, seed),
        stageId: '',
        difficulty: 'whisper',
        isPvp: true,
        ghostName: ghost.ownerName,
        log: [],
        tick: 0,
        over: false,
        winner: null,
        summary: null,
      },
      view: 'battle',
    })
    return true
  },

  battleStep: (action) => {
    const b = get().battle
    if (!b || b.over) return
    const events = b.sim.step(action)
    const over = b.sim.over
    set({
      battle: {
        ...b,
        log: [...b.log, ...events],
        tick: b.tick + 1,
        over,
        winner: b.sim.winner,
      },
    })
    if (over) get().endBattle()
  },

  battleAutoAll: () => {
    const b = get().battle
    if (!b || b.over) return
    const res = b.sim.runToEnd()
    set({
      battle: { ...b, log: b.sim.log.slice(), tick: b.tick + 1, over: true, winner: res.winner },
    })
    get().endBattle()
  },

  endBattle: () => {
    const b = get().battle
    if (!b || b.summary) return
    const stage = getStage(b.stageId)
    const winner = b.sim.winner ?? 'enemy'
    let summary: BattleSummary = { winner, grants: [], firstClear: false, stars: 0 }

    get().mutate((d) => {
      if (b.isPvp) {
        if (winner === 'ally') {
          d.stats.pvpWins += 1
          bumpTasks(d, 'pvpWins', 1)
          const survivors = b.sim.allies().filter((u) => u.alive).length
          const total = b.sim.allies().length
          const grants = [
            applyReward(d, { type: 'currency', currency: 'tuning', amount: [1, 2] }, globalRng),
            applyReward(d, { type: 'currency', currency: 'cinder', amount: [100, 200] }, globalRng),
          ]
          summary = { winner, grants, firstClear: false, stars: survivors === total ? 3 : survivors > 0 ? 2 : 1 }
        } else {
          d.stats.pvpLosses += 1
          summary = { winner, grants: [], firstClear: false, stars: 0 }
        }
        return
      }
      if (winner === 'ally' && stage) {
        d.stats.battlesWon += 1
        bumpTasks(d, 'battlesWon', 1)
        const survivors = b.sim.allies().filter((u) => u.alive).length
        const total = b.sim.allies().length
        const stars = survivors === total ? 3 : survivors >= Math.ceil(total / 2) ? 2 : 1
        const prev = d.stages[b.stageId]
        const firstClear = !prev?.cleared
        // 经济加成
        const boosts = econBoosts(d)
        const dropMult =
          (b.difficulty === 'echo' ? 1.6 : b.difficulty === 'dirge' ? 2.4 : b.difficulty === 'oblivion' ? 3.6 : 1) *
          (1 + boosts.dropBoost)
        const grants = rollDropTable(d, stage.dropTableId, globalRng, dropMult)
        if (firstClear) {
          for (const r of stage.firstClearReward) grants.push(applyReward(d, r, globalRng))
        }
        d.stages[b.stageId] = {
          cleared: true,
          stars: Math.max(prev?.stars ?? 0, stars),
          bestDifficulty: bestDiff(prev?.bestDifficulty, b.difficulty),
          clears: (prev?.clears ?? 0) + 1,
        }
        // 章节进度
        const ch = stage.chapter
        if (d.chapterProgress < ch) d.chapterProgress = ch
        summary = {
          winner,
          grants,
          firstClear,
          stars,
          narrativeId: stage.narrativeId,
        }
        if (stage.narrativeId && !d.narrativeSeen.includes(stage.narrativeId)) {
          d.narrativeSeen.push(stage.narrativeId)
        }
      } else {
        d.stats.battlesLost += 1
        summary = { winner, grants: [], firstClear: false, stars: 0 }
      }
    }, { flush: true })

    const cur = get().battle
    if (cur) set({ battle: { ...cur, over: true, winner, summary } })

    if (winner === 'ally') {
      const sum = summarizeGrants(summary.grants)
      const news = sum.echoes.filter((e) => e.isNew).length
      get().toast(news ? `胜利 · 新归档 ${news} 件残响` : '胜利', 'good')
    } else {
      get().toast('遗忘暂时占了上风……', 'warn')
    }
  },

  leaveBattle: () => set((s) => ({ battle: null, view: s.battle?.isPvp ? 'pvp' : 'map' })),

  claimLogin: (eventId) => {
    const ev = CONTENT.events[eventId]
    if (!ev?.loginRewards) return
    const day = gameDay(get().save.epochDay0) - ev.startDay
    if (day < 0) {
      get().toast('活动尚未开始', 'warn')
      return
    }
    let claimed = false
    get().mutate((d) => {
      const st = d.events[eventId] ?? { seen: true, claimedLogin: 0, progress: 0 }
      const claimable = Math.min(day, ev.loginRewards!.length - 1)
      if (st.claimedLogin <= claimable) {
        for (const r of ev.loginRewards![st.claimedLogin]) applyReward(d, r, globalRng)
        st.claimedLogin += 1
        claimed = true
      }
      d.events[eventId] = st
    }, { flush: true })
    get().toast(claimed ? '已领取今日馈赠' : '今日已领，明日再来', claimed ? 'good' : 'info')
  },

  collectGleaning: () => {
    const info = gleaningInfo(get().save, Date.now())
    if (info.hours < 0.05) {
      get().toast('夹缝里暂时无所拾得，稍后再来', 'info')
      return
    }
    get().mutate((d) => {
      for (const r of info.rewards) applyReward(d, r, globalRng)
      d.flags.gleaningAt = Date.now()
    }, { flush: true })
    get().toast(`拾遗：余烬+${info.cinder} 碎片+${info.shard}${info.foundEcho ? ' · 还拾得一缕残响' : ''}`, 'good')
  },

  // ---- 元系统 ----
  claimAchievement: (id) => {
    get().mutate((d) => void claimAchievement(d, id), { flush: true })
    get().toast('已领取成就奖励', 'good')
  },
  claimTask: (id) => {
    let got = false
    get().mutate((d) => {
      got = claimTask(d, id).length > 0
    }, { flush: true })
    if (got) get().toast('已领取任务奖励', 'good')
  },
  markNarrativeSeen: (id) =>
    get().mutate((d) => {
      if (!d.narrativeSeen.includes(id)) d.narrativeSeen.push(id)
    }, { silent: true }),
  popFragment: () => set((s) => ({ pendingFragments: s.pendingFragments.slice(1) })),
  showFragment: (id) => set((s) => ({ pendingFragments: [...s.pendingFragments, id] })),

  buyPerk: (perkId) => {
    let ok = false
    get().mutate((d) => {
      ok = buyPerkSys(d, perkId)
    }, { flush: true })
    get().toast(ok ? '轮回之力已铭刻' : '轮回点不足或已满级', ok ? 'good' : 'warn')
  },
  doPrestige: () => {
    let pts = 0
    get().mutate((d) => {
      pts = performPrestige(d)
    }, { flush: true })
    get().toast(pts > 0 ? `轮回 · 获得 ${pts} 轮回点` : '尚不足以轮回', pts > 0 ? 'good' : 'warn')
  },

  // ---- 设置 / 存档管理 ----
  setSetting: (key, value) => {
    get().mutate((d) => {
      ;(d.settings[key] as Settings[typeof key]) = value
    }, { silent: true, flush: true })
    if (key === 'theme') document.documentElement.dataset.theme = value as string
    if (key === 'reduceMotion')
      document.documentElement.classList.toggle('reduce-motion', Boolean(value))
  },
  exportSave: () => downloadSave(get().save),
  importSave: (text) => {
    const res = parseImportJSON(text)
    if (!res.ok || !res.save) return { ok: false, error: res.error }
    set({ save: res.save })
    void writeSave(res.save)
    get().toast('存档已导入', 'good')
    return { ok: true }
  },
  hardReset: async () => {
    await clearSave()
    const fresh = createNewSave()
    set({ save: fresh, battle: null, lastPull: null, view: 'home' })
    await writeSave(fresh)
    document.documentElement.dataset.theme = fresh.settings.theme
  },
}))

function bestDiff(a: string | undefined, b: DifficultyTier['id']): string {
  const order = ['whisper', 'echo', 'dirge', 'oblivion']
  if (!a) return b
  return order.indexOf(b) > order.indexOf(a) ? b : a
}

// 开发期：暴露 store/内容便于浏览器内功能自测
if (import.meta.env.DEV) {
  const w = globalThis as unknown as Record<string, unknown>
  w.__game = useGame
  w.__stats = CONTENT_STATS
  w.__validate = validateContent
}
