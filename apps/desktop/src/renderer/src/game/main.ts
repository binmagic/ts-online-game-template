/**
 * [INPUT]: 依赖 phaser 的 Game，依赖 ./gameConfig 的 baseGameConfig，依赖 ./scenes 下六个场景类
 * [OUTPUT]: 对外提供 StartGame(parent)
 * [POS]: 完整客户端启动入口。注册 Boot → Preloader → MainMenu → Game → GameOver → Siege；
 *        只有走认证与后端的 Game 页使用它。无鉴权试玩走 ./main-siege，避免把旧版多人场景拉进试玩包
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { Game } from 'phaser';
import { baseGameConfig } from './gameConfig';
import { Boot } from './scenes/Boot';
import { Preloader } from './scenes/Preloader';
import { MainMenu } from './scenes/MainMenu';
import { Game as MainGame } from './scenes/Game';
import { GameOver } from './scenes/GameOver';
import { Siege } from './scenes/Siege';

export const StartGame = (parent: string) => {
  return new Game({
    ...baseGameConfig,
    parent,
    scene: [Boot, Preloader, MainMenu, MainGame, GameOver, Siege],
  });
};
