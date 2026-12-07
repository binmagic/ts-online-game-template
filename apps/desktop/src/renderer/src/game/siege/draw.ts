/**
 * [INPUT]: 依赖 phaser 的 Graphics/Vector2/CustomText 运行时，依赖 ./theme 的颜色与字体令牌
 * [OUTPUT]: 对外提供六边形、面板、按钮、金币、城镇/金矿/兵营/箭塔图标、单位徽章与翻格标记的绘制函数
 * [POS]: siege 表现层的画笔库。所有图形都是程序化绘制，不依赖外部美术资产；
 *        建筑图标以格心为原点、向上溢出，和策划案「立绘向上溢出 0.6 格」的遮挡规则一致
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import * as Phaser from 'phaser';
import { CustomText } from '../objects/CustomText';
import { SIEGE_COLOR, SIEGE_FONTS } from './theme';
import type { BuildingKind, OfferKind, Side } from '@repo/core-game';

export const toVectors = (points: { x: number; y: number }[]): Phaser.Math.Vector2[] =>
  points.map((point) => new Phaser.Math.Vector2(point.x, point.y));

export const fillPolygon = (
  graphics: Phaser.GameObjects.Graphics,
  points: { x: number; y: number }[],
  color: number,
  alpha = 1
): void => {
  graphics.fillStyle(color, alpha);
  graphics.fillPoints(toVectors(points), true);
};

export const strokePolygon = (
  graphics: Phaser.GameObjects.Graphics,
  points: { x: number; y: number }[],
  color: number,
  width = 2,
  alpha = 1
): void => {
  graphics.lineStyle(width, color, alpha);
  graphics.strokePoints(toVectors(points), true, true);
};

export const drawHexTile = (
  graphics: Phaser.GameObjects.Graphics,
  points: { x: number; y: number }[],
  fill: number,
  fillAlpha: number,
  stroke: number,
  strokeWidth = 2,
  strokeAlpha = 1
): void => {
  fillPolygon(graphics, points, fill, fillAlpha);
  strokePolygon(graphics, points, stroke, strokeWidth, strokeAlpha);
};

/** 深色面板 + 双层金线 + 四角菱形。用于 HUD、按钮与结算框 */
export const drawOrnatePanel = (
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  width: number,
  height: number,
  options: { fill?: number; fillAlpha?: number; stroke?: number; strokeAlpha?: number; radius?: number } = {}
): void => {
  const fill = options.fill ?? SIEGE_COLOR.panel;
  const fillAlpha = options.fillAlpha ?? 0.94;
  const stroke = options.stroke ?? SIEGE_COLOR.goldDark;
  const strokeAlpha = options.strokeAlpha ?? 0.9;
  const radius = options.radius ?? 10;

  graphics.fillStyle(fill, fillAlpha);
  graphics.fillRoundedRect(x, y, width, height, radius);
  graphics.lineStyle(2, stroke, strokeAlpha);
  graphics.strokeRoundedRect(x + 1, y + 1, width - 2, height - 2, radius - 1);
  graphics.lineStyle(1, SIEGE_COLOR.gold, 0.28);
  graphics.strokeRoundedRect(x + 6, y + 6, width - 12, height - 12, Math.max(2, radius - 4));

  /* 四角菱形装饰 */
  const corner = 10;
  graphics.fillStyle(SIEGE_COLOR.gold, 0.75);
  graphics.fillTriangle(x + corner, y + 3, x + corner + 5, y + 8, x + corner + 10, y + 3);
  graphics.fillTriangle(
    x + width - corner - 10,
    y + 3,
    x + width - corner - 5,
    y + 8,
    x + width - corner,
    y + 3
  );
  graphics.fillTriangle(
    x + corner,
    y + height - 3,
    x + corner + 5,
    y + height - 8,
    x + corner + 10,
    y + height - 3
  );
  graphics.fillTriangle(
    x + width - corner - 10,
    y + height - 3,
    x + width - corner - 5,
    y + height - 8,
    x + width - corner,
    y + height - 3
  );
};

