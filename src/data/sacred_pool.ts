// 扩展：The Sacred Pool（圣池，2010，小盒，无新版图）。来源：docs/research-expansions.md Part H。
//
// 张数核对（与 R4 规则书组件表、Galakta 波兰语逐张清单一致）：
//   冒险牌堆 adventure：  62 种 / 72 张（事件 14、敌人 16、陌生人 10、随从 10、物品 5、魔法物品 7、地点 10）
//   法术牌堆 spell：      12 种 / 16 张
//   任务奖励 reward：     24 种 / 24 张（可选规则：完成术士任务时可改抽任务奖励，代替获得护符）
//   马厩 stables：         4 种 / 12 张（坐骑、骡子、马车、战马各 3 张；牌面无价格，价格见马行 Livery Stable）
//   中立阵营卡 alignment： 1 种 /  4 张（标记用）
//   替代结局 ending：      3 张（id 前缀 end_）
//   角色：                 4 名
// 卡面文字取自 talismanwiki.com 的 R4 卡牌页（经 Wayback Machine 存档），波兰语 wiki（Galakta 译本）交叉核对；
// 亡者之城（Necropolis）没有英文页，按波兰语页译出（⚠ 见文档）。
// 本扩展没有命运之缚（光明 / 黑暗）效果和饰品（Trinket）。
//
// id 约定：
//   - 与已有牌同名同效果的重印牌：原 id 加 '_s'（中文名、文字、属性直接取自原牌）。
//     偷马贼（收割者）、疯子 / 万神殿 / 中立阵营卡（城市）、马厩四种坐骑（收割者 / 基础版骡子）。
//     万神殿例外：城市数据是 5 版转述、缺少“放 3 张阵营卡”的细节，这里改用 R4 原文（⚠ 见文档）。
//   - 与已有牌同名但效果不同（宝箱、藏宝图、财富传闻）：加 '_pool'。
//   - 任务奖励 id 前缀 'qr_'。
// 敌人子类型全部是已有的（灵体、构装体、邪教徒、怪物、动物）。

import type { CardDef, CardSub, CardType, CharacterDef, DeckId } from './types';
import { BASE_CARDS } from './cards';
import { REAPER_CARDS } from './reaper';
import { CITY_CARDS } from './city';

type Opt = Partial<Pick<CardDef, 'sub' | 'enc' | 'str' | 'craft' | 'when' | 'mods' | 'either'>>;

function c(deck: DeckId, id: string, type: CardType, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return { id, pack: 'sacred_pool', deck, type, name, en, copies, text, ...opt };
}

const ADV: DeckId = 'adventure';
const SPELL: DeckId = 'spell';
const REWARD: DeckId = 'reward';
const STABLES: DeckId = 'stables';
const ALIGNMENT: DeckId = 'alignment';
const ENDING: DeckId = 'ending';

const STAR = '★';
const REMAIN = '它会留在这里，直到被杀死。';
const HE_REMAINS = '他会留在这里，直到被杀死。';
const SHE_REMAINS = '她会留在这里，直到被杀死。';
const UNTIL_DEFEATED = '它会留在这里，直到被击败。';
const STAYS = (who: string) => `${who}会留在这里，直到游戏结束。`;
const SPELL_IF = '获得 1 个法术（若技巧允许）';
/** 怒生（Wrathborn）敌人的共同能力 */
const WRATH = (stat: '力量' | '技巧') => `若它的攻击骰点数低于其${stat}，再掷 1 颗骰，将点数加到它的攻击点数上。${REMAIN}`;
/** 哨兵：不能回避，指定阵营的角色进入时必须停下 */
const SENTINEL = (who: string) => `不能回避哨兵。任何${who}角色在移动中进入此格时，必须结束移动并遭遇此格。${REMAIN}`;
/** 救赎者 / 叛离者 / 仪式大师：按阵营收取，交给第一个来访的另一阵营角色 */
const COLLECTOR = (payers: string, what: string, receiver: string, name: string) =>
  `翻开此牌时，所有${payers}角色必须失去 1 ${what}，并把它放在此牌上。第一个拜访${name}的${receiver}角色获得此牌上的全部${what.replace(/^(点|条|)/, '')}，随后${name}离去，置入弃牌堆。`;
/** 随从：只有持有任务时才会加入 */
const OATHSWORN = (who: string) => `只有你持有任务时，${who}才会成为你的随从。你完成任务时，必须弃掉${who}。`;
/** 任务奖励：两种用法 */
const KEEP = '保留此牌。';
const NOW = '立即弃掉此牌，';
const DRAW_UNTIL = (what: string) =>
  `${NOW}然后连续抽冒险牌，直到翻出 1 张${what}。你可以拿走它，然后弃掉其余的牌。若你选择不拿（或不能拿）该${what}，你不获得任何奖励。`;

