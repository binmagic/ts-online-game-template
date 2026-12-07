# constants/

> L2 | 父级: ../../CLAUDE.md

## 职责

两端必须一致的协议与调参。这里是网络协议的词汇表，也是游戏手感的调参盘——改动任一项都同时改变服务端行为与客户端预测。

## 成员清单

- `index.ts`: barrel，另外**直接定义**了网络层常量：
  - `API_ROUTES` — Express/Apollo 路由（GraphQL、monitor、playground）
  - `WS_ROOM` — 房间注册键，服务端注册与客户端 `joinOrCreate` 共用
  - `WS_EVENT` — 消息名（ping/pong、离开房间、玩家输入、刷新 token，外加 Colyseus playground 的保留事件）
  - `WS_CODE` — 关闭码。客户端据此决定去结算、走重连还是回主菜单；与之配对的错误文案在服务端 `rooms/error.ts`（码共享、文案不共享）
  - `AuthPayload` — 入房与续签的载荷
  - 连接检查间隔、不活跃超时、重连窗口（注意单位：前两者毫秒，重连窗口是**秒**，因为 Colyseus `allowReconnection` 收秒）
- `world.ts`: `TICKS_PER_SECOND = 64` 与派生的 `FIXED_TIME_STEP`（两端定频逻辑的共同节拍）、`MAP_SIZE`。
- `player.ts`: 玩家尺寸、视野半径、动画帧率、每 tick 位移速度，以及攻击时序三件套（冷却、伤害帧延迟、单帧时长）——服务端据此判伤害帧，客户端据此播动画，必须同源。另定义 zod `InputSchema` 与派生的 `InputPayload` 类型：**服务端用它校验入站输入，客户端用它构造输入**，这是协议而非建议。
- `enemy.ts`: 敌人生成间隔、数量上限、尺寸。

## 约定

- 一律 `as const` 对象或带 JSDoc 的顶层 `const`。全仓无一个 TS `enum`，不要引入。
- JSDoc **必须写清单位**（像素 / 毫秒 / 秒 / 每 tick），这是本层最容易出错的地方。
- 速度以「每 tick 像素」而非「每秒像素」表达，使模拟与帧率解耦。
- 只有一端需要的调参不放这里——留在使用方的文件顶层 `const`（如服务端的令牌桶参数、客户端的 lerp 速率）。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
