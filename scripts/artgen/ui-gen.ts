// 界面素材（图标、标记物、卡背、立牌）的 Codex 生图：读 ui-assets.json，按类别分别调用 codex-artgen 技能，再做抠底 / 裁切 / 缩放。
// 一般经 codex-gen.ts 调用：`npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/ui-assets.json [--only icons] [--ids a,b] [--limit N] [--force] [--dry-run]`
// 流程：
//   1. 每个类别（kinds）单独跑一次 codex-artgen（同一批里画风、画幅一致），原图 PNG 暂存到 art-src/ui/<kind>/<id>.png；
//      最终 webp（public/art/ui/<kind>/<id>.webp）已存在的条目跳过，除非 --force。
//   2. 后处理（python3 + Pillow）：需要透明底的从四边泛洪去掉纯色底、按内容裁边；图标 / 标记补成正方形，立牌补成底边对齐的竖长画布，
//      卡背裁成 5:7；再缩放到该类的宽度，存 webp（和缩略图 .t.webp）。只处理原图比 webp 新的条目，可以重复跑。
//   3. 登记来源（provenance.json 记为 codex），刷新 src/client/art-manifest.ts 的 ART_UI。
// 参考图：类别可以配 ref（路径模板，{id} 换成条目 id，按顺序取第一个存在的文件）和 refNote（参考图说明），条目也可以自带 ref 覆盖。
//   立牌（standees）就是这样自动附上同一角色的卡面原图（art-src/characters/<id>.trim.png），要求“画同一个人物、只改成全身站姿透明底”；
//   人偶立牌（fig_*）在条目里指定对应卡牌插画。条目的 traits（关键特征）拼在提示词后面，防止画偏。
// --force --force-before <ISO 时间>：只重画原图早于这个时间的条目（强制重画被打断后重跑不会重复画）。
// Codex 额度用尽时（codex-artgen 退出码 3）停止后续类别，已画好的照常后处理，退出码 3。
// --post-only：不调 Codex，只把 art-src/ui 里已有的原图重新后处理（调整抠图参数后用）。
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadProv, saveProv } from './provenance';

export interface UiKindSpec {
  aspect: string; width: number; thumb: number; alpha: boolean; fit: 'square' | 'card' | 'standee' | 'tile'; quality: number; style: string;
  /** 参考图路径模板（{id} 换成条目 id），按顺序取第一个存在的文件；条目自带 ref 时以条目为准 */
  ref?: string[];
  /** 参考图说明，{1} 换成附件编号（见 codex-artgen 的 refNote） */
  refNote?: string;
  /** 每个 Codex 会话画几张（带参考图的类别小一点，每张图都要对上自己的附件），默认 6 */
  batch?: number;
}
export interface UiItem { kind: string; id: string; prompt: string; ref?: string | string[]; traits?: string }
export interface UiManifest { negative?: string; kinds: Record<string, UiKindSpec>; items: UiItem[] }

export const STAGE = 'art-src/ui';
export const OUT = 'public/art/ui';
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

/** 条目的参考图：条目的 ref（可以是数组，全部附上），否则类别 ref 模板里第一个存在的文件；都没有时返回 [] */
export function refOf(spec: UiKindSpec, it: UiItem): string[] {
  if (it.ref) return [it.ref].flat();
  const hit = (spec.ref ?? []).map((t) => t.replaceAll('{id}', it.id)).find((f) => existsSync(f));
  return hit ? [hit] : [];
}

/** 给 Codex 的提示词：类别画风 + 条目描述 + 关键特征 */
export const promptOf = (spec: UiKindSpec, it: UiItem) => `${spec.style} ${it.prompt}${it.traits ? ` Key features that must match the reference exactly: ${it.traits}` : ''}`;

