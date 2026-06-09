# CLAUDE.md — 《回响档案馆》架构与约定

写给未来接手这个仓库的 AI / 开发者。读完应能：理解分层、找到任何系统、知道在哪改数值、按规范加内容、跑配平。

---

## 0. 一分钟心智模型

- **一款零美术素材的网页收集养成 RPG。** 视觉全靠 CSS/SVG 程序化生成，音景靠 Web Audio 合成。
- **两个世界严格分离**：
  - **内容（静态模板）** → `src/content/`：只读、数据驱动、可无限扩张。残响/技能/敌人/卡池/套组… 的「模板」。
  - **存档（动态实例）** → `src/state/`：玩家拥有的「实例」（带等级/觉醒/镶嵌）与全部进度。带 `version`，可迁移。
- **系统模块化，共享内核**：所有系统（`src/systems/`）依赖同一套内核 —— 类型 schema（`src/content/schema`）+ Zustand store（`src/state/store.ts`）+ IndexedDB 存档（`src/state/persist.ts`）+ `SyncAdapter` 接口（`src/state/sync/`）。
- **配平 = 改数据，不改代码**：数值常数集中在 `src/core/formulas.ts`、`src/core/affix.ts` 和内容数据里；改常数 → 跑 `npm run balance` → 观察。
- **海量内容由 Python 生成**：词库 `scripts/wordbanks/*.json` → `scripts/generate_content.py` → `src/content/data/generated/index.ts`。

技术栈：Vite + React 18 + TS（strict）+ Tailwind v3 + Zustand + immer + Framer Motion + idb + vite-plugin-pwa + zod。路径别名 `@/* → src/*`。

---

## 1. 架构总览

```
              ┌─────────────────── UI (src/ui) ───────────────────┐
              │  App.tsx 路由 · views/* · Sigil(SVG) · primitives  │
              └───────────────┬─────────────────────┬─────────────┘
                              │ 读 selectors          │ 调 actions
              ┌───────────────▼─────────────────────▼─────────────┐
              │           Zustand store (src/state/store.ts)        │
              │   唯一 SaveState + 临时 UI 态(battle/toast/...)      │
              │   mutate(immer) → 防抖自动存档(700ms)               │
              └──────┬───────────────┬───────────────┬─────────────┘
                     │ 调用            │ 读              │ 持久化
        ┌────────────▼──────┐  ┌──────▼──────┐  ┌──────▼─────────────┐
        │ systems/*         │  │ content     │  │ state/persist(idb)  │
        │ 业务规则(纯函数为主)│  │ CONTENT(只读)│  │ migrate · sync/*    │
        └────────┬──────────┘  └──────┬──────┘  └─────────────────────┘
                 │ 依赖                │ 依赖
        ┌────────▼────────────────────▼──────────┐
        │ core/* 纯函数内核                        │
        │ rng · counter(克制) · stats · formulas   │
        │ affix(词条) · prestige                   │
        └─────────────────────────────────────────┘
```

依赖方向（单向，勿逆流）：`ui → store → systems → content / core`。`core` 与 `content/schema` 是叶子，不反向依赖上层。`systems` 是纯函数为主，签名多为 `(draft: SaveState, ...) => 结果`，由 store 在 immer `produce` 里调用。

---

## 2. 内容层（`src/content/`）

### 2.1 Schema（`src/content/schema/`）

- `primitives.ts`：最小公共词汇。
  - **固定且小**的集合用字面量联合保类型安全：`CategoryId`（八相）、`RarityId`（六阶）、`CurrencyId`（六种）。
  - **会被海量生成**的实体 id 用开放 `string` 别名（`EchoId` / `SkillId` / …），避免生成时的类型摩擦。
  - 通用结构：`StatBlock`（hp/atk/def/spd/crit/critDmg）、`StatMod`/`StatModKey`（词条）、`Reward`（奖励联合）、`Condition`（条件 DSL，成就/解锁/叙事/事件共用）、`GlobalBonus`（全局被动）、`EchoVisual`（零素材视觉配置）。
- `entities.ts`：所有实体类型 —— `Echo`（核心）、`Skill`/`SkillEffect`/`PassiveTrigger`、`Enemy`、`Stage`/`Chapter`/`Wave`/`DifficultyTier`、`GachaPool`、`DropTable`、`Recipe`、`ResonanceSet`/`ResonanceTier`、`RuneBase`/`RuneSet`/`RuneEffect`、`Equipment`、`Achievement`/`RecurringTask`、`NarrativeFragment`、`GameEvent`。
- `index.ts`：汇总导出 + 定义 `ContentDB`（整个游戏的静态内容数据库形状）。

