# 开发服务器

`vp dev` 启动 Vite 开发服务器。

## 概述

`vp dev` 通过 Vite+ 运行标准的 Vite 开发服务器，因此你在使用与工具链其余部分相同的 CLI 入口的同时，仍能保留常规的 Vite 开发体验。有关使用与配置开发服务器的更多信息，请参阅 [Vite 指南](https://vite.dev/guide/)。

> [!NOTE]
> `vp dev` 始终启动 Vite。要运行包的 `dev` 脚本或任务，请使用 [`vpr dev`](/guide/run#内置命令与脚本)。
>
> Astro、Nuxt 和 VitePress 拥有各自的开发服务器。如果选中的包没有 `dev` 脚本或任务，`vp dev` 可能会建议一个框架命令（例如 `vp exec astro dev`）。该建议不会改变实际启动的服务器。

## 用法

```bash
vp dev
```

## 配置

在 `vite.config.ts` 中使用标准的 Vite 配置。完整的配置参考请参阅 [Vite 配置文档](https://vite.dev/config/)。

它可用于：

- [插件](https://vite.dev/guide/using-plugins)
- [别名](https://vite.dev/config/shared-options#resolve-alias)
- [`server`](https://vite.dev/config/server-options)
- [环境模式](https://vite.dev/guide/env-and-mode)
