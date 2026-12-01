// 用 Codex CLI 补齐本项目的插画：调用 .agents/skills/codex-artgen（通用的批量生图技能），参数按本项目的尺寸约定填好。
// 用法：`npx tsx scripts/artgen/codex-gen.ts [其他 codex-artgen 参数，如 --jobs=4 --batch=6 --limit=10]`
// 已有 webp 的条目会跳过；Codex 额度用尽时以退出码 3 结束，并打印重置时间。
// `--replace`：只重画 provenance.json 里登记为 Workers AI 的图（用 Codex 版本替换）。
import { spawnSync } from 'node:child_process';
import { loadProv } from './provenance';

const args = process.argv.slice(2);
const replace = args.includes('--replace');
const extra = args.filter((a) => a !== '--replace');
if (replace) {
  const ids = Object.entries(loadProv()).filter(([k, v]) => v.by === 'workers-ai' && !k.startsWith('board/')).map(([k]) => k.split('/')[1]);
  console.log(`用 Codex 重画 ${ids.length} 张 Workers AI 插画`);
  extra.push('--force', '--ids', ids.join(','));
}

const r = spawnSync('node', [
  '.agents/skills/codex-artgen/scripts/codex-artgen.mjs',
  '--manifest', 'scripts/artgen/prompts.json',
  '--out-dir', 'public/art', '--raw-dir', 'art-src',
  '--format', 'webp', '--quality', '74',
  '--kind-width', 'characters:512,cards:480', '--kind-thumb', 'characters:160,cards:200',
  '--trim-white', '--jobs', '4', '--batch', '6',
  '--after', 'npx tsx scripts/art-manifest.ts && npx tsx scripts/artgen/provenance.ts',
  ...extra,
], { stdio: 'inherit' });
process.exit(r.status ?? 1);
