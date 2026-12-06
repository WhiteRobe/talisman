// 扩展：The Deep Realms（深渊国度，2015，FFG 按需印刷小扩展；2019 年 Pegasus 与 The Nether Realm 合并重印为 The Lost Realms）。
// 来源：docs/research-expansions.md Part N（N.5–N.9）。必须同时使用 The City（城市）和 The Dungeon（地下城）。
//
// 张数核对（Lost Realms 规则单组件表、Galakta 波兰语清单《Krainy Odmętów》、俄语数字版 wiki 牌堆分类一致）：
//   国度卡 2 张 = 6 格（DEEP_REALMS_SPACES）：鼠后巢穴（鼠道、旧下水道、鼠巢）、亡灵领主领域（骷髅通道、地下墓穴、王座厅）
//   桥牌堆 'bridge'：  19 种 / 20 张（事件 3、敌人 10、随从 2、物品 2、魔法物品 2、地点 1）
//   隧道牌堆 'tunnel'：19 种 / 20 张（事件 5、敌人 12、物品 1、魔法物品 2；吊闸 2 张）
//   巨鼠（Giant Rat）在两个牌堆各 1 张——覆盖统计里的 21 / 19 是把两张巨鼠都算进了桥牌堆，按俄语 wiki 的
//   “Карта Моста / Карта Туннеля”分类和 [PL] 清单（Ogromny szczur 2 w Krainy Odmętów）拆成各 1 张，得到官方的 20 / 20。
// 卡面文字：Lost Realms 规则单卡图（Jinx、Falling Slab、Turncoat、Rat Pack、Sphinx of Khayu、Turing's Enigma 与 6 格格子文字）、
//   talismanwiki（Akbar's Revenge、Crypt Wyvern、Dracolich、Dragon Wraith、Pharaoh's Crown、Shadowsoul）；
//   其余只有 [PL]（Galakta 译本）/ [RU]（数字版），按波兰语翻译、俄语核对（⚠ 注释标出）。英文名缺页的取自俄语 wiki 卡图文件名。
//
// 约定：
//   - 陷阱（Trap）关键字：文字前加【陷阱】（TRAP）。不能用特殊能力或效果无视 / 避开遭遇陷阱，除非该能力明确写了对陷阱有效
//     （陷阱匠、骨钥匙）。
//   - 亡灵（Undead）、恶魔（Demon）子类型直接写在 sub 里（僵尸骑士、狂怒恶魔）。
//   - 数值靠掷 2 颗骰决定的敌人（鼠群、鬼火）：str / craft 写 0，规则见 DEEP_REALMS_VARIABLE。
// id 约定：
//   - 与已收录扩展同名同效的重印牌：桥牌堆加 '_e'、隧道牌堆加 '_u'（巨鼠两个牌堆各有 1 张，需要两个后缀区分；DEEP_REALMS_REPRINTS）。
//     ⚠ kindOf()（src/engine/stats.ts）需要把 '_e'、'_u' 加进重印后缀。
//   - 同名但子类型 / 文字不同的牌用描述性后缀：吸血蝠群（桥，动物）vampire_bats_bridge、爬行软泥（桥，元素）crawling_slime_bridge、
//     移墙（隧道，陷阱，结算后弃掉）sliding_walls_tunnel。
//   - 格子 id 'x1'–'x6'；两个国度各算一个独立区域：RegionId 'rat_lair' / 'wraith_domain'。

import type { CardDef, CardType, DeckId, RegionId, SpaceDef } from './types';
import { reprintOf } from './nether_realm';
import { BASE_CARDS } from './cards';
import { BLOOD_MOON_CARDS } from './blood_moon';
import { CITY_CARDS } from './city';
import { DRAGON_CARDS } from './dragon';
import { DUNGEON_CARDS } from './dungeon';
import { REAPER_CARDS } from './reaper';
import { SACRED_POOL_CARDS } from './sacred_pool';

