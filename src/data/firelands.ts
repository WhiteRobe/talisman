// 扩展：The Firelands（火域，2013，小盒，无新版图）。来源：docs/research-expansions.md Part J。
//
// 张数核对（与 R4 规则单组件表、Galakta 波兰语逐张清单《Kraina Ognia》、俄语数字版 wiki 一致）：
//   冒险牌堆 adventure：  64 种 / 81 张（事件 21、敌人 15、陌生人 7、魔法物品 13、物品 10、随从 8、地点 7）
//   法术牌堆 spell：      15 种 / 19 张
//   地形牌 terrain：      10 种 / 19 张（废墟 3、沙漠 3、树林 2、峭壁 2、森林 2、丘陵 2、田野 2、平原 1、礼拜堂 1、墓地 1）
//   替代结局 ending：      3 张（id 前缀 end_）
//   角色：                 4 名
//   火域标记（Fireland token）：34 个（FIRELANDS_TOKENS）
// 卡面文字取自 talismanwiki.com 的 R4 卡牌页（火域卡类目，96 页齐全），波兰语 wiki 与俄语 wiki 交叉核对。
// talismanwiki 的张数含其他扩展的同名牌（Leper 2 = 收割者 1 + 火域 1；Flying Carpet 同；Ruins 地形 4 = 火域 3 + 先驱者 1），这里只记火域的张数。
//
// 文字约定：
//   - 卡面带防火符号（Fireproof）的牌，文字前加【防火】（FIREPROOF；列表见 FIRELANDS_FIREPROOF）。防火牌不受焚毁效果影响。
//   - 卡面印有 Trinket 关键字的牌，文字前加【饰品】（不占携带上限）。
//   - “焚毁（Burn）”= 把牌移出游戏放回盒中，之后的效果不再与它互动（除非另有说明）。
//   - 伊夫利特敌人是“力量/技巧”敌人：str 与 craft 同值，either: true（可选战斗或灵能战斗；战利品可换力量或技巧）。
//   - 贵族伊夫利特（Noble Ifrit，卡面颜色区分，不是文字）：持续效果直到被击败，见 FIRELANDS_NOBLE_IFRIT。
//   - 地形牌（Terrain）放在格子上时，该格的名字和文字被地形牌取代；地形牌文字直接取自版图同名格（FIRELANDS_TERRAIN_KIND）。
//
// id 约定：
//   - 与已有牌同名同效果的重印牌：原 id 加 '_x'（文字 / 中文名直接取自原牌）：麻风病人、飞毯（收割者）。
//   - 地形牌 id 前缀 'terrain_'（与版图格同名，避免与冒险牌 / 格子种类混淆）。

import type { CardDef, CardType, CharacterDef, DeckId, RegionId } from './types';
import { REAPER_CARDS } from './reaper';
import { SPACES } from './board';

type Opt = Partial<Pick<CardDef, 'sub' | 'enc' | 'str' | 'craft' | 'when' | 'mods' | 'either'>>;

function c(deck: DeckId, id: string, type: CardType, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return { id, pack: 'firelands', deck, type, name, en, copies, text, ...opt };
}

const ADV: DeckId = 'adventure';
const SPELL: DeckId = 'spell';
const TERRAIN: DeckId = 'terrain';
const ENDING: DeckId = 'ending';

/** 防火符号 / 饰品关键字 */
export const FIREPROOF = '【防火】';
const F = (t: string) => FIREPROOF + t;
const TRINKET = '【饰品】';
const STAR = '★';

const HE_REMAINS = '他会留在这里，直到被杀死。';
const SHE_REMAINS = '她会留在这里，直到被杀死。';
const REMAIN = '它会留在这里，直到被杀死。';
const FULL_SPELLS = '按当前技巧将法术补满至上限';
/** 饰品“放到某格、付费取回”的固定句式 */
const PARK = (space: string, cost: string) => `然后把此牌放到${space}格；若不能，改为弃掉此牌。除非${cost}，否则你不能从${space}拿走此牌。`;

function event(id: string, name: string, en: string, copies: number, text: string): CardDef {
  return c(ADV, id, 'event', name, en, copies, text, { enc: 1 });
}
/** 伊夫利特：元素，力量/技巧同值，遭遇编号 1，全部防火 */
function ifrit(id: string, name: string, en: string, copies: number, val: number, text: string): CardDef {
  return c(ADV, id, 'enemy', name, en, copies, F(text), { sub: 'elemental', str: val, craft: val, either: true, enc: 1 });
}
function stranger(id: string, name: string, en: string, text: string): CardDef {
  return c(ADV, id, 'stranger', name, en, 1, text, { enc: 4 });
}
function follower(id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(ADV, id, 'follower', name, en, copies, text, { enc: 5, ...opt });
}
function object(id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(ADV, id, 'object', name, en, copies, text, { enc: 5, ...opt });
}
function magic(id: string, name: string, en: string, text: string, opt: Opt = {}): CardDef {
  return c(ADV, id, 'magic', name, en, 1, text, { enc: 5, ...opt });
}
function place(id: string, name: string, en: string, text: string, opt: Opt = {}): CardDef {
  return c(ADV, id, 'place', name, en, 1, text, { enc: 6, ...opt });
}
function spell(id: string, name: string, en: string, copies: number, when: string, text: string): CardDef {
  return c(SPELL, id, 'spell', name, en, copies, `${when}。${text}`, { when });
}

