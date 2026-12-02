// 扩展：The Dragon（龙，2011，大盒，内域覆盖板）。来源：docs/research-expansions.md Part L。
//
// 张数核对（与 R4 规则书组件表、Galakta 波兰语逐张清单《Smoki》一致）：
//   龙牌 168 张 = 瓦斯拉克斯牌堆 'varthrax' 56 + 卡多鲁斯牌堆 'cadorus' 56 + 格里利普斯牌堆 'grilipus' 56
//     瓦斯拉克斯：事件 6、龙 22、邪教徒 9、陌生人 3、魔法物品 7、随从 4、地点 5
//     卡多鲁斯：  事件 6、龙 19、邪教徒 9、陌生人 5、物品 2、魔法物品 7、随从 4、地点 4
//     格里利普斯：事件 6、龙 21、邪教徒 9、陌生人 4、魔法物品 6、随从 4、地点 6
//   龙主卡 'draconic'：3 张（瓦斯拉克斯、卡多鲁斯、格里利普斯；id 前缀 lord_）
//   替代结局 ending：  3 张（id 前缀 end_）
//   角色：             6 名
//   龙标记 140 个（每位龙主 40 枚龙鳞、龙袭 6、龙怒 6、龙眠 8）、沉睡标记 19 个、王冠标记 1 个（DRAGON_TOKENS 等）
//   双面覆盖板：龙之国度（DRAGON_REALM_SPACES，替换主版图内域 8 格 + 谕令王冠）/ 龙之塔（DRAGON_TOWER_SPACES，16 格螺旋路径）
//   本扩展没有冒险牌、法术牌。
// 卡面文字取自 talismanwiki.com 的 R4 卡牌页（经 Wayback Machine 存档，160 页齐全：140 种龙牌 + 3 龙主 + 3 结局 + 6 角色 + 8 种格子），
//   波兰语 wiki（Galakta 译本）逐张核对数值、遭遇编号、张数；龙之塔 14 格台阶只在波兰语 wiki（Schody1–14）上有（⚠ 见文档）。
// talismanwiki 的张数含其他扩展的同名牌（Amphiptere 2 = 高地 1 + 龙 1 等），这里只记龙的张数。
//
// 约定：
//   - 敌人的“龙”（Dragon）子类型用 sub: 'dragon'；龙主卡不是龙（只影响龙的效果不影响龙主和内域生物），所以龙主卡不写 sub。
//   - 卡多鲁斯的三种邪教徒与东方龙一样按角色较弱的属性强制战斗方式：str = craft、either: true、遭遇编号 1。
//   - “龙王的牌堆”= 当前龙王（戴王冠标记的龙主）对应的龙牌堆；“收取龙鳞”= 把龙鳞放到自己的游戏区（不是物品，不能被抛弃 / 偷走 / 卖掉）。
//   - 喷吐（breath attack）：在战斗 / 灵能战斗之前结算；回避了这条龙就不结算喷吐（DRAGON_BREATH）。
// id 约定：
//   - 每张牌只属于一个龙牌堆（deck 字段）。两个牌堆都有的同名同效牌：第一个牌堆用本名 id，第二个牌堆加 '_g'
//     （Dragon Sleep、Deadly Rivals：瓦斯拉克斯 dragon_sleep / deadly_rivals，格里利普斯 dragon_sleep_g / deadly_rivals_g）。
//   - 与已收录扩展同名同效的重印牌也加 '_g'（中文名 / 文字取自原牌，DRAGON_REPRINTS）：
//     Amphiptere、Cloud Dragon、Mountain Dragon、Wyvern、Treasure Hunter（高地）；Holy Lance（基础版）；Eastern Dragon（冰霜之地）；
//     Bronze Dragon（地下城）；Miser Dragon（收割者，龙牌版没有引言，文字按龙牌）；Woodland Drake、Tranquil Glade（林地）；Zombie Dragon（血月）。
//     ⚠ kindOf()（src/engine/stats.ts）需要把 '_g' 加进重印后缀。
//   - 同名不同效：Frost Drake（冰霜之地 S7 无喷吐；龙牌 S6 喷吐）→ frost_drake_dragon；Dragon Rider 随从与角色同名 → dragon_rider_follower。
//   - Dragon Toad、Dracolich、Mist Dragon、Nether Drake、Storm Dragon 也出现在本项目尚未收录的 Nether Realm / Deep Realms，暂用本名 id。
//   - 覆盖板格子：龙之国度沿用主版图内域 id（i0–i7、crown），pack 'dragon'；龙之塔 id 'dt0'–'dt14'，最后一格是 'crown'。
//     王冠挑战时塔放在主版图旁，塔底 / 塔顶另用独立的格子 'dt0' / 'dt15'（TOWER_BASE / TOWER_TOP）。

import type { CardDef, CardSub, CardType, CharacterDef, DeckId, SpaceDef } from './types';

type Opt = Partial<Pick<CardDef, 'sub' | 'enc' | 'str' | 'craft' | 'mods' | 'either'>>;

function c(deck: DeckId, id: string, type: CardType, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return { id, pack: 'dragon', deck, type, name, en, copies, text, ...opt };
}

// ======================= 龙主 =======================
export type LordId = 'varthrax' | 'cadorus' | 'grilipus';
/** 龙主 → 对应的龙牌堆 */
export const DRAGON_DECKS: Record<LordId, DeckId> = { varthrax: 'varthrax', cadorus: 'cadorus', grilipus: 'grilipus' };
/** 龙牌堆颜色（卡背 / 龙鳞）：瓦斯拉克斯红、卡多鲁斯金、格里利普斯绿 */
export const DRAGON_DECK_COLORS: Record<LordId, string> = { varthrax: 'red', cadorus: 'gold', grilipus: 'green' };
const LORD_NAME: Record<LordId, string> = { varthrax: '瓦斯拉克斯', cadorus: '卡多鲁斯', grilipus: '格里利普斯' };

const V: DeckId = 'varthrax';
const C: DeckId = 'cadorus';
const G: DeckId = 'grilipus';
const ENDING: DeckId = 'ending';

const REMAIN = '它会留在这里，直到被杀死。';
const HE_REMAINS = '他会留在这里，直到被杀死。';
const SHE_REMAINS = '她会留在这里，直到被杀死。';
const FULL_SPELLS = '按当前技巧将法术补满至上限';
/** 所有龙主卡上的龙鳞总数（龙之国度格子、崇高之龙等按此加成） */
const PER_SCALE = '所有龙主卡上每有 1 枚龙鳞';
/** 喷吐：卡面固定句式 */
const BREATH = (psychic: boolean, rest: string) => `在你与这条龙进行${psychic ? '灵能战斗' : '战斗'}之前，它先喷吐一次：${rest}`;
const ROLL_GE = (stat: '力量' | '技巧', then: string) => `掷 1 颗骰，若点数大于或等于你的${stat}，${then}`;
/** 小型龙：攻击后没杀死就移到另一条龙那里 */
const FLEE = (who: string) => `若你攻击了${who}但没有杀死它，把此牌移到你选择的另一条龙那里。若版图上没有其他龙，它改为逃进弃牌堆。`;
/** 突袭事件：龙王牌堆抽 4 张放到指定格 */
const RAID = (space: string) => `从龙王的牌堆抽 4 张牌，正面朝上放到${space}（抽到的事件直接弃掉，不结算效果），然后弃掉此牌。`;
const IF_KING = (lord: LordId) => `若${LORD_NAME[lord]}是龙王，`;

function event(deck: DeckId, id: string, name: string, en: string, copies: number, text: string): CardDef {
  return c(deck, id, 'event', name, en, copies, text, { enc: 1 });
}
/** 龙：力量龙遭遇编号 2，技巧龙遭遇编号 3 */
function dragon(deck: DeckId, id: string, name: string, en: string, copies: number, stat: 'str' | 'craft', val: number, text: string, opt: Opt = {}): CardDef {
  return c(deck, id, 'enemy', name, en, copies, text, { sub: 'dragon', [stat]: val, enc: stat === 'str' ? 2 : 3, ...opt });
}
/** 邪教徒：瓦斯拉克斯（力量，2）、格里利普斯（技巧，3）；对应龙主是龙王时攻击骰 +3 */
function cultist(deck: LordId, id: string, name: string, en: string, copies: number, val: number, pron: string): CardDef {
  const stat = deck === 'varthrax' ? 'str' : 'craft';
  return c(deck, id, 'enemy', name, en, copies, `${IF_KING(deck)}此邪教徒的攻击骰 +3。${pron}`, { sub: 'cultist', [stat]: val, enc: stat === 'str' ? 2 : 3 });
}
/** 卡多鲁斯的邪教徒：力量 = 技巧，按较弱的属性强制战斗方式，遭遇编号 1 */
function weakCultist(id: string, name: string, en: string, copies: number, val: number, pron: string): CardDef {
  const who = pron.startsWith('她') ? '她' : '他';
  return c(C, id, 'enemy', name, en, copies,
    `若你的力量低于你的技巧，必须与${who}进行战斗；否则必须与${who}进行灵能战斗。${IF_KING('cadorus')}此邪教徒的攻击骰 +3。${pron}`,
    { sub: 'cultist', str: val, craft: val, either: true, enc: 1 });
}
function stranger(deck: DeckId, id: string, name: string, en: string, text: string): CardDef {
  return c(deck, id, 'stranger', name, en, 1, text, { enc: 4 });
}
function object(deck: DeckId, id: string, name: string, en: string, text: string, opt: Opt = {}): CardDef {
  return c(deck, id, 'object', name, en, 1, text, { enc: 5, ...opt });
}
function magic(deck: DeckId, id: string, name: string, en: string, text: string, opt: Opt = {}): CardDef {
  return c(deck, id, 'magic', name, en, 1, text, { enc: 5, ...opt });
}
function follower(deck: DeckId, id: string, name: string, en: string, text: string, opt: Opt = {}): CardDef {
  return c(deck, id, 'follower', name, en, 1, text, { enc: 5, ...opt });
}
function place(deck: DeckId, id: string, name: string, en: string, text: string, enc = 6): CardDef {
  return c(deck, id, 'place', name, en, 1, text, { enc });
}

