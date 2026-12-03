// 版图重绘素材的 Codex 生图：读 board-assets.json（由 board-manifest.ts 生成），按类别分别调用 codex-artgen 技能，再裁切 / 缩放。
// 一般经 codex-gen.ts 调用：`npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/board-assets.json [--board woodland] [--only cells] [--ids a,b] [--limit N] [--force] [--dry-run]`
// 流程：
//   1. 补裁参考图（board-ref.ts → art-src/board-ref/<版图>/<id>.png），格子插画带参考图生成（codex exec -i）。
//   2. 每个类别（cells / ground / frame）单独跑一次 codex-artgen，原图 PNG 暂存到 art-src/board-redraw/<版图>/<id>.png；
//      最终 webp（public/art/board-redraw/<版图>/<id>.webp）已存在的条目跳过，除非 --force。
//   3. 后处理（python3 + Pillow）：
//      cell  格子插画：裁掉纯色边，居中裁成格子主矩形的宽高比（ratio），缩放到类别宽度；
//      plain 底纹：裁边后缩放；
//      square / trim 框饰（角花 / 名牌）：用 ui-gen 的抠底脚本去掉白底、按内容裁边（角花补成正方形）；
//      strip 边框饰条：抠底后取中段，左右镜像拼接成可无缝平铺的 8:1 横条（BoardArt 沿格子边平铺）。
//      只处理原图比 webp 新的条目，可以重复跑。
//   4. 登记来源（provenance.json 记为 board-redraw/<版图>/<id>：codex），刷新 src/client/art-manifest.ts 的 ART_BOARD。
// Codex 额度用尽时（codex-artgen 退出码 3）停止后续类别，已画好的照常后处理，退出码 3；重置后用同一条命令重跑即可续画。
// --post-only：不调 Codex，只把 art-src/board-redraw 里已有的原图重新后处理。
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadProv, saveProv } from './provenance';
import { POST_PY } from './ui-gen';
import { cropRefs } from './board-ref';
import type { BoardItem, BoardManifest } from './board-manifest';
import { STRIP_RATIO } from '../../src/client/game/board-art';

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

/** 不透明素材的后处理：裁纯色边 → 按 fit 裁切 → 缩放 → webp */
const BOARD_PY = String.raw`
import sys
from PIL import Image, ImageChops
src, dst, fit, width, ratio, q = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), float(sys.argv[5]), int(sys.argv[6])
im = Image.open(src)
alpha = im.mode == 'RGBA' and fit == 'strip'
im = im.convert('RGBA' if alpha else 'RGB')
W, H = im.size
if not alpha:
    rgb = im.convert('RGB')
    bg = Image.new('RGB', rgb.size, rgb.getpixel((0, 0)))
    bb = ImageChops.difference(rgb, bg).convert('L').point(lambda v: 255 if v > 24 else 0).getbbox()
    if bb and (bb[2] - bb[0]) * (bb[3] - bb[1]) > W * H * 0.5:
        im = im.crop(bb)
w, h = im.size
if fit == 'cell' and ratio > 0:
    # 居中裁成格子的宽高比
    if w / h > ratio:
        nw = round(h * ratio); im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = round(w / ratio); im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
elif fit == 'strip':
    # 取中间一段（宽 = 高 × ratio/2），与它的左右镜像拼起来，首尾相接处自然无缝
    seg = min(w, round(h * ratio / 2))
    x0 = (w - seg) // 2
    half = im.crop((x0, 0, x0 + seg, h))
    full = Image.new(im.mode, (seg * 2, h))
    full.paste(half, (0, 0))
    full.paste(half.transpose(Image.FLIP_LEFT_RIGHT), (seg, 0))
    im = full
w, h = im.size
im = im.resize((width, round(h * width / w)), Image.LANCZOS)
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
      if (fit === 'square' || fit === 'trim') {
        execFileSync('python3', ['-I', '-c', POST_PY, src, dst, String(width), '1', fit, '', '0', String(spec.quality)], { stdio: 'inherit' });
      } else if (fit === 'strip') {
        // 先抠底（存成无损中间图），再拼成可平铺的横条
        const tmp = join(tmpdir(), `board-strip-${it.board}-${it.id}.png`);
        execFileSync('python3', ['-I', '-c', POST_PY.replace("img.save(path, 'WEBP', quality=q, method=6)", "img.save(path, 'PNG')"), src, tmp, '2048', '1', 'trim', '', '0', '100'], { stdio: 'inherit' });
        execFileSync('python3', ['-I', '-c', BOARD_PY, tmp, dst, 'strip', String(width), String(STRIP_RATIO), String(spec.quality)], { stdio: 'inherit' });
        rmSync(tmp, { force: true });
      } else {
        execFileSync('python3', ['-I', '-c', BOARD_PY, src, dst, fit, String(width), String(it.ratio ?? 0), String(spec.quality)], { stdio: 'inherit' });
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
    const nref = cropRefs(m);
    if (nref) console.log(`补裁参考图 ${nref} 张 → art-src/board-ref/`);
    for (const kind of kinds) {
      const spec = m.kinds[kind];
      const todo = m.items.filter((it) => it.kind === kind && pick(it) && (force || !existsSync(outOf(it)))).slice(0, left);
      console.log(`\n== ${kind}：${todo.length} 张待画（输出宽 ${spec.width}${spec.alpha ? '，抠透明底' : ''}${todo.some((it) => it.ref) ? '，带参考图' : ''}）`);
      if (!todo.length) continue;
      left -= todo.length;
      // 给 codex-artgen 的临时清单：kind 换成版图名（原图按版图分目录），画风拼进每条提示词
      const dir = join(tmpdir(), 'codex-artgen-board');
      mkdirSync(dir, { recursive: true });
      const tmp = join(dir, `${kind}.json`);
      writeFileSync(tmp, JSON.stringify({ items: todo.map((it) => ({ id: it.id, kind: it.board, aspect: it.aspect, prompt: `${spec.style} ${it.prompt}`, ...(it.ref ? { ref: it.ref } : {}) })) }, null, 1));
      // 带参考图的批次小一点，每张图都要对上自己的附件
      const r = spawnSync('node', [SKILL, '--manifest', tmp, '--out-dir', STAGE, '--raw-dir', `${STAGE}/_raw`, '--format', 'raw', '--style-mode', 'none',
        '--negative', m.negative, '--jobs', '4', '--batch', kind === 'cells' ? '3' : '4', ...(force ? ['--force'] : []), ...(dry ? ['--dry-run'] : []), ...args], { stdio: 'inherit' });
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
