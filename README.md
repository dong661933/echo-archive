# 回响档案馆 · Echo Archive

> 一款纯文字驱动、以「收集」为核心的网页养成 RPG —— 零美术素材，本地优先，可离线（PWA）。

世界正被「遗忘」缓慢侵蚀。被忘却的人、事、物不会彻底消失，而是化作**残响**（Echo），漂入这座位于现实夹缝中的档案馆。你是守馆人：把漂来的残响**归档**、唤醒、聚拢成「一个人的一生 / 一座逝去之城 / 一桩被遗忘的事件」（共鸣套组），让它们重新被记起，并以此对抗遗忘的潮水。

游戏没有任何图片素材：所有视觉（残响徽记、货币符号、图标）都由 **CSS / SVG 程序化生成**，音景由 **Web Audio 实时合成**。

---

## 1. 技术栈

| 领域 | 选型 |
| --- | --- |
| 构建 | Vite 5 |
| 框架 | React 18 + TypeScript 5（严格模式） |
| 样式 | Tailwind CSS v3 |
| 状态 | Zustand（单一 SaveState）+ immer（不可变更新） |
| 动画 | Framer Motion |
| 持久化 | IndexedDB（经 `idb` 封装） |
| 校验 | zod（schema 校验） |
| PWA | `vite-plugin-pwa`（autoUpdate，离线可玩） |
| 内容生成 | Python 3（`scripts/generate_content.py`） |
| 图标栅格化 | `sharp`（`scripts/gen-icons.mjs`） |

当前内容规模：约 **1360 残响**（1344 生成 + 16 锚点）、**61+ 共鸣套组**、**14 章 68 关**、6 阶稀有度、8 相分类、6 种货币。

---

## 2. 本地运行 / 构建 / 校验

> 需要 Node 18+（建议 20+）。内容生成与配平脚本需要 Python 3。

```bash
npm install          # 安装依赖

npm run dev          # 本地开发服务器（http://localhost:5173，base = '/'）
npm run build         # 类型检查 + 生产构建（tsc --noEmit && vite build，base = '/echo-archive/'）
npm run build:nocheck # 跳过类型检查直接构建（应急用）
npm run preview      # 预览 dist 产物（注意 base 为 /echo-archive/，访问 /echo-archive/）
npm run typecheck    # 仅类型检查，不产出

npm run gen:content  # 生成内容：python scripts/generate_content.py（写 src/content/data/generated/index.ts）
npm run balance      # 配平模拟：python scripts/balance_sim.py（成长/经济/掉率/保底/战力）
npm run gen:icons    # 从 public/favicon.svg 生成 PWA 图标（node scripts/gen-icons.mjs）
```

> **base 路径说明**：`vite.config.ts` 按命令区分 base —— `dev` 用 `/`，`build` 用 `/echo-archive/`。所以 `npm run preview` 需访问 `http://localhost:4173/echo-archive/`。这是为 GitHub Pages 项目站点准备的，部署到其它平台时见下文。

---

## 3. 部署到静态托管

构建产物在 `dist/`，是纯静态站点（含 PWA service worker），可托管到任意静态平台。**关键变量是 Vite 的 `base`。**

### GitHub Pages（项目站点 —— 当前默认假设）

仓库默认按 GitHub Pages 项目站点配置：站点会发布在 `https://<user>.github.io/echo-archive/` 子路径下，因此 `vite.config.ts` 在 build 时已硬编码 `base = '/echo-archive/'`，`workbox.navigateFallback` 也已回落到 `index.html`，离线刷新不会 404。

> ✅ 本仓库**已包含** `.github/workflows/deploy.yml`，且 Pages 源已设为 **GitHub Actions**。
> 推送到 `main` 即自动 `npm ci → npm run build → 部署 dist 到 Pages`。
>
> **线上地址：https://dong661933.github.io/echo-archive/**

已包含的工作流见 [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)。若 fork 到别的仓库名：
1. 把 `vite.config.ts` 里 build 时的 `'/echo-archive/'` 改成 `'/<你的仓库名>/'`；
2. 在 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**（或 `gh api -X POST repos/<owner>/<repo>/pages -f build_type=workflow`）；
3. 推送到 `main` 即自动部署。

