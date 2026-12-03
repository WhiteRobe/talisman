// 扩展：The Dungeon（地下城，2009）。来源：docs/research-expansions.md Part C。
//
// 张数核对：
//   地下城牌堆 dungeon：128 张（事件 7、敌人 80、陌生人 5、随从 6、物品 / 魔法物品 25、地点 5）
//   冒险牌堆 adventure：10 张（都带地牢图标，needsBoard: 'dungeon'）
//   宝藏牌堆 treasure： 10 张（全部魔法物品，弃置时移出游戏）
//   法术牌堆 spell：    12 种 / 20 张
// 与基础版 / 收割者同名的牌使用 '_d' 后缀 id，效果与原版相同（守墓人改为搜寻地下城牌）。
// 冒险牌堆中的符文门、活板门 id 不带后缀，地下城牌堆中的为 rune_gate_d、trap_door_d。
// 哥布林掠夺队是 3 张力量不同的牌（5 / 7 / 9），共用一张插图。
// 原先缺原文的 28 张牌已按波兰版 Wiki（magiaimiecz.eu，Galakta 官方波兰语译本）的 R4 卡面校正。

import type { CardDef, CardSub, CardType, CharacterDef, DeckId } from './types';

type Opt = Partial<Pick<CardDef, 'sub' | 'enc' | 'str' | 'craft' | 'when' | 'mods' | 'either' | 'needsBoard'>>;

function c(
  deck: DeckId,
  id: string,
  type: CardType,
  name: string,
  en: string,
  copies: number,
  text: string,
  opt: Opt = {},
): CardDef {
  return { id, pack: 'dungeon', deck, type, name, en, copies, text, ...opt };
}

const D = 'dungeon' as const;

function event(id: string, name: string, en: string, text: string): CardDef {
  return c(D, id, 'event', name, en, 1, text, { enc: 1 });
}
function enemy(id: string, name: string, en: string, sub: CardSub, copies: number, val: number, text: string): CardDef {
  const stat = sub === 'spirit' || sub === 'cultist' ? { craft: val, enc: 3 } : { str: val, enc: 2 };
  return c(D, id, 'enemy', name, en, copies, text, { sub, ...stat });
}
function stranger(id: string, name: string, en: string, text: string): CardDef {
  return c(D, id, 'stranger', name, en, 1, text, { enc: 4 });
}
function place(id: string, name: string, en: string, text: string): CardDef {
  return c(D, id, 'place', name, en, 1, text, { enc: 6 });
}
function object(id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(D, id, 'object', name, en, copies, text, { enc: 5, ...opt });
}
function magic(id: string, name: string, en: string, text: string, opt: Opt = {}): CardDef {
  return c(D, id, 'magic', name, en, 1, text, { enc: 5, ...opt });
}
function follower(id: string, name: string, en: string, text: string, opt: Opt = {}): CardDef {
  return c(D, id, 'follower', name, en, 1, text, { enc: 5, ...opt });
}

const REMAIN = '它会留在这里，直到被杀死。';
const HE_REMAINS = '他会留在这里，直到被杀死。';
const TALISMAN = '只有持有传说中的护符，你才能进入烈焰谷。';
const ELIXIR3 = (what: string) =>
  `你可以随时喝下此药剂。喝下时掷 1 颗骰：（1–2）有毒，失去 1 条生命（3–6）直到回合结束，你的${what} +3。随后空瓶置入弃牌堆。`;
const RUNE_GATE = '在你的下一回合，你可以不进行正常移动，改为传送到任意另一张正面朝上的符文门或符文格。符文门使用一次后消失，置入弃牌堆。';
const TRAP_DOOR = '将你的角色移到地牢入口或任意一张正面朝上的地牢之门。随后弃掉活板门。';

