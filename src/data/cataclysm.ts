// 扩展：The Cataclysm（大灾变，2016，大盒，整块替换主版图）。来源：docs/research-expansions.md Part M。
//
// 张数核对（与 R4 规则书组件表、Galakta 波兰语 wiki《Kataklizm》类目一致）：
//   冒险牌堆 adventure：41 种 / 47 张（事件 11、敌人 17、陌生人 5、物品 2、随从 6、地点 6）
//   遗物牌堆 remnant：  23 种 / 25 张（事件 3、敌人 4、物品 9、魔法物品 4、地点 5）
//   居民牌堆 denizen：  40 种 / 40 张（id 前缀 dz_）
//   法术牌堆 spell：     8 种 / 10 张
//   购买牌堆 purchase：12 种 / 24 张（每种 2 张，id 前缀 p_）
//   护符牌堆 talisman： 6 种 / 6 张（各不相同，面朝下成牌堆）
//   术士任务 quest：    6 种 / 6 张（id 前缀 q_cx_）
//   地形牌 terrain：    5 种 / 10 张（定居点 2、前哨站 2、大道 4、修道院 1、尸骨场 1；id 前缀 terrain_）
//   替代结局 ending：   4 张（id 前缀 end_；永恒王冠是使用大灾变版图时的默认结局）
//   角色：              5 名
//   大灾变版图：49 格（CATACLYSM_SPACES，外域 24 + 中域 16 + 内域 8 + 谕令王冠，几何与基础版图相同，沿用 o0–o23 / m0–m15 / i0–i7 / crown）
// 冒险牌 / 遗物牌的划分：talismanwiki “Adventure Card (Cataclysm Expansion)” 类目（41 页，加上多张的正好 47 张）、
//   波兰语 wiki “Talia Pozostałości” 类目（23 种 + Rupiecie 3 张 = 25 张），两边互补、无重叠。
//   护符牌堆 6 张 = 波兰语 “Karty Talizmanów” 类目（含伪护符 False Talisman；不朽护符 Ageless Talisman 是遗物牌）。
// 卡面文字：英文取自规则书卡图与 talismanwiki.com（经 Wayback Machine 存档，63 页）；俄语数字版 wiki 交叉核对。
//   其余 69 种只有波兰语 wiki（Galakta 官方译本），按波兰语翻译、俄语核对——这些牌在注释里标“⚠ PL”，清单见文档 M.10。
//
// 约定：
//   - 饰品（Trinket）关键字：文字前加【饰品】（不占携带上限，可照常抛弃 / 弃掉 / 偷走 / 卖掉）。
//   - 恶魔（Demon）、亡灵（Undead）、亡命徒（Outlaw）三种敌人子类型 CardSub 里还没有，和先驱者一样暂不写 sub，记在 CATACLYSM_SUBTYPE。
//   - 大灾变的冒险牌不印“留在这里直到……”，牌的去留按类型（规则书第 5 页）：事件结算后弃掉；敌人留到被击败；
//     陌生人 / 地点遭遇后留下（除非另有说明）；物品 / 随从留到被拿走。数据文字按卡面，不补这句。
//   - 居民（Denizen）：type 'denizen'。文字第一行“特质：……”是卡面的地名特质（CATACLYSM_DENIZEN_TRAITS 是同一信息的结构化版本）；
//     没有特殊说明的编号列表 = 掷 1 颗骰按点数结算。
//   - 星号图标（★）：替代结局里影响所有角色（不论在哪个区域）的条目。
// id 约定：
//   - 与已有牌同名同效果的重印：购买牌沿用基础版的 p_ 前缀（p_greatsword → kindOf = 'greatsword'，与城市的巨剑同效）；
//     遗物牌里的重印加 '_k'（新后缀，kindOf() 需要加上 k）：giant_fly_k（城市巨蝇）、scavenging_beasts_k（先驱者食腐兽群）、
//     rune_gate_k（地下城 / 城市 / 高地 / 林地的符文门）。CATACLYSM_REPRINTS 记原牌。
//   - 同名不同效：Blink 法术（冥界有同名敌人 blink）→ blink_spell；Broken Armour（城市的破损盔甲换全身板甲）→ broken_armour_remnant；
//     Treasure Chest / Treasure Map / Market Day → *_cataclysm；Black Knight 居民 → dz_black_knight（角色是 black_knight）。
//   - 版图格子沿用基础版图 id（与龙之国度覆盖板同理，作为“替换版图”使用），pack 'cataclysm'；
//     文字与基础版图完全相同的格子沿用基础 kind，其余用 'cx_' 前缀的新 kind。

import type { CardDef, CardSub, CardType, CharacterDef, DeckId, SpaceDef } from './types';
import { SPACES } from './board';

type Opt = Partial<Pick<CardDef, 'sub' | 'enc' | 'str' | 'craft' | 'when' | 'mods' | 'either'>>;

function c(deck: DeckId, id: string, type: CardType, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return { id, pack: 'cataclysm', deck, type, name, en, copies, text, ...opt };
}

const ADV: DeckId = 'adventure';
const REM: DeckId = 'remnant';
const DEN: DeckId = 'denizen';
const SPELL: DeckId = 'spell';
const PURCHASE: DeckId = 'purchase';
const TALISMAN: DeckId = 'talisman';
const QUEST: DeckId = 'quest';
const TERRAIN: DeckId = 'terrain';
const ENDING: DeckId = 'ending';

/** 饰品关键字（与城市 / 高地 / 火焰之地 / 林地相同） */
export const TRINKET = '【饰品】';
const STAR = '★';
const DRAW1 = '抽 1 张牌。若此格已有牌，则不抽。';
const DRAW2 = '抽 2 张牌。若此格已有牌，只需补足到 2 张。';
/** 护符牌通用句（与基础版护符相同） */
const TALISMAN_LINE = '只有持有传说中的护符，你才能进入烈焰谷。';
const TERRAIN_NAMES = { settlement: '定居点', outpost: '前哨站', highway: '大道', monastery: '修道院', bonefield: '尸骨场' } as const;
/** 掷骰表：[[点数范围, 结果], …] → “（1）…（2–3）…” */
const TABLE = (rows: [string, string][]) => rows.map(([r, t]) => `（${r}）${t}`).join('');

// ---- 冒险牌 / 遗物牌构造 ----
function event(deck: DeckId, id: string, name: string, en: string, copies: number, text: string): CardDef {
  return c(deck, id, 'event', name, en, copies, text, { enc: 1 });
}
function enemy(deck: DeckId, id: string, name: string, en: string, sub: CardSub | undefined, copies: number, stat: 'str' | 'craft', val: number, text: string): CardDef {
  return c(deck, id, 'enemy', name, en, copies, text, { ...(sub ? { sub } : {}), [stat]: val, enc: stat === 'str' ? 2 : 3 });
}
function stranger(deck: DeckId, id: string, name: string, en: string, text: string): CardDef {
  return c(deck, id, 'stranger', name, en, 1, text, { enc: 4 });
}
function object(deck: DeckId, id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(deck, id, 'object', name, en, copies, text, { enc: 5, ...opt });
}
function magic(deck: DeckId, id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(deck, id, 'magic', name, en, copies, text, { enc: 5, ...opt });
}
function follower(deck: DeckId, id: string, name: string, en: string, text: string, opt: Opt = {}): CardDef {
  return c(deck, id, 'follower', name, en, 1, text, { enc: 5, ...opt });
}
function place(deck: DeckId, id: string, name: string, en: string, text: string): CardDef {
  return c(deck, id, 'place', name, en, 1, text, { enc: 6 });
}

