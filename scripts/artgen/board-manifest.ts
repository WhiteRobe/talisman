// 生成版图重绘的素材清单 scripts/artgen/board-assets.json（计划见 docs/BOARD-REDRAW.md，方案 B：连续风景 + 细格线）。
// 用法：`npx tsx scripts/artgen/board-manifest.ts`（改了格子数据、地形、地标描述或画风后重跑；目前只有林地一块）
// 清单内容（每块版图）：
//   - 风景候选（scene-a / b / c）：一整张连续风景，最终输出成经典底图的尺寸、摆法，格子坐标天然对齐。
//     重力向外辐射（同经典版图每格插画的朝向：竖臂地面朝右、横带地面朝下、拐角斜向外），所以不直接画 L 形，
//     而是把 L 形展开成一条长横条（board-strip.ts），Codex 按正常重力画横条全景，后处理再弯回 L 形。
//     横条按 16:9 分两段生成（kind = seg1 / seg2，id = scene-a-1 / scene-a-2），第二段带第一段末尾当参考续画，拼接时重叠区渐变。
//     参考图（board-ref.ts 生成到 art-src/board-ref/<版图>/）：
//       masked：经典底图，按格子矩形把印着英文规则的文字框（连同宝石角花、箭头）涂掉，填成周围的颜色，免得 Codex 照抄英文；
//       layout：布局示意图，每格按地形种类涂色块（图例写进提示词），画上沿路径走的土路和地标记号，不含任何文字；
//       两张都再按横条展开、切成两段（strip-masked-1/2、strip-layout-1/2）；第二段另有续画参考 cont-<候选>.png（生成第一段后才有）。
//   - 名牌底图（kind = frame，plate，可选）：小羊皮纸标签；没画时 BoardArt 用 SVG 羊皮纸。
// 方案 A（每格一张插画 + 底纹 + 框饰）的条目已删除，列在 deprecated 里；已生成的文件留在 public/art/board-redraw/<版图>/，渲染层不再使用。
// 以后主版图、城市、地下城、高地照同样方式加一块：照 woodlandSpec() 写这块版图的文字框、地形和地标，在 buildBoardManifest 里加进 boards 和 items。
// 生图：`npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/board-assets.json`（交给 board-gen.ts）。
import { writeFileSync } from 'node:fs';
import { WOODLAND_SPACES } from '../../src/data/woodland-board';
import type { SpaceDef } from '../../src/data/types';
import { SCENE_IDS } from '../../src/client/game/board-art';
import { stripSpec, pctOnSeg, type StripSpec } from './board-strip';
import { WOODLAND_CONTENT, WOODLAND_EXTRA, WOODLAND_H, WOODLAND_HOLE, WOODLAND_RECTS, WOODLAND_W } from '../../src/client/game/woodland-layout';

type Rect = [number, number, number, number];
type Pt = [number, number];
export type BoardKind = 'seg1' | 'seg2' | 'frame';
export type BoardFit = 'strip' | 'trim';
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
  /** 参考图：去文字框的经典底图、布局示意图，以及展开成横条后的两段（相对仓库根目录，不提交） */
  refs: { masked: string; layout: string; strip: { masked: string; layout: string }[] };
  /** 展开横条的几何 */
  strip: StripSpec;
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
  /** 横条分段：属于哪张风景候选、第几段（1 / 2） */
  scene?: string; seg?: number;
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

