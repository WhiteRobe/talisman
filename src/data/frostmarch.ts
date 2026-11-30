// 扩展：The Frostmarch（冰霜之地，2009）。来源：docs/research-expansions.md Part D。
//
// 张数核对（与 R4 规则书组件表一致）：
//   冒险牌堆 adventure：68 种 / 84 张（事件 7、敌人 28、陌生人 8、物品 19、魔法物品 9、随从 5、地点 8）
//   法术牌堆 spell：    14 种 / 20 张
//   术士任务 quest：    24 种 / 24 张（id 前缀 q_fm_）
//   替代结局 ending：    3 张（id 前缀 end_；DeckId 里还没有 'ending'，先强转）
// 与基础版 / 收割者同名的冒险牌（一袋金币、两袋金币、狼群）使用 '_f' 后缀 id，效果与原版相同。
// 卡面文字取自 Talisman Island 的 5 版 “Frostmarch Classic” 移植，按 R4 习惯译回（defeat → 杀死，skip → 失去回合）。
// 5 版的 Grave Knight 即 R4 版图上的黑骑士；Ice Elemental 在 5 版是 Elemental 子类型，这里按灵体处理（⚠ 见文档）。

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
  return { id, pack: 'frostmarch', deck, type, name, en, copies, text, ...opt };
}

const A = 'adventure' as const;