// ---- 两个牌堆共有的事件 ----
const DRAGON_SLEEP = '在所有区域中，每条还没有沉睡标记的龙身上各放 1 个沉睡标记，然后弃掉此牌。';
const DEADLY_RIVALS = '从任意区域选择 2 条龙，把它们和此牌一起弃掉。若版图上的龙少于 2 条，弃掉此牌，没有效果。';
/** 龙牌版的“议会 / 秘会 / 集会”：弃 1 张某类牌换龙鳞，否则抽龙标记 */
const CONCLAVE = (who: string, what: string) => `${who}会留在这里，直到游戏结束。你可以弃掉你的 1 ${what}，从任意一张龙主卡上收取 1 枚龙鳞。若你不弃${what.replace(/^(名|件|个)/, '')}，必须改为抽 1 个龙标记。`;
/** 龙教徒索要供品 */
const OFFERING = (who: string, what: string) => `${who}会留在这里，直到游戏结束。龙教徒要求供品：${what}。若你没有，改为失去 1 条生命。`;
/** 掷骰加成表（巨门、龙之尖塔） */
const PORTAL_TABLE = (low: string) => `（2–7）${low}（8–14）`;

// ======================= 瓦斯拉克斯牌堆（56 张，红） =======================
const VARTHRAX_DECK: CardDef[] = [
  // ---- 事件（6） ----
  event(V, 'dragon_sleep', '龙之沉睡', 'Dragon Sleep', 1, DRAGON_SLEEP),
  event(V, 'deadly_rivals', '死敌', 'Deadly Rivals', 1, DEADLY_RIVALS),
  event(V, 'reign_of_fire', '烈焰统治', 'Reign of Fire', 1,
    '从你开始按顺时针方向，每名角色轮流从他选择的一名龙主身上拿 1 枚龙鳞，按正常规则放到他所在的格子，直到每名龙主身上的龙鳞都已放到版图上，然后弃掉此牌。'),
  event(V, 'fire_storm', '火焰风暴', 'Fire Storm', 1, `弃掉本区域每一格上的所有牌，然后弃掉此牌。${IF_KING('varthrax')}此事件影响所有区域。`),
  event(V, 'castle_raid', '突袭城堡', 'Castle Raid', 2, RAID('城堡')),

  // ---- 龙（22） ----
  dragon(V, 'exalted_dragon', '崇高之龙', 'Exalted Dragon', 1, 'str', 7, `${PER_SCALE}，这条龙的攻击点数 +1。若你杀死这条龙，可以从每张龙主卡上各收取 1 枚龙鳞。${REMAIN}`),
  dragon(V, 'brimstone_wyvern', '硫磺飞龙', 'Brimstone Wyvern', 1, 'str', 5, `硫磺飞龙的硫磺恶臭弥漫在这片满是焦痕的大地上。${REMAIN}`),
  dragon(V, 'red_dragon', '红龙', 'Red Dragon', 2, 'str', 9,
    `若你落败，不失去生命，改为把你的 1 名随从放到此牌上。若你杀死这条龙，可以拿走此牌上的任意随从，然后弃掉其余的。这些随从不计入此格的牌数。${REMAIN}`),
  dragon(V, 'two_headed_dragon', '双头龙', 'Two-Headed Dragon', 1, 'str', 7, `这条龙掷 2 颗骰，以两者之和作为它的攻击骰点数。${REMAIN}`),
  dragon(V, 'dragon_matriarch', '龙母', 'Dragon Matriarch', 1, 'str', 7, `所有区域中每有另外 1 条正面朝上的龙，这条龙的攻击点数 +1。${REMAIN}`),
  dragon(V, 'dragon_whelp', '龙崽', 'Dragon Whelp', 2, 'str', 3, FLEE('龙崽')),
  dragon(V, 'swordscale_dragon', '剑鳞龙', 'Swordscale Dragon', 1, 'str', 7, `若你杀死这条龙，可以从购买牌堆拿 1 把剑。${REMAIN}`),
  dragon(V, 'ruby_dragon', '红玉龙', 'Ruby Dragon', 1, 'str', 7, `这条龙不能被回避。${REMAIN}`),
  dragon(V, 'amphiptere_g', '翼蛇', 'Amphiptere', 1, 'str', 4, `在你与翼蛇战斗之前，它先喷吐一次：若你持有任何盔甲，失去 1 条生命。${REMAIN}`),
  dragon(V, 'black_dragon', '黑龙', 'Black Dragon', 1, 'str', 7, `战斗中你不能使用任何盔甲，除非它是魔法物品。${REMAIN}`),
  dragon(V, 'ivory_dragon', '象牙龙', 'Ivory Dragon', 1, 'str', 7, `战斗中你不能使用任何武器，除非它是魔法物品。${REMAIN}`),
  dragon(V, 'volcanic_dragon', '火山龙', 'Volcanic Dragon', 1, 'str', 8, BREATH(false, ROLL_GE('技巧', '你必须弃掉此格上的其他所有牌。')) + REMAIN),
  dragon(V, 'dragon_toad', '龙蟾', 'Dragon Toad', 1, 'str', 1, `若你的攻击骰点数低于这条龙的攻击骰点数，战斗结算后你变成蟾蜍 3 回合。${REMAIN}`),
  dragon(V, 'wyvern_g', '双足飞龙', 'Wyvern', 1, 'str', 5, `这头邪恶的生物在这里筑了巢穴。${REMAIN}`),
  dragon(V, 'inferno_dragon', '炼狱龙', 'Inferno Dragon', 1, 'str', 7,
    BREATH(false, '此格的每名角色各掷 1 颗骰，点数大于或等于自己技巧的角色失去 1 条生命。') + REMAIN),
  dragon(V, 'hydra_dragon', '九头蛇龙', 'Hydra Dragon', 1, 'str', 7, `若你击败这条龙，除非你的攻击点数领先 3 点或更多，否则此次攻击视为平局。${REMAIN}`),
  dragon(V, 'mountain_dragon_g', '山岳巨龙', 'Mountain Dragon', 1, 'str', 8, `在你与这条龙战斗之前，它先喷吐一次：掷 1 颗骰，若点数大于或等于你的技巧，失去 1 条生命。${REMAIN}`),
  dragon(V, 'cloud_dragon_g', '云龙', 'Cloud Dragon', 1, 'str', 8, `一头巨大的云龙正在这一带肆虐。${REMAIN}`),
  dragon(V, 'storm_dragon', '风暴龙', 'Storm Dragon', 1, 'str', 8, BREATH(false, '若你持有任何武器或盔甲，失去 1 条生命。') + REMAIN),
  dragon(V, 'fire_drake', '火焰幼龙', 'Fire Drake', 1, 'str', 6, BREATH(false, ROLL_GE('技巧', '失去 1 条生命。')) + REMAIN),

  // ---- 邪教徒（9，力量，遭遇编号 2） ----
  cultist('varthrax', 'varthrax_zealot', '瓦斯拉克斯狂信徒', 'Varthrax Zealot', 4, 2, HE_REMAINS),
  cultist('varthrax', 'varthrax_warrior', '瓦斯拉克斯战士', 'Varthrax Warrior', 3, 3, HE_REMAINS),
  cultist('varthrax', 'varthrax_warlord', '瓦斯拉克斯军阀', 'Varthrax Warlord', 2, 4, HE_REMAINS),

  // ---- 陌生人（3） ----
  stranger(V, 'dream_singer', '梦歌者', 'Dream Singer',
    '揭示时在这里放共 4 个沉睡标记。每次拜访限一次，你可以从梦歌者处拿 1 个沉睡标记，放到任意区域的一个敌人身上。4 个都被拿走后，梦歌者离去，置入弃牌堆。'),
  stranger(V, 'dragon_speaker', '龙语者', 'Dragon Speaker', '龙语者会留在这里，直到游戏结束。查看龙王牌堆顶的 5 张牌，以任意顺序放回牌堆顶。'),
  stranger(V, 'martial_artist', '武术大师', 'Martial Artist', '武术大师会留在这里，直到游戏结束。你可以弃掉任意枚你的龙鳞，每弃掉 1 枚获得 1 点力量或 1 点技巧。'),

  // ---- 魔法物品（7） ----
  magic(V, 'banner_of_valour', '勇武战旗', 'Banner of Valour', '战斗中你的每名随从使你的力量 +1。代替你战斗的随从力量 +3。若你没有任何随从，必须抛弃勇武战旗。'),
  magic(V, 'holy_lance_g', '圣枪', 'Holy Lance', '邪恶角色不能持有圣枪。战斗中你的力量 +1；与龙战斗时力量改为 +3。',
    { sub: 'weapon', mods: { battle: 1, vsDragon: 2, forbid: 'evil' } }),
  magic(V, 'dragon_talon', '龙爪', 'Dragon Talon', '战斗和灵能战斗中，你每枚与对手匹配的龙鳞使攻击点数 +2，而不是 +1。', { sub: 'weapon' }),
  magic(V, 'exorcists_blade', '驱魔者之刃', "Exorcist's Blade", '灵能战斗中你可以用你的力量代替技巧。', { sub: 'weapon' }),
  magic(V, 'dragon_helm', '龙盔', 'Dragon Helm', '战斗中你的力量 +1。你不受龙的喷吐影响。', { sub: 'armour', mods: { battle: 1 } }),
  magic(V, 'dragon_bane', '屠龙刃', 'Dragon Bane', '与龙战斗时你的力量翻倍。若你被龙击败，必须抛弃屠龙刃。', { sub: 'weapon' }),
  magic(V, 'dragonscale_shirt', '龙鳞衫', 'Dragonscale Shirt',
    '你不受龙的喷吐影响。若你在战斗或灵能战斗中落败，可以弃掉你的 1 枚龙鳞；若这样做，此次攻击改为视为平局。', { sub: 'armour' }),

  // ---- 随从（4） ----
  follower(V, 'battle_seeker', '求战者', 'Battle Seeker', '若你移入的格子上有 1 个或更多敌人，可以在那里结束移动，而不必走满掷骰点数。'),
  follower(V, 'dragon_stalkers', '猎龙追踪者', 'Dragon Stalkers', '若你在自己的回合中击败一条龙，可以额外进行一个回合。每轮只能这样做一次。'),
  follower(V, 'wyrm_slayer', '屠龙勇士', 'Wyrm Slayer', '战斗中你的力量 +2。屠龙勇士是你的随从期间，你不能回避龙。', { mods: { battle: 2 } }),
  follower(V, 'firelands_envoy', '火焰之地使者', 'Firelands Envoy', '每当你遭遇龙鳞，可以从任意一个龙牌堆抽龙牌，而不必从与你所在格龙鳞匹配的牌堆抽。'),

  // ---- 地点（5） ----
  place(V, 'great_portal', '巨门', 'Great Portal',
    '巨门会留在这里，直到游戏结束。掷 1 颗骰，可以加上你的力量、技巧，以及你每有 1 枚龙鳞加 1：' +
    `${PORTAL_TABLE('失去 1 条生命，并失去下一回合')}失去下一回合（15–21）移动到危难平原（22 及以上）移动到谕令王冠。`),
  // 卡面遭遇编号是 1（[EN]、[PL] 一致）
  place(V, 'dragonspine_pass', '龙脊隘口', 'Dragonspine Pass',
    '龙脊隘口会留在这里，直到游戏结束。掷 1 颗骰：若点数大于或等于本区域中龙的数量，你可以传送到本区域的任意另一格；若点数较低，你必须把本区域中你选择的一条龙移到此格。', 1),
  place(V, 'dragon_hatchery', '龙巢', 'Dragon Hatchery',
    `龙巢会留在这里，直到游戏结束。拿起龙王牌堆顶的 3 张牌，不要查看也不要改变顺序，放到冒险牌堆顶。${IF_KING('varthrax')}改为从他的牌堆拿 6 张。`),
  place(V, 'temple_of_varthrax', '瓦斯拉克斯神庙', 'Temple of Varthrax', OFFERING('神庙', '弃掉你的 1 名随从')),
  place(V, 'varthrax_war_council', '瓦斯拉克斯战争议会', 'Varthrax War Council', CONCLAVE('战争议会', '名随从')),
];

