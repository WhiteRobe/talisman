// 生成版图重绘的素材清单 scripts/artgen/board-assets.json（计划见 docs/BOARD-REDRAW.md）。
// 用法：`npx tsx scripts/artgen/board-manifest.ts`（改了格子数据、地标描述或画风后重跑；目前只有林地一块在试画）
// 清单内容：
//   - 格子插画（kind = cells）：同一块版图上同种格子（SpaceDef.kind 相同，如林地的 5 格林间空地）合并成一张；
//     描述由格子名 + 规则文字里能入画的要素自动拼出，再补上 LANDMARKS 里人工写的关键地标；
//     画幅按这种格子各格主矩形宽高比的中位数取最接近的 Codex 画幅，ratio 记下真实比例供后处理裁切；
//     ref / refCrop：参考图（经典底图里面积最大的那一格，去掉印着英文规则的文字框，只留画面），由 board-ref.ts 裁出到 art-src/board-ref/<版图>/。
//   - 地表底纹（kind = ground）：整块版图下面铺的一张大幅底图，拐角格伸出去的那一截（*_EXTRA）也由它补齐。
//   - 框饰零件（kind = frame）：格子边框（可平铺的横向饰条）、名牌卷轴、角花。
// 生图：`npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/board-assets.json`（交给 board-gen.ts）。
import { writeFileSync } from 'node:fs';
import { WOODLAND_SPACES } from '../../src/data/woodland-board';
import type { SpaceDef } from '../../src/data/types';
import { WOODLAND_EXTRA, WOODLAND_H, WOODLAND_RECTS, WOODLAND_W } from '../../src/client/game/woodland-layout';

type Rect = [number, number, number, number];
export type BoardFit = 'cell' | 'plain' | 'square' | 'trim' | 'strip';
export interface BoardKindSpec { width: number; alpha: boolean; fit: BoardFit; quality: number; style: string }
export interface BoardItem {
  board: string; kind: 'cells' | 'ground' | 'frame'; id: string; prompt: string; aspect: string;
  /** 格子插画：用到这张图的格子；ratio = 格子主矩形的宽高比（后处理按它裁） */
  spaces?: string[]; name?: string; ratio?: number;
  /** 参考图（相对仓库根目录）与它在经典底图上的裁切范围 */
  ref?: string; refCrop?: Rect;
  /** 参考图裁出后顺时针转多少度才是正的（原版有的格子画是横着印的） */
  refRot?: number;
  /** 覆盖类别的输出宽度 / 后处理方式 */
  width?: number; fit?: BoardFit;
}
export interface BoardManifest {
  _doc: string; negative: string;
  boards: Record<string, { src: string; w: number; h: number }>;
  kinds: Record<'cells' | 'ground' | 'frame', BoardKindSpec>;
  items: BoardItem[];
}

export const BOARD_FILE = 'scripts/artgen/board-assets.json';
/** 参考图目录（不提交） */
export const REF_DIR = 'art-src/board-ref';

// 与 prompts.json 里卡牌 / 角色插画同一套画风描述（前缀 + 后缀），保证版图和卡面是一家人
const STYLE_HEAD = 'Classic 1990s high fantasy board game card illustration, hand-painted oil and gouache on illustration board, in the style of Games Workshop era fantasy art.';
const STYLE_TAIL = 'Rich warm earthy palette, dramatic lighting, visible brushstrokes, painterly.';

/** 关键地标（人工补充）：照着原版格子的画面写，保证重绘后一眼认得出是哪一格 */
const LANDMARKS: Record<string, string> = {
  woodland_entrance: 'the edge of an ancient forest where a worn dirt path leaves sunny open grassland and enters between two huge gnarled oaks, a weathered wooden signpost with blank unpainted arrow boards pointing into the trees, carved standing stones half hidden in ferns',
  woods: 'a peaceful sunlit deciduous wood, tall oak and beech trunks, a narrow leaf-strewn footpath winding between them, ferns and mossy roots, dappled light',
  glade: 'a bright open forest clearing ringed by tall trees, soft green grass and wildflowers, a mossy fallen log and a few grey boulders, shafts of warm sunlight falling into the clearing',
  thicket: 'a tangled thicket of bramble, thorny bushes and young saplings crowding together, a barely visible animal trail pushing through the undergrowth, dim green light',
  dense_forest: 'a dark dense primeval forest, enormous twisted trunks packed close together, thick hanging vines and spider webs, faint glowing eyes watching from the gloom, almost no sky visible',
  faerie_village: 'a hidden faerie village built into the hollows and roots of giant trees, tiny round doors and windows glowing with warm lantern light, floating sparkling wisps of light among mushrooms',
  blasted_heath: 'a blasted heath inside the forest: a withered clearing of dead grey grass and leafless blackened trees, cracked dry earth, a lone hollow dead tree, cold pale light, life drained away',
  bog: 'a murky forest bog, stagnant green-brown water between grassy tussocks, rotten half-sunken logs and dead reeds, mist hanging low over the water, drowned trees',
  swampland: 'a vast misty swampland, sucking black mud and reed beds, a broken boardwalk sinking into the mire, thick fog, a twisted mangrove-like tree with roots in the water',
  faerie_ring: 'a ring of red-capped toadstools on a mossy forest floor, tiny glowing winged faeries dancing above the circle, magical sparkles, a path of fallen autumn leaves curving around it',
  witch_tree: 'a single enormous ancient dead white tree with a gnarled pale trunk and bare twisting branches like grasping fingers, an owl perched in it, crows circling, an eerie face hinted in the bark, standing alone against a pale sky',
  crossroads: 'a lonely forest crossroads where two dirt paths cross between old trees, a broken wooden cart wheel and scattered stones at the junction, an old moss-covered way marker post with no writing',
  mystic_glen: 'a mystic hidden glen in a mossy hollow, a small clear spring with swirling silvery-blue magical mist rising from it, glowing motes of light, ancient roots arching overhead',
  mabs_lair: "the eerie lair of Queen Mab the dark faerie queen: a dead blackened grove with a circle of thorny stumps, a jagged grey stone throne-like spire in the centre, skulls on stakes and horned animal skulls, sinister torchlight",
  meeting_with_destiny: 'the deepest heart of the woodland: a huge ancient hollow tree stump whose roots coil like serpents around a dark opening, a cloaked figure standing before it, fateful golden light, a sense of destiny',
};

