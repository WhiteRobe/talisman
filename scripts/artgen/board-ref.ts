// 版图重绘（方案 B）的两张参考图，按 board-assets.json 里每块版图的 boards.<版图> 规格生成到 art-src/board-ref/<版图>/（art-src 不提交）：
//   scene-masked.png：经典底图，把 mask 里的英文文字框（连同宝石角花、箭头路牌）涂掉——用四周画面的颜色扩散填进去
//                     （先在 1/8 分辨率上反复模糊、只写回涂掉的区域，再在原尺寸上抹几遍），免得 Codex 照抄英文；
//   scene-layout.png：布局示意图，每格涂地形色块（图例在提示词里），土路沿移动路径连起每格中心，特殊格子画地标圆点，没有任何文字
//                     （主版图另有河流和中圈 / 内圈的路）。
// 两张都按 canvas 补黑边（经典底图放在 canvas.x / y），再按 boards.<版图>.strip 展开成横条、切成 n 段
//   （strip-masked-<k>.png、strip-layout-<k>.png，给 Codex 的就是这些；几何见 board-strip.ts）。
// 主版图另把中心那块裁出来：center-masked.png、center-layout.png（中心图的参考）。
// 龙之塔（tower，没有扫描图）：scene-layout.png（格子按塔底 / 塔层 / 阶梯 / 塔顶涂色、螺旋坡道、塔心）+ scene-height.png（高度图：越亮越高），4:3 画布。
// 主版图覆盖风景（overlays）：<spot>-layout.png = 主版图示意图把覆盖后的格子换色（center 裁出中心图那块；patch 只亮出要换的格子、其余压暗，再展开成横条窗口）；
//   patch 另要 <spot>-<a|b|c>-base.png = 主版图拼好的横条（art-src/board-redraw/main/<候选>.strip.png）上那个窗口，主版图画好后才有（overlayBaseRefs）。
// 修补类（pack = base：四个角块 corner-*、哨兵的桥 bridge）：<spot>-layout.png 是重画范围保留原来的示意图、其余压暗（桥另画一道灰色桥身）；
//   <spot>-classic.png = 去文字框的经典扫描图同一块（overlayClassicRefs）；角块的 <spot>-<a|b|c>-base.png 从已画好的主版图风景 webp 裁。
//   角块的三张参考图都是 rect 这块顺时针转 rot × 90°（版图外角转到右下），桥的都是同一个横条窗口。
// 用法：`npx tsx scripts/artgen/board-ref.ts [--force] [--board <版图>]`；board-gen.ts 生图前也会自动补齐缺的参考图。
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { BOARD_FILE, STAGE_DIR, overlayBaseRef, type BoardManifest, type BoardSpec, type OverlaySpec, type TowerSpec } from './board-manifest';
import { boardArtHref } from '../../src/client/game/board-art';
import { MESH_PY, TURN_PY, WINDOW_PY, unrollMesh, windowMesh } from './board-strip';
import { BRIDGE_LINE } from '../../src/client/game/board-overlay';
import { SCENE_IDS } from '../../src/client/game/board-art';

