/**
 * [INPUT]: 依赖 @repo/core-game 的 calculateMovement 与 MAP_SIZE/PLAYER_SIZE，依赖 ../../../logger，
 *          依赖注入的 GameRoom 与其模块级 RESULTS
 * [OUTPUT]: 对外提供 PlayerMovement 类（spawnPlayer / handleInput）
 * [POS]: GameRoom/systems 的权威位移。调用的 calculateMovement 与客户端 PlayerSystem 预测用的是**同一个函数**——
 *        这是预测不抖的前提，改它等于同时改两端行为。另在 spawnPlayer 时登记该玩家的 RESULTS 结算条目
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { MAP_SIZE, PLAYER_SIZE, calculateMovement, type InputPayload, type Player } from '@repo/core-game';
import { logger } from '../../../logger';
import { RESULTS, type GameRoom } from '../index';

export class PlayerMovement {
  constructor(private room: GameRoom) {}

  public spawnPlayer(clientId: string, player: Player, isExistingPlayer: boolean) {
    logger.info({
      message: `${isExistingPlayer ? 'Reconnecting' : 'New'} player joined!`,
      data: { roomId: this.room.roomId, clientId, userName: player.username },
    });

    // existing players already have a position, so we don't need to spawn them
    if (!isExistingPlayer) {
      player.x = Math.random() * MAP_SIZE.width;
      player.y = Math.random() * MAP_SIZE.height;
    }

    this.room.state.players.set(clientId, player);

    if (!RESULTS[this.room.roomId]) RESULTS[this.room.roomId] = {};
    RESULTS[this.room.roomId][player.userId] = {
      username: player.username,
      attackCount: player.attackCount,
      killCount: player.killCount,
    };
  }

  public handleInput(player: Player, input: InputPayload) {
    if (input.left) player.isFacingRight = false;
    else if (input.right) player.isFacingRight = true;

    const newPosition = calculateMovement({
      x: player.x,
      y: player.y,
      ...PLAYER_SIZE,
      ...input,
    });

    player.x = newPosition.x;
    player.y = newPosition.y;
  }
}
