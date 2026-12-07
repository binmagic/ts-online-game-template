---
paths:
  - 'apps/game-api/src/rooms/**'
  - 'apps/game-api/src/app.config.ts'
---

# Colyseus 房间规则

**服务端是权威**。客户端发的一切都是请求，不是事实；房间状态只由服务端改写。

## 注册与注入

房间走 Colyseus 0.17 的 `defineServer`/`defineRoom`（`src/app.config.ts`），键名用 `WS_ROOM` 常量。`prisma`、`connectionCheckInterval` 这类依赖**通过 room options 注入，不在房间内 import**——集成测试正是靠这点用 `boot(makeApp({ ... }))` 塞 mock 进去。新增房间依赖继续走 options。

## 时序

两个频率不要混淆：`FIXED_TIME_STEP`（64Hz，`core-game` 常量）驱动 `fixedTick()` 里的游戏逻辑；`patchRate`（20Hz）决定状态流送给客户端的节奏。`setSimulationInterval` 跑在 patchRate 上，用累加器补齐 fixed tick，所以逻辑帧数不随网络抖动变化。

`fixedTick()` 内的顺序有意义：先逐玩家处理输入（移动→战斗），再跑敌人生成与移动。新系统插进来要想清楚它依赖谁的结果。

## 错误与踢人

- `onAuth` 里抛 `ServerError(WS_CODE.X, ROOM_ERROR.Y)`。注意：**`onAuth` 抛错不允许重连**。
- 其他位置一律 `auth.kickClient(code, message, client, allowReconnection)`。第 4 个参数显式编码重连策略，**必须注释说明为什么允许或不允许重连**——这是全仓已有的惯例，例如输入处理异常允许重连（清空输入可能自愈），主动离开不允许。
- `onUncaughtException` 只记日志，不让进程崩。
- 错误码与消息分属两处：`WS_CODE` 在 `@repo/core-game`（客户端要据此决定跳场景），`ROOM_ERROR` 文案在 `src/rooms/error.ts`（仅服务端）。

## 状态体积

房间状态越小，单房能承载的人越多。README 的压测记录显示 100 人房在 ~80 人时缓冲区溢出。往 schema 加字段前先问：这个字段能否由客户端自行推导？能推导就不要进状态。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
