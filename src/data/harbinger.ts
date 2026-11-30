// 扩展：The Harbinger（先驱者，2015，小盒，无版图）。来源：docs/research-expansions.md Part K。
//
// 张数核对（与 R4 规则单组件表、Galakta 波兰语逐张清单《Zwiastun》一致）：
//   先驱者牌堆 harbinger：64 种 / 75 张（事件 21、敌人 33、陌生人 3、物品 1、魔法物品 8、随从 4、地点 5）
//   法术牌堆 spell：        5 种 / 10 张（每种 2 张）
//   预兆牌 omen：          32 张（4 套 × 8 张：预言 + 第一至第七预兆）+ 先驱者卡 1 张（同放在 'omen'，见下）
//   地形牌 terrain：       10 种 / 10 张
//   替代结局 ending：       2 张（id 前缀 end_）
//   角色：                  3 名
//   本扩展没有冒险牌（'adventure'）。
// 卡面文字取自 talismanwiki.com 的 R4 卡牌页（经 Wayback Machine 存档），波兰语 wiki（Galakta 译本）与俄语数字版 wiki 交叉核对。
// talismanwiki 缺 17 种先驱者牌的页面：七个“征兆”、Revelations、Gates of Hell、Chaos Rift、Rain of Toads、Plague of Locusts、
//   Falling Stars、Rising Waters、Hell on Earth、Rise of the Dead、Scavenging Beasts。
//   Revelations、Gates of Hell、The Third Sign 取自规则单上的卡图文字（官方英文）；其余按波兰语页翻译、俄语页核对（⚠ 见文档）。
//   Rise of the Dead、Scavenging Beasts 的英文名取自俄语 wiki 的卡图文件名（RiseoftheDead.png、ScavengingBeasts.png）。
//
// 约定：
//   - 诅咒（Cursed）关键字：文字前加【受诅咒】（CURSED）。受诅咒的物品 / 随从必须拿取（即使已达携带上限）且不能抛弃。
//   - 力量 / 技巧敌人（四骑士、末日之兽）：either: true，str 与 craft 都有值；作为战利品可换力量或技巧。
//   - 恶魔（Demon）、亡灵（Undead）两种敌人子类型 CardSub 里还没有，暂不写 sub，记在 HARBINGER_SUBTYPE（⚠ 需要在 types.ts 加上后迁移）。
//   - “先驱者表”见 HARBINGER_CHART；“顶部预兆”= 预兆牌堆最上面那张。
//   - 先驱者卡（Harbinger sheet，放人偶、印有先驱者表）没有自己的 DeckId，和预兆牌一起放在 'omen'（id HARBINGER_SHEET_ID），
//     组预兆牌堆时按 HARBINGER_OMEN_SETS 取，不包括它。
//   - 预兆牌：卡面上的引言照译在文字开头；持续效果与立即效果没有单独标记（见文档 K.5）。
// id 约定：
//   - 预兆 id 前缀 'omen_'（避开血月的 Restless Dead、基础版法术 Destruction 等同名牌）；地形 id 前缀 'terrain_'。
//   - 与已有牌同名同效果的重印牌加 '_v'：只有地形牌 Ruins（terrain_ruins_v = 火焰之地 terrain_ruins，文字同主版图废墟格）。
//   - 其余英文同名的牌（Necropolis 地点 / 地形、Destruction 法术 / 预兆、Restless Dead 事件 / 预兆）效果都不同，各用自己的 id。

import type { CardDef, CardSub, CardType, CharacterDef, DeckId } from './types';

type Opt = Partial<Pick<CardDef, 'sub' | 'enc' | 'str' | 'craft' | 'when' | 'mods' | 'either'>>;

function c(deck: DeckId, id: string, type: CardType, name: string, en: string, copies: number, text: string, opt: Opt = {}): CardDef {
  return { id, pack: 'harbinger', deck, type, name, en, copies, text, ...opt };
}

const HB: DeckId = 'harbinger';
const SPELL: DeckId = 'spell';
const OMEN: DeckId = 'omen';
const TERRAIN: DeckId = 'terrain';
const ENDING: DeckId = 'ending';

/** 诅咒关键字（受诅咒的物品 / 随从） */
export const CURSED = '【受诅咒】';
const REMAIN = '它会留在这里，直到被杀死。';
const HE_REMAINS = '他会留在这里，直到被杀死。';
const SHE_REMAINS = '她会留在这里，直到被杀死。';
const THEY_REMAIN = '它们会留在这里，直到被杀死。';
/** 弃掉预兆牌堆最上面的预兆 */
const TOP_OMEN = '顶部预兆';
const SIGN_END = `然后弃掉${TOP_OMEN}和此牌。`;
const CHART = '在先驱者表上掷 1 颗骰';
const FULL_SPELLS = '按当前技巧将法术补满至上限';
const SPELL_IF = '获得 1 个法术（若技巧允许）';
const UNDEAD_PLUS = (n: number) => `灵体和亡灵的攻击点数 +${n}。`;
/** 掷骰最低者事件（Rain of Toads 等）：所有角色掷骰，点数最低的每名角色承受效果，然后在其中一人所在格放指定地形牌 */
const LOWEST = (effect: string, terrain: string, outro: string) =>
  `所有角色各掷 1 颗骰，点数最低的每名角色${effect}然后把地形牌“${terrain}”放到其中一名点数最低的角色所在的格子。${outro}`;

function event(id: string, name: string, en: string, copies: number, text: string): CardDef {
  return c(HB, id, 'event', name, en, copies, text, { enc: 1 });
}
/** 征兆：效果后弃掉顶部预兆和此牌 */
function sign(id: string, name: string, en: string, text: string): CardDef {
  return event(id, name, en, 1, text + SIGN_END);
}
function enemy(id: string, name: string, en: string, sub: CardSub | undefined, copies: number, stat: 'str' | 'craft', val: number, text: string): CardDef {
  return c(HB, id, 'enemy', name, en, copies, text, { ...(sub ? { sub } : {}), [stat]: val, enc: stat === 'str' ? 2 : 3 });
}
/** 力量 / 技巧敌人：遭遇编号 1，可选战斗或灵能战斗 */
function either(id: string, name: string, en: string, val: number, text: string): CardDef {
  return c(HB, id, 'enemy', name, en, 1, text, { str: val, craft: val, either: true, enc: 1 });
}
function stranger(id: string, name: string, en: string, text: string): CardDef {
  return c(HB, id, 'stranger', name, en, 1, text, { enc: 4 });
}
function object(id: string, name: string, en: string, text: string, opt: Opt = {}): CardDef {
  return c(HB, id, 'object', name, en, 1, CURSED + text, { enc: 5, ...opt });
}
function magic(id: string, name: string, en: string, text: string, opt: Opt = {}): CardDef {
  return c(HB, id, 'magic', name, en, 1, CURSED + text, { enc: 5, ...opt });
}
function follower(id: string, name: string, en: string, text: string, opt: Opt = {}): CardDef {
  return c(HB, id, 'follower', name, en, 1, CURSED + text, { enc: 5, ...opt });
}
function place(id: string, name: string, en: string, text: string): CardDef {
  return c(HB, id, 'place', name, en, 1, text, { enc: 6 });
}
function spell(id: string, name: string, en: string, copies: number, when: string, text: string): CardDef {
  return c(SPELL, id, 'spell', name, en, copies, `${when}。${text}`, { when });
}
function omen(id: string, name: string, en: string, text: string): CardDef {
  return c(OMEN, id, 'event', name, en, 1, text);
}
function terrain(id: string, name: string, en: string, text: string): CardDef {
  return c(TERRAIN, id, 'place', name, en, 1, text);
}

