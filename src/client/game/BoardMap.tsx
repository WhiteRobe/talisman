import { WorldFx } from './vfx/WorldFx';
import { hasUi, uiArt } from '../ui-art';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { memo } from 'preact/compat';
import { CARD, CHARACTER, MIDDLE, OUTER, SPACE } from '../../data';
import { prefs } from '../store';
import { fxLevel } from '../fxlevel';
import { camBase, camFrom, camLockOf, userZoomMax, type Cam, type CamLock } from './camera';
import type { GameView } from '../../engine/view';
import { alive, spaceAt } from '../../engine/stats';
import type { GameState } from '../../engine/types';
import { SEAT_COLORS, cardArt, charArt, charArtV, hasCardArt, hasCharArt } from '../art';
import { BOARD_H as MAIN_H, BOARD_W as MAIN_W, RECTS as MAIN_RECTS } from './layout';
import { DUNGEON_EXTRA, DUNGEON_H, DUNGEON_RECTS, DUNGEON_W } from './dungeon-layout';
import { CITY_EXTRA, CITY_H, CITY_RECTS, CITY_W } from './city-layout';
import { HIGHLAND_EXTRA, HIGHLAND_H, HIGHLAND_RECTS, HIGHLAND_W } from './highland-layout';
import { WOODLAND_CONTENT, WOODLAND_EXTRA, WOODLAND_H, WOODLAND_HOLE, WOODLAND_RECTS, WOODLAND_W } from './woodland-layout';
import { CHALLENGE_TOWER_RECTS, TOWER_H, TOWER_RECTS, TOWER_W } from './tower-layout';
import { DEEP_H, DEEP_RECTS, DEEP_W } from './deep-layout';
import { VfxLayer } from './vfx/VfxLayer';
import { LuxBoard } from './lux/LuxBoard';
import { LuxHeat } from './lux/Heat';
import { luxTokenMove } from './lux/token';
import { useLinger } from './lux/paper';
import { unionPath } from './outline';
import { BoardArt } from './BoardArt';
import { LowFirst } from './LowFirst';
import { SCENE_PLACEHOLDER, redrawPlan, type RedrawBoard, type RedrawOpts } from './board-art';
import { activeOverlays, overlaySpace, type OverlayFlags } from './board-overlay';
import { TokenForm } from './vfx/TokenForm';
import { TableTop } from './TableTop';
import { SpaceInfo } from './SpacePeek';
import { SvgIcon, TYPE_ICON_NAME } from '../icons';
import { FigureDefs, FigureDisc, FigureStandee, Standee, tokenSlot, useStandee } from './Standee';
import { spaceOccupants } from './pieces';
import { CosDefs, DiscRim } from '../cosmetics/svg';
import { lookOf, myBoardScene, myEquip, myTableTex, seatLooks } from '../cosmetics/store';
import { DEEP_REALMS_SPACES, DEEP_REALMS_SPAN, DRACONIC_LORDS, DRAGON_REALM_SPACES, DRAGON_TOWER_SPACES, TOWER_TOP, deepRealmExit, isDeepRealmSpace } from '../../data';

const LORD_NAME: Record<string, string> = Object.fromEntries(DRACONIC_LORDS.map((l) => [l.id, l.name]));

export type BoardId = 'main' | 'dungeon' | 'city' | 'highland' | 'woodland' | 'tower' | 'deep';
/** 格子在哪块版图上 */
export const boardOf = (space: string | undefined): BoardId | null => (!space ? null : /^d\d/.test(space) ? 'dungeon' : /^c\d/.test(space) ? 'city' : /^h\d/.test(space) ? 'highland' : /^w\d/.test(space) ? 'woodland' : /^dt\d/.test(space) ? 'tower' : /^x\d/.test(space) ? 'deep' : 'main');

/** 龙之塔格子下方的简短说明 */
const towerHint = (id: string) => {
  if (id === 'crown' || id === TOWER_TOP) return '与龙王对决';
  if (/^x\d/.test(id)) return ({ x1: '抽 2 张桥牌', x4: '抽 2 张桥牌', x2: '翻 3 张隧道牌', x5: '翻 3 张隧道牌', x3: '与鼠后战斗', x6: '与亡灵领主灵能战斗' } as Record<string, string>)[id] ?? '';
  const t = DRAGON_TOWER_SPACES.find((x) => x.id === (id === 'i0' ? 'dt0' : id));
  return t ? `抽 ${t.draw} 张${t.stairway ? ' · 输了退 1 格' : ''}` : '';
};

/** 两个镜头差不到半个版图单位就算同一个 */
const camNear = (a: Cam, b: Cam) => Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.w - b.w) < 0.5 && Math.abs(a.h - b.h) < 0.5;

const small = typeof window !== 'undefined' && window.innerWidth < 900;

/** 版图：扫描图 + 可点击的格子 + 角色棋子 + 格上的牌 */
type Rect = [number, number, number, number];
/** 可以旋转的版图（有扫描图的；龙之塔、深渊国度是自绘的方格，不用转） */
export const ROTATABLE: BoardId[] = ['main', 'dungeon', 'city', 'highland', 'woodland'];
const LAYOUTS = { main: [MAIN_RECTS, MAIN_W, MAIN_H], dungeon: [DUNGEON_RECTS, DUNGEON_W, DUNGEON_H], city: [CITY_RECTS, CITY_W, CITY_H], highland: [HIGHLAND_RECTS, HIGHLAND_W, HIGHLAND_H], woodland: [WOODLAND_RECTS, WOODLAND_W, WOODLAND_H], tower: [TOWER_RECTS, TOWER_W, TOWER_H], deep: [DEEP_RECTS, DEEP_W, DEEP_H] } as const;
/** 扩展版图是 L 形的，空着的那一角在实物里正好压着主版图的一个角。坐标同版图图片 */
type Corner = 'dungeon' | 'city' | 'highland' | 'woodland';
/** 拐角格的附加点击区（图片坐标） */
const EXTRAS: Partial<Record<BoardId, Record<string, Rect[]>>> = { dungeon: DUNGEON_EXTRA, city: CITY_EXTRA, highland: HIGHLAND_EXTRA, woodland: WOODLAND_EXTRA };
const HOLES: Record<Corner, Rect> = {
  highland: [633, 0, 1540, 763],
  woodland: WOODLAND_HOLE,
  dungeon: [616, 0, 1550, 793],
  city: [0, 0, 966, 790],
};
/** 扫描图去掉四周黑边后的范围（拼接处不留黑缝） */
const CONTENT: Record<Corner, Rect> = {
  highland: [36, 1, 1540, 1349],
  woodland: WOODLAND_CONTENT,
  dungeon: [36, 15, 1550, 1364],
  city: [0, 40, 1564, 1389],
};
export const CORNERS: Corner[] = ['woodland', 'highland', 'dungeon', 'city'];
/** 主版图扫描图里真正有画的范围（四周是空白边） */
const MAIN_FRAME: Rect = [16, 26, MAIN_W - 28, MAIN_H - 26];
// 同一侧的两块（左：林地 + 地下城，右：高地 + 城市）贴着主版图的那段高度加起来正好等于主版图的高，
// 按这个比例放大，两块的长边正好在主版图侧边中间接上
const armH = (b: Corner) => HOLES[b][3] - CONTENT[b][1];
const SIDE_SCALE = {
  left: (MAIN_FRAME[3] - MAIN_FRAME[1]) / (armH('woodland') + armH('dungeon')),
  right: (MAIN_FRAME[3] - MAIN_FRAME[1]) / (armH('highland') + armH('city')),
};

