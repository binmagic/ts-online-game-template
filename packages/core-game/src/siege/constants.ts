/**
 * [INPUT]: 依赖 ./types 的 BuildingKind/OfferKind/Rarity/Side 类型，依赖 ./specs 的 BuildingSpec/OfferSpec/UnitSpec
 * [OUTPUT]: 对外提供地图布局、经济、战斗/兵种特性、翻格价格与距离档权重、阶段、神器、AI、兵种表、建筑表
 * [POS]: siege 子系统的唯一调参盘，对应《局内玩法规则与数值细化 v1.0》。模拟与渲染只读不写；
 *        单位一律写清（毫秒 / 格 / 格每秒），与文档表格逐项对齐
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type { BuildingSpec, OfferSpec, UnitSpec } from './specs';
import type { BuildingKind, OfferKind, Rarity, Side } from './types';

/** 9 列 × 16 行，144 格。上下各 7 行领土，中部 2 行 18 格（12 水 + 6 中立障碍） */
export const SIEGE_MAP = {
  COLS: 9,
  ROWS: 16,
  HEX_SIZE: 55,
  COL_SPACING: 83,
  ROW_SPACING: 96,
  /** 偶数列 row=0 的格心像素坐标 */
  ORIGIN_X: 208,
  ORIGIN_Y: 218,
} as const;

/** 逻辑帧：30Hz */
export const SIEGE_TICK_MS = 1000 / 30;

/** 单局时长：3 分钟 */
export const SIEGE_MATCH_DURATION_MS = 3 * 60 * 1000;

/** 经济参数 */
export const SIEGE_ECONOMY = {
  START_GOLD: 60,
  /** 城镇被动，金/秒 */
  TOWN_GOLD_PER_SECOND: 1,
  /** 金矿产金间隔，毫秒 */
  MINE_GOLD_INTERVAL_MS: 5000,
  /** 1 级金矿单次产出 */
  MINE_GOLD_AMOUNT: 8,
  /** 金矿每升一级，单次产出 +2；10 级满级 26 */
  MINE_GOLD_PER_LEVEL: 2,
  /** 金币上限，防止后期攒钱一波流 */
  GOLD_CAP: 999,
  /** 拆除返还比例；仅首次建造 */
  DEMOLISH_REFUND_RATE: 0.3,
  /** 每方同屏单位上限 */
  MAX_UNITS_PER_SIDE: 60,
  /** 开局 10 秒内刷标识，金矿权重乘 2 */
  EARLY_MINE_BOOST_MS: 10_000,
  EARLY_MINE_WEIGHT_MULTIPLIER: 2,
} as const;

/** 战斗与兵种特性参数 */
export const SIEGE_COMBAT = {
  /** 兵营第一只兵在半个产兵间隔后出现 */
  FIRST_SPAWN_FACTOR: 0.5,
  /** 骑兵首次接敌首击倍率 */
  CAVALRY_CHARGE_MULTIPLIER: 1.5,
  /** 大天使死亡复活比例 */
  ANGEL_REVIVE_RATIO: 0.3,
  /** 僧侣治疗：每 1 秒为 2 格内友军回 1% 最大血 */
  MONK_HEAL_RATIO: 0.01,
  MONK_HEAL_RADIUS: 2,
  MONK_HEAL_INTERVAL_MS: 1000,
} as const;

/** 对局阶段：0-15 读图、15-60 最小体系、60-120 反向决策、120-180 决胜 */
export const SIEGE_PHASES = {
  READ_MS: 15_000,
  MIN_SYSTEM_MS: 60_000,
  REACT_MS: 120_000,
} as const;

/** 神器：号角每局一次，只加移动速度 */
export const SIEGE_ARTIFACT = {
  HORN_DURATION_MS: 8000,
  HORN_SPEED_MULTIPLIER: 1.35,
} as const;

