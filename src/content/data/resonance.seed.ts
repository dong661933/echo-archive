import type { ResonanceSet, ResonanceSetId } from '../schema'

/* ============================================================
 * 种子共鸣套组。集齐同一逝者/世界/事件的残响 → 全局被动加成 + 解锁剧情碎片。
 * 制造「就差一件」的钩子。生成器会按词库续写大量套组。
 * ============================================================ */

export const SEED_RESONANCE_SETS: Record<ResonanceSetId, ResonanceSet> = {
  'set.lampkeeper': {
    id: 'set.lampkeeper',
    name: '守灯人的一生',
    kind: 'life',
    theme: '一个守了四十年灯、最终连同灯塔一起被遗忘的人。',
    loreIntro:
      '没有人记得他的名字。但他守过的灯、挡过风的外套、记过潮汐的手记、报过信的钟、煮过孤独的壶——都记得他。把它们重新聚拢，他的一生便会在档案馆里，再亮一次。',
    members: [
      'ech.lampkeeper.lamp',
      'ech.lampkeeper.coat',
      'ech.lampkeeper.logbook',
      'ech.lampkeeper.bell',
      'ech.lampkeeper.kettle',
    ],
    tiers: [
      {
        need: 2,
        title: '初聚',
        bonus: { stats: { hpPct: 0.06 }, note: '守灯人的物件开始彼此呼应' },
        fragmentId: 'nr.lamp.1',
      },
      {
        need: 3,
        title: '相照',
        bonus: { categoryBoost: { category: 'lumen', allPct: 0.08 }, note: '灯火渐明' },
        fragmentId: 'nr.lamp.2',
      },
      {
        need: 5,
        title: '一生重燃',
        bonus: { stats: { atkPct: 0.1, hpPct: 0.1 }, cinderBoost: 0.1, note: '他的一生，在此刻被完整记起' },
        fragmentId: 'nr.lamp.3',
      },
    ],
    hue: 46,
  },
}

export const SEED_RESONANCE_IDS = Object.keys(SEED_RESONANCE_SETS)