const REF_PY = String.raw`
import sys, json
from PIL import Image, ImageDraw, ImageFilter
spec = json.load(open(sys.argv[1]))
masked_dst, layout_dst = sys.argv[2], sys.argv[3]
W, H = spec['w'], spec['h']
cv = spec['canvas']
BG = (14, 10, 7)

def on_canvas(im):
    out = Image.new('RGB', (cv['w'], cv['h']), BG)
    out.paste(im, (cv['x'], cv['y']))
    return out

# 1. 去文字框：先在 1/8 分辨率上反复“模糊 → 只写回涂掉的区域”，让四周的颜色扩散进来；放大回原尺寸当初值，再在原尺寸上抹几遍
im = Image.open(spec['src']).convert('RGB')
mask = Image.new('L', im.size, 0)
d = ImageDraw.Draw(mask)
for r in spec['mask']:
    d.rectangle([r[0], r[1], r[2] - 1, r[3] - 1], fill=255)
def diffuse(img, m, radius, n):
    for _ in range(n):
        img = Image.composite(img.filter(ImageFilter.BoxBlur(radius)), img, m)
    return img
S = 8
small = im.resize((W // S, H // S), Image.BOX)
msmall = mask.resize(small.size, Image.BOX).point(lambda v: 255 if v > 0 else 0)
small = diffuse(small, msmall, 3, 120)
filled = Image.composite(small.resize(im.size, Image.BICUBIC), im, mask)
filled = diffuse(filled, mask, 6, 12)
# 主版图的扫描图四周还印着别的版图：有效范围外一律涂成底色
if spec.get('clipContent'):
    x0, y0, x1, y1 = spec['content']
    keep = Image.new('L', im.size, 0)
    ImageDraw.Draw(keep).rectangle([x0, y0, x1 - 1, y1 - 1], fill=255)
    filled = Image.composite(filled, Image.new('RGB', im.size, BG), keep)
on_canvas(filled).save(masked_dst)

# 2. 布局示意图
lay = Image.new('RGB', (W, H), BG)
d = ImageDraw.Draw(lay)
hex2 = lambda s: tuple(int(s[i:i+2], 16) for i in (1, 3, 5))
for c in spec['map']['cells']:
    for r in c['rects']:
        d.rectangle([r[0], r[1], r[2] - 1, r[3] - 1], fill=hex2(c['color']))
def road_line(pts):
    d.line(pts, fill=(120, 84, 48), width=34, joint='curve')
    d.line(pts, fill=(205, 165, 105), width=24, joint='curve')
# 附加线（主版图）：先画河，再画其余几圈路，最后画主土路
lines = spec['map'].get('lines', [])
for ln in lines:
    if ln['kind'] == 'river':
        pts = [tuple(p) for p in ln['pts']]
        d.line(pts, fill=(28, 52, 90), width=58, joint='curve')
        d.line(pts, fill=(63, 127, 196), width=46, joint='curve')
for ln in lines:
    if ln['kind'] == 'road': road_line([tuple(p) for p in ln['pts']])
road_line([tuple(p) for p in spec['map']['road']])
for k in spec['map']['marks']:
    x, y, R = k['x'], k['y'], 30
    d.ellipse([x - R - 6, y - R - 6, x + R + 6, y + R + 6], fill=(20, 14, 10))
    d.ellipse([x - R, y - R, x + R, y + R], fill=hex2(k['color']), outline=(250, 240, 210), width=5)
on_canvas(lay).save(layout_dst)

# 3. 中心图（主版图）：两张参考图按 center.rect 裁出来
c = spec.get('center')
if c:
    x0, y0, x1, y1 = c['rect']
    box = (x0 + cv['x'], y0 + cv['y'], x1 + cv['x'], y1 + cv['y'])
    on_canvas(filled).crop(box).save(c['masked'])
    on_canvas(lay).crop(box).save(c['layout'])
`;

/** 生成一块版图的两张参考图 */
export function sceneRefs(spec: BoardSpec): void {
  if (!existsSync(spec.src)) throw new Error(`没有经典底图 ${spec.src}`);
  mkdirSync(dirname(spec.refs.masked), { recursive: true });
  mkdirSync(dirname(spec.refs.layout), { recursive: true });
  const tmp = join(tmpdir(), `board-ref-${process.pid}.json`);
  writeFileSync(tmp, JSON.stringify(spec));
  execFileSync('python3', ['-I', '-c', REF_PY, tmp, spec.refs.masked, spec.refs.layout], { stdio: 'inherit' });
  // 展开成横条的各段
  const st = spec.strip, h = st.padTop + st.t + st.padBot;
  spec.refs.strip.forEach((dst, k) => {
    const mesh = join(tmpdir(), `board-strip-${process.pid}-${k}.json`);
    writeFileSync(mesh, JSON.stringify(unrollMesh(st, k, spec.canvas.x, spec.canvas.y)));
    for (const [src, out] of [[spec.refs.masked, dst.masked], [spec.refs.layout, dst.layout]]) execFileSync('python3', ['-I', '-c', MESH_PY, src, out, String(st.segW), String(h), mesh], { stdio: 'inherit' });
  });
}

