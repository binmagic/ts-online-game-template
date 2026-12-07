/**
 * [INPUT]: 依赖 phaser 的键盘输入 API，依赖 @repo/core-game 的 WS_EVENT 与 InputPayload（与服务端 zod schema 同源），
 *          依赖 ../EventBus 开设置面板，依赖注入的 Game 场景访问 roomSystem
 * [OUTPUT]: 对外提供 InputSystem 类（setupInputSystem / processInput）
 * [POS]: systems 的输入采集端。封装带单调递增 seq 的 InputPayload 发给服务端，**同时把 payload 返回**给
 *        Game.fixedTick 交由 PlayerSystem 做本地预测——同一份输入既上行又本地跑，这是 CSP 的起点。
 *        seq 必须每次恰好 +1，服务端会拒绝跳跃
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import * as Phaser from 'phaser';
import { WS_EVENT, type InputPayload } from '@repo/core-game';
import type { Game } from '../scenes/Game';
import { EventBus, EVENT_BUS } from '../EventBus';

export class InputSystem {
  private inputSeq = 0;
  private cursorKeys?: Phaser.Types.Input.Keyboard.CursorKeys;
  private escapeKey?: Phaser.Input.Keyboard.Key;

  constructor(private scene: Game) {}

  public setupInputSystem() {
    this.inputSeq = 0;
    this.escapeKey = this.scene.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    this.cursorKeys = this.scene.input.keyboard?.createCursorKeys();
  }

  public processInput() {
    if (!this.scene.roomSystem.room?.connection.isOpen || !this.cursorKeys || !this.escapeKey) {
      return;
    }

    // press escape to open the settings menu
    if (this.escapeKey.isDown) {
      EventBus.emit(EVENT_BUS.SETTINGS_OPEN);
    }

    // press shift to leave the game
    if (this.cursorKeys.shift.isDown) {
      this.scene.roomSystem.room?.send(WS_EVENT.LEAVE_ROOM);
      return;
    }

    const inputPayload: InputPayload = {
      seq: this.inputSeq++,
      left: this.cursorKeys.left.isDown,
      right: this.cursorKeys.right.isDown,
      up: this.cursorKeys.up.isDown,
      down: this.cursorKeys.down.isDown,
      attack: this.cursorKeys.space.isDown,
    };
    // send the input to the server
    this.scene.roomSystem.room?.send(WS_EVENT.PLAYER_INPUT, inputPayload);

    return inputPayload;
  }
}
