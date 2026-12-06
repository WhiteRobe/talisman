// 林地（The Woodland，2014）版图：L 形区域版图，接在主版图外域的森林（o22）。
// 来源：docs/research-expansions.md Part G。格子文字取自 talismanwiki.com 的格子页，并与版图扫描（public/art/board/woodland.webp）逐格核对；
// 英文 wiki 缺“泥沼”（Bog）格子页，文字按版图读出（波兰语 wiki “Trzęsawisko” 页确认林地有 2 格泥沼）。
//
// 结构：29 格单线路径，w1 林地入口 → … → w29 天命之约。每格都印有箭头，指向天命之约方向。
//   - 顺箭头 = 前进（规则书第 13 页：卡牌说的“顺时针”在林地里就是顺箭头，深入林地）；逆箭头 = 后退（“逆时针”，走出林地）。
//   - 只能顺 / 逆箭头沿路径走，不能横穿文字框抄近路（规则书：不能从沼泽地直接走到妖精环）。
//   - 进入：从主版图森林（o22）移到林地入口（w1），花 1 点移动，可选；进入林地（任何方式）都要在移动结束时从 3 张明牌路途中拿 1 张。
//   - 离开：从林地入口逆箭头走出到森林，若还有移动点数，自选顺 / 逆时针继续在外域移动；
//     或者抵达天命之约（必须停下，结算路途牌的天命效果后若仍在此格，移到森林）；或者某些林地牌直接送出。
//   - 规则书示例核对：从村庄（o0）逆时针掷 5 → 田野 → 森林 → 入口 → 树林 → 停在林间空地（w3）；
//     从该林间空地顺箭头掷 4 停在女巫树（w7）；逆箭头掷 4 → 树林 → 入口 → 森林 → 平原（o21）或田野（o23）。
//
// 版图走向（woodland.webp，文字已转正；右侧三列竖臂的文字框竖排，下方三排横带的文字框横排）：
//   第 1 列（最内侧，紧挨“To the Forest”路牌）自上而下 w1–w4（入口、树林、林间空地、拐角妖精环），
//   横带上排向左 w5–w8，中排向右 w9–w14（到拐角沼泽地），第 2 列自下而上 w15–w18，
//   第 3 列自上而下 w19–w24（到拐角秘境幽谷），底排向左 w25–w29（终点天命之约，左下角）。
// gx / gy 是林地版图自身的 7 × 6 逻辑网格（列、行，0 起；横带最左列为 0，右侧三列竖臂为 4、5、6），不是主版图坐标；
// 路径上相邻的两格在网格上曼哈顿距离为 1。拐角格（妖精环、沼泽地、秘境幽谷）和宽格（天命之约）按主要位置记一格。
import type { RegionId, SpaceDef } from './types';

const WOODLAND_REGION: RegionId = 'woodland';

const DRAW1 = '抽 1 张牌。若此格已有牌，则不抽。';
const DRAW2 = '抽 2 张牌。若此格已有牌，只需补足到 2 张。';
const DRAW3 = '抽 3 张牌。若此格已有牌，只需补足到 3 张。';
/** 泥沼 / 沼泽地：不论此格已有几张牌都要抽 1 张（不是“补足”，见 WOODLAND_ALWAYS_DRAW） */
const DRAW1_ALWAYS = '抽 1 张牌，即使此格已有牌也要抽。';

const KINDS: Record<string, { name: string; en: string; text: string; draw?: number }> = {
  woodland_entrance: { name: '林地入口', en: 'Woodland Entrance', text: DRAW1 + '\n（通往森林）', draw: 1 },
  // 与主版图的树林同一种格子（“任意区域的树林”、林地幼龙、草药师、古橡等都算这里）
  woods: { name: '树林', en: 'Woods', text: DRAW1, draw: 1 },
  glade: { name: '林间空地', en: 'Glade', text: DRAW1, draw: 1 },
  thicket: { name: '灌木丛', en: 'Thicket', text: DRAW2, draw: 2 },
  dense_forest: { name: '密林', en: 'Dense Forest', text: DRAW3, draw: 3 },
  faerie_village: { name: '妖精村落', en: 'Faerie Village', text: '获得 1 点命运，然后' + DRAW1, draw: 1 },
  blasted_heath: { name: '焦枯荒原', en: 'Blasted Heath', text: DRAW1 + '你在此格时不能花费命运。', draw: 1 },
  // draw: 1 只是标记“抽牌格”；实际是“即使已有牌也抽 1 张”
  bog: { name: '泥沼', en: 'Bog', text: DRAW1_ALWAYS + '你在此格时，你的每次掷骰结果 -1（最低为 1）。', draw: 1 },
  swampland: {
    name: '沼泽地', en: 'Swampland',
    text: DRAW1_ALWAYS + '在你的下一回合，不进行正常移动，改为掷 1 颗骰：1–3）陷在沼泽里，再次遭遇此格；4–6）移动 1 格。',
    draw: 1,
  },
  faerie_ring: {
    name: '妖精环', en: 'Faerie Ring',
    text:
      '恢复 1 点命运，然后掷 1 颗骰：1）受诅咒，失去全部命运；2）着魔，失去一回合；3）遭袭，失去 1 条生命；' +
      '4）受款待，恢复 1 条生命；5）受祝福，获得 1 点命运；6）受青睐，抽 1 个法术。',
  },
  witch_tree: {
    name: '女巫树', en: 'Witch Tree',
    text: '掷 1 颗骰：掷出偶数，顺时针（顺箭头）移动等量的格数；掷出奇数，逆时针（逆箭头）移动等量的格数。',
  },
  crossroads: {
    name: '十字路口', en: 'Crossroads',
    text: '掷 2 颗骰：若点数小于你的力量与智力之和，移到任意区域中的任意一处树林；否则弃掉你的路途牌，从路途牌堆顶拿 1 张新的。',
  },
  mystic_glen: {
    name: '秘境幽谷', en: 'Mystic Glen',
    text:
      '探索幽谷：掷 2 颗骰，抽牌，张数等于两颗骰的点数之差。若此格已有牌，只需补足到该差值。' +
      '若你掷出对子，传送到沼泽地或妖精环。',
  },
  mabs_lair: {
    name: '玛布的巢穴', en: "Mab's Lair",
    text: '直面玛布女王：玛布女王力量 10、智力 10。你必须与她战斗或灵能战斗（自选）。你每有 1 张天命牌，她的攻击点数 +3。若你获胜，获得 1 张天命牌。',
  },
  meeting_with_destiny: {
    name: '天命之约', en: 'Meeting with Destiny',
    text: '直面你的天命：结算你路途牌上的天命效果。之后若你仍在此格，移到森林。',
  },
};

