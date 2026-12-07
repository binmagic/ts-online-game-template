/**
 * [INPUT]: 无依赖
 * [OUTPUT]: 对外提供 GAME_CONTAINER_ID、SCENE、ASSET、SOUND 常量
 * [POS]: game 层的键名真源。场景跳转、资源加载、音效播放一律引用这里，禁止字符串字面量；
 *        与 @repo/core-game 的常量分工是：那边放两端必须一致的协议与调参，这里放纯客户端的 Phaser 键名
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
export const GAME_CONTAINER_ID = 'game-container';

export const SCENE = {
  BOOT: 'boot',
  PRELOADER: 'preloader',
  MAIN_MENU: 'main_menu',
  GAME: 'game',
  GAME_OVER: 'game_over',
  SIEGE: 'siege',
} as const;

export const ASSET = {
  BACKGROUND: 'background',
  ENEMY: 'enemy',
  PLAYER: 'player',
  SIEGE_VICTORY: 'siege-victory',
  SIEGE_CASTLE: 'siege-castle',
} as const;

export const SOUND = {
  PUNCH: 'punch',
  ENEMY_HIT: 'enemy_hit',
} as const;
