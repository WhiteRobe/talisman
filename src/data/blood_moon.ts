// 扩展：The Blood Moon（血月，2012，小盒，无版图）。来源：docs/research-expansions.md Part I。
//
// 张数核对（与 R4 规则单组件表、Galakta 波兰语逐张清单、FFG 论坛卡牌清单一致）：
//   冒险牌堆 adventure：  97 种 / 111 张（事件 18（其中月相事件 16）、敌人 36、陌生人 12、物品 9、魔法物品 12、随从 12、地点 12）
//   法术牌堆 spell：       9 种 /  10 张
//   时间牌 time：          1 张（双面：白天 / 夜晚）
//   狼化牌 lycanthrope：   6 张（同一种“狼化者”）+ 狼人规则卡 1 张（同放在 'lycanthrope'，见下）
//   替代结局 ending：      3 张（id 前缀 end_）
//   角色：                 3 名
// 卡面文字取自 talismanwiki.com 的 R4 卡牌页（血月卡类目），波兰语 wiki（Galakta 译本《Wilkołak》）交叉核对。
// talismanwiki 存档缺 Restless Dead、Wall of Fire、Fortune Teller 三页：Restless Dead 按波兰语页回译；
// Wall of Fire、Fortune Teller 按 talismanwiki 页面的搜索摘要并与波兰语页核对（⚠ 见文档）。
// talismanwiki 的张数含其他扩展的同名牌（如 Cauldron Crone 2 = 高地 1 + 血月 1），这里只记血月的张数。
//
// 白天 / 夜晚文字约定：先写普通文字，再按卡面顺序写“☼白天：…”和 / 或“☾夜晚：…”（常量 DAY / NIGHT），各自成句。
//   前缀本身就是条件（“若现在是白天 / 夜晚”），后面的句子不再重复“若是白天”。
// 月相事件（Lunar Event）文字前加【月相事件】；翻开时把时间牌翻到哪一面见 BLOOD_MOON_FLIP_TO。
// “在狼人表上掷 1 颗骰”= 按狼人规则卡的表结算（WEREWOLF_CHART）。
//
// id 约定：
//   - 与已有牌同名同效果的重印牌：原 id 加 '_b'（文字 / 中文名直接取自原牌）：木乃伊（收割者）、吸血蝠群（地下城）、坩埚老妪（高地）。
//   - 同名但效果不同的牌：加 '_blood_moon'（夜魇：高地版没有夜晚效果；吸血鬼亲王：地下城版是“弃掉”随从，血月版是“杀死”）。
//   - 狼人规则卡（Werewolf Card）没有自己的 DeckId，和 6 张狼化牌一起放在 'lycanthrope'，id 'werewolf_npc'；
//     抽狼化牌时要排除它（BLOOD_MOON_LYCANTHROPE_ID 是唯一能被“拿走”的狼化牌）。

import type { CardDef, CardSub, CardType, CharacterDef, DeckId } from './types';
import { BASE_CARDS } from './cards';
import { REAPER_CARDS } from './reaper';
import { DUNGEON_CARDS } from './dungeon';
import { FROSTMARCH_CARDS } from './frostmarch';
import { CITY_CARDS } from './city';
import { HIGHLAND_CARDS } from './highland';
import { WOODLAND_CARDS } from './woodland';

type Opt = Partial<Pick<CardDef, 'sub' | 'enc' | 'str' | 'craft' | 'when' | 'mods' | 'either'>>;

function c(deck: DeckId, id: string, type: CardType, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return { id, pack: 'blood_moon', deck, type, name, en, copies, text, ...opt };
}

const ADV: DeckId = 'adventure';
const SPELL: DeckId = 'spell';
const TIME: DeckId = 'time';
const LYCAN: DeckId = 'lycanthrope';
const ENDING: DeckId = 'ending';

/** 白天效果 / 夜晚效果的前缀 */
export const DAY = '☼白天：';
export const NIGHT = '☾夜晚：';
/** 月相事件关键字 */
export const LUNAR = '【月相事件】';
const D = (t: string) => DAY + t;
const N = (t: string) => NIGHT + t;

const REMAIN = '它会留在这里，直到被杀死。';
const HE_REMAINS = '他会留在这里，直到被杀死。';
const SHE_REMAINS = '她会留在这里，直到被杀死。';
const STAYS = (who: string) => `${who}会留在这里，直到游戏结束。`;
const FLIP = (side: 'day' | 'night') => `翻开时，把时间牌翻到${side === 'day' ? '白天' : '夜晚'}。`;
const CHART = '在狼人表上掷 1 颗骰';
const FULL_SPELLS = '按当前技巧将法术补满至上限';
const PRAY_DAY = '掷 1 颗骰祈祷，结果与礼拜堂相同。';
const PRAY_NIGHT = '掷 1 颗骰祈祷，结果与墓地相同。';

