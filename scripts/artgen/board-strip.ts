// 版图的“展开条”：重力向外辐射——每格插画的地面朝版图外缘（同经典版图每格插画的朝向）。
// 做法：把版图绕一个内矩形（空洞）展开成一条长横条（u 沿路走向，v = 离内边的距离，地面在下 = 版图外缘），
//   Codex 按“正常重力”画这条全景（地面在下、天在上），后处理再弯回原形。
// 几何统一看成“绕空洞的矩形环”上的一串片段（piece），沿逆时针走：
//   上边（向左走）→ 左上角 → 左边（向下走）→ 左下角 → 下边（向右走）→ 右下角 → 右边（向上走）→ 右上角 → 回到上边。
//   边是直带，原样平移 / 旋转；拐角用超椭圆环（p 次范数）放射，近轴处贴合两边的直带、对角线方向斜向外。
//   放射中心不在空洞的角上，而是往空洞里斜退 r0：内边在拐角处变成圆角，最内圈也只压到一半左右（以角点为中心时角点会压成一个点）。
// 角落版图（L 形）是这个环的一段：
//   林地 / 城市：空洞在左上 → 下边（横带，向右）→ 右下角 → 右边（竖臂，向上）；
//   地下城 / 高地：空洞在右上 → 左边（竖臂，向下）→ 左下角 → 下边（横带，向右）。
//   两种都是逆时针走，横条上的画面都是转正的（只旋转、不镜像）。
// 主版图是整圈（闭合）：空洞 = 内域（内圈 + 王冠，单独画一张中心图），外圈 + 中圈展开成一条首尾相接的横条。
// 横条太长，按 16:9 分段生成（后一段带前一段的末尾当参考续画；闭合时最后一段同时带第一段的开头），拼接时在重叠区中段渐变过渡。
// 几何都在这里（纯函数，测试里也能用）；网格变形交给 Pillow 的 Image.MESH（不依赖 numpy）。
export type Pt = [number, number];
type Rect = [number, number, number, number];
/** 网格变形的一格：输出矩形 → 输入四边形（西北、西南、东南、东北） */
export type MeshCell = [[number, number, number, number], [number, number, number, number, number, number, number, number]];
export type Side = 'top' | 'left' | 'bottom' | 'right';
export type CornerAt = 'tl' | 'bl' | 'br' | 'tr';
/** 横条上的一段：边（from = u0 处沿边方向的坐标：上 / 下边是 x，左 / 右边是 y）或拐角 */
export interface Piece { kind: 'side' | 'corner'; at: Side | CornerAt; u0: number; len: number; from?: number }

export interface StripSpec {
  /** L：角落版图（横条两头敞开）；ring：主版图（闭合环） */
  shape: 'L' | 'ring';
  /** 空洞（内矩形）：L 形只用到内角那两条边 */
  hole: Rect;
  /** L 形的旧字段：横带远端 x0、竖臂远端 y0、内角点 P(px, py) */
  x0?: number; y0?: number; px?: number; py?: number;
  /** 带宽 t（版图像素）、放射中心往空洞里退的距离 r0 */
  t: number; r0: number;
  /** 拐角超椭圆的次数；每个拐角在横条上的长度 */
  p: number; lc: number;
  /** 横条在内边外 / 外缘外多画的宽度（裁掉；外缘那份给拐角外角用） */
  padTop: number; padBot: number;
  /** 横条全长（闭合时是一圈的长度）、每段宽、各段起点 u */
  len: number; segW: number; segs: number[];
  /** 第一个接缝的渐变区（旧字段）；fades：每个接缝的渐变区（第 k 段 → 第 k+1 段；闭合时最后一个是末段 → 首段，u 记在 len 之后） */
  fade: [number, number]; fades: [number, number][];
  closed: boolean;
  pieces: Piece[];
  aspect: '16:9';
  /** 闭合环（主版图）：版图有画的范围。弯回时按每个方向上到这条外缘的实际距离做外缘压缩（ringSquash），不再一刀切 */
  content?: Rect;
}

/** 角度 φ（0 = 指向 a，π/2 = 指向 b）上范数为 1 的点在 (a, b) 基下的分量 */
function unitRing(p: number, th: number): Pt {
  const s = Math.sin(th), c = Math.cos(th);
  const k = (Math.abs(s) ** p + Math.abs(c) ** p) ** (1 / p);
  return [c / k, s / k];
}
/** 单位超椭圆四分之一弧的弧长 */
export function quarterArc(p: number): number {
  let s = 0, prev: Pt = [1, 0];
  for (let i = 1; i <= 400; i++) {
    const q = unitRing(p, (i / 400) * (Math.PI / 2));
    s += Math.hypot(q[0] - prev[0], q[1] - prev[1]);
    prev = q;
  }
  return s;
}

