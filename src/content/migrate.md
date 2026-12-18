# 迁移到 Vite+

`vp migrate` 帮助把现有项目迁移到 Vite+。

## 概览

该命令是把分散的 Vite、Vitest、Oxlint、Oxfmt、ESLint、Prettier、tsdown、tsup、tsx、oxnode 和 ts-node 配置整合到 Vite+ 的起点。

当你希望把一个现有项目交由 Vite+ 的默认配置接管、而不是手动逐个接入每个工具时，可以使用它。

## 手动迁移清单

请先运行 `vp migrate`，再将 `vite-plus` 添加到 `package.json`（未安装全局 `vp` 时，运行 `npx --package=vite-plus vp migrate`；参见[用法](#用法)）。否则它默认进入[仅升级模式](/guide/migrate-rules#升级与完整安装)（跳过初始设置与独立 Oxlint/Oxfmt 配置合并）——如需完整设置，请传入 `--full`。

如果你不通过 `vp migrate` 手动迁移，请覆盖以下每一项。[迁移规则](/guide/migrate-rules)对每一步都有完整说明。

1. **依赖项：** 将 `vite-plus` 添加到 `devDependencies`，保留 `typescript`，并移除被替代的独立工具（`eslint`、`@eslint/js`、`typescript-eslint`、`eslint-config-prettier`、`prettier`、`oxlint`、`oxfmt`、`tsdown`、`tsup`、`tsx`、`oxnode`、`ts-node`、`husky`、`lint-staged`，以及 `vitest`，除非该包[直接需要 `vitest`](/guide/migrate-rules)）。对于 Husky / lint-staged，请在新钩子验证通过后再移除旧的钩子工具和配置——参见[Git 钩子工具](#git-钩子工具)。
2. **导入：** 在 `vite.config.ts` 中从 `vite-plus` 导入 `defineConfig`。将测试文件中符合条件的 `vitest` 导入改写为 `vite-plus/test`，`vitest/*` 改写为 `vite-plus/test*`，`tsdown` 改写为 `vite-plus/pack`。保持[保留的引用](/guide/migrate-rules)不变（例如 `declare module 'vitest'` 类型增强，以及声明了 `@nuxt/test-utils` 的包中的 `vitest` 导入——这些包必须[保留或添加直接的 `vitest` 依赖](/guide/migrate-rules)）。
3. **配置：** 将 `eslint.config.*`、`.prettierrc*`、`.oxlintrc.json`、`.oxfmtrc.json`、`tsdown.config.*`、`tsup.config.*` 以及 `.lintstagedrc*` / `lint-staged.config.*` 移入 `vite.config.ts` 的 `lint`、`fmt`、`pack` 和 `staged` 块中，然后删除这些独立配置文件。旧的钩子配置请延后至验证通过后再删除——参见[Git 钩子工具](#git-钩子工具)。Vite+ 不会读取 `.oxlintrc.json`、`.oxfmtrc.json` 或独立的 lint-staged 配置。
   - **从 ESLint 迁移（[详情](#eslint)）：** Oxlint 默认的 `correctness` 分类仅报告**警告**（退出码 0），且省略了位于 `pedantic`/`restriction`/`nursery` 中的推荐规则（`no-fallthrough`、`no-prototype-builtins`、`typescript/no-empty-object-type`、JS `no-undef`）。请同时检查 **`.js` 和 `.ts` 文件** 的实际生效 ESLint 规则（例如 `eslint --print-config`），保留每条规则的严重级别与作用域（对于未修改的推荐预设，在顶层为 JS 文件保留 `'no-undef': 'error'`，并仅在 TS override 中禁用对 TS 冗余的 JS 规则）；对类型感知规则设置 `options: { typeAware: true }`；且**不要**在 TS override 中禁用核心规则 `no-unused-vars`、`no-array-constructor` 或 `no-unused-expressions`（Oxlint 会将 `typescript/*` 别名为它们）。
   - **从 Prettier 迁移（[详情](#prettier)）：** 将选项复制到 `fmt` 中（或运行 `vp fmt --migrate=prettier`，并在删除 Prettier 文件前先确认 `fmt` 已合并）。如需与 Prettier 默认值保持一致，请显式设置 `printWidth` 和 `sortPackageJson`（Oxfmt 默认为 `100` 和 `true`，而 Prettier 为 `80` 和 `false`），并将 `.prettierignore` 条目移入 `fmt.ignorePatterns`。
   - **从 tsup 迁移（[详情](#tsup)）：** 将 `noExternal` → `deps.alwaysBundle`、`external` → `deps.neverBundle`；当 `"type": "module"` 的 `package.json` 导出指向 `.js`/`.d.ts` 时设置 `fixedExtension: false`；同时更新 `tsconfig.json` 的 `include`。
   - **从 tsx 迁移（[详情](#tsx)）：** 使用 `vpx <file>`、`vpx --watch <file>`（切勿使用 `vpx watch` 或 `-w`）、`node --import vite-plus/register`，并在 shebang 中保留 `#!/usr/bin/env vpx`。
   - **从 Husky / lint-staged 迁移（[详情](#git-钩子工具)）：** 将暂存规则复制到 `staged`，将 `.husky/` 钩子复制到 `.vite-hooks/`（将 `lint-staged` 替换为 `vp staged`，并移除 Husky v8 的 `_/husky.sh` 引导行）。在运行 `vp hooks enable --replace-husky` 之前先移除 `husky` 并设置 `"prepare": "vp config"`；等到 `vp hooks status` 报告 `.vite-hooks/_` 且 `git hook run pre-commit` 成功后再删除 `.husky/`、`lint-staged` 及旧钩子工具/配置（请按[Git 钩子工具](#git-钩子工具)中的完整 6 步顺序执行）。
4. **导入检查：** 启用 Vite+ lint 规则，让 `vp lint` 报告任何残留的 `vitest` 导入：

   ```ts
   lint: {
     jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
     rules: { 'vite-plus/prefer-vite-plus-imports': 'error' },
   },
   ```

5. **脚本：** 将 `vite` 改为 `vp dev`，`vite build` 改为 `vp build`，`vite preview` 改为 `vp preview`，`vitest` 改为 `vp test`，`eslint` 改为 `vp lint`（移除 `--cache` 等 ESLint 专属标志），`oxlint` 改为 `vp lint`，`prettier --write` 改为 `vp fmt`，`prettier --check` 改为 `vp fmt --check`，`oxfmt` 改为 `vp fmt`，`tsdown` / `tsup` 改为 `vp pack`，`tsx <file>` 改为 `vpx <file>`，`tsx watch <file>` 改为 `vpx --watch <file>`（切勿使用 `vpx watch` 或 `-w`），`node --import tsx` 改为 `node --import vite-plus/register`，`#!/usr/bin/env tsx` 改为 `#!/usr/bin/env vpx`，`lint-staged` 改为 `vp staged`，`prepare: "husky"` 改为 `"vp config"`（切勿在 `prepare` 中加入 `--replace-husky`）。保留兼容参数。
6. **验证：** 在源码、测试和脚本文件中搜索残留的符合条件的 `'vitest'`、`'tsdown'`（包括子路径和动态 `import()`）或配置文件中的 `'vite'` 说明符（排除[保留情形](/guide/migrate-rules)；若未启用 `vite-plus/prefer-vite-plus-imports`，`vp test` 仍可能静默解析内置/提升的 `vitest`）。随后运行 `vp install`、`vp check` 和 `vp test`，应用运行 `vp build`、库运行 `vp pack`；如迁移了钩子，还需运行 `vp hooks status`、`vp staged` 和 `git hook run pre-commit`。

## 用法

```bash
vp migrate
vp migrate <path>
vp migrate --no-interactive

# 未全局安装 `vp` 时（不要运行 `npx vite-plus migrate`）：
npx --package=vite-plus vp migrate --no-interactive
# 跳过可选的钩子、代理和编辑器设置文件：
npx --package=vite-plus vp migrate --no-interactive --no-hooks --no-agent --no-editor
```

## 目标路径

位置参数 `PATH` 是可选的。

- 省略时，`vp migrate` 迁移当前目录
- 提供时，改为迁移该目标目录
- 对于 monorepo，目标必须是工作区根目录。Vite+ 无法只迁移一个工作区成员，因为迁移会更新所有成员共享的包管理器配置、catalog 与锁文件。

```bash
vp migrate
vp migrate my-app
```

## 选项

- `--agent <name>` 把代理指令写入项目
- `--no-agent` 跳过代理指令设置
- `--editor <name>` 把编辑器配置文件写入项目
- `--no-editor` 跳过编辑器配置设置
- `--hooks` 设置提交钩子
- `--no-hooks` 跳过钩子设置
- `--no-interactive` 无提示运行迁移
- `--full` 当 `package.json` 中已存在 `vite-plus` 时，也执行完整设置（ESLint、Prettier、tsup、tsx、oxnode、ts-node、钩子、代理）；不加 `--full` 时，已有 Vite+ 项目仅执行升级

## 迁移流程

`migrate` 命令旨在快速把现有项目迁移到 Vite+。以下是该命令所做的工作：

- 更新项目依赖
- 在需要处重写导入
- 把各工具特有的配置合并进 `vite.config.ts`
- 把脚本更新为 Vite+ 的命令集合
- 可以设置提交钩子
- 可以写入代理与编辑器配置文件
- 对迁移后的项目执行格式化

关于具体的依赖、源码重写与包管理器行为，参见[迁移规则](/guide/migrate-rules)。

大多数项目在运行 `vp migrate` 之后仍需要进一步手动调整。

关于 Vitest v5 升级，请阅读[兼容性设置与审查清单](/guide/vitest-v5)和[上游 Vitest 迁移指南](https://vitest.dev/guide/migration/)。预检会在更新依赖之前检查你原始的 runner 版本与 Node 运行时。请保留原始锁文件，并在重试之前解决阻塞性问题。

### 在模板与示例中保留上游导入

如果你的根目录 `vite.config.ts` 启用了 `vite-plus/prefer-vite-plus-imports`，可以在 `lint.overrides` 中添加以下条目，以在模板和示例中保留 `vite` 和 `vitest` 导入：

```json
{
  "files": ["templates/**", "examples/**"],
  "rules": { "vite-plus/prefer-vite-plus-imports": "off" }
}
```

`vp migrate`、`vp lint --fix` 和 `vp check --fix` 在重写 Vite 和 Vitest 导入时都会遵守此 override。Oxlint 会相对于根配置目录匹配文件模式。后续匹配的 override 可以重新启用该规则。

迁移会保留提供被保留的 `vitest`、`@vitest/browser` 和 `@vitest/browser-preview` 导入所需的依赖。如果工作区外的模板从根项目导入 `vitest`，根项目会保留其依赖。当迁移移除 `tsdown` 开发依赖时，仍会将 `tsdown` 导入重写为 `vite-plus/pack`。

## 推荐工作流

在运行迁移之前：

- 对于尚未使用 Vite+ 的项目，先升级到 Vite 7+ 和 Vitest 4+
- 确保你了解需要保留的现有代码检查、格式化或测试设置

运行迁移之后：

- 运行 `vp install`
- 运行 `vp check`
- 运行 `vp test`
- 运行 `vp build`（如果你在构建库，则运行 `vp pack`）

## 迁移提示

查看并复制以下提示，粘贴到你的编程代理中，即可把现有项目迁移到 Vite+：

```text
请将此项目迁移到 Vite+，同时保留其应用、测试与库构建行为。

在做出改动前，先阅读以下指南：
- https://viteplus.dev/guide/migrate
- https://viteplus.dev/guide/migrate-rules
- https://viteplus.dev/guide/vitest-v5
- https://vitest.dev/guide/migration/
- https://github.com/rolldown/tsdown/releases/tag/v0.23.0

检查工作树并保留无关改动。确认工作区根目录、包管理器、脚本、配置文件与正在使用的工具。如果项目已经使用 Vite+，请遵循迁移指南中的升级流程并保留现有设置；除非我要求，否则不要使用 --full。

对于尚未使用 Vite+ 的项目，先检查其所用工具的前置条件：Vite 7+ 与 Vitest 4+。完成必要的上游升级并验证，然后再开始 Vite+ 迁移。随后保留这些清单文件、锁文件与已安装的包，以便迁移工具识别原始的 Vitest 版本。不要在运行迁移之前安装 vite-plus，或把 Vitest 升级到目标版本捆绑的版本。

使用目标 Vite+ 1.0 版本（或其预览构建）的 CLI，并使用兼容性指南中受支持的 Node.js 运行时。全局安装是可选的：
- 已全局安装 vp 时，按 https://viteplus.dev/guide/upgrade 选择目标版本，并检查 `vp toolchain --global`。运行 `vp help` 与 `vp help migrate`，然后在工作区根目录运行 `vp migrate --no-interactive`。
- 未安装全局 CLI 时，在工作区根目录通过包管理器运行目标 CLI。对于 1.11.1 版本，使用 `pnpm dlx --package=vite-plus@1.11.1 vp migrate --no-interactive` 或 `npx --package=vite-plus@1.11.1 vp migrate --no-interactive`。先运行带 `help migrate` 的同一命令（而不是 `migrate --no-interactive`）以阅读其帮助信息。这些命令会在不替换旧项目依赖的前提下拉取目标 CLI。

把 1.11.1 替换为预期的发布版本。如需预览版，使用其 PR 中的版本，并在 vp 命令之前向 pnpm 或 npx 传入 --registry=https://registry-bridge.viteplus.dev。

不要使用旧项目的 node_modules/.bin/vp 运行迁移。monorepo 请从工作区根目录迁移，以保证共享清单、catalog、overrides 与锁文件保持一致。

解决 BLOCK 项并重新运行迁移。即使迁移成功退出，也要按链接中的指引审查每个 REVIEW 项与手动迁移警告。首次验证运行前，保留生成的 Vitest v4 与 tsdown <0.23 兼容性设置及注释。

对照迁移规则检查生成的改动：
- 确认 Vite 与测试导入使用受支持的 vite-plus 与 vite-plus/test* 入口。类型增强仍保留在上游模块标识上，社区 WebDriverIO provider 仍使用 @vitest/browser-webdriverio。
- 保留迁移工具配置的依赖、别名、catalog 与 overrides。在 pnpm 上保留配置的 vite 与 vitest 条目。当迁移规则要求时，保留上游包。
- 把其余工具专属配置移入 vite.config.ts 中对应的块。审查代码检查、格式化、打包与钩子的手动后续工作，不要丢弃项目特有的行为。
- 区分内置命令与任务：`vp dev` 与 `vp test` 运行内置工具；`vp run dev` 与 `vp run test` 运行对应的项目脚本或任务。packageManager 字段决定 `vp install`、`vp add` 与 `vp remove` 使用的包管理器。

运行 `vp install`、`vp check` 与 `vp test`，以及已配置的浏览器、覆盖率与基准测试套件。应用运行 `vp build`，库运行 `vp pack`，工作区两者兼备时都运行。对照产出的导入与声明检查库的使用方。没有全局 CLI 时，用项目的包管理器安装，并通过它调用更新后的本地 CLI，例如 `pnpm exec vp check` 或 `npm exec -- vp check`。修复失败时不要削弱断言或降低测试覆盖率。

在建立通过的基线后，尝试在不改动代码或仅做小幅本地修复的情况下，移除生成的 "Vitest v4 compatibility" 设置：
1. 借助迁移 diff 与生成的注释，找出根配置、工作区配置与内联项目配置中的新增项。阅读每条链接说明，并检查移除后的实际生效值，包括继承值。保留原有的用户设置与来源不明的设置。
2. 每次只移除一个新增设置，先在改动代码之前运行受影响的测试。必要时做小幅本地修复（应用、测试或 setup），以保留测试意图。不要削弱断言、未经审查就接受快照变化，或减少测试集。对于 fakeTimers.toNotFake，只移除新增的 Temporal 条目，并保留其他排除项。不要削弱覆盖率约束：除非我批准聚合检查，否则保留 glob 阈值的 perFile: true。
3. 只有在受影响的测试通过且仍执行相同测试（没有新增跳过）时才保留移除结果，同时删除该设置生成的注释。如果移除需要大量测试改动或共享 setup 重构，暂时保留兼容性并报告后续工作。如果验证失败、无法运行或行为仍不确定，恢复该设置及其注释。
4. 在接受这些移除后重新运行完整的验证命令。报告每个候选项的配置路径、移除或保留状态、代码改动、命令与结果，以及保留原因。

对于使用 vp pack 的项目，在库构建通过后还要审查生成的 "tsdown <0.23 compatibility" 设置。利用迁移 diff 与链接注释区分插入的设置与原有的用户选择。移除 deps.resolveDepSubpath: true 会按原样保留外部子路径导入，请确认使用方仍能解析产出的导入。移除 attw.profile: 'strict' 会采用 esm-only 配置，从而跳过 node10 与 CommonJS 解析检查。如果这些检查属于包的预期支持范围，请保留 strict。不要仅仅为了让构建通过而放弃声明检查。每次移除一个设置及其注释，然后运行 vp pack 与包的使用方检查。如果验证失败或所需的使用方行为不明确，恢复该设置与注释。

报告迁移改动、验证结果、保留的兼容性设置与未解决的问题。除非我要求，否则不要提交或推送。
```

## 从 Vite+ 0.3 升级到 1.0

Vite+ 1.0 包含 Vitest 5 中的破坏性变更。请同时阅读 [Vite+ 兼容性指南](/guide/vitest-v5) 与[上游迁移指南](https://vitest.dev/guide/migration/)。

库构建也改用 tsdown 0.23。请查看[打包配置迁移规则](/guide/migrate-rules)与[上游发布说明](https://github.com/rolldown/tsdown/releases/tag/v0.23.0)，了解选项变化与新默认值。

在迁移识别出旧 runner 之前，请保留项目原有的依赖与锁文件。提前更新项目依赖可能导致迁移无法保留 v4 行为。请从工作区根目录使用以下任一方式。

### 使用全局 CLI

把[全局 CLI](/guide/upgrade)升级到目标 1.0 版本，然后运行 `vp migrate --no-interactive`。如需预览版，请遵循[预览安装说明](/guide/upgrade)。

### 不安装全局 CLI

使用满足 `^22.18.0 || ^24.11.0 || >=26.0.0` 的现有 Node.js 运行时。通过包管理器运行目标迁移工具，而不要先把它加入项目。对于 `1.11.1` 版本：

**pnpm**

```bash
pnpm dlx --package=vite-plus@1.11.1 vp migrate --no-interactive
```

**npm**

```bash
npx --package=vite-plus@1.11.1 vp migrate --no-interactive
```

把 `1.11.1` 替换为目标版本。如需预览版，使用其 PR 中的版本，并在 `vp` 命令之前向 `pnpm` 或 `npx` 传入 `--registry=https://registry-bridge.viteplus.dev`。请始终在 `--package` 中写明显式版本，以确保运行的是目标迁移工具，而不是旧的本地 CLI。

迁移完成后，使用更新后的本地 CLI 完成依赖安装并验证：

**pnpm**

```bash
pnpm install
pnpm exec vp check
pnpm exec vp test
pnpm exec vp build
```

**npm**

```bash
npm install
npm exec -- vp check
npm exec -- vp test
npm exec -- vp build
```

对于使用 pack 命令的库，请用 `vp pack` 代替 `vp build`。同时运行已配置的浏览器、覆盖率与基准测试套件。

### 审查升级

在现有 Vite+ 项目上，使用默认升级流程。如果你还想重复项目设置，请加上 `--full`。提交之前解决阻塞项并审查按文件列出的报告。关于每种模式的范围，参见[升级与完整安装](/guide/migrate-rules)。

迁移后的项目通过验证后，[检查是否可以在不改代码或仅做小幅本地修复的情况下移除生成的 v4 兼容性设置](/guide/vitest-v5)。如果移除需要大量测试改动，或者你无法验证结果，请暂时保留兼容性。

对于库，在 `vp pack` 成功运行后，审查生成的 [tsdown 兼容性设置](#tsdown)。在采用新默认值之前，先阅读它们的文档链接，并与包的使用方一起检查产出的导入与声明。

### 复制提示

查看并复制以下提示，粘贴到你的编程代理中，即可升级现有的 Vite+ 0.3 项目：

```text
请将此项目从 Vite+ 0.3.x 升级到 Vite+ 1.0，同时保留其测试与库构建行为。

在做出改动前，先阅读以下指南：
- https://viteplus.dev/guide/migrate
- https://viteplus.dev/guide/vitest-v5
- https://vitest.dev/guide/migration/
- https://viteplus.dev/guide/migrate-rules
- https://github.com/rolldown/tsdown/releases/tag/v0.23.0

检查工作树并保留无关改动。保留原始清单文件、锁文件与已安装的包，以便迁移工具识别原始的 Vitest 版本。不要在运行迁移之前更新项目的 vite-plus 或 Vitest 依赖。

使用目标 Vite+ 1.0 版本（或其预览构建）的 CLI。全局安装是可选的。使用 Vite+ 兼容性指南中受支持的 Node.js 运行时。

- 已全局安装 vp 时，按 https://viteplus.dev/guide/upgrade 升级它，并检查 `vp toolchain --global`。运行 `vp help migrate`，然后在工作区根目录运行 `vp migrate --no-interactive`。
- 未安装全局 CLI 时，在工作区根目录通过包管理器运行目标 CLI。对于 1.11.1 版本，运行 `pnpm dlx --package=vite-plus@1.11.1 vp migrate --no-interactive` 或 `npx --package=vite-plus@1.11.1 vp migrate --no-interactive`。先阅读其帮助输出，这些命令不会先替换项目依赖。

把 1.11.1 替换为预期的发布版本。如需预览版，使用其 PR 中的版本，并在 vp 命令之前向 pnpm 或 npx 传入 --registry=https://registry-bridge.viteplus.dev。不要使用旧项目的 node_modules/.bin/vp 运行迁移。保留现有的项目设置；除非我要求，否则不要使用 --full。

解决 BLOCK 项并重新运行迁移。即使迁移成功退出，也要按文档链接审查每个 REVIEW 项。保留测试意图，并在首次验证运行前保留生成的 Vitest v4 与 tsdown <0.23 兼容性设置及注释。

对照 Vite+ 指南检查工作区清单、catalog、overrides 与导入改动。把测试 API 保留在受支持的 vite-plus/test 入口上；社区 WebDriverIO provider 使用 @vitest/browser-webdriverio。

运行 `vp install`、`vp check` 与 `vp test`，以及项目已配置的浏览器、覆盖率与基准测试套件。按需运行 `vp build` 或 `vp pack`。没有全局 CLI 时，用项目的包管理器完成安装，并通过它调用更新后的本地 CLI，例如 `pnpm exec vp check` 或 `npm exec -- vp check`。修复迁移失败时不要削弱断言或降低测试覆盖率。

在建立通过的基线后，尝试在不改动代码或仅做小幅本地修复的情况下，移除生成的 "Vitest v4 compatibility" 设置：
1. 逐项移除，先在改动代码之前运行受影响的测试，并检查移除后的实际生效值，包括继承值。保留原有的用户设置与来源不明的设置。
2. 只有在测试通过且仍执行相同测试（没有新增跳过）时才保留移除结果，同时删除对应的生成注释。不要削弱断言或覆盖率约束；对于 fakeTimers.toNotFake，只移除新增的 Temporal 条目。
3. 每接受一项移除后重新运行完整验证。报告每个候选项的配置路径、决定、代码改动、命令与结果。

对于使用 vp pack 的项目，在库构建通过后同样审查生成的 "tsdown <0.23 compatibility" 设置。移除 deps.resolveDepSubpath: true 会按原样保留外部子路径导入；移除 attw.profile: 'strict' 会采用 esm-only 配置，跳过 node10 与 CommonJS 解析检查。如果这些检查属于包的预期支持范围，请保留 strict。每次只移除一项设置及其注释，然后运行 vp pack 与使用方检查。

报告迁移改动与未解决的问题。除非我要求，否则不要提交或推送。
```

## 按工具划分的迁移

### Vitest

Vitest 会通过 `vp migrate` 自动迁移。`vite-plus` 在 `vite-plus/test*` 下重新导出上游的 `vitest@5.1.2`，因此对于 node 模式的测试，只安装一个 `vite-plus` 即可——你不再需要直接安装 `vitest`。

对于浏览器模式，你可以使用 `vite-plus` 内置的基础浏览器运行时（`@vitest/browser`）与 Preview provider（`@vitest/browser-preview`）。要使用 Playwright 或 WebDriverIO，你还需要可选的 provider（`@vitest/browser-playwright` 或 `@vitest/browser-webdriverio`）及其框架 peer（`playwright` 或 `webdriverio`）。

`vp migrate` 会以捆绑的 Vitest 版本添加 Playwright provider，并确保其框架 peer 就位。你可以从 `vite-plus/test/browser-playwright` 导入它。

对于 WebDriverIO，请从社区维护的 `@vitest/browser-webdriverio` 导入。迁移会恢复旧有的 Vite+ provider 导入，确保 provider 版本至少为 `5.0.0`，并添加与捆绑 runner 匹配的 `@vitest/browser` override。后续的 provider 升级与框架 peer 需要你自己管理。参见[社区 WebDriverIO provider](/guide/vitest-v5)。

如果你在手动迁移，请改为把所有导入更新到 `vite-plus/test*`：

```ts
// 之前
import { playwright } from '@vitest/browser-playwright';
import { describe, expect, it, vi } from 'vitest';
import { defineConfig } from 'vitest/config';

const { page } = await import('@vitest/browser/context');

// 之后
import { defineConfig } from 'vite-plus';
import { describe, expect, it, vi } from 'vite-plus/test';
import { playwright } from 'vite-plus/test/browser-playwright';

const { page } = await import('vite-plus/test/browser/context');
```

`declare module 'vitest'` / `declare module '@vitest/browser*'` 增强会被**有意**保留而不重写——`vite-plus/test*` 只是上游 `vitest*` 的薄重导出，因此类型增强必须指向上游模块标识才能正确合并。请让这些 `declare module` 语句继续指向 `'vitest'` / `'@vitest/browser*'`。

### ESLint

`vp migrate`（在已有 Vite+ 项目上使用 `vp migrate --full`）会使用 `@oxlint/migrate` 将根目录 ESLint 扁平配置（`eslint.config.*`）转换为 `vite.config.ts` 中的 `lint` 块（启用 `--with-nursery` 以保留 `no-undef` 等 nursery 规则，并在根 `tsconfig*.json` 未使用 `baseUrl` 时启用 `--type-aware`），移除工作区中被替代的 ESLint 依赖与配置文件，并将 `eslint` 脚本改写为 `vp lint`。在包含未被根配置导入的包级 ESLint 配置的 monorepo 中，请先保存这些包专属规则，迁移后再添加到根 `lint.overrides`（如果在运行 `vp migrate` 之前就添加了自定义 `lint` 块，它会将转换后的根配置留在 `.oxlintrc.json` 中供手动合并）。

手动迁移 ESLint 扁平配置时：

- **插件与预设：** 在 `lint.plugins` 中声明内置 Oxlint 插件（例如 `['typescript']`）。Oxlint 默认的 `correctness` 分类仅报告警告（退出码 `0`）。设置 `categories: { correctness: 'error' }` 可将该分类提升为错误，但部分 ESLint 和 TypeScript-ESLint 推荐规则位于 `correctness` 之外——包括 `pedantic`/`restriction` 规则（例如 `no-fallthrough`、`no-prototype-builtins` 和 `typescript/no-empty-object-type`）以及默认关闭的 `nursery` JS 规则（如 `no-undef`）。如需与现有 ESLint 规则集保持一致，请运行 `vp migrate`（在已有 Vite+ 项目上运行 `vp migrate --full`）并查看跳过规则的警告；手动迁移时，请同时检查 **`.js` 和 `.ts` 文件** 的实际生效 ESLint 规则（例如 `eslint --print-config`），在移除 ESLint 之前显式配置受支持的等价规则，并保留每条规则的实际严重级别和文件作用域。
- **JS 与 TypeScript override：** `tseslint.configs.recommended` 仅在 `**/*.{ts,tsx,mts,cts}` 文件上禁用 `no-undef` 等由 TypeScript 检查的 JS 规则。从未修改的 `js.configs.recommended` 和 `tseslint.configs.recommended` 预设手动迁移时，请在顶层为 JS 文件保留 `'no-undef': 'error'`，并仅在 `lint.overrides` 的 `['**/*.ts', '**/*.tsx', '**/*.mts', '**/*.cts']` override 中禁用对 TypeScript 冗余的 JS 规则（如果你自定义过这些规则，请保持项目原有的有效严重级别与作用域）。
- **类型感知代码检查：** 对 `typescript/no-floating-promises` 等类型感知规则设置 `options: { typeAware: true }`。添加 `typeCheck: true` 可在 `vp lint` 期间同时运行 TypeScript 类型检查。
- **忽略规则：** 仅将 ESLint 扁平配置中的全局 `ignores` 对象（只包含 `ignores` 及可选 `name` 的对象）移入顶层 `lint.ignorePatterns`。带作用域的 `ignores`（同时包含 `files`、`rules`、`languageOptions`、`plugins` 或 `settings` 等键的对象）请保留作用域，使用 `lint.overrides[].excludeFiles`，以免对这些文件禁用所有其他规则。`lint.ignorePatterns` 使用 gitignore 风格匹配，因此像 `'config.js'` 这样的裸根路径模式会匹配所有子目录，除非用前导斜杠锚定（`'/config.js'`）。
- **TypeScript 规则别名：** Oxlint 将 `typescript/no-unused-vars`、`typescript/no-array-constructor` 和 `typescript/no-unused-expressions` 设为对应核心规则的别名。请勿在 TypeScript override 中禁用核心规则，否则两者都会被关闭。
- **依赖与脚本：** 从 `devDependencies` 中移除 ESLint 包（`eslint`、`@eslint/js`、`typescript-eslint`、`eslint-config-prettier` 及被替代的 ESLint 插件），保留 `typescript`，删除 `eslint.config.*`，并将 `eslint` 脚本改写为 `vp lint`，同时移除 `--cache` 等 ESLint 专属标志。

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  lint: {
    plugins: ['typescript'],
    categories: {
      correctness: 'error',
    },
    ignorePatterns: ['dist/**'],
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
});
```

配置详情与 JS 插件支持请参阅[代码检查指南](/guide/lint)。

### Prettier

`vp migrate`（在已有 Vite+ 项目上使用 `vp migrate --full`）可完成完整的 Prettier 迁移：它会运行 `vp fmt --migrate=prettier`，删除旧的 Prettier 配置文件（`.prettierrc*`、`prettier.config.*`），从 `devDependencies` 中移除 `prettier` 和 `prettier-plugin-*`，并将 `package.json` 中的 `prettier` 脚本改写为 `vp fmt`。如果配置格式不受支持或已存在自定义 `fmt` 块，则会保留 Prettier。

单独运行 `vp fmt --migrate=prettier` 只会转换 Prettier 配置并将其合并到 `vite.config.ts` 的 `fmt` 块中（若已存在 `fmt` 块则会跳过转换）。在删除旧的 Prettier 配置文件、移除 `prettier` 依赖和改写 `package.json` 脚本之前，请先确认你的设置已合并到 `fmt` 中（如被跳过则手动合并）。

手动迁移时：

- **选项与默认值：** 将 Prettier 选项移入 `vite.config.ts` 的 `fmt` 块并删除独立配置文件。Oxfmt 默认 `printWidth: 100`（Prettier 为 `80`）和 `sortPackageJson: true`（Prettier 为 `false`），如需保留 Prettier 默认值请显式设置。
- **忽略模式：** Oxfmt 默认会从当前工作目录加载 `.prettierignore`（除非传入 `--ignore-path`），因此在子目录中运行 `vp fmt` 时，建议将其条目复制到根 `vite.config.ts` 的 `fmt.ignorePatterns` 并删除 `.prettierignore`。
- **依赖与脚本：** 从 `devDependencies` 中移除 `prettier` 和 `prettier-plugin-*`，并将 `prettier --write` 改写为 `vp fmt`，将 `prettier --check` 改写为 `vp fmt --check`。

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  fmt: {
    printWidth: 80,
    singleQuote: true,
    sortPackageJson: false,
    ignorePatterns: ['dist/**'],
  },
});
```

配置详情请参阅[格式化指南](/guide/fmt)。

### tsup

将 `tsup.config.*` 中的选项移入 `vite.config.ts` 的 `pack` 块，删除 `tsup.config.*`，从 `devDependencies` 中移除 `tsup`，并将 `tsup` 脚本改写为 `vp pack`。如果 `tsconfig.json` 的 `include` 中列出了 `tsup.config.ts`，请将其替换为 `vite.config.ts`。

| `tsup` 选项     | `vp pack`（`tsdown`）选项                                                       |
| --------------- | ------------------------------------------------------------------------------- |
| `noExternal`    | `deps.alwaysBundle`                                                             |
| `external`      | `deps.neverBundle`                                                              |
| `publicDir`     | `copy`                                                                          |
| `bundle: false` | `unbundle: true`                                                                |
| `outExtension`  | `outExtensions`（接收规范化后的 `format`，例如 `format === 'es'` 而非 `'esm'`） |

常见选项（如 `entry`、`format`、`dts`、`sourcemap`、`clean` 和 `banner`）可直接沿用。

- **输出扩展名（`fixedExtension: false`）：** `vp pack`（tsdown）在 Node 上默认 `fixedExtension: true`，输出 `.mjs`/`.d.mts` 和 `.cjs`/`.d.cts`。对于 `"type": "module"` 且 `package.json` 中的 `exports`、`module` 或 `types` 指向 `./dist/*.js` 和 `./dist/*.d.ts` 的库，请在 `pack` 中设置 `fixedExtension: false`（或将 `package.json` 更新为 `.mjs`/`.d.mts`）。
- **打包提示（`deps.onlyBundle: false`）：** 当使用 `deps.alwaysBundle` 打包运行时依赖并启用 `dts: true` 时，设置 `deps.onlyBundle: false` 可静默打包提示，且不会在声明文件阶段触发未使用入口提示。

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    entry: ['src/index.ts'],
    format: ['esm', 'cjs'],
    dts: true,
    fixedExtension: false,
    deps: {
      alwaysBundle: ['bundled-pkg'],
      onlyBundle: false,
    },
  },
});
```

详情请参阅[打包指南](/guide/pack)与 [pack 配置](/config/pack)。

### tsdown

`vp migrate` 会为 tsdown 0.23 更新 `pack` 块与 `tsdown.config.*` 中受支持的静态选项。对于现有 Vite+ 项目以及工作区包，即使不加 `--full` 也会执行此操作。关于选项映射与需要手动审查的情况，参见[打包配置](/guide/migrate-rules)。

当项目已安装的 tsdown 版本低于 0.23 或无法确定时，转换会通过插入 `deps.resolveDepSubpath: true`（以及在启用 ATTW 检查且缺少该设置时插入 `attw.profile: 'strict'`）来保留较早的默认值。对于 Vite+ pack 配置，它会读取已安装的 `vite-plus/dist/toolchain.json`。这也包括在迁移重写导入之前就已经导入 `vite-plus/pack` 的 `tsdown.config.*` 文件。独立的 tsdown 配置使用其已安装的 tsdown 版本。没有该清单的旧版 Vite+ 安装保留旧默认值。已经使用 tsdown 0.23 或更高版本的项目不会获得这些默认值。每个插入的设置都附带 `tsdown <0.23 compatibility` 注释，其中包含文档链接与移除指引。显式设置保持不变。

在首次运行 `vp pack` 时请保留这些设置。验证之后，再审查你的包是否可以采用新的默认值：

- 移除 `deps.resolveDepSubpath: true` 会[按原样保留外部子路径导入](https://tsdown.dev/options/dependencies#deps-resolvedepsubpath)。请确认使用方能够解析产出的导入。
- 移除插入的 `attw.profile: 'strict'` 会选择 `esm-only` [解析配置](https://tsdown.dev/options/lint#profiles)。这会跳过 `node10` 与 CommonJS 解析检查。如果你的包需要这些检查，请保留 `strict`。

同时移除每个被接受设置所生成的注释。每次改动后运行 `vp pack` 以及包的使用方检查。当你无法验证结果时，请保留该设置。

如果你的项目使用 `tsdown.config.ts`，请把其中的选项移入 `vite.config.ts` 的 `pack` 块：

```ts [tsdown.config.ts] {4-6}
import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/index.ts'],
  dts: true,
  format: ['esm', 'cjs'],
});
```

```ts [vite.config.ts] {4-8}
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    entry: ['src/index.ts'],
    dts: true,
    format: ['esm', 'cjs'],
  },
});
```

合并之后，删除 `tsdown.config.ts`。完整配置参考见[打包指南](/guide/pack)。

### tsx

将 `tsx` 命令替换为 `vpx`，并在不再有引用后从 `devDependencies` 中移除 `tsx`：

| `tsx` 用法           | Vite+ 等价写法                                       |
| -------------------- | ---------------------------------------------------- |
| `tsx <file>`         | `vpx <file>`                                         |
| `tsx watch <file>`   | `vpx --watch <file>`（不是 `vpx watch` 或 `vpx -w`） |
| `node --import tsx`  | `node --import vite-plus/register`                   |
| `#!/usr/bin/env tsx` | `#!/usr/bin/env vpx`                                 |

- **未全局安装 `vp` 时的 Shebang 脚本：** 请保留 `#!/usr/bin/env vpx`——不要替换为 `#!/usr/bin/env -S node --import vite-plus/register`。当 `vite-plus` 仅在本地安装而未全局安装 `vp` 时，通过 `npm run <script>`、`vp run` 或 `PATH="$PWD/node_modules/.bin:$PATH" ./scripts/foo.ts` 运行 shebang 脚本——方式与 `#!/usr/bin/env tsx` 相同。

编译器与监听模式差异请参阅[从 tsx 迁移](/guide/vpx)与 [tsx 迁移到 `vpx`](/guide/migrate-rules)。

### lint-staged

Vite+ 用 `vite.config.ts` 中自有的 `staged` 块取代 lint-staged。`vp staged` 从 `vite.config.ts` 的 `staged` 块读取配置，而不是从独立的 lint-staged 配置文件读取。非 JSON 格式的独立 `.lintstagedrc` 与 `lint-staged.config.*` 不会被自动迁移。

把你的 lint-staged 规则移入 `staged` 块：

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  staged: {
    '*': 'vp check --fix',
  },
});
```

当没有现成的钩子策略接管该工作流时，`vp migrate` 可以迁移受支持的 lint-staged 规则，并移除旧配置与依赖。如果保留了现有的钩子工具，请继续保留 lint-staged，直到你手动转换该钩子策略。详情参见[提交钩子指南](/guide/commit-hooks)与[staged 配置参考](/config/staged)。

### Git 钩子工具

`vp migrate` 命令不会自动转换 Husky 设置。检测到 Husky 时，Vite+ 会保持其钩子、生命周期脚本、配置与依赖不变，并给出警告。你可以按照[提交钩子指南](/guide/commit-hooks)手动迁移项目。

项目自有的现有 Vite+ 钩子同样会被保留。只有在未找到现有钩子策略时，才会引入默认的 staged 工作流。

如果你的项目当前使用 `lefthook`、`simple-git-hooks` 或 `yorkie`，`vp migrate` 会保持你现有的配置不变并给出警告。即使你在提示中选择设置钩子或传入 `--hooks` 标志，情况也是如此。

如需从 Husky（或其他钩子工具）手动迁移，请按以下顺序操作：

1. 将暂存文件命令复制到 `vite.config.ts` 的 `staged` 块中（将 `oxlint`、`oxfmt`、`eslint` 或 `prettier` 命令更新为 `vp lint --fix`、`vp fmt` 或 `vp check --fix`）。在 `vp hooks status` 报告 `.vite-hooks/_` 且 `git hook run pre-commit` 成功之前，请保留 `.lintstagedrc*`、`lint-staged.config.*`、`package.json#lint-staged`、`lint-staged` 依赖以及当前生效钩子仍在调用的任何独立工具与配置（如 `oxlint`、`oxfmt`、`eslint` 或 `prettier`）。
2. 将钩子脚本从 `.husky/` 复制到 `.vite-hooks/`，把 `lint-staged` 替换为 `vp staged`，并移除任何 Husky v8 引导行（`. "$(dirname -- "$0")/_/husky.sh"`），因为 `.vite-hooks/` 不包含 `_/husky.sh`。只有独立的 POSIX `sh` 钩子（例如 Husky v9 钩子，包括 `commit-msg`）可以直接原样复制并透传 `$1` 等 Git 参数。在切换验证完成前请保留 `.husky/` 作为回退。
3. 从 `package.json` 中移除 `husky`，并将 `"prepare"` 更新为 `"vp config"`（切勿在 `prepare` 中加入 `--replace-husky`）。运行 `--replace-husky` 之前必须先从 `package.json` 中移除 `husky`。
4. 运行 `vp hooks enable --replace-husky` 将 `core.hooksPath` 切换到 `.vite-hooks/_`。请注意，当触发了链接 worktree 等安全保护时，`--replace-husky` 会跳过切换（但退出码仍为 `0`）；如果跳过，请先恢复 `package.json` 中的 `husky` 和 `"prepare"`，或先解决报告的保护项后再重试。
5. 确认 `vp hooks status` 报告 `.vite-hooks/_`，然后在不创建测试提交的情况下使用 `vp staged` 和 `git hook run pre-commit`（如适用还可使用 `git hook run commit-msg -- <file>`）测试钩子。
6. 仅在 `vp hooks status` 报告 `.vite-hooks/_` 且 `git hook run pre-commit`（以及其他已迁移钩子）成功之后，再删除 `.husky/`、旧的 lint-staged 配置文件（`.lintstagedrc*`、`lint-staged.config.*` 或 `package.json#lint-staged`）、`lint-staged` 依赖以及此前为旧钩子保留的独立工具与配置（如 `oxlint`、`oxfmt`、`eslint` 或 `prettier`）。

如需在此克隆中再次关闭钩子，可使用 `vp hooks disable`。关于完整的 Vite+ 钩子设置，详见[提交钩子指南](/guide/commit-hooks)。

## 示例

```bash
# 迁移当前项目
vp migrate

# 迁移指定目录
vp migrate my-app

# 无提示运行
vp migrate --no-interactive

# 在迁移过程中写入代理与编辑器设置
vp migrate --agent claude --editor zed
```
