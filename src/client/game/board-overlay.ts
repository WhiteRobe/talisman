// 主版图覆盖区（龙之国度、大灾变）的重绘：开了这两个扩展时，在重绘主版图风景上叠一层“覆盖风景”，名牌显示覆盖后的格名。
// 纯数据 / 纯函数（渲染层 board-art.ts、清单 scripts/artgen/board-manifest.ts 和测试共用），计划见 docs/BOARD-REDRAW.md 第 8 节。
//
// 覆盖了哪些格子（格子 id 不变，只换地点）：
//   龙之国度（dragonOverlay = 'realm'）：内域 8 格 + 谕令王冠全部换掉 → 重画一整张中心图（spot 'realm'），和主版图中心图同位置、同羽化。
//   大灾变（packs 含 cataclysm）：整块主版图换成大灾变版图，但 49 格里地点真正变了的只有 7 格（其余同名同地，只改了规则文字）：
//     中圈 m1 黑骑士 → 城堡、m3 丘陵 → 树林、m13 树林 → 沙漠、m15 城堡 → 丘陵；内域 i2 吸血鬼之塔 → 冰霜尖塔、i5 狼人巢穴 → 变异者巢穴、i6 死神 → 巫妖。
//     内域三格：重画一整张中心图（spot 'cataclysm-center'）；中圈四格按主版图展开横条的几何，每个 16:9 窗口放得下的放一起
//     （m1、m3 各一个窗口——m3 一半在右上拐角里，横条上和 m1 隔得太远；左边 m13 + m15 一个窗口 → 'cataclysm-left'），
//     拿已画好的主版图横条做底图让 Codex 只改这几格，再弯回贴上。
//   两个都开时内域按龙之国度（同 engine/stats.ts 的 spaceAt：龙之国度优先），中圈照样贴大灾变那两块。
// 另有两类“修补”覆盖（pack = 'base'，不管开没开扩展，重绘主版图上一律贴，画好就用）：
//   四个角块（kind = 'corner'，spot corner-tl / tr / br / bl）：主版图外圈四角（村庄、礼拜堂、城市、酒馆）连同角上相邻的三格。
//     横条弯回原形时，拐角是绕“内域角点往里退 r0”放射的超椭圆环，外角离放射中心最远（约 1.76 倍半带宽），切向被拉宽；
//     横条上 Codex 只画到约 0.9 倍带宽，外角还要再往外取 0.36 倍，只能靠外缘压缩硬拉——两样叠在一起，角格的房子、田地被扯成长条。
//     所以四个角不走横条，直接按版图坐标画一张方图：rect 这块版图顺时针转 rot × 90°，把版图外角转到画面右下角（四个角朝向一致），
//     后处理转回来、按格子羽化贴上（外缘不羽化）。
//   桥（spot bridge，kind = 'patch'）：外圈哨兵（o4）过风暴河通到中圈（m3）的桥。横条上第一轮只画到河边，没有跨过去；
//     按横条窗口重画哨兵格 + 河面 + 对岸落脚那一截（BRIDGE_LANDING），要求桥完整横跨河面、两头接上两岸的路。
//     画在大灾变 m3 patch 之后（大灾变把 m3 换成树林，桥头照样落在岸边那一截上）。全版图只有这一处过河点（中圈进内域走威能之门，没有河）。
// 素材键：main/<spot>-<a|b|c>（跟着主版图选的风景 scene-a/b/c 走；对应那张没画好就不贴，名牌照样换名字）。
import { CATACLYSM_SPACES, DRAGON_REALM_SPACES, SPACE } from '../../data';
import type { SpaceDef } from '../../data/types';
import { BOARD_H, BOARD_W, MAIN_ART_EXTRA, RECTS } from './layout';

type Rect = [number, number, number, number];

/** 主版图的内域（内圈 + 王冠）：展开横条不展开它，单独画中心图 */
export const MAIN_INNER: Rect = [515, 510, 1980, 1185];
/** 主版图扫描图里有画的范围（同 BoardMap 的 MAIN_FRAME） */
export const MAIN_CONTENT: Rect = [16, 26, BOARD_W - 28, BOARD_H - 26];
/** 中心图的羽化宽度（版图像素） */
export const CENTER_FEATHER = 48;
/** 中心图的位置：内域外扩 margin 再补成 16:9（中心对齐） */
export function centerRect(inner: Rect, margin = 60): Rect {
  const w = inner[2] - inner[0] + margin * 2, h = Math.max(inner[3] - inner[1] + margin * 2, Math.round((w * 9) / 16));
  const W = Math.max(w, Math.round((h * 16) / 9));
  const cx = (inner[0] + inner[2]) / 2, cy = (inner[1] + inner[3]) / 2;
  return [Math.round(cx - W / 2), Math.round(cy - h / 2), Math.round(cx - W / 2) + W, Math.round(cy - h / 2) + h];
}
export const MAIN_CENTER_RECT = centerRect(MAIN_INNER);

