# 打包库

`vp pack` 使用 [tsdown](https://tsdown.dev/guide/) 为生产环境构建库。

## 概述

`vp pack` 通过 tsdown 构建库与独立可执行文件。它适用于需要发布的包以及二进制产物。如果你想构建 Web 应用，请使用 `vp build`。`vp pack` 开箱即用地覆盖了构建库所需的一切，包括声明文件生成、多种输出格式、source map 与压缩。

有关 tsdown 工作原理的更多信息，请参阅官方 [tsdown 指南](https://tsdown.dev/guide/)。

## 用法

```bash
vp pack
vp pack src/index.ts --dts
vp pack --watch
```

## 配置

将打包配置直接放在 `vite.config.ts` 的 `pack` 块中，这样所有配置都集中在一处。在 Vite+ 中我们不建议使用 `tsdown.config.ts`。

请参阅 [tsdown 指南](https://tsdown.dev/guide/)与 [tsdown 配置文件文档](https://tsdown.dev/options/config-file)，了解如何使用与配置 `vp pack`。

它可用于：

- [声明文件（`dts`）](https://tsdown.dev/options/dts)
- [输出格式](https://tsdown.dev/options/output-format)
- [监听模式](https://tsdown.dev/options/watch-mode)
- [独立可执行文件](https://tsdown.dev/options/exe#executable)

**vite.config.ts**

```ts
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    dts: true,
    format: ['esm', 'cjs'],
    sourcemap: true,
  },
});
```

### 输出扩展名、依赖与 Banner

- **`fixedExtension`：** 在 Node 平台上默认为 `true`，输出 `.mjs`/`.d.mts` 和 `.cjs`/`.d.cts`。在 `"type": "module"` 包中可设置 `fixedExtension: false`，以对 ESM 保留 `.js`/`.d.ts`，同时对 CJS 输出 `.cjs`/`.d.cts`。
- **`deps.alwaysBundle` / `deps.neverBundle`：** 使用 `deps.alwaysBundle` 强制将特定包打入产物（取代 `noExternal`），或使用 `deps.neverBundle` 将包保持为外部依赖（取代 `external`；设为 `true` 可外部化所有依赖）。
- **`deps.onlyBundle`：** 允许打入产物的 `node_modules` 包白名单。当使用 `deps.alwaysBundle` 打包运行时依赖并启用 `dts: true` 时，设置 `deps.onlyBundle: false` 可干净地静默打包提示（避免在声明文件阶段产生未使用入口提示）。
- **`banner`：** 在输出 chunk 顶部插入文本（例如许可证头或 shebang）。支持字符串、`{ js?, css?, dts? }` 或函数 `({ format, fileName }) => ...`。

完整示例请参阅 [pack 配置](/config/pack#关键选项)。

### 插件

在 `vite.config.ts` 的 `pack.plugins` 中添加 [tsdown 插件](https://tsdown.dev/advanced/plugins#how-to-use-plugins)。如果还想复用 `vp dev` 和 `vp build` 使用的顶层 `plugins` 数组，请运行 `vp pack --from-vite`。

```ts [vite.config.ts]
import SomePlugin from 'some-plugin';
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    plugins: [SomePlugin()],
  },
});
```

如需延迟插件初始化，可在 `pack.plugins` 中使用 [`lazyPlugins`](/guide/troubleshooting#重量级插件导致配置加载缓慢)。例如 `plugins: lazyPlugins(() => [SomePlugin()])` 仅在 tsdown 加载打包插件时才创建插件实例，无论是否传入 `--from-vite` 均生效。

> [!TIP]
> **何时使用 getter**
>
> 使用上面的数组写法时，只要有命令加载 `vite.config.ts`，`SomePlugin()` 就会执行。如果它在初始化时会执行耗时操作（例如扫描文件），可以使用 getter 将其推迟到读取 `pack.plugins` 时再执行，从而让 `vp lint` 等命令加载配置时不必创建该插件：
>
> ```ts [vite.config.ts]
> import SomePlugin from 'some-plugin';
> import { defineConfig } from 'vite-plus';
>
> export default defineConfig({
>   pack: {
>     get plugins() {
>       return [SomePlugin()];
>     },
>   },
> });
> ```
>
> 静态导入仍会随配置文件一起加载；每次读取 `pack.plugins` 都会再次调用 `SomePlugin()`；如果使用 `mergeConfig` 合并两个 `pack` 配置块，合并过程也可能提前触发初始化。

## 声明文件

启用 `dts` 后，tsdown 会选择声明生成器。它会使用项目的 `typescript`，或在 tsconfig 启用 `isolatedDeclarations` 时使用 Oxc。

如果未安装 `typescript`，`vp pack` 会使用 Vite+ 内置用于类型感知 lint 的 `tsrs` 编译器生成声明文件。该支持目前为实验性。tsrs 仅从 tsconfig 文件读取编译选项，因此 `dts.compilerOptions` 和 `dts.tsconfigRaw` 仍需要 `typescript`。

要在项目已安装 `typescript` 时也使用 tsrs，请显式设置生成器。`vp pack` 将使用 Vite+ 内置的 `tsrs` 并打印相同的实验性提示。要使用其他 `tsrs` 安装，请设置 `dts.tsrs.moduleUrl`，此时声明插件的实验性警告仍会保留。

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    dts: { generator: 'tsrs' },
  },
});
```

## 独立可执行文件

`vp pack` 也可以通过 tsdown 的实验性 [`exe` 选项](https://tsdown.dev/options/exe#executable)构建独立可执行文件。

当你希望把 CLI 或其他基于 Node 的工具作为原生可执行文件发布，且运行时无需单独安装 Node.js 时，可以使用此功能。

**vite.config.ts**

```ts
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    entry: ['src/cli.ts'],
    exe: true,
  },
});
```

可执行文件支持已内置在 Vite+ 中，因此你不需要单独安装 `@tsdown/exe`。

构建可执行文件使用 Node 的[单文件可执行应用（Single Executable Applications）](https://nodejs.org/api/single-executable-applications.html)支持，并要求 Node.js 25.7.0 或更高版本。如果 `vp pack --exe` 报告版本不受支持，请使用 `vp env use 26` 切换当前运行时。

有关配置自定义文件名、内嵌资源与跨平台目标的详细信息，请参阅官方 [tsdown 可执行文件文档](https://tsdown.dev/options/exe#executable)。

## CSS 打包

`vp pack` 可以为你的入口转换并打包 CSS（包括 CSS Modules 与 [Lightning CSS](https://lightningcss.dev/) 优化）。该支持已内置在 Vite+ 中，因此你不需要单独安装 `@tsdown/css` 或 `lightningcss`，开箱即可使用。

## 静态资源导入

`vp pack` 不处理 Vite 的资源导入查询参数（如 `?raw` 和 `?url`），因此像 `./icon.svg?raw` 这样的导入会导致构建失败。CSS `?inline` 导入则可通过内置的 CSS 支持正常工作。

如需将文件作为字符串导入，请将 [`unplugin-raw`](https://github.com/unplugin/unplugin-raw) 添加到 [`pack.plugins`](#插件)：

```ts [vite.config.ts]
import Raw from 'unplugin-raw/rolldown';
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    plugins: [Raw()],
  },
});
```