type Place = { flip: boolean; ox: number; oy: number; iw: number; ih: number; sc: number };
/** 角落版图贴到主版图上的位置（图片坐标 → 主版图坐标）。上面两块要转 180° 才拼得上 */
function cornerPlace(b: Corner): Place {
  const [, iw, ih] = LAYOUTS[b] as unknown as [unknown, number, number];
  const [x0, , x1, y1] = HOLES[b];
  const sc = b === 'woodland' || b === 'dungeon' ? SIDE_SCALE.left : SIDE_SCALE.right;
  const [L, T, R, B] = MAIN_FRAME;
  // 空角的内角对准主版图的对应角
  if (b === 'dungeon') return { flip: false, ox: L - x0 * sc, oy: B - y1 * sc, iw, ih, sc };
  if (b === 'city') return { flip: false, ox: R - x1 * sc, oy: B - y1 * sc, iw, ih, sc };
  if (b === 'highland') return { flip: true, ox: R - (iw - x0) * sc, oy: T - (ih - y1) * sc, iw, ih, sc };
  return { flip: true, ox: L - (iw - x1) * sc, oy: T - (ih - y1) * sc, iw, ih, sc };
}
const placeRect = (c: Place, r: Rect): Rect => {
  const sc = c.sc;
  return c.flip
    ? [(c.iw - r[2]) * sc + c.ox, (c.ih - r[3]) * sc + c.oy, (c.iw - r[0]) * sc + c.ox, (c.ih - r[1]) * sc + c.oy]
    : [r[0] * sc + c.ox, r[1] * sc + c.oy, r[2] * sc + c.ox, r[3] * sc + c.oy];
};
const placeTransform = (c: Place) => (c.flip
  ? `translate(${c.ox + c.iw * c.sc},${c.oy + c.ih * c.sc}) scale(${c.sc}) rotate(180)`
  : `translate(${c.ox},${c.oy}) scale(${c.sc})`);
const mainHref = () => (small ? '/art/board/board-s.webp' : '/art/board/board.webp');
/** 主版图扫描图在重绘模式下也换成 BoardArt：格子坐标就是 layout.ts 的图片坐标，风景按 MAIN_FRAME 裁切，全景里不缩放 */
const MAIN_ART = { board: 'main' as const, up: 0, sc: 1, crop: MAIN_FRAME };

/** 画布上要画的扫描图。board / up / sc：角落版图和主版图的扫描图（重绘模式下换成 BoardArt），up = 它在屏幕上整体转了多少度，sc = 它相对画布坐标的缩放 */
type Img = { href: string; w: number; h: number; transform: string; clip?: 'frame' | 'hole'; dim?: Rect; crop?: Rect; board?: RedrawBoard; up?: number; sc?: number };
/** 没有扫描图、需要自绘的格子（全景里的深渊国度卡） */
type Tile = { id: string; rect: Rect; realm: 'wraith' | 'rat' };
type Layout = { R: Record<string, Rect>; W: number; H: number; imgs: Img[]; hole?: Rect; tiles?: Tile[]; cards?: { rect: Rect; realm: 'wraith' | 'rat' }[]; X?: [string, Rect][] };

/** 未旋转时的布局。开了角落扩展时主版图是“全景”：四块扩展拼在主版图四角。challenge：王冠挑战（龙之塔的塔底 / 塔顶是独立格子） */
function baseLayout(board: BoardId, packs: string[], challenge = false): Layout {
  const [R0, W0, H0] = LAYOUTS[board] as unknown as [Record<string, Rect>, number, number];
  if (board === 'tower' && challenge) return { R: CHALLENGE_TOWER_RECTS, W: W0, H: H0, imgs: [] };
  if (board === 'main') {
    const on = CORNERS.filter((b) => packs.includes(b));
    if (!on.length) return { R: R0, W: W0, H: H0, imgs: [{ href: mainHref(), w: W0, h: H0, transform: '', clip: 'frame', ...MAIN_ART }] };
    const places = on.map((b) => [b, cornerPlace(b)] as const);
    let minX = 0, minY = 0, maxX = W0, maxY = H0;
    for (const [b, c] of places) {
      const r = placeRect(c, CONTENT[b]);
      minX = Math.min(minX, r[0]); minY = Math.min(minY, r[1]); maxX = Math.max(maxX, r[2]); maxY = Math.max(maxY, r[3]);
    }
    const sh = (r: Rect): Rect => [r[0] - minX, r[1] - minY, r[2] - minX, r[3] - minY];
    const R: Record<string, Rect> = {};
    for (const [id, r] of Object.entries(R0)) R[id] = sh(r);
    const imgs: Img[] = [];
    const X: [string, Rect][] = [];
    for (const [b, c] of places) {
      for (const [id, r] of Object.entries(LAYOUTS[b][0] as Record<string, Rect>)) R[id] = sh(placeRect(c, r));
      for (const [id, rs] of Object.entries(EXTRAS[b] ?? {})) for (const r of rs) X.push([id, sh(placeRect(c, r))]);
      imgs.push({ href: `/art/board/${b}.webp`, w: c.iw, h: c.ih, transform: `translate(${-minX},${-minY}) ${placeTransform(c)}`, crop: CONTENT[b], board: b, up: c.flip ? 180 : 0, sc: c.sc });
    }
    imgs.push({ href: mainHref(), w: W0, h: H0, transform: `translate(${-minX},${-minY})`, clip: 'frame', ...MAIN_ART });
    // 深渊国度：两张国度卡按规则摆在地下城和城市之间（亡灵领主领域靠地下城、鼠后巢穴靠城市），
    // 上排桥格对着地下城的隧道 / 城市的北侧小巷，下排对着洞窟 / 盗贼巷
    let tiles: Tile[] | undefined, cards: Layout['cards'];
    if (packs.includes('deep_realms') && R.d8 && R.d9 && R.c15 && R.c14) {
      const x0 = Math.max(R.d8[2], R.d9[2]) + 14, x1 = Math.min(R.c15[0], R.c14[0]) - 14;
      const rows: [number, number][] = [[Math.min(R.d8[1], R.c15[1]), Math.max(R.d8[3], R.c15[3])], [Math.min(R.d9[1], R.c14[1]), Math.max(R.d9[3], R.c14[3])]];
      const cw = (x1 - x0) / 4;
      tiles = DEEP_REALMS_SPACES.map((sp) => {
        const gx = sp.gx ?? 0, gy = sp.gy ?? 0;
        const rect: Rect = [x0 + gx * cw, rows[gy][0], x0 + (gx + (DEEP_REALMS_SPAN[sp.id] ?? 1)) * cw, rows[gy][1]];
        R[sp.id] = rect;
        return { id: sp.id, rect, realm: gx < 2 ? 'wraith' : 'rat' };
      });
      const pad = 10;
      cards = [
        { realm: 'wraith', rect: [x0 - pad, rows[0][0] - pad, x0 + 2 * cw - pad / 2, rows[1][1] + pad] },
        { realm: 'rat', rect: [x0 + 2 * cw + pad / 2, rows[0][0] - pad, x1 + pad, rows[1][1] + pad] },
      ];
    }
    return { R, W: maxX - minX, H: maxY - minY, imgs, tiles, cards, X };
  }
  if ((CORNERS as string[]).includes(board)) {
    // 单看一块角落版图：空角里垫上主版图对应的那一角（压暗），就像摆在桌上一样
    const c = cornerPlace(board as Corner);
    const inv = c.flip
      ? `translate(${c.iw},${c.ih}) rotate(180) scale(${1 / c.sc}) translate(${-c.ox},${-c.oy})`
      : `scale(${1 / c.sc}) translate(${-c.ox},${-c.oy})`;
    const hole = HOLES[board as Corner];
    // 扫描图的空角是不透明的黑色，主版图要画在它上面
    return { R: R0, W: W0, H: H0, hole, X: Object.entries(EXTRAS[board] ?? {}).flatMap(([id, rs]) => rs.map((r): [string, Rect] => [id, r])), imgs: [
      { href: `/art/board/${board}.webp`, w: W0, h: H0, transform: '', crop: CONTENT[board as Corner], board: board as Corner, up: 0, sc: 1 },
      { href: mainHref(), w: MAIN_W, h: MAIN_H, transform: inv, clip: 'hole', dim: hole },
    ] };
  }
  return { R: R0, W: W0, H: H0, imgs: [] };
}