// ======================= 卡多鲁斯牌堆（56 张，金） =======================
const CADORUS_DECK: CardDef[] = [
  // ---- 事件（6） ----
  event(C, 'dragon_rage', '龙怒', 'Dragon Rage', 1, `你遭受龙王的龙怒，然后弃掉此牌。${IF_KING('cadorus')}所有角色都遭受他的龙怒。`),
  event(C, 'village_raid', '突袭村庄', 'Village Raid', 2, RAID('村庄')),
  event(C, 'fiery_onslaught', '烈焰猛攻', 'Fiery Onslaught', 1,
    `拿起龙王牌堆顶的 5 张牌，不要查看也不要改变顺序，放到冒险牌堆顶，然后弃掉此牌。${IF_KING('cadorus')}改为从他的牌堆拿 10 张。`),
  event(C, 'dragon_dawn', '群龙苏醒', 'Dragon Dawn', 1, '弃掉所有区域中所有龙身上的沉睡标记，然后弃掉此牌。'),
  event(C, 'surprise_attack', '突然袭击', 'Surprise Attack', 1, '一条龙抓起你又把你摔到地上！掷 1 颗骰，按逆时针方向移动相应格数，然后失去 1 条生命。随后这条龙飞进弃牌堆。'),

  // ---- 龙（19） ----
  dragon(C, 'dragons_lair', '龙穴', "Dragon's Lair", 1, 'str', 7,
    `若你杀死这条龙，可以洗劫它的巢穴：抽卡多鲁斯牌堆顶的 5 张牌，拿其中你选择的 1 件物品，然后弃掉其余的牌。${REMAIN}`),
  dragon(C, 'wyvern_fledgling', '雏飞龙', 'Wyvern Fledgling', 2, 'str', 3, FLEE('雏飞龙')),
  dragon(C, 'desert_drake', '沙漠幼龙', 'Desert Drake', 1, 'str', 6, `${REMAIN}若你落败，除失去 1 条生命外，这条龙还会把你丢到你选择的一个沙漠格。`),
  dragon(C, 'amber_dragon', '琥珀龙', 'Amber Dragon', 1, 'str', 7, BREATH(false, ROLL_GE('力量', '你必须失去下一回合。')) + REMAIN),
  // 东方龙（冰霜之地重印）：力量 / 技巧都是 6，遭遇编号 1
  c(C, 'eastern_dragon_g', 'enemy', '东方龙', 'Eastern Dragon', 1,
    `若你的力量低于你的技巧，必须与它进行战斗；否则必须与它进行灵能战斗。若你落败，除失去 1 条生命外，还须随机丢下 1 件魔法物品。${REMAIN}`,
    { enc: 1, sub: 'dragon', str: 6, craft: 6, either: true }),
  dragon(C, 'topaz_dragon', '黄玉龙', 'Topaz Dragon', 1, 'craft', 7, `这条龙不能被回避。${REMAIN}`),
  dragon(C, 'gold_dragon', '金龙', 'Gold Dragon', 2, 'craft', 9,
    `若你落败，不失去生命，改为把你的全部金币放到此牌上。若你杀死这条龙，可以拿走此牌上的任意金币，然后弃掉其余的。${REMAIN}`),
  dragon(C, 'copper_wyvern', '铜飞龙', 'Copper Wyvern', 2, 'craft', 5, `一头铜飞龙正在攻击这一带的一切。${REMAIN}`),
  dragon(C, 'bronze_dragon_g', '青铜龙', 'Bronze Dragon', 1, 'str', 8, `一头强大的青铜龙在这一带筑起了巢穴。${REMAIN}`),
  dragon(C, 'covetous_dragon', '贪婪之龙', 'Covetous Dragon', 1, 'craft', 7,
    `若你落败，不失去生命，改为把你的 1 件物品放到此牌上。若你杀死这条龙，可以拿走此牌上的任意物品，然后弃掉其余的。这些物品不计入此格的牌数。${REMAIN}`),
  dragon(C, 'frost_drake_dragon', '霜龙', 'Frost Drake', 1, 'str', 6, BREATH(false, ROLL_GE('力量', '你必须失去下一回合。')) + REMAIN),
  // 官方 FAQ 勘误：“战斗”应为“灵能战斗”
  dragon(C, 'gilded_dragon', '镀金龙', 'Gilded Dragon', 1, 'craft', 7, BREATH(true, ROLL_GE('技巧', '你自动落败。')) + REMAIN),
  dragon(C, 'ethereal_drake', '灵体幼龙', 'Ethereal Drake', 1, 'craft', 6, `若你击败这条龙，掷 1 颗骰。若掷出 1 或 2，此次攻击视为平局。${REMAIN}`),
  dragon(C, 'ancient_dragon', '远古巨龙', 'Ancient Dragon', 1, 'str', 10, `若你落败，除失去 1 条生命外，你还要遭受龙王的龙怒。${REMAIN}`),
  dragon(C, 'miser_dragon_g', '守财龙', 'Miser Dragon', 1, 'str', 8, `若你杀死这条龙，掷 1 颗骰，获得等量的金币。${REMAIN}`),
  dragon(C, 'radiant_dragon', '光辉龙', 'Radiant Dragon', 1, 'craft', 7, BREATH(true, ROLL_GE('技巧', '你必须失去全部命运。')) + REMAIN),

  // ---- 邪教徒（9，力量 / 技巧，遭遇编号 1） ----
  weakCultist('cadorus_priestess', '卡多鲁斯女祭司', 'Cadorus Priestess', 3, 3, SHE_REMAINS),
  weakCultist('cadorus_archpriest', '卡多鲁斯大祭司', 'Cadorus Archpriest', 2, 4, HE_REMAINS),
  weakCultist('cadorus_acolyte', '卡多鲁斯侍僧', 'Cadorus Acolyte', 4, 2, SHE_REMAINS),

  // ---- 陌生人（5） ----
  stranger(C, 'shrine_priest', '神龛祭司', 'Shrine Priest',
    '神龛祭司会留在这里，直到游戏结束。你必须选择杀死你的 1 名随从，或失去 1 条生命。若你杀死随从，你变为邪恶阵营。若你有随从却选择失去生命，你变为善良阵营。'),
  stranger(C, 'dragonwing_flyer', '龙翼飞行者', 'Dragonwing Flyer',
    '龙翼飞行者会留在这里，直到游戏结束。在你的下一回合，你可以不掷骰移动，改为传送到任意区域中另一个有龙鳞或正面朝上的龙牌的格子。'),
  stranger(C, 'dragonfire_warlock', '龙火术士', 'Dragonfire Warlock', '第一个拜访龙火术士并弃掉自己 1 枚龙鳞的角色获得一张护符。护符被拿走后，术士离去，置入弃牌堆。'),
  stranger(C, 'dragon_spirits', '龙魂', 'Dragon Spirits',
    '每次拜访限一次，你可以从本区域拿 1 枚龙鳞放到此牌上，或从此牌上拿 1 枚龙鳞放到本区域任意一个还没有龙鳞的格子。若此牌上放了 4 枚龙鳞，龙魂消散，置入弃牌堆。'),
  stranger(C, 'faerie_dragon', '妖精龙', 'Faerie Dragon',
    '妖精龙会实现你选择的以下一个愿望，然后消失，置入弃牌堆：获得 1 个法术、1 金币、1 点力量、1 点技巧、1 条生命或 1 点命运；或传送到本区域的任意一格。'),

  // ---- 物品（2） ----
  object(C, 'dragon_tears', '龙泪', 'Dragon Tears', '若你拜访城市的炼金术士，可以弃掉龙泪，获得 5 金币。'),
  object(C, 'dragon_eggs', '龙蛋', 'Dragon Eggs', '你可以在术士洞穴弃掉龙蛋，获得一张护符。若你被龙击败，必须抛弃龙蛋。'),

  // ---- 魔法物品（7） ----
  magic(C, 'wyvern_staff', '飞龙法杖', 'Wyvern Staff', '你可以奴役 1 条你遭遇的龙，而不与它进行战斗（把它放到此牌上）。你可以弃掉法杖和被奴役的龙，直到回合结束前，把那条龙的力量加到你的力量上。'),
  magic(C, 'dragon_amulet', '龙纹护身符', 'Dragon Amulet', '战斗和灵能战斗中，你的全部龙鳞都视为与对手匹配。'),
  magic(C, 'golden_gauntlet', '黄金护手', 'Golden Gauntlet', '你的力量 +2。', { mods: { str: 2 } }),
  magic(C, 'dragon_bracelet', '龙镯', 'Dragon Bracelet', '只要你持有龙镯，你的力量就视为 7（即使你的实际力量更高）。你不能计入来自其他物品、随从、法术或特殊能力的任何力量加成。'),
  magic(C, 'magic_tankard', '魔法酒杯', 'Magic Tankard', '每当你拜访酒馆，可以在掷骰之前将生命恢复至你的生命值。你在沙漠不会失去生命。'),
  magic(C, 'hand_of_midas', '迈达斯之手', 'Hand of Midas', '迈达斯之手可以把你的任意件物品和任意名随从变成金币：弃掉选定的物品和随从，每弃掉 1 张获得 1 金币。此过程不可逆转。'),
  magic(C, 'crown_of_domination', '支配王冠', 'Crown of Domination', '你可以奴役 1 条你遭遇的龙，而不与它进行灵能战斗（把它放到此牌上）。你可以弃掉王冠和被奴役的龙，直到回合结束前，把那条龙的技巧加到你的技巧上。'),

  // ---- 随从（4） ----
  follower(C, 'hoard_thief', '宝藏窃贼', 'Hoard Thief', '每当你遭遇敌人，可以获得 2 金币。每回合只能这样做一次。'),
  follower(C, 'treasure_hunter_g', '寻宝人', 'Treasure Hunter', '若你移入的格子上有 1 件或更多物品，可以在那里结束移动，而不必走满掷骰点数。若你在战斗或灵能战斗中落败，寻宝人离去，置入弃牌堆。'),
  follower(C, 'dragon_rider_follower', '驭龙骑手', 'Dragon Rider', '你可以不掷骰移动，改为弃掉你的 1 枚龙鳞，传送到同一区域的任意一格。'),
  follower(C, 'luck_dragon', '幸运龙', 'Luck Dragon', '在你的回合开始时，你可以恢复 1 点命运。你可以随时弃掉幸运龙，将命运补满至你的命运值。'),

  // ---- 地点（4） ----
  place(C, 'dragon_roost', '龙栖地', 'Dragon Roost',
    '龙栖地会留在这里，直到游戏结束。抽 1 个龙标记。若抽到龙鳞，把它放到本区域任意一个还没有龙鳞的格子；否则正常结算这个龙标记。'),
  place(C, 'cadorus_conclave', '卡多鲁斯秘会', 'Cadorus Conclave', CONCLAVE('秘会', '件物品')),
  place(C, 'treasure_hoard', '宝藏堆', 'Treasure Hoard', '揭示时在这里放共 8 金币。每次拜访限一次，你可以从宝藏堆拿 2 金币。8 金币都被拿走后，宝藏堆耗尽，置入弃牌堆。'),
  place(C, 'shrine_of_cadorus', '卡多鲁斯神龛', 'Shrine of Cadorus', OFFERING('神龛', '弃掉你的全部金币')),
];

