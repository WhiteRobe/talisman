// 扩展：The Highland（高地，2010，区域版图）。来源：docs/research-expansions.md Part F；版图见 ./highland-board.ts。
//
// 张数核对（与 R4 规则书组件表一致）：
//   高地牌堆 highland：   117 种 / 142 张（事件 12、敌人 50、陌生人 12、随从 12、物品 21、魔法物品 23、地点 12）
//   冒险牌堆 adventure：    7 种 /  12 张（其中 10 张印有高地限定图标 → needsBoard: 'highland'；符文门 2 张没有）
//   法术牌堆 spell：        5 种 /  10 张
//   圣物牌堆 relic：        4 种 /   4 张（击杀鹰王时随机抽 1 张；弃置时移出游戏，不回圣物牌堆）
//   替代结局 ending：       3 张（id 前缀 end_；都是“标准”结局，没有星标条目，明置 / 暗置都能用）
//   角色：                  6 名
// 卡面文字取自 talismanwiki.com 的 R4 卡牌页（高地卡类目），波兰语 wiki（Galakta 译本）交叉核对。
// 藏宝图（Treasure Map）英文页缺失，只有波兰语文字，按其意译回（⚠ 见文档）。
//
// id 约定：
//   - 与已有牌同名同效果的重印牌：原 id 加 '_h'（文字 / 中文名直接取自原牌，避免两处译法不一致）。
//   - 同名但效果不同的牌：加 '_highland'（隐士、洞穴、宝箱、藏宝图）；矮妖陌生人与冰霜之地的矮妖角色同名，用 'leprechaun_stranger'。
//   - 同一张牌同时出现在高地牌堆和冒险牌堆（鹰巢先锋、大鹏、土元素）：高地牌堆用本名 id，冒险牌堆版加 '_adv'；
//     符文门：高地牌堆 'rune_gate_h'，冒险牌堆 'rune_gate_h_adv'。
//   - 炼金师角色与基础版冒险牌“炼金术士”（alchemist）同名，角色 id 用 'alchemist_char'。
// 卡面印有 Trinket 关键字的牌，文字前加【饰品】（不占携带上限，规则书第 11 页）。

import type { CardDef, CardSub, CardType, CharacterDef, DeckId } from './types';
import { BASE_CARDS } from './cards';
import { REAPER_CARDS } from './reaper';
import { DUNGEON_CARDS } from './dungeon';
import { FROSTMARCH_CARDS } from './frostmarch';
import { CITY_CARDS } from './city';

type Opt = Partial<Pick<CardDef, 'sub' | 'enc' | 'str' | 'craft' | 'when' | 'mods' | 'either' | 'needsBoard'>>;

function c(deck: DeckId, id: string, type: CardType, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return { id, pack: 'highland', deck, type, name, en, copies, text, ...opt };
}

const HL: DeckId = 'highland';
const ADV: DeckId = 'adventure';
const SPELL: DeckId = 'spell';
const RELIC: DeckId = 'relic';
const ENDING: DeckId = 'ending';
/** 高地限定图标：没有启用高地版图时，抽到要弃掉重抽 */
const NEEDS: Opt = { needsBoard: 'highland' };

const TRINKET = '【饰品】';
const REMAIN = '它会留在这里，直到被杀死。';
const THEY_REMAIN = '它们会留在这里，直到被杀死。';
const SHE_REMAINS = '她会留在这里，直到被杀死。';
const STAYS = (who: string) => `${who}会留在这里，直到游戏结束。`;
const GEM = (name: string, gold: number) => `${TRINKET}若你拜访城市的炼金术士，可以弃掉${name}，获得 ${gold} 金币。`;
const DRINK = (what: string, gain: string, name: string) =>
  `翻开时，在此牌上放置共 2 点${what}和 2 条生命的标记。每次来访你可以饮用一次，拿走相应的标记，获得 1 ${gain}或 1 条生命。4 个标记都被拿走后，${name}消失，置入弃牌堆。`;

function event(deck: DeckId, id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(deck, id, 'event', name, en, copies, text, { enc: 1, ...opt });
}
function enemy(deck: DeckId, id: string, name: string, en: string, sub: CardSub, copies: number, stat: 'str' | 'craft', val: number, text: string, opt: Opt = {}): CardDef {
  return c(deck, id, 'enemy', name, en, copies, text, { sub, [stat]: val, enc: stat === 'str' ? 2 : 3, ...opt });
}
function stranger(id: string, name: string, en: string, text: string, copies = 1): CardDef {
  return c(HL, id, 'stranger', name, en, copies, text, { enc: 4 });
}
function follower(deck: DeckId, id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(deck, id, 'follower', name, en, copies, text, { enc: 5, ...opt });
}
function object(deck: DeckId, id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(deck, id, 'object', name, en, copies, text, { enc: 5, ...opt });
}
function magic(deck: DeckId, id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(deck, id, 'magic', name, en, copies, text, { enc: 5, ...opt });
}
function place(deck: DeckId, id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(deck, id, 'place', name, en, copies, text, { enc: 6, ...opt });
}
function spell(id: string, name: string, en: string, copies: number, when: string, text: string): CardDef {
  return c(SPELL, id, 'spell', name, en, copies, `${when}。${text}`, { when });
}