// ======================= 先驱者表（先驱者卡上的表） =======================
/** 先驱者表 1–6（遭遇先驱者人偶、Stars Align、Black Astrolabe 时掷 1 颗骰） */
export const HARBINGER_CHART: string[] = [
  `末日将至！弃掉${TOP_OMEN}。`,
  '厄运会找上你！抽 3 张先驱者牌，加到你所在的格子。然后遭遇你所在的格子。',
  '无处可逃！在每个冒险牌堆顶各放 1 张先驱者牌。',
  '你们是天命之人！每名角色获得 1 点命运。',
  '时间所剩无几！这个回合结束后，你可以再进行一个回合。',
  '希望尚存！从预兆弃牌堆中选择 1 张预兆，放到预兆牌堆顶。',
];
const CHART_TEXT = HARBINGER_CHART.map((t, i) => `（${i + 1}）${t.replace(/。$/, '')}`).join('');

// ======================= 地形牌（10 张） =======================
// 中文名、文字与主版图 / 林地版图上同名格子一致（废墟、符文、深渊、泥沼）
const DRAW1 = '抽 1 张牌。若此格已有牌，则不抽。';
const DRAW1_ALWAYS = '抽 1 张牌，即使此格已有牌也要抽。';
const T_BARRENS = 'terrain_barrens';
const T_BOG = 'terrain_bog';
const T_CRATER = 'terrain_crater';
const T_FLOODLAND = 'terrain_floodland';
const T_HELLPITS = 'terrain_hellpits';
const T_NECROPOLIS = 'terrain_necropolis';
const TERRAIN_DECK: CardDef[] = [
  terrain(T_BARRENS, '不毛之地', 'Barrens', '失去 1 条生命。'),
  terrain(T_BOG, '泥沼', 'Bog', DRAW1_ALWAYS + '你在此格时，你的每次掷骰结果 -1（最低为 1）。'),
  terrain('terrain_chasm', '深渊', 'Chasm', '为你自己和你的每名随从各掷 1 颗骰。为你掷出 1 或 2，失去 1 条生命；为随从掷出 1 或 2，该随从被杀死。'),
  terrain(T_CRATER, '陨坑', 'Crater', '掷 1 颗骰：（1）徒劳搜寻，失去 1 回合（2–3）余温未散，失去 1 条生命（4–5）珍贵矿石，获得 1 金币（6）奇异能量，获得 1 点力量或 1 点技巧。'),
  terrain(T_FLOODLAND, '泽国', 'Floodland', DRAW1_ALWAYS + '然后抛弃你的 1 件物品或 1 名随从。'),
  terrain(T_HELLPITS, '地狱深坑', 'Hellpits', '抽 2 张先驱者牌，即使此格已有牌也要抽。'),
  terrain(T_NECROPOLIS, '亡者之城', 'Necropolis', '把弃牌堆洗混，从中抽 3 张牌。若此格已有牌，只抽到总数为 3 张。'),
  terrain('terrain_rift', '裂隙', 'Rift', '选择本区域内的另一格，在那一格放 1 张随机地形牌。'),
  // 与火焰之地（The Firelands）的 3 张 Ruins 同名同效（talismanwiki：4 = 火焰之地 3 + 先驱者 1），按重印牌加 '_v'
  terrain('terrain_ruins_v', '废墟', 'Ruins', '抽 2 张牌。若此格已有牌，只需补足到 2 张。'),
  terrain('terrain_runes', '符文', 'Runes', DRAW1 + '\n你在此格与之战斗的任何生物，攻击骰点数 +2。'),
];