/** 重印牌：从已有内容包取名字 / 文字 / 属性，换成火域的 id 和张数 */
const SOURCES: CardDef[] = [...REAPER_CARDS];
function reprint(srcId: string, copies: number, id = `${srcId}_x`): CardDef {
  const src = SOURCES.find((x) => x.id === srcId);
  if (!src) throw new Error(`firelands reprint: unknown card ${srcId}`);
  const { price: _price, needsBoard: _nb, ...rest } = src;
  return { ...rest, id, pack: 'firelands', deck: ADV, copies };
}

// ======================= 规则常量 =======================
/** 火域标记总数（规则单组件表）；“烈焰蔓延”结局在场时不限数量 */
export const FIRELANDS_TOKENS = 34;
/** 每格最多 1 个火域标记（“烈焰蔓延”结局在场时可叠放多个） */
export const FIRELANDS_TOKENS_PER_SPACE = 1;
/** 在有火域标记的格子结束回合：失去 1 条生命（“烈焰蔓延”：每个标记 1 条） */
export const FIRELANDS_TOKEN_DAMAGE = 1;
/** 不能放火域标记 / 地形牌的区域 */
export const FIRELANDS_NO_TOKEN_REGIONS: RegionId[] = ['inner', 'crown'];
/** 城市扩展版图上不能放地形牌的格子种类（监狱、城镇广场） */
export const FIRELANDS_NO_TERRAIN_KINDS: string[] = ['jail', 'town_square'];
/** 伊夫利特入侵（Ifrit Invasion）的骰表：1–6 → 格子种类；该格已被地形牌覆盖（不在版图上）则重掷 */
export const FIRELANDS_INVASION_TABLE: string[] = ['castle', 'village', 'tavern', 'chapel', 'graveyard', 'sentinel'];
/** 地形变换（Terramorph）的骰表：1–6 → 地形种类 */
export const FIRELANDS_TERRAMORPH_TABLE: string[] = ['desert', 'crags', 'forest', 'hills', 'fields', 'woods'];

