import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { getStage } from '../../content'
import { useGame } from '../../state/store'
import { Sigil } from '../Sigil'
import { Button } from '../primitives'
import { cn, fmt } from '../visual'
import type { BattleEvent, BattleSim, BattleUnit } from '../../systems/battle/engine'
import { summarizeGrants } from '../../systems/reward'
import { currencyMeta, rarityColor } from '../visual'
import { getEcho } from '../../content'
import { audio } from '../../audio/engine'

const STATUS_GLYPH: Record<string, string> = {
  burn: '焰', corrode: '蚀', bleed: '血', freeze: '冻', silence: '默', stun: '眩',
  atkUp: '攻↑', atkDown: '攻↓', defUp: '防↑', defDown: '防↓', spdUp: '速↑', spdDown: '速↓',
  shield: '盾', regen: '愈', vuln: '伤', mark: '印', evade: '避', taunt: '嘲', cleanseImmune: '净',
}

function UnitCard({ u, active, targetable, onClick }: { u: BattleUnit; active: boolean; targetable?: boolean; onClick?: () => void }) {
  const hpPct = (u.hp / u.maxHp) * 100
  const color = u.side === 'ally' ? 'rgb(var(--c-seam))' : 'rgb(var(--c-danger))'
  return (
    <motion.button
      layout
      onClick={onClick}
      animate={active ? { scale: 1.06 } : { scale: 1 }}
      className={cn(
        'relative flex w-[88px] flex-col items-center gap-1 rounded-xl border p-1.5 transition-all',
        active ? 'border-seam shadow-seam' : 'border-line/40',
        !u.alive && 'opacity-30 grayscale',
        targetable && 'cursor-crosshair ring-2 ring-danger/60',
      )}
    >
      <div className="relative">
        <Sigil visual={u.visual} size={48} showGlyph />
        {u.isBoss && <span className="absolute -right-1 -top-1 text-[10px] text-danger">凶</span>}
      </div>
      <div className="line-clamp-1 w-full text-center text-[10px] text-ink">{u.name}</div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-void/70">
        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${hpPct}%`, background: color }} />
      </div>
      <div className="h-1 w-full overflow-hidden rounded-full bg-void/70">
        <div className="h-full rounded-full bg-ember transition-all duration-300" style={{ width: `${u.ult}%` }} />
      </div>
      {u.statuses.length > 0 && (
        <div className="flex max-w-full flex-wrap justify-center gap-0.5">
          {u.statuses.slice(0, 4).map((s) => (
            <span key={s.uid} className="rounded bg-overlay/70 px-1 text-[8px] text-mist">
              {STATUS_GLYPH[s.kind] ?? s.kind}
            </span>
          ))}
        </div>
      )}
    </motion.button>
  )
}

function logLine(sim: BattleSim, e: BattleEvent): string | null {
  const name = (id: string) => sim.byId(id)?.name ?? '？'
  switch (e.t) {
    case 'cast':
      return `${name(e.unitId)} 施放「${e.skillName}」`
    case 'hit': {
      const eff = e.effect === 'strong' ? ' · 克制!' : e.effect === 'weak' ? ' · 被克' : ''
      return `　${name(e.targetId)} 受 ${fmt(e.amount)}${e.crit ? ' 暴击' : ''}${eff}${e.shielded ? `（盾挡${fmt(e.shielded)}）` : ''}`
    }
    case 'heal':
      return `　${name(e.targetId)} 回复 ${fmt(e.amount)}`
    case 'status':
      return `　${name(e.targetId)} 陷入 ${STATUS_GLYPH[e.kind] ?? e.kind}`
    case 'tick':
      return `${name(e.unitId)} 因 ${STATUS_GLYPH[e.kind] ?? e.kind} 损 ${fmt(e.value)}`
    case 'down':
      return `${name(e.unitId)} 湮灭于遗忘`
    case 'wave':
      return `— 新的遗忘自裂隙涌来 —`
    case 'skip':
      return `${name(e.unitId)} 被${e.reason === 'freeze' ? '冻结' : '眩晕'}，无法行动`
    case 'ult':
      return `${name(e.unitId)} 的回响积满了`
    default:
      return null
  }
}

export function BattleView() {
  const battle = useGame((s) => s.battle)
  const battleStep = useGame((s) => s.battleStep)
  const leaveBattle = useGame((s) => s.leaveBattle)
  const settings = useGame((s) => s.save.settings)
  const [auto, setAuto] = useState(settings.autoBattle)
  const [speed, setSpeed] = useState<1 | 2 | 3>(settings.battleSpeed)
  const [pendingSkill, setPendingSkill] = useState<string | null>(null)
  const logRef = useRef<HTMLDivElement>(null)
  const sfxIdx = useRef(0)

  const sim = battle?.sim ?? null
  const over = battle?.over ?? false

  // 战斗音效：跟随新事件；自动速通(整批一次性追加)则只播结束音，避免轰鸣
  useEffect(() => {
    if (!battle) return
    const log = battle.log
    const newCount = log.length - sfxIdx.current
    if (newCount > 0 && newCount <= 14) {
      for (let i = sfxIdx.current; i < log.length; i++) {
        const e = log[i]
        if (e.t === 'hit') audio.sfx(e.crit ? 'crit' : 'hit')
        else if (e.t === 'down') audio.sfx('down')
        else if (e.t === 'cast' && e.kind === 'ultimate') audio.sfx('ult')
        else if (e.t === 'heal') audio.sfx('heal')
      }
    }
    const last = log[log.length - 1]
    if (last && last.t === 'end') audio.sfx(last.winner === 'ally' ? 'victory' : 'down')
    sfxIdx.current = log.length
  }, [battle, battle?.tick])

  // 自动播放循环
  useEffect(() => {
    if (!battle || over || !sim) return
    const actor = sim.nextActor()
    const manualTurn = !auto && actor?.side === 'ally'
    if (manualTurn) return
    const delay = 700 / speed
    const id = setTimeout(() => battleStep(), delay)
    return () => clearTimeout(id)
  }, [battle, over, sim, auto, speed, battleStep, battle?.tick])

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [battle?.tick])

  if (!battle || !sim) return null
  const stage = getStage(battle.stageId)
  const actor = !over ? sim.nextActor() : null
  const manualTurn = !auto && actor?.side === 'ally' && actor.alive

  const recentLog = battle.log
    .map((e) => ({ e, line: logLine(sim, e) }))
    .filter((x) => x.line)
    .slice(-40)

  const legal = manualTurn && actor ? sim.legalActions(actor) : []
  const needTarget = pendingSkill && actor ? actor.skills.find((s) => s.id === pendingSkill)?.target === 'enemy' : false

  const doSkill = (skillId: string) => {
    const sk = actor?.skills.find((s) => s.id === skillId)
    if (sk?.target === 'enemy') {
      setPendingSkill(skillId)
    } else {
      battleStep({ skillId })
      setPendingSkill(null)
    }
  }

  return (
    <motion.div
      className="fixed inset-0 z-40 flex flex-col bg-abyss/95 backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* 顶部 */}
      <div className="flex items-center justify-between border-b border-line/40 px-4 py-2">
        <div className="text-sm text-mist">
          {stage?.name} · <span className="text-ghost">回合 {sim.turnCount}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={() => setAuto((a) => !a)}>
            {auto ? '自动 ●' : '手动 ○'}
          </Button>
          <Button variant="ghost" onClick={() => setSpeed((s) => (s === 3 ? 1 : ((s + 1) as 1 | 2 | 3)))}>
            {speed}×
          </Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        {/* 敌方 */}
        <div className="flex flex-wrap items-start justify-center gap-2 p-3">
          {sim.enemies().map((u) => (
            <UnitCard
              key={u.id}
              u={u}
              active={actor?.id === u.id}
              targetable={Boolean(needTarget) && u.alive}
              onClick={needTarget && u.alive ? () => { battleStep({ skillId: pendingSkill!, targetId: u.id }); setPendingSkill(null) } : undefined}
            />
          ))}
        </div>

        {/* 战报 */}
        <div ref={logRef} className="mx-auto my-1 max-h-40 w-full max-w-lg flex-1 overflow-y-auto px-4 text-center text-xs leading-relaxed text-mist/80">
          {recentLog.map(({ line }, i) => (
            <div key={i} className={line?.startsWith('　') ? 'text-ghost' : ''}>
              {line}
            </div>
          ))}
        </div>

        {/* 我方 */}
        <div className="flex flex-wrap items-end justify-center gap-2 p-3">
          {sim.allies().map((u) => (
            <UnitCard key={u.id} u={u} active={actor?.id === u.id} />
          ))}
        </div>
      </div>

      {/* 手动出招 */}
      {manualTurn && actor && !over && (
        <div className="border-t border-line/40 bg-surface/60 p-3">
          <div className="mb-1.5 text-center text-xs text-ghost">
            {needTarget ? '选择一个目标' : `${actor.name} 的回合`}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {needTarget ? (
              <Button variant="ghost" onClick={() => setPendingSkill(null)}>取消</Button>
            ) : (
              legal.map((a) => {
                const sk = actor.skills.find((s) => s.id === a.skillId)!
                return (
                  <Button key={a.skillId} variant={sk.kind === 'ultimate' ? 'seam' : 'soft'} onClick={() => doSkill(a.skillId)}>
                    {sk.name}
                  </Button>
                )
              })
            )}
          </div>
        </div>
      )}

      {/* 结算 */}
      <AnimatePresence>
        {over && battle.summary && <Result onLeave={leaveBattle} />}
      </AnimatePresence>
    </motion.div>
  )
}

function Result({ onLeave }: { onLeave: () => void }) {
  const battle = useGame((s) => s.battle)!
  const sum = battle.summary!
  const win = sum.winner === 'ally'
  const g = summarizeGrants(sum.grants)

  return (
    <motion.div
      className="absolute inset-0 z-10 flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <div className="absolute inset-0 bg-void/85 backdrop-blur" />
      <motion.div
        className="panel relative z-10 w-full max-w-md p-6 text-center"
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 280, damping: 24 }}
      >
        <div className="label-archive mb-1">{win ? '遗忘退散' : '功亏一篑'}</div>
        <h2 className="font-display text-3xl seam-text">{win ? '胜利' : '败北'}</h2>
        {win && (
          <>
            <div className="my-3 text-2xl text-ember">{'★'.repeat(sum.stars)}{'☆'.repeat(3 - sum.stars)}</div>
            {sum.firstClear && <div className="mb-2 text-xs text-seam">首次通关额外馈赠</div>}
            <div className="mx-auto max-w-xs space-y-2 text-sm">
              {Object.entries(g.currencies).length > 0 && (
                <div className="flex flex-wrap justify-center gap-2">
                  {Object.entries(g.currencies).map(([c, n]) => (
                    <span key={c} className="rounded-full border border-line/40 bg-surface/60 px-2 py-0.5 text-xs">
                      <span style={{ color: `hsl(${currencyMeta(c as never).hue} 70% 62%)` }}>{currencyMeta(c as never).symbol}</span>{' '}
                      {fmt(n as number)}
                    </span>
                  ))}
                </div>
              )}
              {g.echoes.length > 0 && (
                <div className="flex flex-wrap justify-center gap-2">
                  {g.echoes.map((e, i) => {
                    const echo = getEcho(e.echoId)
                    return echo ? (
                      <div key={i} className="flex flex-col items-center">
                        <Sigil visual={echo.visual} rarity={echo.rarity} size={40} />
                        <span className="text-[10px]" style={{ color: rarityColor(echo.rarity) }}>
                          {echo.name}{e.isNew ? ' · 新' : ''}
                        </span>
                      </div>
                    ) : null
                  })}
                </div>
              )}
              {g.runes > 0 && <div className="text-xs text-mist">获得 {g.runes} 枚符文</div>}
              {win && g.echoes.length === 0 && Object.keys(g.currencies).length === 0 && (
                <div className="text-xs text-ghost">此役无额外掉落</div>
              )}
            </div>
          </>
        )}
        <div className="mt-6 flex justify-center gap-2">
          <Button variant="seam" onClick={onLeave}>
            返回征程
          </Button>
        </div>
      </motion.div>
    </motion.div>
  )
}