export const drawCoin = (
  graphics: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  radius: number
): void => {
  graphics.fillStyle(SIEGE_COLOR.goldDark, 1);
  graphics.fillCircle(cx, cy, radius);
  graphics.fillStyle(SIEGE_COLOR.gold, 1);
  graphics.fillCircle(cx, cy - 1, radius - 2);
  graphics.fillStyle(SIEGE_COLOR.goldBright, 0.95);
  graphics.fillCircle(cx - radius * 0.28, cy - radius * 0.38, radius * 0.36);
  graphics.lineStyle(1, SIEGE_COLOR.goldDark, 0.8);
  graphics.strokeCircle(cx, cy - 1, radius - 4);
};

const shadow = (graphics: Phaser.GameObjects.Graphics, cx: number, cy: number, rx: number): void => {
  graphics.fillStyle(SIEGE_COLOR.black, 0.34);
  graphics.fillEllipse(cx, cy, rx * 2, rx * 0.62);
};

/** 城镇：双塔 + 中央主堡 + 阵营旗帜。以格心为原点，底部落在 y=42 */
export const drawTown = (graphics: Phaser.GameObjects.Graphics, side: Side, scale = 1): void => {
  const main = side === 'player' ? SIEGE_COLOR.blue : SIEGE_COLOR.red;
  const bright = side === 'player' ? SIEGE_COLOR.blueBright : SIEGE_COLOR.redBright;
  const stone = 0x6b6f78;
  const stoneDark = 0x3a3f48;

  shadow(graphics, 0, 46 * scale, 52 * scale);

  /* 外城墙 */
  graphics.fillStyle(stoneDark, 1);
  graphics.fillRoundedRect(-52 * scale, 8 * scale, 104 * scale, 40 * scale, 5 * scale);
  graphics.fillStyle(stone, 1);
  graphics.fillRoundedRect(-49 * scale, 4 * scale, 98 * scale, 36 * scale, 4 * scale);

  /* 两侧塔楼 */
  const tower = (x: number): void => {
    graphics.fillStyle(stoneDark, 1);
    graphics.fillRect(x - 16 * scale, -48 * scale, 32 * scale, 68 * scale);
    graphics.fillStyle(stone, 1);
    graphics.fillRect(x - 13 * scale, -52 * scale, 26 * scale, 64 * scale);
    /* 城垛 */
    graphics.fillStyle(stoneDark, 1);
    for (let i = -2; i <= 2; i++) {
      graphics.fillRect(x + i * 11 * scale - 4 * scale, -60 * scale, 8 * scale, 10 * scale);
    }
    /* 尖顶 */
    graphics.fillStyle(main, 1);
    graphics.fillTriangle(x - 15 * scale, -58 * scale, x + 15 * scale, -58 * scale, x, -84 * scale);
    graphics.fillStyle(bright, 0.75);
    graphics.fillTriangle(x - 5 * scale, -58 * scale, x + 5 * scale, -58 * scale, x, -78 * scale);
    /* 窗 */
    graphics.fillStyle(SIEGE_COLOR.gold, 0.9);
    graphics.fillRect(x - 3 * scale, -34 * scale, 6 * scale, 10 * scale);
  };
  tower(-35);
  tower(35);

  /* 中央主堡 */
  graphics.fillStyle(stoneDark, 1);
  graphics.fillRect(-20 * scale, -72 * scale, 40 * scale, 84 * scale);
  graphics.fillStyle(stone, 1);
  graphics.fillRect(-17 * scale, -76 * scale, 34 * scale, 80 * scale);
  graphics.fillStyle(stoneDark, 1);
  for (let i = -2; i <= 2; i++) {
    graphics.fillRect(i * 9 * scale - 3 * scale, -84 * scale, 6 * scale, 9 * scale);
  }
  graphics.fillStyle(main, 1);
  graphics.fillTriangle(-17 * scale, -82 * scale, 17 * scale, -82 * scale, 0, -112 * scale);
  graphics.fillStyle(bright, 0.72);
  graphics.fillTriangle(-6 * scale, -82 * scale, 6 * scale, -82 * scale, 0, -106 * scale);

  /* 大门与旗帜 */
  graphics.fillStyle(0x17191f, 0.95);
  graphics.fillRoundedRect(-11 * scale, 20 * scale, 22 * scale, 24 * scale, 8 * scale);
  graphics.lineStyle(2 * scale, SIEGE_COLOR.goldDark, 0.9);
  graphics.strokeRoundedRect(-11 * scale, 20 * scale, 22 * scale, 24 * scale, 8 * scale);

  graphics.fillStyle(SIEGE_COLOR.gold, 1);
  graphics.fillRect(0, -128 * scale, 2 * scale, 26 * scale);
  graphics.fillStyle(main, 1);
  graphics.beginPath();
  graphics.moveTo(2 * scale, -128 * scale);
  graphics.lineTo(30 * scale, -122 * scale);
  graphics.lineTo(24 * scale, -112 * scale);
  graphics.lineTo(2 * scale, -116 * scale);
  graphics.closePath();
  graphics.fillPath();
};