// ======================= 冒险牌（47 张，41 种） =======================
const ADVENTURE_DECK: CardDef[] = [
  // ---- 事件（11 张，8 种） ----
  event(ADV, 'apocalypse_storm', '天启风暴', 'Apocalypse Storm', 1,
    '天启的余孽仍在威胁这个世界。弃掉每个有角色的区域（内域除外）中所有正面朝上的冒险牌、地形牌和居民。'),
  // ⚠ PL
  event(ADV, 'chance_meeting', '不期而遇', 'Chance Meeting', 2,
    '你在路上遇到一张熟悉的面孔。抽 1 张居民牌并拜访它。然后把这名居民移到酒馆、村庄、墓地、礼拜堂、城市或城堡。'),
  // ⚠ PL
  event(ADV, 'dead_magic', '魔法凋零', 'Dead Magic', 2,
    '很久以前，大灾变把魔法撕成了碎片，至今仍未完全修复。在接下来的 3 轮中，角色不能施放法术，也不能使用魔法物品。'),
  event(ADV, 'divine_blessings', '神圣赐福', 'Divine Blessings', 1,
    '神圣的力量从天界照耀下来，赐福于值得之人。获得 1 点力量或 1 点技巧。然后选择另一名角色获得 1 点力量和 1 点技巧。'),
  // 规则书卡图（7 种物品）；PL 页只列了前 5 种
  event(ADV, 'market_day_cataclysm', '集市日', 'Market Day', 1,
    '今天是全境的集市日！从你开始按顺时针方向，所有角色可以按以下价格购买现有物品：卷轴 1 金币、背囊 1 金币、铲子 2 金币、水晶权杖 3 金币、医疗包 1 金币、磨刀石 2 金币、地图 2 金币。'),
  event(ADV, 'rebirth', '重生', 'Rebirth', 1,
    '神秘的光芒从天而降，所到之处世界得以复苏。每名角色将生命恢复至生命值，并将命运补满至命运值。'),
  // ⚠ PL
  event(ADV, 'rebuilding', '重建', 'Rebuilding', 1,
    `从你开始按顺时针方向，每名角色可以支付 1 金币，在自己所在的格子放 1 张地形牌：${TERRAIN_NAMES.settlement}、${TERRAIN_NAMES.monastery}、${TERRAIN_NAMES.bonefield}、${TERRAIN_NAMES.outpost}或${TERRAIN_NAMES.highway}。`),
  // ⚠ PL
  event(ADV, 'scavenging', '拾荒', 'Scavenging', 2,
    '弃掉任意一个冒险牌堆顶的 5 张牌。然后拿走该牌堆弃牌堆最上面的 1 件物品。'),

  // ---- 敌人（17 张，14 种） ----
  enemy(ADV, 'abomination_wraith', '憎恶怨灵', 'Abomination Wraith', 'spirit', 1, 'craft', 0,
    '上千亡魂的聚合体，渴望吞噬更多亡者。憎恶怨灵掷 3 颗骰，以点数之和作为攻击骰点数。若你击败它，获得 2 点技巧，而不是把它作为战利品。'),
  enemy(ADV, 'aeon_demon', '永劫恶魔', 'Aeon Demon', undefined, 1, 'craft', 7,
    '它存在于时间的夹缝之中，随它邪恶的意志篡改事件。若你击败永劫恶魔，可以从弃牌堆中选择 1 张事件并遭遇它。'),
  // EN “discards 3 Spells”；PL / RU “3 张或更多”
  enemy(ADV, 'ancient_lich', '远古巫妖', 'Ancient Lich', undefined, 1, 'craft', 10,
    '抽到远古巫妖时，它会扭曲魔法的织锦。每名角色必须弃掉自己的全部法术。弃掉 1 个法术的角色失去 1 条生命；弃掉 2 个法术的角色失去 1 点技巧；弃掉 3 个或更多法术的角色变成蟾蜍 3 回合。'),
  enemy(ADV, 'ashfield_looters', '灰烬原掠夺者', 'Ashfield Looters', undefined, 2, 'craft', 4,
    '抽到掠夺者时，把它们放到绿洲。然后把你的 1 件物品放到绿洲。'),
  enemy(ADV, 'blightwood_rabble', '荒木林暴民', 'Blightwood Rabble', 'cultist', 1, 'craft', 5,
    '抽到暴民时，把它们放到森林。然后每名角色必须把自己的 1 名随从放到森林。此格每有 1 名随从，暴民的攻击点数 +1。若你被暴民击败，必须抛弃 1 名随从。'),
  enemy(ADV, 'blightwood_slaver', '荒木林奴隶贩子', 'Blightwood Slaver', 'cultist', 2, 'str', 4,
    '抽到奴隶贩子时，把他放到森林。然后把你的 1 名随从，或任意区域中 1 张正面朝上的陌生人，放到森林。'),
  enemy(ADV, 'blightwood_terror', '荒木林恐魔', 'Blightwood Terror', 'monster', 1, 'str', 0,
    '这个可怖的变异怪物掷 3 颗骰，以点数之和作为攻击骰点数。若你击败它，获得 2 点力量，而不是把它作为战利品。'),
  enemy(ADV, 'ironscale_dragon', '铁鳞龙', 'Ironscale Dragon', 'dragon', 1, 'str', 7,
    '这条龙熬过了大灾变，不会轻易倒在你的剑下。若你击败这条龙，为它掷 1 颗骰：掷出 4、5 或 6，此次攻击改为视为平局；掷出 1、2 或 3，你可以从购买牌堆拿 1 件盔甲。'),
  // ⚠ PL（力量印“?”，数据记 0）
  enemy(ADV, 'junk_golem', '废料魔像', 'Junk Golem', 'construct', 1, 'str', 0,
    '这个魔像的力量等于所有角色持有的物品总数。若你击败它，从另一名角色那里拿走 1 件你选择的物品，而不是把它作为战利品。'),
  enemy(ADV, 'mongrel_sprite', '杂种精灵', 'Mongrel Sprite', 'fae', 1, 'craft', 2,
    '许多妖精逃往其他世界躲避天启，留下来的少数则沦为昔日自我的可悲影子。遭遇精灵时，你可以支付 1 金币回避它；若这样做，获得 1 点命运。'),
  // ⚠ PL
  enemy(ADV, 'queen_of_ashes', '灰烬女王', 'Queen of Ashes', undefined, 1, 'str', 5,
    '抽到女王时，把她放到绿洲。然后每名角色必须把自己的 1 件物品放到绿洲。此格每有 1 件物品，女王的攻击点数 +1。若你被灰烬女王击败，必须抛弃 1 件物品。'),
  // ⚠ PL
  enemy(ADV, 'rusthill_marauders', '锈丘劫掠者', 'Rusthill Marauders', undefined, 2, 'str', 4,
    '抽到劫掠者时，弃掉任意区域中 1 张正面朝上的地点。'),
  // ⚠ PL
  enemy(ADV, 'undying_horde', '不灭尸群', 'Undying Horde', undefined, 1, 'str', 5,
    '抽到不灭尸群时，每名角色必须把自己所有力量战利品放到这一格。'),
  // ⚠ PL。力量 / 技巧敌人，按角色较弱的属性强制战斗方式（同龙扩展卡多鲁斯的邪教徒），遭遇编号 1
  c(ADV, 'void_demon', 'enemy', '虚空恶魔', 'Void Demon', 1,
    '若你的力量低于你的技巧，你必须与虚空恶魔战斗；否则必须与它进行灵能战斗。若它击败你，你失去 1 点力量或 1 点技巧，并把失去的属性标记放到此牌上。若你击败虚空恶魔，可以获得此牌上的所有标记，而不是把它作为战利品。',
    { str: 5, craft: 5, either: true, enc: 1 }),

  // ---- 陌生人（5 张） ----
  // EN 遭遇编号 4（PL 写 1，按陌生人通例取 4）
  stranger(ADV, 'astral_spirit', '星界幽魂', 'Astral Spirit',
    '早已逝去之人的回响，获得了新的生命。遭遇星界幽魂时，你可以从任意弃牌堆中选择 1 张陌生人放到此格；若这样做，弃掉星界幽魂。'),
  stranger(ADV, 'brakwater_traders', '咸水镇商队', 'Brakwater Traders',
    '在商队顺时针移动 4 格之前，你可以按以下价格购买现有物品：水壶 1 金币、医疗包 2 金币、背囊 2 金币、灵能水晶 2 金币、地图 3 金币、铲子 3 金币、私人日志 3 金币、水晶权杖 3 金币。'),
  // ⚠ PL
  stranger(ADV, 'fugitive_demon', '逃亡恶魔', 'Fugitive Demon',
    '你遇到一个堕落的恶魔，自旧世界终结以来它一直躲避着天界的追捕。你可以弃掉 1 点命运获得 1 条生命，或失去 1 条生命获得 1 点命运。'),
  // ⚠ PL
  stranger(ADV, 'junk_dealer', '废品商人', 'Junk Dealer',
    '拜访废品商人时，你可以随机弃掉你的 1 件物品，从购买牌堆拿 1 件你选择的物品。然后废品商人顺时针移动 4 格。'),
  // ⚠ PL
  stranger(ADV, 'order_of_josephine', '圣约瑟芬修会', 'Order of Josephine',
    '修会尊奉这位早已逝去的圣徒，延续她重建世界的使命。你可以恢复至多 2 条生命；若这样做，你选择的另一名角色获得 1 条生命。'),

  // ---- 物品（2 张） ----
  object(ADV, 'broken_relic', '残破圣物', 'Broken Relic', 1,
    `${TRINKET}你感觉到其中潜藏着力量。当任何角色从冒险牌堆抽到物品时，你可以弃掉此圣物，拿走那件物品。`),
  // ⚠ PL
  object(ADV, 'personal_invitation', '私人请柬', 'Personal Invitation', 1,
    `${TRINKET}你抽居民牌时，可以弃掉其中 1 张你选择的牌，改抽 1 张新的（新抽的必须保留）。`),

  // ---- 随从（6 张） ----
  follower(ADV, 'barrowtown_hunter', '坟丘镇猎人', 'Barrowtown Hunter',
    '坟丘镇的居民发誓要涤清世间的邪恶。你可以不掷骰移动，改为移动到你所在区域内任意一个有正面朝上敌人的格子。'),
  // ⚠ PL
  follower(ADV, 'brakwater_diver', '咸水镇潜水者', 'Brakwater Diver',
    '当你渡过风暴河时，可以掷 1 颗骰：掷出 1，弃掉潜水者；掷出 5 或 6，你可以拿走冒险弃牌堆最上面的 1 件物品。'),
  // ⚠ PL
  follower(ADV, 'deadlands_survivor', '死地幸存者', 'Deadlands Survivor',
    '你在沙漠中不会失去生命。你在峭壁或森林掷骰时，可以把点数 +1。'),
  // ⚠ PL
  follower(ADV, 'havenville_recruiter', '天佑镇征募官', 'Havenville Recruiter',
    '天佑镇欢迎所有人。若你的回合开始时冒险弃牌堆最上面是随从，你可以拿走它；若这样做，把你的 1 名随从交给另一名角色。'),
  // ⚠ PL
  follower(ADV, 'rotsnout_dog', '腐鼻犬', 'Rotsnout Dog',
    '若你的回合开始时冒险弃牌堆最上面是敌人，你可以把它作为战利品拿走；若这样做，弃掉你的 1 张战利品。'),
  // ⚠ PL
  follower(ADV, 'trashtown_thief', '垃圾镇窃贼', 'Trashtown Thief',
    '若你的回合开始时冒险弃牌堆最上面是物品，你可以拿走它；若这样做，抛弃你的 1 件物品。'),

  // ---- 地点（6 张） ----
  place(ADV, 'ashfield_hideout', '灰烬原藏身处', 'Ashfield Hideout',
    '掷 1 颗骰。若点数大于你的力量，获得 1 点力量并弃掉 1 件物品；若点数小于或等于你的力量，获得 2 金币并弃掉此牌。'),
  // [EN]/[PL] 都写遭遇编号 1，按地点通例取 6（⚠）
  place(ADV, 'astral_rift', '星界裂隙', 'Astral Rift',
    '创造之力从裂隙中倾泻而出，重建昔日之物。遭遇星界裂隙时，你可以从任意弃牌堆中选择 1 张地点加到此格；若这样做，弃掉此牌。'),
  place(ADV, 'blightwood_shrine', '荒木林神龛', 'Blightwood Shrine',
    '一处散发恶臭的变异巢穴。掷 1 颗骰。若点数大于你的技巧，获得 1 点技巧并弃掉 1 名随从；若点数小于或等于你的技巧，获得 1 个法术并弃掉此牌。'),
  // ⚠ PL
  place(ADV, 'havenville', '天佑镇', 'Havenville',
    `抽到此牌时，在你所在的格子放地形牌“${TERRAIN_NAMES.settlement}”。然后把冒险弃牌堆中的所有随从放到此牌上。角色拜访天佑镇时，可以从此牌上拿走 1 名随从。此牌上的随从都被拿走后，天佑镇消失，置入弃牌堆。`),
  // ⚠ PL
  place(ADV, 'meeting_place', '聚会所', 'Meeting Place',
    '抽 4 张居民牌放到此牌上。拜访聚会所时，拜访此牌上的 1 名居民。此牌上没有居民时，弃掉此牌。'),
  // ⚠ PL
  place(ADV, 'trashtown', '垃圾镇', 'Trashtown',
    `抽到此牌时，在你所在的格子放地形牌“${TERRAIN_NAMES.settlement}”。然后把冒险弃牌堆中的所有物品放到此牌上。角色拜访垃圾镇时，可以从此牌上拿走 1 件物品。此牌上的物品都被拿走后，垃圾镇崩塌，置入弃牌堆。`),
];

