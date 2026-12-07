# core-game/

> L2 | 父级: ../../CLAUDE.md

## 职责

客户端与服务端的共享真源。凡是两端必须**字节级一致**的东西都在这里：Colyseus 状态 schema、网络协议常量、世界与实体调参、输入校验、纯模拟函数。全仓最小的包却同时承载两套玩法：旧版多人擂台与城主争锋的确定性对局内核——它是整个架构的收腰处。

## 成员清单

- `src/index.ts`: barrel，依次 re-export 下列全部内容。新增导出必须接进来，否则消费方拿不到。
- `src/types.ts`: 几何原语 `EntityPosition` / `EntitySize` / `Rectangle`，供模拟函数与碰撞判定共用。
- `src/schemas/`: Colyseus 状态定义。见其 L2。
- `src/constants/`: 网络协议与游戏调参。见其 L2。
- `src/siege/`: 城主争锋的纯确定性对局内核（六边形地图、翻格、经济、兵线、AI 决策）。见其 L2。
- `src/calculate-movement.ts`: 位移内核。**服务端权威移动与客户端预测调用的是同一个函数**，这是预测不抖的前提，因此它必须纯、确定性、不碰 Phaser/Colyseus/时间/随机数。改它必须跑 `test/calculate-movement.test.ts`（492 行，全仓最密的测试）。
- `src/check-AABB-collision.ts`: 轴对齐包围盒相交判定，当前只被服务端战斗系统使用。
- `test/`: 纯函数单测，是模拟内核的安全网。
- `vite.config.ts`: lib 模式 + `vite-plugin-dts`。`@colyseus/schema` 与 `zod` 是 external，不打进产物。
- `tsconfig.json`: **全仓唯一开 `experimentalDecorators` 且关 `useDefineForClassFields` 的配置**——`@colyseus/schema` 的 `@type(...)` 装饰器要求如此。因此 schema 类只能写在本包。

## 消费方式

这是唯一以**编译产物**形式被消费的包（`exports` 指向 `dist/`，`postinstall` 自动 build）。改完要重新 build 消费方才看得到新类型；开发期用 `pnpm dev` 的 watch 模式。对比之下 `@repo/ui` 与 `@repo/client-auth` 直接导出源码，改完即生效。

## 边界判断

往这里加东西前先问：另一端真的需要完全一致吗？只有一端用的逻辑不该进来——战斗判定与碰撞只在服务端执行，渲染相关一律留在 desktop。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
