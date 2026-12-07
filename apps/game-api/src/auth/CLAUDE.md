# auth/

> L2 | 父级: ../../CLAUDE.md

## 职责

身份的技术边界：把 Supabase 签发的 JWT 翻译成本服务端认得的 `User`，以及持有操作 Supabase 用户的管理端 client。**这里只做校验与翻译，不做授权决策**——「这个连接能不能进房间」由 `rooms/GameRoom/systems/Auth.ts` 判断。

## 成员清单

- `jwt.ts`: `validateJwt(authHeader)` 用 `JWT_SECRET` 验签，要求 `sub`/`email`/`exp` 齐备，并把 Supabase 的秒级 `exp` 转成毫秒存入 `User.expiresAt`（时间单位在这里统一，下游一律按毫秒比较）。校验失败**返回 `null` 并记日志，不抛**——调用方据空值决定拒绝策略。
- `client.ts`: Supabase admin client，导出 `authClient`（即 `supabase.auth.admin`）。关掉了 `autoRefreshToken` 与 `persistSession`——服务端是无状态的，不该持有会话。用的是 service role key，权限极高，不要把它透给任何客户端路径。

## 依赖方向

env 在模块加载时校验（`JWT_SECRET`、`SUPABASE_URL`、`SUPABASE_SERVICE_ROLE`），缺失即抛，让进程起不来而不是运行时才炸。被 `rooms/GameRoom/systems/Auth.ts` 与 `graphql/context.ts` 消费。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
