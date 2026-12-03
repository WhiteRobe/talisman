// 角落版图（L 形）的“展开条”：重力向外辐射——竖臂地面朝右、横带地面朝下、拐角沿内角点放射（同经典版图每格插画的朝向）。
// 做法：把 L 形绕内角点 P 展开成一条长横条（u 沿路走向，v = 离内边的距离，地面在下 = 版图外缘），
//   Codex 按“正常重力”画这条全景（地面在下、树冠在上），后处理再弯回 L 形：
//   横带原样；竖臂转 90°（地面朝右）；拐角用超椭圆环（p 次范数）放射，近轴处贴合横带 / 竖臂、对角线方向斜向外。
//   放射中心不在 P，而是往空洞里斜退 r0（C = P - (r0, r0)），内边在拐角处变成圆角：
//   以 P 为中心时离 P 越近压得越扁（P 点压成一个点，妖精环缩成一团、沼泽栈道拧成漩涡），退开后最内圈也只压到一半左右。
// 横条太长，按 16:9 分两段生成（第二段带第一段的重叠部分当参考续画），拼接时在重叠区中段渐变过渡。
// 几何都在这里（纯函数，测试里也能用）；网格变形交给 Pillow 的 Image.MESH（不依赖 numpy）。
export type Pt = [number, number];
/** 网格变形的一格：输出矩形 → 输入四边形（西北、西南、东南、东北） */
export type MeshCell = [[number, number, number, number], [number, number, number, number, number, number, number, number]];

export interface StripSpec {
  /** 横带左端 x0、竖臂顶端 y0、内角点 P(px, py)、带宽 t（版图像素）、放射中心从 P 往空洞里退的距离 r0 */
  x0: number; y0: number; px: number; py: number; t: number; r0: number;
  /** 拐角超椭圆的次数；拐角在横条上的长度 */
  p: number; lc: number;
  /** 横条在内边外 / 外缘外多画的宽度（裁掉；外缘那份给拐角外角用） */
  padTop: number; padBot: number;
  /** 横条全长、每段宽、各段起点 u */
  len: number; segW: number; segs: number[];
  /** 拼接渐变区（u 范围） */
  fade: [number, number];
  aspect: '16:9';
}

/** 单位超椭圆四分之一弧（按角度参数）的弧长 */
function quarterArc(p: number): number {
  let s = 0, prev: Pt = [0, 1];
  for (let i = 1; i <= 400; i++) {
    const q = unitRing(p, (i / 400) * (Math.PI / 2));
    s += Math.hypot(q[0] - prev[0], q[1] - prev[1]);
    prev = q;
  }
  return s;
}
/** 角度 θ（0 = 朝下，π/2 = 朝右）方向上范数为 1 的点 (dx, dy) */
function unitRing(p: number, th: number): Pt {
  const s = Math.sin(th), c = Math.cos(th);
  const k = (Math.abs(s) ** p + Math.abs(c) ** p) ** (1 / p);
  return [s / k, c / k];
}

export function stripSpec(o: { x0: number; y0: number; px: number; py: number; t: number; r0?: number; p?: number; padTop?: number; padBot?: number }): StripSpec {
  const p = o.p ?? 4, padTop = o.padTop ?? 60, r0 = o.r0 ?? Math.round(o.t / 2);
  // 拐角外角离 C 的范数是 (t + r0)·2^(1/p)，减去 r0 就是它的 v；外缘外至少要多画到这么深
  const padBot = o.padBot ?? Math.ceil((o.t + r0) * 2 ** (1 / p) - r0 - o.t) + 8;
  // 拐角长度取半带宽那一圈的弧长：那一圈不拉伸不压缩
  const lc = Math.round((r0 + o.t / 2) * quarterArc(p));
  const len = (o.px - r0 - o.x0) + lc + (o.py - r0 - o.y0);
  const segW = Math.round(((padTop + o.t + padBot) * 16) / 9);
  if (segW * 2 < len) throw new Error(`横条太长（${len}），两段 16:9 盖不住`);
  const s2 = len - segW, mid = (s2 + segW) / 2, half = Math.min(110, (segW - s2) / 2 - 20);
  return { x0: o.x0, y0: o.y0, px: o.px, py: o.py, t: o.t, r0, p, lc, padTop, padBot, len, segW, segs: [0, s2], fade: [Math.round(mid - half), Math.round(mid + half)], aspect: '16:9' };
}

