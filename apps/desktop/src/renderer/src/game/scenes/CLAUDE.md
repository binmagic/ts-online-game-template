# scenes/

> L2 | 父级: ../CLAUDE.md

## 职责

Phaser 场景：拥有生命周期（`preload`/`create`/`update`）与场景跳转权。场景**不写游戏规则**，只构造 systems 并决定调用时机。

## 成员清单

- `Boot.ts`: 只加载 Preloader 自己要用的极小资源（背景图）。Boot 本身没有进度条，所以资源必须小。
- `Preloader.ts`: 加载全部游戏资源并显示进度条，顺便注册玩家动画（帧率与尺寸来自 `@repo/core-game`，不在这里写死）。
- `MainMenu.ts`: 开始菜单。按钮点击经 EventBus 通知 React（开 profile / 开设置）；`startGame({ token })` 由 React 侧经 `PhaserGameRef` 直接调入，带着认证 token 进入游戏场景。
- `Game.ts`: 核心场景，也是本层最重要的编排者。`create` 里先 `joinRoom` 失败即退回主菜单；`setupStateListeners` 是状态分发枢纽——把 `RoomSystem` 的回调扇出给四个 system（本地玩家、远程玩家、敌人、UI 列表）。`update`（随显示器帧率，30/60/120fps 不定）累加 delta 跑定频 `fixedTick`，然后做渲染插值。`fixedTick` 三步顺序是契约：`processReconciliation → processInput → clientSidePrediction`。结算数据走 GraphQL（`Desktop_GetGameResults`，`network-only`）而非 WebSocket。
- `GameOver.ts`: 结算画面，接收上一场景传入的 `gameResults`。

## 共有范式

- `create()` 末尾必须 `EventBus.emit(EVENT_BUS.CURRENT_SCENE_READY, this)`。
- 场景键只从 `../constants` 的 `SCENE` 取，构造函数里 `super(SCENE.X)`。
- 响应尺寸变化：定义局部 `layout()` 闭包 → 立即调一次 → `this.scale.on(Phaser.Scale.Events.RESIZE, layout)` → `this.events.once(Phaser.Scenes.Events.SHUTDOWN, ...)` 注销。少最后一步会泄漏监听。
- 跳场景前先 `cleanupScene()`（逐个调 system 的 `destroy()`）与 `roomSystem.cleanupRoom()`，否则重进会留下僵尸监听与对象。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
