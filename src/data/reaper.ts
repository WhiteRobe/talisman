// 扩展：The Reaper（死神，2008）。来源：docs/research-expansions.md Part B。
//
// 张数核对：
//   冒险牌堆 adventure：86 种 / 90 张（事件 12、敌人 28、陌生人 6、物品 10、魔法物品 15、随从 12、地点 7）
//   法术牌堆 spell：    25 种 / 26 张
//   术士任务 quest：    12 种 / 12 张
// 与基础版同名的冒险牌（盔甲、斧头、两袋金币、护符）使用 '_r' 后缀 id，效果与基础版相同。
// 预购赠卡 Doppelganger、Instructor 不收录。

import type { CardDef, CardSub, CardType, CharacterDef, DeckId } from './types';

type Opt = Partial<Pick<CardDef, 'sub' | 'enc' | 'str' | 'craft' | 'when' | 'mods' | 'either'>>;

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
  return { id, pack: 'reaper', deck, type, name, en, copies, text, ...opt };
}

const A = 'adventure' as const;

function event(id: string, name: string, en: string, text: string): CardDef {
  return c(A, id, 'event', name, en, 1, text, { enc: 1 });
}
function enemy(id: string, name: string, en: string, sub: CardSub, val: number, text: string): CardDef {
  const stat = sub === 'spirit' || sub === 'cultist' ? { craft: val, enc: 3 } : { str: val, enc: 2 };
  return c(A, id, 'enemy', name, en, 1, text, { sub, ...stat });
}
function stranger(id: string, name: string, en: string, text: string): CardDef {
  return c(A, id, 'stranger', name, en, 1, text, { enc: 4 });
}
function place(id: string, name: string, en: string, text: string): CardDef {
  return c(A, id, 'place', name, en, 1, text, { enc: 6 });
}
function object(id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(A, id, 'object', name, en, copies, text, { enc: 5, ...opt });
}
function magic(id: string, name: string, en: string, text: string, opt: Opt = {}): CardDef {
  return c(A, id, 'magic', name, en, 1, text, { enc: 5, ...opt });
}
function follower(id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(A, id, 'follower', name, en, copies, text, { enc: 5, ...opt });
}

const REMAIN = '它会留在这里，直到被杀死。';
const WISH6 = '获得 1 点力量、1 点技巧、1 条生命、1 金币、1 个法术或 1 点命运（任选其一），或者在下一次移动时传送到本区域内任意其他格';
const ELIXIR = (what: string) =>
  `你可以随时喝下此药剂。喝下时掷 1 颗骰：（1）有毒，失去 1 条生命（2–5）获得 1 点${what}（6）获得 2 点${what}。随后空瓶置入弃牌堆。`;
const SUMMON = (beast: string, stat: string, val: number) =>
  `${beast}以${stat} ${val} 代替你作战。若${beast}获胜，生物被杀死，或对方角色须失去 1 条生命；若${beast}落败，你的回合立即结束。被杀死的敌人可以作为战利品保留。`;

