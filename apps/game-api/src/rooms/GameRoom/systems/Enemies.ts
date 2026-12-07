/**
 * [INPUT]: 依赖 nanoid 生成敌人 id，依赖 @repo/core-game 的 Enemy schema、calculateMovement 与
 *          MAP_SIZE/ENEMY_SIZE/ENEMY_SPAWN_RATE/MAX_ENEMIES，依赖注入的 GameRoom 读写 state.enemies
 * [OUTPUT]: 对外提供 Enemies 类（spawnEnemy / moveEnemy）
 * [POS]: GameRoom/systems 的敌人生成与游走，由房间 fixedTick 在玩家处理之后调用；复用与玩家同一个 calculateMovement，
 *        但敌人无需预测，故客户端只做快照插值
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { nanoid } from 'nanoid';
import {
  MAP_SIZE,
  ENEMY_SIZE,
  ENEMY_SPAWN_RATE,
  MAX_ENEMIES,
  calculateMovement,
  Enemy,
} from '@repo/core-game';
import type { GameRoom } from '../index';

export class Enemies {
  private lastEnemySpawnTime = 0;

  constructor(private room: GameRoom) {}

  public spawnEnemy() {
    const canSpawn = Date.now() >= this.lastEnemySpawnTime + ENEMY_SPAWN_RATE;

    if (this.room.state.enemies.size < MAX_ENEMIES && canSpawn) {
      this.lastEnemySpawnTime = Date.now();

      const enemy = new Enemy();
      enemy.id = nanoid();
      enemy.x = Math.random() * MAP_SIZE.width;
      enemy.y = Math.random() * MAP_SIZE.height;

      this.room.state.enemies.set(enemy.id, enemy);
    }
  }

  /** Move the enemies randomly */
  public moveEnemy() {
    this.room.state.enemies.forEach((enemy) => {
      const moveLeft = Boolean(Math.round(Math.random()) * 1);
      const moveUp = Boolean(Math.round(Math.random()) * 1);
      const input = { left: moveLeft, right: !moveLeft, up: moveUp, down: !moveUp };

      const { x: newX, y: newY } = calculateMovement({ ...enemy, ...ENEMY_SIZE, ...input });
      enemy.x = newX;
      enemy.y = newY;
    });
  }
}
