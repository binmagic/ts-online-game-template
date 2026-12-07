# graphql/

> L2 | 父级: ../../CLAUDE.md

## 职责

请求/响应型数据通道，与 WebSocket 房间互补：房间负责高频实时状态，GraphQL 负责档案读写与结算查询这类一次性请求。

## 成员清单

- `schema.graphql`: **全仓 GraphQL 的唯一真源**。四份 codegen（服务端 + web + desktop + client-auth）都指向这个文件；构建时由 `copy-files` 脚本复制进 `dist`，因为运行时要读它。
- `index.ts`: Apollo server 实例，运行时从同目录读 `schema.graphql` 作为 typeDefs。
- `context.ts`: 每请求上下文。用 `validateJwt` 解出 `user`（可为 null），并把数据源装进 `dataSources`：`profilesDb` 是 Prisma 仓储，`gameResults` 直接引用房间的内存 `RESULTS` map——代码里已标注这是便宜方案，真实用途应落库。
- `resolvers.ts`: resolver 实现。失败**返回 `null`/`false` 并记日志，不抛异常**，客户端据空值降级。
- `generated-types.ts`: 生成产物，禁止手改。

## 约定

三个客户端共用这一套 schema，所以操作名**必须带消费方前缀**（`Web_` / `Desktop_` / `Auth_`），否则 codegen 产出冲突类型。改完 schema 跑 `pnpm generate:gql-types`。

## 依赖方向

依赖 `../repo`（数据）、`../auth/jwt`（身份）、`../rooms/GameRoom` 的 `RESULTS`（结算）。被 `app.config.ts` 挂载到 Express 的 `API_ROUTES.GRAPHQL` 路径。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