function event(id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(ADV, id, 'event', name, en, copies, text, { enc: 1, ...opt });
}
function enemy(id: string, name: string, en: string, sub: CardSub, stat: 'str' | 'craft', val: number, text: string, opt: Opt = {}): CardDef {
  return c(ADV, id, 'enemy', name, en, 1, text, { sub, [stat]: val, enc: stat === 'str' ? 2 : 3, ...opt });
}
function stranger(id: string, name: string, en: string, copies: number, text: string): CardDef {
  return c(ADV, id, 'stranger', name, en, copies, text, { enc: 4 });
}
function follower(id: string, name: string, en: string, text: string, opt: Opt = {}): CardDef {
  return c(ADV, id, 'follower', name, en, 1, text, { enc: 5, ...opt });
}
function object(id: string, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return c(ADV, id, 'object', name, en, copies, text, { enc: 5, ...opt });
}
function magic(id: string, name: string, en: string, text: string, opt: Opt = {}): CardDef {
  return c(ADV, id, 'magic', name, en, 1, text, { enc: 5, ...opt });
}
function place(id: string, name: string, en: string, copies: number, text: string): CardDef {
  return c(ADV, id, 'place', name, en, copies, text, { enc: 6 });
}
function spell(id: string, name: string, en: string, copies: number, when: string, text: string): CardDef {
  return c(SPELL, id, 'spell', name, en, copies, `${when}。${text}`, { when });
}
/** 任务奖励：不是物品 / 法术 / 随从，不能被抛弃、偷走、卖掉或交易；角色死亡时全部弃掉；弃掉后移出游戏 */
function reward(id: string, name: string, en: string, text: string, opt: Opt = {}): CardDef {
  return c(REWARD, `qr_${id}`, 'event', name, en, 1, text, opt);
}

/** 重印牌：从已有内容包取名字 / 文字 / 属性，换成圣池的 id、牌堆和张数（商店价格去掉） */
const SOURCES: CardDef[] = [...BASE_CARDS, ...REAPER_CARDS, ...CITY_CARDS];
function reprint(srcId: string, deck: DeckId, copies: number, over: Partial<CardDef> = {}, id = `${srcId}_s`): CardDef {
  const src = SOURCES.find((x) => x.id === srcId);
  if (!src) throw new Error(`sacred_pool reprint: unknown card ${srcId}`);
  const { price: _price, needsBoard: _nb, ...rest } = src;
  return { ...rest, id, pack: 'sacred_pool', deck, copies, ...over };
}

const ON_OTHER = '在任意角色的回合开始时对其施放';
const ON_ANOTHER = '在另一名角色的回合开始时对其施放';