// ======================= 冒险牌（81 张） =======================
const ADVENTURE_DECK: CardDef[] = [
  // ---- 事件（21 张，12 种；遭遇编号 1） ----
  event('rise_of_the_phoenix', '凤凰重生', 'Rise of the Phoenix', 1,
    F('凤凰涅槃而起，为大地带来新生。任选其一：所有角色将生命全部恢复；所有角色将命运全部恢复；把所有被焚毁的牌洗回各自的牌堆。')),
  event('sandstorm', '沙暴', 'Sandstorm', 1,
    '一场猛烈的沙暴把此格掩埋在黄沙之下。在此格放置 1 张沙漠地形牌。随后沙暴消散，置入弃牌堆。'),
  event('emerging_volcano', '火山涌现', 'Emerging Volcano', 1,
    F('一整座被烈焰环绕的山峰破土而出。在此格放置 1 张峭壁地形牌和 1 个火域标记。然后弃掉此牌。')),
  event('flame_rift', '烈焰裂隙', 'Flame Rift', 5,
    F('大地裂开，把烈焰和伊夫利特释放到世间。焚毁此格中的全部冒险牌，以及冒险牌堆顶的 3 张牌。在此格放置 1 个火域标记。随后大地合拢，烈焰裂隙置入弃牌堆。')),
  event('ifrit_invasion', '伊夫利特入侵', 'Ifrit Invasion', 3,
    F('掷 1 颗骰决定入侵发生在哪里：（1）城堡（2）村庄（3）酒馆（4）礼拜堂（5）墓地（6）哨兵。在该格放置 1 个火域标记和 1 张废墟地形牌。若该格已不在版图上，重掷。随后入侵大军开拔，置入弃牌堆。')),
  event('magma_storm', '岩浆风暴', 'Magma Storm', 1,
    F('岩浆从天而降，把世界化为灰烬。焚毁本区域内所有正面朝上的牌，以及冒险牌堆顶的 6 张牌。随后风暴平息，置入弃牌堆。')),
  event('eruption', '火山喷发', 'Eruption', 1,
    F('大地迸裂，喷出熔岩和毒烟。每名身处有火域标记格子的角色必须失去 1 条生命，并焚毁他的 1 张牌。若场上没有火域标记，在每名角色所在的格子各放置 1 个火域标记。随后喷发平息，置入弃牌堆。')),
  event('ifrit_hoard', '伊夫利特宝库', 'Ifrit Hoard', 2,
    F('翻开冒险牌堆顶的 5 张牌。你可以拿走其中翻出的任意物品。焚毁其余的牌。若没有翻出任何物品，在你所在的格子放置 1 个火域标记。')),
  event('mirage', '海市蜃楼', 'Mirage', 2,
    '由你左边的角色掷 1 颗骰，并把你朝任意方向移动相应格数。你遭遇你停下的格子。随后海市蜃楼消散，置入弃牌堆。'),
  event('restoring_rains', '复苏之雨', 'Restoring Rains', 2,
    '一场细雨让大地重焕生机。从你所在区域的一格弃掉 1 个火域标记。然后你所在区域内的所有角色恢复 1 条生命，随后细雨流走，置入弃牌堆。'),
  event('temple_in_flames', '神殿陷入火海', 'Temple in Flames', 1,
    F('伊夫利特把怒火倾泻到宏伟的神殿上。在神殿格放置 1 个火域标记和 1 张废墟地形牌。然后弃掉此牌。')),
  event('city_in_flames', '城市陷入火海', 'City in Flames', 1,
    F('伊夫利特围攻城市，城门化为冒烟的瓦砾。在城市格放置 1 个火域标记和 1 张废墟地形牌。然后弃掉此牌。')),

  // ---- 敌人（15 张，10 种） ----
  // 伊夫利特（元素，力量/技巧，遭遇编号 1，防火）；前 6 种是贵族伊夫利特
  ifrit('ifrit_sultan', '伊夫利特苏丹', 'Ifrit Sultan', 1, 8,
    `回合开始时与伊夫利特苏丹在同一区域的角色，必须在自己所在的格子放置 1 个火域标记，或焚毁他的 1 张牌。伊夫利特苏丹被击败时，移除本区域内的全部火域标记。${HE_REMAINS}`),
  ifrit('ifrit_sultana', '伊夫利特女苏丹', 'Ifrit Sultana', 1, 8,
    `美丽而可怖的伊夫利特女苏丹已把这个世界当作她的玩物。每名角色在自己的回合开始时，必须抽冒险牌堆顶的 1 张牌：若该牌防火，把它放回牌堆顶；否则焚毁它。${SHE_REMAINS}`),
  ifrit('ifrit_sheikh', '伊夫利特酋长', 'Ifrit Sheikh', 1, 6,
    `每当有角色抽到名字中带有“伊夫利特”的敌人，他必须在离酋长最近、且没有火域标记的格子放置 1 个火域标记。若有 2 格同样近，由该角色选择。${HE_REMAINS}`),
  ifrit('ifrit_emir', '伊夫利特埃米尔', 'Ifrit Emir', 1, 7,
    `伊夫利特埃米尔以高超的谋略统领火域大军。所有其他正面朝上、名字中带有“伊夫利特”的敌人，攻击骰点数 +1。${HE_REMAINS}`),
  ifrit('ifrit_shapeshifter', '伊夫利特变形者', 'Ifrit Shapeshifter', 1, 5,
    `每当有敌人牌被焚毁，在此牌上放置 1 个命运标记。此牌上每有 1 个命运标记，变形者的攻击骰点数 +1。若此牌上没有命运标记，你不能遭遇伊夫利特变形者。${REMAIN}`),
  ifrit('ifrit_sorceress', '伊夫利特女术士', 'Ifrit Sorceress', 1, 4,
    `伊夫利特女术士誓要把地表世界的全部秘法知识化为灰烬。本区域内的角色在施放法术之前，必须焚毁他的另外 1 个法术，以及法术牌堆顶的 1 张牌。${SHE_REMAINS}`),
  ifrit('ifrit_envoy', '伊夫利特使者', 'Ifrit Envoy', 1, 4,
    '当你遭遇伊夫利特使者时，可以支付 1 金币，把他移到你所在区域内的另一名角色那里，该角色随后必须弃掉他的 1 名随从。'),
  ifrit('ifrit_invader', '伊夫利特侵略者', 'Ifrit Invader', 4, 3,
    `当你遭遇伊夫利特侵略者时，在你所在的格子放置 1 个火域标记，并焚毁冒险牌堆顶的 3 张牌。${HE_REMAINS}`),
  ifrit('ifrit_raider', '伊夫利特劫掠者', 'Ifrit Raider', 3, 1,
    `伊夫利特劫掠者正在此格烧杀抢掠。本区域内每有 1 个火域标记，劫掠者的攻击骰点数 +1。${HE_REMAINS}`),
  c(ADV, 'cultist_of_flame', 'enemy', '烈焰邪教徒', 'Cultist of Flame', 1,
    `烈焰邪教徒被击败时，版图上每有 1 个火域标记，就焚毁冒险牌堆顶的 1 张牌。${HE_REMAINS}`,
    { sub: 'cultist', str: 2, enc: 2 }),

  // ---- 陌生人（7 张，遭遇编号 4） ----
  stranger('nefarious_vizier', '奸邪维齐尔', 'Nefarious Vizier',
    '维齐尔企图用邪恶的谏言动摇你。若你是善良阵营，必须失去 1 点技巧。若你是中立阵营，必须选择变为邪恶阵营或失去 1 点技巧。若你是邪恶阵营，获得 1 点技巧，随后维齐尔离去，置入弃牌堆。'),
  reprint('leper', 1),
  stranger('djinn_sultan', '镇尼苏丹', 'Djinn Sultan',
    `这位强大的镇尼会实现你一个愿望，随后消失到弃牌堆。任选其一：获得 4 金币；杀死 1 个正面朝上的敌人并把它作为战利品；${FULL_SPELLS}；将生命全部恢复；将命运全部恢复；从另一名角色处拿走 1 件物品、1 名随从或随机 1 个法术。`),
  stranger('marid_sultana', '马里德女苏丹', 'Marid Sultana',
    F('马里德的女苏丹前来助世人对抗伊夫利特。若你向她求助，可以把任意一格上的 1 个火域标记移到此牌上，它在这里不会造成伤害。此牌上有 4 个火域标记时，她返回水中休憩：弃掉她以及此牌上的全部火域标记。')),
  stranger('questing_prince', '寻宝王子', 'Questing Prince',
    '一位异国王子正在寻找一件奇妙的宝物带回他的王国。第一个在此弃掉 1 件魔法物品的角色获得他赏赐的 4 金币，随后他启程离去，置入弃牌堆。'),
  stranger('harbinger_of_flame', '烈焰先驱', 'Harbinger of Flame',
    '先驱带来烈焰与绝望的预兆。把冒险弃牌堆中的所有防火牌洗混，放到冒险牌堆顶。随后先驱神秘地消失，置入弃牌堆。'),
  stranger('brass_horseman', '黄铜骑士', 'Brass Horseman',
    '黄铜骑士会为你指引你最渴望的地点。在你的下一回合，你可以不正常移动，改为传送到任意一个有正面朝上地点牌的格子。'),

  // ---- 魔法物品（13 张，遭遇编号 5） ----
  magic('inferno_spear', '炼狱之矛', 'Inferno Spear',
    F('战斗中你的力量 +2。当你在战斗中击败一名角色并选择夺取他的 1 条生命时，该角色还必须焚毁他的 1 件物品。'),
    { sub: 'weapon', mods: { battle: 2 } }),
  magic('firelands_scourge', '火域之鞭', 'Firelands Scourge',
    F('伊夫利特奴隶贩子的心头好。当你在战斗或灵能战斗中击败一名角色并选择夺取他的 1 条生命时，该角色还必须焚毁他的 1 名随从。')),
  magic('enchanted_map', '魔法地图', 'Enchanted Map',
    '在你的回合，你可以不掷移动骰，改为传送到另一个与你当前所在格同名的格子。'),
  magic('orb_of_flames', '烈焰宝珠', 'Orb of Flames',
    '每当你抽冒险牌时，可以比要求多抽 1 张。若这样做，你随后必须焚毁其中 1 张（若能）。'),
  magic('shamshir_of_khamsin', '喀新风弯刀', 'Shamshir of Khamsin',
    '战斗中你的力量 +2。在你的回合中限一次：当你在内域以外赢得一场战斗时，可以立即移动 1 格，并遭遇你停下的格子。',
    { sub: 'weapon', mods: { battle: 2 } }),
  magic('magic_shovel', '魔法铲', 'Magic Shovel',
    '这把看似普通的铲子能在一天之内完成百年的工作。在你的回合，你可以失去 1 条生命，在你所在的格子放置 1 张丘陵、田野或平原地形牌。'),
  magic('brass_bottle', '黄铜瓶', 'Brass Bottle',
    '当你抽到灵体或元素时，可以将它收入瓶中，而不与它战斗。若这样做，把该敌人放在此牌上。你可以弃掉此牌上的敌人，施放法术弃牌堆顶的那个法术，之后焚毁该法术。此牌上同时只能有 1 个敌人。'),
  magic('suleimans_seal', '苏莱曼封印', "Suleiman's Seal",
    `${TRINKET}你可以自动击败你所在格的 1 个灵体或元素。若这样做，把此牌放到神殿格；若不能，改为弃掉此牌。除非支付 1 点命运，否则你不能从神殿拿走此牌。`),
  magic('magic_lamp', '神灯', 'Magic Lamp',
    '灯中的精灵从不长久为人所奴役，许愿要慎重。抽到神灯时，在此牌上放置 3 点命运。你掷骰之后，可以花费此牌上的 1 点命运，把 1 颗骰的结果改为你选择的点数。此牌上的命运用完时，立即在神灯上放置 3 点命运，并把它交给你左边的角色。'),
  magic('atlas_of_al_balkhi', '巴尔希地图集', 'Atlas of Al-Balkhi',
    '巴尔希是世上最伟大的制图师，这本地图集是他最伟大的作品。在你的回合，你可以花费 1 点命运，把你所在区域内一格上的 1 张地形牌和 / 或 1 个火域标记移到本区域内任意另一格。'),
  reprint('flying_carpet', 1),
  magic('wand_of_cinders', '余烬魔杖', 'Wand of Cinders',
    '在你的回合开始时，你可以焚毁你的 1 个法术，抽 1 个法术（若技巧允许）。'),
  magic('eternal_talisman', '永恒护符', 'Eternal Talisman',
    F('只有持有传说中的护符，你才能进入烈焰谷。')),

  // ---- 物品（10 张，8 种，遭遇编号 5） ----
  object('seeds_of_paradise', '乐园之种', 'Seeds of Paradise', 1,
    `${TRINKET}移动之后，你可以在你所在的格子放置 1 张树林地形牌。${PARK('森林', '支付 1 点命运')}`),
  object('simurgh_feather', '西摩格之羽', 'Simurgh Feather', 1,
    F('只有协助西摩格完成重大使命的人才会获赠这根羽毛，它让持有者不惧烈焰，唯有最炽烈的火焰除外。你的所有牌都获得防火。')),
  object('taweez_amulet', '塔维兹护身符', 'Taweez Amulet', 1,
    '元素不会攻击你，但你可以选择攻击它们。在你的回合，你可以弃掉此牌，移除你所在格的全部火域标记。'),
  object('winter_oil', '寒冬之油', 'Winter Oil', 1,
    `${TRINKET}你可以随时让你的所有物品在本回合剩余时间内获得防火。${PARK('城市', '你拜访炼金术士并支付 1 金币')}`),
  object('scimitar', '弯刀', 'Scimitar', 2,
    '战斗中你的力量 +1。若你的攻击骰掷出 6，可以在结果上再 +2。',
    { sub: 'weapon', mods: { battle: 1 } }),
  object('ifrit_cloak', '伊夫利特斗篷', 'Ifrit Cloak', 1,
    '你不会因火域标记而失去生命。若你在战斗或灵能战斗中输给名字中带有“伊夫利特”的敌人，必须弃掉此物品。'),
  object('ifrit_gold', '伊夫利特金币', 'Ifrit Gold', 2,
    F('这些金币在熔炉中永不熔化，因而无法伪造。立即兑换为 3 金币，然后将此牌置入弃牌堆。')),
  object('dousing_rod', '探水杖', 'Dousing Rod', 1,
    `${TRINKET}在你的回合，你可以移除你所在格的 1 个火域标记。${PARK('村庄', '你拜访神秘人并支付 1 金币')}`),

  // ---- 随从（8 张，7 种） ----
  follower('camel', '骆驼', 'Camel', 2,
    '骆驼可以为你额外携带 4 件物品。若你失去骆驼，必须把多出的物品（由你选择）留在你所在的格子上。你在沙漠中不会失去生命。',
    { mods: { capacity: 4 } }),
  // 遭遇编号 1（[EN] [PL] [RU] 一致）
  follower('old_man_of_the_sea', '海老人', 'Old Man of the Sea', 1,
    '你必须把他收为随从。在你的回合开始时，失去 1 点技巧或 1 点力量，并把它放在此牌上；若不能，改为失去 1 条生命。你可以通过拜访酒馆弃掉他。当你失去海老人时，获得此牌上的全部技巧和力量。',
    { enc: 1 }),
  follower('devout_blacksmith', '虔诚铁匠', 'Devout Blacksmith', 1,
    F('这名铁匠触碰火焰而毫发无伤，乐于助你对抗伊夫利特。在你的回合开始时，你可以选择：焚毁你的 1 件物品，从弃牌堆拿 1 件物品；或焚毁你的 1 件魔法物品，从弃牌堆拿 1 件魔法物品。')),
  follower('bound_ifrit', '受缚伊夫利特', 'Bound Ifrit', 1,
    F('一名被俘的伊夫利特为你效力。在你遭遇你所在格的 1 张冒险牌之前，可以让受缚伊夫利特焚毁它。这样做之后，它逃脱，向逆时针方向移动 6 格。')),
  follower('loyal_vizier', '忠诚维齐尔', 'Loyal Vizier', 1,
    '邪恶角色不能拥有忠诚维齐尔。你的技巧 +1。若你即将失去最后 1 条生命，可以改为失去 1 点技巧。',
    { mods: { craft: 1, forbid: 'evil' } }),
  follower('royal_masons', '皇家石匠', 'Royal Masons', 1,
    '在你的回合结束时，你可以移除你所在格的 1 张废墟地形牌，或支付 1 金币在你所在的格子放置 1 张墓地或礼拜堂地形牌。'),
  follower('taleweaver', '说书人', 'Taleweaver', 1,
    '当你获得说书人时，从任意一个冒险牌堆的底部抽 3 张牌，查看后面朝下放在说书人上。在任意角色的回合开始时，你可以把说书人上的 1 张牌放到冒险牌堆顶。当说书人上的最后 1 张牌被移走时，把这名随从交给你右边的角色。'),

  // ---- 地点（7 张） ----
  place('sacrificial_altar', '献祭祭坛', 'Sacrificial Altar',
    '你可以焚毁你的 1 张战利品来祈祷。若这样做，掷 1 颗骰，该战利品每有 1 点力量或技巧，你可以在点数上至多加 1：（1–3）无事发生（4–5）获得 1 点命运或 1 条生命（6–7）获得 1 点命运和 1 条生命（8–9）获得 2 点命运和 2 条生命（10–11）获得 3 点命运和 3 条生命（12 或以上）获得 1 点力量和 1 点技巧。'),
  place('city_of_the_ifrit', '伊夫利特之城', 'City of the Ifrit',
    F('伊夫利特最伟大的城市之一从地底深处升起，将留在这里直到游戏结束。失去 1 条生命，然后掷 1 颗骰：（1）焚毁你的 1 件物品（2）焚毁你的 1 名随从（3）焚毁你的 1 个法术（4）获得 1 点命运（5）获得 1 点力量（6）获得 1 点技巧。')),
  place('grand_bazaar', '大集市', 'The Grand Bazaar',
    '你可以翻开冒险牌堆顶的 5 张牌。然后你可以支付至多 5 金币，每支付 1 金币，就按你希望的顺序遭遇 1 张翻开的牌。弃掉其余的牌。'),
  place('caves_of_wonder', '奇迹洞窟', 'Caves of Wonder',
    '一处充满难以想象的财富与不可理喻的危险的魔法之地。有角色遭遇此牌时，抽 3 张冒险牌加入此格。',
    { enc: 1 }),
  place('wasteland', '荒原', 'Wasteland',
    '战争摧毁了此地，居民早已逃离。有角色遭遇此牌时，弃掉此格及每个相邻格上所有其他正面朝上的冒险牌。',
    { enc: 1 }),
  place('lava_pools', '熔岩池', 'Lava Pools',
    F('灼热的岩浆坑遍布此地。掷 1 颗骰：若点数高于你的技巧，焚毁 1 件物品；若点数高于你的力量，焚毁 1 名随从。')),
  place('house_of_wisdom', '智慧宫', 'House of Wisdom',
    '这座图书馆收藏着无数世代的知识。你可以失去下一回合，换取以下一项：抽 1 个法术（若技巧允许），或弃掉 1 个法术获得 1 点技巧。'),
];

