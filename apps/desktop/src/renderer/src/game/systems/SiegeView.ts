/**
 * [INPUT]: 依赖 @repo/core-game 的地图几何/实体类型/建筑与兵种规格，依赖 ../objects/CustomText，
 *          依赖 ./draw 的图标绘制与 ./theme 的颜色字体
 * [OUTPUT]: 对外提供 SiegeView 类（update / playEvents / cellAt / setHover / setSelected / destroy）
 * [POS]: 战场渲染器。持有地形静态层、建筑层、单位层与特效层；只读 SiegeMatch，不改任何规则状态。
 *        地图每帧用 cheap signature 判断是否需要重绘，避免 135 个六边形每帧重画
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type * as Phaser from 'phaser';
import {
  SIEGE_MAP,
  cellIndex,
  hexPolygon,
  hexToPixel,
  pixelToHex,
  type BuildingKind,
  type SiegeBuilding,
  type SiegeCell,
  type SiegeEvent,
  type SiegeMatch,
  type SiegeUnit,
  type Side,
} from '@repo/core-game';
import type { CustomText } from '../objects/CustomText';
import {
  addSiegeText,
  drawBarracks,
  drawGoldMine,
  drawOfferBadge,
  drawTown,
  drawTurret,
  drawUnitBadge,
  fillPolygon,
  strokePolygon,
} from '../siege/draw';
import { SIEGE_COLOR, SIEGE_FONTS, formatGold } from '../siege/theme';

interface BuildingView {
  container: Phaser.GameObjects.Container;
  iconGraphics: Phaser.GameObjects.Graphics;
  hpGraphics: Phaser.GameObjects.Graphics;
  kind: BuildingKind;
  side: Side;
  lastHp: number;
}

interface UnitView {
  container: Phaser.GameObjects.Container;
  badge: Phaser.GameObjects.Graphics;
  hpGraphics: Phaser.GameObjects.Graphics;
  label: CustomText;
  lastHp: number;
}

const sideColor = (side: Side, bright = false): number => {
  if (side === 'player') return bright ? SIEGE_COLOR.blueBright : SIEGE_COLOR.blue;
  return bright ? SIEGE_COLOR.redBright : SIEGE_COLOR.red;
};

const ownedFill = (side: Side | null, isOffer: boolean): number => {
  if (side === 'player') return isOffer ? 0x315b82 : 0x274d70;
  if (side === 'enemy') return isOffer ? 0x6a3038 : 0x5a2a32;
  return isOffer ? 0x423a29 : 0x2b303a;
};

const unitCellKey = (unit: SiegeUnit): string => `${unit.col},${unit.row}`;

export class SiegeView {
  private staticGraphics: Phaser.GameObjects.Graphics;
  private markerLayer: Phaser.GameObjects.Container;
  private buildingLayer: Phaser.GameObjects.Container;
  private unitLayer: Phaser.GameObjects.Container;
  private fxLayer: Phaser.GameObjects.Container;
  private markerObjects: Phaser.GameObjects.GameObject[] = [];
  private buildingViews = new Map<string, BuildingView>();
  private unitViews = new Map<string, UnitView>();
  private mapSignature = '';
  private hoverCell = -1;
  private selectedCell = -1;

  constructor(
    private scene: Phaser.Scene,
    private root: Phaser.GameObjects.Container
  ) {
    this.staticGraphics = scene.add.graphics();
    this.markerLayer = scene.add.container(0, 0);
    this.buildingLayer = scene.add.container(0, 0);
    this.unitLayer = scene.add.container(0, 0);
    this.fxLayer = scene.add.container(0, 0);

    this.root.add([this.staticGraphics, this.markerLayer, this.buildingLayer, this.unitLayer, this.fxLayer]);
  }

  public cellAt(worldX: number, worldY: number): number | null {
    const coord = pixelToHex(worldX, worldY);
    return coord ? cellIndex(coord) : null;
  }

  public cellCenter(cellIdx: number): { x: number; y: number } {
    const col = cellIdx % SIEGE_MAP.COLS;
    const row = Math.floor(cellIdx / SIEGE_MAP.COLS);
    return hexToPixel({ col, row });
  }

  public setHover(cellIdx: number | null): void {
    const next = cellIdx ?? -1;
    if (next === this.hoverCell) return;
    this.hoverCell = next;
    this.redrawMapIfNeeded(true);
  }

  public setSelected(cellIdx: number | null): void {
    const next = cellIdx ?? -1;
    if (next === this.selectedCell) return;
    this.selectedCell = next;
    this.redrawMapIfNeeded(true);
  }

  public update(match: SiegeMatch): void {
    this.redrawMapIfNeeded(false, match);
    this.syncBuildings(match);
    this.syncUnits(match);
  }

  /** 播报模拟层事件。只做视觉反馈，不反向改状态 */
  public playEvents(events: SiegeEvent[]): void {
    for (const event of events) {
      if (event.type === 'purchase') {
        const center = this.cellCenter(event.cellIndex);
        if (event.outcome === 'empty') {
          this.floatText(center.x, center.y - 10, '空地', '#8a8474', 26);
          this.ring(center.x, center.y, SIEGE_COLOR.textMuted, 0.7);
        } else {
          const label =
            event.outcome === 'goldMine'
              ? '金矿'
              : event.outcome === 'turret'
                ? '箭塔'
                : `兵营 · ${event.tier ?? 1} 级`;
          this.floatText(center.x, center.y - 42, label, '#ffd977', 30);
          this.ring(center.x, center.y, sideColor(event.side, true), 1);
          this.flashHex(center.x, center.y, sideColor(event.side, true));
        }
        this.floatText(center.x, center.y + 34, `-${event.price}`, '#f2c14e', 22);
      } else if (event.type === 'gold') {
        const center = this.cellCenter(event.cellIndex);
        this.floatText(center.x, center.y - 78, `+${event.amount}`, '#ffd977', 24);
      } else if (event.type === 'spawn') {
        const center = this.cellCenter(event.cellIndex);
        this.ring(center.x, center.y, sideColor(event.side), 0.6);
      } else if (event.type === 'demolish') {
        const center = this.cellCenter(event.cellIndex);
        this.floatText(center.x, center.y - 20, `+${event.refund}`, '#ffd977', 24);
        this.ring(center.x, center.y, SIEGE_COLOR.gold, 0.7);
      } else if (event.type === 'artifact') {
        const y = event.side === 'player' ? 1688 : 300;
        this.floatText(540, y, '冲锋号角 · 全军提速', '#ffd977', 30);
        this.ring(540, y, SIEGE_COLOR.gold, 1);
      } else if (event.type === 'unitRevived') {
        const center = this.cellCenter(event.cellIndex);
        this.floatText(center.x, center.y - 24, '复活', '#ffd977', 20);
        this.ring(center.x, center.y, SIEGE_COLOR.gold, 0.8, 0.7);
      } else if (event.type === 'unitDied') {
        const center = this.cellCenter(event.cellIndex);
        this.puff(center.x, center.y, sideColor(event.side));
      } else if (event.type === 'buildingDestroyed') {
        const center = this.cellCenter(event.cellIndex);
        this.puff(center.x, center.y, SIEGE_COLOR.gold, 22);
        this.floatText(center.x, center.y - 30, '摧毁', '#f2c14e', 24);
      } else if (event.type === 'territory' && event.cellIndex % 7 === 0) {
        /* 领土事件很密集，只抽稀做轻微涟漪，避免屏幕被特效淹没 */
        const center = this.cellCenter(event.cellIndex);
        this.ring(center.x, center.y, sideColor(event.side), 0.35, 0.35);
      }
    }
  }

  public destroy(): void {
    this.markerObjects.forEach((object) => object.destroy());
    this.markerObjects = [];
    this.buildingViews.forEach((view) => view.container.destroy(true));
    this.buildingViews.clear();
    this.unitViews.forEach((view) => view.container.destroy(true));
    this.unitViews.clear();
    this.root.destroy(true);
  }

  private redrawMapIfNeeded(force: boolean, match?: SiegeMatch): void {
    if (!match) return;
    const signature = this.buildSignature(match);
    if (!force && signature === this.mapSignature) return;
    this.mapSignature = signature;
    this.drawMap(match);
  }

  private buildSignature(match: SiegeMatch): string {
    let signature = `${this.hoverCell}:${this.selectedCell}|`;
    for (const cell of match.cells) {
      signature += `${cell.terrain[0]}${cell.owner?.[0] ?? '-'}${cell.offer?.kind ?? '-'}${
        cell.offer?.price ?? ''
      }${cell.buildingId ? 'B' : '-'}`;
    }
    return signature;
  }

  private drawMap(match: SiegeMatch): void {
    this.staticGraphics.clear();
    this.markerObjects.forEach((object) => object.destroy());
    this.markerObjects = [];

    for (let index = 0; index < match.cells.length; index++) {
      const cell = match.cells[index];
      const center = this.cellCenter(index);
      const points = hexPolygon(center.x, center.y, SIEGE_MAP.HEX_SIZE - 2);
      const isOffer = !!cell.offer;
      const isHover = index === this.hoverCell;
      const isSelected = index === this.selectedCell;
      let fill = ownedFill(cell.owner, isOffer);
      let stroke = 0x0b0c10;
      let strokeWidth = 2;

      if (cell.terrain === 'water') {
        fill = SIEGE_COLOR.water;
        stroke = 0x0a1620;
      } else if (cell.terrain === 'obstacle') {
        fill = SIEGE_COLOR.forest;
        stroke = 0x111a13;
      }

      if (isOffer) {
        stroke = SIEGE_COLOR.gold;
        strokeWidth = 2;
      }
      if (isHover || isSelected) {
        stroke = isSelected ? SIEGE_COLOR.goldBright : SIEGE_COLOR.gold;
        strokeWidth = isSelected ? 4 : 3;
      }

      fillPolygon(this.staticGraphics, points, fill, 1);
      strokePolygon(this.staticGraphics, points, stroke, strokeWidth, 1);

      /* 领土交界处加一道内侧亮边，让阵营色块在暗底上更清晰 */
      if (cell.owner && cell.terrain !== 'water') {
        const inner = hexPolygon(center.x, center.y, SIEGE_MAP.HEX_SIZE - 8);
        strokePolygon(this.staticGraphics, inner, sideColor(cell.owner, true), 1, 0.28);
      }

      if (cell.terrain === 'water') {
        this.drawWater(this.staticGraphics, center.x, center.y);
      } else if (cell.terrain === 'obstacle') {
        this.drawForest(this.staticGraphics, center.x, center.y);
      }
    }

    for (const cell of match.cells) {
      if (!cell.offer) continue;
      this.drawOffer(cell);
    }
  }

  private drawWater(graphics: Phaser.GameObjects.Graphics, cx: number, cy: number): void {
    graphics.lineStyle(2, SIEGE_COLOR.waterLight, 0.55);
    for (let i = 0; i < 3; i++) {
      const y = cy - 22 + i * 20;
      graphics.beginPath();
      graphics.moveTo(cx - 34, y);
      graphics.lineTo(cx - 16, y - 6);
      graphics.lineTo(cx + 2, y);
      graphics.lineTo(cx + 20, y - 6);
      graphics.lineTo(cx + 36, y);
      graphics.strokePath();
    }
  }

  private drawForest(graphics: Phaser.GameObjects.Graphics, cx: number, cy: number): void {
    graphics.fillStyle(SIEGE_COLOR.forestLight, 0.85);
    for (const [dx, dy, size] of [
      [-32, -18, 13],
      [-18, -32, 10],
      [20, -24, 12],
      [34, -8, 9],
    ] as const) {
      graphics.fillTriangle(
        cx + dx - size,
        cy + dy + size,
        cx + dx + size,
        cy + dy + size,
        cx + dx,
        cy + dy - size
      );
    }
    graphics.fillStyle(0x4a3a2c, 0.8);
    graphics.fillRect(cx - 33, cy - 5, 2, 8);
    graphics.fillRect(cx + 19, cy - 11, 2, 8);
  }

  private drawOffer(cell: SiegeCell): void {
    const center = this.cellCenter(cellIndex(cell));
    const graphics = this.scene.add.graphics();
    graphics.setPosition(center.x, center.y - 4);
    drawOfferBadge(graphics, cell.offer!.kind, 0.78);
    this.markerLayer.add(graphics);
    this.markerObjects.push(graphics);

    if (cell.offer!.kind === 'question') {
      const question = addSiegeText(this.scene, center.x, center.y - 6, '?', {
        fontFamily: SIEGE_FONTS.title,
        fontSize: 26,
        fontStyle: 'bold',
        color: '#ffd977',
        strokeThickness: 4,
      });
      this.markerLayer.add(question);
      this.markerObjects.push(question);
    }

    const price = addSiegeText(this.scene, center.x, center.y + 30, `${formatGold(cell.offer!.price)}`, {
      fontFamily: SIEGE_FONTS.number,
      fontSize: 18,
      color: '#ffd977',
      strokeThickness: 4,
    });
    this.markerLayer.add(price);
    this.markerObjects.push(price);
  }

  private syncBuildings(match: SiegeMatch): void {
    const seen = new Set<string>();

    for (const building of Object.values(match.buildings)) {
      seen.add(building.id);
      let view = this.buildingViews.get(building.id);
      if (!view) {
        view = this.createBuildingView(building);
        this.buildingViews.set(building.id, view);
      }
      this.updateBuildingHp(view, building);
    }

    for (const [id, view] of this.buildingViews) {
      if (seen.has(id)) continue;
      view.container.destroy(true);
      this.buildingViews.delete(id);
    }
  }

  private createBuildingView(building: SiegeBuilding): BuildingView {
    const center = this.cellCenter(cellIndex(building));
    const container = this.scene.add.container(center.x, center.y);
    const glow = this.scene.add.graphics();
    glow.fillStyle(sideColor(building.side), 0.12);
    glow.fillEllipse(0, 28, 100, 30);
    glow.lineStyle(1.5, sideColor(building.side, true), 0.22);
    glow.strokeEllipse(0, 28, 100, 30);

    const icon = this.scene.add.graphics();
    const scale = building.kind === 'town' ? 0.8 : 0.95;
    if (building.kind === 'town') drawTown(icon, building.side, scale);
    else if (building.kind === 'goldMine') drawGoldMine(icon, building.side, scale);
    else if (building.kind === 'turret') drawTurret(icon, building.side, scale);
    else drawBarracks(icon, building.side, building.tier, scale);

    const hpGraphics = this.scene.add.graphics();
    container.add([glow, icon, hpGraphics]);
    this.buildingLayer.add(container);

    return {
      container,
      iconGraphics: icon,
      hpGraphics,
      kind: building.kind,
      side: building.side,
      lastHp: -1,
    };
  }

  private updateBuildingHp(view: BuildingView, building: SiegeBuilding): void {
    if (view.lastHp === building.hp) return;
    view.lastHp = building.hp;

    const width = 66;
    const ratio = Math.max(0, Math.min(1, building.hp / building.maxHp));
    view.hpGraphics.clear();
    view.hpGraphics.fillStyle(SIEGE_COLOR.black, 0.72);
    view.hpGraphics.fillRoundedRect(-width / 2, 44, width, 8, 3);
    view.hpGraphics.fillStyle(ratio < 0.3 ? SIEGE_COLOR.hpLow : sideColor(view.side, true), 1);
    view.hpGraphics.fillRoundedRect(-width / 2 + 1, 45, Math.max(0, (width - 2) * ratio), 6, 2);
    view.hpGraphics.lineStyle(1, SIEGE_COLOR.goldDark, 0.8);
    view.hpGraphics.strokeRoundedRect(-width / 2, 44, width, 8, 3);
  }

  private syncUnits(match: SiegeMatch): void {
    const seen = new Set<string>();
    const cellCounts = new Map<string, number>();
    const cellIndices = new Map<string, number>();

    for (const unit of Object.values(match.units)) {
      const key = unitCellKey(unit);
      const count = cellCounts.get(key) ?? 0;
      cellCounts.set(key, count + 1);
      cellIndices.set(unit.id, count);
    }

    for (const unit of Object.values(match.units)) {
      seen.add(unit.id);
      let view = this.unitViews.get(unit.id);
      if (!view) {
        view = this.createUnitView(unit);
        this.unitViews.set(unit.id, view);
      }

      const position = this.unitPosition(unit);
      const key = unitCellKey(unit);
      const count = cellCounts.get(key) ?? 1;
      const index = cellIndices.get(unit.id) ?? 0;
      const angle = (Math.PI * 2 * index) / Math.max(1, count);
      const spread = count > 1 ? 10 : 0;

      view.container.setPosition(
        position.x + Math.cos(angle) * spread,
        position.y + Math.sin(angle) * spread * 0.6 - 4
      );

      if (view.lastHp !== unit.hp) {
        view.lastHp = unit.hp;
        this.updateUnitHp(view, unit);
      }
    }

    for (const [id, view] of this.unitViews) {
      if (seen.has(id)) continue;
      view.container.destroy(true);
      this.unitViews.delete(id);
    }
  }

  private createUnitView(unit: SiegeUnit): UnitView {
    const container = this.scene.add.container(0, 0);
    const badge = this.scene.add.graphics();
    drawUnitBadge(badge, unit.side, unit.tier, 1.12);
    if (unit.flying) {
      /* 飞行单位加一枚金色翼标，混战中能一眼识别制空权单位 */
      badge.fillStyle(SIEGE_COLOR.gold, 0.95);
      badge.fillTriangle(-10, -19, -1, -27, 1, -17);
      badge.fillTriangle(10, -19, 1, -27, -1, -17);
    }

    const label = addSiegeText(this.scene, 0, 1, unit.name.slice(0, 1), {
      fontFamily: SIEGE_FONTS.title,
      fontSize: 20,
      fontStyle: 'bold',
      color: '#f4efe2',
      strokeThickness: 3,
    }).setOrigin(0.5);

    const hpGraphics = this.scene.add.graphics();
    container.add([badge, label, hpGraphics]);
    this.unitLayer.add(container);

    container.setScale(0.4);
    this.scene.tweens.add({
      targets: container,
      scale: 1,
      duration: 180,
      ease: 'Back.easeOut',
    });

    return { container, badge, hpGraphics, label, lastHp: -1 };
  }

  private updateUnitHp(view: UnitView, unit: SiegeUnit): void {
    const width = 30;
    const ratio = Math.max(0, Math.min(1, unit.hp / unit.maxHp));
    view.hpGraphics.clear();
    if (ratio >= 0.999) return;

    view.hpGraphics.fillStyle(SIEGE_COLOR.black, 0.7);
    view.hpGraphics.fillRoundedRect(-width / 2, 17, width, 4, 2);
    view.hpGraphics.fillStyle(ratio < 0.3 ? SIEGE_COLOR.hpLow : sideColor(unit.side, true), 1);
    view.hpGraphics.fillRoundedRect(-width / 2 + 0.5, 17.5, (width - 1) * ratio, 3, 1.5);
  }

  private unitPosition(unit: SiegeUnit): { x: number; y: number } {
    const from = hexToPixel({ col: unit.fromCol, row: unit.fromRow });
    const to = hexToPixel({ col: unit.toCol, row: unit.toRow });
    const t = unit.moving ? unit.moveProgress : 0;
    return {
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
    };
  }

  private ring(x: number, y: number, color: number, strength = 1, durationScale = 1): void {
    const graphics = this.scene.add.graphics();
    graphics.setPosition(x, y);
    graphics.lineStyle(3, color, 0.9 * strength);
    graphics.strokeCircle(0, 0, 28);
    this.fxLayer.add(graphics);
    this.scene.tweens.add({
      targets: graphics,
      scale: 2.1,
      alpha: 0,
      duration: 520 * durationScale,
      ease: 'Cubic.easeOut',
      onComplete: () => graphics.destroy(),
    });
  }

  private puff(x: number, y: number, color: number, radius = 18): void {
    const graphics = this.scene.add.graphics();
    graphics.setPosition(x, y);
    graphics.fillStyle(color, 0.4);
    graphics.fillCircle(0, 0, radius);
    this.fxLayer.add(graphics);
    this.scene.tweens.add({
      targets: graphics,
      scale: 1.8,
      alpha: 0,
      duration: 360,
      ease: 'Cubic.easeOut',
      onComplete: () => graphics.destroy(),
    });
  }

  private flashHex(x: number, y: number, color: number): void {
    const points = hexPolygon(0, 0, SIEGE_MAP.HEX_SIZE - 4);
    const graphics = this.scene.add.graphics();
    graphics.setPosition(x, y);
    fillPolygon(graphics, points, color, 0.34);
    this.fxLayer.add(graphics);
    this.scene.tweens.add({
      targets: graphics,
      alpha: 0,
      duration: 420,
      ease: 'Sine.easeOut',
      onComplete: () => graphics.destroy(),
    });
  }

  private floatText(x: number, y: number, text: string, color: string, size: number): void {
    const label = addSiegeText(this.scene, x, y, text, {
      fontFamily: SIEGE_FONTS.title,
      fontSize: size,
      fontStyle: 'bold',
      color,
      strokeThickness: 4,
    }).setOrigin(0.5);
    this.fxLayer.add(label);
    this.scene.tweens.add({
      targets: label,
      y: y - 38,
      alpha: 0,
      duration: 900,
      delay: 80,
      ease: 'Cubic.easeOut',
      onComplete: () => label.destroy(),
    });
  }
}
