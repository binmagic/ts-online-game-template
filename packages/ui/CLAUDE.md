# ui/

> L2 | 父级: ../../CLAUDE.md

## 职责

共享设计系统：Tailwind 主题 + 基于 Radix 的 shadcn 风格组件。无业务逻辑、不碰网络、不依赖任何其他 `@repo/*` 包——它是依赖图的叶子。

## 成员清单

- `src/components/`: 基础组件（Button、Checkbox、Dialog、ConfirmationModal、Input、Label、LoadingSpinner、Select、Sheet、Slider、Toaster）。`index.ts` barrel 即包的根导出。`Toaster.tsx` 另把 sonner 的 `toast` re-export 出去——**消费方从 `@repo/ui` 取 `toast`，不要直接依赖 sonner**。
- `src/components/icons/`: SVG 图标组件，经 `@repo/ui/icons` 子路径导出。
- `src/hooks/`: `useDebounce`、`useSearchParamFlag`（用 URL search param 驱动模态开关，desktop 的模态全靠它）、`useStartAtTopOfPage`。经 `@repo/ui/hooks` 导出。
- `src/utils.ts`: `cn()`（clsx + tailwind-merge），经 `@repo/ui/utils` 导出。**不要重新实现它**。
- `src/theme.css`: Tailwind 主题源文件。
- `dist/theme.css`: 构建产物（`tailwindcss -i src/theme.css -o dist/theme.css`，`postinstall` 自动跑），`@repo/ui/theme.css` 指向的是它而非源文件。

## 导出结构

根导出 = 组件；子路径 `/hooks`、`/icons`、`/utils`、`/theme.css`。TS 源码**直接导出，不编译**——消费方自己编译，所以改完即生效（与 `@repo/core-game` 的产物消费模式相反）。

## 注意

本包**没有 `test` 脚本**，turbo 跑 test 时会跳过它。全包零 `console` 调用，保持这个状态。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
