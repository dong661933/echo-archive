import { useGame } from '../../state/store'
import { activeTeam, teamPower } from '../../state/selectors'
import { Button, EmptyState, Panel, SectionTitle } from '../primitives'
import { fmt } from '../visual'

export function PvpView() {
  const save = useGame((s) => s.save)
  const startPvp = useGame((s) => s.startPvp)
  const setView = useGame((s) => s.setView)
  const team = activeTeam(save)
  const power = teamPower(save, team)
  const filled = team.members.filter(Boolean).length

  return (
    <div className="space-y-4">
      <Panel glow>
        <SectionTitle sub="异步对战 · 幽灵队伍">对影 · 与另一道夹缝交锋</SectionTitle>
        <p className="text-pretty text-sm text-mist">
          在夹缝深处，存在着其它守馆人的残影。挑战它们的队伍快照——无需联网，本地即可一战。
          （实时匹配需要后端，接口已留；当前以 AI / 幽灵队伍呈现。）
        </p>
      </Panel>

      <div className="grid gap-4 sm:grid-cols-3">
        <Panel>
          <div className="label-archive mb-1">对战胜场</div>
          <div className="font-display text-2xl text-good">{save.stats.pvpWins}</div>
        </Panel>
        <Panel>
          <div className="label-archive mb-1">败北</div>
          <div className="font-display text-2xl text-danger">{save.stats.pvpLosses}</div>
        </Panel>
        <Panel>
          <div className="label-archive mb-1">出战队伍战力</div>
          <div className="font-display text-2xl text-seam">{fmt(power)}</div>
        </Panel>
      </div>

      {filled === 0 ? (
        <EmptyState title="队伍空无一人" hint="先去「残响」编队。" />
      ) : (
        <Panel className="flex flex-col items-center gap-3 py-8 text-center">
          <div className="animate-breathe text-3xl text-seam">影</div>
          <p className="text-pretty text-sm text-mist">系统将依你的战力，召唤一道与你相称的残影。胜利可得共鸣音叉与余烬。</p>
          <div className="flex gap-2">
            <Button variant="seam" onClick={() => startPvp()}>
              寻找对手
            </Button>
            <Button variant="ghost" onClick={() => setView('team')}>
              调整队伍
            </Button>
          </div>
        </Panel>
      )}
    </div>
  )
}