### 2.2 数据（`src/content/data/`）

- 元数据：`categories.ts`（八相 + 相环 + 克制倍率）、`rarities.ts`（六阶）、`currencies.ts`（六货币）。
- 手工种子：`*.seed.ts`（`pools` / `recipes` / `resonance` / `enemies` / `world`〔章节+关卡+掉落表〕/ `narrative` / `meta`〔成就+任务+事件〕/ `skills` / `runes`）+ `echoes.anchor.ts`（锚点残响）。
- `_authoring.ts`：残响创作辅助。`defineEcho()`、`makeStats()`、`makeGrowth()`、`makeVisual()`、角色 `Role` 与 `CATEGORY_ROLE_BIAS`。**Python 生成器镜像了这里的全部常数**，保证手工与生成数值一致。
- `generated/index.ts`：生成内容。**由脚本产出，勿手改。** 海量数据以 `JSON.parse("…") as GeneratedContent` 承载 —— 这是刻意为之：若以 TS 对象字面量写出会触发 TS2590（联合类型过复杂），JSON.parse 结果为 `any`，运行时只解析一次。`generated/types.ts` 定义 `GeneratedContent` 契约。

### 2.3 合并（`src/content/index.ts`）

`CONTENT: ContentDB` 由 `merge(seed, generated)` 合成：**先铺生成内容，再用种子/锚点覆盖同 id**（种子优先）。提供便捷访问器 `getEcho/getSkill/getStage/...`、统计 `CONTENT_STATS`、以及 **`validateContent()`** —— 开发期引用完整性检查（残响→技能/套组、敌人→技能、关卡→掉落表/敌人、套组→成员）。改完内容应跑它。

当前规模：1344 生成残响 + 16 锚点 = 1360；61+ 共鸣套组；14 章（2 种子 + 12 生成）68 关（8 种子 + 60 生成）；技能均为种子（生成器不产技能，残响复用相级技能）。

---

## 3. 八相 / 克制 / 稀有度

### 八相（分类 = 战斗属性）

`ember 焰 / verdure 茵 / terra 垠 / tide 汐 / gale 翎 / aether 枢 / lumen 曜 / umbra 翳`。每相带 `hue`、`glyphPool`（图标候选 CJK 字）、`patternBias`（偏好 SVG 图案）、`romaji`、`essence`。

### 克制（相环，`src/core/counter.ts` + `src/content/data/categories.ts`）

由 `CATEGORY_RING`（`焰→茵→垠→汐→翎→枢→曜→翳→…回到焰`）决定，**纯由数据驱动**：
- 攻方相**强克其后 1~2 相**（造成 `STRONG_MULT = 1.5×`）；
- **被其前 1~2 相所克**（造成 `WEAK_MULT = 0.66×`）；
- 其余 `NEUTRAL_MULT = 1×`。
- 对称：每相恰好 2 强 2 弱，便于配平。`effectOf()` / `effectiveness()` / `counterProfile()` 在 `counter.ts`。改克制关系 = 调 `CATEGORY_RING` 或三个倍率常数。

### 六阶稀有度（`src/content/data/rarities.ts`）

`faint 微响 → linger 余响 → clear 清响 → resonant 共响 → sounding 鸣响 → last 绝响`（tier 0→5）。每阶带 `statMult`（数值倍率）、`gachaWeight`（抽卡权重，微响为 0 不进卡池）、`salvageShards`、`maxAwaken`、`maxLevel`。

---

## 4. 数值 / 经济公式所在（配平入口）

- **`src/core/formulas.ts`** —— 全局可配置常数 `TUNING`：锻造（升级余烬）、突破、觉醒、体力、战力权重。函数：`levelUpCinder` / `cumulativeCinder` / `breakthroughShards` / `awakenCost` / `awakenStatBonus` / `statAtLevel` / `powerScore` / 抽卡保底 `pityBoost`/`pityForce` / `regenStamina`。
- **`src/core/affix.ts`** —— 词条数值统一模型：`STAT_BASE`（各词条键基准）× 稀有度 × 等级。符文主/副词条、装备词条都走这里。
- **`src/content/data/_authoring.ts`** —— 残响基础数值原型：`REF` 参考数值、`ROLE_MULT` 角色倍率、`GROWTH_FACTOR` 成长系数。
- **内容数据本身** —— 卡池出率/保底（`pools.seed.ts`）、掉落表（`world.seed.ts`）、套组加成（`resonance.seed.ts`）等。

**经济：六货币闭环，无孤儿货币**（每种都有明确产出口/消耗口，见 `currencies.ts` 的 `source`/`sink`）：

