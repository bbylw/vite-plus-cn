# 代码格式化（Format）

`vp fmt` 和 `vp check` 使用 Vite+ 内置的 Oxfmt 版本。在项目中单独安装 `oxfmt` 不会更改该版本。

## 概览

`vp fmt` 基于 [Oxfmt](https://oxc.rs/docs/guide/usage/formatter.html) 构建，即 Oxc 的格式化工具。Oxfmt 完全兼容 Prettier，旨在作为 Prettier 的快速直接替代品。

使用 `vp fmt` 格式化项目，使用 `vp check` 一次性完成格式化、代码检查与类型检查。

## 用法

```bash
vp fmt
vp fmt --check
vp fmt . --write
```

## 配置

将格式化配置直接放在根目录 `vite.config.ts` 的 `fmt` 块中，使所有配置都集中在一处。我们不建议在 Vite+ 中使用 `.oxfmtrc.json`。

`vp fmt` 从工作目录查找配置，因此没有自己 `fmt` 块的包目录会使用根配置。相对文件参数仍保持原有含义。请使用 [`fmt.overrides`](/guide/monorepo) 为特定文件或包设置选项，而不是向包配置添加 `fmt` 块。

当工作区根目录的 `fmt` 块存在时，`vp check` 会使用它，包括从包目录运行时。包配置无法在 `vp check` 中替换这些格式设置。

显式指定 `vp fmt -c <path>` 或 `vp fmt --config <path>` 会选择其他配置。否则，Oxfmt 会发现最近的包含 `fmt` 块的 `vite.config.*` 文件。支持的扩展名为 `.js`、`.mjs`、`.ts`、`.cjs`、`.mts` 与 `.cts`。嵌套配置不会覆盖单个文件的设置。

对于编辑器，请禁用嵌套格式化配置，以防止逐文件覆盖（`.vscode/settings.json`）：

```json
{
  "oxc.fmt.disableNestedConfig": true
}
```

有关上游格式化行为与配置参考，请参阅 [Oxfmt 文档](https://oxc.rs/docs/guide/usage/formatter.html)。

```ts
import { defineConfig } from 'vite-plus';

export default defineConfig({
  fmt: {
    singleQuote: true,
  },
});
```

## 从 Prettier 迁移

使用 `vp migrate`（在已有 Vite+ 项目上使用 `vp migrate --full`）可完成完整的 Prettier 迁移：它会运行 `vp fmt --migrate=prettier`，删除旧的 Prettier 配置文件，从 `devDependencies` 中移除 `prettier` 和 `prettier-plugin-*`，并重写 `package.json` 脚本。如果配置格式不受支持，或已存在自定义 `fmt` 配置块，则会保留 Prettier。

单独运行 `vp fmt --migrate=prettier` 只会转换 Prettier 配置并将其合并到 `vite.config.ts` 的 `fmt` 块中（若已存在 `fmt` 块则会跳过转换）。在删除旧的 Prettier 配置文件、移除 `prettier` 依赖和重写 `package.json` 脚本之前，请先确认你的设置已合并到 `fmt` 中（如被跳过则手动合并）。

手动迁移或需要与 Prettier 默认值保持一致时，请注意以下两项默认差异：

- Oxfmt 的 `printWidth` 默认值为 `100`（Prettier 默认为 `80`）。
- Oxfmt 的 `sortPackageJson` 默认值为 `true`（Prettier 默认为 `false`）。

Oxfmt 默认会从当前工作目录加载 `.prettierignore`（除非传入 `--ignore-path`），因此在子目录中运行 `vp fmt` 时，建议将忽略条目移入根目录 `vite.config.ts` 的 `fmt.ignorePatterns`，并将所有格式化配置集中在一处。详情请参阅 [Prettier 迁移](/guide/migrate#prettier)。
