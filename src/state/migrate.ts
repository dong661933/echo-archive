import { SAVE_VERSION, type SaveState } from './types'
import { emptySaveSkeleton } from './newGame'
import { deepDefaults } from './util'

/* ============================================================
 * 存档迁移：旧版本逐步升级 + 用默认骨架补齐缺失键(对新增字段健壮)。
 * 新增版本时，在 STEPS 里追加一步 (from -> from+1)。
 * ============================================================ */

type MigrationStep = (raw: Record<string, unknown>) => Record<string, unknown>

const STEPS: Record<number, MigrationStep> = {
  // 示例：从 v1 升到 v2 时在此实现
  // 1: (raw) => ({ ...raw, version: 2, /* 字段调整 */ }),
}

export interface MigrateResult {
  save: SaveState
  migratedFrom?: number
  ok: boolean
  error?: string
}

export function migrateSave(input: unknown): MigrateResult {
  try {
    if (!input || typeof input !== 'object') {
      return { save: emptySaveSkeleton(), ok: false, error: '存档为空或格式错误' }
    }
    let raw = input as Record<string, unknown>
    const from = typeof raw.version === 'number' ? raw.version : 0

    let v = from
    while (v < SAVE_VERSION && STEPS[v]) {
      raw = STEPS[v](raw)
      v = typeof raw.version === 'number' ? raw.version : v + 1
    }

    // 用骨架补齐缺失键，保证字段完整
    const merged = deepDefaults<SaveState>(raw, emptySaveSkeleton())
    merged.version = SAVE_VERSION
    return { save: merged, migratedFrom: from !== SAVE_VERSION ? from : undefined, ok: true }
  } catch (e) {
    return { save: emptySaveSkeleton(), ok: false, error: (e as Error).message }
  }
}
