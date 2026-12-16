# 创建项目

`vp create` 以交互方式搭建新的 Vite+ 项目、monorepo，以及现有工作区中的应用。

## 概览

`create` 命令是使用 Vite+ 的最快起步方式。它有以下几种用法：

- 开启一个新的 Vite+ monorepo
- 创建一个新的独立应用或库
- 在现有项目内新增一个应用或库

该命令支持内置模板、社区模板，以及来自 GitHub 和 GitLab 的远程模板。

## 用法

```bash
vp create
vp create <template>
vp create <template> -- <template-options>
```

在现有 monorepo 之外，在包名提示处输入 `.` 即可在当前目录中创建项目。不输入直接按回车则会以建议的名称创建子目录。

对于内置模板和随附的 `@org` 模板，输入 `.` 的效果与传入 `--directory .` 相同。如果当前文件夹名是有效的 npm 包名，CLI 会直接使用它；否则会自动生成一个名称。

### 不安装全局 CLI

如果你还没有安装[全局 `vp`](/guide/global-cli)，Vite+ 提供了 `create-vite-plus` 包，可通过你的包管理器运行 `vp create`。

**pnpm**

```bash
pnpm create vite-plus
```

**npm**

```bash
npm create vite-plus@latest
```

**Yarn**

```bash
yarn create vite-plus
```

**Bun**

```bash
bun create vite-plus
```

新项目会使用执行该命令的包管理器，除非你传入 `--package-manager`，或者在现有工作区内创建它。参数会原样转发给 `vp create`，因此第一个参数是模板，而不是目标目录：

```bash
pnpm create vite-plus vite:application --directory my-app
```

如果你使用 npm，传给 `vp create` 的选项前需要加 `--`，例如 `npm create vite-plus@latest -- vite:application --directory my-app`。

创建项目后，通过你的包管理器运行 `vp`，例如 `pnpm exec vp run`。

## 内置模板

Vite+ 附带以下内置模板：

