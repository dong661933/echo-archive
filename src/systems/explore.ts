import type { Reward } from '../content/schema'
import type { SaveState } from '../state/types'

/* ============================================================
 * 拾遗 / 探索(挂机式获取)：档案馆随时间从夹缝里打捞残渣。
 * 离线也累积，上限 8 小时；产出随章节进度提升，偶尔拾得一件残响。
 * ============================================================ */

const CAP_HOURS = 8

export interface GleaningInfo {
  hours: number
  rewards: Reward[]
  cinder: number
  shard: number
  runedust: number
  foundEcho: boolean
}

export function gleaningInfo(save: SaveState, now: number): GleaningInfo {
  const last = (typeof save.flags.gleaningAt === 'number' ? save.flags.gleaningAt : save.createdAt) || now
  const hours = Math.min(CAP_HOURS, Math.max(0, (now - last) / 3_600_000))
  const chap = Math.max(1, save.chapterProgress)
  const cinder = Math.round(hours * 45 * (1 + chap * 0.25))
  const shard = Math.round(hours * 2.2 * (1 + chap * 0.15))
  const runedust = Math.round(hours * 3 * (1 + chap * 0.15))
  const foundEcho = hours >= 4
  const rewards: Reward[] = [
    { type: 'currency', currency: 'cinder', amount: cinder },
    { type: 'currency', currency: 'shard', amount: shard },
    { type: 'currency', currency: 'runedust', amount: runedust },
  ]
  if (foundEcho) rewards.push({ type: 'echo-random', filter: { rarity: ['faint', 'linger'] } })
  return { hours, rewards, cinder, shard, runedust, foundEcho }
}
