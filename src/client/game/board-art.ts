// 重绘版图（prefs.boardStyle = 'redrawn'，方案 B：连续风景 + 细格线）的素材判断、名牌文字与几何：纯函数，测试里也能用。
// 渲染见 BoardArt.tsx，计划见 docs/BOARD-REDRAW.md，素材清单 scripts/artgen/board-assets.json。
// 每块版图一张连续风景（"<版图>/scene-a|b|c" 三张候选，尺寸与经典底图一致），外加可选的名牌底图 "<版图>/plate"；
// 是否已经画好看 art-manifest.ts 的 ART_BOARD。
// 风景用哪张：版图画风（成就奖励 board:mist|warm|autumn → scene-b|a|c，见 shared/rewards.ts 的 BOARD_SCENE；没解锁的退回晨雾 B）
//   > SCENE_PICK 里给这块版图定下的 > DEFAULT_SCENE（B）> 第一张已画好的；
//   开发模式下 prefs.boardPlaceholder：用经典底图当风景占位（SCENE_PLACEHOLDER），先看格线和名牌效果。
// 回退：这块版图还没有重绘方案，或者一张风景都没有（也没开占位）→ 整块用经典底图（返回 null）；名牌底图（所有版图共用一张）没画 → SVG 羊皮纸。
import { ART_BOARD } from '../art-manifest';
import { SPACE } from '../../data';
import type { SpaceDef } from '../../data/types';
import { WOODLAND_EXTRA, WOODLAND_RECTS } from './woodland-layout';
import { CITY_EXTRA, CITY_RECTS } from './city-layout';
import { DUNGEON_EXTRA, DUNGEON_RECTS } from './dungeon-layout';
import { HIGHLAND_EXTRA, HIGHLAND_RECTS } from './highland-layout';
import { MAIN_ART_EXTRA, RECTS as MAIN_RECTS } from './layout';
import { TOWER_RECTS } from './tower-layout';
import { OVERLAY_SPOT, overlayArtId } from './board-overlay';

type Rect = [number, number, number, number];
/** 有重绘方案的版图：四块角落版图 + 主版图 + 龙之塔（没有扫描图，经典画法是 SVG 自绘；重绘是一张塔顶俯视图）。深渊国度已是单格插画，不在此列 */
export type RedrawBoard = 'woodland' | 'city' | 'dungeon' | 'highland' | 'main' | 'tower';
const LAYOUT: Record<RedrawBoard, { rects: Record<string, Rect>; extra: Record<string, Rect[]> }> = {
  woodland: { rects: WOODLAND_RECTS, extra: WOODLAND_EXTRA },
  city: { rects: CITY_RECTS, extra: CITY_EXTRA },
  dungeon: { rects: DUNGEON_RECTS, extra: DUNGEON_EXTRA },
  highland: { rects: HIGHLAND_RECTS, extra: HIGHLAND_EXTRA },
  main: { rects: MAIN_RECTS, extra: MAIN_ART_EXTRA },
  // 覆盖板模式的格子 id（塔底 i0、塔顶 crown）；王冠挑战时 BoardMap 传 CHALLENGE_TOWER_RECTS（同几何，dt0 / dt15）
  tower: { rects: TOWER_RECTS, extra: {} },
};
export const REDRAW_BOARDS = Object.keys(LAYOUT) as RedrawBoard[];

/** 每块版图的风景候选（board-manifest.ts 按这个列表出清单） */
export const SCENE_IDS = ['scene-a', 'scene-b', 'scene-c'] as const;
/** 指定的画风这块版图还没画好时的缺省：某块版图想换缺省就写进来；没写就用 DEFAULT_SCENE */
export const SCENE_PICK: Partial<Record<RedrawBoard, string>> = {};
/** 缺省风景：B 晨雾（免费的那档画风） */
export const DEFAULT_SCENE = 'scene-b';
/** 用经典底图当风景占位（开发模式的调试开关 prefs.boardPlaceholder） */
export const SCENE_PLACEHOLDER = 'classic';

export const boardArtHref = (board: string, id: string) => `/art/board-redraw/${board}/${id}.webp`;

export interface RedrawCell {
  id: string;
  /** 主矩形与拐角格伸出去的附加区（格线描它们的并集轮廓） */
  rect: Rect; extra: Rect[];
  name: string; summary: string;
  /** 名牌往右让出的距离（格子左上角有指引徽章时，名牌挪到徽章右边，别被盖住） */
  indent: number;
}
/** 叠在风景上的覆盖风景（龙之国度 / 大灾变，见 board-overlay.ts）：带透明羽化边的图，贴在 rect */
export interface RedrawOverlay { id: string; href: string; rect: Rect }
export interface RedrawPlan {
  board: RedrawBoard;
  /** 连续风景图；null = 占位，用经典底图 */
  scene: string | null;
  /** 用的是哪张候选（占位时是 'classic'） */
  sceneId: string;
  plate: string | null;
  cells: RedrawCell[];
  /** 覆盖风景（按画的顺序；只有和当前风景同一档画风的那张画好了才贴） */
  overlays: RedrawOverlay[];
}
/** redrawPlan 的可选项：rects 换一套格子（同几何不同 id，龙之塔的王冠挑战）；space 换成覆盖后的格子（名牌的名字和摘要跟着换）；summary 指定摘要；overlays 要贴的覆盖风景 */
export interface RedrawOpts {
  rects?: Record<string, Rect>;
  space?: (id: string) => SpaceDef | undefined;
  summary?: (id: string) => string | undefined;
  overlays?: string[];
  /** 名牌往右让出的距离（版图图片坐标）：主版图上有指引徽章的格子 */
  indent?: (id: string) => number;
}

