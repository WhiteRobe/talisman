// 城市（The City，2013）版图：L 形角落版图，接在主版图外域的城市格（o12）。
// 来源：docs/research-expansions.md Part E。格子文字取自 Talisman Island 5 版 “The City Classic” 的格子页，
// 顺序和商店相邻关系按 Talisman Island 版图图片逐格读出，并用 R4 规则书第 6–7 页的三个移动示例核对。
//
// 结构：
//   c1–c18  街道格（单向环路，箭头方向即路径方向 c1 → c2 → … → c18 → c1）
//   c19–c29 商店格（只能从相邻的那一格街道进入，进入花 1 点移动，剩余移动作废）
//   c30     监狱（不是商店也不是街道，只能被效果“投入监狱”）
//
// 连接：
//   - 主版图城市格 o12 ↔ 城门 c1。从城市格进入城门花 1 点移动（可选，可以照常绕外域走）。
//   - 离开城市：经过 / 从城门出发移到 o12，随后自选顺时针或逆时针继续在外域移动；
//     或者在码头（c23）付 1 金币，下回合改为移到外域或中域任意格；或者某些城市牌直接送出。
//   - 在商店里开始回合，须先花 1 点移动回到相邻街道；本回合不能再进入同一家商店。
//   - 顺时针 = 沿箭头去下一格街道；逆时针 = 逆着箭头去上一格街道。
//
// gx / gy 是城市版图自身的 7 × 6 网格坐标（列、行，0 起；左上角是监狱），不是主版图坐标。
// 2026-11-30 按 1600px 扫描复核：与军械库相邻的是公会街（c10），外排第 3 格是黄金街（c17），与低清图判读相反，已对调。
import type { RegionId, SpaceDef } from './types';

const CITY_REGION: RegionId = 'city';

const STREET = '抽 1 张牌。若此格已有 3 张牌，则不抽。';

const KINDS: Record<string, { name: string; en: string; text: string; draw?: number }> = {
  // ---- 街道 ----
  city_gate: {
    name: '城门', en: 'City Gate',
    text:
      '通缉榜：你可以以每张 1 金币的价格买下此格上任意张通缉令，或领取此格上任意张通缉令的赏金。\n' +
      '城门：在你的回合结束时，补抽通缉令，直到此格上共有 3 张。',
  },
  street: { name: '街道', en: 'Street', text: STREET, draw: 1 },
  town_square: {
    name: '市镇广场', en: 'Town Square',
    text: '移来 1 张牌：把本区域内任意 1 张牌移到这一格。若本区域内没有其他牌，改为抽 1 张牌。在你的回合结束时，弃掉此格上剩下的所有牌。',
  },
  // ---- 商店 ----
  soothsayer: { name: '占卜师', en: 'Soothsayer', text: '算命：每支付 1 金币恢复 1 点命运，至多恢复至你的命运值。' },
  armoury: {
    name: '军械库', en: 'Armoury',
    text: '任意购买（若有存货）：短剑（1 金币）、弓（2 金币）、巨剑（3 金币）、战斧（4 金币）、连枷（5 金币）、全身板甲（6 金币）。',
  },
  menagerie: { name: '珍兽馆', en: 'Menagerie', text: '购买宠物：支付 2 金币，你每已拥有 1 只宠物再多付 1 金币，然后抽 1 张宠物牌。每次来访只能购买 1 只宠物。' },
  stables: { name: '马厩', en: 'Stables', text: '任意购买（若有存货）：坐骑（2 金币）、骡子（3 金币）、战马（4 金币）、马车（5 金币）。' },
  wharf: { name: '码头', en: 'Wharf', text: '支付 1 金币：在你的下一回合，不进行正常移动，改为移到外域或中域的任意一格。' },
  rogues_guild: {
    name: '无赖公会', en: "Rogues' Guild",
    text:
      '拜访无赖牧师或公会会长（二选一）。\n' +
      '无赖牧师：若你是善良或邪恶阵营，变为中立；若你是中立，变为善良或邪恶。\n' +
      '公会会长：只有中立角色才能拜访。掷 1 颗骰：1–4）不予理睬；5）获得 1 金币；6）获得 2 金币。',
  },
  magic_emporium: {
    name: '魔法商行', en: 'Magic Emporium',
    text: '任意购买（若有存货）：卷轴（1 金币）、灵能水晶（2 金币）、镜盾（3 金币）、水晶权杖（4 金币）、魔戒（5 金币）、法术书（6 金币）。',
  },
  sorcerer: { name: '术士', en: 'Sorcerer', text: '买卖法术：弃掉你任意个法术，每个获得 1 金币；或者以每个 2 金币的价格购买法术（若技巧允许）。' },
  apothecary: { name: '药剂店', en: 'Apothecary', text: '购买药水：支付 1、2 或 3 金币，每支付 1 金币抽 1 张药水牌。' },
  academy: { name: '学院', en: 'Academy', text: '接受训练：你可以弃掉总计 7 点的战利品，获得 1 点力量或 1 点技巧（任选）。' },
  high_temple: {
    name: '大神殿', en: 'High Temple',
    text:
      '掷骰祈祷：支付 1、2 或 3 金币，每支付 1 金币掷 1 颗骰，点数相加：' +
      '1–3）失去全部金币；4–6）移到神殿；7–9）掷 1 颗骰，接受术士洞穴的任务；10–12）获得 1 点力量或 1 点技巧；13–15）获得 1 点力量和 1 点技巧；16–18）获得 1 张护符。',
  },
  // ---- 监狱 ----
  jail: {
    name: '监狱', en: 'Jail',
    text: '越狱（掷 1 颗骰）：掷骰前你可以支付任意金币贿赂狱卒，每支付 1 金币点数 +1。1–2）越狱时被抓，失去 1 条生命；3–4）越狱失败；5+）成功越狱，离开监狱。',
  },
};

