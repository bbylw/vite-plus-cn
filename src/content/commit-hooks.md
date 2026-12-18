# 提交钩子

使用 `vp hooks` 管理 Git 钩子分发器，使用 `vp config` 进行项目设置（钩子 + 智能体集成），使用 `vp staged` 对暂存文件运行检查。

## 概述

Vite+ 无需额外工具即可支持提交钩子和暂存文件检查。

使用：

- `vp hooks enable` / `disable` / `status` 管理生成的分发器
- `vp config` 安装分发器（未被禁用时）并更新智能体集成
- `vp staged` 对当前在 Git 中暂存的文件运行检查

如果你使用 [`vp create`](/guide/create) 或 [`vp migrate`](/guide/migrate)，Vite+ 会提示你为项目自动完成这项设置。当 `prepare` 和 `postinstall` 都尚未运行 `vp config` 时，私有 Yarn 2+ 项目会向 `postinstall` 添加 `vp config || true`，其他项目则会向 `prepare` 添加 `vp config`。

### 快速开始

```bash
# 安装或刷新分发器
vp hooks enable

# 查看此克隆中哪些内容处于启用状态
vp hooks status

# 在此克隆中关闭钩子（在依赖安装后仍然有效）
vp hooks disable

# 重新开启
vp hooks enable
```

## 命令

### `vp hooks`

管理当前仓库的 Vite+ Git 钩子分发器：

```bash
vp hooks enable
vp hooks enable --hooks-dir .custom-hooks
vp hooks disable
vp hooks status
```

| 命令      | 行为                                                                                                                                                                  |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `enable`  | 在 `<hooks-dir>/_` 下安装或刷新生成的分发器，并设置 `core.hooksPath`。清除之前的禁用偏好。                                                                            |
| `disable` | 拆除分发器（当 `core.hooksPath` 指向 Vite+ 时取消设置，并移除 `<hooks-dir>/_`），并在本地 git 配置中**持久化**禁用决定，使 `vp config` / 生命周期脚本不会重新安装它。 |
| `status`  | 显示偏好、`core.hooksPath`、分发器是否存在以及项目自有的钩子脚本。                                                                                                    |

默认情况下，项目钩子位于 `.vite-hooks` 中。传入 `--hooks-dir` 可使用其他子目录。首次成功启用后，该目录会被记录在本地 git 配置中，供此克隆后续的 `enable` / `disable` / `status` / `vp config` 调用使用。

`status` 以如下方式报告偏好：

- `not set`——此克隆中没有禁用偏好，也没有先前的启用
- `enabled`——已运行 enable（或当前拥有分发器）
- `disabled (local)`——在 `vp hooks disable` 之后

检查 `Dispatcher` 和 `core.hooksPath` 行，了解钩子是否真正生效。

`disable` / `enable` **不会**删除项目自有的钩子脚本（例如 `.vite-hooks/pre-commit`）、`vite.config.ts` 中的 `staged` 块，或调用 `vp config` 的生命周期脚本。

`.vite-hooks/` 下支持的项目钩子包括 `pre-commit`、`commit-msg`、`prepare-commit-msg`、`post-commit`、`pre-push`、`pre-merge-commit`、`pre-rebase`、`post-checkout`、`post-merge` 和 `post-rewrite`。每个钩子脚本都通过 `sh -e` 运行并透传所有 Git 钩子参数（`$1`、`"$@"`），因此 Husky v9 钩子（如 `commit-msg`）可以原样迁移。

### `vp config`

`vp config` 为当前项目配置 Vite+。它会安装生成的 Git 钩子分发器（除非已通过 `vp hooks disable` 禁用钩子），还可以处理相关的项目集成，例如智能体设置。钩子目录默认为 `.vite-hooks`，或此克隆中 `vp hooks` / `vp config` 上次使用的目录：

```bash
vp config
vp config --hooks-dir .vite-hooks
vp config --no-hooks
vp config --no-agent
```

