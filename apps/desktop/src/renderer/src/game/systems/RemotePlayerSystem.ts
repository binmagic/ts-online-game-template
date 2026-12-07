/**
 * [INPUT]: 依赖 phaser 的 Math.Linear，依赖 ../objects 的 Player 与 PunchBox，
 *          依赖 ./RoomSystem 的 RoomEventCallbacks 类型，依赖注入的 Game 场景
 * [OUTPUT]: 对外提供 RemotePlayerSystem 类
 * [POS]: systems 的其他玩家渲染。与 PlayerSystem 的关键差别是**不做预测**——只把服务端值存成 serverX/serverY
 *        快照，每帧朝它 lerp（速率乘 delta 以脱离帧率）。预测只对本地输入有意义，远程玩家的输入我们看不到
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import * as Phaser from 'phaser';
import { Player } from '../objects/Player';
import { PunchBox } from '../objects/PunchBox';
import type { Game } from '../scenes/Game';
import type { RoomEventCallbacks } from './RoomSystem';

/** Used to handle slight differences in player position due to interpolation of server values */
const MOVEMENT_THRESHOLD = 0.5;
/** The speed of the player in pixels per tick (independent of frame rate) */
const LERP_SPEED = 15;

interface RemotePlayer extends Player {
  serverX?: number;
  serverY?: number;
  serverAttack?: boolean;
  serverUsername?: string;
}

export class RemotePlayerSystem {
  private playerEntities: Record<string, RemotePlayer> = {};

  constructor(private scene: Game) {}

  public destroy() {
    Object.values(this.playerEntities).forEach((player) => player.destroy());
    this.playerEntities = {};
  }

  public handleRemotePlayerAdded: RoomEventCallbacks['onPlayerAdded'] = (player, sessionId) => {
    // skip the current player since we are handling via PlayerSystem
    if (sessionId === this.scene.roomSystem.room?.sessionId) return;

    this.playerEntities[sessionId] = new Player(this.scene, player.username, player.x, player.y);
  };

  public handleRemotePlayerUpdated: RoomEventCallbacks['onPlayerUpdated'] = (player, sessionId) => {
    if (sessionId === this.scene.roomSystem.room?.sessionId) return;

    const remotePlayer = this.playerEntities[sessionId];
    if (!remotePlayer) return;

    remotePlayer.serverUsername = player.username;
    remotePlayer.serverX = player.x;
    remotePlayer.serverY = player.y;
    remotePlayer.serverAttack = player.isAttacking;

    // #region FOR DEBUGGING PURPOSES
    if (player.attackDamageFrameX !== undefined && player.attackDamageFrameY !== undefined) {
      new PunchBox(this.scene, player.attackDamageFrameX, player.attackDamageFrameY, 0xff0000);
    }
    // #endregion FOR DEBUGGING PURPOSES
  };

  public handleRemotePlayerRemoved: RoomEventCallbacks['onPlayerRemoved'] = (sessionId) => {
    const foundPlayer = this.playerEntities[sessionId];
    if (foundPlayer) {
      foundPlayer.destroy();
      delete this.playerEntities[sessionId];
    }
  };

  public interpolateRemotePlayers(delta: number) {
    for (const sessionId in this.playerEntities) {
      // skip the current player since we are handling via CSP and Server Reconciliation
      if (sessionId === this.scene.roomSystem.room?.sessionId) continue;

      // interpolate all other player entities from the server
      const remotePlayer = this.playerEntities[sessionId];
      const { serverX, serverY, serverAttack, serverUsername } = remotePlayer;
      if (!serverUsername || serverX === undefined || serverY === undefined) {
        continue; // skip player if not visible
      }

      remotePlayer.nameText.setText(serverUsername);

      if (serverAttack) {
        remotePlayer.punch();
      } else {
        remotePlayer.stopPunch();
      }

      const isMovingX = Math.abs(remotePlayer.entity.x - serverX) > MOVEMENT_THRESHOLD;
      const isMovingY = Math.abs(remotePlayer.entity.y - serverY) > MOVEMENT_THRESHOLD;
      const isMoving = isMovingX || isMovingY;

      const alpha = Math.min(1, (LERP_SPEED * delta) / 1000);
      remotePlayer.move(
        {
          x: Phaser.Math.Linear(remotePlayer.entity.x, serverX, alpha),
          y: Phaser.Math.Linear(remotePlayer.entity.y, serverY, alpha),
        },
        { delta, isMoving, isMovingX, isMovingY }
      );
    }
  }
}