/** 重印牌：从已有内容包取名字 / 文字 / 属性，换成高地的 id、牌堆和张数（商店价格去掉） */
const SOURCES: CardDef[] = [...BASE_CARDS, ...REAPER_CARDS, ...DUNGEON_CARDS, ...FROSTMARCH_CARDS, ...CITY_CARDS];
function reprint(srcId: string, deck: DeckId, copies: number, over: Partial<CardDef> = {}, id = `${srcId}_h`): CardDef {
  const src = SOURCES.find((x) => x.id === srcId);
  if (!src) throw new Error(`highland reprint: unknown card ${srcId}`);
  const { price: _price, needsBoard: _nb, ...rest } = src;
  return { ...rest, id, pack: 'highland', deck, copies, ...over };
}

// ======================= 高地牌堆（142 张） =======================
const HIGHLAND_DECK: CardDef[] = [
  // ---- 事件（12） ----
  event(HL, 'ambush', '伏击', 'Ambush', 1, '把本区域内离这一格最近的敌人移到这一格。若有两个或以上敌人距离相同，由你选择移来哪一个。若本区域内没有敌人，改为抽 1 张牌。随后弃掉此牌。'),
  event(HL, 'avalanche', '雪崩', 'Avalanche', 1, '掷 1 颗骰：（1）被埋，失去一回合，随后弃掉此牌（2–6）把雪崩逆时针移动 3 格。雪崩每移到一格，该格上的所有角色失去下一回合，该格上的所有牌都被弃掉。'),
  reprint('blizzard', HL, 1),
  event(HL, 'electrical_storm', '雷暴', 'Electrical Storm', 1, '本区域内所有持有任何盔甲或武器的角色都遭到雷击，失去 1 条生命。随后雷暴隆隆远去，置入弃牌堆。'),
  event(HL, 'eyrie_vanguard', '鹰巢先锋', 'Eyrie Vanguard', 1, '从高地牌堆顶拿 3 张牌，不看也不改变顺序，放到冒险牌堆顶。随后弃掉此牌。'),
  event(HL, 'hidden_chasm', '隐秘裂隙', 'Hidden Chasm', 1, '若你有马车、骡子、坐骑或战马，它们会跌进积雪覆盖的裂隙，被杀死。随后弃掉此牌。'),
  event(HL, 'highland_raiders', '高地劫掠者', 'Highland Raiders', 1, '高地劫掠者袭击了你，掳走你的全部随从。他们立即把这些随从囚禁在山脊道（把随从牌放在那一格）。随后劫掠者溜回老巢，置入弃牌堆。'),
  event(HL, 'rumour_of_riches', '财富传闻', 'Rumour of Riches', 1, '传说大地上某处藏着一大笔财富。掷 1 颗骰，在对应的格子上放 3 金币：（1）废弃矿井（2）山口（3）失落之城（4）绿洲（5）峭壁（6）瀑布。随后传闻散去，置入弃牌堆。'),
  event(HL, 'tumbling_boulder', '滚石', 'Tumbling Boulder', 2, '掷 1 颗骰：（1）被砸中，失去 1 条生命，随后弃掉此牌（2–6）把滚石逆时针移动 6 格。滚石每移到一格，该格上的所有角色失去 1 条生命，该格上的所有牌都被弃掉。'),
  event(HL, 'volcanic_eruption', '火山喷发', 'Volcanic Eruption', 1, '熔岩顺着山坡奔流而下。为本区域内每张正面朝上的冒险牌各掷 1 颗骰：掷出 1、2 或 3，该冒险牌被冲走，置入弃牌堆。随后火山喷发平息，置入弃牌堆。'),
  reprint('ymirs_glow', HL, 1),

  // ---- 敌人：动物（10） ----
  enemy(HL, 'carrion_crows', '腐鸦群', 'Carrion Crows', 'animal', 1, 'str', 1, `若你落败，除失去 1 条生命外，还要弃掉你的全部战利品。${THEY_REMAIN}`),
  enemy(HL, 'crag_crawler', '岩穴爬虫', 'Crag Crawler', 'animal', 1, 'str', 5, `一条巨大的岩穴爬虫盘踞在这一带的洞窟里。${REMAIN}`),
  enemy(HL, 'crag_growler', '岩穴咆哮兽', 'Crag Growler', 'animal', 1, 'str', 2, `一头饥饿的岩穴咆哮兽在这一带安了家。${REMAIN}`),
  enemy(HL, 'hatchling', '雏鸟', 'Hatchling', 'animal', 1, 'str', 1, `一只饥饿的雏鸟从高高的栖枝上俯瞰大地。${REMAIN}`),
  enemy(HL, 'mountain_goat', '山羊', 'Mountain Goat', 'animal', 2, 'str', 2, `一头威风凛凛的山羊固执地赖在这一带不走。${REMAIN}`),
  enemy(HL, 'mountain_lion', '山狮', 'Mountain Lion', 'animal', 1, 'str', 3, `一头山狮正在这一带潜行，伺机猎杀一切。${REMAIN}`),
  enemy(HL, 'roc', '大鹏', 'Roc', 'animal', 1, 'str', 5, `${REMAIN}若你落败，除失去 1 条生命外，大鹏还会把你丢到山口。`),
  enemy(HL, 'thundercrest', '雷冠兽', 'Thundercrest', 'animal', 1, 'str', 4, `这头高贵的生灵会捍卫它在这一带筑起的巢。${REMAIN}`),
  enemy(HL, 'tuskgore', '獠牙兽', 'Tuskgore', 'animal', 1, 'str', 3, `若你落败，除失去 1 条生命外，还要掷 1 颗骰，逆时针移动等量的格数。${REMAIN}`),
  // ---- 敌人：龙（5） ----
  enemy(HL, 'amphiptere', '翼蛇', 'Amphiptere', 'dragon', 1, 'str', 4, `在你与翼蛇战斗之前，它先喷吐一次：若你持有任何盔甲，失去 1 条生命。${REMAIN}`),
  enemy(HL, 'cloud_dragon', '云龙', 'Cloud Dragon', 'dragon', 1, 'str', 8, `一头巨大的云龙正在这一带肆虐。${REMAIN}`),
  reprint('frost_drake', HL, 1),
  enemy(HL, 'mountain_dragon', '山岳巨龙', 'Mountain Dragon', 'dragon', 1, 'str', 8, `在你与这条龙战斗之前，它先喷吐一次：掷 1 颗骰，若点数大于或等于你的技巧，失去 1 条生命。${REMAIN}`),
  enemy(HL, 'wyvern', '双足飞龙', 'Wyvern', 'dragon', 1, 'str', 5, `这头邪恶的生物在这里筑了巢穴。${REMAIN}`),
  // ---- 敌人：怪物（14） ----
  enemy(HL, 'eyrie_outrider', '鹰巢游骑', 'Eyrie Outrider', 'monster', 2, 'str', 3, `一名目光锐利的鹰巢游骑在这一带的云间翱翔。${REMAIN}`),
  reprint('frost_giant', HL, 1),
  enemy(HL, 'harpy', '鹰身女妖', 'Harpy', 'monster', 2, 'craft', 4, `${REMAIN}若你落败，除失去 1 条生命外，鹰身女妖还会把你丢到峭壁。`),
  reprint('hippogriff', HL, 1),
  enemy(HL, 'kobold', '狗头人', 'Kobold', 'monster', 2, 'str', 1, `一个卑劣的狗头人在这一带游荡。${REMAIN}`),
  enemy(HL, 'manticore', '蝎尾狮', 'Manticore', 'monster', 1, 'str', 4, `这头凶猛的蝎尾狮会捕食它在这一带发现的任何入侵者。${REMAIN}`),
  enemy(HL, 'rock_mauler', '碎岩兽', 'Rock Mauler', 'monster', 1, 'str', 6, `一头碎岩兽正在这一带横冲直撞，所过之处一片狼藉。${REMAIN}`),
  enemy(HL, 'skyfall_sentry', '天坠哨兵', 'Skyfall Sentry', 'monster', 1, 'str', 3, `在你与天坠哨兵战斗之前，要先掷 1 颗骰：若点数小于你的技巧，你躲开了它投下的巨石；若大于或等于你的技巧，失去 1 条生命。${REMAIN}`),
  reprint('snow_goblin', HL, 1),
  enemy(HL, 'wind_rider', '御风骑手', 'Wind Rider', 'monster', 2, 'str', 2, `一名冷酷的御风骑手从高空监视着这一带。${REMAIN}`),
  // ---- 敌人：灵体（15） ----
  reprint('chill_wraith', HL, 1),
  enemy(HL, 'falconer', '驯鹰人', 'Falconer', 'spirit', 2, 'craft', 3, `你不能回避驯鹰人。${SHE_REMAINS}`),
  // 力量 / 技巧都是 6；两种来源的遭遇编号都写 1（⚠ 与普通敌人的 2 / 3 不同，按原卡）
  c(HL, 'felclaw', 'enemy', '魔爪', 'Felclaw', 1, `若你的技巧低于你的力量，必须与它灵能战斗；否则必须与它战斗。${REMAIN}`, { enc: 1, sub: 'spirit', str: 6, craft: 6, either: true }),
  enemy(HL, 'night_gaunt', '夜魇', 'Night Gaunt', 'spirit', 1, 'craft', 6, `夜魇让踏入这一带的生灵充满彻骨的恐惧。${REMAIN}`),
  enemy(HL, 'phantasm', '幻魔', 'Phantasm', 'spirit', 1, 'craft', 1, `一个可怕的幻魔在此作祟。${REMAIN}`),
  enemy(HL, 'revenant', '亡魂', 'Revenant', 'spirit', 1, 'craft', 1, `一个阴森的亡魂注定要徘徊在这片受诅咒的地方。${REMAIN}`),
  // 原文没有“翻开时”：每次遭遇时判定；在高地里顺时针 = 顺箭头
  reprint('shiver_nymph', HL, 1, {
    text: '一个淘气的寒颤仙子在这一带嬉戏。若你的技巧高于 2，寒颤仙子不会与你战斗，而是顺时针逃走 1 格；否则它会留在这里，直到被杀死。',
  }),
  enemy(HL, 'sky_seeker', '天空搜寻者', 'Sky Seeker', 'spirit', 2, 'craft', 2, `一名警觉的天空搜寻者骑着有翼坐骑在这一带巡逻。${REMAIN}`),
  enemy(HL, 'stormwing', '风暴之翼', 'Stormwing', 'spirit', 1, 'craft', 4, `一只可怕的风暴之翼在这一带上空翱翔，随时准备出击。${REMAIN}`),
  enemy(HL, 'talon_mage', '利爪法师', 'Talon Mage', 'spirit', 2, 'craft', 3, `一名强大的利爪法师掌控着这一带。${REMAIN}`),
  enemy(HL, 'windlasher', '鞭风者', 'Windlasher', 'spirit', 1, 'craft', 4, `不能对鞭风者施放法术。${REMAIN}`),
  enemy(HL, 'winged_stalker', '有翼潜猎者', 'Winged Stalker', 'spirit', 1, 'craft', 5, `一只有翼潜猎者正在这一带悄无声息地搜寻猎物。${REMAIN}`),
  // ---- 敌人：邪教徒（2） ----
  reprint('cryomancer', HL, 1),
  reprint('storm_caller', HL, 1),
  // ---- 敌人：元素（4） ----
  enemy(HL, 'earth_elemental', '土元素', 'Earth Elemental', 'elemental', 1, 'craft', 5, `${REMAIN}若你落败，除失去 1 条生命外，你还会被拖回高地入口。`),
  // 冰霜之地版按灵体录入；高地卡类目里是元素（⚠ 见文档）
  reprint('ice_elemental', HL, 1, { sub: 'elemental' }),
  enemy(HL, 'lightning_elemental', '闪电元素', 'Lightning Elemental', 'elemental', 1, 'craft', 8, `这个可怕的存在以狂暴的能量主宰着天际。${REMAIN}`),
  enemy(HL, 'stormcrow', '风暴鸦', 'Stormcrow', 'elemental', 1, 'craft', 3, `这只不祥的生物在这一带召来了一场风暴。${REMAIN}`),

  // ---- 陌生人（12） ----
  stranger('astrologer', '占星师', 'Astrologer', `${STAYS('占星师')}抽 3 张冒险牌，把其中 1 张面朝下放在你面前，弃掉其余的牌。你可以在任意角色的回合开始时，把你面前这张冒险牌放回其牌堆顶。`),
  stranger('cauldron_crone', '坩埚老妪', 'Cauldron Crone', `${STAYS('坩埚老妪')}掷 1 颗骰：（1）变成蟾蜍 3 回合（2）失去 2 条生命（3）失去 1 条生命（4）恢复 1 条生命（5）恢复 2 条生命（6）将生命恢复至你的生命值。`),
  stranger('cyclops', '独眼巨人', 'Cyclops', '掷 1 颗骰，看看独眼巨人对你作何反应：（1–2）它随机杀死你的 1 名随从（3–4）它随机弃掉你的 1 件物品（5–6）它不理睬你，慢吞吞地走开，置入弃牌堆。'),
  stranger('guru', '上师', 'Guru', '上师赐予你 1 个法术（若技巧允许）：翻看法术弃牌堆，从中任选 1 张拿走。然后把法术牌堆与法术弃牌堆混在一起洗匀。上师赐予法术后便消失，置入弃牌堆。'),
  stranger('hermit_highland', '隐士', 'Hermit', '掷 1 颗骰，把隐士放到对应的格子：（1）诅咒林地（2）废弃矿井（3）山口（4）冰川（5）峭壁（6）瀑布。他会给第一个在那里拜访他的角色 1 张护符（若还有），随后消失，置入弃牌堆。'),
  stranger('leprechaun_stranger', '矮妖', 'Leprechaun', `${STAYS('矮妖')}掷 1 颗骰：（1）变成蟾蜍 3 回合（2）失去全部金币（3）失去 1 金币（4）获得 1 金币（5）获得 2 金币（6）掷 1 颗骰，获得等量的金币。`),
  stranger('luck_fairy', '幸运仙子', 'Luck Fairy', `${STAYS('幸运仙子')}掷 1 颗骰：（1）变成蟾蜍 3 回合（2）失去全部命运（3）失去 1 点命运（4）恢复 1 点命运（5）恢复 2 点命运（6）将命运恢复至你的命运值。`),
  stranger('prospector', '探矿者', 'Prospector', '你可以把宝石卖给探矿者：弃掉磁石、蛋白石、绿宝石、红宝石或钻石，如同你在城市一样获得牌上标明的金币。一旦有角色向他卖出宝石，探矿者便离开，置入弃牌堆。', 2),
  stranger('sage_owl', '智慧猫头鹰', 'Sage Owl', `${STAYS('智慧猫头鹰')}在你的下一回合移动时，你可以移动不超过掷骰点数的任意格数，而不必走满点数。`),
  stranger('spellweaver', '织法者', 'Spellweaver', `${STAYS('织法者')}抽 3 张法术，若技巧允许，保留其中 1 张，弃掉其余的法术。`),
  stranger('tracker', '追踪者', 'Tracker', `${STAYS('追踪者')}在你的下一回合，你可以不进行正常移动，改为移到本区域内任意一张正面朝上的敌人那里。`),

  // ---- 随从（12） ----
  follower(HL, 'beastmaster', '驯兽师', 'Beastmaster', 1, '你可以驯服 1 只你遭遇的动物，而不攻击它。在你的下一场战斗中，该动物把它的力量加到你的力量上，随后与此牌一起离去，置入弃牌堆。'),
  follower(HL, 'clansman', '族人', 'Clansman', 1, '战斗中你的力量 +2。灵能战斗中你的攻击点数 -2。', { mods: { battle: 2, psychic: -2 } }),
  follower(HL, 'friendly_giant', '友善巨人', 'Friendly Giant', 1, '巨人可以以力量 6 或技巧 3 代替你作战。若巨人获胜，生物被杀死，或对方角色失去 1 条生命，然后你必须把巨人抛弃在你所在的格子上。若巨人落败或打成平局，他被杀死，你的回合立即结束。被杀死的敌人可以作为战利品保留。'),
  follower(HL, 'horned_owl', '角鸮', 'Horned Owl', 1, '你的技巧 +1。若你被要求失去 1 个或更多回合，可以弃掉角鸮来取消此效果。', { mods: { craft: 1 } }),
  follower(HL, 'magpie', '喜鹊', 'Magpie', 1, '每当你遭遇一个格子，该格上的物品的遭遇编号视为 1，而不是 5。'),
  reprint('miner', HL, 1),
  follower(HL, 'trailblazer', '开路者', 'Trailblazer', 2, '你在高地移动时，可以掷 2 颗骰，从中选择一个点数作为移动步数。'),
  follower(HL, 'treasure_hunter', '寻宝人', 'Treasure Hunter', 1, '若你移入的格子上有 1 件或更多物品，可以在那里结束移动，而不必走满掷骰点数。若你在战斗或灵能战斗中落败，寻宝人离去，置入弃牌堆。'),
  follower(HL, 'vagabond', '流浪汉', 'Vagabond', 1, '你必须收流浪汉为随从。每当你移动时掷出 1，你的回合立即结束。你可以付给他 2 金币，弃掉流浪汉。'),
  follower(HL, 'wayfarer', '旅人', 'Wayfarer', 1, '你在峭壁可以不掷骰，除非你想掷。若你选择掷骰，可以把点数至多加 2。'),
  follower(HL, 'wildlander', '荒野行者', 'Wildlander', 1, '你可以不掷骰移动，改为遭遇你所在的格子，如同你刚刚停在这里（遭遇该格，或该格上的一名角色）。随后荒野行者离去，置入弃牌堆。'),

  // ---- 物品（21） ----
  object(HL, 'diamond', '钻石', 'Diamond', 2, GEM('钻石', 4)),
  object(HL, 'emerald', '绿宝石', 'Emerald', 4, GEM('绿宝石', 2)),
  // 算作 2 件物品：自身占 1 格，再用 capacity -1 表示多占的那一格
  object(HL, 'lodestone', '磁石', 'Lodestone', 2, '你必须拿走磁石。它在携带上限中算作 2 件物品。若你拜访城市的炼金术士，可以弃掉磁石，获得 1 金币。', { mods: { capacity: -1 } }),
  reprint('lucky_charm', HL, 2),
  object(HL, 'opal', '蛋白石', 'Opal', 5, GEM('蛋白石', 1)),
  object(HL, 'ruby', '红宝石', 'Ruby', 3, GEM('红宝石', 3)),
  // 英文页没有遭遇编号，物品按 5
  object(HL, 'treasure_chest_highland', '宝箱', 'Treasure Chest', 1, '你可以在自己的回合弃掉宝箱，掷 1 颗骰，获得等量的金币。若你持有藏宝图，可以再掷 1 颗骰，获得等量的金币。'),
  // ⚠ 英文卡页缺失，按波兰语 wiki（Mapa skarbów）文字意译；“一袋金币”= 波兰语 “karta mieszka złota”
  object(HL, 'treasure_map_highland', '藏宝图', 'Treasure Map', 1, '每当你兑换任意一张“一袋金币”牌时，额外获得 1 金币。你可以在峭壁弃掉藏宝图，获得 2 金币。'),
  object(HL, 'walking_stick', '手杖', 'Walking Stick', 1, '你掷完移动骰后，可以把点数 +1。'),

  // ---- 魔法物品（23） ----
  magic(HL, 'crystal_shard', '水晶碎片', 'Crystal Shard', 1, `${TRINKET}你的技巧 +1。`, { mods: { craft: 1 } }),
  magic(HL, 'dawnstone', '晨曦石', 'Dawnstone', 1, `${TRINKET}在此牌上放 2 条生命。每当你要失去 1 条生命时，可以改为从晨曦石上弃掉 1 条生命。两条生命都被弃掉后，晨曦石碎裂，置入弃牌堆。`),
  reprint('dragons_blood', HL, 1),
  magic(HL, 'dragons_eye', '龙之眼', "Dragon's Eye", 1, `${TRINKET}你可以奴役 1 条你遭遇的龙类敌人，而不攻击它。在你的下一场战斗中，这条龙把它的力量加到你的力量上，随后与此牌一起飞走，置入弃牌堆。`),
  magic(HL, 'dragons_teeth', '龙牙', "Dragon's Teeth", 1, `${TRINKET}在你即将战斗时，可以弃掉龙牙，掷 1 颗骰，把点数加到你的攻击点数上。`),
  magic(HL, 'eagle_talon', '鹰爪', 'Eagle Talon', 1, `${TRINKET}你的力量 +1。`, { mods: { str: 1 } }),
  reprint('flight_potion', HL, 1),
  reprint('healing_potion', HL, 2),
  magic(HL, 'horns_of_power', '力量之角', 'Horns of Power', 1, '你的力量 +1，技巧 +1。', { mods: { str: 1, craft: 1 } }),
  magic(HL, 'ice_sceptre', '寒冰权杖', 'Ice Sceptre', 1, `${TRINKET}若你在战斗或灵能战斗中击败一名角色并选择让他失去 1 条生命，该角色还要失去下一回合。`),
  reprint('invisibility_potion', HL, 1),
  magic(HL, 'lightning_hammer', '雷霆战锤', 'Lightning Hammer', 1, '战斗中你的力量 +1。每当你同时与一个以上的敌人战斗，可以改为力量 +3。', { sub: 'weapon', mods: { battle: 1 } }),
  magic(HL, 'luckstone', '幸运石', 'Luckstone', 1, `${TRINKET}在此牌上放 2 点命运。每当你要花费 1 点命运时，可以改为从幸运石上弃掉 1 点命运。两点命运都被弃掉后，幸运石碎裂，置入弃牌堆。`),
  magic(HL, 'magic_helmet', '魔法头盔', 'Magic Helmet', 1, '若你在战斗中落败并刚刚失去 1 条生命，掷 1 颗骰：掷出 5 或 6，头盔保护了你，你不失去这条生命，但仍然输掉这场战斗。', { sub: 'armour' }),
  magic(HL, 'magic_mace', '魔法钉锤', 'Magic Mace', 1, '战斗中你的力量 +2。', { sub: 'weapon', mods: { battle: 2 } }),
  magic(HL, 'magic_shield', '魔法盾', 'Magic Shield', 1, '若你在战斗中落败并刚刚失去 1 条生命，掷 1 颗骰：掷出 4、5 或 6，盾牌保护了你，你不失去这条生命，但仍然输掉这场战斗。', { sub: 'armour' }),
  reprint('renewal_potion', HL, 1),
  magic(HL, 'ring_of_protection', '守护之戒', 'Ring of Protection', 1, `${TRINKET}若你在战斗或灵能战斗中落败，可以弃掉此戒指，代替失去 1 条生命。`),
  reprint('spellbound_potion', HL, 1),
  magic(HL, 'spellstone', '法术石', 'Spellstone', 1, `${TRINKET}法术石载有 2 个法术（从法术牌堆抽 2 张，查看后放在此牌上）。它会在你希望时施放这些法术（视为由你施放）。最后一个法术施放后，法术石碎裂，置入弃牌堆。`),
  magic(HL, 'spellsword', '法术剑', 'Spellsword', 1, '灵能战斗中你的技巧 +1。若你在灵能战斗中使用法术剑击败敌人或另一名角色，并让他失去 1 条生命，你获得 1 个法术（若技巧允许）。', { sub: 'weapon', mods: { psychic: 1 } }),
  // 城市版（取自 5 版）写的是“变成蟾蜍 1 回合”，高地 R4 卡页是 3 回合
  reprint('unstable_potion', HL, 1, {
    text: `${TRINKET}你可以随时弃掉这瓶药水并掷 1 颗骰：（1）变成蟾蜍 3 回合（2）失去 1 点力量（3）失去 1 点技巧（4）获得 1 条生命（5）获得 1 点技巧（6）获得 1 点力量。`,
  }),

  // ---- 地点（12） ----
  place(HL, 'cave_highland', '洞穴', 'Cave', 1, '掷 1 颗骰，看看你在里面发现了什么：（1）塌方，失去 1 条生命，随后弃掉此牌（2）遭到力量 6 的洞穴巨魔攻击（3）失去下一回合（4）获得 1 金币（5）获得 2 金币（6）获得 3 金币。'),
  place(HL, 'eagles_nest', '鹰巢', "Eagle's Nest", 1, '把此牌放到山口。第一个来访的角色可以爬上鹰巢，拿走老鹰留下的护符。护符被拿走后，弃掉鹰巢。'),
  place(HL, 'gong_of_war', '战锣', 'Gong of War', 1, '你可以从任意区域召来 1 名角色与你战斗。把该角色放到这一格，如同你遭遇了他一样攻击他（战斗，或在允许时灵能战斗）。战锣使用一次后碎裂，置入弃牌堆。'),
  place(HL, 'icy_path', '冰封小径', 'Icy Path', 1, `${STAYS('冰封小径')}掷 1 颗骰：（1）失去下一回合（2–3）逆时针移动 3 格（4–5）顺时针移动 3 格（6）立即再行动一个回合。`),
  place(HL, 'narrow_path', '狭窄小径', 'Narrow Path', 1, `${STAYS('狭窄小径')}为你自己掷 1 颗骰，并为你的每名随从各掷 1 颗骰。若为你自己掷出 1 或 2，失去 1 条生命；若为某名随从掷出 1 或 2，该随从被杀死。`),
  place(HL, 'pool_of_fortitude', '坚毅之池', 'Pool of Fortitude', 1, DRINK('力量', '点力量', '坚毅之池')),
  place(HL, 'rock_face', '岩壁', 'Rock Face', 1, `${STAYS('岩壁')}掷 2 颗骰：若点数小于你的力量与技巧之和，你成功攀上岩壁；若大于或等于该和，你要失去 1 条生命或弃掉 1 名随从。`),
  reprint('rune_gate', HL, 2),
  place(HL, 'sky_haven', '云端憩所', 'Sky Haven', 1, `${STAYS('云端憩所')}你可以每支付 1 金币恢复 1 条生命或 1 点命运，至多恢复至你的生命值和命运值。`),
  place(HL, 'stream_of_knowledge', '知识之泉', 'Stream of Knowledge', 1, DRINK('技巧', '点技巧', '知识之泉')),
  place(HL, 'well_of_life', '生命之井', 'Well of Life', 1, DRINK('命运', '点命运', '生命之井')),
];

