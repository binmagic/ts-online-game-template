# client-auth/

> L2 | 父级: ../../CLAUDE.md

## 职责

客户端认证的全部实现，被 web 与 desktop 共用。它自带 Supabase client、自带 Apollo client、自带一套生成的 GraphQL 类型——是个相当自治的包，装上就能用。平台差异不在消费方判断，而由本包内部分叉。

## 成员清单

- `src/provider/`: `SessionProvider` + `useSession` + `Profile` 类型（`SessionContext.tsx`）、`supabase-client.ts`、`constants.ts`。Provider 接 `healthCheckEnabled` 与 `isDesktop` 两个 flag——**平台差异的唯一开关**，desktop 两个都开，web 都不开。
- `src/forms/`: 六个表单（登录、注册、忘记密码、设新密码、创建档案、编辑档案），经 `/forms` 导出。错误处理统一范式：`try` 提交 → `catch` 里 `console.error` + `toast.error('给用户看的话')` → `finally` 收 loading。
- `src/router/`: `PrivateRoute`、`AUTH_ROUTES`/`AUTH_PATH_PREFIX`/`AUTH_SEARCH_PARAMS` 常量、`useForcedAuthFlow`、`useIsAuthRoute`、`useNotifyOnURLHash`，经 `/router` 导出。`buildAuthRedirect.ts` **不导出**——它是 desktop 深链与 web 重定向的内部分叉点。
- `src/hooks/`: `useHealthCheck`、`useUserNameExists`，**内部使用，不导出**。
- `src/graphql/`: 自有 Apollo client 与生成类型，操作名前缀 `Auth_`。
- `src/theme.css` → `dist/theme.css`: Tailwind 构建产物，app 的 `theme.css` 链式 import 它。
- `email-templates/`: Supabase 认证邮件的 HTML 模板，**不参与构建**——要手动粘贴到 Supabase 控制台的 Auth Templates 页。见该目录的 README。
- `test/`、`codegen.ts`、`vitest.config.ts`、`eslint.config.js`、`tsconfig.json`。

## 导出结构

**没有根导出**。必须走 `/forms`、`/provider`、`/router`、`/theme.css`——写 `from '@repo/client-auth'` 直接解析失败。源码直接导出不编译，改完即生效。

## 依赖方向

依赖 `@repo/ui`（组件与 `toast`）与 `@repo/core-game`。被 `web` 与 `demo-game` 消费。Supabase 的 URL 与 anon key 走 `import.meta.env.VITE_*`。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