// ======================= 地下城牌堆（128 张） =======================
const DUNGEON: CardDef[] = [
  // ---- 事件（7） ----
  event('cave_in', '塌方', 'Cave-In', '地下城中的所有角色都要掷 1 颗骰，决定自己的遭遇：（1–2）失去 1 条生命（3–4）失去下一回合（5–6）安然无恙。随后塌方隆隆平息，置入弃牌堆。'),
  event('fire', '火灾', 'Fire', '一场大火肆虐，烧毁本区域内某一类的所有牌。掷 1 颗骰：（1–2）地点牌（3–4）陌生人牌（5–6）敌人牌。随后大火熄灭，置入弃牌堆。'),
  event('green_mist', '绿雾', 'Green Mist', '一股诡异的雾气腐蚀了你的全部装备。弃掉你所有的盔甲和武器。随后绿雾消散，置入弃牌堆。'),
  event('lone_dwarf', '独行矮人', 'Lone Dwarf', '掷 1 颗骰决定他对你的反应：（1）以力量 4 攻击你（2）后退 2 格（3）失去 1 金币（4）获得 1 金币（5）前进 2 格（6）成为你的随从；在宝藏室时你的结果 +2。'),
  event('magic_mirror', '魔镜', 'Magic Mirror', '获得 1 个法术（若技巧允许）。随后魔镜碎裂，置入弃牌堆。'),
  event('sliding_walls', '移墙', 'Sliding Walls', '天花板和墙壁开始向你挤压过来。掷 2 颗骰：若点数不高于你的力量，你撑住了墙壁，安然无恙；若高于你的力量，你失去 1 条生命。'),
  event('trap_door_d', '活板门', 'Trap Door', TRAP_DOOR),

  // ---- 敌人：动物（9） ----
  enemy('giant_beetle', '巨甲虫', 'Giant Beetle', 'animal', 2, 6, `一只巨甲虫在这一带安了家。${REMAIN}若你落败，除失去 1 条生命外，还要随机弃掉 1 名随从；若你没有随从，改为额外失去 1 条生命。`),
  enemy('giant_rat', '巨鼠', 'Giant Rat', 'animal', 3, 3, `一只巨鼠潜伏在这一带。${REMAIN}`),
  enemy('giant_worm', '巨虫', 'Giant Worm', 'animal', 2, 5, `一条巨虫潜伏在这一带。${REMAIN}`),
  enemy('umbra_spider', '暗影蛛', 'Umbra Spider', 'animal', 2, 4, `一只暗影蛛正在这一带结网繁衍。${REMAIN}`),
  // ---- 敌人：龙（2） ----
  enemy('bronze_dragon', '青铜龙', 'Bronze Dragon', 'dragon', 1, 8, `一头强大的青铜龙在这一带筑起了巢穴。${REMAIN}`),
  enemy('miser_dragon_d', '守财龙', 'Miser Dragon', 'dragon', 1, 8, `你闯进守财龙的巢穴，惊醒了这头巨兽！若你杀死它，就能洗劫它的宝藏：掷 1 颗骰，获得等量的金币。${REMAIN}`),
  // ---- 敌人：构装体（7） ----
  enemy('battle_hulk', '战争巨像', 'Battle Hulk', 'construct', 2, 10, `战争巨像会留在这里，直到被杀死。你可以回避战争巨像，而不与它战斗。`),
  enemy('gate_smasher', '破门者', 'Gate Smasher', 'construct', 1, 6, `若你没有杀死破门者，为本区域内每张正面朝上的冒险牌各掷 1 颗骰：掷出 1 或 2，该冒险牌被碾碎，置入弃牌堆。${REMAIN}`),
  enemy('grinder', '碾磨者', 'Grinder', 'construct', 2, 4, `一台没有心智的碾磨者正在这一带横冲直撞。${REMAIN}`),
  enemy('living_statue', '活雕像', 'Living Statue', 'construct', 2, 5, `一座活雕像轰然闯入这一带。若你击败活雕像，此次攻击视为平局，除非你是用一件属于魔法物品的武器击败它。${REMAIN}`),
  // ---- 敌人：怪物（29） ----
  c(D, 'black_elf', 'enemy', '黑暗精灵', 'Black Elf', 2, `一名残忍的黑暗精灵在这一带游荡。${HE_REMAINS}`, { enc: 3, sub: 'monster', craft: 3 }),
  enemy('bloodroot', '血根', 'Bloodroot', 'monster', 1, 4, `血根会留在这里，直到被杀死。若你杀死它，可以恢复至多 2 条生命。`),
  enemy('cave_goblin', '洞穴哥布林', 'Cave Goblin', 'monster', 3, 2, `一只肮脏的洞穴哥布林正在这一带翻找东西。${REMAIN}`),
  enemy('cave_troll_d', '洞穴巨魔', 'Cave Troll', 'monster', 2, 6, `一头可怕的洞穴巨魔正在这一带肆虐。若你击败洞穴巨魔，掷 1 颗骰：掷出 1 或 2，这个丑恶的东西再生了，此次攻击视为平局。${REMAIN}`),
  enemy('colossal_ogre', '巨型食人魔', 'Colossal Ogre', 'monster', 1, 8, `一个发狂的食人魔正在折磨这一带的所有人。${HE_REMAINS}`),
  enemy('crawling_slime', '爬行软泥', 'Crawling Slime', 'monster', 2, 6, `这一带覆满了爬行软泥。${REMAIN}与它战斗时使用的任何武器都会在酸性黏液中熔化，战斗结束后必须弃掉。`),
  enemy('gargoyle_d', '石像鬼', 'Gargoyle', 'monster', 1, 5, `一只石像鬼正在捕食这一带的所有人。${REMAIN}`),
  enemy('gnoll', '豺狼人', 'Gnoll', 'monster', 3, 3, `一只咆哮的豺狼人正在这一带横行。${REMAIN}`),
  enemy('goblin_ambusher', '哥布林伏兵', 'Goblin Ambusher', 'monster', 1, 2, `一名阴险的哥布林伏兵正在这一带布置陷阱。若你落败，除失去 1 条生命外，你还会掉进陷坑，落到地牢入口。${REMAIN}`),
  enemy('goblin_king', '哥布林王', 'Goblin King', 'monster', 1, 5, `一位桀骜的哥布林王在这一带建立了王座。所有区域中每有 1 张标题含“哥布林”或“大地精”的其他正面朝上的敌人牌，哥布林王在战斗中的力量就 +1。${HE_REMAINS}`),
  enemy('goblin_marauders_5', '哥布林掠夺队', 'Goblin Marauders', 'monster', 1, 5, '哥布林掠夺队正在席卷这一带。它们会留在这里，直到被杀死。'),
  enemy('goblin_marauders_7', '哥布林掠夺队', 'Goblin Marauders', 'monster', 1, 7, '哥布林掠夺队正在席卷这一带。它们会留在这里，直到被杀死。'),
  enemy('goblin_marauders_9', '哥布林掠夺队', 'Goblin Marauders', 'monster', 1, 9, '哥布林掠夺队正在席卷这一带。它们会留在这里，直到被杀死。'),
  enemy('goblin_sniper', '哥布林狙击手', 'Goblin Sniper', 'monster', 2, 2, `一名哥布林狙击手潜伏在黑暗中。掷 1 颗骰：若点数高于你的技巧，你不能为你的攻击掷骰。${REMAIN}`),
  enemy('goblin_trapsmith_d', '哥布林陷阱匠', 'Goblin Trapsmith', 'monster', 1, 1, `哥布林陷阱匠用网罗缠住猎物。你的攻击要多掷 1 颗骰，取较低的点数。${REMAIN}`),
  enemy('goblin_tunneler', '哥布林掘洞者', 'Goblin Tunneler', 'monster', 2, 4, `一只哥布林掘洞者正在这一带干它最拿手的事——挖地道。${REMAIN}若你杀死它，在你的下一回合，你可以不进行正常移动，改为移到地下城中的任意一个隧道格。`),
  enemy('hobgoblin_d', '大地精', 'Hobgoblin', 'monster', 1, 3, `一只残暴的大地精正在这一带潜行。${REMAIN}`),
  enemy('kobold_brute', '狗头人蛮兵', 'Kobold Brute', 'monster', 2, 4, `一名充满敌意的狗头人蛮兵正在这一带巡逻。${REMAIN}`),
  enemy('mimic', '拟形怪', 'Mimic', 'monster', 1, 0, `拟形怪的力量总值始终与对手相同（包括所有加成）。若你杀死它，获得 1 点力量，但必须把它弃掉，不能作为战利品保留。${REMAIN}`),
  // ---- 敌人：邪教徒（8） ----
  enemy('dark_acolyte', '黑暗侍僧', 'Dark Acolyte', 'cultist', 2, 2, `一名黑暗侍僧正在这一带举行邪恶的仪式。${HE_REMAINS}`),
  enemy('servant_of_darkness', '黑暗仆从', 'Servant of Darkness', 'cultist', 2, 3, `黑暗领主的一名仆从以主人之名占据了这一带。${HE_REMAINS}`),
  enemy('soulbinder', '缚魂者', 'Soulbinder', 'cultist', 2, 2, `缚魂者会留在这里，直到被杀死。与缚魂者战斗时，你不能花费命运重掷。`),
  enemy('vassal_of_darkness', '黑暗附庸', 'Vassal of Darkness', 'cultist', 2, 0, `若你是邪恶阵营，黑暗附庸的技巧为 3；中立为 6；善良为 9。若你杀死它，获得 1 点技巧，但必须把它弃掉，不能作为战利品保留。${REMAIN}`),
  // ---- 敌人：灵体（25） ----
  enemy('blight_haunt', '疫病怨灵', 'Blight Haunt', 'spirit', 2, 5, '疫病怨灵出现在（掷 1 颗骰）：（1）本格（2）废墟（3）地牢入口（4）牢房（5）怪物坑（6）诅咒林地。它会留在该格，直到被杀死。'),
  enemy('crypt_keeper_d', '守墓人', 'Crypt Keeper', 'spirit', 1, 5, `若你杀死守墓人，可以搜寻他的墓穴：抽取地下城牌堆顶的 5 张牌，从中拿走 1 件你选择的物品，弃掉其余的牌。${REMAIN}`),
  enemy('death_knight', '死亡骑士', 'Death Knight', 'spirit', 2, 8, `一名凶恶的死亡骑士向这一带的所有人发出挑战。${REMAIN}`),
  enemy('gate_keeper', '守门者', 'Gate Keeper', 'spirit', 1, 10, '守门者会留在这里，直到被杀死。若你杀死她，可以立即移到以下任意一格：绿洲、神殿、村庄、术士洞穴、城市、废墟。'),
  enemy('lesser_demon_d', '次级恶魔', 'Lesser Demon', 'spirit', 1, 7, `一名邪恶的爪牙被派来在这一带潜行。${REMAIN}`),
  enemy('dungeon_nightmare', '梦魇', 'Nightmare', 'spirit', 2, 6, `一匹烈焰战马在这一带出没。${REMAIN}`),
  enemy('phantom_hound', '幽灵猎犬', 'Phantom Hound', 'spirit', 2, 4, `一只幽灵猎犬正在这一带狩猎。${REMAIN}`),
  enemy('rune_dancer', '符文舞者', 'Rune Dancer', 'spirit', 2, 6, '一名符文舞者正在这一带编织她的魅惑之术。她会留在这里，直到被杀死。若你杀死她，可以获得法术，直到达到你的技巧所允许的数量。'),
  enemy('shadow_d', '暗影', 'Shadow', 'spirit', 1, 2, `一道暗影潜伏在这一带的黑暗角落里。${REMAIN}`),
  enemy('shadow_stalker', '暗影潜猎者', 'Shadow Stalker', 'spirit', 2, 5, `一个暗影潜猎者正在这一带悄无声息地搜寻猎物。${REMAIN}`),
  enemy('spirit_of_vengeance', '复仇之魂', 'Spirit of Vengeance', 'spirit', 1, 3, '若你落败，除失去 1 条生命外，还要收复仇之魂为随从。它作为你的随从时，每当你停在有其他角色的格子，就必须攻击他。若你在与其他角色的任何战斗中获胜，可以强迫他收下复仇之魂，代替你通常的奖励。'),
  enemy('tinker_imp', '捣蛋小鬼', 'Tinker Imp', 'spirit', 2, 4, `捣蛋小鬼会留在这里，直到被杀死。在你与它灵能战斗之前，它会把你的 1 件随机决定的物品传送走：掷 1 颗骰，该物品落到顺时针方向相距该点数的格子上。`),
  enemy('tomb_warden', '墓穴守卫', 'Tomb Warden', 'spirit', 2, 7, `一名凶狠的墓穴守卫守护着他主人的安息之地。${HE_REMAINS}若你杀死他，获得 1 张护符和 3 金币，但必须把他弃掉，不能作为战利品保留。`),
  enemy('vampire_bats', '吸血蝠群', 'Vampire Bats', 'spirit', 3, 2, '一群吸血蝠向你扑来。它们会留在这里，直到被杀死。若你击败它们，此次攻击视为平局，除非你的攻击点数比吸血蝠群至少高 2 点。'),
  enemy('vampire_prince', '吸血鬼亲王', 'Vampire Prince', 'spirit', 1, 9, `一位暴虐的吸血鬼亲王统治着这一带。${HE_REMAINS}若你落败，除失去 1 条生命外，还要随机弃掉 1 名随从；若你没有随从，改为额外失去 1 条生命。`),

  // ---- 陌生人（5） ----
  stranger('armoursmith', '甲匠', 'Armoursmith', '甲匠会免费送给第一个来访的角色 1 件盔甲类物品，由该角色从购买牌堆中任选。随后甲匠告退，置入弃牌堆。'),
  stranger('dungeon_keeper', '地牢看守', 'Dungeon Keeper', '地牢看守抓走了你所有的随从（放在此牌上）。你可以花 1 金币赎回此牌上的任意一名随从。此牌上没有随从时，地牢看守离开，置入弃牌堆。'),
  stranger('oracle', '神谕者', 'Oracle', '神谕者将留在这里直到游戏结束。抽取地下城牌堆顶的 5 张牌，按你希望的顺序放回地下城牌堆顶。'),
  stranger('sister_of_fate', '命运姐妹', 'Sister of Fate', '命运姐妹将留在这里直到游戏结束。每次来访，她都会免费为你补回至多 2 点命运。'),
  stranger('weaponsmith', '武器匠', 'Weaponsmith', '武器匠会免费送给第一个来访的角色 1 件武器，由该角色从购买牌堆中任选。随后武器匠离去，置入弃牌堆。'),

  // ---- 随从（6） ----
  follower('faithful_hound', '忠犬', 'Faithful Hound', '忠犬可以以力量 3 代替你作战。若忠犬战胜生物，该生物被杀死；若战胜角色，该角色失去 1 条生命。若忠犬打成平局，你的回合立即结束；若忠犬落败，它还会被杀死。被杀死的敌人可以作为战利品保留。'),
  follower('holy_avenger', '圣复仇者', 'Holy Avenger', '邪恶角色不能拥有圣复仇者。每当你停在有邪恶角色的格子，必须攻击他，并将攻击点数 +3。若你获胜，除通常的奖励外，再获得 1 点力量和 1 点技巧。随后圣复仇者升天而去，置入弃牌堆。', { mods: { forbid: 'evil' } }),
  follower('hunchback', '驼背人', 'Hunchback', '移动时，你可以移动不超过骰子点数的任意格数，而不必走满点数。你离开地下城时必须弃掉驼背人。'),
  follower('miner', '矿工', 'Miner', '若你付给矿工 1 金币，他可以为你额外携带 4 件物品；若你不付钱，他就离开，置入弃牌堆。若你失去矿工，必须把多出的物品（由你选择）留在你所在的格子上。', { mods: { capacity: 4 } }),
  follower('tunnel_fighter', '隧道斗士', 'Tunnel Fighter', '战斗中你的力量 +1。在地下城中战斗时，力量改为 +3。', { mods: { battle: 1 } }),
  follower('wise_man', '智者', 'Wise Man', '你的技巧 +1。若另一名角色遭遇你，智者会投奔他，除非你回避了该角色。', { mods: { craft: 1 } }),

  // ---- 物品（10 张） ----
  object('casket_d', '宝匣', 'Casket', 1, '你可以掷 1 颗骰看看宝匣里有什么：（1–2）毒针，失去 1 条生命（3）毒气陷阱，失去下一回合（4）获得 2 金币（5）获得 1 个法术（6）获得 1 张护符。随后宝匣碎裂，置入弃牌堆。'),
  object('chest', '箱子', 'Chest', 1, '若你想打开箱子，掷 1 颗骰：若点数不高于你的技巧，获得 3 金币；若高于你的技巧，你被毒针扎到，失去 1 条生命。随后箱子碎裂，置入弃牌堆。'),
  object('oaths_of_vengeance', '复仇誓约', 'Oaths of Vengeance', 1, '在地下城中战斗时，复仇誓约使你的力量 +2；在地下城中灵能战斗时，复仇誓约使你的技巧 +2。'),
  object('three_bags_of_gold', '三袋金币', 'Three Bags of Gold', 1, '立即兑换为 3 金币，然后将此牌置入弃牌堆。'),
  object('torch', '火把', 'Torch', 2, '在地下城中，你可以为移动掷 2 颗骰，选择其中一个点数。'),
  object('two_bags_of_gold_d', '两袋金币', 'Two Bags of Gold', 3, '立即兑换为 2 金币，然后将此牌置入弃牌堆。'),
  object('weighted_dice', '灌铅骰', 'Weighted Dice', 1, '在你为移动或攻击掷骰之前，可以使用灌铅骰：不掷骰，改为由你选择骰子的点数。随后灌铅骰滚入弃牌堆。'),

  // ---- 魔法物品（15） ----
  magic('amulet_of_speed', '迅捷护符', 'Amulet of Speed', '每当你的移动骰掷出 1，可以重掷。若你的移动骰掷出 6，可以弃掉迅捷护符，传送到同一区域内任意其他格。'),
  magic('anointed_robe', '圣油长袍', 'Anointed Robe', '邪恶角色不能持有圣油长袍。每当你使用盔甲掷骰防止失去生命时，可以将点数 +1。祈祷掷骰后，你可以将点数 +1。', { mods: { forbid: 'evil' } }),
  magic('blood_stone', '血石', 'Blood Stone', '若你有 2 条或以上的生命，可以在你的回合中失去 1 条生命，然后掷 1 颗骰：（1）血石碎裂，置入弃牌堆（2）失去 1 条生命（3）恢复 1 条生命（4）获得 1 点命运（5–6）获得 1 个法术。每回合只能使用一次血石。'),
  magic('book_of_diablerie', '魔道之书', 'Book of Diablerie', '善良角色不能持有魔道之书。魔道之书使你的技巧 +2。在你的回合中，你可以弃掉 1 名随从，获得 1 个法术（若技巧允许）；每回合只能这样做一次。', { mods: { forbid: 'good', craft: 2 } }),
  magic('crystal_of_power', '力量水晶', 'Crystal of Power', '灵能战斗中，力量水晶使你的技巧 +2。', { mods: { psychic: 2 } }),
  magic('elixir_of_rage', '狂怒药剂', 'Elixir of Rage', ELIXIR3('力量')),
  magic('elixir_of_wrath', '盛怒药剂', 'Elixir of Wrath', ELIXIR3('技巧')),
  magic('gauntlet_of_might', '力量护手', 'Gauntlet of Might', '战斗中，力量护手使你的力量 +2。', { mods: { battle: 2 } }),
  magic('goblin_slayer', '屠哥布林者', 'Goblin Slayer', '战斗中你的力量 +1。与标题含“哥布林”或“大地精”的敌人战斗时，力量改为 +3。', { sub: 'weapon', mods: { battle: 1 } }),
  magic('gold_seeker', '寻金器', 'Gold Seeker', '每当你兑换任何金币袋牌，额外获得 2 金币。你可以在废墟弃掉寻金器，获得 3 金币。'),
  magic('scroll_of_exile', '放逐卷轴', 'Scroll of Exile', '你可以对任何即将遭遇的敌人使用放逐卷轴：不遭遇该敌人，改为将它连同此牌一起放逐到弃牌堆。'),
  magic('shield_of_faith', '信仰之盾', 'Shield of Faith', '邪恶角色不能持有信仰之盾。若你因在战斗或灵能战斗中落败而要失去生命，可以掷 1 颗骰：掷出 5 或 6，信仰之盾保护了你——虽然你输掉了这次攻击，但不失去生命。', { sub: 'armour', mods: { forbid: 'evil' } }),
  magic('soul_drinker', '饮魂剑', 'Soul Drinker', '善良角色不能持有饮魂剑。战斗中你可以掷 2 颗骰，选择其中一个点数作为你的攻击掷骰。若掷出对子，饮魂剑会随机杀死你的 1 名随从，随后熔化，置入弃牌堆。', { sub: 'weapon', mods: { forbid: 'good' } }),
  magic('spell_ring', '法术指环', 'Spell Ring', '指环中封存着 1 个法术（从法术牌堆抽 1 张，查看后放在此牌上）。指环可以随时施放它的法术（视为由你施放）。指环的法术用掉后，指环随之消失，置入弃牌堆。'),
  magic('talisman_d', '护符', 'Talisman', TALISMAN),

  // ---- 地点（5） ----
  place('passageway', '通道', 'Passageway', '通道将留在这里直到游戏结束。你可以选择穿过通道，掷 1 颗骰决定你从哪里出来：（1）任意一个隧道格（2）峭壁（3）森林（4）废墟（5）城堡（6）术士洞穴。'),
  place('rune_gate_d', '符文门', 'Rune Gate', RUNE_GATE),
  place('secret_passage', '密道', 'Secret Passage', '密道将留在这里直到游戏结束。你可以选择穿过密道，掷 1 颗骰决定你从哪里出来：（1）地牢入口（2）守卫室（3）图书馆（4）牢房（5）厨房（6）宝藏室。'),
  place('snake_pit', '蛇坑', 'Snake Pit', '蛇坑将留在这里直到游戏结束。掷 1 颗骰：若点数高于你的力量，你掉进蛇坑，弃掉 1 名随从或失去 1 条生命；若不高于你的力量，你安然越过蛇坑。'),
  place('tinker_forge', '匠人熔炉', 'Tinker Forge', '匠人熔炉将留在这里直到游戏结束。获得 3 金币；但若你的技巧低于 5，失去下一回合。'),
];

