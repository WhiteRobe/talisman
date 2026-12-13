// 生成版图重绘的素材清单 scripts/artgen/board-assets.json（计划见 docs/BOARD-REDRAW.md，方案 B：连续风景 + 细格线）。
// 用法：`npx tsx scripts/artgen/board-manifest.ts`（改了格子数据、地形、地标描述或画风后重跑）
// 版图：林地、城市、地下城、高地（L 形角落版图）+ 主版图（闭合矩形环 + 中心图）。
// 另有龙之塔（tower：一张塔顶俯视图，kind = single）和主版图覆盖风景（overlays：龙之国度 / 大灾变，kind = overlay，画在已画好的主版图上），见 docs/BOARD-REDRAW.md 第 8 节。
// 主版图另有修补覆盖（四角角块 corner-*、哨兵的桥 bridge，pack = base，第 9 节）：拉伸的四角和没跨过河的桥单独重画，画好就自动贴。
// 清单内容（每块版图）：
//   - 风景候选（scene-a / b / c）：一整张连续风景，最终输出成经典底图的尺寸、摆法，格子坐标天然对齐。
//     重力向外辐射（同经典版图每格插画的朝向：每格的地面朝版图外缘），所以不直接画原形，
//     而是把版图展开成一条长横条（board-strip.ts），Codex 按正常重力画横条全景，后处理再弯回原形。
//     横条按 16:9 分段生成（id = scene-a-1 / scene-a-2 / …，seg = 第几段）：
//       kind = seg1：首段，只带两张参考图；kind = seg2：续画段（第 2 段及以后），另带前一段末尾的续画参考
//       （主版图是闭合环，最后一段的续画参考右边还贴着第一段的开头）。
//     主版图另有 kind = center（id = scene-a-center）：内域（内圈 + 王冠）单独画一张近乎正俯视的中心图，弯回时羽化贴在中间。
//     参考图（board-ref.ts 生成到 art-src/board-ref/<版图>/）：
//       masked：经典底图，按格子把印着英文规则的文字框（连同宝石角花、箭头路牌）涂掉，填成周围的颜色，免得 Codex 照抄英文；
//       layout：布局示意图，每格按地形种类涂色块（图例写进提示词），画上沿路径走的道路 / 河流和地标记号，不含任何文字；
//       两张都再按横条展开、切段（strip-masked-<n>、strip-layout-<n>）；主版图另切出中心那块（center-masked、center-layout）；
//       续画参考 cont-<候选>.png（第 2 段）/ cont-<候选>-<n>.png（第 3 段起），生成前一段后才有。
//   - 名牌底图（kind = frame，plate，可选，只画一张，所有版图共用）：小羊皮纸标签；没画时 BoardArt 用 SVG 羊皮纸。
// 方案 A（每格一张插画 + 底纹 + 框饰）的条目已删除，列在 deprecated 里；已生成的文件留在 public/art/board-redraw/<版图>/，渲染层不再使用。
// 生图：`npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/board-assets.json [--board <版图>]`（交给 board-gen.ts）。
import { writeFileSync } from 'node:fs';
import { SPACE, WOODLAND_SPACES, CITY_SPACES, DUNGEON_SPACES, HIGHLAND_SPACES, DRAGON_TOWER_SPACES, DRAGON_CHALLENGE_GRID } from '../../src/data';
import type { SpaceDef } from '../../src/data/types';
import { SCENE_IDS } from '../../src/client/game/board-art';
import { lStrip, ringStrip, stripSpec, pctOnSeg, pctOnWindow, patchWindow, toStrip, type PatchWindow, type StripSpec } from './board-strip';
import { WOODLAND_CONTENT, WOODLAND_EXTRA, WOODLAND_H, WOODLAND_HOLE, WOODLAND_RECTS, WOODLAND_W } from '../../src/client/game/woodland-layout';
import { CITY_EXTRA, CITY_H, CITY_RECTS, CITY_W } from '../../src/client/game/city-layout';
import { DUNGEON_EXTRA, DUNGEON_H, DUNGEON_RECTS, DUNGEON_W } from '../../src/client/game/dungeon-layout';
import { HIGHLAND_EXTRA, HIGHLAND_H, HIGHLAND_RECTS, HIGHLAND_W } from '../../src/client/game/highland-layout';
import { BOARD_H, BOARD_W, MAIN_ART_EXTRA, RECTS as MAIN_RECTS } from '../../src/client/game/layout';
import { CHALLENGE_TOWER_RECTS, TOWER_GRID_SIZE, TOWER_H, TOWER_W, towerCellRect } from '../../src/client/game/tower-layout';
import { BRIDGE_LINE, CENTER_FEATHER, MAIN_CENTER_RECT, MAIN_CONTENT as MAIN_CONTENT_RECT, MAIN_INNER as MAIN_INNER_RECT, OVERLAY_SPOTS, PATCH_BLUR, cornerCanvasPt, overlayArea, overlayArtId, overlayCellRects, overlayMaskRects, overlaySpace, type OverlayPack } from '../../src/client/game/board-overlay';

type Rect = [number, number, number, number];
type Pt = [number, number];
export type BoardKind = 'seg1' | 'seg2' | 'center' | 'frame' | 'single' | 'overlay';
export type BoardFit = 'strip' | 'trim' | 'single' | 'overlay';
export interface BoardKindSpec { width: number; alpha: boolean; fit: BoardFit; quality: number; style: string }
/** 参考图 / 生图画布：经典底图（w × h）放在 canvas 里的 (x, y)，四周补黑边凑成 Codex 的画幅 */
export interface SceneCanvas { w: number; h: number; x: number; y: number; aspect: string }
/** 布局示意图上的一格：并集矩形 + 地形色 */
export interface MapCell { id: string; kind: string; rects: Rect[]; color: string }
/** 布局示意图上的附加线：道路（同主土路的画法）或河流 */
export interface MapLine { kind: 'road' | 'river'; pts: Pt[] }
export interface BoardSpec {
  /** 经典底图与尺寸（风景图输出成同样尺寸） */
  src: string; w: number; h: number;
  /** 经典底图去黑边的范围 / 空洞（角落版图：左上或右上那块空角；主版图：内域，由中心图盖住） */
  content: Rect; hole: Rect;
  canvas: SceneCanvas;
  /** 参考图：去文字框的经典底图、布局示意图，以及展开成横条后的各段（相对仓库根目录，不提交） */
  refs: { masked: string; layout: string; strip: { masked: string; layout: string }[] };
  /** 展开横条的几何 */
  strip: StripSpec;
  /** 主版图的中心图：rect = 贴在版图上的位置（16:9），hole = 羽化蒙版的内矩形，feather = 羽化宽度；masked / layout = 参考图 */
  center?: { rect: Rect; hole: Rect; feather: number; masked: string; layout: string };
  /** 要涂掉的文字框（经典底图坐标） */
  mask: Rect[];
  /** 参考图把 content 以外涂成底色（主版图扫描图四周印着别的版图） */
  clipContent?: boolean;
  /** 布局示意图：格子色块、土路折线、地标记号（lines：主版图的河流和其余几圈路） */
  map: { cells: MapCell[]; road: Pt[]; marks: { kind: string; x: number; y: number; color: string }[]; lines?: MapLine[] };
}
export interface BoardItem {
  board: string; kind: BoardKind; id: string; prompt: string; aspect: string;
  /** 参考图（相对仓库根目录）与给 Codex 的参考图说明（{1} {2} 是第几张附件） */
  ref?: string[]; refNote?: string;
  /** 覆盖类别的输出宽度 / 后处理方式 */
  width?: number; fit?: BoardFit;
  /** 横条分段：属于哪张风景候选、第几段（1 起）；中心图只有 scene */
  scene?: string; seg?: number;
  /** 覆盖风景（kind = overlay）：画在哪张主版图风景上（scene-a/b/c，要等它画好）、哪个覆盖区（board-overlay.ts 的 OVERLAY_SPOTS） */
  base?: string; spot?: string;
}
/** 龙之塔（单张塔顶俯视图）：画布、参考图、示意图里的格子 */
export interface TowerSpec {
  w: number; h: number; canvas: SceneCanvas;
  /** 参考图：地形色块示意图、高度图（越亮越高） */
  refs: { layout: string; height: string };
  /** 格子按螺旋顺序（塔底 → 塔顶）：type 决定颜色，step = 第几格（高度图用） */
  cells: { id: string; type: 'base' | 'landing' | 'stairway' | 'crown'; rect: Rect; color: string; step: number }[];
  /** 塔外（网格边上空着的位置和四周）的颜色、螺旋坡道的折线 */
  ground: string; path: Pt[];
  /** 塔心：螺旋里面空出来的网格位置（不是格子，画成中央塔楼的楼顶）与颜色 */
  core: Rect[]; coreColor: string;
}
/** 覆盖风景的规格（主版图；位置与蒙版的几何在 board-overlay.ts） */
export interface OverlaySpec {
  spot: string; pack: OverlayPack; kind: 'center' | 'patch' | 'corner';
  /** 贴到主版图上的位置 */
  rect: Rect;
  /** 重画的范围（版图坐标的矩形并集）与羽化蒙版的矩形（贴着版图外缘的边伸到图边，外缘不羽化） */
  area: Rect[]; mask: Rect[];
  /** corner：生成画布 = rect 这块顺时针转 rot × 90°（版图外角在右下） */
  rot?: number;
  /** 修补类（pack = base：角块、桥）的经典底图参考：去文字框的扫描图裁同一块（corner 转 rot；patch 展开成同一个横条窗口） */
  classic?: string;
  /** 示意图上要涂的格子（center：整个内域按覆盖后的地形；patch：只有换了地点的几格，其余压暗）；changed = 地点换了 */
  cells: { id: string; kind: string; rects: Rect[]; color: string; changed: boolean; mark: boolean }[];
  /** 示意图参考（center：裁出中心图那块；patch：展开成横条窗口；corner：裁出 rect 再转 rot） */
  layout: string;
  /** patch：横条上的窗口；patch / corner：羽化 */
  window?: PatchWindow; blur?: number;
  /** 左右拉长的淡入淡出（见 board-overlay.ts 的 OverlaySpot.fade） */
  fade?: [number, number, number, number];
  /** 主版图中心图的几何（center 的蒙版；patch 要扣掉的中心图羽化带） */
  center: { rect: Rect; hole: Rect; feather: number };
}
export interface BoardManifest {
  _doc: string; negative: string;
  boards: Record<string, BoardSpec>;
  kinds: Record<BoardKind, BoardKindSpec>;
  items: BoardItem[];
  /** 龙之塔（不是展开横条，单独一套规格） */
  tower: TowerSpec;
  /** 主版图覆盖风景（龙之国度 / 大灾变）：spot → 规格 */
  overlays: Record<string, OverlaySpec>;
  /** 已弃用的方案 A 素材（"<版图>/<id>"），文件可以保留，渲染层不再使用 */
  deprecated: string[];
}

export const BOARD_FILE = 'scripts/artgen/board-assets.json';
/** 参考图目录（不提交） */
export const REF_DIR = 'art-src/board-ref';
/** Codex 原图暂存目录（不提交；覆盖风景拿主版图已画好的原图 / 拼好的横条当参考） */
export const STAGE_DIR = 'art-src/board-redraw';
// 风景候选的 id（scene-a / b / c）定义在 board-art.ts 的 SCENE_IDS：渲染层按它的顺序取第一张已画好的，或用设置里选的那张
export { SCENE_IDS };

// 与 prompts.json 里卡牌 / 角色插画同一套画风描述（前缀 + 后缀），保证版图和卡面是一家人
const STYLE_HEAD = 'Classic 1990s high fantasy board game card illustration, hand-painted oil and gouache on illustration board, in the style of Games Workshop era fantasy art.';
const STYLE_TAIL = 'Rich warm earthy palette, dramatic lighting, visible brushstrokes, painterly.';