const PACK = 'deep_realms';
const BRIDGE: DeckId = 'bridge';
const TUNNEL: DeckId = 'tunnel';

type Opt = Partial<Pick<CardDef, 'sub' | 'enc' | 'str' | 'craft'>>;

function c(deck: DeckId, id: string, type: CardType, name: string, en: string, text: string, opt: Opt = {}, copies = 1): CardDef {
  return { id, pack: PACK, deck, type, name, en, copies, text, ...opt };
}

/** 陷阱关键字 */
export const TRAP = '【陷阱】';
const REMAIN = '它会留在这里，直到被杀死。';
const HE_REMAINS = '他会留在这里，直到被杀死。';
const THEY_REMAIN = '它们会留在这里，直到被杀死。';

const ENC: Partial<Record<CardType, number>> = { event: 1, stranger: 4, object: 5, magic: 5, follower: 5, place: 6 };
function card(deck: DeckId, id: string, type: CardType, name: string, en: string, text: string, opt: Opt = {}, copies = 1): CardDef {
  return c(deck, id, type, name, en, text, { enc: ENC[type], ...opt }, copies);
}
function enemy(deck: DeckId, id: string, name: string, en: string, sub: CardDef['sub'], stat: 'str' | 'craft', val: number, text: string): CardDef {
  return c(deck, id, 'enemy', name, en, text, { ...(sub ? { sub } : {}), [stat]: val, enc: stat === 'str' ? 2 : 3 });
}
/** 同名同文字、只有子类型不同的牌：文字照抄原牌 */
function variant(src: CardDef[], srcId: string, id: string, deck: DeckId, sub: CardDef['sub']): CardDef {
  return { ...reprintOf(src, srcId, id, PACK, deck), sub };
}
const RB = (src: CardDef[], srcId: string, as = srcId) => reprintOf(src, srcId, `${as}_e`, PACK, BRIDGE);
const RT = (src: CardDef[], srcId: string, as = srcId) => reprintOf(src, srcId, `${as}_u`, PACK, TUNNEL);

