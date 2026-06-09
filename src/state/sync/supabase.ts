import type { SaveState } from '../types'
import type { RemoteSave, SyncAdapter, SyncResult } from './adapter'

/* ============================================================
 * SupabaseAdapter 桩(默认关闭)。通过 PostgREST 直连，无需引入 supabase-js 依赖。
 *
 * 启用方式：在 .env 配置
 *   VITE_SUPABASE_URL=...        # 形如 https://xxxx.supabase.co
 *   VITE_SUPABASE_ANON_KEY=...
 * 并在游戏内「设置 → 云同步」打开开关、填写同步码。
 *
 * 表结构(按「同步码」存档)：
 *   create table echo_saves (
 *     sync_code   text primary key,
 *     version     int  not null,
 *     updated_at  bigint not null,
 *     data        jsonb not null
 *   );
 *   -- RLS 可按需放开匿名读写(同步码即凭证)，或接入账号体系。
 * ============================================================ */

const URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '')
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const TABLE = 'echo_saves'

export class SupabaseAdapter implements SyncAdapter {
  readonly id = 'supabase'
  readonly name = 'Supabase 云同步'

  isEnabled(): boolean {
    return Boolean(URL && KEY)
  }

  private headers(): Record<string, string> {
    return {
      apikey: KEY!,
      Authorization: `Bearer ${KEY}`,
      'Content-Type': 'application/json',
    }
  }

  async pull(syncCode: string): Promise<SyncResult> {
    if (!this.isEnabled()) return { status: 'unconfigured' }
    try {
      const res = await fetch(
        `${URL}/rest/v1/${TABLE}?sync_code=eq.${encodeURIComponent(syncCode)}&select=*`,
        { headers: this.headers() },
      )
      if (!res.ok) return { status: 'error', message: `远端返回 ${res.status}` }
      const rows = (await res.json()) as Array<{ version: number; updated_at: number; data: SaveState }>
      if (!rows.length) return { status: 'no-remote' }
      const row = rows[0]
      const remote: RemoteSave = { version: row.version, updatedAt: row.updated_at, data: row.data }
      return { status: 'ok', remote }
    } catch (e) {
      return { status: 'error', message: (e as Error).message }
    }
  }

  async push(save: SaveState, syncCode: string): Promise<SyncResult> {
    if (!this.isEnabled()) return { status: 'unconfigured' }
    try {
      const body = JSON.stringify({
        sync_code: syncCode,
        version: save.version,
        updated_at: save.updatedAt,
        data: save,
      })
      const res = await fetch(`${URL}/rest/v1/${TABLE}?on_conflict=sync_code`, {
        method: 'POST',
        headers: { ...this.headers(), Prefer: 'resolution=merge-duplicates,return=minimal' },
        body,
      })
      if (!res.ok) return { status: 'error', message: `远端返回 ${res.status}` }
      return { status: 'ok' }
    } catch (e) {
      return { status: 'error', message: (e as Error).message }
    }
  }
}