/** [kind, gx, gy]：按箭头顺序，w1 入口 … w29 天命之约 */
const LAYOUT: [string, number, number][] = [
  // 第 1 列，自上而下（拐角妖精环接横带上排）
  ['woodland_entrance', 4, 0],
  ['woods', 4, 1],
  ['glade', 4, 2],
  ['faerie_ring', 4, 3],
  // 横带上排，向左
  ['thicket', 3, 3],
  ['woods', 2, 3],
  ['witch_tree', 1, 3],
  ['glade', 0, 3],
  // 横带中排，向右（到拐角沼泽地）
  ['thicket', 0, 4],
  ['woods', 1, 4],
  ['crossroads', 2, 4],
  ['glade', 3, 4],
  ['dense_forest', 4, 4],
  ['swampland', 5, 4],
  // 第 2 列，自下而上
  ['glade', 5, 3],
  ['woods', 5, 2],
  ['bog', 5, 1],
  ['thicket', 5, 0],
  // 第 3 列，自上而下（到拐角秘境幽谷）
  ['faerie_village', 6, 0],
  ['glade', 6, 1],
  ['blasted_heath', 6, 2],
  ['dense_forest', 6, 3],
  ['faerie_village', 6, 4],
  ['mystic_glen', 6, 5],
  // 底排，向左（到天命之约）
  ['bog', 5, 5],
  ['thicket', 4, 5],
  ['mabs_lair', 3, 5],
  ['dense_forest', 2, 5],
  ['meeting_with_destiny', 1, 5],
];

/** 路径顺序（顺箭头）：w1 林地入口 … w29 天命之约 */
export const WOODLAND: string[] = LAYOUT.map((_, i) => `w${i + 1}`);

export const WOODLAND_SPACES: SpaceDef[] = LAYOUT.map(([kind, gx, gy], i) => ({
  id: WOODLAND[i], pack: 'woodland', region: WOODLAND_REGION, kind, ...KINDS[kind], gx, gy,
}));

/** 林地入口连着主版图外域的森林 */
export const WOODLAND_GATE = 'o22';
export const WOODLAND_ENTRANCE = 'w1';
/** 终点：抵达必须停下，结算路途牌的天命效果 */
export const MEETING_WITH_DESTINY = 'w29';
/** 妖精之门（无缚时）、秘境幽谷（对子）的传送目的地 */
export const FAERIE_RING = 'w4';
export const WITCH_TREE = 'w7';
export const CROSSROADS = 'w11';
/** 秘境幽谷（对子）的另一个传送目的地 */
export const SWAMPLAND = 'w14';
export const BLASTED_HEATH = 'w21';
/** 神秘迷雾（6）的传送目的地 */
export const MYSTIC_GLEN = 'w24';
/** 玛布之门（9–10）的传送目的地 */
export const MABS_LAIR = 'w27';

/** 顺箭头的下一格 / 逆箭头的上一格（w1 的上一格是主版图森林，w29 没有下一格） */
export const WOODLAND_NEXT: Record<string, string> = Object.fromEntries(WOODLAND.slice(0, -1).map((id, i) => [id, WOODLAND[i + 1]]));
export const WOODLAND_PREV: Record<string, string> = Object.fromEntries(
  WOODLAND.map((id, i) => [id, i === 0 ? WOODLAND_GATE : WOODLAND[i - 1]]),
);

/** “抽 1 张，即使已有牌也抽”的格子种类（draw 字段只作抽牌格标记，引擎需单独处理） */
export const WOODLAND_ALWAYS_DRAW: Record<string, number> = { bog: 1, swampland: 1 };
/** 在此格时不能花费命运 */
export const WOODLAND_NO_FATE = ['blasted_heath'];
/** 在此格时每次掷骰 -1（最低 1） */
export const WOODLAND_ROLL_MINUS = ['bog'];

/** 玛布女王（玛布的巢穴）：力量 10、智力 10，自选战斗或灵能战斗；角色每有 1 张天命牌，她的攻击点数 +3 */
export const QUEEN_MAB = { str: 10, craft: 10, perDestiny: 3 };
