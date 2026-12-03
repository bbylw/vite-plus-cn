import { createRequire } from 'node:module';
import { defineConfig } from 'vite-plus';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const require = createRequire(import.meta.url);
const vitePlusPkg = require('vite-plus/package.json') as { version: string };
const vitePlusVersion = vitePlusPkg.version;
const vitePlusMinor = `v${vitePlusVersion.split('.').slice(0, 2).join('.')}`;

// 一个 Vite+ 配置文件同时管理 dev / build / test / lint / fmt / run / staged。
// 所有配置在类型安全的环境中共享同一份默认值。
export default defineConfig({
  plugins: [react(), tailwindcss()],

  define: {
    __VITE_PLUS_VERSION__: JSON.stringify(vitePlusVersion),
    __VITE_PLUS_MINOR__: JSON.stringify(vitePlusMinor),
  },

  // Vitest 配置
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },

  // Oxlint 配置（默认即可，无需独立 .oxlintrc 文件）
  lint: {
    ignorePatterns: ['dist/**'],
  },

  // Oxfmt 配置
  fmt: {
    semi: true,
    singleQuote: true,
  },
});
