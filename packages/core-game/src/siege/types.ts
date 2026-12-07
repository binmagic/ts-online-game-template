/**
 * [INPUT]: 无运行时依赖，仅在本文件内定义字面量常量与类型
 * [OUTPUT]: 对外提供 SIDE / TERRAIN / OFFER_KIND / BUILDING_KIND / RARITY 常量，
 *          以及 HexCoord / SiegeCell / SiegeBuilding / SiegeUnit / SiegeMatch / SiegeEvent 等类型
 * [POS]: siege 子系统的语义词汇表。simulation、pathfinding、AI 与客户端渲染共用同一套字段名；
 *        所有「阵营 / 地形 / 建筑 / 稀有度」一律用 as const 对象表达，不引入 TS enum
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

/** 对局双方。player 为本地/蓝方，enemy 为 AI/红方；模拟层不关心谁是人类 */
export const SIDE = {
  PLAYER: 'player',
  ENEMY: 'enemy',
} as const;
export type Side = (typeof SIDE)[keyof typeof SIDE];

/** 六边形格子的逻辑坐标：col 为列，row 为行。平顶六边形、奇数列表向下偏移半格 */
export interface HexCoord {
  col: number;
  row: number;
}

/** 地形。forest 只影响观感，不参与寻路；water 不可通行 */
export const TERRAIN = {
  PLAIN: 'plain',
  WATER: 'water',
  /** 中立障碍：不可翻、不可建，但单位可绕行/穿过 */
  OBSTACLE: 'obstacle',
} as const;
export type Terrain = (typeof TERRAIN)[keyof typeof TERRAIN];

/** 翻转标记的种类。兵营按价位分四档，价位越高越可能出高级兵 */
export const OFFER_KIND = {
  QUESTION: 'question',
  GOLD_MINE: 'goldMine',
  TURRET: 'turret',
  BARRACKS_LOW: 'barracksLow',
  BARRACKS_MID: 'barracksMid',
  BARRACKS_HIGH: 'barracksHigh',
  BARRACKS_TOP: 'barracksTop',
} as const;
export type OfferKind = (typeof OFFER_KIND)[keyof typeof OFFER_KIND];

/** 建筑种类。town 不可建造、不可拆除；其余由翻格结果落地 */
export const BUILDING_KIND = {
  TOWN: 'town',
  GOLD_MINE: 'goldMine',
  BARRACKS: 'barracks',
  TURRET: 'turret',
} as const;
export type BuildingKind = (typeof BUILDING_KIND)[keyof typeof BUILDING_KIND];

/** 兵种稀有度。与 1-7 级兵种一一对应：普通 1-2、稀有 3-4、史诗 5-6、传说 7 */
export const RARITY = {
  COMMON: 'common',
  RARE: 'rare',
  EPIC: 'epic',
  LEGENDARY: 'legendary',
} as const;
export type Rarity = (typeof RARITY)[keyof typeof RARITY];

/** 翻格结果种类。empty 表示问号格开出空地——金币花掉，建筑不落地 */
export type OfferOutcome = 'empty' | 'goldMine' | 'turret' | 'barracks';

/** 神器种类。M1 先落地冲锋号角；魅惑宝石等后续再进状态 */
export const ARTIFACT_KIND = {
  HORN: 'horn',
} as const;
export type ArtifactKind = (typeof ARTIFACT_KIND)[keyof typeof ARTIFACT_KIND];

/** 每方每局的神器状态。一次使用，不重复 */
export interface ArtifactState {
  hornUsed: boolean;
  /** 号角加速结束的游戏时间；<= timeMs 表示已失效 */
  hornUntilMs: number;
}

/** 格子上未翻开的购买标记 */
export interface TileOffer {
  kind: OfferKind;
  price: number;
  /** 生成该标记的一方，仅用于刷新时剪枝；翻格仍按己方建筑邻接判定 */
  side: Side;
}

/** 一格战场。owner 是当前领土归属，buildingId 指向 buildings 表中的实体 */
export interface SiegeCell {
  col: number;
  row: number;
  terrain: Terrain;
  owner: Side | null;
  offer: TileOffer | null;
  buildingId: string | null;
  /** 已被翻开的格子不再生成新标记。问号翻空后必须真正空着，不能立刻重新开奖 */
  revealed: boolean;
  /** 开局主城正前方的保留领土，不刷标识 */
  reserved: boolean;
}

