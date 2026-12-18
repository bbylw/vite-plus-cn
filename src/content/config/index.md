# 配置概览

Vite+ 将项目配置集中在一个地方：`vite.config.ts`，让你可以把许多顶层配置文件合并到一个文件中。你可以继续使用现有的 Vite 配置，例如 `server` 或 `build`，并为工作流的其余部分添加 Vite+ 配置块：

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  server: {},
  build: {},
  preview: {},

  create: {},
  run: {},
  fmt: {},
  lint: {},
  check: {},
  test: {},
  pack: {},
  staged: {},
});
```

## Vite+ 专属配置

Vite+ 在基础 Vite 配置之上扩展了以下内容：

- [`create`](/config/create)，用于项目与模板脚手架的默认值
- [`run`](/config/run)，用于 Vite Task
- [`fmt`](/config/fmt)，用于 Oxfmt
- [`lint`](/config/lint)，用于 Oxlint
- [`check`](/config/check)，用于 `vp check` 默认值
- [`test`](/config/test)，用于 Vitest
- [`pack`](/config/pack)，用于 tsdown
- [`staged`](/config/staged)，用于暂存文件检查
- [`defaultPackage`](#defaultpackage)，用于在工作区根目录直接运行应用命令时的默认目标

## defaultPackage

当你在包含该配置的目录中直接运行 `vp dev` / `vp build` / `vp preview` / `vp pack` 时，`defaultPackage` 指定默认的目标目录，相当于隐式的 [`vp -C <dir>`](/guide/monorepo)：

```ts [vite.config.ts]
export default {
  defaultPackage: './frontend',
};
```

vp 读取这些值时不会执行配置，因此 `defaultPackage` 在没有任何 vite-plus 依赖的仓库根目录下同样有效（例如 Laravel 或 Rails 仓库，其 Vite 应用位于 `frontend/`，并且只在其中安装了 vite-plus）。正是因为采用静态读取，这些值必须保持为纯字符串字面量，而不能是表达式。显式的 `-C` 或位置参数目标始终优先于配置。

## 从工具中读取配置

使用 `vite-plus/config` 中的 `loadUserConfig` 可以读取项目导出的配置值。例如，工具可以只请求格式化器和代码检查器的设置：

```ts
import { loadUserConfig } from 'vite-plus/config';

const loaded = await loadUserConfig({ fields: ['fmt', 'lint'] });
if (loaded) {
  console.log(loaded.path, loaded.config.fmt, loaded.config.lint);
}
```

默认情况下，加载器只在当前目录中查找配置文件。设置 `cwd` 可更改查找目录；设置 `configFile` 可按绝对路径或相对于 `cwd` 的路径指定文件。自动查找未找到文件时，加载器返回 `undefined`；如果显式指定的文件缺失或无法加载，则会抛出错误。

对于 `check`、`lint`、`fmt`、`run`、`pack` 和 `staged`，加载器会先尝试在不执行 JavaScript 的情况下仅读取所请求的字段。例如，它可以从 `{ fmt: { semi: false }, plugins: [react()] }` 中读取 `fmt` 而无需加载 React，也可以判断该对象不包含 `run` 配置块。传入 `fields: []` 可仅获取配置文件路径和空配置对象。

静态读取可能会跳过导入、顶层代码以及配置函数（即使它们本会抛出错误）。请避免依赖副作用，或从其他模块修改导出的配置对象。如需动态计算配置项，请在配置函数中返回它，或在字段本身使用表达式。

如果任一所请求的字段需要执行 JavaScript，加载器会调用一次 Vite 的 `loadConfigFromFile`，并从该导出结果中读取所有请求的字段。当你请求其他字段（如 `plugins` 或 `test`）、省略 `fields`、设置 `skipStaticExtraction: true` 或设置 `VP_SKIP_STATIC_CONFIG=1` 时，同样会走求值流程。求值会执行导入、顶层代码以及配置函数（包括异步函数），但会跳过 Vite 插件钩子，并保持路径原样。可通过 `configEnv` 向配置函数传入不同的 `command` 或 `mode`，默认值分别为 `build` 和 `development`。

当 `vp check` 通过 JavaScript 求值配置时，Oxlint 和 Oxfmt 可以在本次调用中复用得到的 `lint` 和 `fmt` 设置。如果设置中包含函数等无法序列化为 JSON 的值，各工具会独立加载自己的配置。独立的 `vp check` 调用（包括由 `vp run` 或 `vp staged` 启动的检查）始终会各自加载配置。

使用 `loaded.dependencies` 可以监听配置变更。它包含配置文件的绝对路径以及 Vite 打包进来的所有本地文件（已去重）；静态读取时只返回配置文件本身。由于导入集合可能发生变化，每次重新加载后都应刷新监听列表。