/** realm / cataclysm：开了扩展才贴；base：修补基础版图（角块、桥），重绘主版图上一律贴 */
export type OverlayPack = 'realm' | 'cataclysm' | 'base';
export interface OverlaySpot {
  id: string; pack: OverlayPack;
  /** center：整张中心图（贴在 MAIN_CENTER_RECT，羽化同主版图中心图）；patch：几格，按展开横条的窗口画、弯回、按格子羽化；corner：按版图坐标画的方图（转 rot），按格子羽化 */
  kind: 'center' | 'patch' | 'corner';
  /** 这块覆盖风景里重画的格子（扩展：换了地点的格子） */
  cells: string[];
  /** 羽化蒙版的范围（缺省 = cells 的矩形并集）；桥另加对岸落脚那一截 */
  area?: Rect[];
  /** 贴在主版图上的位置（素材就是这么大） */
  rect: Rect;
  /** corner：生成画布 = rect 这块版图顺时针转 rot × 90°（版图外角转到画面右下角） */
  rot?: number;
  /**
   * 左右两侧拉长的淡入淡出（版图 x）：[x0, x1] 透明 → 不透明、[x2, x3] 不透明 → 透明，蒙版先铺满 [x0, x3]。
   * 桥：重画图和两边相邻格的河岸、土路高低对不齐，14 像素的羽化压在金线下面也看得出断口，拉长成 60–70 像素的渐变，两边慢慢融过去
   */
  fade?: [number, number, number, number];
}
/** patch 的贴图范围：几格的外接矩形外扩这么多（羽化在这段里走完） */
export const PATCH_MARGIN = 48;
/** patch 的羽化（高斯模糊半径，版图像素）：格子边线上一半透明，正好压在金线下面 */
export const PATCH_BLUR = 14;
const cellRects = (id: string): Rect[] => [RECTS[id], ...(MAIN_ART_EXTRA[id] ?? [])];
function patchRect(cells: string[]): Rect {
  return areaRect(cells.flatMap(cellRects));
}
function areaRect(rs: Rect[]): Rect {
  return [
    Math.max(MAIN_CONTENT[0], Math.min(...rs.map((r) => r[0])) - PATCH_MARGIN), Math.max(MAIN_CONTENT[1], Math.min(...rs.map((r) => r[1])) - PATCH_MARGIN),
    Math.min(MAIN_CONTENT[2], Math.max(...rs.map((r) => r[2])) + PATCH_MARGIN), Math.min(MAIN_CONTENT[3], Math.max(...rs.map((r) => r[3])) + PATCH_MARGIN),
  ];
}
export const overlayCellRects = cellRects;
/** 一个覆盖区重画的范围（羽化蒙版画在这些矩形上） */
export const overlayArea = (s: Pick<OverlaySpot, 'cells' | 'area'>): Rect[] => s.area ?? s.cells.flatMap(cellRects);
/**
 * 羽化蒙版用的矩形：贴着版图外缘（离有效范围 ≤ 24）的边一直伸到图边，外缘那一侧不羽化（否则外缘会透出底下被拉伸的风景）。
 */
export function overlayMaskRects(s: Pick<OverlaySpot, 'cells' | 'area'>): Rect[] {
  const E = 24, [cx0, cy0, cx1, cy1] = MAIN_CONTENT;
  return overlayArea(s).map((r): Rect => [r[0] - cx0 <= E ? 0 : r[0], r[1] - cy0 <= E ? 0 : r[1], cx1 - r[2] <= E ? BOARD_W : r[2], cy1 - r[3] <= E ? BOARD_H : r[3]]);
}

// ---- 角块 ----
export type CornerAt = 'tl' | 'tr' | 'br' | 'bl';
/** 每个角重画的格子：角格 + 落在拐角放射区（内域角点往里退 r0 那个象限）里的相邻格——横向 1 格、纵向 2 格 */
export const CORNER_CELLS: Record<CornerAt, string[]> = {
  tl: ['o0', 'o1', 'o23', 'o22'], tr: ['o6', 'o5', 'o7', 'o8'], br: ['o12', 'o13', 'o11', 'o10'], bl: ['o18', 'o17', 'o19', 'o20'],
};
/** 顺时针转几个 90° 能把这个角转到右下：左上 180°、右上 90°、右下不转、左下 270° */
export const CORNER_ROT: Record<CornerAt, number> = { tl: 2, tr: 1, br: 0, bl: 3 };
/** 角块的位置：几格的外接矩形外扩 PATCH_MARGIN、裁进有效范围，再朝版图里面补成正方形（Codex 的 1:1 画幅） */
function cornerRect(at: CornerAt): Rect {
  const [x0, y0, x1, y1] = patchRect(CORNER_CELLS[at]);
  const side = Math.max(x1 - x0, y1 - y0);
  const left = at === 'tl' || at === 'bl', top = at === 'tl' || at === 'tr';
  return [left ? x0 : x1 - side, top ? y0 : y1 - side, left ? x0 + side : x1, top ? y0 + side : y1];
}
/**
 * 版图上一点在角块生成画布上的位置（0–1）：rect 内的局部坐标顺时针转 rot 次。
 * 后处理（OVERLAY_PY corner）是反过来：生成图逆时针转 rot × 90° 回到版图朝向。
 */
