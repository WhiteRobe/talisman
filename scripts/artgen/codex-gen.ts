// 用 Codex CLI 补齐本项目的插画：调用 .agents/skills/codex-artgen（通用的批量生图技能），参数按本项目的尺寸约定填好。
// 用法：`npx tsx scripts/artgen/codex-gen.ts [其他 codex-artgen 参数，如 --jobs=4 --batch=6 --limit=10]`
// 已有 webp 的条目会跳过；Codex 额度用尽时以退出码 3 结束，并打印重置时间。
import { spawnSync } from 'node:child_process';

const r = spawnSync('node', [
  '.agents/skills/codex-artgen/scripts/codex-artgen.mjs',
  '--manifest', 'scripts/artgen/prompts.json',
  '--out-dir', 'public/art', '--raw-dir', 'art-src',
  '--format', 'webp', '--quality', '74',
  '--kind-width', 'characters:512,cards:480', '--kind-thumb', 'characters:160,cards:200',
  '--trim-white', '--jobs', '4', '--batch', '6',
  '--after', 'npx tsx scripts/art-manifest.ts',
  ...process.argv.slice(2),
], { stdio: 'inherit' });
process.exit(r.status ?? 1);
