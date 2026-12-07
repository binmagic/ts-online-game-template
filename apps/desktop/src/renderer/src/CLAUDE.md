# renderer/src/

> L2 | 父级: ../../../CLAUDE.md

## 职责

渲染进程：React 负责 UI 外壳（认证、路由、模态、设置），Phaser 负责游戏画面。两者在 `pages/Game.tsx` 交汇——它是整个客户端唯一同时持有 React 状态与 Phaser 场景引用的地方。

## 成员清单

- `main.tsx`: 挂载点与 provider 栈。顺序是 `ApolloProvider → AutoUpdateProvider → VideoSettingsProvider → AudioSettingsProvider → SplashProvider → SessionProvider(healthCheckEnabled, isDesktop) → RouterProvider`，`Toaster` 挂在栈外。插新 provider 前确认它读的 context 在它外层。
- `game/`: Phaser 游戏层。见其 L2。
- `pages/`: `Game.tsx` 是 React↔Phaser 的交汇点（订阅全部 EventBus 事件、持 `PhaserGameRef`、按模态开关切 `game.input.enabled`、同步音量）；`SiegePage.tsx` 是 `/siege` 的无鉴权试玩页，只挂 Phaser 容器并对设置事件给出轻提示；`NotFound.tsx` 在 desktop 上立即跳登录（web 版是 3 秒后回首页，有意分叉）。
- `siege-main.tsx`: 独立试玩入口的挂载点，由 `../siege.html` 加载。刻意不引入 Apollo/Supabase/Router，让美术与策划在没有后端与账号的机器上直接打开棋盘。
- `modals/`: 游戏内模态——`SettingsModal/`（含分辨率选择与版本信息）、`ProfileModal`、`CoinModal`、`NewPasswordModal`。开关状态由 URL search param 驱动（`useSearchParamFlag`）。
- `providers/`: 四个 Electron 专属 context。`AutoUpdateProvider` 收主进程推来的下载进度，`VideoSettingsProvider`/`AudioSettingsProvider` 管设置并落盘，`SplashProvider` 管启动遮罩。它们都经 `window.api` 与主进程通信。
- `router/`: `index.tsx` 路由表（auth 路由来自 `@repo/client-auth/router`，游戏页包在 `PrivateRoute` 里）、`Layout.tsx`（带设置齿轮与 logo）、`constants.ts` 的 `APP_ROUTES`、`useDeepLinks.ts`（订阅 `window.api.onDeepLink` 并转成路由跳转）。
- `graphql/`: Apollo client 与生成类型。操作名前缀 `Desktop_`。client 文件与 `apps/web` 的那份字节相同，属有意重复。
- `assets/`: 精灵图、背景、音效、glb 模型。由 Phaser 的 Preloader 加载，键名走 `game/constants.ts` 的 `ASSET`/`SOUND`。
- `theme.css`: Tailwind 入口，链式 import `@repo/client-auth/theme.css`。
- `vite-env.d.ts`: 仅引用 vite 的类型。注意 `VITE_WEBSOCKET_URL` 实际用在 `game/systems/RoomSystem.ts` 但未被任何 `ImportMetaEnv` 声明覆盖（共享声明在 `@repo/client-auth` 的 `vite-env.d.ts`）。

## 依赖方向

向下依赖 `@repo/ui`（组件、`toast`、`useSearchParamFlag`）、`@repo/client-auth/{provider,router,forms}`、`@repo/core-game`。OS 能力只经 `window.api`，**不碰 `ipcRenderer`**。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
