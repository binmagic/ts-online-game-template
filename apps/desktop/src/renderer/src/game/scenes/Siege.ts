/**
 * [INPUT]: 依赖 phaser 的 Scene/Container/Graphics，依赖 @repo/core-game 的 siege 纯函数与常量，
 *          依赖 ../systems/SiegeView 与 ../systems/SiegeHud，依赖 ../siege/theme 与 ../constants 的 SCENE
 * [OUTPUT]: 对外提供 Siege 场景类
 * [POS]: 城主争锋的主对局场景。它是唯一持有 SiegeMatch 的地方：以 30Hz 固定步进调用 stepMatch，
 *        每 900ms 让 AI 领主走一步 purchaseOffer，把事件扇出给 SiegeView 做视觉反馈；
 *        规则本身一行都不写在这里，全部来自 @repo/core-game/siege
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import * as Phaser from 'phaser';
import {
  SIEGE_AI,
  SIEGE_TICK_MS,
  createMatch,
  demolishBuilding,
  drainEvents,
  purchaseOffer,
  runAiTurn,
  stepMatch,
  useArtifact,
  type SiegeMatch,
} from '@repo/core-game';
import { SCENE } from '../constants';
import { EventBus, EVENT_BUS } from '../EventBus';
import { SiegeHud } from '../systems/SiegeHud';
import { SiegeView } from '../systems/SiegeView';
import { addSiegeText } from '../siege/draw';
import { SIEGE_COLOR, SIEGE_FONTS, SIEGE_LAYOUT, SIEGE_WORLD } from '../siege/theme';

/** 一帧最多补多少个逻辑 tick，防止切回标签页时一次追完整局 */
const MAX_CATCH_UP_STEPS = 8;
/** HUD 数值刷新频率（毫秒）；逐帧 setText 会白白烧 CPU */
const HUD_REFRESH_MS = 100;

export class Siege extends Phaser.Scene {
  private match: SiegeMatch | null = null;
  private world!: Phaser.GameObjects.Container;
  private backdrop!: Phaser.GameObjects.Rectangle;
  private view!: SiegeView;
  private hud!: SiegeHud;
  private accumulator = 0;
  private aiAccumulator = 0;
  private hudAccumulator = 0;
  private selectedCell: number | null = null;
  private resultShown = false;

  constructor() {
    super(SCENE.SIEGE);
  }

  create(): void {
    this.match = createMatch(Date.now());
    this.resultShown = false;
    this.selectedCell = null;
    this.accumulator = 0;
    this.aiAccumulator = 0;
    this.hudAccumulator = 0;

    this.backdrop = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, 0x05060a, 1)
      .setOrigin(0, 0);
    this.world = this.add.container(0, 0);

    const worldBackground = this.add.graphics();
    this.drawWorldBackground(worldBackground);
    this.world.add(worldBackground);

    const viewRoot = this.add.container(0, 0);
    const hudRoot = this.add.container(0, 0);
    this.world.add([viewRoot, hudRoot]);

    this.view = new SiegeView(this, viewRoot);
    this.hud = new SiegeHud(this, hudRoot, {
      onDemolish: (buildingId) => {
        if (!this.match) return;
        const ok = demolishBuilding(this.match, 'player', buildingId);
        if (ok) {
          this.selectedCell = null;
          this.view.setSelected(null);
        }
      },
      onArtifact: () => {
        if (!this.match) return;
        if (!useArtifact(this.match, 'player')) {
          this.showToast('本局号角已经用过了', '#d47c84');
          return;
        }
        this.view.playEvents(drainEvents(this.match));
        this.view.update(this.match);
        this.showToast('冲锋号角：全军移速 +35%，持续 8 秒', '#ffd977');
      },
      onRestart: () => this.scene.restart(),
      onMenu: () => this.scene.start(SCENE.MAIN_MENU),
    });

