---
paths:
  - '**/codegen.ts'
  - '**/*.graphql'
  - 'apps/game-api/src/graphql/**'
  - 'apps/web/src/graphql/**'
  - 'apps/desktop/src/renderer/src/graphql/**'
  - 'packages/client-auth/src/graphql/**'
---

# GraphQL 规则

## 单一 schema，四份 codegen

`apps/game-api/src/graphql/schema.graphql` 是唯一真源。四个 codegen 配置都指向它：服务端用 `typescript` + `typescript-resolvers` 插件生成单文件；三个客户端（`web`、`desktop`、`client-auth`）用 `preset: 'client'` 生成 `generated-types/` 目录。

改完 schema 必须 `pnpm generate:gql-types`，否则类型与实现脱节。`generated-types/` 是产物，**禁止手改**（eslint 已 ignore）。

## 操作名必须带消费方前缀

因为三个客户端共用一套 schema，操作名冲突会让 codegen 产出错误的类型。前缀是强制的：

- `web` → `Web_GetXxx`
- `desktop` → `Desktop_GetGameResults`
- `client-auth` → `Auth_Xxx`

## 查询与 resolver

- 查询用模块作用域的 `gql` 模板字面量，调用处带显式泛型：`useQuery<XQuery, XQueryVariables>(...)`。需要绕过缓存时显式写 `fetchPolicy: 'network-only'`（如游戏结算数据）。
- resolver 失败**返回 `null`/`false` 并记日志，不抛异常**——这是全仓已有的选择，客户端据空值降级。
- 服务端 GraphQL 数据源既读 Prisma，也读房间的内存 `RESULTS` map。后者是显式标注的临时方案，拿它当长期存储前先确认生命周期（房间 dispose 10 秒后清除）。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