// ======================= 冒险牌（10 张，带地牢图标） =======================
const A = 'adventure' as const;
const NB = { needsBoard: 'dungeon' as const };
const ADVENTURE: CardDef[] = [
  c(A, 'burrow_worm', 'enemy', '掘地虫', 'Burrow Worm', 1, `一条狰狞的掘地虫从这一带的地面破土而出。若你落败，除失去 1 条生命外，你还会掉进它的洞穴，落到地牢入口。${REMAIN}`, { enc: 2, sub: 'animal', str: 5, ...NB }),
  c(A, 'dark_denizens', 'event', '黑暗住民', 'Dark Denizens', 2, '在本回合之后的 2 轮内，每当有角色被要求抽取冒险牌，都改为抽取地下城牌。随后黑暗住民退回弃牌堆。', { enc: 1, ...NB }),
  c(A, 'dungeon_door', 'place', '地牢之门', 'Dungeon Door', 2, '地牢之门将留在这里直到游戏结束。在你的下一回合，你可以不进行正常移动，改为移到地牢入口。', { enc: 6, ...NB }),
  c(A, 'rune_gate', 'place', '符文门', 'Rune Gate', 3, RUNE_GATE, { enc: 6, ...NB }),
  c(A, 'trap_door', 'event', '活板门', 'Trap Door', 2, TRAP_DOOR, { enc: 1, ...NB }),
];

