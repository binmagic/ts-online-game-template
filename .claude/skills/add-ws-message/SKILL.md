---
name: add-ws-message
description: 新增一个 Colyseus WebSocket 消息（客户端↔服务端）。涉及 core-game 常量、服务端 handler、客户端发送与集成测试四处，顺序不能颠倒。
when_to_use: 用户说「加个消息」「新增 WS 事件」「客户端要通知服务端 xxx」「加个 playerInput 之外的消息」，或任何需要新 WS_EVENT 键的改动。
---

# 新增 WebSocket 消息

顺序是有依赖的：常量先行，否则两端各写字面量，协议就散了。

## 1. 在 `@repo/core-game` 定协议

- `packages/core-game/src/constants/index.ts` 的 `WS_EVENT` 加键。**两端都只用这个常量，禁止字符串字面量。**
- 带载荷的话，在 `constants/player.ts`（或新建同级文件）加 zod schema 并导出 `z.infer` 类型，照 `InputSchema` / `InputPayload` 的样子。服务端用它校验入站数据，客户端用它构造——这是协议而非建议。
- 新文件记得接进 barrel。

## 2. 重新构建 core-game

```bash
pnpm turbo run build --filter=@repo/core-game
```

它是**编译产物**依赖，不 build 两端看不到新常量。开发期 `pnpm dev` 已带 watch。

## 3. 服务端注册 handler

放在 `apps/game-api/src/rooms/GameRoom/`：简单消息（如 ping）可直接写在 `index.ts` 的 `onCreate`；有状态或有规则的放进 `systems/` 下的系统并由房间调用。

必做的三件事：

- zod 校验入站载荷，失败即拒。参考 `systems/PlayerInput.ts` 的分层拒绝策略。
- 拒绝时走 `this.room.auth.kickClient(WS_CODE.X, ROOM_ERROR.Y, client, allowReconnection)`，**第 4 个参数必须注释说明为什么允许/不允许重连**。
- 新错误文案加到 `rooms/error.ts` 的 `ROOM_ERROR`；新关闭码加到 core-game 的 `WS_CODE`（码要共享，文案不共享）。

## 4. 客户端发送

在 `apps/desktop/src/renderer/src/game/systems/` 下的相应系统里 `this.scene.roomSystem.room?.send(WS_EVENT.X, payload)`。只有 `RoomSystem` 持有连接，其他系统一律经 `this.scene.roomSystem.room`，不要自建 client。

需要接收服务端回包就在 `RoomSystem` 里 `room.onMessage(WS_EVENT.X, ...)`；一次性等待可参考 `isConnectionAlive()` 里的 Promise + 自注销模式。

## 5. 补集成测试

在 `apps/game-api/test/integration/GameRoom.test.ts` 加用例（那里已有 27 个，挑个形状接近的照着写）。需要测试库在跑：

```bash
pnpm db:test:start && pnpm db:test:sync
pnpm turbo run test --filter=game-api
```

## 6. GEB 回环

改到的文件更新 L3 头部，`systems/` 新增文件要更新该目录 L2 的成员清单。
