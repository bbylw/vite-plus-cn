# 环境管理

`vp env` 管理完整的 JavaScript 环境：一个 Node.js 运行时和一个选定的包管理器。npm、pnpm、Yarn 和 Bun 是并列的包管理器家族。它属于[全局 CLI](/guide/global-cli)，不包含在项目本地的 `vite-plus` 包中。

## 概览

把项目环境看作两个独立选择的组件：

- **Node.js** 是用于执行 JavaScript 工具和脚本的运行时。每个项目都可以声明所需的 Node.js 版本。
- **包管理器** 负责安装和管理项目依赖。每个项目都可以选择 npm、pnpm、Yarn 或 Bun，并声明其版本。

例如，一个项目可以使用 Node.js 24 搭配 pnpm 10。更改 Node.js 版本不会改变包管理器的选择，从 pnpm 切换到 Yarn 也不会改变 Node.js 版本。运行命令时，Vite+ 会解析这两个组件，因此你可以在不同项目之间切换，而无需手动切换工具。

Vite+ 通过 **shim** 将这些选择连接到你的 shell：名为 `node`、`npm`、`pnpm`、`yarn` 和 `bun` 的小型启动器及其别名。在受管模式下，shim 会为当前项目解析并启动合适的工具。`vp install` 等命令使用项目选定的包管理器；直接调用 `pnpm` 则始终运行 pnpm，即使项目选择了其他管理器。

受管模式默认开启，因此 Node.js 和已配置的包管理器 shim 会通过 Vite+ 解析，并为当前项目选择正确的版本。全新安装在用户启用环境管理后，会为 npm、pnpm、Yarn 和 Bun 记录受管模式。