// ======================= 格里利普斯牌堆（56 张，绿） =======================
const GRILIPUS_DECK: CardDef[] = [
  // ---- 事件（6） ----
  event(G, 'temple_raid', '突袭神殿', 'Temple Raid', 2, RAID('神殿')),
  event(G, 'dragon_sleep_g', '龙之沉睡', 'Dragon Sleep', 1, DRAGON_SLEEP),
  event(G, 'deadly_rivals_g', '死敌', 'Deadly Rivals', 1, DEADLY_RIVALS),
  event(G, 'dragon_fury', '龙之狂暴', 'Dragon Fury', 1, '接下来 2 轮，角色在回合开始时抽 2 个龙标记，而不是只抽 1 个，然后弃掉此牌。'),
  event(G, 'dragon_decree', '龙之敕令', 'Dragon Decree', 1,
    `在本区域每个有龙鳞的格子上，各从龙王的牌堆抽 1 张牌正面朝上放上去（抽到的事件直接弃掉，不结算效果），然后弃掉此牌。${IF_KING('grilipus')}此事件影响所有区域。`),

  // ---- 龙（21） ----
  dragon(G, 'green_dragon', '绿龙', 'Green Dragon', 2, 'craft', 9,
    `若你落败，不失去生命，改为把你的全部法术放到此牌上。若你杀死这条龙，可以拿走此牌上的任意法术（若技巧允许），然后弃掉其余的。这些法术不计入此格的牌数。${REMAIN}`),
  dragon(G, 'zombie_dragon_g', '僵尸龙', 'Zombie Dragon', 1, 'craft', 8, `一条可怕的僵尸龙正在这一带肆虐。${REMAIN}`),
  dragon(G, 'shadow_dragon', '暗影龙', 'Shadow Dragon', 1, 'craft', 8, BREATH(true, ROLL_GE('力量', '你必须从你的攻击点数中减去这个点数。')) + REMAIN),
  dragon(G, 'dracolich', '龙巫妖', 'Dracolich', 1, 'craft', 10,
    `若你落败，除失去 1 条生命外，在此牌上放 1 个生命标记。若龙巫妖被击败时还有生命标记，它不会被杀死，而是失去 1 个生命标记。${REMAIN}`),
  dragon(G, 'vampiric_dragon', '吸血龙', 'Vampiric Dragon', 1, 'craft', 9,
    `若你落败，除失去 1 条生命外，这条龙还会随机杀死你的 1 名随从。若你没有随从，改为额外失去 1 条生命。${REMAIN}`),
  dragon(G, 'wyrmling', '小龙', 'Wyrmling', 2, 'craft', 3, FLEE('小龙')),
  dragon(G, 'arboreal_dragon', '树龙', 'Arboreal Dragon', 1, 'craft', 7, `若你杀死这条龙，可以${FULL_SPELLS}。${REMAIN}`),
  dragon(G, 'mist_dragon', '雾龙', 'Mist Dragon', 1, 'craft', 7,
    `在你与这条龙进行灵能战斗之前，掷 2 颗骰。你必须用较低的点数作为你的攻击骰，这条龙用较高的点数作为它的攻击骰。${REMAIN}`),
  dragon(G, 'vapour_dragon', '水汽龙', 'Vapour Dragon', 1, 'craft', 7, BREATH(true, ROLL_GE('力量', '你必须失去下一回合。')) + REMAIN),
  dragon(G, 'woodland_drake_g', '林地幼龙', 'Woodland Drake', 1, 'craft', 6, `若在树林遭遇这条龙，它的攻击骰 +3。${REMAIN}`),
  dragon(G, 'emerald_dragon', '翡翠龙', 'Emerald Dragon', 1, 'craft', 7, `这条龙不能被回避。${REMAIN}`),
  dragon(G, 'spectral_dragon', '幽灵龙', 'Spectral Dragon', 1, 'craft', 7, BREATH(true, ROLL_GE('力量', '你必须弃掉你的全部法术。')) + REMAIN),
  dragon(G, 'slumbering_dragon', '沉睡之龙', 'Slumbering Dragon', 1, 'craft', 9, `揭示时在这条龙身上放 1 个沉睡标记。${REMAIN}`),
  dragon(G, 'venomous_dragon', '毒龙', 'Venomous Dragon', 1, 'craft', 7, BREATH(true, ROLL_GE('力量', '你若落败，额外失去 2 条生命。')) + REMAIN),
  dragon(G, 'nether_drake', '冥界幼龙', 'Nether Drake', 1, 'craft', 6, `若你支付命运重掷攻击骰而掷出更低的点数，你被杀死。${REMAIN}`),
  dragon(G, 'amethyst_dragon', '紫晶龙', 'Amethyst Dragon', 1, 'craft', 8, `一条强大的紫晶龙凭借它渊博的奥术技艺统治着这片区域。${REMAIN}`),
  dragon(G, 'plague_dragon', '瘟疫龙', 'Plague Dragon', 1, 'craft', 7, BREATH(true, ROLL_GE('力量', '失去 1 点力量。')) + REMAIN),
  dragon(G, 'carrion_drake', '食腐幼龙', 'Carrion Drake', 1, 'craft', 6, `若你落败，不失去生命，改为必须弃掉你的全部战利品。${REMAIN}`),
  dragon(G, 'swamp_dragon', '沼泽龙', 'Swamp Dragon', 1, 'craft', 7, BREATH(true, ROLL_GE('力量', '你下一回合必须只移动 1 格，而不是正常移动。')) + REMAIN),

  // ---- 邪教徒（9，技巧，遭遇编号 3） ----
  cultist('grilipus', 'grilipus_druid', '格里利普斯德鲁伊', 'Grilipus Druid', 3, 3, HE_REMAINS),
  cultist('grilipus', 'grilipus_druidess', '格里利普斯女德鲁伊', 'Grilipus Druidess', 2, 4, SHE_REMAINS),
  cultist('grilipus', 'grilipus_shaman', '格里利普斯萨满', 'Grilipus Shaman', 4, 2, HE_REMAINS),

  // ---- 陌生人（4） ----
  stranger(G, 'celestial_dragon', '天界龙', 'Celestial Dragon', '你可以选择将生命恢复至你的生命值，或将命运补满至你的命运值。随后这条龙飞进弃牌堆。'),
  stranger(G, 'sprite_dragon', '精怪龙', 'Sprite Dragon',
    `揭示时抽 4 个法术，正面朝上放到此牌上。每次拜访限一次，你可以从此牌上拿 1 个你选择的法术（若技巧允许）。4 个法术都被拿走后，这条龙飞进弃牌堆。这些法术不计入此格的牌数。`),
  stranger(G, 'spell_caller', '唤法者', 'Spell Caller', '唤法者会留在这里，直到游戏结束。你可以拿走弃牌堆最上面的法术（若技巧允许）。你不能在拿到它的同一轮施放这个法术。'),
  stranger(G, 'st_george', '圣乔治', 'St. George', '你可以把圣乔治移到任意一个有龙牌的格子。然后你必须选择那一格上的 1 张龙牌并弃掉它。'),

  // ---- 魔法物品（6） ----
  magic(G, 'dragonskull_wand', '龙颅魔杖', 'Dragonskull Wand', `你可以弃掉你的 1 枚龙鳞，${FULL_SPELLS}。`),
  magic(G, 'dragonfire_skull', '龙火颅骨', 'Dragonfire Skull', '若你与角色或生物进行战斗或灵能战斗，可以在掷出攻击骰后弃掉颅骨，无论攻击点数多少都自动获胜。'),
  magic(G, 'psionic_wand', '灵能魔杖', 'Psionic Wand', '战斗中你可以用你的技巧代替力量。', { sub: 'weapon' }),
  magic(G, 'dragon_charm', '龙形挂饰', 'Dragon Charm', '当你刚完成移动时，可以把同一区域的 1 枚龙鳞移到你所在的格子。每轮只能这样做一次。你可以弃掉你的 1 枚龙鳞，直到回合结束前回避任何龙。'),
  magic(G, 'wand_of_terror', '恐惧魔杖', 'Wand of Terror',
    '当你即将与敌人进行战斗或灵能战斗时，可以使用此魔杖：掷 2 颗骰。若点数大于或等于该敌人的力量或技巧，把它移到本区域的任意另一格；若较低，照常结算这次攻击。'),
  magic(G, 'dragon_lore', '龙之学识', 'Dragon Lore', '每当你抽龙牌，可以弃掉 1 张你不想遭遇的牌，再从同一牌堆抽 1 张代替它，你必须遭遇新抽的牌。若你被邪教徒击败，必须抛弃龙之学识。'),

  // ---- 随从（4） ----
  follower(G, 'woodland_elf', '林地精灵', 'Woodland Elf', '你可以不掷骰移动，改为传送到任意区域的树林。'),
  follower(G, 'verdant_witch', '翠绿女巫', 'Verdant Witch', '每当你抽法术，可以比要求多抽 1 张。然后你必须弃掉 1 个你不想保留的法术。'),
  follower(G, 'dragonet', '龙仔', 'Dragonet', '与龙战斗时，把你的技巧值加到你的力量上。'),
  follower(G, 'mystic_dragon', '秘法龙', 'Mystic Dragon', '在你的回合开始时，你可以获得 1 个法术（若技巧允许）。'),

  // ---- 地点（6） ----
  place(G, 'grilipus_coven', '格里利普斯女巫集会', 'Grilipus Coven', CONCLAVE('女巫集会', '个法术')),
  place(G, 'dragonspire', '龙之尖塔', 'Dragonspire',
    '龙之尖塔会留在这里，直到游戏结束。掷 1 颗骰，本区域每有 1 枚龙鳞、你每有 1 枚龙鳞，都可以加 1：' +
    `${PORTAL_TABLE('遭受龙王的龙怒')}抽 1 个龙标记（15–21）移动到危难平原（22 及以上）移动到谕令王冠。`),
  place(G, 'tranquil_glade_g', '宁静空地', 'Tranquil Glade', '宁静空地会留在这里，直到游戏结束。你可以放弃下一回合，将生命恢复至你的生命值。'),
  place(G, 'verdant_altar', '翠绿祭坛', 'Verdant Altar',
    `祭坛会留在这里，直到游戏结束。在这里掷 2 颗骰祈祷，结果同神殿。若结果是被奴役，改为失去下一回合。${IF_KING('grilipus')}你可以把点数加至多 3。`),
  place(G, 'cave_of_bones', '白骨洞穴', 'Cave of Bones',
    '白骨洞穴会留在这里，直到游戏结束。抽 1 个龙标记。若抽到与龙王匹配的龙鳞，你可以立即收取它；否则正常结算这个龙标记。'),
  // 卡面遭遇编号是 1（[EN]、[PL] 一致）
  place(G, 'sacrificial_stone', '献祭石', 'Sacrificial Stone', '献祭石会留在这里，直到游戏结束。从冒险牌堆抽 1 张牌放到此格。若抽到龙，你被杀死；否则正常遭遇这张牌。', 1),
];

