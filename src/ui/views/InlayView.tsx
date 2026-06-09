import { useMemo, useState } from 'react'
import { getEcho, getRuneBase } from '../../content'
import { RARITY_IDS, type RarityId } from '../../content/schema'
import { RARITIES } from '../../content/data/rarities'
import { useGame } from '../../state/store'
import { formatStatMod } from '../../core/affix'
import { runeCraftCost, runeUpgradeCost } from '../../systems/inlay'
import { runeMaxLevel } from '../../systems/runeFactory'
import type { OwnedRune } from '../../state/types'
import { Sigil } from '../Sigil'
import { Button, EmptyState, Modal, Panel, SectionTitle } from '../primitives'
import { cn, fmt } from '../visual'

function RuneChip({ rune, onClick, selected }: { rune: OwnedRune; onClick?: () => void; selected?: boolean }) {
  const base = getRuneBase(rune.baseId)
  const color = RARITIES[rune.rarity].color
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-2 rounded-lg border p-2 text-left transition-colors',
        selected ? 'border-seam bg-seam/10' : 'border-line/40 bg-surface/50 hover:border-line',
      )}
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md font-display" style={{ color, background: `${color}1a` }}>
        {base?.glyph ?? '◈'}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-ink">{base?.name ?? '符文'}</span>
          <span style={{ color }}>+{rune.level}</span>
        </div>
        <div className="truncate text-[11px] text-seam">{formatStatMod(rune.mainStat)}</div>
        <div className="truncate text-[10px] text-ghost">{rune.subStats.map(formatStatMod).join(' · ')}</div>
      </div>
    </button>
  )
}