/** 旋转后的格子坐标与画布尺寸（顺时针转 rot 个 90°）；扫描图整体用 imgTransform 转 */
type Geometry = { rects: Record<string, Rect>; w: number; h: number; imgTransform: string; imgs: Img[]; hole?: Rect; tiles?: Tile[]; cards?: Layout['cards']; extra: [string, Rect][] };
/** 几何只取决于版图、旋转、内容包和王冠挑战：缓存起来，镜头每帧重绘（缩放、拖动）时不用重算全景拼图（结果只读，别改） */
const geoCache = new Map<string, Geometry>();
export function boardGeometry(board: BoardId, rot: number, packs: string[] = [], challenge = false): Geometry {
  const key = `${board}|${rot}|${packs.join(',')}|${challenge ? 1 : 0}`;
  let g = geoCache.get(key);
  if (!g) {
    if (geoCache.size > 16) geoCache.clear();
    geoCache.set(key, (g = computeGeometry(board, rot, packs, challenge)));
  }
  return g;
}
function computeGeometry(board: BoardId, rot: number, packs: string[], challenge: boolean): Geometry {
  const { R, W, H, imgs, hole, tiles, cards, X = [] } = baseLayout(board, packs, challenge);
  const k = ROTATABLE.includes(board) ? ((rot % 4) + 4) % 4 : 0;
  if (!k) return { rects: R, w: W, h: H, imgTransform: '', imgs, hole, tiles, cards, extra: X };
  const f = (r: Rect): Rect => (k === 1 ? [H - r[3], r[0], H - r[1], r[2]] : k === 2 ? [W - r[2], H - r[3], W - r[0], H - r[1]] : [r[1], W - r[2], r[3], W - r[0]]);
  const rects = Object.fromEntries(Object.entries(R).map(([id, r]) => [id, f(r)]));
  const imgsR = imgs.map((im) => (im.board ? { ...im, up: (im.up ?? 0) + k * 90 } : im));
  const t = k === 1 ? `translate(${H},0) rotate(90)` : k === 2 ? `translate(${W},${H}) rotate(180)` : `translate(0,${W}) rotate(270)`;
  return { rects, w: k === 2 ? W : H, h: k === 2 ? H : W, imgTransform: t, imgs: imgsR, hole, tiles: tiles?.map((x) => ({ ...x, rect: f(x.rect) })), cards: cards?.map((x) => ({ ...x, rect: f(x.rect) })), extra: X.map(([id, r]): [string, Rect] => [id, f(r)]) };
}

/** 全景模式下，角落版图上的格子也画在主版图（全景）里 */
export const panoOf = (b: BoardId | null, packs: string[]): BoardId | null =>
  (b && (((CORNERS as string[]).includes(b) && packs.includes(b)) || (b === 'deep' && packs.includes('dungeon') && packs.includes('city'))) ? 'main' : b);

