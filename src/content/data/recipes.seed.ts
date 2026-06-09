import type { Recipe, RecipeId } from '../schema'

/* ============================================================
 * 种子配方(融合)。把重复残响/碎片变成通往更高稀有的资源。
 * 生成器会续写命名融合(集齐特定残响→特定稀有产物)作为收集钩子。
 * ============================================================ */

export const SEED_RECIPES: Record<RecipeId, Recipe> = {
  'recipe.fuse.l2c': {
    id: 'recipe.fuse.l2c',
    kind: 'fusion',
    name: '余响相融',
    description: '将三件余响残响与一枚催化凝晶相融，唤回一件清响。',
    inputs: [
      { kind: 'echo-filter', filter: { rarity: 'linger' }, count: 3 },
      { kind: 'currency', currency: 'catalyst', count: 1 },
    ],
    output: { type: 'echo-random', filter: { rarity: 'clear' } },
  },
  'recipe.fuse.c2r': {
    id: 'recipe.fuse.c2r',
    kind: 'fusion',
    name: '清响升华',
    description: '三件清响与两枚催化凝晶，凝成一件共响。',
    inputs: [
      { kind: 'echo-filter', filter: { rarity: 'clear' }, count: 3 },
      { kind: 'currency', currency: 'catalyst', count: 2 },
    ],
    output: { type: 'echo-random', filter: { rarity: 'resonant' } },
  },
  'recipe.fuse.r2s': {
    id: 'recipe.fuse.r2s',
    kind: 'fusion',
    name: '共响成鸣',
    description: '三件共响与四枚催化凝晶，奏成一件难得的鸣响。',
    inputs: [
      { kind: 'echo-filter', filter: { rarity: 'resonant' }, count: 3 },
      { kind: 'currency', currency: 'catalyst', count: 4 },
    ],
    output: { type: 'echo-random', filter: { rarity: 'sounding' } },
  },
}

export const SEED_RECIPE_IDS = Object.keys(SEED_RECIPES)