/** 后处理脚本：抠底、裁边、补画布、缩放、存 webp（board-gen.ts 的框饰零件也用它抠底） */
export const POST_PY = String.raw`
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageChops
src, dst, width, alpha, fit, tdst, twidth, q = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4] == '1', sys.argv[5], sys.argv[6], int(sys.argv[7]), int(sys.argv[8])
im = Image.open(src).convert('RGBA')
W, H = im.size
if alpha:
    a = im.getchannel('A')
    corners = [a.getpixel(p) for p in [(0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1)]]
    if max(corners) > 16:
        # 不透明底：从四边泛洪，把和边缘相连的近似底色标成洋红再抠掉（内部同色区域不受影响）
        rgb = im.convert('RGB')
        KEY = (255, 0, 254)
        seeds = [(x, y) for x in range(0, W, max(1, W // 16)) for y in (0, H - 1)] + [(x, y) for y in range(0, H, max(1, H // 16)) for x in (0, W - 1)]
        for s in seeds:
            c = rgb.getpixel(s)
            if c != KEY and sum(c) > 600:
                ImageDraw.floodfill(rgb, s, KEY, thresh=48)
        mask = Image.new('L', (W, H), 255)
        px, mp = rgb.load(), mask.load()
        for y in range(H):
            for x in range(W):
                if px[x, y] == KEY:
                    mp[x, y] = 0
        # 被人物围住、没和边缘连通的白底空隙（胳膊和身体之间、斗篷破洞）：纯白连成一大块的也抠掉，零星高光不动
        white = rgb.convert('L').point(lambda v: 255 if v >= 247 else 0)
        wp = white.load()
        rp = rgb.load()
        minarea = W * H * 0.00012
        for y in range(0, H, 3):
            for x in range(0, W, 3):
                if wp[x, y] != 255 or mp[x, y] == 0 or min(rp[x, y]) < 245:
                    continue
                ImageDraw.floodfill(white, (x, y), 128)
                n = white.histogram()[128]
                if n >= minarea:
                    mask.paste(0, mask=white.point(lambda v: 255 if v == 128 else 0))
                ImageDraw.floodfill(white, (x, y), 64)
        # 边缘羽化一点，去掉白边
        mask = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
        im.putalpha(ImageChops.multiply(im.getchannel('A'), mask))
    bb = im.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
    if bb:
        im = im.crop(bb)
elif fit != 'tile':
    # 不透明素材（卡背）：裁掉四周的白边 / 纯色边
    rgb = im.convert('RGB')
    bg = Image.new('RGB', rgb.size, rgb.getpixel((0, 0)))
    bb = ImageChops.difference(rgb, bg).convert('L').point(lambda v: 255 if v > 24 else 0).getbbox()
    if bb and (bb[2] - bb[0]) * (bb[3] - bb[1]) > W * H * 0.5:
        im = im.crop(bb)
w, h = im.size
if fit == 'square':
    s = int(max(w, h) * 1.12)
    c = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    c.paste(im, ((s - w) // 2, (s - h) // 2), im)
    im = c
elif fit == 'standee':
    # 画布高宽比 190:132（与 Standee.tsx 的图片框一致），人物底边对齐、水平居中
    ch = max(h, int(w * 190 / 132)) + 4
    cw = int(ch * 132 / 190)
    c = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
    c.paste(im, ((cw - w) // 2, ch - h - 2), im)
    im = c
elif fit == 'tile':
    # 无缝平铺的材质（桌面）：原样整张用，不裁边、不留白，边缘才能接上
    pass
elif fit == 'card':
    # 居中裁成 5:7
    if w / h > 5 / 7:
        nw = int(h * 5 / 7); im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = int(w * 7 / 5); im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
def save(img, path, wid):
    img = img.resize((wid, round(img.size[1] * wid / img.size[0])), Image.LANCZOS)
    if not alpha:
        img = img.convert('RGB')
    img.save(path, 'WEBP', quality=q, method=6)
save(im, dst, width)
if twidth:
    save(im, tdst, twidth)
`;

/** 把暂存的原图处理成最终 webp；返回处理了几张 */
export function postProcess(m: UiManifest, only?: string | null, ids?: string[] | null, force = false): number {
  let n = 0;
  const prov = loadProv();
  for (const it of m.items) {
    if ((only && it.kind !== only) || (ids && !ids.includes(it.id))) continue;
    const spec = m.kinds[it.kind];
    const src = `${STAGE}/${it.kind}/${it.id}.png`;
    const dst = `${OUT}/${it.kind}/${it.id}.webp`;
    if (!spec || !existsSync(src)) continue;
    if (!force && existsSync(dst) && statSync(dst).mtimeMs >= statSync(src).mtimeMs) continue;
    mkdirSync(`${OUT}/${it.kind}`, { recursive: true });
    try {
      execFileSync('python3', ['-I', '-c', POST_PY, src, dst, String(spec.width), spec.alpha ? '1' : '0', spec.fit, `${OUT}/${it.kind}/${it.id}.t.webp`, String(spec.thumb), String(spec.quality)], { stdio: 'inherit' });
      prov[`ui/${it.kind}/${it.id}`] = { by: 'codex', at: new Date().toISOString() };
      n++;
    } catch (e) {
      console.error(`${it.kind}/${it.id} 后处理失败：${String(e).slice(0, 160)}`);
    }
  }
  if (n) saveProv(prov);
  return n;
}

