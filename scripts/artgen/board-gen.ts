// 版图重绘素材的 Codex 生图：读 board-assets.json（由 board-manifest.ts 生成，方案 B），按类别分别调用 codex-artgen 技能，再后处理。
// 一般经 codex-gen.ts 调用：`npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/board-assets.json [--board woodland] [--only scene|frame] [--ids a,b] [--limit N] [--force] [--dry-run]`
// 流程：
//   1. 补齐参考图（board-ref.ts → art-src/board-ref/<版图>/scene-masked.png + scene-layout.png），风景候选带这两张参考图生成（codex exec -i）。
//   2. 每个类别（scene / frame）单独跑一次 codex-artgen，原图 PNG 暂存到 art-src/board-redraw/<版图>/<id>.png；
//      最终 webp（public/art/board-redraw/<版图>/<id>.webp）已存在的条目跳过，除非 --force。风景一张图一个 Codex 会话（--batch 1），各自带参考图。
//   3. 后处理（python3 + Pillow）：
//      scene 风景：按 boards.<版图>.canvas 把经典底图那一块（canvas.x / y 起、w × h）从生成图里按比例裁回来，缩放成经典底图的尺寸（如 1550 × 1365），
//            这样 BoardMap 用和经典底图一样的 transform / crop 摆上去，格子坐标天然对齐；
//      trim  名牌：用 ui-gen 的抠底脚本去掉白底、按内容裁边。
//      只处理原图比 webp 新的条目，可以重复跑。
//   4. 登记来源（provenance.json 记为 board-redraw/<版图>/<id>：codex），刷新 src/client/art-manifest.ts 的 ART_BOARD。
// Codex 额度用尽时（codex-artgen 退出码 3）停止后续类别，已画好的照常后处理，退出码 3；重置后用同一条命令重跑即可续画。
// --post-only：不调 Codex，只把 art-src/board-redraw 里已有的原图重新后处理。
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadProv, saveProv } from './provenance';
import { POST_PY } from './ui-gen';
import { cropRefs } from './board-ref';
import type { BoardItem, BoardManifest } from './board-manifest';

export const STAGE = 'art-src/board-redraw';
export const OUT = 'public/art/board-redraw';
const SKILL = '.agents/skills/codex-artgen/scripts/codex-artgen.mjs';

/** 参数里取一个值（支持 --k v 和 --k=v） */
function take(args: string[], k: string): string | null {
  const i = args.findIndex((a) => a === `--${k}` || a.startsWith(`--${k}=`));
  if (i < 0) return null;
  const a = args[i];
  const v = a.includes('=') ? a.slice(a.indexOf('=') + 1) : args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : 'true';
  args.splice(i, a.includes('=') || v === 'true' ? 1 : 2);
  return v;
}

/** 风景的后处理：生成图按画布比例裁出经典底图那一块 → 缩放到经典底图尺寸 → webp */
const SCENE_PY = String.raw`
import sys
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
cw, ch, cx, cy, W, H, q = map(int, sys.argv[3:10])
im = Image.open(src).convert('RGB')
gw, gh = im.size
box = (round(cx / cw * gw), round(cy / ch * gh), round((cx + W) / cw * gw), round((cy + H) / ch * gh))
im = im.crop(box).resize((W, H), Image.LANCZOS)
im.save(dst, 'WEBP', quality=q, method=6)
`;

const stageOf = (it: BoardItem) => `${STAGE}/${it.board}/${it.id}.png`;
const outOf = (it: BoardItem) => `${OUT}/${it.board}/${it.id}.webp`;

/** 把暂存的原图处理成最终 webp；返回处理了几张 */
export function postProcess(m: BoardManifest, pick: (it: BoardItem) => boolean, force = false): number {
  let n = 0;
  const prov = loadProv();
  for (const it of m.items) {
    if (!pick(it)) continue;
    const spec = m.kinds[it.kind];
    const src = stageOf(it), dst = outOf(it);
    if (!spec || !existsSync(src)) continue;
    if (!force && existsSync(dst) && statSync(dst).mtimeMs >= statSync(src).mtimeMs) continue;
    mkdirSync(`${OUT}/${it.board}`, { recursive: true });
    const fit = it.fit ?? spec.fit, width = it.width ?? spec.width;
    try {
      if (fit === 'scene') {
        const b = m.boards[it.board], c = b.canvas;
        execFileSync('python3', ['-I', '-c', SCENE_PY, src, dst, ...[c.w, c.h, c.x, c.y, b.w, b.h, spec.quality].map(String)], { stdio: 'inherit' });
      } else {
        execFileSync('python3', ['-I', '-c', POST_PY, src, dst, String(width), '1', fit, '', '0', String(spec.quality)], { stdio: 'inherit' });
      }
      prov[`board-redraw/${it.board}/${it.id}`] = { by: 'codex', at: new Date().toISOString() };
      n++;
    } catch (e) {
      console.error(`${it.board}/${it.id} 后处理失败：${String(e).slice(0, 160)}`);
    }
  }
  if (n) saveProv(prov);
  return n;
}

