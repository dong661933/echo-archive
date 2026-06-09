import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useGame, type ViewId } from './state/store'
import { t } from './i18n'
import { CurrencyPill } from './ui/primitives'
import { ToastHost } from './ui/ToastHost'
import { NarrativeOverlay } from './ui/NarrativeOverlay'
import { TUNING, regenStamina } from './core/formulas'
import { audio } from './audio/engine'

import { HomeView } from './ui/views/HomeView'
import { CodexView } from './ui/views/CodexView'
import { GachaView } from './ui/views/GachaView'
import { TeamView } from './ui/views/TeamView'
import { MapView } from './ui/views/MapView'
import { BattleView } from './ui/views/BattleView'
import { ForgeView } from './ui/views/ForgeView'
import { InlayView } from './ui/views/InlayView'
import { FusionView } from './ui/views/FusionView'
import { ResonanceView } from './ui/views/ResonanceView'
import { AchievementsView } from './ui/views/AchievementsView'
import { EventsView } from './ui/views/EventsView'
import { PvpView } from './ui/views/PvpView'
import { PrestigeView } from './ui/views/PrestigeView'
import { ArchiveView } from './ui/views/ArchiveView'
import { SettingsView } from './ui/views/SettingsView'

const NAV: { id: ViewId; glyph: string; primary?: boolean }[] = [
  { id: 'home', glyph: '馆', primary: true },
  { id: 'codex', glyph: '鉴', primary: true },
  { id: 'gacha', glyph: '谐', primary: true },
  { id: 'map', glyph: '程', primary: true },
  { id: 'team', glyph: '响', primary: true },
  { id: 'forge', glyph: '锻' },
  { id: 'inlay', glyph: '嵌' },
  { id: 'fusion', glyph: '融' },
  { id: 'resonance', glyph: '鸣' },
  { id: 'events', glyph: '事' },
  { id: 'pvp', glyph: '影' },
  { id: 'achievements', glyph: '誌' },
  { id: 'prestige', glyph: '回' },
  { id: 'archive', glyph: '卷' },
  { id: 'settings', glyph: '设' },
]

const VIEWS: Record<ViewId, () => JSX.Element> = {
  home: HomeView,
  codex: CodexView,
  gacha: GachaView,
  team: TeamView,
  map: MapView,
  battle: MapView, // 战斗为浮层呈现，此处用征程作背景
  forge: ForgeView,
  inlay: InlayView,
  fusion: FusionView,
  resonance: ResonanceView,
  achievements: AchievementsView,
  events: EventsView,
  pvp: PvpView,
  prestige: PrestigeView,
  archive: ArchiveView,
  settings: SettingsView,
}

function LoadingVeil() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4">
      <div className="label-archive">The Echo Archive</div>
      <div className="animate-breathe font-display text-2xl seam-text">回响档案馆</div>
      <div className="text-sm text-ghost">正在唤醒夹缝……</div>
    </div>
  )
}

function Header() {
  const save = useGame((s) => s.save)
  const stamina = regenStamina(save.stamina, save.staminaUpdatedAt, Date.now())
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line/40 bg-abyss/80 px-3 py-2 backdrop-blur-md sm:px-5">
      <div className="flex items-center gap-2">
        <span className="font-display text-base text-ink">{t('appName')}</span>
      </div>
      <div className="flex items-center gap-1.5 overflow-x-auto">
        <div className="flex items-center gap-1 rounded-full border border-line/40 bg-surface/60 px-2 py-1 text-xs">
          <span className="text-ember">☼</span>
          <span className="tabular text-ink">
            {Math.floor(stamina)}
            <span className="text-ghost">/{TUNING.staminaMax}</span>
          </span>
        </div>
        <CurrencyPill currency="tuning" amount={save.currencies.tuning} />
        <CurrencyPill currency="cinder" amount={save.currencies.cinder} />
        <CurrencyPill currency="shard" amount={save.currencies.shard} />
      </div>
    </header>
  )
}

function Nav() {
  const view = useGame((s) => s.view)
  const setView = useGame((s) => s.setView)
  return (
    <>
      {/* 桌面侧栏 */}
      <nav className="hidden shrink-0 flex-col gap-1 overflow-y-auto border-r border-line/40 bg-abyss/50 p-2 md:flex md:w-[112px]">
        {NAV.map((n) => (
          <button
            key={n.id}
            onClick={() => setView(n.id)}
            className={`group flex flex-col items-center gap-1 rounded-lg px-2 py-2 text-xs transition-colors ${
              view === n.id ? 'bg-seam/15 text-seam' : 'text-ghost hover:bg-overlay/50 hover:text-ink'
            }`}
          >
            <span className="font-display text-lg">{n.glyph}</span>
            <span>{t(`nav.${n.id}`)}</span>
          </button>
        ))}
      </nav>

      {/* 移动底栏 */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-stretch justify-around border-t border-line/40 bg-abyss/90 backdrop-blur-md md:hidden">
        {NAV.filter((n) => n.primary).map((n) => (
          <button
            key={n.id}
            onClick={() => setView(n.id)}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] ${
              view === n.id ? 'text-seam' : 'text-ghost'
            }`}
          >
            <span className="font-display text-base">{n.glyph}</span>
            <span>{t(`nav.${n.id}`)}</span>
          </button>
        ))}
        <button
          onClick={() => setView('settings')}
          className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] ${
            !NAV.filter((n) => n.primary).some((n) => n.id === view) ? 'text-seam' : 'text-ghost'
          }`}
        >
          <span className="font-display text-base">⋯</span>
          <span>更多</span>
        </button>
      </nav>
    </>
  )
}

/** 移动端「更多」视图入口(非主导航时顶部显示一排) */
function MoreBar() {
  const view = useGame((s) => s.view)
  const setView = useGame((s) => s.setView)
  const primaries = new Set(NAV.filter((n) => n.primary).map((n) => n.id))
  if (primaries.has(view)) return null
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-line/40 bg-abyss/40 px-2 py-1.5 md:hidden">
      {NAV.filter((n) => !n.primary).map((n) => (
        <button
          key={n.id}
          onClick={() => setView(n.id)}
          className={`shrink-0 rounded-full px-3 py-1 text-xs ${
            view === n.id ? 'bg-seam/15 text-seam' : 'text-ghost'
          }`}
        >
          {t(`nav.${n.id}`)}
        </button>
      ))}
    </div>
  )
}

export default function App() {
  const loaded = useGame((s) => s.loaded)
  const view = useGame((s) => s.view)
  const battle = useGame((s) => s.battle)
  const init = useGame((s) => s.init)
  const aset = useGame((s) => s.save.settings)

  useEffect(() => {
    void init()
    audio.arm()
  }, [init])

  useEffect(() => {
    audio.setConfig({ muted: aset.muted, master: aset.audioMaster, music: aset.audioMusic, sfx: aset.audioSfx })
  }, [aset.muted, aset.audioMaster, aset.audioMusic, aset.audioSfx])

  if (!loaded) return <LoadingVeil />

  const View = VIEWS[view] ?? HomeView

  return (
    <div className="flex h-full flex-col">
      <Header />
      <div className="flex min-h-0 flex-1">
        <Nav />
        <main className="min-w-0 flex-1 overflow-y-auto pb-20 md:pb-4">
          <MoreBar />
          <AnimatePresence mode="wait">
            <motion.div
              key={view}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto max-w-5xl p-3 sm:p-5"
            >
              <View />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <AnimatePresence>{battle && <BattleView key="battle" />}</AnimatePresence>
      <NarrativeOverlay />
      <ToastHost />
    </div>
  )
}