export function BoardMap({ view, onSpace, onInspect, hover, setHover, mark, tipMark, board = 'main', rot = 0, onBoard, cam: camIn, onUserCam, inset = 0 }: {
  view: GameView;
  /** 镜头（版图坐标的视口）；不给就看整张 */
  cam?: Cam;
  /** 玩家用滚轮缩放、拖动版图时回调（会切到锁定视角） */
  onUserCam?: (l: CamLock) => void;
  /** 点版图上的区域徽章，切到那块版图 */
  onBoard?: (b: BoardId) => void;
  /** 显示主版图、地下城还是城市 */
  board?: BoardId;
  onSpace: (id: string) => void;
  hover: string | null;
  setHover: (id: string | null) => void;
  /** 右键 / 长按看格子详情（移动选目的地时左键会直接走过去） */
  onInspect?: (id: string) => void;
  /** 决策面板里鼠标悬停的选项对应的格子 */
  mark?: string | null;
  /** 玩家自己在托盘上悬停的目的地（移动时也弹出那一格的信息卡） */
  tipMark?: string | null;
  /** 版图旋转（顺时针 90° 的次数） */
  rot?: number;
  /** 视口底部被行动托盘挡住的比例（和镜头的计算一致） */
  inset?: number;
}) {
  const geo = boardGeometry(board, rot, view.options.packs, !!view.ext.dragonChallenge);
  const RECTS = geo.rects;
  // 重绘版图：画好风景的版图（角落版图和主版图）换成 BoardArt（没画好的版图自动退回经典扫描图）
  const redrawn = prefs.value.boardStyle !== 'classic';
  // 风景按版图画风（成就奖励，没解锁的退回晨雾）；开发模式可以用经典底图占位
  const scenePick = import.meta.env.DEV && prefs.value.boardPlaceholder ? SCENE_PLACEHOLDER : myBoardScene.value;
  // 主版图的覆盖区（龙之国度 / 大灾变）：重绘时叠覆盖风景，名牌显示覆盖后的格名（经典风格仍是下面的 SVG 标签）
  const ovl: OverlayFlags = { realm: view.ext.dragonOverlay === 'realm', cataclysm: view.options.packs.includes('cataclysm') };
  // 主版图上要显示的指引徽章；它们占着格子左上角，名牌（重绘）、龙鳞等标记落在同一格时要让开
  const landmarks = board === 'main' ? LANDMARKS.filter((l) => (!l.pack || view.options.packs.includes(l.pack)) && (!l.ext || !!view.ext[l.ext])) : [];
  const lmAt = new Set(landmarks.map((l) => l.at));
  const mainOpts: RedrawOpts = { space: (id) => overlaySpace(id, ovl), overlays: activeOverlays(ovl), indent: (id) => (lmAt.has(id) ? LM_INDENT : 0) };
  const planOf = (b: RedrawBoard) => redrawPlan(b, undefined, scenePick, b === 'main' ? mainOpts : undefined);
  const mainArt = redrawn && board === 'main' && !!planOf('main');
  // 龙之塔：重绘时换成塔顶俯视的风景 + 格线 + 名牌（格子 / 点击区不变，王冠挑战时格子 id 是 dt0–dt15）
  const towerPlan = redrawn && board === 'tower' ? redrawPlan('tower', undefined, scenePick, { rects: RECTS, summary: towerHint }) : null;
  // 这一格在屏幕上左上角有重绘名牌（龙鳞之类的标记要让到名牌下面）
  const plateBoards = new Map<string, boolean>();
  const plateAt = (id: string) => {
    if (!redrawn) return false;
    const b = board === 'tower' ? 'tower' : boardOf(id);
    if (!b || b === 'deep') return false;
    if (!plateBoards.has(b)) plateBoards.set(b, b === 'tower' ? !!towerPlan : !!redrawPlan(b, undefined, scenePick));
    return plateBoards.get(b)!;
  };
  const BOARD_W = geo.w;
  const BOARD_H = geo.h;
  const cam = camIn ?? { x: 0, y: 0, w: BOARD_W, h: BOARD_H };
  // 放大倍数以“整张版图刚好装下”为 1
  const baseW = camBase(BOARD_W, BOARD_H, cam.w / cam.h, inset)[0];
  // 版图坐标 → 视口里的百分比（给浮在版图上的 HTML 元素定位）
  const pctX = (x: number) => ((x - cam.x) / cam.w) * 100;
  const pctY = (y: number) => ((y - cam.y) / cam.h) * 100;
  const mapRef = useRef<HTMLDivElement>(null);
  // 版图在屏幕上的像素尺寸：重绘版图按“每个版图像素占几个屏幕像素”决定名牌要不要显示规则摘要
  const [mapPx, setMapPx] = useState<[number, number]>([0, 0]);
  useEffect(() => {
    const el = mapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => { boxCache.current = null; setMapPx([e.contentRect.width, e.contentRect.height]); });
    ro.observe(el);
    const drop = () => { boxCache.current = null; };
    addEventListener('scroll', drop, { capture: true, passive: true });
    return () => { ro.disconnect(); removeEventListener('scroll', drop, { capture: true }); };
  }, []);
  const pxPerUnit = mapPx[0] ? Math.min(mapPx[0] / cam.w, mapPx[1] / cam.h) : 0;
  const drag = useRef<{ x: number; y: number; cam: Cam; moved: boolean } | null>(null);
  // ---- 玩家拖动 / 缩放镜头 ----
  // 事件处理只绑一次，读这里的最新值（每次渲染后才重绑的话，渲染完到重绑之间的事件会按上一帧的镜头算）
  const live = useRef({ cam, baseW, onUserCam, W: BOARD_W, H: BOARD_H, inset });
  live.current = { cam, baseW, onUserCam, W: BOARD_W, H: BOARD_H, inset };
  // 已经算好、还没画出来的镜头：同一帧里的多个滚轮 / 捏合事件在它上面累积，每帧只提交一次。
  // 画面赶上它（或者 300ms 没有新输入）就作废，之后以画面上的镜头为准
  const pend = useRef<{ cam: Cam; t: number } | null>(null);
  const commitRaf = useRef(0);
  if (pend.current && (camNear(pend.current.cam, cam) || performance.now() - pend.current.t > 300)) pend.current = null;
  /** SVG 的屏幕矩形（不含画框内边距）和 meet 取景下“屏幕像素 / 版图单位”的比例、留边 */
  // SVG 的屏幕矩形不随镜头变（只改 viewBox），连续滚轮 / 捏合时缓存起来，免得每个事件都强制重排；
  // 尺寸变化（ResizeObserver）、页面滚动时作废，最多用 500ms
  const boxCache = useRef<{ b: DOMRect; t: number } | null>(null);
  const screenOf = (c: Cam) => {
    const now = performance.now();
    let b = boxCache.current && now - boxCache.current.t < 500 ? boxCache.current.b : null;
    if (!b) {
      const svg = mapRef.current?.querySelector<SVGSVGElement>(':scope > svg');
      b = (svg ?? mapRef.current!).getBoundingClientRect();
      boxCache.current = { b, t: now };
    }
    const s = Math.min(b.width / c.w, b.height / c.h) || 1;
    return { s, ox: b.left + (b.width - c.w * s) / 2, oy: b.top + (b.height - c.h * s) / 2 };
  };
  /** 把算好的镜头记下来，下一帧交给上层（上层按同样的规则限位，所以画出来的就是这一个） */
  const commit = (c: Cam) => {
    pend.current = { cam: c, t: performance.now() };
    if (commitRaf.current) return;
    commitRaf.current = requestAnimationFrame(() => {
      commitRaf.current = 0;
      const L = live.current, p = pend.current;
      if (p && L.onUserCam) L.onUserCam(camLockOf(L.W, L.H, p.cam, L.inset));
    });
  };
  useEffect(() => () => cancelAnimationFrame(commitRaf.current), []);
  /** 以屏幕上的一点为中心缩放 f 倍（>1 放大）：那一点下面的版图位置保持不动 */
  const zoomAt = (clientX: number, clientY: number, f: number) => {
    const L = live.current;
    if (!L.onUserCam || !mapRef.current) return;
    const c = pend.current?.cam ?? L.cam;
    const z0 = L.baseW / c.w;
    // 先按上限夹住倍数，再算中心：上限处继续放大就什么都不变，而不是把镜头往指针那边推
    const z = Math.max(1, Math.min(userZoomMax(L.W), z0 * f));
    if (Math.abs(z - z0) < 1e-4) return;
    const { s, ox, oy } = screenOf(c);
    const mx = c.x + (clientX - ox) / s, my = c.y + (clientY - oy) / s;
    const k = z0 / z, w = c.w * k, h = c.h * k;
    const x = mx - (mx - c.x) * k, y = my - (my - c.y) * k;
    commit(camFrom(L.W, L.H, z, x + w / 2, y + h / 2, c.w / c.h, L.inset));
  };
  useEffect(() => {
    const el = mapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!live.current.onUserCam) return;
      e.preventDefault();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
      // 触摸板捏合（浏览器发带 ctrlKey 的 wheel，deltaY 小而密）按 exp(-deltaY / 100) 跟手；鼠标滚轮一格约 100，缩放 15%
      const a = dy * (e.ctrlKey ? 0.01 : 0.0015);
      zoomAt(e.clientX, e.clientY, Math.exp(-Math.max(-0.4, Math.min(0.4, a))));
    };
    // Safari 的触摸板捏合不发 wheel，发 gesture 事件（scale 是从手势开始累计的倍数）
    let g = 1;
    const onGesture = (e: Event) => {
      const ge = e as Event & { scale: number; clientX: number; clientY: number };
      if (!live.current.onUserCam) return;
      e.preventDefault();
      if (e.type === 'gesturestart') { g = 1; return; }
      if (!ge.scale) return;
      zoomAt(ge.clientX, ge.clientY, ge.scale / g);
      g = ge.scale;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('gesturestart', onGesture, { passive: false } as AddEventListenerOptions);
    el.addEventListener('gesturechange', onGesture, { passive: false } as AddEventListenerOptions);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('gesturestart', onGesture);
      el.removeEventListener('gesturechange', onGesture);
    };
  }, []);
  // 触屏：两指捏合缩放（以两指中点为中心）；一指按住不动约半秒 = 长按，摊开那一格的详情（等同右键）
  const touches = useRef(new Map<number, [number, number]>());
  const pinch = useRef<{ d: number } | null>(null);
  const press = useRef<number | undefined>(undefined);
  const twoDist = () => { const [a, b] = [...touches.current.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  const onDown = (e: PointerEvent) => {
    if (e.pointerType === 'touch') {
      touches.current.set(e.pointerId, [e.clientX, e.clientY]);
      clearTimeout(press.current);
      if (touches.current.size === 2) {
        pinch.current = { d: twoDist() };
        if (drag.current) drag.current.moved = true;
        return;
      }
      const sp = (e.target as Element).closest?.('[data-sp]')?.getAttribute('data-sp');
      if (sp && onInspect) press.current = window.setTimeout(() => {
        if (drag.current && !drag.current.moved) {
          drag.current.moved = true;
          navigator.vibrate?.(12);
          onInspect(sp);
        }
      }, 480);
    }
    if (!onUserCam || e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, cam: pend.current?.cam ?? cam, moved: false };
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch' && touches.current.has(e.pointerId)) {
      touches.current.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch.current && touches.current.size === 2 && onUserCam) {
        const d = twoDist();
        const [a, b] = [...touches.current.values()];
        if (pinch.current.d > 0) zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d / pinch.current.d);
        pinch.current.d = d;
        return;
      }
    }
    const g = drag.current;
    if (!g || !onUserCam || pinch.current) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.moved && Math.hypot(dx, dy) < 6) return;
    clearTimeout(press.current);
    if (!g.moved) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    g.moved = true;
    const { s } = screenOf(g.cam);
    const c = g.cam;
    commit(camFrom(BOARD_W, BOARD_H, baseW / c.w, c.x + c.w / 2 - dx / s, c.y + c.h / 2 - dy / s, c.w / c.h, inset));
  };
  const onUp = (e: PointerEvent) => {
    clearTimeout(press.current);
    touches.current.delete(e.pointerId);
    if (pinch.current) {
      // 捏合结束：剩下那根手指不接着拖，等全部抬起再重新开始
      if (touches.current.size === 0) pinch.current = null;
      if (drag.current) drag.current.moved = true;
    }
    // 拖动过就吞掉这次点击，免得误点格子
    if (drag.current?.moved) setTimeout(() => (drag.current = null));
    else drag.current = null;
  };
  const center = (id: string): [number, number] => {
    const r = RECTS[id];
    return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
  };
  // 拐角格的附加点击区，按格子归在一起
  const extraOf = new Map<string, Rect[]>();
  for (const [id, r] of geo.extra) if (RECTS[id]) extraOf.set(id, [...(extraOf.get(id) ?? []), r]);
  const d = view.decision;
  const targets = new Set(d && (d.tag === 'move' || d.tag === 'target') ? d.spaces ?? [] : []);
  // 目标格对应的选项序号（和数字快捷键一致）
  const targetNo = new Map<string, number>();
  if (d && (d.tag === 'move' || d.tag === 'target')) d.options.forEach((o, i) => {
    const id = o.v === 'portal' ? 'm0' : String(o.v);
    if (targets.has(id) && !targetNo.has(id)) targetNo.set(id, i + 1);
  });
  // 移动路线预览：从做决定的角色指向鼠标停着的目标格
  const mover = d ? view.players[d.seat] : null;
  const aim = hover && targets.has(hover) ? hover : mark && targets.has(mark) ? mark : null;
  // 棋子走过的格子：记下每个角色（座位号）/ 人偶（死神、狼人、先驱者）上一次所在的格子，换格子时按路线一格一格走过去
  const lastSpace = useRef(new Map<number | string, string>());
  const pathFor = (who: number | string, to: string): [number, number][] => {
    const from = lastSpace.current.get(who);
    lastSpace.current.set(who, to);
    if (!from || from === to) return [];
    return walkPath(from, to).filter((id) => RECTS[id]).map((id) => center(id));
  };
  // 同一格的棋子错开：角色和人偶一起排位（人偶排在最后，站在角色旁边 / 前排，互不遮挡）
  const bySpace = spaceOccupants(view, RECTS);
  const standee = useStandee();
  const pieces = [...bySpace.entries()].flatMap(([id, list]) => list.map((o, k) => ({ id, n: list.length, o, k })));
  // 先画角色（按座位号）再画人偶：人偶在两排时站前排，后画才不会被挡
  const seatsOf = pieces.flatMap((x) => (x.o.seat !== undefined ? [{ ...x, seat: x.o.seat }] : [])).sort((a, b) => a.seat - b.seat);
  const figsOf = pieces.flatMap((x) => (x.o.fig ? [{ ...x, fig: x.o.fig }] : []));
  // 桌面上的版图投影：主版图 / 全景里按每个格子（和附加区）各投一块，合起来就是版图的真实轮廓；
  // 不规则的版图（城市、地下城的缺角）不会在空处投出一整块黑
  const shadows: Rect[] = [];
  if (board === 'main') {
    for (const [id, r] of Object.entries(RECTS)) { const b = boardOf(id); if (b && b !== 'deep' && b !== 'tower') shadows.push(r); }
    for (const [, r] of geo.extra) shadows.push(r);
  }
  return (
    <div class={`map ${camIn ? 'fill' : ''} ${drag.current?.moved ? 'dragging' : ''}`} ref={mapRef} style={camIn ? undefined : { aspectRatio: `${BOARD_W} / ${BOARD_H}` }}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      onClickCapture={(e) => { if (drag.current?.moved) { e.stopPropagation(); e.preventDefault(); drag.current = null; } }}>
      <svg viewBox={`${cam.x} ${cam.y} ${cam.w} ${cam.h}`} preserveAspectRatio="xMidYMid meet">
        <defs>
          <clipPath id="tok"><circle r="55" /></clipPath>
          <CosDefs />
          {SEAT_COLORS.map((c, i) => <radialGradient id={`tokbg${i}`} cx="40%" cy="30%" r="80%"><stop offset="0" stop-color={c} /><stop offset="1" stop-color="#1b130c" /></radialGradient>)}
          <clipPath id="badge"><rect x="0" y="0" width="70" height="70" rx="10" /></clipPath>
          <FigureDefs />
          <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 Z" fill="#ffd84a" stroke="#1b130c" stroke-width="1" /></marker>
          <clipPath id="frame"><rect x={MAIN_FRAME[0]} y={MAIN_FRAME[1]} width={MAIN_FRAME[2] - MAIN_FRAME[0]} height={MAIN_FRAME[3] - MAIN_FRAME[1]} rx="18" /></clipPath>
          {geo.hole && <clipPath id="hole"><rect x={geo.hole[0]} y={geo.hole[1]} width={geo.hole[2] - geo.hole[0]} height={geo.hole[3] - geo.hole[1]} /></clipPath>}
        </defs>
        <TableTop w={BOARD_W} h={BOARD_H} mat={geo.imgs.length > 2} boards={shadows} tex={myTableTex.value ?? undefined} />
        {towerPlan
          ? <g>
            <rect width={BOARD_W} height={BOARD_H} fill="#2a1410" />
            <BoardArt plan={towerPlan} zoom={pxPerUnit} classic={{ w: TOWER_W, h: TOWER_H }} />
          </g>
          : board === 'tower' || board === 'deep'
          ? <g>
            <rect width={BOARD_W} height={BOARD_H} fill="#2a1410" />
            {Object.entries(RECTS).map(([id, r]) => (
              <g key={'tw' + id} pointer-events="none">
                <rect x={r[0] + 6} y={r[1] + 6} width={r[2] - r[0] - 12} height={r[3] - r[1] - 12} rx="18" fill={id === 'crown' || id === TOWER_TOP || id === 'x3' || id === 'x6' ? '#6a4a10' : id.startsWith('dt') && Number(id.slice(2)) % 2 === 1 ? '#4a2a20' : '#3a2018'} stroke="#e8b830" stroke-width="4" />
                {/^x\d$/.test(id) && <svg x={r[0] + 8} y={r[1] + 8} width={r[2] - r[0] - 16} height={r[3] - r[1] - 16}><image href={`/art/board/deep/${id}.webp`} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" /></svg>}
                <text x={(r[0] + r[2]) / 2} y={r[1] + 70} class="badge-n">{SPACE[id]?.name ?? id}</text>
                <text x={(r[0] + r[2]) / 2} y={r[3] - 40} class="badge-n small">{towerHint(id)}</text>
              </g>
            ))}
          </g>
          : <g>
            <g transform={geo.imgTransform}>
            {geo.imgs.map((im) => { const plan = redrawn && im.board ? planOf(im.board) : null; return im.clip === 'hole'
              ? <g clip-path="url(#hole)">
                <g transform={im.transform}><LowFirst href={im.href} width={im.w} height={im.h} clip-path="url(#frame)" /></g>
                {im.dim && <rect x={im.dim[0]} y={im.dim[1]} width={im.dim[2] - im.dim[0]} height={im.dim[3] - im.dim[1]} class="hole-dim" />}
              </g>
              : <g transform={im.transform}>
                {plan ? <BoardArt plan={plan} up={im.up} zoom={pxPerUnit * (im.sc ?? 1)} classic={im} /> : <>
                {im.crop && <clipPath id={`crop-${im.href.replace(/\W/g, '')}`}><rect x={im.crop[0]} y={im.crop[1]} width={im.crop[2] - im.crop[0]} height={im.crop[3] - im.crop[1]} /></clipPath>}
                <LowFirst href={im.href} width={im.w} height={im.h} clip-path={im.clip ? `url(#${im.clip})` : im.crop ? `url(#crop-${im.href.replace(/\W/g, '')})` : undefined} />
                </>}
              </g>; })}
            </g>
            {geo.cards?.map((c) => <rect x={c.rect[0]} y={c.rect[1]} width={c.rect[2] - c.rect[0]} height={c.rect[3] - c.rect[1]} rx="14" class={`realm-card realm-${c.realm}`} />)}
            {geo.tiles?.map((t) => {
              const r = t.rect;
              const w = r[2] - r[0], h = r[3] - r[1];
              const sp = SPACE[t.id];
              return (
                <g key={'dt' + t.id} pointer-events="none">
                  <rect x={r[0] + 5} y={r[1] + 5} width={w - 10} height={h - 10} rx="10" class={`realm-tile realm-${t.realm}`} />
                  <svg x={r[0] + 6} y={r[1] + 6} width={w - 12} height={h - 12}><image href={`/art/board/deep/${t.id}.webp`} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" /></svg>
                  <text x={r[0] + w / 2} y={r[1] + h / 2 + 8} class="realm-name" style={{ fontSize: `${Math.min(26, w / 4.2)}px` }}>{sp?.name ?? t.id}</text>
                </g>
              );
            })}
          </g>}
        {board === 'main' && <LuxHeat view={view} rects={RECTS} imgs={geo.imgs} imgTransform={geo.imgTransform} />}
        {/* 格子、徽章、标记、棋子：和镜头无关，缩放 / 拖动时整层跳过比对（依赖见 deps） */}
        <Frozen deps={[view, hover, mark, tipMark, board, rot, onSpace, setHover, onBoard, prefs.value, seatLooks.value, myEquip.value, geo, mainArt, standee]}>
        {Object.entries(RECTS).map(([id, r]) => {
          const on = targets.has(id);
          const cur = view.players[view.active]?.space === id;
          const ev = {
            class: `sp ${on ? 'sp-target' : ''} ${hover === id ? 'sp-hover' : ''} ${cur ? 'sp-cur' : ''} ${mark === id ? 'sp-mark' : ''}`,
            'data-sp': id,
            onClick: () => onSpace(id),
            onMouseEnter: () => setHover(id),
            onMouseLeave: () => setHover(null),
            onContextMenu: (e: MouseEvent) => { if (onInspect) { e.preventDefault(); onInspect(id); } },
          };
          // 拐角格（带附加点击区）：主矩形和附加区画成一条并集轮廓，高亮 / 悬停 / 目的地 / 选中都只有一个框
          const xs = extraOf.get(id);
          return xs
            ? <path key={id} {...ev} d={unionPath([r, ...xs])} />
            : <rect key={id} {...ev} x={r[0] + 4} y={r[1] + 4} width={r[2] - r[0] - 8} height={r[3] - r[1] - 8} rx="14" />;
        })}
        {Object.entries(view.spaces).map(([id, st]) => {
          if (!st.cards.length && !st.gold) return null;
          const r = RECTS[id];
          if (!r) return null;
          const top = st.cards[st.cards.length - 1];
          return (
            <g key={'c' + id} transform={`translate(${r[2] - 92},${r[1] + 14})`} class="sp-cards" pointer-events="none">
              {st.cards.length > 0 && (
                <>
                  {st.cards.length > 1 && <rect x="8" y="-6" width="70" height="70" rx="10" fill="#2b1d10" stroke="#e8d7a8" stroke-width="3" />}
                  <rect x="0" y="0" width="70" height="70" rx="10" fill={top.id === 'hex' ? '#5a1f6b' : '#3a2814'} stroke={CARD[top.id]?.type === 'enemy' ? '#ff5a3c' : '#f3e2b0'} stroke-width="4" />
                  {top.id === 'hex' ? <SvgIcon name="hex" x={35} y={35} size={52} /> : hasCardArt(top.id) ? <image href={cardArt(top.id, true)} width="70" height="70" clip-path="url(#badge)" preserveAspectRatio="xMidYMid slice" /> : <><rect x="4" y="4" width="62" height="62" rx="8" fill="#e3cd96" /><SvgIcon name={TYPE_ICON_NAME[CARD[top.id]?.type ?? ''] ?? 'misc'} x={35} y={35} size={48} cls="badge-ph" /></>}
                  <circle cx="66" cy="66" r="20" fill="#1c130a" stroke="#f3e2b0" stroke-width="3" />
                  <text x="66" y="75" class="badge-n">{st.cards.length}</text>
                </>
              )}
              {st.gold > 0 && (
                <g transform={`translate(${st.cards.length ? -50 : 20},40)`}>
                  <circle r="24" fill="#e8b830" stroke="#7a5a10" stroke-width="4" />
                  <text y="10" class="badge-n dark">{st.gold}</text>
                </g>
              )}
            </g>
          );
        })}
        {landmarks.map((l) => {
          const r = RECTS[l.at];
          if (!r) return null;
          // 区域入口旁标出在那块版图里的人数
          const n = l.board ? view.players.filter((p) => alive(p) && boardOf(p.space) === l.board).length : 0;
          const go = l.board && onBoard ? () => onBoard(l.board!) : undefined;
          return (
            <g key={'lm' + l.at} class={`landmark ${go ? 'lm-go' : ''}`} transform={`translate(${r[0] + 44},${r[1] + 44})`} pointer-events={go ? 'auto' : 'none'} onClick={go}>
              <title>{l.tip}</title>
              <circle r="36" class="lm-disc" />
              <SvgIcon name={l.icon} size={50} cls="lm-ic" />
              <g transform="translate(0,40)">
                <rect x={-l.label.length * 13 - 14 - (n ? 22 : 0)} y="0" width={l.label.length * 26 + 28 + (n ? 44 : 0)} height="34" rx="17" class="lm-ribbon" />
                <text x={n ? -22 : 0} y="25" class="lm-label">{l.label}</text>
                {n > 0 && <><circle cx={l.label.length * 13 + 4} cy="17" r="14" fill="#c0392b" /><text x={l.label.length * 13 + 4} y="25" class="lm-label">{n}</text></>}
              </g>
            </g>
          );
        })}
        {/* 火焰之地：地形牌和火域标记 */}
        {Object.entries((view.ext.terrain as Record<string, string> | undefined) ?? {}).map(([id, t]) => {
          const r = RECTS[id];
          if (!r) return null;
          return (
            <g key={'t' + id} transform={`translate(${(r[0] + r[2]) / 2},${r[3] - 30})`} pointer-events="none">
              <rect x="-80" y="-24" width="160" height="40" rx="10" fill="#5a3a1acc" stroke="#e8b830" stroke-width="2" />
              <text y="8" class="badge-n small">{CARD[t]?.name}</text>
            </g>
          );
        })}
        {Object.entries((view.ext.fire as Record<string, number> | undefined) ?? {}).map(([id, n]) => {
          const r = RECTS[id];
          if (!r || !n) return null;
          return (
            <g key={'f' + id} transform={`translate(${r[0] + 40},${r[3] - 44})`} pointer-events="none">
              <SvgIcon name="fire_token" y={-20} size={64} />
              {n > 1 && <text x="30" y="0" class="badge-n">{n}</text>}
            </g>
          );
        })}
        {/* 大灾变：与基础版图不同的格子名、面朝下的遗物 */}
        {board === 'main' && view.options.packs.includes('cataclysm') && Object.keys(RECTS).map((id) => {
          const r = RECTS[id];
          const nm = spaceAt(view as unknown as GameState, id).name;
          const rem = ((view.ext.remnants as Record<string, string[]> | undefined) ?? {})[id]?.length ?? 0;
          // 重绘主版图上换了名字的格子由名牌显示覆盖后的名字，这里只剩遗物
          if ((nm === SPACE[id]?.name || (view.ext.terrain as Record<string, string> | undefined)?.[id] || mainArt) && !rem) return null;
          return (
            <g key={'cx' + id} transform={`translate(${(r[0] + r[2]) / 2},${r[1] + 40})`} pointer-events="none">
              {nm !== SPACE[id]?.name && !(view.ext.terrain as Record<string, string> | undefined)?.[id] && !mainArt && <>
                <rect x="-100" y="-26" width="200" height="40" rx="10" fill="#2a2a40dd" stroke="#c0c0ff" stroke-width="2" />
                <text y="4" class="badge-n small">{nm}</text>
              </>}
              {rem > 0 && <>
                <rect x="-70" y="32" width="140" height="40" rx="10" fill="#1b130cdd" stroke="#e8b830" stroke-width="2" />
                <text y="61" class="badge-n small">遗物 ×{rem}</text>
              </>}
            </g>
          );
        })}
        {/* 龙：龙之国度覆盖板的格子名 */}
        {board === 'main' && view.ext.dragonOverlay === 'realm' && !mainArt && DRAGON_REALM_SPACES.map((x) => {
          const r = RECTS[x.id];
          if (!r) return null;
          return (
            <g key={'dr' + x.id} transform={`translate(${(r[0] + r[2]) / 2},${r[1] + 40})`} pointer-events="none">
              <rect x="-110" y="-26" width="220" height="40" rx="10" fill="#4a1010dd" stroke="#e8b830" stroke-width="2" />
              <text y="4" class="badge-n small">{x.name}</text>
            </g>
          );
        })}
        {/* 龙：当前龙王的立牌盘踞在谕令王冠（龙之国度）/ 龙之塔塔顶上；换了龙王时新龙落下来 */}
        {(() => {
          const k = view.ext.dragonKing as string | undefined;
          const r = k ? RECTS.crown ?? RECTS[TOWER_TOP] : undefined;
          if (!k || !r || !hasUi('monsters', `lord_${k}`)) return null;
          const h = Math.min(340, (r[3] - r[1]) * 1.02), w = h * 0.75;
          const cx = r[2] - w * 0.42, by = r[3] - 18;
          return (
            <g key={'dk' + k} transform={`translate(${cx},${by})`} pointer-events="none"><g class="dk-std">
              <title>龙王：{LORD_NAME[k]}</title>
              <ellipse cx="0" cy="0" rx={w * 0.42} ry={w * 0.12} class="dk-shadow" />
              <g class="dk-body"><image href={uiArt('monsters', `lord_${k}`)} x={-w / 2} y={-h} width={w} height={h} preserveAspectRatio="xMidYMax meet" /></g>
              <text x={-w * 0.3} y={-h + 46} class="dk-crown">♛</text>
            </g></g>
          );
        })()}
        {/* 龙：版图上的龙鳞 */}
        {Object.entries((view.ext.dscales as Record<string, string> | undefined) ?? {}).map(([id, l]) => {
          const r = RECTS[id];
          if (!r) return null;
          // 格子左上角有指引徽章（如城市入口）时，挪到徽章圆盘右边，别压住徽章；
          // 重绘版图左上角有名牌：往下挪到名牌下面（有徽章时再往右让出徽章的缎带）
          const plated = plateAt(id);
          const at = lmAt.has(id) ? (plated ? [r[0] + 132, r[1] + 76] : [r[0] + 118, r[1] + 44]) : plated ? [r[0] + 36, r[1] + 76] : [r[0] + 36, r[1] + 40];
          return (
            <g key={'ds' + id} transform={`translate(${at[0]},${at[1]})`} pointer-events="none">
              <title>{LORD_NAME[l]}的龙鳞</title>
              {view.ext.dragonKing === l && <circle r="30" fill="#fff6" stroke="#fff" stroke-width="3" />}
              <SvgIcon name={`scale_${l}`} size={58} />
            </g>
          );
        })}
        {[...targetNo.entries()].map(([id, no]) => {
          const r = RECTS[id];
          if (!r) return null;
          const [cx] = center(id);
          return (
            <g key={'tg' + id} pointer-events="none" class="tgt">
              <g class="tgt-pin" transform={`translate(${cx},${r[1] + 8})`}><path d="M-22,-34 L22,-34 L0,0 Z" /></g>
              {no <= 9 && <g transform={`translate(${r[0] + 30},${r[3] - 30})`}><circle r="24" class="tgt-no" /><text y="9" class="tgt-n">{no}</text></g>}
            </g>
          );
        })}
        {aim && mover && RECTS[mover.space] && RECTS[aim] && mover.space !== aim && (() => {
          const [x0, y0] = center(mover.space);
          const [x1, y1] = center(aim);
          const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
          // 往一侧弯一点，箭头停在格子边上不压住目标
          const cxp = (x0 + x1) / 2 - (dy / len) * len * 0.22, cyp = (y0 + y1) / 2 + (dx / len) * len * 0.22;
          const back = Math.min(70, len / 3);
          const ex = x1 - ((x1 - cxp) / Math.hypot(x1 - cxp, y1 - cyp)) * back, ey = y1 - ((y1 - cyp) / Math.hypot(x1 - cxp, y1 - cyp)) * back;
          return (
            <g pointer-events="none">
              <path d={`M${x0},${y0} Q${cxp},${cyp} ${ex},${ey}`} class="move-path-bg" />
              <path d={`M${x0},${y0} Q${cxp},${cyp} ${ex},${ey}`} class="move-path" marker-end="url(#arrow)" />
            </g>
          );
        })()}
        {seatsOf.map(({ id, n, seat, k }) => {
          const p = view.players[seat];
          const [cx, cy] = center(id);
          // 同格错开：圆形 1 个居中、2 个并排、3–6 个两行；立牌 3 个以内一排、再多前后两排
          const { sc, ox, oy } = tokenSlot(n, k, standee);
          const name = CHARACTER[p.char!]?.name ?? '';
          const color = SEAT_COLORS[seat];
          // 底座外观（成就奖励）：自己的按自己的装备，在线时别人的按服务端发来的
          const look = lookOf(seat);
          const base = look.base;
          const art = p.char ? look.art?.[p.char] : undefined;
          return (
            <Token key={'p' + seat} path={pathFor(seat, id)} cls={`token tok-p seat-${seat} tok-s${seat} ${view.active === seat ? 'tok-active' : ''}`} x={cx + ox} y={cy + oy - 6} sc={sc}>
              {standee ? <Standee seat={seat} char={p.char} name={name} color={color} active={view.active === seat} toad={p.toad > 0} base={base} art={art} aura={look.aura} /> : <>
              <ellipse cx="0" cy="70" rx="62" ry="16" class="tok-shadow" />
              {view.active === seat && <circle class={`tok-glow ${look.aura && look.aura !== 'seat' ? `aura-${look.aura}` : ''}`} r="80" fill="none" stroke={color} stroke-width="8" />}
              <circle r="66" fill={color} />
              <DiscRim kind={base} />
              <circle r="57" fill="#1b130c" />
              <g clip-path="url(#tok)" class={p.toad > 0 ? 'tok-toad' : ''}>
                {hasCharArt(p.char!)
                  ? <image href={charArtV(p.char!, art, true)} x="-80" y="-60" width="160" height="214" preserveAspectRatio="xMidYMin slice" />
                  : <><circle r="57" fill={`url(#tokbg${seat})`} /><text y="16" class="tok-initial">{name.slice(0, 1)}</text></>}
              </g>
              {p.toad > 0 && <SvgIcon name="toad" y={4} size={80} />}
              <rect x="-62" y="44" width="124" height="38" rx="10" fill={color} stroke="#1b130c" stroke-width="3" />
              <text y="73" class="tok-name">{name}</text>
              </>}
              <TokenForm p={p} view={view} />
            </Token>
          );
        })}
        {/* 死神 / 狼人 / 先驱者的人偶：和角色一样的立牌（圆形模式下是圆形头像），参与同格排位、换格时逐格走过去。
            画在角色棋子之后；不接收鼠标，悬停时落到下面的格子上，格子说明里会列出它的规则 */}
        {figsOf.map(({ id, n, fig, k }) => {
          const [cx, cy] = center(id);
          const { sc, ox, oy } = tokenSlot(n, k, standee);
          return (
            <Token key={'f' + fig} path={pathFor(fig, id)} cls={`token tok-p tok-fig fig-tok-${fig}`} x={cx + ox} y={cy + oy - 6} sc={sc}>
              {standee ? <FigureStandee id={fig} /> : <FigureDisc id={fig} />}
            </Token>
          );
        })}
        </Frozen>
      </svg>
      <VfxLayer view={view} rects={RECTS} cam={cam} board={board} />
      <WorldFx />
      <LuxBoard view={view} rects={RECTS} cam={cam} board={board} />
      {/* 悬停托盘上的目的地选项时，也弹出那一格的信息卡（含落点风险预览） */}
      <SpaceTipHost id={hover && RECTS[hover] ? hover : tipMark && RECTS[tipMark] && targets.has(tipMark) && d?.tag === 'move' ? tipMark : null} view={view} rects={RECTS} pctX={pctX} pctY={pctY} />
    </div>
  );
}

