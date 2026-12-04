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

export type OverlayPack = 'realm' | 'cataclysm';
export interface OverlaySpot {
  id: string; pack: OverlayPack;
  /** center：整张中心图（贴在 MAIN_CENTER_RECT，羽化同主版图中心图）；patch：中圈几格，按展开横条弯回、按格子羽化 */
  kind: 'center' | 'patch';
  /** 这块覆盖风景里换了地点的格子 */
  cells: string[];
  /** 贴在主版图上的位置（素材就是这么大） */
  rect: Rect;
}
/** patch 的贴图范围：几格的外接矩形外扩这么多（羽化在这段里走完） */
export const PATCH_MARGIN = 48;
/** patch 的羽化（高斯模糊半径，版图像素）：格子边线上一半透明，正好压在金线下面 */
export const PATCH_BLUR = 14;
const cellRects = (id: string): Rect[] => [RECTS[id], ...(MAIN_ART_EXTRA[id] ?? [])];
function patchRect(cells: string[]): Rect {
  const rs = cells.flatMap(cellRects);
  return [
    Math.max(MAIN_CONTENT[0], Math.min(...rs.map((r) => r[0])) - PATCH_MARGIN), Math.max(MAIN_CONTENT[1], Math.min(...rs.map((r) => r[1])) - PATCH_MARGIN),
    Math.min(MAIN_CONTENT[2], Math.max(...rs.map((r) => r[2])) + PATCH_MARGIN), Math.min(MAIN_CONTENT[3], Math.max(...rs.map((r) => r[3])) + PATCH_MARGIN),
  ];
}
export const overlayCellRects = cellRects;

/** 大灾变版图上地点真正变了的格子（英文名不同；同名格只改了规则文字，画面不用动） */
export const CATACLYSM_RENAMED: string[] = CATACLYSM_SPACES.filter((s) => SPACE[s.id] && SPACE[s.id].en !== s.en).map((s) => s.id);

/** 画的顺序：中圈 patch 先贴，中心图最后（中心图的羽化带盖在 patch 上面，和主版图本身的叠法一致） */
export const OVERLAY_SPOTS: OverlaySpot[] = [
  { id: 'cataclysm-m1', pack: 'cataclysm', kind: 'patch', cells: ['m1'], rect: patchRect(['m1']) },
  { id: 'cataclysm-m3', pack: 'cataclysm', kind: 'patch', cells: ['m3'], rect: patchRect(['m3']) },
  { id: 'cataclysm-left', pack: 'cataclysm', kind: 'patch', cells: ['m13', 'm15'], rect: patchRect(['m13', 'm15']) },
  { id: 'cataclysm-center', pack: 'cataclysm', kind: 'center', cells: ['i2', 'i5', 'i6'], rect: MAIN_CENTER_RECT },
  { id: 'realm', pack: 'realm', kind: 'center', cells: DRAGON_REALM_SPACES.map((s) => s.id), rect: MAIN_CENTER_RECT },
];
export const OVERLAY_SPOT: Record<string, OverlaySpot> = Object.fromEntries(OVERLAY_SPOTS.map((s) => [s.id, s]));

export interface OverlayFlags { realm?: boolean; cataclysm?: boolean }
/** 当前要贴哪些覆盖风景（按画的顺序）；两个都开时内域只贴龙之国度 */
export function activeOverlays(f: OverlayFlags): string[] {
  return OVERLAY_SPOTS.filter((s) => (s.pack === 'realm' ? !!f.realm : !!f.cataclysm && !(s.kind === 'center' && f.realm))).map((s) => s.id);
}
/** 覆盖素材的 id：<spot>-<a|b|c>（主版图风景 scene-a/b/c 对应的那张） */
export const overlayArtId = (spot: string, sceneId: string) => `${spot}-${sceneId.replace(/^scene-/, '')}`;

const REALM: Record<string, SpaceDef> = Object.fromEntries(DRAGON_REALM_SPACES.map((s) => [s.id, s]));
const CX: Record<string, SpaceDef> = Object.fromEntries(CATACLYSM_SPACES.map((s) => [s.id, s]));
/** 覆盖后的格子（名牌用）：龙之国度 > 大灾变 > 基础版图；同 spaceAt，但不管地形牌（地形牌另有 SVG 标签） */
export function overlaySpace(id: string, f: OverlayFlags): SpaceDef | undefined {
  return (f.realm && REALM[id]) || (f.cataclysm && CX[id]) || SPACE[id];
}
