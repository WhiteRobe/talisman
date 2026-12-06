// 版图重绘新条目（龙之塔、主版图覆盖风景）的后处理自检：不调 Codex，把参考图 / 已画好的原图当成“生成结果”走一遍 OVERLAY_PY，
// 再贴回版图、描上格线，输出到 art-src/board-check/（不提交）：
//   tower-roundtrip.png：龙之塔示意图当成生成结果 → 裁回 1500 × 1240 → 描格线，色块应正好落在格子里；
//   overlay-identity.txt：覆盖风景用主版图自己的原图（中心图原图 / 横条窗口）当生成结果 → 贴回去应和主版图风景几乎一样（几何对齐、羽化无缝），记平均差；
//   main-<repair|cataclysm|realm>-<a|b|c>.png（repair = 角块 + 桥）：示意图按 50% 混进原图当生成结果 → 贴回主版图、描格线，看换色落在哪几格、边缘怎么过渡；
//   new-refs.png：新参考图拼图。
// 用法：`npx tsx scripts/artgen/board-selfcheck.ts [--scene scene-a]`（要先跑 board-manifest.ts、board-ref.ts，主版图风景要已画好）
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BOARD_FILE, overlayBaseRef, type BoardManifest } from './board-manifest';
import { OVERLAY_PY } from './board-strip';
import { overlayJob } from './board-gen';
import { overlayArtId, activeOverlays } from '../../src/client/game/board-overlay';
import { RECTS as MAIN_RECTS, MAIN_ART_EXTRA } from '../../src/client/game/layout';

const CHECK = 'art-src/board-check';
const SHEET_PY = String.raw`
import sys
from PIL import Image
out, cols, W = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
ims = [Image.open(p).convert('RGB') for p in sys.argv[4:]]
ims = [im.resize((W, int(im.height * W / im.width))) for im in ims]
rows = [ims[i:i+cols] for i in range(0, len(ims), cols)]
H = sum(max(im.height for im in r) + 8 for r in rows)
sheet = Image.new('RGB', (cols * (W + 8), H), (40, 40, 40))
y = 0
for r in rows:
    for k, im in enumerate(r): sheet.paste(im, (k * (W + 8), y))
    y += max(im.height for im in r) + 8
sheet.save(out)
`;
/** 混图：python3 -I -c BLEND_PY a b dst alpha（b 缩放到 a 的尺寸） */
const BLEND_PY = String.raw`
import sys
from PIL import Image
a = Image.open(sys.argv[1]).convert('RGB'); b = Image.open(sys.argv[2]).convert('RGB').resize(a.size)
Image.blend(a, b, float(sys.argv[4])).save(sys.argv[3])
`;
/** 贴覆盖风景 + 描格线：json { base, W, H, overlays: [{src, rect}], cells: [[rect…]…], dst, scale, diff? } */
const COMPOSE_PY = String.raw`
import sys, json
from PIL import Image, ImageDraw, ImageChops, ImageStat
J = json.load(open(sys.argv[1]))
base = Image.open(J['base']).convert('RGB').resize((J['W'], J['H']))
out = base.copy()
for o in J['overlays']:
    im = Image.open(o['src']).convert('RGBA')
    out.paste(im, tuple(o['rect'][:2]), im)
if J.get('diff'):
    for o in J['overlays']:
        r = tuple(o['rect'])
        st = ImageStat.Stat(ImageChops.difference(out.crop(r), base.crop(r)))
        print(o['src'], 'mean diff', [round(v, 2) for v in st.mean])
d = ImageDraw.Draw(out)
for rs in J['cells']:
    for r in rs: d.rectangle([r[0], r[1], r[2] - 1, r[3] - 1], outline=(255, 215, 80), width=3)
s = J['scale']
out.resize((int(J['W'] * s), int(J['H'] * s)), Image.LANCZOS).save(J['dst'])
`;
const py = (code: string, ...args: string[]) => execFileSync('python3', ['-I', '-c', code, ...args], { stdio: 'inherit' });
const pyOut = (code: string, ...args: string[]) => execFileSync('python3', ['-I', '-c', code, ...args]).toString();
const tmp = (name: string) => join(tmpdir(), `board-check-${process.pid}-${name}`);

const m = JSON.parse(readFileSync(BOARD_FILE, 'utf8')) as BoardManifest;
const i = process.argv.indexOf('--scene');
const scene = i > 0 ? process.argv[i + 1] : 'scene-a';
mkdirSync(CHECK, { recursive: true });

