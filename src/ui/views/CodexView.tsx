import { useMemo, useState } from 'react'
import { allEchoes } from '../../content'
import { CATEGORY_IDS, RARITY_IDS, type CategoryId, type RarityId } from '../../content/schema'
import { useGame } from '../../state/store'
import { deriveEcho, discoveredCount, type DerivedEcho } from '../../state/selectors'
import { Bar, Button, EmptyState, Panel, SectionTitle } from '../primitives'
import { EchoCard } from '../EchoCard'
import { EchoDetail } from '../EchoDetail'
import { CATEGORIES } from '../../content/data/categories'
import { RARITIES } from '../../content/data/rarities'

const PAGE = 96

function chip(active: boolean): string {
  return `shrink-0 rounded-full border px-2.5 py-1 text-xs transition-colors ${
    active ? 'border-seam/50 bg-seam/15 text-seam' : 'border-line/40 text-ghost hover:text-ink'
  }`
}

export function CodexView() {
  const save = useGame((s) => s.save)
  const [cat, setCat] = useState<CategoryId | 'all'>('all')
  const [rar, setRar] = useState<RarityId | 'all'>('all')
  const [onlyOwned, setOnlyOwned] = useState(false)
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [sel, setSel] = useState<{ uid?: string; echoId?: string } | null>(null)

  const ownedByEcho = useMemo(() => {
    const uid: Record<string, string> = {}
    const der: Record<string, DerivedEcho | null> = {}
    for (const o of Object.values(save.echoes)) {
      uid[o.echoId] = o.uid
      der[o.echoId] = deriveEcho(save, o)
    }
    return { uid, der }
  }, [save])

  const list = useMemo(() => {
    return allEchoes()
      .filter((e) => (cat === 'all' ? true : e.category === cat))
      .filter((e) => (rar === 'all' ? true : e.rarity === rar))
      .filter((e) => (onlyOwned ? save.codex[e.id]?.discovered : true))
      .filter((e) =>
        q ? e.name.includes(q) || (e.origin ?? '').includes(q) || e.tags.some((t) => t.includes(q)) : true,
      )
      .sort((a, b) => {
        const da = save.codex[a.id]?.discovered ? 0 : 1
        const db = save.codex[b.id]?.discovered ? 0 : 1
        if (da !== db) return da - db
        return RARITIES[b.rarity].tier - RARITIES[a.rarity].tier
      })
  }, [cat, rar, onlyOwned, q, save.codex])

  const discovered = discoveredCount(save)
  const total = allEchoes().length
  const shown = list.slice(0, limit)

  return (
    <div className="space-y-4">
      <Panel>
        <SectionTitle sub={`${discovered} / ${total} · ${total ? ((discovered / total) * 100).toFixed(1) : 0}%`}>
          图鉴 · 万物的残响
        </SectionTitle>
        <Bar value={discovered} max={total} height={8} />
        <p className="mt-2 text-xs text-ghost">收录你触碰过的每一件残响。未发现者只余剪影。</p>
      </Panel>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button onClick={() => setCat('all')} className={chip(cat === 'all')}>
            全部相
          </button>
          {CATEGORY_IDS.map((c) => (
            <button key={c} onClick={() => setCat(c)} className={chip(cat === c)}>
              <span style={{ color: `hsl(${CATEGORIES[c].hue} 62% 62%)` }}>{CATEGORIES[c].name}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button onClick={() => setRar('all')} className={chip(rar === 'all')}>
            全部阶
          </button>
          {RARITY_IDS.map((r) => (
            <button
              key={r}
              onClick={() => setRar(r)}
              className={chip(rar === r)}
              style={rar === r ? { color: RARITIES[r].color } : undefined}
            >
              {RARITIES[r].name}
            </button>
          ))}
          <button onClick={() => setOnlyOwned((v) => !v)} className={chip(onlyOwned)}>
            仅已得
          </button>
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setLimit(PAGE)
            }}
            placeholder="搜名字/来历…"
            className="ml-auto w-36 rounded-full border border-line/50 bg-surface/60 px-3 py-1 text-xs text-ink outline-none focus:border-seam/50"
          />
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState title="没有符合的残响" hint="换个筛选条件，或先去调谐与征程收集更多。" />
      ) : (
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
          {shown.map((e) => {
            const disc = save.codex[e.id]?.discovered ?? false
            const uid = ownedByEcho.uid[e.id]
            return (
              <EchoCard
                key={e.id}
                echoId={e.id}
                discovered={disc}
                derived={uid ? ownedByEcho.der[e.id] : null}
                onClick={disc ? () => setSel(uid ? { uid } : { echoId: e.id }) : undefined}
              />
            )
          })}
        </div>
      )}

      {limit < list.length && (
        <div className="flex justify-center">
          <Button variant="soft" onClick={() => setLimit((l) => l + PAGE)}>
            加载更多（剩 {list.length - limit}）
          </Button>
        </div>
      )}

      {sel && <EchoDetail uid={sel.uid} echoId={sel.echoId} onClose={() => setSel(null)} />}
    </div>
  )
}
