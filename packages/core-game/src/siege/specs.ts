/**
 * [INPUT]: 依赖 ./types 的 BuildingKind / OfferKind / Rarity
 * [OUTPUT]: 对外提供 UnitSpec / BuildingSpec / OfferSpec 三个配置结构
 * [POS]: siege 配置表的结构定义。与 constants.ts 的数据分离，避免常量文件被类型声明淹没；
 *        概率表只描述「开出什么」，不描述「怎么结算」——结算逻辑留在 simulation.ts
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type { BuildingKind, OfferKind, Rarity } from './types';

/** 开奖结果键：稀有度或三类直接建筑，外加 empty */
export type OfferOutcomeKey = Rarity | 'empty' | 'goldMine' | 'turret';

/** 翻格标记的价格与概率表。概率和必须为 1 */
export interface OfferSpec {
  kind: OfferKind;
  price: number;
  outcomes: Partial<Record<OfferOutcomeKey, number>>;
}

/** 兵种规格。speed 为格/秒，range 为格，间隔为毫秒 */
export interface UnitSpec {
  tier: number;
  rarity: Rarity;
  name: string;
  short: string;
  hp: number;
  attack: number;
  attackIntervalMs: number;
  speed: number;
  range: number;
  flying: boolean;
}

/** 建筑规格。cost 为建造金额，拆除按经济参数比例返还 */
export interface BuildingSpec {
  kind: BuildingKind;
  hp: number;
  attack: number;
  range: number;
  attackIntervalMs: number;
  cost: number;
}
