/* 存档层小工具 */
let _counter = 0

export function uid(prefix = 'u'): string {
  _counter = (_counter + 1) % 1_000_000
  const rand = Math.floor(Math.random() * 0xffffff).toString(36)
  return `${prefix}_${Date.now().toString(36)}${_counter.toString(36)}${rand}`
}

export const now = (): number => Date.now()

/** 当天的本地午夜时间戳 */
export function midnight(ts = Date.now()): number {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** 自 epochDay0 起的「游戏日」序号(从 0 开始) */
export function gameDay(epochDay0: number, ts = Date.now()): number {
  return Math.max(0, Math.floor((midnight(ts) - epochDay0) / 86_400_000))
}

/** 深合并：用 defaults 填补 target 缺失的键(用于存档迁移健壮性) */
export function deepDefaults<T>(target: unknown, defaults: T): T {
  if (target === null || target === undefined) return defaults
  if (typeof defaults !== 'object' || Array.isArray(defaults)) {
    return (target as T) ?? defaults
  }
  const out: Record<string, unknown> = { ...(target as Record<string, unknown>) }
  for (const k of Object.keys(defaults as object)) {
    const dv = (defaults as Record<string, unknown>)[k]
    const tv = out[k]
    if (typeof dv === 'object' && dv !== null && !Array.isArray(dv)) {
      out[k] = deepDefaults(tv, dv)
    } else if (tv === undefined) {
      out[k] = dv
    }
  }
  return out as T
}