// ======================= 冒险牌（72 张） =======================
const ADVENTURE_DECK: CardDef[] = [
  // ---- 事件（14 张，12 种） ----
  event('angel_of_mercy', '慈悲天使', 'Angel of Mercy', 1, '你可以将生命恢复至你的生命值。随后慈悲天使升天而去，置入弃牌堆。'),
  event('avatar_of_justice', '正义化身', 'Avatar of Justice', 1, '若你是中立阵营，获得 1 点力量。若你是善良或邪恶阵营，她改为把你转为中立阵营。随后她离去，置入弃牌堆。'),
  event('discordant_dirge', '不谐挽歌', 'Discordant Dirge', 1, '把弃牌堆中的所有敌人洗混，放回冒险牌堆顶。随后挽歌渐渐消散，置入弃牌堆。'),
  event('equinox', '昼夜平分', 'Equinox', 1, '除中立阵营的角色外，所有角色都必须失去 1 个回合。随后昼夜平分时节过去，置入弃牌堆。'),
  event('fallen_angel', '堕落天使', 'Fallen Angel', 1, '你必须弃掉你的全部命运；若你没有命运，改为失去 2 条生命。随后堕落天使坠入弃牌堆。'),
  event('fortunes_fool', '命运弄人', "Fortune's Fool", 1, '在 2 轮内（包括本回合），所有角色都不能恢复命运、获得命运，也不能花费命运重掷骰子。之后弃掉此牌。'),
  event('glorious_hymn', '荣耀圣歌', 'Glorious Hymn', 1, '一首天堂之歌响彻大地。除善良阵营的角色外，所有角色都必须失去 1 个回合。随后圣歌渐渐消散，置入弃牌堆。'),
  event('hate_monger', '仇恨煽动者', 'Hate Monger', 1, '你每有 1 名随从，为其掷 1 颗骰。点数最高的那名随从（平局者重掷）立即以技巧 3 攻击你。无论你是否赢得这场灵能战斗，随后都要把那名随从连同此牌一起弃掉。'),
  reprint('horse_thief', ADV, 1),
  event('portent', '预兆', 'Portent', 2, '所有角色无论身在哪个区域，都可以接受 1 个术士任务。随后预兆消失，置入弃牌堆。'),
  event('rumour_of_riches_pool', '财富传闻', 'Rumour of Riches', 2, '翻开时掷 1 颗骰，在此牌上放等量的金币。每当本区域内有角色移动时掷出 1，他可以从此牌上拿走 1 金币。此牌上的金币被拿光后，传闻平息，置入弃牌堆。'),
  event('spiteful_imp', '怀恨小鬼', 'Spiteful Imp', 1, '选择任意区域中的另一名角色，传送到他所在的格子。你必须遭遇该角色，不能选择改为遭遇该格。随后小鬼把自己传送进弃牌堆。'),

  // ---- 敌人（16 张）：力量 7、技巧 7、哨兵 2（遭遇编号 1） ----
  enemy('firemane', '火鬃马', 'Firemane', 'animal', 'str', 5, `若你在战斗中击败火鬃马，可以从马厩牌堆拿 1 匹坐骑，而不是把它作为战利品。${UNTIL_DEFEATED}`),
  enemy('infernal_legion', '地狱军团', 'Infernal Legion', 'monster', 'str', 10, `邪恶角色可以自动回避地狱军团，而不攻击它。善良角色不能回避地狱军团。${REMAIN}`),
  enemy('pit_fiend', '深渊恶魔', 'Pit Fiend', 'monster', 'str', 4, `一只深渊恶魔从内域冒了出来，正在劫掠这一带。${REMAIN}`),
  // 力量按阵营 3 / 6 / 9（卡面印“?”）；数据填善良时的 3 占位，见 SACRED_POOL_ALIGNMENT_STR
  enemy('vindicator', '制裁者', 'Vindicator', 'cultist', 'str', 3, `若你是善良阵营，制裁者的力量为 3；若你是中立阵营，力量为 6；若你是邪恶阵营，力量为 9。若你杀死他，获得 1 点力量，但必须弃掉他，而不是作为战利品。${HE_REMAINS}`),
  enemy('wrathborn_knight', '怒生骑士', 'Wrathborn Knight', 'cultist', 'str', 4, WRATH('力量')),
  enemy('wrathborn_warrior', '怒生战士', 'Wrathborn Warrior', 'cultist', 'str', 2, WRATH('力量')),
  enemy('wretched', '卑贱者', 'Wretched', 'monster', 'str', 1, `与卑贱者战斗时，你不能花费命运重掷骰子。${REMAIN}`),
  enemy('dark_fey', '黑暗妖精', 'Dark Fey', 'spirit', 'craft', 2, `黑暗妖精掷 2 颗骰作为攻击骰，取较高的一颗。若她掷出对子，你变成一只黏糊糊的小蟾蜍 3 回合。${SHE_REMAINS}`),
  enemy('fel_steed', '邪魔战驹', 'Fel Steed', 'spirit', 'craft', 7, `若你在灵能战斗中击败邪魔战驹，可以从马厩牌堆拿 1 匹战马，而不是把它作为战利品。${UNTIL_DEFEATED}`),
  enemy('heavenly_host', '天军', 'Heavenly Host', 'spirit', 'craft', 10, `善良角色可以自动回避天军，而不攻击它。邪恶角色不能回避天军。${REMAIN}`),
  enemy('shadowsoul', '影魂', 'Shadowsoul', 'spirit', 'craft', 1, `与影魂进行灵能战斗时，你不能花费命运重掷骰子。${REMAIN}`),
  enemy('swamp_siren', '沼泽塞壬', 'Swamp Siren', 'spirit', 'craft', 3, `若你落败，除失去 1 条生命外，下一回合你不能正常移动，而是必须再次遭遇此格。${SHE_REMAINS}`),
  enemy('wrathborn_acolyte', '怒生侍僧', 'Wrathborn Acolyte', 'cultist', 'craft', 2, WRATH('技巧')),
  enemy('wrathborn_witch', '怒生女巫', 'Wrathborn Witch', 'cultist', 'craft', 4, WRATH('技巧')),
  // 遭遇编号 1（[EN]/[PL] 一致）：进入即停下的敌人
  enemy('ebony_sentinel', '乌木哨兵', 'Ebony Sentinel', 'construct', 'craft', 6, SENTINEL('善良或中立'), { enc: 1 }),
  enemy('ivory_sentinel', '象牙哨兵', 'Ivory Sentinel', 'construct', 'str', 6, SENTINEL('邪恶或中立'), { enc: 1 }),

  // ---- 陌生人（10 张，8 种） ----
  stranger('augur', '占卜师', 'Augur', 1, '抽 6 张冒险牌。把其中的事件按你希望的顺序面朝下放回牌堆顶，弃掉其余的牌。若没有抽到事件，弃掉此牌。'),
  stranger('grace_hearted', '仁心者', 'Grace Hearted', 1, `${STAYS('仁心者')}每次拜访时，你可以免费恢复 1 点命运或恢复 1 条生命。`),
  stranger('lawbringer', '律法使者', 'Lawbringer', 1, '律法使者会为第一个拜访他的中立角色实现以下愿望中的一项（由该角色选择），随后消失，置入弃牌堆：获得 1 个法术、1 金币、1 点力量、1 点技巧、1 条生命或 1 点命运；或传送到本区域内任意一格。'),
  reprint('madcap', ADV, 2),
  stranger('redeemer', '救赎者', 'Redeemer', 1, COLLECTOR('邪恶和中立', '点命运', '善良', '救赎者')),
  stranger('renegade', '叛离者', 'Renegade', 1, COLLECTOR('善良和邪恶', '金币', '中立', '叛离者')),
  stranger('ritual_master', '仪式大师', 'Ritual Master', 1, COLLECTOR('善良和中立', '条生命', '邪恶', '仪式大师')),
  stranger('warlocks_apprentice', '术士学徒', "Warlock's Apprentice", 2, '若你没有术士任务，可以接受 1 个。若你已有术士任务，本回合结束后你可以再进行一个回合。一旦有角色从术士学徒处接受任务，他就离去，置入弃牌堆。'),

  // ---- 随从（10） ----
  follower('dark_theurgist', '黑暗神术师', 'Dark Theurgist', `善良角色不能拥有黑暗神术师。每当你杀死敌人或击败善良角色，掷 1 颗骰接受黑暗势力的馈赠：（1–2）不予理睬（3–4）恢复 1 条生命（5–6）${SPELL_IF}。`, { mods: { forbid: 'good' } }),
  follower('deathstalker', '死亡追猎者', 'Deathstalker', '你必须收死亡追猎者为随从。若你在战斗或灵能战斗中落败并失去生命，你被杀死。若你在战斗或灵能战斗中击败生物或角色，可以弃掉死亡追猎者。', { enc: 1 }),
  follower('defender_of_justice', '正义捍卫者', 'Defender of Justice', '战斗中你的力量 +1。若另一名角色遭遇你，正义捍卫者会离开你、加入那名角色，除非你回避了那名角色。', { mods: { battle: 1 } }),
  follower('false_prophet', '伪先知', 'False Prophet', '你必须收伪先知为随从。你不能花费命运重掷骰子。在城市拜访女魔法师后，你可以弃掉他。', { enc: 1 }),
  follower('guardian_angel', '守护天使', 'Guardian Angel', '邪恶角色不能拥有守护天使。战斗或灵能战斗中，若你的攻击点数低于对手，你可以弃掉守护天使。若你这样做，你不会输掉这次攻击，而是视为平局。', { mods: { forbid: 'evil' } }),
  follower('kraven', '克拉文', 'Kraven', '当你遭遇指示抽取 1 张或多张冒险牌的格子时，可以比要求多抽 1 张。若你遭遇力量或技巧为 6 或以上的敌人，克拉文会逃进弃牌堆。'),
  follower('mendicant', '托钵僧', 'Mendicant', '若你想收托钵僧为随从，支付 1 金币；否则他会留在这里，等待愿意付钱的角色。你掷骰祈祷之后，可以付给他任意数量的金币，每付 1 金币，点数 +1。'),
  follower('oathsworn_guide', '誓约向导', 'Oathsworn Guide', `${OATHSWORN('向导')}移动时，你可以移动不超过骰点的任意格数，而不必走满骰点。`),
  follower('oathsworn_oracle', '誓约神谕者', 'Oathsworn Oracle', `${OATHSWORN('神谕者')}每当你抽冒险牌时，可以弃掉其中 1 张你不想遭遇的牌，再抽 1 张替换，替换的牌必须遭遇。`),
  // 英文页误写“No evil character may have the Dark Theurgist”，按 [PL] 与卡名改为光明神术师
  follower('theurgist_of_light', '光明神术师', 'Theurgist of Light', `邪恶角色不能拥有光明神术师。每当你杀死敌人或击败邪恶角色，掷 1 颗骰接受光明之灵的祝福：（1–2）不予理睬（3–4）恢复 1 点命运（5–6）${SPELL_IF}。`, { mods: { forbid: 'evil' } }),

  // ---- 物品（5 张，3 种） ----
  object('gilded_compass', '镀金罗盘', 'Gilded Compass', 1, '掷出移动骰后，你可以把点数减 1。'),
  object('treasure_chest_pool', '宝箱', 'Treasure Chest', 2, '掷 1 颗骰打开宝箱：（1–2）陷阱，失去 1 条生命（3–4）获得 2 金币（5）免费拿走购买牌堆中任意 1 件物品（6）获得 1 张护符。宝箱打开后碎裂，置入弃牌堆。若你持有藏宝图，可以把点数至多 +3。'),
  object('treasure_map_pool', '藏宝图', 'Treasure Map', 2, '每当你从冒险牌堆抽到物品，可以额外获得 1 金币。你可以在废墟弃掉藏宝图，获得 2 金币。'),

  // ---- 魔法物品（7） ----
  magic('baleful_eye', '邪眼', 'Baleful Eye', '善良角色不能拥有邪眼。当你与敌人进行战斗时，可以在掷出攻击骰后弃掉邪眼，无论攻击点数如何都自动赢得这场战斗。', { mods: { forbid: 'good' } }),
  magic('holy_relic', '神圣遗物', 'Holy Relic', '邪恶角色不能拥有神圣遗物。每当你拜访礼拜堂，可以将命运补满至你的命运值。', { mods: { forbid: 'evil' } }),
  magic('profane_relic', '亵渎遗物', 'Profane Relic', '善良角色不能拥有亵渎遗物。每当你拜访墓地，可以将生命恢复至你的生命值。', { mods: { forbid: 'good' } }),
  magic('shield_of_defiance', '不屈之盾', 'Shield of Defiance', '当另一名角色攻击你时（你攻击别人时不行），你可以使用此盾。若你的力量或技巧低于对手，视为你的力量或技巧总值（含所有加成）与对手相同。', { sub: 'armour' }),
  // 善良、邪恶角色都不能持有（CardMods.forbid 只能填一个阵营，引擎需单独处理）
  magic('staff_of_balance', '平衡之杖', 'Staff of Balance', '善良或邪恶角色不能拥有平衡之杖。你的力量 +1，技巧 +1。', { mods: { str: 1, craft: 1 } }),
  magic('sword_of_truth', '真理之剑', 'Sword of Truth', '邪恶角色不能拥有真理之剑。战斗中你的力量 +1。若你的攻击骰点数低于对手的攻击骰点数，可以把你的攻击骰改为 6。', { sub: 'weapon', mods: { battle: 1, forbid: 'evil' } }),
  magic('wrathborn_wand', '怒生魔杖', 'Wrathborn Wand', '善良角色不能拥有怒生魔杖。灵能战斗中你的技巧 +1。若你的攻击骰点数低于你的技巧值，再掷 1 颗骰，将点数加到你的攻击点数上。', { sub: 'weapon', mods: { psychic: 1, forbid: 'good' } }),

  // ---- 地点（10 张，6 种） ----
  place('cathedral', '大教堂', 'Cathedral', 1, `${STAYS('大教堂')}拜访大教堂时，视为你在拜访礼拜堂。`),
  place('glittering_gorge', '闪金峡谷', 'Glittering Gorge', 1, '翻开时在此牌上共放 4 金币。每次拜访，你可以从峡谷拿走 1 金币。4 金币全部被拿走后，峡谷干涸，置入弃牌堆。'),
  place('livery_stable', '马行', 'Livery Stable', 4, `${STAYS('马行')}每次拜访，你可以按以下价格购买马厩牌堆中尚有的马厩牌：坐骑 2 金币；骡子 3 金币；马车 4 金币；战马 6 金币。`),
  // 英文页缺失，按 [PL] “Nekropolia” 页译出（⚠ 见文档）
  place('necropolis', '亡者之城', 'Necropolis', 1, `${STAYS('亡者之城')}拜访亡者之城时，视为你在拜访墓地。`),
  reprint('pantheon', ADV, 2, {
    text: '翻开时，在此牌上各放 1 张善良、邪恶和中立阵营卡。每次拜访，你可以从万神殿拿走 1 张阵营卡来改变你的阵营。3 张卡都被拿走后，万神殿倒塌，置入弃牌堆。这些阵营卡不计入此格的牌数。',
  }),
  place('reliquary', '遗物龛', 'Reliquary', 1, '翻开时抽 4 张任务奖励放在此牌上。每次拜访，你可以弃掉你的 1 张护符，从此牌上任选 1 张奖励获得。4 张奖励都被拿走后，遗物龛崩塌，置入弃牌堆。这些奖励不计入此格的牌数。'),
];