/** 规则摘要（放大后名牌第二行）：完整规则文字悬停格子时看 */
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
  // 城市
  city_gate: '买卖通缉令', town_square: '移来 1 张牌', armoury: '买武器防具', stables: '买坐骑', magic_emporium: '买魔法物品',
  rogues_guild: '拜访牧师或会长', wharf: '付 1 金 · 渡海', soothsayer: '付金币补命运', jail: '掷骰越狱', high_temple: '掷骰祈祷',
  // 地下城
  library: '掷骰翻开古籍', kitchen: '可掷骰吃东西', monster_pit: '掷骰定抽牌数',
  // 高地
  ruined_mine: '掷骰 · 矿井遭遇', glacier: '掷 2 骰 · 比力+技', lost_city: '掷 2 骰 · 寻宝',
  // 主版图
  village: '铁匠·治疗师·神秘人', city: '医生·炼金·女魔法师', desert: '失 1 命 · 抽 1 张', sentinel: '抽 1 张 · 守桥',
  portal: '抽 1 张 · 通往内域', cursed_glade: '抽 1 张 · 禁用物品', runes: '抽 1 张 · 敌骰 +2', chasm: '掷骰 · 可能失命',
  warlock: '掷骰接任务', mines: '掷 3 骰 · 传送', crypt: '掷 3 骰 · 传送', valley_of_fire: '持护符才能进入', crown: '施放谕令',
  // 龙之国度
  dr_mines: '掷 3 骰 · 传送', dr_vampire: '掷骰 · 被吸走生命', dr_hatchery: '与幼龙逐一战斗', dr_hydra: '与九头蛇龙战斗',
  dr_covetous: '比骰 · 输了弃金', dr_crypt: '掷 3 骰 · 传送', dr_crown: '与龙王对决',
  // 大灾变
  cx_village: '拜访居民', cx_graveyard: '拜访居民', cx_chapel: '拜访居民', cx_city: '拜访居民', cx_tavern: '拜访居民', cx_castle: '拜访居民',
  cx_sentinel: '抽 1 张 · 守桥', cx_crags: '掷骰 · 可能迷路', cx_forest: '掷骰 · 可能迷路', cx_portal: '抽 1 张 · 通往内域',
  cx_cursed_glade: '抽 2 张 · 禁用物品', cx_runes: '抽 2 张 · 敌骰 +2', cx_chasm: '弃 1 物品或随从', cx_warlock: '抽术士任务',
  cx_desert: '失 1 命 · 抽 2 张', cx_oasis: '+1 命 · 抽 1 张', cx_temple: '掷 2 骰祈祷', cx_plain_of_peril: '与在场角色战斗',
  cx_frozen_spire: '掷骰失命或停留', cx_pits: '与雪兽战斗', cx_mutants_den: '与变异者战斗', cx_lich: '掷骰失命', cx_crown: '结算替代结局',
};

/** 名牌上的规则摘要：有手写的用手写的，抽牌格写“抽 N 张”，其余取规则第一句（最多 10 个字） */
export function ruleSummary(sp: Pick<SpaceDef, 'kind' | 'text' | 'draw'>): string {
  if (SUMMARY[sp.kind]) return SUMMARY[sp.kind];
  if (sp.draw) return `抽 ${sp.draw} 张`;
  const first = sp.text.split(/[。：；\n]/)[0];
  return first.length > 10 ? first.slice(0, 9) + '…' : first;
}

const hasArt = (k: string) => ART_BOARD.has(k);

/** 这块版图已经画好的风景候选 */
export const sceneChoices = (board: string, has: (key: string) => boolean = hasArt): string[] => (LAYOUT[board as RedrawBoard] ? SCENE_IDS.filter((id) => has(`${board}/${id}`)) : []);

/** 名牌底图：所有版图共用一张（清单里只在林地出一条 plate）；某块版图自己有 plate 就优先用自己的 */
function plateOf(board: string, has: (key: string) => boolean): string | null {
  const b = [board, ...REDRAW_BOARDS].find((x) => has(`${x}/plate`));
  return b ? boardArtHref(b, 'plate') : null;
}

