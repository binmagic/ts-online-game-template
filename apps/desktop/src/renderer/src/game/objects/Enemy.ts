/**
 * [INPUT]: **仅依赖 phaser 类型**（import type），依赖 @repo/core-game 的 ENEMY_SIZE，依赖 ../constants 的 ASSET
 * [OUTPUT]: 对外提供 Enemy 类（含 serverX/serverY 快照字段）
 * [POS]: objects 的敌人视图，包装精灵 + hitbox 矩形。快照字段供 EnemySystem 逐帧插值——
 *        状态的权威值在服务端，这里只持有「要插值到哪」
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type * as Phaser from 'phaser';
import { ENEMY_SIZE } from '@repo/core-game';
import { ASSET } from '../constants';

export class Enemy {
  public entity: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private hitbox: Phaser.GameObjects.Rectangle;
  public serverX?: number;
  public serverY?: number;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.entity = scene.physics.add.sprite(x, y, ASSET.ENEMY);
    this.hitbox = scene.add.rectangle(x, y, ENEMY_SIZE.width, ENEMY_SIZE.height);
    this.hitbox.setStrokeStyle(1, 0xff00ff);
  }

  public destroy() {
    this.entity.destroy();
    this.hitbox.destroy();
  }

  public move(x: number, y: number) {
    this.entity.x = x;
    this.entity.y = y;
    this.hitbox.x = x;
    this.hitbox.y = y;
  }
}