// ======================= 龙主卡（3） =======================
const LORD_TEXT = (lord: LordId, rage: string) => {
  const n = LORD_NAME[lord];
  return `与${n}对决的角色必须选择用力量还是技巧攻击。每击败${n}一次，必须从此卡移除 1 条生命，并立即再次攻击他。若角色落败，除失去 1 条生命外，他的回合结束，并遭受龙怒效果。\n` +
    `移除${n}最后一条生命的角色赢得游戏！若其他角色已经移除了${n}的部分生命，只需移除他剩余的生命即可获胜。\n` +
    `龙怒：${rage}`;
};
const RAGE: Record<LordId, string> = {
  varthrax: '弃掉你的 1 名随从。若你没有随从，改为失去 1 条生命。',
  cadorus: '弃掉你的 1 件物品。若你没有物品，改为失去 1 条生命。',
  grilipus: '弃掉你的 1 个法术。若你没有法术，改为失去 1 条生命。',
};
const LORD_STATS: Record<LordId, [number, number]> = { varthrax: [14, 10], cadorus: [12, 12], grilipus: [10, 14] };
const LORD_EN: Record<LordId, string> = { varthrax: 'Varthrax', cadorus: 'Cadorus', grilipus: 'Grilipus' };
const LORD_IDS: LordId[] = ['varthrax', 'cadorus', 'grilipus'];
/** 龙主的生命（开局在每张龙主卡上放 5 个生命标记） */
export const DRACONIC_LORD_LIVES = 5;
const LORD_CARDS: CardDef[] = LORD_IDS.map((l) =>
  // 不是 'dragon' 子类型：只影响龙的效果不影响龙主；用力量或技巧对决，记 either
  c('draconic', `lord_${l}`, 'enemy', LORD_NAME[l], LORD_EN[l], 1, LORD_TEXT(l, RAGE[l]), { str: LORD_STATS[l][0], craft: LORD_STATS[l][1], either: true }));