/** 某块版图的重绘方案；null = 整块用经典底图。pick = 版图画风对应的风景 id（或 SCENE_PLACEHOLDER） */
export function redrawPlan(board: string, has: (key: string) => boolean = hasArt, pick?: string, opts: RedrawOpts = {}): RedrawPlan | null {
  const lay = LAYOUT[board as RedrawBoard];
  if (!lay) return null;
  const ready = sceneChoices(board, has);
  const sceneId = pick === SCENE_PLACEHOLDER ? SCENE_PLACEHOLDER
    : [pick, SCENE_PICK[board as RedrawBoard], DEFAULT_SCENE].find((id): id is string => !!id && ready.includes(id)) ?? ready[0];
  if (!sceneId) return null;
  const cells = Object.entries(opts.rects ?? lay.rects).map(([id, rect]): RedrawCell => {
    const sp = opts.space ? opts.space(id) : SPACE[id];
    return { id, rect, extra: lay.extra[id] ?? [], name: sp?.name ?? id, summary: opts.summary?.(id) ?? (sp ? ruleSummary(sp) : ''), indent: opts.indent?.(id) ?? 0 };
  });
  // 覆盖风景跟着风景的画风走（scene-b → <spot>-b）；占位时不贴
  const overlays = sceneId === SCENE_PLACEHOLDER ? [] : (opts.overlays ?? []).flatMap((spot): RedrawOverlay[] => {
    const s = OVERLAY_SPOT[spot], id = overlayArtId(spot, sceneId);
    return s && has(`${board}/${id}`) ? [{ id, href: boardArtHref(board, id), rect: s.rect }] : [];
  });
  return {
    board: board as RedrawBoard,
    scene: sceneId === SCENE_PLACEHOLDER ? null : boardArtHref(board, sceneId),
    sceneId,
    plate: plateOf(board, has),
    cells,
    overlays,
  };
}

/** 当前设置下这块版图是否画重绘版（素材不够时自动退回经典） */
export const redrawnOn = (style: string | undefined, board: string | undefined, pick?: string): boolean => style === 'redrawn' && !!board && !!redrawPlan(board, hasArt, pick);

/**
 * 转正：版图在屏幕上整体转了 up 度（全景里上边两块转 180°，再加玩家的旋转），名牌反着转回来，
 * 屏幕上永远是正的。返回转正后（以矩形中心为原点）的宽高：转 90° / 270° 时宽高对调。
 */
export function uprightBox(r: Rect, up: number): { cx: number; cy: number; w: number; h: number } {
  const w = r[2] - r[0], h = r[3] - r[1];
  const side = (((up % 360) + 360) % 360) % 180 === 90;
  return { cx: (r[0] + r[2]) / 2, cy: (r[1] + r[3]) / 2, w: side ? h : w, h: side ? w : h };
}

/** 名牌字号（版图图片坐标）：格子名 / 规则摘要 */
export const PLATE_FONT = { name: 17, sum: 12.5 } as const;
/** 名牌离格子边的距离、名牌内边距 */
const PLATE_INSET = 9, PLATE_PAD = 7;
/**
 * 屏幕上每个版图像素至少有这么多 CSS 像素时，名牌下多显示一行规则摘要（摘要字号在屏幕上约 ≥ 11px，格子约 ≥ 180px 宽）。
 * 1600×1000 窗口里单看林地 ×1 时约 0.6，放大到 ×1.5 左右开始显示；全景里林地缩得更小，要放得更大才显示。
 */
export const DETAIL_ZOOM = 0.9;
/** 一行字的大致宽度：汉字按 1 个字号，数字、字母、空格、标点按半个 */
export const textWidth = (s: string, size: number) => [...s].reduce((w, ch) => w + (/[⺀-￿]/.test(ch) ? 1 : 0.55), 0) * size;

/**
 * 名牌的位置：转正后的格子左上角（转正 = 绕格子中心转 -up 度，所以版图怎么转名牌都在屏幕上这格的左上角、文字朝上）。
 * 坐标都在“转正坐标系”里（BoardArt 外面套 rotate(-up, cx, cy)）。detail：多一行规则摘要；名牌不超过格子宽度。
 */
export function plateBox(r: Rect, up: number, name: string, summary: string, detail: boolean, indent = 0) {
  const b = uprightBox(r, up);
  // 让出左上角的指引徽章（格子太窄时最多让到只剩一半宽）
  const ind = Math.max(0, Math.min(indent, b.w / 2 - PLATE_INSET));
  const maxW = b.w - PLATE_INSET * 2 - ind;
  const showSum = detail && !!summary;
  const nameSize = Math.min(PLATE_FONT.name, (maxW - PLATE_PAD * 2) / Math.max(1, textWidth(name, 1)));
  const sumSize = showSum ? Math.min(PLATE_FONT.sum, (maxW - PLATE_PAD * 2) / Math.max(1, textWidth(summary, 1))) : 0;
  const w = Math.min(maxW, Math.max(textWidth(name, nameSize), showSum ? textWidth(summary, sumSize) : 0) + PLATE_PAD * 2);
  const h = nameSize * 1.45 + (showSum ? sumSize * 1.35 : 0) + 4;
  const x = b.cx - b.w / 2 + PLATE_INSET + ind, y = b.cy - b.h / 2 + PLATE_INSET;
  return {
    cx: b.cx, cy: b.cy, x, y, w, h, nameSize, sumSize,
    nameY: y + 2 + nameSize * 0.75, sumY: y + 2 + nameSize * 1.45 + sumSize * 0.68,
    textX: x + w / 2,
  };
}