// ======================= 宝藏牌（10 张） =======================
function treasure(id: string, name: string, en: string, text: string, opt: Opt = {}): CardDef {
  return c('treasure', id, 'magic', name, en, 1, text, { enc: 5, ...opt });
}
const TREASURES: CardDef[] = [
  treasure('aegis', '神盾', 'Aegis', '若你的攻击点数低于对手，可以使用神盾：掷 1 颗骰，（1–3）你照常输掉这次攻击（4–6）你没有输掉，此次攻击改为平局。', { sub: 'armour' }),
  treasure('bag_of_holding', '次元袋', 'Bag of Holding', '次元袋可以为你额外携带 8 件物品。若你在攻击中落败，胜者不能拿走次元袋或其中的物品；任何角色的特殊能力或法术也都不能拿走它们。若你失去次元袋，其中的物品也一并失去。', { mods: { capacity: 8 } }),
  treasure('book_of_lore', '学识之书', 'Book of Lore', '你的技巧 +1。在你的回合开始时，你可以获得 1 个法术（若技巧允许）。', { mods: { craft: 1 } }),
  treasure('cloak_of_feathers', '羽衣', 'Cloak of Feathers', '每当你花费 1 点命运重掷移动骰，可以补回 1 点命运。你可以不进行正常移动，改为弃掉羽衣，传送到同一区域内任意一格。'),
  treasure('clockwork_owl', '发条猫头鹰', 'Clockwork Owl', '移动时，你可以移动不超过骰子点数的任意格数，而不必走满点数。'),
  treasure('elixir_of_life', '生命药剂', 'Elixir of Life', '每当你失去 1 条生命，可以饮用生命药剂：掷 1 颗骰，（1）药剂流尽，置入弃牌堆（2）失去 1 条生命（3）无事发生（4–5）恢复 1 条生命（6）恢复 2 条生命。'),
  treasure('orb_of_prophecy', '预言宝珠', 'Orb of Prophecy', '每当你抽取冒险牌时，可以比要求多抽 1 张，然后必须弃掉其中一张你不想遭遇的牌。'),
  treasure('talisman_t', '护符', 'Talisman', TALISMAN),
  treasure('totem_staff', '图腾杖', 'Totem Staff', '你可以比技巧允许的数量多持有 1 个法术。在你的回合中，你可以弃掉 1 张战利品，恢复至多 2 条生命；每回合只能这样做一次。'),
  treasure('wand_of_dragonfire', '龙焰魔杖', 'Wand of Dragonfire', '当你即将与角色或生物战斗时，可以使用龙焰魔杖：掷 1 颗骰并加上你的技巧。若总值高于对方角色的力量，他失去 1 条生命；若总值高于对方生物的力量，它被杀死。以此方式杀死的敌人不能作为战利品保留。'),
];

