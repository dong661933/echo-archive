import type { CategoryId, Enemy, EnemyId, RarityId } from '../schema'
import { makeStats, makeVisual, type Role } from './_authoring'
import { CATEGORY_SKILL_SETS } from './skills.seed'

/* ============================================================
 * 种子敌人：遗忘造物与被腐蚀的残响。等级在战斗布阵时按关卡/难度缩放。
 * ============================================================ */

function enemyDef(args: {
  id: EnemyId
  name: string
  category: CategoryId
  rarity: RarityId
  role: Role
  ai: Enemy['ai']
  desc?: string
  isBoss?: boolean
  bossMult?: number
}): Enemy {
  const s = makeStats(args.rarity, args.role)
  if (args.isBoss) {
    const m = args.bossMult ?? 2.4
    s.hp = Math.round(s.hp * m)
    s.atk = Math.round(s.atk * 1.25)
    s.def = Math.round(s.def * 1.2)
  }
  const skl = CATEGORY_SKILL_SETS[args.category]
  return {
    id: args.id,
    name: args.name,
    category: args.category,
    base: s,
    skills: ['sk.strike', skl.atk, skl.ult],
    visual: makeVisual(args.id, args.category),
    ai: args.ai,
    isBoss: args.isBoss,
    desc: args.desc,
  }
}

export const SEED_ENEMIES: Record<EnemyId, Enemy> = {
  'en.faded.ember': enemyDef({
    id: 'en.faded.ember',
    name: '褪色的余烬',
    category: 'ember',
    rarity: 'faint',
    role: 'striker',
    ai: 'aggressive',
    desc: '曾是某场欢庆的余温，如今只剩想烫伤一切的冲动。',
  }),
  'en.faded.tide': enemyDef({
    id: 'en.faded.tide',
    name: '缄默的潮',
    category: 'tide',
    rarity: 'faint',
    role: 'mystic',
    ai: 'balanced',
    desc: '退得太远的潮，忘了岸的形状。',
  }),
  'en.faded.verdure': enemyDef({
    id: 'en.faded.verdure',
    name: '枯萎的茵',
    category: 'verdure',
    rarity: 'faint',
    role: 'guardian',
    ai: 'support',
    desc: '它一边凋零，一边死死攥着最后一点绿。',
  }),
  'en.faded.gale': enemyDef({
    id: 'en.faded.gale',
    name: '喑哑的翎',
    category: 'gale',
    rarity: 'faint',
    role: 'skirmisher',
    ai: 'aggressive',
    desc: '一句没能说完的话，碎成了乱风。',
  }),
  'en.faded.terra': enemyDef({
    id: 'en.faded.terra',
    name: '崩解的垠',
    category: 'terra',
    rarity: 'linger',
    role: 'guardian',
    ai: 'balanced',
    desc: '一处地方塌陷后的执念，仍想把谁压在底下。',
  }),
  'en.faded.lumen': enemyDef({
    id: 'en.faded.lumen',
    name: '黯淡的曜',
    category: 'lumen',
    rarity: 'linger',
    role: 'striker',
    ai: 'aggressive',
    desc: '熄灭的荣耀不甘心，灼人也灼己。',
  }),
  'en.faded.umbra': enemyDef({
    id: 'en.faded.umbra',
    name: '滋长的翳',
    category: 'umbra',
    rarity: 'linger',
    role: 'striker',
    ai: 'trickster',
    desc: '被刻意忘却之物，在无人看顾时悄悄壮大。',
  }),
  'en.faded.aether': enemyDef({
    id: 'en.faded.aether',
    name: '错乱的枢',
    category: 'aether',
    rarity: 'linger',
    role: 'mystic',
    ai: 'support',
    desc: '失传的法则错乱运转，吐出无意义的公式。',
  }),
  'en.construct.maw': enemyDef({
    id: 'en.construct.maw',
    name: '噬忆之口',
    category: 'umbra',
    rarity: 'clear',
    role: 'guardian',
    ai: 'balanced',
    desc: '遗忘最直接的形状——一张只会吞咽记忆的口。',
  }),
  // —— 章节首领 ——
  'en.boss.pendulum': enemyDef({
    id: 'en.boss.pendulum',
    name: '初代遗忘·停摆钟摆',
    category: 'aether',
    rarity: 'clear',
    role: 'guardian',
    ai: 'balanced',
    isBoss: true,
    bossMult: 2.6,
    desc: '它一停，时间就开始遗忘自己。',
  }),
  'en.boss.tideveil': enemyDef({
    id: 'en.boss.tideveil',
    name: '没顶之潮',
    category: 'tide',
    rarity: 'resonant',
    role: 'mystic',
    ai: 'balanced',
    isBoss: true,
    bossMult: 2.8,
    desc: '它要把整座档案馆，连同最后的守馆人，一并淹没。',
  }),
}

export const SEED_ENEMY_IDS = Object.keys(SEED_ENEMIES)
