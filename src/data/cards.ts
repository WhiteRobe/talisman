// 基础游戏（Revised 4th Edition）全部卡牌。来源：docs/research-cards.md。
//
// 张数核对：
//   冒险牌堆 adventure：81 种 / 104 张
//   法术牌堆 spell：    17 种 / 24 张
//   购买牌堆 purchase： 8 种 / 28 张（4+4+4+4+3+4+4+1）
//   护符牌堆 talisman： 1 种 / 4 张
// 冒险牌堆与购买牌堆中的同名卡使用不同 id：冒险牌 'sword'，购买牌 'p_sword'。
// 冒险牌堆中的护符 id 为 'talisman'（2 张），护符牌堆中的为 'talisman_card'（4 张）。

import type { CardDef, CardSub, CardType, DeckId } from './types';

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
  return { id, pack: 'base', deck, type, name, en, copies, text, ...opt };
}

const A = 'adventure' as const;

function event(id: string, name: string, en: string, text: string): CardDef {
  return c(A, id, 'event', name, en, 1, text, { enc: 1 });
}
function enemy(id: string, name: string, en: string, sub: CardSub, copies: number, val: number, text: string): CardDef {
  const stat = sub === 'spirit' ? { craft: val, enc: 3 } : { str: val, enc: 2 };
  return c(A, id, 'enemy', name, en, copies, text, { sub, ...stat });
}
function stranger(id: string, name: string, en: string, text: string): CardDef {
  return c(A, id, 'stranger', name, en, 1, text, { enc: 4 });
}
function place(id: string, name: string, en: string, text: string): CardDef {
  return c(A, id, 'place', name, en, 1, text, { enc: 6 });
}

const WISH = '获得 1 个法术、1 金币、1 点力量、1 点技巧、1 条生命或 1 点命运；或传送到本区域内任意一格';

// ---- 共用文字（冒险牌与购买牌同名卡） ----
const T = {
  armour: '若你在战斗中落败并刚刚失去 1 条生命，掷 1 颗骰：掷出 4、5 或 6，盔甲保护了你，你不失去这条生命，但仍然输掉这场战斗。',
  axe: '战斗中你的力量 +1。你在树林或森林中时可以造一只木筏。',
  helmet: '若你在战斗中落败并刚刚失去 1 条生命，掷 1 颗骰：掷出 6，头盔保护了你，你不失去这条生命，但仍然输掉这场战斗。',
  shield: '若你在战斗中落败并刚刚失去 1 条生命，掷 1 颗骰：掷出 5 或 6，盾牌保护了你，你不失去这条生命，但仍然输掉这场战斗。',
  sword: '战斗中你的力量 +1。',
  water_bottle: '你在沙漠中不会失去生命。',
  mule: '骡子可以为你额外携带 4 件物品。若你失去骡子，须将多出的物品（由你选择）留在你所在的格子上。',
  raft: '在你的下一回合，你可以不进行正常移动，改为渡河到你所在格正对面的格子。无论是否渡河，之后都须弃掉木筏，因为它无法随身携带。',
  talisman: '只有持有传说中的护符，你才能进入烈焰谷。',
};

