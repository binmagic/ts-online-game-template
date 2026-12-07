/**
 * [INPUT]: 依赖 ./types、./specs、./constants、./hex、./pathfinding、./simulation
 * [OUTPUT]: 对外重新导出 siege 子系统的全部类型、常量与纯函数
 * [POS]: siege 子包的 barrel。根 index.ts 再转出这里，客户端只从 @repo/core-game 取；
 *        新增导出必须接进本文件，否则消费方拿不到类型
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
export * from './types';
export * from './specs';
export * from './constants';
export * from './hex';
export * from './pathfinding';
export * from './simulation';