// ======================= 冒险牌（86 种 / 90 张） =======================
const ADVENTURE: CardDef[] = [
  // ---- 事件（12） ----
  event('astral_conjunction', '星象合', 'Astral Conjunction', '群星连珠，魔力在大地上奔涌。从你开始，每名角色都可以获得 1 个法术（若技巧允许）。随后星象合置入弃牌堆。'),
  event('the_boatman', '船夫', 'The Boatman', '船夫提出：若你支付 1 金币，他将在你的下一回合载你渡过风暴河，效果与木筏完全相同。随后船夫漂然离去，置入弃牌堆。'),
  event('closed_shop', '歇业', 'Closed Shop', '生意惨淡。版图上所有正面朝上的地点都关门歇业，置入弃牌堆。'),
  event('curfew', '宵禁', 'Curfew', '军队在全境实施宵禁。版图上所有正面朝上的陌生人都离开，置入弃牌堆。'),
  event('earthquake', '地震', 'Earthquake', '地震撼动大地。为本区域内每张正面朝上的冒险牌各掷 1 颗骰：掷出 1、2 或 3，该冒险牌坠入弃牌堆。随后地震平息，置入弃牌堆。'),
  event('fools_gold', '愚人金', "Fool's Gold", '你所有的金币都是愚人金，一文不值。立即弃掉你的全部金币，连同此牌一起。'),
  event('the_gathering', '聚灵', 'The Gathering', '本区域内所有正面朝上的灵体都被移到此格。随后聚灵消散，置入弃牌堆。'),
  event('horse_thief', '偷马贼', 'Horse Thief', '一个偷马贼在各地游荡。若你拥有马车、骡子、坐骑或战马，须将它们连同此牌一起弃掉。多出的物品（由你选择）须留在你所在的格子上。'),
  event('patrol', '巡逻队', 'Patrol', '一队士兵正在这一带维持治安。他们立即把你押回你的起始格，然后开拔离去，置入弃牌堆。'),
  event('prophesy', '预言', 'Prophesy', '接下来 2 轮内（包括本轮），任何角色遭遇指示抽取 1 张或多张冒险牌的格子时，都须比要求多抽 1 张。2 轮之后，预言应验，置入弃牌堆。'),
  event('werewolf', '狼人', 'Werewolf', '你的一名随从是狼人。为每名随从各掷 1 颗骰，点数最高者就是那头野兽（平点重掷）。它立即以力量 3 攻击你。无论你是否击败狼人，你的这名随从都要连同此牌一起弃掉。'),
  event('whirlwind', '旋风', 'Whirlwind', '此格刮起一阵旋风。为你携带的每件物品各掷 1 颗骰：（1–3）该物品被吹到顺时针方向再掷 1 颗骰所得格数的格子上（4–6）你抓住了该物品。随后旋风呼啸而去，置入弃牌堆。'),

  // ---- 敌人：动物（5） ----
  enemy('giant_spider', '巨型蜘蛛', 'Giant Spider', 'animal', 5, `一只恐怖的巨型蜘蛛正在这一带横行。${REMAIN}`),
  enemy('mammoth', '猛犸', 'Mammoth', 'animal', 5, `一头巨大的猛犸正在守卫它的领地。${REMAIN}`),
  enemy('pack_of_wolves', '狼群', 'Pack of Wolves', 'animal', 2, '为狼群的攻击多掷 1 颗骰，取较高的点数。它们会留在这里，直到被杀死。'),
  enemy('raging_bull', '狂牛', 'Raging Bull', 'animal', 3, `一头发狂的公牛在这一带横冲直撞。${REMAIN}`),
  enemy('sabertooth_tiger', '剑齿虎', 'Sabertooth Tiger', 'animal', 4, `一头强大的猛兽在这一带狩猎。${REMAIN}`),
  // ---- 敌人：龙（1） ----
  enemy('miser_dragon', '守财龙', 'Miser Dragon', 'dragon', 8, `你闯进守财龙的巢穴，惊醒了这头巨兽！若你杀死它，就能洗劫它的宝藏：掷 1 颗骰，获得等量的金币。${REMAIN}`),
  // ---- 敌人：怪物（11） ----
  enemy('cave_troll', '洞穴巨魔', 'Cave Troll', 'monster', 6, `一头可怕的洞穴巨魔正在这一带肆虐。若你击败洞穴巨魔，掷 1 颗骰：掷出 1 或 2，这个丑恶的东西再生了，此次攻击视为平局。${REMAIN}`),
  c(A, 'cerberus', 'enemy', '刻耳柏洛斯', 'Cerberus', 1, '将刻耳柏洛斯放在威能之门上。只要刻耳柏洛斯在威能之门上，玩家就不能进入危难平原。刻耳柏洛斯不能被回避。你须选择用力量还是技巧攻击刻耳柏洛斯。', { enc: 1, sub: 'monster', str: 7, craft: 7, either: true }),
  enemy('chimera', '奇美拉', 'Chimera', 'monster', 3, `一头可怕的奇美拉正在这一带劫掠。${REMAIN}`),
  enemy('ekor', '埃科尔', 'Ekor', 'monster', 2, '这只胆小的生物见到比它强的人就会逃跑。若你的力量高于 2，埃科尔不会与你战斗，而是顺时针逃走 1 格；否则它会留在这里，直到被杀死。'),
  enemy('gargoyle', '石像鬼', 'Gargoyle', 'monster', 5, `一只石像鬼正在捕食这一带的所有人。${REMAIN}`),
  enemy('goblin_trapsmith', '哥布林陷阱匠', 'Goblin Trapsmith', 'monster', 1, `哥布林陷阱匠用网罗缠住猎物。你的攻击须多掷 1 颗骰，取较低的点数。${REMAIN}`),
  enemy('hippogriff', '骏鹰', 'Hippogriff', 'monster', 2, `一只饥饿的骏鹰正在这一带觅食。${REMAIN}`),
  enemy('hydra', '九头蛇', 'Hydra', 'monster', 4, `一条贪婪的九头蛇正在吞噬这一带的一切。若你击败九头蛇，掷 1 颗骰：掷出 1 或 2，它再生了，此次攻击视为平局。${REMAIN}`),
  c(A, 'lord_of_the_pit', 'enemy', '深渊领主', 'Lord of the Pit', 1, '深坑魔族的统治者从内域现身，占据了这一带。若你杀死深渊领主，可以传送到危难平原。你须选择用力量还是技巧攻击深渊领主。', { enc: 1, sub: 'monster', str: 8, craft: 8, either: true }),
  enemy('stone_golem', '石魔像', 'Stone Golem', 'monster', 6, `战斗中你不能使用任何武器，魔法物品除外。${REMAIN}`),
  enemy('trapper', '捕猎者', 'Trapper', 'monster', 2, '掷 2 颗骰：若点数不高于你的技巧，你可以回避捕猎者；若高于你的技巧，你必须与他战斗，且不能为你的攻击掷骰。他会留在这里，直到被杀死。'),
  // ---- 敌人：邪教徒（1） ----
  enemy('storm_caller', '唤雷者', 'Storm Caller', 'cultist', 2, '若你持有任何盔甲，与唤雷者战斗前须失去 1 条生命。他会留在这里，直到被杀死。'),
  // ---- 敌人：灵体（10） ----
  enemy('banshee', '报丧女妖', 'Banshee', 'spirit', 3, `一个报丧女妖正在这一带游荡。${REMAIN}`),
  enemy('black_unicorn', '黑独角兽', 'Black Unicorn', 'spirit', 7, `若你在灵能战斗中击败黑独角兽，可以把它作为随从而非战利品保留。黑独角兽作为你的随从时，你的力量 +1，技巧 +1。${REMAIN}`),
  enemy('crone', '老巫婆', 'Crone', 'spirit', 1, '一个邪恶的老巫婆蛊惑着这一带。若你在灵能战斗中落败，不失去 1 条生命，而是变成一只黏糊糊的小蟾蜍 1 回合。她会留在这里，直到被杀死。'),
  enemy('crypt_keeper', '守墓人', 'Crypt Keeper', 'spirit', 5, `若你杀死守墓人，可以搜寻他的墓穴：抽取冒险牌堆顶的 5 张牌，从中拿走 1 件你选择的物品，弃掉其余的牌。${REMAIN}`),
  enemy('haunt', '缠魂', 'Haunt', 'spirit', 2, '若你没有击败缠魂，必须收它为随从。缠魂作为你的随从时，你的攻击点数 -1（最低为 1）。拜访礼拜堂或墓地时弃掉缠魂。'),
  enemy('lesser_demon', '次级恶魔', 'Lesser Demon', 'spirit', 7, `一名邪恶的爪牙被派来在这一带潜行。${REMAIN}`),
  enemy('mummy', '木乃伊', 'Mummy', 'spirit', 2, `一具腐烂的木乃伊在这一带游荡，寻找自己的墓穴。若你落败并失去 1 条生命，伤口会感染，你须额外失去 1 条生命。${REMAIN}`),
  c(A, 'nightmare', 'enemy', '梦魇', 'Nightmare', 1, `梦魇的技巧总值始终与对手相同（包括所有加成）。若你杀死它，获得 1 点技巧，但须将它弃掉，不能作为战利品保留。${REMAIN}`, { enc: 3, sub: 'spirit', craft: 0 }),
  enemy('succubus', '魅魔', 'Succubus', 'spirit', 3, `若魅魔在灵能战斗中击败你，你除了失去 1 条生命，还须失去 1 点技巧（若可能）。然后在此牌上放 1 个技巧标记，此牌上每有 1 个标记，魅魔的技巧 +1。${REMAIN}`),
  enemy('wight', '尸妖', 'Wight', 'spirit', 4, `你闯入一座古老的坟冢，惊扰了这个生物的长眠。${REMAIN}`),

  // ---- 陌生人（6） ----
  stranger('demigod', '半神', 'Demigod', '半神赐予你一个你选择的法术（若技巧允许）：翻看法术牌堆，从中拿走一张你选择的牌，然后将法术牌堆与法术弃牌堆混合洗匀。随后半神消失，置入弃牌堆。'),
  stranger('dryad', '树精', 'Dryad', '树精想诱你穿过一道魔法之门。掷 2 颗骰：若点数不高于你的技巧，弃掉树精并获得 1 点技巧；若高于你的技巧，你被传送到森林。'),
  stranger('leper', '麻风病人', 'Leper', '停在麻风病人所在格，或身处麻风病人被移入的格子的角色，须掷 1 颗骰：掷出 1 或 2，须失去 1 名随从或 1 条生命。随后麻风病人蹒跚前行：掷 1 颗骰，将他顺时针移动相应格数。'),
  stranger('magician', '魔术师', 'Magician', '你可以将你的任意点力量（来自物品或随从的除外）转换为技巧，或反之。无论你是否借助他的力量，魔术师随后都在一阵烟雾中消失，置入弃牌堆。'),
  stranger('outlaw', '侠盗', 'Outlaw', '这名侠盗劫富济贫。若你有金币，他拿走 1 金币；若你没有金币，他给你 1 金币。随后他逃之夭夭，置入弃牌堆。'),
  stranger('pathfinder', '探路者', 'Pathfinder', '探路者将留在这里直到游戏结束。在你的下一回合，你可以不进行正常移动，改为传送到本区域内任意其他格。'),

  // ---- 物品（8 种 / 10 张） ----
  object('armour_r', '盔甲', 'Armour', 1, '若你在战斗中落败并刚刚失去 1 条生命，掷 1 颗骰：掷出 4、5 或 6，盔甲保护了你，你不失去这条生命，但仍然输掉这场战斗。', { sub: 'armour' }),
  object('axe_r', '斧头', 'Axe', 1, '战斗中你的力量 +1。你在树林或森林中时可以造一只木筏。', { sub: 'weapon', mods: { battle: 1 } }),
  object('casket', '宝匣', 'Casket', 1, '你可以掷 1 颗骰看看宝匣里有什么：（1–2）毒针，失去 1 条生命（3）毒气陷阱，失去下一回合（4）获得 2 金币（5）获得 1 个法术（6）获得 1 张护符。随后宝匣碎裂，置入弃牌堆。'),
  object('concealed_pouch', '暗袋', 'Concealed Pouch', 1, '你可以将 1 件物品放在此牌上。暗袋和其中的物品都不计入你的携带上限。若你在攻击中落败，胜者不能拿走暗袋或其中的物品；任何角色的特殊能力或法术也都不能拿走它们。'),
  object('golden_statue', '金像', 'Golden Statue', 1, '你发现了一件珍贵的遗物！金像可以在城市弃掉换取 2 金币，或在城堡弃掉换取 4 金币。若你在攻击中输给另一名角色，他必须拿走金像，而不是获得通常的奖励。'),
  object('map', '地图', 'Map', 1, '在矿坑中掷骰后，将点数 -2。'),
  object('shovel', '铲子', 'Shovel', 1, '在地穴中掷骰后，将点数 -2。'),
  object('two_bags_of_gold_r', '两袋金币', 'Two Bags of Gold', 3, '立即兑换为 2 金币，然后将此牌置入弃牌堆。'),

  // ---- 魔法物品（15） ----
  magic('bane_sword', '灭灵剑', 'Bane Sword', '与灵体进行灵能战斗时，你的技巧 +2。', { sub: 'weapon', mods: { vsSpirit: 2 } }),
  magic('druid_staff', '德鲁伊法杖', 'Druid Staff', '你可以随意改变阵营，但同一时间只能属于一个阵营。'),
  magic('elixir_of_destiny', '命运药剂', 'Elixir of Destiny', ELIXIR('命运')),
  magic('elixir_of_might', '力量药剂', 'Elixir of Might', ELIXIR('力量')),
  magic('elixir_of_wisdom', '智慧药剂', 'Elixir of Wisdom', ELIXIR('技巧')),
  magic('fate_stealer', '窃命刃', 'Fate Stealer', '战斗中你的力量 +1。当你在战斗中用窃命刃杀死敌人，或击败另一名角色并使其失去 1 条生命时，你获得 1 点命运。', { sub: 'weapon', mods: { battle: 1 } }),
  magic('flying_carpet', '飞毯', 'Flying Carpet', '若你的移动骰掷出 6，可以不进行正常移动，改为传送到本区域内任意其他格。'),
  magic('hearth_rune', '归乡符文', 'Hearth Rune', '你可以不进行正常移动，改为传送到你的起始格。之后须将归乡符文丢在你出发的那一格上。'),
  magic('orb_of_destiny', '命运宝珠', 'Orb of Destiny', '当你花费 1 点命运重掷骰子时，可以掷 2 颗骰并选择采用哪个点数。若掷出对子，立即弃掉你的全部命运和此牌。'),
  magic('psychic_crystal', '灵能水晶', 'Psychic Crystal', '灵能战斗中你的技巧 +1。', { mods: { psychic: 1 } }),
  magic('rod_of_ruin', '毁灭之杖', 'Rod of Ruin', '这件强大的神器能令任意一名你选择的角色失去 2 点力量或 2 点技巧，或各失去 1 点（均不能低于其力量值或技巧值）。随后弃掉毁灭之杖。'),
  magic('runeskull_wand', '符骨魔杖', 'Runeskull Wand', '善良角色不能持有符骨魔杖。战斗中你的力量 +1，灵能战斗中你的技巧 +2。', { sub: 'weapon', mods: { battle: 1, psychic: 2, forbid: 'good' } }),
  magic('staff_of_mastery', '支配之杖', 'Staff of Mastery', '善良角色不能持有支配之杖。你可以奴役一个你遭遇的敌人而不攻击它。该敌人在一场战斗中（由你选择时机）把它的力量加到你的力量上，随后支配之杖与该敌人一同化为尘土，置入弃牌堆。', { mods: { forbid: 'good' } }),
  magic('sword_of_light', '光明之剑', 'Sword of Light', '邪恶角色不能持有光明之剑。战斗中你的力量 +2，灵能战斗中你的技巧 +1。', { sub: 'weapon', mods: { battle: 2, psychic: 1, forbid: 'evil' } }),
  magic('talisman_r', '护符', 'Talisman', '只有持有传说中的护符，你才能进入烈焰谷。'),

  // ---- 随从（10 种 / 12 张；弄臣遭遇编号为 1） ----
  follower('colossus', '巨像', 'Colossus', 1, '战斗中你的力量 +2。在你的回合开始时，你可以把你所在格上的任意地点牌碾碎，置入弃牌堆。', { mods: { battle: 2 } }),
  follower('familiar', '魔宠', 'Familiar', 1, '若你失去 1 条生命，魔宠就会成为你的随从。你的技巧 +2。每当你抽到不想保留的法术时，可以弃掉它并补抽一张替换，补抽的法术必须保留。', { mods: { craft: 2 } }),
  follower('fiend_slayer', '屠魔者', 'Fiend Slayer', 1, '当你遭遇指示抽取 1 张或多张冒险牌的格子时，须比要求多抽 1 张。若你在战斗或灵能战斗中落败，屠魔者离你而去，置入弃牌堆。'),
  follower('genie', '灯神', 'Genie', 1, '灯神拥有 3 个法术（从法术牌堆抽取，查看后放在此牌上）。灯神会在你希望的任何时候施放这些法术（视为由你施放）。最后一个法术施放后，灯神消失，置入弃牌堆。'),
  follower('homunculus', '人造侏儒', 'Homunculus', 1, '善良角色不能拥有人造侏儒。你的力量 +1，技巧 +1。', { mods: { str: 1, craft: 1, forbid: 'good' } }),
  follower('horse_and_cart', '马车', 'Horse and Cart', 2, '马车可以为你额外携带 8 件物品。若你失去马车，须将多出的物品（由你选择）留在你所在的格子上。', { mods: { capacity: 8 } }),
  follower('jester', '弄臣', 'Jester', 1, '你必须收弄臣为随从。你的攻击点数 -1（最低为 1）。拜访城堡或酒馆时，你可以弃掉弄臣。若你在攻击中战胜另一名角色，可以强迫他收下弄臣，代替你通常的奖励。', { enc: 1 }),
  follower('riding_horse', '坐骑', 'Riding Horse', 2, '你可以掷 2 颗骰，以两者之和作为移动步数。'),
  follower('st_josephine', '圣约瑟芬', 'St. Josephine', 1, '你可以随时将生命恢复至你的生命值。随后圣约瑟芬升天而去，置入弃牌堆。'),
  follower('warhorse', '战马', 'Warhorse', 1, '战斗中你可以把技巧值加到力量上。若你在任何战斗或灵能战斗中失去生命，须弃掉战马。'),

  // ---- 地点（7） ----
  place('academy', '学院', 'Academy', '学院将留在这里直到游戏结束。你可以向武术大师或哲人付费求学：每支付 3 金币，你须失去 1 回合，但获得 1 点力量或 1 点技巧。'),
  place('arena', '竞技场', 'Arena', '你可以召唤本区域内的 1 名角色前来决斗：将该角色放到此格，如同遭遇他一般攻击他（战斗，或在你被允许时进行灵能战斗）。竞技场使用一次后坍塌，置入弃牌堆。'),
  place('carnival', '嘉年华', 'Carnival', '掷 1 颗骰，结果与酒馆相同，但船夫一项改为让你如同使用木筏一样渡过风暴河。随后嘉年华继续巡游：掷 1 颗骰，将嘉年华顺时针移动相应格数。'),
  place('idol', '神像', 'Idol', '神像将留在这里直到游戏结束。掷 2 颗骰在此祈祷，结果与神殿相同。'),
  place('pool_of_fortune', '幸运之池', 'Pool of Fortune', '翻开时在此放置共 4 点命运。每次来访你可以在池中沐浴一次，从池中取 1 点命运。4 点全部被取走后，幸运之池干涸，置入弃牌堆。'),
  place('tomb', '古墓', 'Tomb', '古墓将留在这里直到游戏结束。掷 1 颗骰：（1）遭到技巧 10 的恶魔攻击（2）遭到技巧 4 的尸妖攻击（3）遭到技巧 2 的暗影攻击（4）古墓空无一物（5）获得 3 金币（6）获得 1 张护符。'),
  place('wheel_of_fate', '命运之轮', 'Wheel of Fate', '命运之轮将留在这里直到游戏结束。掷 1 颗骰转动命运之轮：（1）失去全部命运（2–3）失去 1 点命运（4–5）获得 1 点命运（6）将命运补满至你的命运值。'),
];

