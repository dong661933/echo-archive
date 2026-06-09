import { useState } from 'react'
import { CONTENT, getEnemy, getStage } from '../../content'
import { DIFFICULTIES } from '../../content/data/world.seed'
import type { DifficultyTier, Stage } from '../../content/schema'
import { useGame } from '../../state/store'
import { activeTeam, teamPower } from '../../state/selectors'
import { evalCondition } from '../../systems/conditions'
import { Sigil } from '../Sigil'
import { Button, Modal, Panel, SectionTitle } from '../primitives'
import { cn, fmt } from '../visual'

const DIFF_ORDER: DifficultyTier['id'][] = ['whisper', 'echo', 'dirge', 'oblivion']

function unlockedDifficulties(stageProgress: { bestDifficulty: string } | undefined, available: DifficultyTier['id'][]): DifficultyTier['id'][] {
  const best = stageProgress?.bestDifficulty
  const reachedIdx = best ? DIFF_ORDER.indexOf(best as DifficultyTier['id']) : -1
  return available.filter((d) => DIFF_ORDER.indexOf(d) <= reachedIdx + 1)
}

export function MapView() {
  const save = useGame((s) => s.save)
  const start = useGame((s) => s.startBattle)
  const [open, setOpen] = useState<string | null>(null)

  const power = teamPower(save, activeTeam(save))
  const stage = open ? getStage(open) : null

  return (
    <div className="space-y-6">
      <Panel glow>
        <SectionTitle sub={`队伍战力 ${fmt(power)}`}>征程 · 对抗遗忘</SectionTitle>
        <p className="text-pretty text-sm text-mist">
          深入正在被遗忘吞没的世界裂隙。越难的战场，掉落越好。胜利会带回残响、材料与货币，喂养你的队伍。
        </p>
      </Panel>

      {CONTENT.chapters.map((ch) => {
        const cleared = ch.stageIds.filter((sid) => save.stages[sid]?.cleared).length
        return (
          <div key={ch.id}>
            <div className="mb-3 flex items-baseline gap-3">
              <span className="font-display text-xl" style={{ color: `hsl(${ch.hue} 60% 64%)` }}>
                第{ch.id}章 · {ch.name}
              </span>
              <span className="text-xs text-ghost">
                {ch.subtitle} · {cleared}/{ch.stageIds.length}
              </span>
            </div>
            <p className="mb-3 max-w-2xl text-pretty text-sm text-mist/80">{ch.intro}</p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {ch.stageIds.map((sid) => {
                const st = getStage(sid)
                if (!st) return null
                const prog = save.stages[sid]
                const locked = st.unlock ? !evalCondition(save, st.unlock) : false
                return (
                  <button
                    key={sid}
                    disabled={locked}
                    onClick={() => setOpen(sid)}
                    className={cn(
                      'flex items-center gap-3 rounded-xl border p-3 text-left transition-colors',
                      locked
                        ? 'cursor-not-allowed border-line/30 bg-surface/30 opacity-50'
                        : 'border-line/40 bg-surface/50 hover:border-seam/40 hover:bg-surface',
                    )}
                  >
                    <div
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg font-display text-lg',
                        st.kind === 'boss' ? 'bg-danger/15 text-danger' : 'bg-overlay/60 text-mist',
                      )}
                    >
                      {st.kind === 'boss' ? '凶' : st.index}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-ink">{st.name}</span>
                        {st.kind === 'boss' && <span className="text-[10px] text-danger">首领</span>}
                      </div>
                      <div className="line-clamp-1 text-xs text-ghost">{st.description}</div>
                      <div className="mt-0.5 text-[11px] text-ghost">
                        推荐战力 {fmt(st.recommendedPower)} · ☼{st.staminaCost}
                      </div>
                    </div>
                    <div className="shrink-0 text-right text-xs">
                      {locked ? (
                        <span className="text-ghost">未解锁</span>
                      ) : prog?.cleared ? (
                        <span className="text-ember">{'★'.repeat(prog.stars)}{'☆'.repeat(3 - prog.stars)}</span>
                      ) : (
                        <span className="text-seam">未通关</span>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}

      {stage && (
        <StageModal stage={stage} power={power} onClose={() => setOpen(null)} onStart={(d) => {
          if (start(stage.id, d)) setOpen(null)
        }} />
      )}
    </div>
  )
}

function StageModal({
  stage,
  power,
  onClose,
  onStart,
}: {
  stage: Stage
  power: number
  onClose: () => void
  onStart: (d: DifficultyTier['id']) => void
}) {
  const save = useGame((s) => s.save)
  const prog = save.stages[stage.id]
  const unlocked = unlockedDifficulties(prog, stage.difficulties)
  const [diff, setDiff] = useState<DifficultyTier['id']>(unlocked[unlocked.length - 1] ?? 'whisper')

  const enemies = stage.waves.flatMap((w) => w.enemies.map((e) => getEnemy(e.enemyId)).filter(Boolean))

  return (
    <Modal open onClose={onClose} title={stage.name}>
      <p className="text-pretty text-sm text-mist">{stage.description}</p>

      <div className="mt-4">
        <div className="label-archive mb-1.5">将遭遇</div>
        <div className="flex flex-wrap gap-2">
          {enemies.map((en, i) =>
            en ? (
              <div key={i} className="flex items-center gap-1.5 rounded-lg border border-line/40 bg-surface/50 px-2 py-1">
                <Sigil visual={en.visual} size={28} />
                <span className="text-xs text-mist">{en.name}</span>
              </div>
            ) : null,
          )}
        </div>
      </div>

      <div className="mt-4">
        <div className="label-archive mb-1.5">难度</div>
        <div className="flex flex-wrap gap-2">
          {stage.difficulties.map((d) => {
            const meta = DIFFICULTIES[d]
            const ok = unlocked.includes(d)
            return (
              <button
                key={d}
                disabled={!ok}
                onClick={() => setDiff(d)}
                className={cn(
                  'rounded-lg border px-3 py-1.5 text-sm transition-colors',
                  diff === d ? 'border-seam/60 bg-seam/15 text-seam' : 'border-line/40 text-mist',
                  !ok && 'cursor-not-allowed opacity-40',
                )}
              >
                {meta.name}
                <span className="ml-1 text-[10px] text-ghost">×{meta.dropMult}掉落</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-ghost">
        <span>推荐战力 {fmt(stage.recommendedPower)} · 你 {fmt(power)}</span>
        <span>消耗 ☼{stage.staminaCost}</span>
      </div>

      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          再想想
        </Button>
        <Button variant="seam" onClick={() => onStart(diff)}>
          唤醒残响，迎战
        </Button>
      </div>
    </Modal>
  )
}
