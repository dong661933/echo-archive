import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { audio } from '../../audio/engine'
import { CONTENT, getEcho, getPool } from '../../content'
import { RARITIES } from '../../content/data/rarities'
import { useGame } from '../../state/store'
import { Sigil } from '../Sigil'
import { Button, Panel, RarityChip, Bar, SectionTitle, CurrencyPill } from '../primitives'
import { cn, fmt, rarityColor } from '../visual'
import type { PullSession } from '../../systems/gacha'

export function GachaView() {
  const save = useGame((s) => s.save)
  const doPull = useGame((s) => s.doPull)
  const lastPull = useGame((s) => s.lastPull)
  const clearLastPull = useGame((s) => s.clearLastPull)
  const pools = Object.values(CONTENT.pools).filter((p) => !p.eventId || true)
  const [active, setActive] = useState(pools[0]?.id ?? 'pool.standard')
  const pool = getPool(active)!

  const remaining = useMemo(() => {
    const prog = save.pools[active]
    return pool.entries.filter(
      (e) => !save.codex[e.echoId]?.discovered && !(prog?.obtained.includes(e.echoId)),
    ).length
  }, [active, pool, save.codex, save.pools])

  const pity = save.pools[active]?.pity ?? 0
  const tuning = save.currencies.tuning
  const single = pool.cost
  const multi = pool.multiCost ?? pool.cost * 10

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {pools.map((p) => (
          <button
            key={p.id}
            onClick={() => setActive(p.id)}
            className={cn(
              'rounded-lg border px-3 py-1.5 text-sm transition-colors',
              active === p.id ? 'border-seam/50 bg-seam/15 text-seam' : 'border-line/40 text-ghost hover:text-ink',
            )}
          >
            {p.name}
          </button>
        ))}
      </div>

      <Panel glow className="relative overflow-hidden">
        <div className="veil">
          <SectionTitle sub={pool.kind === 'beginner' ? '新守馆人专属' : '常驻'}>{pool.name}</SectionTitle>
          <p className="text-pretty text-sm text-mist">{pool.description}</p>

          {pool.rateUp && pool.rateUp.length > 0 && (
            <div className="mt-3 flex items-center gap-2">
              <span className="text-xs text-ghost">本期共鸣：</span>
              {pool.rateUp.map((id) => {
                const e = getEcho(id)
                return e ? (
                  <span key={id} className="flex items-center gap-1 text-sm" style={{ color: rarityColor(e.rarity) }}>
                    <Sigil visual={e.visual} rarity={e.rarity} size={28} showGlyph={false} />
                    {e.name}
                  </span>
                ) : null
              })}
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <Info label="池中可得" value={`${remaining} 件`} />
            <Info label="保底进度" value={`${pity} / ${pool.pity.hard}`} />
            <Info label="保底档" value={RARITIES[pool.pity.rarityFloor].name} />
            <Info label="抽空之后" value={pool.onEmpty === 'both' ? '碎片+轮换' : pool.onEmpty === 'shards' ? '转碎片' : '轮换'} />
          </div>
          <Bar value={pity} max={pool.pity.hard} className="mt-2" color="rgb(var(--c-ember))" />

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Button variant="primary" disabled={tuning < single || remaining === 0} onClick={() => doPull(active, 1)}>
              调谐 ×1（⌇{single}）
            </Button>
            <Button variant="seam" disabled={tuning < multi || remaining === 0} onClick={() => doPull(active, 10)}>
              调谐 ×10（⌇{multi}）
            </Button>
            <CurrencyPill currency="tuning" amount={tuning} className="ml-auto" />
          </div>
          {remaining === 0 && <div className="mt-2 text-xs text-ember">此池已被你唤尽——再调谐将转化为回响碎片。</div>}
        </div>
      </Panel>

      {/* 概率说明 */}
      <Panel>
        <div className="label-archive mb-2">调谐出率</div>
        <div className="flex flex-wrap gap-3 text-xs">
          {Object.entries(pool.rates).map(([r, p]) => (
            <span key={r} style={{ color: RARITIES[r as keyof typeof RARITIES].color }}>
              {RARITIES[r as keyof typeof RARITIES].name} {(Number(p) * 100).toFixed(1)}%
            </span>
          ))}
        </div>
      </Panel>

      <AnimatePresence>
        {lastPull && lastPull.poolId === active && (
          <GachaReveal session={lastPull.session} onClose={clearLastPull} />
        )}
      </AnimatePresence>
    </div>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line/30 bg-surface/40 px-2.5 py-2">
      <div className="text-ghost">{label}</div>
      <div className="mt-0.5 text-ink">{value}</div>
    </div>
  )
}

function GachaReveal({ session, onClose }: { session: PullSession; onClose: () => void }) {
  const echoes = session.outcomes
    .filter((o) => o.kind === 'echo' && o.echoId)
    .map((o) => ({ echo: getEcho(o.echoId!)!, rarity: o.rarity! }))
  const empties = session.outcomes.filter((o) => o.kind === 'empty').length
  const best = session.bestRarity

  useEffect(() => {
    audio.sfx('pull', { rarityTier: best ? RARITIES[best].tier : 0 })
  }, [best])

  return (
    <motion.div
      className="fixed inset-0 z-[65] flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-void/90 backdrop-blur-md" />
      <motion.div
        className="relative z-10 max-h-[86vh] w-full max-w-2xl overflow-y-auto"
        initial={{ scale: 0.96, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 text-center">
          <div className="label-archive">显形</div>
          <h3 className="font-display text-xl seam-text" style={best ? { color: rarityColor(best) } : undefined}>
            {echoes.length ? `归档 ${echoes.length} 缕残响` : '残响已尽，化作碎片'}
          </h3>
        </div>

        {echoes.length > 0 && (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {echoes.map((r, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 18, scale: 0.8 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: i * 0.12, type: 'spring', stiffness: 280, damping: 22 }}
                className="flex flex-col items-center gap-1.5"
              >
                <div className="relative">
                  <div
                    className="absolute inset-0 animate-breathe rounded-full blur-xl"
                    style={{ background: rarityColor(r.rarity), opacity: 0.4 }}
                  />
                  <Sigil visual={r.echo.visual} rarity={r.rarity} size={84} animated />
                </div>
                <div className="text-center text-xs text-ink">{r.echo.name}</div>
                <RarityChip rarity={r.rarity} />
              </motion.div>
            ))}
          </div>
        )}

        {empties > 0 && (
          <div className="mt-4 text-center text-sm text-ember">
            {empties} 次调谐唤到空响，已转化为回响碎片。
          </div>
        )}

        <div className="mt-6 flex justify-center">
          <Button variant="seam" onClick={onClose}>
            收入档案（共归档 {fmt(echoes.length)} 件）
          </Button>
        </div>
      </motion.div>
    </motion.div>
  )
}
