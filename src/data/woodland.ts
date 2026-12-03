// 扩展：The Woodland（林地，2014，区域版图）。来源：docs/research-expansions.md Part G；版图见 ./woodland-board.ts。
//
// 张数核对（与 R4 规则书组件表、Galakta 波兰语逐张清单一致）：
//   林地牌堆 woodland：  93 种 / 103 张（事件 12、敌人 37、陌生人 14、随从 8、物品 7、魔法物品 13、地点 12）
//   冒险牌堆 adventure：  5 种 /  10 张（8 张按推断带林地限定图标 → needsBoard: 'woodland'；命运主宰 2 张没有，⚠ 见文档）
//   路途牌堆 path：      20 种 /  20 张（文字格式：“旅途：…\n天命：…”）
//   天命牌堆 destiny：   14 种 /  14 张（光明 7、黑暗 7；名字后标“（光明）/（黑暗）”，另见 WOODLAND_DESTINY_SIDE）
//   法术牌堆 spell：      3 种 /   5 张
//   替代结局 ending：     3 张（id 前缀 end_）
//   角色：                5 名
// 卡面文字取自 talismanwiki.com 的 R4 卡牌页（林地卡类目），波兰语 wiki（Galakta 译本）交叉核对；
// 命运之缚符号（☀ 光明之缚 / ☾ 黑暗之缚）英文页丢失，按波兰语 wiki 的图标（Jasna / Ciemna Strona Losu）恢复，俄语 wiki 的三张交叉一致。
//
// 命运之缚（Fatebound）文字约定：先写普通文字，再按卡面顺序写“☀光明：…”（光明之缚效果）和“☾黑暗：…”（黑暗之缚效果），各自成句。
//   光明之缚 = 光明命运多于黑暗命运；黑暗之缚 = 反之；无缚 = 两者相等（忽略命运之缚效果）；无命运 = 没有命运（遭遇时结算卡面靠下的那条）。
//
// id 约定：
//   - 与已有牌同名同效果的重印牌：原 id 加 '_w'（文字 / 中文名直接取自原牌）。
//   - 同一张牌同时出现在林地牌堆和冒险牌堆（妖精小径）：林地牌堆用本名 id，冒险牌堆版加 '_adv'。
//   - 天命牌 id 前缀 'the_'（避免与流浪汉等随从同名）。
// 卡面印有 Trinket 关键字的牌，文字前加【饰品】（不占携带上限，规则书第 13 页）。

import type { CardDef, CardSub, CardType, CharacterDef, DeckId } from './types';
import { BASE_CARDS } from './cards';
import { REAPER_CARDS } from './reaper';
import { DUNGEON_CARDS } from './dungeon';
import { FROSTMARCH_CARDS } from './frostmarch';
import { CITY_CARDS } from './city';
import { HIGHLAND_CARDS } from './highland';

type Opt = Partial<Pick<CardDef, 'sub' | 'enc' | 'str' | 'craft' | 'when' | 'mods' | 'either' | 'needsBoard'>>;

function c(deck: DeckId, id: string, type: CardType, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return { id, pack: 'woodland', deck, type, name, en, copies, text, ...opt };
}

const WL: DeckId = 'woodland';
const ADV: DeckId = 'adventure';
const SPELL: DeckId = 'spell';
const PATH: DeckId = 'path';
const DESTINY: DeckId = 'destiny';
const ENDING: DeckId = 'ending';
/** 林地限定图标：没有启用林地版图时，抽到要弃掉重抽 */
const NEEDS: Opt = { needsBoard: 'woodland' };

const TRINKET = '【饰品】';
/** 光明之缚效果 / 黑暗之缚效果的前缀 */
export const LIGHTBOUND = '☀光明：';
export const DARKBOUND = '☾黑暗：';
const L = (t: string) => LIGHTBOUND + t;
const D = (t: string) => DARKBOUND + t;

const REMAIN = '它会留在这里，直到被杀死。';
const HE_REMAINS = '他会留在这里，直到被杀死。';
const SHE_REMAINS = '她会留在这里，直到被杀死。';
const STAYS = (who: string) => `${who}会留在这里，直到游戏结束。`;
const GAIN_DESTINY = '获得 1 张天命牌';
const AT_MEETING = '抵达天命之约时，';

function event(deck: DeckId, id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(deck, id, 'event', name, en, copies, text, { enc: 1, ...opt });
}
function enemy(id: string, name: string, en: string, sub: CardSub, copies: number, stat: 'str' | 'craft', val: number, text: string, opt: Opt = {}): CardDef {
  return c(WL, id, 'enemy', name, en, copies, text, { sub, [stat]: val, enc: stat === 'str' ? 2 : 3, ...opt });
}
function stranger(id: string, name: string, en: string, text: string, copies = 1): CardDef {
  return c(WL, id, 'stranger', name, en, copies, text, { enc: 4 });
}
function follower(id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(WL, id, 'follower', name, en, copies, text, { enc: 5, ...opt });
}
function object(id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(WL, id, 'object', name, en, copies, text, { enc: 5, ...opt });
}
function magic(id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(WL, id, 'magic', name, en, copies, text, { enc: 5, ...opt });
}
function place(deck: DeckId, id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(deck, id, 'place', name, en, copies, text, { enc: 6, ...opt });
}
function spell(id: string, name: string, en: string, copies: number, when: string, text: string): CardDef {
  return c(SPELL, id, 'spell', name, en, copies, `${when}。${text}`, { when });
}
/** 路途牌：旅途效果（持有期间一直生效）+ 天命效果（抵达天命之约时结算）。卡面引言见文档 */
function path(id: string, name: string, en: string, travel: string, destiny: string, opt: Opt = {}): CardDef {
  return c(PATH, id, 'event', name, en, 1, `旅途：${travel}\n天命：${destiny}`, opt);
}
/** 天命牌：永久生效，角色死后传给新角色。名字后标光明 / 黑暗 */
function destiny(id: string, name: string, en: string, side: 'light' | 'dark', text: string, opt: Opt = {}): CardDef {
  return c(DESTINY, id, 'event', `${name}（${side === 'light' ? '光明' : '黑暗'}）`, en, 1, text, opt);
}

/** 重印牌：从已有内容包取名字 / 文字 / 属性，换成林地的 id、牌堆和张数（商店价格、限定图标去掉） */
const SOURCES: CardDef[] = [...BASE_CARDS, ...REAPER_CARDS, ...DUNGEON_CARDS, ...FROSTMARCH_CARDS, ...CITY_CARDS, ...HIGHLAND_CARDS];
function reprint(srcId: string, deck: DeckId, copies: number, over: Partial<CardDef> = {}, id = `${srcId}_w`): CardDef {
  const src = SOURCES.find((x) => x.id === srcId);
  if (!src) throw new Error(`woodland reprint: unknown card ${srcId}`);
  const { price: _price, needsBoard: _nb, ...rest } = src;
  return { ...rest, id, pack: 'woodland', deck, copies, ...over };
}