export function runBoard(argv: string[]): number {
  const args = [...argv];
  const file = take(args, 'manifest')!;
  const board = take(args, 'board');
  const only = take(args, 'only');
  const idsArg = take(args, 'ids');
  const ids = idsArg ? idsArg.split(',') : null;
  const limitArg = take(args, 'limit');
  let left = limitArg ? Number(limitArg) : Infinity;
  const force = take(args, 'force') !== null;
  const dry = take(args, 'dry-run') !== null;
  const postOnly = take(args, 'post-only') !== null;
  const m = JSON.parse(readFileSync(file, 'utf8')) as BoardManifest;
  const pick = (it: BoardItem) => (!board || it.board === board) && (!only || it.kind === only) && (!ids || ids.includes(it.id));
  const kinds = (Object.keys(m.kinds) as BoardItem['kind'][]).filter((k) => !only || k === only);
  if (only && !kinds.length) { console.error(`清单里没有类别 ${only}（可选：${Object.keys(m.kinds).join(' / ')}）`); return 1; }

  let status = 0;
  if (!postOnly) {
    const nref = cropRefs(m, false, board);
    if (nref) console.log(`补齐参考图：${nref} 块版图 → art-src/board-ref/`);
    for (const kind of kinds) {
      const spec = m.kinds[kind];
      const todo = m.items.filter((it) => it.kind === kind && pick(it) && (force || !existsSync(outOf(it)))).slice(0, left);
      console.log(`\n== ${kind}：${todo.length} 张待画（输出${spec.width ? `宽 ${spec.width}` : '成经典底图尺寸'}${spec.alpha ? '，抠透明底' : ''}${todo.some((it) => it.ref) ? '，带参考图' : ''}）`);
      if (!todo.length) continue;
      left -= todo.length;
      // 给 codex-artgen 的临时清单：kind 换成版图名（原图按版图分目录），画风拼进每条提示词
      const dir = join(tmpdir(), 'codex-artgen-board');
      mkdirSync(dir, { recursive: true });
      const tmp = join(dir, `${kind}.json`);
      writeFileSync(tmp, JSON.stringify({ items: todo.map((it) => ({ id: it.id, kind: it.board, aspect: it.aspect, prompt: `${spec.style} ${it.prompt}`, ...(it.ref ? { ref: it.ref } : {}), ...(it.refNote ? { refNote: it.refNote } : {}) })) }, null, 1));
      // 风景一张一个会话（各带两张参考图、画幅大）；名牌这类小零件可以几张一批
      const r = spawnSync('node', [SKILL, '--manifest', tmp, '--out-dir', STAGE, '--raw-dir', `${STAGE}/_raw`, '--format', 'raw', '--style-mode', 'none',
        '--negative', m.negative, '--jobs', '4', '--batch', kind === 'scene' ? '1' : '4', ...(force ? ['--force'] : []), ...(dry ? ['--dry-run'] : []), ...args], { stdio: 'inherit' });
      status = r.status ?? 1;
      if (status === 3) { console.log('Codex 额度用尽，后面的类别留到额度重置后再画'); break; }
      if (status !== 0) console.error(`${kind} 这一类没跑完（退出码 ${status}），继续下一类`);
      if (left <= 0) break;
    }
  }
  if (dry) return 0;
  const n = postProcess(m, pick, postOnly && force);
  console.log(`后处理 ${n} 张 → ${OUT}/`);
  spawnSync('npx', ['tsx', 'scripts/art-manifest.ts'], { stdio: 'inherit' });
  return status === 3 ? 3 : status && !postOnly ? status : 0;
}