当你希望 `vp config` 不更改 Git 钩子分发器时，使用 `--no-hooks`。当你希望它跳过对现有编码智能体指令文件的更新时，使用 `--no-agent`。可以同时传入两个标志，让 `vp config` 跳过这两个设置步骤。执行 `vp hooks disable` 后，`vp config` 会跳过重新安装分发器，并提示你使用 `vp hooks enable`，而不再弹出询问。

如果 `core.hooksPath` 指向其他钩子目录，`vp config` 会跳过分发器安装以保留现有设置。运行 `vp hooks status` 查看当前配置。

从 Husky 迁移后，现有克隆可能仍保留本地 `core.hooksPath` 为 `.husky` 或 `.husky/_`。仅当旧目录缺失或为空、没有残留的 Husky 钩子文件、Vite+ 钩子目录包含钩子脚本，且仓库及祖先级包清单不再声明 Husky 依赖、配置或脚本时，`vp config` 与 `vp hooks enable` 才会自动替换这一过期设置。

如果旧文件仍有残留，两个命令都会保留该配置，并报告迁移后的 Vite+ 钩子未生效。这包括拉取迁移提交后，现有克隆中残留的未修改 Husky 生成文件。`vp hooks enable --replace-husky` 要求已经从 `package.json` 中移除 `husky`（依赖、配置与脚本）且 `.vite-hooks/` 中至少存在一个受支持的钩子文件——否则它会跳过且不更改 `core.hooksPath`。满足这些前提后，再显式切换此克隆：

```bash
vp hooks enable --replace-husky
# 如果迁移后的钩子使用自定义目录：
vp hooks enable --replace-husky --hooks-dir .custom-hooks
```

显式选项会更改 `core.hooksPath` 并保留旧文件。**切换后旧目录中的钩子不再运行。**替换通知会说明这一变化。不要把 `--replace-husky` 加入 `prepare` 或其他生命周期脚本；它是针对当前克隆的一次性选择。

自动与显式替换都会保留全局及 worktree 级钩子设置，并拒绝不安全的路径。当注册了多个 worktree 时会跳过替换，因为本地 Git 配置是共享的，另一个检出可能仍在使用 Husky。`VP_GIT_HOOKS=0`、`HUSKY=0` 等环境变量禁用开关即使传入 `--replace-husky` 也仍然有效。

你也可以设置 `VP_GIT_HOOKS=0`，从 `prepare` 或 `postinstall` 等生命周期脚本中禁用钩子安装。

当环境中未安装 Git 时（例如在 Alpine 或 `node:*-slim` 容器镜像中），`vp config` 会打印 `skip install (git command not found)`、跳过分发器安装并以退出码 0 退出，从而避免 `prepare` 脚本导致依赖安装失败。而 `vp hooks enable`、`vp hooks disable` 和 `vp hooks status` 在该环境下会以退出码 1 退出。

项目自有的钩子脚本（例如 `.vite-hooks/pre-commit`）应提交到仓库。`.vite-hooks/_` 下生成的分发器和 shim 会被忽略，并由 `vp config` 或 `vp hooks enable` 重新创建。这两个命令都不会创建或修改项目钩子脚本或暂存文件配置。

### `vp staged`

`vp staged` 使用 `vite.config.ts` 中的 `staged` 配置运行暂存文件检查。它内置 `lint-staged` 17，并要求：

- `22.x` 系列中 Node.js `22.22.1` 或更高版本，或 `24.11.0` 或更高版本
- Git `2.32.0` 或更高版本