// ======================= 法术牌（25 种 / 26 张） =======================
const S = 'spell' as const;
function spell(id: string, name: string, en: string, copies: number, when: string, text: string): CardDef {
  return c(S, id, 'spell', name, en, copies, `${when}。${text}`, { when });
}
const START = '在你的回合开始、移动之前施放';
const ANY = '按需施放';
const START_OR_MOVED = '在你的回合开始时，或刚完成移动时施放';
const BATTLE = '在你即将进行战斗时施放';
const ON_OTHER = '在任意角色的回合开始时对其施放';
const SELF_ANY = '随时对自己施放';

const SPELLS: CardDef[] = [
  spell('alteration', '改易', 'Alteration', 1, '在你刚抽取冒险牌时施放', '弃掉你刚抽到的任意一张冒险牌，并补抽一张替换，补抽的牌必须遭遇。'),
  spell('barrier', '屏障', 'Barrier', 1, START_OR_MOVED, '将此牌放在你所在区域内任意一个没有其他角色的格子上（不能在内域）。直到你的下一回合开始前，任何角色都不能移入或穿过该格。'),
  spell('bladesharp', '利刃术', 'Bladesharp', 1, '在你即将进行战斗时，对你的一件武器施放', '直到战斗结束，该武器使你的力量额外 +2。'),
  spell('blessed', '祝福', 'Blessed', 1, SELF_ANY, '将你的命运补满至你的命运值。'),
  spell('cloak_of_shadows', '暗影斗篷', 'Cloak of Shadows', 1, ANY, '直到你的下一回合开始前，你可以回避任何生物或角色。'),
  spell('displacement', '挪移', 'Displacement', 2, START_OR_MOVED, '将版图上任意一张正面朝上的冒险牌移到同一区域内任意一个没有角色的格子上。'),
  spell('dominate', '支配', 'Dominate', 1, '在你即将与敌人战斗时施放', '你可以奴役一个你即将遭遇的敌人而不攻击它。被奴役的敌人成为你的随从，在你的下一场战斗中把它的力量加到你的力量上，之后它退入弃牌堆。'),
  spell('enchant_blade', '附魔兵刃', 'Enchant Blade', 1, '在你的回合开始时施放', '将此牌放在你的一件武器上。该武器从此视为魔法物品，并在战斗中使你的力量额外 +1。'),
  spell('enrich', '致富', 'Enrich', 1, SELF_ANY, '掷 1 颗骰，获得等量的金币。'),
  spell('fireball', '火球', 'Fireball', 1, BATTLE, '掷 1 颗骰并加上你的技巧。若总值高于对方生物的力量，它被杀死；若总值高于对方角色的力量，他须失去 1 条生命。否则火球无效。'),
  spell('gust_of_wind', '狂风', 'Gust of Wind', 1, ON_OTHER, '该角色须为他的每件物品各掷 1 颗骰：掷出 1 或 2，该物品被顺时针吹出 6 格。'),
  spell('misdirection', '误导', 'Misdirection', 1, '在其他角色的回合开始时对其施放', '该角色照常移动，但移动方向由你决定。'),
  spell('reflection', '反射', 'Reflection', 1, ANY, '将刚刚施放的任何法术反弹给施法者（原目标不受影响，改由施法者承受其效果）。'),
  spell('resurrection', '复生', 'Resurrection', 1, '在有角色于攻击中杀死敌人后施放', '此次攻击视为平局，该敌人留在原格。'),
  spell('shatter', '粉碎', 'Shatter', 1, ON_OTHER, '选择该角色的一件物品并将其弃掉。'),
  spell('sleep', '沉睡', 'Sleep', 1, ON_OTHER, '该角色须立即结束他的回合。'),
  spell('slow_motion', '迟缓', 'Slow Motion', 1, ON_OTHER, '在他接下来的 2 个回合内（包括施放此法术的回合），他每回合只能移动 1 格。'),
  spell('speed', '疾速', 'Speed', 1, '在你掷出移动骰后对自己施放', '再掷 1 颗骰，两者之和作为你的移动步数。'),
  spell('summon_bear', '召唤熊', 'Summon Bear', 1, BATTLE, SUMMON('熊', '力量', 3)),
  spell('summon_phoenix', '召唤凤凰', 'Summon Phoenix', 1, BATTLE, SUMMON('凤凰', '力量', 5)),
  spell('summon_serpent', '召唤巨蛇', 'Summon Serpent', 1, BATTLE, SUMMON('巨蛇', '力量', 4)),
  spell('summon_stormcrow', '召唤风暴鸦', 'Summon Stormcrow', 1, '在你即将进行灵能战斗时施放', SUMMON('风暴鸦', '技巧', 3)),
  spell('transference', '换位', 'Transference', 1, '代替正常移动，对自己施放', '与你所在区域内任意一名其他角色交换位置。'),
  spell('transmute', '化木', 'Transmute', 1, ON_OTHER, '该角色的所有武器和盔甲（魔法物品除外）都变成木头，须弃掉。'),
  spell('water_walking', '水上行走', 'Water Walking', 1, START, '你可以如同使用木筏一样渡过风暴河。'),
];