// ======================= 法术牌（12 种 / 20 张） =======================
const S = 'spell' as const;
function spell(id: string, name: string, en: string, copies: number, when: string, text: string): CardDef {
  return c(S, id, 'spell', name, en, copies, `${when}。${text}`, { when });
}
const START = '在你的回合开始、移动之前施放';
const SELF_START = '在你的回合开始时对自己施放';

const SPELLS: CardDef[] = [
  spell('spell_craft', '技巧', 'Craft', 2, SELF_START, '获得 1 点技巧。'),
  spell('spell_strength', '力量', 'Strength', 2, SELF_START, '获得 1 点力量。'),
  spell('divine_intervention', '神助', 'Divine Intervention', 2, '在你于战斗或灵能战斗中落败时施放', '此次攻击改为平局。'),
  spell('finger_of_death', '死亡之指', 'Finger of Death', 1, '对你即将与之战斗的角色或生物施放', '若目标是角色，他失去 2 条生命；若目标是生物，它被杀死。被杀死的敌人可以作为战利品保留。'),
  spell('magic_portal_spell', '魔法传送门', 'Magic Portal', 2, START, '掷 1 颗骰决定传送门通往何处：（1）峭壁（2）村庄（3）城市（4）城堡（5）神殿（6）术士洞穴。你可以移到该格，代替正常移动。'),
  spell('magic_shell', '魔法护壳', 'Magic Shell', 1, '在你的回合开始或结束时对自己施放', '直到你的下一回合开始前，任何法术和魔法物品都对你无效；但在此期间你也不能施放任何法术或使用任何魔法物品。'),
  spell('restoration', '复原', 'Restoration', 2, '按需对任意角色或随从施放', '防止一名角色失去 1 条生命，或防止一名随从被杀死。'),
  spell('spell_call', '夺咒', 'Spell Call', 2, '在任意角色施放法术后立即施放', '该法术不置入弃牌堆，改由你拿走。'),
  spell('summon_storm', '召唤风暴', 'Summon Storm', 1, '在你的回合中随时施放', '选择你所在区域内的一格，弃掉该格上所有动物和怪物类敌人。'),
  spell('temporal_vortex', '时间漩涡', 'Temporal Vortex', 1, START, '你可以连续行动 2 个回合，然后才轮到下一名玩家。若你被要求失去回合，也可以改为施放此法术抵消这次损失，而不产生通常的效果。'),
  spell('twist_of_fate', '命运逆转', 'Twist of Fate', 2, '在你支付命运之后、重掷之前施放', '不重掷，改为由你选择骰子的点数。'),
  spell('weakness', '虚弱', 'Weakness', 2, '随时对角色或生物施放', '直到回合结束，目标的力量 -3。角色的力量不能因此低于他的力量值。'),
];