// ======================= 遗物牌（25 张，23 种） =======================
// 开局面朝下放在版图的遗物符号上；翻开后视为冒险牌，弃掉时进冒险弃牌堆（洗牌时一起洗回冒险牌堆）。
const REMNANT_DECK: CardDef[] = [
  // ---- 事件（3） ----
  event(REM, 'ancient_vault', '远古宝库', 'Ancient Vault', 1,
    '翻开冒险牌堆顶的 10 张牌。拿走其中所有物品，弃掉其余的牌。若没有翻到任何物品，改为获得 3 金币。'),
  event(REM, 'hidden_power', '潜藏之力', 'Hidden Power', 1,
    '你在探索往昔的废墟时，突然被一股神秘而强大的力量笼罩。获得 2 点力量或 2 点技巧。'),
  event(REM, 'lost_knowledge', '失落的知识', 'Lost Knowledge', 1,
    `你发现了一座古老的图书馆，里面满是失落年代的学识。掷 1 颗骰：${TABLE([['1', '失去 1 点技巧'], ['2', '失去 1 回合'], ['3–4', '获得 1 个法术'], ['5–6', '获得 1 点技巧']])}。`),

  // ---- 敌人（4） ----
  // ⚠ PL
  enemy(REM, 'demon_of_decay', '腐朽恶魔', 'Demon of Decay', undefined, 1, 'str', 3,
    '这个恶魔触碰到的一切都开始腐烂朽坏。遭遇腐朽恶魔时，你必须弃掉你的 1 件物品。'),
  // ⚠ PL
  enemy(REM, 'ravenous_wraith', '饕餮怨灵', 'Ravenous Wraith', 'spirit', 1, 'craft', 3,
    '这个永远饥饿的幽灵不停地想要填满它扭曲之心的空洞。遭遇饕餮怨灵时，你必须弃掉你的 1 名随从。'),
  // ⚠ PL。与城市的巨蝇（giant_fly）同效（无特殊效果的力量 2 动物），引言不同
  enemy(REM, 'giant_fly_k', '巨蝇', 'Giant Fly', 'animal', 1, 'str', 2,
    '垃圾的恶臭引来了这只恶心的大苍蝇。'),
  // 与先驱者的食腐兽群（scavenging_beasts）同效；文字按大灾变卡面（不印“留在这里”，talismanwiki “1 of your trophies”）
  enemy(REM, 'scavenging_beasts_k', '食腐兽群', 'Scavenging Beasts', 'animal', 1, 'str', 3,
    '这些饥饿的生物嗅到了你身上的死亡气息。当你击败它们，必须弃掉你的 1 张战利品。'),

  // ---- 物品（9 张，8 种） ----
  // ⚠ PL
  object(REM, 'rusty_boomstick', '锈火铳', 'Rusty Boomstick', 1,
    '在战斗中掷骰之后，你可以弃掉你的 1 件物品（包括此物品），把你的攻击点数 +2。'),
  // ⚠ PL
  object(REM, 'treasure_map_cataclysm', '藏宝图', 'Treasure Map', 1,
    `${TRINKET}每当你抽到物品，在此牌上放 1 金币。你可以随时弃掉此牌，拿走此牌上的全部金币。`),
  // 规则书卡图
  object(REM, 'salvage', '废料', 'Salvage', 3,
    `${TRINKET}你拜访居民时，可以弃掉此牌获得 1 金币。`),
  // ⚠ PL
  object(REM, 'treasure_chest_cataclysm', '宝箱', 'Treasure Chest', 1,
    `掷 1 颗骰打开宝箱：${TABLE([['1–2', '陷阱！失去 1 条生命'], ['3–4', '宝藏！获得 2 金币'], ['5–6', '远古遗物！拿走弃牌堆最上面的 1 件物品，或获得 1 张护符']])}。宝箱打开后碎裂，置入弃牌堆。若你持有藏宝图，可以把点数 +1、+2 或 +3。`),
  object(REM, 'broken_weapon', '破损武器', 'Broken Weapon', 1,
    '若你拜访城市、村庄或城堡，可以支付 1 金币并弃掉此牌，从购买牌堆拿 1 件任意武器。'),
  object(REM, 'broken_armour_remnant', '破损盔甲', 'Broken Armour', 1,
    '若你拜访城市、村庄或城堡，可以支付 1 金币并弃掉此牌，从购买牌堆拿 1 件任意盔甲。'),
  // ⚠ PL（不是饰品关键字，但卡面写明不计入携带上限）
  object(REM, 'steam_wagon', '蒸汽车', 'Steam Wagon', 1,
    '此物品不计入你的携带上限。你可以重掷你的移动骰（必须接受新的结果）。'),

  // ---- 魔法物品（4） ----
  // ⚠ PL。波兰语类目 “Drobiazg (Kataklizm)” 收了它，但页面正文没有印 Drobiazg
  magic(REM, 'orb_of_time', '时间宝珠', 'Orb of Time', 1,
    `${TRINKET}抽到此牌时，在上面放 3 个命运标记。每轮一次，在你的回合开始时，你可以花费此牌上的 1 个命运标记，连续进行两个回合（而不是一个），然后才轮到下一名玩家。此牌上没有命运标记时，重新放上 3 个命运标记，并把此牌交给你左边的玩家。`),
  // ⚠ PL
  magic(REM, 'cataclysm_blade', '大灾变之刃', 'Cataclysm Blade', 1,
    '传说这是终结了世界的武器之一。在任何战斗中掷骰之前，你可以抛弃大灾变之刃，把你的攻击点数 +5。', { sub: 'weapon' }),
  magic(REM, 'ageless_talisman', '不朽护符', 'Ageless Talisman', 1,
    `${TALISMAN_LINE}当有角色在谕令王冠上时，你的力量和技巧各 +5。`),
  // ⚠ PL
  magic(REM, 'mysterious_elixir', '神秘药剂', 'Mysterious Elixir', 1,
    `${TRINKET}弃掉此药剂，掷 1 颗骰：${TABLE([['1', '失去 1 点力量'], ['2', '失去 1 条生命'], ['3–4', '获得 1 条生命'], ['5–6', '获得 1 点力量']])}。`),

  // ---- 地点（5） ----
  // ⚠ PL
  place(REM, 'haunted_castle', '闹鬼城堡', 'Haunted Castle',
    `掷 2 颗骰：${TABLE([
      ['2–3', '恶灵！弃掉你的 1 件物品或 1 名随从，并弃掉此牌'],
      ['4–5', '噩梦，失去 1 回合'],
      ['6–8', '军械库，从购买牌堆拿 1 件武器'],
      ['9', '训练场，获得 1 点力量'],
      ['10–11', '宝库，获得 4 金币'],
      ['12', '闹鬼地穴，获得 2 点力量和 1 张护符，然后弃掉此牌'],
    ])}。`),
  // 与地下城 / 城市 / 高地 / 林地的符文门同名同效（文字同 rune_gate）
  place(REM, 'rune_gate_k', '符文门', 'Rune Gate',
    '在你的下一回合，你可以不进行正常移动，改为传送到任意另一张正面朝上的符文门或符文格。符文门使用一次后消失，置入弃牌堆。'),
  // ⚠ PL
  place(REM, 'toxic_spring', '毒泉', 'Toxic Spring',
    '翻开毒泉时，在上面放 2 个力量标记和 2 个技巧标记。拜访毒泉时，你可以饮用泉水并失去 1 条生命，获得 1 点力量或 1 点技巧（从此牌上拿走相应的标记）。4 个标记都被拿走后，毒泉干涸，置入弃牌堆。'),
  place(REM, 'broken_spire', '倾颓法塔', 'Broken Spire',
    `掷 2 颗骰：${TABLE([
      ['2–3', '诅咒！你变成蟾蜍 3 回合，然后弃掉此牌'],
      ['4–5', '时间陷阱！失去 1 回合'],
      ['6–7', '发霉的卷轴，获得 1 个法术'],
      ['8–9', '古怪的药水，获得 1 点技巧'],
      ['10–11', '法术书，获得 2 个法术'],
      ['12', '巫师的实验室，获得 2 点技巧和 1 个法术，然后弃掉此牌'],
    ])}。`),
  // ⚠ PL
  place(REM, 'ruined_city', '废墟之城', 'Ruined City',
    `你发现了一座大灾变之前的城市，半沉在沼泽之中。掷 2 颗骰搜索它：${TABLE([
      ['2–3', '城市沉入水下！失去 2 条生命，然后弃掉此牌'],
      ['4–7', '你穿过空荡荡的街道'],
      ['8–9', '你找到一处藏匿点，获得 2 金币'],
      ['10–12', '古董店，从购买牌堆拿 1 件你选择的物品，然后弃掉此牌'],
    ])}。`),
];

// ======================= 居民牌（40 张） =======================
/** 居民的地名特质（大灾变版图上抽居民的格子 + 任意）；空数组 = 没有特质（拜访后总是弃掉） */
export type DenizenTrait = 'city' | 'tavern' | 'village' | 'graveyard' | 'chapel' | 'castle' | 'any';
const TRAIT_NAME: Record<DenizenTrait, string> = { city: '城市', tavern: '酒馆', village: '村庄', graveyard: '墓地', chapel: '礼拜堂', castle: '城堡', any: '任意' };
const DENIZEN_TRAITS: Record<string, DenizenTrait[]> = {};
function denizen(id: string, name: string, en: string, traits: DenizenTrait[], text: string): CardDef {
  DENIZEN_TRAITS[id] = traits;
  const t = traits.length ? traits.map((x) => TRAIT_NAME[x]).join('、') : '无';
  return c(DEN, id, 'denizen', name, en, 1, `特质：${t}。\n${text}`);
}
const AGAIN = (who: string, pron: string) => `拜访${who}后，你可以支付 1 金币再拜访${pron}一次。`;
const MOVE_INSTEAD = (who: string, space: string) => `若${who}要被弃掉，改为把${who}移到${space}。`;