const FAERIE_TROD = '你冒着命运的风险踏上一条妖精小径，不知它通向何方。弃掉你当前的路途牌（若有），从路途牌堆顶拿 1 张新的路途牌。随后弃掉此牌。';
const LEFT_TELEPORTS = '你左边的角色把你传送到内域以外的任意一格。';

// ======================= 林地牌堆（103 张） =======================
const WOODLAND_DECK: CardDef[] = [
  // ---- 事件（12） ----
  event(WL, 'faerie_feast', '妖精盛宴', 'Faerie Feast', 1, '所有凡人都受邀参加奥伯龙王与提泰妮娅女王举办的盛宴。每名光明之缚的角色获得 1 个法术（若技巧允许）；每名黑暗之缚的角色获得 1 条生命；每名无缚的角色获得 1 点命运；每名无命运的角色失去 1 条生命。随后盛宴散场，置入弃牌堆。'),
  event(WL, 'faerie_market', '妖精集市', 'Faerie Market', 2, '从你开始按顺时针方向，每名角色要把 1 件物品、1 名随从或 1 个法术交给他右边的角色（若能）。然后每名角色要把 1 条生命、1 点命运或 1 金币交给他右边的角色。随后妖精集市迁往弃牌堆。'),
  event(WL, 'faerie_trod', '妖精小径', 'Faerie Trod', 2, FAERIE_TROD),
  event(WL, 'greenman', '绿人', 'Greenman', 1, '若你是中立阵营，获得 1 条生命；若你是善良或邪恶阵营，失去 1 条生命。随后绿人消失，置入弃牌堆。'),
  event(WL, 'mysterious_mist', '神秘迷雾', 'Mysterious Mist', 1, '本区域内的每名角色各掷 1 颗骰，看看自己遭遇了什么：（1）变成蟾蜍 3 回合（2）传送到森林（3）获得 1 条生命（4）将命运全部恢复（5）获得 1 个法术（6）传送到秘境幽谷。随后迷雾飘散，置入弃牌堆。'),
  event(WL, 'old_growth', '古木新生', 'Old Growth', 2, '抽 3 张林地牌，放到这一格。随后弃掉此牌。'),
  event(WL, 'skuld', '斯库尔德', 'Skuld', 1, '斯库尔德让你看见自己未来的幻象，随后消失于弃牌堆。查看冒险牌堆顶的 10 张牌，不改变顺序。你每有 1 点命运，可以弃掉其中 1 张。然后把剩下的牌叠成一摞放在你面前。之后你要抽冒险牌时，改为从这摞牌中抽，直到抽完为止。'),
  event(WL, 'tapestry_rewoven', '命运织锦重织', 'Tapestry Rewoven', 1, '诺伦三女神重新编织了命运织锦，改变了世界的命运。每名角色把自己的全部命运翻面。然后把正在使用的替代结局换成 1 张随机的暗置替代结局。偷偷查看这张新的暗置替代结局，然后弃掉此牌。'),
  event(WL, 'transformed', '变形', 'Transformed', 1, '从未使用的角色卡中随机抽 1 张，盖在你的角色卡上，然后弃掉此牌。把新角色当作你的角色，使用它卡上印的全部数值、特殊能力等。3 回合后你恢复原形，把新角色卡放回未使用的角色卡中。'),

  // ---- 敌人：力量（19，遭遇编号 2） ----
  enemy('puca', '普卡', 'Puca', 'fae', 1, 'str', 1, `聪明的普卡既带来好运也带来厄运，正在这一带大肆捣乱。${SHE_REMAINS}${L('所有角色获得 1 点命运。')}${D('所有角色失去 1 点命运。')}`),
  enemy('breeze_sylph', '微风精灵', 'Breeze Sylph', 'fae', 2, 'str', 2, `她优雅地乘着最轻柔的微风，会留在这里，直到被击败。${L('获得 1 点光明命运。')}${D('失去 1 点黑暗命运。')}`),
  enemy('forest_goat', '森林山羊', 'Forest Goat', 'animal', 2, 'str', 2, `一头威风凛凛的森林山羊固执地赖在这一带不走。${REMAIN}`),
  enemy('boggart', '博格特', 'Boggart', 'fae', 1, 'str', 3, `这个奸诈的妖精能在两周之内让任何人倾家荡产。${HE_REMAINS}${D('失去 1 金币。')}${L('失去全部金币。')}`),
  reprint('lion', WL, 1),
  // 波兰语清单把它与基础版强盗算作同一张牌（3 张 = 基础 2 + 林地 1）；本项目基础版文字与林地卡页一致
  reprint('bandit', WL, 1),
  enemy('coblynau', '科布林瑙', 'Coblynau', 'fae', 1, 'str', 4, `这个妖精正给这一带的矿工和旅人招来灾祸。抽 1 张冒险牌：若它不符合下面你所适用的条件，就弃掉它。${HE_REMAINS}${D('若它是物品或地点，把它放到这一格。')}${L('若它是敌人或陌生人，把它放到这一格。')}`),
  enemy('red_cap', '红帽', 'Red Cap', 'fae', 1, 'str', 4, `他寻找鲜血来染红他那顶可怕的红帽子。${HE_REMAINS}${D('若你落败，额外失去 1 条生命。')}${L('若你落败，你被杀死。')}`),
  enemy('shaefoal', '妖驹', 'Shaefoal', 'animal', 1, 'str', 4, `这头生物能让最勇敢的人也心惊胆寒。若你落败，除失去 1 条生命外，还要逆时针移动 4 格。${REMAIN}`),
  enemy('rusalka', '鲁萨尔卡', 'Rusalka', 'fae', 2, 'str', 5, `鲁萨尔卡把她的猎物溺死在湍急的河流中。${SHE_REMAINS}${D('与鲁萨尔卡战斗时，你的力量 +2。')}${L('与鲁萨尔卡战斗时，你的力量 -2。')}`),
  enemy('webspinner_spider', '织网蛛', 'Webspinner Spider', 'animal', 1, 'str', 5, `当你进入织网蛛所在的格子时，必须结束移动。${REMAIN}`),
  enemy('wyrd_dragon', '宿命之龙', 'Wyrd Dragon', 'dragon', 1, 'str', 5, `受到妖精魔法的浸染，宿命之龙既狂野又危险。${REMAIN}${D('若你击败宿命之龙，获得 1 点命运。')}${L('若你击败宿命之龙，获得 1 个法术（若技巧允许）。')}`),
  enemy('big_bad_wolf', '大坏狼', 'Big Bad Wolf', 'animal', 1, 'str', 6, `这头野兽能一口吞下它的猎物。若你被大坏狼击败，必须抛弃 1 名随从。${REMAIN}`),
  // 力量 / 技巧都是 6，按命运之缚决定战斗方式；遭遇编号按卡页写 2
  enemy('wyrdling', '宿命异种', 'Wyrdling', 'fae', 1, 'str', 6, `这个命运的畸变体渴望吞噬你的命运。若你无缚，你的回合立即结束。${REMAIN}${D('失去全部黑暗命运，并与宿命异种灵能战斗。')}${L('失去全部光明命运，并与宿命异种战斗。')}`, { craft: 6, either: true }),
  enemy('fomorian', '弗摩尔巨人', 'Fomorian', 'monster', 1, 'str', 7, `这个丑恶的巨人乐于炫耀他的力量。若你无缚，击败他后照常作为战利品保留。${D('若你击败他，不把他作为战利品，而是获得 1 点力量，并把他正面朝上留在这一格。')}${L('若你击败他，不把他作为战利品，而是弃掉他。')}`),
  enemy('earthbreaker', '裂地者', 'Earthbreaker', 'elemental', 1, 'str', 8, `若你被裂地者击败，弃掉本区域内 1 张正面朝上的地点、物品或陌生人。${REMAIN}`),

  // ---- 敌人：技巧（18，遭遇编号 3） ----
  enemy('vassal_of_mab', '玛布的附庸', 'Vassal of Mab', 'cultist', 1, 'craft', 1, `这个心智空洞的凡人侍奉着玛布女王的疯狂念头。${HE_REMAINS}${L('失去 1 点力量。')}${D('失去 1 点技巧。')}`),
  enemy('fae_witch', '妖精女巫', 'Fae Witch', 'fae', 1, 'craft', 2, `妖精女巫掷 2 颗骰作为攻击骰，取较高的一颗。若她掷出对子，你变成一只黏糊糊的小蟾蜍 3 回合。${SHE_REMAINS}`),
  enemy('storm_sylph', '风暴精灵', 'Storm Sylph', 'fae', 2, 'craft', 2, `她在暴风云间起舞，是黑暗时代的先兆、灾厄的使者。${SHE_REMAINS}${D('获得 1 点黑暗命运。')}${L('失去 1 点光明命运。')}`),
  enemy('white_stag', '白牡鹿', 'White Stag', 'animal', 1, 'craft', 2, `白牡鹿既带来好运，也带来厄运。它会留在这里，直到被击败。${L('获得 1 点黑暗命运。')}${D('获得 1 点光明命运。')}`),
  enemy('brownie', '布朗尼', 'Brownie', 'fae', 1, 'craft', 3, `这个妖精给幸运的人带来兴旺，给违反他那套古怪规矩的人带来毁灭。他会留在这里，直到被击败。${L('获得 1 金币。')}${D('失去 1 金币。')}`),
  enemy('thieving_piskies', '偷窃小精灵', 'Thieving Piskies', 'fae', 1, 'craft', 3, '若你击败此敌人，不把它作为战利品，而是把它移到有角色的一格。该角色必须抛弃 1 件物品。'),
  enemy('totem_bear', '图腾熊', 'Totem Bear', 'animal', 1, 'craft', 3, `这头熊凶猛地守护着林地，抵御一切入侵者。${REMAIN}`),
  enemy('knocker', '敲矿精', 'Knocker', 'fae', 1, 'craft', 4, `这个妖精的敲击声可能把人引向巨大的财富，也可能敲响他毁灭的丧钟。抽 1 张冒险牌：若它不符合下面你所适用的条件，就弃掉它。${HE_REMAINS}${L('若它是物品或随从，把它放到这一格。')}${D('若它是敌人或地点，把它放到这一格。')}`),
  enemy('sidhe', '希德', 'Sidhe', 'fae', 1, 'craft', 4, `她会用她那薄纱般的利刃回应任何冒犯。${SHE_REMAINS}${L('若你落败，额外失去 1 条生命。')}${D('若你落败，你被杀死。')}`),
  enemy('sluagh', '斯鲁亚', 'Sluagh', 'fae', 1, 'craft', 4, `这个黑暗妖精正在大地上游荡，搜寻无辜者的灵魂，要把它们带往地狱。${REMAIN}${D('若你被斯鲁亚击败，杀死你的 1 名随从。')}${L('若你被斯鲁亚击败，杀死你的全部随从。')}`),
  enemy('naiad', '那伊阿得', 'Naiad', 'fae', 2, 'craft', 5, `她坐在静水旁，引诱凡人走向末路。${SHE_REMAINS}${L('与那伊阿得灵能战斗时，你的技巧 +2。')}${D('与那伊阿得灵能战斗时，你的技巧 -2。')}`),
  enemy('scythian_unicorn', '斯基泰独角兽', 'Scythian Unicorn', 'animal', 1, 'craft', 5, `凶猛、倔强而纯洁，据说它的角有疗伤之力。若你击败这头独角兽，恢复 1 条生命。${REMAIN}`),
  enemy('servant_of_mab', '玛布的仆从', 'Servant of Mab', 'spirit', 1, 'craft', 6, `这个扭曲命运的存在一心要吞噬命运之线。若你被此敌人击败，失去 1 张天命牌，且其他每名角色按自己的命运之缚结算下面的效果。${REMAIN}${D('失去全部黑暗命运。')}${L('失去全部光明命运。')}`),
  // 波兰语页遭遇编号写 1，英文页写 3（⚠ 见文档）；按技巧敌人惯例记 3
  enemy('verdandi', '薇儿丹蒂', 'Verdandi', 'norn', 1, 'craft', 6, '编织当下命运的诺伦现身，考验你的天命。与她灵能战斗时，用你的命运代替技巧。若你击败薇儿丹蒂，获得 1 张天命牌，而不是把她作为战利品。她会留在这里，直到被击败。'),
  enemy('woodland_drake', '林地幼龙', 'Woodland Drake', 'dragon', 1, 'craft', 6, `若在树林遭遇这条龙，它的攻击骰 +3。${REMAIN}`),
  // 收割者版按灵体录入；林地卡类目里是动物（⚠ 见文档）
  // 林地卡页：It will remain here until defeated（收割者版写的是“直到被杀死”）
  reprint('black_unicorn', WL, 1, { sub: 'animal', text: '若你在灵能战斗中击败黑独角兽，可以把它作为随从而非战利品保留。黑独角兽作为你的随从时，你的力量 +1，技巧 +1。它会留在这里，直到被击败。' }),

  // ---- 陌生人（14） ----
  stranger('archdruid', '大德鲁伊', 'Archdruid', '大德鲁伊在寻找一位促进世界平衡的人。对第一个停在这里的中立角色，他会实现下列愿望之一，然后前往弃牌堆：获得 1 个法术、1 点力量、1 点技巧、1 金币、1 条生命或 1 点命运；或传送到本区域内任意另一格。'),
  stranger('baba_yaga', '芭芭雅嘎', 'Baba Yaga', '一个老妇人露出真面目——她就是最邪恶的女巫芭芭雅嘎。掷 1 颗骰，看看她对你施下什么诅咒。你每有 1 点命运，点数 +1：（1）你被杀死（2–3）变成蟾蜍 3 回合（4）杀死你的 1 名随从（5）弃掉你的 1 件物品（6）失去 1 条生命（7）失去 1 个法术（8 或以上）失去 1 点命运。'),
  reprint('centaur', WL, 1),
  reprint('dryad', WL, 1),
  stranger('faerie_godmother', '妖精教母', 'Faerie Godmother', `这位慈祥的妖精会确保你的命运已定，然后前往弃牌堆。${L('获得 1 点技巧和 1 点光明命运。')}${D('获得 1 点力量和 1 点黑暗命运。')}`),
  reprint('leprechaun_stranger', WL, 1),
  reprint('luck_fairy', WL, 1),
  stranger('oberon', '奥伯龙', 'Oberon', `妖精之王给予你短暂的觐见。${D('获得 1 点力量，并从另一名角色那里拿走 1 名随从或 1 件物品。随后奥伯龙打发你离开，前往弃牌堆。')}${L('失去全部光明命运、失去一半生命（向上取整），并弃掉 1 件物品或 1 名随从。')}`),
  stranger('puck', '帕克', 'Puck', `妖精宫廷的弄臣总爱恶作剧，他可能在跑进弃牌堆之前捉弄你一下。若你无缚或无命运，必须改为选择你自己。被选中的角色变成一只黏糊糊的小蟾蜍 3 回合。${D('选择一名黑暗之缚的角色。')}${L('选择一名光明之缚的角色。')}`),
  stranger('queen_mab', '玛布女王', 'Queen Mab', `反复无常的玛布女王把你的命运撕碎，编织成某种破烂而疯狂的东西，随后消失于弃牌堆。弃掉你的全部天命牌，然后${GAIN_DESTINY}，接着结算下面的效果。${D('你每有 1 点光明命运，失去 1 条生命，并失去全部黑暗命运。')}${L('你每有 1 点黑暗命运，失去 1 条生命，并失去全部光明命运。')}`),
  stranger('titania', '提泰妮娅', 'Titania', `妖精女王以她的光临赐福于你。${L('获得 1 点技巧、2 条生命，并补满法术（按你的技巧）。随后提泰妮娅向你道别，前往弃牌堆。')}${D('失去全部黑暗命运、失去一半生命（向上取整），并弃掉你的全部法术。')}`),
  stranger('toad_king', '蟾蜍王', 'Toad King', '万蟾之王欢迎你来到它的王国。若你是蟾蜍，你恢复原形，并获得 1 点力量或 1 点技巧。若你不是蟾蜍，你变成一只黏糊糊的小蟾蜍 3 回合，蟾蜍王逆时针跳 3 格。'),
  stranger('urdr', '乌尔德', 'Urdr', `${STAYS('过去之诺伦')}她提醒你曾经的模样。结算下面的效果后，移到你的起始格。${L('将你的生命设为你的生命值。')}${D('将你的命运设为你的命运值。')}`),
  stranger('wise_willow', '智慧柳树', 'Wise Willow', '一棵古老的柳树栖居于此，想要交换知识。若你的技巧不低于 5，可以查看冒险牌堆顶的 3 张牌。若你这样做，选 1 张放回牌堆顶、1 张放到牌堆底，并立即遭遇剩下的那张。'),

  // ---- 随从（8） ----
  // 英文页遭遇编号写 1（强制收为随从），波兰语页写 5（⚠ 见文档）
  follower('baba_yagas_hut', '芭芭雅嘎的小屋', "Baba Yaga's Hut", 1, '当你走进小屋，它长出鸡腿开始狂奔！你必须收它为随从。你不掷骰移动，而是必须总是移动 5 格。当你经由桥、木筏或渡船渡过风暴河时，弃掉这名随从。', { enc: 1 }),
  follower('fetch', '生魂替身', 'Fetch', 1, '当你被要求失去 1 条或更多生命、命运、力量或技巧，或弃掉你的 1 件或更多物品、随从或法术时，可以弃掉生魂替身来忽略该效果。'),
  reprint('herbalist', WL, 1),
  follower('kelpie', '凯尔派水马', 'Kelpie', 1, `${L('战斗中把你的技巧值加到你的力量上。')}${D('你可以掷 2 颗骰并相加，决定你能移动多远。')}`),
  follower('leanan', '丽安南', 'Leanan', 1, `这位美丽的妖精渴求你的爱，会成为你的缪斯，同时慢慢吸干你的生命。每当你获得力量或技巧，获得 1 点命运并失去 1 条生命。${D('你的力量 +2。')}${L('你的技巧 +2。')}`),
  follower('piskie_companion', '小精灵伙伴', 'Piskie Companion', 1, `${L('当你花费光明命运重掷骰子时，可以把最终结果 +1。')}${D('当另一名角色花费黑暗命运迫使你重掷骰子时，可以把最终结果 +1。')}`),
  follower('undine', '温蒂妮', 'Undine', 1, `${D('当另一名角色即将经由桥、木筏或渡船渡过风暴河时，你可以弃掉温蒂妮，让他的回合立即结束，不能渡河。')}${L('你可以不进行正常移动，改为弃掉温蒂妮，如同使用木筏一样渡过风暴河。')}`),
  reprint('unicorn', WL, 1),

  // ---- 物品（7） ----
  object('elven_bow', '精灵弓', 'Elven Bow', 1, '战斗中你的力量 +1。若你在战斗中以 2 点或更少的差距落败，改为平局。', { sub: 'weapon', mods: { battle: 1 } }),
  reprint('lucky_charm', WL, 1),
  object('lucky_coin', '幸运币', 'Lucky Coin', 2, `${TRINKET}在你的回合，其他角色不能花费黑暗命运。你可以随时弃掉幸运币，获得 1 金币。`),
  object('personal_journal', '私人日志', 'Personal Journal', 1, `${TRINKET}当你用战利品兑换力量或技巧时，所需的点数减 1。`),
  object('token_of_promise', '承诺信物', 'Token of Promise', 1, `${TRINKET}若你在回合开始时没有命运，可以恢复 1 点命运。你可以随时弃掉此牌，获得 1 点命运。`),
  object('whetstone', '磨刀石', 'Whetstone', 1, `${TRINKET}若你在战斗中使用武器，你的力量 +1。`),

  // ---- 魔法物品（13） ----
  magic('book_of_binding', '缚灵之书', 'Book of Binding', 1, `当你击败一个妖精时，可以不把它作为战利品，而是在此牌上放 1 点黑暗命运或 1 点光明命运，并获得 1 个法术（若技巧允许）。${D('此牌上每有 1 点黑暗命运，你的生命值和命运值各 +1。')}${L('此牌上每有 1 点光明命运，你的法术上限 +1。')}`),
  magic('faerie_wand', '妖精魔杖', 'Faerie Wand', 1, `在你的回合开始时，你可以执行下面的效果。${D('花费 1 点黑暗命运，查看另一名角色的法术，并任选 1 个拿走（若技巧允许）。')}${L('花费 1 点光明命运，获得 1 个法术（若技巧允许）。')}`),
  magic('love_potion', '爱情药水', 'Love Potion', 1, `${TRINKET}你可以随时弃掉此牌，从你所在格的一名角色那里拿走 1 名随从。若失去该随从迫使那名角色抛弃了物品，你也可以拿走其中任意件。`),
  magic('lughs_cloak', '卢格的斗篷', "Lugh's Cloak", 1, '技巧低于 5 的角色不能持有卢格的斗篷。当你遭遇陌生人或事件时，可以选择不受其影响。'),
  magic('mabs_charm', '玛布的护身符', "Mab's Charm", 1, `${TRINKET}你可以花费 1 点黑暗命运，重掷正与另一名角色战斗或灵能战斗的敌人的攻击骰。你可以花费 1 点光明命运，重掷正与你战斗或灵能战斗的敌人的攻击骰。`),
  magic('mask_of_the_moon', '月之面具', 'Mask of the Moon', 1, `${TRINKET}${L('每回合一次，你可以把你的 1 点光明命运翻面。')}${D('每回合一次，你可以把你的 1 点黑暗命运翻面。')}`),
  magic('nuadus_torc', '努阿达的项环', "Nuadu's Torc", 1, '力量低于 5 的角色不能持有努阿达的项环。你的力量 +1。你不会失去力量，也不会变成蟾蜍。', { mods: { str: 1 } }),
  magic('oberons_bow', '奥伯龙之弓', "Oberon's Bow", 1, `这张弓射出的魔法箭能飞越许多里格，百发百中。${D('移动之后，你可以花费 1 点黑暗命运，选择你所在格或 4 格以内的一名角色，该角色失去 1 条生命。')}${L('抛弃此牌。')}`),
  // 善良、邪恶角色都不能持有（CardMods.forbid 只能填一个阵营，引擎需单独处理）
  magic('scales_of_balance', '平衡天秤', 'Scales of Balance', 1, '善良或邪恶角色不能持有平衡天秤。在你的回合开始时，你可以执行下列一项：若你没有法术，获得 1 个法术；把 1 点力量换成 1 点技巧（或反之）；把 1 点命运换成 1 条生命（或反之）。'),
  magic('stone_of_lia_fal', '利亚法尔之石', 'Stone of Lia Fal', 1, '此石蕴含一个天命（抽 1 张天命牌，正面朝上放在此牌上）。你视为拥有此牌上的天命。'),
  magic('sword_of_destiny', '天命之剑', 'Sword of Destiny', 1, '没有天命牌的角色不能持有天命之剑。战斗或灵能战斗中，你的攻击点数 +3。', { sub: 'weapon', mods: { battle: 3, psychic: 3 } }),
  magic('titanias_wand', '提泰妮娅的魔杖', "Titania's Wand", 1, `此魔杖附有一个法术（从法术牌堆抽 1 张，正面朝上放在此牌上）。${L('每轮一次，你可以花费 1 点光明命运施放此牌上的法术而不弃掉它（视为由你施放）。')}${D('抛弃此牌。')}`),
  magic('verdant_talisman', '翠绿护符', 'Verdant Talisman', 1, '只有持有一张传说中的护符，你才能进入烈焰谷。你的生命值和命运值各 +1。'),

  // ---- 地点（12） ----
  place(WL, 'faerie_mound', '妖精丘', 'Faerie Mound', 1, `善良之民（妖精）的神圣墓地。当你拜访妖精丘时，在林地弃牌堆中搜寻 1 张妖精。若你无缚，把那张妖精放到你所在的格子。${L('把它作为战利品拿走。')}${D('把它放到冒险牌堆或林地牌堆顶。')}`),
  place(WL, 'mabs_gate', '玛布之门', "Mab's Gate", 1, '掷 1 颗骰，看看你被传送到哪里。你每有 1 点命运，可以把点数 +1：（1–2）深渊（3–4）黑骑士（5–6）森林（7–8）留在这里（9–10）玛布的巢穴（11 或以上）烈焰谷。'),
  place(WL, 'oberons_gate', '奥伯龙之门', "Oberon's Gate", 1, `若你无缚，传送到森林。否则，在你的下一回合不进行正常移动，改为结算下面的效果。${D('你可以传送到内域以外任意一处有正面朝上敌人的格子。')}${L(LEFT_TELEPORTS)}`),
  reprint('pool_of_fortitude', WL, 1),
  reprint('pool_of_fortune', WL, 1),
  place(WL, 'riddle_stone', '谜语石', 'Riddle Stone', 1, '你可以掷与你技巧值等量的骰子。每掷出一对相同的点数，抽 1 个法术，然后弃到你的法术上限，随后谜语石崩解，置入弃牌堆。若你没有掷出任何对子，弃掉你的全部法术，谜语石留在这一格。'),
  reprint('rune_gate', WL, 2),
  // 英文页“你左边的角色”，波兰语页写“右边”（⚠ 见文档）
  place(WL, 'titanias_gate', '提泰妮娅之门', "Titania's Gate", 1, `若你无缚，传送到森林。否则，在你的下一回合不进行正常移动，改为结算下面的效果。${L('你可以传送到内域以外任意一处有正面朝上物品的格子。')}${D(LEFT_TELEPORTS)}`),
  place(WL, 'tranquil_glade', '宁静空地', 'Tranquil Glade', 1, `${STAYS('宁静空地')}你可以放弃下一回合，将生命恢复至你的生命值。`),
  place(WL, 'urdarbrunnr', '兀尔德之泉', 'Urdarbrunnr', 1, `诺伦三女神在这口泉边纺织万物的命运。你可以花费 5 点光明命运或 5 点黑暗命运，${GAIN_DESTINY}。${D('选择一名角色，他失去 1 点光明命运，你获得 1 点黑暗命运。')}${L('选择一名角色，他失去 1 点黑暗命运，你获得 1 点光明命运。')}`),
  reprint('well_of_life', WL, 1),
];