// ======================= 先驱者牌（75 张） =======================
const HARBINGER_DECK: CardDef[] = [
  // ---- 事件（21） ----
  // 规则单卡图（官方英文）
  event('revelations', '启示', 'Revelations', 2, '天堂在你面前敞开，揭示即将到来之事。查看先驱者牌堆顶的 4 张牌，以任意顺序放到任意一个冒险牌堆顶。然后弃掉此牌。'),
  event('gates_of_hell', '地狱之门', 'Gates of Hell', 2, '地狱之门被猛然打开，无数恐怖之物涌入世间。抽 3 张先驱者牌，加到这一格。然后弃掉此牌。'),
  // 以下按波兰语页翻译、俄语页核对（⚠ 见文档）
  event('chaos_rift', '混沌裂隙', 'Chaos Rift', 2, '世界在变幻。所有角色各掷 1 颗骰，点数最低的每名角色必须在自己所在的格子放 1 张随机地形牌。然后弃掉此牌。'),
  sign('first_sign', '第一征兆', 'The First Sign', '火与硫磺将降临大地，诛灭罪人。每名角色必须杀死他的 1 名随从。'),
  sign('second_sign', '第二征兆', 'The Second Sign', '天降烈焰，将吞噬贪婪者的财富。每名角色必须弃掉他的 1 件物品。'),
  // 规则单卡图（官方英文）
  sign('third_sign', '第三征兆', 'The Third Sign', '江河与泉水将变得污浊苦涩，饮用之人都会染病。每名角色失去 1 条生命。'),
  sign('fourth_sign', '第四征兆', 'The Fourth Sign', '日月将会晦暗，一切魔法随之湮灭。每名角色弃掉他的全部法术。'),
  sign('fifth_sign', '第五征兆', 'The Fifth Sign', '深渊之门将被打开，一切灾祸倾泻于世。每名角色失去他的全部命运。'),
  sign('sixth_sign', '第六征兆', 'The Sixth Sign', '恶魔将被释放，带来一切疾病与瘟疫。每名角色失去 1 点力量或 1 点技巧。'),
  sign('seventh_sign', '第七征兆', 'The Seventh Sign', '雷霆与闪电将使群山崩塌、城市沦为废墟。每名角色在自己所在的格子放 1 张随机地形牌。'),
  event('rain_of_toads', '蛙雨', 'Rain of Toads', 1, '青蛙从天而降，带来可怕的诅咒。' + LOWEST('变成蟾蜍 3 回合。', '泥沼', '随后青蛙跳进弃牌堆。')),
  event('plague_of_locusts', '蝗灾', 'Plague of Locusts', 1, '蝗虫席卷整个王国，吞噬眼前的一切。' + LOWEST('必须弃掉 1 件物品或 1 名随从。', '不毛之地', '随后蝗虫飞进弃牌堆。')),
  event('falling_stars', '星落', 'Falling Stars', 1, '群星从天而降。' + LOWEST('失去 1 条生命。', '陨坑', '随后群星在弃牌堆中熄灭。')),
  event('rising_waters', '洪水滔天', 'Rising Waters', 1, '一场大洪水淹没了整个王国。' + LOWEST('失去下一回合。', '泽国', '随后洪水流进弃牌堆。')),
  event('hell_on_earth', '人间地狱', 'Hell on Earth', 1, '地狱的腐化蔓延到整个世界。' + LOWEST('变为邪恶阵营。', '地狱深坑', '随后地狱之力退入弃牌堆。')),
  event('rise_of_the_dead', '亡者崛起', 'Rise of the Dead', 1, '被诅咒的大地再也困不住死者。把地形牌“亡者之城”放到墓地。然后每名角色必须把他的 1 张战利品放到亡者之城上，然后弃掉此牌。'),
  // talismanwiki
  event('stars_align', '星辰连珠', 'The Stars Align', 2, `天空中出现异象，智者们仰望星空，寻找答案。${CHART}，然后弃掉此牌。`),

  // ---- 敌人：力量 / 技巧（遭遇编号 1） ----
  either('horseman_of_war', '战争骑士', 'Horseman of War', 9, `若你没有击败战争骑士，每名没有护符的角色必须把他的 1 张战利品放到这一格。${HE_REMAINS}`),
  either('horseman_of_disease', '疫病骑士', 'Horseman of Disease', 9, `若你没有击败疫病骑士，每名没有护符的角色必须失去 1 点力量或 1 点技巧。${HE_REMAINS}`),
  either('horseman_of_famine', '饥荒骑士', 'Horseman of Famine', 9, `若你没有击败饥荒骑士，每名没有护符的角色必须杀死他的 1 名随从。${SHE_REMAINS}`),
  either('horseman_of_death', '死亡骑士', 'Horseman of Death', 9, `若你没有击败死亡骑士，每名没有护符的角色必须失去 1 条生命。${REMAIN}`),
  either('the_beast', '末日之兽', 'The Beast', 18, `启示录之兽已经崛起。角色必须支付 2 条生命才能进入谕令王冠。${REMAIN}`),

  // ---- 敌人：力量（遭遇编号 2） ----
  enemy('skeleton', '骷髅', 'Skeleton', undefined, 3, 'str', 1, '只要你拥有此牌作为战利品，与你进行战斗或灵能战斗的灵体和亡灵攻击点数 +1。'),
  enemy('swarm_of_flies', '蝇群', 'Swarm of Flies', 'animal', 2, 'str', 2, '密密麻麻的蝇群正给这片土地带来毁灭。只要你拥有此牌作为战利品，你的携带上限 -1。'),
  enemy('skeleton_king', '骷髅王', 'Skeleton King', undefined, 1, 'str', 3, `骷髅王统治着一个白骨与腐朽的王国。你每有 1 点战利品点数，他的攻击点数 +1。${HE_REMAINS}`),
  // talismanwiki 缺页，按波兰语页（Padlinożerne bestie）翻译、俄语页核对（⚠ 见文档）
  enemy('scavenging_beasts', '食腐兽群', 'Scavenging Beasts', 'animal', 2, 'str', 3, `这些饥饿的生物嗅到了你身上的死亡气息。当你击败它们，必须弃掉你的 1 张其他战利品。${THEY_REMAIN}`),
  enemy('possessed_cultist', '附身邪教徒', 'Possessed Cultist', 'cultist', 1, 'str', 3, `这名邪教徒被一股巨大的邪恶附身。预兆弃牌堆中每有 1 张预兆，他的攻击点数 +1。${HE_REMAINS}`),
  enemy('putrid_zombie', '腐烂僵尸', 'Putrid Zombie', undefined, 1, 'str', 3, '即使最坚忍的英雄也受不了这只丑恶生物的恶臭。只要你拥有此牌作为战利品，你就不能拥有随从。'),
  enemy('herald_of_war', '战争使者', 'Herald of War', undefined, 1, 'str', 4, `与战争使者战斗时，若你的任意一颗骰掷出 4、5 或 6，他的攻击点数 +2。${HE_REMAINS}`),
  enemy('nephilim', '拿非利人', 'Nephilim', 'monster', 1, 'str', 5, `当你击败拿非利人，选择另一名角色，他获得 1 点力量和 1 点技巧。拿非利人会留在这里，直到被杀死。`),
  enemy('bone_giant', '骸骨巨人', 'Bone Giant', undefined, 1, 'str', 5, `若你击败骸骨巨人，掷 1 颗骰。若掷出 4、5 或 6，此次攻击改为视为平局。${REMAIN}`),
  enemy('demon_of_pride', '傲慢恶魔', 'Demon of Pride', undefined, 1, 'str', 6, `当你击败傲慢恶魔，把你的全部技巧点数换成力量点数。${REMAIN}`),

  // ---- 敌人：技巧（遭遇编号 3） ----
  enemy('herald_of_death', '死亡使者', 'Herald of Death', undefined, 1, 'craft', 2, `与死亡使者进行灵能战斗时，若你的任意一颗骰掷出 1、2 或 3，失去 1 条生命。${REMAIN}`),
  enemy('demon_of_sloth', '懒惰恶魔', 'Demon of Sloth', undefined, 1, 'craft', 2, '只要你拥有此牌作为战利品，若你的移动骰掷出 1，你的回合立即结束。'),
  // 俄语页写“力量 3”，英文、波兰语页都是技巧 3、遭遇编号 3
  enemy('doomsday_prophet', '末日先知', 'Doomsday Prophet', 'cultist', 3, 'craft', 3, `小心骗子和假先知。当你击败这个敌人，掷 1 颗骰。若掷出 1 或 2，弃掉${TOP_OMEN}。${SHE_REMAINS}`),
  enemy('vengeful_ghosts', '复仇幽魂', 'Vengeful Ghosts', 'spirit', 2, 'craft', 3, '它们的死亡哀嚎永不停息。只要你拥有此牌作为战利品，你每张战利品的点数 -1。'),
  enemy('herald_of_disease', '疫病使者', 'Herald of Disease', undefined, 1, 'craft', 3, `与疫病使者进行灵能战斗时，若你的任意一颗骰掷出 1、2 或 3，失去 1 点力量或 1 点技巧。${REMAIN}`),
  enemy('herald_of_famine', '饥荒使者', 'Herald of Famine', undefined, 1, 'craft', 4, `与饥荒使者进行灵能战斗时，若你的任意一颗骰掷出 4、5 或 6，你必须杀死你的 1 名随从。${SHE_REMAINS}`),
  enemy('infernal_corruptor', '地狱腐化者', 'Infernal Corruptor', undefined, 1, 'craft', 4, `若你击败地狱腐化者，选择另一名角色，然后把你的 1 名随机随从交给该角色。${HE_REMAINS}`),
  enemy('crypt_horror', '墓穴恐魔', 'Crypt Horror', 'spirit', 1, 'craft', 4, `它承载着千年的厄运与绝望。当你击败墓穴恐魔，失去你的全部命运，并弃掉你的全部法术。${REMAIN}`),
  enemy('essence_eater', '噬魂者', 'Essence Eater', undefined, 1, 'craft', 5, `它收集了上千个灵魂的生命精华。当你击败噬魂者，其他所有角色将生命全部恢复。${REMAIN}`),
  enemy('insane_elemental', '疯狂元素', 'Insane Elemental', 'elemental', 1, 'craft', 5, `当你遭遇疯狂元素，在你所在的格子放 1 张随机地形牌。${REMAIN}`),
  enemy('demon_of_gluttony', '暴食恶魔', 'Demon of Gluttony', undefined, 1, 'craft', 6, `当你击败暴食恶魔，杀死你的全部随从，每杀死 1 名获得 1 条生命。${REMAIN}`),

  // ---- 陌生人（3） ----
  stranger('crossroads_devil', '十字路口恶魔', 'Crossroads Devil', `这个恶魔想做一笔交易。第一个拜访他并选择弃掉${TOP_OMEN}的角色，可以从以下愿望中实现两个，随后恶魔消失，前往弃牌堆：获得 1 个法术、1 金币、1 点力量、1 点技巧、1 条生命或 1 点命运；或传送到本区域内任意另一格。`),
  stranger('heretic_angel', '异端天使', 'Heretic Angel', `一位来自天堂的叛离者企图干涉命运。掷 1 颗骰：（1）弃掉${TOP_OMEN}（2）失去 1 条生命或 1 点命运（3）变为邪恶阵营（4）变为善良阵营（5）获得 1 条生命和 1 点命运（6）把预兆弃牌堆顶的预兆放回预兆牌堆顶，然后弃掉此牌。`),
  stranger('angelic_messenger', '天使信使', 'Angelic Messenger', '一位天堂的仆从前来助你。你可以选择恢复 2 条生命，或从预兆弃牌堆中选择 1 张预兆放到预兆牌堆顶。若你选择把预兆放到预兆牌堆顶，天使随后升入弃牌堆。'),

  // ---- 物品（1，受诅咒） ----
  object('the_apocrypha', '伪经', 'The Apocrypha', `当${TOP_OMEN}被弃掉时，失去 1 条生命，以及 1 点力量或 1 点技巧。若最后一张预兆被弃掉，你赢得游戏（而不是输掉）。`),

  // ---- 魔法物品（8，全部受诅咒） ----
  // 规则单卡图有“（最低为 1）”，talismanwiki 页面漏了
  magic('forbidden_tome', '禁忌典籍', 'Forbidden Tome', `你每有 1 个法术，你的生命值和命运值就 -1（最低为 1）。在你的回合开始时，${FULL_SPELLS}。`),
  magic('flail_of_blood', '鲜血连枷', 'Flail of Blood', '战斗中你必须掷 2 颗骰，以两者之和作为你的攻击骰点数。若掷出对子，你自动落败。', { sub: 'weapon' }),
  magic('worldeater_box', '噬界之匣', 'Worldeater Box', '当你的移动骰掷出 1，在你所在的格子放 1 张随机地形牌。然后你必须留在原格并遭遇它，而不是正常移动。'),
  magic('key_to_hades', '冥府之钥', 'Key to Hades', '游戏中每有 1 名角色，你的生命值 +2。每当另一名角色失去生命，你失去 1 条生命。每当另一名角色获得或恢复生命，你可以恢复 1 条生命。'),
  magic('black_astrolabe', '黑色星盘', 'Black Astrolabe', '你可以无视任何预兆牌的效果。你在自己的回合中第一次抽到事件时，在先驱者表上掷骰，点数 -1（最低为 1）。'),
  magic('armour_of_humility', '谦卑之甲', 'Armour of Humility', '若你在战斗中落败并刚失去 1 条生命，可以掷 1 颗骰。若掷出 3、4、5 或 6，盔甲保护了你，你没有失去那条生命，但仍然输掉这场战斗。每当你赢得一场战斗，除非支付 1 点命运，否则失去 1 条生命。', { sub: 'armour' }),
  magic('cursed_talisman', '受诅咒的护符', 'Cursed Talisman', '只有拥有一张传说中的护符，你才能进入烈焰谷。你在矿坑和地穴掷骰时，结果 +3。'),
  magic('ancient_calendar', '古历', 'Ancient Calendar', `每当你抽到事件，你可以把先驱者移到任意一处有角色的格子，代替正常移动先驱者。每当${TOP_OMEN}被弃掉，你必须失去 1 回合。`),

  // ---- 随从（4，全部受诅咒） ----
  follower('white_maiden', '白衣少女', 'White Maiden', '你的技巧 +2。每当你收下 1 名随从（白衣少女除外），失去 1 条生命。', { mods: { craft: 2 } }),
  follower('black_squire', '黑衣侍从', 'Black Squire', '你的力量 +2。你必须支付 1 点命运才能拿取物品。', { mods: { str: 2 } }),
  follower('witch_cat', '女巫之猫', 'Witch Cat', '在你的回合开始时，你可以恢复 1 点命运。若你花费命运重掷骰子且掷出 1，你变成一只黏糊糊的小蟾蜍 3 回合。'),
  follower('anathema_priest', '被逐教士', 'Anathema Priest', '祈祷掷骰后，你可以把点数加至多 2。每当你拜访礼拜堂，失去 1 点命运。每当你拜访墓地，失去 1 条生命。'),

  // ---- 地点（5） ----
  place('stones_of_time', '时光之石', 'Stones of Time', '这些石头承载着未来与过去的重量。你可以弃掉此牌，把预兆弃牌堆顶的预兆放回预兆牌堆顶。若你这样做，把先驱者弃牌堆洗回先驱者牌堆。'),
  place('altar_of_greed', '贪婪祭坛', 'Altar of Greed', `当你拜访祭坛，你可以失去 1 条生命，从另一名角色处拿走 1 件物品或他的全部金币。若你这样做，弃掉${TOP_OMEN}和贪婪祭坛。`),
  place('altar_of_desire', '欲望祭坛', 'Altar of Desire', `当你拜访祭坛，你可以失去 1 条生命，从另一名角色处拿走 1 名随从。若你这样做，弃掉${TOP_OMEN}和欲望祭坛。`),
  place('altar_of_wrath', '愤怒祭坛', 'Altar of Wrath', `当你拜访祭坛，你可以失去 1 条生命，迫使另一名角色失去 2 条生命。若你这样做，弃掉${TOP_OMEN}和愤怒祭坛。`),
  place('altar_of_envy', '嫉妒祭坛', 'Altar of Envy', `当你拜访祭坛，你可以失去 1 条生命，迫使另一名角色失去 1 点力量或 1 点技巧。若你这样做，获得 1 点力量或 1 点技巧，并弃掉${TOP_OMEN}和祭坛。`),
];

