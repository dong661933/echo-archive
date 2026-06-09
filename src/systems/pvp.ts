import { allEchoes } from '../content'
import { computeEchoStats } from '../core/stats'
import { powerScore } from '../core/formulas'
import { makeRng, shuffle, type RNG } from '../core/rng'
import type { SaveState, TeamSnapshot } from '../state/types'
import { teamUnits, activeTeam } from '../state/selectors'

/* ============================================================
 * 异步 PvP：初期用「幽灵/AI 队伍」——按玩家战力生成对手快照，本地即可跑。
 * 实时匹配需后端，先留接口(快照即可被后端替换)。
 * ============================================================ */

const GHOST_NAMES = ['失序的回响', '彼岸的守馆人', '另一道夹缝', '镜中的你', '湮灭边境', '无名的归档者']

export function generateGhostTeam(save: SaveState, rng: RNG = makeRng(`ghost:${save.updatedAt}`)): TeamSnapshot {
  const myUnits = teamUnits(save, activeTeam(save))
  const targetPower = myUnits.reduce((s, u) => s + u.power, 0) || 2000
  const avgLevel = myUnits.length ? Math.round(myUnits.reduce((s, u) => s + u.level, 0) / myUnits.length) : 20

  const pool = shuffle(rng, allEchoes().filter((e) => e.rarity !== 'faint'))
  const members = []
  let power = 0
  for (const echo of pool) {
    if (members.length >= 5) break
    const level = Math.max(1, Math.min(echo.maxLevel, avgLevel + Math.floor((rng() - 0.5) * 8)))
    const stats = computeEchoStats({ echo, level, awaken: Math.min(echo.maxAwaken, Math.floor(avgLevel / 18)) })
    power += powerScore(stats)
    members.push({
      uid: `ghost-${members.length}`,
      echoId: echo.id,
      level,
      awaken: 0,
      stats,
      skills: echo.skills,
      category: echo.category,
      rarity: echo.rarity,
    })
  }
  return {
    ownerName: GHOST_NAMES[Math.floor(rng() * GHOST_NAMES.length)],
    power,
    members,
    createdAt: save.updatedAt,
    ghost: true,
    // 让对手强度围绕玩家波动
    ...(power > targetPower * 1.4 ? {} : {}),
  }
}
