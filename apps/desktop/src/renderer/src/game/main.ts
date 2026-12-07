/**
 * [INPUT]: 依赖 phaser 的 Game/AUTO/Scale 与 Types 类型，依赖 ./scenes 下五个场景类、./constants 的容器 id
 * [OUTPUT]: 对外提供 StartGame(parent)
 * [POS]: game 层的启动入口与全局配置（场景注册顺序即启动顺序、pixelArt、RESIZE 缩放、arcade 零重力物理）。
 *        被 PhaserGame.tsx 在 useLayoutEffect 中调用一次
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { AUTO, Game, Scale, type Types } from 'phaser';
import { Boot } from './scenes/Boot';
import { Preloader } from './scenes/Preloader';
import { MainMenu } from './scenes/MainMenu';
import { Game as MainGame } from './scenes/Game';
import { GameOver } from './scenes/GameOver';
import { GAME_CONTAINER_ID } from './constants';

const config: Types.Core.GameConfig = {
  type: AUTO,
  parent: GAME_CONTAINER_ID,
  scene: [Boot, Preloader, MainMenu, MainGame, GameOver],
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

export const StartGame = (parent: string) => {
  return new Game({ ...config, parent });
};
