import type { CategoryId, CategoryMeta, PatternKind } from '../schema'
import { CATEGORY_IDS } from '../schema'

/* ============================================================
 * 八相：既是「残响」的分类，也是战斗属性。
 * 克制由「相环」决定：每相强克其后两相、被其前两相所克(对称、可被配平脚本验证)。
 * ============================================================ */

export const CATEGORIES: Record<CategoryId, CategoryMeta> = {
  ember: {
    id: 'ember',
    name: '焰',
    romaji: 'Ember',
    essence: '温度与热望——所有被冷却、被遗落的炽烈。',
    hue: 16,
    glyphPool: ['焰', '烬', '炎', '燎', '灼', '焚', '燧', '煌', '熹', '燃'],
    patternBias: ['flame', 'rays'],
  },
  verdure: {
    id: 'verdure',
    name: '茵',
    romaji: 'Verdure',
    essence: '生长与生命——枯萎前最后一次抽芽的记忆。',
    hue: 132,
    glyphPool: ['茵', '苔', '蘅', '荏', '蔓', '萌', '蓁', '荟', '蕤', '芔'],
    patternBias: ['leaf', 'orbit'],
  },
  terra: {
    id: 'terra',
    name: '垠',
    romaji: 'Terra',
    essence: '土石、场所与废墟——再也回不去的地方。',
    hue: 34,
    glyphPool: ['垠', '砾', '磐', '壤', '峦', '嶂', '碑', '堮', '塬', '碛'],
    patternBias: ['strata', 'lattice'],
  },
  tide: {
    id: 'tide',
    name: '汐',
    romaji: 'Tide',
    essence: '时间与记忆之流——被冲刷殆尽的往昔。',
    hue: 202,
    glyphPool: ['汐', '潮', '澜', '涟', '溟', '沧', '潋', '汜', '渺', '泬'],
    patternBias: ['tide', 'echo'],
  },
  gale: {
    id: 'gale',
    name: '翎',
    romaji: 'Gale',
    essence: '声与风、歌与言——散入空气里再不复闻的话语。',
    hue: 168,
    glyphPool: ['翎', '籁', '飔', '翔', '翼', '鸣', '箫', '哨', '翙', '翯'],
    patternBias: ['plume', 'echo'],
  },
  aether: {
    id: 'aether',
    name: '枢',
    romaji: 'Aether',
    essence: '结构、知识与抽象——失传的法则与机关。',
    hue: 268,
    glyphPool: ['枢', '玑', '篆', '轴', '阙', '章', '律', '纹', '畿', '璇'],
    patternBias: ['lattice', 'orbit'],
  },
  lumen: {
    id: 'lumen',
    name: '曜',
    romaji: 'Lumen',
    essence: '光、荣耀与欢愉——熄灭已久的灿烂时刻。',
    hue: 46,
    glyphPool: ['曜', '晖', '曦', '皎', '耀', '熠', '灿', '昭', '晛', '暳'],
    patternBias: ['rays', 'orbit'],
  },
  umbra: {
    id: 'umbra',
    name: '翳',
    romaji: 'Umbra',
    essence: '暗、秘密与哀恸——被刻意忘却的阴影。',
    hue: 300,
    glyphPool: ['翳', '黯', '幽', '晦', '霭', '黛', '冥', '魅', '曀', '黦'],
    patternBias: ['veil', 'echo'],
  },
}

export const CATEGORY_LIST: CategoryMeta[] = CATEGORY_IDS.map((id) => CATEGORIES[id])

/**
 * 相环顺序(克制计算用)——刻意排成有直觉的流转：
 * 焰→茵→垠→汐→翎→枢→曜→翳→(回到焰)。
 * 每相强克其后 1~2 相，被其前 1~2 相所克。
 */
export const CATEGORY_RING: CategoryId[] = [
  'ember',
  'verdure',
  'terra',
  'tide',
  'gale',
  'aether',
  'lumen',
  'umbra',
]

export const RING_INDEX: Record<CategoryId, number> = CATEGORY_RING.reduce(
  (acc, id, i) => {
    acc[id] = i
    return acc
  },
  {} as Record<CategoryId, number>,
)

export const STRONG_MULT = 1.5
export const WEAK_MULT = 0.66
export const NEUTRAL_MULT = 1

export const PATTERN_KINDS: PatternKind[] = [
  'echo',
  'flame',
  'tide',
  'leaf',
  'strata',
  'plume',
  'rays',
  'veil',
  'lattice',
  'orbit',
]
