import type { CategoryId, EchoVisual, RarityId, Skill, SkillEffect, SkillTarget, StatusKind } from '../../content/schema'
import { getSkill } from '../../content'
import { effectiveness, effectOf, type Effect } from '../../core/counter'
import { damageFormula } from '../../core/stats'
import { makeRng, randFloat, type RNG } from '../../core/rng'

/* ============================================================
 * 回合制战斗引擎。
 * - 行动顺序：行动值(av = 10000/速度)，最小者先动；速度增减即时影响。
 * - 属性克制：技能相 vs 目标相 → 1.5 / 1 / 0.66。
 * - 状态：灼烧/潮蚀等 dot、冻结/眩晕/失语控制、攻防速增减益、护盾、再生、易伤、标记。
 * - 既可交互(玩家选技/选目标)，也可自动(引擎代选)。产出事件日志供 UI 回放。
 * ============================================================ */

export interface BattleStatus {
  uid: string
  kind: StatusKind
  magnitude: number
  duration: number
  value?: number // dot 伤害/护盾吸收/再生量(实例化后的绝对值)
  srcId?: string
}

export interface BattleUnit {
  id: string
  side: 'ally' | 'enemy'
  name: string
  sourceId: string
  category: CategoryId
  rarity?: RarityId
  visual: EchoVisual
  atk: number
  def: number
  spd: number
  crit: number
  critDmg: number
  maxHp: number
  hp: number
  ult: number
  isBoss?: boolean
  ai: 'aggressive' | 'support' | 'balanced' | 'trickster' | 'player'
  statuses: BattleStatus[]
  cooldowns: Record<string, number>
  skills: Skill[]
  alive: boolean
  av: number
  slot: number
}

export interface BattleUnitInit {
  id: string
  side: 'ally' | 'enemy'
  name: string
  sourceId: string
  category: CategoryId
  rarity?: RarityId
  visual: EchoVisual
  atk: number
  def: number
  spd: number
  crit: number
  critDmg: number
  maxHp: number
  skillIds: string[]
  ai: BattleUnit['ai']
  isBoss?: boolean
}

export type BattleEvent =
  | { t: 'battle-start'; allies: string[]; enemies: string[] }
  | { t: 'wave'; index: number; enemies: BattleUnit[] }
  | { t: 'turn'; unitId: string }
  | { t: 'tick'; unitId: string; kind: StatusKind; value: number; hp: number }
  | { t: 'skip'; unitId: string; reason: 'freeze' | 'stun' }
  | { t: 'cast'; unitId: string; skillId: string; skillName: string; kind: Skill['kind']; targets: string[] }
  | { t: 'hit'; sourceId: string; targetId: string; amount: number; crit: boolean; effect: Effect; hp: number; shielded: number }
  | { t: 'heal'; sourceId: string; targetId: string; amount: number; hp: number }
  | { t: 'status'; targetId: string; kind: StatusKind; duration: number; magnitude: number }
  | { t: 'shield'; targetId: string; amount: number }
  | { t: 'ult'; unitId: string; value: number }
  | { t: 'down'; unitId: string }
  | { t: 'end'; winner: 'ally' | 'enemy' }

export interface Action {
  skillId: string
  targetId?: string
}

const AV_BASE = 10000
const ULT_MAX = 100

let _uid = 0
const suid = () => `s${(_uid = (_uid + 1) % 1e9)}`

// ---- 状态分类 ----
const DOTS: StatusKind[] = ['burn', 'corrode', 'bleed']

export class BattleSim {
  units: BattleUnit[] = []
  log: BattleEvent[] = []
  over = false
  winner: 'ally' | 'enemy' | null = null
  rng: RNG
  private waves: BattleUnitInit[][]
  private waveIndex = 0
  turnCount = 0

  constructor(allies: BattleUnitInit[], waves: BattleUnitInit[][], seed: string | number) {
    this.rng = makeRng(seed)
    this.waves = waves
    this.units = allies.map((a, i) => this.makeUnit(a, i))
    this.spawnWave(0)
    this.log.push({
      t: 'battle-start',
      allies: this.allies().map((u) => u.id),
      enemies: this.enemies().map((u) => u.id),
    })
    this.applyBattleStartPassives()
  }

