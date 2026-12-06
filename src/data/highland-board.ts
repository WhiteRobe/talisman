// 高地（The Highland，2010）版图：L 形区域版图，接在主版图外域的峭壁（o8）。
// 来源：docs/research-expansions.md Part F。格子文字取自 talismanwiki.com 的格子页，并与版图扫描（public/art/board/highland.webp）逐格核对。
//
// 结构：29 格单线路径，h1 高地入口 → … → h29 鹰王之巢。每格都印有箭头，指向鹰王之巢方向。
//   - 顺箭头 = 前进（规则书第 10 页：卡牌说的“顺时针”在高地里就是顺箭头）；逆箭头 = 后退（“逆时针”）。
//   - 只能顺 / 逆箭头沿路径走，不能横穿文字框抄近路（规则书：不能从山口直接走到山脊道）。
//   - 进入：从主版图峭壁（o8）移到高地入口（h1），花 1 点移动，可选。部分冒险牌（山路、山崩、魔法门户）另有进入方式。
//   - 离开：从高地入口逆箭头走出到峭壁，若还有移动点数，自选顺 / 逆时针继续在外域移动；
//     或者抵达鹰王之巢（必须停下）；或者某些高地牌直接送出。
//   - 规则书示例核对：从礼拜堂（o6）掷 5 → 田野 → 峭壁 → 入口 → 丘陵 → 停在悬崖（h3）；
//     从悬崖（h3）顺箭头掷 4 停在废弃矿井（h7）；从悬崖逆箭头掷 4 → 丘陵 → 入口 → 峭壁 → 田野（o7）或平原（o9）。
//
// 版图走向（highland.webp，文字已转正）：
//   第 3 列自上而下 h1–h4（入口、丘陵、悬崖、山脊道），下方横带上排向右 h5–h8，
//   中排向左 h9–h14（到山口拐角），第 2 列自下而上 h15–h18，第 1 列自上而下 h19–h24（到失落之城拐角），
//   底排向右 h25–h29（终点鹰王之巢）。
// gx / gy 是高地版图自身的 7 × 6 逻辑网格（列、行，0 起；左上角是第 1 列的丘陵 h19），不是主版图坐标；
// 路径上相邻的两格在网格上曼哈顿距离为 1。拐角格（山脊道、山口、失落之城）和宽格（冰桥、鹰王之巢）按主要位置记一格。
import type { RegionId, SpaceDef } from './types';

const HIGHLAND_REGION: RegionId = 'highland';

const DRAW1 = '抽 1 张牌。若此格已有牌，则不抽。';
const DRAW2 = '抽 2 张牌。若此格已有牌，只需补足到 2 张。';
const DRAW3 = '抽 3 张牌。若此格已有牌，只需补足到 3 张。';
/** 绝壁 / 山口：不论此格已有几张牌都要抽 1 张（不是“补足”，所以不写 draw，见 HIGHLAND_ALWAYS_DRAW） */
const DRAW1_ALWAYS = '抽 1 张牌，即使此格已有牌也要抽。';

const KINDS: Record<string, { name: string; en: string; text: string; draw?: number }> = {
  highland_entrance: { name: '高地入口', en: 'Highland Entrance', text: DRAW1 + '\n（通往峭壁）', draw: 1 },
  hills: { name: '丘陵', en: 'Hills', text: DRAW1, draw: 1 },
  cliff: { name: '悬崖', en: 'Cliff', text: DRAW1, draw: 1 },
  ravine: { name: '沟壑', en: 'Ravine', text: DRAW2, draw: 2 },
  canyon: { name: '峡谷', en: 'Canyon', text: DRAW3, draw: 3 },
  // draw: 1 只是标记“抽牌格”；实际张数由高地包的 drawBase 钩子决定（总是抽 1 张）
  precipice: { name: '绝壁', en: 'Precipice', text: DRAW1_ALWAYS + '在你的回合结束时，弃掉此格上剩下的所有牌。', draw: 1 },
  ridgeway: {
    name: '山脊道', en: 'The Ridgeway',
    text:
      '穿越山脊道：掷 1 颗骰，看看山脊道上潜伏着什么危险：' +
      '1）强盗索要你的全部金币，交出金币，或与力量 6 的强盗战斗；2–3）落石，失去 1 条生命；4–5）安全；6）一名探矿者领你走过山脊，获得 1 金币。',
  },
  ruined_mine: {
    name: '废弃矿井', en: 'Ruined Mine',
    text: '掷 1 颗骰：1）遭到力量 6 的洞穴巨魔攻击；2）遭到智力 5 的亡灵攻击；3）迷路，失去一回合；4）获得 1 金币；5）获得 2 金币；6）获得 3 金币。',
  },
  glacier: {
    name: '冰川', en: 'Glacier',
    text: '掷 2 颗骰：若点数小于你的力量与智力之和，移到任意区域中的任意一处丘陵；若点数大于或等于该和，失去下一回合。',
  },
  mountain_pass: {
    name: '山口', en: 'Mountain Pass',
    text: DRAW1_ALWAYS + '在你的下一回合，不进行正常移动，改为掷 1 颗骰：1–3）无路可过，再次遭遇此格；4–5）照常移动离开；6）移到失落之城。',
    draw: 1,
  },
  waterfall: { name: '瀑布', en: 'Waterfall', text: '选择一项：恢复 1 条生命、恢复 1 点命运，或获得 1 个法术（若智力允许）。' },
  lost_city: {
    name: '失落之城', en: 'Lost City',
    text:
      '掷 2 颗骰：2）失去 1 点智力；3）失去 1 点力量；4）失去 1 条生命；5）失去 1 名随从或 1 条生命；' +
      '6）迷路，留在这里，直到你移动时掷出 4、5 或 6；7）获得 1 金币；8）获得 3 金币；9）获得 1 张护符；' +
      '10）从购买牌堆获得 1 件盔甲；11）从购买牌堆获得 1 件武器；12）从圣物牌堆获得 1 张圣物。',
  },
  ice_bridge: {
    name: '冰桥', en: 'Ice Bridge',
    text: '过桥：掷 1 颗骰，减去你的随从数量。若结果为 0 或更少，桥塌了，你被杀死！掷骰之前，你可以抛弃任意名随从。',
  },
  eyrie: {
    name: '鹰王之巢', en: 'Eyrie',
    text: '与鹰王战斗：鹰王力量 8、智力 8。若你获胜，可以获得 1 张圣物，并移到外域或中域的任意一格。若你落败或打成平局，移到峭壁。',
  },
};

