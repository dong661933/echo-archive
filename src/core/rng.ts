/* ============================================================
 * 确定性随机：用于战斗回放、PvP 快照、视觉种子、可复现的内容生成。
 * mulberry32 + xmur3 字符串散列。
 * ============================================================ */

export function xmur3(str: string): number {
  let h = 1779033703 ^ str.length
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507)
  h = Math.imul(h ^ (h >>> 13), 3266489909)
  return (h ^= h >>> 16) >>> 0
}

export type RNG = () => number

export function mulberry32(seed: number): RNG {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 从任意字符串或数字得到一个 RNG */
export function makeRng(seed: string | number): RNG {
  const s = typeof seed === 'number' ? seed >>> 0 : xmur3(seed)
  return mulberry32(s)
}

export const randInt = (rng: RNG, min: number, max: number): number =>
  Math.floor(rng() * (max - min + 1)) + min

export const randFloat = (rng: RNG, min: number, max: number): number =>
  rng() * (max - min) + min

export function pick<T>(rng: RNG, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)]
}

/** 加权抽取：items 带 weight，返回索引 */
export function weightedIndex(rng: RNG, weights: number[]): number {
  let total = 0
  for (const w of weights) total += w
  if (total <= 0) return 0
  let r = rng() * total
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i]
    if (r < 0) return i
  }
  return weights.length - 1
}

export function weightedPick<T>(rng: RNG, items: readonly T[], weight: (t: T) => number): T {
  const idx = weightedIndex(
    rng,
    items.map((it) => weight(it)),
  )
  return items[idx]
}

export function shuffle<T>(rng: RNG, arr: readonly T[]): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 解析 Amount(固定值或区间)为具体数 */
export function rollAmount(rng: RNG, amount: number | [number, number]): number {
  return Array.isArray(amount) ? randInt(rng, amount[0], amount[1]) : amount
}

/** 一个全局非确定性 RNG（用于真正需要不可预测的场合，如抽卡当下） */
let _globalSeed = (Date.now() ^ (Math.floor(Math.random() * 0xffffffff))) >>> 0
export const globalRng: RNG = () => {
  _globalSeed = (_globalSeed + 0x6d2b79f5) | 0
  let t = Math.imul(_globalSeed ^ (_globalSeed >>> 15), 1 | _globalSeed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