// ======================= 法术（19 张，15 种） =======================
const ON_SPACE = '在你的回合开始时，对你所在区域内的任意一格施放';
const SPELL_DECK: CardDef[] = [
  spell('burning_curiosity', '灼热好奇', 'Burning Curiosity', 1, '在任意角色的回合开始时施放',
    '查看冒险牌堆顶的 5 张牌。焚毁其中 3 张。把其余的牌以任意顺序放回冒险牌堆顶。'),
  spell('conflagration', '燎原大火', 'Conflagration', 1, '在你掷完移动骰之后、移动之前施放',
    '焚毁你所在区域内 1 张正面朝上的冒险牌，或焚毁你所在区域内另一名角色拥有的 1 名随从或 1 件物品。'),
  spell('crack_the_earth', '裂地术', 'Crack the Earth', 2, ON_SPACE,
    '在该格放置 1 个火域标记。该格上的所有角色必须失去 1 条生命。'),
  spell('curse_of_flame', '烈焰诅咒', 'Curse of Flame', 1, '在另一名角色的回合开始时对其施放',
    '直到他的回合结束，焚毁他抽到的所有牌，以及他获得的所有随从和物品。当他结束移动时，在他所在的格子放置 1 个火域标记。'),
  spell('desolation', '荒芜术', 'Desolation', 1, ON_SPACE,
    '你给该格带来毁灭，把它化为尘土和瓦砾。在该格放置 1 张沙漠或废墟地形牌。'),
  spell('disguise', '伪装术', 'Disguise', 1, '随时施放',
    '直到本回合结束，你可以回避任何生物或角色，并可以随意改变你的阵营。回合结束时，你恢复原来的阵营。'),
  spell('evil_eye', '邪眼', 'Evil Eye', 1, '随时对你所在格的一名角色施放',
    '他失去全部命运，并失去一回合。'),
  spell('extinguish', '灭火术', 'Extinguish', 2, '随时施放',
    '直到你的下一回合开始，你的所有牌都获得防火，你也不会因火域标记而失去生命。'),
  spell('fiery_retribution', '烈火报复', 'Fiery Retribution', 1, '在你于战斗或灵能战斗中落败时施放，即使你被杀死也可以',
    '焚毁你的全部法术、物品和随从。焚毁击败你的敌人。若击败你的是角色，他必须失去 2 条生命，并焚毁由你选择的 1 件物品和 1 名随从，以及随机 1 个法术。'),
  spell('restore_the_world', '复原世界', 'Restore the World', 2, ON_SPACE,
    '移除该格上的 1 张地形牌和全部火域标记。'),
  spell('spell_scorch', '焚咒术', 'Spell Scorch', 1, '按需施放',
    '在一个法术正被施放、尚未生效时焚毁它；或迫使一名角色随机焚毁他的 1 个法术。'),
  spell('suleimans_command', '苏莱曼之令', "Suleiman's Command", 1, '在你的回合开始时，对你所在区域内 1 个正面朝上的灵体或元素施放',
    '弃掉该敌人，或把它移到任意另一格（内域除外）。'),
  spell('terramorph', '地形变换', 'Terramorph', 2, ON_SPACE,
    '掷 1 颗骰决定该格变成什么：（1）沙漠（2）峭壁（3）森林（4）丘陵（5）田野（6）树林。在该格放置相应的地形牌。'),
  spell('upheaval', '地壳隆起', 'Upheaval', 1, ON_SPACE,
    '大地移动，向上隆起。在该格放置 1 张峭壁或丘陵地形牌。'),
  spell('verdant_growth', '草木疯长', 'Verdant Growth', 1, ON_SPACE,
    '该格骤然长满树木、藤蔓和灌木。在该格放置 1 张森林或树林地形牌。'),
];