export const DUNGEON_CARDS: CardDef[] = [...DUNGEON, ...ADVENTURE, ...TREASURES, ...SPELLS];

// ======================= 角色（5） =======================
export const DUNGEON_CHARACTERS: CharacterDef[] = [
  {
    id: 'amazon', pack: 'dungeon', name: '亚马逊', en: 'Amazon',
    str: 3, craft: 3, life: 4, fate: 3, align: 'neutral', start: 'o0', spells: 0,
    abilities: [
      '移动时你可以掷 2 颗骰，选择其中一个点数作为移动步数。',
      '若你在战斗中落败或打成平局，可以无视结果，立即再战一次。第一次战斗中使用或施放的效果、特殊能力、物品和法术在第二次战斗中仍然有效。你必须接受第二次战斗的结果。',
    ],
  },
  {
    id: 'gladiator', pack: 'dungeon', name: '角斗士', en: 'Gladiator',
    str: 4, craft: 2, life: 5, fate: 1, align: 'evil', start: 'o18', spells: 0,
    items: ['p_helmet'],
    abilities: [
      '你开局从购买牌堆获得一顶头盔。',
      '每当你使用盔甲掷骰防止失去生命时，可以将点数 +1。',
      '你获得的随从都会受训与你并肩作战。任何一场战斗中，你可以选择让全部、部分或不让随从参战，每名参战的随从使你在战斗中的力量 +1。',
      '若有角色在战斗中击败你，除通常的奖励外，他还可以杀死一名与你并肩作战的随从。',
    ],
  },
  {
    id: 'gypsy', pack: 'dungeon', name: '吉普赛人', en: 'Gypsy',
    str: 2, craft: 4, life: 4, fate: 4, align: 'good', start: 'o22', spells: 1,
    abilities: [
      '你开局拥有 1 个法术。',
      '每当有事件牌被抽出，你可以运用预知之力，选择不受该事件影响，其他角色照常受影响。',
      '每当其他角色把法术置入弃牌堆，你可以拿走它，加入你自己的法术（若技巧允许）。',
    ],
  },
  {
    id: 'philosopher', pack: 'dungeon', name: '哲学家', en: 'Philosopher',
    str: 2, craft: 4, life: 4, fate: 2, align: 'neutral', start: 'o12', spells: 1,
    abilities: [
      '你开局拥有 1 个法术。',
      '每当你停在有正面朝上冒险牌的格子，可以弃掉其中一张你不想遭遇的牌，再补抽一张替换它，补抽的牌必须遭遇。',
      '每当你抽到不想保留的法术时，可以弃掉它并补抽一张替换，补抽的法术必须保留。',
    ],
  },
  {
    id: 'swashbuckler', pack: 'dungeon', name: '剑客', en: 'Swashbuckler',
    str: 3, craft: 3, life: 4, fate: 2, align: 'good', start: 'o18', spells: 0,
    abilities: [
      '你在自己的回合中赢得战斗时，可以额外行动一个回合；每轮只能这样做一次。',
      '每当你停在田野，可以抽 2 张冒险牌而不是 1 张，但两张都必须遭遇。若你到达时田野上已有 1 张牌，你可以再抽第 2 张，但两张都必须遭遇。',
      '在酒馆掷骰后，你可以将点数 +1。',
    ],
  },
];
