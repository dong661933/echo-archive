import type { Skill, SkillId } from '../schema'

/* ============================================================
 * 种子技能库(人工精修)。生成器会按「行为原型 × 相 × 风味」批量产更多技能，
 * 但这套是战斗引擎一定能正确演算的基准，也供锚点残响/敌人引用。
 * 约定：ultCost 默认 100；普攻命中为自身充能 ultGain；
 * SkillEffect.magnitude：dot 为施法者攻击力百分比；增减益为数值百分比；护盾为施法者攻百分比；
 * 再生为目标最大生命百分比。
 * ============================================================ */

export const SEED_SKILLS: Record<SkillId, Skill> = {
  'sk.strike': {
    id: 'sk.strike',
    name: '凝响',
    kind: 'attack',
    target: 'enemy',
    power: 1,
    hits: 1,
    scaling: 'atk',
    ultGain: 25,
    flavor: '将一缕残响凝成锋,刺向遗忘。',
  },

  // —— 焰 ——
  'sk.ember.atk': {
    id: 'sk.ember.atk',
    name: '灼袭',
    kind: 'attack',
    target: 'enemy',
    power: 1.15,
    scaling: 'atk',
    category: 'ember',
    ultGain: 25,
    effects: [{ status: 'burn', magnitude: 0.35, duration: 2, chance: 0.6 }],
    flavor: '余温未冷,触之成燔。',
  },
  'sk.ember.ult': {
    id: 'sk.ember.ult',
    name: '燔尽之响',
    kind: 'ultimate',
    target: 'all-enemies',
    power: 1.7,
    scaling: 'atk',
    category: 'ember',
    ultCost: 100,
    effects: [{ status: 'burn', magnitude: 0.4, duration: 3, chance: 1 }],
    flavor: '把一整个被遗忘的盛夏,一次烧尽。',
  },

  // —— 汐 ——
  'sk.tide.atk': {
    id: 'sk.tide.atk',
    name: '溯流',
    kind: 'attack',
    target: 'enemy',
    power: 1.1,
    scaling: 'atk',
    category: 'tide',
    ultGain: 25,
    effects: [{ status: 'spdDown', magnitude: 0.2, duration: 2, chance: 0.5 }],
    flavor: '逆着时间的方向,推它一把。',
  },
  'sk.tide.ult': {
    id: 'sk.tide.ult',
    name: '潮没之响',
    kind: 'ultimate',
    target: 'all-enemies',
    power: 1.4,
    scaling: 'atk',
    category: 'tide',
    ultCost: 100,
    effects: [{ status: 'spdDown', magnitude: 0.25, duration: 2, chance: 1 }],
    flavor: '退潮带走的,从不只是沙。',
  },

  // —— 茵 ——
  'sk.verdure.atk': {
    id: 'sk.verdure.atk',
    name: '蔓缚',
    kind: 'attack',
    target: 'enemy',
    power: 1.1,
    scaling: 'atk',
    category: 'verdure',
    ultGain: 25,
    effects: [{ status: 'defDown', magnitude: 0.2, duration: 2, chance: 0.6 }],
    flavor: '枯藤亦记得如何攀缠。',
  },
  'sk.verdure.ult': {
    id: 'sk.verdure.ult',
    name: '蓁蓁之响',
    kind: 'heal',
    target: 'all-allies',
    power: 0.22,
    scaling: 'maxhp',
    category: 'verdure',
    ultCost: 100,
    effects: [{ status: 'regen', magnitude: 0.1, duration: 3, target: 'all-allies' }],
    flavor: '哪怕只剩一粒种子,也要替众生再绿一次。',
  },

  // —— 垠 ——
  'sk.terra.atk': {
    id: 'sk.terra.atk',
    name: '镇压',
    kind: 'attack',
    target: 'enemy',
    power: 1.2,
    scaling: 'atk',
    category: 'terra',
    ultGain: 25,
    effects: [{ status: 'defDown', magnitude: 0.18, duration: 2, chance: 0.5 }],
    flavor: '废墟落下的最后一块砖,记得它压住过什么。',
  },
  'sk.terra.ult': {
    id: 'sk.terra.ult',
    name: '磐圮之响',
    kind: 'ultimate',
    target: 'enemy',
    power: 2.4,
    scaling: 'atk',
    category: 'terra',
    ultCost: 100,
    effects: [{ status: 'stun', magnitude: 1, duration: 1, chance: 0.45 }],
    flavor: '一座城的重量,落在一点上。',
  },

  // —— 翎 ——
  'sk.gale.atk': {
    id: 'sk.gale.atk',
    name: '裂帛',
    kind: 'attack',
    target: 'enemy',
    power: 0.62,
    hits: 2,
    scaling: 'atk',
    category: 'gale',
    ultGain: 25,
    flavor: '一声未尽的话,裂成两半飞出。',
  },
  'sk.gale.ult': {
    id: 'sk.gale.ult',
    name: '千籁之响',
    kind: 'ultimate',
    target: 'all-enemies',
    power: 1.3,
    scaling: 'atk',
    category: 'gale',
    ultCost: 100,
    effects: [{ status: 'silence', magnitude: 1, duration: 1, chance: 0.5 }],
    flavor: '让所有该被听见的,一齐响起。',
  },

  // —— 曜 ——
  'sk.lumen.atk': {
    id: 'sk.lumen.atk',
    name: '曜刺',
    kind: 'attack',
    target: 'enemy',
    power: 1.25,
    scaling: 'atk',
    category: 'lumen',
    ultGain: 25,
    flavor: '熄灭已久的光,仍能灼伤黑暗。',
  },
  'sk.lumen.ult': {
    id: 'sk.lumen.ult',
    name: '皎破之响',
    kind: 'ultimate',
    target: 'enemy',
    power: 2.8,
    scaling: 'atk',
    category: 'lumen',
    ultCost: 100,
    effects: [{ status: 'vuln', magnitude: 0.2, duration: 2, chance: 1 }],
    flavor: '一瞬的灿烂,足以让人记她一生。',
  },

  // —— 翳 ——
  'sk.umbra.atk': {
    id: 'sk.umbra.atk',
    name: '噬影',
    kind: 'attack',
    target: 'enemy',
    power: 1.1,
    scaling: 'atk',
    category: 'umbra',
    ultGain: 25,
    effects: [{ status: 'vuln', magnitude: 0.18, duration: 2, chance: 0.6 }],
    flavor: '它从你不愿回想的地方伸出手。',
  },
  'sk.umbra.ult': {
    id: 'sk.umbra.ult',
    name: '缄默之响',
    kind: 'ultimate',
    target: 'all-enemies',
    power: 1.3,
    scaling: 'atk',
    category: 'umbra',
    ultCost: 100,
    effects: [{ status: 'atkDown', magnitude: 0.25, duration: 2, chance: 1 }],
    flavor: '有些秘密,连刀都不忍出声。',
  },

  // —— 枢 ——
  'sk.aether.atk': {
    id: 'sk.aether.atk',
    name: '解析',
    kind: 'attack',
    target: 'enemy',
    power: 1.1,
    scaling: 'atk',
    category: 'aether',
    ultGain: 25,
    effects: [{ status: 'defDown', magnitude: 0.2, duration: 2, chance: 0.6 }],
    flavor: '把它拆解成失传的公式,再抹去。',
  },
  'sk.aether.ult': {
    id: 'sk.aether.ult',
    name: '律动之响',
    kind: 'ultimate',
    target: 'all-enemies',
    power: 1.5,
    scaling: 'atk',
    category: 'aether',
    ultCost: 100,
    effects: [{ status: 'mark', magnitude: 0.2, duration: 2, chance: 1 }],
    flavor: '一条没人记得的法则,重新运转起来。',
  },

  // —— 通用辅助 ——
  'sk.buff.warcry': {
    id: 'sk.buff.warcry',
    name: '战意',
    kind: 'buff',
    target: 'all-allies',
    cooldown: 3,
    effects: [{ status: 'atkUp', magnitude: 0.25, duration: 2, target: 'all-allies' }],
    ultGain: 12,
    flavor: '提醒它们:还有值得守的。',
  },
  'sk.debuff.wither': {
    id: 'sk.debuff.wither',
    name: '枯朽',
    kind: 'debuff',
    target: 'all-enemies',
    cooldown: 3,
    effects: [
      { status: 'defDown', magnitude: 0.25, duration: 2 },
      { status: 'atkDown', magnitude: 0.15, duration: 2 },
    ],
    ultGain: 12,
    flavor: '让遗忘也尝尝被遗忘的滋味。',
  },
  'sk.heal.solace': {
    id: 'sk.heal.solace',
    name: '抚慰',
    kind: 'heal',
    target: 'lowest-ally',
    power: 0.3,
    scaling: 'maxhp',
    cooldown: 2,
    ultGain: 12,
    flavor: '它替谁都疼,唯独不替自己。',
  },

  // —— 被动 ——
  'sk.pas.guard': {
    id: 'sk.pas.guard',
    name: '守势',
    kind: 'passive',
    target: 'self',
    passive: { when: 'battle-start', effect: { status: 'defUp', magnitude: 0.25, duration: 99 } },
    flavor: '站在门口的,从不为自己而立。',
  },
  'sk.pas.fervor': {
    id: 'sk.pas.fervor',
    name: '炽心',
    kind: 'passive',
    target: 'self',
    passive: {
      when: 'on-low-hp',
      threshold: 0.4,
      effect: { status: 'atkUp', magnitude: 0.35, duration: 3 },
    },
    flavor: '将熄之火,最烫。',
  },
  'sk.pas.requiem': {
    id: 'sk.pas.requiem',
    name: '回响',
    kind: 'passive',
    target: 'self',
    passive: { when: 'on-kill', effect: { heal: 0.15 } },
    flavor: '每送走一个遗忘,就想起一件旧事。',
  },
}

export const SEED_SKILL_IDS = Object.keys(SEED_SKILLS)

/** 按相取一组「普攻+大招」，供锚点/生成器引用 */
export const CATEGORY_SKILL_SETS: Record<string, { atk: SkillId; ult: SkillId }> = {
  ember: { atk: 'sk.ember.atk', ult: 'sk.ember.ult' },
  tide: { atk: 'sk.tide.atk', ult: 'sk.tide.ult' },
  verdure: { atk: 'sk.verdure.atk', ult: 'sk.verdure.ult' },
  terra: { atk: 'sk.terra.atk', ult: 'sk.terra.ult' },
  gale: { atk: 'sk.gale.atk', ult: 'sk.gale.ult' },
  lumen: { atk: 'sk.lumen.atk', ult: 'sk.lumen.ult' },
  umbra: { atk: 'sk.umbra.atk', ult: 'sk.umbra.ult' },
  aether: { atk: 'sk.aether.atk', ult: 'sk.aether.ult' },
}