// ======================= 法术（16 张，12 种） =======================
const SPELL_DECK: CardDef[] = [
  spell('cheat_fate', '欺命术', 'Cheat Fate', 1, '在任意至少有 1 点命运的角色回合开始时对其施放', '该角色失去全部命运，你的角色获得等量的命运。'),
  spell('feeble_mind', '心智衰弱', 'Feeble Mind', 1, '随时对任意角色或生物施放', '直到回合结束，目标的技巧 -3。角色的技巧不会因此低于其技巧值。'),
  spell('generosity', '慷慨术', 'Generosity', 1, ON_ANOTHER, '该角色必须把他的全部金币交给你。'),
  spell('invoke_favour', '祈恩术', 'Invoke Favour', 2, ON_OTHER, '该角色必须掷 2 颗骰祈祷，结果与神殿相同。若他被奴役，必须留在原格，直到他的移动骰掷出 4、5 或 6。'),
  spell('life_tap', '汲命术', 'Life Tap', 1, ON_ANOTHER, '该角色失去 1 条生命，你的角色获得 1 条生命。'),
  spell('mini_vortex', '小漩涡', 'Mini-Vortex', 1, '随时对任意一格施放', '该格中的所有角色必须弃掉他们的全部法术，对该格施放的所有法术也被弃掉。'),
  spell('misfortune', '厄运术', 'Misfortune', 2, '在任意角色即将掷骰时对其施放', '那颗骰自动视为掷出 1，且不能重掷。'),
  spell('retribution', '报复术', 'Retribution', 1, '在你于战斗或灵能战斗中落败或打成平局后施放', '无视该结果，立即再次攻击。第一次攻击中使用的所有效果、特殊能力、物品和法术在第二次攻击中继续有效。你必须接受第二次攻击的结果。'),
  spell('reverence', '虔敬术', 'Reverence', 1, '在任意角色即将祈祷时对其施放', '该角色可以直接选择要使用的结果，而不掷骰。'),
  spell('stasis', '停滞术', 'Stasis', 2, '在任意角色抽到冒险牌后、遭遇之前对其施放', '把那张冒险牌正面朝上放在你面前，然后该角色必须另抽 1 张冒险牌替代。在你的下一回合开始时，你必须把那张正面朝上的冒险牌放回其牌堆顶。'),
  spell('temporary_change', '暂时转变', 'Temporary Change', 2, '随时对任意角色施放', '该角色在 2 轮内（包括本回合）变为你选择的阵营。'),
  spell('vindication', '神裁术', 'Vindication', 1, ON_OTHER, '该角色必须掷 1 颗骰祈祷：（1）你被杀死（2）失去 2 条生命（3）失去全部命运（4）不予理睬（5）将生命恢复至你的生命值（6）将命运补满至你的命运值。'),
];

