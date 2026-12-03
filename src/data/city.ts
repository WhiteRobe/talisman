// 扩展：The City（城市，2013，大盒角落版图）。来源：docs/research-expansions.md Part E；版图见 ./city-board.ts。
//
// 张数核对（与 R4 规则书组件表一致）：
//   城市牌堆 city：        75 种 / 82 张（事件 16、敌人 18、陌生人 16、随从 10、物品 5、魔法物品 1、地点 16）
//   军械库 armoury：         6 种 / 12 张        宠物 pet：         12 种 / 12 张
//   魔法商行 emporium：      6 种 / 16 张        药水 potion：      16 种 / 16 张
//   马厩 stables：           4 种 /  8 张        通缉令 wanted：    10 种 / 18 张
//   中立阵营卡 alignment：   1 种 /  4 张        替代结局 ending：   3 张（id 前缀 end_）
// DeckId 里还没有这些牌堆，统一强转。商店牌堆的牌弃置时放回对应牌堆底部（规则书第 10 页）。
// 与已有牌同名的重印牌使用 '_c' 后缀 id（巨鼠、鬼影、符文门、灵能水晶、坐骑、战马、马车、骡子、
// 药剂类、力量药水、镜盾），与已有角色同名的陌生人（刺客、哲学家）也加 '_c'。
// 卡面文字取自 Talisman Island 的 5 版 “The City Classic” 移植，按 R4 习惯译回（defeat → 杀死 / 击败，skip → 失去回合），
// 删去 5 版每张敌人都有的 “Upon defeat, collect this card as a trophy.”。
// 5 版标了 “Trinket” 关键字的牌，文字前加【饰品】（不占携带上限）；R4 实卡是否都印有该关键字未核实（⚠ 见文档）。
// 敌人子类型 Elemental（元素）、Law（执法者）是本扩展新增的，CardSub 里还没有，先强转。

import type { CardDef, CardSub, CardType, CharacterDef, DeckId } from './types';

/** 商店牌的价格（金币）；CardDef 没有这个字段，用扩展类型携带，CITY_CARDS 仍按 CardDef[] 导出 */
export type CityCardDef = CardDef & { price?: number };

type Opt = Partial<Pick<CardDef, 'sub' | 'enc' | 'str' | 'craft' | 'when' | 'mods' | 'either'>> & { price?: number };

function c(
  deck: DeckId,
  id: string,
  type: CardType,
  name: string,
  en: string,
  copies: number,
  text: string,
  opt: Opt = {},
): CityCardDef {
  return { id, pack: 'city', deck, type, name, en, copies, text, ...opt };
}

const CITY = 'city' as DeckId;
const ARMOURY = 'armoury' as DeckId;
const PET = 'pet' as DeckId;
const EMPORIUM = 'emporium' as DeckId;
const POTION = 'potion' as DeckId;
const STABLES = 'stables' as DeckId;
const WANTED = 'wanted' as DeckId;
const ALIGNMENT = 'alignment' as DeckId;
const ENDING = 'ending' as DeckId;

const ELEMENTAL = 'elemental' as CardSub;
const LAW = 'law' as CardSub;

const TRINKET = '【饰品】';
const REMAIN = '它会留在这里，直到被杀死。';
const HE_REMAINS = '他会留在这里，直到被杀死。';
const THEY_REMAIN = '他们会留在这里，直到被击败。';
const ONCE = '一旦有角色这样做，弃掉此牌。';
/** 价格写进文字开头，方便界面直接显示 */
const PRICE = (g: number) => `售价 ${g} 金币。`;