  private makeUnit(init: BattleUnitInit, slot: number): BattleUnit {
    return {
      id: init.id,
      side: init.side,
      name: init.name,
      sourceId: init.sourceId,
      category: init.category,
      rarity: init.rarity,
      visual: init.visual,
      atk: init.atk,
      def: init.def,
      spd: init.spd,
      crit: init.crit,
      critDmg: init.critDmg,
      maxHp: init.maxHp,
      hp: init.maxHp,
      ult: 0,
      isBoss: init.isBoss,
      ai: init.ai,
      statuses: [],
      cooldowns: {},
      skills: init.skillIds.map((id) => getSkill(id)).filter(Boolean) as Skill[],
      alive: true,
      av: AV_BASE / Math.max(1, init.spd),
      slot,
    }
  }

  private spawnWave(index: number): void {
    const wave = this.waves[index]
    const enemies = wave.map((e, i) => this.makeUnit(e, i))
    this.units = this.units.filter((u) => u.side === 'ally').concat(enemies)
    if (index > 0) {
      this.log.push({ t: 'wave', index, enemies })
    }
    this.waveIndex = index
  }

  allies(): BattleUnit[] {
    return this.units.filter((u) => u.side === 'ally')
  }
  enemies(): BattleUnit[] {
    return this.units.filter((u) => u.side === 'enemy')
  }
  living(side: 'ally' | 'enemy'): BattleUnit[] {
    return this.units.filter((u) => u.side === side && u.alive)
  }
  byId(id: string): BattleUnit | undefined {
    return this.units.find((u) => u.id === id)
  }

  // ---- 有效数值(含 buff/debuff) ----
  private statSum(u: BattleUnit, up: StatusKind, down: StatusKind): number {
    let net = 0
    for (const s of u.statuses) {
      if (s.kind === up) net += s.magnitude
      else if (s.kind === down) net -= s.magnitude
    }
    return net
  }
  effAtk(u: BattleUnit): number {
    return Math.max(1, u.atk * (1 + this.statSum(u, 'atkUp', 'atkDown')))
  }
  effDef(u: BattleUnit): number {
    return Math.max(0, u.def * (1 + this.statSum(u, 'defUp', 'defDown')))
  }
  effSpd(u: BattleUnit): number {
    return Math.max(1, u.spd * (1 + this.statSum(u, 'spdUp', 'spdDown')))
  }
  private hasStatus(u: BattleUnit, kind: StatusKind): boolean {
    return u.statuses.some((s) => s.kind === kind)
  }

  private applyBattleStartPassives(): void {
    for (const u of this.units) {
      for (const sk of u.skills) {
        if (sk.kind === 'passive' && sk.passive?.when === 'battle-start') {
          const eff = sk.passive.effect
          if ('status' in eff) this.applyStatus(u, u, eff)
        }
      }
    }
  }

  // ---- 主循环：取下一个行动者 ----
  nextActor(): BattleUnit | null {
    if (this.over) return null
    const alive = this.units.filter((u) => u.alive)
    if (!alive.length) return null
    alive.sort((a, b) => a.av - b.av || a.side.localeCompare(b.side) || a.slot - b.slot)
    return alive[0]
  }

  /** 当前行动者可用的行动(交互模式) */
  legalActions(u: BattleUnit): Action[] {
    const silenced = this.hasStatus(u, 'silence')
    const actions: Action[] = []
    for (const sk of u.skills) {
      if (sk.kind === 'passive') continue
      if ((this.cooldownOf(u, sk.id)) > 0) continue
      if (sk.kind === 'ultimate' && u.ult < (sk.ultCost ?? ULT_MAX)) continue
      if (silenced && sk.kind !== 'attack') continue
      actions.push({ skillId: sk.id })
    }
    return actions
  }
  private cooldownOf(u: BattleUnit, id: string): number {
    return u.cooldowns[id] ?? 0
  }

  /** 推进一个行动者的回合。action 为空则自动选择。返回本回合产生的事件。 */
  step(action?: Action): BattleEvent[] {
    const start = this.log.length
    const actor = this.nextActor()
    if (!actor) {
      this.finish()
      return this.log.slice(start)
    }
    // 推进行动值
    actor.av += AV_BASE / this.effSpd(actor)
    this.turnCount++
    this.log.push({ t: 'turn', unitId: actor.id })

    this.tickTurnStart(actor)
    if (!actor.alive) {
      this.checkEnd()
      return this.log.slice(start)
    }

    // 控制：跳过行动
    if (this.hasStatus(actor, 'freeze') || this.hasStatus(actor, 'stun')) {
      this.log.push({ t: 'skip', unitId: actor.id, reason: this.hasStatus(actor, 'freeze') ? 'freeze' : 'stun' })
      this.checkEnd()
      return this.log.slice(start)
    }

    const chosen = action && this.isLegal(actor, action) ? action : this.autoAction(actor)
    if (chosen) this.perform(actor, chosen)
    this.checkEnd()
    return this.log.slice(start)
  }