/** 拐角前后两条边的朝外方向（a = 进入拐角前那条边，b = 离开后那条边） */
const DIRS: Record<CornerAt, [Pt, Pt]> = { tl: [[0, -1], [-1, 0]], bl: [[-1, 0], [0, 1]], br: [[0, 1], [1, 0]], tr: [[1, 0], [0, -1]] };
const centreOf = (s: StripSpec, at: CornerAt): Pt => {
  const [hx0, hy0, hx1, hy1] = s.hole;
  return [at === 'tl' || at === 'bl' ? hx0 + s.r0 : hx1 - s.r0, at === 'tl' || at === 'tr' ? hy0 + s.r0 : hy1 - s.r0];
};

/** 段宽：总高 × 16/9 */
const segWidth = (h: number) => Math.round((h * 16) / 9);
/** 接缝渐变区：重叠区中段，最多 ±110 */
function fadeOf(a: number, b: number): [number, number] {
  const mid = (a + b) / 2, half = Math.min(110, (b - a) / 2 - 20);
  return [Math.round(mid - half), Math.round(mid + half)];
}

/** L 形：corner = 内角所在的拐角（br：空洞在左上；bl：空洞在右上）；bandEnd = 横带远端 x，armEnd = 竖臂远端 y */
export function lStrip(o: { corner: 'br' | 'bl'; hole: Rect; bandEnd: number; armEnd: number; t: number; r0?: number; p?: number; padTop?: number; padBot?: number; maxSegs?: number }): StripSpec {
  const p = o.p ?? 4, padTop = o.padTop ?? 60, r0 = o.r0 ?? Math.round(o.t / 2);
  // 拐角外角离 C 的范数是 (t + r0)·2^(1/p)，减去 r0 就是它的 v；外缘外至少要多画到这么深
  const padBot = o.padBot ?? Math.ceil((o.t + r0) * 2 ** (1 / p) - r0 - o.t) + 8;
  // 拐角长度取半带宽那一圈的弧长：那一圈不拉伸不压缩
  const lc = Math.round((r0 + o.t / 2) * quarterArc(p));
  const [hx0, , hx1, hy1] = o.hole;
  let pieces: Piece[];
  if (o.corner === 'br') {
    const cx = hx1 - r0, cy = hy1 - r0, band = cx - o.bandEnd;
    pieces = [{ kind: 'side', at: 'bottom', u0: 0, len: band, from: o.bandEnd }, { kind: 'corner', at: 'br', u0: band, len: lc }, { kind: 'side', at: 'right', u0: band + lc, len: cy - o.armEnd, from: cy }];
  } else {
    const cx = hx0 + r0, cy = hy1 - r0, arm = cy - o.armEnd;
    pieces = [{ kind: 'side', at: 'left', u0: 0, len: arm, from: o.armEnd }, { kind: 'corner', at: 'bl', u0: arm, len: lc }, { kind: 'side', at: 'bottom', u0: arm + lc, len: o.bandEnd - cx, from: cx }];
  }
  const len = pieces.reduce((a, x) => a + x.len, 0);
  const segW = segWidth(padTop + o.t + padBot);
  // 段数：两段盖得住就两段，否则加段，保证相邻段至少重叠 1/4
  let n = 2;
  while ((len - segW) / (n - 1) > segW * 0.75) n++;
  if (o.maxSegs && n > o.maxSegs) throw new Error(`横条太长（${len}），${o.maxSegs} 段 16:9 盖不住`);
  const segs = Array.from({ length: n }, (_, k) => Math.round((k * (len - segW)) / (n - 1)));
  const fades = segs.slice(1).map((s, k) => fadeOf(s, segs[k] + segW));
  const px = o.corner === 'br' ? hx1 : hx0, py = hy1;
  return { shape: 'L', hole: o.hole, x0: o.bandEnd, y0: o.armEnd, px, py, t: o.t, r0, p, lc, padTop, padBot, len, segW, segs, fade: fades[0], fades, closed: false, pieces, aspect: '16:9' };
}

/** 林地的旧接口：空洞在左上，横带从 x0 起、竖臂到 y0，内角点 P(px, py) */
export function stripSpec(o: { x0: number; y0: number; px: number; py: number; t: number; r0?: number; p?: number; padTop?: number; padBot?: number; hole?: Rect }): StripSpec {
  return lStrip({ corner: 'br', hole: o.hole ?? [Math.min(0, o.x0), Math.min(0, o.y0), o.px, o.py], bandEnd: o.x0, armEnd: o.y0, t: o.t, r0: o.r0, p: o.p, padTop: o.padTop, padBot: o.padBot, maxSegs: 2 });
}

/**
 * 闭合环（主版图）：hole = 内矩形（不展开，另画中心图）；content = 版图有画的范围（外缘外多画到能盖住四个外角）。
 * minOverlap：相邻段至少重叠段宽的这么多（续画参考要有足够的已画部分）。
 */
