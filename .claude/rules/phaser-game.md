---
paths:
  - 'apps/desktop/src/renderer/src/game/**'
---

# Phaser 游戏层规则

## Phaser 4 没有全局 `Phaser`

v4 移除了全局对象，每个文件必须显式 import：

- 用到值（`Phaser.Math.Linear`、`Phaser.Scale.Events.RESIZE`）：`import * as Phaser from 'phaser'`
- 只用到类型：`import type * as Phaser from 'phaser'`（`objects/Player.ts`、`objects/Enemy.ts`、`objects/PunchBox.ts`、`PhaserGame.tsx` 都是这种）

## 三层分工

- **scenes/** — Phaser 生命周期（`preload`/`create`/`update`）与场景跳转。持有并编排 systems。
- **systems/** — 有状态逻辑，`constructor(private scene: Game) {}` 注入场景。每个 system **必须提供 `destroy()`**，由场景的 `cleanupScene()` 统一调用；漏了会在重进场景时留下僵尸监听。
- **objects/** — **包装** Phaser 对象而非继承它：持有 `entity` 字段并暴露语义方法（`move`/`punch`/`hit`/`destroy`）。唯一例外是 `CustomText`，它继承 `Phaser.GameObjects.Text` 并用返回 `this` 的链式 API。新建 object 跟随包装范式。

场景键、资源键、音效键一律走 `game/constants.ts` 的 `SCENE`/`ASSET`/`SOUND`，**禁止字符串字面量**。

## React ↔ Phaser 是单向两通道

- **Phaser → React**：`EventBus.emit(EVENT_BUS.X, ...)`。事件名只能取自 `EVENT_BUS` 常量。React 侧在 `pages/Game.tsx` 一个 `useEffect` 里集中订阅并在 cleanup 中退订。
- **React → Phaser**：**不走 EventBus**，走 `PhaserGameRef.scene` 直接调场景方法（如 `roomSystem.refreshToken(...)`）。

握手契约：每个场景的 `create()` **末尾必须** `EventBus.emit(EVENT_BUS.CURRENT_SCENE_READY, this)`，否则 React 侧的 ref 永远拿不到场景实例。

## 房间访问路径

只有 `RoomSystem` 拥有 Colyseus 连接，且它是 `Game` 场景上唯一的 **public** 字段（其余 system 都是 private）。其他 system 一律通过 `this.scene.roomSystem.room` 访问，不要自己 `new Client()`。

## resize 范式

每处需要响应尺寸变化的代码都照这个写：定义局部 `layout()` 闭包 → 立即调一次 → `this.scale.on(Phaser.Scale.Events.RESIZE, layout)` → `this.events.once(Phaser.Scenes.Events.SHUTDOWN, ...)` 里注销。少了最后一步会泄漏监听。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