/** 规则文字里能入画的要素 → 画面提示（自动补在描述后面） */
const RULE_HINTS: [RegExp, string][] = [
  [/命运/, 'faint golden motes of fate drifting in the air'],
  [/法术/, 'a few tiny arcane sparkles'],
  [/传送/, 'a subtle shimmering magical light'],
  [/战斗|直面/, 'a menacing, dangerous atmosphere'],
  [/陷在|沼泽/, 'sticky sucking mud'],
  [/抽 3 张/, 'many hidden things to discover'],
];

/** 一种格子的画面描述（格子名 + 规则要素 + 地标） */
export function describeSpace(sp: Pick<SpaceDef, 'kind' | 'name' | 'en' | 'text'>, region = 'Woodland'): string {
  const hints = RULE_HINTS.filter(([re]) => re.test(sp.text)).map(([, h]) => h);
  const mark = LANDMARKS[sp.kind];
  return `The "${sp.en}" space of the ${region} board: ${mark ?? `a ${sp.en.toLowerCase()} in a fantasy forest`}${hints.length ? `, ${hints.join(', ')}` : ''}.`;
}

const ASPECTS: [string, number][] = [['16:9', 16 / 9], ['4:3', 4 / 3], ['1:1', 1], ['3:4', 3 / 4], ['9:16', 9 / 16]];
/** 最接近的 Codex 画幅（按对数比例） */
export const nearestAspect = (r: number) => ASPECTS.reduce((a, b) => (Math.abs(Math.log(b[1] / r)) < Math.abs(Math.log(a[1] / r)) ? b : a))[0];
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const area = (r: Rect) => (r[2] - r[0]) * (r[3] - r[1]);

/** 文字框的厚度（经典底图像素）：竖臂格的竖排文字框在右侧，横带格的文字框在下方，拐角格两边都有 */
const WOODLAND_PANEL = 64;
/**
 * 林地经典底图上一格里真正有画的部分（去掉文字框），参考图只裁这一块，免得 Codex 照抄英文；
 * 竖臂上的普通格整幅画是横着印的（天空朝左），rot = 90 表示裁出来后顺时针转正。拐角格的画是正的。
 */
export function woodlandPicture(id: string, r: Rect): { crop: Rect; rot: number } {
  const arm = r[0] >= 916, corner = !!WOODLAND_EXTRA[id];
  return { crop: [r[0], r[1], arm ? r[2] - WOODLAND_PANEL : r[2], !arm || corner ? r[3] - WOODLAND_PANEL : r[3]], rot: arm && !corner ? 90 : 0 };
}
type Picture = (id: string, r: Rect) => { crop: Rect; rot: number };

/** 一块版图的格子种类：同 kind 合并，按路径上第一次出现的顺序；picture 把格子矩形换成参考图的裁切范围 */
export function cellKinds(spaces: SpaceDef[], rects: Record<string, Rect>, picture: Picture = (_, r) => ({ crop: r, rot: 0 })): { kind: string; name: string; en: string; text: string; spaces: string[]; ratio: number; ref: { crop: Rect; rot: number } }[] {
  const by = new Map<string, SpaceDef[]>();
  for (const sp of spaces) if (rects[sp.id]) by.set(sp.kind, [...(by.get(sp.kind) ?? []), sp]);
  return [...by.entries()].map(([kind, list]) => {
    const rs = list.map((sp) => rects[sp.id]);
    const ratio = Math.round(median(rs.map((r) => (r[2] - r[0]) / (r[3] - r[1]))) * 1000) / 1000;
    const big = list.reduce((a, b) => (area(rects[b.id]) > area(rects[a.id]) ? b : a));
    const ref = picture(big.id, rects[big.id]);
    return { kind, name: list[0].name, en: list[0].en, text: list[0].text, spaces: list.map((sp) => sp.id), ratio, ref };
  });
}

