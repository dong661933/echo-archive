import { useMemo } from 'react'
import type { EchoVisual, PatternKind, RarityId } from '../content/schema'
import { RARITIES } from '../content/data/rarities'
import { makeRng } from '../core/rng'

/* ============================================================
 * 残响印记：纯程序化 SVG。每件残响由其 visual(色相/图案/字形/种子)确定性生成一枚徽记。
 * 零美术素材——全部用 SVG/渐变/CJK 字形拼出。
 * ============================================================ */

const hsl = (h: number, s: number, l: number, a = 1) => `hsl(${h} ${s}% ${l}% / ${a})`

function patternEls(kind: PatternKind, seed: number, hue: number, accent: number): JSX.Element {
  const rng = makeRng(seed)
  const stroke = hsl(hue, 72, 66)
  const acc = hsl(accent, 70, 64)
  const k = (n: number) => Math.floor(rng() * n)

  switch (kind) {
    case 'echo':
      return (
        <g fill="none" stroke={stroke} strokeLinecap="round">
          {[16, 27, 38, 46].map((r, i) => (
            <circle key={r} cx="50" cy="50" r={r} strokeWidth={2.4 - i * 0.4} strokeOpacity={0.5 - i * 0.1} />
          ))}
        </g>
      )
    case 'flame':
      return (
        <g fill="none" stroke={stroke} strokeLinecap="round">
          {[0, 1, 2].map((i) => (
            <path
              key={i}
              d={`M50 ${78 - i * 4} C ${36 - i * 2} ${60 - i * 6}, ${44} ${40 - i * 4}, 50 ${24 + i * 3} C ${56} ${40 - i * 4}, ${64 + i * 2} ${60 - i * 6}, 50 ${78 - i * 4} Z`}
              strokeWidth={2 - i * 0.4}
              strokeOpacity={0.55 - i * 0.13}
              stroke={i === 1 ? acc : stroke}
            />
          ))}
        </g>
      )
    case 'tide':
      return (
        <g fill="none" stroke={stroke} strokeLinecap="round">
          {[34, 46, 58, 70].map((y, i) => (
            <path
              key={y}
              d={`M6 ${y} Q 28 ${y - 9 - k(4)}, 50 ${y} T 94 ${y}`}
              strokeWidth={2 - i * 0.3}
              strokeOpacity={0.5 - i * 0.08}
              stroke={i % 2 ? acc : stroke}
            />
          ))}
        </g>
      )
    case 'leaf':
      return (
        <g fill="none" stroke={stroke} strokeLinecap="round">
          <path d="M50 86 C 30 60, 30 30, 50 14 C 70 30, 70 60, 50 86 Z" strokeWidth={2} strokeOpacity={0.5} />
          <line x1="50" y1="20" x2="50" y2="82" strokeWidth={1.4} strokeOpacity={0.45} />
          {[30, 42, 54, 66].map((y, i) => (
            <g key={y} strokeWidth={1} strokeOpacity={0.36} stroke={acc}>
              <line x1="50" y1={y} x2={50 - 14 + i} y2={y - 8} />
              <line x1="50" y1={y} x2={50 + 14 - i} y2={y - 8} />
            </g>
          ))}
        </g>
      )
    case 'strata':
      return (
        <g stroke={stroke} strokeLinecap="round">
          {[28, 40, 52, 64, 76].map((y, i) => (
            <line
              key={y}
              x1={12 + k(6)}
              y1={y}
              x2={88 - k(6)}
              y2={y + (i % 2 ? 2 : -2)}
              strokeWidth={3 - i * 0.3}
              strokeOpacity={0.42 - i * 0.04}
              stroke={i % 2 ? acc : stroke}
            />
          ))}
        </g>
      )
    case 'plume':
      return (
        <g stroke={stroke} strokeLinecap="round" fill="none">
          <line x1="50" y1="84" x2="50" y2="20" strokeWidth={1.6} strokeOpacity={0.5} />
          {Array.from({ length: 9 }).map((_, i) => {
            const y = 30 + i * 6
            const len = 22 - i * 1.6
            return (
              <g key={i} strokeWidth={1.1} strokeOpacity={0.4} stroke={i % 2 ? acc : stroke}>
                <line x1="50" y1={y} x2={50 - len} y2={y + 7} />
                <line x1="50" y1={y} x2={50 + len} y2={y + 7} />
              </g>
            )
          })}
        </g>
      )
    case 'rays':
      return (
        <g stroke={stroke} strokeLinecap="round">
          {Array.from({ length: 12 }).map((_, i) => {
            const a = (i / 12) * Math.PI * 2 + rng() * 0.1
            const x1 = 50 + Math.cos(a) * 16
            const y1 = 50 + Math.sin(a) * 16
            const x2 = 50 + Math.cos(a) * 46
            const y2 = 50 + Math.sin(a) * 46
            return (
              <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={i % 2 ? 1 : 1.8} strokeOpacity={0.45} stroke={i % 3 ? stroke : acc} />
            )
          })}
          <circle cx="50" cy="50" r="10" fill="none" stroke={acc} strokeWidth="1.6" strokeOpacity="0.6" />
        </g>
      )
    case 'veil':
      return (
        <g>
          {[24, 38, 54, 68].map((x, i) => (
            <rect key={x} x={x} y={14} width={6 + k(3)} height={72} rx={3} fill={i % 2 ? acc : stroke} opacity={0.12 + i * 0.03} />
          ))}
        </g>
      )
    case 'lattice':
      return (
        <g stroke={stroke}>
          {Array.from({ length: 4 }).map((_, r) =>
            Array.from({ length: 4 }).map((__, c) => (
              <rect
                key={`${r}-${c}`}
                x={20 + c * 16}
                y={20 + r * 16}
                width="9"
                height="9"
                transform={`rotate(45 ${24.5 + c * 16} ${24.5 + r * 16})`}
                fill="none"
                strokeWidth="1.1"
                strokeOpacity={0.32}
                stroke={(r + c) % 2 ? acc : stroke}
              />
            )),
          )}
        </g>
      )
    case 'orbit':
    default:
      return (
        <g fill="none" stroke={stroke}>
          {[0, 60, 120].map((rot, i) => (
            <ellipse
              key={rot}
              cx="50"
              cy="50"
              rx={42}
              ry={18}
              transform={`rotate(${rot + k(20)} 50 50)`}
              strokeWidth={1.3}
              strokeOpacity={0.4 - i * 0.08}
              stroke={i === 1 ? acc : stroke}
            />
          ))}
          <circle cx="50" cy="50" r="6" fill={acc} fillOpacity="0.7" />
        </g>
      )
  }
}

