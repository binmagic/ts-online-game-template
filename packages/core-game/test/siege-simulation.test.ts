import { describe, expect, it } from 'vitest';
import {
  OFFER_SPECS,
  SIEGE_AI,
  SIEGE_ARTIFACT,
  SIEGE_ECONOMY,
  SIEGE_FRONTS,
  SIEGE_MAP,
  SIEGE_TICK_MS,
  SIEGE_TOWNS,
  canSpawnTurret,
  cellIndex,
  chooseAiPurchase,
  createMatch,
  demolishBuilding,
  hexNeighbors,
  purchaseOffer,
  refreshOffers,
  resolveBuildingDamage,
  resolveUnitDamage,
  runAiTurn,
  stepMatch,
  useArtifact,
  type SiegeMatch,
  type SiegeUnit,
} from '../src/siege';

const stepFor = (match: SiegeMatch, durationMs: number): void => {
  const steps = Math.ceil(durationMs / SIEGE_TICK_MS);
  for (let i = 0; i < steps; i++) stepMatch(match, SIEGE_TICK_MS);
};

/** 找一个主城周围、非保留、可翻的空格（中立或己方） */
const emptyCellNearTown = (match: SiegeMatch) => {
  const town = SIEGE_TOWNS.player;
  for (const neighbor of hexNeighbors(town)) {
    const cell = match.cells[cellIndex(neighbor)];
    if (!cell) continue;
    if (cell.terrain !== 'plain' || cell.buildingId || cell.reserved) continue;
    if (cell.owner === 'enemy') continue;
    return cell;
  }
  throw new Error('no flippable cell near town');
};

const makeUnit = (
  side: 'player' | 'enemy',
  col: number,
  row: number,
  overrides: Partial<SiegeUnit> = {}
): SiegeUnit => ({
  id: `test_${side}_${col}_${row}_${Math.random().toString(16).slice(2)}`,
  side,
  tier: 7,
  name: '测试兵',
  hp: 9999,
  maxHp: 9999,
  attack: 9999,
  attackIntervalMs: 1,
  attackTimerMs: 0,
  speed: 0,
  range: 1,
  flying: false,
  hasCharged: false,
  revived: false,
  lastHealAtMs: 0,
  col,
  row,
  fromCol: col,
  fromRow: row,
  toCol: col,
  toRow: row,
  moveProgress: 0,
  moving: false,
  path: [],
  ...overrides,
});