function event(id: string, name: string, en: string, copies: number, text: string): CardDef {
  return c(ADV, id, 'event', name, en, copies, text, { enc: 1 });
}
/** 月相事件：翻开时把时间牌翻到指定一面；不放在版图上，放在时间牌旁，时间牌翻面时弃掉 */
function lunar(id: string, name: string, en: string, side: 'day' | 'night', text: string): CardDef {
  const end = side === 'day' ? '夜幕降临时弃掉此牌。' : '白昼来临时弃掉此牌。';
  return c(ADV, id, 'event', name, en, 1, `${LUNAR}${FLIP(side)}${text}${end}`, { enc: 1 });
}
function enemy(id: string, name: string, en: string, sub: CardSub, copies: number, stat: 'str' | 'craft', val: number, text: string, opt: Opt = {}): CardDef {
  return c(ADV, id, 'enemy', name, en, copies, text, { sub, [stat]: val, enc: stat === 'str' ? 2 : 3, ...opt });
}
function stranger(id: string, name: string, en: string, text: string, copies = 1): CardDef {
  return c(ADV, id, 'stranger', name, en, copies, text, { enc: 4 });
}
function follower(id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(ADV, id, 'follower', name, en, copies, text, { enc: 5, ...opt });
}
function object(id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(ADV, id, 'object', name, en, copies, text, { enc: 5, ...opt });
}
function magic(id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(ADV, id, 'magic', name, en, copies, text, { enc: 5, ...opt });
}
function place(id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(ADV, id, 'place', name, en, copies, text, { enc: 6, ...opt });
}
function spell(id: string, name: string, en: string, copies: number, when: string, text: string): CardDef {
  return c(SPELL, id, 'spell', name, en, copies, `${when}。${text}`, { when });
}

/** 重印牌：从已有内容包取名字 / 文字 / 属性，换成血月的 id、牌堆和张数（商店价格、限定图标去掉） */
const SOURCES: CardDef[] = [...BASE_CARDS, ...REAPER_CARDS, ...DUNGEON_CARDS, ...FROSTMARCH_CARDS, ...CITY_CARDS, ...HIGHLAND_CARDS, ...WOODLAND_CARDS];
function reprint(srcId: string, copies: number, over: Partial<CardDef> = {}, id = `${srcId}_b`): CardDef {
  const src = SOURCES.find((x) => x.id === srcId);
  if (!src) throw new Error(`blood moon reprint: unknown card ${srcId}`);
  const { price: _price, needsBoard: _nb, ...rest } = src;
  return { ...rest, id, pack: 'blood_moon', deck: ADV, copies, ...over };
}

// ======================= 狼人表（狼人规则卡上的表） =======================
/** 狼人表 1–6（掷 1 颗骰；狼化者 +1；Wolfsbane 可再加至多 2；第 6 项含 6 以上） */
export const WEREWOLF_CHART: string[] = [
  '你变成狼化者（拿 1 张狼化牌）。',
  '失去 1 条生命，然后立即在此表上再掷一次。',
  '随机杀死你的 1 名随从；若你没有随从，改为失去 1 条生命。',
  '狼人以力量 8 攻击你。',
  '狼人传送到你选择的另一名角色那里，该角色必须立即在此表上掷 1 颗骰。',
  '你可以选择：将生命全部恢复、将命运全部恢复、弃掉版图上任意 1 张冒险牌，或在下一次移动时传送到本区域内任意一格。',
];
/** 狼人人偶开局所在格（森林） */
export const WEREWOLF_START = 'o22';
/** 狼人表第 4 项：狼人攻击的力量 */
export const WEREWOLF_STR = 8;
const CHART_TEXT = WEREWOLF_CHART.map((t, i) => `（${i === 5 ? '6 或以上' : i + 1}）${t.replace(/。$/, '')}`).join('');

