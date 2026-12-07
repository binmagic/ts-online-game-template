/**
 * [INPUT]: 无依赖
 * [OUTPUT]: 对外提供 SEARCH_PARAMS 与 APP_ROUTES
 * [POS]: 渲染进程路由键名真源。SIEGE 指向城主争锋无鉴权试玩页，GAME 仍是登录后的主游戏页；
 *        PROFILE/NEW_PASSWORD 不是独立页面，而是用 search param 驱动模态的 shim
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
export const SEARCH_PARAMS = {
  SETTINGS: 'settings',
  PROFILE: 'editProfile',
  NEW_PASSWORD: 'newPassword',
} as const;

export const APP_ROUTES = {
  GAME: '/',
  /** 城主争锋无鉴权试玩页 */
  SIEGE: '/siege',
  /** shim to render form as a modal controlled by search params */
  PROFILE: `/?${SEARCH_PARAMS.PROFILE}=true`,
  /** shim to render form as a modal controlled by search params */
  NEW_PASSWORD: `/?${SEARCH_PARAMS.NEW_PASSWORD}=true`,
} as const;
