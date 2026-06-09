import { useMemo, useState } from 'react'
import { CONTENT, getEcho } from '../../content'
import { useGame } from '../../state/store'
import { Button, EmptyState, Panel, SectionTitle } from '../primitives'
import { cn } from '../visual'

export function ArchiveView() {
  const save = useGame((s) => s.save)
  const showFragment = useGame((s) => s.showFragment)
  const [tab, setTab] = useState<'main' | 'resonance' | 'whisper'>('main')

  const seen = new Set(save.narrativeSeen)
  const mains = useMemo(
    () => Object.values(CONTENT.narrative).filter((f) => f.thread === 'main').sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [],
  )
  const resonances = useMemo(() => Object.values(CONTENT.narrative).filter((f) => f.thread === 'resonance'), [])
  const whispers = useMemo(
    () =>
      Object.keys(save.codex)
        .filter((id) => save.codex[id]?.discovered)
        .map((id) => getEcho(id))
        .filter((e) => e?.whisper)
        .slice(0, 60),
    [save.codex],
  )

  return (
    <div className="space-y-4">
      <Panel glow>
        <SectionTitle sub="随收集与对战，逐页揭开">档案 · 被遗忘者的故事</SectionTitle>
        <p className="text-pretty text-sm text-mist">这里收录你已揭开的世界真相、共鸣碎片，以及残响们对你说过的低语。</p>
      </Panel>

      <div className="flex gap-2">
        <button onClick={() => setTab('main')} className={tabCls(tab === 'main')}>主线</button>
        <button onClick={() => setTab('resonance')} className={tabCls(tab === 'resonance')}>共鸣碎片</button>
        <button onClick={() => setTab('whisper')} className={tabCls(tab === 'whisper')}>残响低语</button>
      </div>

      {tab === 'main' && (
        <div className="space-y-2">
          {mains.map((f) => {
            const isSeen = seen.has(f.id)
            return (
              <Panel key={f.id} className={cn('flex items-center gap-3', !isSeen && 'opacity-55')}>
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-ink">{isSeen ? f.title : '未揭示的篇章'}</div>
                  <div className="line-clamp-1 text-xs text-ghost">
                    {isSeen ? `${f.speaker ?? ''} · ${f.body.slice(0, 24)}…` : '继续征程与收集，以揭开此页。'}
                  </div>
                </div>
                {isSeen && (
                  <Button variant="soft" onClick={() => showFragment(f.id)}>
                    重读
                  </Button>
                )}
              </Panel>
            )
          })}
        </div>
      )}

      {tab === 'resonance' && (
        <div className="space-y-2">
          {resonances.filter((f) => seen.has(f.id)).length === 0 ? (
            <EmptyState title="尚无共鸣碎片" hint="集齐共鸣套组以解锁。" />
          ) : (
            resonances
              .filter((f) => seen.has(f.id))
              .map((f) => (
                <Panel key={f.id} className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-ink">{f.title}</div>
                    <div className="line-clamp-1 text-xs text-ghost">{f.body.slice(0, 28)}…</div>
                  </div>
                  <Button variant="soft" onClick={() => showFragment(f.id)}>
                    重读
                  </Button>
                </Panel>
              ))
          )}
        </div>
      )}

      {tab === 'whisper' && (
        <div className="space-y-2">
          {whispers.length === 0 ? (
            <EmptyState title="还没有残响向你低语" hint="收集更多残响。" />
          ) : (
            whispers.map((e) =>
              e ? (
                <Panel key={e.id} className="py-3">
                  <div className="text-xs text-ghost">{e.name}</div>
                  <div className="text-pretty italic text-seam-soft">「{e.whisper}」</div>
                </Panel>
              ) : null,
            )
          )}
        </div>
      )}
    </div>
  )
}

function tabCls(active: boolean): string {
  return cn('rounded-lg border px-3 py-1.5 text-sm', active ? 'border-seam/50 bg-seam/15 text-seam' : 'border-line/40 text-ghost')
}
