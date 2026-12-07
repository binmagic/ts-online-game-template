# rooms/

> L2 | 父级: ../../CLAUDE.md

## 职责

Colyseus 房间层。房间类负责生命周期与时序编排，具体规则交给 `GameRoom/systems/` 下的子系统——房间自己不写游戏逻辑，只决定「什么时候调谁」。

## 成员清单

- `error.ts`: `ROOM_ERROR` 文案常量。**仅服务端使用**；与之配对的 `WS_CODE` 在 `@repo/core-game`（客户端要据码跳场景，故码在共享包、文案留在服务端）。
- `GameRoom/index.ts`: 房间类。持有共享的 `GameRoomState`，把六个子系统作为实例字段构造（各自接收 `this`）。两个频率分工明确：`FIXED_TIME_STEP`（64Hz）驱动 `fixedTick()` 的逻辑，`patchRate`（20Hz）决定状态流送节奏，用累加器把前者补齐在后者的回调里。另导出模块级 `RESULTS` map——按 `[roomId][userId]` 存结算数据供 GraphQL 读取，房间 dispose 10 秒后清除，是显式标注的临时方案。
- `GameRoom/systems/`: 子系统集合。见其 L2。

## 时序契约

`fixedTick()` 内顺序有依赖：逐玩家处理输入（移动 → 战斗）→ 敌人生成 → 敌人移动。单个玩家的输入处理包在 try/catch 里，异常时踢人而非让整个 tick 崩掉。

## 错误与重连

`onAuth` 内抛 `ServerError(WS_CODE.X, ROOM_ERROR.Y)`——注意此处抛错**不允许重连**。其他位置统一走 `auth.kickClient(code, message, client, allowReconnection)`，第 4 参显式编码重连策略且必须注释原因。`onUncaughtException` 只记日志，不崩进程。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