// ======================= 法术（10 张） =======================
const SPELL_DECK: CardDef[] = [
  spell('augury', '预卜术', 'Augury', 2, '在你的回合中随时对自己施放', '查看任意一个牌堆顶的 4 张牌，然后以任意顺序放回该牌堆顶。'),
  spell('dark_binding', '黑暗束缚', 'Dark Binding', 2, '在另一名角色掷出移动骰之后、移动之前对其施放', '由你决定该角色的移动方向，并且你可以让他在这次移动途中的任意一格结束移动。'),
  spell('dispellation', '驱散术', 'Dispellation', 2, '在另一名角色施放法术时对其施放', '抵消该法术的效果，除非该角色弃掉他的 1 件魔法物品。'),
  spell('sacred_offering', '神圣献祭', 'Sacred Offering', 2, '在你的回合开始时对自己施放', '弃掉你的 1 件魔法物品或 1 名随从，将生命全部恢复或将命运全部恢复。'),
  spell('terra_shift', '地貌转移', 'Terra Shift', 2, '对刚完成移动的角色施放', '选择该角色所在区域内的一格，把那一格的所有地形牌和冒险牌移到该角色所在的格子。'),
];

// ======================= 预兆牌（4 套 × 8 张）与先驱者卡 =======================
const OMEN_DECK: CardDef[] = [
  // ---- 亡者崛起（The Rise of the Dead） ----
  omen('omen_prophecy_rise_of_the_dead', '预言：亡者崛起', 'The Rise of the Dead', '我看见黑暗。死亡环绕着我。我看见生命之光一盏接一盏地熄灭。我看见湮灭之门洞开，放出受诅咒者饱受折磨的灵魂。生者将向死亡屈服，唯有死者将统治一切。'),
  omen('omen_restless_dead', '躁动的亡者', 'Restless Dead', `黑暗的灵体愈发强大，行尸当着那些曾轻易击败它们的人狂笑。${UNDEAD_PLUS(1)}每张灵体和亡灵战利品的点数 +1。`),
  omen('omen_burial_mounds', '坟冢', 'Burial Mounds', `坟墓遍布大地，亡灵生物肆虐乡野。${UNDEAD_PLUS(1)}每当有角色击败灵体或亡灵，他可以抽冒险牌堆顶的 5 张牌，拿走其中 1 件他选择的物品，弃掉其余的牌。`),
  omen('omen_open_graves', '洞开的坟墓', 'Open Graves', `一股黑暗力量在世界边缘聚集，召唤躁动的亡者从坟墓中爬起。${UNDEAD_PLUS(1)}弃掉每个冒险牌堆顶的 10 张牌。然后从当前回合的角色开始按顺时针方向，每名角色可以从任意弃牌堆中拿走 1 件物品或 1 名随从（由他选择）。`),
  omen('omen_spiteful_ghosts', '怨毒的鬼魂', 'Spiteful Ghosts', `亡者的灵魂变得愤怒而残忍。${UNDEAD_PLUS(1)}每当有角色在战斗或灵能战斗中击败灵体或亡灵，他必须弃掉它，而不是作为战利品拿走。`),
  omen('omen_the_dead_rise', '死者复起', 'The Dead Rise', `大地裂开，早已死去的敌人再次复起，向杀死它们的人复仇。${UNDEAD_PLUS(1)}每当有角色被要求抽冒险牌，他必须额外从弃牌堆中随机抽 1 张牌。`),
  omen('omen_spreading_death', '蔓延的死亡', 'Spreading Death', `让死者复起的诅咒如今开始找上生者。死者统治这个世界只是时日问题。${UNDEAD_PLUS(2)}每名角色必须抛弃他的全部随从。陌生人和随从上的所有文字都被忽略，改为视为遭遇编号 2、力量 3 的“敌人－亡灵”。`),
  omen('omen_undead_hordes', '亡灵大军', 'Undead Hordes', '生者寥寥无几、四散各处，横行的死者要吞噬每一点残存的生命之火。所有敌人都视为“敌人－亡灵”，攻击点数 +2。弃掉所有区域中正面朝上的陌生人和随从。然后拿出所有弃牌堆中的全部敌人，洗混后放到各自牌堆的顶部。'),

  // ---- 星辰连珠（The Stars Align） ----
  omen('omen_prophecy_stars_align', '预言：星辰连珠', 'The Stars Align', '一、第四纪元，刻耳柏洛斯之星将与王冠与权杖星座连成一线。魔法将如洪水般涌动，即使最简单的生物也能驾驭它的力量。二、刻耳柏洛斯之星将吞噬王冠与权杖星座。群星熄灭之时，魔法也将从世间消退。三、没有魔法，世界将枯萎死去。每一只动物、每一株植物、每一个男人和女人。第四纪元就此终结。'),
  omen('omen_the_conjunction', '合相', 'The Conjunction', `群星的一次大合相使魔法在大地上奔涌。每名角色的法术上限 +1。每名角色${SPELL_IF}。`),
  omen('omen_mysterious_knowledge', '神秘知识', 'Mysterious Knowledge', `奥秘的公式完整地浮现在最普通的人的脑海中。这片土地上的所有居民都为触手可及的魔法而欣喜。每名角色的法术上限 +1。每名角色${FULL_SPELLS}。`),
  omen('omen_power_overwhelming', '力量满溢', 'Power Overwhelming', `合相达到顶峰，魔法浸透大地。善良者与邪恶者都运用新得的力量，伟大的奇迹与更可怕的暴行随处可见。每名角色的法术上限 +2。角色施放法术后，立即${SPELL_IF}。`),
  omen('omen_arcane_feedback', '奥术反噬', 'Arcane Feedback', '魔法的潮汐开始涨落不定，即使最简单的咒语也变得反复无常而危险。每名角色的法术上限 +2。每当有角色施放法术，他必须失去 1 条生命或 1 点命运。'),
  omen('omen_burnt_away', '焚尽', 'Burnt Away', '合相结束，它带来的潜藏魔力在一场诡异的大火中燃起，给所有修习奥术的人带来死亡与苦难。每名角色的法术上限 +1。每名角色每有 1 个法术就失去 1 条生命，然后弃掉他的全部法术。'),
  omen('omen_fleeting_magic', '消逝的魔法', 'Fleeting Magic', '正如先知们所预言，魔法从这片土地上消退。能驾驭奥秘咒语的人寥寥无几，古老的遗物也失去了大半力量。每名角色的法术上限 -1。每名角色只能拥有 1 件魔法物品。'),
  omen('omen_world_without_magic', '没有魔法的世界', 'A World Without Magic', '魔法已完全从世间消失，如今每一个生灵枯萎死去只是时间问题。角色不能获得法术，也不能拥有魔法物品。内域中除危难平原和谕令王冠以外的所有格子都视为空白格。每名角色弃掉他的全部法术和魔法物品。'),

  // ---- 破碎世界（The Shattered World） ----
  omen('omen_prophecy_shattered_world', '预言：破碎世界', 'The Shattered World', '高地的部落中流传着一个传说：世界是一条冰川，沿着时间之山缓缓滑向重生之洋。起初世界寒冷而僵硬，但随着它不断下降，变得流动而迅捷，生命也变得激动人心、美妙非凡。可正如所有冰川一样，终有一天它会变得太暖。冰面将会开裂，巨大的裂隙将把世界分成许多碎片。据说有些碎片会幸存下来，在无尽的大海上永远漂流。'),
  omen('omen_tear_in_the_world', '世界的裂口', 'Tear in the World', '你头顶的天空被撕裂，你惊恐地看着家园消失，被陌生而怪异的地形取代。每名角色必须在自己所在的格子放 1 张随机地形牌。'),
  omen('omen_cracks_appear', '裂痕显现', 'Cracks Appear', '天空的裂缝向外蔓延，地貌毫无征兆地变幻，现实摇摇欲坠。当角色的移动骰掷出 1，他在自己所在的格子放 1 张随机地形牌。然后他必须留在原格并遭遇它，而不是正常移动。'),
  omen('omen_the_earth_quakes', '大地震动', 'The Earth Quakes', '不断变化的地貌带来的压力引发了一场灾难性的地震，在每个区域散播死亡与毁灭。弃掉所有区域中正面朝上的冒险牌。若角色所在的格子有正面朝上的冒险牌，他所在格每有 1 张牌因此被弃掉，他就失去 1 条生命。'),
  omen('omen_broken_worlds', '破碎的世界', 'Broken Worlds', '现实的裂痕不断扩大，世界变得陌生而支离破碎。每当有角色停在有地形牌的格子，他在离此最近的没有地形牌的格子放 1 张随机地形牌。若有 2 格距离相同，由该角色选择。'),
  omen('omen_civilization_falls', '文明陷落', 'Civilization Falls', '文明的堡垒无法在不断加剧的毁灭中幸存。在酒馆、村庄、墓地、礼拜堂、城市、神殿和城堡各放 1 张随机地形牌。'),
  omen('omen_growing_chaos', '混沌加剧', 'Growing Chaos', '陌生的新大地开始震颤、开裂。这个世界已鲜有安全之地。若角色在有地形牌的格子结束他的回合，他失去 1 条生命。'),
  // 英文“not in the Inner Region or containing a Terrain card”有歧义，按波兰语页：内域以外、且没有地形牌的格子
  omen('omen_shards_of_the_old_world', '旧世界的碎片', 'Shards of the Old World', `现实迷失在不断变幻的世界的混沌之中。偶尔出现的避难之所，是零散幸存者仅有的希望。内域以外、且没有地形牌的每一格，文字都替换为：“失去 1 条生命，然后${DRAW1}”`),

  // ---- 末日审判（Armageddon） ----
  omen('omen_prophecy_armageddon', '预言：末日审判', 'Armageddon', '我看见天堂之门在我面前敞开，一位正义之光的存在降临。他被授予神圣审判的七印与宇宙平衡之秤。他举起天秤，我看见邪恶重重压在秤上，便知审判之时已到。'),
  omen('omen_doom', '厄运', 'Doom', '第一印被揭开，震耳欲聋的雷声驱散了希望。与先驱者在同一区域的每名角色必须失去 1 点命运。每当有角色击败另一名角色，他可以恢复 1 点命运。'),
  omen('omen_plague', '瘟疫', 'Plague', '第二印被揭开，一个生物骑着白马出现，世间所有的瘟疫都交给了他。与先驱者在同一区域的每名角色必须失去 1 条生命。每当有角色击败另一名角色，他可以恢复 1 条生命。'),
  omen('omen_war', '战争', 'War', '第三印被揭开，一个骑着红马的生物从深渊中出现，带来了战争与杀戮。弃掉与先驱者在同一区域的所有正面朝上的冒险牌，每弃掉 1 张就抽 1 张先驱者牌补上。每当有角色被另一名角色击败，他必须失去 1 条生命。'),
  omen('omen_famine', '饥荒', 'Famine', '看哪，第四印被揭开，一位骑士骑着黑马而来。她一手拿着天平，给世界带来饥荒。与先驱者在同一区域的每名角色必须失去 1 点力量或 1 点技巧。每当有角色击败另一名角色，他可以获得 1 点力量或 1 点技巧。'),
  omen('omen_death', '死亡', 'Death', '第五印被揭开，一个裹着寿衣的身影骑着灰白马出现，给世界带来死亡与苦难。与先驱者在同一区域的每名角色必须随机杀死他的 1 名随从。每当有角色被另一名角色击败，他必须杀死他的 1 名随从。'),
  omen('omen_destruction', '毁灭', 'Destruction', '第六印被揭开，世间的财富消融殆尽，人们珍视的一切都化为尘土。与先驱者在同一区域的每名角色必须随机弃掉他的 1 件物品。每当有角色被另一名角色击败，他必须弃掉他的 1 件物品。'),
  omen('omen_armageddon', '末日审判', 'Armageddon', '第七印被揭开，天空像书卷一样卷起，群星从天而降。世界的末日已经来临，无人能够逃脱。每当有角色被要求抽冒险牌，他必须改抽先驱者牌。'),
];