const TOWER_PY = String.raw`
import sys, json
from PIL import Image, ImageDraw
T = json.load(open(sys.argv[1]))
hex2 = lambda s: tuple(int(s[i:i+2], 16) for i in (1, 3, 5))
cv = T['canvas']
def canvas(fill):
    return Image.new('RGB', (cv['w'], cv['h']), fill)
ox, oy = cv['x'], cv['y']
box = lambda r, d=0: [r[0] + ox + d, r[1] + oy + d, r[2] + ox - 1 - d, r[3] + oy - 1 - d]
# 1. 示意图：塔外涂“远处的地面”，格子按种类涂色，塔心一块，螺旋坡道一条土路，塔底 / 塔顶画圆点
lay = canvas(hex2(T['ground']))
d = ImageDraw.Draw(lay)
for c in T['cells']: d.rectangle(box(c['rect']), fill=hex2(c['color']))
for r in T['core']: d.rectangle(box(r), fill=hex2(T['coreColor']))
pts = [(x + ox, y + oy) for x, y in T['path']]
d.line(pts, fill=(120, 84, 48), width=34, joint='curve')
d.line(pts, fill=(205, 165, 105), width=24, joint='curve')
for c in (T['cells'][0], T['cells'][-1]):
    x = (c['rect'][0] + c['rect'][2]) / 2 + ox; y = (c['rect'][1] + c['rect'][3]) / 2 + oy; R = 30
    d.ellipse([x - R - 6, y - R - 6, x + R + 6, y + R + 6], fill=(20, 14, 10))
    d.ellipse([x - R, y - R, x + R, y + R], fill=hex2(c['color']), outline=(250, 240, 210), width=5)
lay.save(T['refs']['layout'])
# 2. 高度图：塔外全黑，塔底最暗、一格比一格亮，塔顶最亮；塔心和塔顶一样高
n = len(T['cells'])
hm = canvas((0, 0, 0))
d = ImageDraw.Draw(hm)
lv = lambda i: int(70 + 185 * i / (n - 1))
for c in T['cells']: d.rectangle(box(c['rect']), fill=(lv(c['step']),) * 3)
for r in T['core']: d.rectangle(box(r), fill=(lv(n - 1),) * 3)
hm.save(T['refs']['height'])
`;

/** 龙之塔的两张参考图 */
export function towerRefs(t: TowerSpec): void {
  mkdirSync(dirname(t.refs.layout), { recursive: true });
  const tmp = join(tmpdir(), `board-tower-${process.pid}.json`);
  writeFileSync(tmp, JSON.stringify(t));
  execFileSync('python3', ['-I', '-c', TOWER_PY, tmp], { stdio: 'inherit' });
}

const OVL_LAYOUT_PY = String.raw`
import sys, json
from PIL import Image, ImageDraw
J = json.load(open(sys.argv[1]))
hex2 = lambda s: tuple(int(s[i:i+2], 16) for i in (1, 3, 5))
ox, oy = J['canvas']['x'], J['canvas']['y']
orig = Image.open(J['base']).convert('RGB')
im = orig.point(lambda v: int(v * 0.3)) if J['dim'] else orig.copy()
# keep：重画范围里保留原来的示意图（地形色、路、河、地标圆点），其余压暗
if J.get('keep'):
    m = Image.new('L', im.size, 0)
    dm = ImageDraw.Draw(m)
    for r in J['keep']: dm.rectangle([r[0] + ox, r[1] + oy, r[2] + ox - 1, r[3] + oy - 1], fill=255)
    im = Image.composite(orig, im, m)
d = ImageDraw.Draw(im)
# 桥：一道灰色桥身横跨河面（深色描边）
if J.get('bridge'):
    p = [(x + ox, y + oy) for x, y in J['bridge']]
    d.line(p, fill=(40, 34, 30), width=50)
    d.line(p, fill=(160, 152, 140), width=38)
for c in J['cells']:
    for r in c['rects']: d.rectangle([r[0] + ox, r[1] + oy, r[2] + ox - 1, r[3] + oy - 1], fill=hex2(c['color']))
for pts in J['roads']:
    p = [(x + ox, y + oy) for x, y in pts]
    d.line(p, fill=(120, 84, 48), width=34, joint='curve')
    d.line(p, fill=(205, 165, 105), width=24, joint='curve')
for c in J['cells']:
    if not c['mark']: continue
    r = c['rects'][0]; x = (r[0] + r[2]) / 2 + ox; y = (r[1] + r[3]) / 2 + oy; R = 30
    d.ellipse([x - R - 6, y - R - 6, x + R + 6, y + R + 6], fill=(20, 14, 10))
    d.ellipse([x - R, y - R, x + R, y + R], fill=hex2(c['color']), outline=(250, 240, 210), width=5)
if J.get('crop'):
    x0, y0, x1, y1 = J['crop']
    im = im.crop((x0 + ox, y0 + oy, x1 + ox, y1 + oy))
if J.get('turn', 0) % 4: im = im.rotate(-90 * (J['turn'] % 4), expand=True)
im.save(J['dst'])
`;