function event(id: string, name: string, en: string, text: string, copies = 1): CityCardDef {
  return c(CITY, id, 'event', name, en, copies, text, { enc: 1 });
}
function enemy(id: string, name: string, en: string, sub: CardSub, copies: number, stat: 'str' | 'craft', val: number, text: string): CityCardDef {
  return c(CITY, id, 'enemy', name, en, copies, text, { sub, [stat]: val, enc: stat === 'str' ? 2 : 3 });
}
function stranger(id: string, name: string, en: string, text: string, copies = 1): CityCardDef {
  return c(CITY, id, 'stranger', name, en, copies, text, { enc: 4 });
}
function place(id: string, name: string, en: string, text: string, copies = 1): CityCardDef {
  return c(CITY, id, 'place', name, en, copies, text, { enc: 6 });
}
function follower(deck: DeckId, id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CityCardDef {
  return c(deck, id, 'follower', name, en, copies, text, { enc: 5, ...opt });
}
function object(deck: DeckId, id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CityCardDef {
  return c(deck, id, 'object', name, en, copies, text, { enc: 5, ...opt });
}
function magic(deck: DeckId, id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CityCardDef {
  return c(deck, id, 'magic', name, en, copies, text, { enc: 5, ...opt });
}

const ELIXIR = (what: string) =>
  `${TRINKET}你可以随时喝下此药剂。喝下时掷 1 颗骰：（1）有毒，失去 1 条生命（2–5）获得 1 点${what}（6）获得 2 点${what}。随后空瓶置入弃牌堆。`;
const ELIXIR3 = (what: string) =>
  `${TRINKET}你可以随时喝下此药剂。喝下时掷 1 颗骰：（1–2）有毒，失去 1 条生命（3–6）直到回合结束，你的${what} +3。随后空瓶置入弃牌堆。`;
const LAW_TEXT = (who: string) =>
  `你可以回避${who}，而不攻击他们。若你落败，你不失去生命，而是被投入监狱。${THEY_REMAIN}`;
const WANTED_ENEMY = (what: string) =>
  `${TRINKET}领取此赏金时，弃掉任意张${what}类敌人战利品，获得与这些战利品的力量或技巧点数之和相等的金币。`;
const WANTED_CHAR = (what: string) =>
  `${TRINKET}若你在战斗或灵能战斗中击败一名${what}角色，除通常的奖励外，你可以立即领取此赏金：掷 1 颗骰，获得等量的金币。`;

// ======================= 城市牌堆（82 张） =======================
const CITY_DECK: CityCardDef[] = [
  // ---- 事件（16） ----
  event('charity', '施舍', 'Charity', '金币最多的角色要给金币最少的角色 1 金币。若有平局，由当前玩家决定。随后弃掉此牌。'),
  event('city_patrol', '城市巡逻队', 'City Patrol', '城市巡逻队正在维持这一带的治安。弃掉本区域内所有正面朝上的牌（包括此牌）。'),
  event('corrupt_sheriff', '贪腐警长', 'Corrupt Sheriff', '你可以支付至多 3 金币贿赂警长。然后掷 1 颗骰，每支付 1 金币点数 +1：（1–2）你被投入监狱（3–4）安然无恙（5–6）选择任意一名角色，把他投入监狱。随后警长离去，置入弃牌堆。'),
  event('crowded_streets', '人潮拥挤', 'Crowded Streets', '在接下来的 2 轮中，角色每次遭遇街道格时抽 3 张牌，而不是 1 张。若此格已有牌，只需补足到 3 张。随后人潮散去，置入弃牌堆。'),
  event('discount_day', '折扣日', 'Discount Day', '在接下来的 2 轮中，角色每次从商店购买牌时可以少付 1 金币（至少付 1 金币）。随后折扣日结束，置入弃牌堆。'),
  event('drunken_revelry', '醉酒狂欢', 'Drunken Revelry', '所有角色各掷 1 颗骰，点数最低的角色（点数相同就重掷）被投入监狱。随后弃掉此牌。'),
  event('festival', '节日庆典', 'Festival', '在接下来的 2 轮中，本区域内的所有角色每回合只能移动 1 格。随后庆典游行离去，置入弃牌堆。'),
  event('free_samples', '免费试饮', 'Free Samples', '一位炼金术士正在派发他最新调制的药剂样品。免费获得 3 张药水牌，随后弃掉此牌。'),
  event('grumpy_wizard', '暴躁巫师', 'Grumpy Wizard', '你要不断抽取法术牌，直到翻出一张可以对角色施放的法术。该法术立即对你的角色施放，无视一切限制（视为由下一名玩家对你施放）。随后弃掉此牌和抽出的所有法术牌。'),
  event('lost', '迷路', 'Lost!', '你失去一回合去问路，随后弃掉此牌。你下一次移动时，可以不正常移动，改为传送到城市中任意另一格。'),
  event('lottery', '彩票', 'Lottery', '所有角色各掷 1 颗骰，点数最高的角色（点数相同就重掷）获得与他最终点数相等的金币。随后弃掉此牌。'),
  event('loyal_companion', '忠实伙伴', 'Loyal Companion', '一只流浪的宠物选中了你做它的新主人。免费获得 1 张宠物牌，随后弃掉此牌。'),
  event('taxation', '征税', 'Taxation', '掷 1 颗骰，决定向谁征收 2 金币的税：（1–2）所有善良角色（3–4）所有中立角色（5–6）所有邪恶角色。付不起的角色被投入监狱。随后税令撤销，置入弃牌堆。'),
  event('trading_day', '集市日', 'Trading Day', '今天是全境的集市日。从你开始按顺时针顺序，本区域内的每名角色可以从任意一个商店牌堆购买 1 张牌（若能负担）。随后集市日结束，置入弃牌堆。'),
  event('travelling_bazaar', '流动集市', 'Travelling Bazaar', '把街道格上所有其他牌收起洗混，面朝下放在基础版冒险牌堆顶。', 2),

  // ---- 敌人（18） ----
  enemy('city_rat', '城市鼠', 'City Rat', 'animal', 2, 'str', 1, `一只肮脏的城市鼠在这一格出没。${REMAIN}`),
  enemy('feral_pet', '野化宠物', 'Feral Pet', 'animal', 1, 'str', 3, `若你在战斗中击败野化宠物，可以不把它作为战利品保留，改为弃掉它，免费获得 1 张宠物牌。${REMAIN}`),
  enemy('giant_fly', '巨蝇', 'Giant Fly', 'animal', 1, 'str', 2, `城市的气味引来了这只恶心的东西。${REMAIN}`),
  enemy('giant_rat_c', '巨鼠', 'Giant Rat', 'animal', 1, 'str', 3, `一只巨鼠潜伏在这一带。${REMAIN}`),
  enemy('bravo', '恶棍', 'Bravo', 'monster', 1, 'str', 6, `一名恶棍向你挑战，还要对胜负下一笔赌注。若你落败，除失去 1 条生命外，还要失去 1 金币。若你击败他，获得 1 金币。${HE_REMAINS}`),
  enemy('clockwork_cabinet', '发条柜', 'Clockwork Cabinet', 'construct', 1, 'str', 4, `若你在战斗中击败发条柜，可以把它收为随从，而不是作为战利品。发条柜作为你的随从时，可以为你额外携带 4 件物品。${REMAIN}`),
  enemy('clockwork_dragon', '发条龙', 'Clockwork Dragon', 'construct', 1, 'str', 7, `若你杀死发条龙，可以不把它作为战利品，改为获得 1 张护符。${REMAIN}`),
  enemy('city_watch', '城市卫队', 'City Watch', LAW, 2, 'str', 5, LAW_TEXT('城市卫队')),
  enemy('night_guard', '夜间守卫', 'Night Guard', LAW, 2, 'craft', 5, LAW_TEXT('夜间守卫')),
  enemy('heretic_priest', '异端祭司', 'Heretic Priest', 'cultist', 1, 'craft', 2, `若你落败，除失去 1 条生命外，还要掷 1 颗骰祈祷，结果与大神殿相同。${HE_REMAINS}`),
  enemy('sneakthief', '潜行贼', 'Sneakthief', 'cultist', 1, 'craft', 3, `若你杀死潜行贼，可以不把它作为战利品保留，改为弃掉此牌，从另一名角色那里拿走 1 件物品。${HE_REMAINS}`),
  enemy('apparition_c', '鬼影', 'Apparition', 'spirit', 1, 'craft', 1, `一个幽魂般的鬼影在这一带作祟。${REMAIN}`),
  enemy('air_elemental', '气元素', 'Air Elemental', ELEMENTAL, 1, 'craft', 4, `若你落败，除失去 1 条生命外，你还会被吹走：沿版图顺时针移动 1 颗骰的点数，随后立即结束你的回合。${REMAIN}`),
  enemy('fire_elemental', '火元素', 'Fire Elemental', ELEMENTAL, 1, 'craft', 3, `翻开时，弃掉此格上所有其他牌。${REMAIN}`),
  enemy('water_elemental', '水元素', 'Water Elemental', ELEMENTAL, 1, 'craft', 6, `若你落败，除失去 1 条生命外，你随机的 1 名随从会被冲走，沿版图顺时针移动 1 颗骰的点数，留在落点那一格。${REMAIN}`),

  // ---- 陌生人（16） ----
  stranger('assassin_c', '刺客', 'Assassin', `你可以支付至多 3 金币，然后选择一名角色，你每支付 1 金币，他就失去 1 条生命。${ONCE}`),
  stranger('barterer', '以物易物者', 'Barterer', `你可以弃掉你的 1 件物品，从军械库或魔法商行牌堆中任选 1 件物品拿走。${ONCE}`),
  stranger('beggar_king', '乞丐王', 'Beggar King', '你可以支付至多 3 金币。然后掷 1 颗骰，每支付 1 金币点数 +1：（1–2）你因吝啬受到诅咒，变成蟾蜍 1 回合（3–4）他感谢你的慷慨（5–6）其他所有角色各给你 1 件他们的物品，随后弃掉此牌。'),
  stranger('cutpurse', '扒手', 'Cutpurse', '掷 1 颗骰。若点数大于或等于你的技巧，失去 1 金币；若点数小于你的技巧，获得等同于两者之差的金币，随后弃掉此牌。'),
  stranger('dung_sweeper', '清粪工', 'Dung Sweeper', `一名清粪工给你介绍了一份活计。若你接受，获得 3 金币，但要失去下一回合去干这份脏活。${ONCE}`, 2),
  stranger('grifter', '骗子', 'Grifter', '掷 1 颗骰（你失去的东西都放在此牌上）：（1–2）失去 1 件物品（3–4）失去 1 金币（5–6）拿走骗子身上所有的物品和金币，随后弃掉此牌。骗子身上的物品不计入此格的牌数。'),
  stranger('madcap', '疯子', 'Madcap', '疯子会留在这里直到游戏结束。掷 1 颗骰，变为对应的阵营：（1–2）邪恶（3–4）中立（5–6）善良。若你变成的阵营与原来相同，本回合结束后你可以再行动一个回合。'),
  stranger('philosopher_c', '哲学家', 'Philosopher', `你可以支付 1 金币并失去一回合，获得 1 点技巧。${ONCE}`),
  stranger('pied_piper', '花衣魔笛手', 'Pied Piper', '掷 2 颗骰，把魔笛手沿版图顺时针移动等量的格数。魔笛手经过的格子上的所有敌人都必须随他一起移动。'),
  stranger('racketeer', '敲诈者', 'Racketeer', '掷 1 颗骰。若点数大于或等于你的技巧，弃掉你的 1 件物品；若点数小于你的技巧，从任意一个商店牌堆免费拿 1 张牌，随后弃掉此牌。'),
  stranger('shady_dealer', '可疑商贩', 'Shady Dealer', '失去 1 金币。然后掷 1 颗骰：（1–3）你可以再付 1 金币重掷（4–6）获得 1 张护符；可疑商贩随即消失，置入弃牌堆。'),
  stranger('spendthrift', '挥金者', 'Spendthrift', '翻开时，掷 2 颗骰，在此牌上放置等量的金币。每次来访，你可以从此牌上拿走 2 金币。金币被拿光时，弃掉此牌。'),
  stranger('street_sage', '街头智者', 'Street Sage', '街头智者会留在这里直到游戏结束。抽 3 张城市牌，把其中 1 张面朝下放在你面前，弃掉其余的牌。你可以在任意角色的回合开始时，把你面前这张城市牌放回城市牌堆顶。'),
  stranger('temporal_mage', '时间法师', 'Temporal Mage', `你可以支付 3 金币，连续行动 3 个回合，然后才轮到下一名玩家。${ONCE}`),
  stranger('weapon_master', '武器大师', 'Weapon Master', `你可以支付 1 金币并失去一回合，获得 1 点力量。${ONCE}`),

  // ---- 随从（10） ----
  follower(CITY, 'demagogue', '煽动家', 'Demagogue', 1, '你可以随意改变自己的阵营，但任何时候只能有 1 种阵营。若你祈祷，必须抛弃煽动家。'),
  follower(CITY, 'gremlin', '小精怪', 'Gremlin', 1, '你必须收小精怪为随从。每当你获得 1 件物品，要先掷 1 颗骰：（1–2）弃掉该物品并失去 1 条生命（3–4）该物品被丢在你当前所在的格子（5–6）你保留该物品，并可以弃掉小精怪。'),
  follower(CITY, 'haggler', '讨价还价者', 'Haggler', 1, '你可以与你停留格上的角色交易：用你的任意 1 件物品交换他的 1 件物品。'),
  follower(CITY, 'jailer', '狱卒', 'Jailer', 1, '每当你击败一名阵营与你不同的角色，可以不领取通常的奖励，改为把他投入监狱。若你被投入监狱，可以弃掉狱卒来取消此效果。'),
  follower(CITY, 'panhandler', '乞讨者', 'Panhandler', 1, '若你停在一名角色所在的格子，该角色要给你 1 金币或 1 件物品（由他选择）。随后乞讨者转而成为那名角色的随从。'),
  follower(CITY, 'physician', '医师', 'Physician', 1, '在你的回合开始、移动之前，你可以支付 1 金币恢复 1 条生命。每回合只能这样做一次。'),
  follower(CITY, 'scribe', '抄写员', 'Scribe', 1, '若你有 2 个或以上法术，可以在施放一个法术后保留它，改为弃掉你的另 1 个法术。随后抄写员离去，置入弃牌堆。'),
  follower(CITY, 'sellsword', '佣兵剑客', 'Sellsword', 1, '若你支付 1 金币，佣兵剑客会以力量 3 代替你作战。若佣兵剑客获胜，生物被杀死，或对方角色失去 1 条生命；若佣兵剑客落败，他被杀死，你的回合立即结束。被杀死的敌人可以作为战利品保留。'),
  follower(CITY, 'trophy_hunter', '战利品猎人', 'Trophy Hunter', 1, '若你的对手符合你持有的任意一张通缉令，你的攻击点数 +1。每当你领取通缉令的赏金，额外获得 1 金币。'),
  follower(CITY, 'urchin', '街头顽童', 'Urchin', 1, '在城市中移动时，你可以掷 2 颗骰，以两者之和作为移动步数。'),

  // ---- 物品 / 魔法物品（6） ----
  object(CITY, 'broken_armour', '破损盔甲', 'Broken Armour', 1, '若你拜访军械库，可以支付 2 金币并弃掉此牌，从军械库牌堆拿走 1 套全身板甲。'),
  object(CITY, 'broken_sword', '断剑', 'Broken Sword', 1, '若你拜访军械库，可以支付 1 金币并弃掉此牌，从军械库牌堆拿走 1 把巨剑。'),
  object(CITY, 'crooked_scales', '作弊秤', 'Crooked Scales', 1, `${TRINKET}每当你遭遇一张牌或一个格子、总共需要支付 2 金币或以上时，可以少付 1 金币。`),
  object(CITY, 'everfull_purse', '永满钱袋', 'Everfull Purse', 1, `${TRINKET}若你在回合开始时身无分文，可以获得 1 金币。`),
  object(CITY, 'hourglass', '沙漏', 'Hourglass', 1, `${TRINKET}若你被要求失去 1 个或更多回合，可以弃掉沙漏来取消此效果。你也可以在回合结束时弃掉沙漏，立即再行动一个回合。`),
  magic(CITY, 'brew_stein', '啤酒杯', 'Brew Stein', 1, `${TRINKET}你在沙漠中不失去生命。你可以在自己的回合中弃掉啤酒杯，恢复 1 条生命。`),

  // ---- 地点（16） ----
  place('assassins_conclave', '刺客集会所', "Assassins' Conclave", `你可以支付 1 金币，选择任意区域中 1 张正面朝上的敌人，把它作为战利品拿走。${ONCE}`),
  place('black_market', '黑市', 'Black Market', `你可以支付 1 金币，从任意一个商店牌堆拿 1 张牌，然后掷 1 颗骰：（1–3）你立即弃掉这张牌，并被投入监狱（4–6）安然无恙。${ONCE}`, 2),
  place('cutbacks', '裁员', 'Cutbacks', `你可以弃掉任意名随从，每名获得 1 金币。${ONCE}`),
  place('den_of_thieves', '贼窝', 'Den of Thieves', `你可以支付 1 金币，从另一名角色那里任选 1 件物品拿走。${ONCE}`),
  place('gambling_hall', '赌场', 'Gambling Hall', '你可以支付 1 金币赌一把。若这样做，掷 1 颗骰：（1）失去全部金币（2）失去 3 金币（3）失去 1 金币（4）获得 1 金币（5）获得 3 金币（6）获得 6 金币，随后弃掉此牌。'),
  place('merchants_quarter', '商人区', "Merchants' Quarter", `你可以花 1 金币从购买牌堆中任选 1 件物品买下。${ONCE}`),
  place('pantheon', '万神殿', 'Pantheon', '每次拜访万神殿，你可以改变一次阵营。3 种阵营都被选过之后，万神殿倒塌，置入弃牌堆。'),
  place('pawnshop', '当铺', 'Pawnshop', '当铺会留在这里直到游戏结束。你可以以每件 1 金币的价格卖掉你的任意件物品（把物品放在此牌上），或者以每件 2 金币的价格买下此牌上的任意件物品。这些物品不计入此格的牌数。'),
  place('rune_gate_c', '符文门', 'Rune Gate', '在你的下一回合，你可以不进行正常移动，改为传送到任意另一张正面朝上的符文门或符文格。符文门使用一次后消失，置入弃牌堆。'),
  place('shortcut', '捷径', 'Shortcut', `你可以立即移到任意一家商店。${ONCE}`, 2),
  place('six_fates_inn', '六命旅店', 'Six-Fates Inn', '旅店会留在这里直到游戏结束。你可以掷 1 颗骰，结果与酒馆相同；或者花 1 金币从购买牌堆买 1 个水壶。'),
  place('wanted_list', '通缉名单', 'Wanted List', '翻开时，抽 4 张通缉令放在此牌上。每次来访，你可以从此牌上任选 1 张通缉令拿走。4 张通缉令都被拿走后，通缉名单化为碎片，置入弃牌堆。这些通缉令不计入此格的牌数。'),
  place('wishing_well', '许愿井', 'Wishing Well', '你可以支付 1 金币。若这样做，掷 1 颗骰，你每有 1 点命运点数 +1：（1–3）无事发生（4–6）获得 1 点命运（7+）从任意一个商店牌堆免费拿 1 张牌，随后弃掉此牌。'),
  place('wizards_chess', '巫师棋', "Wizards' Chess", `你可以从任意区域召来 1 名角色下一盘巫师棋。把该角色放到这一格，和他来一场灵能战斗，但胜者获得 1 点技巧，而不是通常的奖励。${ONCE}`),
];

// ======================= 军械库（12 张） =======================
const ARMOURY_DECK: CityCardDef[] = [
  object(ARMOURY, 'stiletto', '短剑', 'Stiletto', 2, `${PRICE(1)}${TRINKET}战斗中你的力量 +1。`, { sub: 'weapon', mods: { battle: 1 }, price: 1 }),
  object(ARMOURY, 'bow', '弓', 'Bow', 2, `${PRICE(2)}战斗开始时，你可以掷 1 颗骰，把点数加到你的攻击点数上。每场战斗只能这样做一次。每次使用弓，你要弃掉 1 金币或弃掉这把弓。`, { price: 2 }),
  object(ARMOURY, 'greatsword', '巨剑', 'Greatsword', 2, `${PRICE(3)}战斗中你的力量 +2。`, { sub: 'weapon', mods: { battle: 2 }, price: 3 }),
  object(ARMOURY, 'battle_axe', '战斧', 'Battle Axe', 2, `${PRICE(4)}战斗中你的力量 +3。若你在战斗中击败另一名角色并让他失去生命，他不能用盔甲防止失去这条生命。`, { sub: 'weapon', mods: { battle: 3 }, price: 4 }),
  object(ARMOURY, 'flail', '连枷', 'Flail', 2, `${PRICE(5)}战斗中你可以掷 2 颗骰，以两者之和作为你的攻击掷骰。若掷出对子，你的对手不能把他的攻击掷骰加到攻击点数上。`, { sub: 'weapon', price: 5 }),
  object(ARMOURY, 'full_plate', '全身板甲', 'Full Plate', 2, `${PRICE(6)}战斗中你的力量 +1。若你在战斗中落败，掷 1 颗骰：（1–3）照常输掉这次攻击（4–6）你没有落败，改为平局。`, { sub: 'armour', mods: { battle: 1 }, price: 6 }),
];

// ======================= 魔法商行（16 张） =======================
const EMPORIUM_DECK: CityCardDef[] = [
  magic(EMPORIUM, 'scroll', '卷轴', 'Scroll', 3, `${PRICE(1)}${TRINKET}你可以随时弃掉卷轴，获得 1 个法术（若技巧允许）。`, { price: 1 }),
  magic(EMPORIUM, 'psychic_crystal_c', '灵能水晶', 'Psychic Crystal', 3, `${PRICE(2)}灵能战斗中你的技巧 +1。`, { mods: { psychic: 1 }, price: 2 }),
  magic(EMPORIUM, 'mirror_shield_c', '镜盾', 'Mirror Shield', 3, `${PRICE(3)}若你在灵能战斗中落败并刚刚失去 1 条生命，掷 1 颗骰：掷出 5 或 6，镜盾保护了你，你不失去这条生命，但仍然输掉这场灵能战斗。`, { sub: 'armour', price: 3 }),
  magic(EMPORIUM, 'crystal_sceptre', '水晶权杖', 'Crystal Sceptre', 3, `${PRICE(4)}你攻击另一名角色时，可以选择灵能战斗。被其他角色攻击时不能这样做。`, { price: 4 }),
  magic(EMPORIUM, 'magic_ring', '魔戒', 'Magic Ring', 2, `${PRICE(5)}${TRINKET}你的力量 +1，技巧 +1。`, { mods: { str: 1, craft: 1 }, price: 5 }),
  magic(EMPORIUM, 'spellbook', '法术书', 'Spellbook', 2, `${PRICE(6)}在你的回合开始时，你可以获得 1 个法术（若技巧允许）。`, { price: 6 }),
];

// ======================= 马厩（8 张） =======================
const STABLES_DECK: CityCardDef[] = [
  follower(STABLES, 'riding_horse_c', '坐骑', 'Riding Horse', 2, `${PRICE(2)}你可以掷 2 颗骰，以两者之和作为移动步数。`, { price: 2 }),
  follower(STABLES, 'mule_c', '骡子', 'Mule', 2, `${PRICE(3)}骡子可以为你额外携带 4 件物品。若你失去骡子，必须立即把多出的物品（由你选择）弃在你所在的格子上。`, { mods: { capacity: 4 }, price: 3 }),
  follower(STABLES, 'warhorse_c', '战马', 'Warhorse', 2, `${PRICE(4)}战斗中你可以把技巧值加到力量上。若你在任何战斗或灵能战斗中失去生命，必须弃掉战马。`, { price: 4 }),
  follower(STABLES, 'horse_and_cart_c', '马车', 'Horse and Cart', 2, `${PRICE(5)}马车可以为你额外携带 8 件物品。若你失去马车，必须把多出的物品（由你选择）留在你所在的格子上。`, { mods: { capacity: 8 }, price: 5 }),
];

// ======================= 宠物（12 张，珍兽馆随机抽） =======================
const PET_DECK: CityCardDef[] = [
  follower(PET, 'fang', '獠牙', 'Fang', 1, '每场战斗或灵能战斗中，你可以重掷一次攻击掷骰。獠牙不会被其他角色的特殊能力或法术夺走。'),
  follower(PET, 'fez', '菲兹', 'Fez', 1, '每当你停在指示抽 1 张或更多冒险牌的格子，在遭遇该格之前，你可以把同一区域内 1 张正面朝上的冒险牌移到你的格子。每回合只能这样做一次。'),
  follower(PET, 'glitter', '闪闪', 'Glitter', 1, '无论你的技巧多少，你始终至少有 1 个法术。任何时候若你没有法术，获得 1 个法术。'),
  follower(PET, 'hopper', '跳跳', 'Hopper', 1, '每当你停在有牌或有角色的格子，你可以沿当前移动方向（顺时针或逆时针）再前进到下一格。'),
  follower(PET, 'lucky', '幸运儿', 'Lucky', 1, '在你的回合开始时，你可以恢复 1 点命运。'),
  follower(PET, 'luna', '露娜', 'Luna', 1, '每当你花费 1 点命运重掷骰子时，你可以直接选择骰子的点数，而不用重掷。'),
  follower(PET, 'singe', '焦焦', 'Singe', 1, '你的力量 +1，技巧 +1。若你被龙类敌人击败，必须弃掉焦焦。', { mods: { str: 1, craft: 1 } }),
  follower(PET, 'stinker', '臭臭', 'Stinker', 1, '你可以不攻击敌人，改为把它放到顺时针或逆时针方向的下一格。每回合只能这样做一次。'),
  follower(PET, 'stompy', '踏踏', 'Stompy', 1, '你移动结束后，可以弃掉你所在格上的 1 张冒险牌。'),
  follower(PET, 'terrance', '泰伦斯', 'Terrance', 1, '你可以不掷骰移动，改为只移动 1 格。'),
  follower(PET, 'wart', '疣疣', 'Wart', 1, '你结算完与另一名角色的遭遇后，该角色要掷 1 颗骰：若掷出 1，他变成一只黏糊糊的小蟾蜍 1 回合。'),
  follower(PET, 'whiskers', '胡须', 'Whiskers', 1, '每当你遭遇指示抽 1 张或更多冒险牌的格子，可以额外抽 1 张冒险牌放在该格。'),
];

// ======================= 药水（16 张，药剂店每张 1 金币，随机抽） =======================
const POTION_DECK: CityCardDef[] = [
  magic(POTION, 'dragons_blood', '龙血', "Dragon's Blood", 1, `${TRINKET}你可以随时弃掉这瓶药水。喝下时你要失去 1 条生命，但直到回合结束，你的力量值翻倍。`, { price: 1 }),
  magic(POTION, 'elixir_of_destiny_c', '命运药剂', 'Elixir of Destiny', 1, ELIXIR('命运'), { price: 1 }),
  magic(POTION, 'elixir_of_might_c', '力量药剂', 'Elixir of Might', 1, ELIXIR('力量'), { price: 1 }),
  magic(POTION, 'elixir_of_rage_c', '狂怒药剂', 'Elixir of Rage', 1, ELIXIR3('力量'), { price: 1 }),
  magic(POTION, 'elixir_of_vitality', '活力药剂', 'Elixir of Vitality', 1, ELIXIR('生命').replace('获得 1 点生命', '获得 1 条生命').replace('获得 2 点生命', '获得 2 条生命'), { price: 1 }),
  magic(POTION, 'elixir_of_wisdom_c', '智慧药剂', 'Elixir of Wisdom', 1, ELIXIR('技巧'), { price: 1 }),
  magic(POTION, 'elixir_of_wrath_c', '盛怒药剂', 'Elixir of Wrath', 1, ELIXIR3('技巧'), { price: 1 }),
  magic(POTION, 'flight_potion', '飞行药水', 'Flight Potion', 1, `${TRINKET}你可以不掷骰移动，改为弃掉这瓶药水，移到同一区域内的任意另一格。`, { price: 1 }),
  magic(POTION, 'healing_potion', '治疗药水', 'Healing Potion', 1, `${TRINKET}你可以随时弃掉这瓶药水，恢复 1 条生命，或防止 1 名随从被杀死。`, { price: 1 }),
  magic(POTION, 'invisibility_potion', '隐身药水', 'Invisibility Potion', 1, `${TRINKET}你可以随时弃掉这瓶药水，直到回合结束，你可以回避任何生物或角色。`, { price: 1 }),
  magic(POTION, 'phoenix_potion', '凤凰药水', 'Phoenix Potion', 1, `${TRINKET}当你失去最后 1 条生命时，可以弃掉这瓶药水，立即恢复全部生命。`, { price: 1 }),
  magic(POTION, 'potion_of_strength_c', '力量药水', 'Potion of Strength', 1, `${TRINKET}随时喝下此药水，直到回合结束，你的力量 +2。喝下后弃掉此牌。`, { price: 1 }),
  magic(POTION, 'renewal_potion', '更新药水', 'Renewal Potion', 1, `${TRINKET}你可以随时弃掉这瓶药水，弃掉你任意个法术，然后抽取同样数量的法术。`, { price: 1 }),
  magic(POTION, 'spellbound_potion', '咒缚药水', 'Spellbound Potion', 1, `${TRINKET}你可以随时弃掉这瓶药水，获得 1 个法术（若技巧允许）。`, { price: 1 }),
  magic(POTION, 'unstable_potion', '不稳定药水', 'Unstable Potion', 1, `${TRINKET}你可以随时弃掉这瓶药水并掷 1 颗骰：（1）变成蟾蜍 1 回合（2）失去 1 点力量（3）失去 1 点技巧（4）获得 1 条生命（5）获得 1 点技巧（6）获得 1 点力量。`, { price: 1 }),
  magic(POTION, 'vial_of_poison', '毒药瓶', 'Vial of Poison', 1, `${TRINKET}若你在战斗或灵能战斗中击败一名角色并让他失去生命，可以弃掉这瓶药水，迫使他再失去 1 条生命。`, { price: 1 }),
];

// ======================= 通缉令（18 张，城门每张 1 金币） =======================
const WANTED_DECK: CityCardDef[] = [
  object(WANTED, 'wanted_animal', '通缉：动物', 'Wanted: Animal', 2, WANTED_ENEMY('动物'), { price: 1 }),
  object(WANTED, 'wanted_construct', '通缉：构装体', 'Wanted: Construct', 1, WANTED_ENEMY('构装体'), { price: 1 }),
  object(WANTED, 'wanted_cultist', '通缉：邪教徒', 'Wanted: Cultist', 1, WANTED_ENEMY('邪教徒'), { price: 1 }),
  object(WANTED, 'wanted_dragon', '通缉：龙', 'Wanted: Dragon', 1, WANTED_ENEMY('龙'), { price: 1 }),
  object(WANTED, 'wanted_elemental', '通缉：元素', 'Wanted: Elemental', 1, WANTED_ENEMY('元素'), { price: 1 }),
  object(WANTED, 'wanted_monster', '通缉：怪物', 'Wanted: Monster', 2, WANTED_ENEMY('怪物'), { price: 1 }),
  object(WANTED, 'wanted_spirit', '通缉：灵体', 'Wanted: Spirit', 4, WANTED_ENEMY('灵体'), { price: 1 }),
  object(WANTED, 'wanted_good', '通缉：善良角色', 'Wanted: Good Character', 1, WANTED_CHAR('善良'), { price: 1 }),
  object(WANTED, 'wanted_neutral', '通缉：中立角色', 'Wanted: Neutral Character', 2, WANTED_CHAR('中立'), { price: 1 }),
  object(WANTED, 'wanted_evil', '通缉：邪恶角色', 'Wanted: Evil Character', 3, WANTED_CHAR('邪恶'), { price: 1 }),
];

// ======================= 中立阵营卡（4 张，标记用） =======================
const ALIGNMENT_DECK: CityCardDef[] = [
  c(ALIGNMENT, 'neutral_alignment', 'object', '中立阵营', 'Neutral Alignment', 4,
    '阵营标记卡，不进入任何牌堆。当角色的阵营变为中立、且与他角色卡上印的阵营不同时，把此卡放在角色卡上，表示他当前是中立阵营；阵营再次改变时收回。'),
];

// ======================= 替代结局（3 张） =======================
/** 结局牌不进任何抽牌堆，由开局设置放到谕令王冠上 */
const STAR = '★';

const ENDINGS: CityCardDef[] = [
  c(ENDING, 'end_assassins_guild', 'event', '刺客公会', "Assassins' Guild", 1,
    '（明置专用）' +
    `${STAR}角色在回合开始时若没有任何通缉令，可以从通缉令牌堆顶抽 1 张。` +
    `${STAR}角色领取通缉令的赏金后，该通缉令不弃掉，而是面朝下放在该角色面前。` +
    `${STAR}角色被杀死时，至多可以保留 3 张面朝下的通缉令。` +
    `${STAR}第一个带着 4 张或以上面朝下的通缉令抵达谕令王冠的角色获胜！`),
  c(ENDING, 'end_merchants_guild', 'event', '商人公会', "Merchants' Guild", 1,
    '（明置专用）' +
    `${STAR}角色在回合开始时若身无分文，可以获得 1 金币。` +
    `${STAR}第一个带着 20 金币或以上抵达谕令王冠的角色获胜！`),
  c(ENDING, 'end_thieves_guild', 'event', '盗贼公会', "Thieves' Guild", 1,
    '在谕令王冠上的角色，每个回合都必须为盗贼公会掷 1 颗骰：（1–2）你要从其他每名角色那里各拿走 1 金币（3–4）你要从其他每名角色那里各拿走 1 件物品（5–6）你要从其他每名角色那里各拿走 2 件物品。' +
    '在谕令王冠上的角色可以携带任意件物品。应被拿走金币或物品、却没有东西可拿的角色会被杀死。若其他所有角色都被杀死，你获胜！' +
    '谕令王冠上的角色之间不能互相遭遇，而是改为为盗贼公会掷骰。若剩下的所有角色都在谕令王冠上，游戏结束，物品和金币总数最多的角色获胜。'),
];

export const CITY_CARDS: CardDef[] = [
  ...CITY_DECK, ...ARMOURY_DECK, ...EMPORIUM_DECK, ...STABLES_DECK, ...PET_DECK, ...POTION_DECK, ...WANTED_DECK,
  ...ALIGNMENT_DECK, ...ENDINGS,
];

/** 明置专用的结局（暗置变体开局时移除）；盗贼公会两种变体都能用 */
export const CITY_REVEALED_ONLY: string[] = ['end_assassins_guild', 'end_merchants_guild'];

/** 商店牌的价格表：id → 金币 */
export const CITY_PRICES: Record<string, number> = Object.fromEntries(
  (CITY_CARDS as CityCardDef[]).filter((x) => x.price !== undefined).map((x) => [x.id, x.price as number]),
);

// ======================= 角色（6） =======================
export const CITY_CHARACTERS: CharacterDef[] = [
  {
    id: 'bounty_hunter', pack: 'city', name: '赏金猎人', en: 'Bounty Hunter',
    str: 5, craft: 2, life: 4, fate: 2, align: 'evil', start: 'o4', spells: 0,
    abilities: [
      '每当你在战斗或灵能战斗中击败一名阵营与你当前阵营不同的角色，除通常的奖励外，还可以获得 1 金币。',
      '每当你杀死一个敌人，可以获得 1 金币。',
      '若你在战斗或灵能战斗中打成平局，改为你赢得这次攻击。',
      '你可以从你停留格上的角色那里任选 1 张战利品拿走。',
    ],
  },
  {
    id: 'cat_burglar', pack: 'city', name: '飞贼', en: 'Cat Burglar',
    str: 2, craft: 5, life: 4, fate: 3, align: 'neutral', start: 'o12', spells: 0,
    abilities: [
      '每当你遭遇有 2 张或更多牌的格子，可以按任意顺序遭遇这些牌，而不必按遭遇编号顺序。遭遇编号相同的多个敌人仍照常一起与你战斗或灵能战斗。',
      '每当你拜访允许购买物品的牌或格子，可以改为行窃：从该遭遇可购买的物品中选择 1 件，掷 1 颗骰并加上该物品的价格。若总和小于或等于你的技巧，你免费拿走这张牌；若大于你的技巧，你失去下一回合，并弃掉该物品。',
    ],
  },
  {
    id: 'elementalist', pack: 'city', name: '元素使', en: 'Elementalist',
    str: 1, craft: 1, life: 4, fate: 3, align: 'neutral', start: 'o12', spells: 0,
    abilities: [
      '游戏开始时，以及在你的每个回合中一次，你可以选择让力量或技巧 +4。',
      '你不用战斗或灵能战斗就能自动杀死元素类敌人（被杀死的元素照常作为战利品保留）。',
    ],
  },
  {
    // ⚠ 原卡起点是“任意一个有其他角色的格子”；SpaceDef 需要固定 id，这里先填城市，开局由引擎让玩家改选
    id: 'spy', pack: 'city', name: '间谍', en: 'Spy',
    str: 3, craft: 3, life: 4, fate: 4, align: 'evil', start: 'o12', spells: 0,
    abilities: [
      '你的起点是任意一个有其他角色的格子。',
      '在你的回合中一次，你可以偷看任意一个牌堆顶的牌。',
      '游戏中你随时可以查看其他角色持有的法术牌。',
      '你可以不掷骰移动，改为尾随同一区域内的一名角色，传送到他所在的格子。若这样做，本回合你不能遭遇那名角色。',
    ],
  },
  {
    id: 'tavern_maid', pack: 'city', name: '酒馆女侍', en: 'Tavern Maid',
    str: 3, craft: 3, life: 4, fate: 4, align: 'good', start: 'o18', spells: 0,
    abilities: [
      '你开局拥有 5 张药水牌。',
      '你拜访酒馆时，可以直接选择结果，而不用掷骰。',
      '若你移入有角色的格子，可以在那里结束移动，为他们倒一杯酒；若有 2 名或以上角色，由你决定遭遇顺序。他们各给你 1 金币并掷 1 颗骰：（1）给酒馆女侍 1 件物品（2）再给酒馆女侍 1 金币，并在此表上重掷（3）失去下一回合（4）下回合照常移动，但由酒馆女侍决定移动方向（5）获得 1 条生命（6）获得 1 张药水牌。',
    ],
  },
  {
    id: 'tinkerer', pack: 'city', name: '工匠', en: 'Tinkerer',
    str: 2, craft: 4, life: 4, fate: 3, align: 'good', start: 'o12', spells: 0,
    abilities: [
      '你开局从购买牌堆中任选 3 件物品。',
      '你可以把你的任意件物品改造成自动随从。自动随从的能力和效果照常可用（武器与盔甲的数量限制仍然适用），但它们不再算作物品，也不占携带上限。',
      '你遭遇一个格子并抽完规定张数的牌后，可以弃掉 1 名自动随从，弃掉此格上任意张牌并补抽同样数量的新牌，新牌必须遭遇。',
      '每当你遭遇构装体，可以不攻击它，改为把它收为自动随从；但构装体作为自动随从时，你不能使用它的能力。',
    ],
  },
];