describe('siege simulation v1.0', () => {
  it('builds a 9x16 board with 12 water, 6 obstacles and two-cell openings', () => {
    const match = createMatch(42);
    expect(match.cells).toHaveLength(SIEGE_MAP.COLS * SIEGE_MAP.ROWS);
    expect(match.cells.filter((cell) => cell.terrain === 'water')).toHaveLength(12);
    expect(match.cells.filter((cell) => cell.terrain === 'obstacle')).toHaveLength(6);
    expect(match.gold).toEqual({ player: SIEGE_ECONOMY.START_GOLD, enemy: SIEGE_ECONOMY.START_GOLD });
    expect(match.territory).toEqual({ player: 2, enemy: 2 });

    for (const side of ['player', 'enemy'] as const) {
      const front = match.cells[cellIndex(SIEGE_FRONTS[side])];
      expect(front.owner).toBe(side);
      expect(front.reserved).toBe(true);
      expect(front.offer).toBeNull();
    }
  });

  it('seeds six neutral offers around each town and none on the reserved front', () => {
    const match = createMatch(42);
    for (const side of ['player', 'enemy'] as const) {
      const town = SIEGE_TOWNS[side];
      const neighbors = hexNeighbors(town)
        .map((coord) => match.cells[cellIndex(coord)])
        .filter((cell) => cell.terrain === 'plain' && !cell.buildingId && !cell.reserved);
      expect(neighbors).toHaveLength(6);
      expect(neighbors.every((cell) => cell.offer !== null)).toBe(true);
      expect(neighbors.every((cell) => cell.owner === null)).toBe(true);
    }
  });

  it('flips a neutral adjacent cell, claims it and deducts gold', () => {
    const match = createMatch(42);
    const cell = emptyCellNearTown(match);
    cell.offer = { kind: 'goldMine', price: 50, side: 'player' };

    const result = purchaseOffer(match, 'player', cellIndex(cell));

    expect(result.ok).toBe(true);
    expect(result.outcome).toBe('goldMine');
    expect(match.gold.player).toBe(10);
    expect(cell.owner).toBe('player');
    expect(cell.revealed).toBe(true);
    expect(match.buildings[cell.buildingId!]?.kind).toBe('goldMine');
  });

  it('rejects enemy territory and insufficient gold', () => {
    const match = createMatch(42);
    const enemyFront = match.cells[cellIndex(SIEGE_FRONTS.enemy)];
    enemyFront.offer = { kind: 'goldMine', price: 50, side: 'enemy' };
    expect(purchaseOffer(match, 'player', cellIndex(enemyFront)).reason).toBe('not-owned');

    const ownCell = emptyCellNearTown(match);
    ownCell.offer = { kind: 'barracksTop', price: 250, side: 'player' };
    match.gold.player = 10;
    expect(purchaseOffer(match, 'player', cellIndex(ownCell)).reason).toBe('insufficient-gold');
  });

  it('produces 8 gold per five seconds at level 1, 10 at level 2, and caps at 999', () => {
    const match = createMatch(42);
    const cell = emptyCellNearTown(match);
    cell.offer = { kind: 'goldMine', price: 50, side: 'player' };
    match.gold.player = 50;
    const purchase = purchaseOffer(match, 'player', cellIndex(cell));
    const mine = match.buildings[purchase.buildingId!];
    match.gold.player = 0;

    stepFor(match, 5000);
    expect(match.gold.player).toBeCloseTo(13, 1);

    mine.level = 2;
    match.gold.player = 0;
    stepFor(match, 5000);
    expect(match.gold.player).toBeCloseTo(15, 1);

    match.gold.player = 998;
    stepFor(match, 5000);
    expect(match.gold.player).toBe(SIEGE_ECONOMY.GOLD_CAP);
  });

  it('uses barracks grade for hp and card level for spawn interval', () => {
    const match = createMatch(42);
    const cell = emptyCellNearTown(match);
    cell.offer = { kind: 'barracksLow', price: 25, side: 'player' };
    match.gold.player = 25;
    const purchase = purchaseOffer(match, 'player', cellIndex(cell));
    const barracks = match.buildings[purchase.buildingId!];

    expect(barracks.grade).toBe(1);
    expect(barracks.hp).toBe(420);
    expect(barracks.spawnIntervalMs).toBe(14_000);
  });

  it('spawns a unit from a barracks and the unit paints new territory', () => {
    const match = createMatch(42);
    const cell = emptyCellNearTown(match);
    cell.offer = { kind: 'barracksHigh', price: 100, side: 'player' };
    match.gold.player = 300;
    const purchase = purchaseOffer(match, 'player', cellIndex(cell));
    expect(purchase.ok).toBe(true);

    const before = match.territory.player;
    stepFor(match, 10_000);

    const playerUnits = Object.values(match.units).filter((unit) => unit.side === 'player');
    expect(playerUnits.length).toBeGreaterThan(0);
    expect(match.territory.player).toBeGreaterThan(before);
  });

  it('forces a building after two consecutive empty question flips', () => {
    const match = createMatch(42);
    const cell = emptyCellNearTown(match);
    cell.offer = { kind: 'question', price: 25, side: 'player' };
    match.gold.player = 25;
    match.emptyStreak.player = 2;

    const result = purchaseOffer(match, 'player', cellIndex(cell));

    expect(result.ok).toBe(true);
    expect(result.outcome).toBe('barracks');
    expect(result.tier).toBeGreaterThanOrEqual(1);
    expect(match.emptyStreak.player).toBe(0);
  });

  it('demolishes a non-town building and refunds 30%', () => {
    const match = createMatch(42);
    const cell = emptyCellNearTown(match);
    cell.offer = { kind: 'goldMine', price: 50, side: 'player' };
    match.gold.player = 50;
    const purchase = purchaseOffer(match, 'player', cellIndex(cell));
    match.gold.player = 0;

    const ok = demolishBuilding(match, 'player', purchase.buildingId!);

    expect(ok).toBe(true);
    expect(match.gold.player).toBe(15);
    expect(cell.buildingId).toBeNull();
  });

  it('ends the match when a town is destroyed', () => {
    const match = createMatch(42);
    const enemyTown = Object.values(match.buildings).find(
      (building) => building.kind === 'town' && building.side === 'enemy'
    )!;
    enemyTown.hp = 1;

    const approach = hexNeighbors({ col: enemyTown.col, row: enemyTown.row })[0];
    match.units.test = makeUnit('player', approach.col, approach.row, {
      attack: 9999,
      attackIntervalMs: 1,
    });

    stepFor(match, 100);

    expect(match.status).toBe('finished');
    expect(match.result?.winner).toBe('player');
    expect(match.result?.reason).toBe('town');
  });

  it('decides the winner by territory when time expires', () => {
    const match = createMatch(42);
    match.timeMs = match.durationMs - 10;
    match.territory.player += 3;

    stepFor(match, 50);

    expect(match.status).toBe('finished');
    expect(match.result?.winner).toBe('player');
    expect(['territory', 'hp', 'draw']).toContain(match.result?.reason);
  });

  it('lets the AI buy a neutral offer after the opening window', () => {
    const match = createMatch(42);
    match.timeMs = SIEGE_AI.OPENING_MS;
    const decision = chooseAiPurchase(match, 'enemy');

    expect(decision).not.toBeNull();
    if (!decision) return;
    const cell = match.cells[decision.cellIndex];
    expect(cell.owner === null || cell.owner === 'enemy').toBe(true);
    expect(cell.offer).not.toBeNull();
    expect(cell.offer!.price).toBeLessThanOrEqual(match.gold.enemy);
  });

  it('keeps the AI idle during the opening window', () => {
    const match = createMatch(42);
    expect(chooseAiPurchase(match, 'enemy')).toBeNull();
  });

  it('uses the v1.0 price ladder and 65% empty question design', () => {
    expect(OFFER_SPECS.question.price).toBe(25);
    expect(OFFER_SPECS.barracksLow.price).toBe(25);
    expect(OFFER_SPECS.barracksMid.price).toBe(50);
    expect(OFFER_SPECS.barracksHigh.price).toBe(100);
    expect(OFFER_SPECS.barracksTop.price).toBe(250);
    expect(OFFER_SPECS.question.outcomes.empty).toBe(0.65);
    expect(OFFER_SPECS.question.outcomes.epic).toBe(0.15);
    expect(OFFER_SPECS.question.outcomes.legendary).toBe(0.05);
  });

  it('only spawns turret offers in the owner half', () => {
    expect(canSpawnTurret('player', 9)).toBe(true);
    expect(canSpawnTurret('player', 8)).toBe(false);
    expect(canSpawnTurret('enemy', 6)).toBe(true);
    expect(canSpawnTurret('enemy', 7)).toBe(false);
  });

  it('does not re-roll a revealed empty question cell', () => {
    let emptyResult: { match: SiegeMatch; cellIndex: number } | null = null;

    for (let seed = 1; seed <= 200 && !emptyResult; seed++) {
      const match = createMatch(seed);
      const cell = emptyCellNearTown(match);
      const index = cellIndex(cell);
      cell.offer = { kind: 'question', price: 25, side: 'player' };
      match.gold.player = 25;
      const result = purchaseOffer(match, 'player', index);
      if (result.outcome === 'empty') emptyResult = { match, cellIndex: index };
    }

    expect(emptyResult).not.toBeNull();
    if (!emptyResult) return;
    const cell = emptyResult.match.cells[emptyResult.cellIndex];
    expect(cell.owner).toBe('player');
    expect(cell.offer).toBeNull();
    refreshOffers(emptyResult.match, 'player');
    expect(cell.offer).toBeNull();
  });

  it('uses flat damage with only cavalry charge as a multiplier', () => {
    expect(resolveUnitDamage({ attack: 100 }, false)).toBe(100);
    expect(resolveUnitDamage({ attack: 100 }, true)).toBeCloseTo(150);
    expect(resolveBuildingDamage({ attack: 100 })).toBe(100);
  });

  it('applies cavalry charge only on the first unit hit', () => {
    const match = createMatch(42);
    const cavalry = makeUnit('player', 1, 12, {
      tier: 6,
      attack: 100,
      attackIntervalMs: 1,
      hp: 1000,
      maxHp: 1000,
    });
    const target = makeUnit('enemy', 2, 12, {
      tier: 1,
      attack: 0,
      attackIntervalMs: 1,
      hp: 1000,
      maxHp: 1000,
    });
    match.units[cavalry.id] = cavalry;
    match.units[target.id] = target;

    stepFor(match, 20);
    expect(target.hp).toBeCloseTo(850, 0);

    stepFor(match, 20);
    expect(target.hp).toBeCloseTo(750, 0);
  });

  it('revives an angel once at 30% hp', () => {
    const match = createMatch(42);
    const angel = makeUnit('player', 1, 12, {
      tier: 7,
      hp: 50,
      maxHp: 720,
      attack: 0,
      attackIntervalMs: 10_000,
    });
    const attacker = makeUnit('enemy', 2, 12, {
      tier: 1,
      attack: 9999,
      attackIntervalMs: 1,
    });
    match.units[angel.id] = angel;
    match.units[attacker.id] = attacker;

    stepFor(match, 20);

    expect(match.units[angel.id]).toBeDefined();
    expect(match.units[angel.id].revived).toBe(true);
    expect(match.units[angel.id].hp).toBeCloseTo(720 * 0.3, 0);
  });

  it('heals allies with a nearby monk once per second', () => {
    const match = createMatch(42);
    const monk = makeUnit('player', 1, 12, {
      tier: 5,
      hp: 300,
      maxHp: 300,
      attack: 0,
      attackIntervalMs: 10_000,
    });
    const ally = makeUnit('player', 2, 12, {
      tier: 1,
      hp: 50,
      maxHp: 100,
      attack: 0,
      attackIntervalMs: 10_000,
    });
    match.units[monk.id] = monk;
    match.units[ally.id] = ally;

    stepFor(match, 1100);

    expect(ally.hp).toBeGreaterThan(50);
    expect(ally.hp).toBeLessThanOrEqual(51);
  });

  it('allows one horn use per side and expires after its window', () => {
    const match = createMatch(42);

    expect(useArtifact(match, 'player')).toBe(true);
    expect(match.artifacts.player.hornUsed).toBe(true);
    expect(match.artifacts.player.hornUntilMs).toBe(SIEGE_ARTIFACT.HORN_DURATION_MS);
    expect(useArtifact(match, 'player')).toBe(false);

    stepFor(match, SIEGE_ARTIFACT.HORN_DURATION_MS + 100);

    expect(match.artifacts.player.hornUntilMs).toBeLessThan(match.timeMs);
  });

  it('runs a complete AI vs AI match without crashing', () => {
    const match = createMatch(2026);
    let aiTimer = 0;

    for (let step = 0; step < Math.ceil(match.durationMs / SIEGE_TICK_MS); step++) {
      stepMatch(match, SIEGE_TICK_MS);
      aiTimer += SIEGE_TICK_MS;
      if (aiTimer >= 900) {
        aiTimer = 0;
        runAiTurn(match, 'player');
        runAiTurn(match, 'enemy');
      }
      if (match.status === 'finished') break;
    }

    expect(match.status).toBe('finished');
    expect(match.result).not.toBeNull();
    expect(['player', 'enemy', 'draw']).toContain(match.result!.winner);
  }, 20_000);

  it('is deterministic for the same seed', () => {
    const a = createMatch(99);
    const b = createMatch(99);

    for (let i = 0; i < 300; i++) {
      stepMatch(a, SIEGE_TICK_MS);
      stepMatch(b, SIEGE_TICK_MS);
    }

    expect(a.gold).toEqual(b.gold);
    expect(a.territory).toEqual(b.territory);
    expect(Object.keys(a.units)).toEqual(Object.keys(b.units));
    expect(a.cells.map((cell) => cell.owner)).toEqual(b.cells.map((cell) => cell.owner));
  });
});
