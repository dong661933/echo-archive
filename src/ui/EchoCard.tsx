import { motion } from 'framer-motion'
import { getEcho } from '../content'
import type { DerivedEcho } from '../state/selectors'
import { Sigil } from './Sigil'
import { cn, fmt, rarityColor } from './visual'
import { CategoryChip, Stars } from './primitives'

/* 残响卡：未发现显剪影/问号；已发现显印记、名、稀有度、相；拥有时显等级/觉醒/战力 */
export function EchoCard({
  echoId,
  derived,
  discovered = true,
  onClick,
  selected,
  dim,
  badge,
  size = 'md',
}: {
  echoId: string
  derived?: DerivedEcho | null
  discovered?: boolean
  onClick?: () => void
  selected?: boolean
  dim?: boolean
  badge?: React.ReactNode
  size?: 'sm' | 'md'
}) {
  const echo = getEcho(echoId)
  if (!echo) return null
  const sig = size === 'sm' ? 56 : 76
  const color = rarityColor(echo.rarity)

  return (
    <motion.button
      layout
      onClick={onClick}
      whileTap={onClick ? { scale: 0.96 } : undefined}
      className={cn(
        'group relative flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition-all duration-200',
        'bg-surface/50 hover:bg-surface',
        selected ? 'border-seam shadow-seam' : 'border-line/40 hover:border-line',
        dim && 'opacity-55',
        onClick && 'cursor-pointer',
      )}
      style={selected ? undefined : { borderColor: discovered ? `${color}33` : undefined }}
    >
      {badge && <div className="absolute right-1 top-1 z-10">{badge}</div>}
      <div className="relative" style={{ filter: discovered ? undefined : 'grayscale(1) brightness(0.5)' }}>
        <Sigil visual={echo.visual} rarity={echo.rarity} size={sig} showGlyph={discovered} />
        {!discovered && (
          <div className="absolute inset-0 flex items-center justify-center text-2xl text-ghost">？</div>
        )}
      </div>
      {discovered ? (
        <>
          <div className="line-clamp-1 text-[13px] font-medium text-ink">{echo.name}</div>
          <div className="flex items-center gap-1">
            <CategoryChip category={echo.category} />
            <span className="text-[10px]" style={{ color }}>
              {'◆'}
            </span>
          </div>
          {derived && (
            <div className="flex flex-col items-center gap-0.5">
              <div className="flex items-center gap-1.5 text-[11px] text-mist">
                <span className="tabular">Lv.{derived.level}</span>
                <Stars value={derived.awaken} max={echo.maxAwaken} className="text-[9px]" />
              </div>
              <div className="text-[10px] text-ghost">战力 {fmt(derived.power)}</div>
            </div>
          )}
        </>
      ) : (
        <div className="text-[13px] text-ghost">未发现</div>
      )}
    </motion.button>
  )
}
