import type { NarrativeFragment, NarrativeId } from '../schema'

/* ============================================================
 * 种子叙事。主线 nr.m* 随进度揭开；nr.lamp.* 随守灯人套组集齐解锁。
 * 生成器会按词库灌入完整主线与大量碎片。
 * ============================================================ */

export const SEED_NARRATIVE: Record<NarrativeId, NarrativeFragment> = {
  'nr.m01': {
    id: 'nr.m01',
    title: '接馆',
    thread: 'main',
    order: 1,
    speaker: '档案馆',
    body: '欢迎来到夹缝。\n\n你不记得自己是怎么来的——没有人记得。但门在你身后合上时，我认出了你：又一个守馆人。\n\n世界正在被「遗忘」吃掉。每当一件事物被彻底忘记，它不会消失，而是褪了色，顺着夹缝漂到这里，成为一缕「残响」。\n\n你的工作很简单，也很难：把它们归档，记住它们；然后，在遗忘找上门时，唤醒它们，与你并肩。',
  },
  'nr.m02': {
    id: 'nr.m02',
    title: '第一缕',
    thread: 'main',
    order: 2,
    speaker: '守馆人',
    body: '潮声越来越轻了。\n\n我把手按在档案台上，第一缕残响顺着我的指缝沉下去，落进图鉴里——一座雾港，正在被海与遗忘一起淹没。\n\n它在求救。或者说，它在求我，记住它。',
  },
  'nr.m03': {
    id: 'nr.m03',
    title: '停摆',
    thread: 'main',
    order: 5,
    speaker: '档案馆',
    body: '雾港之后，残响把你引向更深的裂隙。\n\n一座城，连同它的钟楼，停在了某个无人记得的时刻。\n\n你开始怀疑：遗忘不是天灾。它有方向，有意图——它在找什么。也许，在找你。',
  },
  'nr.m04': {
    id: 'nr.m04',
    title: '重新摆动',
    thread: 'main',
    order: 8,
    speaker: '残响',
    body: '钟摆重新动了。\n\n时间记起了如何流动，整座城在你身后缓缓地、艰难地，开始呼吸。\n\n「谢谢你记得我们。」——这是被唤醒的残响，第一次主动对你说话。',
  },

  // —— 守灯人套组碎片 ——
  'nr.lamp.1': {
    id: 'nr.lamp.1',
    title: '守灯人 · 其一',
    thread: 'resonance',
    setId: 'set.lampkeeper',
    speaker: '残响',
    body: '他每晚爬上两百级台阶，把灯点亮。\n\n妻子还在时，她会在底下数着台阶等他。后来只剩他自己数。',
  },
  'nr.lamp.2': {
    id: 'nr.lamp.2',
    title: '守灯人 · 其二',
    thread: 'resonance',
    setId: 'set.lampkeeper',
    speaker: '残响',
    body: '航线改道那年，海上再没有船经过。\n\n上头来信说，灯塔可以停了。他读完，把信折好，照旧上楼，点灯。\n\n「万一呢。」他对空荡荡的海说。',
  },
  'nr.lamp.3': {
    id: 'nr.lamp.3',
    title: '守灯人 · 其三',
    thread: 'resonance',
    setId: 'set.lampkeeper',
    speaker: '守馆人',
    body: '他走的那夜，灯还亮着，又亮了整整四十年，靠的是什么，没人说得清。\n\n直到整座灯塔连同他一起被忘记，这点光才终于漂到我这里。\n\n现在我替他点着。万一呢。',
  },
}

export const SEED_NARRATIVE_IDS = Object.keys(SEED_NARRATIVE)