| 货币 | 产出 | 消耗 |
| --- | --- | --- |
| 余烬 cinder | 战斗/日常/首通 | 锻造升级、商店 |
| 回响碎片 shard | 重复残响转化、抽空补偿、分解 | 融合、锻造强化、符文打造 |
| 共鸣音叉 tuning（premium）| 日常/里程碑/事件/抽空 | 调谐（抽卡）|
| 符文尘 runedust | 战斗掉落、分解符文 | 符文升级 |
| 凝晶催化 catalyst | 高难掉落、事件、合成 | 融合（升稀有）|
| 觉醒星砂 astra | 高难掉落、高稀重复 | 觉醒（升星）|

---

## 5. 内核（`src/core/`）

| 文件 | 职责 |
| --- | --- |
| `rng.ts` | 确定性随机：`xmur3` 散列 + `mulberry32`。`makeRng(seed)` 从字符串/数字得 RNG，驱动战斗回放、PvP 快照、视觉种子、可复现内容生成。`globalRng` 为不可预测的全局 RNG（抽卡当下用）。配套 `weightedPick`/`shuffle`/`rollAmount` 等。 |
| `counter.ts` | 属性克制（见 §3）。 |
| `stats.ts` | 伤害公式 `damageFormula`、数值聚合、词条标签。 |
| `formulas.ts` | 全局数值常数与公式（见 §4）。 |
| `affix.ts` | 词条滚动 `rollStatMod`、词条数值模型。 |
| `prestige.ts` | 轮回 perk 定义 `PERK_BY_ID`、轮回收益 `prestigeGain`。 |

内核全是纯函数，无副作用、不碰 store/DOM，方便被 Python 配平脚本镜像。

---

## 6. 系统（`src/systems/`）

各系统是规则实现，签名多为 `(draft: SaveState, ...)`，被 store action 在 immer 里调用。战斗除外（含临时会话对象）。

| 模块 | 职责要点 |
| --- | --- |
| `gacha.ts` | 调谐（抽卡）。**不重复**：抽到即从池移除，且排除已在图鉴者 → 必为新归档。软+硬保底。池抽空 → 给碎片/音叉并标记可轮换。 |
| `battle/engine.ts` | 回合制战斗引擎。行动顺序按行动值 `av = 10000/速度`；属性克制；状态（灼烧/潮蚀/冻结/眩晕/失语/攻防速增减/护盾/再生/易伤/标记…）；可交互或自动；产出事件日志供 UI 回放。 |
| `battle/setup.ts` | 建队：从 OwnedEcho / TeamSnapshot 生成 `BattleUnitInit`（含数值聚合、技能解析）。`makeStageBattle` / `makeAllyInits` / `makeSnapshotInits`。 |
| `forge.ts` | 锻造：残响升级（消耗余烬 + 每 10 级突破需碎片）。 |
| `awaken.ts` | 觉醒：升星（消耗星砂 + 碎片），按星级解锁技能、加全数值。 |
| `fusion.ts` | 融合：按 `Recipe` 把重复残响/碎片 + 催化 → 更高稀有，含命名融合。 |
| `inlay.ts` | 镶嵌：符文装备/卸下/升级/打造/分解，主副词条。 |
| `runeFactory.ts` | 符文实例化：掉落/打造时按基底 × 稀有度滚主/副词条。 |
| `reward.ts` | 奖励发放：`applyReward` / `rollDropTable` / `summarizeGrants`，解析 `Reward` 联合与 `DropTable`。 |
| `progress.ts` | 进度联动：`syncProgress`（条件检查触发成就/解锁）、`bumpTasks`、`claimAchievement`/`claimTask`。 |
| `conditions.ts` | 条件 DSL 求值（`Condition` 联合，成就/解锁/叙事/事件共用）。 |
| `pvp.ts` | 异步对战：基于队伍快照 `TeamSnapshot`，`generateGhostTeam` 造幽灵/AI 队。 |
| `prestige.ts` | 轮回：买 perk、执行轮回（图鉴/符文/成就/perk 永久保留，等级/觉醒/关卡进度重置）。 |
| `explore.ts` | 拾遗/挂机：随时间从夹缝打捞残渣，离线也累积（上限 8h），偶得残响。 |

---

## 7. 存档 / 同步约定（`src/state/`）