export function InlayView() {
  const save = useGame((s) => s.save)
  const equip = useGame((s) => s.equipRune)
  const unequip = useGame((s) => s.unequipRune)
  const upgrade = useGame((s) => s.upgradeRune)
  const craft = useGame((s) => s.craftRune)
  const dismantle = useGame((s) => s.dismantleRune)

  const owned = useMemo(() => Object.values(save.echoes), [save.echoes])
  const [echoUid, setEchoUid] = useState<string | null>(owned[0]?.uid ?? null)
  const [picking, setPicking] = useState<number | null>(null)
  const [inspectRune, setInspectRune] = useState<string | null>(null)

  const echo = echoUid ? save.echoes[echoUid] : null
  const echoDef = echo ? getEcho(echo.echoId) : null

  const pickableRunes = useMemo(
    () => Object.values(save.runes).filter((r) => r.equippedTo !== echoUid),
    [save.runes, echoUid],
  )

  if (owned.length === 0) {
    return <EmptyState title="尚无残响可镶嵌" hint="先收集残响与符文。" />
  }

  return (
    <div className="space-y-4">
      <Panel glow>
        <SectionTitle sub="符文承载残留的法则">镶嵌 · 嵌入符文</SectionTitle>
        <p className="text-pretty text-sm text-mist">把符文嵌入残响的插槽，赋予属性与套组效果。符文可用符文尘升级。</p>
      </Panel>

      {/* 选残响 */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {owned.map((o) => {
          const e = getEcho(o.echoId)
          if (!e) return null
          return (
            <button
              key={o.uid}
              onClick={() => setEchoUid(o.uid)}
              className={cn('shrink-0 rounded-xl border p-1', echoUid === o.uid ? 'border-seam shadow-seam' : 'border-line/40')}
            >
              <Sigil visual={e.visual} rarity={e.rarity} size={44} />
            </button>
          )
        })}
      </div>

      {echo && echoDef && (
        <Panel>
          <div className="mb-3 flex items-center gap-2">
            <Sigil visual={echoDef.visual} rarity={echoDef.rarity} size={36} />
            <span className="text-ink">{echoDef.name}</span>
            <span className="text-xs text-ghost">{echo.runes.filter(Boolean).length}/{echo.runes.length} 槽</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {echo.runes.map((ru, i) => {
              const rune = ru ? save.runes[ru] : null
              return (
                <div key={i} className="rounded-lg border border-line/40 bg-surface/40 p-2">
                  {rune ? (
                    <div className="space-y-1.5">
                      <RuneChip rune={rune} onClick={() => setInspectRune(rune.uid)} />
                      <div className="flex gap-1">
                        <Button
                          variant="soft"
                          className="flex-1 px-1 py-1 text-[11px]"
                          disabled={rune.level >= runeMaxLevel(rune.rarity) || save.currencies.runedust < runeUpgradeCost(rune.level, rune.rarity)}
                          onClick={() => upgrade(rune.uid)}
                        >
                          升级 ⁂{runeUpgradeCost(rune.level, rune.rarity)}
                        </Button>
                        <Button variant="ghost" className="px-2 py-1 text-[11px]" onClick={() => unequip(echo.uid, i)}>
                          卸
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => setPicking(i)}
                      className="flex h-[88px] w-full items-center justify-center rounded-md border border-dashed border-line/50 text-ghost hover:border-seam/40 hover:text-seam"
                    >
                      + 装入
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </Panel>
      )}

      {/* 符文打造 */}
      <Panel>
        <div className="mb-2 label-archive">打造符文（碎片 + 符文尘）</div>
        <div className="flex flex-wrap gap-2">
          {RARITY_IDS.filter((r) => r !== 'faint').map((r) => {
            const cost = runeCraftCost(r)
            return (
              <Button
                key={r}
                variant="soft"
                disabled={save.currencies.shard < cost.shard || save.currencies.runedust < cost.runedust}
                onClick={() => craft(r as RarityId)}
                style={{ color: RARITIES[r].color }}
              >
                {RARITIES[r].name}（◈{cost.shard} ⁂{cost.runedust}）
              </Button>
            )
          })}
        </div>
      </Panel>

      {/* 符文库 */}
      <div>
        <SectionTitle sub={`${Object.keys(save.runes).length} 枚`}>符文库</SectionTitle>
        {Object.keys(save.runes).length === 0 ? (
          <EmptyState icon="◈" title="还没有符文" hint="战斗掉落或在上方打造。" />
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
            {Object.values(save.runes).map((r) => (
              <RuneChip key={r.uid} rune={r} onClick={() => setInspectRune(r.uid)} />
            ))}
          </div>
        )}
      </div>

      {/* 装入选择 */}
      <Modal open={picking !== null} onClose={() => setPicking(null)} title="选择符文装入">
        {pickableRunes.length === 0 ? (
          <EmptyState title="没有可用符文" hint="先打造或战斗获取。" />
        ) : (
          <div className="grid max-h-[60vh] gap-2 overflow-y-auto sm:grid-cols-2">
            {pickableRunes.map((r) => (
              <RuneChip
                key={r.uid}
                rune={r}
                onClick={() => {
                  if (echoUid && picking !== null) equip(echoUid, picking, r.uid)
                  setPicking(null)
                }}
              />
            ))}
          </div>
        )}
      </Modal>

      {/* 符文详情 */}
      <Modal open={inspectRune !== null} onClose={() => setInspectRune(null)} title="符文">
        {inspectRune && save.runes[inspectRune] && (
          <RuneInspect
            rune={save.runes[inspectRune]}
            onUpgrade={() => upgrade(inspectRune)}
            onDismantle={() => {
              dismantle(inspectRune)
              setInspectRune(null)
            }}
          />
        )}
      </Modal>
    </div>
  )
}

function RuneInspect({ rune, onUpgrade, onDismantle }: { rune: OwnedRune; onUpgrade: () => void; onDismantle: () => void }) {
  const save = useGame((s) => s.save)
  const base = getRuneBase(rune.baseId)
  const maxL = runeMaxLevel(rune.rarity)
  const cost = runeUpgradeCost(rune.level, rune.rarity)
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-lg font-display text-xl"
          style={{ color: RARITIES[rune.rarity].color, background: `${RARITIES[rune.rarity].color}1a` }}
        >
          {base?.glyph ?? '◈'}
        </div>
        <div>
          <div className="text-ink">
            {base?.name} <span style={{ color: RARITIES[rune.rarity].color }}>+{rune.level}/{maxL}</span>
          </div>
          <div className="text-xs" style={{ color: RARITIES[rune.rarity].color }}>{RARITIES[rune.rarity].name}</div>
        </div>
      </div>
      <div className="rounded-lg border border-line/40 bg-surface/40 p-2.5 text-sm">
        <div className="text-seam">主词条 · {formatStatMod(rune.mainStat)}</div>
        <div className="mt-1 space-y-0.5 text-xs text-mist">
          {rune.subStats.map((s, i) => (
            <div key={i}>副 · {formatStatMod(s)}</div>
          ))}
        </div>
      </div>
      {base?.effect && <div className="text-xs text-ghost">特效：{base.effect.desc}</div>}
      <div className="flex gap-2">
        <Button
          variant="primary"
          className="flex-1"
          disabled={rune.level >= maxL || save.currencies.runedust < cost}
          onClick={onUpgrade}
        >
          升级（⁂{fmt(cost)}）
        </Button>
        <Button variant="danger" disabled={rune.locked} onClick={onDismantle}>
          分解
        </Button>
      </div>
    </div>
  )
}
