/**
 * [INPUT]: 依赖 phaser 的 AUTO/Scale 与 Types 类型，依赖 ./constants 的 GAME_CONTAINER_ID
 * [OUTPUT]: 对外提供 baseGameConfig（不含 scene 列表）
 * [POS]: 完整客户端与城主争锋独立试玩共用的 Phaser 基础配置。scene 列表由两个启动入口分别注入：
 *        完整入口拉旧版多人 + Siege，试玩入口只拉 Siege，从而避免试玩页经旧场景间接引入 GraphQL/Colyseus
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { AUTO, Scale, type Types } from 'phaser';
import { GAME_CONTAINER_ID } from './constants';

export const baseGameConfig: Omit<Types.Core.GameConfig, 'scene'> = {
  type: AUTO,
  parent: GAME_CONTAINER_ID,
  pixelArt: true,
  scale: {
    mode: Scale.RESIZE,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
};