// ======================= 冒险牌（111 张） =======================
const ADVENTURE_DECK: CardDef[] = [
  // ---- 月相事件（16） ----
  lunar('aegis_of_daylight', '白昼神盾', 'Aegis of Daylight', 'day', '每当有角色被生物击败，此次攻击改为视为平局。'),
  lunar('all_hallows_eve', '万圣夜', 'All Hallows Eve', 'night', '每当有角色拜访陌生人或地点，他可以获得 2 金币。'),
  lunar('blinding_radiance', '炫目光辉', 'Blinding Radiance', 'day', '角色可以回避敌人，而不攻击它们。'),
  lunar('children_of_the_night', '暗夜之子', 'Children of the Night', 'night', '每当有角色遭遇写有“抽 1 张或更多冒险牌”的格子，他必须比要求多抽 1 张牌。'),
  lunar('divine_retribution', '神罚', 'Divine Retribution', 'day', '每当有角色在自己的回合杀死敌人，他可以额外进行一个回合（每名角色每轮只能这样做一次）。'),
  lunar('fright_night', '惊魂夜', 'Fright Night', 'night', '每当有角色移动进入有敌人的格子，他必须在那里结束移动，而不是按骰子点数走完全程。'),
  lunar('guiding_light', '指引之光', 'Guiding Light', 'day', '每当有角色掷移动骰，他可以移动不超过点数的任意格数，而不必按骰子点数走完全程。'),
  lunar('holy_day', '圣日', 'Holy Day', 'day', '角色祈祷掷骰后，可以把点数加至多 3。'),
  lunar('luminous_blessing', '光辉祝福', 'Luminous Blessing', 'day', '每当有角色开始他的回合，他可以恢复 1 条生命或恢复 1 点命运。'),
  lunar('midnight_howl', '午夜狼嚎', 'Midnight Howl', 'night', `每当有角色在战斗或灵能战斗中被敌人击败，除失去 1 条生命外，他还须${CHART}。`),
  lunar('moon_mist', '月雾', 'Moon Mist', 'night', '每当有角色掷移动骰，他必须额外掷 1 颗骰，取较低的结果移动。'),
  lunar('morning_song', '晨歌', 'Morning Song', 'day', '每当有角色刚完成移动，他可以弃掉所在格上任意张他选择的冒险牌。'),
  lunar('night_of_the_pumpkin_king', '南瓜王之夜', 'Night of the Pumpkin King', 'night', '所有田野格都视为“抽 3 张牌”的格子。若田野格已有牌，只抽到总数为 3 张。'),
  lunar('triumphant_daybreak', '凯旋黎明', 'Triumphant Daybreak', 'day', '每当有角色与生物进行战斗或灵能战斗，他可以把攻击点数 +2。'),
  lunar('vampiric_thirst', '嗜血渴望', 'Vampiric Thirst', 'night', '每当有角色杀死敌人，他可以获得 1 条生命。'),
  lunar('witching_hour', '巫术时刻', 'Witching Hour', 'night', `每当有角色开始他的回合，他可以${FULL_SPELLS}。`),

  // ---- 普通事件（2） ----
  event('growing_suspicions', '疑心渐起', 'Growing Suspicions', 1, '每名角色须掷 1 颗骰，场上每有 1 名狼化者角色，点数 -1（最低为 1）：（1）失去 2 条生命（2–3）失去 1 条生命（4–5）失去下一回合（6）无事发生。随后弃掉此牌。'),
  // talismanwiki 缺页，按波兰语页（Niepokój umarłych）回译（⚠ 见文档）
  event('restless_dead', '亡者不安', 'Restless Dead', 1, '收走每名角色的全部战利品并洗混。从你所在的格子开始按顺时针方向，在每一格各放 1 张正面朝上的敌人，直到战利品放完。随后弃掉此牌。'),

  // ---- 敌人：力量（遭遇编号 2） ----
  enemy('direwolf', '恐狼', 'Direwolf', 'animal', 3, 'str', 2, `若你落败，除失去 1 条生命外，你还会变成狼化者。${REMAIN}`),
  enemy('fire_salamander', '火蜥蜴', 'Fire Salamander', 'animal', 1, 'str', 1, `翻开时，弃掉本区域内所有其他牌。${REMAIN}`),
  // 力量可变（“?”）：等于你的战利品点数，至少 1；数据记最小值 1
  enemy('flesh_golem', '血肉魔像', 'Flesh Golem', 'construct', 1, 'str', 1, `魔像的力量等于你拥有的战利品点数（至少为 1）。若你杀死魔像，获得 1 点力量，但必须弃掉他，不能作为战利品。${HE_REMAINS}`),
  enemy('herald_of_the_dawn', '黎明使者', 'Herald of the Dawn', 'construct', 1, 'str', 6, `${FLIP('day')}善良角色可以自动回避黎明使者，而不攻击它。${REMAIN}`),
  enemy('scarecrow', '稻草人', 'Scarecrow', 'construct', 1, 'str', 2, '翻开时，把稻草人放到任意区域中你选择的一处田野格。它会留在那里，直到被杀死。'),
  enemy('night_stalker', '夜行猎手', 'Night Stalker', 'cultist', 1, 'str', 5, `白昼来临时弃掉夜行猎手。${N('若你落败，你不失去生命，而是必须收夜行猎手为随从，其效果为：在你的每个回合开始时，你失去 1 条生命。')}`),
  enemy('balefire_dragon', '灾火之龙', 'Balefire Dragon', 'dragon', 1, 'str', 7, `你与这条龙战斗之前，它会先喷吐火焰：掷 1 颗骰，若点数不低于你的技巧，你必须弃掉本区域内所有其他牌。${REMAIN}`),
  enemy('umbral_drake', '暗影幼龙', 'Umbral Drake', 'dragon', 1, 'str', 6, `${REMAIN}${D('你可以回避这条龙。')}`),
  enemy('crawling_hand', '爬行断手', 'Crawling Hand', 'monster', 2, 'str', 1, '若你没有杀死爬行断手，掷 1 颗骰，把它顺时针移动相应格数。'),
  enemy('fire_giant', '火巨人', 'Fire Giant', 'monster', 1, 'str', 8, '若你没有杀死火巨人，掷 1 颗骰，把他顺时针移动相应格数。他每移入一格，那一格的所有角色各失去 1 条生命，那一格的所有牌都被弃掉。'),
  enemy('lurking_horror', '潜伏恐魔', 'Lurking Horror', 'monster', 1, 'str', 3, `${REMAIN}${N('若你攻击潜伏恐魔，你不能掷攻击骰。')}`),
  enemy('pit_fiend_shirker', '怠惰坑魔', 'Pit Fiend Shirker', 'monster', 1, 'str', 4, '你可以把怠惰坑魔移到本区域内任意另一格，而不攻击它。'),
  enemy('swamp_creature', '沼泽怪物', 'Swamp Creature', 'monster', 1, 'str', 3, `一只来自沼泽的生物正在威胁这一带。${REMAIN}`),
  enemy('wolfen', '狼魔', 'Wolfen', 'monster', 2, 'str', 3, `若你落败，除失去 1 条生命外，还须${CHART}。${REMAIN}`),

  // ---- 敌人：技巧（遭遇编号 3） ----
  enemy('eventide_invoker', '暮色召唤者', 'Eventide Invoker', 'cultist', 1, 'craft', 4, `${FLIP('night')}若你杀死召唤者，把时间牌翻到白天。${HE_REMAINS}`),
  enemy('lunar_witch', '月之女巫', 'Lunar Witch', 'cultist', 2, 'craft', 3, `${SHE_REMAINS}${N('若你杀死女巫，可以获得 1 个法术（若技巧允许）。')}`),
  enemy('crypt_wyvern', '墓穴飞龙', 'Crypt Wyvern', 'dragon', 1, 'craft', 5, `${REMAIN}若你落败，除失去 1 条生命外，这条龙还会把你丢到墓地。`),
  enemy('zombie_dragon', '僵尸龙', 'Zombie Dragon', 'dragon', 1, 'craft', 8, `一条可怕的僵尸龙正在这一带肆虐。${REMAIN}`),
  enemy('harvest_horror', '收获恐魔', 'Harvest Horror', 'elemental', 3, 'craft', 1, `南瓜王的一名爪牙为它的主人占据了这一带。${REMAIN}`),
  enemy('duskwood_wraith', '暮林幽魂', 'Duskwood Wraith', 'spirit', 2, 'craft', 2, `${REMAIN}${N('幽魂的攻击点数 +1。')}`),
  enemy('headless_horseman', '无头骑士', 'Headless Horseman', 'spirit', 1, 'craft', 3, '若你落败，无头骑士会在你下一回合移动结束时移到你所在的格子。'),
  reprint('mummy', 1),
  enemy('mummy_king', '木乃伊王', 'Mummy King', 'spirit', 1, 'craft', 7, `若你杀死木乃伊王，可以翻查冒险弃牌堆，拿走 1 件你选择的物品。${REMAIN}`),
  enemy('night_gaunt_blood_moon', '夜魇', 'Night Gaunt', 'spirit', 1, 'craft', 6, `${REMAIN}${N('若你杀死夜魇，把时间牌翻到白天，并获得 1 点技巧。')}`),
  enemy('sepulchre_spectre', '墓窟怨灵', 'Sepulchre Spectre', 'spirit', 2, 'craft', 1, `翻开时，把每个区域内的所有灵体都移到这一格。${REMAIN}`),
  reprint('vampire_bats', 1),
  enemy('vampire_prince_blood_moon', '吸血鬼亲王', 'Vampire Prince', 'spirit', 1, 'craft', 9, `一位傲慢的吸血鬼亲王统治着这一带。若你落败，除失去 1 条生命外，他还会随机杀死你的 1 名随从；若你没有随从，改为额外失去 1 条生命。${HE_REMAINS}`),

  // ---- 陌生人（12） ----
  stranger('cairn_caretaker', '石冢守墓人', 'Cairn Caretaker', `${STAYS('守墓人')}你可以弃掉任意张你的战利品，每弃掉 1 张获得 1 点力量或技巧。`),
  reprint('cauldron_crone', 1),
  stranger('corpse_collector', '收尸人', 'Corpse Collector', '翻开时，抽 8 张冒险牌，把其中的敌人作为战利品放在此牌上，其余弃掉。每次来访一次，你可以从此牌上拿走 1 张你选择的战利品。战利品全部被拿走后，弃掉此牌。这些战利品不计入这一格的牌数。'),
  stranger('dawn_bringer', '破晓者', 'Dawn Bringer', `获得 2 点命运，然后本区域内的其他所有角色可以各获得 1 点命运。${N('把时间牌翻到白天，然后弃掉此牌。')}`),
  stranger('deranged_alchemist', '疯狂炼金术士', 'Deranged Alchemist', '掷 1 颗骰：（1）变成蟾蜍 3 回合（2）失去 1 点技巧（3）失去 1 点力量（4）获得 1 点力量（5）获得 1 点技巧（6）你可以把任意点或全部力量换成技巧（或反之），然后弃掉此牌。'),
  stranger('fallen_adventurer', '阵亡冒险者', 'Fallen Adventurer', `${N('尸体复活，以力量 4 攻击你。')}${D('你可以从购买牌堆免费拿 1 件你选择的物品，然后弃掉此牌。')}`),
  stranger('ghostwood_ent', '鬼木树人', 'Ghostwood Ent', `你可以弃掉 1 张你的战利品，${FULL_SPELLS}。一旦有角色这样做，弃掉此牌。`),
  stranger('lantern_sprite', '提灯精灵', 'Lantern Sprite', `${STAYS('提灯精灵')}秘密查看冒险牌堆顶的 1 张牌，把它面朝下放在你选择的任意一名角色面前。该角色下一回合开始时，必须把这张牌放回冒险牌堆顶。`),
  stranger('mischievous_devil', '捣蛋小恶魔', 'Mischievous Devil', '掷 1 颗骰：（1–2）你必须把你的 1 件物品交给你选择的另一名角色（3–4）你必须随机抛弃你的 1 件物品（5–6）从任意一名角色那里拿走 1 件你选择的物品，然后弃掉此牌。'),
  stranger('night_carriage', '夜行马车', 'Night Carriage', `${D('掷 1 颗骰，把马车顺时针移动相应格数。')}${N('立即移到本区域内任意另一格，然后弃掉此牌。')}`),
  stranger('peasant_mob', '暴民', 'Peasant Mob', '若你是狼化者，你被杀死！若你不是狼化者，可以把暴民移到任意一处有冒险牌的格子，然后弃掉那一格的所有其他冒险牌。'),
  stranger('the_phantom', '魅影', 'The Phantom', '翻开时，抽 8 张冒险牌，把其中的随从放在此牌上，其余弃掉。每次来访一次，你可以从此牌上拿走 1 名你选择的随从。随从全部被拿走后，弃掉此牌。这些随从不计入这一格的牌数。'),

  // ---- 物品（9） ----
  object('book_of_the_dead', '亡者之书', 'Book of the Dead', 1, '每当你在灵能战斗中杀死敌人，可以把它放在此牌上，而不作为战利品。你可以弃掉此牌上任意个敌人，在你选择的一场灵能战斗中把它们的技巧加到你的技巧上。'),
  object('nightshroud', '夜幕斗篷', 'Nightshroud', 1, N('你可以回避任何生物或角色。')),
  object('prayer_book', '祈祷书', 'Prayer Book', 1, '祈祷掷骰后，你可以把点数加至多 3。'),
  object('tricks_and_treats', '不给糖就捣蛋', 'Tricks and Treats', 2, '若你停在另一名角色所在的格子，可以从他那里拿走 1 件你选择的物品，然后把此牌交给他。这算作你本回合的遭遇。'),
  object('wolfsbane', '狼毒草', 'Wolfsbane', 2, '在狼人表上掷骰后，你可以把点数加至多 2。若你是狼化者，可以弃掉狼毒草来弃掉你的狼化牌。'),
  object('wooden_stake', '木桩', 'Wooden Stake', 2, '当你即将与生物进行战斗或灵能战斗时，可以弃掉木桩，你的攻击骰自动视为掷出 6。', { sub: 'weapon' }),

  // ---- 魔法物品（12） ----
  magic('doomsword', '末日之剑', 'Doomsword', 1, '战斗中你的力量 +3。若你的攻击骰掷出 1，无论攻击点数多少，你都自动落败。', { sub: 'weapon', mods: { battle: 3 } }),
  magic('ghostwood_wand', '鬼木魔杖', 'Ghostwood Wand', 1, '每当有灵体被置入弃牌堆，你可以获得 1 个法术（若技巧允许）。'),
  // 常驻部分记 battle: 1；白天改为 +3 由引擎按时间牌处理
  magic('hammer_of_light', '光明之锤', 'Hammer of Light', 1, `战斗中你的力量 +1。${D('改为战斗中你的力量 +3。')}`, { sub: 'weapon', mods: { battle: 1 } }),
  magic('holy_water', '圣水', 'Holy Water', 1, '邪恶角色不能持有圣水。你在沙漠中不会失去生命。你可以弃掉圣水，弃掉你即将与之进行灵能战斗的任意个敌人。', { mods: { forbid: 'evil' } }),
  magic('hungering_artefact', '饥渴神器', 'Hungering Artefact', 1, '在你的回合结束时，你必须弃掉你所在格的所有冒险牌。'),
  magic('living_doll', '活人偶', 'Living Doll', 1, '你必须拿走人偶，并抛弃你的其他所有物品。在你拜访城市的炼金术士、弃掉此物品换取 1 金币之前，你不能持有其他物品。'),
  magic('pharaohs_crown', '法老之冠', "Pharaoh's Crown", 1, '若你与生物进行战斗或灵能战斗，可以迫使该生物重掷攻击骰。每回合只能这样做一次。'),
  magic('self_portrait', '自画像', 'Self-Portrait', 1, '翻开时，在此牌上放 4 条生命。每当你失去 1 条生命，可以改为弃掉自画像上的 1 条生命。自画像上的生命全部弃掉后，弃掉此牌。'),
  // 常驻部分记 psychic: 1；夜晚改为 +3 由引擎按时间牌处理
  magic('shadow_dagger', '暗影匕首', 'Shadow Dagger', 1, `灵能战斗中你的技巧 +1。${N('改为灵能战斗中你的技巧 +3。')}`, { sub: 'weapon', mods: { psychic: 1 } }),
  magic('sun_shield', '太阳盾', 'Sun Shield', 1, `若你在战斗或灵能战斗中落败，掷 1 颗骰：（1–5）你照常输掉这次攻击（6）你没有输掉，此次攻击改为视为平局。${D('掷骰后你可以把点数加至多 3。')}`, { sub: 'armour' }),
  magic('syphoning_sceptre', '汲能权杖', 'Syphoning Sceptre', 1, '若你在战斗或灵能战斗中击败一名角色，可以拿走他的 1 点力量或技巧加到你自己身上，代替通常的奖励。', { sub: 'weapon' }),
  magic('witchs_broom', '女巫扫帚', "Witch's Broom", 1, N('你移动时，可以移动不超过骰子点数的任意格数，而不必按骰子点数走完全程。')),

  // ---- 随从（12） ----
  follower('black_cat', '黑猫', 'Black Cat', 1, '你必须收黑猫为随从，并弃掉你的全部命运。你不能恢复或获得命运。若你在自己的回合掷出 1，可以弃掉黑猫。'),
  follower('champion_of_light', '光明勇士', 'Champion of Light', 1, `邪恶角色不能拥有光明勇士。${D('战斗和灵能战斗中，你可以额外掷 1 颗骰，把点数加到你的攻击点数上。')}${N('你可以弃掉光明勇士，把时间牌翻到白天。')}`, { mods: { forbid: 'evil' } }),
  follower('disciple_of_darkness', '黑暗信徒', 'Disciple of Darkness', 1, `善良角色不能拥有黑暗信徒。${N('只要技巧允许，你始终至少拥有 1 个法术（每当你施放最后一个法术，就获得 1 个法术）。')}${D('你可以弃掉黑暗信徒，把时间牌翻到夜晚。')}`, { mods: { forbid: 'good' } }),
  // talismanwiki 缺存档，按页面搜索摘要并与波兰语页（Wróżbiarka）核对（⚠ 见文档）
  follower('fortune_teller', '算命师', 'Fortune Teller', 1, '在你的回合开始时，你可以秘密查看冒险牌堆顶的 1 张牌。'),
  follower('keeper_of_the_vigil', '守夜人', 'Keeper of the Vigil', 2, `${FLIP('day')}你抽到 1 张冒险牌后，可以弃掉它，另抽 1 张冒险牌代替，你必须遭遇这张牌。随后守夜人离开，前往弃牌堆。`),
  follower('lost_soul', '迷失之魂', 'Lost Soul', 1, '你拜访礼拜堂或墓地之后，可以弃掉迷失之魂，获得 1 点力量、1 点技巧、1 条生命、1 点命运或 1 个法术（若技巧允许）。'),
  follower('red_riding_hood', '小红帽', 'Red Riding Hood', 1, '你完成移动后，必须把你所在区域内离你最近的敌人移到你所在的格子。若有两个或更多敌人距离相同，由你选择移动哪一个。'),
  follower('the_bride', '新娘', 'The Bride', 1, '你须弃掉 1 张战利品，新娘才会成为你的随从。你攻击另一名角色时，可以选择进行灵能战斗；被其他角色攻击时不能这样做。'),
  follower('torchbearer', '持火炬者', 'Torchbearer', 1, `${FLIP('day')}若你被生物击败，你承受所有惩罚，但可以立即再次攻击该生物，而不结束你的回合。每回合只能这样做一次。`),
  follower('witch_finder', '猎巫人', 'Witch Finder', 1, '你遭遇写有“抽 1 张或更多冒险牌”的格子并抽完要求的张数之后，若你所在格没有敌人，可以额外抽 1 张牌。'),
  // “狼化者角色不能拥有”：CardMods.forbid 只管阵营，需引擎单独判断
  follower('wolf_slayer', '屠狼者', 'Wolf Slayer', 1, `狼化者角色不能拥有屠狼者。${D('你的力量 +2。')}${N('你的技巧 +2。')}`),

  // ---- 地点（12） ----
  // 遭遇编号 1（英文、波兰语卡页一致）
  place('boneyard', '骸骨场', 'Boneyard', 1, `${STAYS('骸骨场')}每次来访一次，若冒险弃牌堆顶的牌是敌人，你必须把它放到这一格。`, { enc: 1 }),
  place('city_of_the_shadows', '暗影之城', 'City of the Shadows', 1, `掷骰并按点数结算：（1–2）吸血鬼亲王以技巧 9 攻击你（3–5）${CHART}（6–8）获得 1 个法术（9–11）获得 1 点技巧（12）获得 1 张护符，然后弃掉此牌。${D('掷 1 颗骰。')}${N('掷 2 颗骰。')}`),
  place('gypsy_caravan', '吉普赛篷车', 'Gypsy Caravan', 1, `每次来访一次，你可以支付 3 金币获得下列效果，然后掷 1 颗骰，把篷车顺时针移动相应格数。${D('获得 1 点力量。')}${N('获得 1 点技巧。')}`),
  place('haunted_hamlet', '闹鬼村落', 'Haunted Hamlet', 1, `${STAYS('闹鬼村落')}${D('你拜访闹鬼村落时，视为拜访村庄。')}${N('你拜访闹鬼村落时，必须把任意区域内的 1 个灵体移到这一格。')}`, { enc: 1 }),
  place('laboratory', '实验室', 'Laboratory', 1, '你可以复活你的 1 张战利品（把此牌放在该敌人上）。被复活的敌人成为你的随从，在你选择的一场战斗或灵能战斗中把它的力量或技巧加到你的属性上；之后弃掉此牌和被复活的敌人。'),
  place('raging_volcano', '狂暴火山', 'Raging Volcano', 1, '掷 1 颗骰：（1–2）失去 1 条生命（3–4）弃掉本区域内所有其他冒险牌（5–6）弃掉每个区域内的所有冒险牌（包括此牌）。'),
  place('sacred_ground', '圣地', 'Sacred Ground', 1, `${STAYS('圣地')}${D(PRAY_DAY)}${N(PRAY_NIGHT)}`),
  place('treasure_trove', '宝藏窖', 'Treasure Trove', 2, '翻开时，掷 2 颗骰，在此牌上放等量的金币。每次来访一次，你可以从此牌上拿走至多 2 金币。金币全部被拿走后，弃掉此牌。'),
  place('twilight_forest', '暮光森林', 'Twilight Forest', 1, `${D('把时间牌翻到夜晚，然后弃掉此牌。')}${N('掷 1 颗骰，抽相应张数的冒险牌。把其中你选择的 1 张放到这一格，其余弃掉。')}`, { enc: 1 }),
  // talismanwiki 缺存档；英文摘要“1 点力量和 1 点技巧”，波兰语页“1 点力量或技巧”（⚠ 见文档）
  place('wall_of_fire', '火墙', 'Wall of Fire', 1, '任何角色在移动中进入这一格，都必须在此结束移动。若你没有护符，失去 1 条生命。若你有护符，获得 1 点力量和 1 点技巧，然后弃掉此牌。', { enc: 1 }),
  place('wolfwood', '狼林', 'Wolfwood', 1, `${STAYS('狼林')}若你是狼化者，把狼人移到任意一处有其他角色的格子，该角色必须${CHART}。若你不是狼化者，把狼人移到这一格，你${CHART}。`),
];

