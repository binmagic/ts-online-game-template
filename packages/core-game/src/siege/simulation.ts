/**
 * [INPUT]: 依赖 ./constants 的地图/经济/战斗/兵种/建筑参数，依赖 ./hex 的几何与邻居，依赖 ./pathfinding 的 BFS，
 *          依赖 ./types 的全部对局实体；不依赖 Phaser、Colyseus、Date.now 或全局随机数
 * [OUTPUT]: 对外提供 createMatch / stepMatch / purchaseOffer / demolishBuilding / refreshOffers /
 *           chooseAiPurchase / nextRandom 等纯函数
 * [POS]: siege 的权威模拟内核。客户端本地对局与服务端未来权威房间跑同一份代码；
 *        seed + rngState 让同种子必然复现同一局，测试与回放都靠这一点
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import {
  BUILDING_SPECS,
  OFFER_SPECS,
  OFFER_WEIGHTS,
  RARITY_TIERS,
  SIEGE_AI,
  SIEGE_ARTIFACT,
  SIEGE_COMBAT,
  SIEGE_ECONOMY,
  SIEGE_BACKS,
  SIEGE_FRONTS,
  SIEGE_MAP,
  SIEGE_MATCH_DURATION_MS,
  SIEGE_PHASES,
  SIEGE_TOWNS,
  getBarracksHp,
  getBarracksSpawnInterval,
  getUnitSpec,
} from './constants';
import { cellIndex, hexDistance, hexNeighbors, indexToCoord } from './hex';
import { findApproachToNearestEnemyBuilding } from './pathfinding';
import type {
  AiDecision,
  BuildingKind,
  HexCoord,
  OfferKind,
  OfferOutcome,
  PurchaseResult,
  Side,
  SiegeBuilding,
  SiegeCell,
  SiegeEvent,
  SiegeMatch,
  SiegeResult,
  SiegeUnit,
} from './types';
import type { OfferOutcomeKey } from './specs';

/** 浮点计时器容差。30Hz 的 1/30 秒会累积出 4999.999... 这种误差，比较时统一带上 */
const TIMER_EPSILON = 1e-6;

/** 双方镜像时使用。避免在模拟层到处写 'player' / 'enemy' 字面量 */
const OTHER_SIDE: Record<Side, Side> = { player: 'enemy', enemy: 'player' };

/** 加金并封顶，所有金币来源统一走这里 */
const addGold = (state: SiegeMatch, side: Side, amount: number): void => {
  state.gold[side] = Math.min(SIEGE_ECONOMY.GOLD_CAP, state.gold[side] + amount);
};

/** 中部隔离带：行 8-9（0 基为 7-8），共 18 格，12 水 + 6 中立障碍 */
const MIDDLE_ROWS = new Set([7, 8]);

/**
 * 每局随机三条中立障碍列：左、中、右各一列，左右互不相邻。
 * 障碍可被单位穿过/绕过，但不可翻、不可建；其余中部格为水域。
 */
const pickObstacleColumns = (seed: number): Set<number> => {
  const left = seed % 2; // 0-1
  const right = 7 + (Math.floor(seed / 2) % 2); // 7-8
  const center = 3 + (Math.floor(seed / 4) % 3); // 3-5
  return new Set([left, center, right]);
};

