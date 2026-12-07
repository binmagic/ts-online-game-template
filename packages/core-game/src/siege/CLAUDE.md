# siege/

> L2 | 父级: ../../CLAUDE.md

## 职责

城主争锋的纯模拟内核：9×16 棋盘、翻格开奖、金币经济、自动兵线、建筑战斗与胜负判定。玩法判定使用八邻与切比雪夫距离，视觉仍是平顶六边形。这里**不依赖 Phaser、Colyseus、Date.now 或全局随机数**，同 seed 必然复现同一局；客户端本地对局与服务端未来权威房间跑的是同一份 `stepMatch`。表现层只读 `SiegeMatch`，绝不在这里写渲染分支。

## 成员清单

- `types.ts`: 对局词汇表。`Side` / `Terrain` / `OfferKind` / `BuildingKind` / `Rarity` 全部用 `as const` 对象表达；`SiegeMatch` 是可序列化状态，含 `seed` + `rngState` 供回放与测试。
- `specs.ts`: 配置表的结构类型（`UnitSpec` / `BuildingSpec` / `OfferSpec`）。只描述数据形状，不描述结算规则。
- `constants.ts`: 唯一调参盘。地图像素布局、经济、翻格价格阶梯与距离档权重、兵种特性倍率、对局阶段阈值、AI 节奏、7 级兵种表与建筑表集中在此；JSDoc 写清单位（毫秒 / 格 / 格每秒）。
- `hex.ts`: 几何内核。offset/axial 互转、八邻、切比雪夫距离、格心像素与像素反查格。玩法只认 col/row，像素换算全部收口在这里。
- `pathfinding.ts`: 144 格八邻 BFS。水域与建筑格不可穿越；中立障碍可穿过；推建筑时只走到敌方建筑相邻格，因此单位不会踩到建筑格上。
- `simulation.ts`: 权威推进器。`createMatch` 生成 2 格开局领土与 6 个中立标记；`purchaseOffer` 是翻格唯一入口，并把格子标为 `revealed` 防止空地问号立刻重刷；`stepMatch` 以固定 dt 推进经济、产兵、寻路、战斗与终局。v1.0 战斗为平伤，仅骑兵首击 ×1.5、僧侣每秒治疗、大天使复活一次；`useArtifact` 落地每局一次的冲锋号角。AI 的 `chooseAiPurchase` 是纯决策函数，不改状态。
- `index.ts`: barrel。根 `src/index.ts` 再转出，客户端只从 `@repo/core-game` 取。

## 边界判断

两端都要字节级一致的规则才进这里。颜色、动画、点击热区、HUD 文案一律留在 desktop 的 `game/siege/` 与 `game/systems/`。新增结果状态时优先用 `SiegeEvent` 通知表现层，不要让客户端轮询推导。

## 不变量

- `stepMatch(state, dtMs)` 的调用频率由使用方保证；内部不读取真实时间。
- 随机只走 `nextRandom(state)`；同一个 seed + 同一串输入必然得到同一局。
- 购买校验顺序即 UI 反馈优先级：无标记 → 敌方领土 → 未接己方建筑 → 已有建筑 → 金币不足。
- 已翻开的格子（`revealed`）永不重新生成标记；问号开空必须真的空着。
- 开局只有 2 格领土；主城 8 邻中前后两格保留，其余 6 格刷标识。
- 箭塔标记只在己方半场生成：玩家第 9-15 行、AI 第 0-6 行，中部隔离带不生成。
- 单位上限、产兵暂停、连续空地问号保底等防挫败规则都在模拟层，不在渲染层补。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
