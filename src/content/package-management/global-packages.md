# 全局包

全局包操作需要[全局 CLI](/guide/global-cli)。使用 `-g` 管理独立于项目依赖的工具：

```bash
vp install -g typescript
vp install -g --node 22 typescript
vp uninstall -g typescript
vp update -g
vp list -g
vp outdated -g
```

## 存储与 Node.js

Vite+ 把全局包存储在解析得到的数据目录下的 `packages/` 中，而不是底层包管理器的全局安装目录。

未指定 `--node` 时，全局安装使用为当前目录解析的 Node.js 版本，因此项目的固定版本优先于 `vp env default`。参见 [Node.js 选择](/guide/env)。

`vp link` 使用原生包管理器链接。它不会修改 Vite+ 的全局包存储，这些链接也不会出现在 `vp list -g` 中。

## 重新安装包

当你重复运行 `vp install -g` 或 `vp add -g` 时，Vite+ 会向 registry 查询包名、tag 或版本范围所选中的版本。对于精确版本（如 `typescript@5.7.3`），它无需查询 registry 即可直接与已安装版本比较。

如果 registry、包版本、Node.js 版本以及脚本设置（包括 `--ignore-scripts`）全部匹配，Vite+ 会保留已安装的依赖并跳过生命周期脚本，但仍会记录你最新的版本说明符供 `vp update -g` 使用。

如果你通过 `before` 或 `min-release-age` 设置了发布时间截止点，或启用了 `engine-strict`，Vite+ 每次安装都会运行 npm，以便 npm 即使对精确版本也能强制执行这些设置。

Vite+ 始终会重新安装本地包。如果缺少某个命令、shim 或当前平台对应的已知原生包，也会重试 registry 安装。缺少脚本设置记录的旧安装需要重新安装一次。

如需重新安装同一版本并重新解析其依赖，请使用 `--force`。如果另一个托管包占用了冲突的命令，`--force` 也会移除该包。

```bash
vp install -g --force typescript@5.7.3
```

## 更新包

更新会保留安装时记录的版本 spec。通过 `some-pkg@nightly` 安装的包会更新到该 tag 的最新版本，版本范围则仍停留在该范围内。

```bash
vp update -g some-pkg
vp update -g some-pkg@latest
vp update -g --latest
```

使用 `--latest` 后，后续更新会跟随 latest tag，而不是原来的 tag 或版本范围。

不带 `--latest` 或版本说明符的更新会安装所记录的 tag 或范围解析出的版本。如果该版本已弃用，或其 `engines.node` 排除了更新所使用的 Node.js 版本，则更新会安装高于已安装版本、且不超过解析版本的最新无此问题的版本。若不存在这样的版本，则保留已安装版本并给出原因警告。`--latest` 和显式版本说明符会直接安装请求解析出的版本，并在该版本已弃用或其 `engines.node` 排除当前 Node.js 版本时发出警告。