/** AI 节奏 */
export const SIEGE_AI = {
  DECISION_INTERVAL_MS: 900,
  /** 开局静默，给玩家第一次翻格窗口 */
  OPENING_MS: 15_000,
  /** 前期只允许一座兵营 */
  EARLY_PHASE_MS: 60_000,
  MINE_TARGET: 4,
  BARRACKS_TARGET: 3,
  TURRET_THREAT_RADIUS: 7,
} as const;

/** 翻格标记规格：价格 + 开奖概率表。概率和必须为 1 */
export const OFFER_SPECS: Record<OfferKind, OfferSpec> = {
  question: {
    kind: 'question',
    price: 25,
    outcomes: { empty: 0.65, common: 0.05, rare: 0.1, epic: 0.15, legendary: 0.05 },
  },
  barracksLow: {
    kind: 'barracksLow',
    price: 25,
    outcomes: { empty: 0.1, common: 0.75, rare: 0.15 },
  },
  barracksMid: {
    kind: 'barracksMid',
    price: 50,
    outcomes: { common: 0.6, rare: 0.3, epic: 0.1 },
  },
  barracksHigh: {
    kind: 'barracksHigh',
    price: 100,
    outcomes: { common: 0.4, rare: 0.4, epic: 0.18, legendary: 0.02 },
  },
  barracksTop: {
    kind: 'barracksTop',
    price: 250,
    outcomes: { rare: 0.4, epic: 0.5, legendary: 0.1 },
  },
  goldMine: {
    kind: 'goldMine',
    price: 50,
    outcomes: { goldMine: 1 },
  },
  turret: {
    kind: 'turret',
    price: 50,
    outcomes: { turret: 1 },
  },
};

/**
 * 按标记到己方主城的切比雪夫距离分三档刷出权重，行内和恒为 100。
 * 近场给足经济，中场开始上台阶，前线把概率推向赌博。
 */
export const OFFER_WEIGHTS = {
  near: {
    goldMine: 25,
    barracksLow: 45,
    barracksMid: 0,
    barracksHigh: 0,
    barracksTop: 0,
    question: 20,
    turret: 10,
  },
  mid: {
    goldMine: 16,
    barracksLow: 26,
    barracksMid: 14,
    barracksHigh: 0,
    barracksTop: 0,
    question: 30,
    turret: 14,
  },
  frontline: {
    goldMine: 8,
    barracksLow: 0,
    barracksMid: 24,
    barracksHigh: 14,
    barracksTop: 4,
    question: 38,
    turret: 12,
  },
} as const;

/** 稀有度 → 兵种等级池 */
export const RARITY_TIERS: Record<Rarity, readonly number[]> = {
  common: [1, 2],
  rare: [3, 4],
  epic: [5, 6],
  legendary: [7],
};

/** 城堡 1-7 级兵。数值对齐 v1.0 表；特性在 simulation 里按 tier 实现 */
export const CASTLE_UNITS: readonly UnitSpec[] = [
  {
    tier: 1,
    rarity: 'common',
    name: '枪兵',
    short: '枪',
    hp: 150,
    attack: 20,
    attackIntervalMs: 1000,
    speed: 1.1,
    range: 1,
    flying: false,
  },
  {
    tier: 2,
    rarity: 'common',
    name: '弓箭手',
    short: '弓',
    hp: 110,
    attack: 24,
    attackIntervalMs: 1300,
    speed: 1.0,
    range: 3,
    flying: false,
  },
  {
    tier: 3,
    rarity: 'rare',
    name: '狮鹫',
    short: '鹫',
    hp: 260,
    attack: 34,
    attackIntervalMs: 1000,
    speed: 1.6,
    range: 1,
    flying: true,
  },
  {
    tier: 4,
    rarity: 'rare',
    name: '剑士',
    short: '剑',
    hp: 340,
    attack: 40,
    attackIntervalMs: 1100,
    speed: 1.1,
    range: 1,
    flying: false,
  },
  {
    tier: 5,
    rarity: 'epic',
    name: '僧侣',
    short: '僧',
    hp: 300,
    attack: 52,
    attackIntervalMs: 1400,
    speed: 1.0,
    range: 3,
    flying: false,
  },
  {
    tier: 6,
    rarity: 'epic',
    name: '骑兵',
    short: '骑',
    hp: 460,
    attack: 62,
    attackIntervalMs: 1100,
    speed: 1.5,
    range: 1,
    flying: false,
  },
  {
    tier: 7,
    rarity: 'legendary',
    name: '大天使',
    short: '天',
    hp: 720,
    attack: 90,
    attackIntervalMs: 900,
    speed: 1.3,
    range: 1,
    flying: true,
  },
];

