// 重绘版图的画面层（方案 B：连续风景 + 细格线）：替换某块版图的经典扫描图，画在同一个坐标系里（版图图片坐标，外面套的 transform 不变），
// 所以格子坐标、点击、高亮、镜头、动画、特效都不受影响。素材判断与回退见 board-art.ts。
// 自下而上：
//   1. 连续风景：一整张图，尺寸与经典底图相同，按经典底图的 crop 裁切（用哪张看版图画风；开发模式下可用经典底图占位，见 prefs.boardPlaceholder）；
//      龙之塔没有经典底图（classic.href 为空），占位时这一层不画，由 BoardMap 垫底色；
//   1b. 覆盖风景（主版图开了龙之国度 / 大灾变时，见 board-overlay.ts）：带透明羽化边的小图，贴在各自的 rect，和风景融成一片；
//   2. 格线：每格（拐角格是主矩形 + 附加区的并集轮廓）描一圈很细的金线，下面垫一道暗色外晕，亮暗画面上都看得清；
//      线宽按屏幕像素算（non-scaling-stroke），镜头怎么缩放都一样细；整块版图外缘再描粗一点；
//   3. 名牌：每格左上角一张小羊皮纸标签写中文格名；镜头放大到 DETAIL_ZOOM 以上时多一行规则摘要。
//      名牌绕格子中心转 -up 度，版图怎么转（全景里林地整体转了 180°，玩家还能再转），文字都正着朝上、待在屏幕上这格的左上角。
import { useMemo, useRef } from 'preact/hooks';
import { memo } from 'preact/compat';
import { LowFirst } from './LowFirst';
import { unionPath } from './outline';
import { DETAIL_ZOOM, plateBox, type RedrawPlan } from './board-art';

type Rect = [number, number, number, number];

export function BoardArt({ plan, up = 0, zoom = 1, classic }: {
  plan: RedrawPlan;
  /** 这块版图在屏幕上整体转了多少度（名牌反着转回来） */
  up?: number;
  /** 屏幕上每个版图图片像素对应多少 CSS 像素（决定名牌要不要显示规则摘要） */
  zoom?: number;
  /** 经典扫描图：风景图的尺寸、裁切范围都照它；占位时直接画它（没有扫描图的龙之塔不给 href） */
  classic: { href?: string; w: number; h: number; crop?: Rect };
}) {
  // 规则摘要的开关带一点回差：捏合缩放在门槛附近来回时，名牌不会一帧一变地伸缩
  const det = useRef(zoom >= DETAIL_ZOOM);
  det.current = det.current ? zoom >= DETAIL_ZOOM * 0.92 : zoom >= DETAIL_ZOOM;
  return <ArtBody plan={plan} up={up} detail={det.current} classic={classic} />;
}

type ArtProps = { plan: RedrawPlan; up: number; detail: boolean; classic: { href?: string; w: number; h: number; crop?: Rect } };
/** 这块版图画面的指纹：镜头每帧变（缩放、拖动）时 BoardMap 会重新算出一份新的 plan 对象，内容没变就不重画 */
const planKey = (p: RedrawPlan) => `${p.board}|${p.sceneId}|${p.scene}|${p.plate}|${p.overlays.map((o) => o.href).join(',')}|${p.cells.map((c) => `${c.name}/${c.summary}/${c.rect}/${c.extra.join(`+`)}/${c.indent}`).join(';')}`;
const sameArt = (a: ArtProps, b: ArtProps) => a.up === b.up && a.detail === b.detail && a.classic.href === b.classic.href && a.classic.w === b.classic.w && a.classic.h === b.classic.h
  && String(a.classic.crop) === String(b.classic.crop) && (a.plan === b.plan || planKey(a.plan) === planKey(b.plan));

const ArtBody = memo(function ArtBody({ plan, up, detail, classic }: ArtProps) {
  const pre = `ba-${plan.board}`;
  const crop = classic.crop ?? [0, 0, classic.w, classic.h];
  // 格线轮廓只取决于格子：同一块版图只算一次
  const cellKey = plan.cells.map((c) => `${c.rect}+${c.extra.join('+')}`).join(';');
  const { cellPaths, outer, spill } = useMemo(() => {
    const all: Rect[] = plan.cells.flatMap((c) => [c.rect, ...c.extra]);
    // 风景只铺在格子的并集里（外扩一点盖住金边）：不规则版图的缺角不露出重绘图的深色底
    const SPILL = 10;
    const spill = unionPath(all.map((r): Rect => [r[0] - SPILL, r[1] - SPILL, r[2] + SPILL, r[3] + SPILL]), 0, 0);
    return { cellPaths: plan.cells.map((c) => unionPath([c.rect, ...c.extra], 0, 0)), outer: unionPath(all, 0, 0), spill };
  }, [cellKey]);
  return (
    <g class="board-art" pointer-events="none">
      <defs>
        <clipPath id={`${pre}-cells`}><path d={spill} /></clipPath>
        <clipPath id={`${pre}-crop`} clip-path={`url(#${pre}-cells)`}><rect x={crop[0]} y={crop[1]} width={crop[2] - crop[0]} height={crop[3] - crop[1]} /></clipPath>
        <linearGradient id={`${pre}-parch`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e9c6" /><stop offset="1" stop-color="#dcc391" /></linearGradient>
      </defs>
      {/* 1. 连续风景（占位：经典底图） */}
      {(plan.scene ?? classic.href) && <LowFirst href={(plan.scene ?? classic.href)!} width={classic.w} height={classic.h} preserveAspectRatio="none" clip-path={`url(#${pre}-crop)`} />}
      {plan.overlays.map((o) => <LowFirst key={o.id} href={o.href} x={o.rect[0]} y={o.rect[1]} width={o.rect[2] - o.rect[0]} height={o.rect[3] - o.rect[1]} preserveAspectRatio="none" clip-path={`url(#${pre}-crop)`} />)}
      {/* 2. 格线：先画所有暗晕，再画所有金线，免得相邻格的暗晕压住金线 */}
      <g class="ba-grid">
        {cellPaths.map((d) => <path d={d} class="ba-halo" vector-effect="non-scaling-stroke" />)}
        <path d={outer} class="ba-halo ba-outer" vector-effect="non-scaling-stroke" />
        {cellPaths.map((d) => <path d={d} class="ba-line" vector-effect="non-scaling-stroke" />)}
        <path d={outer} class="ba-line ba-outer" vector-effect="non-scaling-stroke" />
      </g>
      {/* 3. 名牌 */}
      {plan.cells.map((c) => {
        const p = plateBox(c.rect, up, c.name, c.summary, detail, c.indent);
        return (
          <g class="ba-tag" transform={`rotate(${-up} ${p.cx} ${p.cy})`}>
            <rect x={p.x + 1.5} y={p.y + 2.5} width={p.w} height={p.h} rx="4" class="ba-tag-shadow" />
            {plan.plate
              ? <image href={plan.plate} x={p.x - 3} y={p.y - 2} width={p.w + 6} height={p.h + 4} preserveAspectRatio="none" />
              : <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="4" fill={`url(#${pre}-parch)`} class="ba-plate" />}
            <text x={p.textX} y={p.nameY} class="ba-name" style={{ fontSize: `${p.nameSize}px` }}>{c.name}</text>
            {p.sumSize > 0 && <text x={p.textX} y={p.sumY} class="ba-sum" style={{ fontSize: `${p.sumSize}px` }}>{c.summary}</text>}
          </g>
        );
      })}
    </g>
  );
}, sameArt);
