/**
 * [INPUT]: **仅依赖 phaser 类型**（import type），依赖 @repo/core-game 的 ATTACK_SIZE
 * [OUTPUT]: 对外提供 PunchBox 类
 * [POS]: objects 的一次性调试矩形，用 delayedCall 到期自毁——调用方 new 完即不用管生命周期。
 *        被 PlayerSystem 与 RemotePlayerSystem 用来可视化服务端下发的伤害帧坐标
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type * as Phaser from 'phaser';
import { ATTACK_SIZE } from '@repo/core-game';

/** How long the punch box should be visible in ms */
const PUNCH_BOX_LIFETIME = 2000;

export class PunchBox {
  private punchBox: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene, x: number, y: number, color: number) {
    const { width, height } = ATTACK_SIZE;
    this.punchBox = scene.add.rectangle(x, y, width, height, color, 0.5).setDepth(99);

    scene.time.delayedCall(PUNCH_BOX_LIFETIME, () => {
      this.destroy();
    });
  }

  private destroy() {
    this.punchBox.destroy();
  }
}