// ======================= 桥牌堆（20） =======================
const BRIDGE_DECK: CardDef[] = [
  // ---- 事件（3） ----
  card(BRIDGE, 'falling_slab', 'event', '坠石', 'Falling Slab', `${TRAP}一大块砌石从头顶轰然砸落。你必须随机杀死你的 1 名随从，并失去 1 条生命。`),
  card(BRIDGE, 'turncoat', 'event', '叛徒', 'Turncoat', '你的一名随从认定你的冒险太过危险，而你又太过富有。随机抛弃 1 名随从和 1 件物品。'),
  // ⚠ [PL] / [RU]；英文名取自卡图文件名 TheGeminax.png
  card(BRIDGE, 'geminax', 'event', '双子魔', 'The Geminax',
    '你意外地陷入一对注定在地底永世缠斗的双子之间。掷 2 颗骰：若点数之和为偶数，你毫发无伤地脱身；若为奇数，你失去 1 条生命并失去下一回合。若你掷出对子，你击败了他们两个，获得 1 点力量或 1 点智力。'),
  // ---- 地点（1） ----
  card(BRIDGE, 'akbars_revenge', 'place', '阿克巴的复仇', "Akbar's Revenge",
    `${TRAP}只有持有护符，你才能解除这个古老的机关。若你没有护符，失去 1 条生命，并且你在下一回合必须逃离。`),
  // ---- 随从（2） ----
  // 规则单卡图印遭遇编号 1（[PL] 同；[RU] 写 5）
  card(BRIDGE, 'jinx', 'follower', '扫把星', 'Jinx', '你必须收她为随从。若你花 1 点命运重掷，却掷出与原来相同的点数，你被杀死！若你拜访占卜师，可以弃掉扫把星。', { enc: 1 }),
  // ⚠ [PL] / [RU]
  card(BRIDGE, 'trapsmith', 'follower', '陷阱匠', 'Trapsmith', '一位擅长拆除陷阱的专家乐意加入你的冒险。当你抽到陷阱时，可以支付 1 金币把它弃掉，不结算它的效果。'),
  // ---- 敌人（10） ----
  enemy(BRIDGE, 'dragon_wraith', '龙亡灵', 'Dragon Wraith', 'dragon', 'craft', 7, `与这条龙灵能战斗时，你不能使用盔甲或武器、施放法术或花费命运。${REMAIN}`),
  // ⚠ [PL] / [RU]：子类型亡灵（Undead）
  enemy(BRIDGE, 'zombie_knight', '僵尸骑士', 'Zombie Knight', 'undead', 'str', 4,
    `若你在战斗中击败僵尸骑士，可以不把他作为战利品保留，改为收他为随从。在一场战斗中，他把自己的力量加到你的力量上，随后化为尘土，置入弃牌堆。${HE_REMAINS}`),
  // ⚠ [PL] / [RU]：与地下城吸血蝠群同文，但子类型是动物
  variant(DUNGEON_CARDS, 'vampire_bats', 'vampire_bats_bridge', BRIDGE, 'animal'),
  // ⚠ [PL] / [RU]：与地下城爬行软泥同文，但子类型是元素
  variant(DUNGEON_CARDS, 'crawling_slime', 'crawling_slime_bridge', BRIDGE, 'elemental'),
  RB(CITY_CARDS, 'city_rat'),
  RB(DUNGEON_CARDS, 'giant_rat'),
  RB(CITY_CARDS, 'sneakthief'),
  RB(REAPER_CARDS, 'cave_troll'),
  RB(BASE_CARDS, 'wraith'),
  RB(SACRED_POOL_CARDS, 'shadowsoul'),
  // ---- 物品（2） ----
  RB(CITY_CARDS, 'broken_sword'),
  RB(DUNGEON_CARDS, 'chest'),
  // ---- 魔法物品（2） ----
  // ⚠ [PL] / [RU]
  card(BRIDGE, 'tome_of_ages', 'magic', '万古之书', 'Tome of Ages',
    '若你要失去 1 个或更多回合，可以花费 1 点命运取消此效果。每轮一次，当你在谕令王冠上时，可以连续进行 2 个回合，然后才轮到下一名玩家。'),
  RB(BLOOD_MOON_CARDS, 'pharaohs_crown'),
];