export function ringStrip(o: { hole: Rect; content: Rect; t: number; r0?: number; p?: number; padTop?: number; minOverlap?: number }): StripSpec {
  const p = o.p ?? 4, padTop = o.padTop ?? 40, r0 = o.r0 ?? Math.round(o.t / 2);
  const [hx0, hy0, hx1, hy1] = o.hole;
  if (2 * r0 > Math.min(hx1 - hx0, hy1 - hy0)) throw new Error('r0 超过空洞的一半');
  const lc = Math.round((r0 + o.t / 2) * quarterArc(p));
  const cx0 = hx0 + r0, cx1 = hx1 - r0, cy0 = hy0 + r0, cy1 = hy1 - r0;
  const H = cx1 - cx0, V = cy1 - cy0;
  const order: [Side, CornerAt, number, number][] = [['top', 'tl', H, cx1], ['left', 'bl', V, cy0], ['bottom', 'br', H, cx0], ['right', 'tr', V, cy1]];
  const pieces: Piece[] = [];
  let u = 0;
  for (const [side, corner, l, from] of order) {
    pieces.push({ kind: 'side', at: side, u0: u, len: l, from }); u += l;
    pieces.push({ kind: 'corner', at: corner, u0: u, len: lc }); u += lc;
  }
  const len = u;
  const s0: StripSpec = { shape: 'ring', hole: o.hole, t: o.t, r0, p, lc, padTop, padBot: 0, len, segW: 0, segs: [], fade: [0, 0], fades: [], closed: true, pieces, aspect: '16:9' };
  // 外缘外要多画到版图四个外角
  const [ax0, ay0, ax1, ay1] = o.content;
  const vmax = Math.max(...([[ax0, ay0], [ax1, ay0], [ax0, ay1], [ax1, ay1]] as Pt[]).map(([x, y]) => toStrip(s0, x, y)![1]));
  const padBot = Math.ceil(vmax - o.t) + 8;
  const segW = segWidth(padTop + o.t + padBot);
  const minOv = (o.minOverlap ?? 0.28) * segW;
  let n = 2;
  while (len / n > segW - minOv) n++;
  const segs = Array.from({ length: n }, (_, k) => Math.round((k * len) / n));
  const fades = segs.map((s, k) => fadeOf(k + 1 < n ? segs[k + 1] : len, s + segW));
  return { ...s0, padBot, segW, segs, fade: fades[0], fades, content: o.content };
}

const inHole = (s: StripSpec, x: number, y: number) => x >= s.hole[0] && x < s.hole[2] && y >= s.hole[1] && y < s.hole[3];

/**
 * 版图上一点属于横条的哪一段（pieces 的下标）；-1 = 空洞。
 * 拐角管它放射中心朝外的那个象限，边管它朝外的那半边（相邻拐角已经先认领了）。
 * L 形：落在空洞矩形里的都算空洞；闭合环：只有放射中心围成的小矩形里算空洞（空洞边上 v < 0 的一圈弯回时给中心图羽化用）。
 */
export function regionOf(s: StripSpec, x: number, y: number): number {
  if (s.shape === 'L' && inHole(s, x, y)) return -1;
  const ci = s.pieces.findIndex((pc) => {
    if (pc.kind !== 'corner') return false;
    const [cx, cy] = centreOf(s, pc.at as CornerAt);
    const at = pc.at as CornerAt;
    return (at === 'tl' || at === 'bl' ? x < cx : x >= cx) && (at === 'tl' || at === 'tr' ? y < cy : y >= cy);
  });
  if (ci >= 0) return ci;
  const [hx0, hy0, hx1, hy1] = s.hole, r0 = s.r0;
  return s.pieces.findIndex((pc) => pc.kind === 'side' && (pc.at === 'top' ? y < hy0 + r0 : pc.at === 'bottom' ? y >= hy1 - r0 : pc.at === 'left' ? x < hx0 + r0 : x >= hx1 - r0));
}
/** 横条上 u 处属于哪一段（敞开的两头往外延伸；闭合时取模） */
export function stripRegion(s: StripSpec, u: number): number {
  if (s.closed) u = ((u % s.len) + s.len) % s.len;
  const i = s.pieces.findIndex((pc) => u < pc.u0 + pc.len);
  return i < 0 ? s.pieces.length - 1 : i;
}