/** 覆盖风景的示意图参考（不依赖已画好的风景）：主版图示意图上把覆盖后的格子换色 */
export function overlayLayoutRefs(main: BoardSpec, o: OverlaySpec): void {
  if (!existsSync(main.refs.layout)) sceneRefs(main);
  mkdirSync(dirname(o.layout), { recursive: true });
  const inner = (p: [number, number]) => p[0] >= main.hole[0] && p[0] < main.hole[2] && p[1] >= main.hole[1] && p[1] < main.hole[3];
  // 中心图：重画内域的路（换色把示意图上的路盖掉了）；patch：只亮出要换的格子；修补类：重画范围保留原示意图、其余压暗（桥加画桥身）
  const roads = o.kind === 'center' ? (main.map.lines ?? []).filter((l) => l.kind === 'road' && l.pts.every(inner)).map((l) => l.pts) : [];
  const tmp = join(tmpdir(), `board-ovl-${process.pid}.json`);
  const flat = o.kind === 'patch' ? join(tmpdir(), `board-ovl-${process.pid}-${o.spot}.png`) : o.layout;
  const repair = o.pack === 'base';
  writeFileSync(tmp, JSON.stringify({
    base: main.refs.layout, canvas: main.canvas, cells: repair ? [] : o.cells, roads, dim: o.kind !== 'center', dst: flat,
    ...(repair ? { keep: o.area } : {}), ...(o.spot === 'bridge' ? { bridge: BRIDGE_LINE } : {}),
    ...(o.kind === 'center' ? { crop: o.rect } : {}), ...(o.kind === 'corner' ? { crop: o.rect, turn: o.rot ?? 0 } : {}),
  }));
  execFileSync('python3', ['-I', '-c', OVL_LAYOUT_PY, tmp], { stdio: 'inherit' });
  if (o.kind === 'patch') {
    const mesh = join(tmpdir(), `board-ovl-mesh-${process.pid}.json`);
    writeFileSync(mesh, JSON.stringify(windowMesh(main.strip, o.window!, main.canvas.x, main.canvas.y)));
    execFileSync('python3', ['-I', '-c', MESH_PY, flat, o.layout, String(o.window!.w), String(o.window!.h), mesh], { stdio: 'inherit' });
  }
}

/** 修补类的经典参考：去文字框的扫描图（scene-masked.png，画布上偏移 canvas.x / y）裁 rect 转 rot（角块），或展开成横条窗口（桥） */
export function overlayClassicRefs(main: BoardSpec, o: OverlaySpec): void {
  if (!o.classic) return;
  if (!existsSync(main.refs.masked)) sceneRefs(main);
  mkdirSync(dirname(o.classic), { recursive: true });
  if (o.kind === 'corner') {
    execFileSync('python3', ['-I', '-c', TURN_PY, main.refs.masked, o.classic, ...o.rect.map(String), String(o.rot ?? 0), String(main.canvas.x), String(main.canvas.y)], { stdio: 'inherit' });
  } else {
    const mesh = join(tmpdir(), `board-classic-mesh-${process.pid}.json`);
    writeFileSync(mesh, JSON.stringify(windowMesh(main.strip, o.window!, main.canvas.x, main.canvas.y)));
    execFileSync('python3', ['-I', '-c', MESH_PY, main.refs.masked, o.classic, String(o.window!.w), String(o.window!.h), mesh], { stdio: 'inherit' });
  }
}

