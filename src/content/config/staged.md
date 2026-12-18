# staged 配置

`vp staged` 仅从 `vite.config.ts` 的 `staged` 配置块读取暂存文件规则，会忽略独立的 `.lintstagedrc*` 和 `lint-staged.config.*` 文件。请参阅[提交钩子指南](/guide/commit-hooks)。

在 monorepo 中，`vp staged` 会从当前目录向上查找到工作区根目录，使用最近的定义了 `staged` 的 `vite.config.ts`，并在该配置所在目录（或指定的 `--cwd` 目录）中运行任务。因此，没有自身 `staged` 配置块的包会沿用根目录的规则，与提交钩子的行为一致。

请直接声明规则，或从配置函数中返回它们。配置函数和任务函数都可以是异步的。Vite 插件钩子无法添加或覆盖任务；如果只有插件提供了规则，`vp staged` 会报告缺少 `staged` 配置块并以退出码 `1` 退出。

## 示例

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  staged: {
    '*': 'vp check --fix',
  },
});
```

可以使用按扩展名匹配的 glob 和命令数组，针对不同文件类型运行不同工具（`vp fmt` 默认直接原地写入格式化结果，因此无需 `--write` 标志）：

```ts [vite.config.ts]
import { defineConfig } from 'vite-plus';

export default defineConfig({
  staged: {
    '*.{ts,js}': ['vp lint --fix', 'vp fmt'],
    '*.{json,md}': 'vp fmt',
  },
});
```