/** 兵营血量按档位：低 420 / 中 540 / 高 700 / 顶 900 */
export const BARRACKS_HP_BY_GRADE: readonly number[] = [420, 540, 700, 900];

/** 兵营产兵间隔：1 级 14 秒，每级 -0.6 秒，10 级 8 秒，硬下限 6 秒 */
export const BARRACKS_SPAWN = {
  LEVEL_1_MS: 14_000,
  PER_LEVEL_MS: 600,
  MIN_MS: 6_000,
} as const;

/** 建筑规格。town 不可拆除；barracks 的 hp 由档位覆盖 */
export const BUILDING_SPECS: Record<BuildingKind, BuildingSpec> = {
  town: {
    kind: 'town',
    hp: 1800,
    attack: 85,
    range: 1.5,
    attackIntervalMs: 1000,
    cost: 0,
  },
  goldMine: {
    kind: 'goldMine',
    hp: 540,
    attack: 0,
    range: 0,
    attackIntervalMs: 0,
    cost: OFFER_SPECS.goldMine.price,
  },
  barracks: {
    kind: 'barracks',
    hp: BARRACKS_HP_BY_GRADE[0],
    attack: 0,
    range: 0,
    attackIntervalMs: 0,
    cost: 0,
  },
  turret: {
    kind: 'turret',
    hp: 700,
    attack: 45,
    range: 2,
    attackIntervalMs: 1200,
    cost: OFFER_SPECS.turret.price,
  },
};

/**
 * 主城坐标（0 基）。文档写的是 (5,16)/(5,1)，但贴边时 8 邻只剩 5 格，
 * 无法同时做到「2 格初始领土 + 6 个开局标记」。上移/下移一格到 (5,15)/(5,2)，
 * 既保留 7/7 领土，又让每座主城拥有完整的 8 邻与 6 个可翻标记。
 */
export const SIEGE_TOWNS: Record<Side, { col: number; row: number }> = {
  player: { col: 4, row: 14 },
  enemy: { col: 4, row: 1 },
};

/** 开局主城朝中线的保留领土：我方 (4,13)，敌方 (4,2) */
export const SIEGE_FRONTS: Record<Side, { col: number; row: number }> = {
  player: { col: 4, row: 13 },
  enemy: { col: 4, row: 2 },
};

/** 主城正后方的保留空格：不刷标识，用来把开局可翻标记压到 6 个 */
export const SIEGE_BACKS: Record<Side, { col: number; row: number }> = {
  player: { col: 4, row: 15 },
  enemy: { col: 4, row: 0 },
};

/** 按档位取兵营血量 */
export const getBarracksHp = (grade: number): number =>
  BARRACKS_HP_BY_GRADE[Math.max(0, Math.min(BARRACKS_HP_BY_GRADE.length - 1, grade - 1))];

/** 按卡牌等级取兵营产兵间隔；等级 1-10 */
export const getBarracksSpawnInterval = (level: number): number =>
  Math.max(
    BARRACKS_SPAWN.MIN_MS,
    BARRACKS_SPAWN.LEVEL_1_MS - (Math.max(1, Math.min(10, level)) - 1) * BARRACKS_SPAWN.PER_LEVEL_MS
  );

/** 从标记种类取价格 */
export const offerPrice = (kind: OfferKind): number => OFFER_SPECS[kind].price;

/** 按等级取兵种规格；越界钳到 1-7 */
export const getUnitSpec = (tier: number): UnitSpec => {
  const index = Math.max(0, Math.min(CASTLE_UNITS.length - 1, tier - 1));
  return CASTLE_UNITS[index];
};
