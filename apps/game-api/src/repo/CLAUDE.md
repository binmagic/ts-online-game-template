# repo/

> L2 | 父级: ../../CLAUDE.md

## 职责

数据访问层。把 Prisma 的查询细节关在这一层内，上游拿到的是领域方法而不是 query builder。

## 成员清单

- `client.ts`: 建立 Prisma 连接（`@prisma/adapter-pg` + `DATABASE_URL`，env 缺失即抛），导出单例 `prisma`。这个单例由 `app.config.ts` 注入房间，**房间不直接 import 它**——这是集成测试能塞 mock 的前提。
- `Profiles.ts`: `ProfilesRepository`，构造时接收 `PrismaClient`。玩家档案的读写与计数都走它。新实体按同样形状加新仓储类，一个实体一个文件。
- `prisma-client/`: **生成产物**，禁止手改（eslint 已全局 ignore）。由 `pnpm generate:db-types` 产出。

## 依赖方向

依赖 `../../prisma/schema.prisma` 的结构。改了 schema 必须 `pnpm db:sync`（生成迁移 + 迁本地库 + 更新类型），测试库还要单独 `pnpm db:test:sync`，否则集成测试跑在旧表上。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
