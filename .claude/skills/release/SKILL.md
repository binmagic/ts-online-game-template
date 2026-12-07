---
name: release
description: 发布本仓库的某个 app（web / desktop / game-api）。三条通道的触发机制完全不同，且互相不能混用。
disable-model-invocation: true
---

# 发布流程

本仓库有**三条互不相同的发布通道**，各自由不同的 git 事件触发。走错通道会污染桌面端的自动更新流。

开始前先确认：在 `main` 上、工作区干净、`pnpm test` 通过。不满足就停下来问。

## 1. Web（营销站）

推 `main` 即自动部署到 GitHub Pages，条件是改动命中 `apps/web/**`、`packages/**` 或该 workflow 文件。也可以在 Actions 页手动触发 `Deploy Web to GitHub Pages`。

不需要 tag，不需要 Release。

## 2. Desktop（桌面客户端）

创建形如 `v*.*.*` 的 **Tag 并建 Release**。三个平台（macOS / Windows / Linux）的构建会并行跑，产物随各自完成陆续追加到这个 Release。

```bash
# 版本号须与 package.json 一致
git tag v0.0.7
git push origin v0.0.7
```

**Release 被桌面端独占**：客户端的 `electron-updater` 与 web 下载页都从 GitHub Releases 读取。任何非桌面构建都不许建 Release。

## 3. Game API（后端）

创建形如 `api-v*.*.*` 的 **Tag，绝对不要建 Release**。

```bash
git tag api-v0.0.2
git push origin api-v0.0.2
```

CI 会：迁移生产库（`pnpm db:deploy`）→ 构建 `game-api` → 打包 scp 到 DigitalOcean droplet → PM2 重启。

> ⚠️ 这条通道会**迁移生产数据库**并重启线上服务。推之前确认迁移是可向前兼容的。

## 删错了 tag 怎么办

删 Release/Tag 建议走 GitHub UI。删完本地 push 会报错，按情况执行：

```bash
git pull --tags origin main --force   # 删了 Release + Tag 之后
git tag -d api-v0.0.2                 # 只删了远端 API tag
```

## 版本号

全仓包版本当前同步在 `0.0.6`（例外：`packages/typescript-config` 停在 `0.0.4`）。发桌面端前先确认 `apps/desktop/package.json` 的 version 与要打的 tag 一致。