/** 地形种类：布局示意图上的色块颜色 + 图例里的说明（同一种颜色在提示词里只解释一次；同一块版图里颜色互不相同） */
interface Terrain { color: string; name: string; label: string }
export const TERRAIN: Record<string, Terrain> = {
  // ---- 林地（主版图也借用 woods / dense） ----
  open: { color: '#d8c886', name: 'pale straw', label: 'open sunny grassland at the forest edge' },
  woods: { color: '#4f8a3a', name: 'mid green', label: 'ordinary sunlit deciduous woodland (oaks and beeches, mossy floor)' },
  glade: { color: '#b9d86a', name: 'light lime green', label: 'a bright open grassy clearing with wildflowers' },
  thicket: { color: '#7c7a2a', name: 'olive', label: 'tangled bramble thicket and dense undergrowth' },
  dense: { color: '#1e3b1b', name: 'very dark green', label: 'very dark dense primeval forest, huge trunks packed close together' },
  swamp: { color: '#3f6662', name: 'dark teal', label: 'murky bog and swamp: dark water, reeds, mud and drowned trees' },
  heath: { color: '#8a8478', name: 'warm grey', label: 'a withered blasted heath: dead grey grass and leafless black trees' },
  faerie: { color: '#7d5cae', name: 'violet', label: 'woodland with a hidden faerie village glowing among giant tree roots' },
  ring: { color: '#c0504a', name: 'brick red', label: 'a mossy clearing with a ring of red toadstools and dancing faerie lights' },
  witch: { color: '#ecebe2', name: 'off-white', label: 'the lone giant pale-white dead Witch Tree' },
  cross: { color: '#c79a5c', name: 'tan', label: 'a crossroads where two dirt paths cross' },
  glen: { color: '#4ea3d4', name: 'sky blue', label: 'a mystic glen with a small magical spring and silvery-blue mist' },
  lair: { color: '#5a1818', name: 'dark crimson', label: 'the dead blackened grove of Queen Mab with a jagged stone throne-spire, skulls and thorny stumps' },
  destiny: { color: '#d9a92e', name: 'gold', label: 'the heart of the woodland: an enormous hollow ancient stump with serpent-like roots and golden fateful light' },
  // ---- 城市 ----
  street: { color: '#b8a98a', name: 'light stone grey-beige', label: 'a cobbled street lined with tall half-timbered houses, shop signs and market carts' },
  gate: { color: '#5e5048', name: 'dark grey-brown', label: 'the massive fortified city gatehouse in the city wall' },
  square: { color: '#ecd98e', name: 'pale gold', label: 'a wide open market square with stalls and a fountain' },
  shop: { color: '#a0522d', name: 'sienna', label: 'a shop or guild hall whose open front faces the street (see the landmarks for which one)' },
  temple: { color: '#f2efe6', name: 'ivory', label: 'a great white marble temple' },
  jail: { color: '#3c4a5c', name: 'slate blue', label: 'a grim stone jail with barred windows' },
  wharf: { color: '#2f6f9f', name: 'harbour blue', label: 'a wooden wharf on dark harbour water with moored boats' },
  // ---- 地下城 ----
  stairs: { color: '#d8c886', name: 'pale straw', label: 'the dungeon entrance: worn steps leading down from daylit ruins into the dark' },
  corridor: { color: '#b09a70', name: 'sandstone', label: 'a carved stone-flagged corridor with pillars, arches and wall torches' },
  tunnel: { color: '#5e4e3e', name: 'dark umber', label: 'a rough narrow tunnel bored through raw rock' },
  cavern: { color: '#8a6a40', name: 'ochre brown', label: 'a wide natural cavern with stalagmites, stalactites and dripping water' },
  vault: { color: '#c9a040', name: 'brass', label: 'a stone vault with heavy carved doors, strongboxes and coins' },
  chamber: { color: '#a0522d', name: 'sienna', label: 'a special dungeon chamber (see the landmarks for which one)' },
  darkhall: { color: '#1a1020', name: 'near-black purple', label: 'a hall of utter darkness swallowing the torchlight' },
  pit: { color: '#6a2a2a', name: 'oxblood', label: 'a deep monster pit littered with bones' },
  summon: { color: '#c0304a', name: 'crimson', label: 'a ritual summoning circle ringed with red candles' },
  treasure: { color: '#f0c830', name: 'bright gold', label: "the treasure chamber heaped with gold, guarded by the Lord of Darkness" },
  // ---- 高地（主版图也借用 hills） ----
  hills: { color: '#8db04a', name: 'grass green', label: 'rolling green grassy hills with rocky outcrops' },
  cliff: { color: '#7a7268', name: 'stone grey', label: 'sheer grey cliffs and rock ledges' },
  ravine: { color: '#5a4a3a', name: 'dark brown', label: 'a deep narrow ravine with a rushing stream at the bottom' },
  canyon: { color: '#b07a50', name: 'terracotta', label: 'a wide jagged canyon of red-brown rock spires' },
  precipice: { color: '#45454f', name: 'dark slate', label: 'a dizzying precipice of shattered rock above a sheer drop' },
  glacier: { color: '#bfe3f0', name: 'ice blue', label: 'a blue-white glacier split by crevasses' },
  icebridge: { color: '#f4fbff', name: 'white', label: 'a fragile natural bridge of ice over a bottomless chasm' },
  ridge: { color: '#a89a80', name: 'pale khaki', label: 'a narrow rocky ridgeway along the mountain crest' },
  pass: { color: '#c8b48a', name: 'buff', label: 'a high mountain pass between snowy shoulders' },
  waterfall: { color: '#3f8fd0', name: 'bright blue', label: 'a thundering waterfall plunging into a pool' },
  mine: { color: '#2e2620', name: 'charcoal brown', label: 'the timbered mouth of a ruined mine with a rusted cart track' },
  lostcity: { color: '#9a9ab0', name: 'lavender grey', label: 'the overgrown ruins of a lost city of pale stone' },
  eyrie: { color: '#d9a92e', name: 'gold', label: 'the Eagle King\'s eyrie: a vast nest of branches on a pinnacle' },
  hentrance: { color: '#d8c886', name: 'pale straw', label: 'the highland entrance: a track climbing from green foothills past carved standing stones' },
  // ---- 主版图 ----
  fields: { color: '#d6c75a', name: 'mustard yellow', label: 'a patchwork of hedged farm fields, wheat and pasture' },
  plains: { color: '#a8cf7a', name: 'soft green', label: 'open grassy plains with a few lone trees' },
  ruins: { color: '#9a9a8a', name: 'pale grey', label: 'crumbling overgrown stone ruins' },
  crags: { color: '#6b6660', name: 'dark grey', label: 'jagged grey crags and tumbled boulders' },
  graveyard: { color: '#55506a', name: 'dusky purple-grey', label: 'an old graveyard of leaning headstones around a small chapel' },
  town: { color: '#b5523b', name: 'roof red', label: 'buildings with red roofs (village, chapel, walled city or tavern — see the landmarks)' },
  sentinel: { color: '#e6e6ee', name: 'pale silver', label: 'a stone bridge over the river guarded by a giant armoured sentinel' },
  portal: { color: '#c08a3a', name: 'amber', label: 'a colossal carved stone gateway, the Portal of Power' },
  knight: { color: '#262626', name: 'black', label: 'a black-armoured knight on a black horse barring the road' },
  valley: { color: '#5fbf73', name: 'emerald', label: 'a hidden green valley with a small lake' },
  cursed: { color: '#3d4a2a', name: 'dark moss', label: 'a gloomy cursed glade of twisted dead trees and green mist' },
  runes: { color: '#8f7fb8', name: 'lavender', label: 'standing runestones carved with glowing runes' },
  chasm: { color: '#1d1a24', name: 'near-black', label: 'a deep black chasm splitting the ground' },
  warlock: { color: '#7a3f7a', name: 'plum', label: "a warlock's cave in a rock face glowing with green light" },
  desert: { color: '#e0b060', name: 'sand', label: 'dry sandy desert with dunes and bleached bones' },
  oasis: { color: '#40b0b0', name: 'turquoise', label: 'a palm-fringed oasis pool in the desert' },
  castle: { color: '#8a93a8', name: 'blue-grey', label: 'a turreted castle on a rise' },
  inner: { color: '#d08a4a', name: 'burnt orange', label: 'the scorched orange-red wasteland of the Inner Region' },
  mines: { color: '#7a6a5a', name: 'grey-brown', label: 'old mine shafts and spoil heaps' },
  vampire: { color: '#6a1020', name: 'blood red', label: "the Vampire's Tower, a dark spire" },
  pits: { color: '#3a2214', name: 'dark brown-black', label: 'smoking pits in the ground' },
  vfire: { color: '#ff6a1a', name: 'flame orange', label: 'the Valley of Fire, a gorge of flames and lava' },
  werewolf: { color: '#8a6a4a', name: 'wolf brown', label: "a werewolf's den among rocks" },
  death: { color: '#101010', name: 'black', label: 'the place where Death waits' },
  crypt: { color: '#5a5a6a', name: 'cold grey', label: 'a sunken stone crypt' },
  crown: { color: '#ffe04a', name: 'bright yellow', label: 'the Crown of Command atop its ancient tower at the very centre' },
  // ---- 龙之国度覆盖区（内域换成龙的地盘） ----
  drmines: { color: '#b04a2a', name: 'rust red', label: 'the Dragonstone Mines: mine shafts glittering with red dragonstone' },
  drvampire: { color: '#7a1a5a', name: 'dark magenta', label: 'the crag of the Vampiric Dragon' },
  hatchery: { color: '#e8d0a0', name: 'eggshell', label: 'the Dragon Hatchery: a nest of huge dragon eggs in warm ash' },
  hydra: { color: '#2a6a4a', name: 'deep jade', label: 'the steaming hollow of the Hydra Dragon' },
  covetous: { color: '#f0a020', name: 'amber gold', label: "the Covetous Dragon's treasure hoard" },
  drcrypt: { color: '#c8c8d8', name: 'bone white', label: 'the Dragonbone Crypt built from giant dragon bones' },
  drcrown: { color: '#ff3020', name: 'dragon red', label: 'the Crown of Command tower with the Dragon King coiled around it' },
  // ---- 大灾变覆盖区（内域换了三格） ----
  spire: { color: '#a0d8f0', name: 'frost blue', label: 'the Frozen Spire: a jagged spire of ice in a field of frost' },
  mutant: { color: '#6a8a20', name: 'sickly green', label: "the Mutant's Den: a reeking warped burrow among blighted rocks" },
  lich: { color: '#3a1a5a', name: 'deep violet', label: 'the Lich: a ruined necropolis under a cold violet glow' },
  // ---- 龙之塔 ----
  tbase: { color: '#d08a4a', name: 'burnt orange', label: 'the Plain of Peril: scorched ground at the foot of the tower where the spiral ramp begins' },
  landing: { color: '#b09a70', name: 'sandstone', label: 'a broad flat stone landing of the spiral ramp' },
  stairway: { color: '#6a5a8a', name: 'slate violet', label: 'a steep flight of stone stairs climbing to the next landing' },
  tcrown: { color: '#ffe04a', name: 'bright yellow', label: 'the summit platform with the Crown of Command and the Dragon King' },
  tcore: { color: '#4a3a30', name: 'dark taupe', label: "the battlemented roof of the tower's central keep beside the summit (not a space)" },
  tground: { color: '#2a1410', name: 'very dark red-brown', label: 'the volcanic land far below the tower (ash plains and glowing lava rivers)' },
};
/** 林地每种格子（SpaceDef.kind）的地形 */
const WOODLAND_TERRAIN: Record<string, keyof typeof TERRAIN> = {
  woodland_entrance: 'open', woods: 'woods', glade: 'glade', thicket: 'thicket', dense_forest: 'dense',
  bog: 'swamp', swampland: 'swamp', blasted_heath: 'heath', faerie_village: 'faerie', faerie_ring: 'ring',
  witch_tree: 'witch', crossroads: 'cross', mystic_glen: 'glen', mabs_lair: 'lair', meeting_with_destiny: 'destiny',
};
/** 地标（只给特殊格子写）：放在对应格子的位置，提示词里按画面百分比位置逐个点名 */
const WOODLAND_LANDMARKS: Record<string, string> = {
  woodland_entrance: 'the Woodland Entrance — the dirt road arrives from open grassland and passes between two huge gnarled oaks into the forest, with carved standing stones half hidden in ferns',
  witch_tree: 'the Witch Tree — one enormous ancient dead white tree with bare twisting branches like grasping fingers, crows circling',
  faerie_ring: 'the Faerie Ring — a ring of red-capped toadstools with tiny glowing winged faeries dancing above it',
  crossroads: 'the Crossroads — two dirt paths cross between old trees, an old mossy way-marker post with no writing',
  swampland: 'the Swampland — a wide misty mire with a broken boardwalk sinking into black mud',
  bog: 'a Bog — stagnant green-brown water between grassy tussocks and half-sunken logs',
  faerie_village: 'a Faerie Village — tiny round doors and windows glowing with lantern light in the roots of giant trees',
  blasted_heath: 'the Blasted Heath — a withered clearing of dead grey grass around a lone hollow dead tree',
  mystic_glen: 'the Mystic Glen — a clear spring in a mossy hollow with swirling silvery-blue magical mist',
  mabs_lair: "Mab's Lair — Queen Mab's dead blackened grove: a circle of thorny stumps around a jagged grey stone spire, skulls on stakes, sinister torchlight",
  meeting_with_destiny: 'the Meeting with Destiny — the deepest heart of the woodland, a huge ancient hollow stump whose roots coil like serpents around a dark opening, bathed in golden fateful light',
};