export interface SigilProps {
  visual: EchoVisual
  rarity?: RarityId
  size?: number
  animated?: boolean
  className?: string
  showGlyph?: boolean
}

export function Sigil({ visual, rarity, size = 88, animated = false, className, showGlyph = true }: SigilProps) {
  const rarColor = rarity ? RARITIES[rarity].color : hsl(visual.hue, 60, 60)
  const id = useMemo(() => `sg${visual.seed}`, [visual.seed])
  const hue = visual.hue
  const accent = visual.accent ?? (hue + 40) % 360

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={`${visual.glyph} 印记`}
      style={{ overflow: 'visible' }}
    >
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="42%" r="68%">
          <stop offset="0%" stopColor={hsl(hue, 46, 20)} />
          <stop offset="70%" stopColor={hsl(hue, 40, 11)} />
          <stop offset="100%" stopColor={hsl(hue, 36, 7)} />
        </radialGradient>
        <radialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={rarColor} stopOpacity="0.5" />
          <stop offset="100%" stopColor={rarColor} stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="50" cy="50" r="49" fill={`url(#${id}-bg)`} />
      <circle cx="50" cy="50" r="49" fill={`url(#${id}-glow)`} opacity="0.6" />

      <g className={animated ? 'sigil-drift' : undefined} style={{ transformOrigin: '50px 50px' }}>
        {patternEls(visual.pattern, visual.seed, hue, accent)}
      </g>

      {showGlyph && (
        <text
          x="50"
          y="50"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="38"
          fontFamily="var(--font-display)"
          fill={hsl(hue, 24, 92)}
          style={{ filter: `drop-shadow(0 0 6px ${hsl(hue, 70, 60, 0.5)})` }}
        >
          {visual.glyph}
        </text>
      )}

      <circle cx="50" cy="50" r="48" fill="none" stroke={rarColor} strokeWidth="1.6" strokeOpacity="0.7" />
      <circle cx="50" cy="50" r="44" fill="none" stroke={rarColor} strokeWidth="0.6" strokeOpacity="0.3" />
    </svg>
  )
}