- **模型**：`types.ts` 的 `SaveState` 是唯一存档对象。`OwnedEcho`/`OwnedRune`/`OwnedEquipment` 是「实例」，引用内容层的模板 id。带 `SAVE_VERSION`、`epochDay0`（事件日历以本地午夜推算，离线确定性）。
- **store**：`store.ts` 单一 Zustand store —— `save`（持久态）+ 临时 UI 态（`battle`/`toasts`/`lastPull`/`pendingFragments`）。所有持久变更经 `mutate(fn, opts)`（immer `produce`），变更后**防抖 700ms 自动存档**。战斗会话为临时态，不入档。
- **持久化**：`persist.ts` 本地优先 IndexedDB（经 `idb`，库名 `echo-archive`，store `kv`，键 `save:main`）。**不联网也能完整玩、存得住，不强制登录。** 导出/导入 JSON（带信封 `ExportEnvelope`，含 app 标识；导入经校验 + 迁移）。
- **迁移**：`migrate.ts` —— `STEPS[from] → from+1` 逐步升级，再用 `emptySaveSkeleton()` 骨架 `deepDefaults` 补齐缺失键（对新增字段健壮）。**新增字段**时若不破坏旧档可只靠骨架补齐；**破坏性改动**才 bump `SAVE_VERSION` 并在 `STEPS` 加一步。
- **同步**（`src/state/sync/`，默认关闭）：
  - `adapter.ts` 定义 `SyncAdapter` 接口 + `SyncManager`。游戏逻辑只依赖接口，不直接碰远端。
  - `localOnly.ts` 默认适配器（不联网）。
  - `supabase.ts` 桩：经 PostgREST 直连（不引入 supabase-js）。配 `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` 后由游戏内开关启用，**按「同步码」**存取，表 `echo_saves`。
  - **冲突约定**：`reconcile()` 按 `version`/`updatedAt` 判定 —— 本地与远端都改过则返回 `conflict` 交 UI 让用户选，**绝不静默覆盖**。
- 其它：`selectors.ts`（派生数据：`activeTeam`/`econBoosts`/`discoveredCount`…）、`newGame.ts`（新档/骨架）、`util.ts`（`uid`/`gameDay`/`deepDefaults`）。

---

## 8. 视觉约定（零素材）

- **核心：`src/ui/Sigil.tsx`**。每件残响由其 `visual{ hue, accent?, pattern, glyph, seed }` **确定性生成**一枚 SVG 徽记：`patternEls(kind, seed, hue, accent)` 按 `PatternKind`（echo/flame/tide/leaf/strata/plume/rays/veil/lattice/orbit）画图案，叠加 CJK `glyph` 与 HSL 渐变。同一残响每次渲染一致（`makeRng(seed)`）。
- 视觉配置由 `_authoring.ts`/生成器按相的 `hue`/`glyphPool`/`patternBias` 产出 —— 加新相记得同时给这三项。
- 货币/导航图标也是单字符 / 符号（`CurrencyMeta.symbol`、`App.tsx` 的 `NAV` glyph），无图片。
- **唯一的图片**是应用外壳的 PWA 图标，由 `scripts/gen-icons.mjs` 从 `public/favicon.svg` 程序化栅格化 —— 这不是游戏美术。
- 音景：`src/audio/engine.ts` Web Audio 实时合成（漂移 pad + 缓慢琶音 + 关键音效）。默认静音，首次用户手势后才解锁（遵守浏览器自动播放策略 + 尊重用户）。

---

## 9. 内容管线工作流

```
scripts/wordbanks/*.json   (多 agent 产出的中文创意文本：套组/各相残响名+blurb/敌人/章节/事件/成就/符文/叙事)
        │  python scripts/generate_content.py   （npm run gen:content）
        ▼
src/content/data/generated/index.ts   (JSON.parse 承载 GeneratedContent + GENERATED_META)
        │  src/content/index.ts merge(seed, generated)
        ▼
CONTENT: ContentDB   （种子/锚点同 id 优先覆盖生成内容）
```

- 词库文件：`sets.partN.json`（套组→自动产出成员残响+套组+叙事碎片）、`category.<相>.json`（独立残响 `standaloneNames`）、`narrative.json`/`chapters.json`/`events.json`/`enemies.json`/`achievements.json`/`runes.json`、`_review.md`（人工复盘记录）。
- 生成器**镜像** `_authoring.ts` 的常数（`RARITY`/`ROLE_MULT`/`GF`/`CAT_*` 等）。**改数值时这两处必须同步改**，否则手工与生成内容数值会漂移。
- id 由内容文本 `slug` + 序号确定性生成（`ech.gen.<slug>.<i>` / `set.gen.<slug>`），重复自动去重。
- 改完跑 `npm run gen:content`，再 `npm run typecheck`，必要时 `validateContent()`。

---

## 10. 配平脚本用法

