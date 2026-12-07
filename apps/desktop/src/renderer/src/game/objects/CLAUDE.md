# objects/

> L2 | 父级: ../CLAUDE.md

## 职责

可视实体层。**包装** Phaser 对象而非继承它：持有 `entity` 字段，对外暴露语义方法（`move`/`punch`/`hit`/`destroy`），把精灵、文字、音效、调试框的协同关在类内。systems 只调语义方法，不碰 Phaser API。

## 成员清单

- `Player.ts`: 玩家视图——精灵 + 名字文字 + 音效，可选调试框。`move` 接收目标坐标与移动意图（是否在动、分轴方向）驱动动画与朝向；`forceMove` 用于对账纠偏；`punch`/`hit` 管攻击与受击表现。同时导出 `PLAYER_ANIM` 动画键供 Preloader 注册。
- `Enemy.ts`: 敌人视图，精灵 + hitbox 矩形，并持有 `serverX/serverY` 快照字段供 `EnemySystem` 插值。
- `PunchBox.ts`: 一次性调试矩形，`delayedCall` 到期自毁——调用方 new 完就不用管。
- `CustomText.ts`: **本层唯一继承 Phaser 对象的类**（`Phaser.GameObjects.Text`），提供默认样式与返回 `this` 的链式 API（`.bounce()`/`.typeWriter()`/`.makeButton()`/`.fadeIn()`/`.fadeOut()`）。所有文字都该走它，不要裸用 `scene.add.text`。
- `FpsDisplay.ts`: 自行累计帧数算 FPS，由场景每帧喂 delta。
- `PingDisplay.ts`: 定时发 ping 测 RTT，依赖 `scene.roomSystem` 发消息，是本层唯一接触网络的类。

## 约定

`import type * as Phaser from 'phaser'` 用于只需类型的文件（`Player`/`Enemy`/`PunchBox`），需要 Phaser 运行时值的用 `import * as Phaser`。尺寸与时序参数来自 `@repo/core-game`；纯视觉参数（颜色、边距、圆角、闪烁时长）留作文件顶层 `const`。

新建 object 跟随包装范式，除非确实需要继承 Phaser 的渲染行为。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
