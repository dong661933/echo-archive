import { useMemo, useState } from 'react'
import { CONTENT } from '../../content'
import type { CurrencyId } from '../../content/schema'
import { CURRENCIES } from '../../content/data/currencies'
import { useGame } from '../../state/store'
import { conditionProgress } from '../../systems/conditions'
import { taskProgress } from '../../systems/progress'
import { Bar, Button, Panel, SectionTitle } from '../primitives'
import { cn } from '../visual'

function rewardText(reward: { type: string; currency?: CurrencyId; amount?: number | [number, number] }[]): string {
  return reward
    .map((r) =>
      r.type === 'currency' && r.currency
        ? `${CURRENCIES[r.currency].symbol}${Array.isArray(r.amount) ? r.amount[0] : r.amount}`
        : '奖励',
    )
    .join(' ')
}

export function AchievementsView() {
  const save = useGame((s) => s.save)
  const claimAch = useGame((s) => s.claimAchievement)
  const claimTask = useGame((s) => s.claimTask)
  const [tab, setTab] = useState<'ach' | 'task'>('ach')

  const series = useMemo(() => {
    const groups: Record<string, typeof CONTENT.achievements[string][]> = {}
    for (const a of Object.values(CONTENT.achievements)) {
      const key = a.series ?? a.category
      ;(groups[key] ??= []).push(a)
    }
    for (const k of Object.keys(groups)) groups[k].sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0))
    return groups
  }, [])

  const unlockedCount = Object.values(save.achievements).filter((a) => a.unlocked).length
  const totalAch = Object.keys(CONTENT.achievements).length

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button onClick={() => setTab('ach')} className={tabCls(tab === 'ach')}>
          成就 {unlockedCount}/{totalAch}
        </button>
        <button onClick={() => setTab('task')} className={tabCls(tab === 'task')}>
          每日 / 每周
        </button>
      </div>

      {tab === 'ach' ? (
        <div className="space-y-4">
          {Object.entries(series).map(([key, list]) => (
            <Panel key={key}>
              <div className="mb-2 label-archive">{key}</div>
              <div className="space-y-1.5">
                {list.map((a) => {
                  const st = save.achievements[a.id]
                  const prog = conditionProgress(save, a.condition)
                  return (
                    <div key={a.id} className="flex items-center gap-3 rounded-lg border border-line/30 bg-surface/40 px-3 py-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-sm">
                          <span className={st?.unlocked ? 'text-ink' : 'text-mist'}>{a.name}</span>
                          {st?.unlocked && !st.claimed && <span className="text-[10px] text-seam">可领取</span>}
                        </div>
                        <div className="text-xs text-ghost">{a.description}</div>
                        {!st?.unlocked && <Bar value={prog} max={1} className="mt-1" height={4} />}
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-[11px] text-ember">{rewardText(a.reward)}</div>
                        <Button
                          variant={st?.claimed ? 'ghost' : st?.unlocked ? 'seam' : 'soft'}
                          disabled={!st?.unlocked || st.claimed}
                          onClick={() => claimAch(a.id)}
                          className="mt-1 px-2.5 py-1 text-xs"
                        >
                          {st?.claimed ? '已领' : st?.unlocked ? '领取' : '未达成'}
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </Panel>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          <Panel>
            <SectionTitle sub={`活跃度 ${save.tasks.activity}`}>每日</SectionTitle>
            <TaskList period="daily" save={save} onClaim={claimTask} />
          </Panel>
          <Panel>
            <SectionTitle>每周</SectionTitle>
            <TaskList period="weekly" save={save} onClaim={claimTask} />
          </Panel>
        </div>
      )}
    </div>
  )
}

function TaskList({
  period,
  save,
  onClaim,
}: {
  period: 'daily' | 'weekly'
  save: import('../../state/types').SaveState
  onClaim: (id: string) => void
}) {
  const tasks = CONTENT.tasks.filter((t) => t.period === period)
  const claimedList = period === 'daily' ? save.tasks.dailyClaimed : save.tasks.weeklyClaimed
  return (
    <div className="space-y-1.5">
      {tasks.map((task) => {
        const prog = taskProgress(save, task.id)
        const target = 'gte' in task.condition ? task.condition.gte : 1
        const done = prog >= target
        const claimed = claimedList.includes(task.id)
        return (
          <div key={task.id} className="flex items-center gap-3 rounded-lg border border-line/30 bg-surface/40 px-3 py-2">
            <div className="min-w-0 flex-1">
              <div className="text-sm text-ink">{task.name}</div>
              <Bar value={Math.min(prog, target)} max={target} className="mt-1" height={4} />
            </div>
            <div className="shrink-0 text-right">
              <div className="text-[11px] text-ember">{rewardText(task.reward)}</div>
              <Button
                variant={claimed ? 'ghost' : done ? 'seam' : 'soft'}
                disabled={!done || claimed}
                onClick={() => onClaim(task.id)}
                className="mt-1 px-2.5 py-1 text-xs"
              >
                {claimed ? '已领' : done ? '领取' : `${Math.min(prog, target)}/${target}`}
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function tabCls(active: boolean): string {
  return cn('rounded-lg border px-3 py-1.5 text-sm', active ? 'border-seam/50 bg-seam/15 text-seam' : 'border-line/40 text-ghost')
}