// ======================= 术士任务（12 张） =======================
function quest(id: string, name: string, en: string, flavor: string, req: string): CardDef {
  return c('quest', id, 'event', name, en, 1, `${flavor}任务：${req}`);
}

const QUESTS: CardDef[] = [
  quest('q_life', '夺取另一名角色的 1 条生命', 'Take One Life From Another Character', '“去找那个身上带着护符印记的人……”', '在攻击中击败另一名角色，并令其失去 1 条生命。'),
  quest('q_enemy', '杀死 1 个敌人', 'Kill One Enemy', '“……你自称英雄，那就证明给我看。”', '接受任务后杀死 1 个敌人。'),
  quest('q_follower', '交出 1 名随从', 'Deliver (Discard) One Follower', '“……必须以鲜血付出代价。”', '弃掉 1 名随从。'),
  quest('q_gold3', '交出 3 金币', 'Deliver (Discard) Three Gold', '“……你必须献上珍贵的黄金。”', '弃掉 3 金币。'),
  quest('q_gold2', '交出 2 金币', 'Deliver (Discard) Two Gold', '“……区区一点黄金……”', '弃掉 2 金币。'),
  quest('q_magic', '交出 1 件魔法物品', 'Deliver (Discard) One Magic Object', '“……有些材料必须由你为我提供。”', '弃掉 1 件魔法物品。'),
  quest('q_spell', '交出 1 个法术', 'Deliver (Discard) One Spell', '“……与我分享你的学识……”', '弃掉 1 个法术。'),
  quest('q_fate', '交出 1 点命运', 'Deliver (Discard) One Fate', '“……你必须献上你灵魂的一部分……”', '弃掉 1 点命运。'),
  quest('q_trophy_str', '交出 5 点力量战利品', 'Deliver (Discard) Five Points of Strength Trophies', '“……让鲜血浸透你的全身……”', '弃掉力量合计至少 5 点的战利品。'),
  quest('q_trophy_craft', '交出 5 点技巧战利品', 'Deliver (Discard) Five Points of Craft Trophies', '“……走遍大地，搜寻那些神秘之物……”', '弃掉技巧合计至少 5 点的战利品。'),
  quest('q_city', '前往城市', 'Travel to the City', '“拿上这个匣子……”', '停在城市（无须遭遇该格）。'),
  quest('q_glade', '前往诅咒林地', 'Travel to the Cursed Glade', '“拿上这块蜡……”', '停在诅咒林地。'),
];