const CITY_TERRAIN: Record<string, keyof typeof TERRAIN> = {
  city_gate: 'gate', street: 'street', town_square: 'square', high_temple: 'temple', jail: 'jail', wharf: 'wharf',
  soothsayer: 'shop', armoury: 'shop', menagerie: 'shop', stables: 'shop', rogues_guild: 'shop', magic_emporium: 'shop', sorcerer: 'shop', apothecary: 'shop', academy: 'shop',
};
const CITY_LANDMARKS: Record<string, string> = {
  city_gate: 'the City Gate — a massive fortified gatehouse with a raised portcullis where the road enters through the city wall, a blank wooden notice board for wanted posters beside it',
  town_square: 'the Town Square — a bustling open market square with a stone fountain, a well and striped market stalls',
  high_temple: 'the High Temple — a towering white marble temple with tall stained-glass windows, golden censers and a white-robed high priest',
  academy: 'the Academy — a scholarly hall with tall bookcases, a slate blackboard, scrolls and a brass orrery',
  apothecary: 'the Apothecary — a shop whose shelves are crowded with glowing coloured potion bottles around a bubbling cauldron',
  sorcerer: "the Sorcerer's workshop — a crooked arcane study dominated by a giant brass astrolabe, with swirling magic",
  magic_emporium: 'the Magic Emporium — a shop of wands, crystal sceptres and spellbooks around a glowing blue magic circle on the floor',
  jail: 'the Jail — a grim stone prison with barred windows, chains and a skeleton in a cell',
  soothsayer: "the Soothsayer's tent — a starry purple tent where a fortune-teller gazes into a glowing crystal ball",
  armoury: 'the Armoury — a smithy with a glowing forge, an anvil and racks of swords, axes and plate armour',
  menagerie: 'the Menagerie — a pet shop of wooden cages full of exotic animals and birds',
  stables: 'the Stables — timber stables with horses, a mule and a cart in the hay',
  wharf: 'the Wharf — wooden docks on dark harbour water with moored rowing boats and gulls',
  rogues_guild: "the Rogues' Guild — a shadowy den under red lanterns where a hooded rogue holds out a gloved hand",
};

const DUNGEON_TERRAIN: Record<string, keyof typeof TERRAIN> = {
  dungeon_entrance: 'stairs', corridor: 'corridor', tunnel: 'tunnel', cavern: 'cavern', vault: 'vault',
  library: 'chamber', guard_room: 'chamber', cell: 'chamber', kitchen: 'chamber', torture_chamber: 'chamber',
  hall_of_darkness: 'darkhall', monster_pit: 'pit', summoning_circle: 'summon', treasure_chamber: 'treasure',
};
const DUNGEON_LANDMARKS: Record<string, string> = {
  dungeon_entrance: 'the Dungeon Entrance — worn stone steps lead down from sunlit broken ruins into the darkness, a brazier burning at the threshold',
  library: 'the Library — a vaulted chamber of towering bookshelves, fallen tomes and a reading lectern by candlelight',
  guard_room: 'the Guard Room — a horned demon guard standing before an iron-bound door, weapons racked on the wall',
  cell: 'the Cell — a row of barred dungeon cells with a prisoner behind the bars',
  kitchen: 'the Kitchen — a smoky dungeon kitchen with a great hearth, cauldrons and hanging meat',
  torture_chamber: 'the Torture Chamber — a rack, a wheel and iron instruments under red light',
  hall_of_darkness: 'the Hall of Darkness — a vast black void ringed by grinning skulls, swallowing the torchlight',
  monster_pit: 'the Monster Pit — a deep pit full of bones with slavering monsters climbing out',
  summoning_circle: 'the Summoning Circle — a ritual circle on the floor ringed with red candles and robed statues around a fire',
  treasure_chamber: 'the Treasure Chamber — mountains of gold coins and treasure chests guarded by the armoured Lord of Darkness, with a golden mirror',
  vault: 'a Vault — a heavy carved stone door with strongboxes and spilled coins',
};

const HIGHLAND_TERRAIN: Record<string, keyof typeof TERRAIN> = {
  highland_entrance: 'hentrance', hills: 'hills', cliff: 'cliff', ridgeway: 'ridge', ravine: 'ravine', ruined_mine: 'mine', glacier: 'glacier',
  canyon: 'canyon', mountain_pass: 'pass', precipice: 'precipice', waterfall: 'waterfall', lost_city: 'lostcity', ice_bridge: 'icebridge', eyrie: 'eyrie',
};
const HIGHLAND_LANDMARKS: Record<string, string> = {
  highland_entrance: 'the Highland Entrance — the track climbs from green foothills past tall carved standing stones (with no writing on them)',
  ridgeway: 'the Ridgeway — a narrow rocky path along a knife-edge mountain crest with scree falling away on both sides',
  ruined_mine: 'the Ruined Mine — a timbered mine entrance in a cliff with a rusted cart on broken rails and red warning flags',
  glacier: 'the Glacier — a broad blue-white river of cracked ice with deep crevasses',
  mountain_pass: 'the Mountain Pass — a high saddle between rock walls riddled with caves',
  waterfall: 'the Waterfall — a thundering waterfall plunging into a churning turquoise pool',
  lost_city: 'the Lost City — the tumbled pale-stone towers and broken colonnades of an ancient city half buried in rock',
  ice_bridge: 'the Ice Bridge — a thin arch of ice spanning a bottomless chasm',
  eyrie: "the Eyrie — the Eagle King, a giant golden-armoured eagle warrior, on his huge nest atop a pinnacle",
};

const MAIN_TERRAIN: Record<string, keyof typeof TERRAIN> = {
  fields: 'fields', plains: 'plains', woods: 'woods', forest: 'dense', hills: 'hills', ruins: 'ruins', crags: 'crags', graveyard: 'graveyard',
  village: 'town', chapel: 'town', city: 'town', tavern: 'town', sentinel: 'sentinel',
  portal: 'portal', black_knight: 'knight', hidden_valley: 'valley', cursed_glade: 'cursed', runes: 'runes', chasm: 'chasm', warlock: 'warlock',
  desert: 'desert', oasis: 'oasis', temple: 'temple', castle: 'castle',
  plain_of_peril: 'inner', mines: 'mines', vampire: 'vampire', pits: 'pits', valley_of_fire: 'vfire', werewolf: 'werewolf', death: 'death', crypt: 'crypt', crown: 'crown',
};
const MAIN_LANDMARKS: Record<string, string> = {
  village: 'the Village — a cluster of red-roofed half-timbered cottages with a smithy and a healer\'s hut',
  graveyard: 'the Graveyard — leaning headstones and a small ruined chapel among dead trees',
  sentinel: 'the Sentinel — a giant armoured stone sentinel standing guard over a stone bridge across the river',
  chapel: 'the Chapel — a small white chapel with a red roof and a bell tower',
  crags: 'the Crags — jagged grey rocks and boulders where travellers lose their way',
  city: 'the City — a walled city of towers, spires and red roofs',
  tavern: 'the Tavern — a timber-framed inn with a hanging sign (no writing) and a gibbet outside',
  ruins: 'Ruins — crumbling overgrown stone walls and broken arches',
  forest: 'the Forest — a dark tangled forest',
  portal: 'the Portal of Power — a colossal carved stone gateway with an iron-bound door leading inward',
  black_knight: 'the Black Knight — a black-armoured knight on a black warhorse barring the way',
  hidden_valley: 'the Hidden Valley — a secret green valley with a small blue lake',
  cursed_glade: 'the Cursed Glade — a gloomy hollow of twisted dead trees and green mist',
  runes: 'Runes — a ring of tall runestones with faintly glowing carvings (no readable letters)',
  chasm: 'the Chasm — a deep black crack in the earth with icy blue light below',
  warlock: "the Warlock's Cave — a dark cave mouth in a rock face glowing with green light",
  desert: 'a Desert — dry dunes with bleached bones',
  oasis: 'the Oasis — a palm-fringed pool with a small tent',
  temple: 'the Temple — an ancient domed sandstone temple',
  castle: 'the Castle — a turreted grey castle with pennants',
  plain_of_peril: 'the Plain of Peril — the threshold of the inner wasteland beside the great gateway',
  mines: 'the Mines — old mine shafts and spoil heaps',
  vampire: "the Vampire's Tower — a dark crooked spire with a giant bat circling",
  pits: 'the Pits — smoking holes in the ground where pit fiends lurk',
  valley_of_fire: 'the Valley of Fire — a gorge of flames and molten lava',
  werewolf: "the Werewolf Den — a mound of earth with a dark burrow among rocks",
  death: 'Death — the robed skeletal figure of Death with a scythe, sitting by a pair of dice',
  crypt: 'the Crypt — a sunken stone crypt with a broken lid',
  crown: 'the Crown of Command — a tall ancient spiral tower of pale stone at the very centre, crowned with a glowing red-gold crown',
};