/** 建筑实体。timer 字段都是毫秒累计值，到阈值触发一次行为后回零 */
export interface SiegeBuilding {
  id: string;
  kind: BuildingKind;
  side: Side;
  col: number;
  row: number;
  hp: number;
  maxHp: number;
  attack: number;
  /** 攻击射程，单位为格（六边形距离） */
  range: number;
  attackIntervalMs: number;
  attackTimerMs: number;
  /** 建造时支付的金额，拆除按比例返还 */
  cost: number;
  /** 金矿/兵营的卡牌等级。M1 固定 1；金矿每级单次 +2，兵营每级间隔 -0.6 秒 */
  level: number;
  /** 兵营档位 1-4（低/中/高/顶）；非兵营为 0。血量按档位而非兵种等级 */
  grade: number;
  /** 兵营专属：产出的兵种等级 1-7 */
  tier: number;
  /** 兵营专属：产兵间隔 */
  spawnIntervalMs: number;
  spawnTimerMs: number;
  /** 金矿专属：产金计时 */
  goldTimerMs: number;
}

/** 单位实体。位置用「当前格 + 向下一格的插值进度」表达，渲染层据此做平滑移动 */
export interface SiegeUnit {
  id: string;
  side: Side;
  tier: number;
  name: string;
  hp: number;
  maxHp: number;
  attack: number;
  attackIntervalMs: number;
  attackTimerMs: number;
  /** 移动速度，单位为「格/秒」 */
  speed: number;
  /** 攻击射程，单位为格 */
  range: number;
  /** 是否飞行单位。飞行单位对地面单位有 20% 闪避，且会被远程单位 +30% 猎人增伤 */
  flying: boolean;
  /** 骑兵首次接敌首击 ×1.5，仅一次、换目标不重置 */
  hasCharged: boolean;
  /** 大天使死亡复活一次 */
  revived: boolean;
  /** 僧侣治疗最近一次生效的游戏时间 */
  lastHealAtMs: number;
  col: number;
  row: number;
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
  /** 0-1，当前位置在 from → to 之间的插值进度 */
  moveProgress: number;
  moving: boolean;
  /** 当前寻路结果（不含起点）。为空表示需要重新计算 */
  path: HexCoord[];
}

/** 对局结果。winner 用 'draw' 表达平局，reason 说明胜负来源 */
export interface SiegeResult {
  winner: Side | 'draw';
  reason: 'town' | 'territory' | 'hp' | 'draw';
  territory: Record<Side, number>;
  buildingHp: Record<Side, number>;
}

/** UI 消费的瞬时事件。模拟层只追加，渲染层每帧 drain 后清空 */
export type SiegeEvent =
  | {
      type: 'purchase';
      side: Side;
      cellIndex: number;
      outcome: OfferOutcome;
      tier: number | null;
      price: number;
    }
  | { type: 'spawn'; side: Side; unitId: string; buildingId: string; cellIndex: number }
  | { type: 'unitDamaged'; side: Side; unitId: string; amount: number; cellIndex: number }
  | { type: 'unitRevived'; side: Side; unitId: string; cellIndex: number }
  | { type: 'buildingDamaged'; side: Side; buildingId: string; amount: number; cellIndex: number }
  | { type: 'unitDied'; side: Side; unitId: string; cellIndex: number }
  | {
      type: 'buildingDestroyed';
      side: Side;
      buildingId: string;
      buildingKind: BuildingKind;
      cellIndex: number;
    }
  | { type: 'gold'; side: Side; amount: number; buildingId: string; cellIndex: number }
  | { type: 'territory'; side: Side; cellIndex: number }
  | { type: 'demolish'; side: Side; buildingId: string; refund: number; cellIndex: number }
  | { type: 'artifact'; side: Side; artifact: ArtifactKind; durationMs: number }
  | { type: 'end'; result: SiegeResult };

/** 一整局的可序列化状态。seed + rngState 保证同种子同结果，便于测试与回放 */
export interface SiegeMatch {
  seed: number;
  rngState: number;
  timeMs: number;
  durationMs: number;
  status: 'playing' | 'finished';
  gold: Record<Side, number>;
  cells: SiegeCell[];
  buildings: Record<string, SiegeBuilding>;
  units: Record<string, SiegeUnit>;
  nextEntityId: number;
  territory: Record<Side, number>;
  /** 每方每局一次的神器状态 */
  artifacts: Record<Side, ArtifactState>;
  /** 连续开出空地的次数；达到 2 后下一张问号格必出建筑（策划案 5.9 防挫败） */
  emptyStreak: Record<Side, number>;
  result: SiegeResult | null;
  events: SiegeEvent[];
}

/** 翻格购买结果。reason 用于 UI 给出可读反馈 */
export interface PurchaseResult {
  ok: boolean;
  reason?: 'no-offer' | 'not-owned' | 'occupied' | 'insufficient-gold' | 'finished';
  outcome?: OfferOutcome;
  tier?: number | null;
  buildingId?: string;
}

/** AI 的一步决策：买哪一格、买什么 */
export interface AiDecision {
  cellIndex: number;
  offerKind: OfferKind;
}
