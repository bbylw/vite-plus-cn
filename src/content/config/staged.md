# staged 配置

`vp staged` 会从 `vite.config.ts` 的 `staged` 配置块读取暂存文件规则。请参阅[提交钩子指南](/guide/commit-hooks)。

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