/** 风景提示词（横条第 k 段，k = 0 / 1）：视角与重力、三条“道”、逐个地标在这段画布上的位置 */
export function stripPrompt(spec: BoardSpec, k: number, spaces: SpaceDef[], landmarks: Record<string, string>, region: string, mood: string): string {
  const seen = new Set<string>();
  const marks = spaces.filter((sp) => landmarks[sp.kind]).flatMap((sp) => {
    const cell = spec.map.cells.find((c) => c.id === sp.id);
    const at = cell && pctOnSeg(spec.strip, k, ...centre(cell.rects[0]));
    if (!at) return [];
    const where = `${at[0]}% from the left, ${at[1]}% from the top`;
    const first = !seen.has(sp.kind);
    seen.add(sp.kind);
    return [first ? `${landmarks[sp.kind]} (centred about ${where})` : `another ${sp.en.toLowerCase()} (about ${where})`];
  });
  return [
    `Section ${k + 1} of 2 of one long continuous horizontal panorama of a painted fantasy ${region.toLowerCase()}; the two sections are later joined side by side into one picture${k ? ', this one continuing to the right of section 1' : ''}.`,
    'Viewpoint: a high three-quarter view looking into the forest. The nearest forest floor runs along the bottom edge and the ground recedes upward; every tree stands upright with its roots and trunk below and its canopy above — gravity points straight down everywhere in the picture. The top edge fades into dark distant treetops, with no sky and no horizon.',
    'Three long lanes of ground run along the strip (far, middle and near), linked by a winding dirt road exactly as in the layout map; bands of woodland, thickets, dark dense forest, swamps and sunny clearings flow across the lanes and blend naturally into each other — one coherent place, not a patchwork of separate pictures.',
    `Landmarks in this section, each painted at its place in the layout: ${marks.join('; ')}.`,
    'The near-black areas at the top and bottom of the references are outside the board: along the top paint dark distant treetops fading to near black; along the bottom keep painting the nearest forest floor (roots, ferns, leaf litter) in deep shadow.',
    mood,
    'No text anywhere, no borders, no frames, no grid lines, no tiles, no parchment boxes, no gems or ornaments, no arrows — just the landscape.',
  ].join(' ');
}

/** 参考图各自的用途（{1} = 去文字框的经典底图展开段，{2} = 布局示意图展开段，第二段另有 {3} = 续画参考） */
export function stripRefNote(terrain: Record<string, string>, k: number): string {
  const used = [...new Set(Object.values(terrain))];
  const legend = used.map((t) => `${TERRAIN[t].name} (${TERRAIN[t].color}) = ${TERRAIN[t].label}`).join('; ');
  return [
    'References: {1} is the original printed board unrolled into this strip, with its rule text boxes blurred out; follow where the forest bands, swamps, clearings, landmarks and the road are, but repaint everything in the art style above. Ignore the blurry horizontal bands, the thin seams between the old square pictures and any stretched or smeared areas (where the board turned a corner) — paint natural continuous forest there.',
    `{2} is a colour-coded terrain map of the same strip at exactly the same scale and position: each flat colour block is one board space, the tan line is the dirt road and the dots mark landmarks. Colour legend: ${legend}.`,
    'Put each terrain and landmark at exactly its place in the map so the painting lines up with the board spaces, but blend neighbouring terrains smoothly with no visible block edges or straight seams.',
    ...(k ? ['{3} is this same section with its left part already painted (the right end of section 1): reproduce that painted part exactly — same trees, road, colours and light, same positions — and continue it seamlessly to the right.'] : []),
    'Keep the same framing as the references (16:9, everything in the same place). Never reproduce any text, text boxes, gems, knotwork, arrows, colour blocks or grid lines from the references.',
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
    refs: {
      masked: `${REF_DIR}/woodland/scene-masked.png`, layout: `${REF_DIR}/woodland/scene-layout.png`,
      strip: [1, 2].map((n) => ({ masked: `${REF_DIR}/woodland/strip-masked-${n}.png`, layout: `${REF_DIR}/woodland/strip-layout-${n}.png` })),
    },
    // 内角点 = 左上空洞的右下角；横带从扫描图左边缘起、竖臂到上边缘；带宽 = 竖臂宽 = 横带高（598）
    strip: stripSpec({ x0: WOODLAND_CONTENT[0], y0: WOODLAND_CONTENT[1], px: WOODLAND_HOLE[2], py: WOODLAND_HOLE[3], t: WOODLAND_CONTENT[2] - WOODLAND_HOLE[2] }),
    mask: woodlandMask(),
    // 土路从林地入口（w1）上方的版图边缘进来
    map: boardMap(WOODLAND_SPACES, WOODLAND_RECTS, WOODLAND_EXTRA, WOODLAND_TERRAIN, WOODLAND_LANDMARKS, [1017, 1]),
  };
}