// ======================= 地形牌（19 张，10 种） =======================
/** 地形牌 id → 它把格子变成的格子种类（文字与版图同名格相同） */
export const FIRELANDS_TERRAIN_KIND: Record<string, string> = {
  terrain_ruins: 'ruins',
  terrain_desert: 'desert',
  terrain_woods: 'woods',
  terrain_crags: 'crags',
  terrain_forest: 'forest',
  terrain_hills: 'hills',
  terrain_fields: 'fields',
  terrain_plains: 'plains',
  terrain_chapel: 'chapel',
  terrain_graveyard: 'graveyard',
};
const TERRAIN_COPIES: Record<string, number> = {
  terrain_ruins: 3, terrain_desert: 3, terrain_woods: 2, terrain_crags: 2, terrain_forest: 2,
  terrain_hills: 2, terrain_fields: 2, terrain_plains: 1, terrain_chapel: 1, terrain_graveyard: 1,
};
function terrain(id: string): CardDef {
  const kind = FIRELANDS_TERRAIN_KIND[id];
  const sp = SPACES.find((s) => s.pack === 'base' && s.kind === kind);
  if (!sp) throw new Error(`firelands terrain: unknown space kind ${kind}`);
  return c(TERRAIN, id, 'place', sp.name, sp.en, TERRAIN_COPIES[id], sp.text);
}
const TERRAIN_DECK: CardDef[] = Object.keys(FIRELANDS_TERRAIN_KIND).map(terrain);

