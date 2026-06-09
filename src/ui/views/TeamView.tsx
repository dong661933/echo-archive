import { useMemo, useState } from 'react'
import { getEcho } from '../../content'
import { useGame } from '../../state/store'
import { activeTeam, deriveEcho, teamPower, type DerivedEcho } from '../../state/selectors'
import { Sigil } from '../Sigil'
import { EmptyState, Panel, SectionTitle, Stars } from '../primitives'
import { EchoCard } from '../EchoCard'
import { EchoDetail } from '../EchoDetail'
import { cn, fmt } from '../visual'

type Sort = 'power' | 'level' | 'rarity' | 'new'

export function TeamView() {
  const save = useGame((s) => s.save)
  const renameTeam = useGame((s) => s.renameTeam)
  const [sel, setSel] = useState<string | null>(null)
  const [sort, setSort] = useState<Sort>('power')

  const team = activeTeam(save)
  const power = teamPower(save, team)

  const derivedList = useMemo(() => {
    const arr = Object.values(save.echoes)
      .map((o) => deriveEcho(save, o))
      .filter(Boolean) as DerivedEcho[]
    arr.sort((a, b) => {
      if (sort === 'power') return b.power - a.power
      if (sort === 'level') return b.level - a.level
      if (sort === 'rarity') return b.echo.rarity.localeCompare(a.echo.rarity)
      return b.uid.localeCompare(a.uid)
    })
    return arr
  }, [save, sort])

  return (
    <div className="space-y-5">
      <Panel glow>
        <div className="flex items-center justify-between">
          <input
            value={team.name}
            onChange={(e) => renameTeam(e.target.value)}
            className="bg-transparent font-display text-lg text-ink outline-none"
          />
          <div className="text-sm" style={{ color: 'rgb(var(--c-seam))' }}>
            队伍战力 {fmt(power)}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-5 gap-2">
          {team.members.map((uid, i) => {
            const owned = uid ? save.echoes[uid] : null
            const echo = owned ? getEcho(owned.echoId) : null
            const d = uid ? deriveEcho(save, save.echoes[uid]) : null
            return (
              <button
                key={i}
                onClick={() => uid && setSel(uid)}
                className={cn(
                  'flex aspect-[3/4] flex-col items-center justify-center gap-1 rounded-xl border p-1.5 transition-colors',
                  owned ? 'border-line/50 bg-surface/60 hover:border-seam/40' : 'border-dashed border-line/40 text-ghost',
                )}
              >
                {echo ? (
                  <>
                    <Sigil visual={echo.visual} rarity={echo.rarity} size={48} />
                    <div className="line-clamp-1 text-[11px] text-ink">{echo.name}</div>
                    <div className="flex items-center gap-1 text-[9px] text-ghost">
                      <span className="tabular">Lv.{d?.level}</span>
                      <Stars value={d?.awaken ?? 0} max={echo.maxAwaken} className="text-[8px]" />
                    </div>
                  </>
                ) : (
                  <span className="text-2xl">+</span>
                )}
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-xs text-ghost">点击下方残响 → 详情中可「编入/移出队伍」。属性克制见每件残响详情。</p>
      </Panel>

      <div>
        <SectionTitle sub={`共 ${derivedList.length} 件`}>残响仓库</SectionTitle>
        <div className="mb-3 flex gap-1.5 text-xs">
          {(['power', 'level', 'rarity', 'new'] as Sort[]).map((s) => (
            <button
              key={s}
              onClick={() => setSort(s)}
              className={cn(
                'rounded-full border px-2.5 py-1',
                sort === s ? 'border-seam/50 bg-seam/15 text-seam' : 'border-line/40 text-ghost',
              )}
            >
              {{ power: '按战力', level: '按等级', rarity: '按稀有', new: '按获得' }[s]}
            </button>
          ))}
        </div>
        {derivedList.length === 0 ? (
          <EmptyState title="尚无残响" hint="先去「调谐」唤回第一缕残响。" />
        ) : (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
            {derivedList.map((d) => (
              <EchoCard
                key={d.uid}
                echoId={d.echo.id}
                derived={d}
                onClick={() => setSel(d.uid)}
                selected={team.members.includes(d.uid)}
                badge={
                  team.members.includes(d.uid) ? (
                    <span className="rounded-full bg-seam/80 px-1.5 text-[9px] text-void">队</span>
                  ) : save.echoes[d.uid].locked ? (
                    <span className="text-[10px]">🔒</span>
                  ) : undefined
                }
              />
            ))}
          </div>
        )}
      </div>

      {sel && <EchoDetail uid={sel} onClose={() => setSel(null)} />}
    </div>
  )
}
