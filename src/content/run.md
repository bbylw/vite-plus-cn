# 任务编排

`vp run` 运行 `package.json` 脚本以及 `vite.config.ts` 中定义的任务。它的行为类似 `pnpm run`，并内置缓存、依赖排序与工作区感知执行。该任务运行器可通过[全局 CLI](/guide/global-cli)与[项目本地 CLI](/guide/local-cli)使用。

> [!TIP]
> `vpr` 可作为 `vp run` 的独立简写使用。下面所有示例同时适用于 `vp run` 与 `vpr`。

> [!NOTE]
> Vite Task 会自行解析简单命令和 `&&` 链，而不是把它们交给 shell，因此它们在每个平台上的行为都一致。其他 shell 语法（例如管道或重定向）在不同平台上的行为可能不同。

## 概述

对现有的 `package.json` 脚本使用 `vp run`：

**package.json**

```json
{
  "scripts": {
    "build": "node compile-legacy-app.js",
    "test": "jest"
  }
}
```

`vp run build` 会执行对应的 build 脚本：

```
$ node compile-legacy-app.js

building legacy app for production...

✓ built in 69s
```

不带任务名运行 `vp run` 会进入交互式任务运行器：

```
Select a task (↑/↓, Enter to run, type to search):

  › build: node compile-legacy-app.js
    test: jest
```

