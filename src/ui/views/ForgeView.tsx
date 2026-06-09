import { useMemo, useState } from 'react'
import { useGame } from '../../state/store'
import { deriveEcho, type DerivedEcho } from '../../state/selectors'
import { levelCap, maxAffordableLevel, stepCost } from '../../systems/forge'
import { Sigil } from '../Sigil'
import { Button, EmptyState, Panel, SectionTitle, Stars } from '../primitives'
import { EchoDetail } from '../EchoDetail'
import { fmt } from '../visual'
import { CURRENCIES } from '../../content/data/currencies'

export function ForgeView() {
  const save = useGame((s) => s.save)
  const forge = useGame((s) => s.forge)
  const [sel, setSel] = useState<string | null>(null)

  const list = useMemo(() => {
    return (Object.values(save.echoes).map((o) => deriveEcho(save, o)).filter(Boolean) as DerivedEcho[]).sort(
      (a, b) => b.power - a.power,
    )
  }, [save])

  return (
    <div className="space-y-4">
      <Panel glow>
        <SectionTitle sub="消耗余烬升级 · 每 10 级需碎片突破">锻造 · 唤醒沉睡的力量</SectionTitle>
        <p className="text-pretty text-sm text-mist">
          以余烬温养残响，使其等级提升；越往后越需要回响碎片以突破。等级上限由觉醒阶决定。
        </p>
        <div className="mt-2 flex gap-3 text-xs text-ghost">
          <span>{CURRENCIES.cinder.symbol} 余烬 {fmt(save.currencies.cinder)}</span>
          <span>{CURRENCIES.shard.symbol} 碎片 {fmt(save.currencies.shard)}</span>
        </div>
      </Panel>

      {list.length === 0 ? (
        <EmptyState title="尚无可锻造的残响" hint="先去调谐或征程收集残响。" />
      ) : (
        <div className="space-y-2">
          {list.map((d) => {
            const cap = levelCap(d.echo, d.awaken)
            const atCap = d.level >= cap
            const cost = atCap ? null : stepCost(d.echo, d.level)
            const affordable = maxAffordableLevel(save, d.uid)
            return (
              <Panel key={d.uid} className="flex items-center gap-3 py-3">
                <button onClick={() => setSel(d.uid)} className="shrink-0">
                  <Sigil visual={d.echo.visual} rarity={d.echo.rarity} size={48} />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-ink">{d.echo.name}</span>
                    <Stars value={d.awaken} max={d.echo.maxAwaken} className="text-[10px]" />
                  </div>
                  <div className="text-xs text-ghost tabular">
                    Lv.{d.level}/{cap} · 战力 {fmt(d.power)}
                    {cost && <span className="ml-2 text-mist">下一级 ✺{fmt(cost.cinder)}{cost.shard ? ` ◈${cost.shard}` : ''}</span>}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <Button
                    variant="soft"
                    disabled={atCap || !cost || save.currencies.cinder < cost.cinder || (cost.shard > 0 && save.currencies.shard < cost.shard)}
                    onClick={() => forge(d.uid)}
                  >
                    +1
                  </Button>
                  <Button variant="primary" disabled={atCap || affordable <= d.level} onClick={() => forge(d.uid, affordable)}>
                    至 Lv.{Math.min(affordable, cap)}
                  </Button>
                </div>
              </Panel>
            )
          })}
        </div>
      )}

      {sel && <EchoDetail uid={sel} onClose={() => setSel(null)} />}
    </div>
  )
}