  private isLegal(u: BattleUnit, a: Action): boolean {
    return this.legalActions(u).some((x) => x.skillId === a.skillId)
  }

  // ---- 回合开始：dot / 再生 / 持续时间 / 冷却 ----
  private tickTurnStart(u: BattleUnit): void {
    // 冷却
    for (const k of Object.keys(u.cooldowns)) if (u.cooldowns[k] > 0) u.cooldowns[k]--
    // 状态结算
    const keep: BattleStatus[] = []
    for (const s of u.statuses) {
      if (DOTS.includes(s.kind) && s.value) {
        let dmg = s.value
        if (s.kind === 'corrode') dmg = Math.round(s.value * (1 + (s.duration ? 0 : 0))) // 潮蚀基础
        this.damageRaw(u, dmg, s.srcId)
        this.log.push({ t: 'tick', unitId: u.id, kind: s.kind, value: dmg, hp: Math.max(0, u.hp) })
        if (!u.alive) break
      }
      if (s.kind === 'regen' && s.value) {
        this.healRaw(u, s.value)
        this.log.push({ t: 'tick', unitId: u.id, kind: 'regen', value: s.value, hp: u.hp })
      }
      s.duration--
      if (s.duration > 0) keep.push(s)
    }
    u.statuses = u.alive ? keep : []
    if (!u.alive) this.onDown(u)
  }

  // ---- 行动执行 ----
  private perform(actor: BattleUnit, action: Action): void {
    const sk = actor.skills.find((s) => s.id === action.skillId)
    if (!sk) return
    const targets = this.resolveTargets(actor, sk, action.targetId)
    this.log.push({
      t: 'cast',
      unitId: actor.id,
      skillId: sk.id,
      skillName: sk.name,
      kind: sk.kind,
      targets: targets.map((t) => t.id),
    })

    if (sk.kind === 'ultimate') {
      actor.ult = 0
    } else {
      this.gainUlt(actor, sk.ultGain ?? 0)
    }
    if (sk.cooldown) actor.cooldowns[sk.id] = sk.cooldown

    if (sk.kind === 'heal') {
      const scale = sk.scaling === 'atk' ? this.effAtk(actor) : actor.maxHp
      const amount = Math.round(scale * (sk.power ?? 0))
      for (const tg of targets) {
        if (amount > 0) {
          this.healRaw(tg, amount)
          this.log.push({ t: 'heal', sourceId: actor.id, targetId: tg.id, amount, hp: tg.hp })
        }
      }
      this.applyEffects(actor, sk, targets)
      return
    }

    if (sk.kind === 'attack' || sk.kind === 'ultimate') {
      const hits = sk.hits ?? 1
      const power = (sk.power ?? 1) / hits
      for (const tg of targets) {
        for (let h = 0; h < hits; h++) {
          if (!tg.alive) break
          this.dealDamage(actor, tg, sk, power)
        }
      }
      this.applyEffects(actor, sk, targets)
      return
    }

    // buff / debuff
    this.applyEffects(actor, sk, targets)
  }

  private dealDamage(actor: BattleUnit, target: BattleUnit, sk: Skill, power: number): void {
    const cat = sk.category ?? actor.category
    const eff = effectOf(cat, target.category)
    const typeMult = effectiveness(cat, target.category)
    const isCrit = this.rng() < Math.min(1, actor.crit)
    const variance = randFloat(this.rng, -0.05, 0.05)
    let dmg = damageFormula(this.effAtk(actor), power, this.effDef(target), typeMult, isCrit, actor.critDmg, variance)

    // 易伤 / 标记
    const vuln = target.statuses.filter((s) => s.kind === 'vuln').reduce((a, s) => a + s.magnitude, 0)
    const mark = target.statuses.filter((s) => s.kind === 'mark').reduce((a, s) => a + s.magnitude, 0)
    dmg = Math.round(dmg * (1 + vuln + mark))

    const shielded = this.absorb(target, dmg)
    const applied = dmg - shielded
    this.damageRaw(target, applied, actor.id)
    this.gainUlt(target, 8)
    this.log.push({
      t: 'hit',
      sourceId: actor.id,
      targetId: target.id,
      amount: applied,
      crit: isCrit,
      effect: eff,
      hp: Math.max(0, target.hp),
      shielded,
    })
    if (isCrit) this.triggerPassive(actor, 'on-crit')
    this.triggerPassive(actor, 'on-hit')
    if (!target.alive) {
      this.onDown(target)
      this.triggerPassive(actor, 'on-kill')
    } else if (target.hp / target.maxHp <= 0.4) {
      this.triggerPassive(target, 'on-low-hp')
    }
  }