### Netlify / Vercel / Cloudflare Pages（根域名部署）

这些平台通常把站点发布在**根路径** `/`（或自定义域名根目录）下，子路径 base 会导致资源 404。部署前需要把 base 改回 `/`：

最简单的做法 —— 在 `vite.config.ts` 中支持环境变量覆盖：

```ts
// vite.config.ts（节选）
const base = process.env.DEPLOY_BASE ?? (command === 'build' ? '/echo-archive/' : '/')
```

然后各平台构建设置：

- **Netlify**：Build command `npm run build`，Publish directory `dist`，环境变量 `DEPLOY_BASE=/`。可加 `public/_redirects`：`/* /index.html 200`（SPA 回退）。
- **Vercel**：Framework 选 Vite，Build `npm run build`，Output `dist`，环境变量 `DEPLOY_BASE=/`。
- **Cloudflare Pages**：Build command `npm run build`，Build output directory `dist`，环境变量 `DEPLOY_BASE=/`。

> 若不想动 `vite.config.ts`，也可直接把 build 时的 base 改成 `'/'`（但这样 GitHub Pages 子路径就失效，二选一）。改后记得重新 `npm run build`。

---

## 4. 如何新增内容

内容与存档严格分离：**内容 = 静态模板**（`src/content/`，只读、数据驱动），**存档 = 动态实例**（`src/state/`）。所有内容最终汇入 `src/content/index.ts` 的 `CONTENT: ContentDB`。

有两条加内容的路子：

- **手工加（少量、精修）**：往对应的 `*.seed.ts` 文件加一条记录。种子/锚点在合并时**优先于**生成内容（同 id 覆盖）。
- **批量加（海量、按词库扩写）**：改 `scripts/wordbanks/*.json`，再跑 `npm run gen:content` 重生成 `src/content/data/generated/index.ts`。

> 类型定义全在 `src/content/schema/`（`primitives.ts` 基础原语、`entities.ts` 实体、`index.ts` 的 `ContentDB`）。`src/content/data/_authoring.ts` 提供 `defineEcho()` 等辅助，保证手工与生成的数值口径一致（Python 生成器镜像了同一套常数）。
> 改完务必跑 `npm run typecheck`，并可调用 `validateContent()`（`src/content/index.ts`）做引用完整性检查。

### 新增一件残响（Echo）

- 手工：在 `src/content/data/echoes.anchor.ts` 里用 `defineEcho({...})` 加一条（指定 `id` / `name` / `category` 八相之一 / `rarity` 六阶之一 / `role` 角色 / `lore`）。数值、徽记 `visual` 会按 id 确定性生成。
- 批量：往 `scripts/wordbanks/category.<相>.json`（如 `category.ember.json`）的 `standaloneNames` 加 `{ "name": "...", "blurb": "..." }`，跑 `npm run gen:content`。
- id 约定：手工 `ech.<主题>.<键>`；生成 `ech.gen.<slug>.<序号>`。

### 新增一个卡池（Pool）

- 手工：在 `src/content/data/pools.seed.ts` 的 `SEED_POOLS` 加一条 `GachaPool`（`currency` / `cost` / `entries` / 各稀有度 `rates` 之和 ≈ 1 / `pity` 软硬保底 / `onEmpty` 抽空行为）。
- 注意：抽卡**不重复**（抽到即从池移除、已在图鉴的也排除），所以池子会被抽空 —— 必须配 `onEmpty`（`shards` 转碎片 / `rotate` 轮换 / `both`）与 `emptyReward`。
- 主题池/事件池可由生成器按套组续写。

### 新增一张掉落表（DropTable）+ 挂到关卡

- 在 `src/content/data/world.seed.ts` 的 `SEED_DROP_TABLES` 加一条 `DropTable`（`rolls` 抽取次数、`entries` 加权奖励、可选 `guaranteed` 保底）。
- 关卡 `Stage.dropTableId` 引用它；奖励类型见 `Reward`（`currency` / `echo` / `echo-random` / `rune` / `rune-random`）。

### 新增一个配方（Recipe）