Node.js `20.x` 不再支持暂存检查。当 pre-commit 钩子运行 `vp staged` 时，这些要求同样适用。在使用该命令之前，请升级项目在开发者机器和 CI runner 上的 Node.js 运行时与 Git 安装。上游变更请参阅 [lint-staged 17 发布说明](https://github.com/lint-staged/lint-staged/releases/tag/v17.0.0)。

要在每次提交前运行它，请将其添加到项目自有的 pre-commit 钩子：

```bash
vp staged
vp staged --verbose
vp staged --fail-on-changes
```

```sh [.vite-hooks/pre-commit]
vp staged
```

#### 不创建提交测试钩子

```bash
vp staged                                # 直接测试暂存文件规则
git hook run pre-commit                  # 运行已安装的 pre-commit 钩子
git hook run commit-msg -- /tmp/msg.txt  # 对指定提交消息文件运行 commit-msg 钩子
```

## 配置

在 `vite.config.ts` 的 `staged` 块中定义暂存文件检查：

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  staged: {
    '*': 'vp check --fix',
  },
});
```

这是 Vite+ 的默认做法，在大多数项目中应取代单独的 `lint-staged` 配置。在 `vp create` 期间选择启用钩子时，Vite+ 会同时生成此配置和对应的 pre-commit 钩子。在 `vp migrate` 期间，会保留现有钩子策略，仅当未发现现有钩子策略时才引入默认配置。由于 `vp staged` 从 `vite.config.ts` 读取配置，你的暂存文件检查与代码检查、格式化、测试、构建及任务运行器配置都集中在同一处。

`vp staged` 会尽可能在不求值配置的情况下直接读取字面量命令。对于动态规则，它会运行配置函数并将任务函数传递给 `lint-staged`。两种情况下都会跳过 Vite 插件钩子。如果规则是由插件提供的，请将其迁移到导出的 [`staged` 配置块](/config/staged)中。设置 `VP_SKIP_STATIC_CONFIG=1` 可强制求值配置，但不会启用插件钩子。

## 在特定环境中禁用钩子

已安装的钩子会在每次运行时检查环境，因此你可以按机器或按进程禁用它们，而无需卸载任何内容。当提交发生在开发环境之外时（例如通过扁平文件 CMS 或其他进程），这很有用。

### 环境变量

在运行 `git commit` 的进程环境中设置 `VP_GIT_HOOKS=0`，所有 Vite+ 钩子都会立即退出而不运行：

```bash
VP_GIT_HOOKS=0 git commit -m "content update"
```

出于生态工具兼容性，`HUSKY=0` 也会以相同方式生效。在环境中设置 `VP_GIT_HOOKS=0` 还能阻止 `vp config` / `vp hooks enable` 在 `prepare` 等生命周期脚本运行时于该环境中重新安装钩子。

### 初始化脚本

在检查环境变量之前，每个钩子会加载一个初始化脚本（如果存在）：

1. `$XDG_CONFIG_HOME/vite-plus/hooks-init.sh`（默认为 `~/.config/vite-plus/hooks-init.sh`）
2. `$XDG_CONFIG_HOME/husky/init.sh` 作为回退

要为整台机器禁用钩子，请创建该初始化脚本并在其中导出变量：

```sh [~/.config/vite-plus/hooks-init.sh]
export VP_GIT_HOOKS=0
```

由于钩子本身会读取此文件，即使提交进程没有继承你的 shell 环境（例如由守护进程或 Web 服务器发起提交），它也能生效。

## 移除提交钩子

要在此克隆中停止使用 Vite+ 钩子分发器（并避免 `vp config` 重新安装它）：

```bash
vp hooks disable
# 或者，如果你使用了自定义目录：
vp hooks disable --hooks-dir .custom-hooks
```

这会：

1. 当 `core.hooksPath` 指向 Vite+ 分发器时取消设置它
2. 移除生成的分发器目录 `<hooks-dir>/_`
3. 记录一个**本地**禁用偏好，使生命周期脚本在你再次运行 `vp hooks enable` 之前跳过重新安装

要重新启用：

```bash
vp hooks enable
```

如果你完全不再需要项目的钩子（与队友共享），还应从 `package.json` 的 `prepare` 或 `postinstall` 脚本中移除 `vp config`。

### 手动等价操作

如果你更愿意手动操作：

```bash
git config --unset core.hooksPath
rm -rf .vite-hooks/_
# 可选：阻止 vp config 在此克隆中重新安装
git config --local vp.hooks.disabled true
# 可选：记住的钩子目录（由 enable/disable 设置）
# git config --local vp.hooks.dir .vite-hooks
```

像 `.vite-hooks/pre-commit` 这样的项目自有脚本以及 `vite.config.ts` 中的 `staged` 块可以保留以备后用，如果项目不再需要，也可以单独删除它们。`vp hooks disable` **不会**删除这些项目自有文件。