// ======================= 法术（10 张） =======================
const ON_OTHER = '在任意角色的回合开始时对其施放';
const SPELL_DECK: CardDef[] = [
  spell('benediction', '祝祷术', 'Benediction', 1, ON_OTHER, `该角色获得 2 条生命。${D('该角色额外获得 2 条生命。')}`),
  spell('burial_rites', '葬礼仪式', 'Burial Rites', 1, '在你的回合开始时施放', `${D(PRAY_DAY)}${N(PRAY_NIGHT)}`),
  spell('curse_of_the_werewolf', '狼人诅咒', 'Curse of the Werewolf', 2, ON_OTHER, `若该角色不是狼化者，他变成狼化者。若该角色已是狼化者，他必须${CHART}。`),
  spell('drain_life', '吸取生命', 'Drain Life', 1, '对你即将遭遇的敌人施放', '弃掉该敌人，恢复等同于其力量或技巧的生命。'),
  spell('exorcise', '驱魔术', 'Exorcise', 1, '在你刚完成移动时施放', `弃掉任意区域内的 1 个灵体。${D('你可以把该灵体作为战利品拿走，而不是弃掉。')}`),
  spell('feral_hunger', '野性饥渴', 'Feral Hunger', 1, '在任意角色即将与生物进行战斗或灵能战斗时施放', `该生物的攻击骰自动视为掷出 6。${N('直到你的下一回合开始前，所有生物的攻击骰都自动视为掷出 6。')}`),
  spell('haunting_poltergeist', '缠身骚灵', 'Haunting Poltergeist', 1, ON_OTHER, '该角色必须把此牌收为随从，并且每回合只能移动 1 格。该角色经由桥、木筏或渡船渡过风暴河时，必须弃掉此牌。'),
  spell('reanimate', '复活术', 'Reanimate', 1, '对你刚杀死的敌人施放（把此牌放在该敌人上）', '被复活的敌人成为你的随从，在你选择的 1 场战斗或灵能战斗中把它的力量或技巧加到你的属性上。之后弃掉此牌和被复活的敌人。'),
  spell('solstice_ritual', '至日仪式', 'Solstice Ritual', 1, '随时施放', '翻转时间牌。'),
];

