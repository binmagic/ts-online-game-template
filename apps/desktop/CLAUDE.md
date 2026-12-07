# desktop/（包名 `demo-game`）

> L2 | 父级: ../../CLAUDE.md

## 职责

Electron 游戏客户端，也是**唯一运行游戏的 app**（Phaser 与 Colyseus SDK 只在这里）。打包成原生可执行文件，内含 Chromium 渲染游戏，并支持自动更新与深链。

**包名是 `demo-game`，不是 `desktop`**。turbo 过滤与任务引用全写 `demo-game#build`；`--filter=desktop` 会匹配零个包并假装成功。

## 成员清单

- `src/main/`: Electron 主进程。见其 L2。
- `src/preload/`: 预加载桥。见其 L2。
- `src/shared/`: 主进程与渲染进程的共享契约（IPC 通道名、视频设置类型）。两套 tsconfig 都 include 它，所以放进去的东西不能依赖任一侧的运行时。
- `src/renderer/`: React + Phaser 渲染进程。见 `src/renderer/src/` 的 L2。
- `test/`: Vitest 导入冒烟测试（无 jsdom，不能写渲染断言）。
- `electron.vite.config.ts`: 三个独立 bundle——main / preload / renderer（dev 端口 4202）。
- `vite.preview.config.ts` + `dev:siege`: 只起 renderer 的 Vite 预览，不启 Electron、不读后端 env，直接服务 `src/renderer/siege.html`（城主争锋单机试玩）。给美术与策划在没有账号/数据库的机器上跑棋盘。
- `electron-builder.yml`: 打包与签名配置（含 Windows Azure 签名字段）。
- `tsconfig.json` + `tsconfig.node.json` + `tsconfig.web.json`: project references 结构。因此本包 `check-types` 是 **`tsc --build`**，不是其他包的 `--noEmit`。
- `codegen.ts`: GraphQL codegen，操作名前缀 `Desktop_`。
- `build/` + `resources/`: 应用图标，由 `generate:app-icons` 从 `apps/web/public/` 的 PWA 图标复制而来。
- `vitest.config.ts` / `eslint.config.js` / `.env.example`。

## 依赖方向

依赖 `@repo/core-game`（schema 与网络常量）、`@repo/client-auth`（认证，带 `isDesktop` 分叉）、`@repo/ui`。**不依赖 `@repo/typescript-config`**，改用 `@electron-toolkit/tsconfig`。

env 一律 `import.meta.env.VITE_*`——**包括主进程**，这点与一般 Electron 项目相反。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