// ======================= 隧道牌堆（20） =======================
const TUNNEL_DECK: CardDef[] = [
  // ---- 事件（5，全是陷阱） ----
  card(TUNNEL, 'sphinx_of_khayu', 'event', '卡尤的斯芬克斯', 'Sphinx of Khayu',
    `${TRAP}一尊雕像挡住了你的去路，只有解开它的谜语，它才会让开。掷 2 颗骰：若点数小于或等于你的智力，你解开谜语，弃掉此牌。若点数更高，而你下回合选择继续深入，必须再试一次。`),
  card(TUNNEL, 'turings_enigma', 'event', '图灵之谜', "Turing's Enigma",
    `${TRAP}一道魔法谜锁守着去路。掷 3 颗骰：若三颗点数各不相同，你解开谜题，弃掉此牌。若掷出任何对子，你失去 1 条生命，并且必须重掷。若掷出三颗相同的点数，你被杀死！`),
  // ⚠ [PL] / [RU]
  card(TUNNEL, 'portcullis', 'event', '吊闸', 'Portcullis',
    `${TRAP}一道沉重的吊闸在你面前轰然落下，你必须另寻他路绕到另一边。拿取隧道牌堆顶的 2 张牌，面朝下放到你那叠隧道牌的底部。随后弃掉此牌。`, {}, 2),
  // ⚠ [PL]（[RU] 与地下城移墙共用一页）：比地下城版多了陷阱关键字和“随后弃掉此牌”
  card(TUNNEL, 'sliding_walls_tunnel', 'event', '移墙', 'Sliding Walls',
    `${TRAP}天花板和墙壁开始向你挤压过来。掷 2 颗骰：若点数不高于你的力量，你撑住墙壁足够久，安然脱身；若高于你的力量，你失去 1 条生命。随后弃掉此牌。`),
  // ---- 敌人（12） ----
  enemy(TUNNEL, 'rat_pack', '鼠群', 'Rat Pack', 'animal', 'str', 0,
    `掷 2 颗骰决定鼠群的力量总值。若你杀死它们，获得 1 点力量，但必须弃掉此牌，不能作为战利品保留。${THEY_REMAIN}`),
  // ⚠ [PL] / [RU]
  enemy(TUNNEL, 'plague_rat', '瘟疫鼠', 'Plague Rat', 'animal', 'str', 5,
    `这只令人作呕的生物挡住了你的去路。若你落败并失去 1 条生命，伤口感染化脓，你再失去 1 条生命。${REMAIN}`),
  // ⚠ [PL] / [RU]
  enemy(TUNNEL, 'void_minotaur', '虚空牛头人', 'Void Minotaur', 'monster', 'str', 5,
    `若牛头人在战斗中击败你，除失去 1 条生命外，你还失去 1 点力量，然后在此牌上放 1 个力量标记。此牌上每有 1 个标记，牛头人的力量 +1。${HE_REMAINS}`),
  // ⚠ [PL] / [RU]
  enemy(TUNNEL, 'will_o_the_wisps', '鬼火', "Will o' the Wisps", 'spirit', 'craft', 0,
    `掷 2 颗骰决定鬼火的智力总值。若你杀死它们，获得 1 点智力，但必须弃掉此牌，不能作为战利品保留。${THEY_REMAIN}`),
  // ⚠ [PL] / [RU]
  enemy(TUNNEL, 'harbinger_wraith', '先驱亡灵', 'Harbinger Wraith', 'spirit', 'craft', 6,
    `这个怨灵预示着世界的末日。当你遭遇它时，失去你的全部命运，并弃掉你的全部法术。${REMAIN}`),
  // ⚠ [PL] / [RU]：子类型恶魔（Demon）
  enemy(TUNNEL, 'rage_demon', '狂怒恶魔', 'Rage Demon', 'demon', 'craft', 3,
    `在灵能战斗中，狂怒恶魔掷 2 颗骰并相加作为它的攻击骰。${REMAIN}`),
  RT(DUNGEON_CARDS, 'giant_rat'),
  RT(DUNGEON_CARDS, 'living_statue'),
  RT(DUNGEON_CARDS, 'tomb_warden'),
  RT(CITY_CARDS, 'feral_pet'),
  RT(BLOOD_MOON_CARDS, 'crypt_wyvern'),
  RT(DRAGON_CARDS, 'dracolich'),
  // ---- 物品（1） ----
  // ⚠ [PL]：陷阱一句 [PL] 作“支付 1 金币”，[RU] 作“花费 1 点命运”
  card(TUNNEL, 'skeleton_key', 'object', '骨钥匙', 'Skeleton Key',
    '当你尝试以力量或智力打开威能之门时，只需掷 1 颗骰。当你抽到陷阱时，可以支付 1 金币把它弃掉，不结算它的效果。'),
  // ---- 魔法物品（2） ----
  // ⚠ [PL] / [RU]：[PL] 的掷骰表 6–11 都是“对方失去 1 条生命”，[RU] 作 6–8 失去 1 条、9–11 失去 2 条
  card(TUNNEL, 'horn_of_dread', 'magic', '恐惧号角', 'Horn of Dread',
    '这只魔法号角里囚禁着上百个邪恶的灵魂，每次被释放，它们都乐于带来死亡与绝望。当你遭遇另一名角色或被另一名角色遭遇时，可以掷 2 颗骰吹响号角：' +
    '（2）你被杀死（3–5）你失去 1 条生命（6–11）该角色失去 1 条生命（12）该角色被杀死。'),
  // ⚠ [PL] / [RU]：第一句是护符的卡面文字，按护符处理（DEEP_REALMS_COUNTS_AS_TALISMAN）
  card(TUNNEL, 'stygian_talisman', 'magic', '冥河护符', 'Stygian Talisman',
    '只有持有一张传说中的护符，你才能进入烈焰谷。当你在谕令王冠上时，其他角色不能恢复或获得生命。'),
];