`scripts/balance_sim.py`（`npm run balance`）—— 验证成长曲线、经济产出/消耗、掉率、抽卡保底分布、战斗强度估算。它**镜像** `src/core/formulas.ts` 与 `_authoring.ts` 的常数。

**配平闭环**：改 `formulas.ts` / `affix.ts` 常数或内容数据 → 把对应常数同步到 `balance_sim.py`（脚本顶部的镜像段）与 `generate_content.py` → `npm run balance` 观察 → 满意后 `npm run gen:content` 重生成。

> 提醒：数值常数现在有三处镜像（TS 内核 / 生成器 / 配平脚本）。这是为了让 Python 离线跑而刻意做的冗余 —— 改一处务必同步另两处。这是本仓库最容易出 bug 的地方。

---

## 11. 新增内容规范（速查）

| 加什么 | 手工（少量） | 批量（海量） |
| --- | --- | --- |
| 残响 | `echoes.anchor.ts` `defineEcho({...})` | `wordbanks/category.<相>.json` → gen |
| 卡池 | `pools.seed.ts` `SEED_POOLS` | 生成器按套组续写 |
| 掉落表 | `world.seed.ts` `SEED_DROP_TABLES` | — |
| 配方 | `recipes.seed.ts` `SEED_RECIPES` | — |
| 共鸣套组 | `resonance.seed.ts` `SEED_RESONANCE_SETS` | `wordbanks/sets.partN.json` → gen |
| 技能/敌人/关卡/叙事/成就 | 对应 `*.seed.ts` | 对应 `wordbanks/*.json` → gen |

通用约定：

- id 命名空间：`ech.` 残响、`sk.` 技能、`set.` 套组、`pool.` 卡池、`recipe.` 配方、`nr.` 叙事、`ev.` 事件、`ach.` 成就、`st.` 关卡、生成内容带 `.gen.` 段。
- 卡池抽到即移除，必配 `onEmpty`/`emptyReward`；`rates` 各稀有度之和 ≈ 1。
- 套组档位 `tiers[].need` 递增，加成走 `GlobalBonus`，可挂叙事碎片 `fragmentId`。
- 解锁/触发用 `Condition` DSL（`conditions.ts` 求值），不要硬编码到系统逻辑里。
- 改完：`npm run typecheck` + `validateContent()`。生成内容改词库后 `npm run gen:content`。

---

## 12. 常见扩展点

- **加一个游戏系统**：在 `src/systems/` 新建纯函数模块（接收 `draft: SaveState`），在 `store.ts` 加 action 调用，在 `src/ui/views/` 加视图，`App.tsx` 的 `ViewId`/`NAV`/`VIEWS` 注册。需要新存档字段就加到 `types.ts` 的 `SaveState`（迁移见 §7）。
- **加一相（八相→更多）**：`primitives.ts` `CATEGORY_IDS` + `categories.ts`（含 `CATEGORY_RING`、`glyphPool`、`patternBias`、role bias）+ `_authoring.ts` 的 `CATEGORY_ROLE_BIAS` + 生成器 `CAT_*` 镜像 + Sigil 的 `PatternKind`（若加新图案）。会改克制对称性，跑 `balance`。
- **加一种货币**：`primitives.ts` `CURRENCY_IDS` + `currencies.ts`（必给 `source`/`sink`，保持闭环）+ `SaveState.currencies` 默认值。
- **接云同步**：实现 `SyncAdapter`（参考 `supabase.ts`），在 store 用 `SyncManager` 协调，UI 处理 `conflict`。
- **多语言**：`src/i18n/`（当前仅 `zh`）。`t('path')` 取值，未命中回退键名。加 locale = 加一个 `Dict` 并注册到 `LOCALES`。
- **部署 base**：`vite.config.ts` 按 command 切 base（dev `/`、build `/echo-archive/`）。换平台改 base —— 详见 `README.md` 第 3 节。

---

## 13. 做改动前的检查清单

1. 改的是**内容**还是**存档**？分清层，别在 systems 里硬编码内容。
2. 改了数值常数？**三处镜像**（`core/` ↔ `generate_content.py` ↔ `balance_sim.py`）是否同步？
3. 改了 `generated/`？不行 —— 那是产物，改词库后 `npm run gen:content`。
4. 改了 `SaveState` 结构？是否破坏旧档？破坏性改动要 bump `SAVE_VERSION` + 加 migrate step。
5. 加了内容引用（技能/套组成员/掉落表/敌人）？跑 `validateContent()`。
6. 收尾：`npm run typecheck`（= `npm run build` 的第一步）。
7. 涉及数值平衡：`npm run balance` 看分布。