/** 先驱者卡（Harbinger sheet）：放先驱者人偶、印有先驱者表。和预兆牌放在一起，不进预兆牌堆 */
export const HARBINGER_SHEET_ID = 'harbinger_npc';
const SHEET: CardDef[] = [
  c(OMEN, HARBINGER_SHEET_ID, 'event', '先驱者', 'Harbinger', 1,
    '开局把先驱者人偶放在先驱者卡上。内域以外的角色抽到事件后，把先驱者移到该角色所在的格子。' +
    `每当${TOP_OMEN}被弃掉，在结算完预兆牌堆中的下一张预兆之后，把先驱者移回此卡。` +
    '每当与先驱者在同一区域的角色被版图格子指示抽牌，他必须改抽先驱者牌。' +
    `先驱者表：当你停在有先驱者的格子，不遭遇该格或该格的角色，而是必须遭遇先驱者：把他移到内域以外的任意另一格，然后掷 1 颗骰：${CHART_TEXT}。`),
];

// ======================= 替代结局（2 张） =======================
const REQUIRES_REST = '使用此替代结局时，必须同时使用先驱者扩展的其余部分。';
/** 末日王冠：独自在谕令王冠上的角色每回合开始时掷 1 颗骰 */
export const ARMAGEDDON_CROWN_CHART: string[] = [
  '从预兆弃牌堆中选择 1 张预兆，放到预兆牌堆顶。',
  '所有角色失去 1 条生命。',
  '所有角色失去 1 条生命。',
  `弃掉${TOP_OMEN}。`,
  `弃掉${TOP_OMEN}。`,
  `弃掉${TOP_OMEN}。`,
];
const ENDINGS: CardDef[] = [
  // talismanwiki “Variant: Standard”（没有明置 / 暗置图标，两种变体都可用）
  c(ENDING, 'end_armageddon_crown', 'event', '末日王冠', 'Armageddon Crown', 1,
    REQUIRES_REST +
    '若角色在谕令王冠上且没有其他角色在场，他必须在自己每个回合开始时为末日王冠掷 1 颗骰：' +
    `（1）${ARMAGEDDON_CROWN_CHART[0].replace(/。$/, '')}（2–3）${ARMAGEDDON_CROWN_CHART[1].replace(/。$/, '')}（4–6）${ARMAGEDDON_CROWN_CHART[3].replace(/。$/, '')}。` +
    // 这一条只见于波兰语页（talismanwiki、俄语页都没有，⚠ 见文档）
    '若角色在回合开始时与另一名角色同在谕令王冠上，他必须攻击该角色，而不是为末日王冠掷骰。' +
    '当有角色在谕令王冠上时，任何角色被版图格子指示抽冒险牌时，必须改抽先驱者牌。' +
    '若最后一张预兆被弃掉，谕令王冠上的所有角色获胜！最后存活的角色获胜！'),
  // 明置（Revealed）
  c(ENDING, 'end_of_days', 'event', '末日', 'End of Days', 1,
    REQUIRES_REST +
    '开局时，把以下先驱者牌放在一旁：末日之兽、战争骑士、疫病骑士、饥荒骑士、死亡骑士、疫病使者、战争使者、饥荒使者和死亡使者。' +
    '把末日之兽放在谕令王冠上。然后把其余几张牌洗混，在城市、村庄、墓地、礼拜堂、术士洞穴、神殿、城堡和威能之门各正面朝上放 1 张随机的牌。' +
    '除非在战斗或灵能战斗中，末日之兽不能被杀死、移动或弃掉。' +
    `谕令王冠上的角色必须以战斗或灵能战斗与末日之兽交战。若角色被末日之兽击败，他必须弃掉${TOP_OMEN}，而不是失去 1 条生命。` +
    '杀死末日之兽的角色赢得游戏！'),
];

