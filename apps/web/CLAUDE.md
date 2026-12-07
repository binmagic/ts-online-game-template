# web/

> L2 | 父级: ../../CLAUDE.md

## 职责

静态站点：首页、devlog、桌面端下载页，以及认证路由（注册/登录/找回密码/邮件回跳）。构建成纯静态文件部署到 GitHub Pages，支持 PWA。

**不含游戏**——没有 phaser、没有 `@colyseus/sdk`。README 提到它*可以*用来跑游戏，但当前没有。不要往这里加游戏代码。

## 成员清单

- `src/main.tsx`: 挂载点与 provider 栈（`ApolloProvider → SessionProvider → RouterProvider`，`Toaster` 在栈外）。比 desktop 少四个 Electron provider。
- `src/router/`: 路由表、`Layout.tsx`（含 TopNav/Footer 与 `useStartAtTopOfPage`）、`constants.ts`。与 desktop 的同名目录**有意分叉**，别为去重合并。
- `src/pages/`: `Home`、`Download`（读 GitHub Releases 给出各平台安装包）、`DevLog/`（`entries/devlog-N.tsx` 一篇一文件）、`AuthRedirect`（Supabase 邮件链接的落地页，需在 Supabase 控制台配 Redirect URL）、`NotFound`（3 秒后回首页；desktop 版是立即跳登录）。
- `src/components/`: `TopNav`、`Footer`、`DevLogEntry` 布局壳。
- `src/graphql/`: Apollo client 与生成类型，操作名前缀 `Web_`。client 文件与 desktop 的那份字节相同，属有意重复。
- `src/theme.css`: Tailwind 入口，链式 import `@repo/client-auth/theme.css`。
- `public/`: PWA 图标与 manifest 资源、字体、`CNAME`（自定义域名，换域名要改它）、`logo.svg`（图标生成的源文件，desktop 的应用图标也从这里派生）。
- `vite.config.ts`: dev 端口 4200 与 PWA 插件配置。
- `vitest.config.ts`: 全仓唯一 `mergeConfig` 了 vite 配置的测试配置。测试仍是导入冒烟测试（无 jsdom）。
- `codegen.ts` / `eslint.config.js` / `tsconfig.json` / `.env.example`。

## 构建与部署

`build` 脚本在 vite 之后把 `dist/index.html` 复制为 `404.html`——GitHub Pages 靠这招支持前端路由的深链刷新。推 `main` 且改动 `apps/web/**` 或 `packages/**` 时 CI 自动部署。

## 依赖方向

依赖 `@repo/client-auth`（不带 `isDesktop`，走网页重定向流）、`@repo/ui`、`@repo/core-game`（只为 GraphQL 类型与少量常量）。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
