// 版图重绘（方案 B）的两张参考图，按 board-assets.json 里每块版图的 boards.<版图> 规格生成到 art-src/board-ref/<版图>/（art-src 不提交）：
//   scene-masked.png：经典底图，把 mask 里的英文文字框（连同宝石角花、箭头路牌）涂掉——用四周画面的颜色扩散填进去
//                     （先在 1/8 分辨率上反复模糊、只写回涂掉的区域，再在原尺寸上抹几遍），免得 Codex 照抄英文；
//   scene-layout.png：布局示意图，每格涂地形色块（图例在提示词里），土路沿移动路径连起每格中心，特殊格子画地标圆点，没有任何文字
//                     （主版图另有河流和中圈 / 内圈的路）。
// 两张都按 canvas 补黑边（经典底图放在 canvas.x / y），再按 boards.<版图>.strip 展开成横条、切成 n 段
//   （strip-masked-<k>.png、strip-layout-<k>.png，给 Codex 的就是这些；几何见 board-strip.ts）。
// 主版图另把中心那块裁出来：center-masked.png、center-layout.png（中心图的参考）。
// 用法：`npx tsx scripts/artgen/board-ref.ts [--force] [--board <版图>]`；board-gen.ts 生图前也会自动补齐缺的参考图。
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { BOARD_FILE, type BoardManifest, type BoardSpec } from './board-manifest';
import { MESH_PY, unrollMesh } from './board-strip';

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

/** 补齐缺的参考图，返回新生成了几块版图的 */
export function cropRefs(m: BoardManifest, force = false, only?: string | null): number {
  let n = 0;
  for (const [board, spec] of Object.entries(m.boards)) {
    if (only && board !== only) continue;
    const all = [spec.refs.masked, spec.refs.layout, ...spec.refs.strip.flatMap((r) => [r.masked, r.layout]), ...(spec.center ? [spec.center.masked, spec.center.layout] : [])];
    if (!force && all.every((f) => existsSync(f))) continue;
    try { sceneRefs(spec); n++; } catch (e) { console.error(`${board} 的参考图没生成：${String(e).slice(0, 160)}`); }
  }
  return n;
}

if (process.argv[1]?.endsWith('board-ref.ts')) {
  const m = JSON.parse(readFileSync(BOARD_FILE, 'utf8')) as BoardManifest;
  const i = process.argv.indexOf('--board');
  const only = i > 0 ? process.argv[i + 1] : null;
  console.log(`参考图：新生成 ${cropRefs(m, process.argv.includes('--force'), only)} 块版图 → art-src/board-ref/<版图>/scene-{masked,layout}.png + strip-{masked,layout}-<k>.png（主版图另有 center-{masked,layout}.png）`);
}