// ======================= 冒险牌（12 张） =======================
const ADVENTURE_DECK: CardDef[] = [
  event(ADV, 'eyrie_vanguard_adv', '鹰巢先锋', 'Eyrie Vanguard', 2, '从高地牌堆顶拿 3 张牌，不看也不改变顺序，放到冒险牌堆顶。随后弃掉此牌。', NEEDS),
  event(ADV, 'landslide', '山崩', 'Landslide', 2, '把你的角色移到高地入口，或任意一张正面朝上的山路。随后山崩滚落，置入弃牌堆。', NEEDS),
  event(ADV, 'magic_gateway', '魔法门户', 'Magic Gateway', 1, '你偶然撞见一道魔法传送门。掷 2 颗骰：若点数小于或等于你的技巧，你可以避开传送门；若高于你的技巧，你被传送到失落之城。随后魔法门户消失，置入弃牌堆。', NEEDS),
  enemy(ADV, 'earth_elemental_adv', '土元素', 'Earth Elemental', 'elemental', 1, 'craft', 5, `${REMAIN}若你落败，除失去 1 条生命外，你还会被拖回高地入口。`, NEEDS),
  enemy(ADV, 'roc_adv', '大鹏', 'Roc', 'animal', 2, 'str', 5, `${REMAIN}若你落败，除失去 1 条生命外，大鹏还会把你丢到山口。`, NEEDS),
  place(ADV, 'mountain_trail', '山路', 'Mountain Trail', 2, `${STAYS('山路')}在你的下一回合，你可以不进行正常移动，改为移到高地入口。`, NEEDS),
  // 符文门没有高地限定图标，不启用高地版图也照常使用
  reprint('rune_gate', ADV, 2, {}, 'rune_gate_h_adv'),
];