// ======================= 任务奖励（24 张） =======================
// 卡面引言（Flavour）只记在文档 H.6。
const REWARD_DECK: CardDef[] = [
  // 英文页标题拼作 “A Familar Prize”
  reward('a_familiar_prize', '熟悉的奖赏', 'A Familiar Prize', `${NOW}免费拿走购买牌堆中的任意 1 张牌。`),
  reward('a_favour_owed', '人情债', 'A Favour Owed', DRAW_UNTIL('随从')),
  reward('ancient_names', '远古之名', 'Ancient Names', `${KEEP}每个灵体各有 1 个法术（从法术牌堆拿 4 个法术，查看后放在此牌上）。灵体会在你希望的任何时候施放这些法术（视为由你施放）。最后一个法术施放后，弃掉此牌。`),
  reward('auspice', '吉兆', 'Auspice', `${KEEP}你抽到 1 张冒险牌后，可以弃掉此牌，额外抽 1 张冒险牌。然后从中选 1 张你不想遭遇的冒险牌弃掉。`),
  reward('book_of_magic', '魔法之书', 'Book of Magic', `${KEEP}你可以随时弃掉此牌，按你的技巧将法术补满至上限。`),
  reward('chant_of_wisdom', '智慧颂歌', 'Chant of Wisdom', `${KEEP}你的技巧值 +1。`, { mods: { craft: 1 } }),
  reward('dream_prize', '梦中奖赏', 'Dream Prize', DRAW_UNTIL('魔法物品')),
  reward('gift_of_the_wild', '荒野之赐', 'Gift of the Wild', `${KEEP}你掷骰之后，可以弃掉此牌，把点数至多 +3。`),
  reward('glass_guardians', '琉璃守卫', 'Glass Guardians', `${KEEP.slice(0, -1)}，并在此牌上放 4 条生命。每当你失去 1 条生命，可以改为弃掉此牌上的 1 条生命。此牌上的生命全部弃掉后，弃掉此牌。`),
  reward('good_luck_knot', '好运结', 'Good Luck Knot', `${KEEP}你的命运值 +1。`),
  reward('ironskin_charm', '铁肤咒', 'Ironskin Charm', `${KEEP}你的生命值 +1。`),
  reward('lightning_trap', '捕雷器', 'Lightning Trap', `${NOW}然后连续进行 3 个回合，之后才轮到下一名玩家。`),
  reward('luck_of_the_dead', '亡者之运', 'Luck of the Dead', `${KEEP.slice(0, -1)}，并在此牌上放 4 点命运。每当你支付 1 点命运时，可以改为弃掉此牌上的 1 点命运。此牌上的命运全部弃掉后，弃掉此牌。`),
  reward('might_of_giants', '巨人之力', 'Might of Giants', `${KEEP}你的力量值 +1。`, { mods: { str: 1 } }),
  reward('moon_charm', '月之咒', 'Moon Charm', `${KEEP}你掷骰之后，可以弃掉此牌，把那颗骰改为 6。`),
  reward('pastoral_tune', '牧歌', 'Pastoral Tune', `${NOW}免费拿走马厩牌堆中的任意 1 张牌。`),
  reward('prolific_pockets', '丰盈口袋', 'Prolific Pockets', `${KEEP}若你在回合开始时没有金币，可以获得 1 金币。`),
  reward('rite_of_passage', '成年礼', 'Rite of Passage', `${NOW}获得 1 条生命、1 点命运、1 金币和 1 个法术（若技巧允许）。`),
  reward('self_portrait', '自画像', 'Self-Portrait', `${KEEP}你可以随时弃掉此牌，将生命恢复至你的生命值。`),
  reward('the_magic_door', '魔法之门', 'The Magic Door', `${NOW}传送到任意区域中除内域以外的任意一格。`),
  reward('the_whispers', '低语', 'The Whispers', `${NOW}把任意一名角色的阵营改为你选择的阵营。`),
  reward('vast_wealth', '巨额财富', 'Vast Wealth', `${NOW}获得 3 金币。`),
  reward('vengeance_hex', '复仇咒', 'Vengeance Hex', `${NOW}然后选择一名角色并掷 1 颗骰：（1）你变成蟾蜍 3 回合（2–6）该角色变成蟾蜍 3 回合。`),
  reward('weavers_mark', '织命者印记', "Weaver's Mark", `${KEEP}你可以随时弃掉此牌，将命运补满至你的命运值。`),
];