/** 版图坐标 → 横条坐标 (u, v)；空洞里的点返回 null。闭合时 u ∈ [0, len] */
export function toStrip(s: StripSpec, x: number, y: number, region = regionOf(s, x, y)): Pt | null {
  if (region < 0) return null;
  const pc = s.pieces[region];
  const [hx0, hy0, hx1, hy1] = s.hole;
  if (pc.kind === 'side') {
    const f = pc.from!;
    if (pc.at === 'bottom') return [pc.u0 + (x - f), y - hy1];
    if (pc.at === 'right') return [pc.u0 + (f - y), x - hx1];
    if (pc.at === 'top') return [pc.u0 + (f - x), hy0 - y];
    return [pc.u0 + (y - f), hx0 - x];
  }
  const [cx, cy] = centreOf(s, pc.at as CornerAt), [a, b] = DIRS[pc.at as CornerAt];
  const dx = x - cx, dy = y - cy;
  const al = Math.max(0, dx * a[0] + dy * a[1]), be = Math.max(0, dx * b[0] + dy * b[1]);
  const n = (al ** s.p + be ** s.p) ** (1 / s.p);
  const th = n ? Math.atan2(be, al) : 0;
  return [pc.u0 + (th / (Math.PI / 2)) * pc.len, n - s.r0];
}
/** 横条坐标 → 版图坐标 */
export function fromStrip(s: StripSpec, u: number, v: number, region = stripRegion(s, u)): Pt {
  const pc = s.pieces[region];
  if (s.closed && (u < pc.u0 - 1e-9 || u > pc.u0 + pc.len + 1e-9)) u = ((u % s.len) + s.len) % s.len;
  const [hx0, hy0, hx1, hy1] = s.hole;
  const d = u - pc.u0;
  if (pc.kind === 'side') {
    const f = pc.from!;
    if (pc.at === 'bottom') return [f + d, hy1 + v];
    if (pc.at === 'right') return [hx1 + v, f - d];
    if (pc.at === 'top') return [f - d, hy0 - v];
    return [hx0 - v, f + d];
  }
  const [cx, cy] = centreOf(s, pc.at as CornerAt), [a, b] = DIRS[pc.at as CornerAt];
  const [ka, kb] = unitRing(s.p, (d / pc.len) * (Math.PI / 2));
  const r = v + s.r0;
  return [cx + (ka * a[0] + kb * b[0]) * r, cy + (ka * a[1] + kb * b[1]) * r];
}

/** 等距网格线，外加必须落在网格线上的分界 */
function lines(from: number, to: number, step: number, cuts: number[]): number[] {
  const out = new Set<number>([from, to, ...cuts.filter((c) => c > from && c < to)]);
  for (let a = from; a < to; a += step) out.add(Math.round(a));
  return [...out].sort((a, b) => a - b);
}
/** 弯回时网格必须切开的位置：每个拐角的放射中心和它挨着的空洞两条边 */
function bendCuts(s: StripSpec): [number[], number[]] {
  const xs: number[] = [], ys: number[] = [];
  for (const pc of s.pieces) {
    if (pc.kind !== 'corner') continue;
    const at = pc.at as CornerAt, [cx, cy] = centreOf(s, at);
    xs.push(cx, at === 'tl' || at === 'bl' ? s.hole[0] : s.hole[2]);
    ys.push(cy, at === 'tl' || at === 'tr' ? s.hole[1] : s.hole[3]);
  }
  return [xs, ys];
}

/**
 * 弯回原形的网格：输出是版图（w × h），输入是横条图（横条图像素 = (u, v + padTop)）。
 * 每格按中心判区域，四个角都用这一区的公式算，跨区不会裂缝。
 * 空洞里的格子不画（L 形留底色；闭合环只画到 v ≥ -padTop，再往里由中心图盖住）。
 */
export function bendMesh(s: StripSpec, w: number, h: number, step = 6): MeshCell[] {
  const [cx, cy] = bendCuts(s);
  const xs = lines(0, w, step, cx), ys = lines(0, h, step, cy);
  const out: MeshCell[] = [];
  for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < xs.length; i++) {
    const x0 = xs[i], x1 = xs[i + 1], y0 = ys[j], y1 = ys[j + 1];
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const region = regionOf(s, mx, my);
    if (region < 0) continue;
    if (s.closed && toStrip(s, mx, my, region)![1] < -s.padTop) continue;
    const q = ([x, y]: Pt) => { const [u, v] = toStrip(s, x, y, region)!; return [u, (s.content ? ringSquash(s, v, edgeV(s, u, region)) : outerSquash(s, v)) + s.padTop]; };
    out.push([[x0, y0, x1, y1], [...q([x0, y0]), ...q([x0, y1]), ...q([x1, y1]), ...q([x1, y0])] as MeshCell[1]]);
  }
  return out;
}

/**
 * 外缘压缩：Codex 把横条底边“版图外”的那一截画成渐暗的阴影，而且往往从带宽九成多就开始暗，
 * 弯回去后外圈外缘和外角（v 最大到 t + padBot）就露出黑边、边线还发波浪。
 * 所以 v 超过 70% 带宽后，把 [0.7t, t + padBot] 线性压进 [0.7t, 0.9t] 去取样：外缘一圈稍微被拉宽，但不再取到暗区；
 * 地标都在带宽中部（< 0.7t），不受影响。
 */
export const OUTER_SQUASH: [number, number] = [0.7, 0.9];
export function outerSquash(s: StripSpec, v: number): number {
  const a = s.t * OUTER_SQUASH[0], b = s.t * OUTER_SQUASH[1], e = s.t + s.padBot;
  return v <= a ? v : a + (Math.min(v, e) - a) * ((b - a) / (e - a));
}