/** [kind, gx, gy]：按箭头顺序，h1 入口 … h29 鹰王之巢 */
const LAYOUT: [string, number, number][] = [
  // 第 3 列，自上而下
  ['highland_entrance', 2, 0],
  ['hills', 2, 1],
  ['cliff', 2, 2],
  ['ridgeway', 2, 3],
  // 横带上排，向右
  ['ravine', 3, 3],
  ['hills', 4, 3],
  ['ruined_mine', 5, 3],
  ['cliff', 6, 3],
  // 横带中排，向左
  ['ravine', 6, 4],
  ['hills', 5, 4],
  ['glacier', 4, 4],
  ['cliff', 3, 4],
  ['canyon', 2, 4],
  ['mountain_pass', 1, 4],
  // 第 2 列，自下而上
  ['cliff', 1, 3],
  ['hills', 1, 2],
  ['precipice', 1, 1],
  ['ravine', 1, 0],
  // 第 1 列，自上而下
  ['hills', 0, 0],
  ['cliff', 0, 1],
  ['waterfall', 0, 2],
  ['canyon', 0, 3],
  ['cliff', 0, 4],
  ['lost_city', 0, 5],
  // 底排，向右
  ['precipice', 1, 5],
  ['ravine', 2, 5],
  ['ice_bridge', 3, 5],
  ['canyon', 4, 5],
  ['eyrie', 5, 5],
];

/** 路径顺序（顺箭头）：h1 高地入口 … h29 鹰王之巢 */
export const HIGHLAND: string[] = LAYOUT.map((_, i) => `h${i + 1}`);

export const HIGHLAND_SPACES: SpaceDef[] = LAYOUT.map(([kind, gx, gy], i) => ({
  id: HIGHLAND[i], pack: 'highland', region: HIGHLAND_REGION, kind, ...KINDS[kind], gx, gy,
}));

/** 高地入口连着主版图外域的峭壁 */
export const HIGHLAND_GATE = 'o8';
export const HIGHLAND_ENTRANCE = 'h1';
/** 终点：抵达必须停下，与鹰王战斗 */
export const EYRIE = 'h29';
export const LOST_CITY = 'h24';
export const MOUNTAIN_PASS = 'h14';
export const RIDGEWAY = 'h4';

/** 顺箭头的下一格 / 逆箭头的上一格（h1 的上一格是主版图峭壁，h29 没有下一格） */
export const HIGHLAND_NEXT: Record<string, string> = Object.fromEntries(HIGHLAND.slice(0, -1).map((id, i) => [id, HIGHLAND[i + 1]]));
export const HIGHLAND_PREV: Record<string, string> = Object.fromEntries(
  HIGHLAND.map((id, i) => [id, i === 0 ? HIGHLAND_GATE : HIGHLAND[i - 1]]),
);

/** “抽 1 张，即使已有牌也抽”的格子种类（没有 draw 字段，引擎需单独处理） */
export const HIGHLAND_ALWAYS_DRAW: Record<string, number> = { precipice: 1, mountain_pass: 1 };
/** 绝壁：回合结束时弃掉此格剩下的所有牌 */
export const HIGHLAND_DISCARD_AT_END = ['precipice'];

/** 鹰王（鹰王之巢的守护者）：力量 8、智力 8，可选战斗或灵能战斗，不能回避，只能由角色本人迎战 */
export const EAGLE_KING = { str: 8, craft: 8 };
