import { getEcho, getSkill } from '../content'
import { useGame } from '../state/store'
import { activeTeam, deriveEchoByUid } from '../state/selectors'
import { computeEchoStats } from '../core/stats'
import { powerScore } from '../core/formulas'
import { levelCap, stepCost } from '../systems/forge'
import { awakenCost } from '../core/formulas'
import type { Skill, StatBlock } from '../content/schema'
import { Sigil } from './Sigil'
import { Button, CategoryChip, RarityChip, Stars, Modal } from './primitives'
import { cn, fmt, rarityColor, catColor } from './visual'
import { counterProfile } from '../core/counter'
import { CATEGORIES } from '../content/data/categories'

const STAT_ROWS: { key: keyof StatBlock; label: string; pct?: boolean }[] = [
  { key: 'hp', label: '生命' },
  { key: 'atk', label: '攻击' },
  { key: 'def', label: '防御' },
  { key: 'spd', label: '速度' },
  { key: 'crit', label: '暴击率', pct: true },
  { key: 'critDmg', label: '暴击伤害', pct: true },
]

function SkillRow({ skill }: { skill: Skill }) {
  const kindLabel: Record<Skill['kind'], string> = {
    attack: '普攻',
    ultimate: '终结技',
    buff: '增益',
    debuff: '减益',
    heal: '治疗',
    passive: '被动',
  }
  return (
    <div className="rounded-lg border border-line/40 bg-surface/50 p-2.5">
      <div className="flex items-center gap-2">
        <span className="font-display text-ink">{skill.name}</span>
        <span className="rounded bg-overlay/70 px-1.5 py-0.5 text-[10px] text-mist">{kindLabel[skill.kind]}</span>
        {skill.power ? <span className="text-[11px] text-ghost">威力 {Math.round(skill.power * 100)}%{skill.hits && skill.hits > 1 ? `×${skill.hits}` : ''}</span> : null}
        {skill.ultCost ? <span className="text-[11px] text-ember">充能 {skill.ultCost}</span> : null}
      </div>
      {skill.flavor && <div className="mt-1 text-pretty text-xs italic text-ghost">「{skill.flavor}」</div>}
      {skill.effects && skill.effects.length > 0 && (
        <div className="mt-1 text-[11px] text-mist">
          效果：{skill.effects.map((e) => `${statusLabel(e.status)}${e.chance && e.chance < 1 ? `(${Math.round(e.chance * 100)}%)` : ''}`).join('、')}
        </div>
      )}
    </div>
  )
}

function statusLabel(k: string): string {
  const m: Record<string, string> = {
    burn: '灼烧', corrode: '潮蚀', bleed: '蚀血', freeze: '冻结', silence: '失语', stun: '眩晕',
    atkUp: '攻击提升', atkDown: '攻击降低', defUp: '防御提升', defDown: '防御降低',
    spdUp: '速度提升', spdDown: '速度降低', shield: '护盾', regen: '再生', vuln: '易伤',
    mark: '标记', evade: '闪避', taunt: '嘲讽', cleanseImmune: '净化抗性',
  }
  return m[k] ?? k
}

