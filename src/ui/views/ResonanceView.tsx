import { useState } from 'react'
import { CONTENT } from '../../content'
import { useGame } from '../../state/store'
import { collectedSetCount } from '../../state/selectors'
import { Bar, Panel, SectionTitle } from '../primitives'
import { EchoCard } from '../EchoCard'
import { EchoDetail } from '../EchoDetail'
import { cn } from '../visual'

function bonusText(b: import('../../content/schema').GlobalBonus): string {
  const parts: string[] = []
  if (b.stats?.hpPct) parts.push(`生命+${Math.round(b.stats.hpPct * 100)}%`)
  if (b.stats?.atkPct) parts.push(`攻击+${Math.round(b.stats.atkPct * 100)}%`)
  if (b.stats?.defPct) parts.push(`防御+${Math.round(b.stats.defPct * 100)}%`)
  if (b.stats?.spdPct) parts.push(`速度+${Math.round(b.stats.spdPct * 100)}%`)
  if (b.categoryBoost) {
    const c = CONTENT.categories[b.categoryBoost.category].name
    if (b.categoryBoost.allPct) parts.push(`${c}相全属性+${Math.round(b.categoryBoost.allPct * 100)}%`)
    if (b.categoryBoost.atkPct) parts.push(`${c}相攻击+${Math.round(b.categoryBoost.atkPct * 100)}%`)
  }
  if (b.cinderBoost) parts.push(`余烬产出+${Math.round(b.cinderBoost * 100)}%`)
  if (b.dropBoost) parts.push(`掉落+${Math.round(b.dropBoost * 100)}%`)
  return parts.join(' · ') || b.note || '加成'
}

export function ResonanceView() {
  const save = useGame((s) => s.save)
  const showFragment = useGame((s) => s.showFragment)
  const [sel, setSel] = useState<{ uid?: string; echoId?: string } | null>(null)

  const sets = Object.values(CONTENT.resonanceSets)
  const ownedByEcho: Record<string, string> = {}
  for (const o of Object.values(save.echoes)) ownedByEcho[o.echoId] = o.uid

  return (
    <div className="space-y-5">
      <Panel glow>
        <SectionTitle sub="集齐同一逝者/世界/事件的残响">共鸣 · 一生重聚</SectionTitle>
        <p className="text-pretty text-sm text-mist">
          属于同一段逝去的残响会彼此共鸣。集齐一组，获得全局被动加成，并揭开一段被遗忘的故事。
        </p>
      </Panel>

      {sets.map((set) => {
        const collected = collectedSetCount(save, set.id)
        const total = set.members.length
        return (
          <Panel key={set.id}>
            <div className="mb-1 flex items-center justify-between">
              <span className="font-display text-lg" style={{ color: `hsl(${set.hue} 60% 64%)` }}>
                {set.name}
              </span>
              <span className="text-xs text-ghost tabular">
                {collected}/{total}
              </span>
            </div>
            <p className="mb-2 text-pretty text-sm text-mist/80">{set.loreIntro}</p>
            <Bar value={collected} max={total} color={`hsl(${set.hue} 60% 58%)`} />

            {/* 层级加成 */}
            <div className="mt-3 space-y-1.5">
              {set.tiers.map((tier, i) => {
                const reached = collected >= tier.need
                return (
                  <div
                    key={i}
                    className={cn(
                      'flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs',
                      reached ? 'border-seam/40 bg-seam/5' : 'border-line/30 opacity-60',
                    )}
                  >
                    <span className={reached ? 'text-seam' : 'text-ghost'}>{reached ? '◆' : '◇'}</span>
                    <span className="text-mist">
                      集齐 {tier.need} · {tier.title}
                    </span>
                    <span className="ml-auto text-ink">{bonusText(tier.bonus)}</span>
                    {reached && tier.fragmentId && (
                      <button className="text-seam hover:underline" onClick={() => showFragment(tier.fragmentId!)}>
                        读碎片
                      </button>
                    )}
                  </div>
                )
              })}
            </div>

            {/* 成员 */}
            <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
              {set.members.map((mid) => {
                const disc = save.codex[mid]?.discovered ?? false
                const uid = ownedByEcho[mid]
                return (
                  <EchoCard
                    key={mid}
                    echoId={mid}
                    discovered={disc}
                    size="sm"
                    onClick={disc ? () => setSel(uid ? { uid } : { echoId: mid }) : undefined}
                  />
                )
              })}
            </div>
          </Panel>
        )
      })}

      {sel && <EchoDetail uid={sel.uid} echoId={sel.echoId} onClose={() => setSel(null)} />}
    </div>
  )
}