// 1. 龙之塔
const t = m.tower;
const tw = `${CHECK}/tower-roundtrip.webp`;
const tj = tmp('tower.json');
writeFileSync(tj, JSON.stringify(overlayJob(m, m.items.find((x) => x.kind === 'single')!, t.refs.layout, tw, 90)));
py(OVERLAY_PY, tj);
const tc = tmp('tower-compose.json');
writeFileSync(tc, JSON.stringify({ base: tw, W: t.w, H: t.h, overlays: [], cells: t.cells.map((c) => [c.rect]), dst: `${CHECK}/tower-roundtrip.png`, scale: 0.6 }));
py(COMPOSE_PY, tc);

// 2. 覆盖风景
const main = m.boards.main;
const sceneWebp = `public/art/board-redraw/main/${scene}.webp`;
if (!existsSync(sceneWebp)) { console.error(`没有 ${sceneWebp}，覆盖风景的自检跳过`); process.exit(0); }
/** 把 src 当成 spot 的生成结果后处理（同 board-gen.ts 的后处理参数），输出 RGBA webp */
function post(spot: string, src: string, dst: string): void {
  const j = tmp(`${spot}.json`);
  writeFileSync(j, JSON.stringify(overlayJob(m, m.items.find((x) => x.spot === spot && x.base === scene)!, src, dst, 92)));
  py(OVERLAY_PY, j);
}
const cellsOf = (ids: string[]) => ids.map((id) => [MAIN_RECTS[id], ...(MAIN_ART_EXTRA[id] ?? [])]);
// 2a. 恒等：主版图自己的原图贴回去，应该和风景几乎一样
const identity: string[] = [];
for (const o of Object.values(m.overlays)) {
  const src = overlayBaseRef(o.spot, o.kind, scene);
  if (!existsSync(src)) { identity.push(`${o.spot}: 缺 ${src}`); continue; }
  const dst = tmp(`${o.spot}-id.webp`);
  post(o.spot, src, dst);
  const cj = tmp(`${o.spot}-id-compose.json`);
  writeFileSync(cj, JSON.stringify({ base: sceneWebp, W: main.w, H: main.h, overlays: [{ src: dst, rect: o.rect }], cells: [], dst: tmp(`${o.spot}-id.png`), scale: 0.25, diff: true }));
  identity.push(`${o.spot}: ${pyOut(COMPOSE_PY, cj).trim().split(' mean diff ')[1]}`);
}
writeFileSync(`${CHECK}/overlay-identity.txt`, identity.join('\n') + '\n');
console.log(identity.join('\n'));
// 2b. 示意图 50% 混进原图当生成结果：看换色落在哪几格
const tinted: Record<string, string> = {};
for (const o of Object.values(m.overlays)) {
  const src = overlayBaseRef(o.spot, o.kind, scene);
  if (!existsSync(src)) continue;
  const mix = tmp(`${o.spot}-mix.png`), dst = `${CHECK}/${overlayArtId(o.spot, scene)}.webp`;
  py(BLEND_PY, src, o.layout, mix, '0.5');
  post(o.spot, mix, dst);
  tinted[o.spot] = dst;
}
const shots: string[] = [];
for (const [name, flags] of [['repair', {}], ['cataclysm', { cataclysm: true }], ['realm', { realm: true }]] as const) {
  const spots = activeOverlays(flags).filter((s) => tinted[s]);
  const cj = tmp(`${name}-compose.json`), dst = `${CHECK}/main-${name}-${scene.slice(-1)}.png`;
  writeFileSync(cj, JSON.stringify({ base: sceneWebp, W: main.w, H: main.h, overlays: spots.map((s) => ({ src: tinted[s], rect: m.overlays[s].rect })), cells: cellsOf(Object.keys(MAIN_RECTS)), dst, scale: 0.5 }));
  py(COMPOSE_PY, cj);
  shots.push(dst);
}

// 3. 新参考图拼图
const refs = [t.refs.layout, t.refs.height, ...Object.values(m.overlays).flatMap((o) => [overlayBaseRef(o.spot, o.kind, scene), ...(o.classic ? [o.classic] : []), o.layout])].filter((f) => existsSync(f));
py(SHEET_PY, `${CHECK}/new-refs.png`, '2', '700', ...refs);
console.log(`自检图 → ${CHECK}/tower-roundtrip.png、${shots.join('、')}、new-refs.png、overlay-identity.txt`);