/** 金矿：岩丘 + 矿洞 + 金币堆 */
export const drawGoldMine = (graphics: Phaser.GameObjects.Graphics, side: Side, scale = 1): void => {
  const banner = side === 'player' ? SIEGE_COLOR.blue : SIEGE_COLOR.red;
  shadow(graphics, 0, 44 * scale, 46 * scale);

  graphics.fillStyle(0x3a3f48, 1);
  graphics.fillTriangle(-52 * scale, 40 * scale, 0, -74 * scale, 52 * scale, 40 * scale);
  graphics.fillStyle(0x555b64, 1);
  graphics.fillTriangle(-44 * scale, 38 * scale, 0, -62 * scale, 34 * scale, 38 * scale);
  graphics.fillStyle(0x2e333a, 1);
  graphics.fillTriangle(4 * scale, 38 * scale, 22 * scale, -34 * scale, 46 * scale, 38 * scale);

  /* 矿洞入口 */
  graphics.fillStyle(0x15171c, 1);
  graphics.fillRoundedRect(-20 * scale, 8 * scale, 40 * scale, 32 * scale, 6 * scale);
  graphics.lineStyle(3 * scale, 0x8a6a3a, 1);
  graphics.strokeRoundedRect(-20 * scale, 8 * scale, 40 * scale, 32 * scale, 6 * scale);
  graphics.lineBetween(-14 * scale, 40 * scale, -10 * scale, 12 * scale);
  graphics.lineBetween(14 * scale, 40 * scale, 10 * scale, 12 * scale);

  /* 金币堆 */
  drawCoin(graphics, -24 * scale, 34 * scale, 10 * scale);
  drawCoin(graphics, 0, 36 * scale, 12 * scale);
  drawCoin(graphics, 24 * scale, 32 * scale, 9 * scale);

  /* 阵营小旗 */
  graphics.fillStyle(SIEGE_COLOR.goldDark, 1);
  graphics.fillRect(-40 * scale, -60 * scale, 2 * scale, 34 * scale);
  graphics.fillStyle(banner, 1);
  graphics.fillTriangle(-38 * scale, -58 * scale, -10 * scale, -50 * scale, -38 * scale, -40 * scale);
};

