# main/

> L2 | 父级: ../../CLAUDE.md

## 职责

Electron 主进程：拥有窗口、文件系统与 OS 集成。渲染进程要的任何 OS 能力都必须经由这里 `ipcMain.handle` 暴露，再经 preload 转成 `window.api`。

## 成员清单

- `index.ts`: 进程主干。创建无边框透明窗口（`sandbox: false`，preload 指向 `../preload/index.mjs`）；注册视频设置与退出的 `ipcMain.handle`；用单实例锁 + `second-instance`/`open-url` 处理深链唤起（Windows/Linux 走命令行参数，macOS 走 `open-url`）。
- `video-settings.ts`: 分辨率与全屏。`COMMON_RESOLUTIONS` 是候选集，实际按当前显示器尺寸过滤后返回；设置持久化到用户数据目录的 JSON 文件。
- `auto-updater.ts`: 静默自动更新。仅在 `app.isPackaged` 时生效（开发期跳过），启动即检查、之后 10 分钟轮询、发现就后台下载、下载完立即重启，进度通过 IPC 推给渲染进程。
- `register-linux-app.ts`: Linux 安装副作用——把 `.desktop` 文件与图标复制到用户目录并刷新 MIME 数据库，这是 AppImage 下深链能工作的前提。
- `vite-env.d.ts`: 声明主进程可用的 `import.meta.env`。

## 依赖方向

IPC 通道名**只能**取自 `../shared/constants.ts` 的 `ELECTRON_EVENTS`，类型取自 `../shared/types`。不依赖渲染进程的任何代码。

新增一个 IPC 能力要同步改四处：`shared/constants.ts` 加通道名 → 本目录加 `ipcMain.handle` → `preload/index.ts` 加实现 → `preload/index.d.ts` 加类型。缺一处就是类型骗人或运行时 undefined。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
