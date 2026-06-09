import { useMemo, useState } from 'react'
import { CONTENT, getEcho } from '../../content'
import type { EchoFilter, Recipe } from '../../content/schema'
import { RARITIES } from '../../content/data/rarities'
import { CURRENCIES } from '../../content/data/currencies'
import { useGame } from '../../state/store'
import { echoInputCount, validateFusionSelection } from '../../systems/fusion'
import { Sigil } from '../Sigil'
import { Button, EmptyState, Modal, Panel, RarityChip, SectionTitle } from '../primitives'
import { cn, fmt } from '../visual'
import { audio } from '../../audio/engine'

function matchFilter(echoId: string, filter: EchoFilter): boolean {
  const e = getEcho(echoId)
  if (!e) return false
  if (filter.rarity) {
    const rs = Array.isArray(filter.rarity) ? filter.rarity : [filter.rarity]
    if (!rs.includes(e.rarity)) return false
  }
  if (filter.category) {
    const cs = Array.isArray(filter.category) ? filter.category : [filter.category]
    if (!cs.includes(e.category)) return false
  }
  return true
}

export function FusionView() {
  const fuse = useGame((s) => s.fuse)
  const [recipe, setRecipe] = useState<Recipe | null>(null)
  const recipes = Object.values(CONTENT.recipes).filter((r) => r.kind === 'fusion' && !r.hidden)

  return (
    <div className="space-y-4">
      <Panel glow>
        <SectionTitle sub="把重复与碎片，炼成更稀有的回响">融合 · 残响相融</SectionTitle>
        <p className="text-pretty text-sm text-mist">
          消耗若干残响与催化凝晶，凝成更高稀有度的新残响。重复残响的最佳去处。锁定或编入队伍的残响不会被消耗。
        </p>
      </Panel>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {recipes.map((r) => {
          const out = r.output
          const outRar = out.type === 'echo-random' && out.filter.rarity ? (Array.isArray(out.filter.rarity) ? out.filter.rarity[0] : out.filter.rarity) : undefined
          return (
            <button
              key={r.id}
              onClick={() => setRecipe(r)}
              className="flex flex-col gap-1 rounded-xl border border-line/40 bg-surface/50 p-3 text-left hover:border-seam/40"
            >
              <div className="flex items-center justify-between">
                <span className="text-ink">{r.name}</span>
                {outRar && <RarityChip rarity={outRar} />}
              </div>
              <span className="text-xs text-ghost">{r.description}</span>
              <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-mist">
                {r.inputs.map((inp, i) => (
                  <span key={i} className="rounded bg-overlay/60 px-1.5 py-0.5">
                    {inp.kind === 'currency' && inp.currency
                      ? `${CURRENCIES[inp.currency].symbol}${inp.count}`
                      : `残响 ×${inp.count}${inp.filter?.rarity ? `(${RARITIES[(Array.isArray(inp.filter.rarity) ? inp.filter.rarity[0] : inp.filter.rarity)].name})` : ''}`}
                  </span>
                ))}
              </div>
            </button>
          )
        })}
      </div>

      {recipe && (
        <FuseModal
          recipe={recipe}
          onClose={() => setRecipe(null)}
          onFuse={(uids) => {
            const g = fuse(recipe.id, uids)
            if (g) {
              audio.sfx('fusion')
              setRecipe(null)
            }
          }}
        />
      )}
    </div>
  )
}

function FuseModal({ recipe, onClose, onFuse }: { recipe: Recipe; onClose: () => void; onFuse: (uids: string[]) => void }) {
  const save = useGame((s) => s.save)
  const need = echoInputCount(recipe)
  const echoFilter = recipe.inputs.find((i) => i.kind === 'echo-filter')?.filter ?? {}
  const teamUids = new Set(save.teams.flatMap((t) => t.members.filter(Boolean) as string[]))

  const eligible = useMemo(
    () =>
      Object.values(save.echoes).filter(
        (o) => matchFilter(o.echoId, echoFilter) && !o.locked && !teamUids.has(o.uid),
      ),
    [save.echoes, recipe],
  )

  const [picked, setPicked] = useState<string[]>([])
  const toggle = (uid: string) =>
    setPicked((p) => (p.includes(uid) ? p.filter((x) => x !== uid) : p.length < need ? [...p, uid] : p))

  const valid = picked.length === need && validateFusionSelection(save, recipe, picked).ok
  const reason = picked.length === need ? validateFusionSelection(save, recipe, picked).reason : undefined

  return (
    <Modal open onClose={onClose} title={recipe.name} wide>
      <p className="mb-3 text-sm text-mist">{recipe.description}</p>
      <div className="mb-2 text-xs text-ghost">
        需选 {need} 件材料残响（已选 {picked.length}）。催化将自动从库存扣除。
      </div>
      {eligible.length === 0 ? (
        <EmptyState title="没有符合的材料残响" hint="该配方需要特定稀有度的、未锁定且未编队的残响。" />
      ) : (
        <div className="grid max-h-[50vh] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-5">
          {eligible.map((o) => {
            const e = getEcho(o.echoId)!
            const on = picked.includes(o.uid)
            return (
              <button
                key={o.uid}
                onClick={() => toggle(o.uid)}
                className={cn('flex flex-col items-center gap-1 rounded-lg border p-1.5', on ? 'border-seam bg-seam/10' : 'border-line/40')}
              >
                <Sigil visual={e.visual} rarity={e.rarity} size={42} />
                <span className="line-clamp-1 text-[10px] text-ink">{e.name}</span>
                <span className="text-[9px] text-ghost">Lv.{o.level}</span>
              </button>
            )
          })}
        </div>
      )}
      {reason && <div className="mt-2 text-xs text-warn">{reason}</div>}
      <div className="mt-4 flex items-center justify-between">
        <span className="text-xs text-ghost">
          催化：
          {recipe.inputs
            .filter((i) => i.kind === 'currency')
            .map((i) => `${CURRENCIES[i.currency!].symbol}${i.count}`)
            .join(' ')}
        </span>
        <Button variant="seam" disabled={!valid} onClick={() => onFuse(picked)}>
          融合（消耗 {need} 件）
        </Button>
      </div>
      <div className="mt-2 text-right text-[11px] text-ghost">凝晶催化 {fmt(save.currencies.catalyst)}</div>
    </Modal>
  )
}