// ======================= 马厩（12 张，各 3 张；牌面无价格） =======================
const STABLES_DECK: CardDef[] = [
  reprint('riding_horse', STABLES, 3),
  reprint('mule', STABLES, 3),
  reprint('horse_and_cart', STABLES, 3),
  reprint('warhorse', STABLES, 3),
];

// ======================= 中立阵营卡（4 张，标记用） =======================
const ALIGNMENT_DECK: CardDef[] = [reprint('neutral_alignment', ALIGNMENT, 4)];

// ======================= 替代结局（3 张） =======================
/** 结局牌不进任何抽牌堆，由开局设置放到谕令王冠上。★ = 影响所有角色（按 [RU] 的加粗斜体推断，⚠ 见文档） */
const ENDINGS: CardDef[] = [
  // 标准（Standard）
  c(ENDING, 'end_demon_lord', 'event', '恶魔领主', 'Demon Lord', 1,
    '恶魔领主的技巧为 12，拥有 4 条生命。在谕令王冠上的角色必须用技巧攻击恶魔领主。每当他击败恶魔领主，须移除恶魔领主的 1 条生命，并立即再次攻击他。' +
    '若该角色落败或打成平局，他的回合结束，并须在下一回合开始时再次攻击恶魔领主。' +
    '移除恶魔领主最后 1 条生命的角色获胜！' +
    `${STAR}若谕令王冠上没有角色，恶魔领主恢复全部生命。` +
    `${STAR}有角色在谕令王冠上时，其他角色不能穿过威能之门进入危难平原。`,
    { craft: 12 }),
  // 标准（Standard）
  c(ENDING, 'end_judgement_day', 'event', '审判日', 'Judgement Day', 1,
    '从进入谕令王冠的角色开始按顺时针方向，每名角色必须从公共命运堆拿 1 点命运放到此牌上（放置时须选择该标记以光明面还是黑暗面朝上）。' +
    '然后进入谕令王冠的角色掷 1 颗骰，此牌上每有 1 点光明命运，点数 +1；每有 1 点黑暗命运，点数 -1（最低为 1）：' +
    '（1）无人被认定配得上胜利；弃掉此牌，照常遭遇谕令王冠（2–3）你被认定不配；你被杀死！（4–5）所有与你同阵营的角色都被认定配得上胜利，一同获胜！（6 或以上）你被认定配得上胜利；你获胜！'),
  // 明置（Revealed）
  c(ENDING, 'end_sacred_pool', 'event', '圣池', 'Sacred Pool', 1,
    '（明置专用）' +
    `${STAR}角色在回合开始时若没有术士任务，可以立即接受 1 个。` +
    `${STAR}角色弃掉任务奖励时，该奖励不移出游戏，而是面朝下放在该角色的游戏区。` +
    `${STAR}角色被杀死时，须保留他的全部任务奖励。` +
    `${STAR}第一个带着 4 张或以上任务奖励抵达谕令王冠的角色获胜！`),
];