const bandLen = (s: StripSpec) => s.px - s.r0 - s.x0;
/** 拐角的放射中心 C */
const cx = (s: StripSpec) => s.px - s.r0, cy = (s: StripSpec) => s.py - s.r0;

/** 版图坐标 → 横条坐标 (u, v)；左上空洞里的点返回 null */
export function toStrip(s: StripSpec, x: number, y: number, region = regionOf(s, x, y)): Pt | null {
  if (region === 'band') return [x - s.x0, y - s.py];
  if (region === 'arm') return [bandLen(s) + s.lc + (cy(s) - y), x - s.px];
  if (region === 'corner') {
    const dx = Math.max(0, x - cx(s)), dy = Math.max(0, y - cy(s));
    const n = (dx ** s.p + dy ** s.p) ** (1 / s.p);
    const th = n ? Math.atan2(dx, dy) : 0;
    return [bandLen(s) + (th / (Math.PI / 2)) * s.lc, n - s.r0];
  }
  return null;
}
/** 横条坐标 → 版图坐标 */
export function fromStrip(s: StripSpec, u: number, v: number, region = stripRegion(s, u)): Pt {
  if (region === 'band') return [s.x0 + u, s.py + v];
  if (region === 'arm') return [s.px + v, cy(s) - (u - bandLen(s) - s.lc)];
  const [dx, dy] = unitRing(s.p, ((u - bandLen(s)) / s.lc) * (Math.PI / 2));
  return [cx(s) + dx * (v + s.r0), cy(s) + dy * (v + s.r0)];
}
export type Region = 'band' | 'corner' | 'arm' | 'hole';
/** 空洞（x < px 且 y < py）优先；C 右下的象限是拐角；其余左边是横带、上边是竖臂 */
export const regionOf = (s: StripSpec, x: number, y: number): Region =>
  x < s.px && y < s.py ? 'hole' : x >= cx(s) && y >= cy(s) ? 'corner' : x < cx(s) ? 'band' : 'arm';
export const stripRegion = (s: StripSpec, u: number): Region => (u < bandLen(s) ? 'band' : u < bandLen(s) + s.lc ? 'corner' : 'arm');

/** 等距网格线，外加必须落在网格线上的分界 */
function lines(from: number, to: number, step: number, cuts: number[]): number[] {
  const out = new Set<number>([from, to, ...cuts.filter((c) => c > from && c < to)]);
  for (let a = from; a < to; a += step) out.add(Math.round(a));
  return [...out].sort((a, b) => a - b);
}

/**
 * 弯回 L 形的网格：输出是版图（w × h），输入是横条图（u 从 0、v 从 -padTop 起，即横条图像素 = (u, v + padTop)）。
 * 每格按中心判区域，四个角都用这一区的公式算，跨区不会裂缝。空洞里的格子不画（留底色）。
 */
export function bendMesh(s: StripSpec, w: number, h: number, step = 6): MeshCell[] {
  const xs = lines(0, w, step, [s.px, cx(s)]), ys = lines(0, h, step, [s.py, cy(s)]);
  const out: MeshCell[] = [];
  for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < xs.length; i++) {
    const x0 = xs[i], x1 = xs[i + 1], y0 = ys[j], y1 = ys[j + 1];
    const region = regionOf(s, (x0 + x1) / 2, (y0 + y1) / 2);
    if (region === 'hole') continue;
    const q = ([x, y]: Pt) => { const [u, v] = toStrip(s, x, y, region)!; return [u, v + s.padTop]; };
    out.push([[x0, y0, x1, y1], [...q([x0, y0]), ...q([x0, y1]), ...q([x1, y1]), ...q([x1, y0])] as MeshCell[1]]);
  }
  return out;
}

