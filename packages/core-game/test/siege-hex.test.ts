import { describe, expect, it } from 'vitest';
import {
  SIEGE_MAP,
  cellIndex,
  hexDistance,
  hexNeighbors,
  hexPolygon,
  hexToPixel,
  indexToCoord,
  offsetToAxial,
  axialToOffset,
  pixelToHex,
} from '../src/siege';
import { createMatch } from '../src/siege';

describe('siege hex geometry', () => {
  it('creates a 9x16 board with 12 water and 6 obstacle cells', () => {
    const match = createMatch(7);
    expect(match.cells).toHaveLength(SIEGE_MAP.COLS * SIEGE_MAP.ROWS);
    expect(match.cells.filter((cell) => cell.terrain === 'water')).toHaveLength(12);
    expect(match.cells.filter((cell) => cell.terrain === 'obstacle')).toHaveLength(6);
  });

  it('round-trips offset and axial coordinates', () => {
    for (let col = 0; col < SIEGE_MAP.COLS; col++) {
      for (let row = 0; row < SIEGE_MAP.ROWS; row++) {
        const axial = offsetToAxial({ col, row });
        expect(axialToOffset(axial)).toEqual({ col, row });
      }
    }
  });

  it('has eight neighbors and uses Chebyshev distance', () => {
    const center = { col: 4, row: 11 };
    const neighbors = hexNeighbors(center);
    expect(neighbors).toHaveLength(8);
    expect(hexDistance(center, { col: 5, row: 12 })).toBe(1);
    expect(hexDistance(center, { col: 6, row: 14 })).toBe(3);

    for (const neighbor of neighbors) {
      expect(hexDistance(center, neighbor)).toBe(1);
      expect(hexNeighbors(neighbor).some((back) => back.col === center.col && back.row === center.row)).toBe(
        true
      );
    }
  });

  it('round-trips every cell center through pixelToHex', () => {
    for (let col = 0; col < SIEGE_MAP.COLS; col++) {
      for (let row = 0; row < SIEGE_MAP.ROWS; row++) {
        const pixel = hexToPixel({ col, row });
        expect(pixelToHex(pixel.x, pixel.y)).toEqual({ col, row });
        expect(indexToCoord(cellIndex({ col, row }))).toEqual({ col, row });
      }
    }
  });

  it('rejects points outside the board', () => {
    expect(pixelToHex(-1000, -1000)).toBeNull();
    expect(pixelToHex(4000, 4000)).toBeNull();
  });

  it('returns six flat-top vertices per hex', () => {
    const points = hexPolygon(0, 0, SIEGE_MAP.HEX_SIZE);
    expect(points).toHaveLength(6);
    expect(points[0]).toEqual({ x: SIEGE_MAP.HEX_SIZE, y: 0 });
  });
});