const DENIZEN_DECK: CardDef[] = [
  denizen('dz_alchemist', '炼金术士', 'Alchemist', ['any'],
    '你可以弃掉任意件物品，每弃掉 1 件获得 1 金币。若炼金术士要被弃掉，改为把他洗回居民牌堆。'),
  // ⚠ PL
  denizen('dz_auctioneer', '拍卖师', 'Auctioneer', ['city'],
    '每名角色秘密地拿出任意数量的金币（拿出的金币花掉），然后所有玩家同时亮出各自拿出了多少。拿出金币最多的每名角色可以从购买牌堆拿 1 张自选的牌。若没有角色拿出金币，你可以从购买牌堆拿 1 张自选的牌，然后弃掉此牌。'),
  denizen('dz_bard', '吟游诗人', 'Bard', ['city', 'tavern', 'village'],
    TABLE([
      ['1', '他实在太迷人了，你随机抛弃你的 1 名随从'],
      ['2', '他的音乐难听极了，向任意方向移动 1 格'],
      ['3', '多么美妙的歌声！'],
      ['4–5', '他的音乐鼓舞人心，每名角色可以接受 1 张术士任务'],
      ['6', '他原来是一位半神，赐予你一张护符：从护符牌堆中拿 1 张你选择的护符，然后弃掉此牌'],
    ]) + '。'),
  denizen('dz_barmaid', '女侍', 'Barmaid', ['city', 'tavern', 'village'],
    TABLE([
      ['1', '喝得烂醉，倒在角落里，失去 1 回合'],
      ['2', '给她小费，失去 1 金币'],
      ['3', '玩得很开心！'],
      ['4–5', '丰盛的一餐，获得 1 条生命'],
      ['6', '奇怪的酒，获得 1 点力量或 1 点技巧'],
    ]) + '。' + AGAIN('女侍', '她')),
  // ⚠ PL
  denizen('dz_master_builder', '建筑大师', 'Master Builder', ['castle', 'city', 'village'],
    `你可以付给建筑大师任意数量的金币。每付 2 金币，在本区域内任意一格放 1 张地形牌：${TERRAIN_NAMES.settlement}、${TERRAIN_NAMES.outpost}、${TERRAIN_NAMES.monastery}或${TERRAIN_NAMES.highway}。`),
  // ⚠ PL
  denizen('dz_mayor', '镇长', 'Mayor', ['city', 'village'],
    TABLE([
      ['1', '你被逮捕了，失去下一回合'],
      ['2–3', '你被无视了'],
      ['4', '他向你悬赏：你可以弃掉 1 张战利品，获得等同于该敌人力量或技巧的金币'],
      ['5', '他派卫兵对付你的对手：你可以付给他 1 金币，把另一名角色移回其起始格'],
      ['6', '他想把你引荐给他的王室表亲：你的下一次移动是前往城堡'],
    ]) + '。'),
  denizen('dz_black_knight', '黑骑士', 'Black Knight', ['castle'],
    '你可以支付 1 金币，选择 1 名角色失去 1 条生命。若你不这样做，你失去 1 条生命。' + MOVE_INSTEAD('黑骑士', '城堡')),
  // ⚠ PL（与基础版城市的女魔法师相比，掷出 1 改为变成蟾蜍 3 回合）
  denizen('dz_enchantress', '女魔法师', 'Enchantress', ['city'],
    TABLE([
      ['1', '变成蟾蜍 3 回合'],
      ['2', '失去 1 点力量'],
      ['3', '失去 1 点技巧'],
      ['4', '获得 1 点技巧'],
      ['5', '获得 1 点力量'],
      ['6', '获得 1 个法术'],
    ]) + '。' + MOVE_INSTEAD('女魔法师', '城市')),
  // ⚠ PL（同基础版城市的医生）
  denizen('dz_doctor', '医生', 'Doctor', ['castle', 'city'], '每支付 1 金币恢复 1 条生命，至多恢复 2 条。'),
  denizen('dz_farmer', '农夫', 'Farmer', ['tavern', 'village'],
    TABLE([
      ['1', '他说服你去农场帮忙：移动到你选择的一处田野，并失去 2 回合'],
      ['2', '农夫攻击你，力量 3'],
      ['3', '你们愉快地聊了聊天气'],
      ['4–5', '他愿以 1 金币卖给你他最好的农产品；若你接受，恢复 1 条生命'],
      ['6', '你打赌赢走了他唯一的骡子：从购买牌堆拿 1 头骡子，然后弃掉此牌'],
    ]) + '。'),
  denizen('dz_gravedigger', '掘墓人', 'Gravedigger', ['graveyard'],
    '依阵营而定。\n邪恶：你可以支付 1 金币，把弃牌堆最上面的敌人作为战利品拿走。\n中立：你可以弃掉任意张战利品，每弃掉 1 张获得 1 金币。\n善良：弃掉你的 1 张战利品。'),
  // ⚠ PL
  denizen('dz_inquisitor', '审判官', 'Inquisitor', ['city', 'chapel'],
    '依阵营而定。\n善良：恢复 1 条生命，或掷 1 颗骰祈祷：1）失去 1 条生命；2–4）不予理睬；5–6）选择 1 名邪恶角色失去 1 条生命。\n中立：变为善良阵营，或失去 1 条生命。\n邪恶：失去 2 条生命。'),
  denizen('dz_captain_of_the_guard', '卫队长', 'Captain of the Guard', ['castle', 'city'],
    TABLE([
      ['1', '他看你不顺眼，把你关进牢里：失去下一回合'],
      ['2', '他派人护送你回家：回到你的起始格'],
      ['3', '走开，公民'],
      ['4–5', '他派卫兵巡逻乡间：弃掉本区域的所有敌人'],
      ['6', '宵禁：每名角色必须支付 1 金币，否则回到自己的起始格'],
    ]) + '。'),
  // ⚠ PL
  denizen('dz_faerie_caravan', '妖精商队', 'Faerie Caravan', [],
    '从你开始按顺时针方向，每名角色必须把自己的 1 件物品、1 名随从或 1 个法术交给右边的角色（若能）。然后每名角色必须把 1 条生命、1 点命运或 1 金币交给右边的角色。'),
  // 规则书卡图
  denizen('dz_gambler', '赌徒', 'Gambler', ['city', 'tavern'],
    TABLE([
      ['1', '赌注超过了你的本钱：把你的 1 件物品放到此牌上'],
      ['2', '拿到一手烂牌：失去 1 金币'],
      ['3', '不输不赢'],
      ['4–5', '拿到一手好牌：获得 1 金币'],
      ['6', '同花大顺！获得 3 金币并拿走此牌上的所有物品，然后弃掉此牌'],
    ]) + '。' + AGAIN('赌徒', '他')),
  denizen('dz_blacksmith', '铁匠', 'Blacksmith', ['castle', 'city', 'village'],
    '你可以按以下价格购买任意件物品：头盔 1 金币、剑 1 金币、磨刀石 1 金币、斧头 2 金币、盾牌 2 金币、铲子 2 金币、弓 3 金币、尖刺盾 3 金币、盔甲 4 金币、巨剑 4 金币。'),
  // ⚠ PL
  denizen('dz_royal_emissary', '王室女使', 'Royal Emissary', ['castle', 'city'],
    TABLE([
      ['1', '她的贴身卫兵攻击你，力量 5'],
      ['2', '她要求献礼：失去 1 金币或 1 回合'],
      ['3', '你不值得她关注'],
      ['4–5', '她接见了你：获得 1 金币或 1 个法术'],
      ['6', '她邀请你去她的宫廷：从居民牌堆中选择 1 名居民，放到此格并拜访他；拜访这名居民时若要掷骰，点数 +2'],
    ]) + '。'),
  denizen('dz_gold_lender', '放贷人', 'Gold Lender', ['city'],
    TABLE([
      ['1', '他坚称你欠他钱：失去你的全部金币，或失去 1 条生命'],
      ['2', '你被迫填了一大堆表格，申请还是被驳回了：失去 1 回合'],
      ['3', '他不理你'],
      ['4–5', '他批准了你的申请：获得 1 金币'],
      ['6', '他觉得你值得投资：获得 3 金币'],
    ]) + '。'),
  // ⚠ PL（基础版村庄的“神秘人”，规则书称 Village Mystic）
  denizen('dz_village_mystic', '神秘人', 'Village Mystic', ['village'],
    TABLE([
      ['1', '变为邪恶阵营'],
      ['2–3', '不予理睬'],
      ['4', '变为善良阵营'],
      ['5', '获得 1 点技巧'],
      ['6', '获得 1 个法术'],
    ]) + '。' + MOVE_INSTEAD('神秘人', '村庄')),
  // ⚠ PL
  denizen('dz_dark_being', '黑暗存在', 'Dark Being', ['city', 'graveyard'],
    '依阵营而定。\n邪恶：将命运补满至你的命运值，或掷 1 颗骰祈祷：1）所有角色各失去 1 点命运；2–3）不予理睬；4–5）获得 1 点命运；6）从其他每名角色那里各拿走 1 点命运。\n中立：选择另一名角色失去 1 点命运。\n善良：每名善良角色失去全部命运。'),
  // ⚠ PL
  denizen('dz_sage', '贤者', 'Sage', ['city', 'chapel', 'graveyard'],
    '你可以支付 1 金币，选择 1 名角色，把他的阵营改为你选择的阵营。'),
  // ⚠ PL
  denizen('dz_gravetender', '守墓人', 'Gravetender', ['graveyard'],
    '依阵营而定。\n邪恶：将命运补满至你的命运值，或掷 1 颗骰祈祷：1–4）不予理睬；5）获得 1 点命运；6）获得 1 个法术。\n中立：每支付 1 金币补充 1 点命运，至多补满至你的命运值。\n善良：失去 1 条生命。\n' + MOVE_INSTEAD('守墓人', '墓地')),
  // ⚠ PL
  denizen('dz_enlightened_monk', '开悟僧侣', 'Enlightened Monk', ['chapel', 'village'],
    '依阵营而定。\n善良：将生命恢复至你的生命值，或掷 1 颗骰祈祷：1）失去 1 点技巧；2–3）不予理睬；4–5）获得 1 个法术；6）获得 1 点技巧。\n中立：恢复 1 条生命。\n邪恶：失去 1 点技巧。'),
  // ⚠ PL（英文名 Wanderer 只来自 talismanwiki 页面名列表，未见卡面）
  denizen('dz_wanderer', '流浪者', 'Wanderer', [],
    TABLE([
      ['1', '和她说话会带来厄运：所有角色各失去 1 点命运'],
      ['2', '她给你指错了路：你的下一回合只能移动 1 格'],
      ['3', '她给你讲了一个难以置信的旅行故事'],
      ['4–5', '她愿以 1 金币卖给你 1 张地图；若你付钱，从购买牌堆拿 1 张地图'],
      ['6', '她决定不再旅行，把行囊送给你：从购买牌堆拿 1 个背囊和 1 个水壶'],
    ]) + '。'),
  denizen('dz_boatman', '船夫', 'Boatman', ['any'],
    TABLE([
      ['1', '他原来是死神：失去 1 条生命或杀死你的 1 名随从，然后弃掉此牌'],
      ['2', '你帮他舀出船里的水：失去 1 回合'],
      ['3', '你们愉快地聊了聊钓鱼'],
      ['4–5', '他愿把你摆渡到村庄、酒馆或城市，作为你的下一次移动'],
      ['6', '他愿把你摆渡到礼拜堂、墓地或城堡，作为你的下一次移动'],
    ]) + '。被船夫摆渡到某格后，把船夫移到你所在的格子。'),
  // ⚠ PL
  denizen('dz_cult_leader', '教团首领', 'Cult Leader', ['graveyard', 'village'],
    '依阵营而定。\n邪恶：恢复 1 点命运，或掷 1 颗骰祈祷（你可以弃掉 1 名随从，把点数 +2）：1）失去 1 条生命；2–3）不予理睬；4–5）获得 1 点命运；6）获得 1 个法术；7 及以上）失去 1 条生命，并获得 1 点力量或 1 点技巧。\n中立：弃掉 1 名随从，或变为邪恶阵营。\n善良：弃掉你的全部随从，或变为邪恶阵营。'),
  // ⚠ PL
  denizen('dz_shopkeeper', '店主', 'Shopkeeper', ['city'],
    '你可以按以下价格购买任意件物品：磨刀石 1 金币、水壶 1 金币、医疗包 1 金币、卷轴 1 金币、背囊 2 金币、头盔 2 金币、地图 2 金币、铲子 2 金币、骡子 3 金币、灵能水晶 3 金币、私人日志 3 金币、水晶权杖 3 金币。'),
  // ⚠ PL
  denizen('dz_old_wizard', '老巫师', 'Old Wizard', ['city', 'tavern'],
    TABLE([
      ['1', '你无端打扰了他，他把你变成蟾蜍 3 回合'],
      ['2', '他认为你不配使用魔法：弃掉你的 1 个法术或 1 件魔法物品'],
      ['3', '你没有打扰他'],
      ['4–5', '他愿把你传送到本区域内任意一格，作为你的下一次移动'],
      ['6', '他与你分享学识：从购买牌堆拿 1 个卷轴或 1 本私人日志'],
    ]) + '。'),
  // ⚠ PL
  denizen('dz_chapelwarden', '礼拜堂守护者', 'Chapelwarden', ['chapel'],
    '依阵营而定。\n善良：将生命恢复至你的生命值，或掷 1 颗骰祈祷：1–5）获得 1 条生命；6）获得 1 个法术。\n中立：每支付 1 金币恢复 1 条生命，至多恢复至你的生命值。\n邪恶：失去 1 条生命。\n' + MOVE_INSTEAD('礼拜堂守护者', '礼拜堂')),
  // ⚠ PL
  denizen('dz_swindler', '骗子', 'Swindler', ['city', 'tavern', 'village'],
    TABLE([
      ['1–2', '他狠狠骗了你一把：随机弃掉你的 1 件物品或 1 名随从'],
      ['3–4', '你识破了他的骗局'],
      ['5', '你比骗子更狡猾：从购买牌堆拿 1 件你选择的物品'],
      ['6', '你把骗子交给了官府：他被流放（弃掉此牌），你获得 1 张护符作为奖赏'],
    ]) + '。'),
  denizen('dz_apprentice_healer', '见习治疗师', 'Apprentice Healer', ['chapel', 'village'],
    TABLE([
      ['1', '治疗师搞砸了，失去 1 条生命'],
      ['2', '治疗师说你的伤势远超她的能力'],
      ['3–5', '恢复 1 条生命'],
      ['6', '趁她转过身，你可以偷走她的药品：若这样做，从购买牌堆拿 1 个医疗包，然后弃掉此牌'],
    ]) + '。' + AGAIN('见习治疗师', '她')),
  // ⚠ PL
  denizen('dz_wagoner', '车夫', 'Wagoner', ['any'],
    '车夫愿以 1 金币载你一程。若你接受，在你的下一回合掷 3 颗骰决定移动，你可以移动不超过点数之和的任意格数。载过你之后，把车夫移到城市、酒馆、村庄、墓地、礼拜堂或城堡。'),
  // ⚠ PL
  denizen('dz_fortune_teller', '算命师', 'Fortune Teller', ['tavern', 'village'],
    TABLE([
      ['1', '她对你下了诅咒：失去你的全部命运'],
      ['2', '她预言了你可怕的未来：在你的下一回合，你的所有掷骰点数 -1（最低为 1）'],
      ['3', '她预言你会遇到一个好人'],
      ['4–5', '她让你左右未来：查看冒险牌堆顶的 4 张牌，以任意顺序放回'],
      ['6', '她看到了你光明的未来：获得 2 点命运'],
    ]) + '。'),
  // ⚠ PL
  denizen('dz_master_healer', '治疗大师', 'Master Healer', ['city', 'chapel', 'village'],
    '每支付 1 金币恢复 1 条生命，至多恢复至你的生命值。你也可以按医疗包 1 金币的价格，从购买牌堆购买 1 个医疗包。'),
  // ⚠ PL
  denizen('dz_itinerant_priest', '游方祭司', 'Itinerant Priest', ['city', 'chapel', 'graveyard'],
    '依阵营而定。\n善良：恢复 1 条生命。\n中立：你可以变为善良或邪恶阵营。\n邪恶：恢复 1 点命运。'),
  // ⚠ PL
  denizen('dz_corrupt_chaplain', '堕落牧师', 'Corrupt Chaplain', ['chapel', 'graveyard'],
    '依阵营而定。\n善良：支付 1 金币恢复 1 条生命，或掷 1 颗骰祈祷：1）变为邪恶阵营；2–4）不予理睬；5–6）恢复 1 条生命。\n中立：支付 1 金币恢复 1 条生命。\n邪恶：恢复 1 条生命。'),
  denizen('dz_famous_brawler', '知名斗士', 'Famous Brawler', ['city', 'tavern'],
    '如果你请他喝一杯，斗士很乐意指点你几招。你可以付给他 1 金币，掷 1 颗骰并加上你的力量：' + TABLE([
      ['1–5', '他的左勾拳真狠！失去 1 条生命'],
      ['6–8', '他教了你一两招：获得 1 点命运'],
      ['9–12', '打成平手：获得 1 点力量'],
      ['13 及以上', '你成为新的冠军！其他每名角色必须交给你 1 件物品或 1 名随从，然后弃掉此牌'],
    ]) + '。'),
  // ⚠ PL
  denizen('dz_monster_hunter', '怪物猎人', 'Monster Hunter', ['castle', 'city', 'tavern'],
    '你可以支付 2 金币，把本区域内任意一张正面朝上的敌人作为战利品拿走。'),
  // ⚠ PL（同大灾变版图的神殿表）
  denizen('dz_temple_priest', '神殿祭司', 'Temple Priest', ['chapel', 'graveyard'],
    '掷 2 颗骰祈祷：2）失去 2 条生命；3）失去 1 条生命；4）弃掉 1 名随从；5）弃掉 1 件物品；6）恢复 1 点命运；7）恢复 1 条生命；8）获得 1 点技巧；9）获得 1 点力量；10）获得 1 个法术；11）获得 2 点命运；12）获得 2 条生命。'),
  denizen('dz_beggar', '乞丐', 'Beggar', ['city', 'tavern', 'village'],
    '若你有金币，失去 1 金币；若你没有金币，获得 1 金币。'),
];

