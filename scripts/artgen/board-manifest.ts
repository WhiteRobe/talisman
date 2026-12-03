// 生成版图重绘的素材清单 scripts/artgen/board-assets.json（计划见 docs/BOARD-REDRAW.md，方案 B：连续风景 + 细格线）。
// 用法：`npx tsx scripts/artgen/board-manifest.ts`（改了格子数据、地形、地标描述或画风后重跑；目前只有林地一块）
// 清单内容（每块版图）：
//   - 风景候选（kind = scene，scene-a / b / c）：一整张连续风景，尺寸、比例与经典底图一致，放置方式也和经典底图一样，
//     所以格子坐标天然对齐。Codex 只有 1:1、4:3 等固定画幅，参考图先按 canvas 补黑边到最接近的画幅（林地是 1:1，经典底图居中），
//     生成后按同一个 canvas 把版图那一块裁回来，缩放到经典底图的尺寸（board-gen.ts 的 scene 后处理）。
//     两张参考图（board-ref.ts 生成到 art-src/board-ref/<版图>/）：
//       masked：经典底图，按格子矩形把印着英文规则的文字框（连同宝石角花、箭头）涂掉，填成周围的颜色，免得 Codex 照抄英文；
//       layout：布局示意图，每格按地形种类涂色块（图例写进提示词），画上沿路径走的土路和地标记号，不含任何文字。
//   - 名牌底图（kind = frame，plate，可选）：小羊皮纸标签；没画时 BoardArt 用 SVG 羊皮纸。
// 方案 A（每格一张插画 + 底纹 + 框饰）的条目已删除，列在 deprecated 里；已生成的文件留在 public/art/board-redraw/<版图>/，渲染层不再使用。
// 以后主版图、城市、地下城、高地照同样方式加一块：照 woodlandSpec() 写这块版图的文字框、地形和地标，在 buildBoardManifest 里加进 boards 和 items。
// 生图：`npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/board-assets.json`（交给 board-gen.ts）。
import { writeFileSync } from 'node:fs';
import { WOODLAND_SPACES } from '../../src/data/woodland-board';
import type { SpaceDef } from '../../src/data/types';
import { SCENE_IDS } from '../../src/client/game/board-art';
import { WOODLAND_CONTENT, WOODLAND_EXTRA, WOODLAND_H, WOODLAND_HOLE, WOODLAND_RECTS, WOODLAND_W } from '../../src/client/game/woodland-layout';

type Rect = [number, number, number, number];
type Pt = [number, number];
export type BoardKind = 'scene' | 'frame';
export type BoardFit = 'scene' | 'trim';
export interface BoardKindSpec { width: number; alpha: boolean; fit: BoardFit; quality: number; style: string }
/** 参考图 / 生图画布：经典底图（w × h）放在 canvas 里的 (x, y)，四周补黑边凑成 Codex 的画幅 */
export interface SceneCanvas { w: number; h: number; x: number; y: number; aspect: string }
/** 布局示意图上的一格：并集矩形 + 地形色 */
export interface MapCell { id: string; kind: string; rects: Rect[]; color: string }
export interface BoardSpec {
  /** 经典底图与尺寸（风景图输出成同样尺寸） */
  src: string; w: number; h: number;
  /** 经典底图去黑边的范围 / 左上空洞（都在 BoardMap 里按经典底图裁切，风景图照用） */
  content: Rect; hole: Rect;
  canvas: SceneCanvas;
  /** 参考图：去文字框的经典底图、布局示意图（相对仓库根目录，不提交） */
  refs: { masked: string; layout: string };
  /** 要涂掉的文字框（经典底图坐标） */
  mask: Rect[];
  /** 布局示意图：格子色块、土路折线、地标记号 */
  map: { cells: MapCell[]; road: Pt[]; marks: { kind: string; x: number; y: number; color: string }[] };
}
export interface BoardItem {
  board: string; kind: BoardKind; id: string; prompt: string; aspect: string;
  /** 参考图（相对仓库根目录）与给 Codex 的参考图说明（{1} {2} 是第几张附件） */
  ref?: string[]; refNote?: string;
  /** 覆盖类别的输出宽度 / 后处理方式 */
  width?: number; fit?: BoardFit;
}
export interface BoardManifest {
  _doc: string; negative: string;
  boards: Record<string, BoardSpec>;
  kinds: Record<BoardKind, BoardKindSpec>;
  items: BoardItem[];
  /** 已弃用的方案 A 素材（"<版图>/<id>"），文件可以保留，渲染层不再使用 */
  deprecated: string[];
}