export function cornerCanvasPt(rect: Rect, rot: number, x: number, y: number): [number, number] {
  let w = rect[2] - rect[0], h = rect[3] - rect[1], px = x - rect[0], py = y - rect[1];
  for (let k = 0; k < ((rot % 4) + 4) % 4; k++) { [px, py] = [h - py, px]; [w, h] = [h, w]; }
  return [px / w, py / h];
}

// ---- 桥 ----
/** 桥在对岸（中圈 m3）落脚的那一截：河岸 + 桥头接上中圈的路。只占 m3 靠河的上半，开大灾变时 m3 的树林大半还在 */
export const BRIDGE_LANDING: Rect = [1520, 296, 1760, 410];
/** 桥在示意图上的走向：哨兵格中心 → 过河 → m3 中心（中圈的路） */
/** 桥那张图左右两侧的渐变范围（贴图 rect 是 o4 左右各外扩 48；桥身在 1490–1745 之间不碰渐变带；右边起点再往外，免得透出 scene-c 原来那座桥的影子） */
export const BRIDGE_FADE: [number, number, number, number] = [RECTS.o4[0] - 42, RECTS.o4[0] + 28, RECTS.o4[2] - 17, RECTS.o4[2] + 46];
export const BRIDGE_LINE: [[number, number], [number, number]] = [[1610, 165], [1649, 403]];

/** 大灾变版图上地点真正变了的格子（英文名不同；同名格只改了规则文字，画面不用动） */
export const CATACLYSM_RENAMED: string[] = CATACLYSM_SPACES.filter((s) => SPACE[s.id] && SPACE[s.id].en !== s.en).map((s) => s.id);

/** 画的顺序：中圈 patch 先贴，中心图最后（中心图的羽化带盖在 patch 上面，和主版图本身的叠法一致） */
export const OVERLAY_SPOTS: OverlaySpot[] = [
  ...(['tl', 'tr', 'br', 'bl'] as CornerAt[]).map((at): OverlaySpot => ({ id: `corner-${at}`, pack: 'base', kind: 'corner', cells: CORNER_CELLS[at], rect: cornerRect(at), rot: CORNER_ROT[at] })),
  { id: 'cataclysm-m1', pack: 'cataclysm', kind: 'patch', cells: ['m1'], rect: patchRect(['m1']) },
  { id: 'cataclysm-m3', pack: 'cataclysm', kind: 'patch', cells: ['m3'], rect: patchRect(['m3']) },
  { id: 'cataclysm-left', pack: 'cataclysm', kind: 'patch', cells: ['m13', 'm15'], rect: patchRect(['m13', 'm15']) },
  // 桥在大灾变 m3 之后贴：桥头那一截盖在 m3 上
  { id: 'bridge', pack: 'base', kind: 'patch', cells: ['o4'], area: [RECTS.o4, BRIDGE_LANDING], rect: areaRect([RECTS.o4, BRIDGE_LANDING]), fade: BRIDGE_FADE },
  { id: 'cataclysm-center', pack: 'cataclysm', kind: 'center', cells: ['i2', 'i5', 'i6'], rect: MAIN_CENTER_RECT },
  { id: 'realm', pack: 'realm', kind: 'center', cells: DRAGON_REALM_SPACES.map((s) => s.id), rect: MAIN_CENTER_RECT },
];
export const OVERLAY_SPOT: Record<string, OverlaySpot> = Object.fromEntries(OVERLAY_SPOTS.map((s) => [s.id, s]));

export interface OverlayFlags { realm?: boolean; cataclysm?: boolean }
/** 当前要贴哪些覆盖风景（按画的顺序）：角块和桥（base）一律贴；两个扩展都开时内域只贴龙之国度 */
export function activeOverlays(f: OverlayFlags): string[] {
  return OVERLAY_SPOTS.filter((s) => (s.pack === 'base' ? true : s.pack === 'realm' ? !!f.realm : !!f.cataclysm && !(s.kind === 'center' && f.realm))).map((s) => s.id);
}
/** 覆盖素材的 id：<spot>-<a|b|c>（主版图风景 scene-a/b/c 对应的那张） */
export const overlayArtId = (spot: string, sceneId: string) => `${spot}-${sceneId.replace(/^scene-/, '')}`;

const REALM: Record<string, SpaceDef> = Object.fromEntries(DRAGON_REALM_SPACES.map((s) => [s.id, s]));
const CX: Record<string, SpaceDef> = Object.fromEntries(CATACLYSM_SPACES.map((s) => [s.id, s]));
/** 覆盖后的格子（名牌用）：龙之国度 > 大灾变 > 基础版图；同 spaceAt，但不管地形牌（地形牌另有 SVG 标签） */
export function overlaySpace(id: string, f: OverlayFlags): SpaceDef | undefined {
  return (f.realm && REALM[id]) || (f.cataclysm && CX[id]) || SPACE[id];
}
