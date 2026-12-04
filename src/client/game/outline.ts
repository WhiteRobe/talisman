// 拐角格（主矩形 + 附加点击区）的整体轮廓：几个轴对齐矩形的并集 → 一条连续的圆角路径（纯函数，测试里也能用）。
// 格子的高亮、悬停、目的地、选中都画这一条路径，外轮廓连续、内部没有分隔线，半透明填充也不会在重叠处变深。
type Rect = [number, number, number, number];
type Pt = [number, number];

/** 并集的外轮廓（可能不止一圈）：每圈是顺时针（屏幕坐标，y 向下）的拐点列表，内部在前进方向的右手边 */
export function unionLoops(rects: Rect[]): Pt[][] {
  const xs = [...new Set(rects.flatMap((r) => [r[0], r[2]]))].sort((a, b) => a - b);
  const ys = [...new Set(rects.flatMap((r) => [r[1], r[3]]))].sort((a, b) => a - b);
  const nx = xs.length - 1, ny = ys.length - 1;
  if (nx < 1 || ny < 1) return [];
  // 网格里哪些小格被盖住
  const on = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= nx || j >= ny) return false;
    const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
    return rects.some((r) => cx > r[0] && cx < r[2] && cy > r[1] && cy < r[3]);
  };
  // 边界上的有向边：起点 → 终点（每个起点只有一条，斜对角相接的情况这里用不到）
  const next = new Map<string, Pt>();
  const key = (p: Pt) => `${p[0]},${p[1]}`;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    if (!on(i, j)) continue;
    const x0 = xs[i], x1 = xs[i + 1], y0 = ys[j], y1 = ys[j + 1];
    if (!on(i, j - 1)) next.set(key([x0, y0]), [x1, y0]);
    if (!on(i + 1, j)) next.set(key([x1, y0]), [x1, y1]);
    if (!on(i, j + 1)) next.set(key([x1, y1]), [x0, y1]);
    if (!on(i - 1, j)) next.set(key([x0, y1]), [x0, y0]);
  }
  const loops: Pt[][] = [];
  const used = new Set<string>();
  for (const k0 of next.keys()) {
    if (used.has(k0)) continue;
    const pts: Pt[] = [];
    let k = k0;
    while (!used.has(k)) {
      used.add(k);
      const [x, y] = k.split(',').map(Number) as Pt;
      pts.push([x, y]);
      const n = next.get(k);
      if (!n) break;
      k = key(n);
    }
    // 去掉共线的中间点，只留拐点
    const out = pts.filter((p, i) => {
      const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
      return !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1]));
    });
    if (out.length >= 4) loops.push(out);
  }
  return loops;
}

const unit = (a: Pt, b: Pt): Pt => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};

/** 并集轮廓整体往里收 inset：每个拐点沿进、出两条边的内法线（前进方向的右手边）各挪 inset */
export function insetLoops(rects: Rect[], inset = 4): Pt[][] {
  return unionLoops(rects).map((loop) => {
    const n = loop.length;
    return loop.map((p, i): Pt => {
      const a = loop[(i - 1 + n) % n], b = loop[(i + 1) % n];
      const din = unit(a, p), dout = unit(p, b);
      return [p[0] + inset * (-din[1] - dout[1]), p[1] + inset * (din[0] + dout[0])];
    });
  });
}

/**
 * 并集轮廓的 SVG 路径：整体往里收 inset（和单个格子框 x+4 / width-8 一致），拐角按 radius 倒圆（凹角也倒）
 */
/** 结果缓存：格子轮廓不随镜头变，缩放 / 拖动时 BoardMap 每帧重绘都会再要一遍 */
const pathCache = new Map<string, string>();
export function unionPath(rects: Rect[], inset = 4, radius = 14): string {
  const key = `${rects.join(';')}|${inset}|${radius}`;
  let d = pathCache.get(key);
  if (d === undefined) {
    if (pathCache.size > 2000) pathCache.clear();
    pathCache.set(key, (d = computeUnionPath(rects, inset, radius)));
  }
  return d;
}
function computeUnionPath(rects: Rect[], inset: number, radius: number): string {
  return insetLoops(rects, inset).map((pts) => {
    const n = pts.length;
    const seg = (i: number) => {
      const p = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
      const r = Math.min(radius, Math.hypot(p[0] - a[0], p[1] - a[1]) / 2, Math.hypot(b[0] - p[0], b[1] - p[1]) / 2);
      const din = unit(a, p), dout = unit(p, b);
      return { p, s: [p[0] - din[0] * r, p[1] - din[1] * r] as Pt, e: [p[0] + dout[0] * r, p[1] + dout[1] * r] as Pt };
    };
    const f = (v: number) => Math.round(v * 10) / 10;
    const first = seg(0);
    let d = `M${f(first.e[0])},${f(first.e[1])}`;
    for (let i = 1; i <= n; i++) {
      const c = seg(i % n);
      d += `L${f(c.s[0])},${f(c.s[1])}Q${f(c.p[0])},${f(c.p[1])} ${f(c.e[0])},${f(c.e[1])}`;
    }
    return d + 'Z';
  }).join('');
}