// ======================= 替代结局（3 张） =======================
/** ★ = 影响所有角色。规则单文本中这些条目前有图标占位（缩进），据此推断（⚠ 见文档） */
const ENDINGS: CardDef[] = [
  // 暗置（Hidden）
  c(ENDING, 'end_spreading_flames', 'event', '烈焰蔓延', 'Spreading Flames', 1,
    '此替代结局在场时，火域标记的数量不受限制；若火域标记用完，用其他标记或计数物代替。' +
    `${STAR}翻开时，从你左边的角色开始按顺时针方向，每名角色必须传送到外域或中域中任意一个没有角色的格子。然后每名角色必须在与他相邻的每一格各放置 1 个火域标记。` +
    `${STAR}在本局剩余时间里，角色不能离开外域和中域。` +
    `${STAR}每名角色在自己的回合开始时，必须在自己所在的格子放置 1 个火域标记。` +
    `${STAR}每格可以有多个火域标记。若角色在有火域标记的格子结束回合，该格每有 1 个火域标记，他就失去 1 条生命，而不是只失去 1 条生命。` +
    `${STAR}最后存活的角色获胜！`),
  // 明置（Revealed）
  c(ENDING, 'end_a_hero_rises', 'event', '英雄崛起', 'A Hero Rises', 1,
    '（明置专用）此替代结局在场时，命运的数量不受限制；若游戏提供的命运标记用完，用其他标记或计数物代替。' +
    `${STAR}每当角色在战斗或灵能战斗中击败敌人或角色，除其他奖励外，他获得 1 点命运。` +
    `${STAR}每当角色在战斗或灵能战斗中落败，除其他惩罚外，他失去 1 点命运。` +
    `${STAR}若角色要恢复命运，而他的命运已达到或超过他的命运值，他改为获得 1 点命运。` +
    `${STAR}第一个带着 13 点或更多命运抵达谕令王冠的角色获胜！`),
  // 暗置（Hidden）
  c(ENDING, 'end_crown_of_flame', 'event', '烈焰王冠', 'Crown of Flame', 1,
    `${STAR}翻开时，在你的角色卡上放置 1 个火域标记，这就是烈焰王冠。然后从你左边的角色开始按顺时针方向，每名在内域的角色必须传送到外域或中域中任意一个没有角色的格子。在本局剩余时间里，角色不能进入内域。` +
    `${STAR}持有烈焰王冠的角色进入有另一名角色的格子时，可以结束移动，把烈焰王冠交给该格中的另一名角色。` +
    `${STAR}持有烈焰王冠的角色在自己的回合开始时，必须失去 1 条生命，并焚毁 1 名随从、1 件物品和 1 个法术（若能）。` +
    `${STAR}持有烈焰王冠的角色被杀死时，必须把它交给他左边的角色。` +
    `${STAR}最后存活的角色获胜！`),
];

