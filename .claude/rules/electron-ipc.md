---
paths:
  - 'apps/desktop/src/main/**'
  - 'apps/desktop/src/preload/**'
  - 'apps/desktop/src/shared/**'
  - 'apps/desktop/electron.vite.config.ts'
  - 'apps/desktop/electron-builder.yml'
---

# Electron 主/预加载/渲染进程规则

## IPC 只有一条合法通路

渲染进程**绝不直接使用 `ipcRenderer`**，只调 `window.api.*`。preload 用 `contextBridge.exposeInMainWorld` 暴露类型化的 `api` 对象（`process.contextIsolated` 为假时退化为直接挂 `window`）。

新增一个 IPC 能力要改**四处**，缺一处就是类型骗人或运行时 undefined：

1. `src/shared/constants.ts` 的 `ELECTRON_EVENTS` 加通道名（通道字符串的唯一来源）
2. `src/main/index.ts` 加 `ipcMain.handle`
3. `src/preload/index.ts` 在 `api` 对象里加实现
4. `src/preload/index.d.ts` 加类型声明（它同时 `declare global` 了 `Window.api`）

`src/shared/` 是主进程与渲染进程的共享契约区，两套 tsconfig 都 include 它——放进去的东西不能依赖任一侧的运行时。

## 构建与类型检查

`electron.vite.config.ts` 产出三个独立 bundle：`main` → `dist/main`、`preload` → `dist/preload`、`renderer` → `dist/renderer`（dev 端口 4202）。

本包用 tsconfig project references（`tsconfig.node.json` 管 main/preload/shared，`tsconfig.web.json` 管 renderer），所以 `check-types` 是 **`tsc --build`** 而不是其他包的 `--noEmit`。改了跨 project 的类型要注意增量构建缓存。

## env

Electron **主进程也用 `import.meta.env.VITE_*`**（由 `main/vite-env.d.ts` 声明），不是 `process.env`。这点与一般 Electron 项目相反，别改回去。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