/** 一块版图的全部素材条目：格子插画 + 底纹 + 框饰 */
export function boardItems(board: string, region: string, spaces: SpaceDef[], rects: Record<string, Rect>, picture: Picture, ground: string): BoardItem[] {
  const cells: BoardItem[] = cellKinds(spaces, rects, picture).map((k) => ({
    board, kind: 'cells', id: k.kind, name: k.name, spaces: k.spaces, ratio: k.ratio, aspect: nearestAspect(k.ratio),
    prompt: `${describeSpace(k, region)} Composed as a single scene that fills the whole frame edge to edge.`,
    ref: `${REF_DIR}/${board}/${k.kind}.png`, refCrop: k.ref.crop, ...(k.ref.rot ? { refRot: k.ref.rot } : {}),
  }));
  return [
    ...cells,
    { board, kind: 'ground', id: 'ground', aspect: '1:1', prompt: ground },
    { board, kind: 'frame', id: 'border', aspect: '16:9', fit: 'strip', width: 1024,
      prompt: 'One long straight horizontal ornamental border strip running the full width of the image: a carved dark oak wooden batten wrapped with twisting green ivy and small oak leaves, a thin gilded bronze inlay line along both edges. The strip is a narrow horizontal band across the middle of the image, the same thickness everywhere, evenly lit so it can repeat seamlessly; above and below it is a perfectly flat pure white (#FFFFFF) background.' },
    { board, kind: 'frame', id: 'plate', aspect: '16:9', fit: 'trim', width: 768,
      prompt: 'One blank aged parchment name plate shaped like a short unrolled scroll with curled ends, warm cream and tan vellum with soft stains, a thin dark brown inked border line, completely blank with nothing written on it. Viewed straight on, centred, isolated on a perfectly flat pure white (#FFFFFF) background with no cast shadow.' },
    { board, kind: 'frame', id: 'corner', aspect: '1:1', fit: 'square', width: 192,
      prompt: 'One ornamental corner piece for a picture frame: an L-shaped Celtic knotwork corner of gilded bronze and carved dark wood with a small teal-green gemstone set at the corner and two short oak leaves, the corner pointing to the top-left, the two arms running right and down. Centred, isolated on a perfectly flat pure white (#FFFFFF) background with no cast shadow.' },
  ];
}

export function buildBoardManifest(): BoardManifest {
  return {
    _doc: '版图重绘素材清单（由 scripts/artgen/board-manifest.ts 生成，勿手改）。用法见 docs/BOARD-REDRAW.md：npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/board-assets.json。cells 是格子插画（同种格子合并），ground 是地表底纹，frame 是框饰零件；输出到 public/art/board-redraw/<board>/<id>.webp。',
    negative: 'absolutely no text, no letters, no numbers, no runes, no captions, no labels, no signs with writing, no text boxes or parchment panels, no watermark, no signature',
    boards: { woodland: { src: 'public/art/board/woodland.webp', w: WOODLAND_W, h: WOODLAND_H } },
    kinds: {
      cells: { width: 640, alpha: false, fit: 'cell', quality: 80, style: `${STYLE_HEAD} ${STYLE_TAIL} A board game board space illustration seen from a slightly elevated three-quarter view.` },
      ground: { width: 1600, alpha: false, fit: 'plain', quality: 76, style: `${STYLE_HEAD} ${STYLE_TAIL} A seamless top-down background texture with no focal point, even lighting and low contrast so it sits quietly behind other artwork.` },
      frame: { width: 512, alpha: true, fit: 'trim', quality: 86, style: 'Hand-painted fantasy board game frame ornament in the style of classic 1990s Games Workshop Talisman components, rich materials, thick dark brown ink outline, soft top-left lighting.' },
    },
    items: boardItems('woodland', 'Woodland', WOODLAND_SPACES, WOODLAND_RECTS, woodlandPicture,
      'Top-down view straight down onto a mossy forest floor: soft green moss, fallen oak leaves, small ferns, tiny roots and pebbles, dark rich soil showing between, gentle dappled shade.'),
  };
}

if (process.argv[1]?.endsWith('board-manifest.ts')) {
  const m = buildBoardManifest();
  writeFileSync(BOARD_FILE, JSON.stringify(m, null, 1) + '\n');
  const n = (k: string) => m.items.filter((x) => x.kind === k).length;
  console.log(`版图素材清单：格子插画 ${n('cells')}，底纹 ${n('ground')}，框饰 ${n('frame')}，共 ${m.items.length} 张 → ${BOARD_FILE}`);
}
