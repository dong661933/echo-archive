import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { CategoryId, CurrencyId, RarityId } from '../content/schema'
import { CATEGORIES } from '../content/data/categories'
import { CURRENCIES } from '../content/data/currencies'
import { RARITIES } from '../content/data/rarities'

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))

export const rarityColor = (r: RarityId): string => RARITIES[r].color
export const rarityName = (r: RarityId): string => RARITIES[r].name
export const categoryHue = (c: CategoryId): number => CATEGORIES[c].hue
export const categoryName = (c: CategoryId): string => CATEGORIES[c].name
export const currencyMeta = (c: CurrencyId) => CURRENCIES[c]

export const hsl = (h: number, s: number, l: number, a = 1) => `hsl(${h} ${s}% ${l}% / ${a})`
export const catColor = (c: CategoryId, l = 60, s = 62) => hsl(CATEGORIES[c].hue, s, l)

/** 紧凑数字：12_300 → 1.23万 */
export function fmt(n: number): string {
  if (n < 10000) return Math.round(n).toLocaleString('en-US')
  if (n < 1e8) return `${(n / 10000).toFixed(n < 1e6 ? 2 : 1)}万`
  return `${(n / 1e8).toFixed(2)}亿`
}

export function fmtFull(n: number): string {
  return Math.round(n).toLocaleString('en-US')
}