// ======================= 法术（10 张） =======================
const SPELL_DECK: CardDef[] = [
  spell('eyes_of_the_hawk', '鹰眼术', 'Eyes of the Hawk', 2, '在你掷完移动骰后对自己施放', '你可以移动不超过掷骰点数的任意格数，而不必走满点数。'),
  spell('lightning_bolt', '闪电术', 'Lightning Bolt', 2, '随时对任意角色施放', '该角色被击晕：本回合内他什么都不能做，只能用反制术抵消此法术。'),
  spell('mind_steal', '窃心术', 'Mind Steal', 2, '随时对另一名角色施放', '查看该角色的法术，任选 1 个拿走。'),
  spell('simulacrum', '幻身术', 'Simulacrum', 2, '在你即将战斗或灵能战斗时对自己施放', '照常结算这次攻击，但若你的攻击点数低于对手，你不算落败，此次攻击改为平局。'),
  spell('soul_shatter', '碎魂术', 'Soul Shatter', 2, '在你即将与某名角色或某个生物灵能战斗时，对其施放', '若目标是角色，他失去 2 条生命；若目标是生物，它被杀死。被杀死的敌人可以作为战利品保留。'),
];

// ======================= 圣物（4 张，击杀鹰王时随机抽 1 张） =======================
const RELIC_DECK: CardDef[] = [
  follower(RELIC, 'dreadwing', '恐翼', 'Dreadwing', 1, '你可以掷 2 颗骰，以两者之和作为移动步数。若你移动时两颗骰点数相同，可以改为传送到同一区域内的任意一格。'),
  magic(RELIC, 'rage_talon', '狂怒之爪', 'Rage Talon', 1, '战斗中你的力量 +2。若你击败另一名角色并迫使他失去 1 条生命，他不能用盔甲防止失去这条生命。', { sub: 'weapon', mods: { battle: 2 } }),
  // 卡页子类型标的是 Weapon（⚠ 见文档）
  magic(RELIC, 'windlord_amulet', '风王护符', 'Windlord Amulet', 1, '灵能战斗中你的技巧 +2。若你击败另一名角色并迫使他失去 1 条生命，他不能用盔甲防止失去这条生命。', { sub: 'weapon', mods: { psychic: 2 } }),
  magic(RELIC, 'arnkell', '阿恩凯尔', 'Arnkell', 1, '你可以不进行正常移动，改为弃掉阿恩凯尔，传送到同一区域内的任意一格。移动之前，你必须抛弃所有随从。'),
];