export const DEEP_REALMS_CARDS: CardDef[] = [...BRIDGE_DECK, ...TUNNEL_DECK];

// ======================= 国度与格子 =======================
export type DeepRealmId = 'rat_lair' | 'wraith_domain';

/** 6 格：鼠后巢穴 x1 鼠道、x2 旧下水道、x3 鼠巢；亡灵领主领域 x4 骷髅通道、x5 地下墓穴、x6 王座厅 */
const BRIDGE_TEXT = '抽 2 张牌：从桥牌堆抽 2 张牌放到此格，即使此格已有牌。在你的回合结束时，把此格上的所有牌洗回桥牌堆。';
const TUNNEL_TEXT = '搜索隧道：拿取隧道牌堆顶的 3 张牌，在你面前叠成一叠。每回合遭遇你那叠牌最上面的一张，直到用完。';
const RAT_BONUS = '鼠类的力量 +1。';
const SPIRIT_BONUS = '灵体的智力 +1。';

/** 鼠后 / 亡灵领主（不是卡牌；数值写在格子上） */
export interface DeepRealmRuler {
  id: 'rat_queen' | 'wraith_lord';
  name: string;
  en: string;
  realm: DeepRealmId;
  /** 所在格 */
  space: string;
  /** str = 战斗；craft = 灵能战斗 */
  stat: 'str' | 'craft';
  base: number;
  /** 格上每有 1 张这种牌，属性 +1（同时是击败后可拿的战利品） */
  perCard: 'object' | 'treasure';
  /** 落败（除失去生命外）的额外惩罚 */
  defeatPenalty: string;
  /** 平局或落败后被移到的格子，回合结束 */
  sendTo: string;
}

const LAYOUT: { id: string; kind: string; name: string; en: string; region: DeepRealmId; text: string; draw?: number; gx: number; gy: number }[] = [
  { id: 'x1', kind: 'rat_run', name: '鼠道', en: 'Rat Run', region: 'rat_lair', text: BRIDGE_TEXT, draw: 2, gx: 2, gy: 0 },
  { id: 'x2', kind: 'old_sewers', name: '旧下水道', en: 'Old Sewers', region: 'rat_lair', text: `${TUNNEL_TEXT}\n${RAT_BONUS}`, gx: 3, gy: 1 },
  {
    id: 'x3', kind: 'rats_nest', name: '鼠巢', en: "Rat's Nest", region: 'rat_lair', gx: 2, gy: 1,
    text: `与鼠后战斗：你必须与卑劣的鼠后战斗。她的力量为 3，此格上每有 1 件物品再 +1。\n${RAT_BONUS}`,
  },
  { id: 'x4', kind: 'skull_passage', name: '骷髅通道', en: 'Skull Passage', region: 'wraith_domain', text: BRIDGE_TEXT, draw: 2, gx: 0, gy: 0 },
  { id: 'x5', kind: 'catacombs', name: '地下墓穴', en: 'Catacombs', region: 'wraith_domain', text: `${TUNNEL_TEXT}\n${SPIRIT_BONUS}`, gx: 0, gy: 1 },
  {
    id: 'x6', kind: 'throne_room', name: '王座厅', en: 'Throne Room', region: 'wraith_domain', gx: 1, gy: 1,
    text: `与亡灵领主战斗：你必须与亡灵领主灵能战斗。他的智力为 4，此格上每有 1 张宝藏牌再 +1。\n${SPIRIT_BONUS}`,
  },
];