- 在 `src/content/data/recipes.seed.ts` 的 `SEED_RECIPES` 加一条 `Recipe`（`kind`：`fusion` / `awaken` / `rune-craft` / `forge-equip`；`inputs` 输入、`output` 产物）。
- 命名融合（集齐特定残响 → 特定稀有产物，作为收集钩子）用 `signature: true`，可加 `hidden` / `unlock`（条件 DSL）。

### 新增一组共鸣套组（ResonanceSet）

- 手工：在 `src/content/data/resonance.seed.ts` 的 `SEED_RESONANCE_SETS` 加一条 `ResonanceSet`（`kind`：`world` / `life` / `event`；`members` 残响 id 数组；`tiers` 各档需求数 `need` + `GlobalBonus` 加成 + 可选 `fragmentId` 解锁叙事碎片）。
- 批量：往 `scripts/wordbanks/sets.partN.json` 的 `sets` 加一条（带 `members` 与 `fragments`），生成器会自动产出成员残响 + 套组 + 叙事碎片，跑 `npm run gen:content`。

> 其它可扩展数据：技能 `skills.seed.ts`、敌人 `enemies.seed.ts`、符文 `runes.seed.ts`、章节/关卡 `world.seed.ts`、叙事碎片 `narrative.seed.ts`、成就/任务/事件 `meta.seed.ts`、分类/稀有度/货币 `categories.ts`/`rarities.ts`/`currencies.ts`。

---

## 5. 桌面 / 安卓打包（留白）

当前仅交付 Web + PWA（可「添加到主屏幕」、离线运行）。如需原生壳，后续可选：

- **Tauri**：体积最小、Rust 壳，适合桌面（Win/macOS/Linux），可复用 `dist/`。
- **Electron**：成熟、跨桌面，但体积大。
- **Capacitor**：把 Web 包成 Android/iOS App，离线资源与本地存储天然契合本项目的本地优先设计。

三者都把 `dist/` 作为前端载入，打包时记得把 base 设回 `'/'`（同第 3 节）。**目前尚未接入任何打包工具**，留待需要时按上表选型。

---

## 6. 目录结构概览

```
.
├── index.html                 应用入口
├── vite.config.ts             Vite + PWA 配置（base 切换在此）
├── tailwind.config.js / postcss.config.js
├── tsconfig.json              严格 TS，路径别名 @/* → src/*
├── public/                    favicon.svg + 生成的 PWA 图标
├── scripts/
│   ├── generate_content.py    内容生成器（词库 → 生成 TS）
│   ├── balance_sim.py         配平模拟（镜像 formulas.ts 常数）
│   ├── gen-icons.mjs          从 favicon.svg 栅格化 PWA 图标
│   └── wordbanks/*.json       多 agent 产出的中文创意文本（生成器输入）
└── src/
    ├── App.tsx                顶层壳 + 导航 + 视图路由
    ├── main.tsx, index.css
    ├── content/               【静态内容层】
    │   ├── schema/             类型定义（primitives / entities / ContentDB）
    │   ├── data/
    │   │   ├── *.seed.ts        手工种子（卡池/配方/套组/敌人/世界/叙事/…）
    │   │   ├── echoes.anchor.ts 锚点残响（手工精修）
    │   │   ├── categories.ts / rarities.ts / currencies.ts
    │   │   ├── _authoring.ts    残响创作辅助（defineEcho 等）
    │   │   └── generated/index.ts  生成内容（JSON.parse 承载，勿手改）
    │   └── index.ts            合并 seed + generated → CONTENT，validateContent
    ├── core/                  纯函数内核：rng / counter（克制）/ stats / formulas（数值）/ affix（词条）/ prestige
    ├── state/                 【动态存档层】types / store(Zustand) / persist(idb) / migrate / selectors / newGame / sync/*
    ├── systems/               游戏系统：gacha / battle / forge / awaken / fusion / inlay / reward / progress / conditions / pvp / prestige / explore / runeFactory
    ├── ui/                    Sigil(程序化 SVG 徽记) / primitives / EchoCard / EchoDetail / views/* / ToastHost / NarrativeOverlay
    ├── audio/engine.ts        Web Audio 程序化音景
    └── i18n/                  轻量 i18n（当前仅 zh）
```

更深入的架构与扩展约定见仓库根目录的 **`CLAUDE.md`**。