export interface DraconicLord {
  id: LordId;
  /** 龙主卡 id（'draconic' 牌堆） */
  card: string;
  name: string;
  en: string;
  str: number;
  craft: number;
  lives: number;
  /** 龙怒文字 */
  rage: string;
  /** 龙怒要弃掉的牌种（没有则失去 1 条生命） */
  rageDiscards: 'follower' | 'object' | 'spell';
  /** 对应的龙牌堆 */
  deck: DeckId;
}
export const DRACONIC_LORDS: DraconicLord[] = LORD_IDS.map((l) => ({
  id: l, card: `lord_${l}`, name: LORD_NAME[l], en: LORD_EN[l], str: LORD_STATS[l][0], craft: LORD_STATS[l][1],
  lives: DRACONIC_LORD_LIVES, rage: RAGE[l], rageDiscards: ({ varthrax: 'follower', cadorus: 'object', grilipus: 'spell' } as const)[l], deck: DRAGON_DECKS[l],
}));

// ======================= 替代结局（3） =======================
/** 龙王结局卡上印的龙王属性 */
export const DRAGON_KING_ENDING_STATS = { str: 12, craft: 12, lives: 5 } as const;
const ENDINGS: CardDef[] = [
  // 标准（Standard，两种变体都可用）
  c(ENDING, 'end_dragon_king', 'event', '龙王', 'Dragon King', 1,
    `龙王：力量 ${DRAGON_KING_ENDING_STATS.str}，技巧 ${DRAGON_KING_ENDING_STATS.craft}，生命 ${DRAGON_KING_ENDING_STATS.lives}。\n` +
    '谕令王冠上的角色必须在自己的每个回合为龙王掷 1 颗骰：' +
    '（1–2）弃掉一张护符；若你没有护符可弃，改为被杀死。' +
    '（3–4）从你开始按顺时针方向，所有角色都必须用力量或技巧攻击龙王；龙王每被击败一次，移除他的 1 条生命。' +
    '（5–6）用力量或技巧攻击龙王；每击败龙王一次，移除他的 1 条生命并立即再次攻击他；若平局或落败，你的回合结束。\n' +
    '移除龙王最后一条生命的角色赢得游戏！\n' +
    '谕令王冠上的角色不能相互遭遇，而是必须为龙王掷骰。\n' +
    '若谕令王冠上没有角色，龙王恢复全部生命。'),
  // 明置（Revealed）
  c(ENDING, 'end_domain_of_dragons', 'event', '群龙领域', 'Domain of Dragons', 1,
    '开局时随机抽 1 张龙主卡，正面朝上放在谕令王冠上；他就是本局的龙王。\n' +
    '每当角色抽到有力量值的敌人，立即把瓦斯拉克斯牌堆的顶牌放到该角色所在区域的冒险牌堆顶。\n' +
    '每当角色抽到物品，立即把卡多鲁斯牌堆的顶牌放到该角色所在区域的冒险牌堆顶。\n' +
    '每当角色抽到有技巧值的敌人，立即把格里利普斯牌堆的顶牌放到该角色所在区域的冒险牌堆顶。\n' +
    '每当角色杀死来自龙牌的敌人，可以从龙标记池中收取 1 枚与之匹配的龙鳞。\n' +
    '每当角色被要求抽龙标记，改为遭受龙王的龙怒。\n' +
    '谕令王冠上的角色必须与龙王对决。移除龙王最后一条生命的角色赢得游戏！'),
  // 明置（Revealed）
  c(ENDING, 'end_dragon_slayers', 'event', '屠龙者', 'Dragon Slayers', 1,
    '开局时把三张龙主卡正面朝上放在版图旁。不在龙主卡上放生命标记，改为在每张卡上放 5 枚龙鳞。\n' +
    '谕令王冠上的角色在自己的每个回合必须选择一名龙主，用力量或技巧攻击他。每击败一名龙主一次，必须从该龙主卡上拿 1 枚龙鳞放到自己的游戏区，然后攻击一名龙主或移动到威能之门。' +
    '若角色落败，除失去 1 条生命外，他的回合结束，并遭受龙怒效果。' +
    // 这一句只见于波兰语页（⚠ 见文档）
    '若平局，他的回合结束。\n' +
    '当一名龙主的 5 枚龙鳞都被拿走，把他的卡移出游戏。所有龙主都被移出游戏时，游戏区中龙鳞最多的角色获胜！若两名或更多角色并列最多，他们共享胜利。\n' +
    '即使谕令王冠上没有角色，龙主也不恢复生命。'),
];

export const DRAGON_CARDS: CardDef[] = [...VARTHRAX_DECK, ...CADORUS_DECK, ...GRILIPUS_DECK, ...LORD_CARDS, ...ENDINGS];

/** 明置专用的结局（左上角印有明置图标，暗置变体要移除） */
export const DRAGON_REVEALED_ONLY: string[] = ['end_domain_of_dragons', 'end_dragon_slayers'];
/** 暗置专用的结局（龙王结局是“标准”结局，两种变体都可用） */
export const DRAGON_HIDDEN_ONLY: string[] = [];
/** 结局用到的本扩展组件：lords 龙主卡、decks 三个龙牌堆、scales 龙鳞（龙标记池） */
export const DRAGON_ENDING_USES: Record<string, ('lords' | 'decks' | 'scales')[]> = {
  end_dragon_king: [],
  end_domain_of_dragons: ['lords', 'decks', 'scales'],
  end_dragon_slayers: ['lords', 'scales'],
};
/** 规则书：完整使用龙扩展（龙标记 + 覆盖板 + 龙王胜利条件）时不能同时使用替代结局 */
export const DRAGON_FULL_EXCLUDES_ENDINGS = true;

// ======================= 标记 =======================
/** 龙标记池（140 个，面朝下随机抽取）：每位龙主 40 枚龙鳞、龙袭 6、龙怒 6、龙眠 8 */
export const DRAGON_TOKENS = {
  scales: { varthrax: 40, cadorus: 40, grilipus: 40 } as Record<LordId, number>,
  strike: 6,
  rage: 6,
  slumber: 8,
} as const;
export const DRAGON_TOKEN_TOTAL = 140;
/** 沉睡标记 19 个（单独的池，不混入龙标记） */
export const DRAGON_SLEEP_TOKENS = 19;
/** 王冠标记 1 个（放在当前龙王的龙主卡上） */
export const DRAGON_CROWN_TOKENS = 1;
/** 龙标记的效果（规则书“龙标记说明”） */
export const DRAGON_TOKEN_TEXT: Record<'scale' | 'strike' | 'rage' | 'slumber', string> = {
  scale: '把龙鳞正面朝上放到与之匹配的龙主卡上。这可能使该龙主成为龙王。',
  strike: '抽到此标记的角色立即从池中再抽 2 个龙标记，按抽到的顺序结算。若又抽到龙袭，必须继续再抽。龙袭结算后弃掉。',
  rage: '抽到此标记的角色遭受当前龙王的龙怒。结算后弃掉。',
  slumber: '抽到此标记的角色在任意区域中他选择的一条龙身上放 1 个沉睡标记。若版图上没有龙，可以放到他选择的任意一个敌人身上；若版图上也没有敌人，龙眠没有效果。结算后弃掉。',
};
/** 龙主卡上集满几枚龙鳞成为龙王 */
export const SCALES_TO_CROWN = 3;
/** 沉睡的敌人力量和技巧各 -3（最低为 1）；每个敌人最多 1 个沉睡标记；作为战利品仍按卡面全值 */
export const SLEEP_PENALTY = 3;
/** 每枚与对手匹配的龙鳞使攻击点数 +1（龙爪改为 +2） */
export const SCALE_BONUS = 1;
/** 龙之孵化（Dragon Spawn）可选规则：开局每名角色在起始格顺 / 逆时针各放 1 枚龙鳞，共 2 枚 */
export const DRAGON_SPAWN_PER_CHARACTER = 2;