/** 镜头每帧变（缩放 / 拖动）时只有 viewBox 在变：deps 都没变就跳过这一层的 diff（children 每次照样传进来，只是不比对） */
const Frozen = memo(({ children }: { deps: unknown[]; children: ComponentChildren }) => <>{children}</>,
  (a, b) => a.deps.length === b.deps.length && a.deps.every((x, i) => Object.is(x, b.deps[i])));

/** 版图悬停的格子说明：移开时淡出（最后一格多留一会儿，纸张展开强度 0 时直接消失） */
function SpaceTipHost({ id, view, rects, pctX, pctY }: { id: string | null; view: GameView; rects: Record<string, [number, number, number, number]>; pctX: (x: number) => number; pctY: (y: number) => number }) {
  const gone = useLinger(id, 190);
  const cur = id ?? gone;
  if (!cur || !rects[cur]) return null;
  return <SpaceTip id={cur} view={view} rect={rects[cur]} pctX={pctX} pctY={pctY} out={!id} />;
}

function SpaceTip({ id, view, rect: r, pctX, pctY, out }: { id: string; view: GameView; rect: [number, number, number, number]; pctX: (x: number) => number; pctY: (y: number) => number; out?: boolean }) {
  const left = pctX((r[0] + r[2]) / 2);
  // 下半张版图的格子把说明弹到格子上方，免得被底部操作面板和屏幕下沿挡住
  const up = pctY((r[1] + r[3]) / 2) > 50;
  const pos = up ? { bottom: `${100 - pctY(r[1])}%` } : { top: `${pctY(r[3])}%` };
  return (
    <div class={`sp-tip ${up ? 'up' : ''} ${out ? 'lux-out' : ''}`} style={{ left: `clamp(166px, ${left}%, calc(100% - 166px))`, ...pos }}>
      <SpaceInfo id={id} view={view} />
      <small class="sp-tip-hint"><span class="desk-only">🖱 右键或按 X 摊开看详情</span><span class="touch-only">👆 长按格子摊开看详情</span></small>
    </div>
  );
}