/** 兵营：木屋 + 交叉剑 + 等级星 */
export const drawBarracks = (
  graphics: Phaser.GameObjects.Graphics,
  side: Side,
  tier: number,
  scale = 1
): void => {
  const main = side === 'player' ? SIEGE_COLOR.blue : SIEGE_COLOR.red;
  const bright = side === 'player' ? SIEGE_COLOR.blueBright : SIEGE_COLOR.redBright;
  shadow(graphics, 0, 42 * scale, 44 * scale);

  /* 木屋主体 */
  graphics.fillStyle(0x4a3a2c, 1);
  graphics.fillRect(-36 * scale, -16 * scale, 72 * scale, 52 * scale);
  graphics.fillStyle(0x6c5238, 1);
  graphics.fillRect(-32 * scale, -12 * scale, 64 * scale, 46 * scale);
  graphics.lineStyle(2 * scale, 0x2b2119, 0.9);
  for (let i = -24; i <= 24; i += 16) {
    graphics.lineBetween(i * scale, -12 * scale, i * scale, 34 * scale);
  }

  /* 屋顶 */
  graphics.fillStyle(0x2d2118, 1);
  graphics.fillTriangle(-48 * scale, -12 * scale, 48 * scale, -12 * scale, 0, -64 * scale);
  graphics.fillStyle(main, 1);
  graphics.fillTriangle(-40 * scale, -18 * scale, 40 * scale, -18 * scale, 0, -60 * scale);
  graphics.fillStyle(bright, 0.55);
  graphics.fillTriangle(-18 * scale, -20 * scale, 18 * scale, -20 * scale, 0, -54 * scale);

  /* 门 */
  graphics.fillStyle(0x17191f, 1);
  graphics.fillRoundedRect(-12 * scale, 10 * scale, 24 * scale, 26 * scale, 5 * scale);

  /* 交叉剑 */
  graphics.lineStyle(4 * scale, SIEGE_COLOR.gold, 1);
  graphics.lineBetween(-20 * scale, 44 * scale, 18 * scale, 6 * scale);
  graphics.lineBetween(20 * scale, 44 * scale, -18 * scale, 6 * scale);
  graphics.lineStyle(1.5 * scale, SIEGE_COLOR.goldBright, 0.9);
  graphics.lineBetween(-20 * scale, 44 * scale, 18 * scale, 6 * scale);

  /* 等级星：用短横条表示 1-7 级，避免小尺寸下星星糊成一团 */
  graphics.fillStyle(SIEGE_COLOR.gold, 0.95);
  for (let i = 0; i < Math.min(7, tier); i++) {
    graphics.fillRoundedRect((-21 + i * 7) * scale, 38 * scale, 4 * scale, 5 * scale, 1);
  }
};

/** 箭塔：高塔 + 城垛 + 箭窗 */
export const drawTurret = (graphics: Phaser.GameObjects.Graphics, side: Side, scale = 1): void => {
  const main = side === 'player' ? SIEGE_COLOR.blue : SIEGE_COLOR.red;
  shadow(graphics, 0, 44 * scale, 34 * scale);

  graphics.fillStyle(0x3b4049, 1);
  graphics.fillRect(-24 * scale, -58 * scale, 48 * scale, 98 * scale);
  graphics.fillStyle(0x676d78, 1);
  graphics.fillRect(-20 * scale, -62 * scale, 40 * scale, 94 * scale);
  graphics.fillStyle(0x4a505a, 1);
  graphics.fillRect(-14 * scale, -46 * scale, 28 * scale, 78 * scale);

  /* 城垛 */
  graphics.fillStyle(0x3b4049, 1);
  for (let i = -2; i <= 2; i++) {
    graphics.fillRect(i * 16 * scale - 5 * scale, -76 * scale, 10 * scale, 16 * scale);
  }
  graphics.fillStyle(main, 1);
  graphics.fillRect(-22 * scale, -80 * scale, 44 * scale, 8 * scale);
  graphics.fillStyle(main, 0.55);
  graphics.fillTriangle(-20 * scale, -78 * scale, 20 * scale, -78 * scale, 0, -98 * scale);

  /* 箭窗 */
  graphics.fillStyle(0x101216, 1);
  for (let i = 0; i < 3; i++) {
    graphics.fillRoundedRect(-3 * scale, (-36 + i * 26) * scale, 6 * scale, 16 * scale, 2);
  }
  graphics.fillStyle(SIEGE_COLOR.gold, 0.7);
  graphics.fillCircle(0, -48 * scale, 3 * scale);
};