export const FIRELANDS_CARDS: CardDef[] = [...ADVENTURE_DECK, ...SPELL_DECK, ...TERRAIN_DECK, ...ENDINGS];

/** 明置专用的结局（左上角印有明置图标，暗置变体要移除） */
export const FIRELANDS_REVEALED_ONLY: string[] = ['end_a_hero_rises'];
/** 暗置专用的结局（左上角印有暗置图标，明置变体要移除） */
export const FIRELANDS_HIDDEN_ONLY: string[] = ['end_spreading_flames', 'end_crown_of_flame'];
/**
 * 结局需要同时启用的扩展（pack id）。规则单：火域的新角色和替代结局都可以单独使用，因此为空；
 * 但烈焰蔓延 / 烈焰王冠要用到火域标记、焚毁规则，单独使用时引擎仍需实现这两条规则（⚠ 见文档）。
 */
export const FIRELANDS_ENDING_REQUIRES: Record<string, string[]> = {};
/** 结局里用到火域标记 / 焚毁规则的（即使不启用火域冒险牌也要支持） */
export const FIRELANDS_ENDING_USES_TOKENS: string[] = ['end_spreading_flames', 'end_crown_of_flame'];

/** 防火牌（不能被焚毁；焚毁牌堆顶若干张时跳过并放回牌堆顶） */
export const FIRELANDS_FIREPROOF: string[] = FIRELANDS_CARDS.filter((x) => x.text.startsWith(FIREPROOF)).map((x) => x.id);
/** 贵族伊夫利特（卡面颜色区分）：持续效果直到被击败 */
export const FIRELANDS_NOBLE_IFRIT: string[] = ['ifrit_sultan', 'ifrit_sultana', 'ifrit_sheikh', 'ifrit_emir', 'ifrit_shapeshifter', 'ifrit_sorceress'];
/** 名字中带“伊夫利特”（Ifrit）的敌人（埃米尔、酋长、伊夫利特斗篷判断用） */
export const FIRELANDS_IFRIT_ENEMIES: string[] = FIRELANDS_CARDS.filter((x) => x.type === 'enemy' && /\bIfrit\b/.test(x.en)).map((x) => x.id);
/** 饰品（不占携带上限） */
export const FIRELANDS_TRINKETS: string[] = FIRELANDS_CARDS.filter((x) => x.text.startsWith(TRINKET)).map((x) => x.id);
/** 饰品使用后放到哪个格子种类（取回条件见卡面） */
export const FIRELANDS_TRINKET_HOME: Record<string, string> = {
  suleimans_seal: 'temple',
  seeds_of_paradise: 'forest',
  winter_oil: 'city',
  dousing_rod: 'village',
};
/** 会放置地形牌的牌 → 可选的地形种类（地形变换按骰表 FIRELANDS_TERRAMORPH_TABLE） */
export const FIRELANDS_PLACES_TERRAIN: Record<string, string[]> = {
  sandstorm: ['desert'],
  emerging_volcano: ['crags'],
  ifrit_invasion: ['ruins'],
  temple_in_flames: ['ruins'],
  city_in_flames: ['ruins'],
  magic_shovel: ['hills', 'fields', 'plains'],
  seeds_of_paradise: ['woods'],
  royal_masons: ['graveyard', 'chapel'],
  desolation: ['desert', 'ruins'],
  terramorph: FIRELANDS_TERRAMORPH_TABLE,
  upheaval: ['crags', 'hills'],
  verdant_growth: ['forest', 'woods'],
};

