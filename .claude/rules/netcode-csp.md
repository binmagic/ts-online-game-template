---
paths:
  - 'packages/core-game/src/calculate-movement.ts'
  - 'packages/core-game/src/check-AABB-collision.ts'
  - 'apps/game-api/src/rooms/GameRoom/systems/PlayerMovement.ts'
  - 'apps/desktop/src/renderer/src/game/systems/PlayerSystem.ts'
  - 'apps/desktop/src/renderer/src/game/systems/InputSystem.ts'
---

# 网络同步与客户端预测（CSP）

## 唯一不变量：共享同一个模拟内核

服务端权威移动（`PlayerMovement`）与客户端预测（`PlayerSystem`）调用的是**同一个** `calculateMovement`。两边算出不同结果，预测就会持续抖动。因此该函数必须：

- 纯函数、确定性，同输入必同输出
- 不碰 Phaser、不碰 Colyseus、不碰 `Date.now()`、不碰随机数
- 不依赖帧率——位移以「每 tick 像素」为单位，不是「每秒像素」

改动它等于同时改动两端行为，必须跑 `packages/core-game/test/calculate-movement.test.ts`（492 行，是全仓最密的测试）。

## 客户端 fixed tick 的顺序是契约

`scenes/Game.ts` 的 `fixedTick()` 固定为三步，**不可调换**：

1. `processReconciliation()` — 先把上一帧排队的服务端状态结算掉
2. `inputSystem.processInput()` — 采集本帧输入、带单调递增 `seq` 发给服务端
3. `playerSystem.clientSidePrediction(input)` — 本地先行预测

服务端状态是**排队延后**处理的（`handleCurrentPlayerUpdated` 只写 `pendingReconciliation`），不是收到就应用。这样 reconciliation 永远发生在 tick 开头、预测之前，避免同一帧内先预测又被回滚的视觉跳动。

## 对账只认 seq

`handleServerReconciliation` 以 `player.lastProcessedInputSeq` 为唯一 ack 依据：丢弃已确认的输入、从权威坐标重放剩余输入、只在结果与本地不符时 `forceMove`。乱序 ack 直接忽略。不要改成按时间戳或按坐标距离判断。

渲染插值与逻辑分离：`interpolateLocalPlayer` 用 `alpha = elapsedTime / FIXED_TIME_STEP` 做 lerp，当 `delta >= FIXED_TIME_STEP * 2`（一帧跑了多个 tick）时把 alpha 钉成 1 跳过插值——低帧率下本来就会步进，插值只会额外增加延迟。

远程玩家与敌人**不做预测**：只存 `serverX/serverY` 快照，每帧朝它 lerp。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
