# systems/

> L2 | 父级: ../CLAUDE.md

## 职责

客户端的有状态逻辑层。旧版多人系统 `constructor(private scene: Game) {}` 注入 Game 场景；城主争锋的两个渲染系统只依赖 `Phaser.Scene` 与传入的容器，不绑定具体场景。每个系统自己管生命周期（必须有 `destroy()`），系统间不互相 new，需要串联时经场景。

## 成员清单

- `RoomSystem.ts`: **唯一拥有 Colyseus 连接的系统**，因此是 `Game` 场景上唯一的 public 字段（其余皆 private）；其他系统一律经 `this.scene.roomSystem.room` 访问，不自建 client。职责有三层：加入/重连（先试存储的 reconnection token，失败再 `joinOrCreate`；除 Colyseus 0.17 自带的自动重连外还有一套自定义指数退避重连）；用 `getStateCallbacks` 把状态变更翻译成 `RoomEventCallbacks` 接口回调——**它不知道玩家与敌人的存在**，只负责转发；按 `WS_CODE` 决定离开后的去向（正常结束去结算、服务端错误/超时走重连、鉴权失败回主菜单）。
- `InputSystem.ts`: 采集键盘输入，封装带单调递增 `seq` 的 `InputPayload` 并发给服务端，同时把 payload 返回给调用方用于本地预测。ESC 经 EventBus 开设置，Shift 发离开房间消息。
- `PlayerSystem.ts`: 本地玩家的预测与对账。保存 `pendingInputs` 队列，服务端状态**排队延后**到下一个 fixed tick 开头才结算（`pendingReconciliation`）；对账只认 `lastProcessedInputSeq`，丢弃已确认输入后从权威坐标重放剩余输入，仅在结果不符时 `forceMove`。渲染插值按 `alpha = elapsedTime / FIXED_TIME_STEP`，一帧跑多 tick 时钉成 1 跳过插值。
- `RemotePlayerSystem.ts`: 其他玩家，**不做预测**。只把服务端值存成 `serverX/serverY/...` 快照，每帧朝它 lerp（速率与帧率无关）。
- `EnemySystem.ts`: 敌人，同样是快照 + lerp，无预测。
- `UISystem.ts`: 旧版多人擂台 HUD——地图边框与背景、相机边界、离开提示、远程玩家列表，并持有 FPS 与 Ping 显示。它在每次 `setupStateListeners` 时重建，故由场景保存为可选字段。
- `SiegeView.ts`: 城主争锋战场渲染器。地形静态层用「地形/归属/标记/建筑」签名判断是否重绘，建筑与单位各一层，事件特效一层；只读 `SiegeMatch`，不碰任何规则。点击命中交给 core-game 的 `pixelToHex`；飞行单位带金色翼标，复活与号角事件在这里做浮动反馈。
- `SiegeHud.ts`: 城主争锋三段式 HUD 与结算遮罩。顶部状态条含阶段提示，底部金币（含矿等级换算）、选中信息、拆除/号角/返回按钮、胜败面板；数值刷新节流到 100ms。按钮只回调意图，规则执行由 Siege 场景转给 core-game。

## 不变量

本地玩家的预测必须与服务端调用**同一个** `calculateMovement`（来自 `@repo/core-game`）。两边算出不同结果就会持续抖动，所以别在客户端另写一份位移逻辑。

模块内调参（lerp 速率、移动阈值、重连次数与退避）留作文件顶层 `const` + JSDoc；两端都要一致的参数必须放回 `@repo/core-game`。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