export const REAPER_CARDS: CardDef[] = [...ADVENTURE, ...SPELLS, ...QUESTS];

// ======================= 角色（4） =======================
export const REAPER_CHARACTERS: CharacterDef[] = [
  {
    id: 'dark_cultist', pack: 'reaper', name: '黑暗教徒', en: 'Dark Cultist',
    str: 3, craft: 3, life: 4, fate: 1, align: 'evil', start: 'o2', spells: 0,
    abilities: [
      '你攻击其他角色时，可以选择进行灵能战斗；被其他角色攻击时不能这样做。',
      '每当你杀死敌人，或击败另一名角色并令其失去 1 条生命时，掷 1 颗骰获得黑暗力量的馈赠（若击败的是善良角色，可将点数 +1）：（1）获得 1 点命运（2）获得 1 金币（3）获得 1 条生命（4）获得 1 点力量（5）获得 1 点技巧（6 及以上）获得 1 个法术。',
      '你始终是邪恶阵营，无视任何改变你阵营的效果。',
    ],
  },
  {
    id: 'knight', pack: 'reaper', name: '骑士', en: 'Knight',
    str: 4, craft: 3, life: 4, fate: 1, align: 'good', start: 'o6', spells: 0,
    items: ['p_sword', 'p_armour'],
    abilities: [
      '你开局从购买牌堆获得一把剑和一副盔甲。',
      '祈祷掷骰后，你可以将点数至多 +2。',
      '你始终是善良阵营，无视任何改变你阵营的效果。',
      '遭遇其他善良角色时你不能攻击他们，但在谕令王冠上除外，在那里你必须照常攻击。',
    ],
  },
  {
    id: 'merchant', pack: 'reaper', name: '商人', en: 'Merchant',
    str: 2, craft: 4, life: 4, fate: 4, align: 'neutral', start: 'o12', spells: 0, gold: 5,
    abilities: [
      '你开局拥有 5 金币。',
      '你可以支付（弃掉）1 金币，回避龙类和怪物类敌人。',
      '你可以与你停留格上的角色交易：用你的任意一件物品换取他的一件物品（包括魔法物品）。',
    ],
  },
  {
    id: 'sage', pack: 'reaper', name: '贤者', en: 'Sage',
    str: 2, craft: 4, life: 4, fate: 3, align: 'neutral', start: 'o0', spells: 1,
    abilities: [
      '你开局拥有 1 个法术。',
      '若你在回合开始时没有任何法术，可以获得 1 个法术。',
      '你始终知道冒险牌堆和法术牌堆顶的牌是什么，可以随时查看。',
      '掷移动骰时，你可以无视第一次的结果重掷一次，但必须接受第二次的结果。',
    ],
  },
];

