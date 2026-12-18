# pack 配置

`vp pack` 会从 `vite.config.ts` 的 `pack` 配置块读取 tsdown 设置。详情请参阅 [tsdown 的配置](https://tsdown.dev/options/config-file)。

请在导出的配置中声明 `pack`，或从配置函数中返回它。如果顶层 Vite 插件在 `config` 钩子中提供或修改了 `pack`，请将这些设置移入导出的配置块中——加载器会跳过 Vite 的 `config` 钩子。

用于转换产物的插件请配置在 `pack.plugins` 中。如需通过 tsdown 复用 Vite 插件和路径别名，请传入 `--from-vite`。在监听模式下，编辑配置文件或其导入的本地文件时，`vp pack` 会自动重新加载配置。

## 示例

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    dts: true,
    format: ['esm', 'cjs'],
    sourcemap: true,
  },
});
```

## 关键选项

| 选项                | 说明                                                                                                                                                                  |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fixedExtension`    | 当 `platform` 为 `'node'` 时默认为 `true`，输出 `.mjs`/`.d.mts` + `.cjs`/`.d.cts`。在 `"type": "module"` 包中可设为 `false`，以输出 `.js`/`.d.ts` + `.cjs`/`.d.cts`。 |
| `deps.alwaysBundle` | 强制将匹配的包打入产物，即使它们列在 `dependencies` 或 `peerDependencies` 中（取代 `noExternal`）。                                                                   |
| `deps.neverBundle`  | 保持匹配的包为外部依赖，或设为 `true` 将所有依赖外部化（取代 `external`）。                                                                                           |
| `deps.onlyBundle`   | 允许打入产物的 `node_modules` 包白名单。当同时使用 `deps.alwaysBundle` 与 `dts: true` 时设为 `false`，可干净地静默打包提示（避免在 `.d.ts` 阶段产生未使用入口提示）。 |
| `banner`            | 在输出 chunk 顶部插入文本（例如许可证头或 shebang）。支持字符串、`{ js?, css?, dts? }` 或函数 `({ format, fileName }) => ...`。                                       |

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    entry: ['src/index.ts'],
    format: ['esm', 'cjs'],
    dts: true,
    fixedExtension: false,
    banner: { js: '/* Copyright (c) Example */' },
    deps: {
      alwaysBundle: ['bundled-dep'],
      neverBundle: ['optional-peer'],
      onlyBundle: false,
    },
  },
});
```

## 工作区（Workspace）

在根配置 `pack` 块中设置 `workspace`，即可用一条 `vp pack` 命令构建 monorepo 中的多个包。传入 glob 字符串或 glob 数组可选择包目录，传入 `true` 则选择根目录下所有包含 `package.json` 的目录。默认情况下，`vp pack` 会跳过 `node_modules`、`dist`、`test`、`tests`、`temp` 和 `tmp` 目录；可通过 `workspace.exclude` 修改排除列表。

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    workspace: ['packages/*'],
  },
});
```

每个被选中的包都会使用根 `pack` 配置块进行构建。如果某个包有自己的 `vite.config.ts` 且包含 `pack` 块，该块会合并覆盖根配置块（与 tsdown 中包级 `tsdown.config.ts` 的行为一致）。将 `workspace.config` 设为 `false` 可强制仅使用根配置块。CLI 参数会合并覆盖两层配置块，因此像 `--env.KEY` 这样的嵌套参数会追加到配置块的 `env` 对象中。如果也想把工作区根目录作为一个包来构建，可将 `'.'` 加入 glob 列表（如 `['.', 'packages/*']`），根目录便会按其 `pack` 块构建一次。

`vp pack` 仅在包配置了 `entry`（针对所有格式或 `format` 中的某一格式）或包内存在 `src/index.ts` 文件时才会构建该包。`vp pack --format esm` 会保留各配置块中的 `format.esm` 设置，因此仅声明了 `esm` 入口的包依然能够构建。CLI 参数优先于格式级设置，例如 `vp pack src/cli.ts --format esm` 会构建 `src/cli.ts`。因此工作区根目录无需设置入口。各包 `package.json` 中的 `name` 会用于标记日志行，且可通过 `vp pack --filter <name>` 单独构建某一个包。

在没有自身 `vite.config.ts` 的子包目录中运行 `vp pack` 时，该包会沿用根 `pack` 配置块，且 `vp pack` 只会构建当前这一个包。

工作区模式会并行构建所有包，不处理依赖顺序也不启用任务缓存。可使用 `vp pack --concurrency <count>` 限制所有包合计的最大并行构建数。如果包之间存在依赖关系，请为每个包配置 `vp pack` 构建脚本并运行 `vp run -r build`，它会按照[依赖顺序](/guide/run#递归执行--r)执行。
