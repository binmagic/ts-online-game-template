# preload/

> L2 | 父级: ../../CLAUDE.md

## 职责

主进程与渲染进程之间唯一合法的桥。渲染进程**绝不直接使用 `ipcRenderer`**，只调 `window.api.*`——这层存在的意义就是把 IPC 收束成一个类型化、可审计的小接口。

## 成员清单

- `index.ts`: 构造 `api` 对象（深链订阅、`quitApp`、`video.*`、`updates.*`）并用 `contextBridge.exposeInMainWorld` 暴露；`process.contextIsolated` 为假时退化为直接挂 `window`。这里解决了一个真实的时序问题：深链可能在渲染进程挂上监听**之前**就到达（冷启动），所以用 `pendingDeepLink` 暂存并在监听注册时重放一次。
- `index.d.ts`: `CustomAPI` 与 `DeepLinkCallback` 的类型声明，并 `declare global` 把 `window.electron` / `window.api` 告知渲染进程。**这份声明是渲染进程看到的唯一真相**，与 `index.ts` 的实现必须手动保持一致——它们之间没有编译器强制。

## 依赖方向

通道名取自 `../shared/constants.ts`。被 `main/index.ts` 作为 `webPreferences.preload` 加载，被渲染进程通过全局 `window.api` 消费（如 `router/useDeepLinks.ts`）。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