// ======================= 法术（10 张，8 种） =======================
function spell(id: string, name: string, en: string, copies: number, when: string, text: string): CardDef {
  return c(SPELL, id, 'spell', name, en, copies, `${when}。${text}`, { when });
}
const SPELL_DECK: CardDef[] = [
  spell('arcane_construction', '奥术营造', 'Arcane Construction', 1, '对你所在区域内某名角色刚结束移动的格子施放',
    `在该格放 1 张地形牌：${TERRAIN_NAMES.settlement}、${TERRAIN_NAMES.outpost}、${TERRAIN_NAMES.highway}、${TERRAIN_NAMES.monastery}或${TERRAIN_NAMES.bonefield}。`),
  spell('astral_journey', '星界之旅', 'Astral Journey', 1, '在你的回合开始时对自己施放', '你的回合立即结束，你获得 1 点力量和 1 点技巧。'),
  spell('blink_spell', '闪现', 'Blink', 2, '在某名角色完成移动后，对任意一名角色施放', '将该角色向任意方向传送 1 格。'),
  spell('curse_of_rust', '锈蚀诅咒', 'Curse of Rust', 1, '在你完成移动后，对你所在格的 1 名角色施放', '该角色为他的每件物品各掷 1 颗骰：掷出 1、2 或 3，弃掉那件物品。'),
  spell('death_pact', '死亡契约', 'Death Pact', 1, '在你即将失去任意条生命时对自己施放', '选择另一名角色代替你失去这么多生命。然后你失去 1 点力量和 1 点技巧。'),
  spell('misers_grasp', '守财奴之握', "Miser's Grasp", 1, '当另一名角色试图从你那里拿走物品或随从时，对他施放', '抵消该效果，并从该角色那里拿走 1 件物品或 1 名随从。'),
  spell('mutation', '变异术', 'Mutation', 2, '随时对自己施放', '直到回合结束，你的力量或技巧 +5。'),
  spell('reclamation', '回收', 'Reclamation', 1, '在任意一名角色即将抽冒险牌时对其施放', '从冒险弃牌堆拿 1 张牌，放到冒险牌堆顶。'),
];

// ======================= 购买牌（24 张，12 种 × 2） =======================
// 文字与已收录的同名牌相同（城市商店牌去掉售价）；尖刺盾、医疗包、背囊是新牌。
const PURCHASE_DECK: CardDef[] = [
  object(PURCHASE, 'p_greatsword', '巨剑', 'Greatsword', 2, '战斗中你的力量 +2。', { sub: 'weapon', mods: { battle: 2 } }),
  object(PURCHASE, 'p_bow', '弓', 'Bow', 2, '战斗开始时，你可以掷 1 颗骰，把点数加到你的攻击点数上。每场战斗只能这样做一次。每次使用弓，你须弃掉 1 金币或弃掉这把弓。'),
  // ⚠ PL / RU
  object(PURCHASE, 'p_spiked_shield', '尖刺盾', 'Spiked Shield', 2,
    '当另一名角色在战斗中攻击你时，该角色失去 1 条生命。若你在战斗中落败并要失去生命，掷 1 颗骰：掷出 5 或 6，你不失去这条生命。', { sub: 'armour' }),
  object(PURCHASE, 'p_map', '地图', 'Map', 2, '在矿坑中掷骰后，将点数 -2。'),
  object(PURCHASE, 'p_shovel', '铲子', 'Shovel', 2, '在地穴中掷骰后，将点数 -2。'),
  object(PURCHASE, 'p_whetstone', '磨刀石', 'Whetstone', 2, `${TRINKET}若你在战斗中使用武器，你的力量 +1。`),
  object(PURCHASE, 'p_personal_journal', '私人日志', 'Personal Journal', 2, `${TRINKET}当你用战利品兑换力量或技巧时，所需的点数减 1。`),
  object(PURCHASE, 'p_healers_kit', '医疗包', "Healer's Kit", 2,
    `${TRINKET}当你失去 1 条或更多生命时，可以掷 1 颗骰：掷出 6，防止这次失去的全部生命；掷出 1，弃掉此牌。`),
  // 英文取自俄语 wiki 页面上的官方英文
  object(PURCHASE, 'p_haversack', '背囊', 'Haversack', 2,
    `${TRINKET}你可以额外携带 1 件物品。若你失去背囊，须将多出的物品（由你选择）留在你所在的格子上。当你须抛弃、弃掉或以其他方式失去另一件物品时，可以弃掉背囊来取消该效果。`,
    { mods: { capacity: 1 } }),
  magic(PURCHASE, 'p_psychic_crystal', '灵能水晶', 'Psychic Crystal', 2, '灵能战斗中你的技巧 +1。', { mods: { psychic: 1 } }),
  magic(PURCHASE, 'p_crystal_sceptre', '水晶权杖', 'Crystal Sceptre', 2, '你攻击另一名角色时，可以选择进行灵能战斗。被其他角色攻击时不能这样做。'),
  magic(PURCHASE, 'p_scroll', '卷轴', 'Scroll', 2, `${TRINKET}你可以随时弃掉卷轴，获得 1 个法术（若技巧允许）。`),
];

// ======================= 护符牌（6 张，各不相同） =======================
const TALISMAN_DECK: CardDef[] = [
  magic(TALISMAN, 'talisman_of_power', '力量护符', 'Talisman of Power', 1, `${TALISMAN_LINE}你在中域或内域时，力量 +2。`),
  magic(TALISMAN, 'talisman_of_wisdom', '智慧护符', 'Talisman of Wisdom', 1, `${TALISMAN_LINE}你在中域或内域时，技巧 +2。`),
  // ⚠ PL / RU
  magic(TALISMAN, 'talisman_of_protection', '守护护符', 'Talisman of Protection', 1, `${TALISMAN_LINE}你在内域时，每回合至多失去 1 条生命。`),
  magic(TALISMAN, 'talisman_of_censure', '谴责护符', 'Talisman of Censure', 1, `${TALISMAN_LINE}其他角色穿过威能之门时，必须额外掷 2 颗骰。`),
  magic(TALISMAN, 'spellbound_talisman', '咒缚护符', 'Spellbound Talisman', 1, `${TALISMAN_LINE}你在内域时，除谕令术外，法术对你无效。`),
  // ⚠ PL / RU。不是“传说中的护符”：没有护符通用句
  magic(TALISMAN, 'false_talisman', '伪护符', 'False Talisman', 1,
    '这张护符受到了诅咒！你必须拿取它。在获得另一张护符之前，你不能进入烈焰谷。获得另一张护符后，你可以弃掉伪护符。'),
];

// ======================= 术士任务（6 张） =======================
function quest(id: string, name: string, en: string, flavor: string, trigger: string): CardDef {
  return c(QUEST, id, 'event', name, en, 1, `${flavor}任务：每当${trigger}，在此牌上放 1 个命运标记。若此牌上有 2 个或更多命运标记，你可以在回合结束时完成此任务。`);
}
const QUEST_DECK: CardDef[] = [
  quest('q_cx_witness_strange', '见识奇观', 'Witness the Strange', '“你还年轻，对这世界的道理所知甚少。等你亲眼见过真正的奇观再回来找我吧。”', '你遭遇事件'),
  quest('q_cx_champion_of_the_people', '人民的捍卫者', 'Champion of the People',
    '“若你想成为真正的英雄，就必须赢得你所守护之人的心。去见见他们，和他们交谈，证明你配做他们的捍卫者。”', '你拜访陌生人或遭遇居民'),
  quest('q_cx_face_thy_rivals', '直面劲敌', 'Face Thy Rivals', '“只有挑战你最强大的对手，才能证明你配得上我所守护的宝藏。”', '你攻击另一名角色'),
  // ⚠ PL
  quest('q_cx_hunt_them_down', '猎杀邪物', 'Hunt Them Down', '“种种可怖之物在世间横行。追踪它们、与之交战，你就能得到你等待已久的东西。”', '你在任何战斗中攻击敌人'),
  // ⚠ PL
  quest('q_cx_travel_the_world', '周游世界', 'Travel the World', '“见识如此之少的人，我怎能慷慨地奖赏他？去吧，等你有故事可讲了再回来。”', '你拜访地点'),
  // ⚠ PL
  quest('q_cx_unveil_treasures', '发掘宝藏', 'Unveil Treasures', '“在时间的尘埃之下，埋藏着你所寻找的东西。去翻遍每一寸土地，直到你找到黄金的光芒。”', '你抽到物品'),
];

