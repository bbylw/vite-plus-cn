# TLS 与 CA 证书

`vp` 会使用操作系统的信任存储来验证 HTTPS 证书。本页介绍各平台如何查找受信任证书，以及如何添加企业 CA 证书。

这些规则适用于 `vp` 自身发起的 HTTPS 请求：Node.js 与包管理器下载、包注册表请求、[远程缓存](/guide/remote-caching)请求以及 `vp upgrade`。运行在 Node.js 上的工具（如 npm、pnpm 和 Vite）则遵循 [Node.js 设置](https://nodejs.org/api/cli.html#node_extra_ca_certsfile)。

## 各平台信任存储

| 平台    | 验证方式           | 受信任证书                                                  |
| ------- | ------------------ | ----------------------------------------------------------- |
| Windows | SChannel           | Windows 证书存储                                            |
| macOS   | Security.framework | 系统根证书与钥匙串（Keychain）及其信任设置                  |
| Linux   | rustls             | 发行版的 CA 文件，例如 `/etc/ssl/certs/ca-certificates.crt` |

在 Windows 和 macOS 上，安装到系统存储中的企业 CA 无需额外配置即可被 `vp` 信任。

## 添加 CA 证书

将 `NODE_EXTRA_CA_CERTS` 指向一个 PEM 文件。在所有平台上，`vp` 都会将该文件中的证书与系统信任存储一并信任：

```bash
export NODE_EXTRA_CA_CERTS=/path/to/corporate-ca.pem
```

Node.js 也会把这些证书加入其默认 CA 列表，但该变量不会让 Node.js 信任系统存储。若要让 Node.js 在其内置根证书之外同时信任系统 CA，请使用 [`--use-system-ca`](https://nodejs.org/api/cli.html#--use-system-ca) 或设置 `NODE_USE_SYSTEM_CA=1`。在默认设置下，仅安装在 macOS 钥匙串或 Windows 证书存储中的 CA 可能对 `vp` 生效，但对运行在 Node.js 上的工具失败。

`SSL_CERT_FILE` 同样用于指定 PEM 文件，但其效果取决于平台：

- **Windows 与 macOS**：`vp` 会将该文件中的证书与系统存储一并信任。
- **Linux**：`SSL_CERT_FILE` 和 `SSL_CERT_DIR` 会替代系统存储（与 OpenSSL 和 curl 的行为一致）。`vp` 仅信任这些位置以及 `NODE_EXTRA_CA_CERTS` 中的证书。

在 Linux 上，如果 `SSL_CERT_FILE` 或 `SSL_CERT_DIR` 未提供任何证书（例如文件不存在），`vp` 只会信任 `NODE_EXTRA_CA_CERTS` 中的证书；如果后者也未提供证书，`vp` 将无法创建 HTTPS 客户端，每次请求都会报错并指明 `SSL_CERT_FILE` 或 `SSL_CERT_DIR`。此时需要下载文件或查询注册表的命令都会失败；当[远程缓存](/guide/remote-caching)请求失败时，`vp run` 会回退到本地执行任务。

在所有平台上，如果 `SSL_CERT_FILE` 或 `NODE_EXTRA_CA_CERTS` 指定的文件无法读取或解析，`vp` 会打印警告并跳过该文件。

## 不含 CA 证书的容器镜像

部分精简 Linux 镜像（如 `debian:bookworm-slim` 和 `node:24-bookworm-slim`）未预装 `ca-certificates` 包。当 `vp` 在 Linux 上找不到任何 CA 证书时，会使用内置于 `vp` 的 Mozilla 根证书快照。该列表可能与 Node.js 内置列表存在差异，因此 `vp` 与运行在 Node.js 上的工具接受的证书链可能不同。Windows 和 macOS 构建不包含这份内置证书，因为它们的系统存储始终可用。

在以下情况下，`vp` 不会使用内置证书：

- 系统存储中至少包含一张证书。
- 设置了 `SSL_CERT_FILE` 或 `SSL_CERT_DIR`。
- `NODE_EXTRA_CA_CERTS` 提供了证书（此时 `vp` 仅信任该证书）。

若要改用发行版的信任存储，请安装 `ca-certificates` 包。

## 证书被拒绝时的排查

证书被拒绝时，`vp` 不会尝试用其他受信任证书重试。要诊断 TLS 问题，请设置 `VP_LOG=vp_shared=debug`，`vp` 会在创建 HTTPS 客户端时输出如下日志：

- 当 `SSL_CERT_FILE` 或 `NODE_EXTRA_CA_CERTS` 提供证书时，输出 `added <count> extra root certs from <variable>`。
- 当 `vp` 使用内置证书时，输出 `system CA store is empty; using the bundled Mozilla root certificates for TLS verification`。

`VP_INSECURE_TLS=1` 可禁用证书验证。仅用于诊断问题，切勿在生产环境使用。