export const SACRED_POOL_CARDS: CardDef[] = [...ADVENTURE_DECK, ...SPELL_DECK, ...REWARD_DECK, ...STABLES_DECK, ...ALIGNMENT_DECK, ...ENDINGS];

/** 明置专用的结局（左上角印有明置图标，暗置变体要移除） */
export const SACRED_POOL_REVEALED_ONLY: string[] = ['end_sacred_pool'];
/** 暗置专用的结局：本扩展没有 */
export const SACRED_POOL_HIDDEN_ONLY: string[] = [];
/** 结局需要同时启用的部分：圣池结局离不开任务奖励牌（推断，卡面未写，⚠ 见文档） */
export const SACRED_POOL_ENDING_REQUIRES: Record<string, string[]> = {
  end_sacred_pool: ['sacred_pool'],
};

/** 任务奖励中“保留此牌”的（其余是“立即弃掉此牌”结算一次） */
export const SACRED_POOL_REWARD_KEPT: string[] = REWARD_DECK.filter((x) => x.text.startsWith(KEEP.slice(0, -1))).map((x) => x.id);

/** 马行（Livery Stable）的收购价：按英文名索引，城市的马厩牌也同名，引擎按名字查价 */
export const SACRED_POOL_LIVERY_PRICES: Record<string, number> = {
  'Riding Horse': 2,
  Mule: 3,
  'Horse and Cart': 4,
  Warhorse: 6,
};

