# 事例：新增一个客户端 Phaser 系统

**照抄范本**：`apps/desktop/src/renderer/src/game/systems/EnemySystem.ts`（快照 + 插值的最简形态）
**其他参考**：`UISystem.ts`（纯展示、需要 resize）、`PlayerSystem.ts`（带预测与对账，最复杂）

## 必须照抄的结构位

```ts
import * as Phaser from 'phaser'; // 用到 Phaser 值；只用类型则 import type * as Phaser
import type { Game } from '../scenes/Game';
import type { RoomEventCallbacks } from './RoomSystem';

/** 本系统的调参，JSDoc 写清单位 */
const LERP_SPEED = 15;

export class YourSystem {
  private entities: Record<string, YourObject> = {};

  constructor(private scene: Game) {}

  public destroy() {
    // 必须有，否则重进场景留僵尸
    Object.values(this.entities).forEach((e) => e.destroy());
    this.entities = {};
  }

  public handleThingAdded: RoomEventCallbacks['onEnemyAdded'] = (thing) => {
    /* ... */
  };
}
```

要点：

- **`destroy()` 是强制的**，由场景的 `cleanupScene()` 调用。
- 状态回调写成**箭头函数属性**（而非方法），这样传给 `setupRoomEventListeners` 时不丢 `this`；类型从 `RoomEventCallbacks` 取。
- 访问房间一律 `this.scene.roomSystem.room`，**不要自己 `new Client()`**。
- 远程实体不做预测：存 `serverX/serverY` 快照，每帧 `Phaser.Math.Linear` 朝它 lerp，速率乘 `delta / 1000` 以脱离帧率。
- 两端都要一致的参数放 `@repo/core-game`；纯客户端手感参数留本文件顶层 `const`。
- 需要通知 React 时 `EventBus.emit(EVENT_BUS.X, ...)`，事件名必须先加进 `EVENT_BUS` 常量。

## 接线（漏了就是死代码）

改 `apps/desktop/src/renderer/src/game/scenes/Game.ts`：

1. 加实例字段：`private yourSystem = new YourSystem(this);`（除 `roomSystem` 外都是 private）
2. 在 `setupStateListeners()` 的回调对象里接上它的 handler。
3. 在 `cleanupScene()` 里加 `this.yourSystem.destroy();`
4. 需要每帧更新就在 `update()` 里调插值方法；需要定频逻辑才放进 `fixedTick()`（注意那三步顺序是契约）。

## 收尾

更新 `systems/CLAUDE.md` 成员清单，给新文件写 L3 头部。
