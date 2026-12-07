/**
 * [INPUT]: 依赖 phaser 的 Scene 基类，依赖 @repo/core-game 的 AuthPayload 类型，
 *          依赖 ../EventBus、../objects/CustomText、../constants 的 ASSET/SCENE
 * [OUTPUT]: 对外提供 MainMenu 场景类（含 startGame({ token })）
 * [POS]: scenes 的开始菜单。菜单按钮经 EventBus 通知 React 开 profile/设置；而 startGame 是反向入口——
 *        由 React 侧经 PhaserGameRef 带着认证 token 调入，从这里进 Game 场景
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import * as Phaser from 'phaser';
import type { AuthPayload } from '@repo/core-game';
import { EventBus, EVENT_BUS } from '../EventBus';
import { CustomText } from '../objects/CustomText';
import { ASSET, SCENE } from '../constants';

export class MainMenu extends Phaser.Scene {
  constructor() {
    super(SCENE.MAIN_MENU);
  }

  create() {
    const bg = this.add.image(0, 0, ASSET.BACKGROUND).setOrigin(0.5);

    const titleText = new CustomText(this, 0, 0, 'Duck, Duck, Punch', {
      fontFamily: 'Tiny5',
      fontSize: 52,
      strokeThickness: 8,
    })
      .setOrigin(0.5)
      .fadeIn(1000);

    const startButton = new CustomText(this, 0, 0, 'Click here to start', {
      fontFamily: 'Tiny5',
      fontSize: 38,
      strokeThickness: 8,
    })
      .setOrigin(0.5)
      .makeButton('#ff00ff', () => {
        EventBus.emit(EVENT_BUS.GAME_START);
      })
      .fadeIn(1000);

    const profileButton = new CustomText(this, 0, 0, 'Profile', {
      fontFamily: 'Tiny5',
      fontSize: 38,
      strokeThickness: 8,
    })
      .setOrigin(0.5)
      .makeButton('#ff00ff', () => {
        EventBus.emit(EVENT_BUS.PROFILE_OPEN);
      })
      .fadeIn(1000);

    const settingsButton = new CustomText(this, 0, 0, 'Settings', {
      fontFamily: 'Tiny5',
      fontSize: 38,
      strokeThickness: 8,
    })
      .setOrigin(0.5)
      .makeButton('#ff00ff', () => {
        EventBus.emit(EVENT_BUS.SETTINGS_OPEN);
      })
      .fadeIn(1000);

    const layout = () => {
      const { width, height } = this.scale;
      bg.setPosition(width / 2, height / 2).setDisplaySize(width, height);

      titleText.setPosition(width / 2, height / 2 - 100);
      titleText.bounce(5, 2000);

      startButton.setPosition(width / 2, height / 2);
      profileButton.setPosition(width / 2, height / 2 + 100);
      settingsButton.setPosition(width / 2, height / 2 + 200);
    };

    layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, layout);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, layout);
    });

    EventBus.emit(EVENT_BUS.CURRENT_SCENE_READY, this);
  }

  public startGame({ token }: AuthPayload) {
    this.scene.start(SCENE.GAME, { token });
  }
}