// ======================= 冒险牌（10 张） =======================
const ADVENTURE_DECK: CardDef[] = [
  event(ADV, 'faerie_host', '妖精大军', 'Faerie Host', 2, '一支伟大而荣耀的妖精大军从林地开拔而出，带来许多奇迹与危险。从林地牌堆顶拿 10 张牌，不看也不改变顺序，放到冒险牌堆顶。随后弃掉此牌。', NEEDS),
  event(ADV, 'faerie_trod_adv', '妖精小径', 'Faerie Trod', 2, FAERIE_TROD, NEEDS),
  // 只涉及命运，推断没有林地限定图标（⚠ 见文档）
  event(ADV, 'master_of_fate', '命运主宰', 'Master of Fate', 2, '世界的命运交由你来决定。所有角色各获得 1 点黑暗命运或 1 点光明命运，由你决定每名角色获得哪一种。随后弃掉此牌。'),
  // 地点但遭遇编号 1（英文、波兰语卡页一致）
  place(ADV, 'faerie_glade', '妖精空地', 'Faerie Glade', 2, '妖精们栖居于此，邀你加入他们疯狂而欢乐的舞蹈。遭遇时，抽 1 张林地牌放到这一格。', { enc: 1, ...NEEDS }),
  place(ADV, 'faerie_gate', '妖精之门', 'Faerie Gate', 2, `若你无缚，改为传送到妖精环。${L('传送到本区域内任意另一格。')}${D(LEFT_TELEPORTS)}`, NEEDS),
];