/**
 * 深渊国度的 6 格。gx / gy 是专用标签页的 4 × 2 网格（列、行，0 起），按实物摆放：
 *   左边亡灵领主领域卡（贴着地下城版图右缘），右边鼠后巢穴卡（贴着城市版图左缘）；
 *   上排是两张卡的“桥”格（骷髅通道 / 鼠道，各占 2 列，见 DEEP_REALMS_SPAN），桥牌堆放在两格之间；
 *   下排从左到右：地下墓穴、王座厅、鼠巢、旧下水道。
 */
export const DEEP_REALMS_SPACES: SpaceDef[] = LAYOUT.map(({ id, kind, name, en, region, text, draw, gx, gy }) => ({
  id, pack: PACK, region: region as RegionId, kind, name, en, text, ...(draw ? { draw } : {}), gx, gy,
}));
/** 横跨多列的格子（标签页布局用）：桥格各占 2 列 */
export const DEEP_REALMS_SPAN: Record<string, number> = { x1: 2, x4: 2 };
export const DEEP_REALMS_GRID = { cols: 4, rows: 2 } as const;

/** 国度（各算一个独立区域：谕令术、法术和“按区域”的效果都把它当作单独区域） */
export const DEEP_REALMS: Record<DeepRealmId, { name: string; en: string; spaces: string[]; ruler: 'rat_queen' | 'wraith_lord'; text: string }> = {
  rat_lair: {
    name: '鼠后巢穴', en: "Rat Queen's Lair", spaces: ['x1', 'x2', 'x3'], ruler: 'rat_queen',
    text: '鼠后在城市底下肮脏恶臭的下水道里筑巢。她派出源源不绝的子嗣钻进地上世界，偷来一切能偷的东西，堆进她腐臭的巢穴。在鼠后巢穴中遭遇的、名字里带“鼠”的敌人，战斗时力量 +1。',
  },
  wraith_domain: {
    name: '亡灵领主领域', en: "Wraith Lord's Domain", spaces: ['x4', 'x5', 'x6'], ruler: 'wraith_lord',
    text: '亡灵领主以恐惧和诡秘的力量统治着阴湿的墓窖与无尽的地下墓穴。想洗劫他陵墓的人，必须直面他可怕的力量。在亡灵领主领域中遭遇的灵体，灵能战斗时智力 +1。',
  },
};

export const DEEP_REALMS_RULERS: DeepRealmRuler[] = [
  {
    id: 'rat_queen', name: '鼠后', en: 'Rat Queen', realm: 'rat_lair', space: 'x3', stat: 'str', base: 3, perCard: 'object',
    defeatPenalty: '随机抛弃 1 件物品', sendTo: 'c11',
  },
  {
    id: 'wraith_lord', name: '亡灵领主', en: 'Wraith Lord', realm: 'wraith_domain', space: 'x6', stat: 'craft', base: 4, perCard: 'treasure',
    defeatPenalty: '失去 1 点智力，并从宝藏牌堆随机拿 1 张牌正面朝上放到王座厅', sendTo: 'd14',
  },
];
/** 两位统治者的完整规则（规则单原文翻译） */
export const DEEP_REALMS_RULER_TEXT: Record<'rat_queen' | 'wraith_lord', string> = {
  rat_queen:
    '角色遭遇鼠巢时，不能拿取此格上的物品，而是与鼠后战斗。鼠后不能被回避，随从、法术、物品都不能代替角色作战。鼠后力量 3，鼠巢上每有 1 件物品，她在战斗中力量 +1。' +
    '若角色击败鼠后，他从鼠巢上剩余的物品中任选 1 件拿走，然后传送到外域任意一格。若角色被鼠后击败，除失去生命外，还要随机抛弃 1 件物品。' +
    '若结果是平局或角色被击败，他移到城市的老鼠路，回合结束。',
  wraith_lord:
    '角色遭遇王座厅时，不能拿取此格上的宝藏牌，而是与亡灵领主灵能战斗。亡灵领主不能被回避，随从、法术、物品都不能代替角色作战。亡灵领主智力 4，王座厅上每有 1 张宝藏牌，他在灵能战斗中智力 +1。' +
    '若角色击败亡灵领主，他从王座厅上剩余的宝藏牌中任选 1 张拿走，然后传送到外域任意一格。若角色被亡灵领主击败，除失去生命外，还失去 1 点智力，并从宝藏牌堆随机拿 1 张牌正面朝上放到王座厅。' +
    '若结果是平局或角色被击败，他移到地下城的黑暗大厅，回合结束。',
};
/** 开局在统治者格上放的战利品：王座厅 3 张随机宝藏牌；鼠巢军械库、魔法商行各 2 张随机牌（正面朝上） */
export const DEEP_REALMS_LOOT: Record<string, { deck: DeckId; n: number }[]> = {
  x6: [{ deck: 'treasure', n: 3 }],
  x3: [{ deck: 'armoury', n: 2 }, { deck: 'emporium', n: 2 }],
};

