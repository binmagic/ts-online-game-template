# ts-online-game-template - 实时在线多人游戏模板（当前主玩法：城主争锋）

> 当前主玩法是「城主争锋」：2D 竖屏占城 like，单机 AI 领主，规则内核在 `packages/core-game/src/siege/`，主场景在 `apps/desktop/src/renderer/src/game/scenes/Siege.ts`。旧版多人擂台仍保留在 `scenes/Game.ts`。

TypeScript 6.0.2 + pnpm 11.16.0 + Turborepo 2 + React 19 + Phaser 4.0.0 + Colyseus 0.17 + Electron 43 + Vite 8 + Prisma 7 + Apollo 5 + Tailwind 4 + Vitest 4

<directory>
apps/desktop/ - Electron 客户端，**包名是 `demo-game`**。唯一包含 Phaser 与 Colyseus SDK 的 app，游戏只在这里跑
apps/game-api/ - Colyseus 权威服务端 + Express + Apollo GraphQL + Prisma。持有唯一的 GraphQL schema 真源
apps/web/ - 营销站/devlog/下载页，静态部署到 GitHub Pages。不含游戏，只复用 auth 与 UI
packages/core-game/ - 客户端与服务端的共享真源：Colyseus schema、网络常量、纯模拟函数。唯一以编译产物形式被消费的包
packages/client-auth/ - Supabase JWT 认证表单、SessionProvider、auth 路由。无根导出，只有子路径导出
packages/ui/ - Tailwind 主题 + Radix/shadcn 组件。直接导出 src/，改完即生效
packages/eslint-config/ - 共享 eslint 配置（base + web）。无 src、无脚本
packages/typescript-config/ - 共享 tsconfig 预设。无 src、无脚本；desktop 不用它，改用 @electron-toolkit/tsconfig
docs/ - 策划文档（需求真源）。`docs/references/` 是各策划文档引用的参考素材，非需求；整个目录不参与构建
</directory>

<config>
turbo.json - 任务图。质量门禁靠依赖关系编码：lint 依赖 check-types，test 依赖 lint，build 依赖 test
pnpm-workspace.yaml - workspace 范围 + **catalog（全仓依赖版本的唯一来源）**
.nvmrc - `lts/krypton`（别名，用 `nvm use` 对齐；CI 固定 node 24）
.prettierrc - printWidth 110、单引号、trailingComma es5。作为 eslint error 强制执行
README.md - 641 行，主体是部署教程（签名证书/DigitalOcean/PM2/Caddy）。查部署细节去那里
</config>

## Commands

命令**一律从仓库根运行**，由 turbo 编排跨包顺序。

| 用途                | 命令                                                                       |
| ------------------- | -------------------------------------------------------------------------- |
| 首次启动            | `pnpm i && pnpm db:start && pnpm db:sync && pnpm dev`                      |
| 全量 CI 检查        | `pnpm test`（链条：类型生成 → check-types → lint → test）                  |
| 仅类型检查          | `pnpm check-types`                                                         |
| 单包测试            | `pnpm turbo run test --filter=game-api`                                    |
| 单个测试文件        | `cd packages/core-game && pnpm vitest run test/calculate-movement.test.ts` |
| 单机试玩            | `pnpm --filter demo-game dev:siege`，开 `http://localhost:4202/siege.html` |
| 启测试库            | `pnpm db:test:start && pnpm db:test:sync`                                  |
| 改完 schema.prisma  | `pnpm db:sync`                                                             |
| 改完 schema.graphql | `pnpm generate:gql-types`                                                  |
| Electron 构建发癫   | `pnpm install:clean`                                                       |

开发期地址：web `:4200`、desktop renderer `:4202`、API `:4204`（Colyseus playground `/`、monitor `/monitor`、GraphQL `/graphql`）、dev 库 `postgresql://guest:guest@localhost:5432/game_db`。城主争锋单机试玩在 `:4202/siege.html`（无需账号与后端）。

## Gotchas