/** 第二段的续画参考图（第一段画好后由 board-gen.ts 生成） */
export const contRef = (board: string, scene: string) => `${REF_DIR}/${board}/cont-${scene}.png`;

/** 一块版图的素材条目：3 张风景候选（各两段横条）+ 名牌底图 */
export function boardItems(board: string, region: string, spec: BoardSpec, spaces: SpaceDef[], terrain: Record<string, string>, landmarks: Record<string, string>): BoardItem[] {
  return [
    ...[0, 1].flatMap((k) => MOODS.map(([scene, mood]): BoardItem => ({
      board, kind: k ? 'seg2' : 'seg1', id: `${scene}-${k + 1}`, scene, seg: k + 1, aspect: spec.strip.aspect,
      prompt: stripPrompt(spec, k, spaces, landmarks, region, mood),
      ref: [spec.refs.strip[k].masked, spec.refs.strip[k].layout, ...(k ? [contRef(board, scene)] : [])],
      refNote: stripRefNote(terrain, k),
    }))),
    { board, kind: 'frame', id: 'plate', aspect: '16:9', fit: 'trim', width: 384,
      prompt: 'One small blank aged parchment label, a short rectangle with slightly torn soft edges and a tiny curl at each end, warm cream and tan vellum with soft stains, a thin dark brown inked border line, completely blank with nothing written on it. Viewed straight on, centred, isolated on a perfectly flat pure white (#FFFFFF) background with no cast shadow.' },
  ];
}

/** 方案 A 的旧条目（格子插画按 kind、底纹、框饰），只做记录 */
const deprecatedA = (board: string, spaces: SpaceDef[]) => [...new Set(spaces.map((s) => s.kind)), 'ground', 'border', 'corner'].map((id) => `${board}/${id}`);

export function buildBoardManifest(): BoardManifest {
  const woodland = woodlandSpec();
  return {
    _doc: '版图重绘素材清单（方案 B：连续风景 + 细格线；由 scripts/artgen/board-manifest.ts 生成，勿手改）。用法见 docs/BOARD-REDRAW.md：npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/board-assets.json。seg1 / seg2 是风景候选展开成横条后的两段（重力向外辐射：Codex 画横条全景，后处理拼接并弯回 L 形，几何见 boards.<版图>.strip 与 board-strip.ts；第二段带第一段末尾当续画参考），frame 是小名牌底图；风景输出到 public/art/board-redraw/<board>/<候选>.webp，其余输出到 <id>.webp。deprecated 是方案 A 的旧素材，不再使用。',
    negative: 'absolutely no text, no letters, no numbers, no runes, no captions, no labels, no signs with writing, no text boxes or parchment panels, no grid lines, no borders or frames, no watermark, no signature',
    boards: { woodland },
    kinds: {
      // width 0：两段拼好、弯回 L 形后输出成这块版图经典底图的尺寸（boards.<版图>.w × h）
      seg1: { width: 0, alpha: false, fit: 'strip', quality: 82, style: `${STYLE_HEAD} ${STYLE_TAIL}` },
      seg2: { width: 0, alpha: false, fit: 'strip', quality: 82, style: `${STYLE_HEAD} ${STYLE_TAIL}` },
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
  console.log(`版图素材清单（方案 B）：横条分段 ${n('seg1') + n('seg2')}，零件 ${n('frame')}，共 ${m.items.length} 张 → ${BOARD_FILE}`);
}