// ======================= 时间牌、狼化牌、狼人规则卡 =======================
const TIME_DECK: CardDef[] = [
  c(TIME, 'time_card', 'event', '时间牌（白天 / 夜晚）', 'Time Card (Day / Night)', 1,
    '开局以白天一面朝上放在版图旁。每当有角色在自己的回合抽到 1 张或更多事件，在遭遇任何牌之前，必须把时间牌翻到另一面；月相事件改为翻到牌上指定的一面（已是该面则不翻）。' +
    D('战斗和灵能战斗中，每个生物的攻击点数 -1（最低为 1）。若角色同时与两个或更多敌人战斗，每个敌人的攻击点数都 -1。') +
    N('战斗和灵能战斗中，每个生物的攻击点数 +1。若角色同时与两个或更多敌人战斗，每个敌人的攻击点数都 +1。')),
];

export const BLOOD_MOON_LYCANTHROPE_ID = 'lycanthrope';
const LYCANTHROPE_DECK: CardDef[] = [
  c(LYCAN, BLOOD_MOON_LYCANTHROPE_ID, 'event', '狼化者', 'Lycanthrope', 6,
    N('你获得以下能力：战斗和灵能战斗中，你的攻击点数 +2。每当你停在有另一名角色的格子（内域除外），你必须攻击他，而不是遭遇该格。每当你在战斗或灵能战斗中击败另一名角色，被击败的角色必须在狼人表上掷 1 颗骰，你不获得通常的奖励。')),
  c(LYCAN, 'werewolf_npc', 'event', '狼人', 'Werewolf', 1,
    `开局把狼人人偶放在森林。每当有角色移动骰掷出 1，他照常完成回合，然后必须掷 1 颗骰，按角色的移动规则把狼人移动相应格数。` +
    `狼人停在有角色的格子时，移动它的玩家选择该格的 1 名角色，该角色必须掷 1 颗骰（若他是狼化者，点数 +1）：${CHART_TEXT}。` +
    N('狼人移动时，必须在它进入的第一个有角色的格子结束移动。')),
];

