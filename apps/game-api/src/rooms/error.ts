/**
 * [INPUT]: 无依赖
 * [OUTPUT]: 对外提供 ROOM_ERROR 错误文案常量
 * [POS]: rooms 的错误文案真源，仅服务端可见；与之配对的 WS_CODE 关闭码在 @repo/core-game（码共享给客户端、文案不共享）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
export const ROOM_ERROR = {
  INVALID_TOKEN: 'Invalid or expired token',
  USER_ID_CHANGED: 'userId changed during token refresh',
  CONNECTION_NOT_FOUND: 'Connection not found',
  NEW_CONNECTION_FOUND: 'A new connection has been made for this user',
  PROFILE_NOT_FOUND: 'Profile not found',
  TOKEN_EXPIRED: 'Token has expired',
  PLAYER_INACTIVITY: 'Player kicked for inactivity',
  INVALID_PAYLOAD: 'Invalid message payload',
  INTERNAL_SERVER_ERROR: 'Internal server error',
} as const;