export const BOARD_FILE = 'scripts/artgen/board-assets.json';
/** 参考图目录（不提交） */
export const REF_DIR = 'art-src/board-ref';
// 风景候选的 id（scene-a / b / c）定义在 board-art.ts 的 SCENE_IDS：渲染层按它的顺序取第一张已画好的，或用设置里选的那张
export { SCENE_IDS };

// 与 prompts.json 里卡牌 / 角色插画同一套画风描述（前缀 + 后缀），保证版图和卡面是一家人
const STYLE_HEAD = 'Classic 1990s high fantasy board game card illustration, hand-painted oil and gouache on illustration board, in the style of Games Workshop era fantasy art.';
const STYLE_TAIL = 'Rich warm earthy palette, dramatic lighting, visible brushstrokes, painterly.';

/** 地形种类：布局示意图上的色块颜色 + 图例里的说明（同一种颜色在提示词里只解释一次） */
interface Terrain { color: string; name: string; label: string }
const TERRAIN: Record<string, Terrain> = {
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

const ASPECTS: [string, number][] = [['16:9', 16 / 9], ['4:3', 4 / 3], ['1:1', 1], ['3:4', 3 / 4], ['9:16', 9 / 16]];
/**
 * 生图画布：Codex 各画幅的总像素差不多（方图 1254 × 1254，3:4 是 1086 × 1448，都约 157 万），
 * 所以取补边最少（版图占画幅面积比例最大）的画幅，经典底图居中、两边（或上下）补黑边。
 * 林地 1550 × 1365（1.14）→ 1:1 画布 1550 × 1550，上下各补约 93；生成后裁回中间这块（约 1254 × 1104），放大到 1550 × 1365。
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
/**
 * 林地经典底图上要涂掉的部分：每格的英文文字框（竖臂在右、横带在下、拐角格两边都有），外加几处印着字的箭头路牌。
 */
export function woodlandMask(): Rect[] {
  const out: Rect[] = [];
  // 往外扩一圈，但不越过扫描图的有效范围（外面是黑边）
  const [cx0, cy0, cx1, cy1] = WOODLAND_CONTENT;
  const pad = (r: Rect): Rect => [Math.max(cx0, r[0] - PANEL_PAD), Math.max(cy0, r[1] - PANEL_PAD), Math.min(cx1, r[2] + PANEL_PAD), Math.min(cy1, r[3] + PANEL_PAD)];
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

/** 格子中心（并集里主矩形的中心） */
const centre = (r: Rect): Pt => [Math.round((r[0] + r[2]) / 2), Math.round((r[1] + r[3]) / 2)];

/** 布局示意图：每格涂地形色，土路按移动路径连起每格中心，特殊格子画地标记号 */
export function boardMap(spaces: SpaceDef[], rects: Record<string, Rect>, extra: Record<string, Rect[]>, terrain: Record<string, string>, landmarks: Record<string, string>, entry?: Pt): BoardSpec['map'] {
  const list = spaces.filter((sp) => rects[sp.id]);
  const cells: MapCell[] = list.map((sp) => ({ id: sp.id, kind: sp.kind, rects: [rects[sp.id], ...(extra[sp.id] ?? [])], color: TERRAIN[terrain[sp.kind] ?? 'woods'].color }));
  const road: Pt[] = [...(entry ? [entry] : []), ...list.map((sp) => centre(rects[sp.id]))];
  const marks = list.filter((sp) => landmarks[sp.kind]).map((sp) => {
    const [x, y] = centre(rects[sp.id]);
    return { kind: sp.kind, x, y, color: TERRAIN[terrain[sp.kind] ?? 'woods'].color };
  });
  return { cells, road, marks };
}

/** 版图坐标在生图画布上的百分比位置（提示词里点名地标用） */
const pctOn = (c: SceneCanvas, [x, y]: Pt) => `${Math.round(((x + c.x) / c.w) * 100)}% from the left, ${Math.round(((y + c.y) / c.h) * 100)}% from the top`;

/** 风景提示词：整体构图 + 逐个地标的位置 */
export function scenePrompt(spec: BoardSpec, spaces: SpaceDef[], landmarks: Record<string, string>, region: string, mood: string): string {
  const seen = new Set<string>();
  const marks = spaces.filter((sp) => spec.map.cells.some((c) => c.id === sp.id) && landmarks[sp.kind]).map((sp) => {
    const at = pctOn(spec.canvas, centre(spec.map.cells.find((c) => c.id === sp.id)!.rects[0]));
    const first = !seen.has(sp.kind);
    seen.add(sp.kind);
    return first ? `${landmarks[sp.kind]} (centred about ${at})` : `another ${sp.en.toLowerCase()} (about ${at})`;
  });
  return [
    `One single continuous painted fantasy ${region.toLowerCase()} landscape filling an L-shaped game board, seen from a high bird's-eye view looking almost straight down like a painted fantasy map, so there is no horizon and no sky and it still reads naturally when the board is turned around.`,
    'A winding dirt road runs through the whole L shape following the route in the layout map; bands of woodland, thickets, dark dense forest, swamps and sunny clearings flow across many spaces and blend naturally into each other — one coherent place, not a patchwork of separate pictures.',
    `Landmarks, each painted at its place in the layout: ${marks.join('; ')}.`,
    `The near-black areas of the references (the empty top-left block and the left and right margins) are outside the board: paint them as deep forest shadow fading to almost black, with no detail.`,
    mood,
    'No text anywhere, no borders, no frames, no grid lines, no tiles, no parchment boxes, no gems or ornaments, no arrows — just the landscape.',
  ].join(' ');
}

/** 两张参考图各自的用途（{1} = 去文字框的经典底图，{2} = 布局示意图） */
export function sceneRefNote(terrain: Record<string, string>): string {
  const used = [...new Set(Object.values(terrain))];
  const legend = used.map((k) => `${TERRAIN[k].name} (${TERRAIN[k].color}) = ${TERRAIN[k].label}`).join('; ');
  return [
    'References: {1} is the original printed board with its rule text boxes painted out; follow its overall layout and the L shape exactly — where the forest bands, swamps, clearings and the road are — but repaint everything in the art style above.',
    `{2} is a colour-coded terrain map of the same board at exactly the same scale and position: each flat colour block is one board space, the tan line is the dirt road and the dots mark landmarks. Colour legend: ${legend}.`,
    'Put each terrain and landmark at exactly its place in the map, so the painting lines up with the board spaces, but blend neighbouring terrains smoothly with no visible block edges or straight seams.',
    'The final image must keep the same framing as the references (same aspect ratio, the board in the same place). Never reproduce any text, text boxes, gems, knotwork, arrows, colour blocks or grid lines from the references.',
  ].join(' ');
}

/** 三张风景候选的光线 / 季节（同一构图，便于挑选） */
const MOODS: [typeof SCENE_IDS[number], string][] = [
  ['scene-a', 'Warm late-afternoon sunlight slanting through the canopy, rich deep greens with golden highlights.'],
  ['scene-b', 'Soft misty morning light, cooler greens, pale blue-grey mist pooling over the swamps and in the dense forest.'],
  ['scene-c', 'Early autumn: deep greens mixed with golden, amber and russet foliage, long soft shadows.'],
];

/** 林地的版图规格（参考图、文字框、示意图） */
export function woodlandSpec(): BoardSpec {
  const canvas = sceneCanvas(WOODLAND_W, WOODLAND_H);
  return {
    src: 'public/art/board/woodland.webp', w: WOODLAND_W, h: WOODLAND_H, content: WOODLAND_CONTENT, hole: WOODLAND_HOLE, canvas,
    refs: { masked: `${REF_DIR}/woodland/scene-masked.png`, layout: `${REF_DIR}/woodland/scene-layout.png` },
    mask: woodlandMask(),
    // 土路从林地入口（w1）上方的版图边缘进来
    map: boardMap(WOODLAND_SPACES, WOODLAND_RECTS, WOODLAND_EXTRA, WOODLAND_TERRAIN, WOODLAND_LANDMARKS, [1017, 1]),
  };
}

/** 一块版图的素材条目：2–3 张风景候选 + 名牌底图 */
export function boardItems(board: string, region: string, spec: BoardSpec, spaces: SpaceDef[], terrain: Record<string, string>, landmarks: Record<string, string>): BoardItem[] {
  const ref = [spec.refs.masked, spec.refs.layout];
  const refNote = sceneRefNote(terrain);
  return [
    ...MOODS.map(([id, mood]): BoardItem => ({ board, kind: 'scene', id, aspect: spec.canvas.aspect, prompt: scenePrompt(spec, spaces, landmarks, region, mood), ref, refNote })),
    { board, kind: 'frame', id: 'plate', aspect: '16:9', fit: 'trim', width: 384,
      prompt: 'One small blank aged parchment label, a short rectangle with slightly torn soft edges and a tiny curl at each end, warm cream and tan vellum with soft stains, a thin dark brown inked border line, completely blank with nothing written on it. Viewed straight on, centred, isolated on a perfectly flat pure white (#FFFFFF) background with no cast shadow.' },
  ];
}

/** 方案 A 的旧条目（格子插画按 kind、底纹、框饰），只做记录 */
const deprecatedA = (board: string, spaces: SpaceDef[]) => [...new Set(spaces.map((s) => s.kind)), 'ground', 'border', 'corner'].map((id) => `${board}/${id}`);

export function buildBoardManifest(): BoardManifest {
  const woodland = woodlandSpec();
  return {
    _doc: '版图重绘素材清单（方案 B：连续风景 + 细格线；由 scripts/artgen/board-manifest.ts 生成，勿手改）。用法见 docs/BOARD-REDRAW.md：npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/board-assets.json。scene 是整块版图的连续风景候选（参考图 = 去文字框的经典底图 + 地形布局示意图，画布见 boards.<版图>.canvas），frame 是小名牌底图；输出到 public/art/board-redraw/<board>/<id>.webp。deprecated 是方案 A 的旧素材，不再使用。',
    negative: 'absolutely no text, no letters, no numbers, no runes, no captions, no labels, no signs with writing, no text boxes or parchment panels, no grid lines, no borders or frames, no watermark, no signature',
    boards: { woodland },
    kinds: {
      // width 0：风景图输出成这块版图经典底图的尺寸（boards.<版图>.w × h）
      scene: { width: 0, alpha: false, fit: 'scene', quality: 82, style: `${STYLE_HEAD} ${STYLE_TAIL}` },
      frame: { width: 384, alpha: true, fit: 'trim', quality: 86, style: 'Hand-painted fantasy board game component in the style of classic 1990s Games Workshop Talisman components, rich materials, thin dark brown ink outline, soft top-left lighting.' },
    },
    items: boardItems('woodland', 'Woodland', woodland, WOODLAND_SPACES, WOODLAND_TERRAIN, WOODLAND_LANDMARKS),
    deprecated: deprecatedA('woodland', WOODLAND_SPACES),
  };
}

if (process.argv[1]?.endsWith('board-manifest.ts')) {
  const m = buildBoardManifest();
  writeFileSync(BOARD_FILE, JSON.stringify(m, null, 1) + '\n');
  const n = (k: string) => m.items.filter((x) => x.kind === k).length;
  console.log(`版图素材清单（方案 B）：风景候选 ${n('scene')}，零件 ${n('frame')}，共 ${m.items.length} 张 → ${BOARD_FILE}`);
}