// ======================= 冒险牌堆（81 种 / 104 张） =======================
const ADVENTURE: CardDef[] = [
  // ---- 事件（13） ----
  event('angel', '天使', 'Angel', '若你是善良阵营，获得 1 条生命；若你是邪恶阵营，失去 1 条生命；中立阵营不受影响。随后天使离去，置入弃牌堆。'),
  event('blizzard', '暴风雪', 'Blizzard', '寒冬卷土重来，暴风雪笼罩大地。接下来的两轮内，所有角色无论身处哪个区域，每回合都只能移动 1 格。之后暴风雪平息，置入弃牌堆。'),
  event('book_of_spells', '法术之书', 'Book of Spells', '你找到了传说中的法术之书。按照你当前的技巧，将法术补满至上限。随后法术之书消失，置入弃牌堆。'),
  event('devil', '魔鬼', 'Devil', '一个魔鬼找上了你。若你是邪恶阵营，获得 1 条生命；若你是善良阵营，失去 1 条生命；中立阵营不受影响。随后魔鬼离去，置入弃牌堆。'),
  event('evil_darkness', '邪恶黑暗', 'Evil Darkness', '来自冥界的邪恶黑暗席卷大地。除邪恶阵营外的所有角色都须失去一回合。随后黑暗消散，置入弃牌堆。'),
  event('imp', '小恶魔', 'Imp', '你遇到一个调皮的小恶魔。掷 1 颗骰决定他把你传送到哪里：（1）峭壁（2）森林（3）酒馆（4）废墟（5）隐秘山谷（6）诅咒林地。随后小恶魔把自己传送进弃牌堆。'),
  event('magical_vortex', '魔法漩涡', 'Magical Vortex', '魔法漩涡吸走了每名角色的所有法术。所有角色的法术与魔法漩涡须立即置入各自的弃牌堆。'),
  event('market_day', '集市日', 'Market Day', '今天是全境的集市日。从你开始按顺时针方向，所有角色可以立即按以下价格购买现有物品：剑 1 金币、头盔 1 金币、骡子 2 金币、盾牌 2 金币、水壶 1 金币、木筏 3 金币。随后集市日收摊，置入弃牌堆。'),
  event('mephistopheles', '梅菲斯托', 'Mephistopheles', '梅菲斯托为执行使命来到此地，与你相遇。若你是邪恶阵营，获得 1 点技巧；若你是善良或中立阵营，他将你转化为邪恶阵营。随后他返回自己的黑暗国度，置入弃牌堆。'),
  event('pestilence', '瘟疫', 'Pestilence', '瘟疫污染了这个区域。本区域内的所有角色须失去 1 条生命。随后瘟疫消散，置入弃牌堆。'),
  event('raiders', '劫掠者', 'Raiders', '一伙劫掠者袭击了你，抢走你的全部金币。他们立即把金币藏到绿洲（将金币放在绿洲上），然后撤回老巢。将劫掠者置入弃牌堆。'),
  event('siren', '塞壬', 'Siren', '塞壬的歌声响彻整个区域。本区域内的所有角色须失去下一回合。随后歌声渐渐消逝，置入弃牌堆。'),
  event('storm', '风暴', 'Storm', '一场风暴横扫这个区域。本区域内的所有角色须失去一回合。随后风暴平息，置入弃牌堆。'),

  // ---- 敌人：动物（7 张） ----
  enemy('ape', '猿猴', 'Ape', 'animal', 1, 3, '一只凶残的猿猴正在这一带肆虐。它会留在这里，直到被杀死。'),
  enemy('bear', '熊', 'Bear', 'animal', 1, 3, '一头狂暴的熊正在这一带横冲直撞。它会留在这里，直到被杀死。'),
  enemy('lion', '狮子', 'Lion', 'animal', 1, 3, '一头狮子正在这一带捕食一切猎物。它会留在这里，直到被杀死。'),
  enemy('serpent', '巨蛇', 'Serpent', 'animal', 1, 4, '一条巨蛇在这一带安了家。它会留在这里，直到被杀死。'),
  enemy('wild_boar', '野猪', 'Wild Boar', 'animal', 2, 1, '一头野猪在这一带游荡。它会留在这里，直到被杀死。'),
  enemy('wolf', '狼', 'Wolf', 'animal', 1, 2, '一匹恶狼如今盘踞在这一带。它会留在这里，直到被杀死。'),
  // ---- 敌人：龙（3 张） ----
  enemy('dragon', '龙', 'Dragon', 'dragon', 3, 7, '一条可怕的巨龙正在这一带作恶。它会留在这里，直到被杀死。'),
  // ---- 敌人：怪物（9 张） ----
  enemy('bandit', '强盗', 'Bandit', 'monster', 2, 4, '一名强盗正在这一带打劫。若你支付 1 金币，他就不会攻击你。他会留在这里，直到被杀死。'),
  enemy('giant', '巨人', 'Giant', 'monster', 1, 6, '一个庞大的巨人在这一带定居下来。他会留在这里，直到被杀死。'),
  enemy('goblin', '哥布林', 'Goblin', 'monster', 2, 2, '一只哥布林正在这一带大肆破坏。它会留在这里，直到被杀死。'),
  enemy('hobgoblin', '大地精', 'Hobgoblin', 'monster', 2, 3, '一只残暴的大地精正在这一带潜行。它会留在这里，直到被杀死。'),
  enemy('ogre', '食人魔', 'Ogre', 'monster', 2, 5, '一个食人魔认定这一带是块肥肉。它会留在这里，直到被杀死。'),
  // ---- 敌人：灵体（10 张，灵能战斗） ----
  enemy('demon', '恶魔', 'Demon', 'spirit', 1, 10, '一个恶魔从冥界现身，在这一带制造混乱。它会留在这里，直到被杀死。'),
  enemy('ghost', '幽灵', 'Ghost', 'spirit', 2, 4, '一个幽灵现身于（掷 1 颗骰）：（1）城市（2）村庄（3）墓地（4）礼拜堂（5）城堡（6）神殿。它从此在该格作祟，直到被杀死。'),
  enemy('lemure', '劣魔', 'Lemure', 'spirit', 2, 1, '这只来自冥界的卑贱生物从阴影中向你扑来。它会留在这里，直到被杀死。'),
  enemy('shadow', '暗影', 'Shadow', 'spirit', 2, 2, '一道暗影潜伏在这一带的黑暗角落里。它会留在这里，直到被杀死。'),
  enemy('spectre', '怨灵', 'Spectre', 'spirit', 1, 3, '一个怨灵出现在这一带。它会留在这里，直到被杀死。'),
  enemy('wraith', '亡灵', 'Wraith', 'spirit', 2, 5, '一个亡灵正在这一带兴风作浪。它会留在这里，直到被杀死。'),

  // ---- 陌生人（8） ----
  stranger('enchanter', '附魔师', 'Enchanter', `附魔师正在寻找一位能干的冒险者。第一个停在这里且技巧不低于 4 的角色，可以从以下愿望中任选一项实现，随后附魔师消失，置入弃牌堆：${WISH}。`),
  stranger('fairy', '仙女', 'Fairy', `仙女正在寻找一位勇士。第一个停在这里的善良角色，可以从以下愿望中任选一项实现，随后仙女消失，置入弃牌堆：${WISH}。`),
  stranger('healer', '治疗师', 'Healer', '一位治疗师在此定居，直到游戏结束。任何停在这里的角色每次来访都可以免费恢复至多 2 条生命。'),
  stranger('hermit', '隐士', 'Hermit', '掷 1 颗骰，将隐士放到对应的格子：（1）地穴（2）危难平原（3）诅咒林地（4）绿洲（5）峭壁（6）森林。他会给第一个在那里拜访他的角色一张护符（若还有剩余），随后消失，置入弃牌堆。'),
  stranger('mage', '法师', 'Mage', '一位和善的法师在此定居，直到游戏结束。每名停在这里的善良角色每次来访可从他那里获得 1 个法术（若技巧允许）。'),
  stranger('phantom', '幻影', 'Phantom', `一个幻影将在此格作祟，直到它为第一个来访的邪恶角色实现以下愿望中的一项（由该角色选择），随后消失，置入弃牌堆：${WISH}。`),
  stranger('sorcerer', '术士', 'Sorcerer', '一位术士在此开了店，将一直留到游戏结束。他以每个 1 金币的价格出售法术，但只卖给技巧允许的人。每次来访只能购买 1 个法术。'),
  stranger('witch', '女巫', 'Witch', '一个女巫潜伏在此格，直到游戏结束。若你停在这里，掷 1 颗骰：（1）变成蟾蜍 3 回合（2）失去 1 条生命（3）获得 1 点力量（4）获得 1 点技巧（5）获得 1 个法术（6）将命运补满至你的命运值。'),

  // ---- 物品（19 张） ----
  c(A, 'armour', 'object', '盔甲', 'Armour', 1, T.armour, { enc: 5, sub: 'armour' }),
  c(A, 'axe', 'object', '斧头', 'Axe', 1, T.axe, { enc: 5, sub: 'weapon', mods: { battle: 1 } }),
  c(A, 'bag_of_gold', 'object', '一袋金币', 'Bag of Gold', 8, '立即兑换为 1 金币，然后将此牌置入弃牌堆。', { enc: 5 }),
  c(A, 'helmet', 'object', '头盔', 'Helmet', 1, T.helmet, { enc: 5, sub: 'armour' }),
  c(A, 'raft', 'object', '木筏', 'Raft', 1, T.raft, { enc: 5 }),
  c(A, 'shield', 'object', '盾牌', 'Shield', 1, T.shield, { enc: 5, sub: 'armour' }),
  c(A, 'sword', 'object', '剑', 'Sword', 2, T.sword, { enc: 5, sub: 'weapon', mods: { battle: 1 } }),
  c(A, 'two_bags_of_gold', 'object', '两袋金币', 'Two Bags of Gold', 3, '立即兑换为 2 金币，然后将此牌置入弃牌堆。', { enc: 5 }),
  c(A, 'water_bottle', 'object', '水壶', 'Water Bottle', 1, T.water_bottle, { enc: 5 }),

  // ---- 魔法物品（13 张） ----
  c(A, 'amulet', 'magic', '护身符', 'Amulet', 1, '你不能施放法术，包括谕令术。除谕令术外，任何法术都对你无效。', { enc: 5 }),
  c(A, 'cross', 'magic', '十字架', 'Cross', 1, '若你是邪恶阵营，你在礼拜堂不会失去生命；若你是善良阵营，你在墓地不会失去生命。你可以选择不经灵能战斗，直接消灭任何灵体。以此方式消灭的灵体不能作为战利品保留。', { enc: 5 }),
  c(A, 'holy_grail', 'magic', '圣杯', 'Holy Grail', 1, '邪恶角色不能持有圣杯。你的技巧 +1。你在沙漠中不会失去生命。', { enc: 5, mods: { craft: 1, forbid: 'evil' } }),
  c(A, 'holy_lance', 'magic', '圣枪', 'Holy Lance', 1, '邪恶角色不能持有圣枪。战斗中你的力量 +1；与龙战斗时力量改为 +3。', { enc: 5, sub: 'weapon', mods: { battle: 1, vsDragon: 2, forbid: 'evil' } }),
  c(A, 'magic_belt', 'magic', '魔法腰带', 'Magic Belt', 1, '你的力量 +1。', { enc: 5, mods: { str: 1 } }),
  c(A, 'orb_of_knowledge', 'magic', '知识宝珠', 'Orb of Knowledge', 1, '每当你抽取冒险牌时，你可以弃掉其中一张你不想遭遇的牌，再补抽一张替换它，补抽的牌必须遭遇。', { enc: 5 }),
  c(A, 'potion_of_strength', 'magic', '力量药水', 'Potion of Strength', 1, '喝下药水后，你的力量 +2，直到回合结束。喝下后将它置入弃牌堆。', { enc: 5 }),
  c(A, 'ring', 'magic', '戒指', 'Ring', 1, '你的力量 +1，技巧 +1。', { enc: 5, mods: { str: 1, craft: 1 } }),
  c(A, 'runesword', 'magic', '符文剑', 'Runesword', 1, '善良角色不能持有符文剑。战斗中你的力量 +1。当你在战斗中用符文剑击败敌人或其他角色并使其失去 1 条生命时，你获得 1 条生命。', { enc: 5, sub: 'weapon', mods: { battle: 1, forbid: 'good' } }),
  c(A, 'solomons_crown', 'magic', '所罗门王冠', "Solomon's Crown", 1, '你的技巧 +2。', { enc: 5, mods: { craft: 2 } }),
  c(A, 'talisman', 'magic', '护符', 'Talisman', 2, T.talisman, { enc: 5 }),
  c(A, 'wand', 'magic', '魔杖', 'Wand', 1, '只要技巧允许，你始终至少拥有 1 个法术（每当你施放最后一个法术时，获得 1 个法术）。', { enc: 5 }),

  // ---- 随从（13 张；女巫诅咒、捣蛋鬼遭遇编号为 1） ----
  c(A, 'alchemist', 'follower', '炼金术士', 'Alchemist', 1, '炼金术士可以把你的任意件物品变成金币：弃掉所选物品，每件获得 1 金币。他无法逆转这一过程。', { enc: 5 }),
  c(A, 'cursed_by_a_hag', 'follower', '老妖婆的诅咒', 'Cursed by a Hag', 1, '你必须收她为随从。你的其他随从立即离你而去，将它们弃掉。在你拜访村庄的神秘人（即使他对你不予理睬）摆脱老妖婆之前，你不能拥有其他随从。之后你可以弃掉她。', { enc: 1 }),
  c(A, 'gnome', 'follower', '侏儒', 'Gnome', 1, '用技巧开启威能之门时，你只需掷 1 颗骰；在矿坑中只需掷 2 颗骰。在峭壁中你可以选择不掷骰；若选择掷骰，必须接受结果。你可以在丘陵中回避生物和角色。', { enc: 5 }),
  c(A, 'guide', 'follower', '向导', 'Guide', 2, '在深渊、峭壁或森林中，你可以选择不掷骰；若选择掷骰，必须接受结果。', { enc: 5 }),
  c(A, 'maiden', 'follower', '少女', 'Maiden', 1, '你的技巧 +2。', { enc: 5, mods: { craft: 2 } }),
  c(A, 'mercenary', 'follower', '雇佣兵', 'Mercenary', 1, '若你想雇佣兵成为你的随从，支付 1 金币；否则他会留在这里，等待愿意付钱的角色。他作为你的随从时，只要你支付 1 金币，他就会在战斗中为你的力量 +3，直到回合结束。每回合只能支付 1 次。', { enc: 5 }),
  c(A, 'mule', 'follower', '骡子', 'Mule', 1, T.mule, { enc: 5, mods: { capacity: 4 } }),
  c(A, 'pixie', 'follower', '小精灵', 'Pixie', 1, '在森林中你可以选择不掷骰；若选择掷骰，必须接受结果。你可以在树林中回避生物和角色。', { enc: 5 }),
  c(A, 'poltergeist', 'follower', '捣蛋鬼', 'Poltergeist', 1, '一个捣蛋鬼缠上了你，你必须收它为随从。它唯一的效果是使你每回合只能移动 1 格。只有渡过河流（经由桥、木筏或渡船）才能摆脱它，之后你必须弃掉它。', { enc: 1 }),
  c(A, 'prince', 'follower', '王子', 'Prince', 1, '每次拜访城堡时，你可以免费恢复至多 2 条生命。你可以在城堡用王子换取 3 金币；若这样做，须将他置入弃牌堆。', { enc: 5 }),
  c(A, 'princess', 'follower', '公主', 'Princess', 1, '每次拜访城堡时，你可以免费恢复至多 2 条生命。你可以在城堡用公主换取 3 金币；若这样做，须将她置入弃牌堆。', { enc: 5 }),
  c(A, 'unicorn', 'follower', '独角兽', 'Unicorn', 1, '你的力量 +1，技巧 +1。', { enc: 5, mods: { str: 1, craft: 1 } }),

  // ---- 地点（9） ----
  place('cave', '洞穴', 'Cave', '洞穴将留在这里直到游戏结束。掷 1 颗骰，看看你在里面发现了什么：（1）遭到力量 7 的龙攻击（2）遭到力量 2 的哥布林攻击（3）迷路，失去一回合（4）获得 2 金币（5）获得 2 金币（6）获得 3 金币。'),
  place('fountain_of_wisdom', '智慧之泉', 'Fountain of Wisdom', '翻开时在此放置共 4 点技巧。每次来访你可以饮用泉水一次，从泉中取 1 点技巧加到你的技巧上。4 点全部被取走后，智慧之泉消失，置入弃牌堆。'),
  place('magic_portal', '魔法传送门', 'Magic Portal', '魔法传送门将留在这里直到游戏结束。你可以选择穿过它。掷 1 颗骰决定你被传送到哪里：（1）峭壁（2）村庄（3）城市（4）术士洞穴（5）神殿（6）危难平原。'),
  place('magic_stream', '魔法溪流', 'Magic Stream', '翻开时在此放置共 4 点力量。每次来访你可以饮用溪水一次，从溪中取 1 点力量加到你的力量上。4 点全部被取走后，魔法溪流消失，置入弃牌堆。'),
  place('market', '集市', 'Market', '集市在此开张，直到游戏结束。每次来访你都可以按以下价格购买现有物品：剑 1 金币、头盔 1 金币、水壶 1 金币、盾牌 2 金币、骡子 2 金币、木筏 3 金币。'),
  place('marsh', '沼泽', 'Marsh', '沼泽将留在这里直到游戏结束。每当你停在这里，若你的力量低于 5，须失去一回合。'),
  place('maze', '迷宫', 'Maze', '迷宫将留在这里直到游戏结束。每当你停在这里，若你的技巧低于 5，须失去一回合。'),
  place('pool_of_life', '生命之池', 'Pool of Life', '翻开时在此放置共 4 条生命。每次来访你可以在池中沐浴一次，从池中取 1 条生命加到你的生命上。4 条全部被取走后，生命之池干涸，置入弃牌堆。'),
  place('shrine', '神龛', 'Shrine', '神龛将留在这里直到游戏结束。掷 1 颗骰进行祈祷：（1）不予理睬（2）获得 1 点命运（3）获得 1 金币（4）获得 1 个法术（5）获得 1 条生命（6）传送到同一区域内任意一格。'),
];

