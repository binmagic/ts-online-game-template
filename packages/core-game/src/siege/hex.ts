/**
 * [INPUT]: 依赖 ./constants 的 SIEGE_MAP 布局参数，依赖 ./types 的 HexCoord
 * [OUTPUT]: 对外提供 offset/axial 互转、八邻、切比雪夫距离、格心像素坐标、像素反查格、格子多边形顶点
 * [POS]: siege 的几何内核。玩法逻辑只认 col/row；像素换算全部收口在这里，
 *        客户端绘制与点选都调用同一套函数，避免「看起来在 A 格、点出来是 B 格」
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { SIEGE_MAP } from './constants';
import type { HexCoord } from './types';

/** 八邻方向（含斜向）。顺序固定，保证寻路结果可复现 */
const CELL_DIRECTIONS: readonly HexCoord[] = [
  { col: -1, row: -1 },
  { col: 0, row: -1 },
  { col: 1, row: -1 },
  { col: -1, row: 0 },
  { col: 1, row: 0 },
  { col: -1, row: 1 },
  { col: 0, row: 1 },
  { col: 1, row: 1 },
];

/** 偏移坐标（col,row）转轴向坐标（q,r），用于距离与邻居计算 */
export const offsetToAxial = ({ col, row }: HexCoord): { q: number; r: number } => ({
  q: col,
  r: row - Math.floor(col / 2),
});

/** 轴向坐标回转偏移坐标 */
export const axialToOffset = ({ q, r }: { q: number; r: number }): HexCoord => ({
  col: q,
  row: r + Math.floor(q / 2),
});

/** 是否落在 9×16 棋盘内 */
export const isInsideMap = ({ col, row }: HexCoord): boolean =>
  col >= 0 && col < SIEGE_MAP.COLS && row >= 0 && row < SIEGE_MAP.ROWS;

/** 八邻（含斜向），已过滤越界。v1.0 的相邻/射程判定统一用切比雪夫距离 */
export const hexNeighbors = (coord: HexCoord): HexCoord[] =>
  CELL_DIRECTIONS.map((direction) => ({
    col: coord.col + direction.col,
    row: coord.row + direction.row,
  })).filter(isInsideMap);

/** 切比雪夫距离，单位为格；斜走也算 1 格 */
export const hexDistance = (a: HexCoord, b: HexCoord): number =>
  Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row));

/** 格心像素坐标。row=0 偶数列的格心为 (ORIGIN_X, ORIGIN_Y)，奇数列整体下移半格 */
export const hexToPixel = (coord: HexCoord): { x: number; y: number } => ({
  x: SIEGE_MAP.ORIGIN_X + coord.col * SIEGE_MAP.COL_SPACING,
  y:
    SIEGE_MAP.ORIGIN_Y +
    coord.row * SIEGE_MAP.ROW_SPACING +
    (coord.col % 2 === 0 ? 0 : SIEGE_MAP.ROW_SPACING / 2),
});

/** 立方坐标取整：把浮点轴向坐标吸附到最近的六边形格 */
const cubeRound = (q: number, r: number): HexCoord => {
  const x = q;
  const z = r;
  const y = -x - z;

  let rx = Math.round(x);
  const ry = Math.round(y);
  let rz = Math.round(z);

  const dx = Math.abs(rx - x);
  const dy = Math.abs(ry - y);
  const dz = Math.abs(rz - z);

  if (dx > dy && dx > dz) {
    rx = -ry - rz;
  } else if (dz >= dy) {
    rz = -rx - ry;
  }
  /* dy 最大时 rx/rz 已是正确值，无需再修 */

  return axialToOffset({ q: rx, r: rz });
};

/** 像素坐标反查最近的格子。用于地图点击与拖拽判定 */
export const pixelToHex = (x: number, y: number): HexCoord | null => {
  const px = x - SIEGE_MAP.ORIGIN_X;
  const py = y - SIEGE_MAP.ORIGIN_Y;
  const size = SIEGE_MAP.HEX_SIZE;

  const q = (2 / 3) * (px / size);
  const r = (-1 / 3) * (px / size) + (Math.sqrt(3) / 3) * (py / size);
  const coord = cubeRound(q, r);

  return isInsideMap(coord) ? coord : null;
};

/** 平顶六边形的六个顶点，按顺时针排列，供 Phaser Graphics 绘制 */
export const hexPolygon = (centerX: number, centerY: number, radius: number = SIEGE_MAP.HEX_SIZE) => {
  const points: { x: number; y: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i);
    points.push({
      x: centerX + radius * Math.cos(angle),
      y: centerY + radius * Math.sin(angle),
    });
  }
  return points;
};

/** 格子在 cells 数组中的下标 */
export const cellIndex = (coord: HexCoord): number => coord.row * SIEGE_MAP.COLS + coord.col;

/** 由下标还原子坐标 */
export const indexToCoord = (index: number): HexCoord => ({
  col: index % SIEGE_MAP.COLS,
  row: Math.floor(index / SIEGE_MAP.COLS),
});
