import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import { execSync } from 'node:child_process';

// TALISMAN_LOCAL=1：本地部署模式（src/local/server.ts），只构建前端，不需要 wrangler / Cloudflare
const local = !!process.env.TALISMAN_LOCAL;
// TALISMAN_BASE=./ + TALISMAN_OUT：静态托管版（scripts/build-share.ts），页面放在子目录里，构建产物的地址用相对路径
const base = process.env.TALISMAN_BASE || '/';

/** 版本号：提交数 + 短哈希，首页页脚显示。不在 git 仓库里构建时为 dev */
const git = (cmd: string) => { try { return execSync(`git ${cmd}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };
const appVersion = { n: git('rev-list --count HEAD') || 'dev', hash: git('rev-parse --short HEAD'), built: new Date().toISOString().slice(0, 10) };

/** Worker 端（引擎 + 服务端）也压缩：未压缩约 1.8 MB，冷启动 / Durable Object 唤醒时要解析整份。构建仍出 sourcemap（index.js.map），查线上调用栈用它对照 */
const minifyWorker: Plugin = {
  name: 'talisman:minify-worker',
  configEnvironment(name) {
    if (name !== 'client') return { build: { minify: true } };
  },
};

export default defineConfig({
  plugins: [preact(), ...(local ? [] : [cloudflare({ configPath: process.env.WRANGLER_CONFIG || './wrangler.jsonc' }), minifyWorker])],
  define: { __APP_VERSION__: JSON.stringify(appVersion) },
  base,
  build: { target: 'es2022', chunkSizeWarningLimit: 800, ...(local ? { outDir: process.env.TALISMAN_OUT || 'dist/local', emptyOutDir: true } : {}) },
});
