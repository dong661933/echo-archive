/* 中文 UI 词典(chrome 文案)。内容文案(残响名/来历)由 /src/content 数据承载。
   架构预留 i18n：新增语言只需补一份同结构词典并在 index.ts 注册。 */
export const zh = {
  appName: '回响档案馆',
  nav: {
    home: '门厅',
    codex: '图鉴',
    gacha: '调谐',
    team: '残响',
    map: '征程',
    forge: '锻造',
    inlay: '镶嵌',
    fusion: '融合',
    resonance: '共鸣',
    achievements: '成就',
    events: '事件',
    pvp: '对影',
    prestige: '轮回',
    archive: '档案',
    settings: '设置',
  },
  common: {
    confirm: '确认',
    cancel: '取消',
    close: '关闭',
    back: '返回',
    save: '保存',
    level: '等级',
    power: '战力',
    rarity: '稀有度',
    category: '相',
    locked: '已锁定',
    empty: '空',
    all: '全部',
    none: '无',
    owned: '已拥有',
    new: '新',
    max: '满',
  },
} as const

export type Dict = typeof zh