// ======================= 法术（5 张） =======================
const SPELL_DECK: CardDef[] = [
  spell('cut_the_thread', '断线术', 'Cut the Thread', 3, '在另一名角色花费命运时，对其施放', `${L('该点命运的效果被取消，你恢复全部命运。')}${D('该点命运的效果被取消，该角色失去全部命运。')}`),
  spell('forge_destiny', '铸命术', 'Forge Destiny', 1, '在任意角色的回合开始时，对其施放', `${L('支付 2 点光明命运，让该角色抽 1 张天命牌。')}${D('支付 2 点黑暗命运，迫使该角色弃掉他的 1 张天命牌。')}`),
  spell('rejuvenation', '回春术', 'Rejuvenation', 1, '在你的回合开始时对自己施放', '将生命恢复至你的生命值，并将命运恢复至你的命运值。然后你可以弃掉你的任意件物品、随从或法术。'),
];

// ======================= 路途牌（20 张） =======================
const PATH_DECK: CardDef[] = [
  path('clear_path', '坦途', 'Clear Path', '掷移动骰时，你可以掷 2 颗骰并相加，决定你能移动多远。', `${AT_MEETING}移到林地和内域以外的任意一格。`),
  path('dangerous_path', '险途', 'Dangerous Path', '战斗和灵能战斗中，你的攻击点数 -2。', `${AT_MEETING}以战斗或灵能战斗与玛布女王交战，她的力量和技巧都是 10。若你击败她，${GAIN_DESTINY}。然后移到术士洞穴。`),
  path('ill_fated_path', '不祥之途', 'Ill-fated Path', '你不能获得或恢复命运。', `${AT_MEETING}若你的命运不少于你的命运值，${GAIN_DESTINY}。`),
  path('mages_path', '法师之途', "Mage's Path", '你的技巧 +2。', `${AT_MEETING}在战斗中与玛布女王交战，她的力量等于你技巧的两倍。若你击败她，${GAIN_DESTINY}。`, { mods: { craft: 2 } }),
  path('mystic_path', '秘法之途', 'Mystic Path', '在你的回合开始时，若你没有法术，可以抽 1 个法术（若技巧允许）。', `${AT_MEETING}在灵能战斗中与玛布女王交战，她的技巧为 6。若你击败她，抽 3 个法术，然后弃到你的法术上限。`),
  path('path_of_burdens', '重负之途', 'Path of Burdens', '你的物品携带上限 -2。', `${AT_MEETING}你可以弃掉 1 件魔法物品，${GAIN_DESTINY}。然后移到外域的任意一格。`, { mods: { capacity: -2 } }),
  path('path_of_folly', '愚行之途', 'Path of Folly', '每当你掷 1 颗或更多骰子，结果 -1（最低为 1）。', `${AT_MEETING}${GAIN_DESTINY}。然后移到外域或中域的任意一格。`),
  path('path_of_fortune', '财运之途', 'Path of Fortune', '你掷移动骰掷出 4、5 或 6 时，可以获得 1 金币。', `${AT_MEETING}你可以支付 5 金币，${GAIN_DESTINY}。`),
  path('path_of_glory', '荣耀之途', 'Path of Glory', '每当你在战斗或灵能战斗中获胜，恢复 1 条生命或恢复 1 点命运。', `${AT_MEETING}你可以弃掉 3 张战利品，${GAIN_DESTINY}。`),
  path('path_of_greed', '贪婪之途', 'Path of Greed', '你的物品携带上限 +2。', `${AT_MEETING}从另一名角色那里拿走 1 件物品或他的全部金币。然后移到城市。`, { mods: { capacity: 2 } }),
  path('path_of_respite', '休憩之途', 'Path of Respite', '你可以放弃你的回合，恢复至多 2 条生命。', `${AT_MEETING}失去生命直到只剩 1 条，并${GAIN_DESTINY}。然后移到酒馆。`),
  path('path_of_wisdom', '智慧之途', 'Path of Wisdom', '用战利品兑换力量或技巧时，所需的点数减 1。', `${AT_MEETING}获得 1 点力量或 1 点技巧。`),
  path('path_of_the_determined', '坚毅之途', 'Path of the Determined', '你不进行正常移动，每回合只移动 1 格。', `${AT_MEETING}${GAIN_DESTINY}和 1 张护符。然后移到威能之门。`),
  path('path_of_the_seelie', '光明宫廷之途', 'Path of the Seelie', '在你的回合开始时，你可以恢复 1 点光明命运。', `${AT_MEETING}在战斗中与奥伯龙王交战，他的力量为 7，你每有 1 点光明命运，他的力量 +1。若你击败他，${GAIN_DESTINY}。`),
  path('path_of_the_unseelie', '黑暗宫廷之途', 'Path of the Unseelie', '在你的回合开始时，你可以恢复 1 点黑暗命运。', `${AT_MEETING}在灵能战斗中与提泰妮娅女王交战，她的技巧为 7，你每有 1 点黑暗命运，她的技巧 +1。若你击败她，${GAIN_DESTINY}。`),
  path('runebound_path', '符文缚途', 'Runebound Path', '你不能施放法术。除谕令术外，任何法术都不会影响你。', `${AT_MEETING}每名角色弃掉他的全部法术。若因此弃掉了 3 个或更多法术，${GAIN_DESTINY}。然后移到任意一处符文格。`),
  path('secret_path', '隐秘之途', 'Secret Path', '你可以回避力量或技巧为 5 或以上的生物。', `${AT_MEETING}移到林地以外的任意一处树林。`),
  path('vile_path', '污秽之途', 'Vile Path', '你不能获得或恢复生命。', `${AT_MEETING}若你的生命不少于你的生命值，${GAIN_DESTINY}。然后移到诅咒林地。`),
  path('warriors_path', '战士之途', "Warrior's Path", '你的力量 +2。', `${AT_MEETING}在灵能战斗中与玛布女王交战，她的技巧等于你力量的两倍。若你击败她，${GAIN_DESTINY}。`, { mods: { str: 2 } }),
  path('wyrd_path', '宿命之途', 'Wyrd Path', '抽 1 张天命牌放在此牌上。只要你还在这条路途上，你就视为拥有这张天命。', `${AT_MEETING}你可以支付 4 点命运，获得此牌上的天命。`),
];