/** 指引徽章（圆盘半径 36，圆心离格子左上角 44）右边缘再留一点：重绘名牌从这里开始 */
const LM_INDENT = 82;
/** 主版图上常驻的指引徽章：区域入口、过河的桥、威能之门、烈焰谷 */
const LANDMARKS: { at: string; icon: string; label: string; tip: string; pack?: string; board?: BoardId; ext?: string }[] = [
  { at: 'o20', icon: 'key', label: '地下城', tip: '从这里下到地下城（点击查看地下城版图）', pack: 'dungeon', board: 'dungeon' },
  { at: 'o12', icon: 'castle', label: '城市', tip: '从这里走进城市（点击查看城市版图）', pack: 'city', board: 'city' },
  { at: 'o8', icon: 'mountain', label: '高地', tip: '从这里上高地（点击查看高地版图）', pack: 'highland', board: 'highland' },
  { at: 'o22', icon: 'tree', label: '林地', tip: '从这里进林地（点击查看林地版图）', pack: 'woodland', board: 'woodland' },
  { at: 'o4', icon: 'bridge', label: '过河', tip: '打赢守桥的哨兵就能过河到中域' },
  { at: 'm0', icon: 'gate', label: '内域入口', tip: '威能之门：掷骰开门，进入内域' },
  { at: 'i4', icon: 'talisman', label: '要护符', tip: '烈焰谷：没有护符进不去' },
  // 王冠挑战：龙之塔放在主版图旁，从谕令王冠上去
  { at: 'crown', icon: 'dragon', label: '龙之塔', tip: '王冠挑战：走到谕令王冠会被召唤到龙之塔底层，爬到塔顶才能挑战龙王（点击查看龙之塔）', pack: 'dragon', board: 'tower', ext: 'dragonChallenge' },
];

