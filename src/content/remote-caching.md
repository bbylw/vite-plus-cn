# 远程缓存

> [!WARNING]
> **实验性**
>
> 远程缓存目前是实验性功能，现阶段用于**跨 CI 运行**共享任务输出（与开发者本机共享正在开发中）。配置选项、CLI 标志、环境变量和 HTTP API 均可能发生变化。

Vite Task 的[本地缓存](/guide/cache)通过避免重复执行相同工作来节省时间。它的局限在于缓存只存在于单台机器上（`node_modules/.vite/task-cache`），因此每次全新的 CI 任务即使所有任务输入完全一致，也会重复执行相同的 lint、构建和测试。

远程缓存可在多次 CI 运行之间共享任务输出和日志，让此前在早期 CI 任务中已经完成的工作直接重放，而无需重复执行。

## 工作原理

- 本地缓存未命中时，`vp run` 会根据任务指纹、操作系统和 CPU 架构查询远程服务器。命中后，它会将保存的输出文件和终端日志下载到本地缓存并重放（`◉ remote cache hit, replaying`）。
- 受信任的 CI 任务（例如推送到 `main` 分支）以 `read-write` 模式运行，在缓存未命中时上传新条目。Pull Request 默认保持 `read` 模式，以便不受信任的分支可以复用缓存结果，而不会写入共享缓存。
- 远程缓存错误是非致命的。如果服务器不可达或拒绝请求，`vp run` 会回退到本地运行任务，并将详细信息记录在 `vp run --last-details` 中。