    this.layoutWorld();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layoutWorld, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.handlePointerMove, this);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.handlePointerDown, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layoutWorld, this);
      this.input.off(Phaser.Input.Events.POINTER_MOVE, this.handlePointerMove, this);
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.handlePointerDown, this);
      this.view.destroy();
      this.hud.destroy();
    });

    this.view.update(this.match);
    this.hud.update(this.match, null);
    this.showToast('先翻金矿、再开兵营；路口放箭塔能拖住敌方兵线', '#f2c14e');
    EventBus.emit(EVENT_BUS.CURRENT_SCENE_READY, this);
  }

  update(_time: number, delta: number): void {
    if (!this.match) return;

    if (this.match.status === 'playing') {
      this.accumulator += Math.min(delta, SIEGE_TICK_MS * MAX_CATCH_UP_STEPS);
      let steps = 0;
      while (this.accumulator >= SIEGE_TICK_MS && steps < MAX_CATCH_UP_STEPS) {
        this.accumulator -= SIEGE_TICK_MS;
        this.aiAccumulator += SIEGE_TICK_MS;
        this.stepOnce();
        steps += 1;
      }

      if (this.match.timeMs >= SIEGE_AI.OPENING_MS && this.aiAccumulator >= SIEGE_AI.DECISION_INTERVAL_MS) {
        this.aiAccumulator -= SIEGE_AI.DECISION_INTERVAL_MS;
        runAiTurn(this.match, 'enemy');
      }
    }

    const events = drainEvents(this.match);
    if (events.length > 0) this.view.playEvents(events);
    this.view.update(this.match);

    this.hudAccumulator += delta;
    if (this.hudAccumulator >= HUD_REFRESH_MS) {
      this.hudAccumulator = 0;
      this.hud.update(this.match, this.selectedCell);
    }

    if (this.match.status === 'finished' && !this.resultShown) {
      this.resultShown = true;
      const finishedMatch = this.match;
      this.time.delayedCall(420, () => {
        if (!this.scene.isActive()) return;
        this.hud.update(finishedMatch, this.selectedCell);
        this.hud.showResult(finishedMatch);
      });
    }
  }

  private stepOnce(): void {
    if (!this.match) return;
    stepMatch(this.match, SIEGE_TICK_MS);
  }

  private layoutWorld(): void {
    const width = this.scale.width;
    const height = this.scale.height;
    const scale = Math.min(width / SIEGE_WORLD.WIDTH, height / SIEGE_WORLD.HEIGHT);

    this.backdrop.setSize(width, height);
    this.world.setScale(scale);
    this.world.setPosition(
      (width - SIEGE_WORLD.WIDTH * scale) / 2,
      (height - SIEGE_WORLD.HEIGHT * scale) / 2
    );
  }

  private drawWorldBackground(graphics: Phaser.GameObjects.Graphics): void {
    graphics.fillGradientStyle(0x11141b, 0x11141b, 0x07080b, 0x07080b, 1);
    graphics.fillRect(0, 0, SIEGE_WORLD.WIDTH, SIEGE_WORLD.HEIGHT);

    /* 地图承托板 */
    graphics.fillStyle(0x0e1117, 1);
    graphics.fillRoundedRect(22, 150, SIEGE_WORLD.WIDTH - 44, 1650, 18);
    graphics.lineStyle(2, 0x3a404a, 0.75);
    graphics.strokeRoundedRect(22, 150, SIEGE_WORLD.WIDTH - 44, 1650, 18);
    graphics.lineStyle(1, SIEGE_COLOR.gold, 0.2);
    graphics.strokeRoundedRect(28, 156, SIEGE_WORLD.WIDTH - 56, 1638, 14);

    /* 侧边立柱装饰 */
    for (const x of [14, SIEGE_WORLD.WIDTH - 14]) {
      graphics.fillStyle(0x1a1d24, 1);
      graphics.fillRoundedRect(x - 7, 150, 14, 1650, 7);
      graphics.lineStyle(1, SIEGE_COLOR.goldDark, 0.35);
      graphics.lineBetween(x, 190, x, 1760);
    }

    /* 顶部与底部细金线 */
    graphics.lineStyle(1, SIEGE_COLOR.gold, 0.18);
    graphics.lineBetween(40, SIEGE_LAYOUT.MAP_TOP - 22, SIEGE_WORLD.WIDTH - 40, SIEGE_LAYOUT.MAP_TOP - 22);

    /* 暗角：四边压暗，把视线收进棋盘 */
    graphics.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.32, 0.32, 0, 0);
    graphics.fillRect(0, SIEGE_LAYOUT.MAP_TOP, SIEGE_WORLD.WIDTH, 120);
    graphics.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0, 0.32, 0.32);
    graphics.fillRect(0, SIEGE_LAYOUT.MAP_BOTTOM - 120, SIEGE_WORLD.WIDTH, 120);
  }

  private handlePointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.match) return;
    const cell = this.cellFromPointer(pointer);
    this.view.setHover(cell);
    this.input.setDefaultCursor(this.match.cells[cell ?? -1]?.offer ? 'pointer' : 'default');
  }

  private handlePointerDown(pointer: Phaser.Input.Pointer): void {
    if (!this.match || this.match.status !== 'playing') return;

    const cellIndex = this.cellFromPointer(pointer);
    if (cellIndex === null) return;

    const cell = this.match.cells[cellIndex];
    if (!cell) return;

    this.selectedCell = cellIndex;
    this.view.setSelected(cellIndex);
    this.hud.update(this.match, this.selectedCell);

    if (cell.offer && cell.owner === 'enemy') {
      this.showToast('敌方领土不能翻格，先把兵线推过去', '#d47c84');
      return;
    }

    if (cell.offer) {
      const result = purchaseOffer(this.match, 'player', cellIndex);
      if (result.ok) {
        this.view.playEvents(drainEvents(this.match));
        this.view.update(this.match);
      } else if (result.reason === 'insufficient-gold') {
        this.showToast('金币不足，先让金矿和城镇产一会儿金', '#d47c84');
      } else {
        this.showToast('这块地现在不能翻，需要与己方建筑相邻', '#9b927e');
      }
      return;
    }

    if (!cell.buildingId) {
      this.showToast('只有与己方建筑相邻的标记才能翻', '#9b927e');
    }
  }

  private cellFromPointer(pointer: Phaser.Input.Pointer): number | null {
    const localX = (pointer.x - this.world.x) / this.world.scaleX;
    const localY = (pointer.y - this.world.y) / this.world.scaleY;
    if (localY < SIEGE_LAYOUT.MAP_TOP || localY > SIEGE_LAYOUT.MAP_BOTTOM) return null;
    return this.view.cellAt(localX, localY);
  }

  private showToast(message: string, color: string): void {
    const text = addSiegeText(this, SIEGE_WORLD.WIDTH / 2, 1740, message, {
      fontFamily: SIEGE_FONTS.body,
      fontSize: 24,
      color,
      strokeThickness: 4,
      backgroundColor: 'rgba(10,11,15,0.82)',
      padding: { x: 18, y: 8 },
    })
      .setOrigin(0.5)
      .setAlpha(0);

    this.world.add(text);
    this.tweens.add({
      targets: text,
      alpha: 1,
      duration: 160,
      hold: 1300,
      yoyo: true,
      onComplete: () => text.destroy(),
    });
  }
}
