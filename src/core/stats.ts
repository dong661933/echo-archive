import type { Echo, GlobalBonus, StatBlock, StatMod } from '../content/schema'
import type { OwnedEquipment, OwnedRune } from '../state/types'
import { awakenStatBonus, statAtLevel } from './formulas'

/* ============================================================
 * 残响有效数值计算：
 *   基础(已按稀有度烘焙) + 等级成长 + 觉醒 + 符文 + 装备 + 全局加成。
 * 纯函数，输入即输出，便于战斗/PvP 快照/配平脚本复用。
 * ============================================================ */

interface Accum {
  flat: { hp: number; atk: number; def: number; spd: number }
  pct: { hp: number; atk: number; def: number; spd: number }
  crit: number
  critDmg: number
}

function emptyAccum(): Accum {
  return {
    flat: { hp: 0, atk: 0, def: 0, spd: 0 },
    pct: { hp: 0, atk: 0, def: 0, spd: 0 },
    crit: 0,
    critDmg: 0,
  }
}

function applyMods(acc: Accum, mods: StatMod[]): void {
  for (const m of mods) {
    switch (m.key) {
      case 'hp':
        acc.flat.hp += m.value
        break
      case 'atk':
        acc.flat.atk += m.value
        break
      case 'def':
        acc.flat.def += m.value
        break
      case 'spd':
        acc.flat.spd += m.value
        break
      case 'hpPct':
        acc.pct.hp += m.value
        break
      case 'atkPct':
        acc.pct.atk += m.value
        break
      case 'defPct':
        acc.pct.def += m.value
        break
      case 'spdPct':
        acc.pct.spd += m.value
        break
      case 'crit':
        acc.crit += m.value
        break
      case 'critDmg':
        acc.critDmg += m.value
        break
    }
  }
}

export interface ComputeInput {
  echo: Echo
  level: number
  awaken: number
  runes?: OwnedRune[]
  equipment?: OwnedEquipment[]
  /** 额外词条(如符文套组加成、临时增益)——由上层选择器算好传入 */
  extraMods?: StatMod[]
  global?: GlobalBonus | null
}

export function computeEchoStats(input: ComputeInput): StatBlock {
  const { echo, level, awaken } = input
  const b = echo.base
  const g = echo.growth

  // 1) 等级成长(核心四维)
  const lvl = {
    hp: statAtLevel(b.hp, g.hp, level),
    atk: statAtLevel(b.atk, g.atk, level),
    def: statAtLevel(b.def, g.def, level),
    spd: statAtLevel(b.spd, g.spd, level),
  }

  // 2) 觉醒：核心四维百分比 + 少量暴击
  const aw = 1 + awakenStatBonus(awaken)
  let crit = b.crit + awaken * 0.01
  let critDmg = b.critDmg + awaken * 0.02

  // 3) 累加符文 / 装备 / 全局
  const acc = emptyAccum()
  if (input.runes) {
    for (const r of input.runes) {
      applyMods(acc, [r.mainStat, ...r.subStats])
    }
  }
  if (input.equipment) {
    for (const e of input.equipment) {
      applyMods(acc, e.affixes)
    }
  }
  if (input.extraMods) applyMods(acc, input.extraMods)
  const gb = input.global
  if (gb?.stats) {
    acc.pct.hp += gb.stats.hpPct ?? 0
    acc.pct.atk += gb.stats.atkPct ?? 0
    acc.pct.def += gb.stats.defPct ?? 0
    acc.pct.spd += gb.stats.spdPct ?? 0
  }
  if (gb?.categoryBoost && gb.categoryBoost.category === echo.category) {
    acc.pct.atk += gb.categoryBoost.atkPct ?? 0
    const all = gb.categoryBoost.allPct ?? 0
    acc.pct.hp += all
    acc.pct.atk += all
    acc.pct.def += all
    acc.pct.spd += all
  }

  crit += acc.crit
  critDmg += acc.critDmg

  const fin = (key: 'hp' | 'atk' | 'def' | 'spd'): number =>
    Math.round((lvl[key] * aw + acc.flat[key]) * (1 + acc.pct[key]))

  return {
    hp: fin('hp'),
    atk: fin('atk'),
    def: fin('def'),
    spd: fin('spd'),
    crit: Math.min(1, Math.max(0, crit)),
    critDmg: Math.max(1, critDmg),
  }
}

/** 伤害公式：攻方有效攻 × 技能系数 × 克制 × 暴击 ÷ 防御缓和 */
export function damageFormula(
  atk: number,
  power: number,
  defenderDef: number,
  typeMult: number,
  isCrit: boolean,
  critDmg: number,
  variance = 0,
): number {
  const raw = atk * power
  // 防御缓和：def 越高减伤越多，但有收益递减
  const mitigation = 1 - defenderDef / (defenderDef + 360)
  let dmg = raw * mitigation * typeMult
  if (isCrit) dmg *= critDmg
  dmg *= 1 + variance
  return Math.max(1, Math.round(dmg))
}