// ======================= 地形牌（10 张，5 种） =======================
function terrain(id: string, name: string, en: string, copies: number, text: string): CardDef {
  return c(TERRAIN, id, 'place', name, en, copies, text);
}
const DENIZEN_VISIT = (space: string, pre = '') => `拜访${space}：${pre}抽 1 张居民牌，加到此格。然后拜访此格的 1 名居民。`;
const TERRAIN_DECK: CardDef[] = [
  terrain('terrain_settlement', TERRAIN_NAMES.settlement, 'Settlement', 2, DENIZEN_VISIT(TERRAIN_NAMES.settlement)),
  terrain('terrain_outpost', TERRAIN_NAMES.outpost, 'Outpost', 2, `${DRAW2}\n你在此格与任何生物战斗时，你的攻击骰点数 +2。`),
  terrain('terrain_highway', TERRAIN_NAMES.highway, 'Highway', 4, `${DRAW1}\n你在此格掷移动骰时，可以把点数 +1 或 -1（最低为 1）。`),
  terrain('terrain_monastery', TERRAIN_NAMES.monastery, 'Monastery', 1,
    '依阵营而定。\n善良：获得 1 点命运。\n邪恶：失去 1 条生命。\n中立：你可以支付 1 金币，获得 1 点命运。'),
  terrain('terrain_bonefield', TERRAIN_NAMES.bonefield, 'Bonefield', 1,
    '依阵营而定。\n邪恶：获得 1 条生命。\n善良：失去 1 条生命。\n中立：你可以支付 1 金币，获得 1 条生命。'),
];

// ======================= 替代结局（4 张） =======================
/** 永恒王冠：独自在谕令王冠上的角色每回合开始施放谕令术（掷 1 颗骰） */
export const ETERNAL_CROWN_CHART: string[] = [
  '失去 1 条生命。',
  '所有角色失去 1 条生命。',
  '其他所有角色失去 1 条生命。',
  '其他所有角色失去 1 条生命。',
  '其他所有角色失去 1 条生命。',
  '生命最少的其他所有角色被杀死。',
];
const strip = (t: string) => t.replace(/。$/, '');
/** 诅咒教团：居民变成的邪教徒（力量 4、遭遇编号 2） */
export const CULT_CULTIST = { str: 4, enc: 2 } as const;
/** 奇迹之地：到达王冠时需要的面朝下牌数 */
export const LANDS_OF_WONDER_GOAL = 12;
/** 唯一护符：持有者力量、技巧各 +2 */
export const ONE_TALISMAN_BONUS = 2;
const ENDINGS: CardDef[] = [
  // 标准结局（没有明置 / 暗置图标）；使用大灾变版图时开局必放在谕令王冠上（CATACLYSM_DEFAULT_ENDING）
  c(ENDING, 'end_eternal_crown', 'event', '永恒王冠', 'The Eternal Crown', 1,
    '若角色在谕令王冠上且没有其他角色在场，他必须在自己每个回合开始时施放谕令术：掷 1 颗骰，' +
    `（1）${strip(ETERNAL_CROWN_CHART[0])}（2）${strip(ETERNAL_CROWN_CHART[1])}（3–5）${strip(ETERNAL_CROWN_CHART[2])}（6）${strip(ETERNAL_CROWN_CHART[5])}。` +
    '若角色在谕令王冠上且有其他角色在场，他必须遭遇该角色，而不是施放谕令术。'),
  // 暗置（Hidden）。规则书卡图上五条都带星号图标
  c(ENDING, 'end_cult_of_the_damned', 'event', '诅咒教团', 'Cult of the Damned', 1,
    `${STAR}翻开此牌时，在城市、酒馆、森林、村庄、墓地和礼拜堂各放 1 张居民牌。然后把居民牌堆移出游戏（本局不能再抽新的居民牌）。然后最先到达谕令王冠的角色可以传送到内域以外的任意一格。` +
    `${STAR}本局剩余时间，每名居民都视为力量 ${CULT_CULTIST.str}、遭遇编号 ${CULT_CULTIST.enc} 的邪教徒敌人冒险牌，忽略其原本的文字。居民被杀死时移出游戏，不能作为战利品。` +
    `${STAR}在每名角色的回合开始时，他必须把等同于玩家人数的邪教徒各向危难平原移动 1 格。邪教徒从哨兵格进入中域，从威能之门进入内域。` +
    `${STAR}若有邪教徒到达危难平原，游戏结束，所有角色都输了。` +
    `${STAR}若版图上没有邪教徒了，所有角色都获胜！`),
  // 明置（Revealed）。规则书卡图上四条都带星号图标
  c(ENDING, 'end_lands_of_wonder', 'event', '奇迹之地', 'Lands of Wonder', 1,
    `${STAR}角色遭遇指示抽 1 张或更多冒险牌的格子、抽完规定数量的牌之后，再额外抽 1 张牌加到他所在的格子。` +
    `${STAR}每回合一次，角色遭遇敌人、物品或地点之后，可以掷 2 颗骰：若点数小于或等于他的力量，他拿走那张牌，面朝下放在自己的游戏区，而不是照常保留、弃掉或留在格子上。` +
    `${STAR}每回合一次，角色遭遇事件、陌生人或随从之后，可以掷 2 颗骰：若点数小于或等于他的技巧，他拿走那张牌，面朝下放在自己的游戏区，而不是照常保留、弃掉或留在格子上。` +
    `${STAR}第一个带着 ${LANDS_OF_WONDER_GOAL} 张或更多面朝下的牌到达谕令王冠的角色赢得游戏！`),
  // 明置（Revealed）。[EN] 页面没有标星号（⚠ 卡图未见）
  c(ENDING, 'end_one_talisman', 'event', '唯一护符', 'The One Talisman', 1,
    '开局时，从护符牌堆拿 1 张普通护符放到此牌上，它就是唯一护符。然后把其余所有护符牌放回盒中。' +
    '每当角色要获得护符时，改为拿取唯一护符：若唯一护符在另一名角色那里，从该角色处拿走；若它正面朝上放在某个格子上，从该格拿走。' +
    `持有唯一护符的角色力量和技巧各 +${ONE_TALISMAN_BONUS}。唯一护符要被弃掉或以其他方式移出游戏时，改为把它抛弃。` +
    '第一个持有唯一护符到达谕令王冠的角色赢得游戏！'),
];

export const CATACLYSM_CARDS: CardDef[] = [
  ...ADVENTURE_DECK, ...REMNANT_DECK, ...DENIZEN_DECK, ...SPELL_DECK, ...PURCHASE_DECK,
  ...TALISMAN_DECK, ...QUEST_DECK, ...TERRAIN_DECK, ...ENDINGS,
];

/** 使用大灾变版图时的默认结局（开局必放在谕令王冠上；也可以改为随机抽其他替代结局） */
export const CATACLYSM_DEFAULT_ENDING = 'end_eternal_crown';
/** 明置专用的结局（暗置变体要移除） */
export const CATACLYSM_REVEALED_ONLY: string[] = ['end_lands_of_wonder', 'end_one_talisman'];
/** 暗置专用的结局（明置变体要移除） */
export const CATACLYSM_HIDDEN_ONLY: string[] = ['end_cult_of_the_damned'];
/** 结局用到的大灾变部件（规则书：没有特别说明时，新角色和替代结局可以不用大灾变版图和其他新牌） */
export const CATACLYSM_ENDING_USES: Record<string, ('denizen' | 'talisman_deck')[]> = {
  end_cult_of_the_damned: ['denizen'],
  end_one_talisman: ['talisman_deck'],
};

// ======================= 大灾变版图（49 格） =======================
// 几何与基础版图完全相同：外域 o0（左上角村庄）起顺时针，中域 m0（左上角威能之门）起顺时针，内域 i0（危难平原）起顺时针。
// BGG 照片（pic2977701）是倒着拍的，转 180° 后四角与基础版图一致：外域左上村庄、右上礼拜堂、右下城市、左下酒馆；
// 中域左上威能之门、右上诅咒林地、右下术士洞穴、左下神殿。外域 24 格的顺序与基础版图逐格相同。
// 中域与基础版图的差别：m1 黑骑士 → 城堡（黑骑士变成了角色 / 居民）；m3 丘陵 → 树林（哨兵桥落在树林）；m13 树林 → 沙漠；m15 城堡 → 丘陵。
interface Kind {
  name: string;
  en: string;
  text: string;
  draw?: number;
}
const CX_KINDS: Record<string, Kind> = {
  // ---- 外域 ----
  cx_village: { name: '村庄', en: 'Village', text: DENIZEN_VISIT('村庄') },
  cx_graveyard: { name: '墓地', en: 'Graveyard', text: DENIZEN_VISIT('墓地', '若你是善良阵营，失去 1 条生命。') },
  cx_sentinel: {
    name: '哨兵', en: 'Sentinel', draw: 1,
    text: `${DRAW1}\n若你要渡河前往中域，则不抽牌，而是必须先击败哨兵（力量 8 或技巧 8）。从中域渡河返回时无须与哨兵战斗。`,
  },
  cx_chapel: { name: '礼拜堂', en: 'Chapel', text: DENIZEN_VISIT('礼拜堂', '若你是邪恶阵营，失去 1 条生命。') },
  // ⚠ PL（“trupojady” 英文名未知）
  cx_crags: {
    name: '峭壁', en: 'Crags',
    text: '掷 1 颗骰。1–2）迷路：弃掉 1 件物品，或失去下一回合；3–4）安全；5–6）遭到技巧 6 的食腐者攻击，若你击败它们，获得 1 点力量。',
  },
  cx_city: { name: '城市', en: 'City', text: DENIZEN_VISIT('城市') },
  cx_tavern: { name: '酒馆', en: 'Tavern', text: DENIZEN_VISIT('酒馆') },
  cx_forest: {
    name: '森林', en: 'Forest',
    text: '掷 1 颗骰。1–2）迷路：弃掉 1 名随从，或失去下一回合；3–4）安全；5–6）遭到力量 6 的荒木林狂信徒攻击，若你击败他们，获得 1 点技巧。',
  },
  // ---- 中域 ----
  // ⚠ PL（“有未完成的术士任务 +2”只见于波兰语格子文字）
  cx_portal: {
    name: '威能之门', en: 'Portal of Power', draw: 1,
    text:
      '抽 1 张牌。若此格已有牌，或你要穿越前往危难平原，则不抽。\n' +
      '你可以用力量破门或用技巧撬锁：选择所用的属性并掷 2 颗骰，若你有未完成的术士任务，点数 +2。若总点数小于或等于该属性，你可以移动到危难平原；若大于该属性，威能之门仍然紧闭，你失去 1 点该属性。',
  },
  cx_castle: { name: '城堡', en: 'Castle', text: DENIZEN_VISIT('城堡') },
  cx_cursed_glade: { name: '诅咒林地', en: 'Cursed Glade', draw: 2, text: `${DRAW2}\n在此格，你不能使用物品、随从或法术。` },
  cx_runes: { name: '符文', en: 'Runes', draw: 2, text: `${DRAW2}\n你在此格与之战斗的任何生物，攻击骰点数 +2。` },
  cx_chasm: { name: '深渊', en: 'Chasm', text: '弃掉你的 1 件物品或 1 名随从。' },
  cx_warlock: {
    name: '术士洞穴', en: "Warlock's Cave",
    text: '你可以抽 1 张术士任务牌。完成任务后，术士会立即将你传送回此处，并给你一张护符（若还有剩余）作为奖励。若你已有术士任务，可以弃掉它，改抽 1 张新任务。你同时只能有 1 张术士任务。',
  },
  cx_desert: { name: '沙漠', en: 'Desert', draw: 2, text: `失去 1 条生命，然后${DRAW2}` },
  cx_oasis: { name: '绿洲', en: 'Oasis', draw: 1, text: `恢复 1 条生命，然后${DRAW1}` },
  // ⚠ PL
  cx_temple: {
    name: '神殿', en: 'Temple',
    text:
      '祈祷：掷 2 颗骰。\n' +
      '2）失去 2 条生命；3）失去 1 条生命；4）失去 1 名随从；5）失去 1 件物品；6）恢复 1 点命运；7）恢复 1 条生命；' +
      '8）获得 1 点技巧；9）获得 1 点力量；10）获得 1 个法术；11）获得 2 点命运；12）获得 2 条生命。',
  },
  // ---- 内域（规则书第 6 页）----
  cx_plain_of_peril: {
    name: '危难平原', en: 'Plain of Peril',
    text: '在此停下。在你的回合，若此格有其他角色，你不能遭遇此格，而是必须在战斗中攻击其中 1 名角色。胜者必须夺走对方 1 条生命作为奖励。',
  },
  cx_frozen_spire: {
    name: '冰霜尖塔', en: 'Frozen Spire',
    text: '刺骨严寒：掷 1 颗骰，失去等量的生命；或者不失去生命，改为留在此格，在你的下一回合再次遭遇此格。',
  },
  cx_pits: {
    name: '深坑', en: 'Pits',
    text: '与雪兽战斗：雪兽的力量等于你的力量（含所有加成）。若你落败，失去 1 条生命，并在下一回合再次与同一只雪兽战斗。击败雪兽之前你不能继续前进。',
  },
  cx_mutants_den: {
    name: '变异者巢穴', en: "Mutant's Den",
    text: '与变异者战斗：每次遭遇时掷 3 颗骰决定变异者的力量。若你落败，失去 1 条生命，并在下一回合再次与它战斗（重新掷 3 颗骰决定它的力量）。击败变异者之前你不能继续前进。',
  },
  cx_lich: {
    name: '巫妖', en: 'Lich',
    text: '致命代价：掷 1 颗骰，失去等量的生命。你可以弃掉任意名随从，每弃掉 1 名随从少失去 1 条生命。',
  },
  cx_crown: { name: '谕令王冠', en: 'Crown of Command', text: '结算替代结局卡（使用大灾变版图时默认是“永恒王冠”）。' },
};