// ======================= 角色（6） =======================
export const DRAGON_CHARACTERS: CharacterDef[] = [
  {
    id: 'dragon_hunter', pack: 'dragon', name: '猎龙人', en: 'Dragon Hunter',
    str: 3, craft: 3, life: 4, fate: 2, align: 'neutral', start: 'o20', spells: 0, items: ['p_axe'],
    abilities: [
      '你开局时从购买牌堆拿 1 把斧头。',
      '你可以不掷骰移动，改为移动到你所在区域中另一格上离你最近的龙那里。若有两条或更多龙距离相同，由你选择移到哪一条。',
      '每当你与敌人进行战斗，可以使出致命一击：掷 2 颗骰，以两者之和作为你的攻击骰点数。若你使出致命一击且掷出对子，无论攻击点数多少，你都自动落败。',
    ],
  },
  {
    id: 'fire_wizard', pack: 'dragon', name: '火焰巫师', en: 'Fire Wizard',
    str: 2, craft: 4, life: 4, fate: 3, align: 'neutral', start: 'o4', spells: 0,
    abilities: [
      '在你的回合开始时，你可以获得 1 个法术（若技巧允许）。',
      '每当你即将与角色或生物进行战斗，可以掷出炎爆：掷 1 颗骰，加上你的技巧。若点数高于该角色的力量，他失去 1 条生命；若高于该生物的力量，它被杀死，被这样杀死的敌人不能作为战利品。若点数等于或低于该角色或生物的力量，炎爆无效，战斗照常结算，但你不能掷攻击骰。',
      '你不受龙的喷吐影响。',
    ],
  },
  {
    id: 'dragon_rider', pack: 'dragon', name: '驭龙者', en: 'Dragon Rider',
    str: 3, craft: 4, life: 4, fate: 3, align: 'good', start: 'o22', spells: 0,
    abilities: [
      '每当你与龙进行战斗或灵能战斗，你的攻击骰 +3。',
      '若你击败一条龙，可以俘获它，把它当作随从而不是战利品。你同时只能有 1 条被俘获的龙。拥有被俘获的龙时，你获得以下好处：掷移动骰后，可以把点数加至多 3；战斗和灵能战斗中可以掷 2 颗骰，取较高者作为攻击骰点数。',
    ],
  },
  {
    id: 'conjurer', pack: 'dragon', name: '戏法师', en: 'Conjurer',
    str: 2, craft: 4, life: 4, fate: 1, align: 'good', start: 'o12', spells: 1,
    abilities: [
      '你开局时有 1 个法术。',
      '游戏中你始终至少有 1 个法术（每当你施放最后一个法术，获得 1 个法术）。',
      '每当你遭遇指示抽一张或多张冒险牌的格子，可以施展戏法：若该格还没有冒险牌，你可以把同一区域内一张正面朝上的冒险牌移到你所在的格子。每轮只能这样做一次。',
    ],
  },
  {
    id: 'dragon_priestess', pack: 'dragon', name: '龙之女祭司', en: 'Dragon Priestess',
    str: 2, craft: 4, life: 4, fate: 5, align: 'evil', start: 'm12', spells: 2,
    abilities: [
      '你开局时有 2 个法术。',
      '每当你遭遇邪教徒，可以把它收为随从，而不是攻击它。',
      '祈祷掷骰后，你可以用全部、部分或不用你的随从举行仪式：每名参加仪式的随从使点数 +1。',
      '每当你遭遇龙，可以献祭而不是攻击它：弃掉你的 1 名随从、1 件物品或 1 个法术，然后掷 2 颗骰祈祷，结果同神殿。若结果是被奴役，改为失去下一回合。',
      '你不受龙怒影响。',
    ],
  },
  {
    id: 'minotaur', pack: 'dragon', name: '牛头人', en: 'Minotaur',
    str: 4, craft: 2, life: 5, fate: 2, align: 'evil', start: 'o8', spells: 0,
    abilities: [
      '每当你在自己的回合中即将进行战斗，可以冲撞：把你的移动骰点数加到你的力量上，直到战斗结束。',
      '你不能使用任何盔甲。',
    ],
  },
];

// ======================= 覆盖板：龙之国度（Dragon Realm） =======================
// 布局与主版图内域相同（规则书：“similar layout to the Inner Region”；FFG 宣传图上的格子顺序：
//   危难平原 → 龙石矿坑 → 吸血龙 → 龙巢 → 烈焰谷 → 九头蛇龙 → 贪婪之龙 → 龙骨地穴 → 危难平原，中央谕令王冠），
//   所以逐格对应到主版图内域 id：矿坑 ↔ 龙石矿坑、吸血鬼之塔 ↔ 吸血龙、深坑 ↔ 龙巢、狼人巢穴 ↔ 九头蛇龙、死神 ↔ 贪婪之龙、地穴 ↔ 龙骨地穴。
// 注意：龙石矿坑减的是力量、龙骨地穴减的是技巧（与主版图矿坑 / 地穴相反），目的地也不同。
// 引用矿坑 / 地穴的效果同样适用于龙石矿坑 / 龙骨地穴（DRAGON_REALM_ALIAS）。
const DR = (id: string, kind: string, name: string, en: string, text: string, gx: number, gy: number, region: 'inner' | 'crown' = 'inner'): SpaceDef =>
  ({ id, pack: 'dragon', region, kind, name, en, text, gx, gy });
const ROLL3 = (stat: '力量' | '技巧', self: string, d45: string, d6: string) =>
  `掷 3 颗骰，${PER_SCALE}，点数 +1；然后减去你的${stat}，直接移动到：0）${self}；1）危难平原；2–3）威能之门；4–5）${d45}；6 及以上）${d6}。`;
/** 谕令王冠（龙）：格子文字 */
export const DRAGON_CROWN_TEXT = '与龙王对决！';
/** 与龙王对决的规则（规则书第 14 页，龙之国度 / 龙之塔共用） */
export const DRAGON_KING_RULES: string[] = [
  '角色进入谕令王冠时立即攻击龙王，并选择用力量还是技巧攻击。每击败龙王一次，移除他的 1 条生命，并立即再次攻击他。移除龙王最后一条生命的角色赢得游戏！',
  '若平局或落败，回合结束，下一回合开始时必须再次攻击龙王。若落败，除失去 1 条生命外，还要遭受龙王卡上的龙怒。若角色被杀死且谕令王冠上没有其他角色，龙王恢复全部生命。',
  '在谕令王冠上的角色不移动，必须继续攻击龙王，不能回头。',
  '有角色在谕令王冠上时，龙主集满 3 枚龙鳞仍照常把 1 枚龙鳞放到格子上、弃掉另外 2 枚，但王冠标记不移动——龙王不变。',
  '一旦有角色到达谕令王冠并与龙王对决，此后被杀死的角色直接输掉游戏（本局剩余时间一直有效）。',
];
export const DRAGON_REALM_SPACES: SpaceDef[] = [
  DR('i0', 'plain_of_peril', '危难平原', 'Plain of Peril', '在此停下。此后每回合只能移动 1 格。', 2, 2),
  DR('i1', 'dr_mines', '龙石矿坑', 'Dragonstone Mines', ROLL3('力量', '龙石矿坑', '神殿', '礼拜堂'), 3, 2),
  DR('i2', 'dr_vampire', '吸血龙', 'Vampiric Dragon',
    `掷 1 颗骰，${PER_SCALE}，点数 +1，以此决定这条龙吸走几条生命。你可以杀死任意名随从来避免失去生命，每杀死 1 名随从抵消 1 条生命的损失。\n` +
    '1–2）失去 1 条生命；3–4）失去 2 条生命；5–6）失去 3 条生命；7–8）失去 4 条生命；9–10）失去 5 条生命；11 及以上）失去 6 条生命。', 4, 2),
  DR('i3', 'dr_hatchery', '龙巢', 'Dragon Hatchery',
    `掷 1 颗骰，与相应数量的幼龙逐一交战，直到你被击败或击败所有幼龙。每只幼龙的技巧为 4，${PER_SCALE}，它的攻击点数 +1。击败所有幼龙之前你不能继续前进。`, 4, 3),
  DR('i4', 'valley_of_fire', '烈焰谷', 'Valley of Fire', '你必须持有护符才能进入。只有持有护符才能进入此格；若没有，必须回头。谕令王冠只能从此格进入。', 4, 4),
  DR('i5', 'dr_hydra', '九头蛇龙', 'Hydra Dragon',
    `为你自己掷 2 颗骰，${PER_SCALE}，点数 +1，以此决定这条龙的力量，然后与它战斗。若你落败，失去 1 条生命，并在下一回合再次与同一条龙战斗。击败这条龙之前你不能继续前进。`, 3, 4),
  // 文字含官方 FAQ 1.1 勘误（没有金币时改为失去 1 条生命）
  DR('i6', 'dr_covetous', '贪婪之龙', 'Covetous Dragon',
    '为你自己掷 2 颗骰，再为这条龙掷 2 颗骰。若你的点数等于或低于它，弃掉 1 金币，并在下一回合再次为你自己和这条龙掷骰；若你没有金币，改为失去 1 条生命。若你的点数较高，下一回合你可以继续前进。', 2, 4),
  DR('i7', 'dr_crypt', '龙骨地穴', 'Dragonbone Crypt', ROLL3('技巧', '龙骨地穴', '诅咒林地', '墓地'), 2, 3),
  DR('crown', 'dr_crown', '谕令王冠', 'Crown of Command', DRAGON_CROWN_TEXT, 3, 3, 'crown'),
];
/** 龙之国度格子 → 主版图内域同位置格子的种类（规则：引用矿坑 / 地穴的效果也适用于龙石矿坑 / 龙骨地穴） */
export const DRAGON_REALM_ALIAS: Record<string, string> = { dr_mines: 'mines', dr_crypt: 'crypt' };
/** 龙之国度两条通往烈焰谷的路线（与主版图 INNER_PATHS 相同；每回合沿格子上的箭头前进 1 格，⚠ 箭头方向按主版图推断） */
export const DRAGON_REALM_PATHS: string[][] = [
  ['i0', 'i1', 'i2', 'i3', 'i4'],
  ['i0', 'i7', 'i6', 'i5', 'i4'],
];
/** 按所有龙主卡上的龙鳞总数加成的格子 */
export const DRAGON_REALM_SCALING: string[] = ['i1', 'i2', 'i3', 'i5', 'i7'];
/** 龙巢的幼龙技巧 */
export const DRAGON_HATCHLING_CRAFT = 4;