如果你只需要在 GitHub Actions 上零服务器部署，请参阅[跨 CI 运行缓存](/guide/cache#跨-ci-运行缓存)，了解远程缓存与 [GitHub Actions 缓存](/guide/github-actions-cache)的对比。

> [!TIP]
> **共享缓存之前**
>
> - **先验证本地缓存：** 远程缓存使用与本地缓存相同的指纹。在启用远程缓存之前，请先确保每个任务在紧接着的第二次本地运行时都能命中缓存（参阅[自动数据追踪](/guide/automatic-data-tracking)）。
> - **注意任务打印和写入的内容：** 终端日志会与输出文件一同缓存，且默认的 Cloudflare 部署允许公开读取缓存。请将 `read-write` 限制在受信任的分支上，并使用 `cache: { remote: false }` 将敏感任务排除在外。

## 快速开始

在部署 Cloudflare 参考后端之前，请确保你已具备：

- **一个已创建的公开 GitHub.com 仓库**（初始化脚本会读取其默认分支以授权 GitHub Actions OIDC 上传；缓存读取是公开的，参考后端暂不支持私有仓库）。
- **一个 Cloudflare 账号**，已启用 [R2](https://developers.cloudflare.com/r2/) 并配置了 [`workers.dev` 子域名](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)。
- **一个作用域限定到你账号的 Cloudflare API Token**，具备 **Workers**（Admin，或旧版 Workers Scripts: Edit）、**D1: Edit** 和 **Workers R2 Storage: Edit** 权限（使用 CLI 部署时，`pnpm operator` 会直接读取 `CLOUDFLARE_ACCOUNT_ID` 和 `CLOUDFLARE_API_TOKEN`）。

### 1. 部署远程缓存服务器

将自托管参考后端 [`voidzero-dev/vite-plus-remote-cache-cloudflare`](https://github.com/voidzero-dev/vite-plus-remote-cache-cloudflare) 部署到 Cloudflare Workers、D1 和 R2：

- **一键部署：** 使用[自托管指南](https://github.com/voidzero-dev/vite-plus-remote-cache-cloudflare/blob/main/docs/self-hosting.md#quick-start-deploy-to-cloudflare)中的 **Deploy to Cloudflare** 按钮，并将 `CACHE_REPOSITORY` 设为你的公开 GitHub 仓库（例如 `your-org/my-app`）。
- **CLI 部署：** 克隆仓库并按照 [CLI 部署文档](https://github.com/voidzero-dev/vite-plus-remote-cache-cloudflare/blob/main/docs/self-hosting.md#cli-deployment)运行 `pnpm operator setup`。

部署完成后，复制输出的命名空间端点 URL（不带末尾斜杠）：

```text
https://my-cache.<your-subdomain>.workers.dev/projects/my-app
```

你也可以将该服务置于自定义域名之后，或通过实现[远程缓存 HTTP API 协议](https://github.com/voidzero-dev/vite-plus-remote-cache-cloudflare/blob/main/docs/README.md#protocol)（`POST /fetch`、`GET /blob/{blob_id}` 和 `POST /store`）来托管自己的服务器。

### 2. 配置端点

在**工作区根目录**的 `vite.config.ts` 中添加 `run.cache.remote.url`：

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  run: {
    cache: {
      remote: {
        url: 'https://cache.example.com/projects/my-app',
      },
    },
    tasks: {
      lint: 'vp lint',
      build: 'vp build',
      test: 'vp test run',
    },
  },
});
```

设置 `url` 后，`vp run` 默认使用 `read` 模式。如果你希望本地运行完全保持离线，可以不在 `vite.config.ts` 中写 `url`，改为在 CI 中设置 `VP_REMOTE_CACHE_URL`。

### 3. 在受信任的 CI 中启用上传

在 GitHub Actions 中，授予 `id-token: write` 权限，并在受信任的构建（例如推送到 `main`）上设置 `VP_REMOTE_CACHE: read-write`。Pull Request 保持 `read` 模式：

请将下方的 `<setup-vp-version>` 替换为 [`setup-vp` 发布页](https://github.com/voidzero-dev/setup-vp/releases)上的确切版本号（或提交 SHA）。

```yaml [.github/workflows/ci.yml]
name: CI

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      # 启用自动 GitHub Actions OIDC 认证用于上传
      id-token: write
    env:
      VP_REMOTE_CACHE: ${{ github.event_name == 'push' && github.ref == 'refs/heads/main' && 'read-write' || 'read' }}
    steps:
      - uses: actions/checkout@v4

      - uses: voidzero-dev/setup-vp@<setup-vp-version>
        with:
          node-version: '24'
          cache: true

      - run: vp run lint
      - run: vp run build
      - run: vp run test
```

无需静态上传密钥：`vp run` 会自动签发一个短生命周期的 GitHub OIDC Token，其 audience 与你的端点 URL 匹配。如果你希望 Pull Request 运行完全不授予 `id-token: write`，可以将 `push` 和 `pull_request` 拆分到不同的 job 或工作流中。

### 4. 验证

使用以下命令查看 `vp run` 的执行计划、远程缓存活动和诊断信息：

```bash
# 预览任务和缓存状态，不执行命令也不上传
vp run --dry-run build

# 运行时显示命中/未命中详情
vp run -v build

# 查看上一次运行的摘要以及任何非致命的远程缓存警告
vp run --last-details
```

## 模式与覆盖

配置了远程缓存端点后，`vp run` 默认使用 `read` 模式（未设置端点时为 `off`）。你可以通过 CLI 或环境变量控制模式并覆盖配置：

- **`--remote-cache <mode>`**（放在任务名之前）：在单次运行中覆盖 `VP_REMOTE_CACHE`（例如 `vp run --remote-cache off build`）。
- **`VP_REMOTE_CACHE`**：将模式设为 `off`、`read` 或 `read-write`。
- **`VP_REMOTE_CACHE_URL`**：设置或覆盖 `run.cache.remote.url`。
- **`VP_REMOTE_CACHE_HEADER_<NAME>`**：发送额外的 HTTP 请求头（`_` 映射为 `-`），并覆盖 `run.cache.remote.headers` 中的同名项。

| 模式         | 行为                                     | 典型用途                                     |
| ------------ | ---------------------------------------- | -------------------------------------------- |
| `off`        | 禁用远程缓存读写（保留本地缓存）         | 未配置端点时的默认值；本地开发或调试         |
| `read`       | 下载远程缓存命中；永不上传               | 配置端点时的默认值；Pull Request / 非受信 CI |
| `read-write` | 下载远程缓存命中，并在未命中时上传新条目 | 受信任的 CI 构建（例如推送到 `main`）        |

完整配置参考请参阅 run 配置中的 [`run.cache.remote`](/config/run#run-cache-remote)。

## 认证与自定义请求头

在具备 `id-token: write` 权限的 GitHub Actions 中，上传会通过 GitHub OIDC 自动认证。

如果服务器位于访问代理（如 Cloudflare Access）之后，或在其它 CI 平台上使用 Token 认证，可以通过 `VP_REMOTE_CACHE_HEADER_<NAME>` 环境变量传入自定义请求头（例如 `VP_REMOTE_CACHE_HEADER_CF_ACCESS_CLIENT_ID` 或 `VP_REMOTE_CACHE_HEADER_AUTHORIZATION`），或在 `run.cache.remote.headers` 中从 `process.env` 读取：

```ts [vite.config.ts]
export default defineConfig({
  run: {
    cache: {
      remote: {
        url: 'https://cache.example.com/projects/my-app',
        headers: {
          // 未设置的环境变量求值为 undefined，会被自动忽略
          'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID,
          'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET,
          Authorization: process.env.REMOTE_CACHE_TOKEN
            ? `Bearer ${process.env.REMOTE_CACHE_TOKEN}`
            : undefined,
        },
      },
    },
  },
});
```

切勿在 `vite.config.ts` 中硬编码密钥。

自定义请求头（例如 Cloudflare Access 凭据）会在每次远程缓存请求中发送，包括读取和上传。自动 GitHub OIDC 仅在上传时（`read-write` 模式）添加。如果你设置了自己的 `Authorization` 请求头（通过 `headers` 或 `VP_REMOTE_CACHE_HEADER_AUTHORIZATION`），它会在所有请求中发送，并禁用自动 GitHub OIDC。

## 将特定任务排除在远程缓存之外

若希望某个任务仅保留本地缓存，不从远程缓存读取也不写入远程缓存，可设置 [`cache.remote: false`](/config/run#cache-remote)：

```ts [vite.config.ts]
export default defineConfig({
  run: {
    tasks: {
      'local-setup': {
        command: 'node scripts/local-setup.mjs',
        cache: {
          remote: false,
        },
      },
    },
  },
});
```
