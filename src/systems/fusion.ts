import type { EchoFilter, Recipe, RecipeInput } from '../content/schema'
import { CONTENT, getEcho } from '../content'
import type { RNG } from '../core/rng'
import type { SaveState } from '../state/types'
import { applyReward, canAfford, spendCurrency, type Grant } from './reward'

/* ============================================================
 * 融合：消耗残响(+催化剂)合成更高稀有/新残响。重复残响与碎片的去处。
 * ============================================================ */

function echoMatchesInput(save: SaveState, echoUid: string, input: RecipeInput): boolean {
  const owned = save.echoes[echoUid]
  if (!owned) return false
  if (input.kind === 'echo') return owned.echoId === input.echoId
  if (input.kind === 'echo-filter') return matchFilter(owned.echoId, input.filter ?? {})
  return false
}

function matchFilter(echoId: string, filter: EchoFilter): boolean {
  const e = getEcho(echoId)
  if (!e) return false
  if (filter.rarity) {
    const rs = Array.isArray(filter.rarity) ? filter.rarity : [filter.rarity]
    if (!rs.includes(e.rarity)) return false
  }
  if (filter.category) {
    const cs = Array.isArray(filter.category) ? filter.category : [filter.category]
    if (!cs.includes(e.category)) return false
  }
  if (filter.tag && !e.tags.includes(filter.tag)) return false
  if (filter.setId && e.setId !== filter.setId) return false
  return true
}

export interface FusionResult {
  ok: boolean
  grant?: Grant
  reason?: string
}

export function echoInputCount(recipe: Recipe): number {
  return recipe.inputs
    .filter((i) => i.kind === 'echo' || i.kind === 'echo-filter')
    .reduce((s, i) => s + i.count, 0)
}

/** 校验所选残响是否满足配方的残响输入(贪心匹配) */
export function validateFusionSelection(
  save: SaveState,
  recipe: Recipe,
  echoUids: string[],
): { ok: boolean; reason?: string } {
  const teamUids = new Set(save.teams.flatMap((t) => t.members.filter(Boolean) as string[]))
  for (const uid of echoUids) {
    const o = save.echoes[uid]
    if (!o) return { ok: false, reason: '所选残响不存在' }
    if (o.locked) return { ok: false, reason: '锁定的残响不可作为材料' }
    if (teamUids.has(uid)) return { ok: false, reason: '编入队伍的残响不可作为材料' }
  }
  const echoInputs = recipe.inputs.filter((i) => i.kind === 'echo' || i.kind === 'echo-filter')
  const remaining = [...echoUids]
  for (const input of echoInputs) {
    let need = input.count
    for (let i = remaining.length - 1; i >= 0 && need > 0; i--) {
      if (echoMatchesInput(save, remaining[i], input)) {
        remaining.splice(i, 1)
        need--
      }
    }
    if (need > 0) return { ok: false, reason: '材料残响不满足配方要求' }
  }
  // 货币
  for (const input of recipe.inputs) {
    if (input.kind === 'currency' && input.currency) {
      if (!canAfford(save, input.currency, input.count)) return { ok: false, reason: '催化材料不足' }
    }
  }
  return { ok: true }
}

export function fuse(
  draft: SaveState,
  recipeId: string,
  echoUids: string[],
  rng: RNG,
): FusionResult {
  const recipe = CONTENT.recipes[recipeId]
  if (!recipe) return { ok: false, reason: '配方不存在' }
  const v = validateFusionSelection(draft, recipe, echoUids)
  if (!v.ok) return { ok: false, reason: v.reason }

  // 消耗货币
  for (const input of recipe.inputs) {
    if (input.kind === 'currency' && input.currency) spendCurrency(draft, input.currency, input.count)
  }
  // 消耗残响(卸符文、删实例；图鉴保留)
  for (const uid of echoUids) {
    const o = draft.echoes[uid]
    if (!o) continue
    for (const ru of o.runes) {
      if (ru && draft.runes[ru]) draft.runes[ru].equippedTo = null
    }
    delete draft.echoes[uid]
  }

  const grant = applyReward(draft, recipe.output, rng)
  draft.stats.fusions += 1
  return { ok: true, grant }
}
