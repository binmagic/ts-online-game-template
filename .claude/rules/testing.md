---
paths:
  - '**/test/**'
  - '**/vitest.config.ts'
---

# 测试规则

## 布局与命名

Vitest。测试放各包的顶层 `test/` 目录，**从不与源码同放**。命名 `<Subject>.test.ts`——即使被测对象是 `.tsx` 组件，测试文件也是 `.ts`。各包 `tsconfig.json` 把 `test` 加进 `include`，而共享 base 配置排除 `**/*.test.ts` 不参与构建。

## 全仓没有 jsdom

没有任何 `vitest.config.ts` 配 `environment: 'jsdom'`，也没装 `@testing-library/*`，测试跑在 Node 环境。所以：

- 组件测试只能是**导入冒烟测试**（断言 `toBeDefined()`），现有的 `TopNav.test.ts`、`SettingsModal.test.ts` 就是这样。
- **不要写渲染断言或用户交互断言**。真要测渲染，得先引入 jsdom 与测试库并改 vitest 配置，那是一次独立的基建决定，先问。

## 真实覆盖在哪

- `apps/game-api/test/integration/GameRoom.test.ts` — 用 `@colyseus/testing` 的 `boot(makeApp({ ... }))` 起真房间，依赖注入塞 mock。需要 15432 测试库在跑。新增房间消息或系统，在这里补用例。
- `packages/core-game/test/` — 纯函数单测，是模拟内核的安全网。改 `calculateMovement` 必须先跑它。
- `apps/game-api/test/load/` — `@colyseus/loadtest` 压测，`pnpm test:load` 打本地 preview。`pnpm test:load:prod` 打**生产服务器**，别随手跑。

跑单个文件：`cd <包目录> && pnpm vitest run test/<文件>`。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