// ======================= 天命牌（14 张：光明 7、黑暗 7） =======================
const DESTINY_DECK: CardDef[] = [
  // 光明天命
  destiny('the_blessed', '蒙福者', 'The Blessed', 'light', '你的生命值 +1，命运值 +1。当有角色祈祷时，你可以恢复 1 点光明命运。每轮一次，当你在战斗或灵能战斗中落败时，可以花费 1 点光明命运，改为平局。“武器无法刺穿你神圣的肉身，黑暗灵体的折磨对你如流水般滑过。”'),
  destiny('the_champion', '勇者', 'The Champion', 'light', '你的力量 +1，命运值 +1。当有角色在战斗或灵能战斗中掷出 6 作为攻击骰时，你可以恢复 1 点光明命运。在战斗或灵能战斗中，你可以花费 1 点光明命运，掷 2 颗骰并相加作为你的攻击骰。“无论是力量还是魔法的较量，都没有敌人能挡住你的去路。”', { mods: { str: 1 } }),
  destiny('the_enlightened', '开悟者', 'The Enlightened', 'light', '你的技巧 +1，命运值 +1。当有角色成功施放法术时，你可以恢复 1 点光明命运。在你的回合开始时，你可以花费 1 点光明命运抽 1 个法术，然后弃到你的法术上限。“奥秘知识将充满你的心智，力量永远在你的血脉中奔涌。”', { mods: { craft: 1 } }),
  destiny('the_fated', '天选者', 'The Fated', 'light', '你的技巧 +1，命运值 +1。当另一名角色恢复或获得 1 点或更多命运时，你可以恢复 1 点光明命运。你可以把光明命运当作黑暗命运花费，也可以把黑暗命运当作光明命运花费。“你的命运由你自己掌握，随你处置。”', { mods: { craft: 1 } }),
  destiny('the_noble', '高贵者', 'The Noble', 'light', '你的力量 +1，命运值 +1。当有随从被抽出时，你可以恢复 1 点光明命运。当另一名角色弃掉或抛弃随从时，你可以花费光明命运拿走那名随从。“你高尚的行为将响彻大地，众人将聚集在你的旗帜下。”', { mods: { str: 1 } }),
  destiny('the_wealthy', '富有者', 'The Wealthy', 'light', '你的力量 +1，命运值 +1。当有角色获得 1 金币或更多时，你可以获得 1 点光明命运。你可以把光明命运当作金币花费。“你将再不缺金币，财富随处可得。”', { mods: { str: 1 } }),
  destiny('the_wise', '智者', 'The Wise', 'light', '你的技巧 +1，命运值 +1。当有事件被抽出时，你可以恢复 1 点光明命运。抽冒险牌时，你可以花费 1 点光明命运，弃掉其中任意张，再抽等量的牌，这些牌你必须遭遇。“你将日益明辨睿智，跻身当世最伟大的贤者与先知之列。”', { mods: { craft: 1 } }),
  // 黑暗天命
  destiny('the_cursed', '受诅者', 'The Cursed', 'dark', '你的力量 +1，命运值 +1。当另一名角色花费黑暗命运迫使某名角色重掷刚掷出的骰子时，你可以恢复 1 点黑暗命运。当有角色花费光明命运重掷骰子时，你可以花费 1 点黑暗命运取消这次重掷，那点光明命运作废。“厄运将尾随你，折磨每一个挡你路的人。”', { mods: { str: 1 } }),
  destiny('the_divisive', '离间者', 'The Divisive', 'dark', '你的技巧 +1，命运值 +1。当你获得随从时，可以恢复 1 点黑暗命运。每轮一次，你可以花费 1 点黑暗命运，迫使一名角色抛弃 1 名由你选择的随从。“你阴险的言辞将使听众分裂，友谊崩塌，忠诚消磨。”', { mods: { craft: 1 } }),
  destiny('the_doomed', '厄运者', 'The Doomed', 'dark', '你的力量 +1，命运值 +1。当另一名角色在战斗或灵能战斗中落败时，你可以恢复 1 点黑暗命运。当有角色恢复或获得 1 条或更多生命时，你可以花费 1 点黑暗命运，让他恢复或获得的生命数 -1。“死亡将追随你，所到之处尸横遍野。”', { mods: { str: 1 } }),
  destiny('the_dreaded', '骇人者', 'The Dreaded', 'dark', '你的力量 +1，命运值 +1。当你在战斗或灵能战斗中获胜时，可以恢复 1 点黑暗命运。当你即将与一名角色战斗或灵能战斗时，可以花费 1 点黑暗命运，迫使他失去 1 条生命。“即使勇者也会躲避你，其余人更是望风而逃。”', { mods: { str: 1 } }),
  destiny('the_immortal', '不朽者', 'The Immortal', 'dark', '你的生命值 +1，命运值 +1。当另一名角色恢复或获得 1 条或更多生命时，你可以恢复 1 点黑暗命运。每轮一次，你可以花费 1 点黑暗命运，防止失去 1 条生命。“你将为永葆青春做下黑暗的交易，眼看周遭的世界老去、死亡。”'),
  destiny('the_vagabond', '流浪者', 'The Vagabond', 'dark', '你的技巧 +1，命运值 +1。当有角色移动时掷出 1，你可以恢复 1 点黑暗命运。当有角色即将掷移动骰时，你可以花费 1 点黑暗命运，替他选定点数，而不掷骰。“你将浪迹天涯，无处为家，没有朋友，孑然一身。”', { mods: { craft: 1 } }),
  destiny('the_void', '虚无者', 'The Void', 'dark', '你的技巧 +1，命运值 +1。当另一名角色成功施放法术时，你可以恢复 1 点黑暗命运。当另一名角色施放法术时，你可以花费 1 点黑暗命运使该法术无效（谕令术除外）。“你将成为魔法织锦上的一个空洞，法师与女术士都会诅咒你的存在。”', { mods: { craft: 1 } }),
];