/**
 * 军阀的“被征召的随从”：不在任何牌堆里，只在引擎中代替被征召的随从牌（原牌放在它下面，`CardInst.on`）。
 * 无视原牌的全部文字，视作“战斗中你的力量 +1”；离开军阀时原牌回到各自的弃牌堆（军阀阵亡时原牌留在格上）。
 */
export const FIRELANDS_CONSCRIPT: CardDef = {
  id: 'conscripted_follower', pack: 'firelands', deck: 'alignment', type: 'follower', name: '被征召的随从', en: 'Conscripted Follower', copies: 0,
  text: '战斗中你的力量 +1。',
};

// ======================= 角色（4） =======================
/** 起始格不固定的角色：游牧民可从外域任意一格开始（start 字段只是缺省值） */
export const FIRELANDS_START_ANY: Record<string, RegionId> = { nomad: 'outer' };

export const FIRELANDS_CHARACTERS: CharacterDef[] = [
  {
    id: 'warlord', pack: 'firelands', name: '军阀', en: 'Warlord',
    str: 4, craft: 3, life: 4, fate: 2, align: 'evil', start: 'o20', spells: 0,
    abilities: [
      '每当你遭遇随从，可以立即征召它：把它作为被征召的随从拿走，即使你通常不能拿它。忽略被征召随从上的全部卡面文字，改为视作它写着“战斗中你的力量 +1”。',
      '当你在战斗中击败另一名角色时，除通常的奖励外，你可以拿走他的 1 名随从作为被征召的随从。',
      '当你即将失去 1 条生命时，可以弃掉 1 名被征召的随从，防止失去这条生命。',
    ],
  },
  {
    id: 'dervish', pack: 'firelands', name: '苦行僧', en: 'Dervish',
    str: 3, craft: 2, life: 4, fate: 4, align: 'good', start: 'm10', spells: 0, items: ['p_sword', 'p_water_bottle'],
    abilities: [
      '你开局从购买牌堆拿 1 把剑和 1 个水壶。',
      '你携带的 1 件武器不计入携带上限。',
      '你在战斗中可以同时使用两件武器。',
      '当你在战斗中击败敌人并把它作为战利品时，可以立即移动等同于该敌人力量的格数，然后遭遇你停下的格子。',
    ],
  },
  {
    id: 'jin_blooded', pack: 'firelands', name: '镇尼血裔', en: 'Jin Blooded',
    str: 2, craft: 4, life: 4, fate: 4, align: 'neutral', start: 'o12', spells: 2,
    abilities: [
      '你开局拥有 2 个法术。',
      '在你的回合开始时，你可以弃掉你的 1 个法术，获得 1 点命运。',
      '在你的回合结束时，你可以花费 1 点命运抽 1 个法术（若技巧允许）。',
      '每当另一名角色对你、你所在的格子或你的某张牌施放法术，你可以选择获得 1 点命运，或花费 2 点命运约束该法术。被约束的法术不生效，你可以立即对新的目标施放它，无视区域和时机限制；若你不使用它，就弃掉它。',
    ],
  },
  {
    id: 'nomad', pack: 'firelands', name: '游牧民', en: 'Nomad',
    str: 3, craft: 3, life: 4, fate: 3, align: 'neutral', start: 'o0', spells: 0,
    abilities: [
      '当你遭遇内域以外的格子时，可以忽略该格印着的全部文字，改为视作它写着“抽 1 张牌。若此格已有牌，则不抽”。',
      '当你遭遇地点牌时，可以选择忽略它。',
      '你可以花费 1 点命运，不正常移动，而是留在当前格并遭遇它。若你上一回合用过此能力，本回合不能再用。',
    ],
  },
];
