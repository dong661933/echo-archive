import { openDB, type IDBPDatabase } from 'idb'
import type { SaveState } from './types'
import { migrateSave } from './migrate'

/* ============================================================
 * 本地优先持久化：IndexedDB(经 idb 封装)。
 * 不联网也能完整玩、存得住，不强制登录。导出/导入 JSON 带校验与迁移。
 * ============================================================ */

const DB_NAME = 'echo-archive'
const STORE = 'kv'
const SAVE_KEY = 'save:main'
const DB_VERSION = 1

let _db: Promise<IDBPDatabase> | null = null

function db(): Promise<IDBPDatabase> {
  if (!_db) {
    _db = openDB(DB_NAME, DB_VERSION, {
      upgrade(database) {
        if (!database.objectStoreNames.contains(STORE)) {
          database.createObjectStore(STORE)
        }
      },
    })
  }
  return _db
}

export async function loadSave(): Promise<SaveState | null> {
  try {
    const d = await db()
    const raw = await d.get(STORE, SAVE_KEY)
    if (!raw) return null
    const res = migrateSave(raw)
    if (!res.ok) {
      console.warn('[存档] 迁移失败，使用空档：', res.error)
      return null
    }
    return res.save
  } catch (e) {
    console.error('[存档] 读取失败：', e)
    return null
  }
}

export async function writeSave(save: SaveState): Promise<void> {
  try {
    const d = await db()
    await d.put(STORE, save, SAVE_KEY)
  } catch (e) {
    console.error('[存档] 写入失败：', e)
  }
}

export async function clearSave(): Promise<void> {
  const d = await db()
  await d.delete(STORE, SAVE_KEY)
}

/** 是否存在本地存档 */
export async function hasSave(): Promise<boolean> {
  try {
    const d = await db()
    const raw = await d.get(STORE, SAVE_KEY)
    return Boolean(raw)
  } catch {
    return false
  }
}

// ---- 导出 / 导入 ----
export interface ExportEnvelope {
  app: 'echo-archive'
  exportedAt: number
  version: number
  save: SaveState
}

export function exportSaveJSON(save: SaveState): string {
  const env: ExportEnvelope = {
    app: 'echo-archive',
    exportedAt: Date.now(),
    version: save.version,
    save,
  }
  return JSON.stringify(env, null, 2)
}

export interface ImportResult {
  ok: boolean
  save?: SaveState
  error?: string
  migratedFrom?: number
}

export function parseImportJSON(text: string): ImportResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, error: '不是合法的 JSON 文件' }
  }
  // 兼容直接存档对象或带信封
  const obj = parsed as Record<string, unknown>
  const candidate =
    obj && obj.app === 'echo-archive' && obj.save ? (obj.save as unknown) : parsed
  const res = migrateSave(candidate)
  if (!res.ok) return { ok: false, error: res.error ?? '存档无法识别' }
  return { ok: true, save: res.save, migratedFrom: res.migratedFrom }
}

export function downloadSave(save: SaveState): void {
  const blob = new Blob([exportSaveJSON(save)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
  a.href = url
  a.download = `echo-archive-存档-${stamp}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