使用 `vp env off` 可关闭 Node.js 和包管理器的受管模式。详情以及如何切换到系统工具，请参阅下文的[环境模式](#环境模式)。

未指定选择器时，大多数命令会同时作用于两个组件。添加 `node`、`pm`、`npm`、`pnpm`、`yarn` 或 `bun` 可缩小命令范围。`pm` 在列出和清理时表示全部四个家族，但在项目操作中表示唯一选定的包管理器。

不带限定符的版本仍为 Node.js 版本，以保持兼容性：

```bash
vp env pin 22.0.0               # 仅 Node.js
vp env pin pnpm@10.18.0         # 仅 pnpm
vp env pin node@24 pnpm@12      # 两个组件
vp env pin 22.0.0 pnpm@10.18.0  # 同样是两个组件
```

使用 `vp env pin` 保存项目的版本，`vp env default` 设置回退版本，`vp env use` 为当前 shell 覆盖版本。运行 `vp env current` 查看解析后的环境。

## Node.js 版本选择

为选择项目的 Node.js 版本，Vite+ 先检查当前目录，然后逐级向上检查父目录。最近的、带有受支持声明的目录胜出。在每个目录内，按以下顺序检查来源：

1. `.node-version` 文件
2. `package.json` 中的 `devEngines.runtime`（[devEngines 标准](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#devengines)）
3. `package.json` 中的 `engines.node`
4. `.nvmrc` 文件

如果没有任何目录声明版本，Vite+ 使用全局默认值（`vp env default`），然后使用最新的 LTS。

`lts` 别名选择最新的 LTS 发行版。`latest` 别名选择最新的稳定发行版（无论是否为 LTS），并跳过 `27.0.0-alpha.0.0.0` 之类的预发布版本。要使用预发布版本，请指定其确切版本。

`devEngines.runtime` 的优先级高于 `engines.node`，因为它声明的是开发环境需求，而 `engines.node` 是面向使用者的支持范围。当声明的来源冲突时，`vp env doctor` 会发出警告。

`devEngines.runtime.version` 仅接受 semver 版本与范围，与 npm 和 pnpm 一致。`lts/*` 和 `latest` 等别名可用于 `.node-version`、`.nvmrc` 以及 CLI 参数，但不能用于该字段。当该字段用于选择 Node.js 版本时，使用别名会导致命令在默认的 `onFail`（`error`）或 `download` 下失败；在 `warn` 或 `ignore` 下，Vite+ 会跳过该条目并检查下一个来源。当同目录下有效的 `.node-version` 选择了版本时，该字段中的别名仅会产生警告（如果其 `onFail` 为 `ignore` 则无警告）。要在此处固定当前的 LTS 发行版，请运行 `vp env pin lts`。

> [!TIP]
> **在 Vite+ 运行时管理下使用 pnpm**
>
> pnpm 也可以管理 `devEngines.runtime` 中声明的运行时。当 pnpm 和 Vite+ 同时管理 Node.js 时，它们可能各自下载相同的版本，或选择不同的版本，导致命令之间的行为不一致。
>
> 如果你的项目使用 Vite+ 管理 Node.js 和 pnpm 版本，请将以下设置添加到项目的 `pnpm-workspace.yaml`（pnpm 11+）：
>
> ```yaml
> runtimeOnFail: ignore
> pmOnFail: ignore
> ```
>
> [`runtimeOnFail`](https://pnpm.io/settings/cli#runtimeonfail) 会禁用 pnpm 对已声明运行时的自动管理。[`pmOnFail`](https://pnpm.io/settings/cli#pmonfail) 会阻止 pnpm 切换到 `package.json` 中声明的包管理器版本。请提交这些设置，以便项目共享相同的策略。
>
> `runtimeOnFail: ignore` 也会影响其他已声明的运行时，包括 Bun 和 Deno。如果项目依赖 pnpm 管理它们，请在启用此设置之前加以考虑。将现有项目切换到此策略可能会在下一次安装时改变 `pnpm-lock.yaml` 中的运行时条目；请审阅这些更改并连同配置一起提交。

## 包管理器选择

包管理器的选择使用以下优先级：

1. 显式命令覆盖
2. `VP_PACKAGE_MANAGER`
3. 顶层 `packageManager`
4. `devEngines.packageManager`
5. 锁文件或管理器专用配置
6. 具名包管理器的全局默认版本
7. 具名 shim 的最新版本（`npm` 使用 Node.js 捆绑的版本）

`VP_PACKAGE_MANAGER` 为 `vp install` 等命令选择管理器和版本。直接调用包管理器 shim 时会忽略此变量，并使用独立的版本覆盖：

| 变量              | Shim                        |
| ----------------- | --------------------------- |
| `VP_NPM_VERSION`  | `npm`、`npx`                |
| `VP_PNPM_VERSION` | `pnpm`、`pnpx`、`pn`、`pnx` |
| `VP_YARN_VERSION` | `yarn`、`yarnpkg`           |
| `VP_BUN_VERSION`  | `bun`、`bunx`               |

这些变量接受版本、范围或 npm dist-tag，例如 `10.18.0`、`10`、`latest` 或 `latest-10`，并覆盖匹配 shim 的项目版本和默认版本。它们不会改变 `vp install` 选择的管理器或版本。

`vp env use pnpm@10.20.0` 会为当前 shell 设置 `VP_PNPM_VERSION`，正如 `vp env use node@22` 会设置 `VP_NODE_VERSION`。每个包管理器都有自己的覆盖，因此切换 Yarn 不会清除 pnpm 的覆盖。`vp env use` 不会设置或清除 `VP_PACKAGE_MANAGER`。

直接调用 shim 时，版本按以下顺序解析：匹配的环境变量；没有 shell 包装器时使用匹配的会话文件；然后是项目配置和家族默认值。`vp env current pnpm` 和 `vp env which pnpm` 检查这种 shim 选择；`vp env current pm` 报告为 vp 命令选定的管理器。

```bash
VP_PACKAGE_MANAGER=pnpm@10.18.0 vp install
VP_PNPM_VERSION=10.20.0 pnpm --version
```

这些覆盖在受管模式下生效。包管理器在 Vite+ 启动它之后也可能执行自己的版本切换；例如 pnpm 11+ 的 [`pmOnFail`](https://pnpm.io/settings/cli#pmonfail) 默认为 `download`，可能会切回 `package.json` 中的版本。要让 Vite+ 控制 pnpm 版本，请在项目的 `pnpm-workspace.yaml` 中设置 `pmOnFail: ignore`。在 pnpm 10 中，对应的设置是 `managePackageManagerVersions`。

当 `devEngines.packageManager` 声明了一个 pnpm 版本范围时，Vite+ 会选择 `pnpm-lock.yaml` 在该范围内锁定的版本，因为 pnpm 启动时会切换到该版本。pnpm 11+ 将其记录在锁文件开头的环境文档中（`importers["."].packageManagerDependencies.pnpm`）。当 `lockfileDir` 或 `--lockfile-dir` 移动了锁文件位置时，Vite+ 会从该目录读取。所读锁文件对应于 pnpm 运行命令所在的项目：`pnpm --dir docs install` 会为 `docs` 中的项目选择版本，而 `--ignore-workspace` 会将工作区包视为独立项目。

当 pnpm 不会切换版本时，Vite+ 会忽略锁文件：

- `pmOnFail` 或 `devEngines` 条目的 `onFail` 不是 `download`。
- `lockfile` 为 `false`（例如使用了 `--no-lockfile`）。
- `PNPM_CONFIG_MANAGE_PACKAGE_MANAGER_VERSIONS` 为 `false`。
- 命令会以启动时的 pnpm 版本运行，例如 `pnpm dlx`、全局安装，或不带 `--location project` 的 `pnpm config get`。

Vite+ 按与 pnpm 相同的来源和优先级读取 `pmOnFail`、`lockfile` 和 `lockfileDir`：命令行、`PNPM_CONFIG_*` 环境变量，然后是 `pnpm-workspace.yaml`。`pmOnFail` 也可来自 pnpm 的全局 `config.yaml`，优先级最低。命令行来源包括 `pnpm` shim、诸如 `vp install --no-lockfile` 的 vp 命令，以及 `vp env exec --node <version>` 运行的 pnpm 命令。脚本名称之后的选项属于脚本本身：`pnpm build --dir ../dist` 和 `pnpm run build --dir ../dist` 使用当前项目的 pnpm。

没有可用锁文件时，Vite+ 只会考虑未绑定项目完整性哈希的已缓存 pnpm 版本，且每个版本必须来自为其可执行文件配置的 registry。Vite+ 会选择满足范围的最高版本；如果没有符合条件的缓存版本，Vite+ 会通过 registry 元数据查找最新的匹配发布版本。

切换 registry 后，`vp env list` 仍可能显示来自先前 registry、但 Vite+ 无法离线使用的版本。

项目选择只作用于匹配的 shim。例如，pnpm 控制 `pnpm`、`pnpx`、`pn` 和 `pnx`；调用 `npm` 仍会独立解析 npm。没有匹配的项目选择时，具名 shim 使用其配置的默认版本，否则使用最新版本且不会提示。npm shim 会回退到 Node 捆绑的 npm。当没有配置项目版本或全局默认值时，`vp env use npm` 会为当前 shell 选择独立 npm 的最新版本。

包管理器规格遵循 npm 的顺序：精确版本，然后是 semver 范围，最后是 dist-tag。`default` 是 `latest` 的别名，但对 npm 而言，它选择 `PATH` 上的 npm。

Vite+ 使用你的 [npm registry 设置](/guide/global-cli#npm_config_registry)来解析和下载受管包管理器，这些请求会跳过项目和工作区的 `.npmrc` 文件。你的包管理器在安装依赖时仍会使用其常规配置。

**Dist-tag 缓存**

当解析包管理器的 dist-tag（如 `latest` 或 `latest-10`）时，包括具名 shim 回退到最新版本的情况，解析出的版本会缓存一小时。当无法访问注册表时，过期的缓存仍然可用。对于 `https://registry.npmjs.org` 以外、配有凭据的注册表，由于其响应可能因用户而异，每次解析都会重新查询。

`pn` 运行与 `pnpm` 相同的受管二进制，`pnx` 运行与 `pnpx` 相同的受管二进制（`pnpm dlx`）。这些别名也适用于 v11 之前的受管 pnpm 版本。

## 环境模式

受管模式默认开启，因此 Node.js 和已配置的包管理器 shim 会通过 Vite+ 解析，并为当前项目选择正确的版本。全新安装在用户启用环境管理后，会为 npm、pnpm、Yarn 和 Bun 记录受管模式。

要启用受管模式，请运行：

```bash
vp env on
```

这会为两个组件启用受管模式。它们的模式也可以单独更改，包括单独某个包管理器家族：

```bash
vp env on node
vp env off pm
vp env off pnpm
vp env on bun
```

如果你不希望 Vite+ 首先管理 Node.js，请运行：

```bash
vp env off
```

这会将两个组件切换为系统优先模式。Vite+ 优先使用系统工具，回退到受管安装。混合配置可以组合：通过 PATH 查找 Node.js 的包管理器启动器会获得 Node 模式选定的运行时。

使用 `pm` 会为当前支持的所有包管理器记录所选模式，并替换它们各自的选项。不带选择器的 `on` 或 `off` 会做同样的事，同时还会更改 Node.js。

## 命令

### 设置

- `vp env setup` 创建工具 shim 并写入 shell 设置脚本。
- `vp env setup --refresh` 使用你保存的偏好重新创建 Vite+ shim 并重新生成 shell 设置脚本。
- `vp env on` / `vp env off` 在 Vite+ 受管模式和系统优先模式之间切换；追加 `node`、`pm`、`npm`、`pnpm`、`yarn` 或 `bun` 可缩小更改范围。
- `vp env print` 打印两个组件的 PATH 设置；追加选择器可只打印一个。

升级会自动刷新设置。之后请打开新终端或重新加载 shell 设置脚本。

PowerShell 需要在当前 shell 中点源（dot-source）生成的设置脚本，`vp env use` 才能只影响该 shell 会话：

```powershell
. "$env:APPDATA\vite-plus\env.ps1"
```

如果较旧的 Vite+ 安装使用 `%USERPROFILE%\.vite-plus`，请改为加载该目录中的 `env.ps1` 文件。

将那行添加到 PowerShell `$PROFILE` 的末尾，即可在新 shell 中自动应用。它不需要提升权限。

如果配置文件尚不存在，请创建它：

```powershell
if (-not (Test-Path $PROFILE)) { New-Item $PROFILE -Force }
```

打开配置文件进行编辑：

```powershell
Invoke-Item $PROFILE
```

Windows 命令提示符（`cmd.exe`）无法定义 `vp env use` 更新当前 shell 会话所需的包装函数。请改用生成的 `vp-use.cmd` 命令：

```batch
vp-use 20
node --version
vp-use --unset
```

只有 `vp env use` 需要这个替代命令。其他 `vp env` 命令在命令提示符中正常工作。在 Windows 上，`vp env setup` 会在 bin 目录中创建 `vp-use.cmd`。

在 CI 中，`vp env use` 可以在没有 shell 初始化的情况下运行。它会在解析后的状态目录中为每个运行时或包管理器写入一个临时会话文件，例如 `.session-node-version` 或 `.session-pnpm-version`。同一作业中后续的 shim 调用会使用这些文件解析相同的环境。

#### Shell 补全

全局 CLI 支持在 Bash、Zsh、Fish、Nushell 和 PowerShell 中使用 Tab 补全。运行 `vp env setup` 并按它打印的 shell 设置说明启用。按 Tab 补全命令，或在 `vp run` 和 `vpr` 之后补全[任务名称](/guide/run#概览)。任务补全会读取项目文件，而不会启动 Node.js 或执行项目代码。

- **Zsh**：如果你的 shell 尚未初始化补全，请在加载设置脚本之前运行 `autoload -Uz compinit; compinit`。
- **Nushell**：补全需要 `PATH` 中有 `fish`。请使用 Nushell 0.112.1 或更高版本；参见[全局 CLI](/guide/global-cli) 中的 Nushell 版本说明。

### 管理

- `vp env default` 显示全局 Node.js 默认版本以及每个已配置的包管理器版本。裸版本设置 Node.js；带限定符的规格（如 `pnpm@10.18.0`）设置该包管理器的 shim 默认值，而不会替换 Bun、Yarn 或 npm 的默认值。`--unset` 清除所有默认值，除非指定了范围。
- `vp env default <version>` 会在保存前安装所选版本，因此下载失败时原有默认值保持不变。使用 `--no-install` 可直接保存默认值并在首次使用时下载。
- `vp env default <lts|latest>` 和包管理器 dist-tag（如 `pnpm@latest` 或 `pnpm@latest-10`）会在每次使用时重新解析，因此默认值会跟随标签变化，包括 `latest` 的新主版本。其他版本和范围（如 `24` 或 `pnpm@10`）在设置时会解析为确切版本。
- `vp env pin` 显示或写入项目固定版本。Node.js 固定使用当前目录。包管理器固定使用工作区根目录的 `package.json`，不在工作区中时使用当前项目的 `package.json`。同时固定两个组件可能会更新两个不同的文件。

  现有的 `.node-version` 和顶层 `packageManager` 字段会继续更新以保持兼容性。当现有 `.nvmrc` 是当前目录中生效的 Node 来源时，它会被更新，其注释和其他非版本内容会保留。否则 Vite+ 会写入匹配的 `devEngines` 条目。

  当标准输入为终端时，Vite+ 在修改现有固定版本前会请求确认。对于非终端标准输入或传入 `--force` 时，会直接更新而不等待回复。

  使用 `--target node-version`、`--target nvmrc`、`--target dev-engines` 或 `--target package-manager` 显式选择固定来源。这不会改变项目目录。包管理器的输出会显示相对于当前工作目录的文件路径以及被更新的字段，或在覆盖现有内容前的确认提示中显示目标。在子目录中固定不会修改继承的 `.nvmrc`。

- `vp env unpin`（`vp env pin --unpin` 的别名）默认移除两个生效的固定版本。追加选择器可只移除一个。Node.js 的移除使用当前目录。包管理器的移除使用工作区根目录的清单，不在工作区中时使用当前项目的清单。`--target` 在该范围内选择固定来源。输出会标明被移除的包管理器字段，或在未找到匹配固定版本时列出检查过的字段。优先级较低的声明不会被删除。
- `vp env use` 激活完整的项目环境。显式规格会覆盖选定的组件；`--unset` 会清除两者，除非指定了范围。
- `vp env install` 安装完整解析后的环境、选定的组件或显式规格。

  Vite+ 会按 registry 分别缓存包管理器。使用默认 npm registry 时，如果项目固定了版本和 SHA-512 哈希，Vite+ 可以复用旧版安装的 npm、11 及以下版本的 pnpm 或 Yarn Classic。Vite+ 会对照官方归档摘要校验固定值，并将结果保存在安装目录旁。对于 Vite+ 内置的 pnpm 版本和哈希，该校验可离线工作；其他版本在首次使用时需要 registry 元数据。

  如果 Vite+ 无法确认旧版安装，它会重新下载并校验该包管理器。如需提前为离线使用做好准备，请在联网时于项目中运行 `vp env install pm`。

- `vp env uninstall` 移除由显式版本或选择器（如 `22` 或 `lts`）解析出的 Node.js 版本。包管理器需要带限定符的精确版本，例如 `pnpm@10.18.0`。这会移除该版本跨所有 registry 和完整性哈希的全部缓存副本。
- `vp env clean` 移除未使用的安装。使用 `clean node`、`clean pm` 或具体的包管理器。当前版本和配置的默认版本会保留。清理 Node.js 时也会移除因安装中断而残留的不完整下载文件。
- `vp env exec` 在解析后的环境中运行命令。使用 `--node` 和 `--package-manager`；`--npm` 是 `--package-manager npm@…` 的别名。
- `vp node` 使用解析后的 Node.js 运行时，并向子进程暴露选定的包管理器路径。它按原样运行 Node.js，因此 TypeScript 文件只能获得 Node.js 的类型剥离；[`vpx <file>`](/guide/vpx) 在同一运行时上以完整的 TypeScript 支持运行它们。

### 检查

- `vp env current` 显示当前解析后的环境
- `vp env doctor` 运行环境诊断。追加 `node` 聚焦 Node.js，`pm` 表示所有包管理器，或 `npm`、`pnpm`、`yarn`、`bun` 表示特定包管理器。
- `vp env which` 显示将使用哪个工具路径
- `vp env list` 显示常规用途下已安装的受管 Node.js 版本和包管理器，不包含仅由[全局 CLI 安装](/guide/global-cli#安装)使用的 pnpm 副本。使用选择器（如 `vp env list node`）可缩小输出范围。
- `vp env list-remote` 并发获取 Node.js 和全部四个包管理器注册表；选择器可缩小网络请求。`--lts` 隐式选择 Node.js。

## 项目设置

- 使用 `vp env pin` 固定项目版本
- 正常使用 `vp install`、`vp dev` 和 `vp build`
- 让 Vite+ 为项目选择正确的运行时

## 示例

```bash
# 设置
vp env setup                  # 创建 Node.js 和包管理器 shim
vp env on                     # 管理 Node.js 和包管理器
vp env off pm                 # 仅优先使用系统包管理器
vp env off pnpm               # 仅优先使用系统 pnpm
vp env print                  # 打印两个组件的 PATH 设置

# 管理
vp env pin lts                # 仅将 Node.js 固定到确切版本
vp env pin node@26            # 将 Node.js 26 固定到确切版本
vp env pin lts pnpm@10        # 将两个项目组件固定到确切版本
vp env pin pnpm@latest-10     # 将 pnpm 固定到其 latest-10 dist-tag 的版本
vp env install                # 安装完整解析后的环境
vp env use 20 pnpm@10         # 为此 shell 覆盖两个组件
vp env use --unset pnpm       # 仅移除 pnpm 会话版本
vp env use --unset pm         # 移除所有包管理器会话版本

# 管理（全局）
vp env default lts            # 始终使用最新 LTS，包括新的主版本
vp env default node@24        # 将 Node.js 默认值固定到确切版本
vp env default pnpm@10        # 将 pnpm 默认值固定到确切版本
vp env clean                  # 移除未使用的受管 Node.js 和包管理器版本

# 检查
vp env current                # 显示当前解析后的环境
vp env current --json         # 供自动化使用的 JSON 输出
vp env which node             # 显示将使用哪个 node 二进制
vp env which npx              # 当 packageManager 匹配时显示固定的包管理器别名
vp env list                   # 显示受管的 Node.js 和包管理器版本
vp env list node              # 仅显示 Node.js 安装
vp env list-remote --lts      # 仅列出 Node.js LTS 版本

# 执行
vp env exec --node lts --package-manager pnpm@10 pnpm install
vp env exec node -v           # 使用 shim 模式并自动解析版本
vp node script.js             # 简写：用解析后的版本运行 Node.js 脚本
vp node -e "console.log(1+1)" # 简写：转发任何 node 标志或参数
```

## JSON 输出

`current`、`list` 和 `list-remote` 的 JSON 输出按组件组织。`current --json` 返回同级的 `node` 和 `package_manager` 对象：

```json
{
  "node": {
    "version": "22.0.0",
    "source": "devEngines.runtime",
    "source_path": "/project/package.json",
    "project_root": "/project",
    "bin_path": "/home/.local/share/vite-plus/js_runtime/node/22.0.0/bin/node",
    "installed": true,
    "mode": "managed"
  },
  "package_manager": {
    "name": "pnpm",
    "version": "10.18.0",
    "source": "packageManager",
    "source_path": "/project/package.json",
    "project_root": "/project",
    "bin_paths": {
      "pnpm": "/home/.local/share/vite-plus/package_manager/pnpm/.cache-v1/10.18.0/r-<key>/pnpm/bin/pnpm",
      "pnpx": "/home/.local/share/vite-plus/package_manager/pnpm/.cache-v1/10.18.0/r-<key>/pnpm/bin/pnpx"
    },
    "installed": true,
    "mode": "managed"
  }
}
```

这里的 `r-` 表示项目未指定完整性哈希，`<key>` 代表 registry 指纹。当项目提供了完整性哈希时，新安装会使用 `p-<key>`，且指纹同时覆盖该哈希。

`list --json` 和 `list-remote --json` 按组件分组版本，即使多个 registry 提供了同一版本，每个版本也只列出一次。以下示例展示了全新安装后在项目外运行 `vp env list --json` 的输出：

```json
{
  "node": [{ "version": "24.24.0", "current": false, "default": false }],
  "package_managers": {
    "bun": [],
    "npm": [],
    "pnpm": [],
    "yarn": []
  }
}
```

安装完成后 `pnpm` 数组为空是预期行为。如果你运行 `vp env install pnpm@10.34.10`，`vp env list` 就会在 `pnpm` 下显示 `10.34.10`。

在 `vp env list --json` 中，`current` 标记 Vite+ 在受管模式下会选择的版本。在[系统优先模式](#环境模式)下，请运行 `vp env current --json` 查看 Vite+ 是否使用了 `PATH` 上的其他版本。`default` 标志标记已配置的默认版本。该列表不会记录各个版本的安装方式。

要检查所选工具是否已安装，请读取 `vp env current --json` 中的 `node.installed` 和 `package_manager.installed`。如果未选择包管理器，输出会省略 `package_manager`。使用 `vp env current pnpm --json` 可直接检查 `pnpm` shim。

选择器会省略未选中的顶层字段或包管理器家族。注册表列表是全有或全无：任何选定的注册表请求失败时，Vite+ 不会打印部分人类可读或 JSON 结果。

## 自定义 Node.js 镜像

设置 `VP_NODE_DIST_MIRROR` 可为 Node.js 版本查询与下载指定镜像。默认 URL 取决于你的平台：

- macOS、Windows 和 glibc Linux 使用 `https://nodejs.org/dist`。
- musl Linux 使用 `https://unofficial-builds.nodejs.org/download/release`。

```bash
# 从自定义镜像安装特定版本
VP_NODE_DIST_MIRROR=https://my-mirror.example.com/nodejs/dist vp env install 22

# 使用自定义镜像设置全局默认版本
VP_NODE_DIST_MIRROR=https://my-mirror.example.com/nodejs/dist vp env default lts

# 在 shell 配置文件（.bashrc、.zshrc 等）中永久设置
echo 'export VP_NODE_DIST_MIRROR=https://my-mirror.example.com/nodejs/dist' >> ~/.zshrc
```

有关防火墙规则，请参阅[网络主机](/guide/global-cli#网络主机)。

## Node.js 签名校验

从官方 `nodejs.org` 分发安装 Node.js 时，Vite+ 会下载 PGP 签名的 `SHASUMS256.txt.asc`，并在信任任何校验和之前用内置的 Node.js 发布密钥验证它。这可以防止被篡改的 `SHASUMS256.txt` 与匹配的恶意归档配对。下载归档的 SHA-256 校验和始终会在之后验证。

如果 `SHASUMS256.txt.asc` 下载失败（例如被代理拦截），Vite+ 会从同一发布目录下载 `SHASUMS256.txt` 及其分离签名 `SHASUMS256.txt.sig`，并使用相同的密钥进行验证。如果两个签名文件都无法下载，安装会中止并列出每个失败文件及其 HTTP 状态码或网络错误。请在代理规则中放行这些文件，或将 `VP_NODE_DIST_MIRROR` 设置为受信任的镜像。一旦签名无效，安装会立即中止：Vite+ 不会尝试另一个文件，也不会回退到仅校验和验证。

仅发布纯 `SHASUMS256.txt` 的自定义镜像（`VP_NODE_DIST_MIRROR`）会回退到仅校验和验证。确实发布了 `.asc` 的镜像仍会验证其签名，无效签名是硬错误。

如果未来的密钥环或证书问题阻止下载，请设置 `VP_NODE_SKIP_SIGNATURE_VERIFY` 临时绕过 PGP 验证。SHA-256 校验和仍会验证，并且 Vite+ 在跳过签名检查时会打印警告：

```bash
VP_NODE_SKIP_SIGNATURE_VERIFY=1 vp env install 22
```

## 替代 nvm 或 fnm

`vp env` 可以替代 [nvm](https://github.com/nvm-sh/nvm) 和 [fnm](https://github.com/Schniz/fnm) 进行 Node.js 版本管理。它会读取这些工具使用的版本文件，因此现有项目无需改动。`vp env` 命令本身不运行 Node.js，因此使用较旧版本（如 Node.js 16 或 18）的项目也能正常工作。

### nvm / fnm 与 Vite+ 的相似之处

- `.nvmrc` 和 `.node-version` 文件可原样使用。Vite+ 还会读取 `package.json` 中的 `engines.node` 和 `devEngines.runtime`。来源优先级请参阅[Node.js 版本选择](#nodejs-版本选择)。
- `.nvmrc` 文件可以包含精确版本（如 `18.20.8` 或 `v18.20.8`）、主版本号（如 `18`）、LTS 别名（如 `lts/*` 或 `lts/hydrogen`），或表示最新发行版的 `node`。Vite+ 会忽略 `system`、`default` 和 `iojs`，然后检查下一个来源。
- 不需要目录切换钩子（例如 `fnm env --use-on-cd` 或 nvm 自动切换脚本）。`node`、`npm` 和 `npx` shim 每次运行时都会为当前目录选择对应版本。只要 shim 目录位于 `PATH` 中，编辑器或脚本也会获得相同的版本。
- 当 shim 所需的版本尚未安装时，Vite+ 会自动安装它。如需提前安装某个版本，请使用 `vp env install`。

### 命令对照表

| 任务                    | nvm                       | fnm                               | Vite+                               |
| ----------------------- | ------------------------- | --------------------------------- | ----------------------------------- |
| 安装版本                | `nvm install 18`          | `fnm install 18`                  | `vp env install 18`                 |
| 在当前 shell 中使用版本 | `nvm use 18`              | `fnm use 18`                      | `vp env use 18`                     |
| 设置默认版本            | `nvm alias default 18`    | `fnm default 18`                  | `vp env default 18`                 |
| 固定项目版本            | 编辑 `.nvmrc`             | 编辑 `.node-version`              | `vp env pin 18`                     |
| 显示当前版本            | `nvm current`             | `fnm current`                     | `vp env current`                    |
| 列出已安装版本          | `nvm ls`                  | `fnm list`                        | `vp env list node`                  |
| 列出可用版本            | `nvm ls-remote`           | `fnm list-remote`                 | `vp env list-remote node`           |
| 使用指定版本运行命令    | `nvm exec 18 node app.js` | `fnm exec --using=18 node app.js` | `vp env exec --node 18 node app.js` |
| 显示 `node` 路径        | `nvm which current`       |                                   | `vp env which node`                 |
| 卸载版本                | `nvm uninstall 16.20.2`   | `fnm uninstall 16.20.2`           | `vp env uninstall 16.20.2`          |

`vp env use` 仅影响当前 shell，且需要 `vp env setup` 提供的 shell 配置。在命令提示符中请改用 `vp-use`。参见[设置](#设置)。

`vp env pin` 会更新现有的 `.nvmrc` 或 `.node-version` 文件。其他固定目标请参阅[管理](#管理)。

### 从 nvm 或 fnm 迁移

1. 安装 Vite+ 全局 CLI。参见[全局安装 `vp`](/guide/getting-started)。
2. 确保 Vite+ 正在管理 Node.js：

   ```bash
   vp env on node
   ```

3. 从你的 shell 配置文件（例如 `~/.zshrc`、`~/.bashrc` 或 PowerShell `$PROFILE`）中移除加载 nvm 或 fnm 的行。这些行会把 nvm 或 fnm 的 `node` 放在 `PATH` 上 Vite+ shim 的前面。例如：

   ```bash
   # nvm
   export NVM_DIR="$HOME/.nvm"
   [ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

   # fnm
   eval "$(fnm env --use-on-cd)"
   ```

4. 打开新终端并运行 `vp env doctor node`。在其 `PATH` 部分中，`node` 一行必须显示 Vite+ shim。如果出现类似 `node ~/.nvm/... (not vp shim)` 的警告，说明另一个 `node` 仍然排在前面。
5. 在每个项目中运行 `node -v` 以检查所选版本。
6. 使用 [`vp install -g`](/guide/package-management/global-packages) 重新安装所需的全局命令行工具。在 nvm 或 fnm 下用 `npm install -g` 安装的包仍保留在那些工具的目录中。
7. 检查完项目后，即可卸载 nvm 或 fnm。

### 较旧的 Node.js 发行版

只要 Node.js 官方为你的操作系统和 CPU 架构发布了二进制文件，`vp env` 就可以安装该发行版。

你运行的包管理器及其他工具仍保留各自的 Node.js 版本要求。