/**
 * 闭合环（主版图）的外缘压缩：按这个方向上到版图外缘的实际距离 edge 压（edgeV），只压 [RING_SQUASH[0]·t, edge] 这一段，压进 [RING_SQUASH[0]·t, RING_SQUASH[1]·t]。
 * 为什么不用 outerSquash：它一律把 [0.7t, t + padBot] 压进 [0.7t, 0.9t]，可四条边的外缘只在 v ≈ t（0.96–1.0 t）处，
 * 这样外圈靠外的 130 多像素整条被径向拉长约 2.9 倍；拐角里外缘最远到 1.26 t，再叠上超椭圆环越往外越宽（外角处切向约 1.76 倍），
 * 四个角格（村庄、礼拜堂、城市、酒馆）的房子、田地就被扯成长条。按实际外缘压以后，四边只拉长 1.4–1.6 倍；
 * 拐角外角仍然没有画面可取（Codex 在横条上只画到约 0.9 t，再往外是暗边），那一块由角块覆盖图（board-overlay.ts 的 corner-*）重画。
 * 横条上 Codex 画出的亮部到约 0.88–0.93 t（三档画风实测），所以目标上限取 0.86 t，不会取到暗边。
 */
export const RING_SQUASH: [number, number] = [0.62, 0.86];
export function ringSquash(s: StripSpec, v: number, edge: number): number {
  const a = s.t * RING_SQUASH[0], b = s.t * RING_SQUASH[1];
  if (v <= a) return v;
  return Math.min(s.t + s.padBot, a + (v - a) * ((b - a) / Math.max(1, edge - a)));
}
/** 闭合环：横条 u 处（属于 pieces[region]）那条射线走到版图外缘（content）时的 v；边上是常数，拐角里沿超椭圆的同一角度算 */
export function edgeV(s: StripSpec, u: number, region = stripRegion(s, u)): number {
  const pc = s.pieces[region], c = s.content!;
  const [hx0, hy0, hx1, hy1] = s.hole;
  if (pc.kind === 'side') return pc.at === 'top' ? hy0 - c[1] : pc.at === 'bottom' ? c[3] - hy1 : pc.at === 'left' ? hx0 - c[0] : c[2] - hx1;
  if (s.closed && (u < pc.u0 - 1e-9 || u > pc.u0 + pc.len + 1e-9)) u = ((u % s.len) + s.len) % s.len;
  const [cx, cy] = centreOf(s, pc.at as CornerAt), [a, b] = DIRS[pc.at as CornerAt];
  const [ka, kb] = unitRing(s.p, (Math.min(Math.max(u - pc.u0, 0), pc.len) / pc.len) * (Math.PI / 2));
  const dx = ka * a[0] + kb * b[0], dy = ka * a[1] + kb * b[1];
  let r = Infinity;
  if (dx < -1e-9) r = Math.min(r, (cx - c[0]) / -dx); else if (dx > 1e-9) r = Math.min(r, (c[2] - cx) / dx);
  if (dy < -1e-9) r = Math.min(r, (cy - c[1]) / -dy); else if (dy > 1e-9) r = Math.min(r, (c[3] - cy) / dy);
  return r - s.r0;
}

/** 展开的网格（做参考图用）：输出是第 k 段横条（segW × (padTop + t + padBot)），输入是版图坐标再平移 (ox, oy)（参考图画布上的位置） */
export function unrollMesh(s: StripSpec, k: number, ox = 0, oy = 0, step = 6): MeshCell[] {
  const u0 = s.segs[k], hh = s.padTop + s.t + s.padBot;
  const cuts = s.pieces.flatMap((pc) => [pc.u0 - u0, pc.u0 - u0 + s.len * (s.closed ? 1 : 0)]);
  const us = lines(0, s.segW, step, cuts), vs = lines(0, hh, step, []);
  const out: MeshCell[] = [];
  for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < us.length; i++) {
    const a = us[i], b = us[i + 1], c = vs[j], d = vs[j + 1];
    // 闭合环跨过一圈的终点时，这一格整体减去一圈
    const wrap = s.closed && u0 + (a + b) / 2 >= s.len ? s.len : 0;
    const region = stripRegion(s, u0 + (a + b) / 2 - wrap);
    const q = (u: number, v: number) => { const [x, y] = fromStrip(s, u0 + u - wrap, v - s.padTop, region); return [x + ox, y + oy]; };
    out.push([[a, c, b, d], [...q(a, c), ...q(a, d), ...q(b, d), ...q(b, c)] as MeshCell[1]]);
  }
  return out;
}