/** 棋子：换格子时先“拿起来”再落下，而不是平移过去 */
function Token({ x, y, sc, cls, children, path = [] }: { x: number; y: number; sc: number; cls: string; children: ComponentChildren; path?: [number, number][] }) {
  const ref = useRef<SVGGElement>(null);
  const prev = useRef<[number, number] | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const p = prev.current;
    const k = prefs.value.speed;
    // 设置 → 动画 → 棋子移动：0 时直接落到新位置；中间值时跳得低一些、拿起来时放大得少一些
    const a = fxLevel('token');
    if (el && p && k && a && (Math.abs(p[0] - x) > 1 || Math.abs(p[1] - y) > 1)) {
      // 途经的格子中心（最后一个换成棋子在目标格里的实际位置），每一段一个小跳
      const pts: [number, number][] = [p, ...path.slice(0, -1), [x, y]];
      const frames: Keyframe[] = [];
      const segs = pts.length - 1;
      pts.forEach((q, i) => {
        frames.push({ transform: `translate(${q[0]}px, ${q[1]}px) scale(${sc})`, offset: i / segs });
        if (i < segs) {
          const n = pts[i + 1];
          const lift = a * Math.min(segs > 1 ? 70 : 180, Math.hypot(n[0] - q[0], n[1] - q[1]) * (segs > 1 ? 0.25 : 0.3));
          frames.push({ transform: `translate(${(q[0] + n[0]) / 2}px, ${(q[1] + n[1]) / 2 - lift}px) scale(${sc * (1 + a * (segs > 1 ? 0.12 : 0.3))})`, offset: (i + 0.5) / segs });
        }
      });
      const dur = Math.min(3200, (segs > 1 ? 300 : 750) * segs) * k;
      el.animate(frames, { duration: dur, easing: segs > 1 ? 'linear' : 'cubic-bezier(.4,0,.3,1)' });
      luxTokenMove(el, pts, sc, dur, cls);
    }
    prev.current = [x, y];
  }, [x, y, sc]);
  return <g ref={ref} class={cls} style={{ transform: `translate(${x}px, ${y}px) scale(${sc})` }}>{children}</g>;
}

