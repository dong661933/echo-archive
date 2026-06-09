import { AnimatePresence, motion } from 'framer-motion'
import { getNarrative } from '../content'
import { useGame } from '../state/store'
import { Button } from './primitives'

/* 叙事浮层：逐条揭开待显示的剧情碎片(主线/共鸣) */
export function NarrativeOverlay() {
  const pending = useGame((s) => s.pendingFragments)
  const pop = useGame((s) => s.popFragment)
  const id = pending[0]
  const frag = id ? getNarrative(id) : undefined

  return (
    <AnimatePresence>
      {frag && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-void/85 backdrop-blur-md" />
          <motion.div
            className="relative z-10 w-full max-w-lg"
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          >
            <div className="mb-5 text-center">
              <div className="label-archive mb-2">
                {frag.thread === 'main' ? '主线' : frag.thread === 'resonance' ? '共鸣碎片' : '残响低语'}
                {frag.speaker ? ` · ${frag.speaker}` : ''}
              </div>
              <h2 className="font-display text-2xl seam-text">{frag.title}</h2>
            </div>
            <div className="space-y-4 text-pretty text-center leading-relaxed text-mist">
              {frag.body.split('\n\n').map((p, i) => (
                <motion.p
                  key={i}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 + i * 0.25 }}
                >
                  {p}
                </motion.p>
              ))}
            </div>
            <div className="mt-8 flex justify-center">
              <Button variant="seam" onClick={pop}>
                {pending.length > 1 ? '继续' : '合上档案'}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
