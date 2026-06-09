import { type ReactNode, type ButtonHTMLAttributes, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { CategoryId, CurrencyId, RarityId } from '../content/schema'
import { CATEGORIES } from '../content/data/categories'
import { cn, currencyMeta, fmt, rarityColor, rarityName } from './visual'

/* ============================================================
 * 设计原语：面板、按钮、芯片、进度、货币、星级、弹窗、空态。统一美学。
 * ============================================================ */

export function Panel({ children, className, glow }: { children: ReactNode; className?: string; glow?: boolean }) {
  return <div className={cn('panel p-4', glow && 'shadow-seam', className)}>{children}</div>
}

type BtnVariant = 'primary' | 'ghost' | 'soft' | 'danger' | 'seam'
export function Button({
  children,
  variant = 'soft',
  className,
  loading,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; loading?: boolean }) {
  const variants: Record<BtnVariant, string> = {
    primary: 'bg-seam/15 text-seam border-seam/40 hover:bg-seam/25',
    seam: 'bg-gradient-to-b from-seam/30 to-seam/10 text-ink border-seam/50 hover:from-seam/40 shadow-glow',
    ghost: 'bg-transparent text-mist border-transparent hover:text-ink hover:bg-overlay/60',
    soft: 'bg-overlay/60 text-ink border-line/60 hover:border-seam/40 hover:bg-overlay',
    danger: 'bg-danger/12 text-danger border-danger/40 hover:bg-danger/22',
  }
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-medium',
        'transition-all duration-200 ease-archive disabled:cursor-not-allowed disabled:opacity-40 active:scale-[0.97]',
        variants[variant],
        className,
      )}
      disabled={loading || rest.disabled}
      {...rest}
    >
      {loading ? <span className="animate-spin-slow">◌</span> : children}
    </button>
  )
}

export function RarityChip({ rarity, className }: { rarity: RarityId; className?: string }) {
  const c = rarityColor(rarity)
  return (
    <span
      className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium', className)}
      style={{ color: c, background: `${c}1f`, border: `1px solid ${c}55` }}
    >
      {rarityName(rarity)}
    </span>
  )
}

export function CategoryChip({ category, className }: { category: CategoryId; className?: string }) {
  const meta = CATEGORIES[category]
  const c = `hsl(${meta.hue} 62% 60%)`
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px]', className)}
      style={{ color: c, background: `hsl(${meta.hue} 62% 60% / 0.12)`, border: `1px solid hsl(${meta.hue} 62% 60% / 0.4)` }}
    >
      <span className="font-display">{meta.name}</span>
    </span>
  )
}

export function Stars({ value, max, className }: { value: number; max: number; className?: string }) {
  return (
    <span className={cn('inline-flex gap-0.5 text-ember', className)} aria-label={`觉醒 ${value}/${max}`}>
      {Array.from({ length: max }).map((_, i) => (
        <span key={i} className={i < value ? 'opacity-100' : 'opacity-25'}>
          ✦
        </span>
      ))}
    </span>
  )
}

export function Bar({
  value,
  max,
  color = 'rgb(var(--c-seam))',
  className,
  height = 6,
}: {
  value: number
  max: number
  color?: string
  className?: string
  height?: number
}) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div className={cn('w-full overflow-hidden rounded-full bg-void/60', className)} style={{ height }}>
      <div
        className="h-full rounded-full transition-all duration-500 ease-archive"
        style={{ width: `${pct}%`, background: color }}
      />
    </div>
  )
}

export function CurrencyPill({ currency, amount, className }: { currency: CurrencyId; amount: number; className?: string }) {
  const m = currencyMeta(currency)
  return (
    <div
      className={cn('inline-flex items-center gap-1 rounded-full border border-line/50 bg-surface/70 px-2.5 py-1 text-xs', className)}
      title={`${m.name} · 产出:${m.source} · 消耗:${m.sink}`}
    >
      <span style={{ color: `hsl(${m.hue} 70% 62%)` }}>{m.symbol}</span>
      <span className="tabular text-ink">{fmt(amount)}</span>
    </div>
  )
}

export function Glyph({ char, hue = 200, size = 16 }: { char: string; hue?: number; size?: number }) {
  return (
    <span className="font-display" style={{ color: `hsl(${hue} 60% 64%)`, fontSize: size }}>
      {char}
    </span>
  )
}

export function EmptyState({ icon = '◌', title, hint }: { icon?: string; title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
      <div className="animate-breathe text-3xl text-ghost">{icon}</div>
      <div className="text-mist">{title}</div>
      {hint && <div className="max-w-xs text-pretty text-sm text-ghost">{hint}</div>}
    </div>
  )
}

export function SectionTitle({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <div className="mb-3 flex items-baseline gap-3">
      <h2 className="font-display text-lg text-ink">{children}</h2>
      {sub && <span className="text-xs text-ghost">{sub}</span>}
    </div>
  )
}

export function Modal({
  open,
  onClose,
  children,
  title,
  wide,
}: {
  open: boolean
  onClose: () => void
  children: ReactNode
  title?: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-void/70 backdrop-blur-sm" onClick={onClose} aria-hidden />
          <motion.div
            className={cn(
              'panel relative z-10 max-h-[88vh] w-full overflow-y-auto p-5',
              wide ? 'sm:max-w-3xl' : 'sm:max-w-lg',
              'rounded-b-none sm:rounded-2xl',
            )}
            initial={{ y: 30, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 30, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
          >
            {title && (
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-lg text-ink">{title}</h3>
                <button onClick={onClose} className="text-ghost hover:text-ink" aria-label="关闭">
                  ✕
                </button>
              </div>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