// ---- 与城市 / 地下城的连接 ----
/**
 * 国度入口格 → 相邻的城市 / 地下城格（沿箭头从该格进入；“逃离”时逆箭头回到这一格所在的区域）。
 * 按 Lost Realms 规则单第 3 页的摆放图与移动示例、本项目的城市 / 地下城版图扫描判读（⚠ 见文档）：
 *   鼠后巢穴卡贴着城市版图下臂的左缘：上排鼠道 ↔ 北侧小巷 c15，下排旧下水道 ↔ 盗贼巷 c14；
 *   亡灵领主领域卡贴着地下城版图横臂的右缘：上排骷髅通道 ↔ 隧道 d8，下排地下墓穴 ↔ 洞窟 d9。
 */
export const DEEP_REALMS_LINKS: Record<string, string> = { x1: 'c15', x2: 'c14', x4: 'd8', x5: 'd9' };
/** 反查：城市 / 地下城格 → 可以进入的国度格 */
export const DEEP_REALMS_ENTRANCES: Record<string, string> = Object.fromEntries(Object.entries(DEEP_REALMS_LINKS).map(([x, s]) => [s, x]));
/** 需要的版图扩展 */
export const DEEP_REALMS_REQUIRES = ['city', 'dungeon'] as const;

// ---- 移动：每回合掷骰前选择“逃离”或“继续深入” ----
export type DeepRealmChoice = 'escape' | 'press_on';
/**
 * 继续深入（不掷移动骰）时去哪里：
 *   鼠道 ↔ 骷髅通道：过桥到对面一格；
 *   旧下水道 / 地下墓穴：那叠隧道牌还有牌时遭遇最上面一张（原地不动）；用完后沿箭头前进到鼠巢 / 王座厅。
 *   鼠巢、王座厅的战斗不论胜负都会把角色移走，所以没有继续深入。
 */
export const DEEP_REALMS_PRESS_ON: Record<string, string> = { x1: 'x4', x4: 'x1', x2: 'x3', x5: 'x6' };
/** 逃离：照常掷移动骰，逆箭头直接移入相邻区域（城市 / 地下城）的 DEEP_REALMS_LINKS 格，并按该区域的移动规则走完点数 */
export const DEEP_REALMS_ESCAPE_TO = DEEP_REALMS_LINKS;
/** 逃离时第 1 步走进的格子；鼠巢 / 王座厅没有直接相连的格子，按同一国度的隧道格算 */
export const deepRealmExit = (x: string): string => DEEP_REALMS_LINKS[x] ?? DEEP_REALMS_LINKS[x === 'x3' ? 'x2' : 'x5'];
/** 是不是深渊国度的格子 */
export const isDeepRealmSpace = (id: string): boolean => /^x[1-6]$/.test(id);
/** 进入国度（从相邻格沿箭头移入）后必须立即结束移动 */
export const DEEP_REALMS_ENTER_ENDS_MOVE = true;
/** 桥格（鼠道 / 骷髅通道）：遭遇时抽 2 张桥牌（即使已有牌），回合结束把格上所有牌洗回桥牌堆 */
export const DEEP_REALMS_BRIDGE_SPACES = ['x1', 'x4'];
export const DEEP_REALMS_BRIDGE_DRAW = 2;
/**
 * 隧道格（旧下水道 / 地下墓穴）：进入时立即拿隧道牌堆顶 3 张，面朝下叠在面前；
 * 有牌时不能遭遇此格上的冒险牌；遭遇并移除最后一张后，回合结束前遭遇此格上的所有牌；
 * 逃离或以其他方式离开此格时，弃掉那叠里剩下的隧道牌。
 */