/** 每块版图的说法：视角与重力、几条“道”、画布外的深色区、参考图里要照着的东西 */
interface BoardText {
  region: string; view: string; lanes: string; edges: string;
  /** 参考图 {1}：照着什么、拉伸处补成什么；{2}：道路线条的说明 */
  follow: string; fill: string; road: string;
  moods: [typeof SCENE_IDS[number], string][];
}
const NO_TEXT = 'No text anywhere, no borders, no frames, no grid lines, no tiles, no parchment boxes, no gems or ornaments, no arrows — just the landscape.';
const WOODLAND_TEXT: BoardText = {
  region: 'Woodland',
  view: 'Viewpoint: a high three-quarter view looking into the forest. The nearest forest floor runs along the bottom edge and the ground recedes upward; every tree stands upright with its roots and trunk below and its canopy above — gravity points straight down everywhere in the picture. The top edge fades into dark distant treetops, with no sky and no horizon.',
  lanes: 'Three long lanes of ground run along the strip (far, middle and near), linked by a winding dirt road exactly as in the layout map; bands of woodland, thickets, dark dense forest, swamps and sunny clearings flow across the lanes and blend naturally into each other — one coherent place, not a patchwork of separate pictures.',
  edges: 'The near-black areas at the top and bottom of the references are outside the board: along the top paint dark distant treetops fading to near black; along the bottom keep painting the nearest forest floor (roots, ferns, leaf litter) in deep shadow.',
  follow: 'the forest bands, swamps, clearings, landmarks and the road', fill: 'natural continuous forest', road: 'the tan line is the dirt road',
  moods: [
    ['scene-a', 'Warm late-afternoon sunlight slanting through the canopy, rich deep greens with golden highlights.'],
    ['scene-b', 'Soft misty morning light, cooler greens, pale blue-grey mist pooling over the swamps and in the dense forest.'],
    ['scene-c', 'Early autumn: deep greens mixed with golden, amber and russet foliage, long soft shadows.'],
  ],
};
const CITY_TEXT: BoardText = {
  region: 'City',
  view: 'Viewpoint: a high three-quarter view over a walled medieval fantasy city. The nearest street level runs along the bottom edge and the city recedes upward; every house, tower, statue, cart and person stands upright with its foundations below and its roofs above — gravity points straight down everywhere in the picture. The top edge fades into dark distant rooftops and chimneys, with no sky and no horizon.',
  lanes: 'Three long lanes run along the strip: the far and middle lanes are cobbled streets and little squares lined with half-timbered houses, linked into one winding street exactly as the road in the layout map; the near lane is a row of shopfronts and great buildings opening onto that street (temple, academy, apothecary, sorcerer, magic emporium, jail, soothsayer, armoury, menagerie, stables, wharf, rogues\' guild). The districts blend naturally into each other — one coherent city, not a patchwork of separate pictures.',
  edges: 'The near-black areas at the top and bottom of the references are outside the board: along the top paint dark distant rooftops fading to near black; along the bottom keep painting the nearest cobbles, doorsteps and shop interiors in deep shadow.',
  follow: 'the streets, squares, shops, landmarks and the main street', fill: 'natural continuous streets and buildings', road: 'the tan line is the main cobbled street',
  moods: [
    ['scene-a', 'Warm late-afternoon sunlight raking across the rooftops and cobbles, rich warm stone and timber with golden highlights.'],
    ['scene-b', 'Soft misty morning light, cooler colours, pale blue-grey mist drifting between the houses and over the harbour.'],
    ['scene-c', 'Early autumn: golden and russet leaves on the street trees and in the gutters, amber light, long soft shadows.'],
  ],
};
const DUNGEON_TEXT: BoardText = {
  region: 'Dungeon',
  view: 'Viewpoint: a high three-quarter view into a vast underground dungeon. The nearest cave floor runs along the bottom edge and the dungeon recedes upward; every pillar, stalagmite, door, statue and creature stands upright with its base below and its top above — gravity points straight down everywhere in the picture. The top edge fades into a dark distant cave ceiling of hanging stalactites, with no sky and no horizon.',
  lanes: 'Three long lanes of passages run along the strip (far, middle and near), linked by one winding stone-flagged passage exactly as the road in the layout map; carved corridors, rough tunnels, wide caverns and torch-lit chambers open into each other through arches and broken walls — one coherent dungeon, not a patchwork of separate rooms.',
  edges: 'The near-black areas at the top and bottom of the references are outside the board: along the top paint the dark cave ceiling with stalactites fading to near black; along the bottom keep painting the nearest rocky floor, rubble and bones in deep shadow.',
  follow: 'the corridors, tunnels, caverns, chambers, landmarks and the passage', fill: 'natural continuous rock and passages', road: 'the tan line is the main passage',
  moods: [
    ['scene-a', 'Warm golden torchlight and the orange glow of braziers and lava, rich ochres and browns with golden highlights.'],
    ['scene-b', 'Cool misty underground light, blue-grey vapour pooling in the caverns, pale shafts of light from cracks above.'],
    ['scene-c', 'Autumn palette: amber, russet and ochre stone, dry fallen leaves blown in at the entrance, long soft shadows from the torches.'],
  ],
};
const HIGHLAND_TEXT: BoardText = {
  region: 'Highlands',
  // 高地竖臂要转 90° 摆放：高耸的峭壁、瀑布正面一转就成了“横着倒的悬崖”，所以要求更高的俯角、起伏平缓，地貌铺在地面上
  view: 'Viewpoint: a high, steep bird\'s-eye three-quarter view looking down onto wild mountain highlands, close to a painted map: the ground fills the picture and recedes gently upward. Show the terrain spread out on the ground — grassy slopes and terraces, scree fields, low rocky ridges, ravines seen from above as dark clefts, glacier tongues, mountain tarns and streams — rather than tall vertical cliff faces, sheer rock walls or big side-on waterfalls. Every pine tree, standing stone, building and figure stands upright with its base below and its top above — gravity points straight down everywhere in the picture. The top edge fades into dark distant moorland and near-black mist, with no open sky and no horizon line.',
  lanes: 'Three long lanes of ground run along the strip (far, middle and near), linked by one winding mountain track exactly as the road in the layout map; green hills, grey cliffs, deep ravines, red-brown canyons and blue-white glaciers flow across the lanes and blend naturally into each other — one coherent mountain range, not a patchwork of separate pictures.',
  edges: 'The near-black areas at the top and bottom of the references are outside the board: along the top paint dark distant mountain shoulders fading into near-black mist; along the bottom keep painting the nearest rocks, scree and heather in deep shadow.',
  follow: 'the hills, cliffs, ravines, canyons, ice, landmarks and the track', fill: 'natural continuous mountainside', road: 'the tan line is the mountain track',
  moods: [
    ['scene-a', 'Warm late-afternoon sunlight on the slopes, rich greens and warm stone with golden highlights.'],
    ['scene-b', 'Soft misty morning light, cooler colours, pale blue-grey cloud lying in the ravines and over the glaciers.'],
    ['scene-c', 'Early autumn: bracken and grass turning golden, amber and russet on the hills, fresh snow on the high rocks, long soft shadows.'],
  ],
};
const MAIN_TEXT: BoardText = {
  region: 'Realm',
  view: 'Viewpoint: a high three-quarter view across a fantasy kingdom. The nearest ground runs along the bottom edge and the land recedes upward; every tree, building, tower, rock and figure stands upright with its base below and its top above — gravity points straight down everywhere in the picture. No sky and no horizon: the top edge of the picture is the far inner land.',
  lanes: 'Two broad lanes run along the whole strip: the near lane (lower half) is the gentle Outer Region — a patchwork of hedged farm fields, small woods, grassy plains, rolling hills and ruins; the far lane (upper half) is the wilder Middle Region — rocky hills, runestones, a black chasm, dry desert with an oasis, a dark cursed glade and a hidden valley. A wide winding blue river (the Storm River) runs along the whole strip between the two lanes exactly as the blue band in the layout map, and dirt roads run through both lanes. Everything blends naturally into one coherent land, not a patchwork of separate pictures.',
  edges: 'Along the top edge the middle region gives way to the scorched orange wasteland of the inner region (a separate picture will be blended over it); along the bottom keep painting the nearest fields, hedges and grass in soft shadow. The near-black areas of the references are outside the board.',
  follow: 'the fields, woods, hills, river, desert, landmarks and the roads', fill: 'natural continuous countryside', road: 'the tan lines are dirt roads and the wide blue band is the river',
  moods: [
    ['scene-a', 'Warm late-afternoon sunlight, rich greens and golden fields with golden highlights.'],
    ['scene-b', 'Soft misty morning light, cooler greens, pale blue-grey mist lying along the river and in the hollows.'],
    ['scene-c', 'Early autumn: golden stubble fields, amber, russet and gold woods, long soft shadows.'],
  ],
};

const ASPECTS: [string, number][] = [['16:9', 16 / 9], ['4:3', 4 / 3], ['1:1', 1], ['3:4', 3 / 4], ['9:16', 9 / 16]];
/**
 * 生图画布：Codex 各画幅的总像素差不多（方图 1254 × 1254，3:4 是 1086 × 1448，都约 157 万），
 * 所以取补边最少（版图占画幅面积比例最大）的画幅，经典底图居中、两边（或上下）补黑边。
 * 参考图整张先画在这块画布上，再展开成横条（展开网格按 canvas.x / y 平移取样）。
 */
export function sceneCanvas(w: number, h: number): SceneCanvas {
  const r = w / h;
  const use = (x: number) => (x >= r ? r / x : x / r);
  const [aspect, a] = ASPECTS.reduce((best, cur) => (use(cur[1]) > use(best[1]) ? cur : best));
  return a >= r
    ? { w: Math.round(h * a), h, x: Math.round((h * a - w) / 2), y: 0, aspect }
    : { w, h: Math.round(w / a), x: 0, y: Math.round((w / a - h) / 2), aspect };
}

/** 文字框的厚度（经典底图像素）：竖臂格的竖排文字框在右侧，横带格的文字框在下方，拐角格两边都有 */
const WOODLAND_PANEL = 64;
/** 往外多涂一圈，把文字框两头的宝石角花和描边一起盖住 */
const PANEL_PAD = 12;
/** 往外扩一圈，但不越过扫描图的有效范围（外面是黑边） */
const padIn = (content: Rect, r: Rect, pad = PANEL_PAD): Rect => [Math.max(content[0], r[0] - pad), Math.max(content[1], r[1] - pad), Math.min(content[2], r[2] + pad), Math.min(content[3], r[3] + pad)];
/**
 * 林地经典底图上要涂掉的部分：每格的英文文字框（竖臂在右、横带在下、拐角格两边都有），外加几处印着字的箭头路牌。
 */
export function woodlandMask(): Rect[] {
  const out: Rect[] = [];
  const pad = (r: Rect) => padIn(WOODLAND_CONTENT, r);
  // 竖臂三列的格子（含拐角格）左边界正好是 916 / 1119 / 1313；底排靠右的格子虽然也在 x ≥ 916，但文字框在下方
  const ARM_X = [916, 1119, 1313];
  for (const [id, r] of Object.entries(WOODLAND_RECTS)) {
    const arm = ARM_X.includes(r[0]) && r[1] < 1150, corner = !!WOODLAND_EXTRA[id];
    if (arm) out.push(pad([r[2] - WOODLAND_PANEL, r[1], r[2], r[3]]));
    if (!arm || corner) {
      const x0 = Math.min(r[0], ...(WOODLAND_EXTRA[id] ?? []).map((e) => e[0]));
      out.push(pad([x0, r[3] - WOODLAND_PANEL, r[2], r[3]]));
    }
  }
  // “To the Forest” 路牌（入口格左侧）、横带左端和竖臂顶端的方向箭头
  out.push([916, 110, 985, 215], [30, 900, 110, 965], [1265, 8, 1330, 70]);
  return out;
}

// 其余版图的文字框按扫描图逐条实测（羊皮纸色的连续行 / 列，±3px），一条文字框贯穿一整列 / 一整排，所以直接写成长条
/** 城市扫描图的有效范围（左边 66 以外、上边 41 以外是黑底） */
export const CITY_CONTENT: Rect = [66, 41, 1563, 1388];
/** 城市：街道两列 / 两排的文字框在内侧（左 / 上），商店列 / 行的在外侧（右 / 下）；城门的通缉榜和路牌、市镇广场的竖排标题另列 */
export function cityMask(): Rect[] {
  return ([
    [974, 41, 1036, 790], // 外排街道（城门往上）：竖排文字框在左
    [1148, 41, 1208, 906], // 内排街道：竖排文字框在左
    [1494, 41, 1556, 1388], // 商店列 + 监狱：竖排文字框在右
    [66, 800, 975, 862], // 上排街道 + 通缉榜：文字框在上
    [66, 982, 1100, 1044], // 下排街道：文字框在上
    [66, 1319, 1563, 1382], // 商店行 + 监狱：文字框在下
    [1148, 900, 1212, 1062], // 市镇广场的竖排规则（接着内排那一列往下）
    [1110, 922, 1146, 1056], // 市镇广场的竖排标题
    [960, 790, 1080, 900], // 城门的通缉榜右端和“To the City”路牌
  ] as Rect[]).map((r) => padIn(CITY_CONTENT, r));
}
export const DUNGEON_CONTENT: Rect = [36, 15, 1533, 1363];
/** 地下城：竖臂三列的竖排文字框都在左（外侧），横带三排的文字框都在下（外侧）；入口格右上角是“To the Ruins”路牌 */
export function dungeonMask(): Rect[] {
  return ([
    [44, 15, 98, 1363], [238, 15, 297, 1165], [429, 15, 487, 972],
    [429, 916, 1533, 963], [238, 1108, 1533, 1158], [44, 1302, 1533, 1354],
    [535, 20, 616, 120],
  ] as Rect[]).map((r) => padIn(DUNGEON_CONTENT, r));
}
export const HIGHLAND_CONTENT: Rect = [36, 1, 1533, 1348];
/** 高地：同地下城（竖排文字框在左、横排在下）；入口格右上角是“To the Crags”路牌 */
export function highlandMask(): Rect[] {
  return ([
    [40, 1, 98, 1348], [237, 1, 297, 1147], [426, 1, 487, 956],
    [426, 895, 1533, 955], [237, 1085, 1533, 1147], [40, 1286, 1533, 1348],
    [565, 5, 632, 120],
  ] as Rect[]).map((r) => padIn(HIGHLAND_CONTENT, r));
}
/** 主版图扫描图里有画的范围（同 BoardMap 的 MAIN_FRAME；定义在 board-overlay.ts，覆盖风景也要用） */
export const MAIN_CONTENT: Rect = MAIN_CONTENT_RECT;
/** 主版图的内域（内圈 + 王冠）：横条不展开它，单独画中心图 */
export const MAIN_INNER: Rect = MAIN_INNER_RECT;
/** 主版图：三圈的文字框都在每格的外侧，每一边是一整条（外圈 / 中圈 / 内圈 × 上 / 左 / 下 / 右） */
export function mainMask(): Rect[] {
  // [上 y0, y1, 左 x0, x1, 下 y0, y1, 右 x0, x1]
  const rings: [number, number, number, number, number, number, number, number][] = [
    [69, 121, 51, 104, 1580, 1632, 2410, 2463],
    [294, 347, 309, 361, 1344, 1397, 2148, 2201],
    [513, 565, 515, 567, 1129, 1181, 1926, 1978],
  ];
  return rings.flatMap(([t0, t1, l0, l1, b0, b1, r0, r1]): Rect[] => [[l0, t0, r1, t1], [l0, t0, l1, b1], [l0, b0, r1, b1], [r0, t0, r1, b1]]).map((r) => padIn(MAIN_CONTENT, r));
}