/** 一点在第 k 段画布上的百分比位置（提示词点名地标用）；不在这段里返回 null */
export function pctOnSeg(s: StripSpec, k: number, x: number, y: number): Pt | null {
  const uv = toStrip(s, x, y);
  if (!uv) return null;
  const fy = (uv[1] + s.padTop) / (s.padTop + s.t + s.padBot);
  for (const u of s.closed ? [uv[0], uv[0] + s.len] : [uv[0]]) {
    const fx = (u - s.segs[k]) / s.segW;
    if (fx >= 0.03 && fx <= 0.97) return [Math.round(fx * 100), Math.round(fy * 100)];
  }
  return null;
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

/** 拼接 / 弯回的参数（STITCH_PY 读这个 JSON） */
export interface StitchJob {
  segs: string[]; starts: number[]; segW: number; segH: number; len: number; closed: boolean; fades: [number, number][];
  W: number; H: number; mesh: string; dst: string; quality: number; strip?: string;
  /** 中心图（主版图）：贴在 rect，羽化蒙版是 hole 外扩 / 内收 feather 的渐变 */
  center?: { src: string; rect: Rect; hole: Rect; feather: number };
}
/**
 * 各段拼成横条再弯回原形：python3 -I -c STITCH_PY job.json
 * 每段缩放到 segW × segH（横条单位 = 版图像素），依次贴在各自起点，接缝 [fadeA, fadeB] 线性渐变（后一段盖前一段）。
 * 闭合：末段伸出一圈终点的部分和首段开头在最后那个渐变区里过渡，结果同时写回 [0, ov] 和 [len, len + ov]（弯回时跨终点的格子取得到）。
 * 有中心图就按羽化蒙版贴上去。
 */
export const STITCH_PY = String.raw`
import sys, json
from PIL import Image, ImageDraw, ImageFilter
J = json.load(open(sys.argv[1]))
segW, segH, L = J['segW'], J['segH'], J['len']
segs = [Image.open(p).convert('RGB').resize((segW, segH), Image.LANCZOS) for p in J['segs']]
starts, fades = J['starts'], J['fades']
ext = L + segW if J['closed'] else L
strip = Image.new('RGB', (ext, segH), (14, 10, 7))
def ramp(a, b, w):
    # 0 在 a 之前、a→b 线性升到 255、b 之后 255（坐标是这一段自己的）
    m = Image.new('L', (w, segH), 0)
    if b > a:
        m.paste(Image.linear_gradient('L').rotate(90, expand=True).resize((b - a, segH)), (a, 0))
    m.paste(255, (max(b, 0), 0, w, segH))
    return m
strip.paste(segs[0], (starts[0], 0))
for k in range(1, len(segs)):
    fa, fb = fades[k - 1]
    strip.paste(segs[k], (starts[k], 0), ramp(fa - starts[k], fb - starts[k], segW))
if J['closed']:
    fa, fb = fades[-1]
    ov = starts[-1] + segW - L
    tail = strip.crop((L, 0, L + ov, segH))
    head = segs[0].crop((0, 0, ov, segH))
    mix = Image.composite(head, tail, ramp(fa - L, fb - L, ov))
    strip.paste(mix, (0, 0)); strip.paste(mix, (L, 0))
mesh = json.load(open(J['mesh']))
data = [(tuple(bx), tuple(qd)) for bx, qd in mesh]
out = strip.transform((J['W'], J['H']), Image.MESH, data, Image.BICUBIC, fillcolor=(14, 10, 7))
c = J.get('center')
if c:
    x0, y0, x1, y1 = c['rect']
    im = Image.open(c['src']).convert('RGB').resize((x1 - x0, y1 - y0), Image.LANCZOS)
    m = Image.new('L', im.size, 0)
    h = c['hole']
    # 羽化带放在内域边线外侧：外圈横条靠内边那一条按提示词画成了渐暗的远景（“顶边渐隐”），
    # 中心图要盖过这条暗边，否则内域四周会露出一圈方框。中心图比内域四边各多出 ≥ 60 像素，羽化在这段里走完。
    g = c['feather'] * 0.6
    ImageDraw.Draw(m).rectangle([h[0] - x0 - g, h[1] - y0 - g, h[2] - x0 - 1 + g, h[3] - y0 - 1 + g], fill=255)
    m = m.filter(ImageFilter.GaussianBlur(c['feather'] / 3))
    out.paste(im, (x0, y0), m)
dst = J['dst']
out.save(dst, 'WEBP', quality=J['quality'], method=6) if dst.endswith('.webp') else out.save(dst)
if J.get('strip'): strip.crop((0, 0, L, segH)).save(J['strip'])
`;

/**
 * 续画参考图：python3 -I -c CONT_PY prev dst segW segH overlap [first overlapR]
 * 前一段的末尾 overlap 宽贴在新画布最左边；闭合环的最后一段再把第一段的开头 overlapR 宽贴在最右边；其余留底色。
 */
export const CONT_PY = String.raw`
import sys
from PIL import Image
a, dst = sys.argv[1:3]
segW, segH, ov = map(int, sys.argv[3:6])
A = Image.open(a).convert('RGB').resize((segW, segH), Image.LANCZOS)
out = Image.new('RGB', (segW, segH), (14, 10, 7))
out.paste(A.crop((segW - ov, 0, segW, segH)), (0, 0))
if len(sys.argv) > 7:
    F = Image.open(sys.argv[6]).convert('RGB').resize((segW, segH), Image.LANCZOS)
    ovr = int(sys.argv[7])
    out.paste(F.crop((0, 0, ovr, segH)), (segW - ovr, 0))
out.save(dst)
`;

// ======================= 覆盖风景（主版图的龙之国度 / 大灾变）与单张版图（龙之塔） =======================

/** 横条上的一个 16:9 窗口（覆盖格的 patch）：u0 = 窗口左边在横条上的 u（闭合环取模到 [0, len)），w × h = 段宽 × 横条高；box = 覆盖格在窗口里的外接矩形 */
export interface PatchWindow { u0: number; w: number; h: number; box: Rect }
/**
 * 几个格子（版图坐标的矩形）落在横条的哪个窗口里：把格子里的点都换算成 (u, v)，闭合环跨过终点时接起来，
 * 窗口宽 = 段宽、以这些格子的 u 范围为中心。格子必须都在横条上（不在空洞里），总跨度要比段宽窄，两边留出参考用的已画部分。
 */
export function patchWindow(s: StripSpec, rects: Rect[], minSide = 80): PatchWindow {
  const uv: Pt[] = [];
  for (const r of rects) for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
    const x = r[0] + ((r[2] - r[0] - 1) * i) / 8, y = r[1] + ((r[3] - r[1] - 1) * j) / 8;
    const p = toStrip(s, x, y);
    if (!p) throw new Error(`(${x}, ${y}) 在空洞里，不在横条上`);
    uv.push(p);
  }
  let us = uv.map((p) => p[0]);
  if (s.closed && Math.max(...us) - Math.min(...us) > s.len / 2) us = us.map((u) => (u < s.len / 2 ? u + s.len : u));
  const lo = Math.min(...us), hi = Math.max(...us);
  const w = s.segW, h = s.padTop + s.t + s.padBot;
  if (hi - lo > w - minSide * 2) throw new Error(`格子跨度 ${Math.round(hi - lo)} 超过一个窗口（${w}）`);
  const raw = Math.round((lo + hi) / 2 - w / 2);
  const vs = uv.map((p) => p[1] + s.padTop);
  const box: Rect = [Math.floor(lo - raw), Math.max(0, Math.floor(Math.min(...vs))), Math.ceil(hi - raw), Math.min(h, Math.ceil(Math.max(...vs)))];
  return { u0: s.closed ? ((raw % s.len) + s.len) % s.len : raw, w, h, box };
}
/** 版图上一点在窗口里的百分比位置（提示词点名用）；不在窗口里返回 null */
export function pctOnWindow(s: StripSpec, win: PatchWindow, x: number, y: number): Pt | null {
  const uv = toStrip(s, x, y);
  if (!uv) return null;
  for (const u of s.closed ? [uv[0], uv[0] + s.len, uv[0] - s.len] : [uv[0]]) {
    const fx = (u - win.u0) / win.w;
    if (fx >= 0 && fx <= 1) return [Math.round(fx * 100), Math.round(((uv[1] + s.padTop) / win.h) * 100)];
  }
  return null;
}
/** 窗口的展开网格（参考图用）：同 unrollMesh，只是起点是任意 u0 */
export const windowMesh = (s: StripSpec, win: PatchWindow, ox = 0, oy = 0, step = 6): MeshCell[] => unrollMesh({ ...s, segs: [win.u0], segW: win.w }, 0, ox, oy, step);

