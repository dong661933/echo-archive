import { useRef, useState } from 'react'
import { CONTENT_STATS } from '../../content'
import { SAVE_VERSION } from '../../state/types'
import { useGame } from '../../state/store'
import { SupabaseAdapter } from '../../state/sync/supabase'
import { Button, Modal, Panel, SectionTitle } from '../primitives'
import { cn } from '../visual'

const supa = new SupabaseAdapter()

function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button onClick={() => onChange(!on)} className="flex w-full items-center justify-between py-2 text-left">
      <div>
        <div className="text-sm text-ink">{label}</div>
        {hint && <div className="text-xs text-ghost">{hint}</div>}
      </div>
      <span className={cn('relative h-5 w-9 rounded-full transition-colors', on ? 'bg-seam/60' : 'bg-line/60')}>
        <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-ink transition-transform', on ? 'translate-x-4' : 'translate-x-0.5')} />
      </span>
    </button>
  )
}

function Slider({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <label className="block py-2">
      <div className="mb-1 flex justify-between text-sm">
        <span className="text-ink">{label}</span>
        <span className="text-ghost tabular">{Math.round(value * 100)}</span>
      </div>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[rgb(var(--c-seam))]"
      />
    </label>
  )
}

export function SettingsView() {
  const save = useGame((s) => s.save)
  const set = useGame((s) => s.setSetting)
  const exportSave = useGame((s) => s.exportSave)
  const importSave = useGame((s) => s.importSave)
  const hardReset = useGame((s) => s.hardReset)
  const toast = useGame((s) => s.toast)
  const fileRef = useRef<HTMLInputElement>(null)
  const [resetConfirm, setResetConfirm] = useState(false)
  const st = save.settings

  return (
    <div className="space-y-4">
      <SectionTitle sub="守馆人的偏好">设置</SectionTitle>

      <Panel>
        <div className="label-archive mb-1">外观与无障碍</div>
        <div className="mb-2 flex items-center justify-between py-2">
          <span className="text-sm text-ink">主题</span>
          <div className="flex gap-1.5">
            {(['dark', 'paper'] as const).map((thm) => (
              <button
                key={thm}
                onClick={() => set('theme', thm)}
                className={cn(
                  'rounded-lg border px-3 py-1 text-xs',
                  st.theme === thm ? 'border-seam/50 bg-seam/15 text-seam' : 'border-line/40 text-ghost',
                )}
              >
                {thm === 'dark' ? '夹缝（暗）' : '档案纸（浅）'}
              </button>
            ))}
          </div>
        </div>
        <Toggle on={st.reduceMotion} onChange={(v) => set('reduceMotion', v)} label="减少动效" hint="关闭非必要动画，照顾前庭敏感与低性能设备" />
        <Toggle on={st.highContrast} onChange={(v) => set('highContrast', v)} label="高对比" hint="增强文字与背景对比度" />
        <Toggle on={st.confirmActions} onChange={(v) => set('confirmActions', v)} label="重要操作二次确认" />
      </Panel>

      <Panel>
        <div className="label-archive mb-1">音景</div>
        <Toggle on={!st.muted} onChange={(v) => set('muted', !v)} label="开启声音" hint="程序化生成的氛围音与音效，零素材文件" />
        <Slider value={st.audioMaster} onChange={(v) => set('audioMaster', v)} label="主音量" />
        <Slider value={st.audioMusic} onChange={(v) => set('audioMusic', v)} label="氛围音乐" />
        <Slider value={st.audioSfx} onChange={(v) => set('audioSfx', v)} label="音效" />
      </Panel>

      <Panel>
        <div className="label-archive mb-1">战斗</div>
        <Toggle on={st.autoBattle} onChange={(v) => set('autoBattle', v)} label="默认自动战斗" />
        <div className="flex items-center justify-between py-2">
          <span className="text-sm text-ink">默认战斗速度</span>
          <div className="flex gap-1.5">
            {([1, 2, 3] as const).map((sp) => (
              <button
                key={sp}
                onClick={() => set('battleSpeed', sp)}
                className={cn('rounded-lg border px-3 py-1 text-xs', st.battleSpeed === sp ? 'border-seam/50 bg-seam/15 text-seam' : 'border-line/40 text-ghost')}
              >
                {sp}×
              </button>
            ))}
          </div>
        </div>
      </Panel>

      <Panel>
        <div className="label-archive mb-1">存档</div>
        <p className="mb-2 text-xs text-ghost">本地优先：进度全程保存在本机（IndexedDB），离线可玩，不强制登录。建议定期导出备份。</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="soft" onClick={exportSave}>
            导出存档（JSON）
          </Button>
          <Button variant="soft" onClick={() => fileRef.current?.click()}>
            导入存档
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              const text = await file.text()
              const res = importSave(text)
              if (!res.ok) toast(res.error ?? '导入失败', 'warn')
              e.target.value = ''
            }}
          />
          <Button variant="danger" onClick={() => setResetConfirm(true)}>
            清空并重开
          </Button>
        </div>
      </Panel>

      <Panel>
        <div className="label-archive mb-1">云同步</div>
        {supa.isEnabled() ? (
          <SyncPanel />
        ) : (
          <p className="text-xs text-ghost">
            当前为「仅本地」模式。云同步接口已内置（Supabase 适配器），在 <code className="text-mist">.env</code> 配置
            <code className="text-mist"> VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY</code> 后即可启用，按同步码跨设备同步，冲突会提示而非静默覆盖。
          </p>
        )}
      </Panel>

      <Panel>
        <div className="label-archive mb-1">关于</div>
        <p className="text-pretty text-sm text-mist">
          《回响档案馆》— 纯文字驱动、收集为核心的收集养成 RPG。零美术素材，视觉全由 CSS/SVG 程序化生成。本地优先 + PWA，可离线游玩、添加到主屏。
        </p>
        <div className="mt-2 text-xs text-ghost tabular">
          存档版本 v{SAVE_VERSION} · 残响 {CONTENT_STATS.echoes} · 共鸣套组 {CONTENT_STATS.resonanceSets} · 卡池 {CONTENT_STATS.pools} · 敌人 {CONTENT_STATS.enemies}
        </div>
      </Panel>

      <Modal open={resetConfirm} onClose={() => setResetConfirm(false)} title="清空所有进度？">
        <p className="text-sm text-mist">
          这会<strong className="text-danger">永久删除本机存档</strong>并重新开始。此操作不可撤销，建议先导出备份。
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setResetConfirm(false)}>
            取消
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              await hardReset()
              setResetConfirm(false)
            }}
          >
            确认清空
          </Button>
        </div>
      </Modal>
    </div>
  )
}

function SyncPanel() {
  const save = useGame((s) => s.save)
  const [code, setCode] = useState(save.sync.syncCode ?? '')
  return (
    <div className="space-y-2">
      <p className="text-xs text-ghost">输入同步码以跨设备同步。冲突时会提示选择，不会静默覆盖。</p>
      <input
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="同步码"
        className="w-full rounded-lg border border-line/50 bg-surface/60 px-3 py-1.5 text-sm text-ink outline-none focus:border-seam/50"
      />
      <div className="flex gap-2">
        <Button variant="soft">上传</Button>
        <Button variant="soft">下载</Button>
      </div>
    </div>
  )
}