  private applyEffects(actor: BattleUnit, sk: Skill, targets: BattleUnit[]): void {
    if (!sk.effects) return
    for (const eff of sk.effects) {
      const effTargets = eff.target ? this.resolveTargets(actor, sk, undefined, eff.target) : targets
      for (const tg of effTargets) {
        if (!tg.alive) continue
        if (eff.chance !== undefined && this.rng() > eff.chance) continue
        this.applyStatus(actor, tg, eff)
      }
    }
  }

  private applyStatus(actor: BattleUnit, target: BattleUnit, eff: SkillEffect): void {
    let value: number | undefined
    if (DOTS.includes(eff.status)) value = Math.max(1, Math.round(this.effAtk(actor) * eff.magnitude))
    else if (eff.status === 'shield') value = Math.max(1, Math.round(this.effAtk(actor) * eff.magnitude))
    else if (eff.status === 'regen') value = Math.max(1, Math.round(target.maxHp * eff.magnitude))

    if (eff.status === 'shield' && value) {
      target.statuses.push({ uid: suid(), kind: 'shield', magnitude: eff.magnitude, duration: eff.duration, value })
      this.log.push({ t: 'shield', targetId: target.id, amount: value })
      return
    }
    target.statuses.push({
      uid: suid(),
      kind: eff.status,
      magnitude: eff.magnitude,
      duration: eff.duration,
      value,
      srcId: actor.id,
    })
    this.log.push({ t: 'status', targetId: target.id, kind: eff.status, duration: eff.duration, magnitude: eff.magnitude })
  }

  private triggerPassive(u: BattleUnit, when: NonNullable<Skill['passive']>['when']): void {
    for (const sk of u.skills) {
      if (sk.kind !== 'passive' || sk.passive?.when !== when) continue
      const p = sk.passive
      if (when === 'on-low-hp' && p.threshold && u.hp / u.maxHp > p.threshold) continue
      const e = p.effect
      if ('status' in e) this.applyStatus(u, u, e)
      else if ('heal' in e) {
        const amt = Math.round(u.maxHp * e.heal)
        this.healRaw(u, amt)
        this.log.push({ t: 'heal', sourceId: u.id, targetId: u.id, amount: amt, hp: u.hp })
      } else if ('gainUlt' in e) this.gainUlt(u, e.gainUlt)
      else if ('selfStat' in e) {
        u.atk += e.selfStat.atk ?? 0
        u.def += e.selfStat.def ?? 0
        u.spd += e.selfStat.spd ?? 0
      }
    }
  }

