// 用 Codex CLI 补齐本项目的插画：调用 .agents/skills/codex-artgen（通用的批量生图技能），参数按本项目的尺寸约定填好。
// 用法：`npx tsx scripts/artgen/codex-gen.ts [其他 codex-artgen 参数，如 --jobs=4 --batch=6 --limit=10]`
// 已有 webp 的条目会跳过；Codex 额度用尽时以退出码 3 结束，并打印重置时间。
// `--replace`：只重画 provenance.json 里登记为 Workers AI 的图（用 Codex 版本替换）。
// `--manifest scripts/artgen/ui-assets.json`：改画界面素材（图标、标记物、卡背、立牌），交给 ui-gen.ts，见 docs/ART.md。
// `--manifest scripts/artgen/board-assets.json`：版图重绘素材（方案 B：整块版图的连续风景候选 + 小名牌，带去文字框的原版底图和地形布局示意图两张参考图），交给 board-gen.ts，见 docs/BOARD-REDRAW.md。
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { loadProv, mark } from './provenance';
import { runUi } from './ui-gen';
import { runBoard } from './board-gen';

const args = process.argv.slice(2);
const mi = args.findIndex((a) => a === '--manifest' || a.startsWith('--manifest='));
if (mi >= 0) {
  // 清单里有 boards（版图重绘）就交给 board-gen，否则是界面素材
  const file = args[mi].includes('=') ? args[mi].split('=')[1] : args[mi + 1];
  const isBoard = !!(JSON.parse(readFileSync(file, 'utf8')) as { boards?: unknown }).boards;
  process.exit(isBoard ? runBoard(args) : runUi(args));
}
const replace = args.includes('--replace');
const extra = args.filter((a) => a !== '--replace');
const t0 = Date.now();
// --only <kind> 时只替换这一类
const oi = args.findIndex((a) => a === '--only' || a.startsWith('--only='));
const only = oi < 0 ? null : args[oi].includes('=') ? args[oi].split('=')[1] : args[oi + 1];
const keys = replace ? Object.entries(loadProv()).filter(([k, v]) => v.by === 'workers-ai' && !k.startsWith('board/') && (!only || k.startsWith(only + '/'))).map(([k]) => k) : [];
if (replace) {
  console.log(`用 Codex 重画 ${keys.length} 张 Workers AI 插画`);
  if (!keys.length) process.exit(0);
  extra.push('--force', '--ids', keys.map((k) => k.split('/')[1]).join(','));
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
// 重画成功的图改登记为 codex（provenance.ts 只补登没记录的图，不会改已有记录）
for (const k of keys) {
  const f = `public/art/${k}.webp`;
  if (existsSync(f) && statSync(f).mtimeMs > t0) mark(k, 'codex');
}
process.exit(r.status ?? 1);