/** 格子中心（并集里主矩形的中心） */
const centre = (r: Rect): Pt => [Math.round((r[0] + r[2]) / 2), Math.round((r[1] + r[3]) / 2)];

/** 布局示意图：每格涂地形色，土路按移动路径连起每格中心（order 指定路径；默认按格子顺序），特殊格子画地标记号 */
export function boardMap(spaces: SpaceDef[], rects: Record<string, Rect>, extra: Record<string, Rect[]>, terrain: Record<string, string>, landmarks: Record<string, string>, entry?: Pt, opts: { order?: string[]; lines?: MapLine[] } = {}): BoardSpec['map'] {
  const list = spaces.filter((sp) => rects[sp.id]);
  const cells: MapCell[] = list.map((sp) => ({ id: sp.id, kind: sp.kind, rects: [rects[sp.id], ...(extra[sp.id] ?? [])], color: TERRAIN[terrain[sp.kind] ?? 'woods'].color }));
  const road: Pt[] = [...(entry ? [entry] : []), ...(opts.order ?? list.map((sp) => sp.id)).map((id) => centre(rects[id]))];
  const marks = list.filter((sp) => landmarks[sp.kind]).map((sp) => {
    const [x, y] = centre(rects[sp.id]);
    return { kind: sp.kind, x, y, color: TERRAIN[terrain[sp.kind] ?? 'woods'].color };
  });
  return { cells, road, marks, ...(opts.lines ? { lines: opts.lines } : {}) };
}

/** 风景提示词（横条第 k 段）：视角与重力、几条“道”、逐个地标在这段画布上的位置 */
export function stripPrompt(spec: BoardSpec, k: number, spaces: SpaceDef[], landmarks: Record<string, string>, text: BoardText, mood: string): string {
  const st = spec.strip, n = st.segs.length;
  const seen = new Set<string>();
  const marks = spaces.filter((sp) => landmarks[sp.kind]).flatMap((sp) => {
    const cell = spec.map.cells.find((c) => c.id === sp.id);
    if (!cell) return [];
    const c = centre(cell.rects[0]);
    // 闭合环：空洞（内域）里的地标归中心图
    const uv = toStrip(st, ...c);
    if (!uv || uv[1] < 0) return [];
    const at = pctOnSeg(st, k, ...c);
    if (!at) return [];
    const where = `${at[0]}% from the left, ${at[1]}% from the top`;
    const first = !seen.has(sp.kind);
    seen.add(sp.kind);
    return [first ? `${landmarks[sp.kind]} (centred about ${where})` : `another ${sp.en.toLowerCase()} (about ${where})`];
  });
  return [
    `Section ${k + 1} of ${n} of one long continuous horizontal panorama of a painted fantasy ${text.region.toLowerCase()}; the ${n === 2 ? 'two' : n} sections are later joined side by side into one picture${k ? `, this one continuing to the right of section ${k}` : ''}.`,
    ...(st.closed ? [`The panorama is a closed loop: the right end of section ${n} joins back onto the left end of section 1.`] : []),
    text.view,
    text.lanes,
    marks.length ? `Landmarks in this section, each painted at its place in the layout: ${marks.join('; ')}.` : 'There are no special landmarks in this section; paint the ordinary terrain of the layout map.',
    text.edges,
    mood,
    NO_TEXT,
  ].join(' ');
}

/** 图例：这块版图用到的地形色 */
const legendOf = (terrain: Record<string, string>) => [...new Set(Object.values(terrain))].map((t) => `${TERRAIN[t].name} (${TERRAIN[t].color}) = ${TERRAIN[t].label}`).join('; ');

/** 参考图各自的用途（{1} = 去文字框的经典底图展开段，{2} = 布局示意图展开段，第 2 段起另有 {3} = 续画参考） */
export function stripRefNote(terrain: Record<string, string>, k: number, text: BoardText = WOODLAND_TEXT, st?: StripSpec): string {
  const closing = !!st?.closed && k === st.segs.length - 1;
  return [
    `References: {1} is the original printed board unrolled into this strip, with its rule text boxes blurred out; follow where ${text.follow} are, but repaint everything in the art style above. Ignore the blurry horizontal bands, the thin seams between the old square pictures and any stretched or smeared areas (where the board turned a corner) — paint ${text.fill} there.`,
    `{2} is a colour-coded terrain map of the same strip at exactly the same scale and position: each flat colour block is one board space, ${text.road} and the dots mark landmarks. Colour legend: ${legendOf(terrain)}.`,
    'Put each terrain and landmark at exactly its place in the map so the painting lines up with the board spaces, but blend neighbouring terrains smoothly with no visible block edges or straight seams.',
    ...(closing
      ? [`{3} is this same section with its left part already painted (the right end of section ${k}) and its right part already painted (the left end of section 1, where the loop closes): reproduce both painted parts exactly — same trees, roads, colours and light, same positions — and paint the middle so that it joins them seamlessly.`]
      : k ? [`{3} is this same section with its left part already painted (the right end of section ${k}): reproduce that painted part exactly — same trees, road, colours and light, same positions — and continue it seamlessly to the right.`] : []),
    'Keep the same framing as the references (16:9, everything in the same place). Never reproduce any text, text boxes, gems, knotwork, arrows, colour blocks or grid lines from the references.',
  ].join(' ');
}

/** 主版图中心图的提示词：内域近乎正俯视（各个方向看都不别扭），地标按画布百分比点名 */
export function centerPrompt(spec: BoardSpec, spaces: SpaceDef[], landmarks: Record<string, string>, mood: string): string {
  const c = spec.center!, [x0, y0, x1, y1] = c.rect;
  const marks = spaces.filter((sp) => landmarks[sp.kind]).flatMap((sp) => {
    const cell = spec.map.cells.find((m) => m.id === sp.id);
    if (!cell) return [];
    const [x, y] = centre(cell.rects[0]);
    if (x < c.hole[0] || x >= c.hole[2] || y < c.hole[1] || y >= c.hole[3]) return [];
    return [`${landmarks[sp.kind]} (centred about ${Math.round(((x - x0) / (x1 - x0)) * 100)}% from the left, ${Math.round(((y - y0) / (y1 - y0)) * 100)}% from the top)`];
  });
  return [
    'The heart of a fantasy board game realm: the Inner Region, painted as a nearly straight-down aerial view from high above (very little perspective, no horizon, no sky), so that it reads correctly from every side of the board.',
    'The ground is one flat continuous landscape running right out to all four edges of the picture: no raised plateau, no cliff or step around the edge, no frame, border or vignette — it will be blended seamlessly into the surrounding board.',
    'A scorched orange-red wasteland of cracked earth, dust, dunes and rocky outcrops under a burning amber haze, ringed by a loop of dusty track that links its eight places, with the great tower of the Crown of Command lying across the middle.',
    `Landmarks, each painted at its place in the layout: ${marks.join('; ')}.`,
    'Around the very edges of the picture the wasteland gives way to the rockier, greener ground of the middle region; that border will be blended into the surrounding painting.',
    mood,
    NO_TEXT,
  ].join(' ');
}
export function centerRefNote(terrain: Record<string, string>): string {
  return [
    'References: {1} is the original printed centre of the board with its rule text boxes blurred out; follow where the wasteland, the tower, the landmarks and the track are, but repaint everything in the art style above as a near top-down aerial view.',
    `{2} is a colour-coded terrain map of the same area at exactly the same scale and position: each flat colour block is one board space, the tan lines are tracks and the dots mark landmarks. Colour legend: ${legendOf(terrain)}.`,
    'Put each terrain and landmark at exactly its place in the map, but blend neighbouring areas smoothly with no visible block edges or straight seams. Keep the same framing as the references (16:9). Never reproduce any text, text boxes, colour blocks or grid lines from the references.',
  ].join(' ');
}

const refsOf = (board: string, n: number): BoardSpec['refs'] => ({
  masked: `${REF_DIR}/${board}/scene-masked.png`, layout: `${REF_DIR}/${board}/scene-layout.png`,
  strip: Array.from({ length: n }, (_, i) => ({ masked: `${REF_DIR}/${board}/strip-masked-${i + 1}.png`, layout: `${REF_DIR}/${board}/strip-layout-${i + 1}.png` })),
});

/** 林地的版图规格（参考图、文字框、示意图） */
export function woodlandSpec(): BoardSpec {
  const canvas = sceneCanvas(WOODLAND_W, WOODLAND_H);
  // 内角点 = 左上空洞的右下角；横带从扫描图左边缘起、竖臂到上边缘；带宽 = 竖臂宽 = 横带高（598）
  const strip = stripSpec({ x0: WOODLAND_CONTENT[0], y0: WOODLAND_CONTENT[1], px: WOODLAND_HOLE[2], py: WOODLAND_HOLE[3], t: WOODLAND_CONTENT[2] - WOODLAND_HOLE[2] });
  return {
    src: 'public/art/board/woodland.webp', w: WOODLAND_W, h: WOODLAND_H, content: WOODLAND_CONTENT, hole: WOODLAND_HOLE, canvas,
    refs: refsOf('woodland', strip.segs.length),
    strip,
    mask: woodlandMask(),
    // 土路从林地入口（w1）上方的版图边缘进来
    map: boardMap(WOODLAND_SPACES, WOODLAND_RECTS, WOODLAND_EXTRA, WOODLAND_TERRAIN, WOODLAND_LANDMARKS, [1017, 1]),
  };
}

/**
 * 城市：同林地的朝向（空洞在左上，竖臂在右、横带在下；扫描图核实过：竖臂插画地面朝右、横带朝下）。
 * 横带从 66 起、竖臂到 41；带宽取竖臂宽 / 横带高里大的那个（597 / 598）。土路 = 街道环路 c1 → … → c18 → c1，从城门左上（主版图那边）进来。
 */
export function citySpec(): BoardSpec {
  const hole: Rect = [0, 0, 966, 790];
  const strip = lStrip({ corner: 'br', hole, bandEnd: CITY_CONTENT[0], armEnd: CITY_CONTENT[1], t: Math.max(CITY_CONTENT[2] - hole[2], CITY_CONTENT[3] - hole[3]), maxSegs: 2 });
  const order = [...Array.from({ length: 18 }, (_, i) => `c${i + 1}`), 'c1'];
  return {
    src: 'public/art/board/city.webp', w: CITY_W, h: CITY_H, content: CITY_CONTENT, hole, canvas: sceneCanvas(CITY_W, CITY_H),
    refs: refsOf('city', strip.segs.length), strip, mask: cityMask(),
    map: boardMap(CITY_SPACES, CITY_RECTS, CITY_EXTRA, CITY_TERRAIN, CITY_LANDMARKS, [900, 700], { order }),
  };
}
/**
 * 地下城：空洞在右上（竖臂在左、横带在下），和林地左右相反；扫描图核实过：竖臂插画地面朝左（外侧）、横带朝下。
 * 展开时从竖臂顶端（入口）往下 → 左下拐角 → 横带向右到宝藏室，同样是逆时针，画面转正不镜像。通道从入口格上边进来。
 */
export function dungeonSpec(): BoardSpec {
  const hole: Rect = [616, 0, DUNGEON_W, 793];
  const strip = lStrip({ corner: 'bl', hole, bandEnd: DUNGEON_CONTENT[2], armEnd: DUNGEON_CONTENT[1], t: Math.max(hole[0] - DUNGEON_CONTENT[0], DUNGEON_CONTENT[3] - hole[3]), maxSegs: 2 });
  return {
    src: 'public/art/board/dungeon.webp', w: DUNGEON_W, h: DUNGEON_H, content: DUNGEON_CONTENT, hole, canvas: sceneCanvas(DUNGEON_W, DUNGEON_H),
    refs: refsOf('dungeon', strip.segs.length), strip, mask: dungeonMask(),
    map: boardMap(DUNGEON_SPACES, DUNGEON_RECTS, DUNGEON_EXTRA, DUNGEON_TERRAIN, DUNGEON_LANDMARKS, [521, 1]),
  };
}
/** 高地：朝向同地下城（空洞在右上），竖臂插画地面朝左、横带朝下。山路从入口格上边进来 */
export function highlandSpec(): BoardSpec {
  const hole: Rect = [632, 0, HIGHLAND_W, 763];
  const strip = lStrip({ corner: 'bl', hole, bandEnd: HIGHLAND_CONTENT[2], armEnd: HIGHLAND_CONTENT[1], t: Math.max(hole[0] - HIGHLAND_CONTENT[0], HIGHLAND_CONTENT[3] - hole[3]), maxSegs: 2 });
  return {
    src: 'public/art/board/highland.webp', w: HIGHLAND_W, h: HIGHLAND_H, content: HIGHLAND_CONTENT, hole, canvas: sceneCanvas(HIGHLAND_W, HIGHLAND_H),
    refs: refsOf('highland', strip.segs.length), strip, mask: highlandMask(),
    map: boardMap(HIGHLAND_SPACES, HIGHLAND_RECTS, HIGHLAND_EXTRA, HIGHLAND_TERRAIN, HIGHLAND_LANDMARKS, [530, 1]),
  };
}

