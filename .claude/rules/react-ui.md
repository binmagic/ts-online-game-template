---
paths:
  - 'apps/web/src/**'
  - 'apps/desktop/src/renderer/src/pages/**'
  - 'apps/desktop/src/renderer/src/modals/**'
  - 'apps/desktop/src/renderer/src/providers/**'
  - 'apps/desktop/src/renderer/src/router/**'
  - 'packages/ui/src/**'
  - 'packages/client-auth/src/**'
---

# React 与共享 UI 规则

## 导入路径不能猜

- `@repo/ui` 有根导出（组件）+ 子路径 `/hooks`、`/icons`、`/utils`、`/theme.css`。`toast` 从 `@repo/ui` 根导出取（它随 `Toaster` 一起 re-export 自 sonner），不要直接依赖 sonner。
- `@repo/client-auth` **没有根导出**。必须走 `/forms`、`/provider`、`/router`。写 `from '@repo/client-auth'` 会直接报解析失败。
- `cn()`（clsx + tailwind-merge）在 `@repo/ui/utils`，不要重新实现。

## Provider 栈

两个 app 共享 `ApolloProvider → SessionProvider → RouterProvider` 的骨架；desktop 在外层多四个 Electron 专属 provider（`AutoUpdateProvider` → `VideoSettingsProvider` → `AudioSettingsProvider` → `SplashProvider`）。顺序有依赖关系，插新 provider 前先确认它读的 context 在它外层。

desktop 与 web 的认证流差异靠 `SessionProvider` 的 `healthCheckEnabled` / `isDesktop` 两个 flag 分叉（深链 vs 网页重定向），**不要**在业务组件里做平台判断。

CSS 链条：app 的 `theme.css` → `@import "@repo/client-auth/theme.css"` → `@import "tailwindcss"`。`@repo/ui/theme.css` 和 `@repo/client-auth/theme.css` 都是 Tailwind CLI 的构建产物（`dist/`），不是源文件。

## 组件与表单范式

- 箭头函数 const，无 `default` 导出；props interface 紧贴组件上方，非必要不导出。
- React 19 把 `ref` 当普通 prop 放进 props interface，不用 `forwardRef`。
- 表单错误处理照 `packages/client-auth/src/forms/LoginForm.tsx`：`try` 里提交 → `catch` 里 `console.error(error)` + `toast.error('给用户看的话')` → `finally` 里 `setLoading(false)`。六个表单都是这个形状，别另创一套。
- `web` 与 `desktop` 各有自己的 `router/`、`NotFound`、Apollo client，**它们是有意分叉的**（web 的 Layout 有 TopNav/Footer，desktop 的有深链与设置齿轮）。不要为了去重把它们合并。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
