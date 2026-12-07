# game/

> L2 | 父级: ../CLAUDE.md

## 职责

Phaser 游戏层，与 React 外壳隔离。三层分工：`scenes/` 管生命周期与跳转，`systems/` 管有状态逻辑，`objects/` 管可视实体，`siege/` 管城主争锋的视觉令牌与程序化图标。网络、预测、渲染插值都在这一层内闭合；旧版多人擂台与 Siege 单机对局共用同一个 Phaser 实例，由 MainMenu 分流。

## 成员清单

- `gameConfig.ts`: 两个入口共用的 Phaser 基础配置（`pixelArt`、`Scale.RESIZE`、arcade 零重力），不含 scene 列表。
- `main.ts`: 完整客户端入口 `StartGame(parent)`。场景顺序 Boot → Preloader → MainMenu → Game → GameOver → Siege；只有认证后的 Game 页使用它。
- `main-siege.ts`: 城主争锋独立试玩入口 `StartSiegeGame(parent)`。只注册 Boot/Preloader/MainMenu/Siege，刻意不拉旧版 Game/GameOver，因此不会经它们 import GraphQL client 与 Colyseus SDK。
- `constants.ts`: `SCENE`/`ASSET`/`SOUND` 键与游戏容器 DOM id。场景与资源一律用这些常量引用，**禁止字符串字面量**。
- `EventBus.ts`: 单例 `Phaser.Events.EventEmitter` + `EVENT_BUS` 事件名常量。**只走 Phaser → React 方向**（场景就绪、开局、开模态、toast）。
- `PhaserGame.tsx`: React 与 Phaser 的接缝组件。启动入口由 props 注入（Game 页传 `StartGame`，试玩页传 `StartSiegeGame`），`useLayoutEffect` 里建实例、卸载时 `destroy(true)`；订阅 `CURRENT_SCENE_READY` 把当前场景实例写进 `PhaserGameRef`——**React → Phaser 的调用全靠这个 ref**，不走 EventBus。React 19 把 `ref` 当普通 prop 声明在 props interface 里，没用 `forwardRef`。
- `scenes/`: 见其 L2。
- `systems/`: 见其 L2。
- `objects/`: 见其 L2。
- `siege/`: 城主争锋的设计令牌与程序化美术。见其 L2。

## 跨层契约

每个场景的 `create()` **末尾必须** `EventBus.emit(EVENT_BUS.CURRENT_SCENE_READY, this)`，否则 `PhaserGameRef.scene` 永远是 null，React 侧所有直接调用都会失效。

## 依赖方向

Phaser 4 移除了全局 `Phaser`，每个文件显式 import：用到值写 `import * as Phaser from 'phaser'`，只用类型写 `import type * as Phaser from 'phaser'`。向下依赖 `@repo/core-game` 取 schema 类型（惯例别名为 `ServerPlayer`/`ServerEnemy`）、网络常量与共享模拟函数；UI 侧只经 EventBus 通知，不直接 import React 组件。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