// ======================= 替代结局（3 张） =======================
const ENDINGS: CardDef[] = [
  // 暗置（Hidden）；需要使用血月扩展的其余部分
  c(ENDING, 'end_blood_moon_werewolf', 'event', '血月狼人', 'Blood Moon Werewolf', 1,
    '使用此替代结局时，必须同时使用血月扩展的其余部分。血月狼人的力量为 12，技巧为 12，拥有 4 条生命。' +
    '若你不是狼化者，必须选择用力量还是技巧攻击血月狼人。每当你击败血月狼人，移除它的 1 条生命，并立即再次攻击它。若平局或落败，你的回合结束，并且必须在狼人表上掷 1 颗骰。移除血月狼人最后 1 条生命的角色获胜！' +
    '若你是狼化者，在你的每个回合开始时，必须选择任意区域中的 1 名角色并攻击他（你的角色仍留在谕令王冠上）。若你击败该角色，他被杀死；若他击败你，他照常领取奖励。若其他所有角色都被杀死，你获胜！',
    { str: 12, craft: 12, either: true }),
  // 暗置（Hidden）；可以单独使用（规则单）
  c(ENDING, 'end_horrible_black_void', 'event', '恐怖黑洞', 'Horrible Black Void', 1,
    '你和你的全部财物都被吸进恐怖黑洞，你输掉了游戏！' +
    '有角色遭遇恐怖黑洞后，把它移出游戏。然后另抽 1 张替代结局，面朝下放在谕令王冠上，留给下一名角色遭遇。'),
  // 明置（Revealed）；需要使用血月扩展的其余部分（波兰语：需要使用时间牌规则）
  c(ENDING, 'end_lightbearers', 'event', '持光者', 'Lightbearers', 1,
    '使用此替代结局时，必须同时使用血月扩展的其余部分。' +
    '所有玩家开局都使用善良阵营的角色。角色始终是善良阵营；若有效果会改变角色的阵营，他改为失去 1 条生命。' +
    '开局时，每名角色从命运储备中拿 2 点命运放到此牌上。每当夜幕降临，弃掉此牌上的 1 点命运。若最后 1 点命运被弃掉，游戏结束，所有玩家都输了。若在最后 1 点命运被弃掉之前有角色进入谕令王冠，所有玩家都获胜！' +
    '角色之间不能互相攻击。改为：角色彼此遭遇时，可以自由交换金币、物品和随从。' +
    '若 2 名或更多角色在同一格，他们可以在战斗或灵能战斗中把各自的力量值或技巧值相加。'),
];

