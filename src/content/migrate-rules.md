# 迁移规则

本参考详细说明 `vp migrate` 究竟会对项目做什么：如何更新依赖、重写源码导入与包脚本，以及调整包管理器配置。命令概览与工作流参见[迁移指南](/guide/migrate)。

除[迁移之前](#迁移之前)（列出由你自己完成的步骤）之外，下文所述均为自动行为。

## 迁移之前

1. 运行 `vp upgrade`，让全局 CLI 拥有最新的迁移规则。本地 `vite-plus` 版本较旧并不构成阻塞：当项目的本地副本较旧时，迁移会委托给全局 CLI。
2. 必要时先把项目升级到 Vite 7+ 与 Vitest 4+。
3. 从工作区根目录运行 `vp migrate`。在自动化环境中使用 `--no-interactive`。
4. 审查每个变更的清单文件、包管理器配置、源码重写与生成的锁文件。
5. 用 `vp install`、`vp check`、`vp test` 与 `vp build` 验证。

迁移是幂等的：成功迁移后再次运行不应产生新的差异。

## 升级与完整安装

在已经依赖 `vite-plus` 的项目上，`vp migrate` 只执行升级：更新依赖与包管理器配置，并完成导入收尾。它不会触碰项目设置。

- `--full` 还会执行设置操作：git 钩子、编辑器配置、代理文件、ESLint、Prettier、tsup 与 tsx 迁移、框架 shim、tsconfig 的 `baseUrl` 修复，以及 Volta 到 `.node-version` 的转换。
- `--full` 会检查现有的 Renovate 配置是否包含 `group:vitePlus` 预设。参见[依赖机器人](/guide/upgrade-project#依赖机器人)。
- `--hooks`、`--agent` 与 `--editor` 可在不加 `--full` 的情况下选择执行单个设置操作。

当默认升级跳过了本应执行的设置操作时，它会打印一条提示，建议运行 `vp migrate --full`。而 `--full` 会以警告保留的运行器用法（例如执行类型检查的 ts-node 命令或 `require('ts-node').register()` 调用）不会触发该提示。全新的（非 Vite+）项目始终执行完整迁移。

## TanStack Router

TanStack Router 会在每次构建时重新生成 `src/routeTree.gen.ts`。在 monorepo 中，`vp create` 和 `vp migrate` 会将每个应用的路径（例如 `apps/web/src/routeTree.gen.ts`）添加到根配置的 `fmt.ignorePatterns` 和 `lint.ignorePatterns` 中。对于已有的 Vite+ 工作区，请运行 `vp migrate --full`。自定义的路由树路径请手动添加到这两个列表中。

如果 CLI 无法安全地添加根配置块，会显示警告：

- 如果 `...shared` 之类的展开语法可能提供该配置块，请将相对于工作区的路径添加到共享配置中。
- 如果根目录从 `vite` 导入 `defineConfig`，`vp create` 会保持其原样。要使用 Vite+ 选项，请导出普通对象，或在根目录安装 `vite-plus` 并导入其 `defineConfig`。
- 新增的根配置块可能会覆盖包级设置（即使是没有名称的私有包）。若从应用目录运行检查，请将 `src/routeTree.gen.ts` 添加到应用的 `ignorePatterns`；若从根目录运行检查，请将包级设置移至[根配置 overrides](/guide/monorepo)并将工作区相对路径添加到根 `ignorePatterns`。

## Oxlint JSON 继承

当 `.oxlintrc.json` 或 `.oxlintrc.jsonc` 使用 `extends` 时，`vp migrate` 会相对声明它的配置来解析每个文件路径。它会创建共享的 TypeScript 配置，并通过 `lint.extends` 导入它们，包括嵌套继承。Oxlint 会沿用既有的合并顺序、规则严重级别与 overrides。普通的 `vp lint` 无需 `-c` 标志即可使用迁移后的规则。

迁移假定项目是 ESM。共享配置会成为同级的 `.ts` 文件。JavaScript 与 TypeScript 配置中的导入使用 `.js` 说明符，Vite 与 TypeScript 会把它们解析到生成的源文件，而无需更改编译器设置。文件级的 TypeScript pragma 会保留在生成的导入之前。工作区使用方会复用同一批生成的模块，包括拥有某个共享配置的工作区自身。迁移默认值保留在每个工作区本地的 `lint` 块中。编辑这些 TypeScript 文件即可更新共享设置。原始的共享 JSON 与 JSONC 文件仍可供其他使用方使用；对它们的编辑不会更新迁移后的配置。

JS 插件声明保留在其原始配置或 override 中。相对插件路径会在运行时通过 `fileURLToPath(new URL(..., import.meta.url))` 变为绝对路径。显式继承的 `typeAware` 与 `typeCheck` 设置优先于迁移默认值。

清理会独立移除每个已完成工作区的符号链接。仍留在磁盘上的共享别名会保留其目标与依赖可用。

共享配置的拥有者会通过引用共享模块，把 `env`、`globals`、`settings` 与 `ignorePatterns` 保留在其 `lint` 块的顶层。对这些字段的编辑作用于拥有者。其他使用方不会继承它们。

生成的模块包含来源标记。之后的迁移尝试会复用这些模块而不替换用户的编辑，因此被保留的使用方可以在其冲突解决后再迁移。没有匹配标记的既有模块仍视为冲突。

失败的合并与已有的 `lint` 块会在 Vite 配置中记录待处理标记，因此孤立的失败可以在冲突解决后重试。成功的合并会移除该标记。已完成的工作区合并会记录完成标记，包括被内联合并的配置。修复无法读取的配置后，再次运行 `vp migrate` 即可迁移其余使用方，并移除不再需要的 JSON 文件。

共享配置导入使用字面路径，以便 Vite 与 TypeScript 能解析包含 `#` 或 `%` 的文件名。包含 `?` 或字面反斜杠的相对导入路径需要手动迁移：Vite 把 `?` 视为查询分隔符，TypeScript 把反斜杠视为路径分隔符。这些情况下迁移会保留 JSON 配置并报告警告。

缺失的文件、无效的 JSON、继承循环、冲突的输出文件，以及相对 Vite 配置目录解析结果不同的包本地插件，都会产生警告并保留原始配置。项目或工作区之外的配置、`node_modules` 内的配置、CommonJS 形式的 Vite 配置，以及已有的 `lint` 块，都需要手动合并。工作区 JSON 的移除会等到所有迁移结果都已知后才进行。被保留的 JSON 使用方会保留其传递依赖，包括拥有者已成功迁移的配置。如果继承图无法读取，工作区 JSON 文件会被保留，其拥有者使用共享模块，因为无法读取的使用方可能仍会引用它们。`vp lint` 仍然拒绝 `lint.extends` 中的字符串路径；路径解析只发生在迁移期间。

## 打包配置

`vp migrate` 会为 [tsdown 0.23](https://github.com/rolldown/tsdown/releases/tag/v0.23.0) 更新 `vite.config.*` 中的静态 `pack` 对象以及 `tsdown.config.*` 中导出的对象。该操作也会在现有 Vite+ 项目上运行（无需 `--full`），包括工作区包。支持数组以及由 `defineConfig` 回调直接返回的对象。JSON 形式的 tsdown 配置在合并进 `vite.config.ts` 后会获得相同的更新。

| 旧选项                                                             | 更新后的选项                                                |
| ------------------------------------------------------------------ | ----------------------------------------------------------- |
| `bundle: false`                                                    | `unbundle: true`                                            |
| `bundle: true`                                                     | 移除；打包仍是默认行为                                      |
| `outExtension`                                                     | `outExtensions`                                             |
| `publicDir`                                                        | `copy`                                                      |
| `removeNodeProtocol: true`                                         | `nodeProtocol: 'strip'`                                     |
| `injectStyle`                                                      | `css.inject`                                                |
| `inlineOnly` / `deps.onlyAllowBundle`                              | `deps.onlyBundle`                                           |
| `noExternal`                                                       | `deps.alwaysBundle`                                         |
| `skipNodeModulesBundle: true` / `deps.skipNodeModulesBundle: true` | `deps.neverBundle: true`                                    |
| `dts.tsgo` / `dts.oxc`                                             | 通过 `dts.generator` 选择；保留生成器选项对象并移除布尔标志 |
| `dts.cjsReexport`                                                  | 移除；tsdown 会单独生成 CJS 声明                            |
| `tsdown` 或 `vp pack` 脚本中的 `--public-dir`                      | `--copy`                                                    |

迁移会在最终依赖安装之前检查项目已安装的 tsdown 版本。对于 Vite+ pack 配置，它会读取已安装的 `vite-plus/dist/toolchain.json`。这也包括在迁移重写导入之前就已经导入 `vite-plus/pack` 的 `tsdown.config.*` 文件。独立的 tsdown 配置使用其已安装的 tsdown 版本。没有该清单的旧版 Vite+ 安装保留旧默认值。对于 tsdown 0.23 或更高版本，它不会插入兼容性默认值。对于较旧或未知的版本，它会在缺失时把 `deps.resolveDepSubpath` 设为 `true`，以保留先前的默认值。已启用的 ATTW 检查在未设置 profile 时会获得 `profile: 'strict'`。显式值（包括 `false`）保持不变。

插入的设置包含带文档链接与采用新默认值说明的注释。移除 `deps.resolveDepSubpath: true` 可[按原样保留外部子路径导入](https://tsdown.dev/options/dependencies#deps-resolvedepsubpath)。移除插入的 `attw.profile: 'strict'` 可使用新的 `esm-only` [解析配置](https://tsdown.dev/options/lint#profiles)。这会跳过 `node10` 与 CommonJS 解析检查。如果你的包需要先前行为，请保留其中任一设置。迁移不会把这类注释添加到显式设置上。

`noExternal` 会移到 `deps.alwaysBundle`，并保留匹配表达式、引用与回调方法。已有的 `deps.alwaysBundle` 值保持不变。

当 `external` 与任一种 `skipNodeModulesBundle` 形式同时出现时，静态匹配器与对本地常量的引用会在设置 `deps.neverBundle` 之前移到 `inputOptions.external`。常量声明与引用保持完整。这会保留原始匹配规则，包括外部文件路径。不支持的匹配器、冲突的 `inputOptions` 以及声明特有的依赖规则会使 pack 对象保持不变，并产生手动迁移警告。

该转换不会求值配置代码。包含展开、计算键或重复键的对象，以及新旧选项冲突的情况，都需要手动审查。动态布尔选择器保持不变。无关的 Vite 与插件选项保持不变。迁移后运行 `vp pack` 检查结果。Node.js 要求、TypeScript 模块解析以及程序化的 `build()` 返回值需要单独审查。

### TypeScript Go 声明构建

如果某个包使用 TypeScript 5 或 6，并选择 `@typescript/native-preview` 进行声明构建，升级 Vite+ 时请运行 `vp migrate`。迁移工具会识别 `pack.dts.generator: 'tsgo'` 以及旧的 `dts.tsgo: true` 语法，在提供编译器的包中安装 TypeScript 7.1 或更高版本，并在未发现其他用途时移除预览依赖。Vite+ 会选择其内置声明插件支持的稳定版，在该稳定版发布前则选择 beta 或 release candidate。迁移报告会显示已安装的版本。共享该编译器的包也会获得新的 `tsc` 命令。已经使用 `typescript@7.0` 构建声明的项目可以继续使用它。

当存在需要经典 TypeScript API 的内容时，迁移会保留 TypeScript 6 或更早版本。这适用于导入该 API 的包、其 `typescript` peer 范围排除了新版本的包或直接依赖，以及使用同一编译器并选择 `generator: 'tsc'` 的配置。此时迁移会将 `generator: 'tsgo'` 改为 `generator: 'tsc'`（使用现有编译器构建声明）并报告该变更。当另一个包已经使用无法运行 `tsc` 的 TypeScript 7 构建同一配置时，迁移会保持配置和 `@typescript/native-preview` 不变并报告冲突。之后若要使用 `tsgo`，请将 `typescript` 升级到 7.1 或更高版本并重新选择 `generator: 'tsgo'`。

迁移会将以下配置报告为需要审查：包含动态编译器选择或自定义 `tsgo.path` 的配置，以及包含除变量声明和一条最终 `return` 之外语句的配置函数。在变量声明之后，返回的 `defineConfig` 调用仅在文件从 `vite-plus`、`vite`、`vitest/config`、`vite-plus/pack` 或 `tsdown` 导入 `defineConfig` 且没有本地声明覆盖它时，才会被视为配置辅助函数；否则迁移会将其报告为需要审查。在 TypeScript 7.1 上，`tsgo.path` 指定的是 API 服务器可执行文件。迁移不会更改被报告为需要审查的配置所使用的编译器，同时也会报告加载同一编译器的其他配置。当另一个包在升级后或迁移前已经使用 TypeScript 7 构建该配置时，报告会要求为被审查的编译器使用 TypeScript 7.1，并保留 `generator: 'tsgo'`。当声明文件使用 source map 时，请在 tsconfig 中设置 `compilerOptions.declarationMap: true`。在 TypeScript 7 下，`vp pack` 需要该选项才能写出指向 TypeScript 源码的声明映射。[上游迁移说明](https://github.com/rolldown/tsdown/releases/tag/v0.23.5)

#### 不使用 `vp migrate` 时

如果在不运行 `vp migrate` 的情况下升级 Vite+，对于仍使用 `@typescript/native-preview` 的包，`vp pack` 会报类似如下错误并停止：

```
The selected TypeScript version does not support tsgo. Install `typescript@7.1.0-beta` or newer, or set `tsgo.moduleUrl` to a compatible version.
```

请按与迁移相同的步骤手动修改：

1. 在 pack 配置中，将 `dts.tsgo: true` 替换为 `dts.generator: 'tsgo'`。
2. 找到 `vp pack` 加载的 `typescript`——即从已安装的 `@voidzero-dev/vite-plus-core` 解析出的那个，通常位于工作区根目录。在 pnpm 下，自行声明了 `vite-plus` 和 `typescript` 的包会加载它自己的编译器，即使由 `vp run` 启动其 `vp pack` 时也是如此。
3. 如果没有任何内容需要经典 TypeScript API，请将该包中的 `typescript` 升级到 7.1 或更高版本，并保留 `generator: 'tsgo'`。
4. 如果导入 `typescript` 的代码、`knip` 或 TypeDoc 等工具，或者库的 peer 范围需要 TypeScript 6 或更早版本，请保留该版本并将 `generator: 'tsgo'` 改为 `generator: 'tsc'`。
5. 当没有脚本运行 `tsgo` 且没有代码导入它时，移除 `@typescript/native-preview`。
6. 当配合 `generator: 'tsgo'` 为声明生成 source map 时，在 tsconfig 中设置 `compilerOptions.declarationMap: true`。

若希望保留 TypeScript 6 同时仍使用 `tsgo` 构建声明，可以将 TypeScript 7.1 或更高版本以第二个包名安装（例如将 `typescript-next` 作为 `npm:typescript` 别名），然后让 `pack.dts.tsgo.moduleUrl` 指向它：

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    dts: {
      generator: 'tsgo',
      tsgo: { moduleUrl: import.meta.resolve('typescript-next') },
    },
  },
});
```

两个包都会安装 `tsc` 可执行文件，包管理器可能会链接来自 `typescript-next` 的那个，从而使现有 `tsc` 脚本运行 TypeScript 7。要在脚本中继续使用经典编译器，请在声明 `typescript` 的包中按路径调用它，例如 `node ./node_modules/typescript/bin/tsc --noEmit`。

## 任务缓存配置

`vp migrate` 会把每个任务顶层的 `env`、`untrackedEnv`、`input` 与 `output` 移入该任务的 [`cache`](/config/run) 对象。它会更新 `vite.config.*` 中的静态 `run.tasks` 对象。该操作也会在现有 Vite+ 项目上运行（无需 `--full`），包括工作区包。

| 之前的任务配置   | 更新后的任务配置                |
| ---------------- | ------------------------------- |
| 没有 `cache`     | 添加 `cache` 并放入被移动的设置 |
| `cache: true`    | 用被移动的设置替换 `true`       |
| `cache: { ... }` | 把被移动的设置添加到现有对象    |

```ts
// 之前
build: {
  command: 'vp build',
  env: ['NODE_ENV'],
  input: [{ auto: true }, '!dist/**'],
},

// 之后
build: {
  command: 'vp build',
  cache: {
    env: ['NODE_ENV'],
    input: [{ auto: true }, '!dist/**'],
  },
},
```

被移动的设置会保留其文本与缩进，[迁移之后](#迁移之后)所述的格式化步骤会把它们缩进到 `cache` 内。位于被移动设置上方独立成行的注释，以及紧随该设置之后的同行 `//` 注释，都会随之移动。

该转换不会求值配置代码。当任务具有以下情况时，它会保持任务不变并打印手动迁移警告：

- 展开，或计算键、转义键、重复键；
- 被移动的设置以方法形式书写，如 `input() { ... }`；
- 被移动的设置与其逗号之间存在注释，或在 `cache` 中最后一个设置之后存在注释；
- `cache` 中已存在同名的被移动设置；
- `cache` 的值不是 `true` 或对象字面量。

它还会对位于非导出配置对象中的任务发出警告，例如配置所引用的变量或传给 `mergeConfig` 的对象。在其他模块中创建的任务（例如通过共享辅助函数创建）不会被检测到。请手动移动它们的设置；`vp run` 会列出每一个仍需要处理的任务。

当 `cache: false` 时，被移动的设置不会生效，因此需要决定是移除它们还是启用缓存。在其余方面已是最新的项目上，`vp migrate` 会打印这些警告，而不会运行迁移的其余部分。

## 依赖规则

迁移会保留项目的包管理器声明策略。已有的 `packageManager` 或 `devEngines.packageManager` 字段仍是唯一事实来源，而仅依赖其锁文件的项目保持未固定状态。特别是，迁移不会把自身安装所使用的包管理器版本变成面向贡献者或 CI 的新的精确要求。当迁移推断出未声明的包管理器时，它会打印警告，并为希望显式固定的项目指向 `vp env pin`。

各种工具链依赖的处理方式一览：

| 依赖                           | 处理方式                                                                                                                          |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `vite-plus`                    | 在迁移的包中添加；普通范围会直接或通过 catalog 重新固定到具体目标版本。                                                           |
| `vite`                         | 保留现有声明并指向 core 别名。只使用 `vite-plus` 的 pnpm 包无需新增 `vite` 条目（参见 [Vite 与 Overrides](#vite-与-overrides)）。 |
| `vitest`                       | 在常见的 node 模式场景中移除，因为 `vite-plus` 会传递提供它。仅在[需要直接安装](#何时需要直接安装-vitest)时保留或添加。           |
| `@vitest/*`                    | 直接安装的同步发布包会对齐到捆绑的 Vitest 版本（参见 [Vitest 生态包](#vitest-生态包)）。                                          |
| `@voidzero-dev/vite-plus-test` | 在所有位置移除：依赖、overrides、resolutions 与 catalog 别名。导入会被重写为当前的 `vite-plus/test*` 接口。                       |

Vite+ 捆绑了 Oxlint、Oxfmt、tsdown、`@vitest/browser` 与 `@vitest/browser-preview`，因此迁移会移除它们的 `devDependencies` 条目。如果某个包同时在 `dependencies`、`optionalDependencies` 或 `peerDependencies` 中列出了其中之一，则会保留它的所有声明（包括开发副本）。这类包会发布或运行该工具，而其使用方可能不使用 Vite+。例如，tsdown 插件会将 `tsdown` 保留为 peer 以及用于测试的 devDependency，其 `tsdown` 导入也会保持不变而不会改为 `vite-plus/pack`。迁移还会保留这些声明对应的 catalog 条目，使保留的 `catalog:` 引用仍能解析。

同样的规则也适用于迁移所替换的工具：ESLint 及其插件、Prettier 与 `prettier-plugin-*`、lint-staged、tsup、tsx、oxnode 和 ts-node。保留 tsup 的包也会保留其 tsup 配置和脚本，因为迁移不会在那里运行 `tsdown-migrate`。

### 版本选择

- `vite-plus` 会固定到运行迁移的 CLI 的具体版本，绝不使用 `latest` dist-tag。
- `vite` 别名指向同一 Vite+ 版本中的 `@voidzero-dev/vite-plus-core`。
- 由 catalog 支撑的清单可能包含 `catalog:` 或具名 catalog 引用。迁移会保留该引用，并把所引用的 catalog 值更新为具体的工具链目标版本。
- 有意使用的协议固定会被保留：`workspace:`、`file:`、`link:`、`npm:`、`github:`、Git URL 与 HTTP URL。
- 迁移会协调每个工作区包，而不仅是根清单。共享的 overrides 与 catalog 保留在工作区根目录；提供 peer 的依赖应放在需要它的各个包中。

### Vite 与 Overrides

你可以在 pnpm 包中使用 `vite-plus` 而不声明 `vite`。`vite-plus` 包包含一个别名指向其 core 的 `vite` 依赖，它提供了 Vitest 所需的 peer。迁移会为其他 Vite 使用方保留工作区 override，但不会仅仅因为某个包使用了 `vite-plus` 就为它添加 `vite`。

当包直接安装由 Vite+ 管理的 `vitest` 时，pnpm 11.18.0 及更高版本会将工作区 override 应用于 Vitest 自动安装的 Vite peer。在更早的 pnpm 上，如果该包没有 `vite` 声明，迁移会将 core 别名添加到 `devDependencies.vite`。这使 `@cloudflare/vitest-plugin` 等插件能够向 `vp test` 所使用的同一个 Vitest runner 注册测试。

迁移会在可用时使用解析出的 pnpm 版本；否则，如果声明的范围允许更早版本或版本未知，则会采用相同的变通方案。如果后续迁移移除了 `vitest`，你可以在包不再需要 `vite` 后手动移除它。

迁移会保留包公开的 `peerDependencies.vite` 范围。如果这是该包唯一的 Vite 声明，当 `auto-install-peers=false` 时，pnpm 8 和 9 可能会让 Vitest 缺少 Vite peer；启用自动 peer 安装时，pnpm 8 可能会安装上游 Vite。无论哪种情况，都请将工作区的 Vite+ core 别名添加到包的 `devDependencies.vite` 并保留其公开的 peer 范围。

相关规则：

- 直接声明的 `vite` 绝不会仅因为存在根 override 就被移除。
- 普通或过期的别名会被规范化；具名 catalog 引用会被保留。
- 当迁移在 npm 或 Bun override 中设置或移除包自身的固定版本（`"."`）时，子条目（如 `overrides.vite.postcss`）会保留在 `package.json` 中。
- 在 pnpm 下，受管理的 override 键使用显式的 `@*` 范围（`vite@*`、`vitest@*`）。pnpm 通过替换每个清单（包括 importer 清单）中声明的 spec 来应用 override。裸键会匹配任何 spec，包括 `catalog:`，随后 `vp up` 会把该引用重写为具体版本。`@*` 范围使 override 作用于传递依赖与 peer 声明所使用的 semver 范围，并把 `catalog:` 引用留给 catalog——后者已将其解析为 Vite+ core。迁移会为仍使用裸键的项目重新设置键，并保留其具名 catalog 选择。
- Bun 会为核心别名镜像一个直接依赖以服务于其 peer 解析器；npm 的浏览器 provider 布局可能需要一个顶层 `vite` 边，以便嵌套的 Vitest 包能够解析 `vite`。

### 何时需要直接安装 Vitest

当满足以下任一条件时，迁移会以捆绑的确切版本保留或添加包内的 `vitest`：

- 某个已安装依赖具有非可选的 `vitest` peer，无论是精确版本还是版本范围；
- 该包使用 Vitest 浏览器模式或可选的浏览器 provider；
- 源码或 TypeScript 配置保留了上游 `vitest` 引用；
- 该包声明了 `@nuxt/test-utils`；或
- 依赖元数据不可用，且现有的直接 `vitest` 可能正在满足某个未知的必需 peer。

检测会读取已安装的 peer 元数据，因此像 `vite-plugin-gherkin` 这类名称中不含 `vitest` 的集成也能被处理。

当某个包符合条件时，迁移会：

- 把 `vitest` 添加到该包，而不是不加区分地添加到每个工作区包；
- 在支持时使用现有 catalog 引用，否则使用捆绑的确切版本；以及
- 保留匹配的工作区 override 或 resolution，使依赖图解析出单一的 Vitest 版本。

仅凭 peer 声明并不会安装 Vitest。如果保留下来的 `peerDependencies.vitest` 使用了迁移将要移除的 catalog 条目，会先把它解析为公开的 peer 范围。

### Vitest 生态包

官方现行的 `@vitest/*` 包通常与 Vitest 同步发布。迁移会对齐项目直接安装的这些包，包括 `@vitest/coverage-v8`、`@vitest/coverage-istanbul`、`@vitest/ui` 与 `@vitest/web-worker`：

- 当包管理器支持 catalog 时，它们会通过工具链 catalog 引用：保留已有的 `catalog:` / `catalog:<name>` 引用，为缺少条目的包添加 catalog 条目，并把每个条目更新为捆绑的 Vitest 版本；
- 当不支持 catalog 时（npm、独立的 bun 项目，或 catalog 之前的 pnpm/Yarn），则写入具体的捆绑版本。

**不**参与对齐的包：

- `@vitest/eslint-plugin` 遵循自己的版本线；
- `@vitest/coverage-c8` 停留在较早的版本，没有 Vitest 4 版本；以及
- 第三方 `vitest-*` 集成保持各自兼容的版本，但它们所需的 Vitest peer 仍可能触发[直接安装](#何时需要直接安装-vitest)。

对于浏览器模式，Vite+ 捆绑了基础 `@vitest/browser` 运行时与 `@vitest/browser-preview`。如果被保留的导入使用了其中任一个包（例如从 `@vitest/browser/context` 导入需要 `@vitest/browser`），迁移会保留该包的声明；否则，迁移会从项目的直接依赖中移除这些捆绑包。Playwright provider 仍为可选。迁移会通过首选的工具链 catalog 或依赖条目，为 `@vitest/browser-playwright` 使用捆绑的 Vitest 版本，并同时安装其 `playwright` peer。

迁移会在重写导入之前检测 Playwright 的使用情况，包括旧有的 `vitest/browser-playwright`、`vitest/browser/providers/playwright` 与 `vitest/plugins/browser-playwright` 别名。

`vp migrate` 会把已移除的 Vite+ WebDriverIO 别名恢复为 `@vitest/browser-webdriverio`，并在 provider 缺失时添加 `^5.0.0`。它会升级较旧的版本、收窄允许低于 `5.0.0` 的范围、更新所引用的 catalog 条目，并移除强制使用旧 provider 的 overrides。满足最低要求的版本与范围保持不变。迁移会确保所需的 `webdriverio` peer 就位，并添加与捆绑 Vitest 匹配的 `@vitest/browser` override（Yarn 使用 `resolutions`）。后续的社区 provider 升级由你管理。参见[社区 WebDriverIO provider](/guide/vitest-v5)。

## 源码重写规则

当根 lint 配置在某个文件中禁用了 `vite-plus/prefer-vite-plus-imports` 时，迁移会跳过该文件中的 Vite 和 Vitest 导入重写。如果工作区外的模板依赖祖先包的依赖来满足被保留的 Vitest 导入，迁移会保留该声明。参见[在模板与示例中保留上游导入](/guide/migrate#在模板与示例中保留上游导入)。

### `vite` 导入

`vite` 与 `vite/*` 导入**仅在配置入口文件中**会被重写为 `vite-plus`：`vite.config.*`、`vitest.config.*`，以及迁移所解析到的任何配置文件。其他所有文件保留其 `vite` 导入，原因有二：

- `vite-plus` 并非 Vite 暴露面的超集保证。它只拥有 `defineConfig`、`defineProject`、`lazyPlugins` 与 `resolveConfigFromFile`，因此重写 `createBuilder` 或 `loadConfigFromFile` 这类透传符号（包括 `typeof import('vite')` 类型位置中的）可能导致问题。
- 未重写的 `vite` 导入在 Vite+ 项目中仍会通过 `@voidzero-dev/vite-plus-core` 别名解析。

插件包（以 `vite-plugin-` 或 `unplugin-` 开头的无 scope 名称，或在 `peerDependencies`/`dependencies` 中声明 `vite` 的包）即使在配置文件中也会跳过重写。该规则仅作用于 `vite` 说明符。

`vite/rolldown` 与 `vite/rolldown/*` 绝不会被重写，因为 `vite-plus` 不导出这些子路径；它们会继续通过 core 别名解析。

`declare module 'vite'` 增强遵循同一规则，并在配置文件之外被保留。通过 core 别名，它们会到达同一个 `@voidzero-dev/vite-plus-core` 模块，而该模块的 `UserConfig` 类型为来自 `vite-plus` 的 `defineConfig` 提供类型，因此迁移后它们仍能正常工作；`vite-plus` 本身不导出 `UserConfig` 符号，所以被重写的 `declare module 'vite-plus'` 增强将无从合并。针对 `vite-plus` 自身暴露面的扩展需要手动基于 `vite-plus` 编写。

### `vitest` 与浏览器导入

- 普通的 `vitest` 与 `vitest/*` 导入会被重写为 `vite-plus/test*`。
- 旧有的 Playwright 与 WebdriverIO provider 导入会在该重写之前被检测到，以免它们的可选 provider 依赖丢失。
- 带 scope 的 `@vitest/browser*` 导入会被重写为对应的 `vite-plus/test/browser*` 导出，并在需要时提供可选 provider。
- 已有的 `vite-plus/test*` 导入保持不变。

### Oxlint JS 插件导入

Vite+ 捆绑了 Oxlint，因此迁移会移除独立的 `oxlint` 依赖。你自己的 Oxlint JS 插件按名称导入编写 API。依赖消失后，该导入将无法解析。随后 `vp lint` 会加载插件失败。

迁移会把这些导入重新指向 Vite+：

- 把 `@oxlint/plugins` 重写为 `vite-plus/lint/plugins`。
- 把 `oxlint/plugins-dev` 重写为 `vite-plus/lint/plugins-dev`。
- 当导入命名的是编写 API 中的绑定（如 `defineRule`、`definePlugin` 或 `Context`）时，把 `oxlint` 重写为 `vite-plus/lint/plugins`。较旧的 Oxlint 版本从主入口暴露该 API。它现在位于 `@oxlint/plugins`。

通过 Vite+ 的导入始终与 Vite+ 捆绑的 Oxlint 版本一致。你无需再固定第二个包。该导入也能从任何已经依赖 `vite-plus` 的包中解析。

迁移会保持三种形式不变：

- 只命名配置面（如 `defineConfig`、`OxlintConfig` 或 `OxlintOverride`）的 `oxlint` 导入。它们仍会针对独立包解析。
- 默认导入与命名空间形式的 `oxlint` 导入。它们没有命名任何绑定，因此迁移无法区分这两种暴露面。
- 仅产生副作用的裸 `oxlint` 导入，原因相同。

迁移还会跳过在 `dependencies`、`optionalDependencies` 或 `peerDependencies` 中声明 `oxlint` 或 `@oxlint/plugins` 的包。这些依赖可能提供已发布的 Oxlint 插件，而其使用方可能并不运行 Vite+。

当源码、包导入别名或已构建的插件仍引用 `@oxlint/plugins` 时，清理会保留对它的开发依赖。这也包括 `dist`、`build` 和 `out` 等目录中被忽略的输出。

### esbuild 压缩

Vite 8 不再安装 esbuild，因此升级后 `build.minify: 'esbuild'` 和 `build.cssMinify: 'esbuild'` 会导致构建失败。迁移工具会在 `vite.config.*` 的顶层以及 `environments.<name>.build` 下查找这些值，并询问如何处理：

- **切换**（默认选项，也是 `--no-interactive` 下的唯一选择）：迁移将每个值设为 `true`，使 Vite 8 使用 Oxc 压缩 JavaScript、使用 Lightning CSS 压缩 CSS。
- **保留 esbuild**：迁移将 `esbuild` 添加到 `devDependencies` 并保持配置不变。

内置压缩器不会读取 `esbuild` 选项中的 esbuild 压缩设置。Oxc 会忽略 `esbuild.drop` 和 `esbuild.pure` 等设置，Lightning CSS 会忽略 `esbuild.charset` 和 `esbuild.legalComments`。当切换改变了使用了这些设置的构建的压缩器时，迁移会在警告中逐一列出它们。这涵盖了从其他包导入被切换配置的项目、另一个环境保留了 esbuild 的配置，以及仅在使用 esbuild 压缩时由插件添加的设置。警告还会列出如果你选择保留 esbuild 时需要重新设置的值。请将 JavaScript 相关设置迁移到 `build.rolldownOptions.output.minify`、检查 CSS 输出，或保留 esbuild。`esbuild.supported` 会阻止 esbuild 输出被禁用的语法，而 Oxc 会根据 `build.target` 降级语法，因此请用 `build.target` 替代。esbuild 会在压缩后把 `esbuild.banner` 和 `esbuild.footer` 添加到每个 chunk，请改用 `build.rolldownOptions.output.postBanner` 和 `postFooter`。切换后，Vite 仅对 TypeScript 和 JSX 模块应用 `esbuild.define`，请改用顶层 `define` 选项。无论设置来自配置还是插件，即使其值与 Vite 默认值（如 `legalComments: 'none'`）相同，都会被计入。

如果项目在其自身的 `package.json` 或工作区根目录中声明了 `esbuild`，迁移不会编辑其配置，因为它的构建仍可正常工作；但如果该项目导入了被迁移切换的配置，它仍会收到设置警告。迁移仅编辑无需执行配置即可读取的字面量值，并在可能中止迁移的步骤（例如内联 tsup 配置）之后执行这些编辑，以确保重新运行时仍能找到这些值。它会在切换前后分别解析每个 Vite 配置并比较各环境的压缩器，并在重新解析任何配置之前先完成所有工作区包的值切换，因为一个配置可能导入另一个配置。

切换之后，迁移会像 `vp build` 一样在生产模式下解析每个配置。如果解析后的配置仍通过其他方式选择了 esbuild（例如基于 `mode` 的三元表达式、返回构建选项的辅助函数，或环境继承的 `build` 选项），迁移会发出警告并将该值留给你自行修改。迁移读取的是每个环境实际生效的值，因此被所有环境覆盖的顶层值不会触发警告。警告会指明 `build.minify`，或在仅特定环境选择了 esbuild 时指明环境路径（例如 `environments.client.build.minify`）。当 `package.json` 中的脚本运行 `vite build --ssr` 时，迁移也会在独立进程中按该构建方式解析配置，并检查其创建的 SSR 环境。

### 永不重写的内容

- `declare module 'vitest'` 与 `declare module '@vitest/browser*'`：模块增强必须保留上游模块标识。
- 遗留下来的引用，如 `compilerOptions.types`、`require.resolve`、`import.meta.resolve` 与 `vitest/package.json`，需要包内的 Vitest（参见[何时需要直接安装 Vitest](#何时需要直接安装-vitest)）。
- 在声明了 `@nuxt/test-utils` 的包中，每个 `vitest` 与 `vitest/*` 模块说明符都会在整个包范围内保留：Nuxt 的转换要求上游标识，否则可能注入重复的 `vi` 导入。该例外不适用于同级包，也不适用于带 scope 的 `@vitest/browser*` 导入。

`prefer-vite-plus-imports` 代码检查规则遵循相同的 Nuxt 例外，因此代码检查的自动修复也会保留这些导入。

## 包脚本重写规则

迁移会重写 `package.json` 脚本中由 Vite+ 工具链提供的命令，同时保留其参数：

| 之前          | 之后                           |
| ------------- | ------------------------------ |
| `vite`        | `vp dev`，或对应的 `vp` 子命令 |
| `vitest`      | `vp test`                      |
| `oxlint`      | `vp lint`                      |
| `oxfmt`       | `vp fmt`                       |
| `tsdown`      | `vp pack`                      |
| `lint-staged` | `vp staged`                    |
| `eslint`      | `vp lint`，当其可选迁移运行时  |
| `prettier`    | `vp fmt`，当其可选迁移运行时   |
| `tsup`        | `vp pack`，当其可选迁移运行时  |
| `tsx`         | `vpx`，当其可选迁移运行时      |
| `oxnode`      | `vpx`，当其可选迁移运行时      |
| `ts-node`     | `vpx`，用于受支持的仅转译命令  |

对于通过 `bunx` 启动的命令，迁移会保留 `bunx` 及其 `--bun` 标志（保留用户选择的运行时），只重写受管理的命令。tsx 是例外：`bunx tsx` 会变成 `vpx`，而 `bunx --bun tsx` 保留 tsx（参见 [tsx 到 `vpx`](#tsx-到-vpx)）。当 `bunx` 跟在 `run` 或 `--` 这类命令启动分隔符之后时，这也同样适用：

| 之前                                                    | 之后                                                     |
| ------------------------------------------------------- | -------------------------------------------------------- |
| `bunx --bun vite build`                                 | `bunx --bun vp build`                                    |
| `bunx --bun vitest run`                                 | `bunx --bun vp test run`                                 |
| `portless --tailscale run bunx --bun vite`              | `portless --tailscale run bunx --bun vp dev`             |
| `dotenv -e .env.test -- bunx --bun oxlint --type-aware` | `dotenv -e .env.test -- bunx --bun vp lint --type-aware` |

无关的 `bunx` 命令以及其他包执行器形式保持不变。

当迁移查找待迁移的 tsx、oxnode 和 ts-node 用法以及重写其 shebang 时，会跳过 `.gitignore` 排除的目录（例如 vendored `bower_components`）。但在移除运行器的 `devDependency` 之前仍会读取这些目录，因为被忽略的文件（如构建输出）可能仍在加载该运行器。

### tsx 到 `vpx`

当 `package.json` 脚本、lint-staged 任务或 `#!/usr/bin/env tsx` shebang 运行 [tsx](https://tsx.is) 时，迁移会提议把它换成 [`vpx`](/guide/vpx)——Vite+ 的 TypeScript 脚本运行器。它会重写 `package.json` 与 JSON lint-staged 文件中的脚本和 lint-staged 任务，以及脚本文件中的 `#!/usr/bin/env tsx` shebang：

| 之前                                                                       | 之后                                               |
| -------------------------------------------------------------------------- | -------------------------------------------------- |
| `tsx src/seed.ts --rows 10`                                                | `vpx src/seed.ts --rows 10`                        |
| `tsx watch --include "*.json" src/a.ts`                                    | `vpx --watch --include "*.json" src/a.ts`          |
| `npx tsx a.ts`、`pnpm exec tsx a.ts`、`pnpm dlx tsx a.ts`、`bunx tsx a.ts` | `vpx a.ts`                                         |
| `node --import tsx ./a.ts`                                                 | `node --import vite-plus/register ./a.ts`          |
| `node --import=tsx --test`                                                 | `node --import=vite-plus/register --test`          |
| `NODE_OPTIONS='--import tsx' mocha`                                        | `NODE_OPTIONS='--import vite-plus/register' mocha` |
| `cross-env NODE_ENV=dev tsx a.ts`                                          | `cross-env NODE_ENV=dev vpx a.ts`                  |
| `concurrently "tsx watch a.ts" "vp dev"`                                   | `concurrently "vpx --watch a.ts" "vp dev"`         |

`tsx watch` 会变成 `vpx --watch`，绝不是 `vpx watch`——后者运行的是 npm 包 `watch`。Node.js 选项与 tsx watch 选项保持原有顺序，`--no-cache` 会被丢弃。带引号的命令只有在会执行它的程序中才会被重写，例如 `concurrently`、`nodemon --exec`、`sh -c` 与 `cross-env-shell`；其他程序的带引号参数（如 `echo "tsx a.ts"`）是数据。`vpx` 需要与 Vite+ 本身相同的 Node.js 版本，而迁移已经会把不兼容的运行时固定升级到这些版本（参见 [Vitest 5](/guide/vitest-v5)）。

普通的 `node --import tsx` 与 `node --import=tsx` 形式会保留 Node.js、其选项、包装器与参数。它们使用 [`vite-plus/register`](/guide/vpx)，因此 Node.js 保留其 eval、测试发现与原生 watch 行为。字面的 `NODE_OPTIONS` 赋值也会迁移，包括通过 `cross-env` 与已知命令启动器的赋值。`vite-plus/register` 接受 `TSX_TSCONFIG_PATH` 作为回退。同时加载旧有 tsx 钩子，或到达仍需要 tsx 的命令的赋值，保持不变。

对于 tsx 可执行文件以及 `--loader tsx/esm`、`-r tsx/cjs` 这类旧有加载器形式，迁移沿用既有的 `vpx` 规则。遇到 `--eval`、`--print` 或 `--check`、REPL、不带文件或在 watch 模式下的 `--test`、没有文件扩展名的入口，或通过 `NODE_OPTIONS` 加载 tsx 的命令时，它会保留 tsx 并给出警告。包含管道、变量或子 shell 的命令也保持不变。`vpx` 同样接受 `TSX_TSCONFIG_PATH` 作为回退；显式的 `--tsconfig` 优先。

两条迁移路径都会读取命令点名的脚本，包括本地的 `--require` 与 `--import` 模块。当脚本尚不存在（例如由更早的命令生成），或 Vite+ 加载器会在其上失败时，它们会保留 tsx：只有 tsx 能把 `./a.js` 的 `require()` 解析到 `a.ts`、带 `import` 或 `export` 的 `.cts` 文件，或在没有 `"type": "module"` 的包中把 `import` 与 `__dirname`、`__filename`、`require()` 或 `module.exports` 混用的文件。该检查会跳过 glob 以及 `cd` 或其他 shell 状态变更之后的脚本，并且只读取命令点名的文件，不读取它们导入的模块。它不会查找其他编译器差异，例如标准装饰器、`require()` 中的 tsconfig `paths`，或 `node16`/`nodenext` 的 tsconfig `module`；这些由加载器在脚本运行时报告。在 `dependencies`、`optionalDependencies` 或 `peerDependencies` 中列出 tsx 的包也会保留它，因为替代品来自 `vite-plus` 开发依赖。

只有当不再有任何东西使用 tsx 时，迁移才会移除 `tsx` 开发依赖：没有被保留的脚本、没有对 `tsx` 或其子路径（如 `tsx/esm/api`）的导入（无论在源码、构建输出还是 `package.json` 的 `imports` 别名中）、没有 shebang、没有 `package.json` 或 JSON/JavaScript 配置中的 `--import=tsx` 这类工具设置，也没有 CI 工作流、git 钩子或 shell 脚本中的 tsx 命令。只要还有任何工作区包在使用 tsx，根依赖就会保留；只要其下还有嵌套包在使用，包的依赖就会保留。tsx 被保留时，警告会点名仍在使用它的东西。

工具配置与源码文件需要手动编辑。例如，把 `nodeArguments: ['--import=tsx']` 改为 `nodeArguments: ['--import=vite-plus/register']`，或把 Mocha 的 `"import": "tsx"` 设置改为 `"import": "vite-plus/register"`。如果项目使用 tsx 的编程 API，请保留 tsx。

其他差异参见[从 tsx 迁移](/guide/vpx)。

### oxnode 到 `vpx`

迁移会提议用 `vpx` 替换 `oxnode`——来自 `@oxc-node/cli` 的命令。它会重写 `package.json` 脚本、`package.json` 与 JSON 文件中的 lint-staged 任务，以及 `#!/usr/bin/env oxnode` shebang。`#!/usr/bin/env -S node --import @oxc-node/core/register` 这类 Node.js 预加载 shebang 会保留 Node.js 并使用 `vite-plus/register`，包括无扩展名的脚本。迁移会保留 shebang 的 `env` 语法、标志与相对路径。在已经使用 Vite+ 的项目上，运行 `vp migrate --full` 以包含该迁移。

| 之前                                                      | 之后                                                 |
| --------------------------------------------------------- | ---------------------------------------------------- |
| `oxnode ./scripts/seed.ts`                                | `vpx ./scripts/seed.ts`                              |
| `oxnode -C dev ./build.ts`                                | `vpx -C dev ./build.ts`                              |
| `oxnode watch --include "config/*.json" ./server.ts`      | `vpx --watch --include "config/*.json" ./server.ts`  |
| `node --import @oxc-node/core/register ./scripts/seed.ts` | `node --import vite-plus/register ./scripts/seed.ts` |
| `NODE_OPTIONS='--import @oxc-node/core/register' mocha`   | `NODE_OPTIONS='--import vite-plus/register' mocha`   |

`node --import @oxc-node/core/register` 与 `register.mjs` 形式会保留 Node.js、其包装器、参数，以及原生的 watch、eval 与测试模式。字面的 `NODE_OPTIONS` 赋值也会使用公开的预加载。使用 `oxnode` 可执行文件的命令则遵循 `vpx` 规则：`oxnode --watch` 保持不变，因为它启动的是 Node.js 的 watcher，而 `oxnode watch` 与 `vpx --watch` 使用 oxc-node 的 watcher。

显式把 `OXC_TRANSFORM_ALL` 设为 `typescript` 以外任何值的命令保持不变。非空的 `VP_SCRIPT_TSCONFIG` 与 `TSX_TSCONFIG_PATH` 赋值也保持不变，因为它们会改变配置选择。读取环境文件的命令保持不变，因为环境文件可能选择不同的转换模式。迁移会检查点名的脚本与本地预加载是否独立使用 oxc-node API——那会在迁移后配置不同的加载器；它不会追踪它们的导入。

当 register 导入变化时，自定义的异步 `--loader` 与 `--experimental-loader` 钩子会保持原有顺序。这支持项目在 Vite+ TypeScript 加载器之外使用自己的解析与资源加载器。它并不保证与第二个 TypeScript 转换器或任意同步 `module.registerHooks()` 链的兼容性。

当额外的 `--require` 或 `--import` 可能改变加载器设置时，直接的 `oxnode` 命令与 Node.js 预加载命令保持不变。当内联代码仍调用独立 oxc-node API 时，Node.js 命令也保持不变。迁移会相对拥有包检查显式的本地 shebang 加载器是否引用独立 API，但不追踪它们的导入。它会保持这些路径不变：在运行时，相对加载器路径使用调用方的工作目录，而不是脚本所在目录。

只有当没有剩余使用需要它们时，才会移除 `@oxc-node/cli` 与 `@oxc-node/core` 开发依赖。加载器引用、API 导入、CI 命令、钩子与 shell 脚本都可能让这些依赖继续安装。迁移还会检查 `--env-file` 与 `--env-file-if-exists` 点名的文件，无论其文件名如何。如果无法解析或读取某个环境文件，它会保留这些依赖以供手动审查。运行时与 peer 依赖保持原位。

### ts-node 到 `vpx`

只有当类型检查被显式禁用时，迁移才会提议用 `vpx` 替换受支持的 ts-node 命令。普通的 `ts-node` 会在执行前做类型检查；`vpx` 不会。仍会做类型检查的命令保持不变并给出警告，即使另一个选项启用了仅转译模式。

| 之前                                                                              | 之后                                                                |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `ts-node --transpileOnly ./scripts/seed.ts`                                       | `vpx ./scripts/seed.ts`                                             |
| `ts-node -T -P tsconfig.scripts.json ./scripts/seed.ts`                           | `vpx --tsconfig=tsconfig.scripts.json ./scripts/seed.ts`            |
| `ts-node-transpile-only ./scripts/seed.ts`                                        | `vpx ./scripts/seed.ts`                                             |
| `node -r ts-node/register/transpile-only ./scripts/seed.ts`                       | `node --import vite-plus/register ./scripts/seed.ts`                |
| `node --loader ts-node/esm/transpile-only ./scripts/seed.ts`                      | `node --import vite-plus/register ./scripts/seed.ts`                |
| `NODE_OPTIONS='--require ts-node/register/transpile-only' node ./scripts/seed.ts` | `NODE_OPTIONS='--import vite-plus/register' node ./scripts/seed.ts` |

迁移还会从本地 JSONC tsconfig 文件、本地 `extends` 链，以及字面的 `TS_NODE_TRANSPILE_ONLY` / `TS_NODE_TYPE_CHECK` 赋值中读取 `transpileOnly` 与 `typeCheck`。`-P`、`--project` 与 `TS_NODE_PROJECT` 用于选择配置。传给 `-P` 或 `--project` 的目录会解析为其 `tsconfig.json`；`TS_NODE_PROJECT` 中的目录保持不变。当 ts-node 隐式发现某个配置时，迁移会用 `--tsconfig` 固定该文件，使 `vpx` 在整个运行中使用它。类型检查被禁用时，`ts-node-esm` 与 `--esm` 也受支持。

如果现有配置及其本地 `extends` 链同时省略了 `target` 与 `useDefineForClassFields`，命令保持不变并给出警告。这种情况下 ts-node 对类字段默认使用赋值语义，而 `vpx` 默认使用 define 语义。迁移前请把 `compilerOptions.useDefineForClassFields` 设为 `false` 以保留赋值语义。

受支持的 Node.js 预加载命令会保留 Node.js，并把旧的加载器选项与模块一起替换为 `--import vite-plus/register`。字面的 `NODE_OPTIONS` 赋值在到达已知 `node` 命令并通过相同检查时也会迁移。已有的 `TS_NODE_PROJECT` 文件选择保持原位。需要固定隐式配置的预加载保持不变：请在迁移前把 `TS_NODE_PROJECT` 设为配置文件，因为 Node.js 无法接受 `--tsconfig`。

当工作目录没有配置、但入口文件会发现另一个配置时，预加载也保持不变。迁移不会扫描导入的模块以寻找额外的配置文件。

自定义编译器、转译器、SWC、ts-node 编译器覆盖、不受支持的配置继承、eval 与 REPL 用法保持不变。环境文件、Node.js 配置文件、额外的预加载，以及不受支持的 `NODE_OPTIONS` 赋值也会保留原命令，因为它们可能在注册之前改变 ts-node 设置。非空的 `VP_SCRIPT_TSCONFIG`、`TSX_TSCONFIG_PATH` 或 `OXC_TSCONFIG_PATH` 赋值保持不变，因为它们会选择不同的配置。迁移会检查点名的脚本是否存在已知的模块不兼容；它不会追踪它们的导入。迁移后的脚本使用 [`vpx` 的 tsconfig 与模块规则](/guide/vpx)。

静态导入或重导出 CommonJS 值的入口也保持不变。这包括具名、命名空间与默认绑定、CommonJS 包中的 `.js` 文件，以及包入口点。迁移会在不执行依赖的情况下检查 import 与 require 两种解析。未解析的目标，以及在两种模式下解析结果不同的目标，保持不变以供手动审查。即使 `esModuleInterop: true` 也可能以不同于 Node.js 的方式解开 CommonJS 的 `__esModule.default` 值，因此仅凭该设置并不能让默认导入安全。仅类型的导入与导出、仅用于副作用的导入、已检查的 ES 模块目标，以及具名的 Node.js 内置绑定不会触发该检查。

与 oxnode 一样，迁移会重写包脚本、JSON lint-staged 任务与受支持的 env shebang。需要固定配置的 shebang 保持不变，因为配置路径取决于调用方的工作目录。已有的 Vite+ 项目使用 `vp migrate --full`。只有当没有剩余的命令、加载器、API 导入或配置引用需要它时，才会移除 `ts-node` 开发依赖。运行时与 peer 依赖保留，`typescript` 不会被移除。

## 持续集成规则

迁移会把 `.github` 下 GitHub Actions 工作流与复合 action 中精确的 `voidzero-dev/setup-vp@v1` 引用替换为该 Vite+ 版本已知的最新精确 `setup-vp` 发布版本。冻结的 `v1` 标签不再接收新版本。已有的精确版本与提交 SHA 保持不变。

## Node.js 版本规则

迁移会把 Volta 的 `volta.node` 固定转换为 `.node-version`，因为 Vite+ 不读取 Volta。在现有 Vite+ 项目上，该转换属于完整安装操作的一部分，因此通过 `vp migrate --full` 运行；全新迁移则无条件运行。

- 当 `.node-version` 或 `.nvmrc` 存在时，迁移会保留它并跳过 Volta 转换。Vite+ 会直接读取这两个文件（参见 [Node.js 选择](/guide/env)）。

## 包管理器规则

### pnpm

**根设置位置。** pnpm 10.6.2+ 使用 `pnpm-workspace.yaml` 作为受支持根设置的唯一来源。迁移会把可识别的 `package.json#pnpm` 字段移入其中，包括 overrides、peer 规则、patch 设置、包扩展、架构与构建策略、audit/update 配置以及配置依赖。当 `pnpm` 对象变空时移除它，并保留可能属于其他工具的未知键。

- 当两个文件定义了相同的迁移设置时，对象条目会递归合并，唯一的数组条目会被保留。在冲突的标量叶子处，`package.json#pnpm` 的值优先，同时保留仅存在于工作区的同级条目。
- 在 pnpm 10.6.2 之前，这些设置保留在 `package.json#pnpm` 中。（工作区设置的支持是逐步加入的：总体从 10.5.0 开始，overrides 从 10.5.1 开始，`peerDependencyRules` 从 10.6.2 开始。pnpm 11 不再读取旧的 `package.json` 设置。）

**Catalogs。** Catalogs 是一项独立特性，从 pnpm 9.5.0 开始支持，与上述设置边界无关。即使低于 10.6.2（overrides 仍留在 `package.json#pnpm`），迁移仍会重写工作区 catalog 以摆脱过期的包装别名，并保留 `catalog:` overrides 作为引用，而不是将其内联为具体版本。

- 依赖引用、默认与具名 catalog、overrides 以及 `peerDependencyRules` 之间保持一致。
- pnpm 接受逻辑默认 catalog 为顶层 `catalog` 或 `catalogs.default`，但二者不能并存。迁移会保留现有形式，绝不会在其旁边创建另一种形式。
- 当已有具名 catalog 拥有 `vite-plus`、`vite` 或 `vitest` 时，迁移会复用该受管理的工具链 catalog 来承载新增的依赖与 overrides。只有在无法复用任何受管理或默认 catalog 时，才会创建顶层默认 catalog。

**Peer 规则。** core 版本编码了捆绑的 Vite 版本：core `8.3.5000` 捆绑 Vite `8.3.5`（参见 [RFC](https://github.com/voidzero-dev/vite-plus/blob/main/rfcs/core-version-alignment.md)）。pnpm 会对照 `vite` 别名检查 `vite` peer 范围，因此支持捆绑 Vite 的插件能通过，不支持的插件则失败。

- 迁移不会把 `vite` 添加到 `peerDependencyRules.allowAny` 或 `peerDependencyRules.allowedVersions`。
- 迁移会从 `allowAny` 中移除 `vite`，并在 `allowedVersions.vite` 的值为 `'*'` 时移除它，即使该条目是你自己写的。这些条目接受的是 `1.x` core 别名。其他 `allowedVersions.vite` 范围（如 `'7 || 8'`）会保留。当没有剩余条目时，迁移会移除相应字段或整个 `peerDependencyRules`。其他条目保留。迁移摘要会点名被移除的规则。
- 对于预览构建（`0.0.0-commit.<sha>`）或 Vite+ 预发布 core（如 `8.4.0-vp.0`），迁移会继续写入 `vite` 规则。包管理器不会接受这些版本用于 `^8.0.0` 之类的范围。
- 在 10.2.0 之前的 pnpm 上，迁移也会继续写入 `vite` 规则，因为这些版本会把 `vite@*` 别名 override 作用于 peer 范围。pnpm 10.0 和 10.1 可能会在 peer 规则生效前以 `ERR_PNPM_INVALID_PEER_DEPENDENCY_SPECIFICATION` 拒绝生成的 `npm:` peer spec。请升级到 [pnpm 10.2.0](https://github.com/pnpm/pnpm/releases/tag/v10.2.0) 或更高版本以使用该别名。
- 迁移后，`vite` peer 范围排除捆绑 Vite 的插件（例如 `^7.0.0`）会产生 peer 警告。启用 `strictPeerDependencies` 时安装会失败。请更新插件，或仅放宽该插件的 peer 范围：
  - pnpm 12.17.0 及更高版本：添加 override `'vite-plugin-foo>vite:peer': '*'`。pnpm 在该版本弃用了 `peerDependencyRules`。
  - 更早的 pnpm 版本：添加规则 `allowedVersions: { 'vite-plugin-foo>vite': '*' }`。

  迁移只移除裸 `vite` 和 `vitest` 键，因此这两种形式都会保留。

**Vitest peer 规则。** `vitest` peer 规则此前用于接受已移除的 `@voidzero-dev/vite-plus-test` 包装器的版本。现在受管的 `vitest` 就是内置版本的真实 `vitest` 包，因此该规则已无作用。

- 迁移不会将 `vitest` 添加到 `peerDependencyRules.allowAny` 或 `peerDependencyRules.allowedVersions`，即使工作区直接使用 Vitest 也是如此。
- 迁移会从 `allowAny` 中移除 `vitest`，并在 `allowedVersions.vitest` 的值为 `'*'` 时将其移除（即使是手动编写的条目）。其他 `allowedVersions.vitest` 范围（如 `'4 || 5'`）会保留。迁移摘要会列出被移除的规则。
- 直接使用 Vitest 的工作区会保留 `vitest@*` override。pnpm [会将 overrides 应用于 peer 依赖](https://pnpm.io/settings/dependency-resolution#overriding-peer-dependencies)，因此它会用内置版本替换声明的 `vitest` peer 范围（如 `^4.0.0`），从而在不发出警告的情况下接受内置 Vitest，即使某个包并不支持它。安装无警告并不代表兼容：请检查每个 Vitest 插件 `package.json` 中的 `vitest` peer 范围。
- 在没有该 override 的工作区中，如果某个包的 `vitest` peer 范围排除了内置 Vitest，会产生 peer 警告。请更新该包，或按上面 `vite` 的相同形式仅放宽该包的 peer 范围（例如 `'vitest-plugin-foo>vitest:peer': '*'`）。

**其他规则。**

- 未声明 `vite` 的包会保持该布局，除非其 pnpm 版本需要为 Vite+ 管理的 Vitest 提供直接的 Vite peer。参见 [Vite 与 Overrides](#vite-与-overrides)。
- 无关的选择器形式与对象值 overrides 会被保留。

### npm

- 直接别名会在添加匹配的 override 之前规范化，以免 npm 因 `EOVERRIDE` 失败。
- 当真实的 Vite 安装变为 core 别名时，会在重新安装之前清除过期的 Vite 安装与锁文件状态。
- 可选的浏览器 provider 布局在嵌套 Vitest 包无法解析 `vite` 时，会获得一个顶层 `vite` 边。

### Yarn

- Vite+ 不支持 Plug'n'Play。迁移会检测显式与隐式 PnP，并把项目转换为 `nodeLinker: node-modules`，同时保留所有无关的 `.yarnrc.yml` 设置。`--no-interactive` 会接受该转换；进程级的 `YARN_NODE_LINKER=pnp` 必须由调用方修正。
- 转换之前，`vp migrate` 无需加载 `.pnp.cjs` 即可从 `yarn.lock` 读取 Vitest 版本。它会优先查找工作区的直接 `vitest` 依赖；如果工作区通过 `vite-plus` 获取 Vitest，则会顺着该依赖找到内置的 `vitest` 条目。
- 对于 `catalog:` 和具名 catalog（如 `catalog:tools`），`vp migrate` 会检查 `yarn.lock` 中的工作区条目是否与原始引用匹配，再使用 `.yarnrc.yml` 中的版本范围查找锁定版本。例如，如果项目声明了 `"vitest": "catalog:"`、catalog 指定了 `^4 || ^5`，而 Yarn 将 Vitest 锁定为 `5.1.3`，迁移会使用 `5.1.3` 进行版本检查。
- catalog 引用与用户的 hoisting 设置会被保留。
- 迁移会避免在工作区 hoisting 隔离下出现分裂的 Vitest 副本：尽可能应用包级修复，并在无法安全更改隔离时给出警告。

### Bun

- Bun catalog 只在工作区内解析，工作区即根 `package.json` 具有 `workspaces` 字段。空的 `workspaces` 字段也算。在 bun 工作区中，保留现有的顶层或工作区 catalog 位置以及具名 catalog 引用。没有 `workspaces` 的独立 bun 项目保留具体 spec，且不会获得 catalog 字段，因为 `bun install` 无法在工作区之外解析 `catalog:`。
- 1.2.21 之前的 Bun 只读取 `workspaces` 下的 catalog。在这些版本上，只有当项目已经在 `workspaces` 下有 catalog 时迁移才使用 catalog，否则保留具体 spec。
- 当已有的具名 catalog 已经拥有 `vite-plus`、`vite` 或 `vitest` 时，迁移会把缺失的工具链条目添加到该 catalog，而不是在它旁边创建默认 catalog。
- core 别名会被镜像为直接 `vite` 依赖，以便 Bun 在应用 overrides 之前看到 peer 提供方。

## 迁移之后

- 检查每个 Vite 配置是否存在与 Rolldown 不兼容的模式（如 `manualChunks`）。发现的内容会作为警告报告；配置不会被改动。
- 迁移会重新安装依赖以刷新锁文件。如果安装失败，迁移会报告错误并以非零状态退出。
- 将现有 Vite+ 项目从 Yarn PnP 升级到 `node-modules` 时，迁移会在安装成功后检查已安装的包：如果某个包将其作为 peer 依赖需要，则会添加 Vitest；如果不再有代码或 peer 需要 `@oxlint/plugins`，则会将其移除。这些检查仅在修改了依赖声明时才会再触发一次安装。
- 在这些安装过程中，项目的生命周期脚本仍会运行，但来自 `prepare` 或 `postinstall` 的 `vp config` 调用不会执行任何操作，且 Husky 会跳过安装（`HUSKY=0`）。迁移会自行应用 Git 钩子与代理文件选择，因此[普通升级](#升级与完整安装)、`--no-hooks` 和 `--no-agent` 会保持钩子、`core.hooksPath` 和代理文件不变。
- 当包管理器跳过仍需审批的依赖构建脚本时，摘要会一次性列出这些包及审批命令：pnpm、npm 和 Bun 为 `vp pm approve-builds`，Yarn 为 `dependenciesMeta`。列表中不包含迁移已移除或已批准的包，且迁移仍会成功完成。
- 迁移成功后，`vp fmt` 会对迁移期间变更的文件运行，排除在 Git 工作树中本就已脏的路径。Oxfmt 会选择受支持的格式；非 Git 项目保留全项目格式化。项目仍使用 Prettier 时会跳过格式化。格式化器失败会作为警告报告，以便迁移结果与手动格式化命令仍然可用。
