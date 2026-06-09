import { AnimatePresence, motion } from 'framer-motion'
import { useGame } from '../state/store'
import { rarityColor } from './visual'

/* 通知浮层：右下角堆叠，按类型/稀有度着色 */
export function ToastHost() {
  const toasts = useGame((s) => s.toasts)
  const dismiss = useGame((s) => s.dismissToast)
  return (
    <div className="pointer-events-none fixed bottom-20 right-3 z-[60] flex flex-col items-end gap-2 md:bottom-4">
      <AnimatePresence>
        {toasts.map((tt) => {
          const color =
            tt.kind === 'good'
              ? 'rgb(var(--c-good))'
              : tt.kind === 'warn'
                ? 'rgb(var(--c-warn))'
                : tt.kind === 'rarity' && tt.rarity
                  ? rarityColor(tt.rarity)
                  : 'rgb(var(--c-seam))'
          return (
            <motion.button
              key={tt.id}
              layout
              initial={{ opacity: 0, x: 24, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.9 }}
              onClick={() => dismiss(tt.id)}
              className="pointer-events-auto max-w-[78vw] rounded-lg border bg-overlay/90 px-3.5 py-2 text-sm text-ink shadow-lift backdrop-blur"
              style={{ borderColor: `${color}66` }}
            >
              <span className="mr-1.5" style={{ color }}>
                ◈
              </span>
              {tt.text}
            </motion.button>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
