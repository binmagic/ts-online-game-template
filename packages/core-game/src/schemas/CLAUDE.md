# schemas/

> L2 | 父级: ../../CLAUDE.md

## 职责

Colyseus 房间状态的结构定义。这里的每个 `@type` 字段都会被序列化并广播给房间内所有客户端——**字段是有带宽成本的**，而非自由的数据容器。

## 成员清单

- `GameRoomState.ts`: 房间根状态，两个 `MapSchema`：`players`（按 sessionId 索引）与 `enemies`（按生成 id 索引）。
- `Player.ts`: 玩家状态，刻意分成三类字段，加字段前先想清归属：
  - **带 `@type` 的**（username、坐标、朝向、攻击中、击杀数、`lastProcessedInputSeq`、调试用伤害帧坐标）会广播给客户端。`lastProcessedInputSeq` 是客户端对账的唯一依据。
  - **不带 `@type` 的**（userId、token 过期时间、输入队列、`lastReceivedSeq`、活跃时间、攻击时间、攻击计数）只存在于服务端内存，**不会外发**。敏感或纯服务端用的字段必须留在这一类，别顺手加 `@type`。
  - `lastReceivedSeq` 初始为 `-1`，这个哨兵值让 `PlayerInput` 能区分「首个输入」与「seq 跳跃」。
- `Enemy.ts`: 敌人状态，只有 id 与坐标——敌人无需预测，客户端拿快照插值即可。
- `index.ts`: barrel。

## 带宽纪律

README 的压测记录显示状态体积直接决定单房人数上限（100 人房在 ~80 人时缓冲区溢出）。加 `@type` 字段前先问：客户端能否自行推导？能推导就不要进状态。

## 依赖方向

依赖 `@colyseus/schema`（peerDep + external）与 `../constants/player` 的 `InputPayload` 类型。schema 类被服务端 `new` 出来（房间与各系统）、被客户端**仅作类型**引用（惯例别名 `ServerPlayer`/`ServerEnemy`）。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