export const HARBINGER_CARDS: CardDef[] = [...HARBINGER_DECK, ...SPELL_DECK, ...OMEN_DECK, ...SHEET, ...TERRAIN_DECK, ...ENDINGS];

/** 明置专用的结局（左上角印有明置图标，暗置变体要移除） */
export const HARBINGER_REVEALED_ONLY: string[] = ['end_of_days'];
/** 暗置专用的结局（末日王冠是“标准”结局，两种变体都可用） */
export const HARBINGER_HIDDEN_ONLY: string[] = [];
/** 结局需要同时启用的扩展（pack id） */
export const HARBINGER_ENDING_REQUIRES: Record<string, string[]> = {
  end_armageddon_crown: ['harbinger'],
  end_of_days: ['harbinger'],
};

// ======================= 预兆牌堆 =======================
export type OmenSet = 'rise_of_the_dead' | 'stars_align' | 'shattered_world' | 'armageddon';
/** 预兆套的中文名 */
export const HARBINGER_OMEN_SET_NAMES: Record<OmenSet, string> = {
  rise_of_the_dead: '亡者崛起',
  stars_align: '星辰连珠',
  shattered_world: '破碎世界',
  armageddon: '末日审判',
};
/**
 * 四套预兆。开局选 1 套，正面朝上叠成预兆牌堆：第七预兆在最下，预言在最上。
 * 数组顺序 = 牌堆从上到下：[预言, 第一预兆, …, 第七预兆]。
 */