/** 已画好的主版图风景（角块的底图参考从这里裁） */
export const sceneOf = (scene: string) => `public${boardArtHref('main', scene)}`;
/** 拼好的主版图横条（STITCH_PY 顺手存下的） */
export const stripOf = (scene: string) => `${STAGE_DIR}/main/${scene}.strip.png`;
/**
 * patch 的底图参考：从拼好的主版图横条上裁出窗口（闭合环取模接上）；corner：从已画好的主版图风景 webp 裁 rect、顺时针转 rot。
 * 来源还没有（主版图这档画风没画好）就跳过；来源比参考图新（主版图重画 / 重新后处理过）就重裁。返回裁了几张。
 */
export function overlayBaseRefs(m: BoardManifest, force = false): number {
  let n = 0;
  for (const o of Object.values(m.overlays)) {
    if (o.kind === 'center') continue;
    for (const scene of SCENE_IDS) {
      const src = o.kind === 'corner' ? sceneOf(scene) : stripOf(scene), dst = overlayBaseRef(o.spot, o.kind, scene);
      if (!existsSync(src)) continue;
      if (!force && existsSync(dst) && statSync(dst).mtimeMs >= statSync(src).mtimeMs) continue;
      mkdirSync(dirname(dst), { recursive: true });
      if (o.kind === 'corner') execFileSync('python3', ['-I', '-c', TURN_PY, src, dst, ...o.rect.map(String), String(o.rot ?? 0)], { stdio: 'inherit' });
      else execFileSync('python3', ['-I', '-c', WINDOW_PY, src, dst, String(o.window!.u0), String(o.window!.w)], { stdio: 'inherit' });
      n++;
    }
  }
  return n;
}

/** 补齐缺的参考图，返回新生成了几块版图的（龙之塔、覆盖风景各算一块） */
export function cropRefs(m: BoardManifest, force = false, only?: string | null): number {
  let n = 0;
  for (const [board, spec] of Object.entries(m.boards)) {
    if (only && board !== only) continue;
    const all = [spec.refs.masked, spec.refs.layout, ...spec.refs.strip.flatMap((r) => [r.masked, r.layout]), ...(spec.center ? [spec.center.masked, spec.center.layout] : [])];
    if (!force && all.every((f) => existsSync(f))) continue;
    try { sceneRefs(spec); n++; } catch (e) { console.error(`${board} 的参考图没生成：${String(e).slice(0, 160)}`); }
  }
  if (m.tower && (!only || only === 'tower') && (force || ![m.tower.refs.layout, m.tower.refs.height].every((f) => existsSync(f)))) {
    try { towerRefs(m.tower); n++; } catch (e) { console.error(`龙之塔的参考图没生成：${String(e).slice(0, 160)}`); }
  }
  if (m.overlays && (!only || only === 'main')) {
    const todo = Object.values(m.overlays).filter((o) => force || !existsSync(o.layout) || (o.classic && !existsSync(o.classic)));
    try {
      for (const o of todo) { overlayLayoutRefs(m.boards.main, o); overlayClassicRefs(m.boards.main, o); }
      if (todo.length) n++;
    } catch (e) { console.error(`覆盖风景的示意图 / 经典参考没生成：${String(e).slice(0, 160)}`); }
    overlayBaseRefs(m, force);
  }
  return n;
}

if (process.argv[1]?.endsWith('board-ref.ts')) {
  const m = JSON.parse(readFileSync(BOARD_FILE, 'utf8')) as BoardManifest;
  const i = process.argv.indexOf('--board');
  const only = i > 0 ? process.argv[i + 1] : null;
  console.log(`参考图：新生成 ${cropRefs(m, process.argv.includes('--force'), only)} 块版图 → art-src/board-ref/<版图>/scene-{masked,layout}.png + strip-{masked,layout}-<k>.png（主版图另有 center-{masked,layout}.png、覆盖风景 <spot>-layout.png / <spot>-<a|b|c>-base.png，修补类另有 <spot>-classic.png；龙之塔 scene-{layout,height}.png）`);
}