/** [id, kind]。kind 不以 cx_ 开头的，名字 / 文字 / 抽牌数取自基础版图同 kind 的格子 */
const CX_ROWS: [string, string][] = [
  // 外域
  ['o0', 'cx_village'], ['o1', 'fields'], ['o2', 'cx_graveyard'], ['o3', 'woods'], ['o4', 'cx_sentinel'], ['o5', 'hills'],
  ['o6', 'cx_chapel'], ['o7', 'fields'], ['o8', 'cx_crags'], ['o9', 'plains'], ['o10', 'woods'], ['o11', 'fields'],
  ['o12', 'cx_city'], ['o13', 'fields'], ['o14', 'hills'], ['o15', 'plains'], ['o16', 'woods'], ['o17', 'plains'],
  ['o18', 'cx_tavern'], ['o19', 'fields'], ['o20', 'ruins'], ['o21', 'plains'], ['o22', 'cx_forest'], ['o23', 'fields'],
  // 中域
  ['m0', 'cx_portal'], ['m1', 'cx_castle'], ['m2', 'hidden_valley'], ['m3', 'woods'], ['m4', 'cx_cursed_glade'], ['m5', 'cx_runes'],
  ['m6', 'cx_chasm'], ['m7', 'cx_runes'], ['m8', 'cx_warlock'], ['m9', 'cx_desert'], ['m10', 'cx_oasis'], ['m11', 'cx_desert'],
  ['m12', 'cx_temple'], ['m13', 'cx_desert'], ['m14', 'cx_runes'], ['m15', 'hills'],
  // 内域
  ['i0', 'cx_plain_of_peril'], ['i1', 'mines'], ['i2', 'cx_frozen_spire'], ['i3', 'cx_pits'],
  ['i4', 'valley_of_fire'], ['i5', 'cx_mutants_den'], ['i6', 'cx_lich'], ['i7', 'crypt'],
  ['crown', 'cx_crown'],
];

const BASE_SPACE: Record<string, SpaceDef> = Object.fromEntries(SPACES.filter((s) => s.pack === 'base').map((s) => [s.id, s]));
const BASE_KIND: Record<string, SpaceDef> = Object.fromEntries(SPACES.filter((s) => s.pack === 'base').map((s) => [s.kind, s]));

/** 大灾变版图的 49 格（id、区域、坐标与基础版图同位置的格子相同） */
export const CATACLYSM_SPACES: SpaceDef[] = CX_ROWS.map(([id, kind]) => {
  const pos = BASE_SPACE[id];
  if (!pos) throw new Error(`unknown base space: ${id}`);
  const k: Kind | undefined = CX_KINDS[kind] ?? (BASE_KIND[kind] && { ...BASE_KIND[kind] });
  if (!k) throw new Error(`unknown space kind: ${kind}`);
  const s: SpaceDef = { id, pack: 'cataclysm', region: pos.region, kind, name: k.name, en: k.en, text: k.text, gx: pos.gx, gy: pos.gy };
  if (k.draw !== undefined) s.draw = k.draw;
  return s;
});

/** 大灾变的新格子种类 → 基础版图同名格子的种类（效果按名字提到“城市”“神殿”“威能之门”等时，指大灾变版图上的同名格） */
export const CATACLYSM_KIND_BASE: Record<string, string> = Object.fromEntries(
  Object.entries(CX_KINDS)
    .map(([k, v]) => [k, SPACES.find((s) => s.pack === 'base' && s.en === v.en)?.kind])
    .filter((x): x is [string, string] => !!x[1]),
);
/** 换了名字的内域格（同位置的基础格种类）：名字不同，提到原格子名字的效果不适用 */
export const CATACLYSM_REPLACED_KIND: Record<string, string> = { cx_frozen_spire: 'vampire', cx_mutants_den: 'werewolf', cx_lich: 'death' };

/**
 * 基础版图格 id → 大灾变版图上同名格的 id（用于基础角色 / 其他扩展的起始格、指定格子的效果）。
 * 同名格不止一个的（田野、树林等）保持原 id；大灾变版图上没有的（黑骑士）为 null。
 */
export const CATACLYSM_FROM_BASE: Record<string, string | null> = Object.fromEntries(
  SPACES.filter((s) => s.pack === 'base').map((b) => {
    const same = CATACLYSM_SPACES.find((x) => x.id === b.id);
    if (same && same.en === b.en) return [b.id, b.id];
    const named = CATACLYSM_SPACES.filter((x) => x.en === b.en && x.region === b.region);
    return [b.id, named.length ? named[0].id : null];
  }),
);

/** 哨兵桥（外域哨兵 ↔ 中域树林）、威能之门、危难平原、烈焰谷：与基础版图同 id */
export const CATACLYSM_BRIDGE = { outer: 'o4', middle: 'm3' } as const;
export const CATACLYSM_PORTAL = 'm0';
export const CATACLYSM_PLAIN = 'i0';
export const CATACLYSM_VALLEY = 'i4';
/** 哨兵：从外域渡河去中域时必须击败的力量 8 / 技巧 8 敌人（角色选择战斗或灵能战斗；从中域返回不用打） */
export const CATACLYSM_SENTINEL = { str: 8, craft: 8, either: true } as const;
/** 威能之门：有未完成的术士任务时开门掷骰 +2（⚠ PL）；谴责护符：其他角色开门额外掷 2 颗骰 */
export const CATACLYSM_PORTAL_QUEST_PENALTY = 2;
export const TALISMAN_OF_CENSURE_EXTRA_DICE = 2;

/** 抽居民的格子（拜访后抽 1 张居民加到格子上，再拜访格子上的 1 名居民）；地形牌“定居点”同样抽居民 */
export const CATACLYSM_DENIZEN_SPACES: string[] = ['o0', 'o2', 'o6', 'o12', 'o18', 'm1'];
/** 居民特质 → 大灾变版图上的格子（拜访后，特质与所在格子名字相符的居民留下，其余弃掉；“任意”永不弃掉） */
export const CATACLYSM_TRAIT_SPACE: Record<Exclude<DenizenTrait, 'any'>, string> = {
  village: 'o0', graveyard: 'o2', chapel: 'o6', city: 'o12', tavern: 'o18', castle: 'm1',
};
/** 每名居民的特质（空数组 = 没有特质，拜访后总是弃掉） */
export const CATACLYSM_DENIZEN_TRAITS: Record<string, DenizenTrait[]> = DENIZEN_TRAITS;
/** 要被弃掉时改为移到指定格子的居民（'deck' = 洗回居民牌堆） */
export const CATACLYSM_DENIZEN_HOME: Record<string, string> = {
  dz_alchemist: 'deck',
  dz_black_knight: 'm1',
  dz_enchantress: 'o12',
  dz_village_mystic: 'o0',
  dz_gravetender: 'o2',
  dz_chapelwarden: 'o6',
};
/** 拜访后可以花 1 金币再拜访一次的居民 */
export const CATACLYSM_DENIZEN_REVISIT: string[] = ['dz_barmaid', 'dz_gambler', 'dz_apprentice_healer'];
/** 拜访后移到别处的居民：船夫移到被摆渡到的格子；车夫移到城市 / 酒馆 / 村庄 / 墓地 / 礼拜堂 / 城堡之一 */
export const CATACLYSM_DENIZEN_MOVES: Record<string, string[]> = {
  dz_boatman: ['o0', 'o18', 'o12', 'o6', 'o2', 'm1'],
  dz_wagoner: ['o12', 'o18', 'o0', 'o2', 'o6', 'm1'],
};

/**
 * 遗物符号：开局每个符号面朝下放 1 张遗物牌（废墟放 2 张），其余遗物牌放回盒中。
 * ⚠ 版图照片看不清符号位置，规则书只说废墟有 2 个符号。这里按推测：外域 / 中域所有“抽 1 张牌”的普通地形格（田野、平原、树林、丘陵）各 1 个 +
 * 废墟 2 个，共 19 张（≤ 20，保证拾荒者开局还能从遗物牌堆拿 5 张）。拿到实物照片后应核对修正。
 */
export const CATACLYSM_REMNANT_SPACES: Record<string, number> = Object.fromEntries(
  CATACLYSM_SPACES.filter((s) => ['fields', 'plains', 'woods', 'hills', 'ruins'].includes(s.kind)).map((s) => [s.id, s.kind === 'ruins' ? 2 : 1]),
);
/** 遗物符号位置是否已核实（false = 推测值） */
export const CATACLYSM_REMNANT_SPACES_VERIFIED = false;

/** 内域格子的数值 */
export const MUTANT_DEN_DICE = 3;
/** 矿坑 / 地穴：沿用基础版图（掷 3 颗骰减技巧 / 力量；6 及以上分别到酒馆 / 城市） */
export const CATACLYSM_MINES_CRYPT_SAME_AS_BASE = true;
/** 永恒王冠之外，大灾变版图上的谕令王冠没有自己的文字：总是结算替代结局 */
export const CATACLYSM_CROWN_USES_ENDING = true;

