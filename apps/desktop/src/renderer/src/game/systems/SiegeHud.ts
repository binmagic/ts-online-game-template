/**
 * [INPUT]: 依赖 @repo/core-game 的对局实体与建筑规格，依赖 ../objects/CustomText、./SiegeView、
 *          依赖 ./siege/draw 的面板/文本画笔与 ./siege/theme 的令牌
 * [OUTPUT]: 对外提供 SiegeHud 类（update / showResult / hideResult / destroy）与 SiegeHudCallbacks
 * [POS]: 局内三段式界面的渲染器——顶部状态条、地图区之上的选中信息、底部操作区、结算遮罩。
 *        HUD 只读状态并回调按钮意图，购买与拆除的规则执行仍由 Siege 场景转给 core-game
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import * as Phaser from 'phaser';
import { BUILDING_SPECS, SIEGE_ECONOMY, SIEGE_PHASES, type SiegeMatch, type Side } from '@repo/core-game';
import type { CustomText } from '../objects/CustomText';
import { addSiegeText, buildingLabel, drawCoin, drawOrnatePanel } from '../siege/draw';
import {
  SIEGE_COLOR,
  SIEGE_FONTS,
  SIEGE_LAYOUT,
  SIEGE_SIDE_NAME,
  SIEGE_WORLD,
  formatCountdown,
  formatElapsed,
  formatGold,
} from '../siege/theme';

export interface SiegeHudCallbacks {
  onDemolish: (buildingId: string) => void;
  onArtifact: () => void;
  onRestart: () => void;
  onMenu: () => void;
}

const topTown = (match: SiegeMatch, side: Side) =>
  Object.values(match.buildings).find((building) => building.kind === 'town' && building.side === side);

const hpRatio = (hp: number, maxHp: number): number => (maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0);

export class SiegeHud {
  private topBar: Phaser.GameObjects.Graphics;
  private timerCaption: CustomText;
  private timerText: CustomText;
  private phaseText: CustomText;
  private playerPlate: Phaser.GameObjects.Container;
  private enemyPlate: Phaser.GameObjects.Container;
  private playerHpBar: Phaser.GameObjects.Graphics;
  private enemyHpBar: Phaser.GameObjects.Graphics;
  private playerHpText: CustomText;
  private enemyHpText: CustomText;
  private playerTerritory: CustomText;
  private enemyTerritory: CustomText;
  private bottomBar: Phaser.GameObjects.Graphics;
  private goldText: CustomText;
  private goldRateText: CustomText;
  private hintText: CustomText;
  private infoName: CustomText;
  private infoDetail: CustomText;
  private demolishButton!: Phaser.GameObjects.Container;
  private menuButton!: Phaser.GameObjects.Container;
  private artifactButton!: Phaser.GameObjects.Container;
  private artifactLabel!: CustomText;
  private resultLayer: Phaser.GameObjects.Container | null = null;
  private lastHudSignature = '';

  constructor(
    private scene: Phaser.Scene,
    private root: Phaser.GameObjects.Container,
    private callbacks: SiegeHudCallbacks
  ) {
    this.topBar = scene.add.graphics();
    this.bottomBar = scene.add.graphics();
    this.playerPlate = scene.add.container(0, 0);
    this.enemyPlate = scene.add.container(0, 0);
    this.playerHpBar = scene.add.graphics();
    this.enemyHpBar = scene.add.graphics();
    this.goldText = addSiegeText(scene, 0, 0, '0', {
      fontFamily: SIEGE_FONTS.number,
      fontSize: 34,
      fontStyle: 'bold',
      color: '#ffd977',
    }).setOrigin(0, 0.5);
    this.goldText.setPosition(84, 1841);
    this.goldRateText = addSiegeText(scene, 0, 0, '+1/秒', {
      fontFamily: SIEGE_FONTS.body,
      fontSize: 16,
      color: '#9b927e',
    }).setOrigin(0, 0.5);
    this.goldRateText.setPosition(180, 1843);
    this.timerCaption = addSiegeText(scene, SIEGE_WORLD.WIDTH / 2, 20, '时间剩余', {
      fontFamily: SIEGE_FONTS.body,
      fontSize: 18,
      color: '#f2c14e',
    }).setOrigin(0.5, 0);
    this.timerText = addSiegeText(scene, SIEGE_WORLD.WIDTH / 2, 42, '3:00', {
      fontFamily: SIEGE_FONTS.number,
      fontSize: 54,
      fontStyle: 'bold',
      color: '#ffd977',
      strokeThickness: 6,
    }).setOrigin(0.5, 0);
    this.phaseText = addSiegeText(scene, SIEGE_WORLD.WIDTH / 2, 128, '读图期', {
      fontFamily: SIEGE_FONTS.body,
      fontSize: 16,
      color: '#9b927e',
      strokeThickness: 3,
    }).setOrigin(0.5);
    this.playerHpText = addSiegeText(scene, 0, 0, '1800 / 1800', {
      fontFamily: SIEGE_FONTS.number,
      fontSize: 13,
      color: '#f4efe2',
      strokeThickness: 2,
    }).setOrigin(0.5);
    this.enemyHpText = addSiegeText(scene, 0, 0, '1800 / 1800', {
      fontFamily: SIEGE_FONTS.number,
      fontSize: 13,
      color: '#f4efe2',
      strokeThickness: 2,
    }).setOrigin(0.5);
    this.playerTerritory = addSiegeText(scene, 0, 0, '领地 0', {
      fontFamily: SIEGE_FONTS.body,
      fontSize: 18,
      color: '#a9c7e8',
    }).setOrigin(0.5);
    this.enemyTerritory = addSiegeText(scene, 0, 0, '领地 0', {
      fontFamily: SIEGE_FONTS.body,
      fontSize: 18,
      color: '#e3a9ad',
    }).setOrigin(0.5);
    this.hintText = addSiegeText(scene, 522, 1846, '点击金色标记翻格，兵线会自动推进', {
      fontFamily: SIEGE_FONTS.body,
      fontSize: 22,
      color: '#9b927e',
      strokeThickness: 3,
    }).setOrigin(0.5);
    this.infoName = addSiegeText(scene, 522, 1808, '', {
      fontFamily: SIEGE_FONTS.title,
      fontSize: 26,
      fontStyle: 'bold',
      color: '#ffd977',
    }).setOrigin(0.5);
    this.infoDetail = addSiegeText(scene, 522, 1844, '', {
      fontFamily: SIEGE_FONTS.body,
      fontSize: 18,
      color: '#c9c0a9',
    }).setOrigin(0.5);

    this.root.add([
      this.topBar,
      this.playerPlate,
      this.enemyPlate,
      this.playerHpBar,
      this.enemyHpBar,
      this.playerHpText,
      this.enemyHpText,
      this.playerTerritory,
      this.enemyTerritory,
      this.timerCaption,
      this.timerText,
      this.phaseText,
      this.bottomBar,
      this.goldText,
      this.goldRateText,
      this.hintText,
      this.infoName,
      this.infoDetail,
    ]);

    this.drawTopBar();
    this.drawBottomBar();
    this.createPlayerPlates();
    this.createBottomButtons();
  }

  public update(match: SiegeMatch, selectedCell: number | null): void {
    const signature = `${Math.floor(match.timeMs / 100)}|${Math.floor(match.gold.player)}|${match.territory.player}|${match.territory.enemy}|${selectedCell ?? -1}|${match.status}|${match.artifacts.player.hornUsed}|${Math.floor(match.artifacts.player.hornUntilMs / 500)}`;
    if (signature === this.lastHudSignature) return;
    this.lastHudSignature = signature;

    this.timerText.setText(formatCountdown(match.durationMs - match.timeMs));
    if (match.timeMs > match.durationMs * 0.78) this.timerText.setColor('#ff9b8f');
    else this.timerText.setColor('#ffd977');
    this.phaseText.setText(this.phaseLabel(match.timeMs));
    this.updateArtifactButton(match);

    this.playerTerritory.setText(`领地 ${match.territory.player}`);
    this.enemyTerritory.setText(`领地 ${match.territory.enemy}`);
    this.goldText.setText(formatGold(match.gold.player));
    const mineIncomePerSecond = Object.values(match.buildings)
      .filter((building) => building.side === 'player' && building.kind === 'goldMine')
      .reduce(
        (sum, mine) =>
          sum +
          (SIEGE_ECONOMY.MINE_GOLD_AMOUNT + (mine.level - 1) * SIEGE_ECONOMY.MINE_GOLD_PER_LEVEL) /
            (SIEGE_ECONOMY.MINE_GOLD_INTERVAL_MS / 1000),
        0
      );
    this.goldRateText.setText(`+${(SIEGE_ECONOMY.TOWN_GOLD_PER_SECOND + mineIncomePerSecond).toFixed(1)}/秒`);

    this.drawHpBar(this.playerHpBar, match, 'player');
    this.drawHpBar(this.enemyHpBar, match, 'enemy');

    const playerTown = topTown(match, 'player');
    const enemyTown = topTown(match, 'enemy');
    this.playerHpText.setText(
      playerTown ? `${Math.max(0, Math.ceil(playerTown.hp))} / ${playerTown.maxHp}` : '城镇陷落'
    );
    this.enemyHpText.setText(
      enemyTown ? `${Math.max(0, Math.ceil(enemyTown.hp))} / ${enemyTown.maxHp}` : '城镇陷落'
    );
    this.playerHpText.setPosition(36 + 330 / 2, 128);
    this.enemyHpText.setPosition(SIEGE_WORLD.WIDTH - 36 - 330 / 2, 128);

    this.updateSelection(match, selectedCell);
  }

  public showResult(match: SiegeMatch): void {
    if (this.resultLayer) return;
    const result = match.result;
    if (!result) return;

    const won = result.winner === 'player';
    const draw = result.winner === 'draw';
    const layer = this.scene.add.container(0, 0);
    const scrim = this.scene.add.rectangle(0, 0, SIEGE_WORLD.WIDTH, SIEGE_WORLD.HEIGHT, 0x000000, 0.76);
    scrim.setOrigin(0, 0);

    if (!draw) {
      const art = this.scene.add.image(SIEGE_WORLD.WIDTH / 2, SIEGE_WORLD.HEIGHT / 2, 'siege-victory');
      art.setDisplaySize(SIEGE_WORLD.WIDTH, SIEGE_WORLD.HEIGHT);
      art.setAlpha(won ? 0.28 : 0.18);
      art.setTint(won ? 0x4a3320 : 0x202430);
      layer.add(art);
    }

    const panel = this.scene.add.graphics();
    drawOrnatePanel(panel, 96, 398, 888, 812, {
      fill: 0x141620,
      fillAlpha: 0.96,
      stroke: SIEGE_COLOR.gold,
      strokeAlpha: 0.85,
      radius: 14,
    });
    layer.add([scrim, panel]);

    const caption = addSiegeText(this.scene, 540, 440, draw ? '平局' : won ? '胜 利' : '败 北', {
      fontFamily: SIEGE_FONTS.title,
      fontSize: 86,
      fontStyle: 'bold',
      color: draw ? '#e8dcc0' : won ? '#ffd977' : '#d47c84',
      stroke: '#2a1a08',
      strokeThickness: 8,
    }).setOrigin(0.5);
    const reason = addSiegeText(this.scene, 540, 548, this.resultReason(result), {
      fontFamily: SIEGE_FONTS.body,
      fontSize: 30,
      color: '#e8dcc0',
    }).setOrigin(0.5);
    layer.add([caption, reason]);

    const rows = [
      ['领地', `${result.territory.player} : ${result.territory.enemy}`],
      ['建筑总耐久', `${Math.round(result.buildingHp.player)} : ${Math.round(result.buildingHp.enemy)}`],
      ['对局时长', formatElapsed(match.timeMs)],
    ];
    rows.forEach(([label, value], index) => {
      const y = 640 + index * 58;
      const labelText = addSiegeText(this.scene, 330, y, label, {
        fontFamily: SIEGE_FONTS.body,
        fontSize: 22,
        color: '#8f8878',
      }).setOrigin(0, 0.5);
      const valueText = addSiegeText(this.scene, 750, y, value, {
        fontFamily: SIEGE_FONTS.number,
        fontSize: 28,
        color: '#ffd977',
      }).setOrigin(1, 0.5);
      layer.add([labelText, valueText]);
    });

    const divider = this.scene.add.graphics();
    divider.lineStyle(1, SIEGE_COLOR.gold, 0.25);
    divider.lineBetween(260, 820, 820, 820);
    layer.add(divider);

    const restartButton = this.createTextButton(
      540,
      920,
      360,
      72,
      '再来一局',
      true,
      this.callbacks.onRestart
    );
    const menuButton = this.createTextButton(540, 1014, 360, 64, '返回主城', false, this.callbacks.onMenu);
    layer.add([restartButton, menuButton]);

    this.root.add(layer);
    this.resultLayer = layer;
    layer.setAlpha(0);
    this.scene.tweens.add({ targets: layer, alpha: 1, duration: 300, ease: 'Sine.easeOut' });
  }

  public hideResult(): void {
    this.resultLayer?.destroy(true);
    this.resultLayer = null;
  }

  public destroy(): void {
    this.hideResult();
    this.root.destroy(true);
  }

  private resultReason(result: NonNullable<SiegeMatch['result']>): string {
    if (result.reason === 'town') return result.winner === 'player' ? '攻陷敌方城镇' : '我方城镇被攻陷';
    if (result.reason === 'territory') {
      const diff = Math.abs(result.territory.player - result.territory.enemy);
      return `领地领先 ${diff} 格`;
    }
    if (result.reason === 'hp') return '建筑总耐久领先';
    return '势均力敌';
  }

  private drawTopBar(): void {
    const graphics = this.topBar;
    graphics.clear();
    graphics.fillGradientStyle(0x171a22, 0x171a22, 0x0d0f14, 0x0d0f14, 1);
    graphics.fillRect(0, 0, SIEGE_WORLD.WIDTH, SIEGE_LAYOUT.HUD_HEIGHT);
    graphics.fillStyle(SIEGE_COLOR.gold, 0.22);
    graphics.fillRect(0, SIEGE_LAYOUT.HUD_HEIGHT - 2, SIEGE_WORLD.WIDTH, 2);
    graphics.lineStyle(1, SIEGE_COLOR.gold, 0.16);
    graphics.lineBetween(0, 118, SIEGE_WORLD.WIDTH, 118);

    /* 中央计时两侧的装饰菱形 */
    for (const x of [430, 650]) {
      graphics.fillStyle(SIEGE_COLOR.gold, 0.4);
      graphics.fillTriangle(x - 6, 52, x, 46, x + 6, 52);
      graphics.fillTriangle(x - 6, 52, x, 58, x + 6, 52);
    }
  }

  private drawBottomBar(): void {
    const graphics = this.bottomBar;
    graphics.clear();
    graphics.fillGradientStyle(0x12141a, 0x12141a, 0x07080b, 0x07080b, 1);
    graphics.fillRect(0, SIEGE_LAYOUT.BOTTOM_TOP, SIEGE_WORLD.WIDTH, SIEGE_LAYOUT.BOTTOM_HEIGHT);
    graphics.fillStyle(SIEGE_COLOR.gold, 0.22);
    graphics.fillRect(0, SIEGE_LAYOUT.BOTTOM_TOP, SIEGE_WORLD.WIDTH, 2);

    /* 金币胶囊 */
    drawOrnatePanel(graphics, 24, 1812, 232, 58, {
      fill: 0x23262d,
      fillAlpha: 1,
      stroke: SIEGE_COLOR.goldDark,
      radius: 29,
    });
    drawCoin(graphics, 58, 1841, 17);
  }

  private createPlayerPlates(): void {
    this.playerPlate.add(this.createPlate(36, 18, 'player'));
    this.enemyPlate.add(this.createPlate(SIEGE_WORLD.WIDTH - 36 - 330, 18, 'enemy'));
    this.playerTerritory.setPosition(36 + 330 - 66, 152);
    this.enemyTerritory.setPosition(SIEGE_WORLD.WIDTH - 36 - 330 + 66, 152);
    this.root.add(this.playerTerritory);
    this.root.add(this.enemyTerritory);
  }

  private createPlate(x: number, y: number, side: Side): Phaser.GameObjects.Container {
    const container = this.scene.add.container(x, y);
    const graphics = this.scene.add.graphics();
    const color = side === 'player' ? SIEGE_COLOR.blue : SIEGE_COLOR.red;

    graphics.fillGradientStyle(0x1e2a3a, 0x1e2a3a, 0x121821, 0x121821, 0.96);
    graphics.fillRoundedRect(0, 0, 330, 70, 10);
    graphics.lineStyle(1.5, side === 'player' ? 0x6f9bc8 : 0xb06a72, 0.85);
    graphics.strokeRoundedRect(0, 0, 330, 70, 10);
    graphics.fillStyle(color, 0.16);
    graphics.fillRoundedRect(0, 0, 330, 70, 10);

    /* 头像盾牌 */
    graphics.fillStyle(side === 'player' ? 0x27445f : 0x4a2b31, 1);
    graphics.fillCircle(38, 35, 25);
    graphics.lineStyle(2, side === 'player' ? SIEGE_COLOR.blueBright : SIEGE_COLOR.redBright, 1);
    graphics.strokeCircle(38, 35, 25);
    graphics.fillStyle(SIEGE_COLOR.gold, 0.85);
    graphics.fillTriangle(38, 20, 50, 30, 38, 50);
    graphics.fillTriangle(38, 20, 26, 30, 38, 50);

    const name = addSiegeText(this.scene, 76, 20, SIEGE_SIDE_NAME[side], {
      fontFamily: SIEGE_FONTS.title,
      fontSize: 24,
      fontStyle: 'bold',
      color: side === 'player' ? '#d6e4f4' : '#f2d6d8',
    }).setOrigin(0, 0.5);
    const role = addSiegeText(this.scene, 76, 48, side === 'player' ? '恩洛斯领主' : 'AI 领主', {
      fontFamily: SIEGE_FONTS.body,
      fontSize: 16,
      color: '#8f8878',
    }).setOrigin(0, 0.5);

    container.add([graphics, name, role]);
    return container;
  }

  private drawHpBar(graphics: Phaser.GameObjects.Graphics, match: SiegeMatch, side: Side): void {
    graphics.clear();
    const town = topTown(match, side);
    const ratio = town ? hpRatio(town.hp, town.maxHp) : 0;
    const width = 330;
    const x = side === 'player' ? 36 : SIEGE_WORLD.WIDTH - 36 - width;
    const y = 98;

    graphics.fillStyle(0x000000, 0.58);
    graphics.fillRoundedRect(x, y, width, 13, 4);

    const fillWidth = Math.max(0, (width - 4) * ratio);
    graphics.fillStyle(ratio < 0.3 ? SIEGE_COLOR.hpLow : side === 'player' ? 0x6fa8d8 : 0xc06a72, 1);
    if (side === 'player') {
      graphics.fillRoundedRect(x + 2, y + 2, fillWidth, 9, 3);
    } else {
      graphics.fillRoundedRect(x + width - 2 - fillWidth, y + 2, fillWidth, 9, 3);
    }

    graphics.lineStyle(1, side === 'player' ? 0x7aa8d8 : 0xd08a90, 0.55);
    graphics.strokeRoundedRect(x, y, width, 13, 4);
  }

  private updateSelection(match: SiegeMatch, selectedCell: number | null): void {
    this.hintText.setVisible(false);
    this.infoName.setText('');
    this.infoDetail.setText('');
    this.demolishButton.setVisible(false);

    if (selectedCell === null) {
      this.hintText.setText(this.phaseHint(match.timeMs)).setVisible(true);
      return;
    }

    const cell = match.cells[selectedCell];
    if (!cell) {
      this.hintText.setVisible(true);
      return;
    }

    if (cell.buildingId) {
      const building = match.buildings[cell.buildingId];
      if (!building) return;
      const spec = BUILDING_SPECS[building.kind];
      this.infoName.setText(buildingLabel(building.kind, building.tier, building.grade));
      const owner = building.side === 'player' ? '我方' : '敌方';
      const attack = spec.attack > 0 ? ` · 攻击 ${spec.attack}` : '';
      this.infoDetail.setText(
        `${owner} · 耐久 ${Math.max(0, Math.ceil(building.hp))}/${building.maxHp}${attack}`
      );
      if (building.side === 'player' && building.kind !== 'town') {
        this.demolishButton.setVisible(true);
        this.demolishButton.setData('buildingId', building.id);
      }
      return;
    }

    if (cell.offer) {
      const labels: Record<string, string> = {
        question: '问号格',
        goldMine: '金矿标记',
        turret: '箭塔标记',
        barracksLow: '兵营 · 低阶（25）',
        barracksMid: '兵营 · 中阶（50）',
        barracksHigh: '兵营 · 高阶（100）',
        barracksTop: '兵营 · 顶阶（250）',
      };
      this.infoName.setText(labels[cell.offer.kind] ?? '未知标记');
      this.infoDetail.setText(`价格 ${cell.offer.price} 金 · 点击地块立即翻格`);
      return;
    }

    this.hintText.setText('空地 · 让兵线踩出领土后才会出现标记').setVisible(true);
  }

  private phaseLabel(timeMs: number): string {
    if (timeMs < SIEGE_PHASES.READ_MS) return '读图期 · 第一笔支出';
    if (timeMs < SIEGE_PHASES.MIN_SYSTEM_MS) return '建立最小体系';
    if (timeMs < SIEGE_PHASES.REACT_MS) return '反向决策期';
    return '决胜期 · 占地优先';
  }

  private phaseHint(timeMs: number): string {
    if (timeMs < SIEGE_PHASES.READ_MS) return '读图期：先看对手第一笔投入，再决定金矿还是兵营';
    if (timeMs < SIEGE_PHASES.MIN_SYSTEM_MS) return '最小体系：1 座金矿 + 1 座兵营，让兵线开始染地';
    if (timeMs < SIEGE_PHASES.REACT_MS) return '反向决策：他铺矿你压兵，他爆兵你守路口';
    return '决胜期：正面拆不动，就把目标切到占地';
  }

  private createBottomButtons(): void {
    this.demolishButton = this.createTextButton(770, 1841, 132, 60, '拆除', false, () => {
      const buildingId = this.demolishButton.getData('buildingId') as string | undefined;
      if (buildingId) this.callbacks.onDemolish(buildingId);
    });
    this.demolishButton.setVisible(false);

    this.menuButton = this.createTextButton(926, 1841, 132, 60, '返回主城', false, this.callbacks.onMenu);
    this.createArtifactButton();
    this.root.add([this.demolishButton, this.menuButton]);
  }

  private createArtifactButton(): void {
    const container = this.scene.add.container(1018, 1648);
    const graphics = this.scene.add.graphics();
    const draw = (hover: boolean): void => {
      graphics.clear();
      graphics.fillStyle(hover ? 0x3a2a12 : 0x201a13, 0.96);
      graphics.fillRoundedRect(-30, -44, 60, 88, 12);
      graphics.lineStyle(2, SIEGE_COLOR.gold, hover ? 1 : 0.65);
      graphics.strokeRoundedRect(-30, -44, 60, 88, 12);
      graphics.lineStyle(1, SIEGE_COLOR.goldBright, hover ? 0.35 : 0.14);
      graphics.strokeRoundedRect(-25, -39, 50, 78, 8);
      graphics.lineStyle(3, SIEGE_COLOR.gold, hover ? 0.95 : 0.7);
      graphics.beginPath();
      graphics.arc(0, -14, 14, Phaser.Math.DegToRad(190), Phaser.Math.DegToRad(350), false);
      graphics.strokePath();
      graphics.fillStyle(SIEGE_COLOR.gold, hover ? 1 : 0.8);
      graphics.fillTriangle(10, -20, 22, -27, 20, -11);
    };
    draw(false);

    this.artifactLabel = addSiegeText(this.scene, 0, 22, '号角', {
      fontFamily: SIEGE_FONTS.title,
      fontSize: 18,
      fontStyle: 'bold',
      color: '#ffd977',
    }).setOrigin(0.5);

    const zone = this.scene.add.zone(0, 0, 60, 88).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => draw(true));
    zone.on('pointerout', () => draw(false));
    zone.on('pointerdown', () => {
      this.scene.tweens.add({ targets: container, scaleX: 0.95, scaleY: 0.95, duration: 60, yoyo: true });
      this.callbacks.onArtifact();
    });

    container.add([graphics, this.artifactLabel, zone]);
    this.artifactButton = container;
    this.root.add(container);
  }

  private updateArtifactButton(match: SiegeMatch): void {
    const artifact = match.artifacts.player;
    const active = artifact.hornUntilMs > match.timeMs;
    if (active) {
      this.artifactLabel.setText('加速');
      this.artifactLabel.setColor('#8fe0a0');
      this.artifactButton.setAlpha(1);
    } else if (artifact.hornUsed) {
      this.artifactLabel.setText('已用');
      this.artifactLabel.setColor('#6f6859');
      this.artifactButton.setAlpha(0.45);
    } else {
      this.artifactLabel.setText('号角');
      this.artifactLabel.setColor('#ffd977');
      this.artifactButton.setAlpha(1);
    }
  }

  private createTextButton(
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
    primary: boolean,
    onClick: () => void
  ): Phaser.GameObjects.Container {
    const container = this.scene.add.container(x, y);
    const graphics = this.scene.add.graphics();

    const draw = (hover: boolean): void => {
      graphics.clear();
      const fill = primary ? (hover ? 0x3a2a12 : 0x2b1f10) : hover ? 0x2b303a : 0x20242c;
      const stroke = primary ? SIEGE_COLOR.gold : SIEGE_COLOR.panelStroke;
      graphics.fillStyle(fill, 1);
      graphics.fillRoundedRect(-width / 2, -height / 2, width, height, 10);
      graphics.lineStyle(2, stroke, hover ? 1 : 0.7);
      graphics.strokeRoundedRect(-width / 2, -height / 2, width, height, 10);
      graphics.lineStyle(1, SIEGE_COLOR.gold, hover ? 0.35 : 0.14);
      graphics.strokeRoundedRect(-width / 2 + 4, -height / 2 + 4, width - 8, height - 8, 7);
    };
    draw(false);

    const text = addSiegeText(this.scene, 0, 0, label, {
      fontFamily: SIEGE_FONTS.title,
      fontSize: primary ? 28 : 22,
      fontStyle: 'bold',
      color: primary ? '#ffd977' : '#c9c0a9',
    }).setOrigin(0.5);

    const zone = this.scene.add.zone(0, 0, width, height).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => draw(true));
    zone.on('pointerout', () => draw(false));
    zone.on('pointerdown', () => {
      this.scene.tweens.add({
        targets: container,
        scaleX: 0.96,
        scaleY: 0.96,
        duration: 60,
        yoyo: true,
      });
      onClick();
    });

    container.add([graphics, text, zone]);
    return container;
  }
}