// ======================= 替代结局（3 张） =======================
const ENDINGS: CardDef[] = [
  // 明置（Revealed）；需要同时使用地下城、高地、城市、林地四个扩展
  c(ENDING, 'end_wanderlust', 'event', '漫游癖', 'Wanderlust', 1,
    '使用此替代结局时，必须同时使用地下城、高地、城市和林地扩展。' +
    '开局时不按常规设置路途牌堆，而是把路途牌堆洗混放在此牌旁边。每当角色进入地下城、高地、城市或林地时，从路途牌堆顶抽 1 张路途牌。' +
    '持有路途牌的角色第一次结算宝藏室、鹰王之巢、市镇广场或天命之约时，把他当前的路途牌面朝下放在自己的游戏区，而不是弃掉。' +
    '角色被杀死时，保留他所有面朝下的路途牌。' +
    '第一个带着 3 张或更多面朝下路途牌到达谕令王冠的角色获胜！'),
  // 标准（Standard）；需要使用林地扩展的其余部分
  c(ENDING, 'end_war_of_seasons', 'event', '四季之战', 'War of Seasons', 1,
    '使用此替代结局时，必须同时使用林地扩展的其余部分。' +
    '第一个到达谕令王冠的角色在此牌上放 1 点黑暗命运或 1 点光明命运。然后每名角色失去全部黑暗命运和光明命运，把它们放到此牌上，并移到森林。到达谕令王冠的角色不遭遇森林，而是获得 1 点命运并再行动一个回合。' +
    '若角色到达天命之约时此牌上有任何命运，他不结算路途牌上的天命效果，而是必须在战斗中攻击奥伯龙，或在灵能战斗中攻击提泰妮娅。若他落败，失去全部命运，移到森林并结束回合。' +
    '奥伯龙力量 10，此牌上每有 1 点黑暗命运，他的力量 +1。提泰妮娅技巧 10，此牌上每有 1 点光明命运，她的技巧 +1。' +
    '第一个击败奥伯龙或提泰妮娅的角色获胜！'),
  // 暗置（Hidden）
  c(ENDING, 'end_judged_by_fate', 'event', '命运审判', 'Judged by Fate', 1,
    '翻开此牌时，内域中的所有角色都被传送到威能之门，你的回合立即结束。本局余下时间里，角色不能进入内域。' +
    '每名角色在自己的回合开始时要掷 1 颗骰，看看自己的遭遇；他每有 1 点命运，点数 +1：（1–2）他被杀死（3–4）他失去 1 条生命（5–6）他失去全部命运（7 或以上）他失去 1 点命运。' +
    '最后存活的角色获胜！'),
];