export const BLOOD_MOON_CARDS: CardDef[] = [...ADVENTURE_DECK, ...SPELL_DECK, ...TIME_DECK, ...LYCANTHROPE_DECK, ...ENDINGS];

/** 明置专用的结局（左上角印有明置图标，暗置变体要移除） */
export const BLOOD_MOON_REVEALED_ONLY: string[] = ['end_lightbearers'];
/** 暗置专用的结局（左上角印有暗置图标，明置变体要移除） */
export const BLOOD_MOON_HIDDEN_ONLY: string[] = ['end_blood_moon_werewolf', 'end_horrible_black_void'];
/** 结局需要同时启用的扩展（pack id）。恐怖黑洞可单独使用（规则单） */
export const BLOOD_MOON_ENDING_REQUIRES: Record<string, string[]> = {
  end_blood_moon_werewolf: ['blood_moon'],
  end_lightbearers: ['blood_moon'],
};

/** 月相事件（翻开后放在时间牌旁，时间牌翻面时弃掉） */
export const BLOOD_MOON_LUNAR: string[] = BLOOD_MOON_CARDS.filter((x) => x.text.startsWith(LUNAR)).map((x) => x.id);

/** 翻开时把时间牌翻到指定一面的牌（月相事件 + 黎明使者、暮色召唤者、守夜人、持火炬者） */
export const BLOOD_MOON_FLIP_TO: Record<string, 'day' | 'night'> = Object.fromEntries(
  BLOOD_MOON_CARDS.filter((x) => x.deck === 'adventure' && /^(【月相事件】)?翻开时，把时间牌翻到/.test(x.text))
    .map((x) => [x.id, x.text.includes(FLIP('day')) ? 'day' : 'night']),
);

