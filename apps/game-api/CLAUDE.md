# game-api/

> L2 | 父级: ../../CLAUDE.md

## 职责

权威游戏服务端。一个 Node 进程同时承载三个面：Colyseus WebSocket 房间（实时状态）、Apollo GraphQL（请求/响应型数据）、Express（两者的宿主与开发期工具页）。所有对游戏状态的改写都发生在这里；客户端发来的一切都是请求。

## 成员清单

- `src/index.ts`: 进程入口。校验 `PORT`（NaN 或越出 1024–49151 即抛），组装 `makeApp` 后交给 `@colyseus/tools` 的 `listen`。
- `src/app.config.ts`: 应用装配中心。用 Colyseus 0.17 的 `defineServer`/`defineRoom` 注册房间（键取 `WS_ROOM` 常量），挂 `WebSocketTransport`，并在 Express 上挂 Apollo；playground 与 monitor 只在非生产环境挂载。依赖（prisma、连接检查间隔）在这里注入房间，而非房间内 import——这是集成测试能塞 mock 的根因。
- `src/logger.ts`: 全服唯一日志出口。`logger.info/error({ message, data })` 包装 console，`data` 惯例带 `roomId`/`clientId`。注释已标明终局要接日志服务。服务端新代码禁止裸 `console.*`。
- `src/auth/`: JWT 校验与 Supabase admin client。见其 L2。
- `src/repo/`: Prisma 数据访问层。见其 L2。
- `src/graphql/`: Apollo schema 真源与 resolver。见其 L2。
- `src/rooms/`: Colyseus 房间与其子系统。见其 L2。
- `prisma/`: schema 与迁移。改完必须 `pnpm db:sync`。
- `test/`: 集成测试（`@colyseus/testing`）、GraphQL 测试、`@colyseus/loadtest` 压测。真实覆盖集中在 `test/integration/GameRoom.test.ts`。
- `ecosystem.config.cjs`: 生产 PM2 配置，由 CI 部署到 DigitalOcean droplet。
- `docker-compose.yaml` / `docker-compose-test.yaml`: 开发库（5432）与测试库（**15432**）。
- `codegen.ts`: 服务端 codegen（`typescript` + `typescript-resolvers`）。
- `vite.config.ts` / `vitest.config.ts` / `prisma.config.ts` / `eslint.config.js` / `tsconfig.json`: 构建与工具配置。

## 依赖方向

依赖 `@repo/core-game` 取 schema 与网络常量（它是真源，不要在本包复刻常量）。不被任何包依赖。env 一律 `process.env.X` 并在模块加载时校验失败即抛；**新增 env 必须同步到根 `turbo.json` 的 `tasks.build.env`**，否则构建缓存不失效。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
