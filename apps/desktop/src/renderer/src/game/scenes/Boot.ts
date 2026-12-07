/**
 * [INPUT]: 依赖 phaser 的 Scene 基类与 Scale 事件，依赖 ../../assets/bg.png，依赖 ../constants 的 ASSET/SCENE
 * [OUTPUT]: 对外提供 Boot 场景类
 * [POS]: scenes 的第一个场景。Boot 自身没有进度条，所以只加载 Preloader 要用的极小资源（背景图），
 *        随后交给 Preloader 加载全部游戏资源
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import * as Phaser from 'phaser';
import background from '../../assets/bg.png';
import { ASSET, SCENE } from '../constants';

export class Boot extends Phaser.Scene {
  constructor() {
    super(SCENE.BOOT);
  }

  preload() {
    //  The Boot Scene is typically used to load in any assets you require for your Preloader, such as a game logo or background.
    //  The smaller the file size of the assets, the better, as the Boot Scene itself has no preloader.

    this.load.image(ASSET.BACKGROUND, background);
  }

  create() {
    const bg = this.add.image(0, 0, ASSET.BACKGROUND).setAlpha(0.5).setOrigin(0.5);

    const layout = () => {
      const { width, height } = this.scale;
      bg.setPosition(width / 2, height / 2).setDisplaySize(width, height);
    };

    layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, layout);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, layout);
    });

    this.scene.start(SCENE.PRELOADER);
  }
}
