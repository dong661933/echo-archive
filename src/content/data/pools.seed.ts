import type { GachaPool, PoolId } from '../schema'
import { ANCHOR_ECHOES } from './echoes.anchor'

/* ============================================================
 * 种子卡池。不重复抽取：同一残响抽到即从池移除；抽空→转碎片或轮换(此处两者都做)。
 * 生成器会按套组/相主题续写更多主题池与事件池。
 * ============================================================ */

const anchorEntries = ANCHOR_ECHOES.filter((e) => e.rarity !== 'faint').map((e) => ({ echoId: e.id }))

export const SEED_POOLS: Record<PoolId, GachaPool> = {
  'pool.standard': {
    id: 'pool.standard',
    name: '常驻调谐',
    description: '向档案馆深处调谐，唤回沉睡的残响。同一件残响只会回应一次。',
    kind: 'standard',
    currency: 'tuning',
    cost: 1,
    multiCost: 10,
    entries: anchorEntries,
    rates: { linger: 0.604, clear: 0.27, resonant: 0.1, sounding: 0.022, last: 0.004 },
    pity: { soft: 65, hard: 80, rarityFloor: 'sounding' },
    rateUp: ['ech.lampkeeper.lamp'],
    onEmpty: 'both',
    emptyReward: { currency: 'shard', amount: 50 },
    featured: true,
  },
  'pool.beginner': {
    id: 'pool.beginner',
    name: '初响·新守馆人',
    description: '初次调谐的微光。前十次调谐内，必有一件鸣响级残响回应你。',
    kind: 'beginner',
    currency: 'tuning',
    cost: 1,
    multiCost: 8,
    entries: anchorEntries,
    rates: { linger: 0.5, clear: 0.32, resonant: 0.14, sounding: 0.036, last: 0.004 },
    pity: { soft: 8, hard: 10, rarityFloor: 'sounding' },
    onEmpty: 'shards',
    emptyReward: { currency: 'shard', amount: 60 },
  },
}

export const SEED_POOL_IDS = Object.keys(SEED_POOLS)
