import { CONTENT, CONTENT_STATS, getNarrative } from '../../content'
import { useGame } from '../../state/store'
import { activeTeam, discoveredCount, teamPower } from '../../state/selectors'
import { taskProgress } from '../../systems/progress'
import { gleaningInfo } from '../../systems/explore'
import { gameDay } from '../../state/util'
import { Button, Panel, Bar, SectionTitle } from '../primitives'
import { fmt } from '../visual'

export function HomeView() {
  const save = useGame((s) => s.save)
  const setView = useGame((s) => s.setView)
  const claimTask = useGame((s) => s.claimTask)
  const showFragment = useGame((s) => s.showFragment)
  const collectGleaning = useGame((s) => s.collectGleaning)
  const gleaning = gleaningInfo(save, Date.now())

  const discovered = discoveredCount(save)
  const total = CONTENT_STATS.echoes
  const team = activeTeam(save)
  const power = teamPower(save, team)
  const day = gameDay(save.epochDay0) + 1
  const dailies = CONTENT.tasks.filter((t) => t.period === 'daily')

  const lastMain = [...save.narrativeSeen]
    .map((id) => getNarrative(id))
    .filter((f) => f && f.thread === 'main')
    .pop()

  return (
    <div className="space-y-5">
      <Panel className="relative overflow-hidden" glow>
        <div className="veil">
          <div className="label-archive mb-2">第 {day} 夜 · 守馆人 {save.playerName}</div>
          <h1 className="font-display text-3xl seam-text">夹缝中的档案馆</h1>
          <p className="mt-2 max-w-lg text-pretty text-mist">
            世界正被遗忘侵蚀，失物化作残响漂入此处。归档它们，记住它们；当遗忘叩门，唤醒它们与你并肩。
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="seam" onClick={() => setView('gacha')}>
              ⌇ 调谐残响
            </Button>
            <Button variant="primary" onClick={() => setView('map')}>
              程 踏上征程
            </Button>
            {lastMain && (
              <Button variant="ghost" onClick={() => showFragment(lastMain.id)}>
                卷 重读「{lastMain.title}」
              </Button>
            )}
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 sm:grid-cols-3">
        <Panel>
          <div className="label-archive mb-1">图鉴完成度</div>
          <div className="font-display text-2xl text-ink">
            {discovered}
            <span className="text-base text-ghost"> / {total}</span>
          </div>
          <Bar value={discovered} max={total} className="mt-2" />
          <button className="mt-2 text-xs text-seam hover:underline" onClick={() => setView('codex')}>
            前往图鉴 →
          </button>
        </Panel>
        <Panel>
          <div className="label-archive mb-1">当前队伍战力</div>
          <div className="font-display text-2xl text-ink">{fmt(power)}</div>
          <div className="mt-1 text-xs text-ghost">{team.members.filter(Boolean).length} / 5 编入</div>
          <button className="mt-2 text-xs text-seam hover:underline" onClick={() => setView('team')}>
            编队 →
          </button>
        </Panel>
        <Panel>
          <div className="label-archive mb-1">征程进度</div>
          <div className="font-display text-2xl text-ink">第 {Math.max(1, save.chapterProgress)} 章</div>
          <div className="mt-1 text-xs text-ghost">
            已通关 {Object.values(save.stages).filter((s) => s.cleared).length} 关
          </div>
          <button className="mt-2 text-xs text-seam hover:underline" onClick={() => setView('map')}>
            继续 →
          </button>
        </Panel>
      </div>

      <Panel className="flex flex-col items-start gap-2 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <div className="label-archive mb-1">拾遗 · 夹缝的残渣</div>
          <div className="text-sm text-mist">
            档案馆已自夹缝打捞 {gleaning.hours.toFixed(1)} 小时：
            <span className="text-ink"> 余烬 {fmt(gleaning.cinder)} · 碎片 {fmt(gleaning.shard)} · 符文尘 {fmt(gleaning.runedust)}</span>
            {gleaning.foundEcho && <span className="text-seam"> · 还拾得一缕残响</span>}
          </div>
        </div>
        <Button variant="seam" disabled={gleaning.hours < 0.05} onClick={collectGleaning}>
          拾取
        </Button>
      </Panel>

      <div>
        <SectionTitle sub="每日刷新">今日归档</SectionTitle>
        <div className="space-y-2">
          {dailies.map((task) => {
            const prog = taskProgress(save, task.id)
            const target = 'gte' in task.condition ? task.condition.gte : 1
            const done = prog >= target
            const claimed = save.tasks.dailyClaimed.includes(task.id)
            return (
              <Panel key={task.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-ink">{task.name}</div>
                  <Bar value={prog} max={target} className="mt-1.5" />
                </div>
                <div className="shrink-0 text-xs text-ghost tabular">
                  {Math.min(prog, target)}/{target}
                </div>
                <Button
                  variant={claimed ? 'ghost' : done ? 'seam' : 'soft'}
                  disabled={!done || claimed}
                  onClick={() => claimTask(task.id)}
                >
                  {claimed ? '已领' : done ? '领取' : '进行中'}
                </Button>
              </Panel>
            )
          })}
        </div>
      </div>
    </div>
  )
}