/** 主版图的格子（按 layout.ts 的顺序：外圈 o0–o23、中圈 m0–m15、内圈 i0–i7、王冠） */
export const MAIN_SPACES: SpaceDef[] = Object.keys(MAIN_RECTS).map((id) => SPACE[id]).filter(Boolean);
/**
 * 主版图：外圈 + 中圈绕内域展开成一条闭合横条（重力向外辐射：四边的格子地面朝版图外缘，扫描图上三圈的文字框都在外侧、上边一排是倒着印的），
 * 四个角用和角落版图一样的超椭圆放射；内域（内圈 + 王冠）单独画一张近乎正俯视的中心图，弯回时羽化贴上去。
 * 示意图：外圈的路是主土路（闭合），中圈、内圈各一圈附加路，内圈到王冠一小段；风暴河沿外圈 / 中圈的分界绕一整圈。
 */
export function mainSpec(): BoardSpec {
  const [hx0, hy0, hx1, hy1] = MAIN_INNER;
  const [ax0, ay0, ax1, ay1] = MAIN_CONTENT;
  // 带宽 = 内域到版图外缘最远的那一边
  const t = Math.max(hy0 - ay0, ay1 - hy1, hx0 - ax0, ax1 - hx1);
  const strip = ringStrip({ hole: MAIN_INNER, content: MAIN_CONTENT, t });
  const loop = (p: string, n: number) => [...Array.from({ length: n }, (_, i) => `${p}${i}`), `${p}0`];
  const pts = (ids: string[]) => ids.map((id) => centre(MAIN_RECTS[id]));
  const river: Pt[] = [[305, 296], [2205, 296], [2205, 1398], [305, 1398], [305, 296]];
  return {
    src: 'public/art/board/board.webp', w: BOARD_W, h: BOARD_H, content: MAIN_CONTENT, hole: MAIN_INNER, canvas: sceneCanvas(BOARD_W, BOARD_H),
    refs: refsOf('main', strip.segs.length), strip, mask: mainMask(), clipContent: true,
    // 中心图位置：内域外扩 60 再补成 16:9（board-overlay.ts 的 centerRect，覆盖风景的中心图贴在同一个位置）
    center: { rect: MAIN_CENTER_RECT, hole: MAIN_INNER, feather: CENTER_FEATHER, masked: `${REF_DIR}/main/center-masked.png`, layout: `${REF_DIR}/main/center-layout.png` },
    map: boardMap(MAIN_SPACES, MAIN_RECTS, MAIN_ART_EXTRA, MAIN_TERRAIN, MAIN_LANDMARKS, undefined, {
      order: loop('o', 24),
      lines: [{ kind: 'river', pts: river }, { kind: 'road', pts: pts(loop('m', 16)) }, { kind: 'road', pts: pts(loop('i', 8)) }, { kind: 'road', pts: pts(['i4', 'crown']) }],
    }),
  };
}

/** 续画参考图（前一段画好后由 board-gen.ts 生成）：第 2 段 cont-<候选>.png，第 3 段起 cont-<候选>-<n>.png */
export const contRef = (board: string, scene: string, seg = 2) => `${REF_DIR}/${board}/cont-${scene}${seg === 2 ? '' : `-${seg}`}.png`;

/** 一块版图的素材条目：3 张风景候选（各 n 段横条；主版图另加中心图）+ 名牌底图（只有 plate = true 的那块版图出） */
export function boardItems(board: string, text: BoardText, spec: BoardSpec, spaces: SpaceDef[], terrain: Record<string, string>, landmarks: Record<string, string>, plate = false, centerTerrain: Record<string, string> = {}): BoardItem[] {
  const n = spec.strip.segs.length;
  return [
    ...Array.from({ length: n }, (_, k) => k).flatMap((k) => text.moods.map(([scene, mood]): BoardItem => ({
      board, kind: k ? 'seg2' : 'seg1', id: `${scene}-${k + 1}`, scene, seg: k + 1, aspect: spec.strip.aspect,
      prompt: stripPrompt(spec, k, spaces, landmarks, text, mood),
      ref: [spec.refs.strip[k].masked, spec.refs.strip[k].layout, ...(k ? [contRef(board, scene, k + 1)] : [])],
      refNote: stripRefNote(terrain, k, text, spec.strip),
    }))),
    ...(spec.center ? text.moods.map(([scene, mood]): BoardItem => ({
      board, kind: 'center', id: `${scene}-center`, scene, aspect: '16:9',
      prompt: centerPrompt(spec, spaces, landmarks, mood),
      ref: [spec.center!.masked, spec.center!.layout],
      refNote: centerRefNote(centerTerrain),
    })) : []),
    ...(plate ? [{ board, kind: 'frame' as const, id: 'plate', aspect: '16:9', fit: 'trim' as const, width: 384,
      prompt: 'One small blank aged parchment label, a short rectangle with slightly torn soft edges and a tiny curl at each end, warm cream and tan vellum with soft stains, a thin dark brown inked border line, completely blank with nothing written on it. Viewed straight on, centred, isolated on a perfectly flat pure white (#FFFFFF) background with no cast shadow.' }] : []),
  ];
}

/** 方案 A 的旧条目（格子插画按 kind、底纹、框饰），只做记录 */
const deprecatedA = (board: string, spaces: SpaceDef[]) => [...new Set(spaces.map((s) => s.kind)), 'ground', 'border', 'corner'].map((id) => `${board}/${id}`);

/** 主版图只取外圈 + 中圈的地形写进横条图例（内域的归中心图） */
const mainTerrainOf = (re: RegExp) => Object.fromEntries(Object.entries(MAIN_TERRAIN).filter(([k]) => MAIN_SPACES.some((sp) => sp.kind === k && re.test(sp.id))));
const ringTerrain = () => mainTerrainOf(/^[om]\d/);
/** 中心图的图例：内域的地形 */
const innerTerrain = () => mainTerrainOf(/^(i\d|crown)/);

// ======================= 龙之塔：一张塔顶俯视图 =======================
// 16 格（塔底 + 14 格台阶 + 塔顶）排在 5 × 4 网格上的方形螺旋：塔底危难平原在左上角，沿上边向右 → 右边向下 → 下边向左 → 内圈向上 → 向右 → 向下一格到塔顶；
// 左列下面三格在塔外，(2, 2) 是螺旋中间空出来的塔心。
// 不像角落版图那样展开成横条：螺旋越往里圈越小，最里面几格挤成 2 × 2，绕中心放射弯回时最内圈要压成一个点、外圈拉长几倍，格子全变形；
// 展开后 16 格 × 290 = 4640 长、290 高，要切十来段才能画完。所以画成一张近乎正俯视的塔顶鸟瞰：俯视没有上下，从哪边看都不别扭，
// “重力”变成高度——外圈最低、一圈比一圈高，塔顶在中间，内圈的墙把影子投向外圈（同主版图中心图的做法）。

/** 龙之塔示意图的格子：螺旋顺序（dt0 塔底 … dt15 塔顶），阶梯 / 塔层按 DRAGON_TOWER_SPACES */
export function towerSpec(): TowerSpec {
  const ids = Object.keys(CHALLENGE_TOWER_RECTS);
  const type = (i: number): TowerSpec['cells'][number]['type'] => (i === 0 ? 'base' : i === ids.length - 1 ? 'crown' : DRAGON_TOWER_SPACES[i]?.stairway ? 'stairway' : 'landing');
  const color = { base: TERRAIN.tbase.color, landing: TERRAIN.landing.color, stairway: TERRAIN.stairway.color, crown: TERRAIN.tcrown.color };
  const cells = ids.map((id, i) => ({ id, type: type(i), rect: CHALLENGE_TOWER_RECTS[id], color: color[type(i)], step: i }));
  // 空着的网格位置：在网格边上的是塔外，在里面的是塔心
  const used = new Set(Object.values(DRAGON_CHALLENGE_GRID).map(([x, y]) => `${x},${y}`));
  const [gw, gh] = TOWER_GRID_SIZE;
  const core: Rect[] = [];
  for (let x = 1; x < gw - 1; x++) for (let y = 1; y < gh - 1; y++) if (!used.has(`${x},${y}`)) core.push(towerCellRect(x, y));
  return {
    w: TOWER_W, h: TOWER_H, canvas: sceneCanvas(TOWER_W, TOWER_H),
    refs: { layout: `${REF_DIR}/tower/scene-layout.png`, height: `${REF_DIR}/tower/scene-height.png` },
    cells, ground: TERRAIN.tground.color, path: cells.map((c) => centre(c.rect)), core, coreColor: TERRAIN.tcore.color,
  };
}
const TOWER_MOODS: [typeof SCENE_IDS[number], string][] = [
  ['scene-a', 'Warm late-afternoon sunlight raking across the stone, long shadows falling outward from the inner laps, golden highlights on the treasure.'],
  ['scene-b', 'Soft misty morning light, cooler colours, pale blue-grey cloud drifting around the lower laps of the tower while the summit rises clear.'],
  ['scene-c', 'Early autumn: amber light, ivy on the walls turning red and gold, dry leaves blown across the landings, long soft shadows.'],
];
const TOWER_TYPE_TEXT = {
  landing: 'a broad flat stone landing (scorched flagstones, claw marks, dragon bones, scattered coins, a brazier or a dragon-headed gargoyle)',
  stairway: 'a steep flight of stone stairs climbing to the next landing',
} as const;
/** 龙之塔的提示词：塔顶俯视、方形螺旋坡道、各格按画布百分比点名 */
export function towerPrompt(spec: TowerSpec, mood: string): string {
  const cv = spec.canvas;
  const pct = (r: Rect) => { const [x, y] = centre(r); return `${Math.round(((x + cv.x) / cv.w) * 100)}% from the left, ${Math.round(((y + cv.y) / cv.h) * 100)}% from the top`; };
  const at = (t: string) => spec.cells.filter((c) => c.type === t).map((c) => `(${pct(c.rect)})`).join(', ');
  const base = spec.cells[0], top = spec.cells[spec.cells.length - 1];
  return [
    'The Dragon Tower from a fantasy board game, painted as a nearly straight-down aerial view from high above its summit (very little perspective, no horizon, no sky), so that it reads correctly from every side.',
    'A colossal square tower of dark weathered stone built as a stepped square spiral: one broad ramp of alternating flat landings and steep stair flights winds clockwise inward and upward — it starts on the scorched plain at the foot of the tower in the top-left corner, runs along the top of the picture to the right, down the right side, back along the bottom to the left, up the left side of the inner block, right along its top and one step down to the summit platform, right of and just below the centre, exactly as the tan line in the plan; the summit stands beside the battlemented roof of the central keep.',
    'Each lap of the spiral stands a full storey higher than the lap outside it: sheer buttressed walls with arrow slits and dragon-carved gargoyles drop between the laps, and the higher inner laps cast their shadows outward onto the lower outer ones, so the climb to the summit is obvious at a glance.',
    'Outside the tower — the empty strip on the left below the start and the edges of the picture — is the volcanic land far below: dark ash plains cut by glowing lava rivers, tiny with distance.',
    `Places, each painted at its place in the plan: the Plain of Peril — the scorched dusty ground at the foot of the tower where the ramp begins, with a broken gate and dragon skulls (centred about ${pct(base.rect)}); flat landings, each ${TOWER_TYPE_TEXT.landing}, at ${at('landing')}; stair flights, each ${TOWER_TYPE_TEXT.stairway}, at ${at('stairway')}; the summit — a round dais at the top of the tower where the glowing red-gold Crown of Command sits, with the great Dragon King coiled around it, wings spread (centred about ${pct(top.rect)}).`,
    'Wyverns perch on the battlements and smoke drifts up from scorch marks; the whole tower is one continuous structure, not a patchwork of separate squares.',
    mood,
    NO_TEXT,
  ].join(' ');
}
export function towerRefNote(): string {
  const legend = (['tbase', 'landing', 'stairway', 'tcrown', 'tcore', 'tground'] as const).map((t) => `${TERRAIN[t].name} (${TERRAIN[t].color}) = ${TERRAIN[t].label}`).join('; ');
  return [
    `References: {1} is a colour-coded plan of the tower seen from above at exactly the same scale and position: each flat colour block is one board space, the tan line is the spiral ramp from the base (top-left) to the summit and the dots mark the base and the summit. Colour legend: ${legend}.`,
    '{2} is a height map of the same plan: the brighter a block, the higher that part of the ramp; black is the land far below. Use it for the storeys, walls and shadows.',
    'Put each landing, stair flight and the summit at exactly its place in the plan so the painting lines up with the board spaces, but paint one continuous tower with no visible block edges. Keep the same framing as the references (4:3, everything in the same place). Never reproduce any colour blocks, lines, dots or grid lines from the references.',
  ].join(' ');
}
export function towerItems(spec: TowerSpec): BoardItem[] {
  return TOWER_MOODS.map(([scene, mood]) => ({
    board: 'tower', kind: 'single', id: scene, aspect: spec.canvas.aspect,
    prompt: towerPrompt(spec, mood), ref: [spec.refs.layout, spec.refs.height], refNote: towerRefNote(),
  }));
}

