/**
 * [INPUT]: 依赖 phaser 的 Game，依赖 ./gameConfig 的 baseGameConfig，依赖 ./scenes 的 Boot/Preloader/MainMenu/Siege
 * [OUTPUT]: 对外提供 StartSiegeGame(parent)
 * [POS]: 城主争锋独立试玩入口。刻意不注册旧版 Game/GameOver，避免经 Game.ts 间接 import GraphQL client 与
 *        Colyseus SDK；因此没有 VITE_API_URL / VITE_WEBSOCKET_URL 也能打开棋盘
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { Game } from 'phaser';
import { baseGameConfig } from './gameConfig';
import { Boot } from './scenes/Boot';
import { Preloader } from './scenes/Preloader';
import { MainMenu } from './scenes/MainMenu';
import { Siege } from './scenes/Siege';

export const StartSiegeGame = (parent: string) => {
  return new Game({
    ...baseGameConfig,
    parent,
    scene: [Boot, Preloader, MainMenu, Siege],
  });
};
