// 重绘版图（prefs.boardStyle = 'redrawn'）的素材判断与名牌文字：纯函数，测试里也能用。渲染见 BoardArt.tsx，计划见 docs/BOARD-REDRAW.md。
// 素材清单 scripts/artgen/board-assets.json：格子插画按格子种类（SpaceDef.kind）合并成一张，键 "<版图>/<kind>"；
// 另有底纹 "<版图>/ground"、框饰 "<版图>/border|plate|corner"。是否已经画好看 art-manifest.ts 的 ART_BOARD。
// 回退规则：
//   - 这块版图还没有重绘方案，或者一张格子插画都没有 → 整块用经典底图（返回 null）；
//   - 某种格子还没画 → 这些格子仍用经典底图裁出来的那一块（cell.art = null）；
//   - 底纹、框饰没画 → 用 SVG 手绘的兜底（苔绿渐变底、羊皮纸名牌、描边）。
import { ART_BOARD } from '../art-manifest';
import { SPACE } from '../../data';
import type { SpaceDef } from '../../data/types';
import { WOODLAND_EXTRA, WOODLAND_RECTS } from './woodland-layout';

type Rect = [number, number, number, number];
/** 有重绘方案的版图（目前只有林地在试画） */
export type RedrawBoard = 'woodland';
const LAYOUT: Record<RedrawBoard, { rects: Record<string, Rect>; extra: Record<string, Rect[]> }> = {
  woodland: { rects: WOODLAND_RECTS, extra: WOODLAND_EXTRA },
};
export const REDRAW_BOARDS = Object.keys(LAYOUT) as RedrawBoard[];

/** 边框饰条（"<版图>/border"）的宽高比：board-gen.ts 后处理把它拼成可无缝平铺的这个比例 */
export const STRIP_RATIO = 8;

export const boardArtHref = (board: string, id: string) => `/art/board-redraw/${board}/${id}.webp`;

export interface RedrawCell {
  id: string;
  /** 主矩形（插画裁进这里）与拐角格伸出去的附加区（用底纹补齐，外轮廓连成一体） */
  rect: Rect; extra: Rect[];
  /** 格子插画；null = 还没画，这一格退回经典底图 */
  art: string | null;
  name: string; summary: string;
}
export interface RedrawPlan {
  board: RedrawBoard;
  ground: string | null;
  border: string | null; plate: string | null; corner: string | null;
  cells: RedrawCell[];
}

/** 规则摘要（名牌第二行）：完整规则文字悬停格子时看 */
const SUMMARY: Record<string, string> = {
  woodland_entrance: '抽 1 张 · 通往森林',
  faerie_village: '+1 命运 · 抽 1 张',
  blasted_heath: '抽 1 张 · 禁用命运',
  bog: '必抽 1 张 · 掷骰 -1',
  swampland: '必抽 1 张 · 陷沼泽',
  faerie_ring: '恢复 1 命运 · 掷骰',
  witch_tree: '掷骰：偶顺奇逆',
  crossroads: '掷 2 骰 · 比力+技',
  mystic_glen: '掷 2 骰 · 抽差值张',
  mabs_lair: '与玛布女王战斗',
  meeting_with_destiny: '结算路途天命',
};

/** 名牌上的规则摘要：有手写的用手写的，抽牌格写“抽 N 张”，其余取规则第一句（最多 10 个字） */
export function ruleSummary(sp: Pick<SpaceDef, 'kind' | 'text' | 'draw'>): string {
  if (SUMMARY[sp.kind]) return SUMMARY[sp.kind];
  if (sp.draw) return `抽 ${sp.draw} 张`;
  const first = sp.text.split(/[。：；\n]/)[0];
  return first.length > 10 ? first.slice(0, 9) + '…' : first;
}

/** 某块版图的重绘方案；null = 整块用经典底图 */
export function redrawPlan(board: string, has: (key: string) => boolean = (k) => ART_BOARD.has(k)): RedrawPlan | null {
  const lay = LAYOUT[board as RedrawBoard];
  if (!lay) return null;
  const opt = (id: string) => (has(`${board}/${id}`) ? boardArtHref(board, id) : null);
  const cells = Object.entries(lay.rects).map(([id, rect]): RedrawCell => {
    const sp = SPACE[id];
    const kind = sp?.kind ?? id;
    return { id, rect, extra: lay.extra[id] ?? [], art: opt(kind), name: sp?.name ?? id, summary: sp ? ruleSummary(sp) : '' };
  });
  if (!cells.some((c) => c.art)) return null;
  return { board: board as RedrawBoard, ground: opt('ground'), border: opt('border'), plate: opt('plate'), corner: opt('corner'), cells };
}

/** 当前设置下这块版图是否画重绘版（素材不够时自动退回经典） */
export const redrawnOn = (style: string | undefined, board: string | undefined): boolean => style === 'redrawn' && !!board && !!redrawPlan(board);

type Pt = [number, number];
const deg = (a: Pt, b: Pt) => Math.round((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI);
/** 一圈轮廓（顺时针）的每条边：起点、长度、方向角；边框饰条沿边平铺，右手边（饰条的 +y）朝里 */
export const loopEdges = (loop: Pt[]) => loop.map((p, i) => {
  const q = loop[(i + 1) % loop.length];
  return { x: p[0], y: p[1], len: Math.hypot(q[0] - p[0], q[1] - p[1]), angle: deg(p, q) };
});
/** 一圈轮廓的凸角（右转）：角花默认朝左上，转 angle 度（出边方向）摆到这个角上；凹角不放角花 */
export const loopCorners = (loop: Pt[]) => loop.flatMap((p, i) => {
  const a = loop[(i - 1 + loop.length) % loop.length], b = loop[(i + 1) % loop.length];
  const cross = (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]);
  return cross > 0 ? [{ x: p[0], y: p[1], angle: deg(p, b) }] : [];
});

/**
 * 转正：版图在屏幕上整体转了 up 度（全景里上边两块转 180°，再加玩家的旋转），格子插画和名牌反着转回来，
 * 屏幕上永远是正的。返回转正后（以矩形中心为原点）的宽高：转 90° / 270° 时宽高对调。
 */
export function uprightBox(r: Rect, up: number): { cx: number; cy: number; w: number; h: number } {
  const w = r[2] - r[0], h = r[3] - r[1];
  const side = (((up % 360) + 360) % 360) % 180 === 90;
  return { cx: (r[0] + r[2]) / 2, cy: (r[1] + r[3]) / 2, w: side ? h : w, h: side ? w : h };
}