// ======================= 替代结局（3 张） =======================
const ENDINGS: CardDef[] = [
  c(ENDING, 'end_eagle_king', 'event', '鹰王', 'Eagle King', 1,
    '鹰王：力量 12、技巧 12、生命 4。' +
    '在谕令王冠上的角色要选择用力量还是技巧攻击鹰王。每击败鹰王一次，就移除鹰王的 1 条生命，并立即再次攻击他。若角色打成平局或落败，他的回合结束，并立即移到峭壁。' +
    '移除鹰王最后 1 条生命的角色获胜！' +
    '若谕令王冠上没有角色，鹰王恢复全部生命。',
    { str: 12, craft: 12 }),
  c(ENDING, 'end_battle_royale', 'event', '大混战', 'Battle Royale', 1,
    '除第一个进入谕令王冠的角色外，所有没有护符的角色都输掉游戏。所有持有护符的角色立即被放到谕令王冠上。' +
    '第一个进入谕令王冠的角色要选择一名角色攻击。攻击的胜者必须让败者失去 1 条生命，不能改为拿走物品或金币。随后胜者再选择任意另一名角色攻击（不能选择刚才的败者，除非他是唯一剩下的其他角色）。若攻击打成平局，同样的两名角色再战一次。' +
    '角色就这样不断互相攻击，直到只剩下一名角色。最后剩下的角色获胜！' +
    '角色发起攻击时，可以选择战斗或灵能战斗；被另一名角色攻击时不能选择。'),
  c(ENDING, 'end_hand_of_doom', 'event', '末日之手', 'Hand of Doom', 1,
    '在谕令王冠上的角色，每个回合都必须为末日之手掷 1 颗骰：（1）所有角色都被杀死——所有玩家都输掉游戏（2–3）失去 1 条生命（4–5）选择一名角色，该角色被杀死；若其他所有角色都被杀死，你获胜！（6）其他所有角色都被杀死——你获胜！' +
    '谕令王冠上的角色之间不能互相遭遇，而是改为为末日之手掷骰。'),
];