/** 力量随遭遇者阵营变化的敌人（卡面印“?”） */
export const SACRED_POOL_ALIGNMENT_STR: Record<string, Record<'good' | 'neutral' | 'evil', number>> = {
  vindicator: { good: 3, neutral: 6, evil: 9 },
};

// ======================= 角色（4） =======================
export const SACRED_POOL_CHARACTERS: CharacterDef[] = [
  {
    id: 'chivalric_knight', pack: 'sacred_pool', name: '侠义骑士', en: 'Chivalric Knight',
    str: 3, craft: 3, life: 4, fate: 2, align: 'good', start: 'm15', spells: 0, items: ['riding_horse_s'],
    abilities: [
      '你开局从马厩牌堆拿 1 匹坐骑。若你失去坐骑，拜访城堡时可以从马厩牌堆免费再拿 1 匹。',
      '每当你所在区域内的另一名角色与敌人进行战斗时，你可以援助他：移到该角色所在的格子，把你的力量值加到他的攻击点数上。若敌人被杀死，你获得 1 张任务奖励，但必须失去下一回合。',
      '你不能在战斗中攻击力量低于你的其他角色；在谕令王冠上除外，你必须照常攻击他们。',
    ],
  },
  {
    id: 'cleric', pack: 'sacred_pool', name: '牧师', en: 'Cleric',
    str: 3, craft: 4, life: 3, fate: 3, align: 'good', start: 'o6', spells: 0,
    abilities: [
      '每当你即将祈祷时，可以恢复 1 点命运。',
      '你可以选择不经灵能战斗直接消灭任何灵体。以此方式消灭灵体时，你不能把它作为战利品，但可以恢复 1 点命运。',
      '你可以弃掉 1 点命运，防止你的角色失去 1 条生命，或防止你的 1 名随从被杀死。每回合只能这样做一次。',
    ],
  },
  {
    id: 'dread_knight', pack: 'sacred_pool', name: '恐怖骑士', en: 'Dread Knight',
    str: 2, craft: 3, life: 4, fate: 1, align: 'evil', start: 'o2', spells: 0, items: ['warhorse_s'],
    abilities: [
      '你开局从马厩牌堆拿 1 匹战马。若你失去战马，拜访墓地时可以从马厩牌堆免费再拿 1 匹。',
      `每当你杀死敌人，可以${SPELL_IF}。`,
    ],
  },
  {
    id: 'magus', pack: 'sacred_pool', name: '魔导师', en: 'Magus',
    str: 2, craft: 4, life: 4, fate: 1, align: 'evil', start: 'o12', spells: 1,
    abilities: [
      '你开局有 1 个法术。',
      '若你在回合开始时没有任何法术，可以获得 1 个法术。',
      '每当你获得随从，他们都会受到灌输，在灵能战斗中与你并肩作战。在任何一场灵能战斗中，你可以自选动用全部、部分或不动用随从；每名这样动用的随从使你在该灵能战斗中的技巧 +1。若有角色在灵能战斗中击败你，除通常的奖励外，他还可以杀死 1 名与你并肩作战的随从。',
    ],
  },
];
