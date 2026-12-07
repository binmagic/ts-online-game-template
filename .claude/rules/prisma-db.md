---
paths:
  - 'apps/game-api/prisma/**'
  - 'apps/game-api/src/repo/**'
  - 'apps/game-api/prisma.config.ts'
  - 'apps/game-api/docker-compose*.yaml'
---

# Prisma 与数据库规则

## 两套库，端口不同

| 用途 | 端口      | 启动                 | 同步                |
| ---- | --------- | -------------------- | ------------------- |
| 开发 | 5432      | `pnpm db:start`      | `pnpm db:sync`      |
| 测试 | **15432** | `pnpm db:test:start` | `pnpm db:test:sync` |

都靠 docker-compose 起（Docker Desktop 必须在跑）。测试库端口硬编码在 `game-api` 的 `test:env` 脚本里。

## 改 schema 的完整动作

动了 `prisma/schema.prisma` 之后 `pnpm db:sync` 一步做三件事：生成 SQL 迁移、迁移本地库、更新类型。**只跑 `generate:db-types` 不够**，那只刷类型、不建迁移。测试库要另外 `pnpm db:test:sync`，否则集成测试跑在旧表结构上。

`src/repo/prisma-client/` 是生成产物，禁止手改（eslint 已 ignore）。

## 访问层

数据访问收敛在 `src/repo/`：`client.ts` 建连接（env 缺失即抛），领域仓储按实体分文件（如 `Profiles.ts`）。房间**不直接 import prisma client**，而是接收注入的实例——这是集成测试能塞 mock 的前提。

生产迁移由 CI 在推 `api-v*.*.*` tag 时执行 `pnpm db:deploy`。本地不要对生产库跑迁移。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