启用 [shell 补全](/guide/env#shell-补全)后，在输入 `vp run ` 或 `vpr ` 后按 Tab 键，即可看到 `package.json` 中的脚本名，以及 Vite+ 无需运行项目代码就能从 `run.tasks` 中读取的任务。

Vite+ 会分别检查每个任务。即使某个命令依赖变量，其他使用字面量命令的任务仍会显示。如需查看完整列表（包括动态生成的任务），请不带任务名运行 `vp run`。

## 内置命令与脚本

`vp dev` 是内置命令，`vp run dev` 则是你的 `dev` 脚本。内置命令无法被覆盖，因此添加 `dev` 脚本不会改变 `vp dev` 的行为：

| 命令                       | 运行内容                                                              |
| -------------------------- | --------------------------------------------------------------------- |
| `vp dev`                   | 内置的 Vite 开发服务器                                                |
| `vp run dev` / `vpr dev`   | `package.json` 中的 `dev` 脚本，或 `vite.config.ts` 中的 `dev` 任务   |
| `vp test`                  | 内置的 Vitest 命令                                                    |
| `vp run test` / `vpr test` | `package.json` 中的 `test` 脚本，或 `vite.config.ts` 中的 `test` 任务 |

`build`、`preview`、`lint`、`fmt`、`check` 与 `pack` 的行为与此相同。

如果项目定义了对应的脚本或任务，请用 `vp run <name>` 来运行它。例如，当项目中有 `"dev": "astro dev"` 脚本时，`vp run dev` 会启动 Astro，而 `vp dev` 会忽略该脚本并启动 Vite。

## 传递参数

将运行器选项放在任务名**之前**，将任务参数放在任务名**之后**：

```bash
vp run --dry-run build    # 预览构建计划而不实际运行
vp run test --runInBand   # 将 --runInBand 传给上面的 Jest 脚本
```

与 [`vp create`](/guide/create#模板选项) 不同，`vp run` 在任务名之后不需要 `--` 分隔符。如果你写成 `vp run test -- --runInBand`，脚本会同时收到 `--` 和 `--runInBand`。

## 缓存

`package.json` 脚本默认不缓存。使用 `--cache` 启用缓存：

```bash
vp run --cache build
```

```
$ node compile-legacy-app.js
✓ built in 69s
```

如果没有任何变化，下次运行时输出会直接从缓存中重放：

```
$ node compile-legacy-app.js ◉ cache hit, replaying
✓ built in 69s

---
vp run: cache hit, 69s saved.
```

如果某个输入发生变化，任务会重新运行：

```
$ node compile-legacy-app.js ○ cache miss: 'legacy/index.js' modified, executing
```

## 任务定义

Vite Task 会[自动追踪](/guide/automatic-data-tracking)每个任务用于缓存所需的输入。你可以直接在 `vite.config.ts` 中定义任务，从而默认启用缓存，或控制哪些文件与环境变量会影响缓存行为。

**vite.config.ts**

```ts
import { defineConfig } from 'vite-plus';

export default defineConfig({
  run: {
    tasks: {
      build: {
        command: 'vp build',
        dependsOn: ['lint'],
        cache: {
          env: ['NODE_ENV'],
        },
      },
      deploy: {
        command: 'deploy-script --prod',
        cache: false,
        dependsOn: ['build', 'test'],
      },
    },
  },
});
```

如果你想原样运行已有的 `package.json` 脚本，请使用 `vp run <script>`。如果你需要任务级缓存、依赖关系或环境/输入控制，请定义带显式 `command` 的任务。任务名可以来自 `vite.config.ts` 或 `package.json`，但不能同时来自两者。

> [!NOTE]
> 在 `vite.config.ts` 中定义的任务默认启用缓存，`package.json` 脚本则不会。完整的判定顺序参见[何时启用缓存？](/guide/cache)。

有关 `run` 块的完整参考，请参阅 [run 配置](/config/run)。

## 任务依赖

使用 [`dependsOn`](/config/run) 按正确顺序运行任务。使用上面的配置运行 `vp run deploy` 时，会先运行 `build` 与 `test`。

`dependsOn` 中的字符串任务名引用当前包或另一个包中的任务：

**vite.config.ts**

```ts
dependsOn: [
  'build', // 同一个包
  '@my/core#build', // 另一个包
];
```

当你需要引用当前包依赖中所有具有给定名称的任务时，使用对象形式：

**vite.config.ts**

```ts
import { defineConfig } from 'vite-plus';

export default defineConfig({
  run: {
    tasks: {
      test: {
        command: 'vp test',
        dependsOn: [{ task: 'build', from: 'dependencies' }],
      },
    },
  },
});
```

在这个例子中，`vp run test` 会检查当前包的 `dependencies`。对于每个定义了 `build` 的直接工作区依赖，Vite Task 都会在 `test` 之前运行该依赖的 `build` 任务。

当你需要多个依赖字段时，使用数组：

```ts
dependsOn: [{ task: 'build', from: ['dependencies', 'devDependencies'] }];
```

## 在工作区中运行

不带任何包选择标志时，`vp run` 会在当前工作目录所属的包中运行任务：

```bash
cd packages/app
vp run build
```

你也可以从任意位置显式指定目标包：

```bash
vp run @my/app#build
```

工作区包的排序基于各包 `package.json` 中声明的常规 monorepo 依赖图。换句话说，Vite+ 所说的包依赖指的是工作区包之间常规的 `dependencies` 关系，而不是任务运行器专用的另一张依赖图。

### 递归（`-r`）

在工作区的每个包中按依赖顺序运行任务：

```bash
vp run -r build
```

该依赖顺序来自通过 `package.json` 依赖引用的工作区包。

### 传递（`-t`）

在一个包及其所有依赖中运行任务：

```bash
vp run -t @my/app#build
```

如果 `@my/app` 依赖 `@my/utils`，而 `@my/utils` 又依赖 `@my/core`，则会按顺序运行这三个包。Vite+ 会依据 `package.json` 中声明的常规工作区包依赖解析这条链路。

### 筛选（`--filter`）

按名称、目录或 glob 模式选择包。语法与 pnpm 的 `--filter` 一致：

```bash
# 按名称
vp run --filter @my/app build

# 按 glob
vp run --filter "@my/*" build

# 按目录
vp run --filter ./packages/app build

# 包含依赖
vp run --filter "@my/app..." build

# 包含依赖者
vp run --filter "...@my/core" build

# 排除包
vp run --filter "@my/*" --filter "!@my/utils" build
```

多个 `--filter` 标志会按并集合并。排除筛选会在所有包含筛选之后应用。

当某个 `--filter` 没有匹配到任何包时，Vite+ 会打印警告并成功退出。传入 `--fail-if-no-match` 可以在任一筛选没有匹配时中止运行。

### 工作区根（`-w`）

显式在工作区根包中运行任务：

```bash
vp run -w build
```

## 复合命令

用 `&&` 连接的命令会被拆分为相互独立的子任务，除非它们还使用了其他 shell 语法。启用[缓存](/guide/cache)时，每个子任务会分别缓存。这对 `vite.config.ts` 中的任务与 `package.json` 脚本都适用：

```json
{
  "scripts": {
    "check": "vp lint && vp build"
  }
}
```

现在运行 `vp run --cache check`：

```
$ vp lint
Found 0 warnings and 0 errors.

$ vp build
✓ built in 28ms

---
vp run: 0/2 cache hit (0%), 2/2 successful.
```

每个子任务都有各自的缓存条目。例如，如果只有构建使用的某个文件（如 `index.html`）发生变化，那么下次调用 `vp run --cache check` 时只会重新运行构建：

```
$ vp lint ◉ cache hit, replaying
$ vp build ○ cache miss: 'index.html' modified, executing
✓ built in 30ms

---
vp run: 1/2 cache hit (50%), 2/2 successful, 120ms saved.
```

### 环境变量前缀

`FOO=bar command` 之类的环境变量前缀在每个平台上都可用，无需 `cross-env` 等额外工具：

```json
{
  "scripts": {
    "build": "NODE_ENV=production node build.js"
  }
}
```

前缀只作用于它紧邻的那条命令。在 `FOO=1 a && b` 中，`FOO` 会为 `a` 设置，但不会为 `b` 设置。

> [!WARNING]
> 当命令还使用了其他 shell 语法时，前缀可能无法在每个平台上正常工作。

### 嵌套的 `vp run`

当命令中包含 `vp run` 时，Vite Task 会将其内联为独立任务，而不是派生一个嵌套进程。每个子任务独立缓存，输出保持扁平：

```json
{
  "scripts": {
    "ci": "vp run lint && vp run test && vp run build"
  }
}
```

运行 `vp run ci` 会展开为三个任务：

```mermaid
graph LR
  lint --> test --> build
```

标志在嵌套脚本中同样有效。例如，脚本中的 `vp run -r build` 会展开为每个包各自的 build 任务。

> [!NOTE]
> 一种常见的 monorepo 模式是用根脚本递归运行某个任务：
>
> **package.json（根）**
>
> ```json
> {
>   "scripts": {
>     "build": "vp run -r build"
>   }
> }
> ```
>
> 这会形成潜在的递归：根包的 `build` -> `vp run -r build` -> 又包含根包的 `build` -> ...
>
> Vite Task 会检测并自动剪除这种自引用，因此其他包可以正常构建。

## 执行摘要

使用 `-v` 显示详细的执行摘要：

```bash
vp run -r -v build
```

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    Vite+ Task Runner • Execution Summary
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Statistics:   3 tasks • 3 cache hits • 0 cache misses
Performance:  100% cache hit rate, 468ms saved in total

Task Details:
────────────────────────────────────────────────
  [1] @my/core#build: ~/packages/core$ vp build ✓
      → Cache hit - output replayed - 200ms saved
  ·······················································
  [2] @my/utils#build: ~/packages/utils$ vp build ✓
      → Cache hit - output replayed - 150ms saved
  ·······················································
  [3] @my/app#build: ~/packages/app$ vp build ✓
      → Cache hit - output replayed - 118ms saved
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

当任务未命中缓存时，摘要会列出导致未命中的每一处变化。使用 `-vv`（或 `--verbose --verbose`）还可以在 `Unchanged:` 下列出每次缓存运行未变化的输入，在 `Outputs:` 下列出缓存命中时恢复的文件。如果你预期未命中却命中了缓存，`-vv` 会显示你编辑的文件到底是不是输入。

使用 `--last-details` 可以在不重新运行任务的情况下显示上一次运行的摘要：

```bash
vp run --last-details
```

## 干运行与 JSON 输出

`--dry-run` 展示一次运行会做什么，但不实际运行任何内容。它会打印每条命令及其缓存状态，然后打印摘要。Vite Task 会像真实运行一样检查缓存，但不写入任何内容：

```bash
vp run --dry-run -r build
```

`--json` 打印 JSON 而非文本，供脚本与智能体使用：

- `vp run --json` 不带任务或其他标志时，打印工作区中的每个包与任务，解析每个任务的 `dependsOn` 及其 `source`（`config` 表示 `run.tasks` 中的任务，`script` 表示 `package.json` 中的脚本），且不运行任何内容。参见[任务图 schema](https://github.com/voidzero-dev/vite-task/blob/1411dfa45bea832a8b90e1677d76b5d3f90f7aa5/crates/vt/schemas/task-graph.json)。
- `vp run --dry-run --json build` 打印一次运行的计划：它会运行哪些任务、每个任务等待哪些任务、每一步的命令，以及每一步是否会命中缓存。带任务名时，`--json` 只能与 `--dry-run` 一起使用。参见[运行计划 schema](https://github.com/voidzero-dev/vite-task/blob/1411dfa45bea832a8b90e1677d76b5d3f90f7aa5/crates/vt/schemas/run-plan.json)。

加上 `-v` 或 `-vv` 可查看更多细节：

- 单独使用 `--dry-run` 时，只显示每个未命中背后找到的第一处变化。加上 `-v` 后，摘要会列出每一处变化。
- `--dry-run --json` 加 `-vv` 会为每一步补充 `baseline.fingerprint` 与 `baseline.outputs`：其缓存运行记录的输入，以及命中时会恢复的输出。

请把这些标志放在任务名之前。任务名之后的任何内容都会传给任务。

## 在 DevTools 中检查任务

[Vite DevTools](https://devtools.vite.dev/vite-task/) 会展示任务图、每个任务的运行计划以及每次缓存未命中的原因。它通过 `vp run --dry-run --json` 构建计划，因此不需要启动 Vite 开发服务器。

在项目中安装 DevTools 包：

```bash
vp add -D @vitejs/devtools @vitejs/devtools-vite-task
```

然后启动 DevTools：

```bash
vp exec vite-devtools
```

```
⬢ Vite DevTools started at http://localhost:9999
```

打开该 URL 并在底部停靠栏中选择 **Vite Task**。

> [!TIP]
> 添加 [`@vitejs/devtools-oxc`](https://devtools.vite.dev/oxc/) 即可在同一个 DevTools 中检查 `vp lint` 和 `vp fmt` 结果。

> [!NOTE]
> 请将这些包安装为项目的依赖。DevTools 会从项目的 `node_modules` 加载集成并运行项目本地的 `vp`，因此 `vp dlx` 无法找到 `@vitejs/devtools-vite-task`。请为所有 `@vitejs/devtools*` 包保持相同版本。

## 并发

默认最多同时运行 4 个任务。使用 `--concurrency-limit` 更改此上限：

```bash
# 最多同时运行 8 个任务
vp run -r --concurrency-limit 8 build

# 一次只运行一个任务
vp run -r --concurrency-limit 1 build
```

也可以通过 `VP_RUN_CONCURRENCY_LIMIT` 环境变量设置该上限。`--concurrency-limit` 标志的优先级高于环境变量。

### 并行模式

使用 `--parallel` 忽略任务依赖，以无限并发一次性运行所有任务：

```bash
vp run -r --parallel dev
```

当任务彼此独立且你希望获得最大吞吐量时，这很有用。你可以把 `--parallel` 与 `--concurrency-limit` 结合使用，从而在不按依赖排序的情况下运行任务，同时仍然限制并发任务数：

```bash
vp run -r --parallel --concurrency-limit 4 dev
```

## 失败处理

默认情况下，任务失败会停止整个运行：`vp run` 会终止仍在运行的其他任务，且不再启动新任务。传入 `--no-bail` 可在任务失败后继续运行其他任务：

```bash
vp run -r --no-bail test
```

使用 `--no-bail` 时，依赖于失败任务的任务不会运行，成功的任务会被缓存，且在其他任务完成后 `vp run` 仍会以非零状态码退出。

如果不想每次都传入该标志，可以在工作区根目录的 `vite.config.ts` 中设置 [`run.bail: false`](/config/run#runbail)，或设置环境变量 `VP_RUN_BAIL=false`。传入 `--bail` 可重新在首次失败时停止。命令行标志的优先级高于 `VP_RUN_BAIL`，后者高于 `run.bail`。

## 附加参数

任务名之后的参数会透传给任务命令：

```bash
vp run test --reporter verbose
```
