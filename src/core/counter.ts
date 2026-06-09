import type { CategoryId } from '../content/schema'
import { CATEGORY_RING, NEUTRAL_MULT, RING_INDEX, STRONG_MULT, WEAK_MULT } from '../content/data/categories'

/* ============================================================
 * 属性克制：由「相环」决定。
 * 攻方相强克其后 1~2 相(造成 1.5×)，被其前 1~2 相所克(造成 0.66×)，其余 1×。
 * 对称且每相恰好 2 强 2 弱，便于配平。
 * ============================================================ */

export type Effect = 'strong' | 'weak' | 'neutral'

export function ringDistance(att: CategoryId, def: CategoryId): number {
  const n = CATEGORY_RING.length
  return (RING_INDEX[def] - RING_INDEX[att] + n) % n
}

export function effectOf(att: CategoryId, def: CategoryId): Effect {
  const d = ringDistance(att, def)
  if (d === 1 || d === 2) return 'strong'
  if (d === 6 || d === 7) return 'weak'
  return 'neutral'
}

export function effectiveness(att: CategoryId, def: CategoryId): number {
  switch (effectOf(att, def)) {
    case 'strong':
      return STRONG_MULT
    case 'weak':
      return WEAK_MULT
    default:
      return NEUTRAL_MULT
  }
}

/** 某相强克/被克的对象列表(UI 展示用) */
export function counterProfile(cat: CategoryId): { strong: CategoryId[]; weak: CategoryId[] } {
  const strong: CategoryId[] = []
  const weak: CategoryId[] = []
  for (const other of CATEGORY_RING) {
    const e = effectOf(cat, other)
    if (e === 'strong') strong.push(other)
    else if (e === 'weak') weak.push(other)
  }
  return { strong, weak }
}

export const effectLabel: Record<Effect, string> = {
  strong: '克制',
  weak: '被克',
  neutral: '相衡',
}