export const HARBINGER_OMEN_SETS: Record<OmenSet, string[]> = {
  rise_of_the_dead: OMEN_DECK.slice(0, 8).map((x) => x.id),
  stars_align: OMEN_DECK.slice(8, 16).map((x) => x.id),
  shattered_world: OMEN_DECK.slice(16, 24).map((x) => x.id),
  armageddon: OMEN_DECK.slice(24, 32).map((x) => x.id),
};
/** 每套预兆张数（预言 + 7 张预兆）。预兆牌堆没有牌时，游戏结束，所有角色都输了 */
export const HARBINGER_OMEN_STACK_SIZE = 8;

// ======================= 其他规则常量 =======================
/** 卡面印有【受诅咒】关键字的物品 / 随从 */
export const HARBINGER_CURSED: string[] = HARBINGER_CARDS.filter((x) => x.text.startsWith(CURSED)).map((x) => x.id);
/** 力量 / 技巧敌人 */
export const HARBINGER_STR_CRAFT: string[] = HARBINGER_CARDS.filter((x) => x.either).map((x) => x.id);
/** CardSub 里还没有的敌人子类型：恶魔（Demon）、亡灵（Undead） */
export const HARBINGER_SUBTYPE: Record<string, 'demon' | 'undead'> = {
  horseman_of_war: 'demon', horseman_of_disease: 'demon', horseman_of_famine: 'demon', horseman_of_death: 'demon', the_beast: 'demon',
  herald_of_war: 'demon', herald_of_death: 'demon', herald_of_disease: 'demon', herald_of_famine: 'demon',
  demon_of_pride: 'demon', demon_of_sloth: 'demon', demon_of_gluttony: 'demon', infernal_corruptor: 'demon', essence_eater: 'demon',
  skeleton: 'undead', skeleton_king: 'undead', putrid_zombie: 'undead', bone_giant: 'undead',
};
/** 地形牌 id */
export const HARBINGER_TERRAIN: string[] = TERRAIN_DECK.map((x) => x.id);
/** 与版图格子同名同文字的地形牌 → 格子种类（主版图 board.ts；泥沼是林地版图 woodland-board.ts 的 bog） */
export const HARBINGER_TERRAIN_KIND: Record<string, string> = {
  terrain_bog: 'bog',
  terrain_chasm: 'chasm',
  terrain_ruins_v: 'ruins',
  terrain_runes: 'runes',
};
/** 指定放哪张地形牌的事件 */
export const HARBINGER_EVENT_TERRAIN: Record<string, string> = {
  rain_of_toads: T_BOG,
  plague_of_locusts: T_BARRENS,
  falling_stars: T_CRATER,
  rising_waters: T_FLOODLAND,
  hell_on_earth: T_HELLPITS,
  rise_of_the_dead: T_NECROPOLIS,
};
/** 亡者崛起（事件）：亡者之城放在墓地 */
export const RISE_OF_THE_DEAD_SPACE = 'o2';
/** 文明陷落（预兆）：酒馆、村庄、墓地、礼拜堂、城市、神殿、城堡 */
export const CIVILIZATION_FALLS_SPACES: string[] = ['o18', 'o0', 'o2', 'o6', 'o12', 'm12', 'm15'];
/** 末日（结局）：开局放在一旁的 9 张先驱者牌（末日之兽放王冠，其余 8 张随机放到 END_OF_DAYS_SPACES） */
export const END_OF_DAYS_BEAST = 'the_beast';
export const END_OF_DAYS_SET_ASIDE: string[] = [
  'the_beast', 'horseman_of_war', 'horseman_of_disease', 'horseman_of_famine', 'horseman_of_death',
  'herald_of_disease', 'herald_of_war', 'herald_of_famine', 'herald_of_death',
];
/** 末日（结局）：城市、村庄、墓地、礼拜堂、术士洞穴、神殿、城堡、威能之门 */
export const END_OF_DAYS_SPACES: string[] = ['o12', 'o0', 'o2', 'o6', 'm8', 'm12', 'm15', 'm0'];
/** 末日之兽：进入谕令王冠要支付的生命 */
export const BEAST_CROWN_COST = 2;
/** 飞升神祇开局的神赐张数（面朝下的法术，不算法术、不占法术上限） */
export const ASCENDANT_DIVINE_GIFTS = 4;
/** 属性随资源变化的角色（卡面印“*”）：天界使者技巧 = 当前命运；附身者力量 = 当前生命 */
export const HARBINGER_STAT_FROM: Record<string, { str?: 'life'; craft?: 'fate' }> = {
  celestial: { craft: 'fate' },
  possessed: { str: 'life' },
};

