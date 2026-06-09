import type { SaveState } from '../types'

/* ============================================================
 * 云同步接口(先搭骨架，默认关闭)。
 * 游戏逻辑只依赖这个接口，不直接碰存储/远端。默认 LocalOnlyAdapter。
 * 冲突按 version/updatedAt 提示用户，绝不静默覆盖(见 SyncManager)。
 * ============================================================ */

export interface RemoteSave {
  version: number
  updatedAt: number
  data: SaveState
}

export type SyncStatus = 'ok' | 'no-remote' | 'conflict' | 'unconfigured' | 'error'

export interface SyncResult {
  status: SyncStatus
  remote?: RemoteSave
  message?: string
}

export interface SyncAdapter {
  readonly id: string
  readonly name: string
  /** 是否已配置并启用 */
  isEnabled(): boolean
  /** 拉取远端存档(按同步码) */
  pull(syncCode: string): Promise<SyncResult>
  /** 推送本地存档到远端 */
  push(save: SaveState, syncCode: string): Promise<SyncResult>
}

export type ConflictResolution = 'local' | 'remote' | 'cancel'

/**
 * 同步管理器：封装拉/推与冲突判定。
 * - 远端不存在 → 直接推本地
 * - 远端更新但本地自上次同步后也改过 → 返回 conflict，交由 UI 让用户选择
 * - 否则按 updatedAt 取较新者
 */
export class SyncManager {
  constructor(private adapter: SyncAdapter) {}

  get name(): string {
    return this.adapter.name
  }
  get enabled(): boolean {
    return this.adapter.isEnabled()
  }
  setAdapter(a: SyncAdapter): void {
    this.adapter = a
  }

  async pull(code: string): Promise<SyncResult> {
    if (!this.adapter.isEnabled()) return { status: 'unconfigured' }
    return this.adapter.pull(code)
  }

  async push(save: SaveState, code: string): Promise<SyncResult> {
    if (!this.adapter.isEnabled()) return { status: 'unconfigured' }
    return this.adapter.push(save, code)
  }

  /** 协调一次同步，返回需 UI 处理的结论 */
  async reconcile(
    local: SaveState,
    code: string,
  ): Promise<{ status: SyncStatus; remote?: RemoteSave; needsChoice?: boolean }> {
    if (!this.adapter.isEnabled()) return { status: 'unconfigured' }
    const pulled = await this.adapter.pull(code)
    if (pulled.status === 'no-remote') {
      const pushed = await this.adapter.push(local, code)
      return { status: pushed.status }
    }
    if (pulled.status !== 'ok' || !pulled.remote) return { status: pulled.status }

    const remote = pulled.remote
    const localChangedSinceSync =
      !local.sync.lastPull || local.updatedAt > local.sync.lastPull
    const remoteIsNewer = remote.updatedAt > (local.sync.lastPull ?? 0)

    if (localChangedSinceSync && remoteIsNewer) {
      return { status: 'conflict', remote, needsChoice: true }
    }
    if (remoteIsNewer) return { status: 'ok', remote }
    // 本地较新 → 推送
    const pushed = await this.adapter.push(local, code)
    return { status: pushed.status }
  }
}