// ======================= 死神（可选规则） =======================
/** 死神表：被死神选中的角色掷 1 颗骰，按点数查表（下标 1..6，下标 0 留空） */
export const GRIM_REAPER_TABLE: string[] = [
  '',
  '“时辰到了。”失去全部生命，你被杀死了。',
  '“我是为那个来的。”随机决定你的一名随从，将其弃掉。若你没有随从，改为失去 1 条生命。',
  '“与我掷一局吧！”为你自己掷 2 颗骰，再为死神掷 2 颗骰。若死神的点数更高，你失去 1 条生命；否则无事发生。',
  '“来盘棋吗？”失去下一回合。',
  '“搞错人了！”死神传送到你选择的一名角色那里，该角色须立即掷 1 颗骰查此表。',
  `“我对你另有安排。”你可以${WISH6}。`,
];

export const REAPER_RULES_TEXT =
  '死神（可选规则）：开局把死神放在威能之门。死神不是角色，不受任何法术、冒险牌或特殊能力影响。' +
  '每当有玩家的移动骰掷出 1，他照常完成自己的回合后，再掷 1 颗骰，按普通移动规则移动死神（方向由他决定）。' +
  '死神可以在哨兵处或神殿与酒馆之间渡过风暴河，只花 1 点移动力；死神不穿过威能之门，不进入内域。' +
  '若下一位玩家已开始回合，就不能再补移死神。死神移动结束时若停在有角色的格子，由移动死神的玩家从中选一名角色，' +
  '被选中者掷 1 颗骰查死神表。角色自己走到死神所在格不会遭遇死神。';
