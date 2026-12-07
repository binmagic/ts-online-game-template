---
name: local-env-setup
description: 从零把本地开发环境跑起来——三份 .env、Docker 数据库、node 版本对齐。用于首次 clone 后、或 dev/test 起不来时排查环境。
when_to_use: 用户说「跑不起来」「怎么启动」「环境配置」「db 连不上」「JWT_SECRET is not set」「新机器 setup」，或任何缺 env / 缺库导致的启动失败。
---

# 本地环境搭建

## 1. 前置

- **Docker Desktop 必须在运行**（数据库靠 docker-compose）。
- node 版本对齐 `.nvmrc`：`nvm use`。注意里面写的是别名 `lts/krypton` 而非具体版本号，CI 固定在 node 24。
- `npm i -g pnpm`（本仓库钉在 pnpm 11.16.0）。

## 2. 三份 .env

各 app 的 env 是**有意分开**的，防止敏感值跨 app 泄漏。从各自的 `.env.example` 复制：

| 文件                 | 需要什么                                                                                                                            |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `apps/game-api/.env` | Supabase 的 `JWT_SECRET`、`SUPABASE_URL`、`SUPABASE_SERVICE_ROLE`（service role 权限极高，只留服务端）；`DATABASE_URL`；`PORT=4204` |
| `apps/web/.env`      | `VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY`、`VITE_API_URL`、`VITE_PUBLIC_WEB_BASE_URL`、`VITE_DEEP_LINK_PROTOCOL`                |
| `apps/desktop/.env`  | 同 web，外加 `VITE_WEBSOCKET_URL=ws://localhost:4204`；签名相关的变量开发期留空即可                                                 |

Supabase 的值在控制台 `Project Settings > API Keys`。另需在 `Authentication > URL Configuration` 加 Redirect URL `http://localhost:4200/auth/redirect*`，否则邮件链接回跳失败。

缺 env 的表现是**进程启动即抛**（代码里一律 `if (!X) throw`），报错信息会直接点名变量。

## 3. 起库

两套库，端口不同，互不相干：

```bash
pnpm db:start        # 开发库 :5432
pnpm db:sync         # 生成迁移 + 迁库 + 更新类型

pnpm db:test:start   # 测试库 :15432（跑 pnpm test 必需）
pnpm db:test:sync
```

## 4. 起服务

```bash
pnpm dev
```

跑起来应看到：web `:4200`、desktop 原生窗口、Colyseus playground `:4204/`、monitor `:4204/monitor`、GraphQL `:4204/graphql`。

## 常见故障

- **`pnpm test` 失败且报数据库连接** → 测试库没起或没同步，见上面第 3 步。
- **Electron 起不来或构建炸，但之前是好的** → `pnpm install:clean`。
- **Turbo TUI 不响应键盘** → 按 `i` 进交互模式，`ctrl+z` 退出。
- **改了 schema 后类型没变** → `pnpm db:sync`（只跑 `generate:db-types` 不建迁移）；改了 GraphQL schema 跑 `pnpm generate:gql-types`。
- **改了 `@repo/core-game` 消费方没反应** → 它是编译产物依赖，要 build；`pnpm dev` 下有 watch。