/** 覆盖风景 / 单张版图的后处理参数（OVERLAY_PY 读这个 JSON） */
export type OverlayJob = { src: string; dst: string; quality: number } & (
  /** 中心图：缩放到 rect，按 hole 外扩羽化（同 STITCH_PY 贴中心图的蒙版），输出带透明边的 rect 大小的图 */
  | { mode: 'center'; rect: Rect; hole: Rect; feather: number }
  /**
   * 中圈 patch：src 是横条上 [u0, u0 + w) 那个窗口重画后的样子；贴回横条（闭合环两头都贴）、按 mesh 弯回 W × H，
   * 透明度 = 覆盖格（cells）的并集按 blur 羽化，再扣掉主版图中心图的羽化带（center：主版图本身那一圈是中心图的画面），裁出 rect
   */
  | { mode: 'patch'; u0: number; w: number; h: number; len: number; mesh: string; W: number; H: number; rect: Rect; cells: Rect[]; blur: number; center: { rect: Rect; hole: Rect; feather: number }; fade?: [number, number, number, number] }
  /**
   * 角块：src 是 rect 这块版图顺时针转 rot × 90° 后重画的样子；缩放到转过的尺寸、逆时针转回来，
   * 透明度同 patch（cells 的并集按 blur 羽化、扣掉中心图羽化带），输出 rect 大小
   */
  | { mode: 'corner'; rect: Rect; rot: number; W: number; H: number; cells: Rect[]; blur: number; center: { rect: Rect; hole: Rect; feather: number } }
  /** 单张版图（龙之塔）：缩放到画布 canvas，裁出版图那一块（W × H） */
  | { mode: 'single'; canvas: { w: number; h: number; x: number; y: number }; W: number; H: number }
);
/** python3 -I -c OVERLAY_PY job.json */
export const OVERLAY_PY = String.raw`
import sys, json
from PIL import Image, ImageDraw, ImageFilter, ImageChops
J = json.load(open(sys.argv[1]))
BG = (14, 10, 7)
def center_mask(rect, hole, feather):
    x0, y0, x1, y1 = rect
    m = Image.new('L', (x1 - x0, y1 - y0), 0)
    g = feather * 0.6
    ImageDraw.Draw(m).rectangle([hole[0] - x0 - g, hole[1] - y0 - g, hole[2] - x0 - 1 + g, hole[3] - y0 - 1 + g], fill=255)
    return m.filter(ImageFilter.GaussianBlur(feather / 3))
def cells_mask(J):
    # 覆盖格的并集按 blur 羽化，再扣掉主版图中心图的羽化带（整张版图大小）
    m = Image.new('L', (J['W'], J['H']), 0)
    d = ImageDraw.Draw(m)
    for r in J['cells']: d.rectangle([r[0], r[1], r[2] - 1, r[3] - 1], fill=255)
    f = J.get('fade')
    # 左右拉长的渐变：第一块蒙版先铺满 [x0, x3]，模糊后再乘一道横向的 0→1→0 线性渐变
    if f: d.rectangle([f[0], J['cells'][0][1], f[3] - 1, J['cells'][0][3] - 1], fill=255)
    m = m.filter(ImageFilter.GaussianBlur(J['blur']))
    if f:
        g = Image.linear_gradient('L').rotate(90, expand=True)  # 左 0 → 右 255
        ramp = Image.new('L', (J['W'], J['H']), 0)
        ramp.paste(255, (f[1], 0, f[2], J['H']))
        ramp.paste(g.resize((f[1] - f[0], J['H'])), (f[0], 0))
        ramp.paste(g.transpose(Image.FLIP_LEFT_RIGHT).resize((f[3] - f[2], J['H'])), (f[2], 0))
        m = ImageChops.multiply(m, ramp)
    c = J['center']
    cm = Image.new('L', (J['W'], J['H']), 0)
    cm.paste(center_mask(c['rect'], c['hole'], c['feather']), tuple(c['rect'][:2]))
    return ImageChops.multiply(m, ImageChops.invert(cm))
src = Image.open(J['src']).convert('RGB')
mode = J['mode']
if mode == 'center':
    x0, y0, x1, y1 = J['rect']
    out = src.resize((x1 - x0, y1 - y0), Image.LANCZOS).convert('RGBA')
    out.putalpha(center_mask(J['rect'], J['hole'], J['feather']))
elif mode == 'patch':
    w, h, L, u0 = J['w'], J['h'], J['len'], J['u0']
    win = src.resize((w, h), Image.LANCZOS)
    ext = L + w
    strip = Image.new('RGB', (ext, h), BG)
    for off in (u0 - L, u0, u0 + L):
        if off < ext and off + w > 0: strip.paste(win, (off, 0))
    mesh = json.load(open(J['mesh']))
    full = strip.transform((J['W'], J['H']), Image.MESH, [(tuple(b), tuple(q)) for b, q in mesh], Image.BICUBIC, fillcolor=BG)
    full = full.convert('RGBA')
    full.putalpha(cells_mask(J))
    out = full.crop(tuple(J['rect']))
elif mode == 'corner':
    x0, y0, x1, y1 = J['rect']
    k = J['rot'] % 4
    w, h = x1 - x0, y1 - y0
    im = src.resize((h, w) if k % 2 else (w, h), Image.LANCZOS)
    # 生成画布是顺时针转了 k 次的版图；PIL 的 rotate 是逆时针，转 90k 度正好转回来
    if k: im = im.rotate(90 * k, expand=True)
    out = im.convert('RGBA')
    out.putalpha(cells_mask(J).crop((x0, y0, x1, y1)))
else:
    cv = J['canvas']
    out = src.resize((cv['w'], cv['h']), Image.LANCZOS).crop((cv['x'], cv['y'], cv['x'] + J['W'], cv['y'] + J['H']))
dst = J['dst']
out.save(dst, 'WEBP', quality=J['quality'], method=6) if dst.endswith('.webp') else out.save(dst)
`;