// ======================= 角色（3） =======================
export const HARBINGER_CHARACTERS: CharacterDef[] = [
  {
    id: 'ascendant_divine', pack: 'harbinger', name: '飞升神祇', en: 'Ascendant Divine',
    str: 3, craft: 3, life: 4, fate: 3, align: 'neutral', start: 'm12', spells: 0,
    abilities: [
      `你开局时有 ${ASCENDANT_DIVINE_GIFTS} 张面朝下放在角色卡上的法术，它们是你的神赐。神赐在其他效果中不算作法术，也不计入你的法术上限。`,
      '每当你获得力量或技巧，且角色卡上的神赐不超过 4 张，拿法术牌堆顶的 1 张牌加入角色卡上的神赐。',
      '每轮一次，你可以把 1 张神赐当作法术施放；它在其他效果中不算作法术，也不计入你每回合可施放法术的上限。',
      '在你的回合开始时，你可以弃掉 1 张神赐来抽 1 个法术。',
    ],
  },
  {
    // 技巧印“*”：等于当前命运（数据记开局值 4）
    id: 'celestial', pack: 'harbinger', name: '天界使者', en: 'Celestial',
    str: 4, craft: 4, life: 4, fate: 4, align: 'good', start: 'o6', spells: 0,
    abilities: [
      '你始终是善良阵营。若有效果会把你的阵营变为中立，忽略它；若有效果会把你的阵营变为邪恶，忽略它并失去 1 条生命。',
      '你的技巧值等于你当前的命运。',
      '你祈祷掷骰后，可以无视结果，改为恢复 1 点命运。',
      '每当你获得 1 条或更多生命，你可以获得 1 点命运。每当你恢复 1 条或更多生命，你可以恢复 1 点命运。',
      '你攻击邪恶或中立阵营的角色时，可以选择进行灵能战斗；被其他角色攻击时不能这样做。若你获胜，你必须从落败者处拿走 1 点命运，代替通常的奖励。',
    ],
  },
  {
    // 力量印“*”：等于当前生命（数据记开局值 5）
    id: 'possessed', pack: 'harbinger', name: '附身者', en: 'Possessed',
    str: 5, craft: 2, life: 5, fate: 2, align: 'evil', start: 'o2', spells: 0,
    abilities: [
      '你始终是邪恶阵营。若有效果会把你的阵营变为中立，忽略它；若有效果会把你的阵营变为善良，忽略它并失去 1 条生命。',
      '你的力量值等于你当前的生命。',
      '每当你在战斗中击败敌人，你可以恢复 1 条生命。',
      // 按规则单卡图；talismanwiki 写作“可以弃掉……若这样做，可以恢复 1 条生命”
      '在你的回合开始时，你可以蹂躏你所在格的 1 张陌生人或地点：弃掉那张牌，并恢复 1 条生命。',
    ],
  },
];
