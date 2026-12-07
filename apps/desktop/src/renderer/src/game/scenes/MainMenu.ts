/**
 * [INPUT]: 依赖 phaser 的 Scene/Scale/Container，依赖 @repo/core-game 的 AuthPayload 类型，
 *          依赖 ../EventBus、../objects/CustomText、../constants 的 ASSET/SCENE、
 *          依赖 ../siege/draw 与 ../siege/theme 的金色面板/字体
 * [OUTPUT]: 对外提供 MainMenu 场景类（含 startGame({ token })）
 * [POS]: 城主争锋的主界面。参考图作暗色底，中央是标题、下方是「开始征战 / 玩法说明 / 设置」；
 *        startGame 仍保留原有 React → Phaser 的入口签名，但进入的是新的 Siege 场景而非旧版多人擂台
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import * as Phaser from 'phaser';
import type { AuthPayload } from '@repo/core-game';
import { EventBus, EVENT_BUS } from '../EventBus';
import { ASSET, SCENE } from '../constants';
import { addSiegeText, drawOrnatePanel } from '../siege/draw';
import { SIEGE_COLOR, SIEGE_FONTS, SIEGE_WORLD } from '../siege/theme';

export class MainMenu extends Phaser.Scene {
  private world!: Phaser.GameObjects.Container;
  private backdrop!: Phaser.GameObjects.Rectangle;
  private rulesLayer: Phaser.GameObjects.Container | null = null;
  private rulesVisible = false;

  constructor() {
    super(SCENE.MAIN_MENU);
  }

  create(): void {
    this.rulesLayer = null;
    this.rulesVisible = false;

    this.backdrop = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, 0x05060a, 1)
      .setOrigin(0, 0);
    this.world = this.add.container(0, 0);

    /* 底：深色渐变，避免参考图自带的 HUD 与页签抢走注意力 */
    const base = this.add.graphics();
    base.fillGradientStyle(0x111018, 0x111018, 0x05060a, 0x05060a, 1);
    base.fillRect(0, 0, SIEGE_WORLD.WIDTH, SIEGE_WORLD.HEIGHT);
    base.fillStyle(0x2b1d3a, 0.16);
    base.fillCircle(540, 700, 620);

    /* 参考图已预裁成只保留浮空城主视觉的 siege-castle.jpg，运行时直接铺上即可 */
    const art = this.add.image(0, ART_TOP, ASSET.SIEGE_CASTLE).setOrigin(0, 0);
    art.setDisplaySize(SIEGE_WORLD.WIDTH, ART_HEIGHT);

    const artShade = this.add.graphics();
    artShade.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.42, 0.42, 0.04, 0.14);
    artShade.fillRect(0, ART_TOP, SIEGE_WORLD.WIDTH, ART_HEIGHT);
    artShade.fillGradientStyle(0x05060a, 0x05060a, 0x05060a, 0x05060a, 1, 1, 0, 0);
    artShade.fillRect(0, ART_TOP, SIEGE_WORLD.WIDTH, 90);
    artShade.fillGradientStyle(0x05060a, 0x05060a, 0x05060a, 0x05060a, 0, 0, 1, 1);
    artShade.fillRect(0, ART_TOP + ART_HEIGHT - 110, SIEGE_WORLD.WIDTH, 110);

    const shade = this.add.graphics();
    shade.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.18, 0.18, 0.85, 0.92);
    shade.fillRect(0, 0, SIEGE_WORLD.WIDTH, SIEGE_WORLD.HEIGHT);

    this.world.add([base, art, artShade, shade]);
    this.drawFrame();
    this.drawTitle();
    this.drawMenuButtons();
    this.spawnEmbers();
    this.buildRulesLayer();

    this.layoutWorld();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layoutWorld, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layoutWorld, this);
    });

    EventBus.emit(EVENT_BUS.CURRENT_SCENE_READY, this);
  }

  public startGame({ token }: AuthPayload): void {
    this.scene.start(SCENE.SIEGE, { token });
  }

  private drawFrame(): void {
    const graphics = this.add.graphics();
    const artBottom = ART_TOP + ART_HEIGHT;

    /* 主视觉上下两条金线 */
    graphics.lineStyle(1, SIEGE_COLOR.gold, 0.45);
    graphics.lineBetween(40, ART_TOP, 1040, ART_TOP);
    graphics.lineBetween(40, artBottom, 1040, artBottom);
    graphics.lineStyle(1, SIEGE_COLOR.gold, 0.18);
    graphics.lineBetween(80, ART_TOP + 6, 1000, ART_TOP + 6);
    graphics.lineBetween(80, artBottom - 6, 1000, artBottom - 6);

    for (const y of [ART_TOP, artBottom]) {
      graphics.fillStyle(SIEGE_COLOR.gold, 0.6);
      for (const x of [540, 40, 1040]) {
        graphics.fillTriangle(x - 6, y, x, y - 6, x + 6, y);
        graphics.fillTriangle(x - 6, y, x, y + 6, x + 6, y);
      }
    }

    /* 两侧立柱 */
    for (const x of [26, SIEGE_WORLD.WIDTH - 26]) {
      graphics.fillStyle(0x090a0d, 0.45);
      graphics.fillRect(x - 6, ART_TOP, 12, artBottom - ART_TOP);
      graphics.lineStyle(1, SIEGE_COLOR.goldDark, 0.4);
      graphics.lineBetween(x, ART_TOP, x, artBottom);
    }
    this.world.add(graphics);
  }

  private drawTitle(): void {
    const title = addSiegeText(this, 540, 96, '城主争锋', {
      fontFamily: SIEGE_FONTS.title,
      fontSize: 92,
      fontStyle: 'bold',
      color: '#ffd977',
      stroke: '#2a1806',
      strokeThickness: 10,
      shadow: {
        offsetX: 0,
        offsetY: 6,
        color: '#000000',
        blur: 14,
        fill: true,
      },
    }).setOrigin(0.5);

    const subtitle = addSiegeText(this, 540, 184, '恩洛斯的空王座', {
      fontFamily: SIEGE_FONTS.title,
      fontSize: 32,
      color: '#e8dcc0',
      strokeThickness: 5,
    }).setOrigin(0.5);

    const tag = addSiegeText(this, 540, 230, '2D 占城 LIKE · 9×16 六边形 · 单机 AI 领主', {
      fontFamily: SIEGE_FONTS.body,
      fontSize: 18,
      color: '#b7ad95',
      strokeThickness: 4,
    }).setOrigin(0.5);

    const ornament = this.add.graphics();
    ornament.lineStyle(1, SIEGE_COLOR.gold, 0.55);
    ornament.lineBetween(300, 148, 470, 148);
    ornament.lineBetween(610, 148, 780, 148);
    ornament.fillStyle(SIEGE_COLOR.gold, 0.75);
    ornament.fillTriangle(540 - 10, 148, 540, 138, 540 + 10, 148);
    ornament.fillTriangle(540 - 10, 148, 540, 158, 540 + 10, 148);

    this.world.add([title, subtitle, tag, ornament]);

    this.tweens.add({
      targets: title,
      y: title.y - 6,
      duration: 2600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private drawMenuButtons(): void {
    const start = this.createTextButton(540, 1256, 560, 94, '开 始 征 战', true, () => {
      this.scene.start(SCENE.SIEGE);
    });
    const rules = this.createTextButton(408, 1396, 300, 66, '玩法说明', false, () => {
      this.setRulesVisible(true);
    });
    const settings = this.createTextButton(672, 1396, 300, 66, '设置', false, () => {
      EventBus.emit(EVENT_BUS.SETTINGS_OPEN);
    });

    const hint = addSiegeText(this, 540, 1510, '翻格造建筑，兵线自动推进；三分钟内攻破城镇或占领更多地块', {
      fontFamily: SIEGE_FONTS.body,
      fontSize: 20,
      color: '#a49a82',
      strokeThickness: 4,
    }).setOrigin(0.5);
    const version = addSiegeText(this, 540, 1640, 'M1 PROTOTYPE · SIEGE ENGINE v0.1', {
      fontFamily: SIEGE_FONTS.number,
      fontSize: 16,
      color: '#6f6859',
      strokeThickness: 3,
    }).setOrigin(0.5);

    this.world.add([start, rules, settings, hint, version]);
  }

  private spawnEmbers(): void {
    for (let i = 0; i < 28; i++) {
      const ember = this.add.circle(
        Phaser.Math.Between(60, SIEGE_WORLD.WIDTH - 60),
        Phaser.Math.Between(300, SIEGE_WORLD.HEIGHT - 100),
        Phaser.Math.FloatBetween(1.2, 3.2),
        SIEGE_COLOR.gold,
        Phaser.Math.FloatBetween(0.18, 0.55)
      );
      this.world.add(ember);
      ember.setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({
        targets: ember,
        y: ember.y - Phaser.Math.Between(90, 200),
        alpha: 0,
        duration: Phaser.Math.Between(3400, 7200),
        delay: Phaser.Math.Between(0, 3000),
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private buildRulesLayer(): void {
    const layer = this.add.container(0, 0);
    layer.setVisible(false);

    const scrim = this.add
      .rectangle(0, 0, SIEGE_WORLD.WIDTH, SIEGE_WORLD.HEIGHT, 0x000000, 0.78)
      .setOrigin(0, 0);
    scrim.setInteractive();
    const panel = this.add.graphics();
    drawOrnatePanel(panel, 90, 360, 900, 1120, {
      fill: 0x14161d,
      fillAlpha: 0.98,
      stroke: SIEGE_COLOR.gold,
      strokeAlpha: 0.8,
      radius: 14,
    });

    const title = addSiegeText(this, 540, 420, '玩法说明', {
      fontFamily: SIEGE_FONTS.title,
      fontSize: 48,
      fontStyle: 'bold',
      color: '#ffd977',
    }).setOrigin(0.5);

    const rules = [
      ['01', '翻格', '点击与己方建筑相邻、且与己方领土相接的金色标记，花金币翻开；翻开即永久领土。'],
      ['02', '开奖', '问号 25 金，65% 空地，但史诗 15%、传说 5%；兵营低 25、中 50、高 100、顶 250。'],
      ['03', '经济', '金币是唯一局内资源。城镇每秒 1 金；金矿每 5 秒 8 金，每级 +2；金币上限 999。'],
      ['04', '兵线', '兵营每 14 秒产 1 兵（随卡牌等级缩短），士兵沿八邻路径推进并把走过格染成己方。'],
      ['05', '战斗', '无护甲/克制/闪避；骑兵首次接敌 +50%，僧侣每秒治疗 1%，天使死亡复活一次。'],
      ['06', '胜负', '攻破敌方城镇立即获胜；三分钟到，占领地块多者胜，再比建筑总耐久。'],
      ['07', '号角', '每局可点一次：全军移速 +35%，持续 8 秒。卡在兵力交汇窗口用，别在接触前提前交。'],
    ];

    const nodes: Phaser.GameObjects.GameObject[] = [scrim, panel, title];
    rules.forEach(([number, heading, body], index) => {
      const y = 500 + index * 112;
      const numberText = addSiegeText(this, 150, y + 20, number, {
        fontFamily: SIEGE_FONTS.number,
        fontSize: 22,
        color: '#8a5a12',
      }).setOrigin(0.5);
      const headingText = addSiegeText(this, 198, y - 4, heading, {
        fontFamily: SIEGE_FONTS.title,
        fontSize: 28,
        fontStyle: 'bold',
        color: '#ffd977',
      }).setOrigin(0, 0.5);
      const bodyText = addSiegeText(this, 198, y + 34, body, {
        fontFamily: SIEGE_FONTS.body,
        fontSize: 20,
        color: '#c9c0a9',
        align: 'left',
        wordWrap: { width: 720 },
        lineSpacing: 6,
      }).setOrigin(0, 0.5);

      const divider = this.add.graphics();
      divider.lineStyle(1, SIEGE_COLOR.gold, 0.12);
      divider.lineBetween(140, y + 76, 940, y + 76);

      nodes.push(numberText, headingText, bodyText, divider);
    });

    const close = this.createTextButton(540, 1406, 320, 66, '知道了', true, () => {
      this.setRulesVisible(false);
    });
    layer.add([...nodes, close]);
    this.world.add(layer);
    this.rulesLayer = layer;
  }

  private setRulesVisible(visible: boolean): void {
    if (!this.rulesLayer || this.rulesVisible === visible) return;
    this.rulesVisible = visible;
    this.rulesLayer.setVisible(visible);
    if (visible) {
      this.rulesLayer.setAlpha(0);
      this.tweens.add({ targets: this.rulesLayer, alpha: 1, duration: 180 });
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
    const container = this.add.container(x, y);
    const graphics = this.add.graphics();

    const draw = (hover: boolean): void => {
      graphics.clear();
      const fill = primary ? (hover ? 0x3d2d12 : 0x2b1f10) : hover ? 0x282d36 : 0x1d2028;
      const stroke = primary ? SIEGE_COLOR.gold : SIEGE_COLOR.panelStroke;
      graphics.fillStyle(fill, 0.96);
      graphics.fillRoundedRect(-width / 2, -height / 2, width, height, primary ? 16 : 12);
      graphics.lineStyle(2, stroke, hover ? 1 : 0.72);
      graphics.strokeRoundedRect(-width / 2, -height / 2, width, height, primary ? 16 : 12);
      graphics.lineStyle(1, SIEGE_COLOR.gold, hover ? 0.4 : 0.16);
      graphics.strokeRoundedRect(-width / 2 + 5, -height / 2 + 5, width - 10, height - 10, primary ? 12 : 9);
    };
    draw(false);

    const text = addSiegeText(this, 0, 0, label, {
      fontFamily: SIEGE_FONTS.title,
      fontSize: primary ? 40 : 26,
      fontStyle: 'bold',
      color: primary ? '#ffd977' : '#c9c0a9',
      strokeThickness: primary ? 6 : 4,
    }).setOrigin(0.5);

    const zone = this.add.zone(0, 0, width, height).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => draw(true));
    zone.on('pointerout', () => draw(false));
    zone.on('pointerdown', () => {
      this.tweens.add({ targets: container, scaleX: 0.96, scaleY: 0.96, duration: 60, yoyo: true });
      onClick();
    });

    container.add([graphics, text, zone]);
    return container;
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
}

const ART_TOP = 260;
/** siege-castle.jpg 的原始宽高：1080×852 */
const ART_HEIGHT = 852;
