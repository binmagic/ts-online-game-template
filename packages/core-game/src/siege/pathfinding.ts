/**
 * [INPUT]: 依赖 ./hex 的邻居/距离/下标换算，依赖 ./types 的 HexCoord/Side/SiegeMatch
 * [OUTPUT]: 对外提供 findPath、findApproachToNearestEnemyBuilding、buildingAt
 * [POS]: siege 的寻路层。135 格规模直接 BFS，不引入 A* 的堆与启发式；
 *        所有建筑格（含己方）都视为不可穿越，单位只走到敌方建筑相邻的可通行格后开始攻击
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { cellIndex, hexNeighbors } from './hex';
import type { HexCoord, Side, SiegeMatch } from './types';

/** 寻路结果。path 不含起点；buildingId 仅在「推建筑」模式下有值 */
export interface PathPlan {
  path: HexCoord[];
  goal: HexCoord;
  buildingId?: string;
}

const coordKey = (coord: HexCoord): string => `${coord.col},${coord.row}`;

/** 取格子；越界返回 undefined */
export const buildingAt = (state: SiegeMatch, coord: HexCoord) => {
  const cell = state.cells[cellIndex(coord)];
  return cell?.buildingId ? state.buildings[cell.buildingId] : undefined;
};

const isTraversable = (state: SiegeMatch, coord: HexCoord): boolean => {
  const cell = state.cells[cellIndex(coord)];
  return !!cell && cell.terrain !== 'water' && !cell.buildingId;
};

/** 从起点到指定格的最短路径。起点格允许是建筑格（兵营出生点），其余建筑格一律不可穿越 */
export const findPath = (state: SiegeMatch, start: HexCoord, goal: HexCoord): PathPlan | null => {
  const startKey = coordKey(start);
  const goalKey = coordKey(goal);

  if (startKey === goalKey) return { path: [], goal };

  const queue: HexCoord[] = [start];
  const cameFrom = new Map<string, string>();
  const visited = new Set<string>([startKey]);
  let head = 0;

  while (head < queue.length) {
    const current = queue[head++];
    for (const neighbor of hexNeighbors(current)) {
      const key = coordKey(neighbor);
      if (visited.has(key)) continue;
      if (!isTraversable(state, neighbor)) continue;

      visited.add(key);
      cameFrom.set(key, coordKey(current));

      if (key === goalKey) {
        const path: HexCoord[] = [];
        let cursor = key;
        const startCursor = startKey;
        while (cursor !== startCursor) {
          const [col, row] = cursor.split(',').map(Number);
          path.push({ col, row });
          const parent = cameFrom.get(cursor);
          if (!parent) break;
          cursor = parent;
        }
        return { path: path.reverse(), goal };
      }

      queue.push(neighbor);
    }
  }

  return null;
};

/**
 * 找到距离最近的「敌方建筑相邻可通行格」并返回路径。
 * 单位抵达该格后，用 range 判定即可攻击建筑；这样单位永远不会踩到建筑格上。
 */
export const findApproachToNearestEnemyBuilding = (
  state: SiegeMatch,
  side: Side,
  start: HexCoord
): PathPlan | null => {
  const queue: HexCoord[] = [start];
  const cameFrom = new Map<string, string>();
  const visited = new Set<string>([coordKey(start)]);
  let head = 0;

  while (head < queue.length) {
    const current = queue[head++];
    const currentKey = coordKey(current);

    for (const neighbor of hexNeighbors(current)) {
      const building = buildingAt(state, neighbor);
      if (!building || building.side === side) continue;

      const path: HexCoord[] = [];
      let cursor = currentKey;
      const startCursor = coordKey(start);
      while (cursor !== startCursor) {
        const [col, row] = cursor.split(',').map(Number);
        path.push({ col, row });
        const parent = cameFrom.get(cursor);
        if (!parent) break;
        cursor = parent;
      }

      return {
        path: path.reverse(),
        goal: neighbor,
        buildingId: building.id,
      };
    }

    for (const neighbor of hexNeighbors(current)) {
      const key = coordKey(neighbor);
      if (visited.has(key)) continue;
      if (!isTraversable(state, neighbor)) continue;

      visited.add(key);
      cameFrom.set(key, currentKey);
      queue.push(neighbor);
    }
  }

  return null;
};