/** 街道格的英文 / 中文名（种类 street 的格子各有自己的街名） */
const STREET_NAMES: Record<string, [string, string]> = {
  c2: ['王者广场', 'Square of Kings'],
  c3: ['皇家巷', 'Royal Lane'],
  c4: ['南侧小巷', 'South Side Alley'],
  c5: ['圣所广场', 'Sanctuary Square'],
  c6: ['贵族街', 'Noble Street'],
  c7: ['酒瓶街', 'Flask Street'],
  c8: ['元素大道', 'Elemental Avenue'],
  c10: ['公会街', 'Guild Street'],
  c11: ['老鼠路', "Rat's Road"],
  c12: ['粪便巷', 'Droppings Lane'],
  c13: ['乞丐街', "Beggar's Row"],
  c14: ['盗贼巷', "Thieves' Alley"],
  c15: ['北侧小巷', 'North Side Alley'],
  c16: ['鹅卵石巷', 'Cobble Lane'],
  c17: ['黄金街', 'Gold Street'],
  c18: ['演说者之角', "Speakers' Corner"],
};

/** [id, kind, gx, gy]：c1–c18 按箭头顺序 */
const LAYOUT: [string, string, number, number][] = [
  ['c1', 'city_gate', 2, 2],
  ['c2', 'street', 2, 3],
  ['c3', 'street', 2, 4],
  ['c4', 'street', 2, 5],
  ['c5', 'street', 1, 5],
  ['c6', 'street', 1, 4],
  ['c7', 'street', 1, 3],
  ['c8', 'street', 1, 2],
  ['c9', 'town_square', 1, 1],
  ['c10', 'street', 2, 1],
  ['c11', 'street', 3, 1],
  ['c12', 'street', 4, 1],
  ['c13', 'street', 5, 1],
  ['c14', 'street', 6, 1],
  ['c15', 'street', 6, 2],
  ['c16', 'street', 5, 2],
  ['c17', 'street', 4, 2],
  ['c18', 'street', 3, 2],
  // 商店：上排从左到右，再左列从上到下
  ['c19', 'soothsayer', 1, 0],
  ['c20', 'armoury', 2, 0],
  ['c21', 'menagerie', 3, 0],
  ['c22', 'stables', 4, 0],
  ['c23', 'wharf', 5, 0],
  ['c24', 'rogues_guild', 6, 0],
  ['c25', 'magic_emporium', 0, 1],
  ['c26', 'sorcerer', 0, 2],
  ['c27', 'apothecary', 0, 3],
  ['c28', 'academy', 0, 4],
  ['c29', 'high_temple', 0, 5],
  ['c30', 'jail', 0, 0],
];

