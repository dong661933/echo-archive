import type { SaveState } from '../types'
import type { SyncAdapter, SyncResult } from './adapter'

/* ============================================================
 * 默认同步适配器：纯本地，不联网。pull 永远 no-remote，push 直接成功(无操作)。
 * 这是开箱即用的形态——不强制登录，离线完整可玩。
 * ============================================================ */
export class LocalOnlyAdapter implements SyncAdapter {
  readonly id = 'local-only'
  readonly name = '仅本地'
  isEnabled(): boolean {
    return false // 不参与云同步
  }
  async pull(): Promise<SyncResult> {
    return { status: 'no-remote', message: '当前为仅本地模式，未连接云端。' }
  }
  async push(_save: SaveState): Promise<SyncResult> {
    return { status: 'ok', message: '仅本地模式，已保存在本机。' }
  }
}