// ======================= 覆盖板：龙之塔（Dragon Tower） =======================
// 单一螺旋路径：危难平原 → 14 格台阶 → 谕令王冠。不掷骰移动：回合开始时从龙王牌堆抽格子上写的张数并遭遇，
// 结算完后前进 1 格，每杀死 1 个敌人再多前进 1 格；在阶梯（stairway）格被击败则后退 1 格（即使也杀死了敌人）；平局照常前进。
// 回合结束时弃掉龙之塔上的所有牌和标记。
// 格子顺序与抽牌数取自波兰语 wiki（Równiny Grozy (Smocza Wieża)、Schody1–14），与 FFG 宣传图上可辨认的“Draw 1/2/3 Cards”一致（⚠ 见文档）。
export interface DragonTowerSpace {
  /** 'dt0'（危难平原）…'dt14'，最后一格 'crown' */
  id: string;
  name: string;
  en: string;
  /** 回合开始时从龙王牌堆抽几张牌（谕令王冠为 0） */
  draw: number;
  /** 阶梯：在此被击败则后退 1 格（朝威能之门方向） */
  stairway: boolean;
  text: string;
}
const TOWER_DRAWS = [1, 2, 1, 2, 1, 2, 3, 2, 3, 2, 3, 4, 3, 4, 3];
export const DRAGON_TOWER_SPACES: DragonTowerSpace[] = [
  ...TOWER_DRAWS.map((n, i): DragonTowerSpace => {
    if (i === 0) {
      return { id: 'dt0', name: '危难平原', en: 'Plain of Peril', draw: n, stairway: false, text: `抽 ${n} 张牌。每回合移动 1 格，你每杀死 1 个敌人，再多移动 1 格。` };
    }
    const stairway = n % 2 === 0;
    return stairway
      ? { id: `dt${i}`, name: '阶梯', en: 'Stairway', draw: n, stairway, text: `抽 ${n} 张牌。若你被击败，后退 1 格。` }
      : { id: `dt${i}`, name: '塔层', en: 'Landing', draw: n, stairway, text: `抽 ${n} 张牌。` };
  }),
  { id: 'crown', name: '谕令王冠', en: 'Crown of Command', draw: 0, stairway: false, text: DRAGON_CROWN_TEXT },
];

// ======================= 其他规则常量 =======================
/** 牌 id → 所属龙主（龙牌堆） */
export const DRAGON_CARD_LORD: Record<string, LordId> = Object.fromEntries(
  DRAGON_CARDS.filter((x) => x.deck === 'varthrax' || x.deck === 'cadorus' || x.deck === 'grilipus').map((x) => [x.id, x.deck as LordId]));
/** 有喷吐攻击的龙（喷吐在战斗前结算；回避则不结算；龙盔、龙鳞衫、火焰巫师免疫） */
export const DRAGON_BREATH: string[] = DRAGON_CARDS.filter((x) => x.sub === 'dragon' && x.text.includes('先喷吐一次')).map((x) => x.id);
/** 邪教徒 → 对应龙主（该龙主是龙王时攻击骰 +3；龙之女祭司可收为随从） */
export const DRAGON_CULTIST_LORD: Record<string, LordId> = Object.fromEntries(
  DRAGON_CARDS.filter((x) => x.sub === 'cultist').map((x) => [x.id, x.deck as LordId]));
/** 对应龙主是龙王时效果增强的非邪教徒牌 */
export const DRAGON_KING_BOOST: Record<string, LordId> = {
  fire_storm: 'varthrax', dragon_hatchery: 'varthrax',
  dragon_rage: 'cadorus', fiery_onslaught: 'cadorus',
  dragon_decree: 'grilipus', verdant_altar: 'grilipus',
};
/** 揭示时在牌上放东西的牌：梦歌者 4 个沉睡标记、宝藏堆 8 金币、精怪龙 4 个法术、沉睡之龙 1 个沉睡标记 */
export const DRAGON_ON_REVEAL: Record<string, { sleep?: number; gold?: number; spells?: number }> = {
  dream_singer: { sleep: 4 },
  treasure_hoard: { gold: 8 },
  sprite_dragon: { spells: 4 },
  slumbering_dragon: { sleep: 1 },
};
/** 两个牌堆都有的同名牌（第二份加 '_g'） */
export const DRAGON_SHARED: Record<string, string> = { dragon_sleep_g: 'dragon_sleep', deadly_rivals_g: 'deadly_rivals' };
/** 与已收录扩展同名同效的重印牌 → 原牌 id */
export const DRAGON_REPRINTS: Record<string, string> = {
  amphiptere_g: 'amphiptere',
  cloud_dragon_g: 'cloud_dragon',
  mountain_dragon_g: 'mountain_dragon',
  wyvern_g: 'wyvern',
  holy_lance_g: 'holy_lance',
  eastern_dragon_g: 'eastern_dragon',
  bronze_dragon_g: 'bronze_dragon',
  miser_dragon_g: 'miser_dragon',
  treasure_hunter_g: 'treasure_hunter',
  zombie_dragon_g: 'zombie_dragon',
  woodland_drake_g: 'woodland_drake',
  tranquil_glade_g: 'tranquil_glade',
};
/** 子类型：龙牌里只有“龙”和“邪教徒”两种敌人 */
export const DRAGON_ENEMY_SUBS: CardSub[] = ['dragon', 'cultist'];

/**
 * 王冠挑战（可选规则）：龙之塔不盖住内域，而是放在主版图旁边，塔底的危难平原、塔顶的谕令王冠是塔上独立的两格
 * （rulings G12）。覆盖板模式下塔就是内域，塔底 / 塔顶仍沿用主版图的 i0 / crown。
 */
export const TOWER_BASE = 'dt0';
export const TOWER_TOP = 'dt15';
/** 龙之塔 1–14 格作为版图格子，外加王冠挑战用的塔底 dt0 / 塔顶 dt15。gx / gy 是龙之塔标签页上的网格位置（螺旋） */
const TOWER_GRID: [number, number][] = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [4, 1], [4, 2], [4, 3], [3, 3], [2, 3], [1, 3], [1, 2], [1, 1], [2, 1], [3, 1], [3, 2], [2, 2]];
export const DRAGON_TOWER_SPACE_DEFS: SpaceDef[] = DRAGON_TOWER_SPACES.map((x, i): SpaceDef => {
  const base = { pack: 'dragon', region: 'inner' as const, en: x.en, text: x.text, gx: TOWER_GRID[i][0], gy: TOWER_GRID[i][1] };
  if (x.id === 'dt0') return { ...base, id: TOWER_BASE, kind: 'dragon_tower', name: '危难平原（塔底）' };
  if (x.id === 'crown') return { ...base, id: TOWER_TOP, kind: 'dragon_tower_crown', name: '谕令王冠（塔顶）' };
  return { ...base, id: x.id, kind: 'dragon_tower', name: `${x.name}（${i}）` };
});
/** 龙之塔标签页的格子位置。覆盖板模式：塔底、塔顶是主版图的 i0 和谕令王冠；王冠挑战：塔底 dt0、塔顶 dt15 */
export const DRAGON_TOWER_GRID: Record<string, [number, number]> = Object.fromEntries(DRAGON_TOWER_SPACES.map((x, i) => [x.id === 'dt0' ? 'i0' : x.id, TOWER_GRID[i]]));
export const DRAGON_CHALLENGE_GRID: Record<string, [number, number]> = Object.fromEntries(DRAGON_TOWER_SPACES.map((x, i) => [x.id === 'dt0' ? TOWER_BASE : x.id === 'crown' ? TOWER_TOP : x.id, TOWER_GRID[i]]));
