# 事例：新增一个服务端房间系统

**照抄范本**：`apps/game-api/src/rooms/GameRoom/systems/PlayerMovement.ts`（最短最干净的系统）
**复杂度参考**：`systems/Auth.ts`（带定时器与连接生命周期的重量级系统）

## 必须照抄的结构位

```ts
import {} from /* 调参与纯函数 */ '@repo/core-game';
import { logger } from '../../../logger';
import type { GameRoom } from '../index';

export class YourSystem {
  private someState = 0; // 系统自己的状态，不塞进 room

  constructor(private room: GameRoom) {} // 参数属性注入，不写 this.room = room

  public doSomething(player: Player) {
    // 读写 this.room.state.*，调参来自 core-game
  }
}
```

要点：

- **依赖注入用参数属性**，拿到的是整个 room；需要 prisma 就用 `this.room.prisma`，不要自己 import client。
- **不 import 兄弟系统**。需要串联时由房间在 `fixedTick()` 里编排，系统之间保持互不知情。
- **调参来自 `@repo/core-game`**，本文件只留「客户端不需要知道」的参数作顶层 `const` + JSDoc（参考 `InputRateLimiter.ts` 的令牌桶参数、`PlayerInput.ts` 的队列上限）。
- 日志走 `logger.info/error({ message, data })`，`data` 带 `roomId`/`clientId`。禁止裸 `console.*`。
- 拒绝客户端时走 `this.room.auth.kickClient(code, message, client, allowReconnection)`，第 4 参注释原因。

## 接线（漏了就是死代码）

改 `apps/game-api/src/rooms/GameRoom/index.ts`：

1. 加实例字段：`private yourSystem = new YourSystem(this);`
2. 在 `fixedTick()` 里加调用点（想清楚它依赖谁的结果——现有顺序是输入→移动→战斗→敌人），或在 `onCreate()` 里注册消息 handler。
3. 若系统持有需清理的资源，在 `cleanupPlayer()` 里加清理调用（参考 `inputRateLimiter.cleanupPlayer`）。

## 收尾

- 在 `apps/game-api/test/integration/GameRoom.test.ts` 补用例。
- 更新 `systems/CLAUDE.md` 的成员清单，给新文件写 L3 头部。
