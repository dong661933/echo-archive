import { zh, type Dict } from './zh'

/* 轻量 i18n：当前仅中文，架构预留多语言。
   t('nav.home') 形式按路径取值；未命中回退键名本身。 */
const LOCALES: Record<string, Dict> = { zh }
let current = 'zh'

export function setLocale(loc: string): void {
  if (LOCALES[loc]) current = loc
}
export function getLocale(): string {
  return current
}

export function t(path: string): string {
  const dict = LOCALES[current]
  const val = path.split('.').reduce<unknown>((acc, k) => {
    if (acc && typeof acc === 'object' && k in (acc as object)) return (acc as Record<string, unknown>)[k]
    return undefined
  }, dict)
  return typeof val === 'string' ? val : path
}

export const dict = (): Dict => LOCALES[current]