/** 带白天 / 夜晚效果（☼ / ☾）的牌 */
export const BLOOD_MOON_DAY_NIGHT: string[] = BLOOD_MOON_CARDS.filter((x) => x.text.includes(DAY) || x.text.includes(NIGHT)).map((x) => x.id);

// ======================= 角色（3） =======================
export const BLOOD_MOON_CHARACTERS: CharacterDef[] = [
  {
    id: 'doomsayer', pack: 'blood_moon', name: '末日预言者', en: 'Doomsayer',
    str: 3, craft: 4, life: 4, fate: 3, align: 'neutral', start: 'o12', spells: 0,
    abilities: [
      '每当任意角色抽到敌人，你可以恢复 1 点命运。',
      '每当任意角色抽到事件，你可以获得 1 个法术（若技巧允许）。',
      '每当你抽到不是敌人也不是事件的冒险牌，你可以额外抽 1 张牌。每回合只能这样做一次。',
    ],
  },
  {
    id: 'grave_robber', pack: 'blood_moon', name: '盗墓贼', en: 'Grave Robber',
    str: 2, craft: 4, life: 4, fate: 3, align: 'evil', start: 'o2', spells: 0,
    abilities: [
      '每当你遭遇写有“抽 1 张或更多冒险牌”的格子，你可以抽冒险弃牌堆顶的 1 张牌，其余的牌照常从冒险牌堆抽。每回合只能这样做一次。',
      '每当你弃掉冒险牌，必须把它放到弃牌堆底。',
      '每当你拜访墓地，你可以抽冒险牌堆顶的 8 张牌，拿走其中 1 件你选择的物品，然后弃掉其余的牌。',
    ],
  },
  {
    id: 'vampire_hunter', pack: 'blood_moon', name: '吸血鬼猎人', en: 'Vampire Hunter',
    str: 3, craft: 3, life: 4, fate: 2, align: 'good', start: 'o6', spells: 0,
    abilities: [
      '你遭遇写有“抽 1 张或更多冒险牌”的格子并抽完要求的张数之后，可以进行调查：弃掉你所在格上 1 张不是敌人的牌，再抽 1 张牌代替，你必须遭遇这张牌。',
      '每当你与敌人进行战斗或灵能战斗，你的攻击骰 +1。',
      '每当你拜访墓地，可以抽 1 张冒险牌，代替结算该格的指示。',
    ],
  },
];
