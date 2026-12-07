# 事例：新增 UI 组件 / 表单

**基础组件范本**：`packages/ui/src/components/Button.tsx`（cva 变体 + Slot + loading 态）
**表单范本**：`packages/client-auth/src/forms/LoginForm.tsx`（校验 + 错误处理的标准形状）

## 放哪

| 东西            | 位置                                 |
| --------------- | ------------------------------------ |
| 通用无业务组件  | `packages/ui/src/components/`        |
| 认证相关表单    | `packages/client-auth/src/forms/`    |
| 只有一个 app 用 | 该 app 的 `components/` 或 `modals/` |

## 基础组件的结构位

```tsx
import type { ComponentProps } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../utils';

const yourVariants = cva('基础类名', { variants: {/* ... */}, defaultVariants: {/* ... */} });

export interface YourProps extends ComponentProps<'div'>, VariantProps<typeof yourVariants> {
  loading?: boolean;
}

const Your = ({ className, variant, ...props }: YourProps) => {
  return <div className={cn(yourVariants({ variant, className }))} {...props} />;
};
Your.displayName = 'Your';

export { Your, yourVariants };
```

要点：

- 箭头函数 const，**无 `default` 导出**；props interface 紧贴组件上方。
- **类名合并一律用 `cn()`**（`../utils`，即 `@repo/ui/utils`），不要手拼字符串。
- 多形态组件用 `cva` 声明变体并导出 variants 函数，让消费方能复用类名。
- 透传原生属性用 `ComponentProps<'xxx'>` 展开 `...props`，并把 `className` 接进 `cn`。
- React 19 把 `ref` 当普通 prop 写进 props interface，**不用 `forwardRef`**。
- 新组件接进 `src/components/index.ts` barrel，否则消费方拿不到。

## 表单的错误处理形状（六个表单都是这个形状，照抄）

```tsx
setLoading(true);
try {
  const { error } = await someAction();
  if (error) {
    toast.error(error.message || '兜底文案');
    return;
  }
  navigate(somewhere);
} catch (error) {
  console.error(error);
  toast.error('给用户看的话');
} finally {
  setLoading(false);
}
```

前置校验（空值、邮箱格式）在 `try` 之前用 `toast.error` 提前 return。`toast` 从 **`@repo/ui`** 取，不要直接依赖 sonner。

## 导入路径别猜

- `@repo/ui` 根导出组件，子路径 `/hooks` `/icons` `/utils` `/theme.css`
- `@repo/client-auth` **没有根导出**，必须走 `/forms` `/provider` `/router`

## 收尾

更新所在包的 L2 成员清单。`packages/ui` 没有 test 脚本，turbo 会跳过它的测试。