// ======================= 其他规则常量 =======================
/** 【饰品】牌（不占携带上限） */
export const CATACLYSM_TRINKETS: string[] = CATACLYSM_CARDS.filter((x) => x.text.startsWith(TRINKET)).map((x) => x.id);
/** CardSub 里还没有的敌人子类型：恶魔（Demon）、亡灵（Undead）、亡命徒（Outlaw） */
export const CATACLYSM_SUBTYPE: Record<string, 'demon' | 'undead' | 'outlaw'> = {
  aeon_demon: 'demon', void_demon: 'demon', demon_of_decay: 'demon',
  ancient_lich: 'undead', undying_horde: 'undead',
  ashfield_looters: 'outlaw', queen_of_ashes: 'outlaw', rusthill_marauders: 'outlaw',
};
/** 力量 / 技巧敌人：虚空恶魔（按较弱属性强制战斗方式） */
export const CATACLYSM_STR_CRAFT: string[] = CATACLYSM_CARDS.filter((x) => x.either).map((x) => x.id);
/** 抽到时放到指定格子的敌人（绿洲 m10 / 森林 o22），同时把物品 / 随从放过去 */
export const CATACLYSM_PLACED_ON_DRAW: Record<string, string> = {
  ashfield_looters: 'm10', queen_of_ashes: 'm10', blightwood_slaver: 'o22', blightwood_rabble: 'o22',
};
/** 攻击骰改为掷 3 颗骰相加的敌人（印的数值为 0），击败后获得 2 点属性而不是战利品 */
export const CATACLYSM_THREE_DICE: Record<string, 'str' | 'craft'> = { blightwood_terror: 'str', abomination_wraith: 'craft' };
/** 遗物重印（同名同效）→ 原牌 id */
export const CATACLYSM_REPRINTS: Record<string, string> = {
  giant_fly_k: 'giant_fly',
  scavenging_beasts_k: 'scavenging_beasts',
  rune_gate_k: 'rune_gate',
};
/** 购买牌 → 已收录的同效牌（城市商店 / 收割者 / 林地）；p_spiked_shield、p_healers_kit、p_haversack 是新牌 */
export const CATACLYSM_PURCHASE_SAME_AS: Record<string, string> = {
  p_greatsword: 'greatsword', p_bow: 'bow', p_scroll: 'scroll', p_crystal_sceptre: 'crystal_sceptre',
  p_psychic_crystal: 'psychic_crystal', p_map: 'map', p_shovel: 'shovel', p_whetstone: 'whetstone', p_personal_journal: 'personal_journal',
};
/** 卖东西的牌：购买牌 id → 价格（金币）。商品取自购买牌堆（基础版 + 大灾变），售完即止 */
export const CATACLYSM_SHOP_PRICES: Record<string, Record<string, number>> = {
  dz_blacksmith: {
    p_helmet: 1, p_sword: 1, p_whetstone: 1, p_axe: 2, p_shield: 2, p_shovel: 2, p_bow: 3, p_spiked_shield: 3, p_armour: 4, p_greatsword: 4,
  },
  dz_shopkeeper: {
    p_whetstone: 1, p_water_bottle: 1, p_healers_kit: 1, p_scroll: 1, p_haversack: 2, p_helmet: 2, p_map: 2, p_shovel: 2,
    p_mule: 3, p_psychic_crystal: 3, p_personal_journal: 3, p_crystal_sceptre: 3,
  },
  dz_master_healer: { p_healers_kit: 1 },
  brakwater_traders: {
    p_water_bottle: 1, p_healers_kit: 2, p_haversack: 2, p_psychic_crystal: 2, p_map: 3, p_shovel: 3, p_personal_journal: 3, p_crystal_sceptre: 3,
  },
  market_day_cataclysm: { p_scroll: 1, p_haversack: 1, p_shovel: 2, p_crystal_sceptre: 3, p_healers_kit: 1, p_whetstone: 2, p_map: 2 },
};
/** 护符牌堆（大灾变 6 张；伪护符不能用来进烈焰谷） */
export const CATACLYSM_TALISMANS: string[] = TALISMAN_DECK.map((x) => x.id);
export const CATACLYSM_FALSE_TALISMAN = 'false_talisman';
/** 地形牌 id；会放地形牌的牌 → 可选的地形 */
export const CATACLYSM_TERRAIN: string[] = TERRAIN_DECK.map((x) => x.id);
export const CATACLYSM_PLACES_TERRAIN: Record<string, string[]> = {
  arcane_construction: ['terrain_settlement', 'terrain_outpost', 'terrain_highway', 'terrain_monastery', 'terrain_bonefield'],
  rebuilding: ['terrain_settlement', 'terrain_monastery', 'terrain_bonefield', 'terrain_outpost', 'terrain_highway'],
  dz_master_builder: ['terrain_settlement', 'terrain_outpost', 'terrain_monastery', 'terrain_highway'],
  havenville: ['terrain_settlement'],
  trashtown: ['terrain_settlement'],
};
/** 抽居民的地形牌（定居点） */
export const CATACLYSM_DENIZEN_TERRAIN = 'terrain_settlement';
/** 术士任务：命运标记达到此数后可在回合结束时完成 */
export const CATACLYSM_QUEST_TOKENS = 2;
/** 术士任务放命运标记的时机 */
export const CATACLYSM_QUEST_TRIGGER: Record<string, 'event' | 'stranger_or_denizen' | 'attack_character' | 'attack_enemy' | 'place' | 'draw_object'> = {
  q_cx_witness_strange: 'event',
  q_cx_champion_of_the_people: 'stranger_or_denizen',
  q_cx_face_thy_rivals: 'attack_character',
  q_cx_hunt_them_down: 'attack_enemy',
  q_cx_travel_the_world: 'place',
  q_cx_unveil_treasures: 'draw_object',
};
/** 诅咒教团：翻开时放居民的格子（城市、酒馆、森林、村庄、墓地、礼拜堂） */
export const CULT_DENIZEN_SPACES: string[] = ['o12', 'o18', 'o22', 'o0', 'o2', 'o6'];
/** 拾荒者开局放进冒险弃牌堆的遗物张数 */
export const SCAVENGER_REMNANTS = 5;

// ======================= 角色（5） =======================
/** 变异者开局加成（掷 1 颗骰，1–6） */
export const MUTANT_START_BONUS: { str?: number; craft?: number; life?: number; fate?: number; spells?: number }[] = [
  { str: 1, craft: 1, life: 1, fate: 1 },
  { str: 2, life: 2 },
  { craft: 2, fate: 2 },
  { craft: 2, spells: 2 },
  { str: 2, craft: 1 },
  { craft: 2, str: 1 },
];
/** 变异者的变异表（掷 2 颗骰，下标 0 = 点数 2 … 下标 10 = 点数 12） */
export const MUTANT_MUTATION_TABLE: string[] = [
  '失去 1 点力量和 1 点技巧。',
  '失去 1 点力量或 1 点技巧。',
  '失去 1 条生命。',
  '失去 1 点命运。',
  '恢复 1 条生命并恢复 1 点命运。',
  '恢复 1 条生命并恢复 1 点命运。',
  '获得 2 点命运。',
  '获得 2 条生命。',
  '获得 1 点力量。',
  '获得 1 点技巧。',
  '获得 1 点力量和 1 点技巧。',
];
const MUTANT_START_TEXT = ['获得 1 点力量、1 点技巧、1 条生命和 1 点命运', '获得 2 点力量和 2 条生命', '获得 2 点技巧和 2 点命运', '获得 2 点技巧和 2 个法术', '获得 2 点力量和 1 点技巧', '获得 2 点技巧和 1 点力量'];

export const CATACLYSM_CHARACTERS: CharacterDef[] = [
  {
    id: 'arcane_scion', pack: 'cataclysm', name: '奥术后裔', en: 'Arcane Scion',
    str: 2, craft: 4, life: 4, fate: 2, align: 'neutral', start: 'o12', spells: 2,
    abilities: [
      '你开局拥有 2 个法术。',
      '当你停在有其他角色的格子时，可以秘密查看他的法术，然后从该角色那里拿走 1 个法术或 1 件魔法物品（由你选择）。',
      '每当任何角色获得技巧，你可以获得 1 个法术（若技巧允许）。',
      '掷出 1 颗或更多骰后，你可以弃掉 1 个法术或 1 件魔法物品，把结果 +1 或 -1（最低为 1）。每次掷骰只能这样做一次。',
    ],
  },
  {
    id: 'barbarian', pack: 'cataclysm', name: '野蛮人', en: 'Barbarian',
    str: 4, craft: 1, life: 5, fate: 2, align: 'neutral', start: 'o8', spells: 0, items: ['p_greatsword'],
    abilities: [
      '你开局从购买牌堆拿 1 把巨剑。',
      '你不能拥有或获得法术。法术对你无效（谕令术除外）。',
      '若你在灵能战斗中落败并刚刚失去 1 条生命，可以掷 1 颗骰：掷出 4、5 或 6，你的魔法抗性保护了你，你不失去这条生命，但仍然输掉这场灵能战斗。',
      '你拜访峭壁时，可以恢复 1 条生命或恢复 1 点命运，代替掷骰。',
    ],
  },
  {
    id: 'black_knight', pack: 'cataclysm', name: '黑骑士', en: 'Black Knight',
    str: 4, craft: 2, life: 4, fate: 2, align: 'evil', start: 'm1', spells: 0, items: ['p_spiked_shield'],
    abilities: [
      '你开局从购买牌堆拿 1 面尖刺盾。',
      '当你停在有其他角色的格子，或其他角色停在你所在的格子时，你可以威吓该角色：他必须付给你 1 金币，或失去 1 条生命。',
      '你拜访城堡时，可以将生命恢复至你的生命值，代替正常遭遇此格。',
    ],
  },
  {
    id: 'mutant', pack: 'cataclysm', name: '变异者', en: 'Mutant',
    str: 2, craft: 2, life: 5, fate: 3, align: 'evil', start: 'o22', spells: 0,
    abilities: [
      `开局时掷 1 颗骰决定你的起始加成：${TABLE(MUTANT_START_TEXT.map((t, i) => [String(i + 1), t]))}。`,
      `在你的回合开始时，若你有 2 条或更多生命，可以失去 1 条生命进行变异：掷 2 颗骰，${TABLE(
        [['2', 0], ['3', 1], ['4', 2], ['5', 3], ['6–7', 4], ['8', 6], ['9', 7], ['10', 8], ['11', 9], ['12', 10]].map(([r, i]) => [r as string, strip(MUTANT_MUTATION_TABLE[i as number])]),
      )}。`,
      '若你要变成蟾蜍，可以取消该效果，改为失去 1 条生命。',
    ],
  },
  {
    id: 'scavenger', pack: 'cataclysm', name: '拾荒者', en: 'Scavenger',
    str: 3, craft: 3, life: 4, fate: 3, align: 'neutral', start: 'o20', spells: 0,
    abilities: [
      `开局时，把遗物牌堆顶的 ${SCAVENGER_REMNANTS} 张牌放进冒险弃牌堆。`,
      '你可以携带任意件物品。',
      '你可以把所有物品都视为遭遇编号 1。',
      '在你的回合结束时，你可以把你的 1 件物品藏起来，放到此角色卡上。若你在攻击中落败，胜者不能拿走你藏起的物品；它也不能被任何角色的特殊能力或法术拿走。你同时只能藏 1 件物品。',
      '每当你的移动骰掷出 1，你可以不移动，改为拾荒：拿走冒险弃牌堆最上面的 1 件物品，然后结束你的回合。',
    ],
  },
];
/** 不能拥有法术、不受法术影响的角色 */
export const CATACLYSM_NO_SPELLS: string[] = ['barbarian'];
