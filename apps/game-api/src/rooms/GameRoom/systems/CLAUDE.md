# GameRoom/systems/

> L2 | 父级: ../../CLAUDE.md

## 职责

把房间的游戏规则按关注点切开。每个系统都是 `constructor(private room: GameRoom) {}` 注入房间的普通类，自己持有状态、自己暴露语义方法，由房间决定调用时机。系统之间**不互相引用**——需要串联时由房间在 `fixedTick()` 里编排。

## 成员清单

- `Auth.ts`: 最重的系统（~250 行）。连接生命周期的全部权威判断都在这里：`onAuth` 校验 JWT 并查 profile；`onJoin` 强制「一账号一连接」，发现旧会话就替换；`onLeave` 用 20 秒窗口的 `allowReconnection`；`setupRefreshTokenHandler` 处理续签并在 userId 变化时踢人；`startConnectionCheck` 用房间时钟定期检查 token 过期与不活跃超时。`kickClient(code, message, client, allowReconnection)` 是全房间统一的踢人出口。
- `PlayerInput.ts`: 输入消息的守门人，分层拒绝——玩家不存在→踢（不许重连）；zod 校验失败→踢；seq 重复或倒退→静默丢弃；seq 跳跃 >1→踢（合法客户端每次只 +1）；限流拒绝→丢弃但仍推进 `lastReceivedSeq` 以保序。队列上限由输入陈旧阈值换算得出，封顶玩家输入能「落后多远」。
- `InputRateLimiter.ts`: 按 sessionId 的令牌桶。容量 = 半秒的 tick 数（容忍正常突发），补充速率 = 客户端稳态发送率的 2 倍（合法客户端永不枯竭）。它只回答「允不允许」，不做踢人决定。
- `PlayerMovement.ts`: 出生点与位移。调用共享的 `calculateMovement`——与客户端预测**同一个函数**，这是预测不抖的前提。重连玩家保留原坐标，新玩家随机落点。同时在 `RESULTS` 里登记该玩家的结算条目。
- `PlayerCombat.ts`: 攻击时序与命中判定，纯服务端。按攻击冷却与伤害帧延迟推算当前是否处于伤害帧，命中用 `checkAABBCollision`。客户端不跑这套逻辑，只渲染服务端下发的伤害帧坐标作为调试框。
- `Enemies.ts`: 敌人生成与随机游走，受 `MAX_ENEMIES` 与生成间隔约束。复用同一个 `calculateMovement` 做位移。

## 依赖方向

全部参数（尺寸、速度、冷却、上限）来自 `@repo/core-game`，**不在本层写魔法数字**；只有「调参不需要客户端知道」的值才作为本文件顶层 `const` + JSDoc 保留（如输入陈旧阈值、令牌桶参数）。

新增系统的接法：加成员字段 → 在 `GameRoom/index.ts` 的 `fixedTick()`（或 `onCreate` 注册消息）里接入调用点。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