// ======================= 主版图覆盖风景：龙之国度 / 大灾变 =======================
// 覆盖了哪些格子、贴在哪、怎么羽化见 src/client/game/board-overlay.ts。这里出提示词和示意图数据：
//   center（龙之国度整个内域、大灾变内域三格）：拿主版图同一档画风已画好的中心图原图当 {1}，按覆盖后的地形示意图 {2} 重画一张中心图；
//   patch（大灾变中圈四格，两两一个窗口）：拿主版图拼好的横条上那个 16:9 窗口当 {1}，示意图 {2} 只亮出要换的格子（其余压暗），只改这几格。
// 两种都依赖主版图风景先画好（board-gen.ts 放在最后一批）。

/** 覆盖后地点的地形（示意图颜色）：基础版图的 kind 沿用 MAIN_TERRAIN */
const OVERLAY_TERRAIN: Record<string, keyof typeof TERRAIN> = {
  ...MAIN_TERRAIN,
  dr_mines: 'drmines', dr_vampire: 'drvampire', dr_hatchery: 'hatchery', dr_hydra: 'hydra', dr_covetous: 'covetous', dr_crypt: 'drcrypt', dr_crown: 'drcrown',
  cx_castle: 'castle', cx_desert: 'desert', cx_frozen_spire: 'spire', cx_mutants_den: 'mutant', cx_lich: 'lich',
};
const OVERLAY_LANDMARKS: Record<string, string> = {
  dr_mines: 'the Dragonstone Mines — mine shafts and spoil heaps glittering with blood-red dragonstone crystals, a huge dragon skull over the main shaft',
  dr_vampire: 'the Vampiric Dragon — a gaunt black dragon with bat-like wings perched on a crag, a pale ghostly glow being drawn up into its jaws',
  dr_hatchery: 'the Dragon Hatchery — a great nest of huge speckled dragon eggs in warm ash and embers, a few hatchlings breaking out',
  dr_hydra: 'the Hydra Dragon — a many-headed green dragon coiled in a steaming rocky hollow',
  dr_covetous: 'the Covetous Dragon — a golden dragon curled around a glittering hoard of coins, goblets and gems',
  dr_crypt: 'the Dragonbone Crypt — a sunken crypt built from giant dragon ribs and skulls',
  dr_crown: 'the Crown of Command — the tall ancient spiral tower of pale stone at the very centre, the great Dragon King coiled around it, the glowing red-gold crown at its top',
  cx_castle: MAIN_LANDMARKS.castle,
  cx_desert: MAIN_LANDMARKS.desert,
  cx_frozen_spire: 'the Frozen Spire — a jagged spire of blue-white ice rising from a field of frost and icicles, freezing mist rolling off it',
  cx_mutants_den: "the Mutant's Den — a reeking warped burrow among blighted rocks, twisted bones and a hulking misshapen mutant in the shadows",
  cx_lich: 'the Lich — a ruined necropolis of black stone where a crowned skeletal lich sorcerer stands in a cold violet glow',
};
const OVERLAY_TEXT: Record<Exclude<OverlayPack, 'base'>, string> = {
  realm: 'The Inner Region has been conquered by dragons: scorched black-and-red volcanic land, cracked lava veins, drifts of ash and huge dragon bones, still ringed by the loop of dusty track that links its eight places, with the great tower of the Crown of Command lying across the middle.',
  cataclysm: 'The Inner Region after a great cataclysm: the same scorched wasteland, the same loop of track and the same tower of the Crown of Command across the middle.',
};
/** 一格覆盖后画什么：地标描述，没有就用地形说明 */
const placeText = (kind: string) => OVERLAY_LANDMARKS[kind] ?? MAIN_LANDMARKS[kind] ?? TERRAIN[OVERLAY_TERRAIN[kind] ?? 'plains'].label;
/** 地标名（“—” 前面那段），没有就用地形说明 */
const placeName = (kind: string) => (OVERLAY_LANDMARKS[kind] ?? MAIN_LANDMARKS[kind])?.split(' — ')[0] ?? TERRAIN[OVERLAY_TERRAIN[kind] ?? 'plains'].label;

const flagOf = (pack: OverlayPack) => (pack === 'realm' ? { realm: true } : pack === 'cataclysm' ? { cataclysm: true } : {});
/** 覆盖区里一格的画面种类：龙之国度整个内域换掉；大灾变只有地点换了的格子用新种类，其余照基础版图；修补类（角块、桥）照基础版图 */
function artKind(pack: OverlayPack, id: string, changed: boolean): string {
  return changed ? overlaySpace(id, flagOf(pack))!.kind : SPACE[id].kind;
}
export const overlayLayoutRef = (spot: string) => `${REF_DIR}/main/${spot}-layout.png`;
/** 修补类（角块、桥）的经典底图参考 */
export const overlayClassicRef = (spot: string) => `${REF_DIR}/main/${spot}-classic.png`;
/**
 * 覆盖风景的底图参考：center 是主版图同一档画风的中心图原图；patch 是拼好的横条上那个窗口；
 * corner 是已画好的主版图风景（public/art/board-redraw/main/<候选>.webp）裁出 rect 再转 rot（board-gen / board-ref 裁出来）
 */
export const overlayBaseRef = (spot: string, kind: OverlaySpec['kind'], scene: string) => (kind === 'center' ? `${STAGE_DIR}/main/${scene}-center.png` : `${REF_DIR}/main/${overlayArtId(spot, scene)}-base.png`);

export function overlaySpecs(main: BoardSpec): Record<string, OverlaySpec> {
  const inner = MAIN_SPACES.filter((sp) => /^(i\d|crown)$/.test(sp.id)).map((sp) => sp.id);
  return Object.fromEntries(OVERLAY_SPOTS.map((spot): [string, OverlaySpec] => {
    const ids = spot.kind === 'center' ? inner : spot.cells;
    const cells = ids.map((id) => {
      const changed = spot.cells.includes(id) && spot.pack !== 'base', kind = artKind(spot.pack, id, changed);
      return { id, kind, rects: overlayCellRects(id), color: TERRAIN[OVERLAY_TERRAIN[kind] ?? 'inner'].color, changed, mark: !!(OVERLAY_LANDMARKS[kind] ?? MAIN_LANDMARKS[kind]) };
    });
    const area = overlayArea(spot);
    return [spot.id, {
      spot: spot.id, pack: spot.pack, kind: spot.kind, rect: spot.rect, area, mask: overlayMaskRects(spot), cells, layout: overlayLayoutRef(spot.id),
      ...(spot.kind === 'patch' ? { window: patchWindow(main.strip, area), blur: PATCH_BLUR } : {}),
      ...(spot.kind === 'corner' ? { rot: spot.rot ?? 0, blur: PATCH_BLUR } : {}),
      ...(spot.pack === 'base' ? { classic: overlayClassicRef(spot.id) } : {}),
      ...(spot.fade ? { fade: spot.fade } : {}),
      center: { rect: main.center!.rect, hole: main.center!.hole, feather: main.center!.feather },
    }];
  }));
}

/** 图例：修补类按重画范围碰到的所有格子（示意图上那块保留原来的地形色），其余按覆盖格 */
const legendKinds = (o: OverlaySpec) => (o.pack === 'base'
  ? MAIN_SPACES.filter((sp) => overlayCellRects(sp.id).some((r) => o.area.some((a) => r[0] < a[2] && a[0] < r[2] && r[1] < a[3] && a[1] < r[3]))).map((sp) => sp.kind)
  : o.cells.map((c) => c.kind));
const overlayLegend = (o: OverlaySpec) => [...new Set(legendKinds(o).map((k) => OVERLAY_TERRAIN[k] ?? 'inner'))].map((t) => `${TERRAIN[t].name} (${TERRAIN[t].color}) = ${TERRAIN[t].label}`).join('; ');
/** 覆盖风景的提示词 */
export function overlayPrompt(main: BoardSpec, o: OverlaySpec, mood: string): string {
  if (o.kind === 'corner') return cornerPrompt(o, mood);
  if (o.spot === 'bridge') return bridgePrompt(main, o, mood);
  if (o.kind === 'center') {
    const [x0, y0, x1, y1] = o.rect;
    const pos = (r: Rect) => { const [x, y] = centre(r); return `centred about ${Math.round(((x - x0) / (x1 - x0)) * 100)}% from the left, ${Math.round(((y - y0) / (y1 - y0)) * 100)}% from the top`; };
    const list = (cs: OverlaySpec['cells']) => cs.filter((c) => c.mark).map((c) => `${placeText(c.kind)} (${pos(c.rects[0])})`).join('; ');
    const changed = o.cells.filter((c) => c.changed);
    return [
      'A new version of the painting in the first reference: the heart of a fantasy board game realm, the Inner Region, painted as the same nearly straight-down aerial view from high above (very little perspective, no horizon, no sky), so that it reads correctly from every side of the board.',
      'Keep the same framing and composition as that painting: the ground runs right out to all four edges with no plateau, frame or vignette, and around the very edges the wasteland gives way to the rockier, greener ground of the middle region exactly as before — it will be blended into the surrounding board in the same place.',
      OVERLAY_TEXT[o.pack as 'realm' | 'cataclysm'],
      changed.length === o.cells.length
        ? `Landmarks, each painted at its place in the layout: ${list(o.cells)}.`
        : `Repaint only these ${changed.length} places, each at its place in the layout: ${list(changed)}; every other place (${o.cells.filter((c) => !c.changed && c.mark).map((c) => placeName(c.kind)).join(', ')}) stays exactly as in the first reference.`,
      mood,
      NO_TEXT,
    ].join(' ');
  }
  const st = main.strip, win = o.window!;
  const areas = o.cells.map((c) => {
    const at = pctOnWindow(st, win, ...centre(c.rects[0]))!;
    const was = SPACE[c.id].kind;
    return `the area centred about ${at[0]}% from the left, ${at[1]}% from the top (now ${placeName(was)}) becomes ${placeText(c.kind)}`;
  });
  return [
    'A repaint of part of one section of a long painted panorama of a fantasy kingdom — the same painting as the first reference, at the same scale and position.',
    'Viewpoint exactly as in that painting: a high three-quarter view, the nearest ground along the bottom edge and the land receding upward; every tree, building, rock and figure stands upright — gravity points straight down everywhere in the picture.',
    `Repaint only these places, each inside its bright area in the map: ${areas.join('; ')}.`,
    'Everything outside those areas stays exactly as in the first reference — same trees, river, roads, colours, light and positions — and the new places blend seamlessly into it: roads, bridges, river banks and terrain run continuously across the edges of the areas, with no visible seams, frames or hard edges.',
    mood,
    NO_TEXT,
  ].join(' ');
}
export function overlayRefNote(o: OverlaySpec): string {
  if (o.pack === 'base') return repairRefNote(o);
  return o.kind === 'center'
    ? [
      'References: {1} is the current painting of this area (the centre picture of the board); keep its framing, light, palette, track and edges so the new picture drops into exactly the same place.',
      `{2} is a colour-coded terrain map of the same area at exactly the same scale and position: each flat colour block is one board space, the tan lines are tracks and the dots mark landmarks. Colour legend: ${overlayLegend(o)}.`,
      'Put each terrain and landmark at exactly its place in the map, but blend neighbouring areas smoothly with no visible block edges or straight seams. Keep the same framing as the references (16:9). Never reproduce any text, text boxes, colour blocks or grid lines from the references.',
    ].join(' ')
    : [
      'References: {1} is the existing painting of this section; reproduce it exactly — same composition, framing, colours and light — except inside the areas to repaint.',
      `{2} is a map of the same section at exactly the same scale and position: the areas to repaint are the bright flat colour blocks, everything dimmed stays as in {1}. Colour legend: ${overlayLegend(o)}.`,
      'Put each new place at exactly its area in the map, blending its edges into the surrounding painting. Keep the same framing as the references (16:9). Never reproduce any colour blocks, outlines or grid lines from the references.',
    ].join(' ');
}
export function overlayItems(main: BoardSpec, overlays: Record<string, OverlaySpec>): BoardItem[] {
  return Object.values(overlays).flatMap((o) => MAIN_TEXT.moods.map(([scene, mood]): BoardItem => ({
    board: 'main', kind: 'overlay', id: overlayArtId(o.spot, scene), base: scene, spot: o.spot, aspect: o.kind === 'corner' ? '1:1' : '16:9',
    prompt: overlayPrompt(main, o, mood),
    // 修补类多一张经典底图参考（布局和比例照它）
    ref: [overlayBaseRef(o.spot, o.kind, scene), ...(o.classic ? [o.classic] : []), o.layout], refNote: overlayRefNote(o),
  })));
}