export const CITY: SpaceDef[] = LAYOUT.map(([id, kind, gx, gy]) => {
  const k = KINDS[kind];
  const named = STREET_NAMES[id];
  return {
    id, pack: 'city', region: CITY_REGION, kind, ...k,
    ...(named ? { name: named[0], en: named[1] } : {}),
    gx, gy,
  };
});

/** 城市版图连着主版图的城市格 */
export const CITY_GATE = 'o12';
/** 进入城市后的第一格 */
export const CITY_ENTRANCE = 'c1';
export const CITY_JAIL = 'c30';
/** 码头：付 1 金币，下回合移到外域或中域任意格 */
export const CITY_WHARF = 'c23';
/** 街道格每格最多累积的城市牌张数（普通街道“抽 1 张，已有 3 张则不抽”） */
export const CITY_STREET_CAP = 3;

/** 单向街道环路：c1 → c2 → … → c18 → c1（顺时针 = 沿箭头） */
export const CITY_STREETS: string[] = LAYOUT.slice(0, 18).map(([id]) => id);
export const CITY_NEXT: Record<string, string> = Object.fromEntries(
  CITY_STREETS.map((id, i) => [id, CITY_STREETS[(i + 1) % CITY_STREETS.length]]),
);
export const CITY_PREV: Record<string, string> = Object.fromEntries(
  CITY_STREETS.map((id, i) => [id, CITY_STREETS[(i + CITY_STREETS.length - 1) % CITY_STREETS.length]]),
);

/**
 * 商店 → 唯一可进出的相邻街道。
 * 市镇广场（c9）是拐角格，同时与占卜师和魔法商行相邻（⚠ 按低清版图图片判读）。
 */
export const CITY_SHOP_STREET: Record<string, string> = {
  c19: 'c9', // 占卜师 ← 市镇广场
  c20: 'c10', // 军械库 ← 黄金街
  c21: 'c11', // 珍兽馆 ← 老鼠路
  c22: 'c12', // 马厩 ← 粪便巷
  c23: 'c13', // 码头 ← 乞丐街
  c24: 'c14', // 无赖公会 ← 盗贼巷
  c25: 'c9', // 魔法商行 ← 市镇广场
  c26: 'c8', // 术士 ← 元素大道
  c27: 'c7', // 药剂店 ← 酒瓶街
  c28: 'c6', // 学院 ← 贵族街
  c29: 'c5', // 大神殿 ← 圣所广场
};

/** 商店 → 出售的商店牌堆（军械库 / 魔法商行 / 马厩按牌上 price 任选；药水 / 宠物随机抽顶牌，价格见格子文字） */
export const CITY_SHOP_DECK: Record<string, string> = {
  c20: 'armoury',
  c21: 'pet',
  c22: 'stables',
  c25: 'emporium',
  c27: 'potion',
};

export const CITY_SPACES = CITY;
/** 商店格 id */
export const CITY_SHOPS: string[] = Object.keys(CITY_SHOP_STREET);
/** 街道格 → 相邻的商店 */
export const CITY_STREET_SHOPS: Record<string, string[]> = {};
for (const [shop, st] of Object.entries(CITY_SHOP_STREET)) (CITY_STREET_SHOPS[st] ??= []).push(shop);