  // ---- 目标选择 ----
  private resolveTargets(actor: BattleUnit, sk: Skill, targetId?: string, override?: SkillTarget): BattleUnit[] {
    const t = override ?? sk.target
    const enemySide: 'ally' | 'enemy' = actor.side === 'ally' ? 'enemy' : 'ally'
    const enemies = this.living(enemySide)
    const allies = this.living(actor.side)
    switch (t) {
      case 'self':
        return [actor]
      case 'all-enemies':
        return enemies
      case 'all-allies':
        return allies
      case 'random-enemy':
        return enemies.length ? [enemies[Math.floor(this.rng() * enemies.length)]] : []
      case 'lowest-ally':
        return allies.length ? [allies.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]] : []
      case 'ally':
        return allies.length ? [allies[0]] : []
      case 'enemy':
      default: {
        if (targetId) {
          const tg = this.byId(targetId)
          if (tg && tg.alive && tg.side === enemySide) return [tg]
        }
        // 默认锁血量最低的敌人(集火)
        return enemies.length ? [enemies.slice().sort((a, b) => a.hp - b.hp)[0]] : []
      }
    }
  }

  // ---- 自动 AI ----
  autoAction(u: BattleUnit): Action | null {
    const acts = this.legalActions(u)
    if (!acts.length) return null
    const skById = (id: string) => u.skills.find((s) => s.id === id)!
    const enemies = this.living(u.side === 'ally' ? 'enemy' : 'ally')
    const allies = this.living(u.side)

    // 1) 大招就绪
    const ult = acts.find((a) => skById(a.skillId).kind === 'ultimate')
    if (ult) {
      const sk = skById(ult.skillId)
      if (sk.kind === 'ultimate') {
        if (sk.target.includes('all') && sk.kind === 'ultimate' && (sk.power ?? 0) === 0) {
          // 治疗型大招：有人受伤才放
          if (allies.some((a) => a.hp / a.maxHp < 0.75)) return ult
        } else {
          return ult
        }
      }
    }
    // 2) 治疗(有人 < 55%)
    const heal = acts.find((a) => skById(a.skillId).kind === 'heal')
    if (heal && allies.some((a) => a.hp / a.maxHp < 0.55)) return heal
    // 3) 增益(开局/我方多于敌方时)
    const buff = acts.find((a) => skById(a.skillId).kind === 'buff')
    if (buff && this.turnCount < this.units.length && this.rng() < 0.7) return buff
    // 4) 减益(敌人健康时)
    const debuff = acts.find((a) => skById(a.skillId).kind === 'debuff')
    if (debuff && enemies.some((e) => e.hp / e.maxHp > 0.7) && this.rng() < 0.5) return debuff
    // 5) 攻击：优先克制目标，其次低血
    const atks = acts.filter((a) => skById(a.skillId).kind === 'attack')
    const atk = atks.length ? atks[atks.length - 1] : acts[0] // 偏好带元素的普攻
    const sk = skById(atk.skillId)
    if (sk.target === 'enemy' && enemies.length) {
      const cat = sk.category ?? u.category
      const sorted = enemies.slice().sort((a, b) => {
        const ea = effectiveness(cat, a.category)
        const eb = effectiveness(cat, b.category)
        if (ea !== eb) return eb - ea
        return a.hp - b.hp
      })
      if (u.ai === 'trickster') return { skillId: atk.skillId, targetId: enemies[Math.floor(this.rng() * enemies.length)].id }
      return { skillId: atk.skillId, targetId: sorted[0].id }
    }
    return atk
  }

  // ---- 伤害 / 治疗 / 护盾 ----
  private absorb(u: BattleUnit, dmg: number): number {
    let remaining = dmg
    let absorbed = 0
    for (const s of u.statuses) {
      if (s.kind === 'shield' && s.value && s.value > 0) {
        const take = Math.min(s.value, remaining)
        s.value -= take
        remaining -= take
        absorbed += take
        if (remaining <= 0) break
      }
    }
    u.statuses = u.statuses.filter((s) => !(s.kind === 'shield' && (s.value ?? 0) <= 0))
    return absorbed
  }
  private damageRaw(u: BattleUnit, amount: number, _srcId?: string): void {
    if (!u.alive) return
    u.hp -= amount
    if (u.hp <= 0) {
      u.hp = 0
      u.alive = false
    }
  }
  private healRaw(u: BattleUnit, amount: number): void {
    if (!u.alive) return
    u.hp = Math.min(u.maxHp, u.hp + amount)
  }
  private gainUlt(u: BattleUnit, amount: number): void {
    if (amount <= 0) return
    const before = u.ult
    u.ult = Math.min(ULT_MAX, u.ult + amount)
    if (before < ULT_MAX && u.ult >= ULT_MAX) this.log.push({ t: 'ult', unitId: u.id, value: u.ult })
  }
  private onDown(u: BattleUnit): void {
    this.log.push({ t: 'down', unitId: u.id })
  }

  // ---- 胜负 / 波次 ----
  private checkEnd(): void {
    if (this.over) return
    if (!this.living('ally').length) {
      this.finish('enemy')
      return
    }
    if (!this.living('enemy').length) {
      if (this.waveIndex + 1 < this.waves.length) {
        this.spawnWave(this.waveIndex + 1)
      } else {
        this.finish('ally')
      }
    }
  }
  private finish(winner?: 'ally' | 'enemy'): void {
    if (this.over) return
    this.over = true
    this.winner = winner ?? (this.living('ally').length ? 'ally' : 'enemy')
    this.log.push({ t: 'end', winner: this.winner })
  }

  /** 全自动跑完整场，返回结果(供 PvP/自动战斗/配平) */
  runToEnd(maxTurns = 600): { winner: 'ally' | 'enemy'; turns: number; log: BattleEvent[] } {
    let guard = 0
    while (!this.over && guard < maxTurns) {
      this.step()
      guard++
    }
    if (!this.over) this.finish()
    return { winner: this.winner ?? 'enemy', turns: this.turnCount, log: this.log }
  }
}