/** 展开的网格（做参考图用）：输出是第 k 段横条（segW × (padTop + t + padBot)），输入是版图坐标再平移 (ox, oy)（参考图画布上的位置） */
export function unrollMesh(s: StripSpec, k: number, ox = 0, oy = 0, step = 6): MeshCell[] {
  const u0 = s.segs[k], hh = s.padTop + s.t + s.padBot;
  const us = lines(0, s.segW, step, [bandLen(s) - u0, bandLen(s) + s.lc - u0]), vs = lines(0, hh, step, []);
  const out: MeshCell[] = [];
  for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < us.length; i++) {
    const a = us[i], b = us[i + 1], c = vs[j], d = vs[j + 1];
    const region = stripRegion(s, u0 + (a + b) / 2);
    const q = (u: number, v: number) => { const [x, y] = fromStrip(s, u0 + u, v - s.padTop, region); return [x + ox, y + oy]; };
    out.push([[a, c, b, d], [...q(a, c), ...q(a, d), ...q(b, d), ...q(b, c)] as MeshCell[1]]);
  }
  return out;
}

/** 一点在第 k 段画布上的百分比位置（提示词点名地标用）；不在这段里返回 null */
export function pctOnSeg(s: StripSpec, k: number, x: number, y: number): Pt | null {
  const uv = toStrip(s, x, y);
  if (!uv) return null;
  const fx = (uv[0] - s.segs[k]) / s.segW, fy = (uv[1] + s.padTop) / (s.padTop + s.t + s.padBot);
  return fx < 0.03 || fx > 0.97 ? null : [Math.round(fx * 100), Math.round(fy * 100)];
}

/** 网格变形：python3 -I -c MESH_PY src dst outW outH mesh.json（网格外填底色） */
export const MESH_PY = String.raw`
import sys, json
from PIL import Image
src, dst, W, H, mesh = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), json.load(open(sys.argv[5]))
im = Image.open(src).convert('RGB')
data = [(tuple(b), tuple(q)) for b, q in mesh]
out = im.transform((W, H), Image.MESH, data, Image.BICUBIC, fillcolor=(14, 10, 7))
out.save(dst)
`;

/**
 * 两段拼成横条再弯回 L 形：python3 -I -c STITCH_PY seg1 seg2 dst segW segH len start2 fadeA fadeB W H mesh.json quality [strip.png]
 * 两段都缩放到 segW × segH（横条单位 = 版图像素），第二段贴在 start2，重叠区 [fadeA, fadeB] 线性渐变。
 */
export const STITCH_PY = String.raw`
import sys, json
from PIL import Image
a, b, dst = sys.argv[1:4]
segW, segH, L, s2, fa, fb, W, H = map(int, sys.argv[4:12])
mesh, q = json.load(open(sys.argv[12])), int(sys.argv[13])
A = Image.open(a).convert('RGB').resize((segW, segH), Image.LANCZOS)
B = Image.open(b).convert('RGB').resize((segW, segH), Image.LANCZOS)
strip = Image.new('RGB', (L, segH))
strip.paste(B, (s2, 0))
m = Image.new('L', (segW, segH), 0)
m.paste(Image.linear_gradient('L').rotate(90, expand=True).resize((fb - fa, segH)), (fa, 0))
m.paste(255, (fb, 0, segW, segH))
# m：0 = 用第一段，255 = 用第二段（第一段的坐标系）
m = m.point(lambda v: 255 - v)
strip.paste(A, (0, 0), m)
data = [(tuple(bx), tuple(qd)) for bx, qd in mesh]
out = strip.transform((W, H), Image.MESH, data, Image.BICUBIC, fillcolor=(14, 10, 7))
out.save(dst, 'WEBP', quality=q, method=6) if dst.endswith('.webp') else out.save(dst)
if len(sys.argv) > 14: strip.save(sys.argv[14])
`;

/** 续画参考图：python3 -I -c CONT_PY seg1 dst segW segH overlap —— 第一段的末尾 overlap 宽贴在新画布最左边，其余留底色 */
export const CONT_PY = String.raw`
import sys
from PIL import Image
a, dst = sys.argv[1:3]
segW, segH, ov = map(int, sys.argv[3:6])
A = Image.open(a).convert('RGB').resize((segW, segH), Image.LANCZOS)
out = Image.new('RGB', (segW, segH), (14, 10, 7))
out.paste(A.crop((segW - ov, 0, segW, segH)), (0, 0))
out.save(dst)
`;
