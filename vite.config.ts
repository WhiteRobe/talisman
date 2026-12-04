import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { cloudflare } from '@cloudflare/vite-plugin';

// TALISMAN_LOCAL=1：本地部署模式（src/local/server.ts），只构建前端，不需要 wrangler / Cloudflare
const local = !!process.env.TALISMAN_LOCAL;

/** Worker 端（引擎 + 服务端）也压缩：未压缩约 1.8 MB，冷启动 / Durable Object 唤醒时要解析整份。构建仍出 sourcemap（index.js.map），查线上调用栈用它对照 */
const minifyWorker: Plugin = {
  name: 'talisman:minify-worker',
  configEnvironment(name) {
    if (name !== 'client') return { build: { minify: true } };
  },
};

export default defineConfig({
  plugins: [preact(), ...(local ? [] : [cloudflare({ configPath: process.env.WRANGLER_CONFIG || './wrangler.jsonc' }), minifyWorker])],
  build: { target: 'es2022', chunkSizeWarningLimit: 800, ...(local ? { outDir: 'dist/local', emptyOutDir: true } : {}) },
});
