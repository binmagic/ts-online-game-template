/**
 * [INPUT]: 依赖 phaser 的 Math.Linear 做插值，依赖 @repo/core-game 的 calculateMovement/PLAYER_SIZE/FIXED_TIME_STEP
 *          与 InputPayload、Player（别名 ServerPlayer）类型，依赖 ../objects 的 Player 与 PunchBox、../EventBus，
 *          依赖 ./RoomSystem 的 RoomEventCallbacks 类型，依赖注入的 Game 场景
 * [OUTPUT]: 对外提供 PlayerSystem 类（本地玩家的预测、对账与插值）
 * [POS]: systems 中唯一做客户端预测的系统，与服务端 PlayerMovement 共享**同一个** calculateMovement——
 *        两边算出不同结果就会持续抖动。服务端状态排队延后到下一 tick 开头才结算（pendingReconciliation），
 *        对账只认 lastProcessedInputSeq：丢弃已确认输入、从权威坐标重放剩余输入、仅在不符时 forceMove
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import * as Phaser from 'phaser';
import {
  calculateMovement,
  PLAYER_SIZE,
  FIXED_TIME_STEP,
  type InputPayload,
  type Player as ServerPlayer,
} from '@repo/core-game';
import { EventBus, EVENT_BUS } from '../EventBus';
import { Player } from '../objects/Player';
import { PunchBox } from '../objects/PunchBox';
import type { Game } from '../scenes/Game';
import type { RoomEventCallbacks } from './RoomSystem';

export class PlayerSystem {
  public currentPlayer?: Player;
  /** Position at start of last fixed tick, used for interpolation */
  private previousPosition = { x: 0, y: 0 };
  private currentPosition = { x: 0, y: 0 };
  /** The last input sequence acknowledged by the server */
  private serverAckSeq = 0;
  /** The inputs being predicted by the client */
  private pendingInputs: Array<InputPayload> = [];
  /** Queued server state for deferred reconciliation (processed on next `fixedTick`, before input) */
  private pendingReconciliation?: ServerPlayer;

  constructor(private scene: Game) {}

  public destroy() {
    this.currentPlayer?.destroy();
    this.currentPlayer = undefined;
    this.previousPosition = { x: 0, y: 0 };
    this.currentPosition = { x: 0, y: 0 };
    this.serverAckSeq = 0;
    this.pendingInputs = [];
    this.pendingReconciliation = undefined;
  }

  /** Predict and update local player state per fixed tick */
  public clientSidePrediction(inputPayload?: InputPayload) {
    // skip if no input payload or current player
    if (!inputPayload || !this.currentPlayer?.entity) return;

    // store inputs to be processed by the server reconciliation
    this.pendingInputs.push(inputPayload);

    const { attack, left, right, up, down } = inputPayload;

    if (attack) this.currentPlayer.punch();

    this.previousPosition.x = this.currentPosition.x;
    this.previousPosition.y = this.currentPosition.y;

    const newPosition = calculateMovement({ ...this.currentPosition, ...PLAYER_SIZE, left, right, up, down });
    this.currentPosition.x = newPosition.x;
    this.currentPosition.y = newPosition.y;
  }

  /** Interpolate local player between fixed ticks */
  public interpolateLocalPlayer(delta: number, elapsedTime: number) {
    if (!this.currentPlayer?.entity) return;

    const isMovingX = this.previousPosition.x !== this.currentPosition.x;
    const isMovingY = this.previousPosition.y !== this.currentPosition.y;
    const isMoving = isMovingX || isMovingY;

    /** This indicates when we are processing more than 1 tick per frame.
     * When this happens, set alpha to 1 to skip interpolation.
     * This is fine because the low frame rate will cause "stepping" regardless.
     * This will at least avoid additional lag due to interpolation. */
    const interpolationDeltaThreshold = delta >= FIXED_TIME_STEP * 2;
    /** Calculate the alpha for interpolation. A number between 0 and 1,
     * representing the percentage of the current tick that has elapsed. */
    const alpha = interpolationDeltaThreshold ? 1 : Math.min(1, elapsedTime / FIXED_TIME_STEP);

    this.currentPlayer.move(
      {
        x: Phaser.Math.Linear(this.previousPosition.x, this.currentPosition.x, alpha),
        y: Phaser.Math.Linear(this.previousPosition.y, this.currentPosition.y, alpha),
      },
      { delta, isMoving, isMovingX, isMovingY }
    );
  }

  public handleCurrentPlayerAdded: RoomEventCallbacks['onPlayerAdded'] = (player, sessionId) => {
    // skip remote players, only handle the current player here
    if (sessionId !== this.scene.roomSystem.room?.sessionId) return;

    this.currentPlayer = new Player(this.scene, player.username, player.x, player.y);
    this.previousPosition = { x: player.x, y: player.y };
    this.currentPosition = { x: player.x, y: player.y };
    this.serverAckSeq = 0;
    this.pendingInputs = [];
    this.pendingReconciliation = undefined;
    // ensure the camera is following the current player
    this.scene.cameras.main.startFollow(this.currentPlayer.entity, true, 0.1, 0.1);
    this.currentPlayer.createDebugBox();
  };

  public handleCurrentPlayerUpdated: RoomEventCallbacks['onPlayerUpdated'] = (player, sessionId) => {
    if (sessionId !== this.scene.roomSystem.room?.sessionId) return;

    this.handleDebugFieldsUpdated(player);
    this.handleKillCountUpdated(player);
    this.pendingReconciliation = player;
  };

  /** Process queued server reconciliation before predicting the next input */
  public processReconciliation() {
    if (this.pendingReconciliation) {
      this.handleServerReconciliation(this.pendingReconciliation);
      this.pendingReconciliation = undefined;
    }
  }

  private handleDebugFieldsUpdated(player: ServerPlayer) {
    if (!this.currentPlayer?.debugBox) return;

    this.currentPlayer.debugBox.x = player.x;
    this.currentPlayer.debugBox.y = player.y;

    if (player.attackDamageFrameX !== undefined && player.attackDamageFrameY !== undefined) {
      new PunchBox(this.scene, player.attackDamageFrameX, player.attackDamageFrameY, 0x0000ff);
    }
  }

  /** Shows a coin modal when the player kills an enemy */
  private handleKillCountUpdated(player: ServerPlayer) {
    if (!this.currentPlayer) return;

    if (this.currentPlayer.killCount !== player.killCount) {
      this.currentPlayer.hit();
      this.currentPlayer.killCount = player.killCount;
      EventBus.emit(EVENT_BUS.COIN_OPEN);
    }
  }

  /** Ensure Client Side Prediction is in sync with server state */
  private handleServerReconciliation(player: ServerPlayer) {
    if (!this.currentPlayer) return;

    const nextServerAckSeq = player.lastProcessedInputSeq ?? 0;
    // Ignore out-of-order acks
    if (nextServerAckSeq < this.serverAckSeq) return;

    // Update ack
    this.serverAckSeq = nextServerAckSeq;
    // drop acknowledged inputs
    while (this.pendingInputs.length && this.pendingInputs[0].seq <= nextServerAckSeq) {
      this.pendingInputs.shift();
    }

    // Determine the target position we expect given remaining inputs
    // Start from authoritative server position
    let targetPosition = { x: player.x, y: player.y };
    for (const { left, right, up, down } of this.pendingInputs) {
      targetPosition = calculateMovement({
        x: targetPosition.x,
        y: targetPosition.y,
        ...PLAYER_SIZE,
        left,
        right,
        up,
        down,
      });
    }

    // if our CSP is out of sync with the server state, sync client state with server state
    if (this.currentPosition.x !== targetPosition.x || this.currentPosition.y !== targetPosition.y) {
      this.previousPosition.x = targetPosition.x;
      this.previousPosition.y = targetPosition.y;
      this.currentPosition.x = targetPosition.x;
      this.currentPosition.y = targetPosition.y;
      this.currentPlayer.forceMove(targetPosition);
    }
  }
}
