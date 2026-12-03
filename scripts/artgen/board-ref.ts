// 版图重绘的参考图：按 board-assets.json 里每条的 refCrop，从经典底图（public/art/board/<版图>.webp）裁出原版格子，
// 存到 art-src/board-ref/<版图>/<id>.png（art-src 不提交）。生图时 codex-artgen 用 `codex exec -i` 把它附给 Codex。
// 用法：`npx tsx scripts/artgen/board-ref.ts [--force]`；board-gen.ts 生图前也会自动补裁缺的参考图。
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { BOARD_FILE, type BoardManifest } from './board-manifest';

// 裁切、转正，并放大到长边至少 768（原版格子只有 200 像素左右，太小 Codex 看不清地标）
const CROP_PY = String.raw`
import sys
from PIL import Image
src, dst, x0, y0, x1, y1, rot = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:8])
im = Image.open(src).convert('RGB').crop((x0, y0, x1, y1))
if rot:
    im = im.rotate(-rot, expand=True)
s = max(1, 768 / max(im.size))
if s > 1:
    im = im.resize((round(im.size[0] * s), round(im.size[1] * s)), Image.LANCZOS)
im.save(dst)
`;

/** 裁出缺的参考图，返回新裁了几张 */
export function cropRefs(m: BoardManifest, force = false): number {
  let n = 0;
  for (const it of m.items) {
    if (!it.ref || !it.refCrop) continue;
    if (!force && existsSync(it.ref)) continue;
    const src = m.boards[it.board]?.src;
    if (!src || !existsSync(src)) { console.error(`${it.board} 没有经典底图 ${src}，跳过 ${it.id} 的参考图`); continue; }
    mkdirSync(dirname(it.ref), { recursive: true });
    execFileSync('python3', ['-I', '-c', CROP_PY, src, it.ref, ...it.refCrop.map(String), String(it.refRot ?? 0)]);
    n++;
  }
  return n;
}

if (process.argv[1]?.endsWith('board-ref.ts')) {
  const m = JSON.parse(readFileSync(BOARD_FILE, 'utf8')) as BoardManifest;
  console.log(`参考图：新裁 ${cropRefs(m, process.argv.includes('--force'))} 张 → art-src/board-ref/`);
}