/** 版图裁块并顺时针转 rot × 90°（角块的底图 / 经典参考）：python3 -I -c TURN_PY src dst x0 y0 x1 y1 rot [ox oy]（src 上的版图偏移 ox / oy，参考图画布补过黑边时用） */
export const TURN_PY = String.raw`
import sys
from PIL import Image
a = sys.argv
x0, y0, x1, y1, k = map(int, a[3:8])
ox, oy = (int(a[8]), int(a[9])) if len(a) > 9 else (0, 0)
im = Image.open(a[1]).convert('RGB').crop((x0 + ox, y0 + oy, x1 + ox, y1 + oy))
if k % 4: im = im.rotate(-90 * (k % 4), expand=True)
im.save(a[2])
`;

/** 横条窗口裁图（patch 的底图参考）：python3 -I -c WINDOW_PY strip.png dst u0 w（横条图宽 = len，闭合环取模接上） */
export const WINDOW_PY = String.raw`
import sys
from PIL import Image
S = Image.open(sys.argv[1]).convert('RGB')
u0, w = int(sys.argv[3]), int(sys.argv[4])
L, H = S.size
T = Image.new('RGB', (L * 2, H)); T.paste(S, (0, 0)); T.paste(S, (L, 0))
T.crop((u0, 0, u0 + w, H)).save(sys.argv[2])
`;