/** 单位徽章：阵营色圆环 + 深底，字符由调用方叠加 */
export const drawUnitBadge = (
  graphics: Phaser.GameObjects.Graphics,
  side: Side,
  tier: number,
  scale = 1
): void => {
  const ring = side === 'player' ? SIEGE_COLOR.blueBright : SIEGE_COLOR.redBright;
  const deep = side === 'player' ? SIEGE_COLOR.blueDeep : SIEGE_COLOR.redDeep;

  graphics.fillStyle(SIEGE_COLOR.black, 0.42);
  graphics.fillCircle(0, 3 * scale, 16 * scale);
  graphics.fillStyle(deep, 1);
  graphics.fillCircle(0, 0, 15 * scale);
  graphics.lineStyle(2.5 * scale, ring, 1);
  graphics.strokeCircle(0, 0, 15 * scale);
  graphics.lineStyle(1 * scale, SIEGE_COLOR.gold, 0.45);
  graphics.strokeCircle(0, 0, 11.5 * scale);

  /* 高级兵种多一圈光晕，让 5-7 级在混战中可读 */
  if (tier >= 6) {
    graphics.lineStyle(1.5 * scale, SIEGE_COLOR.gold, 0.6);
    graphics.strokeCircle(0, 0, 18 * scale);
  }
};

/** 翻格标记徽章。kind 决定图形，价格文字由 SiegeView 叠加 */
export const drawOfferBadge = (graphics: Phaser.GameObjects.Graphics, kind: OfferKind, scale = 1): void => {
  graphics.fillStyle(SIEGE_COLOR.black, 0.35);
  graphics.fillCircle(0, 3 * scale, 22 * scale);
  graphics.fillStyle(0x2b1f10, 0.96);
  graphics.fillCircle(0, 0, 21 * scale);
  graphics.lineStyle(2.5 * scale, SIEGE_COLOR.gold, 0.95);
  graphics.strokeCircle(0, 0, 21 * scale);
  graphics.lineStyle(1 * scale, SIEGE_COLOR.goldBright, 0.5);
  graphics.strokeCircle(0, 0, 16 * scale);

  if (kind === 'goldMine') {
    drawCoin(graphics, 0, 0, 11 * scale);
    return;
  }

  if (kind === 'turret') {
    graphics.fillStyle(0x3b4049, 1);
    graphics.fillRect(-8 * scale, -8 * scale, 16 * scale, 20 * scale);
    graphics.fillStyle(0x6b7280, 1);
    for (let i = -1; i <= 1; i++) {
      graphics.fillRect(i * 5 * scale - 2 * scale, -13 * scale, 4 * scale, 6 * scale);
    }
    graphics.fillStyle(0x101216, 1);
    graphics.fillRect(-2 * scale, -2 * scale, 4 * scale, 8 * scale);
    return;
  }

  if (kind === 'question') {
    graphics.fillStyle(SIEGE_COLOR.gold, 0.95);
    graphics.fillCircle(0, -1 * scale, 2.2 * scale);
    graphics.fillRoundedRect(-2.2 * scale, 2 * scale, 4.4 * scale, 5 * scale, 2);
    return;
  }

  /* 兵营：交叉剑 + 等级点 */
  graphics.lineStyle(3 * scale, SIEGE_COLOR.gold, 1);
  graphics.lineBetween(-7 * scale, 8 * scale, 7 * scale, -8 * scale);
  graphics.lineBetween(7 * scale, 8 * scale, -7 * scale, -8 * scale);
  graphics.lineStyle(1 * scale, SIEGE_COLOR.goldBright, 0.9);
  graphics.lineBetween(-7 * scale, 8 * scale, 7 * scale, -8 * scale);
};

/** 创建一条带金色描边的中文文本，供 HUD/地图标记复用 */
export const addSiegeText = (
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  style: Phaser.Types.GameObjects.Text.TextStyle = {}
): CustomText =>
  new CustomText(scene, x, y, text, {
    fontFamily: SIEGE_FONTS.body,
    fontSize: 24,
    color: '#e8dcc0',
    stroke: '#0a0b0f',
    strokeThickness: 3,
    align: 'center',
    ...style,
  });

/** 建筑名。UI 与事件文案共用 */
export const buildingLabel = (kind: BuildingKind, tier = 0, grade = 0): string => {
  if (kind === 'town') return '城镇';
  if (kind === 'goldMine') return '金矿';
  if (kind === 'turret') return '箭塔';
  const gradeName = ['低阶', '中阶', '高阶', '顶阶'][Math.max(0, Math.min(3, grade - 1))] ?? '低阶';
  return `兵营 · ${gradeName} · ${tier} 级`;
};