export function runUi(argv: string[]): number {
  const args = [...argv];
  const file = take(args, 'manifest')!;
  const only = take(args, 'only');
  const idsArg = take(args, 'ids');
  const ids = idsArg ? idsArg.split(',') : null;
  const limitArg = take(args, 'limit');
  let left = limitArg ? Number(limitArg) : Infinity;
  const force = take(args, 'force') !== null;
  const fbArg = take(args, 'force-before');
  const forceBefore = fbArg ? Date.parse(fbArg) : NaN;
  if (fbArg && Number.isNaN(forceBefore)) { console.error(`--force-before 不是合法时间：${fbArg}`); return 1; }
  /** 要不要画：最终 webp 不存在就画；--force 时重画，有 --force-before 时原图比它新的算已经重画过 */
  const needs = (it: UiItem) => {
    if (!existsSync(`${OUT}/${it.kind}/${it.id}.webp`)) return true;
    if (!force) return false;
    const raw = `${STAGE}/${it.kind}/${it.id}.png`;
    return Number.isNaN(forceBefore) || !existsSync(raw) || statSync(raw).mtimeMs < forceBefore;
  };
  const dry = take(args, 'dry-run') !== null;
  const postOnly = take(args, 'post-only') !== null;
  const m = JSON.parse(readFileSync(file, 'utf8')) as UiManifest;
  const kinds = Object.keys(m.kinds).filter((k) => !only || k === only);
  if (only && !kinds.length) { console.error(`清单里没有类别 ${only}（可选：${Object.keys(m.kinds).join(' / ')}）`); return 1; }

  let status = 0;
  if (!postOnly) {
    for (const kind of kinds) {
      const spec = m.kinds[kind];
      const todo = m.items.filter((it) => it.kind === kind && (!ids || ids.includes(it.id)) && needs(it)).slice(0, left);
      console.log(`\n== ${kind}：${todo.length} 张待画（${spec.aspect}，输出宽 ${spec.width}${spec.thumb ? ` + 缩略图 ${spec.thumb}` : ''}${spec.alpha ? '，抠透明底' : ''}）`);
      if (!todo.length) continue;
      left -= todo.length;
      // 给 codex-artgen 的临时清单：画风拼进每条提示词（各类画风不同，不能用全局 --style）
      const dir = join(tmpdir(), 'codex-artgen-ui');
      mkdirSync(dir, { recursive: true });
      const tmp = join(dir, `${kind}.json`);
      const items = todo.map((it) => {
        const ref = refOf(spec, it);
        if ((spec.ref || it.ref) && !ref.length) console.warn(`${kind}/${it.id} 没找到参考图，按纯文字提示词画`);
        return { id: it.id, kind, aspect: spec.aspect, prompt: promptOf(spec, it), ...(ref.length ? { ref, ...(spec.refNote ? { refNote: spec.refNote } : {}) } : {}) };
      });
      writeFileSync(tmp, JSON.stringify({ items }, null, 1));
      const r = spawnSync('node', [SKILL, '--manifest', tmp, '--out-dir', STAGE, '--raw-dir', `${STAGE}/_raw`, '--format', 'raw', '--style-mode', 'none',
        '--negative', m.negative ?? 'no text, no letters, no watermark', '--jobs', '4', '--batch', String(spec.batch ?? 6), ...(force ? ['--force'] : []), ...(fbArg ? ['--force-before', fbArg] : []), ...(dry ? ['--dry-run'] : []), ...args], { stdio: 'inherit' });
      status = r.status ?? 1;
      if (status === 3) { console.log('Codex 额度用尽，后面的类别留到额度重置后再画'); break; }
      if (status !== 0) console.error(`${kind} 这一类没跑完（退出码 ${status}），继续下一类`);
      if (left <= 0) break;
    }
  }
  if (dry) return 0;
  const n = postProcess(m, only, ids, postOnly && force);
  console.log(`后处理 ${n} 张 → ${OUT}/`);
  spawnSync('npx', ['tsx', 'scripts/art-manifest.ts'], { stdio: 'inherit' });
  return status === 3 ? 3 : status && !postOnly ? status : 0;
}
