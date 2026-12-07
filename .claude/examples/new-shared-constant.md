# 事例：新增共享常量 / schema 字段

**照抄范本**：`packages/core-game/src/constants/player.ts`（调参 + zod schema 的完整示范）
**schema 范本**：`packages/core-game/src/schemas/Player.ts`

## 先判断该不该放进来

只有**两端必须字节级一致**的东西才进 `@repo/core-game`。只有一端用的，留在使用方的文件顶层 `const`（服务端的令牌桶参数、客户端的 lerp 速率都是这么处理的）。

## 常量

```ts
/** 攻击冷却，一次完整攻击动画的时长（毫秒） */
export const ATTACK_COOLDOWN = 625;

/** 可选项集合一律 as const 对象，全仓无 TS enum */
export const WS_EVENT = { PING: 'ping' } as const;
```

- **JSDoc 必须写清单位**（像素 / 毫秒 / 秒 / 每 tick）——这是本层最容易出错的地方。
- 速度用「每 tick 像素」而非「每秒像素」，让模拟与帧率解耦。
- 派生值就地算出来（如 `FIXED_TIME_STEP = 1000 / TICKS_PER_SECOND`），不要在两处各写一遍。

## 带载荷的消息：配 zod schema

```ts
export const InputSchema = z.object({ seq: z.number().int().nonnegative() /* ... */ });
export type InputPayload = z.infer<typeof InputSchema>;
```

服务端用它 `safeParse` 校验入站，客户端用它的类型构造出站。两端同源，这是协议。

## schema 字段：先问要不要广播

`@type` 字段会乘以房间人数进入状态广播，直接决定单房人数上限（README 实测 100 人房在 ~80 溢出）。

- 客户端要用 → 加 `@type('number')` 等
- 纯服务端用或敏感（userId、token 过期时间、输入队列）→ **不加 `@type`**，它就只存在于服务端内存
- 客户端能自行推导的 → 不要进状态

schema 类只能写在本包（唯一开 `experimentalDecorators` 的 tsconfig）。

## 生效（漏了消费方拿不到）

1. 新文件接进 barrel：`src/index.ts` 或 `constants/index.ts` / `schemas/index.ts`
2. 重新构建：`pnpm turbo run build --filter=@repo/core-game`（`pnpm dev` 下已有 watch）
3. 纯函数或常量变更跑一遍 `pnpm turbo run test --filter=@repo/core-game`

## 收尾

更新 `constants/CLAUDE.md` 或 `schemas/CLAUDE.md` 的成员清单。
