import { CONTENT } from '../../content'
import { CURRENCIES } from '../../content/data/currencies'
import { useGame } from '../../state/store'
import { gameDay } from '../../state/util'
import { Button, EmptyState, Panel, SectionTitle } from '../primitives'
import { cn } from '../visual'

export function EventsView() {
  const save = useGame((s) => s.save)
  const claimLogin = useGame((s) => s.claimLogin)
  const setView = useGame((s) => s.setView)
  const day = gameDay(save.epochDay0)

  const events = Object.values(CONTENT.events)
    .map((ev) => {
      let inWindow = false
      let label = ''
      if (ev.cycleDays) {
        const phase = ((day - ev.startDay) % ev.cycleDays + ev.cycleDays) % ev.cycleDays
        inWindow = day >= ev.startDay && phase < ev.durationDays
        label = inWindow ? `进行中（轮换，剩 ${ev.durationDays - phase} 天）` : `下次开启于 ${ev.cycleDays - phase} 天后`
      } else {
        const d = day - ev.startDay
        inWindow = d >= 0 && d < ev.durationDays
        label = d < 0 ? `${-d} 天后开启` : inWindow ? `进行中（剩 ${ev.durationDays - d} 天）` : '已结束'
      }
      return { ev, inWindow, label }
    })
    .sort((a, b) => Number(b.inWindow) - Number(a.inWindow))

  return (
    <div className="space-y-4">
      <Panel glow>
        <SectionTitle sub={`第 ${day + 1} 夜`}>事件 · 夹缝中的潮汐</SectionTitle>
        <p className="text-pretty text-sm text-mist">
          档案馆的时序随你而动。限时活动、轮换卡池与登录馈赠，都依你自己的游戏日历而开阖。
        </p>
      </Panel>

      {events.length === 0 ? (
        <EmptyState title="暂无活动" />
      ) : (
        events.map(({ ev, inWindow, label }) => (
          <Panel key={ev.id} className={cn(!inWindow && 'opacity-60')}>
            <div className="flex items-center justify-between">
              <span className="font-display text-lg" style={{ color: `hsl(${ev.hue} 60% 64%)` }}>
                {ev.name}
              </span>
              <span className={cn('text-xs', inWindow ? 'text-seam' : 'text-ghost')}>{label}</span>
            </div>
            <p className="mt-1 text-pretty text-sm text-mist">{ev.description}</p>

            {ev.kind === 'login' && ev.loginRewards && (
              <div className="mt-3">
                <div className="flex flex-wrap gap-2">
                  {ev.loginRewards.map((reward, i) => {
                    const claimedCount = save.events[ev.id]?.claimedLogin ?? 0
                    const claimed = i < claimedCount
                    const claimableNow = i === claimedCount && inWindow && day - ev.startDay >= i
                    return (
                      <div
                        key={i}
                        className={cn(
                          'flex w-16 flex-col items-center gap-1 rounded-lg border p-2 text-center text-[11px]',
                          claimed ? 'border-line/30 opacity-50' : claimableNow ? 'border-seam/60 bg-seam/10' : 'border-line/40',
                        )}
                      >
                        <div className="text-ghost">第{i + 1}日</div>
                        {reward.map((r, j) =>
                          r.type === 'currency' ? (
                            <div key={j} className="text-ink">
                              <span style={{ color: `hsl(${CURRENCIES[r.currency].hue} 70% 62%)` }}>{CURRENCIES[r.currency].symbol}</span>
                              {Array.isArray(r.amount) ? r.amount[0] : r.amount}
                            </div>
                          ) : null,
                        )}
                        {claimed && <div className="text-good">✓</div>}
                      </div>
                    )
                  })}
                </div>
                <Button
                  variant="seam"
                  className="mt-3"
                  disabled={!inWindow || (save.events[ev.id]?.claimedLogin ?? 0) > day - ev.startDay}
                  onClick={() => claimLogin(ev.id)}
                >
                  领取今日馈赠
                </Button>
              </div>
            )}

            {ev.kind === 'rush' && inWindow && (
              <Button variant="primary" className="mt-3" onClick={() => setView('map')}>
                前往征程（掉落更丰）
              </Button>
            )}
          </Panel>
        ))
      )}
    </div>
  )
}