// ---- 修补类：四个角块、哨兵的桥（pack = base，几何见 board-overlay.ts）----
// 三张参考图：{1} 主版图同一档画风现在的样子（角块：已画好的风景裁 rect 转 rot；桥：拼好的横条窗口），
//   {2} 去文字框的经典扫描图同一块（角块同样裁、转；桥同样展开成横条窗口）——经典版图的比例是对的、桥是通的，
//   {3} 示意图：重画范围保留原来的地形色、道路、河流和地标圆点，其余压暗（桥另画一道灰色桥身横跨河面）。

/** 角块提示词：画布上版图外角在右下；角格的地标画大，相邻格按位置点名 */
function cornerPrompt(o: OverlaySpec, mood: string): string {
  const pos = (id: string) => {
    const [px, py] = cornerCanvasPt(o.rect, o.rot ?? 0, ...centre(MAIN_RECTS[id]));
    return `centred about ${Math.round(px * 100)}% from the left, ${Math.round(py * 100)}% from the top`;
  };
  const [corner, ...rest] = o.cells.map((c) => c.id);
  return [
    'A repaint of one outer corner of a painted fantasy board game kingdom — the same painting as the first reference, at the same scale and position.',
    'The picture is turned so that the outer corner of the board is at the bottom-right: the bottom edge and the right edge of the picture are the outer edges of the board; the Storm River and the wilder middle region lie toward the top-left, and the scorched inner land is in the far top-left.',
    'In the first reference this corner was badly stretched by an earlier warp: buildings, fields, hedges and trees are smeared into long streaks fanning out toward the bottom-right. Repaint the bright area of the map with natural, undistorted proportions — every building, field, hedge and tree at its true shape, at the same scale as the undistorted painting near the river.',
    'Viewpoint: a high oblique aerial view that turns smoothly around the corner, like the corner of a board game: along the bottom edge everything stands with its base toward the bottom edge, along the right edge everything stands with its base toward the right edge, and in the corner itself the ground faces diagonally toward the bottom-right corner.',
    `Places: ${placeText(SPACE[corner].kind)} (${pos(corner)}) — the main landmark of this corner, painted large, clear and well proportioned; ${rest.map((id) => `${placeText(SPACE[id].kind)} (${pos(id)})`).join('; ')}.`,
    'A dirt road links them along the outer ring exactly as the tan line in the map and runs on out of the bright area into the existing road of the first reference.',
    'Everything outside the bright area — the river and its banks, the middle region, the inner land — stays exactly as in the first reference, and the repainted corner blends seamlessly into it with no visible seam, frame or hard edge. Paint the land right out to the bottom and right edges, with no dark border, shadow or vignette along them.',
    mood,
    NO_TEXT,
  ].join(' ');
}

/** 桥提示词：哨兵格 + 河面 + 对岸那一截，桥必须两头落在两岸的路上 */
function bridgePrompt(main: BoardSpec, o: OverlaySpec, mood: string): string {
  const st = main.strip, win = o.window!;
  const at = (p: Pt) => { const q = pctOnWindow(st, win, ...p)!; return `about ${q[0]}% from the left, ${q[1]}% from the top`; };
  const [near, far] = BRIDGE_LINE;
  const cross: Pt = [Math.round((near[0] + far[0]) / 2), 296];
  return [
    'A repaint of part of one section of a long painted panorama of a fantasy kingdom — the same painting as the first reference, at the same scale and position.',
    'Viewpoint exactly as in that painting: a high three-quarter view, the nearest ground along the bottom edge and the land receding upward; every tree, building, rock and figure stands upright — gravity points straight down everywhere in the picture.',
    `Repaint the bright area of the map: ${MAIN_LANDMARKS.sentinel}. The wide blue Storm River runs across the picture (the crossing is ${at(cross)}); the great stone bridge spans the WHOLE width of the river from bank to bank on strong stone arches.`,
    `Its near end starts on the dirt road of the near bank (${at(near)}, the lower side), and its far end lands on dry ground on the far bank and joins the dirt road there (towards ${at(far)}, the upper side).`,
    "Both ends of the bridge sit firmly on dry land with the road running straight onto them; the bridge must not stop at the water's edge, end in mid-river or float — a traveller could walk across it from one road to the other. The giant armoured stone sentinel stands at the near end of the bridge, towering over it and guarding the crossing; the river flows on under the arches.",
    'Everything outside the bright area stays exactly as in the first reference — same trees, river, roads, colours, light and positions — and the repainted area blends seamlessly into it, with no visible seams, frames or hard edges.',
    mood,
    NO_TEXT,
  ].join(' ');
}

/** 修补类的参考图说明 */
function repairRefNote(o: OverlaySpec): string {
  const legend = `Colour legend: ${overlayLegend(o)}.`;
  return (o.kind === 'corner'
    ? [
      'References: {1} is the existing painting of this corner area, turned so that the outer corner of the board is at the bottom-right. Keep its colours, light, river and everything outside the area to repaint, but do NOT copy the stretched, smeared shapes inside the corner.',
      '{2} is the original printed board at exactly the same scale, position and turn (its text panels painted out): follow its layout and proportions for the buildings, fields, road and river bank — this is how the corner should look, undistorted.',
      `{3} is a map of the same area at the same scale, position and turn: the area to repaint keeps its flat terrain colours, everything dimmed stays as in {1}; the tan line is the dirt road, the blue band is the river and dots mark landmarks. ${legend}`,
      'Keep the same framing as the references (1:1). Never reproduce any text, text boxes, colour blocks, outlines or grid lines from the references.',
    ]
    : [
      'References: {1} is the existing painting of this section; reproduce it exactly — same composition, framing, colours and light — except inside the area to repaint, where its bridge is broken: it stops at the river bank and does not reach the far side.',
      "{2} is the original printed board at exactly the same scale and position, unrolled the same way (its text panels painted out): there the sentinel's bridge crosses the whole river from one bank to the other — follow it.",
      `{3} is a map of the same section at the same scale and position: the area to repaint keeps its flat terrain colours, everything dimmed stays as in {1}; the grey band crossing the blue river is the bridge, the tan lines are dirt roads and the dot marks the sentinel. ${legend}`,
      'Keep the same framing as the references (16:9). Never reproduce any text, text boxes, colour blocks, outlines or grid lines from the references.',
    ]).join(' ');
}

export function buildBoardManifest(): BoardManifest {
  const woodland = woodlandSpec(), city = citySpec(), dungeon = dungeonSpec(), highland = highlandSpec(), main = mainSpec();
  const tower = towerSpec(), overlays = overlaySpecs(main);
  return {
    _doc: '版图重绘素材清单（方案 B：连续风景 + 细格线；由 scripts/artgen/board-manifest.ts 生成，勿手改）。用法见 docs/BOARD-REDRAW.md：npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/board-assets.json [--board <版图>]。seg1 / seg2 是风景候选展开成横条后的各段（seg1 = 首段，seg2 = 第 2 段及以后，按 seg 顺序续画；重力向外辐射：Codex 画横条全景，后处理拼接并弯回原形，几何见 boards.<版图>.strip 与 board-strip.ts；续画段带前一段末尾当参考，主版图是闭合环，最后一段同时带第一段开头），center 是主版图内域的中心图，frame 是小名牌底图（所有版图共用一张），single 是龙之塔的塔顶俯视图（tower），overlay 是主版图的覆盖风景（龙之国度 / 大灾变，overlays.<spot>，base = 画在哪张主版图风景上，要等它画好）；风景输出到 public/art/board-redraw/<board>/<候选>.webp，其余输出到 <id>.webp。deprecated 是方案 A 的旧素材，不再使用。',
    negative: 'absolutely no text, no letters, no numbers, no runes, no captions, no labels, no signs with writing, no text boxes or parchment panels, no grid lines, no borders or frames, no watermark, no signature',
    boards: { woodland, city, dungeon, highland, main },
    kinds: {
      // width 0：各段拼好、弯回原形后输出成这块版图经典底图的尺寸（boards.<版图>.w × h）
      seg1: { width: 0, alpha: false, fit: 'strip', quality: 82, style: `${STYLE_HEAD} ${STYLE_TAIL}` },
      seg2: { width: 0, alpha: false, fit: 'strip', quality: 82, style: `${STYLE_HEAD} ${STYLE_TAIL}` },
      center: { width: 0, alpha: false, fit: 'strip', quality: 82, style: `${STYLE_HEAD} ${STYLE_TAIL}` },
      frame: { width: 384, alpha: true, fit: 'trim', quality: 86, style: 'Hand-painted fantasy board game component in the style of classic 1990s Games Workshop Talisman components, rich materials, thin dark brown ink outline, soft top-left lighting.' },
      // 龙之塔：一张图，裁回 1500 × 1240（tower.canvas）
      single: { width: 0, alpha: false, fit: 'single', quality: 82, style: `${STYLE_HEAD} ${STYLE_TAIL}` },
      // 覆盖风景：带羽化透明边的小图，贴在 overlays.<spot>.rect
      overlay: { width: 0, alpha: true, fit: 'overlay', quality: 84, style: `${STYLE_HEAD} ${STYLE_TAIL}` },
    },
    items: [
      ...boardItems('woodland', WOODLAND_TEXT, woodland, WOODLAND_SPACES, WOODLAND_TERRAIN, WOODLAND_LANDMARKS, true),
      ...boardItems('city', CITY_TEXT, city, CITY_SPACES, CITY_TERRAIN, CITY_LANDMARKS),
      ...boardItems('dungeon', DUNGEON_TEXT, dungeon, DUNGEON_SPACES, DUNGEON_TERRAIN, DUNGEON_LANDMARKS),
      ...boardItems('highland', HIGHLAND_TEXT, highland, HIGHLAND_SPACES, HIGHLAND_TERRAIN, HIGHLAND_LANDMARKS),
      ...boardItems('main', MAIN_TEXT, main, MAIN_SPACES, ringTerrain(), MAIN_LANDMARKS, false, innerTerrain()),
      ...towerItems(tower),
      ...overlayItems(main, overlays),
    ],
    tower,
    overlays,
    deprecated: deprecatedA('woodland', WOODLAND_SPACES),
  };
}

if (process.argv[1]?.endsWith('board-manifest.ts')) {
  const m = buildBoardManifest();
  writeFileSync(BOARD_FILE, JSON.stringify(m, null, 1) + '\n');
  const n = (k: string, b?: string) => m.items.filter((x) => x.kind === k && (!b || x.board === b)).length;
  console.log(`版图素材清单（方案 B）：共 ${m.items.length} 张 → ${BOARD_FILE}`);
  for (const b of Object.keys(m.boards)) console.log(`  ${b}：横条 ${m.boards[b].strip.segs.length} 段 × 3 = ${n('seg1', b) + n('seg2', b)}${n('center', b) ? `，中心图 ${n('center', b)}` : ''}${n('frame', b) ? `，名牌 ${n('frame', b)}` : ''}`);
  console.log(`  tower：塔顶俯视图 ${n('single', 'tower')}`);
  console.log(`  main 覆盖风景：${Object.keys(m.overlays).map((k) => `${k} × ${m.items.filter((x) => x.spot === k).length}`).join('，')}`);
}
