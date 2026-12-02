import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { cloudflare } from '@cloudflare/vite-plugin';

// TALISMAN_LOCAL=1：本地部署模式（src/local/server.ts），只构建前端，不需要 wrangler / Cloudflare
const local = !!process.env.TALISMAN_LOCAL;

export default defineConfig({
  plugins: [preact(), ...(local ? [] : [cloudflare({ configPath: process.env.WRANGLER_CONFIG || './wrangler.jsonc' })])],
  build: { target: 'es2022', chunkSizeWarningLimit: 600, ...(local ? { outDir: 'dist/local', emptyOutDir: true } : {}) },
});