export function EchoDetail({ uid, echoId, onClose }: { uid?: string; echoId?: string; onClose: () => void }) {
  const save = useGame((s) => s.save)
  const forge = useGame((s) => s.forge)
  const awaken = useGame((s) => s.awaken)
  const toggleLock = useGame((s) => s.toggleLockEcho)
  const toggleFav = useGame((s) => s.toggleFavoriteEcho)
  const setTeamMember = useGame((s) => s.setTeamMember)
  const toast = useGame((s) => s.toast)

  const owned = uid ? save.echoes[uid] : undefined
  const derived = uid ? deriveEchoByUid(save, uid) : null
  const id = owned?.echoId ?? echoId
  const echo = id ? getEcho(id) : undefined
  if (!echo) return null

  const stats: StatBlock = derived
    ? derived.stats
    : computeEchoStats({ echo, level: 1, awaken: 0 })
  const power = derived ? derived.power : powerScore(stats)
  const cap = owned ? levelCap(echo, owned.awaken) : echo.maxLevel
  const atCap = owned ? owned.level >= cap : false
  const nextCost = owned && !atCap ? stepCost(echo, owned.level) : null
  const awCost = owned && owned.awaken < echo.maxAwaken ? awakenCost(owned.awaken, echo.rarity) : null
  const profile = counterProfile(echo.category)

  return (
    <Modal open onClose={onClose} wide>
      <div className="grid gap-5 sm:grid-cols-[180px_1fr]">
        <div className="flex flex-col items-center gap-2">
          <Sigil visual={echo.visual} rarity={echo.rarity} size={140} animated />
          <div className="text-center">
            {echo.title && <div className="text-xs text-ghost">{echo.title}</div>}
            <div className="font-display text-xl text-ink">{echo.name}</div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <RarityChip rarity={echo.rarity} />
            <CategoryChip category={echo.category} />
          </div>
          {owned && (
            <div className="flex items-center gap-2 text-sm text-mist">
              <span className="tabular">Lv.{owned.level}<span className="text-ghost">/{cap}</span></span>
              <Stars value={owned.awaken} max={echo.maxAwaken} />
            </div>
          )}
          <div className="text-sm" style={{ color: rarityColor(echo.rarity) }}>
            战力 {fmt(power)}
          </div>
        </div>

        <div className="space-y-4">
          {/* 数值 */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
            {STAT_ROWS.map((r) => (
              <div key={r.key} className="flex items-center justify-between text-sm">
                <span className="text-ghost">{r.label}</span>
                <span className="tabular text-ink">
                  {r.pct ? `${(stats[r.key] * 100).toFixed(r.key === 'critDmg' ? 0 : 1)}%` : fmt(stats[r.key])}
                </span>
              </div>
            ))}
          </div>

          {/* 克制关系 */}
          <div className="rounded-lg border border-line/40 bg-surface/40 p-2.5 text-xs">
            <div className="mb-1 text-ghost">相 · {CATEGORIES[echo.category].essence}</div>
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              <span>
                克制：
                {profile.strong.map((c) => (
                  <span key={c} className="ml-1" style={{ color: catColor(c) }}>{CATEGORIES[c].name}</span>
                ))}
              </span>
              <span>
                被克：
                {profile.weak.map((c) => (
                  <span key={c} className="ml-1 opacity-70" style={{ color: catColor(c) }}>{CATEGORIES[c].name}</span>
                ))}
              </span>
            </div>
          </div>

          {/* 强化操作 */}
          {owned && (
            <div className="flex flex-wrap items-center gap-2">
              {(() => {
                const team = activeTeam(save)
                const slotIndex = team.members.indexOf(uid!)
                const inTeam = slotIndex >= 0
                return (
                  <Button
                    variant={inTeam ? 'soft' : 'primary'}
                    onClick={() => {
                      if (inTeam) setTeamMember(slotIndex, null)
                      else {
                        const empty = team.members.indexOf(null)
                        if (empty >= 0) setTeamMember(empty, uid!)
                        else toast('队伍已满（5/5）', 'warn')
                      }
                    }}
                  >
                    {inTeam ? '移出队伍' : '编入队伍'}
                  </Button>
                )
              })()}
              <Button
                variant="primary"
                disabled={atCap || !nextCost || save.currencies.cinder < (nextCost?.cinder ?? 0)}
                onClick={() => forge(uid!)}
              >
                锻造 +1 {nextCost ? `（✺${fmt(nextCost.cinder)}${nextCost.shard ? ` ◈${nextCost.shard}` : ''}）` : ''}
              </Button>
              <Button variant="soft" disabled={atCap} onClick={() => forge(uid!, cap)}>
                强化至 Lv.{cap}
              </Button>
              {awCost && (
                <Button variant="seam" onClick={() => awaken(uid!)} title={`需 ✶${awCost.astra} ◈${awCost.shard}，且等级满本阶`}>
                  觉醒（✶{awCost.astra} ◈{awCost.shard}）
                </Button>
              )}
              <Button variant="ghost" onClick={() => toggleLock(uid!)}>
                {owned.locked ? '🔒已锁' : '锁定'}
              </Button>
              <Button variant="ghost" onClick={() => toggleFav(uid!)}>
                {owned.favorite ? '★' : '☆'}
              </Button>
            </div>
          )}

          {atCap && owned && owned.awaken < echo.maxAwaken && (
            <div className="text-xs text-ember">已达本阶等级上限，可觉醒以解锁更高等级。</div>
          )}

          {/* 镶嵌槽 */}
          {owned && owned.runes.length > 0 && (
            <div>
              <div className="mb-1 text-xs text-ghost">镶嵌（{owned.runes.filter(Boolean).length}/{owned.runes.length}）</div>
              <div className="flex gap-2">
                {owned.runes.map((ru, i) => {
                  const rune = ru ? save.runes[ru] : null
                  return (
                    <div
                      key={i}
                      className={cn(
                        'flex h-12 w-12 items-center justify-center rounded-lg border text-lg',
                        rune ? 'border-seam/40 bg-seam/10 text-seam' : 'border-dashed border-line/50 text-ghost',
                      )}
                      title={rune ? `Lv.${rune.level}` : '空槽 · 前往「镶嵌」嵌入符文'}
                    >
                      {rune ? '◈' : '+'}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 来历与低语 */}
      <div className="mt-5 space-y-2 border-t border-line/30 pt-4">
        {echo.origin && <div className="label-archive">{echo.origin}</div>}
        <p className="text-pretty leading-relaxed text-mist">{echo.lore}</p>
        {echo.whisper && <p className="text-pretty italic text-seam-soft">「{echo.whisper}」</p>}
      </div>

      {/* 技能 */}
      <div className="mt-5">
        <div className="mb-2 label-archive">技能</div>
        <div className="grid gap-2 sm:grid-cols-2">
          {echo.skills.map((sid) => {
            const sk = getSkill(sid)
            return sk ? <SkillRow key={sid} skill={sk} /> : null
          })}
        </div>
      </div>
    </Modal>
  )
}