export const WOODLAND_CARDS: CardDef[] = [...WOODLAND_DECK, ...ADVENTURE_DECK, ...SPELL_DECK, ...PATH_DECK, ...DESTINY_DECK, ...ENDINGS];

/** 明置专用的结局（左上角印有明置图标，暗置变体要移除） */
export const WOODLAND_REVEALED_ONLY: string[] = ['end_wanderlust'];
/** 暗置专用的结局（左上角印有暗置图标，明置变体要移除） */
export const WOODLAND_HIDDEN_ONLY: string[] = ['end_judged_by_fate'];
/** 结局需要同时启用的扩展（pack id）。规则书：“Unless specified on the card”，其余结局单独可用 */
export const WOODLAND_ENDING_REQUIRES: Record<string, string[]> = {
  end_wanderlust: ['dungeon', 'highland', 'city', 'woodland'],
  end_war_of_seasons: ['woodland'],
};

/** 天命牌的光明 / 黑暗 */
export const WOODLAND_DESTINY_SIDE: Record<string, 'light' | 'dark'> = Object.fromEntries(
  DESTINY_DECK.map((x) => [x.id, x.name.endsWith('（光明）') ? 'light' : 'dark']),
);

/** 带命运之缚效果（☀ / ☾）的牌 */
export const WOODLAND_FATEBOUND: string[] = WOODLAND_CARDS.filter((x) => x.text.includes(LIGHTBOUND) || x.text.includes(DARKBOUND)).map((x) => x.id);