/** 两个格子之间的步行路线（不含起点、含终点）：同一圈走较短的方向；扩展版图按编号顺着走；其余直接跳 */
function walkPath(from: string, to: string): string[] {
  // 深渊国度：走进 / 逃出都经过相邻的城市 / 地下城格（城市北侧小巷 ↔ 鼠道之类）；传送之类跨版图的直接跳
  const sameBoard = (a: string, b: string) => /^[cd]\d/.test(a) && /^[cd]\d/.test(b) && a[0] === b[0];
  if (isDeepRealmSpace(from) && !isDeepRealmSpace(to) && sameBoard(deepRealmExit(from), to)) {
    const link = deepRealmExit(from);
    return link === to ? [to] : [link, ...walkPath(link, to)];
  }
  if (isDeepRealmSpace(to) && !isDeepRealmSpace(from) && sameBoard(deepRealmExit(to), from)) {
    const link = deepRealmExit(to);
    return link === from ? [to] : [...walkPath(from, link), to];
  }
  const ring = OUTER.includes(from) && OUTER.includes(to) ? OUTER : MIDDLE.includes(from) && MIDDLE.includes(to) ? MIDDLE : null;
  if (ring) {
    const n = ring.length, a = ring.indexOf(from), b = ring.indexOf(to);
    const fwd = (b - a + n) % n, back = (a - b + n) % n;
    const steps = Math.min(fwd, back), dir = fwd <= back ? 1 : -1;
    if (steps > 12) return [to];
    return Array.from({ length: steps }, (_, i) => ring[(a + dir * (i + 1) + n) % n]);
  }
  const m1 = /^([a-z]+)(\d+)$/.exec(from), m2 = /^([a-z]+)(\d+)$/.exec(to);
  if (m1 && m2 && m1[1] === m2[1] && m1[1].length === 1 && 'dhw'.includes(m1[1])) {
    const a = Number(m1[2]), b = Number(m2[2]);
    if (Math.abs(b - a) <= 8) {
      const dir = b > a ? 1 : -1;
      return Array.from({ length: Math.abs(b - a) }, (_, i) => `${m1[1]}${a + dir * (i + 1)}`);
    }
  }
  return [to];
}