// ======================= 法术牌堆（17 种 / 24 张） =======================
const S = 'spell' as const;
function spell(id: string, name: string, en: string, copies: number, when: string, text: string): CardDef {
  return c(S, id, 'spell', name, en, copies, `${when}。${text}`, { when });
}
const START = '在你的回合开始、移动之前施放';
const ANY = '按需施放';

const SPELLS: CardDef[] = [
  spell('acquisition', '夺取', 'Acquisition', 1, START, '从任意一名角色处拿走 1 件你选择的物品或 1 金币。'),
  spell('alchemy', '炼金术', 'Alchemy', 1, START, '将你的任意件物品变成金币：弃掉所选物品，每件获得 1 金币。'),
  spell('counterspell', '反制术', 'Counterspell', 2, ANY, '抵消刚刚施放的任何法术的效果，包括谕令术。'),
  spell('destroy_magic', '破魔术', 'Destroy Magic', 1, '在你的回合开始或结束时施放', '直到你的下一回合开始前，任何角色（包括你自己）都不能施放法术或使用任何魔法物品。'),
  spell('destruction', '毁灭术', 'Destruction', 2, '在你的回合开始时，或刚完成移动时施放', '将版图上任意一张正面朝上的冒险牌移除，置入弃牌堆。'),
  spell('divination', '占卜术', 'Divination', 1, START, '秘密查看冒险牌堆顶的 5 张牌。'),
  spell('healing', '治疗术', 'Healing', 2, ANY, '对你自己或任意其他角色施放，目标的生命恢复至其生命值。'),
  spell('hex', '妖咒', 'Hex', 1, START, '将此牌放在外域或中域中任意一个没有角色的格子上。它将保留 3 个完整的轮次，之后置入弃牌堆。任何停在妖咒上的角色失去 1 条生命。'),
  spell('immobility', '定身术', 'Immobility', 2, '在任意角色的回合开始、移动之前施放', '若对角色施放，他在该回合内被定身（除了用反制术抵消此法术外什么也不能做）。若对生物施放，直到回合结束前它不能被攻击，但可以被回避。'),
  spell('invisibility', '隐身术', 'Invisibility', 1, ANY, '直到本回合结束，你可以回避任何生物或角色。'),
  spell('mesmerism', '催眠术', 'Mesmerism', 1, START, '从任意一名角色处夺取 1 名你选择的随从。'),
  spell('nullify', '无效术', 'Nullify', 1, '随时对任意角色施放', '该角色须弃掉他所有的法术。'),
  spell('preservation', '守护术', 'Preservation', 1, '按需对任意角色、随从或敌人施放', '它能防止角色失去生命，或防止随从被杀死。对敌人施放时，防止其被杀死，此次攻击视为平局。'),
  spell('psionic_blast', '灵能冲击', 'Psionic Blast', 2, '在你即将进行战斗时对自己施放', '直到战斗结束，将你的技巧值加到你的力量上。'),
  spell('random', '随机术', 'Random', 2, '随时对任意角色施放', '目标掷 1 颗骰决定对他的效果：（1）变成蟾蜍 3 回合（2）失去力量*（3）失去技巧*（4）失去全部金币（5）获得 1 点力量（6）获得 1 条生命。*保留力量值与技巧值，以及来自随从和物品的加成，其余全部失去。'),
  spell('teleport', '传送术', 'Teleport', 2, '代替掷移动骰，对自己施放', '传送到同一区域内任意其他格。此法术不能在内域施放。'),
  spell('temporal_warp', '时间扭曲', 'Temporal Warp', 1, START, '在轮到下一名玩家之前，你可以连续进行三个回合，而不是一个。'),
];