export const HIGHLAND_CARDS: CardDef[] = [...HIGHLAND_DECK, ...ADVENTURE_DECK, ...SPELL_DECK, ...RELIC_DECK, ...ENDINGS];

/** 明置专用的结局：高地的三张都没有星标条目，明置 / 暗置变体都能用 */
export const HIGHLAND_REVEALED_ONLY: string[] = [];

/** 圣物 id（弃置时移出游戏，不回圣物牌堆，也不进弃牌堆） */
export const HIGHLAND_RELICS: string[] = RELIC_DECK.map((x) => x.id);

/** 宝石：拜访城市的炼金术士（或探矿者）时可弃掉换金币。id → 金币 */
export const HIGHLAND_GEMS: Record<string, number> = { lodestone: 1, opal: 1, emerald: 2, ruby: 3, diamond: 4 };

/** 【饰品】牌（不占携带上限） */
export const HIGHLAND_TRINKETS: string[] = HIGHLAND_CARDS.filter((x) => x.text.startsWith(TRINKET)).map((x) => x.id);

// ======================= 角色（6） =======================
export const HIGHLAND_CHARACTERS: CharacterDef[] = [
  {
    id: 'alchemist_char', pack: 'highland', name: '炼金师', en: 'Alchemist',
    str: 2, craft: 4, life: 4, fate: 3, align: 'neutral', start: 'o12', spells: 0, gold: 5,
    abilities: [
      '你开局拥有 5 金币。',
      '在你的回合中，你可以把你的任意件物品炼成金币：弃掉所选物品，每件物品获得 1 金币，每件魔法物品获得 3 金币。',
      '在你的回合中，你可以把你的任意金币炼成药剂：每弃掉 1 金币，可以恢复 1 点命运、恢复 1 条生命，或获得 1 个法术（若技巧允许）。同一回合中你可以既把物品炼成金币，又把金币炼成药剂。',
    ],
  },
  {
    id: 'highlander', pack: 'highland', name: '高地人', en: 'Highlander',
    str: 4, craft: 2, life: 4, fate: 2, align: 'neutral', start: 'o8', spells: 0,
    abilities: [
      '你在峭壁或深渊可以不掷骰，除非你想掷。若你选择掷骰，必须接受结果。',
      '每当你停在丘陵，可以抽 2 张冒险牌而不是 1 张，但两张都必须遭遇。若你停在丘陵时那里已有 1 张牌，你可以再抽 1 张，但两张都必须遭遇。',
      '每当你即将战斗，可以冲锋，使攻击点数 +2。若你冲锋，要失去下一回合来恢复神志。',
    ],
  },
  {
    id: 'rogue', pack: 'highland', name: '无赖', en: 'Rogue',
    str: 3, craft: 3, life: 4, fate: 4, align: 'neutral', start: 'o18', spells: 0,
    abilities: [
      '每当你同时与一个以上的敌人战斗，可以掷 1 颗骰，把点数加到你的攻击点数上。',
      '每当你在战斗或灵能战斗中击败一名角色并选择拿走 1 金币，可以改为拿走他的全部金币。',
      '每当你拜访酒馆、神秘人或女魔法师，可以掷 2 颗骰，从中选择一个结果使用。',
    ],
  },
  {
    id: 'sprite', pack: 'highland', name: '小仙子', en: 'Sprite',
    str: 1, craft: 5, life: 4, fate: 1, align: 'good', start: 'o22', spells: 2,
    abilities: [
      '你开局拥有 2 个法术。',
      '游戏中你始终至少有 2 个法术（每当施放法术使你的法术少于 2 个，立即再抽 1 个法术补上）。',
      '你在树林和森林中可以回避生物和角色。',
    ],
  },
  {
    id: 'valkyrie', pack: 'highland', name: '女武神', en: 'Valkyrie',
    str: 3, craft: 4, life: 4, fate: 3, align: 'good', start: 'o20', spells: 0,
    abilities: [
      '战斗中你可以使攻击点数 +1。',
      '你可以像邪恶阵营一样拜访墓地。',
      '每当一名随从被杀死，你可以让它复活并继续作为你的随从，而不是把它置入弃牌堆。每名随从每回合只能复活一次。',
    ],
  },
  {
    id: 'vampiress', pack: 'highland', name: '女吸血鬼', en: 'Vampiress',
    str: 3, craft: 3, life: 5, fate: 3, align: 'evil', start: 'o2', spells: 0,
    abilities: [
      '你攻击另一名角色时，可以选择灵能战斗。被其他角色攻击时不能这样做。',
      '每当你拜访墓地，可以将生命恢复至你的生命值。',
      '你可以从你停留格上的角色那里任选 1 名随从拿走。',
      '在你的回合中，你可以吸取你任意名随从的生命力：弃掉所选随从，每名恢复 1 条生命。',
    ],
  },
];