function event(id: string, name: string, en: string, text: string): CardDef {
  return c(A, id, 'event', name, en, 1, text, { enc: 1 });
}
function enemy(id: string, name: string, en: string, sub: CardSub, copies: number, val: number, text: string): CardDef {
  const stat = sub === 'spirit' || sub === 'cultist' ? { craft: val, enc: 3 } : { str: val, enc: 2 };
  return c(A, id, 'enemy', name, en, copies, text, { sub, ...stat });
}
function stranger(id: string, name: string, en: string, copies: number, text: string): CardDef {
  return c(A, id, 'stranger', name, en, copies, text, { enc: 4 });
}
function place(id: string, name: string, en: string, copies: number, text: string): CardDef {
  return c(A, id, 'place', name, en, copies, text, { enc: 6 });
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
const HE_REMAINS = '他会留在这里，直到被杀死。';
const SKIP = '若你落败，除失去 1 条生命外，还须失去下一回合。';
const FULL_SPELLS = '按当前技巧将法术补满至上限';
const PSY_ARMOUR = (n: string, pts: string) =>
  `若你在灵能战斗中落败并刚刚失去 1 条生命，掷 1 颗骰：掷出 ${pts}，${n}保护了你，你不失去这条生命，但仍然输掉这场灵能战斗。`;

// ======================= 冒险牌（68 种 / 84 张） =======================
const ADVENTURE: CardDef[] = [
  // ---- 事件（7） ----
  event('divine_protection', '神佑', 'Divine Protection', '接下来 2 轮内（包括本回合），角色在战斗或灵能战斗中被生物击败时都不失去生命。'),
  event('fate_bound', '命运既定', 'Fate Bound', '诺伦三女神已定下每名角色的命运。所有角色，无论身处哪个区域，都须弃掉自己的全部命运。随后弃掉此牌。'),
  event('howl_of_the_wendigo', '温迪戈之嚎', 'Howl of the Wendigo', '所有角色，无论身处哪个区域，停在其他角色所在格时都必须攻击他。若击败对方，必须选择夺取 1 条生命作为奖励。一旦有人这样做，嚎叫的回声便消散，置入弃牌堆。'),
  event('planeswalker', '旅界者', 'Planeswalker', '旅界者提出将你传送到外域或中域的任意一格。无论你是否接受，掷 1 颗骰决定旅界者传送去哪里：（1）弃牌堆（2）威能之门（3）深渊（4）森林（5）峭壁（6）村庄。'),
  event('ragnarok', '诸神黄昏', 'Ragnarok', '众神的终末命运已经降临！弃掉所有区域中所有正面朝上的敌人、地点和陌生人。'),
  event('snowdrifts', '雪堆', 'Snowdrifts', '本区域内所有角色都须掷 1 颗骰：若点数高于你的技巧，失去 1 条生命并失去下一回合。随后雪堆融化，置入弃牌堆。'),
  event('ymirs_glow', '尤弥尔之光', "Ymir's Glow", `从你开始，每名角色都可以${FULL_SPELLS}。随后尤弥尔之光黯淡下去，置入弃牌堆。`),

  // ---- 敌人：动物（4） ----
  enemy('ice_bear', '冰熊', 'Ice Bear', 'animal', 1, 2, `一头贪婪的冰熊在这一带横冲直撞。${REMAIN}`),
  enemy('icecap_elk', '冰原麋鹿', 'Icecap Elk', 'animal', 1, 1, `一头威严的冰原麋鹿正在这一带吃草。${REMAIN}`),
  enemy('pack_of_wolves_f', '狼群', 'Pack of Wolves', 'animal', 1, 2, '为狼群的攻击多掷 1 颗骰，取较高的点数。它们会留在这里，直到被杀死。'),
  enemy('winter_wolf', '冬狼', 'Winter Wolf', 'animal', 1, 1, `一头孤狼正在这一带狩猎。${REMAIN}`),
  // ---- 敌人：龙（2；东方龙遭遇编号为 1） ----
  c(A, 'eastern_dragon', 'enemy', '东方龙', 'Eastern Dragon', 1, `若你的力量低于你的技巧，必须与它进行战斗；否则必须与它进行灵能战斗。若你落败，除失去 1 条生命外，还须随机丢下 1 件魔法物品。${REMAIN}`, { enc: 1, sub: 'dragon', str: 6, craft: 6, either: true }),
  enemy('frost_drake', '霜龙', 'Frost Drake', 'dragon', 1, 7, `一头可怕的霜龙正在这一带劫掠。${REMAIN}`),
  // ---- 敌人：怪物（7 种 / 9 张） ----
  enemy('basilisk', '蛇怪', 'Basilisk', 'monster', 1, 2, `蛇怪攻击时掷 2 颗骰，取较高的点数。若它掷出对子，你被杀死。${REMAIN}`),
  enemy('frost_giant', '霜巨人', 'Frost Giant', 'monster', 1, 6, `一个庞大的霜巨人在这一带蹒跚游荡。${REMAIN}`),
  enemy('glory_seeker', '逐荣者', 'Glory Seeker', 'monster', 2, 3, `若你落败，除失去 1 条生命外，还须弃掉你的全部任务。若你杀死逐荣者，可以接受 1 个术士任务。${HE_REMAINS}`),
  enemy('griffon', '狮鹫', 'Griffon', 'monster', 1, 5, `一头狮鹫在此格肆虐，会攻击任何闯入者。${REMAIN}`),
  enemy('sky_screecher', '天嚎怪', 'Sky Screecher', 'monster', 1, 2, `若你的攻击掷骰点数低于你的技巧值，你自动落败。${REMAIN}`),
  enemy('snow_goblin', '雪地哥布林', 'Snow Goblin', 'monster', 2, 1, `一只饥肠辘辘的雪地哥布林正在这一带肆意破坏。${REMAIN}`),
  enemy('yeti', '雪人', 'Yeti', 'monster', 1, 4, `与雪人战斗前须掷 1 颗骰：若点数低于你的技巧，你躲开了它掷来的巨石；若点数等于或高于你的技巧，失去 1 条生命。${REMAIN}`),
  // ---- 敌人：邪教徒（1） ----
  enemy('cryomancer', '冰霜术士', 'Cryomancer', 'cultist', 1, 3, `${SKIP}${HE_REMAINS}`),
  // ---- 敌人：灵体（10 种 / 12 张） ----
  enemy('apparition', '鬼影', 'Apparition', 'spirit', 2, 1, `一个幽魂般的鬼影在这一带作祟。${REMAIN}`),
  enemy('barrow_wight', '古冢尸妖', 'Barrow Wight', 'spirit', 1, 1, `古冢尸妖会攻击任何擅闯这一带的人。${REMAIN}`),
  enemy('chill_wraith', '寒冰亡灵', 'Chill Wraith', 'spirit', 2, 2, `${SKIP}${REMAIN}`),
  enemy('chillbane', '冰噬魔', 'Chillbane', 'spirit', 1, 6, `一个骇人的冰噬魔正在攻击这一带的一切。${REMAIN}`),
  enemy('ice_elemental', '冰元素', 'Ice Elemental', 'spirit', 1, 7, `一个巨大的冰元素在这一带飘荡。${REMAIN}`),
  enemy('lich', '巫妖', 'Lich', 'spirit', 1, 4, `若你落败，除失去 1 条生命外，还须在此牌上放 1 个生命标记。若巫妖被击败时牌上有生命标记，它不会被杀死，改为移除 1 个生命标记。${REMAIN}`),
  enemy('medusa', '美杜莎', 'Medusa', 'spirit', 1, 5, '若你落败，不失去生命，而是失去接下来 2 个回合。她会留在这里，直到被杀死。'),
  enemy('rimespawn', '霜孽', 'Rimespawn', 'spirit', 1, 1, `一个可怖的霜孽潜伏在这一带。${REMAIN}`),
  enemy('shiver_nymph', '寒颤仙子', 'Shiver Nymph', 'spirit', 1, 2, '一个淘气的寒颤仙子在这一带嬉戏。翻开时若你的技巧高于 2，寒颤仙子不会与你战斗，而是顺时针逃走 1 格；否则它会留在这里，直到被杀死。'),
  enemy('trickster', '诡术师', 'Trickster', 'spirit', 1, 2, `若你落败，除失去 1 条生命外，还须随机丢下 1 件物品。若你杀死诡术师，可以从同一区域内任意角色那里拿走 1 件你选择的物品。${HE_REMAINS}`),

  // ---- 陌生人（7 种 / 8 张） ----
  stranger('centaur', '半人马', 'Centaur', 1, '掷 1 颗骰决定半人马对你的反应：（1–2）攻击你，失去 1 条生命（3–4）对你不予理睬（5–6）成为你的随从，你可以弃掉任何一个你即将遭遇的敌人。随后半人马小跑离去，置入弃牌堆。'),
  stranger('dwarf_smith', '矮人铁匠', 'Dwarf Smith', 1, '矮人铁匠会让第一个来访的角色从购买牌堆免费挑选 1 件武器或盔甲。随后他离开，置入弃牌堆。'),
  stranger('goblin_sapper', '哥布林工兵', 'Goblin Sapper', 1, '你可以支付 1 金币，把工兵移到任意一个有冒险牌的格子。然后你须选择该格上的 1 张冒险牌并将其弃掉。'),
  stranger('lore_master', '学识大师', 'Lore Master', 1, `${FULL_SPELLS}。若你在一次来访中获得了 3 个法术，学识大师便离开，置入弃牌堆，去寻找新的学徒。`),
  stranger('pedlar', '货郎', 'Pedlar', 2, '一个货郎在这里摆起了摊。你可以按以下价格购买现有的物品：剑 1 金、水壶 1 金、斧头 2 金、木筏 1 金、头盔 1 金、骡子 2 金、盾牌 2 金、法术 2 金。然后掷 1 颗骰，将他顺时针移动相应格数。'),
  stranger('pegasus', '飞马', 'Pegasus', 1, '有翼的飞马愿意载你前往同一区域内任意其他格。无论你是否接受，飞马随后都飞走，置入弃牌堆。'),
  stranger('talismonger', '护符商', 'Talismonger', 1, '护符商将留在这里直到游戏结束。掷 1 颗骰：（1）变成蟾蜍 1 回合（2）失去力量*（3）失去技巧*（4）获得 1 点力量（5）获得 1 点技巧（6）获得 1 张护符。*保留力量值与技巧值，以及来自随从和物品的加成，其余全部失去。'),

  // ---- 物品（11 种 / 19 张） ----
  object('astrolabe', '星盘', 'Astrolabe', 1, '每当有事件牌被抽出，你可以选择不受该事件影响，其他角色照常受影响。'),
  object('bag_of_gold_f', '一袋金币', 'Bag of Gold', 5, '立即兑换为 1 金币，然后将此牌置入弃牌堆。'),
  object('false_grail', '伪圣杯', 'False Grail', 1, '你必须拿起伪圣杯，并弃掉你的全部任务。在你拜访城堡摆脱伪圣杯之前，你不能接受任何任务。之后你可以弃掉它。'),
  object('helm_of_warding', '护法头盔', 'Helm of Warding', 1, PSY_ARMOUR('头盔', '6'), { sub: 'armour' }),
  object('lucky_charm', '幸运符', 'Lucky Charm', 2, '在你即将掷骰时，可以弃掉幸运符，不掷骰而直接选择采用哪个点数。'),
  object('mirror_shield', '镜盾', 'Mirror Shield', 1, PSY_ARMOUR('镜盾', '5 或 6'), { sub: 'armour' }),
  object('poisoned_dagger', '淬毒匕首', 'Poisoned Dagger', 1, '战斗中你的力量 +1。若你在战斗中的攻击掷骰掷出 1，可以再掷 1 颗骰，将点数加到你的攻击点数上。', { sub: 'weapon', mods: { battle: 1 } }),
  object('royal_decree', '王室敕令', 'Royal Decree', 1, '敕令可用于任何你即将遭遇的陌生人或地点：将该陌生人或地点连同此牌一起放逐到弃牌堆。'),
  object('treasure_chest', '宝箱', 'Treasure Chest', 2, '你可以在自己的回合弃掉宝箱，抽取冒险牌堆顶的 5 张牌，从中拿走 1 件你选择的物品，弃掉其余的牌。若没有抽到任何物品，改为获得 3 金币。若你持有藏宝图，可以改抽 10 张冒险牌。'),
  object('treasure_map', '藏宝图', 'Treasure Map', 2, '你可以在自己的回合弃掉藏宝图，掷 1 颗骰，获得等量的金币。'),
  object('two_bags_of_gold_f', '两袋金币', 'Two Bags of Gold', 2, '立即兑换为 2 金币，然后将此牌置入弃牌堆。'),

  // ---- 魔法物品（9） ----
  magic('ancient_artefact', '远古神器', 'Ancient Artefact', '在你即将进行战斗或灵能战斗时掷 1 颗骰：（1）神器爆炸（弃掉），你失去 1 条生命（2）神器爆炸（弃掉）（3–4）没有起效（5）你的攻击点数 +1（6）你的攻击点数 +3。'),
  magic('bag_of_carrying', '储物袋', 'Bag of Carrying', '储物袋可以为你额外携带 4 件物品。若你在攻击中落败，胜者不能拿走储物袋或其中的物品；任何角色的特殊能力或法术也都不能拿走它们。若你失去储物袋，其中的物品也一并失去。', { mods: { capacity: 4 } }),
  magic('book_of_wizardry', '巫术之书', 'Book of Wizardry', `你可以在自己的回合弃掉此书，${FULL_SPELLS}。`),
  magic('celestial_bauble', '天界宝珠', 'Celestial Bauble', '邪恶角色不能持有天界宝珠。与敌人进行灵能战斗时，你可以在攻击掷骰后弃掉宝珠，无论攻击点数多少都自动赢得这场灵能战斗。', { mods: { forbid: 'evil' } }),
  magic('chalice_of_shadow', '暗影圣杯', 'Chalice of Shadow', '善良角色不能持有暗影圣杯。你的力量 +1。你在沙漠中不失去生命。', { mods: { str: 1, forbid: 'good' } }),
  magic('frostbite', '霜噬', 'Frostbite', '战斗中你的力量 +1。若你在战斗中击败一名角色并选择夺取 1 条生命，该角色还须失去下一回合。', { sub: 'weapon', mods: { battle: 1 } }),
  magic('horn_of_summoning', '召唤号角', 'Horn of Summoning', '每当你停在指示抽取 1 张或多张冒险牌的格子，可以吹响号角：在遭遇该格之前，将同一区域内 1 个正面朝上的敌人移到你所在的格子。每回合只能这样做一次。'),
  magic('ice_fang', '冰牙', 'Ice Fang', '灵能战斗中你的技巧 +1。若你在灵能战斗中击败一名角色并选择夺取 1 条生命，该角色还须失去下一回合。', { sub: 'weapon', mods: { psychic: 1 } }),
  magic('winged_boots', '飞翼靴', 'Winged Boots', '每当你的移动骰掷出 6，可以如同使用木筏一样渡过风暴河。'),

  // ---- 随从（4 种 / 5 张） ----
  follower('champion', '女勇士', 'Champion', 1, '女勇士可以以力量 3 代替你作战。若她获胜，生物被杀死，或对方角色须失去 1 条生命；若她落败，她被杀死，你的回合立即结束。被杀死的敌人可以作为战利品保留。'),
  follower('herbalist', '草药师', 'Herbalist', 1, '每当你停在森林或树林，可以恢复 1 条生命。'),
  follower('hieromartyr', '殉道圣徒', 'Hieromartyr', 1, '若你在战斗或灵能战斗中落败，可以弃掉殉道圣徒来代替失去生命。'),
  follower('porter', '脚夫', 'Porter', 2, '若你想收脚夫为随从，须支付 1 金币；否则他会在这里等待愿意付钱的角色。他作为你的随从时，可以为你额外携带 4 件物品。若你失去脚夫，须将多出的物品（由你选择）留在你所在的格子上。', { mods: { capacity: 4 } }),

  // ---- 地点（6 种 / 8 张） ----
  place('altar', '祭坛', 'Altar', 1, '祭坛将留在这里直到游戏结束。掷 1 颗骰在此祈祷：（1）失去下一回合（2）不予理睬（3）获得 1 点命运（4）获得 1 条生命（5）获得 1 个法术（6）立即再进行一个回合。'),
  place('arcane_archive', '奥秘书库', 'Arcane Archive', 2, '书库将留在这里直到游戏结束。你可以弃掉任意个法术，每个获得 1 金币；或者支付 1 金币购买 1 个法术（若技巧允许）。每次来访只能购买 1 个法术。'),
  place('ice_queens_palace', '冰雪女王的宫殿', "Ice Queen's Palace", 1, '宫殿将留在这里直到游戏结束。掷 1 颗骰：（1）变成一只黏糊糊的小蟾蜍 1 回合（2–3）不予理睬（4）获得 1 条生命（5）获得 1 个法术（6）传送到本区域内任意其他格。'),
  place('lake_of_visions', '幻视之湖', 'Lake of Visions', 2, '随机抽取 4 张术士任务卡放在此牌上。每次来访，你可以从此牌上接受 1 个你选择的任务。4 个任务全部被拿走后，湖水干涸，置入弃牌堆。这些任务卡不计入此格的牌数。'),
  place('mystic_portal', '秘法传送门', 'Mystic Portal', 1, '秘法传送门将留在这里直到游戏结束。你可以选择穿过它：掷 1 颗骰并加上你的技巧，决定你被传送到哪里：（2）留在原地（3）峭壁（4）城市（5）村庄（6）城堡（7）神殿（8 及以上）此牌上列出的任意一格。'),
  place('transmutor', '嬗变炉', 'Transmutor', 1, '掷 1 颗骰：（1–2）变成一只黏糊糊的小蟾蜍 1 回合（3–4）嬗变炉爆炸，置入弃牌堆（5–6）你可以将你的任意点力量（来自物品或随从的除外）转换为技巧，或反之。'),
];

// ======================= 法术牌（14 种 / 20 张） =======================
const S = 'spell' as const;
function spell(id: string, name: string, en: string, copies: number, when: string, text: string): CardDef {
  return c(S, id, 'spell', name, en, copies, `${when}。${text}`, { when });
}
const START_OR_MOVED = '在你的回合开始时，或刚完成移动时施放';
const SELF_ANY = '随时对自己施放';
const ON_OTHER = '在任意角色的回合开始时对其施放';

const SPELLS: CardDef[] = [
  spell('black_ice', '黑冰', 'Black Ice', 1, '在某名角色掷出移动骰之后、移动之前，对任意一格（内域除外）施放', '直到你的下一回合开始前，任何停在该格的角色都必须沿原方向（顺时针或逆时针）继续移动到下一格。'),
  spell('bolster', '鼓舞', 'Bolster', 2, '在你即将进行战斗或灵能战斗时对自己施放', '掷 1 颗骰，将点数加到你的攻击点数上。'),
  spell('brainwave', '灵光乍现', 'Brainwave', 2, SELF_ANY, '直到回合结束，你的技巧翻倍。'),
  spell('energise', '振奋', 'Energise', 2, SELF_ANY, '直到回合结束，你的力量翻倍。'),
  spell('freeze', '冰冻', 'Freeze', 1, '对你即将与之进行战斗或灵能战斗的生物或角色施放', '该生物或角色不能为攻击掷骰。'),
  spell('hydra_spell', '九头蛇咒', 'Hydra Spell', 1, '按需施放', '刚刚对某名角色施放的任何法术，也会影响你选择的任意其他角色（包括你自己）。视为分别对每名角色施放，无视区域和时机限制。'),
  spell('marked_for_glory', '荣耀印记', 'Marked for Glory', 1, '在你即将掷骰时对自己施放', '掷骰后，你可以将点数至多 +6。'),
  spell('metamorph', '变形术', 'Metamorph', 1, '对即将进行战斗或灵能战斗的敌人施放', '弃掉该敌人，用任意区域中另一个正面朝上的敌人替换它（两者的遭遇编号必须相同）。'),
  spell('obliterate', '湮灭', 'Obliterate', 1, START_OR_MOVED, '移除本区域内所有正面朝上的冒险牌，置入弃牌堆。'),
  spell('path_of_destiny', '命途', 'Path of Destiny', 2, '在任意没有任务的角色回合开始时对其施放', '该角色必须抽取并接受 1 张术士任务卡。'),
  spell('syphon_strength', '汲力术', 'Syphon Strength', 1, '在任意至少有 1 个力量标记的角色回合开始时对其施放', '该角色失去 1 点力量，你的角色获得 1 点力量。'),
  spell('time_steal', '窃时', 'Time Steal', 2, ON_OTHER, '该角色必须立即结束他的回合。随后你立即额外进行一个回合。'),
  spell('toadify', '蟾蜍术', 'Toadify!', 2, '对你即将与之战斗的生物或角色施放', '掷 1 颗骰：（1）法术反噬，你变成蟾蜍 1 回合（2–3）没有效果（4–6）若对生物施放，直到回合结束它的力量降为 1；若对角色施放，他变成蟾蜍 1 回合。'),
  spell('vortex', '漩涡', 'Vortex', 1, '在你所在区域内任意角色的回合开始时对其施放', '该角色不进行正常移动，改为掷 1 颗骰决定移动到哪里：（1）峭壁（2）酒馆（3）城市（4）城堡（5）神殿（6）威能之门。'),
];

// ======================= 术士任务（24 张） =======================
function quest(id: string, name: string, en: string, flavor: string, req: string): CardDef {
  return c('quest', id, 'event', name, en, 1, `${flavor}任务：${req}`);
}

const QUESTS: CardDef[] = [
  quest('q_fm_sentinel', '击败哨兵', 'Defeat the Sentinel', '“……它石头般的心脏深处藏着一张护符。”', '在哨兵格击败哨兵。'),
  quest('q_fm_trophy7', '交出 1 张 7 点战利品', 'Discard a Seven Point Trophy', '“……你必须战胜恐惧，否则它将毁灭你。”', '弃掉 1 张价值 7 点或以上的战利品；这张战利品不能再用来兑换力量或技巧。'),
  quest('q_fm_armour', '交出 1 件盔甲', 'Discard One Armour', '“……你必须卸下防备，甘愿承担风险。”', '弃掉 1 件盔甲。'),
  quest('q_fm_weapon', '交出 1 件武器', 'Discard One Weapon', '“……你以为兵器让你强大？它们正是你最大的弱点！”', '弃掉 1 件武器。'),
  quest('q_fm_followers2', '交出 2 名随从', 'Discard Two Followers', '“……有些人不可信任，你必须抛下他们。”', '弃掉 2 名随从。'),
  quest('q_fm_objects2', '交出 2 件物品', 'Discard Two Objects', '“……这就是我开出的价码！”', '弃掉 2 件物品。'),
  quest('q_fm_gain_craft', '获得 1 点技巧', 'Gain One Craft', '“……你必须学会专注，收束你的思绪。”', '接受任务后获得 1 点技巧。'),
  quest('q_fm_gain_str', '获得 1 点力量', 'Gain One Strength', '“……只有当你强大到足以抵御一切威胁时，我才会让你冒这个险。”', '接受任务后获得 1 点力量。'),
  quest('q_fm_give_gold', '给另一名角色 1 金币', 'Give Another Character One Gold', '“……若你志在征服，先要顾及他人的安康。”', '停在另一名角色所在格时遭遇他，并给他 1 金币，对方必须接受。这次遭遇中你不能攻击他，也不能对他使用任何特殊能力。'),
  quest('q_fm_animal', '杀死 1 只动物', 'Kill One Animal', '“……只有大自然的野兽才能担此重任。”', '接受任务后杀死 1 个动物类敌人。'),
  quest('q_fm_dragon', '杀死 1 条龙', 'Kill One Dragon', '“去直视巨龙的双眼，看看谁的心更坚强。”', '接受任务后杀死 1 个龙类敌人。'),
  quest('q_fm_monster', '杀死 1 个怪物', 'Kill One Monster', '“去找出这片土地上的邪恶之物，以正义之名将其击倒。”', '接受任务后杀死 1 个怪物类敌人。'),
  quest('q_fm_spirit', '杀死 1 个灵体', 'Kill One Spirit', '“……让这可怜的灵魂终得安息，护符就归你了。”', '接受任务后杀死 1 个灵体类敌人。'),
  quest('q_fm_lose_craft', '失去 1 点技巧', 'Lose One Craft', '“……你必须懂得被击垮、被挫败的滋味。”', '弃掉 1 点你获得的技巧；技巧不能因此低于你的起始技巧。'),
  quest('q_fm_life', '失去 1 条生命', 'Lose One Life', '“……若你想要这张护符，我就要你的血。”', '失去 1 条生命；只有当你当前至少有 2 条生命时，才能这样完成任务。'),
  quest('q_fm_lose_str', '失去 1 点力量', 'Lose One Strength', '“……当你精疲力竭、一切似乎都已失去时，你又是谁？”', '弃掉 1 点你获得的力量；力量不能因此低于你的起始力量。'),
  quest('q_fm_temple', '在神殿祈祷', 'Pray at the Temple', '“……在那些远超你理解的力量面前俯首祈求吧。”', '拜访神殿并祈祷。'),
  quest('q_fm_roll', '掷骰决定任务', 'Roll One Die to Accept a Quest', '“转动命运之轮，让我们看看吧！”', '接受时掷 1 颗骰决定你的任务：（1）夺取另一名角色的 1 条生命（2）杀死 1 个敌人（3）交出 1 名随从（4）交出 1 件魔法物品（5）交出 3 金币（6）交出 2 金币。'),
  quest('q_fm_skip2', '失去接下来 2 个回合', 'Skip Your Next Two Turns', '“……它栖息在寂静与安宁之中。”', '失去你接下来的 2 个回合。'),
  quest('q_fm_alchemist', '拜访炼金术士', 'Visit the Alchemist', '“去找住在城市里的炼金术士……”', '在城市拜访炼金术士。'),
  quest('q_fm_enchantress', '拜访女魔法师', 'Visit the Enchantress', '“把这本书带给住在城市里的女魔法师……”', '在城市拜访女魔法师。'),
  quest('q_fm_black_knight', '拜访黑骑士', 'Visit the Black Knight', '“……面对他，他会索取代价，要么是黄金，要么是鲜血。”', '拜访黑骑士（照常结算该格）。'),
  quest('q_fm_mystic', '拜访神秘人', 'Visit the Mystic', '“我需要的东西就在村庄神秘人的家中……”', '在村庄拜访神秘人。'),
  quest('q_fm_tavern', '拜访酒馆', 'Visit the Tavern', '“……在酒馆里，仔细看看门上的装饰。”', '拜访酒馆。'),
];

// ======================= 替代结局（3 张） =======================
/** DeckId 里还没有 'ending'，先强转；结局牌不进任何抽牌堆，由开局设置放到谕令王冠上 */
const E = 'ending' as DeckId;
const STAR = '★';

const ENDINGS: CardDef[] = [
  c(E, 'end_crown_and_sceptre', 'event', '王冠与权杖', 'Crown and Sceptre', 1,
    '若一名角色在谕令王冠上且没有其他角色在场，他必须在每名角色的回合开始时（包括他自己的回合）施放一次谕令术。不过他无须掷骰，谕令术自动成功，其他所有角色各失去 1 条生命。' +
    '若一名角色在谕令王冠上且另有角色在场，他在自己的回合开始时必须攻击那名角色，而不是施放谕令术；他可以选择进行战斗或灵能战斗，但被其他角色攻击时不能选择。' +
    `${STAR}一旦有角色抵达谕令王冠，此后所有角色都不能再恢复或获得生命。若其他所有角色都被杀死，王冠上的角色获胜！`),
  c(E, 'end_ice_queen', 'event', '冰雪女王', 'Ice Queen', 1,
    '冰雪女王的力量为 12，技巧为 12，拥有 4 条生命。在谕令王冠上的角色必须选择用力量还是技巧攻击冰雪女王。每当他击败冰雪女王，须移除她的 1 条生命，并立即再次攻击她。' +
    '若他落败，除失去 1 条生命外，他的回合结束，并须掷 1 颗骰：（1–2）失去接下来 2 个回合（3–4）失去下一回合（5–6）可以逃离，立即移到危难平原。' +
    '移除冰雪女王最后 1 条生命的角色获胜！若其他角色已经移除了她的部分生命，只需移除她剩余的生命即可获胜。若谕令王冠上没有角色，冰雪女王恢复全部生命。',
    { str: 12, craft: 12, either: true }),
  c(E, 'end_warlock_quests', 'event', '术士任务', 'Warlock Quests', 1,
    '（明置专用）' +
    `${STAR}每名角色开局随机抽取 4 张术士任务卡。` +
    `${STAR}角色完成术士任务时，该任务卡不移出游戏，而是面朝下放在该角色面前。完成前 3 个任务没有任何奖励（不传送回术士洞穴，也不获得护符）；完成第 4 个任务（面前已有 4 张面朝下的任务卡）时才获得通常的奖励。` +
    `${STAR}角色被杀死时，须保留自己全部的术士任务卡（已完成和未完成的）。` +
    `${STAR}获得护符时不弃掉任务。` +
    `${STAR}第一个带着 4 个或以上已完成术士任务抵达谕令王冠的角色获胜！`),
];

export const FROSTMARCH_CARDS: CardDef[] = [...ADVENTURE, ...SPELLS, ...QUESTS, ...ENDINGS];

/** 替代结局的使用方式：明置（revealed）的结局开局正面朝上放在王冠上；暗置（hidden）时移除带明置图标的结局牌 */
export const FROSTMARCH_REVEALED_ONLY: string[] = ['end_warlock_quests'];

// ======================= 角色（4） =======================
export const FROSTMARCH_CHARACTERS: CharacterDef[] = [
  {
    id: 'leprechaun', pack: 'frostmarch', name: '矮妖', en: 'Leprechaun',
    str: 2, craft: 4, life: 4, fate: 3, align: 'neutral', start: 'o22', spells: 2,
    abilities: [
      '你开局拥有 2 个法术。',
      '在森林中你可以选择不掷骰；若选择掷骰，必须接受结果。',
      '每当你停在树林，可以获得 3 金币。',
      '每当你的移动骰掷出 6，可以不进行正常移动，改为传送到同一区域内任意其他格。',
    ],
  },
  {
    id: 'necromancer', pack: 'frostmarch', name: '死灵法师', en: 'Necromancer',
    str: 2, craft: 4, life: 4, fate: 2, align: 'evil', start: 'o2', spells: 2,
    abilities: [
      '你开局拥有 2 个法术。',
      '你攻击其他角色时，可以选择进行灵能战斗；被其他角色攻击时不能这样做。',
      '灵体类敌人不会攻击你，但你可以选择攻击它们。若你不攻击某个灵体，且你的技巧高于它的技巧，可以将它奴役：该灵体成为你的随从，在一场灵能战斗中把它的技巧加到你的技巧上，之后它退入弃牌堆。一场灵能战斗中你可以使用任意个被奴役的灵体。',
    ],
  },
  {
    id: 'ogre_chieftain', pack: 'frostmarch', name: '食人魔酋长', en: 'Ogre Chieftain',
    str: 5, craft: 2, life: 6, fate: 1, align: 'neutral', start: 'o8', spells: 0,
    abilities: [
      '怪物类敌人不会攻击你，但你可以选择攻击它们。',
      '每当你在战斗中杀死一个怪物，可以把它收为随从而不是战利品：它在一场战斗中把它的力量加到你的力量上，之后它退入弃牌堆。一场战斗中你可以使用任意个被你支配的怪物。',
    ],
  },
  {
    id: 'warlock', pack: 'frostmarch', name: '术士', en: 'Warlock',
    str: 2, craft: 5, life: 4, fate: 1, align: 'neutral', start: 'm8', spells: 2,
    abilities: [
      '你开局拥有 2 个法术。',
      `在你的回合开始时，你可以${FULL_SPELLS}。`,
      '每当你完成一个任务，可以从购买牌堆免费拿 1 张你选择的牌，代替获得护符作为奖励。',
    ],
  },
];
