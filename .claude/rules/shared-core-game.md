---
paths:
  - 'packages/core-game/src/**'
  - 'packages/core-game/vite.config.ts'
  - 'pnpm-workspace.yaml'
---

# 共享包 core-game 规则

这是三个 app 的共同真源，也是唯一以**编译产物**形式被消费的包（Vite lib 模式 + `vite-plugin-dts` → `dist/`，`postinstall` 自动 build）。改完它要重新 build，消费方才看得到新类型；开发时用 `pnpm dev` 的 watch 模式。

## 什么该进来，什么不该

该进来：两端都要**完全一致**的东西——Colyseus schema、网络常量（`WS_EVENT`/`WS_CODE`/`WS_ROOM`/`API_ROUTES`）、世界与实体调参、zod 输入校验、纯模拟函数。

不该进来：只有一端用的逻辑。战斗判定与碰撞只在服务端执行（客户端只渲染服务端给的调试框），渲染相关的一律留在 desktop。往这里加东西前先问：另一端真的需要字节级一致吗？

## 约束

- 这是唯一开 `experimentalDecorators` + `useDefineForClassFields: false` 的包（`@colyseus/schema` 的 `@type(...)` 装饰器要求）。schema 类只能写在这里。
- `@colyseus/schema` 与 `zod` 是 peerDeps + Vite external，**不打进 bundle**。新增运行时依赖要同步 external 配置，否则产物重复打包。
- 常量一律 `as const` 对象或带 JSDoc 的顶层 `const`，JSDoc 要写清单位（像素 / 毫秒 / 每 tick）。全仓无 `enum`。
- 新增导出必须接进 barrel（`src/index.ts` 或 `constants/index.ts`、`schemas/index.ts`），否则消费方拿不到。
- 依赖版本只写 `"catalog:"`，真实版本改 `pnpm-workspace.yaml` 的 catalog。

## schema 字段的代价

每个 schema 字段都会乘以房间人数进入状态广播。README 压测显示状态体积直接决定单房人数上限。加字段前先确认客户端无法自行推导。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