// ======================= 购买牌堆（8 种 / 28 张） =======================
const P = 'purchase' as const;
const PURCHASE: CardDef[] = [
  c(P, 'p_armour', 'object', '盔甲', 'Armour', 4, T.armour, { enc: 5, sub: 'armour' }),
  c(P, 'p_axe', 'object', '斧头', 'Axe', 4, T.axe, { enc: 5, sub: 'weapon', mods: { battle: 1 } }),
  c(P, 'p_helmet', 'object', '头盔', 'Helmet', 4, T.helmet, { enc: 5, sub: 'armour' }),
  c(P, 'p_shield', 'object', '盾牌', 'Shield', 4, T.shield, { enc: 5, sub: 'armour' }),
  c(P, 'p_sword', 'object', '剑', 'Sword', 3, T.sword, { enc: 5, sub: 'weapon', mods: { battle: 1 } }),
  c(P, 'p_water_bottle', 'object', '水壶', 'Water Bottle', 4, T.water_bottle, { enc: 5 }),
  c(P, 'p_mule', 'follower', '骡子', 'Mule', 4, T.mule, { enc: 5, mods: { capacity: 4 } }),
  c(P, 'p_raft', 'object', '木筏', 'Raft', 1, T.raft, { enc: 5 }),
];

// ======================= 护符牌堆（1 种 / 4 张） =======================
const TALISMANS: CardDef[] = [
  c('talisman', 'talisman_card', 'magic', '护符', 'Talisman', 4, T.talisman, { enc: 5 }),
];

/** 基础版全部卡牌 */
export const BASE_CARDS: CardDef[] = [...ADVENTURE, ...SPELLS, ...PURCHASE, ...TALISMANS];