- `apps/desktop` 的包名是 **`demo-game`**。turbo 过滤与任务引用全写 `demo-game#build`；写 `--filter=desktop` 会匹配零个包并**假装成功**。
- `pnpm test` 不起测试库必然失败。`game-api` 的 `test:env` 把 `DATABASE_URL` 硬编码到端口 **15432**（dev 库是 5432，两套库互不相干）。
- 根脚本 `pnpm ci:all-checks` 是**死脚本**：turbo.json 里没有这个 task，也没有任何包定义它，跑了等于空转。全量检查用 `pnpm test`。
- 依赖版本只能写 `"catalog:"`，真实版本改 `pnpm-workspace.yaml`。Phaser 固定 `4.0.0`（无 `^`，大版本行为差异大）。
- `@repo/core-game` 是**编译产物**依赖（Vite lib + dts，`postinstall` 自动 build）。改了它要重新 build，消费方才看得到新类型。`@repo/ui`、`@repo/client-auth` 直接导出源码，改完即生效。
- 生成物禁止手改：`**/generated-types/**`、`**/prisma-client/**`（eslint 已全局 ignore）。
- **没有 `@/` 路径别名**，所有 tsconfig 都没配 `paths`。包内用相对路径，跨包用 `@repo/*` 包名。
- 新增 `apps/game-api/.env` 变量**必须**同步到 `turbo.json` 的 `tasks.build.env`，否则缓存不失效。`VITE_` 前缀变量 turbo 自动推断，不用加。
- `pnpm test:load:prod` 打的是**生产服务器** `api.ts-game.online`，别随手跑。
- `demo-game` 的生产构建**必须有** `apps/desktop/.env` 的 `VITE_API_URL` / `VITE_WEBSOCKET_URL` 等值。缺 env 时 Vite 把它们替换成 `undefined`，入口里的「未设置即抛错」被 Rollup 当成无条件 throw，后续应用代码整段 tree-shake 掉——构建仍显示成功，但产物只剩依赖，页面不会挂载。
- Turbo TUI 是交互式的：按 `i` 进入交互，`ctrl+z` 退出。

## Conventions

- **eslint 强制项**（违反即 error）：必须 `import type`（`consistent-type-imports`）；类型定义只用 `interface`，`type` 仅用于联合/推导/别名（`consistent-type-definitions`）；未使用参数以 `_` 开头（故有 `onAuth(_: Client, __: unknown, context)` 这种签名）。
- **常量范式**：`export const NAME = { KEY: value } as const;`。全仓没有一个 TS `enum`，不要引入。模块内调参留在文件头部 `const` + JSDoc 说明单位与来由。
- **组件**：箭头函数 const，无 `default` 导出；props interface 紧贴组件上方声明。React 19 把 `ref` 当普通 prop，不用 `forwardRef`。
- **类**：用 TS 参数属性注入依赖——服务端 `constructor(private room: GameRoom) {}`，客户端 `constructor(private scene: Game) {}`。
- **日志（现状不对称，别当成理想）**：服务端一律 `logger.info/error({ message, data })`（`apps/game-api/src/logger.ts`），`data` 惯例带 `roomId`/`clientId`；新服务端代码禁止裸 `console.*`。客户端**没有 logger**，现状是裸 `console.error`。
- **env 校验**：模块加载即失败——`if (!X) throw new Error('X is not set')`。服务端读 `process.env.X`；客户端与 Electron 主进程都读 `import.meta.env.VITE_*`。
- **注释**：中文，JSDoc 挂在导出成员上解释「为什么」与单位，不复述签名。调试代码用 `// #region FOR DEBUGGING PURPOSES` 围起来。

## GEB 回环

改完代码按序自检，三层任一不同步即视为未完成：

1. **L3** — 改动文件的头部契约（`[INPUT]`/`[OUTPUT]`/`[POS]`）是否还准确？依赖或导出变了必须改。缺头部的业务文件顺手补上。
2. **L2** — 所在目录的 `CLAUDE.md` 成员清单是否包含新文件、是否残留已删文件？
3. **L1** — 本文件的 `<directory>`/技术栈是否因新增顶级模块或换栈而过时？

新建目录必须同时创建该目录的 L2 `CLAUDE.md`。分路径的细则在 `.claude/rules/`，碰到对应文件时会自动加载。