/** 【饰品】牌（不占携带上限） */
export const WOODLAND_TRINKETS: string[] = WOODLAND_CARDS.filter((x) => x.text.startsWith(TRINKET)).map((x) => x.id);

// ======================= 角色（5） =======================
export const WOODLAND_CHARACTERS: CharacterDef[] = [
  {
    id: 'ancient_oak', pack: 'woodland', name: '古橡', en: 'Ancient Oak',
    str: 3, craft: 2, life: 4, fate: 2, align: 'neutral', start: 'o22', spells: 0,
    abilities: [
      '你开局在角色卡上放 1 个生长标记（共 5 个，红 / 蓝两面），任选一面朝上。',
      '每当你上交战利品换取 1 点力量或技巧时，可以改为在角色卡上放 1 个生长标记。角色卡上最多 5 个生长标记。',
      '角色卡上每有 1 个生长标记，你的生命值 +1；每个红面朝上的生长标记使你的力量值 +1；每个蓝面朝上的生长标记使你的技巧值 +1。',
      '在你的回合开始时，你可以把生长标记翻到任意一面。',
      '当你在树林或森林结束回合时，可以恢复 1 条生命或恢复 1 点命运。',
      '你不能使用盔甲或武器。',
    ],
  },
  {
    id: 'leywalker', pack: 'woodland', name: '地脉行者', en: 'Leywalker',
    str: 1, craft: 5, life: 4, fate: 3, align: 'neutral', start: 'm0', spells: 0,
    abilities: [
      '你开局在角色卡上放 3 个传送门标记。',
      '每当不在内域的角色施放法术时，你可以把角色卡上的 1 个传送门标记放到他所在的格子。',
      '你可以不进行正常移动，改为传送到任意一处有你的传送门标记的格子。移动之后，把那个传送门标记放回你的角色卡。',
      '每当你停在符文格和 / 或有你的传送门标记的格子时，可以获得 1 个法术（若技巧允许）。',
      '当你即将战斗时，可以弃掉 1 个法术，在这场战斗中用你的技巧代替力量。',
    ],
  },
  {
    id: 'scout', pack: 'woodland', name: '斥候', en: 'Scout',
    str: 3, craft: 3, life: 4, fate: 3, align: 'good', start: 'o8', spells: 0,
    abilities: [
      '你开局在角色卡上放 5 个隐秘小径标记。',
      '当你抽到敌人、陌生人或地点时，可以把角色卡上的 1 个隐秘小径标记放到那张牌上。若你这样做，额外抽 1 张牌放到你所在的格子。',
      '你可以选择不遭遇放有隐秘小径标记的牌。其他角色不能遭遇放有隐秘小径标记的牌，但这些牌仍算作该格正面朝上的牌。若放有隐秘小径标记的牌从所在格移走，把标记放回你的角色卡。',
      '你掷移动骰时，可以把点数 +1。',
      '你在深渊、峭壁或森林可以不掷骰，除非你想掷。若你选择掷骰，必须接受结果。',
    ],
  },
  {
    id: 'spider_queen', pack: 'woodland', name: '蛛后', en: 'Spider Queen',
    str: 2, craft: 4, life: 4, fate: 3, align: 'evil', start: 'm4', spells: 0,
    abilities: [
      '你开局在角色卡上放 6 个蜘蛛标记（一面是蛛网，一面是爬蛛）。',
      '在你的回合开始时，你可以把角色卡上的 1 个蜘蛛标记以蛛网面朝上放到任意一处有角色的格子。',
      '当你进入有蛛网标记的格子时，可以立即结束移动。当其他角色进入有蛛网标记的格子时，必须立即结束移动。每当有角色在有蛛网标记的格子结束移动时，把该标记翻到爬蛛面。',
      '每当有角色在有爬蛛标记的格子掷骰时，你可以把该格上的 1 个爬蛛标记放回你的角色卡，让那次掷骰结果 +1 或 -1（最低为 1）。',
    ],
  },
  {
    id: 'totem_warrior', pack: 'woodland', name: '图腾战士', en: 'Totem Warrior',
    str: 3, craft: 3, life: 4, fate: 2, align: 'neutral', start: 'o22', spells: 0, items: ['p_axe'],
    abilities: [
      '你开局从购买牌堆拿 1 把斧头。',
      '当你在战斗或灵能战斗中击败敌人时，在角色卡上放 1 个图腾之灵标记。角色卡上最多 3 个图腾之灵标记。',
      '战斗或灵能战斗掷骰之后，你可以弃掉角色卡上的 1 个图腾之灵标记，使攻击点数 +1。',
      '在你的回合开始时，你可以弃掉角色卡上的 1 个图腾之灵标记，恢复 1 条生命、恢复 1 点命运，或获得 1 个法术（若技巧允许）。',
    ],
  },
];
