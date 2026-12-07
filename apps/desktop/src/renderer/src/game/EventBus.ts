/**
 * [INPUT]: 依赖 phaser 的 Events.EventEmitter
 * [OUTPUT]: 对外提供单例 EventBus 与 EVENT_BUS 事件名常量
 * [POS]: game 层与 React 外壳之间的**单向通道（Phaser → React）**。反向调用不走这里，走 PhaserGame.tsx 暴露的
 *        PhaserGameRef.scene。被所有 scenes/systems 发射、被 pages/Game.tsx 集中订阅
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { Events } from 'phaser';

/**
 * Used to emit events between React components and Phaser scenes
 * @see https://docs.phaser.io/phaser/concepts/events
 */
export const EventBus = new Events.EventEmitter();

export const EVENT_BUS = {
  CURRENT_SCENE_READY: 'current-scene-ready',
  GAME_START: 'game-start',
  PROFILE_OPEN: 'menu-open__profile',
  SETTINGS_OPEN: 'menu-open__settings',
  COIN_OPEN: 'coin-open',
  TOAST_INFO: 'toast-info',
  TOAST_SUCCESS: 'toast-success',
  TOAST_ERROR: 'toast-error',
} as const;
