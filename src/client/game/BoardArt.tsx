// 重绘版图的画面层：替换某块版图的经典扫描图，画在同一个坐标系里（版图图片坐标，外面套的 transform 不变），
// 所以格子坐标、点击、高亮、镜头、动画、特效都不受影响。素材判断与回退见 board-art.ts。
// 自下而上：
//   1. 地表底纹：一张大图铺满整块版图（L 形外轮廓裁切），格子之间露出的缝和拐角格的附加区都是它（没画时用苔绿渐变）；
//   2. 每格插画：裁进格子的并集轮廓（主矩形 + 附加区，往里收一点留出缝），插画只盖主矩形，附加区透出底纹，外轮廓连成一体；
//      还没画的格子用经典扫描图裁出这一格（自带原版文字，不再叠名牌）；
//   3. 名牌：羊皮纸名牌 + 中文格子名 + 规则摘要（SVG 文字，任何缩放都清晰）；
//   4. 框饰：沿每格轮廓平铺边框饰条，凸角放角花；框饰没画时用 SVG 描边兜底。
// 插画和名牌按 up 反向旋转，屏幕上永远是正的（全景里林地整体转了 180°，玩家还能再转版图）。
import { insetLoops, unionPath } from './outline';
import { STRIP_RATIO, loopCorners, loopEdges, uprightBox, type RedrawPlan } from './board-art';

type Rect = [number, number, number, number];
/** 格子之间留的缝（每格往里收这么多） */
const GAP = 6;
/** 边框饰条的粗细 */
const EDGE = 12;
/** 角花大小 */
const CORNER = 40;

export function BoardArt({ plan, up = 0, classic }: {
  plan: RedrawPlan;
  /** 这块版图在屏幕上整体转了多少度（插画、名牌反着转回来） */
  up?: number;
  /** 经典扫描图：没画的格子从这里裁 */
  classic: { href: string; w: number; h: number };
}) {
  const pre = `ba-${plan.board}`;
  const all: Rect[] = plan.cells.flatMap((c) => [c.rect, ...c.extra]);
  const xs = all.flatMap((r) => [r[0], r[2]]), ys = all.flatMap((r) => [r[1], r[3]]);
  const box: Rect = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const area = unionPath(all, 0, 18);
  const stripW = EDGE * STRIP_RATIO;
  return (
    <g class="board-art" pointer-events="none">
      <defs>
        <clipPath id={`${pre}-area`}><path d={area} /></clipPath>
        {plan.cells.map((c) => <clipPath id={`${pre}-c-${c.id}`}><path d={unionPath([c.rect, ...c.extra], GAP, 10)} /></clipPath>)}
        {plan.border && <pattern id={`${pre}-strip`} patternUnits="userSpaceOnUse" width={stripW} height={EDGE}><image href={plan.border} width={stripW} height={EDGE} preserveAspectRatio="none" /></pattern>}
        <radialGradient id={`${pre}-moss`} cx="60%" cy="55%" r="75%"><stop offset="0" stop-color="#4a6a2c" /><stop offset="0.6" stop-color="#2f4a1e" /><stop offset="1" stop-color="#1c2e12" /></radialGradient>
        <linearGradient id={`${pre}-parch`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4e6c0" /><stop offset="1" stop-color="#dcc391" /></linearGradient>
      </defs>
      {/* 1. 地表底纹 */}
      <path d={area} class="ba-rim" />
      {plan.ground
        ? <image href={plan.ground} x={box[0]} y={box[1]} width={box[2] - box[0]} height={box[3] - box[1]} preserveAspectRatio="xMidYMid slice" clip-path={`url(#${pre}-area)`} />
        : <path d={area} fill={`url(#${pre}-moss)`} />}
      {/* 2. 每格插画（先画所有格子的投影，免得压到相邻格） */}
      {plan.cells.map((c) => <path d={unionPath([c.rect, ...c.extra], GAP, 10)} class="ba-shadow" transform="translate(3,5)" />)}
      {plan.cells.map((c) => {
        if (!c.art) return <image href={classic.href} width={classic.w} height={classic.h} clip-path={`url(#${pre}-c-${c.id})`} />;
        const b = uprightBox(c.rect, up);
        return (
          <g clip-path={`url(#${pre}-c-${c.id})`}>
            <g transform={`rotate(${-up} ${b.cx} ${b.cy})`}>
              <image href={c.art} x={b.cx - b.w / 2} y={b.cy - b.h / 2} width={b.w} height={b.h} preserveAspectRatio="xMidYMid slice" />
            </g>
          </g>
        );
      })}
      {/* 3. 名牌 */}
      {plan.cells.filter((c) => c.art).map((c) => {
        const r: Rect = [c.rect[0] + GAP, c.rect[1] + GAP, c.rect[2] - GAP, c.rect[3] - GAP];
        const b = uprightBox(r, up);
        const pw = b.w - 26, ph = Math.min(56, b.h * 0.3);
        const x = b.cx - pw / 2, y = b.cy + b.h / 2 - ph - 12;
        const nameSize = Math.min(23, (pw - 24) / Math.max(2, c.name.length));
        const sumSize = Math.min(13.5, (pw - 16) / Math.max(4, c.summary.length * 0.92));
        return (
          <g transform={`rotate(${-up} ${b.cx} ${b.cy})`}>
            {plan.plate
              ? <image href={plan.plate} x={x - 10} y={y - 4} width={pw + 20} height={ph + 8} preserveAspectRatio="none" />
              : <rect x={x} y={y} width={pw} height={ph} rx="6" fill={`url(#${pre}-parch)`} class="ba-plate" />}
            <text x={b.cx} y={y + ph * 0.47} class="ba-name" style={{ fontSize: `${nameSize}px` }}>{c.name}</text>
            {c.summary && <text x={b.cx} y={y + ph * 0.8} class="ba-sum" style={{ fontSize: `${sumSize}px` }}>{c.summary}</text>}
          </g>
        );
      })}
      {/* 4. 框饰 */}
      {plan.cells.map((c) => insetLoops([c.rect, ...c.extra], GAP).map((loop) => (
        <g>
          {plan.border
            ? loopEdges(loop).map((e) => <rect x="0" y="0" width={e.len} height={EDGE} fill={`url(#${pre}-strip)`} transform={`translate(${e.x},${e.y}) rotate(${e.angle})`} />)
            : <><path d={unionPath([c.rect, ...c.extra], GAP, 10)} class="ba-edge" /><path d={unionPath([c.rect, ...c.extra], GAP + 3, 8)} class="ba-edge-in" /></>}
          {plan.corner && loopCorners(loop).map((k) => <image href={plan.corner!} x={-CORNER * 0.22} y={-CORNER * 0.22} width={CORNER} height={CORNER} transform={`translate(${k.x},${k.y}) rotate(${k.angle})`} />)}
        </g>
      )))}
    </g>
  );
}
