import type { CurrencyId, CurrencyMeta } from '../schema'
import { CURRENCY_IDS } from '../schema'

/* ============================================================
 * 六种货币——闭环经济：每种都有明确「产出口」与「消耗口」，无孤儿货币。
 *   余烬  cinder   ← 战斗/日常        → 锻造升级、商店
 *   碎片  shard    ← 重复残响转化      → 融合、锻造强化
 *   音叉  tuning   ← 日常/里程碑/抽空  → 调谐(抽卡)
 *   符尘  runedust ← 战斗掉落/分解符文 → 符文升级
 *   催化  catalyst ← 掉落/事件        → 融合(升稀有)
 *   星砂  astra    ← 高难掉落/高稀重复 → 觉醒升星
 * ============================================================ */
export const CURRENCIES: Record<CurrencyId, CurrencyMeta> = {
  cinder: {
    id: 'cinder',
    name: '余烬',
    symbol: '✺',
    hue: 28,
    source: '战斗结算、每日任务、关卡首通',
    sink: '锻造(残响升级)、商店兑换',
  },
  shard: {
    id: 'shard',
    name: '回响碎片',
    symbol: '◈',
    hue: 200,
    source: '重复残响转化、卡池抽空补偿、分解',
    sink: '融合、锻造强化、符文打造',
  },
  tuning: {
    id: 'tuning',
    name: '共鸣音叉',
    symbol: '⌇',
    hue: 172,
    source: '每日/每周、里程碑、事件、卡池抽空',
    sink: '调谐(抽卡)',
    premium: true,
  },
  runedust: {
    id: 'runedust',
    name: '符文尘',
    symbol: '⁂',
    hue: 268,
    source: '战斗掉落、分解符文',
    sink: '符文升级',
  },
  catalyst: {
    id: 'catalyst',
    name: '凝晶催化',
    symbol: '❖',
    hue: 300,
    source: '高难掉落、事件、合成产出',
    sink: '融合(通往更高稀有)',
  },
  astra: {
    id: 'astra',
    name: '觉醒星砂',
    symbol: '✶',
    hue: 46,
    source: '高难度掉落、高稀有重复转化',
    sink: '觉醒(升星)',
  },
}

export const CURRENCY_LIST: CurrencyMeta[] = CURRENCY_IDS.map((id) => CURRENCIES[id])