export const DEEP_REALMS_TUNNEL_SPACES = ['x2', 'x5'];
export const DEEP_REALMS_TUNNEL_STACK = 3;
/** 桥牌 / 隧道牌被弃掉时洗回各自的牌堆（没有弃牌堆） */
export const DEEP_REALMS_RESHUFFLE_ON_DISCARD = true;
/** 在国度中不能遭遇其他角色，只能按格子指示行动 */
export const DEEP_REALMS_NO_CHARACTER_ENCOUNTERS = true;
/** 地形牌、法术牌和各种标记（火域标记、龙鳞、角色标记等）不能放到国度格上；忽略这类效果 */
export const DEEP_REALMS_NO_TOKENS = true;
/** 国度加成：鼠后巢穴里名字带“鼠”（Rat）的敌人战斗时力量 +1；亡灵领主领域里的灵体灵能战斗时智力 +1 */
export const DEEP_REALMS_BONUS: Record<DeepRealmId, { stat: 'str' | 'craft'; amount: number; match: 'rat' | 'spirit' }> = {
  rat_lair: { stat: 'str', amount: 1, match: 'rat' },
  wraith_domain: { stat: 'craft', amount: 1, match: 'spirit' },
};
/** 英文名带 Rat 的敌人（所有扩展；中文名都带“鼠”） */
export const isRatEnemy = (c: Pick<CardDef, 'type' | 'en'>) => c.type === 'enemy' && /\bRats?\b/.test(c.en);

// ======================= 其他规则常量 =======================
/** 卡面印有【陷阱】关键字的牌 */
export const DEEP_REALMS_TRAPS: string[] = DEEP_REALMS_CARDS.filter((x) => x.text.startsWith(TRAP)).map((x) => x.id);
/** 明确对陷阱有效的能力：抽到陷阱时付费弃掉、不结算 */
export const DEEP_REALMS_TRAP_IGNORE: Record<string, { gold: number }> = { trapsmith: { gold: 1 }, skeleton_key: { gold: 1 } };
/** 掷 2 颗骰决定属性的敌人 */
export const DEEP_REALMS_VARIABLE: Record<string, { stat: 'str' | 'craft'; dice: number }> = {
  rat_pack: { stat: 'str', dice: 2 },
  will_o_the_wisps: { stat: 'craft', dice: 2 },
};
/** 视为护符的牌（卡面第一句就是护符的文字） */
export const DEEP_REALMS_COUNTS_AS_TALISMAN: string[] = ['stygian_talisman'];
/** 与已收录扩展同名同效的重印牌 → 原牌 id */
export const DEEP_REALMS_REPRINTS: Record<string, string> = Object.fromEntries(
  DEEP_REALMS_CARDS.filter((x) => /_(e|u)$/.test(x.id)).map((x) => [x.id, x.id.slice(0, -2)]));
/** 同名同文、只有子类型（或陷阱关键字）不同的牌 → 原牌 id */
export const DEEP_REALMS_VARIANTS: Record<string, string> = {
  vampire_bats_bridge: 'vampire_bats', crawling_slime_bridge: 'crawling_slime', sliding_walls_tunnel: 'sliding_walls',
};