/** 种子随机数（mulberry32）。写入 state.rngState，保证可复现 */
export const nextRandom = (state: SiegeMatch): number => {
  let t = (state.rngState = (state.rngState + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const pickWeighted = <T extends string>(state: SiegeMatch, weights: Partial<Record<T, number>>): T | null => {
  const entries = Object.entries(weights) as [T, number][];
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  if (total <= 0) return null;

  let roll = nextRandom(state) * total;
  for (const [key, weight] of entries) {
    roll -= weight;
    if (roll < 0) return key;
  }
  return entries[entries.length - 1][0];
};

const makeCells = (seed: number): SiegeCell[] => {
  const cells: SiegeCell[] = [];
  const obstacleColumns = pickObstacleColumns(seed);

  for (let row = 0; row < SIEGE_MAP.ROWS; row++) {
    for (let col = 0; col < SIEGE_MAP.COLS; col++) {
      const terrain = MIDDLE_ROWS.has(row) ? (obstacleColumns.has(col) ? 'obstacle' : 'water') : 'plain';
      cells.push({
        col,
        row,
        terrain,
        owner: null,
        offer: null,
        buildingId: null,
        revealed: false,
        reserved: false,
      });
    }
  }
  return cells;
};

/** 变更领土归属并维护计数。返回是否真的发生了变化 */
const setOwner = (state: SiegeMatch, cell: SiegeCell, side: Side): boolean => {
  if (cell.terrain !== 'plain') return false;
  if (cell.owner === side) return false;
  if (cell.owner) state.territory[cell.owner] -= 1;
  state.territory[side] += 1;
  cell.owner = side;
  cell.offer = null;
  return true;
};

/** 防御塔只出现在己方半场：玩家行 9-15，AI 行 0-6；中部隔离带不生成 */
export const canSpawnTurret = (side: Side, row: number): boolean => (side === 'player' ? row >= 9 : row <= 6);

/** 按到己方主城的切比雪夫距离分近场/中场/前线，抽一个标记种类 */
const rollOfferKind = (state: SiegeMatch, side: Side, cell: SiegeCell): OfferKind => {
  const town = SIEGE_TOWNS[side];
  const distance = hexDistance({ col: cell.col, row: cell.row }, town);
  const band = distance <= 3 ? 'near' : distance <= 6 ? 'mid' : 'frontline';
  const weights: Record<OfferKind, number> = { ...OFFER_WEIGHTS[band] };

  if (state.timeMs <= SIEGE_ECONOMY.EARLY_MINE_BOOST_MS) {
    weights.goldMine *= SIEGE_ECONOMY.EARLY_MINE_WEIGHT_MULTIPLIER;
  }
  if (!canSpawnTurret(side, cell.row)) weights.turret = 0;

  return pickWeighted(state, weights) ?? 'question';
};

/** 为某方的全部建筑扫描相邻空格，补上未翻开的标记。可重复调用，不会覆盖已有标记 */
export const refreshOffers = (state: SiegeMatch, side: Side): void => {
  if (state.status !== 'playing') return;

  /* 先剪掉不再与任何己方建筑相邻的孤儿标记：建筑被拆后，旧标记不能继续可翻 */
  for (const cell of state.cells) {
    if (!cell.offer || cell.offer.side !== side || cell.buildingId) continue;
    const stillAdjacent = hexNeighbors(cell).some((neighbor) => {
      const adjacent = state.cells[cellIndex(neighbor)];
      const building = adjacent?.buildingId ? state.buildings[adjacent.buildingId] : undefined;
      return building?.side === side;
    });
    if (!stillAdjacent) cell.offer = null;
  }

  for (const building of Object.values(state.buildings)) {
    if (building.side !== side) continue;

    for (const neighbor of hexNeighbors({ col: building.col, row: building.row })) {
      const cell = state.cells[cellIndex(neighbor)];
      if (!cell || cell.owner === OTHER_SIDE[side]) continue;
      if (cell.terrain !== 'plain' || cell.buildingId || cell.offer || cell.revealed || cell.reserved)
        continue;

      const kind = rollOfferKind(state, side, cell);
      cell.offer = { kind, price: OFFER_SPECS[kind].price, side };
    }
  }
};

/** 创建一座建筑并把格子的归属与引用同步好。town 也走这里 */
const addBuilding = (
  state: SiegeMatch,
  side: Side,
  coord: HexCoord,
  kind: BuildingKind,
  tier: number,
  cost: number,
  grade = 0
): SiegeBuilding => {
  const spec = BUILDING_SPECS[kind];
  const level = 1;
  const hp = kind === 'barracks' ? getBarracksHp(grade) : spec.hp;
  const spawnIntervalMs = kind === 'barracks' ? getBarracksSpawnInterval(level) : 0;
  const cell = state.cells[cellIndex(coord)];

  const building: SiegeBuilding = {
    id: `b${state.nextEntityId++}`,
    kind,
    side,
    col: coord.col,
    row: coord.row,
    hp,
    maxHp: hp,
    attack: spec.attack,
    range: spec.range,
    attackIntervalMs: spec.attackIntervalMs,
    attackTimerMs: 0,
    cost,
    level,
    grade,
    tier,
    spawnIntervalMs,
    spawnTimerMs: spawnIntervalMs * SIEGE_COMBAT.FIRST_SPAWN_FACTOR,
    goldTimerMs: 0,
  };

  state.buildings[building.id] = building;
  cell.buildingId = building.id;
  cell.offer = null;
  setOwner(state, cell, side);
  return building;
};

/** 兵营档位：低 1 / 中 2 / 高 3 / 顶 4 */
const OFFER_GRADE: Record<OfferKind, number> = {
  barracksLow: 1,
  barracksMid: 2,
  barracksHigh: 3,
  barracksTop: 4,
  question: 0,
  goldMine: 0,
  turret: 0,
};

/** 把标记开奖成建筑。问号格可能开出空地；连续两格空后第三张问号必出建筑 */
const resolveOffer = (
  state: SiegeMatch,
  kind: OfferKind,
  side: Side
): { outcome: OfferOutcome; tier: number | null } => {
  if (kind === 'question' && state.emptyStreak[side] >= 2) {
    const pity = pickWeighted(state, { common: 0.05, rare: 0.1, epic: 0.15, legendary: 0.05 });
    const tiers = RARITY_TIERS[pity ?? 'common'];
    return {
      outcome: 'barracks',
      tier: tiers[Math.min(tiers.length - 1, Math.floor(nextRandom(state) * tiers.length))],
    };
  }

  const spec = OFFER_SPECS[kind];
  const outcomeKey = pickWeighted<OfferOutcomeKey>(state, spec.outcomes);

  if (!outcomeKey || outcomeKey === 'empty') {
    return { outcome: 'empty', tier: null };
  }
  if (outcomeKey === 'goldMine') return { outcome: 'goldMine', tier: null };
  if (outcomeKey === 'turret') return { outcome: 'turret', tier: null };

  const tiers = RARITY_TIERS[outcomeKey];
  const index = Math.min(tiers.length - 1, Math.floor(nextRandom(state) * tiers.length));
  return { outcome: 'barracks', tier: tiers[index] };
};

/** 某格是否与己方任一建筑相邻（8 邻，含斜向） */
const hasOwnBuildingNeighbor = (state: SiegeMatch, side: Side, coord: HexCoord): boolean =>
  hexNeighbors(coord).some((neighbor) => {
    const cell = state.cells[cellIndex(neighbor)];
    const building = cell?.buildingId ? state.buildings[cell.buildingId] : undefined;
    return building?.side === side;
  });

/** 翻格购买。校验顺序即 UI 反馈优先级：没有标记 → 敌方领土 → 未接己方建筑 → 已有建筑 → 金币不足 */
export const purchaseOffer = (state: SiegeMatch, side: Side, cellIdx: number): PurchaseResult => {
  if (state.status !== 'playing') return { ok: false, reason: 'finished' };

  const cell = state.cells[cellIdx];
  if (!cell?.offer) return { ok: false, reason: 'no-offer' };
  if (cell.owner === OTHER_SIDE[side]) return { ok: false, reason: 'not-owned' };
  if (cell.terrain !== 'plain') return { ok: false, reason: 'not-owned' };
  if (!hasOwnBuildingNeighbor(state, side, { col: cell.col, row: cell.row })) {
    return { ok: false, reason: 'not-owned' };
  }
  if (cell.buildingId) return { ok: false, reason: 'occupied' };

  const offer = cell.offer;
  if (state.gold[side] < offer.price) return { ok: false, reason: 'insufficient-gold' };

  state.gold[side] -= offer.price;
  const { outcome, tier } = resolveOffer(state, offer.kind, side);
  cell.offer = null;
  state.emptyStreak[side] = outcome === 'empty' ? state.emptyStreak[side] + 1 : 0;
  cell.revealed = true;
  setOwner(state, cell, side);

  let buildingId: string | undefined;
  if (outcome === 'goldMine') {
    buildingId = addBuilding(state, side, { col: cell.col, row: cell.row }, 'goldMine', 1, offer.price).id;
  } else if (outcome === 'turret') {
    buildingId = addBuilding(state, side, { col: cell.col, row: cell.row }, 'turret', 1, offer.price).id;
  } else if (outcome === 'barracks' && tier !== null) {
    buildingId = addBuilding(
      state,
      side,
      { col: cell.col, row: cell.row },
      'barracks',
      tier,
      offer.price,
      OFFER_GRADE[offer.kind]
    ).id;
  }

  state.events.push({
    type: 'purchase',
    side,
    cellIndex: cellIdx,
    outcome,
    tier,
    price: offer.price,
  });
  refreshOffers(state, side);

  return { ok: true, outcome, tier, buildingId };
};

/** 拆除建筑，返还 30%。城镇不可拆。返回是否成功 */
export const demolishBuilding = (state: SiegeMatch, side: Side, buildingId: string): boolean => {
  if (state.status !== 'playing') return false;

  const building = state.buildings[buildingId];
  if (!building || building.side !== side || building.kind === 'town') return false;

  const cell = state.cells[cellIndex(building)];
  const refund = Math.floor(building.cost * SIEGE_ECONOMY.DEMOLISH_REFUND_RATE);
  addGold(state, side, refund);
  cell.buildingId = null;
  delete state.buildings[buildingId];
  state.events.push({
    type: 'demolish',
    side,
    buildingId,
    refund,
    cellIndex: cellIndex(building),
  });
  refreshOffers(state, side);
  return true;
};

/* ───────────────────────── 单位与战斗 ───────────────────────── */

const unitAt = (unit: SiegeUnit): HexCoord => ({ col: unit.col, row: unit.row });

const nearestEnemyUnit = (
  state: SiegeMatch,
  side: Side,
  coord: HexCoord,
  maxRange: number
): { unit: SiegeUnit; distance: number } | null => {
  let best: { unit: SiegeUnit; distance: number } | null = null;

  for (const unit of Object.values(state.units)) {
    if (unit.side === side) continue;
    const distance = hexDistance(coord, unitAt(unit));
    if (distance > maxRange) continue;
    if (!best || distance < best.distance) best = { unit, distance };
  }

  return best;
};

/** 防御建筑索敌：射程内血量绝对值最低的敌方单位；同血量取更近的 */
const lowestHpEnemyUnitInRange = (
  state: SiegeMatch,
  side: Side,
  coord: HexCoord,
  maxRange: number
): SiegeUnit | null => {
  let best: { unit: SiegeUnit; hp: number; distance: number } | null = null;

  for (const unit of Object.values(state.units)) {
    if (unit.side === side) continue;
    const distance = hexDistance(coord, unitAt(unit));
    if (distance > maxRange) continue;
    if (!best || unit.hp < best.hp || (unit.hp === best.hp && distance < best.distance)) {
      best = { unit, hp: unit.hp, distance };
    }
  }

  return best?.unit ?? null;
};

const nearestEnemyBuildingInRange = (
  state: SiegeMatch,
  side: Side,
  coord: HexCoord,
  range: number
): SiegeBuilding | null => {
  let best: { building: SiegeBuilding; distance: number } | null = null;

  for (const building of Object.values(state.buildings)) {
    if (building.side === side) continue;
    const distance = hexDistance(coord, { col: building.col, row: building.row });
    if (distance > range) continue;
    if (!best || distance < best.distance) best = { building, distance };
  }

  return best?.building ?? null;
};

const damageUnit = (state: SiegeMatch, target: SiegeUnit, amount: number, events: SiegeEvent[]): void => {
  target.hp -= amount;
  events.push({
    type: 'unitDamaged',
    side: target.side,
    unitId: target.id,
    amount,
    cellIndex: cellIndex(unitAt(target)),
  });

  if (target.hp <= 0) {
    if (target.tier === 7 && !target.revived) {
      target.revived = true;
      target.hp = target.maxHp * SIEGE_COMBAT.ANGEL_REVIVE_RATIO;
      events.push({
        type: 'unitRevived',
        side: target.side,
        unitId: target.id,
        cellIndex: cellIndex(unitAt(target)),
      });
      return;
    }

    delete state.units[target.id];
    events.push({
      type: 'unitDied',
      side: target.side,
      unitId: target.id,
      cellIndex: cellIndex(unitAt(target)),
    });
  }
};

const finishMatch = (state: SiegeMatch, result: SiegeResult): void => {
  if (state.status === 'finished') return;
  state.status = 'finished';
  state.result = result;
  state.events.push({ type: 'end', result });
};

const damageBuilding = (
  state: SiegeMatch,
  target: SiegeBuilding,
  amount: number,
  events: SiegeEvent[]
): void => {
  target.hp -= amount;
  events.push({
    type: 'buildingDamaged',
    side: target.side,
    buildingId: target.id,
    amount,
    cellIndex: cellIndex({ col: target.col, row: target.row }),
  });

  if (target.hp > 0) return;

  const cell = state.cells[cellIndex({ col: target.col, row: target.row })];
  cell.buildingId = null;
  delete state.buildings[target.id];
  events.push({
    type: 'buildingDestroyed',
    side: target.side,
    buildingId: target.id,
    buildingKind: target.kind,
    cellIndex: cellIndex({ col: target.col, row: target.row }),
  });
  refreshOffers(state, target.side);

  if (target.kind === 'town') {
    const winner = OTHER_SIDE[target.side];
    finishMatch(state, {
      winner,
      reason: 'town',
      territory: { ...state.territory },
      buildingHp: totalBuildingHp(state),
    });
  }
};

const totalBuildingHp = (state: SiegeMatch): Record<Side, number> => {
  const totals: Record<Side, number> = { player: 0, enemy: 0 };
  for (const building of Object.values(state.buildings)) {
    totals[building.side] += Math.max(0, building.hp);
  }
  return totals;
};

const decideByTerritory = (state: SiegeMatch): SiegeResult => {
  const territory = { ...state.territory };
  if (territory.player !== territory.enemy) {
    return {
      winner: territory.player > territory.enemy ? 'player' : 'enemy',
      reason: 'territory',
      territory,
      buildingHp: totalBuildingHp(state),
    };
  }

  const hp = totalBuildingHp(state);
  if (hp.player !== hp.enemy) {
    return {
      winner: hp.player > hp.enemy ? 'player' : 'enemy',
      reason: 'hp',
      territory,
      buildingHp: hp,
    };
  }

  return { winner: 'draw', reason: 'draw', territory, buildingHp: hp };
};

const spawnUnit = (state: SiegeMatch, building: SiegeBuilding, events: SiegeEvent[]): void => {
  const spec = getUnitSpec(building.tier);
  const unit: SiegeUnit = {
    id: `u${state.nextEntityId++}`,
    side: building.side,
    tier: spec.tier,
    name: spec.name,
    hp: spec.hp,
    maxHp: spec.hp,
    attack: spec.attack,
    attackIntervalMs: spec.attackIntervalMs,
    attackTimerMs: 0,
    speed: spec.speed,
    range: spec.range,
    flying: spec.flying,
    hasCharged: false,
    revived: false,
    lastHealAtMs: 0,
    col: building.col,
    row: building.row,
    fromCol: building.col,
    fromRow: building.row,
    toCol: building.col,
    toRow: building.row,
    moveProgress: 0,
    moving: false,
    path: [],
  };
  state.units[unit.id] = unit;
  events.push({
    type: 'spawn',
    side: building.side,
    unitId: unit.id,
    buildingId: building.id,
    cellIndex: cellIndex({ col: building.col, row: building.row }),
  });
};

/** 单位进入一格：染成己方领土。敌方建筑格不染色（也无法进入） */
const claimCell = (state: SiegeMatch, side: Side, coord: HexCoord, events: SiegeEvent[]): void => {
  const cell = state.cells[cellIndex(coord)];
  if (!cell || cell.terrain === 'water') return;
  if (cell.buildingId) {
    const building = state.buildings[cell.buildingId];
    if (!building || building.side !== side) return;
  }
  if (!setOwner(state, cell, side)) return;

  events.push({ type: 'territory', side, cellIndex: cellIndex(coord) });
  refreshOffers(state, side);
};

const startMove = (unit: SiegeUnit, next: HexCoord): void => {
  unit.fromCol = unit.col;
  unit.fromRow = unit.row;
  unit.toCol = next.col;
  unit.toRow = next.row;
  unit.moving = true;
  unit.moveProgress = 0;
};

const cancelMove = (unit: SiegeUnit): void => {
  unit.moving = false;
  unit.moveProgress = 0;
  unit.path = [];
};

/**
 * 单次单位伤害 = 攻击力 × 修正系数。v1.0 没有护甲、克制、暴击、闪避；
 * 唯一的通用修正是骑兵首次接敌首击 ×1.5。
 */
export const resolveUnitDamage = (attacker: Pick<SiegeUnit, 'attack'>, isCharge: boolean): number =>
  attacker.attack * (isCharge ? SIEGE_COMBAT.CAVALRY_CHARGE_MULTIPLIER : 1);

/** 单位对建筑不做额外增减伤，保证拆建筑时间可预测 */
export const resolveBuildingDamage = (attacker: Pick<SiegeUnit, 'attack'>): number => attacker.attack;

/** 单个单位的决策：优先打射程内敌军 → 推进 → 遇敌索敌 → 否则推建筑 */
const updateUnit = (state: SiegeMatch, unit: SiegeUnit, dtMs: number, events: SiegeEvent[]): void => {
  const coord = unitAt(unit);
  unit.attackTimerMs += dtMs;

  const attackableUnit = nearestEnemyUnit(state, unit.side, coord, unit.range);
  const attackableBuilding = nearestEnemyBuildingInRange(state, unit.side, coord, unit.range);

  if (attackableBuilding && !attackableUnit) {
    if (unit.moving) cancelMove(unit);
    if (unit.attackTimerMs + TIMER_EPSILON >= unit.attackIntervalMs) {
      unit.attackTimerMs = 0;
      damageBuilding(state, attackableBuilding, resolveBuildingDamage(unit), events);
    }
    return;
  }

  if (attackableUnit) {
    if (unit.moving) cancelMove(unit);
    if (unit.attackTimerMs + TIMER_EPSILON >= unit.attackIntervalMs) {
      unit.attackTimerMs = 0;
      const target = attackableUnit.unit;
      const isCharge = unit.tier === 6 && !unit.hasCharged;
      if (isCharge) unit.hasCharged = true;
      damageUnit(state, target, resolveUnitDamage(unit, isCharge), events);
    }
    return;
  }

  if (unit.moving) {
    const speedMultiplier =
      state.artifacts[unit.side].hornUntilMs > state.timeMs ? SIEGE_ARTIFACT.HORN_SPEED_MULTIPLIER : 1;
    unit.moveProgress = Math.min(1, unit.moveProgress + (unit.speed * speedMultiplier * dtMs) / 1000);
    if (unit.moveProgress >= 1) {
      unit.col = unit.toCol;
      unit.row = unit.toRow;
      unit.fromCol = unit.col;
      unit.fromRow = unit.row;
      unit.moveProgress = 0;
      unit.moving = false;
      claimCell(state, unit.side, { col: unit.col, row: unit.row }, events);
    }
    return;
  }

  if (unit.path.length === 0) {
    const plan = findApproachToNearestEnemyBuilding(state, unit.side, coord);
    unit.path = plan?.path ?? [];
  }

  const next = unit.path.shift();
  if (next) startMove(unit, next);
};

/** 推进一个逻辑帧。调用方以固定 SIEGE_TICK_MS 驱动 */
export const stepMatch = (state: SiegeMatch, dtMs: number): void => {
  if (state.status !== 'playing') return;

  const events = state.events;
  state.timeMs = Math.min(state.durationMs, state.timeMs + dtMs);

  /* 经济：城镇被动产金 */
  for (const side of ['player', 'enemy'] as const) {
    const townAlive = Object.values(state.buildings).some(
      (building) => building.side === side && building.kind === 'town'
    );
    if (townAlive) addGold(state, side, (SIEGE_ECONOMY.TOWN_GOLD_PER_SECOND * dtMs) / 1000);
  }

  /* 金矿：每 5 秒 +8 */
  for (const building of Object.values(state.buildings)) {
    if (building.kind !== 'goldMine') continue;
    building.goldTimerMs += dtMs;
    while (building.goldTimerMs + TIMER_EPSILON >= SIEGE_ECONOMY.MINE_GOLD_INTERVAL_MS) {
      building.goldTimerMs = Math.max(0, building.goldTimerMs - SIEGE_ECONOMY.MINE_GOLD_INTERVAL_MS);
      const amount =
        SIEGE_ECONOMY.MINE_GOLD_AMOUNT + Math.max(0, building.level - 1) * SIEGE_ECONOMY.MINE_GOLD_PER_LEVEL;
      addGold(state, building.side, amount);
      events.push({
        type: 'gold',
        side: building.side,
        amount,
        buildingId: building.id,
        cellIndex: cellIndex({ col: building.col, row: building.row }),
      });
    }
  }

  /* 建筑攻击：城镇与箭塔只打单位，不打建筑 */
  for (const building of Object.values(state.buildings)) {
    if (building.attack <= 0 || building.attackIntervalMs <= 0) continue;
    if (building.attackTimerMs + TIMER_EPSILON < building.attackIntervalMs) {
      building.attackTimerMs += dtMs;
      if (building.attackTimerMs + TIMER_EPSILON < building.attackIntervalMs) continue;
    }

    const target = lowestHpEnemyUnitInRange(
      state,
      building.side,
      { col: building.col, row: building.row },
      building.range
    );
    if (target) {
      building.attackTimerMs = 0;
      damageUnit(state, target, building.attack, events);
    } else {
      building.attackTimerMs = building.attackIntervalMs;
    }
  }

  /* 兵营产兵；同屏上限按方计算 */
  const unitCounts: Record<Side, number> = { player: 0, enemy: 0 };
  for (const unit of Object.values(state.units)) unitCounts[unit.side] += 1;

  for (const building of Object.values(state.buildings)) {
    if (building.kind !== 'barracks' || building.spawnIntervalMs <= 0) continue;
    if (unitCounts[building.side] >= SIEGE_ECONOMY.MAX_UNITS_PER_SIDE) continue;

    building.spawnTimerMs += dtMs;
    if (building.spawnTimerMs + TIMER_EPSILON >= building.spawnIntervalMs) {
      building.spawnTimerMs = 0;
      spawnUnit(state, building, events);
      unitCounts[building.side] += 1;
    }
  }

  /* 单位行动。用 id 快照避免遍历中删除 */
  for (const unitId of Object.keys(state.units)) {
    const unit = state.units[unitId];
    if (!unit) continue;
    updateUnit(state, unit, dtMs, events);
  }

  /* 僧侣治疗：每单位每秒最多被一名僧侣治疗一次，多僧侣不叠加 */
  for (const unit of Object.values(state.units)) {
    if (unit.hp >= unit.maxHp) continue;
    if (state.timeMs - unit.lastHealAtMs < SIEGE_COMBAT.MONK_HEAL_INTERVAL_MS) continue;
    const hasMonkNearby = Object.values(state.units).some(
      (ally) =>
        ally.side === unit.side &&
        ally.tier === 5 &&
        hexDistance(unitAt(ally), unitAt(unit)) <= SIEGE_COMBAT.MONK_HEAL_RADIUS
    );
    if (!hasMonkNearby) continue;
    unit.hp = Math.min(unit.maxHp, unit.hp + unit.maxHp * SIEGE_COMBAT.MONK_HEAL_RATIO);
    unit.lastHealAtMs = state.timeMs;
  }

  /* 时间到：先比领地，再比建筑总血量，最后平局 */
  if (state.timeMs >= state.durationMs && state.status === 'playing') {
    finishMatch(state, decideByTerritory(state));
  }
};

/** 创建一局。所有随机性经 seed 确定，双方城镇与开局 6 个标记在这里落地 */
export const createMatch = (seed = 1): SiegeMatch => {
  const matchSeed = seed >>> 0 || 1;
  const state: SiegeMatch = {
    seed: matchSeed,
    rngState: matchSeed,
    timeMs: 0,
    durationMs: SIEGE_MATCH_DURATION_MS,
    status: 'playing',
    gold: { player: SIEGE_ECONOMY.START_GOLD, enemy: SIEGE_ECONOMY.START_GOLD },
    cells: makeCells(matchSeed),
    buildings: {},
    units: {},
    nextEntityId: 1,
    territory: { player: 0, enemy: 0 },
    artifacts: {
      player: { hornUsed: false, hornUntilMs: 0 },
      enemy: { hornUsed: false, hornUntilMs: 0 },
    },
    emptyStreak: { player: 0, enemy: 0 },
    result: null,
    events: [],
  };

  for (const side of ['player', 'enemy'] as const) {
    const townCoord = SIEGE_TOWNS[side];
    addBuilding(state, side, townCoord, 'town', 1, 0);

    /* 开局只有主城 + 正前方 1 格领土；正前方格保留、不刷标识 */
    const front = SIEGE_FRONTS[side];
    const frontCell = state.cells[cellIndex(front)];
    if (frontCell) {
      frontCell.reserved = true;
      setOwner(state, frontCell, side);
    }

    /* 主城正后方也保留，保证 8 邻中恰好 6 格可刷标识 */
    const back = SIEGE_BACKS[side];
    const backCell = state.cells[cellIndex(back)];
    if (backCell) backCell.reserved = true;
  }

  refreshOffers(state, 'player');
  refreshOffers(state, 'enemy');
  return state;
};

/** 决策抖动。不消耗对局 RNG，避免 AI 思考改变后续开奖序列 */
const decisionNoise = (state: SiegeMatch, cellIdx: number): number => {
  const value = Math.sin(state.seed * 12.9898 + cellIdx * 78.233 + Math.floor(state.timeMs / 1000) * 37.719);
  return value * 43758.5453 - Math.floor(value * 43758.5453);
};

/** AI 决策。纯函数，不直接改 state；由调用方拿到结果后走 purchaseOffer */
export const chooseAiPurchase = (state: SiegeMatch, side: Side): AiDecision | null => {
  if (state.status !== 'playing') return null;
  if (state.timeMs < SIEGE_AI.OPENING_MS) return null;

  const earlyPhase = state.timeMs < SIEGE_AI.EARLY_PHASE_MS;
  const remainingMs = state.durationMs - state.timeMs;
  const isBehind = state.territory[side] <= state.territory[OTHER_SIDE[side]];
  const candidates: { cell: SiegeCell; score: number }[] = [];
  const goldMines = Object.values(state.buildings).filter(
    (building) => building.side === side && building.kind === 'goldMine'
  ).length;
  const barracks = Object.values(state.buildings).filter(
    (building) => building.side === side && building.kind === 'barracks'
  ).length;
  const turrets = Object.values(state.buildings).filter(
    (building) => building.side === side && building.kind === 'turret'
  ).length;
  const town = Object.values(state.buildings).find(
    (building) => building.side === side && building.kind === 'town'
  );
  const threatNearTown =
    !!town &&
    Object.values(state.units).some(
      (unit) =>
        unit.side !== side &&
        hexDistance({ col: town.col, row: town.row }, unitAt(unit)) <= SIEGE_AI.TURRET_THREAT_RADIUS
    );

  for (const cell of state.cells) {
    if (!cell.offer || cell.offer.side !== side || cell.owner === OTHER_SIDE[side] || cell.buildingId)
      continue;
    if (earlyPhase && barracks >= 1 && cell.offer.kind.startsWith('barracks')) continue;
    const price = cell.offer.price;
    if (state.gold[side] < price) continue;

    let score = 0;
    switch (cell.offer.kind) {
      case 'goldMine':
        score = goldMines < SIEGE_AI.MINE_TARGET ? 100 : 35;
        break;
      case 'barracksLow':
        score = barracks < SIEGE_AI.BARRACKS_TARGET ? 70 : 42;
        break;
      case 'barracksMid':
        score = barracks < SIEGE_AI.BARRACKS_TARGET ? 82 : 52;
        break;
      case 'barracksHigh':
        score = barracks < SIEGE_AI.BARRACKS_TARGET ? 105 : 70;
        break;
      case 'barracksTop':
        score = barracks < SIEGE_AI.BARRACKS_TARGET ? 120 : 90;
        break;
      case 'turret':
        score = threatNearTown ? 88 : turrets < 2 ? 48 : 24;
        break;
      case 'question':
        score = state.timeMs > SIEGE_PHASES.REACT_MS && isBehind ? 78 : 20;
        break;
    }

    /* 最后 30 秒：落后就切目标为占地，优先便宜的出兵点；领先则补防守 */
    if (remainingMs <= 30_000) {
      if (isBehind) {
        if (cell.offer.kind === 'barracksLow') score += 40;
        if (cell.offer.kind === 'barracksHigh' || cell.offer.kind === 'barracksTop') score -= 30;
        if (cell.offer.kind === 'question') score -= 25;
      } else if (cell.offer.kind === 'turret') {
        score += 22;
      }
    }

    score += decisionNoise(state, cellIndex(cell)) * 8;
    candidates.push({ cell, score });
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  const chosen = candidates[0].cell;
  return { cellIndex: cellIndex(chosen), offerKind: chosen.offer!.kind };
};

/** 使用冲锋号角。每方每局只能成功一次；返回是否真的触发 */
export const useArtifact = (state: SiegeMatch, side: Side): boolean => {
  if (state.status !== 'playing') return false;
  const artifact = state.artifacts[side];
  if (artifact.hornUsed) return false;

  artifact.hornUsed = true;
  artifact.hornUntilMs = state.timeMs + SIEGE_ARTIFACT.HORN_DURATION_MS;
  state.events.push({
    type: 'artifact',
    side,
    artifact: 'horn',
    durationMs: SIEGE_ARTIFACT.HORN_DURATION_MS,
  });
  return true;
};

/** AI 的号角时机：兵力已经交汇（>=5）或最后 30 秒，只触发一次 */
const shouldAiUseHorn = (state: SiegeMatch, side: Side): boolean => {
  if (state.status !== 'playing' || state.artifacts[side].hornUsed) return false;
  const ownUnits = Object.values(state.units).filter((unit) => unit.side === side).length;
  return ownUnits >= 5 || state.timeMs >= state.durationMs - 30_000;
};

/** 便捷入口：AI 决策 + 购买一步完成，供场景每 900ms 调用 */
export const runAiTurn = (state: SiegeMatch, side: Side): PurchaseResult | null => {
  if (shouldAiUseHorn(state, side)) useArtifact(state, side);
  const decision = chooseAiPurchase(state, side);
  if (!decision) return null;
  return purchaseOffer(state, side, decision.cellIndex);
};

/** 把模拟事件取走并清空，渲染层每帧调用一次 */
export const drainEvents = (state: SiegeMatch): SiegeEvent[] => {
  const events = state.events;
  state.events = [];
  return events;
};

/** 通过建筑 id 找到格子下标；UI 选中建筑时用 */
export const buildingCellIndex = (building: SiegeBuilding): number =>
  cellIndex({ col: building.col, row: building.row });

/** 把格子下标还原成坐标，渲染层常用 */
export const cellCoord = (cellIdx: number): HexCoord => indexToCoord(cellIdx);
