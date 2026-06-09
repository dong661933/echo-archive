import { useState } from 'react'
import { PRESTIGE_PERKS } from '../../core/prestige'
import { prestigePreview } from '../../systems/prestige'
import { useGame } from '../../state/store'
import { Button, Modal, Panel, SectionTitle } from '../primitives'
import { cn } from '../visual'

export function PrestigeView() {
  const save = useGame((s) => s.save)
  const buyPerk = useGame((s) => s.buyPerk)
  const doPrestige = useGame((s) => s.doPrestige)
  const [confirm, setConfirm] = useState(false)
  const gain = prestigePreview(save)

  return (
    <div className="space-y-4">
      <Panel glow>
        <SectionTitle sub={`已轮回 ${save.prestige.count} 次 · 轮回点 ${save.prestige.points}`}>轮回 · 向遗忘借一次重来</SectionTitle>
        <p className="text-pretty text-sm text-mist">
          重置残响的成长与征程进度，把这一程的所得，凝成永不褪色的轮回点。图鉴、符文、成就与已铭刻的轮回之力，永久保留。
        </p>
        <div className="mt-3 flex items-center gap-3">
          <Button variant="seam" disabled={gain <= 0} onClick={() => setConfirm(true)}>
            轮回（可得 {gain} 点）
          </Button>
          {gain <= 0 && <span className="text-xs text-ghost">推进更多收集与征程，方可轮回。</span>}
        </div>
      </Panel>

      <div>
        <SectionTitle sub={`可用 ${save.prestige.points} 点`}>轮回之力</SectionTitle>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {PRESTIGE_PERKS.map((p) => {
            const lvl = save.prestige.perks[p.id] ?? 0
            const maxed = lvl >= p.maxLevel
            const cost = maxed ? 0 : p.cost(lvl)
            const affordable = save.prestige.points >= cost
            return (
              <div key={p.id} className="rounded-xl border border-line/40 bg-surface/50 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-ink">{p.name}</span>
                  <span className="text-xs text-ghost">
                    {lvl}/{p.maxLevel}
                  </span>
                </div>
                <div className="mt-0.5 text-xs text-mist">{p.desc}</div>
                <div className="mt-2 flex items-center gap-1">
                  {Array.from({ length: p.maxLevel }).map((_, i) => (
                    <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < lvl ? 'bg-seam' : 'bg-void/60')} />
                  ))}
                </div>
                <Button
                  variant={maxed ? 'ghost' : 'primary'}
                  className="mt-2 w-full"
                  disabled={maxed || !affordable}
                  onClick={() => buyPerk(p.id)}
                >
                  {maxed ? '已满' : `铭刻（${cost} 点）`}
                </Button>
              </div>
            )
          })}
        </div>
      </div>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="确认轮回？">
        <p className="text-pretty text-sm text-mist">
          这将<strong className="text-warn">重置所有残响的等级与觉醒、卸下全部符文、清空征程进度</strong>，并把货币归零至基线。
          作为交换，你将获得 <span className="text-seam">{gain}</span> 枚轮回点。
          <br />
          <span className="text-ghost">图鉴收藏、符文本体、成就与轮回之力会被保留。</span>
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirm(false)}>
            再想想
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              doPrestige()
              setConfirm(false)
            }}
          >
            确认轮回
          </Button>
        </div>
      </Modal>
    </div>
  )
}