- `vite:monorepo` 创建新的 monorepo
- `vite:application` 使用 `create-vite` 创建新的应用，提供 React、Vue、Svelte 等框架模板
- `vite:library` 创建一个使用 [`vp pack`](/guide/pack) 构建的 TypeScript 包，不包含 UI 框架配置
- `vite:generator` 创建新的代码生成器（仅限 monorepo，参见[代码生成器](#代码生成器)）

## 模板来源

`vp create` 并不局限于内置模板。

- 使用简写模板，如 `vite`、`@tanstack/start`、`svelte`、`next-app`、`nuxt`、`react-router` 和 `vue`
- 使用完整包名，如 `create-vite` 或 `create-next-app`
- 使用在 [`create.templates`](#代码生成器) 中声明的本地 monorepo 模板（例如内部的组件或服务生成器）
- 使用来自 GitHub（`github:user/repo`）或 GitLab（`gitlab:group/repo`）的远程模板

GitLab 模板必须来自 `gitlab.com` 上的公开仓库。

运行 `vp create --list` 查看内置模板以及 Vite+ 识别的常用简写模板。

第三方模板运行后，`vp create` 会将生成的项目迁移到 Vite+。当独立项目已依赖 `vite-plus` 时，`vp create` 会跳过此迁移，保留模板的工具链选择。

> [!TIP]
> **不使用 SvelteKit 的 Svelte**
>
> `svelte` 简写会运行 `sv create`，创建的是 SvelteKit 项目。如需不带 SvelteKit 的纯 Svelte 项目，请运行 `vp create vite -- --template svelte-ts`。

> **没有合适模板时**
> 如果 `vp create` 没有提供合适的模板，请使用框架或工具自带的初始化器创建项目，然后按照 [`vp migrate` 指南](/guide/migrate)将生成的项目迁移到 Vite+。

## 选项

- `--directory <dir>` 将生成的项目写入指定的目标目录。只有内置模板和随附的 `@org` 模板支持该选项。与 `--transition` 一起使用时，它指定要更新的现有包目录（相对于当前目录）。
- `--keep-existing` 在已有文件的目录中搭建项目，且不覆盖任何现有文件。参见[已有目录](#已有目录)。
- `--agent <name>` 在搭建过程中创建代理指令文件
- `--no-agent` 跳过代理指令设置
- `--editor <name>` 写入编辑器配置文件
- `--no-editor` 跳过编辑器配置设置
- `--git` 初始化 git 仓库
- `--no-git` 跳过 git 仓库初始化
- `--package-manager <name>` 使用指定的包管理器（`pnpm`、`npm`、`yarn` 或 `bun`）
- `--approve-builds` 无需询问即可批准并运行需审批的依赖构建脚本
- `--no-interactive` 无提示运行
- `--verbose` 显示详细的搭建输出
- `--list` 打印可用的内置模板与常用模板
- `--hooks` 启用提交钩子设置（分发器 + `.vite-hooks` + `staged` 配置）
- `--no-hooks` 跳过钩子设置
- `--transition` 将工作区中或 `node_modules` 中的 Bingo 生成器重新应用到现有项目。参见[重新应用生成器](#重新应用生成器)。
- `--allow-dirty` 允许 `--transition` 在存在未提交改动时运行

> [!NOTE]
> 在现有 monorepo 中添加包时，`--git` 和 `--no-git` 不可用。

创建完成后，可用 `vp hooks status`、`vp hooks disable` 和 `vp hooks enable` 管理该分发器。参见[提交钩子指南](/guide/commit-hooks)。

### 依赖构建脚本

出于安全考虑，pnpm、bun、yarn（Berry）和 npm（v12+）在你批准之前不会运行依赖的构建脚本（`install` / `postinstall`，例如 `better-sqlite3` 这类原生构建）。当模板直接添加了此类依赖时，`vp create` 会在安装后提示它们，而不是让项目停留在半构建状态：

- 交互模式：询问你要批准并构建其中的哪些依赖（默认不选中任何项）。
- 非交互模式：以提示列出它们，并指向 `vp pm approve-builds`。
- `--approve-builds`：自动批准并构建它们，因此非交互运行（CI）也能产出可直接使用的项目。在 pnpm 10 中，请运行 `vp pm approve-builds` 手动选择构建，因为自动逐包批准需要 pnpm 11 或更高版本。

批准结果会按各包管理器期望的方式记录：pnpm 的 `allowBuilds`、bun 的 `trustedDependencies`、npm 的 `allowScripts`，或 yarn 的 `dependenciesMeta.<pkg>.built`（记录在工作区根清单中）。npm 11 及更早版本会在安装时运行构建脚本，因此那里没有需要批准的内容。

传递依赖的构建脚本（例如 Vite 引入的 `esbuild`）遵循包管理器的默认行为。当应用加入 pnpm monorepo、且 `vp create` 移除第三方模板独立的 `pnpm-workspace.yaml` 时，它也会提供该文件或应用 `pnpm.onlyBuiltDependencies` 列表中已批准的待处理构建。

### 已有目录

`vp create` 会拒绝包含除 `.git` 以外任何文件的目标目录。对于现有 monorepo 之外的内置模板和随附 `@org` 模板，操作系统文件（如 `.DS_Store`、`Thumbs.db` 和 `desktop.ini`）不计入其中。如需向已有仓库添加 Vite+ 项目（例如需要前端构建的 Python 项目），请传入 `--keep-existing`，或在交互提示中选择 **Keep existing files and continue**：

```bash
vp create vite:application --directory . --keep-existing
```

`vp create` 会在临时目录中生成并配置模板，然后将结果复制到目标目录：

- 现有文件保持不变。如果模板在相同路径下有同名文件，`vp create` 会保留你的文件并列出被跳过的模板文件。
- 编辑器配置遵循相同规则：现有的 `.vscode/settings.json` 会保留其内容和忽略规则，`vp create` 仅添加缺失的编辑器文件。即使 `.gitignore` 排除了 `.vscode/`，Git 仍可追踪 `vp create` 新增的 VS Code 文件。
- `.gitignore` 是例外：`vp create` 会追加你现有 `.gitignore` 中尚未包含的模板规则。如果某个路径已存在，则会跳过对应的取反规则（例如 `!.vscode/settings.json`），使原本被忽略的文件继续保持忽略。
- `vp fmt` 仅对 `vp create` 新增的文件运行。
- 在现有 Git 仓库内，`vp create` 不会初始化新仓库。当你选择 Git 设置时，它仍会添加针对 `node_modules` 和 `.env` 文件的默认忽略规则。非交互式运行仅在传入 `--hooks` 时才会配置提交前钩子，因为 Vite+ 钩子会接管 `.git/hooks` 中的钩子。未启用钩子设置时，`"prepare": "vp config"` 等生命周期脚本在依赖安装期间不会修改钩子。

已包含 `package.json`、锁文件或 `pnpm-workspace.yaml` 的目录属于现有 JavaScript 项目：请在那里改用 [`vp migrate`](/guide/migrate)。`--keep-existing` 支持现有 monorepo 之外的内置模板和随附 `@org` 模板，但不支持根包或工作区包依赖 ESLint、Prettier 或 tsup 的模板。

## 模板选项

将 `vp create` 的选项放在 `--` 之前，所选模板的选项放在 `--` 之后。例如，`--template` 属于 `create-vite`，而不是 `vp create`。省略分隔符会产生 `unexpected argument '--template'` 错误。

```bash
vp create vite -- --template react-ts
```

使用 `npm create` 时，第一个 `--` 用于向 `vp create` 传参，第二个 `--` 用于向 `create-vite` 传递 `--template react-ts`：

```bash
npm create vite-plus@latest -- vite -- --template react-ts
```

## 示例

```bash
# 交互模式
vp create

# 创建 Vite+ monorepo、应用、库或生成器
vp create vite:monorepo
vp create vite:application
vp create vite:library
vp create vite:generator

# 使用简写社区模板
vp create vite
vp create @tanstack/start
vp create svelte

# 使用完整包名
vp create create-vite
vp create create-next-app

# 使用远程模板
vp create github:user/repo
vp create https://github.com/user/template-repo
vp create gitlab:group/repo
vp create https://gitlab.com/group/subgroup/repo
```

## 代码生成器

monorepo 往往需要搭建自己的构建单元：一个 UI 组件、一个服务，或一个遵循团队约定的内部包。Vite+ 通过由 [Bingo](https://www.create.bingo/) 模板驱动的生成器包来支持这一点。

### 搭建生成器

在 Vite+ monorepo 内运行：

```bash
vp create vite:generator
```

这需要一个 monorepo 工作区。如果还没有，请先用 `vp create vite:monorepo` 创建。

搭建出的生成器包包含：

- `src/template.ts` 使用 `bingo` 的 `createTemplate` 定义模板：一个用 [Zod](https://zod.dev/) 构建的选项 schema，以及返回要生成文件的函数
- `bin/index.ts` 是 CLI 入口：交互式运行时调用 Bingo 的 `runTemplateCli`，在 `vp create --no-interactive` 和 `--transition` 下则调用 Bingo 的 `runTemplate` API

如果该 monorepo 在父级目录中有名为 `generators` 或 `tools` 的目录，新包默认会放在那里。

### 注册

本地生成器在 monorepo 的 `vite.config.ts` 中的 [`create.templates`](/config/create) 里声明。这是唯一事实来源：只有已注册的模板才会出现在 `vp create` 选择器中。

`vp create vite:generator` 会为你注册该生成器，在根 `vite.config.ts` 的 `create.templates` 中添加一个条目。

例如，在 `generators/my-generator` 中创建名为 `my-generator` 的生成器，注册结果如下：

```ts
import { defineConfig } from 'vite-plus';

export default defineConfig({
  create: {
    templates: [
      {
        name: 'my-generator',
        description: 'A starter for creating a Vite+ code generator.',
        template: './generators/my-generator',
      },
    ],
  },
});
```

重复运行是幂等的（不会产生重复条目），并且会保留已有的 `create.defaultTemplate`。你也可以手动添加条目，例如注册一个并非通过这种方式搭建的模板。`template` 的值是生成器的工作区包名，或指向它的相对 `./path`。

### 运行生成器

在 monorepo 内运行 `vp create` 并从模板列表中选择该生成器，或直接传入它的条目 `name`：

```bash
# 交互模式会在内置模板旁列出已注册的本地模板
vp create

# 按名称运行已注册的模板
vp create component

# 在 -- 之后向生成器传选项
vp create component -- --name @your-org/button
```

当生成器依赖 `bingo` 时，`vp create` 会自动追加 `--skip-requests`，以跳过 Bingo 的外发网络请求（例如 GitHub API 调用）。交互式运行还会自动附加 `--mode setup`，因为 Bingo 的 CLI 在包含 `.git` 的目录中默认会进入 transition 模式。`vp create` 拒绝在 `--` 之后传入 `--mode transition`：要更新现有项目，请使用 [`--transition`](#重新应用生成器)。

生成器运行后，创建的包会经过常规的 monorepo 集成：工作区注册、依赖安装和格式化。

### 自定义生成器

编辑 `src/template.ts`，定义选项与要生成的文件：

```ts
import { createTemplate } from 'bingo';
import { z } from 'zod';

const packageJsonSchema = z.looseObject({ name: z.string().optional() });

// Bingo 会将文件读取为字符串，或包含其内容和选项的元组。
function readPackageJson(file: unknown) {
  const contents: unknown = Array.isArray(file) ? file[0] : file;
  if (typeof contents !== 'string') {
    return undefined;
  }
  try {
    const result = packageJsonSchema.safeParse(JSON.parse(contents));
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
}

export default createTemplate({
  options: {
    name: z.string().describe('Package name'),
    packageJson: packageJsonSchema.optional().describe('Existing package.json'),
  },
  prepare({ files }) {
    const packageJson = readPackageJson(files?.['package.json']);
    return { name: packageJson?.name, packageJson };
  },
  async produce({ options }) {
    return {
      files: {
        'package.json': JSON.stringify(
          { name: options.name, version: '0.0.0', ...options.packageJson, type: 'module' },
          null,
          2,
        ),
        'tsconfig.json': JSON.stringify({ compilerOptions: { strict: true } }, null, 2),
      },
    };
  },
  async setup({ options }) {
    return {
      files: {
        src: {
          'index.ts': `export const name = '${options.name}';\n`,
        },
      },
    };
  },
});
```

- `options` 使用 Zod schema 定义生成器的提示与标志。Bingo 不会对没有默认值的可选选项（如 `packageJson`）进行交互提示。
- `produce()` 返回模板所拥有的[文件](https://www.create.bingo/build/concepts/creations#files)，以及可选的生成后[脚本](https://www.create.bingo/build/concepts/creations#scripts)和向用户打印的[建议](https://www.create.bingo/build/concepts/creations#suggestions)。每次运行都会写入这些文件。
- [`setup()`](https://www.create.bingo/build/apis/create-template#setup) 返回新项目的起始文件（例如源文件）。只有新建项目会获得这些文件。
- [`prepare()`](https://www.create.bingo/build/apis/create-template#prepare) 为 `--transition` 从现有项目中推断选项值。这里它读取 `package.json`，以便 `produce()` 保留项目自身字段并仅设置 `type`。对于模板和项目都会修改的任何文件，都可使用相同模式。`bin/index.ts` 仅会为 `prepare()` 读取 `EXISTING_FILES` 中的文件，因此请把 `prepare()` 读取的每个文件都加入该列表。

参见 [Bingo 文档](https://www.create.bingo/) 了解完整的模板 API。

### 重新应用生成器

修改生成器后，可以使用 `--transition` 将其重新应用到使用它的项目上。生成器会以 Bingo 的[过渡模式（transition mode）](https://www.create.bingo/execution/#transition-mode)针对现有文件运行：

```bash
# 将已注册的生成器重新应用到当前目录的包
vp create component --transition

# 重新应用到其他包
vp create component --transition --directory packages/button

# 从根目录重新应用到工作区根包
vp create component --transition --directory .

# 通过路径而非 create.templates 中的名称运行生成器
vp create ./tools/component --transition

# 重新应用项目从 npm 安装的生成器
vp create @your-org/generator --transition
```

`vp create` 按以下顺序查找模板名称：

1. `create.templates` 中的条目。
2. 工作区包。
3. `node_modules` 中的包，从目标包和当前目录向上查找到工作区根目录。`vp create` 会先尝试原名称，再尝试带 `create-` 前缀的形式。

已安装的生成器按锁文件中的版本运行。要推广新版本模板，先更新该依赖，再重新应用生成器。

`vp create` 按以下规则选择要更新的包：

- `--directory` 指定相对于当前目录的现有包目录。
- 未传入 `--directory` 时，使用包含当前目录的包。
- 在 monorepo 根目录中，交互模式会询问要更新哪个包；非交互模式要求传入 `--directory`。传入 `--directory .` 可更新根包。仅包含设置（如 `allowBuilds`）的 `pnpm-workspace.yaml` 不构成 monorepo。
- 目标不能是生成器包本身。
- 目标必须位于工作区的 git 仓库内。子模块、嵌套仓库或符号链接背后的目录不能作为目标。

`--transition` 使用 git 来审查和恢复改动，因此项目必须位于 git 仓库中且没有未提交改动。随后 `vp create` 会：

1. 在目标包目录中以 `--mode transition` 运行生成器。
2. 格式化变更的文件。
3. 列出变更的文件以及新增、修改、删除的文件数量，并在目标包外部有文件改动时发出警告。此时生成器已经写入了文件。交互模式下，`vp create` 会询问是否保留改动、查看 diff 或恢复先前文件。diff 会在 git 配置的分页器（如 `core.pager` 或 `GIT_PAGER`）中打开，退出分页器后返回提示；取消提示则会恢复先前文件。使用 `--no-interactive` 时会直接保留改动而不提示。
4. 若 `package.json` 发生变更，则安装依赖。目标直接依赖中受门控的构建脚本会获得与[新建项目](#依赖构建脚本)相同的提示和引导，`--approve-builds` 会自动批准它们。若安装失败，`vp create` 会保留改动并以退出码 `1` 退出。

当生成器出错退出或因 Ctrl-C 中断时，`vp create` 会恢复先前文件。在交互模式下会先询问，方便你保留部分结果进行排查。如果生成器移动了 HEAD（例如通过 `git update-ref`），同样会执行恢复，且 `vp create` 会打印将 HEAD 移回的 `git reset --soft` 命令。

生成器会覆盖 `produce()` 返回的每个文件，而保留仅由 `setup()` 返回的文件。摘要、diff 和恢复操作都会忽略运行前已被 `.gitignore` 排除的文件（即使生成器修改了 `.gitignore` 也是如此）。生成器运行后，`vp create` 会恢复 git 暂存区状态，因此生成器暂存的文件会保持为未暂存改动。请使用 `git status` 和 `git diff` 审查结果。`vp create` 会打印用于撤销本次过渡的命令：当仓库原本没有未提交改动时为 `git stash --include-untracked`，在 `--allow-dirty` 下则为基于运行前文件的 `git restore` 命令。若生成器未产生任何改动，`vp create` 会报告该包无变更。

未指定模板名时，交互模式会展示一个选择器，列出 `create.templates` 中的 Bingo 生成器以及目标包或根 `package.json` 所依赖的生成器。在 monorepo 根目录中，它会先询问目标包，以便从该包解析已安装的生成器。`prepare()` 无法推断的选项可在 `--` 之后传入。传入 `--allow-dirty` 可在存在未提交改动时运行，`vp create` 会在运行前记录它们，以便恢复选项将其还原。

当项目的 `package.json` 指定的仓库与模板 `about.repository` 相同时，Bingo 的 CLI 会将该项目视为模板的新副本，从而删除除 `.git` 外的所有文件（包括被忽略的文件）、删除本地标签并 amend HEAD。`vp create` 在运行生成器时会通过 git 配置让 `git status` 和 `git commit` 失败，使 Bingo 在删除文件前停止，同时防止生成器提交代码。如果已安装的生成器的 `package.json` 与目标包指定了相同的 `repository`，`vp create` 也会拒绝运行。

#### 更新旧版生成器

在 `--transition` 出现之前搭建的生成器不支持该功能：

- 在 `--no-interactive` 下，它们会因 `Unknown option '--mode'` 而失败。
- 在交互模式下，它们会将 `--mode transition` 传给 Bingo 的 CLI，随后 Bingo 会将 `produce()` 返回的所有文件（包括源文件）覆盖写入项目。

在重新应用旧版生成器之前，请先按以下步骤更新它：

1. 使用 `vp create vite:generator` 搭建一个新的生成器，然后将其 `bin/index.ts` 复制到旧生成器中。
2. 将你在旧 `bin/index.ts` 中添加到 `parseArgs` 的选项复制到新文件的 `templateOptions` 中。
3. 将项目在创建后会修改的文件（例如源文件）从 `produce()` 移到 `setup()`。
4. 添加一个 `prepare()` 函数以从现有文件中推断选项，并将其读取的每个文件添加到 `bin/index.ts` 的 `EXISTING_FILES` 中。

生成器通过 `node` 运行，而 Node.js 仅在 `node_modules` 之外剥离 TypeScript 类型。请将生成器保留在工作区中，或将已发布生成器的 `bin` 入口编译为 JavaScript（例如使用 `vp pack bin/index.ts`）。当已安装的生成器具有 TypeScript `bin` 时，`vp create` 会报错停止，并将其排除在选择器之外。

当已安装的生成器有多个 `bin` 入口且没有与包名同名的入口时，`vp create` 也会停止，因为它无法判断应运行哪一个。请将该依赖更新到支持 `--transition` 的版本。由 `vp create vite:generator` 创建的生成器只有一个 `bin`。

## 组织模板

组织可以通过发布一个 `@org/create` 包（其 `package.json` 带有 `createConfig.templates` 清单），在单个 npm scope 下提供一套精选模板。发布后，`vp create @org` 会在这些模板上打开交互式选择器。

### 从组织中选择

```bash
# 在 @your-org/create 的清单上打开交互式选择器
vp create @your-org

# 直接运行某个清单条目
vp create @your-org:web

# 固定到精确版本或 dist-tag
vp create @your-org@1.2.3
vp create @your-org:web@next

# 把该组织设为仓库的默认值（参见 create.defaultTemplate 配置）
vp create
```

在幕后，`vp create @org` 映射到 `@org/create`（即现有的 npm `create-*` 约定）。如果该包没有 `createConfig.templates` 字段，Vite+ 会回退为正常运行该包——因此对于已经发布 `@org/create` 的组织来说，采用该清单是零风险的。

私有仓库会自动可用：Vite+ 会读取项目根目录与 `~/` 下的 `.npmrc` 文件，遵循 `@your-org:registry=...` scope 映射与 `//host/:_authToken=...` 凭据。

### 编写 `@org/create`

有两种常见布局。请选择与组织的模板数量和发布节奏相匹配的一种。

**打包式（推荐给大多数组织）。** 所有模板都作为 `@org/create` 自身的子目录存在。清单条目使用相对 `./path` 值。一个仓库、一次发布、一套版本策略——这与 `create-vite` 和 `create-next-app` 使用的模式相同。

```
@your-org/create/
├── package.json              # "createConfig": { "templates": [{ "template": "./templates/web" }, ...] }
├── templates/
│   ├── web/
│   │   ├── package.json
│   │   └── src/...
│   └── library/...
└── README.md
```

**仅清单式。** 当组织已经发布独立的 `@org/template-*` 包（或把模板托管在 GitHub 或 GitLab 上）时，`@org/create` 只作为一层轻量索引。

```
@your-org/create/
├── package.json              # "createConfig": { "templates": [{ "template": "@your-org/template-web" }, ...] }
└── README.md
```

这两种布局可以混用——清单可以把大部分条目指向外部包，同时保留少数几个作为打包子目录。

可选地，提供一个 `bin` 脚本，使 `npm create @org`（旧有路径）对非 Vite+ 用户继续可用。`vp create @org` 直接读取清单，从不运行 `bin`。

### 清单 schema

清单位于 `@org/create` 的 `package.json` 中的 `createConfig.templates`：

```json
{
  "name": "@your-org/create",
  "version": "1.0.0",
  "createConfig": {
    "templates": [
      {
        "name": "monorepo",
        "description": "Monorepo",
        "template": "@your-org/template-monorepo",
        "monorepo": true
      },
      {
        "name": "web",
        "description": "Web app template (Vite + React)",
        "template": "@your-org/template-web"
      },
      {
        "name": "demo",
        "description": "Bundled demo template",
        "template": "./templates/demo"
      }
    ]
  }
}
```

每个条目支持：

| 字段          | 是否必填 | 说明                                                                                                                                                                                                |
| ------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`        | 是       | Kebab-case 标识符。`vp create @org:<name>` 用它直接选择。必须在数组内唯一。                                                                                                                         |
| `description` | 是       | 在选择器中显示的单行描述。                                                                                                                                                                          |
| `template`    | 是       | 一个 npm 说明符（`@org/template-foo`，可选带 `@version`）、一个 GitHub 或 GitLab 仓库、一个 `vite:*` 内置模板、一个本地工作区包名，或相对 `@org/create` 根目录解析的相对路径（`./templates/foo`）。 |
| `monorepo`    | 否       | 若为 `true`，将该条目标记为创建 monorepo 的模板。在现有 monorepo 内运行 `vp create` 时从选择器中隐藏，与内置 `vite:monorepo` 的过滤行为一致。                                                       |

无效清单是硬错误，而不是静默回退——发布清单的维护者应当得知出错的字段，例如 `@your-org/create: createConfig.templates[2].template must be a non-empty string`。

### 打包子目录模板

相对 `./...` 路径相对于外层 `@org/create` 包的根目录解析——**而不是**用户的当前工作目录。引用的目录会原样复制到目标项目中（不做模板引擎处理）；唯一的例外是一小组以下划线开头的脚手架文件（`_gitignore`、`_npmrc`、`_yarnrc.yml`）会被重命名为对应的点文件。超出包根目录的路径会被拒绝。

### 在仓库中把组织设为默认

在项目根目录的 `vite.config.ts` 中提交以下内容：

```ts
import { defineConfig } from 'vite-plus';

export default defineConfig({
  create: { defaultTemplate: '@your-org' },
});
```

现在 `vp create`（不带参数）会直接进入 `@your-org` 选择器。详见 [`create.defaultTemplate`](/config/create)。

选择器始终会在末尾追加一个 **Vite+ 内置模板**条目，使 `vite:monorepo` / `vite:application` / `vite:library` / `vite:generator` 仍可从选择器访问——选择它会进入标准的内置流程。对于脚本和 CI，显式说明符（`vp create vite:library`）会绕过配置的默认值。

### 非交互式查看

`vp create @org --no-interactive` 会以表格形式打印清单并以状态码 1 退出：

```
A template name is required when running `vp create @your-org` in non-interactive mode.

Available templates in @your-org/create:

  NAME     DESCRIPTION                          TEMPLATE
  web      Web app template (Vite + React)      @your-org/template-web
  library  TypeScript library template          @your-org/template-library
  demo     Bundled demo template                ./templates/demo

Examples:
  # Scaffold a specific template from the org
  vp create @your-org:web --no-interactive

  # Or use a Vite+ built-in template
  vp create vite:application --no-interactive
```

### 发布清单

1. 如果还没有 `@org/create`（scoped npm 包），先创建它。
2. 在 `package.json` 中添加 `createConfig.templates` 数组。（把模板打包在 `./templates/...` 下，或指向外部包。）
3. （可选）提供一个 `bin` 启动器，以兼容 `npm create @org`。
4. 发布。
5. 验证：`vp create @org --no-interactive` 打印清单表格；`vp create @org` 打开选择器。
6. （可选）在你内部的模板仓库中提交 `create: { defaultTemplate: '@org' }`。
