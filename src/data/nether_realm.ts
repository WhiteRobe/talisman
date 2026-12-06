// 扩展：The Nether Realm（冥界，2013/14，FFG 按需印刷卡牌包；2019 年 Pegasus 与 The Deep Realms 合并重印为 The Lost Realms）。
// 来源：docs/research-expansions.md Part N（N.1–N.4）。
//
// 张数核对（与 POD 规则单、Lost Realms 规则单组件表、Galakta 波兰语逐张清单《Puszka Pandory》一致）：
//   冥界牌堆 'nether'：36 种 / 36 张（每种 1 张）
//     事件 6、随从 2、敌人 28（龙 8、灵体 8、怪物 8、构装体 3、邪教徒 1）
//   替代结局 ending：3 张（id 前缀 end_）：潘多拉魔盒（标准）、试炼长廊（明置）、狩猎（明置）
//   本扩展没有冒险牌、法术牌、角色、版图。
// 卡面文字：talismanwiki.com（Wayback 存档）有 19 种冥界牌 + 3 张结局的英文页；其余 17 种只有波兰语 wiki（Galakta 译本）
//   和俄语数字版 wiki，按波兰语翻译、俄语核对（⚠ 注释标出）。英文名缺页的取自俄语 wiki 的卡图文件名（NetherBane.png 等）。
//   结局文字以规则单（POD / Lost Realms）卡图为准，talismanwiki 页面缺的句子按规则单和 [PL] 补全。
//
// 冥界牌堆怎么用（规则单）：
//   - 只在使用本扩展三张替代结局之一时洗混、放在版图旁（NETHER_DECK_NEEDS_ENDING）。
//   - 适用于冒险牌的能力 / 效果，在冥界牌被抽出并放到版图上之后同样适用于冥界牌。
//   - 各结局如何抽冥界牌见 NETHER_ENDING_RULES。
// 约定：
//   - 结局卡上带星标（★，影响所有角色，不论身处哪个区域）的条目：规则单文本里这些条目前有图标占位（缩进），据此推断（⚠ 见文档）。
//   - 数值由掷骰 / 对手决定的敌人（拟形怪、梦魇、换生灵、变形怪、冥界魔像、血肉魔像）：str / craft 写 0 或下限 1，
//     规则见 NETHER_VARIABLE_STAT、NETHER_FORMS。
// id 约定：
//   - 与已收录扩展同名同效的重印牌加 '_n'（中文名 / 文字 / 数值直接取自原牌，NETHER_REPRINTS）：
//     Basilisk、Fate Bound（冰霜之地）；Flesh Golem、Sepulchre Spectre（血月）；Wrathborn Witch、Dark Fey、Deathstalker（圣池）；
//     Nightmare（收割者）；Mimic（地下城）；Mist Dragon、Nether Drake、Dragon Toad、Storm Dragon（龙）。
//     ⚠ kindOf()（src/engine/stats.ts）需要把 '_n' 加进重印后缀。

import type { CardDef, CardSub, CardType, DeckId } from './types';
import { BLOOD_MOON_CARDS } from './blood_moon';
import { DRAGON_CARDS } from './dragon';
import { DUNGEON_CARDS } from './dungeon';
import { FROSTMARCH_CARDS } from './frostmarch';
import { REAPER_CARDS } from './reaper';
import { SACRED_POOL_CARDS } from './sacred_pool';

const PACK = 'nether_realm';
const NETHER: DeckId = 'nether';
const ENDING: DeckId = 'ending';

type Opt = Partial<Pick<CardDef, 'sub' | 'enc' | 'str' | 'craft'>>;

function c(deck: DeckId, id: string, type: CardType, name: string, en: string, text: string, opt: Opt = {}): CardDef {
  return { id, pack: PACK, deck, type, name, en, copies: 1, text, ...opt };
}

const REMAIN = '它会留在这里，直到被杀死。';
const HE_REMAINS = '他会留在这里，直到被杀死。';
/** 喷吐：与龙扩展（dragon.ts）同一句式 */
const BREATH = (psychic: boolean, rest: string) => `在你与这条龙${psychic ? '灵能战斗' : '战斗'}之前，它先喷吐一次：${rest}`;
/** 星标：影响所有角色，不论身处哪个区域 */
const STAR = '★';

function event(id: string, name: string, en: string, text: string): CardDef {
  return c(NETHER, id, 'event', name, en, text, { enc: 1 });
}
function enemy(id: string, name: string, en: string, sub: CardSub, stat: 'str' | 'craft', val: number, text: string): CardDef {
  return c(NETHER, id, 'enemy', name, en, text, { sub, [stat]: val, enc: stat === 'str' ? 2 : 3 });
}
function follower(id: string, name: string, en: string, text: string): CardDef {
  return c(NETHER, id, 'follower', name, en, text, { enc: 1 });
}

/** 与已收录扩展同名同效的重印牌：中文名、文字、数值、遭遇编号照抄原牌，只换 id / 扩展 / 牌堆 / 张数 */
export function reprintOf(src: CardDef[], srcId: string, id: string, pack: string, deck: DeckId): CardDef {
  const o = src.find((x) => x.id === srcId);
  if (!o) throw new Error(`reprint source not found: ${srcId}`);
  const { needsBoard: _nb, price: _p, when: _w, ...rest } = o;
  return { ...rest, id, pack, deck, copies: 1 };
}
const R = (src: CardDef[], srcId: string) => reprintOf(src, srcId, `${srcId}_n`, PACK, NETHER);

// ======================= 冥界牌（36） =======================
const NETHER_DECK: CardDef[] = [
  // ---- 事件（6） ----
  event('aerochanter', '风咒师', 'Aerochanter',
    '风咒师召来一场可怕的暴风。你必须弃掉你的全部法术，然后本区域内的所有角色各失去 1 条生命。随后弃掉此牌。'),
  // ⚠ 下面三张只有 [PL] / [RU]
  event('hydrochanter', '水咒师', 'Hydrochanter',
    '水咒师召来一场毁灭性的洪水。你必须弃掉你的全部随从，然后本区域内的所有角色各失去 1 条生命。随后弃掉此牌。'),
  event('pyrochanter', '火咒师', 'Pyrochanter',
    '火咒师召来一场可怕的火焰风暴。你必须弃掉你的全部物品，然后本区域内的所有角色各失去 1 条生命。随后弃掉此牌。'),
  event('necrochanter', '死咒师', 'Necrochanter',
    '死咒师召来一团腐蚀性的毒云，笼罩了所有区域。所有角色各失去 1 条生命。随后弃掉此牌。'),
  // ⚠ [PL] / [RU]
  event('goblin_baby', '哥布林婴儿', 'Goblin Baby',
    '哥布林婴儿的哭声传遍了整个王国。把每个区域内的所有怪物都移到这一格。随后弃掉此牌。'),
  R(FROSTMARCH_CARDS, 'fate_bound'),

  // ---- 随从（2） ----
  // ⚠ [PL] / [RU]
  follower('nether_bane', '冥界祸灵', 'Nether Bane',
    '不管你愿不愿意，你都必须收冥界祸灵为随从。在任何战斗或灵能战斗中，它为与你交战的敌人的攻击点数 +4。若你在这场战斗中失去生命，冥界祸灵离开你，加入你左边的角色。'),
  R(SACRED_POOL_CARDS, 'deathstalker'),

  // ---- 龙（8） ----
  enemy('arcane_dragon', '奥术龙', 'Arcane Dragon', 'dragon', 'craft', 8, BREATH(true, '若你持有任何法术，失去 1 条生命。') + REMAIN),
  enemy('nether_wyrm', '冥界巨龙', 'Nether Wyrm', 'dragon', 'craft', 5,
    BREATH(true, '掷 1 颗骰，若点数小于或等于你拥有的命运标记数，失去 1 条生命。') + REMAIN),
  enemy('temple_drake', '神庙幼龙', 'Temple Drake', 'dragon', 'str', 9,
    `在你与神庙幼龙战斗之前，它索要祭品：你必须随机弃掉 1 名随从。若你没有随从，改为失去 1 条生命。${REMAIN}`),
  enemy('wrathborn_wyvern', '怒生飞龙', 'Wrathborn Wyvern', 'dragon', 'str', 5,
    `若它的攻击骰点数低于它的力量，再掷 1 颗骰，将点数加到它的攻击点数上。${REMAIN}`),
  R(DRAGON_CARDS, 'mist_dragon'),
  R(DRAGON_CARDS, 'nether_drake'),
  R(DRAGON_CARDS, 'dragon_toad'),
  R(DRAGON_CARDS, 'storm_dragon'),

  // ---- 灵体（8） ----
  enemy('boukha', '布卡', 'Boukha', 'spirit', 'craft', 8, `与阴险的布卡交战时，你不能使用任何随从。${REMAIN}`),
  // ⚠ [PL] / [RU]
  enemy('glimmer', '微光魅影', 'Glimmer', 'spirit', 'craft', 6,
    `微光魅影突然出现，在你来得及反应之前就发起攻击。与它灵能战斗时，你不能为攻击掷骰。${REMAIN}`),
  // ⚠ [PL] / [RU]
  enemy('nether_torment', '冥界苦魂', 'Nether Torment', 'spirit', 'craft', 5,
    `若你的攻击骰点数低于冥界苦魂的攻击骰点数，你被杀死。${REMAIN}`),
  // ⚠ [PL] / [RU]
  enemy('titan_wraith', '泰坦亡灵', 'Titan Wraith', 'spirit', 'craft', 13,
    `这个亡灵易受命运之力影响。你每有 1 个命运标记，可以为攻击骰 +1。${REMAIN}`),
  // ⚠ [PL] / [RU]：三种形态的名字没有英文原文
  enemy('changeling', '换生灵', 'Changeling', 'spirit', 'craft', 0,
    '掷 1 颗骰，看换生灵化作什么形态：（1–2）巫魔（智力 11）（3–4）沼泽怨鬼（智力 9）（5–6）附身幽影（智力 7）。' +
    `若你杀死它，获得 1 点智力，但必须弃掉它，不能作为战利品保留。${REMAIN}`),
  R(BLOOD_MOON_CARDS, 'sepulchre_spectre'),
  R(REAPER_CARDS, 'nightmare'),
  R(SACRED_POOL_CARDS, 'dark_fey'),

  // ---- 怪物（8） ----
  enemy('atlas_ogre', '擎天食人魔', 'Atlas Ogre', 'monster', 'str', 12,
    `这头食人魔易受命运之力影响。你每有 1 个命运标记，可以为攻击骰 +1。${REMAIN}`),
  enemy('blink', '闪袭怪', 'Blink', 'monster', 'str', 5,
    `闪袭怪从阴影中现身，在你来得及反应之前就发起攻击。你不能为攻击掷骰。${REMAIN}`),
  // ⚠ [PL] / [RU]；英文名取自俄语 wiki 卡图文件名 Crail.png（[PL] 作 Krail）
  enemy('crail', '克雷尔', 'Crail', 'monster', 'str', 7, `与无畏的克雷尔交战时，你不能使用任何物品。${REMAIN}`),
  // ⚠ [PL] / [RU]
  enemy('mist_giant', '雾巨人', 'Mist Giant', 'monster', 'str', 8,
    `在你与雾巨人战斗之前，掷 2 颗骰。你必须用较低的点数作为你的攻击骰，雾巨人用较高的点数作为它的攻击骰。${REMAIN}`),
  // ⚠ [PL] / [RU]
  enemy('nether_blight', '冥界疫魔', 'Nether Blight', 'monster', 'str', 6,
    `若你的攻击骰点数低于冥界疫魔的攻击骰点数，你被杀死。${REMAIN}`),
  // ⚠ [PL] / [RU]（[RU] 页头写“力量 12”，与卡面形态表不符，按 [PL]）
  enemy('polymorph', '变形怪', 'Polymorph', 'monster', 'str', 0,
    '掷 1 颗骰，看变形怪化作什么形态：（1–2）山丘巨人（力量 10）（3–4）冰霜食人魔（力量 8）（5–6）哥布林蛮兵（力量 6）。' +
    `若你杀死它，获得 1 点力量，但必须弃掉它，不能作为战利品保留。${REMAIN}`),
  R(FROSTMARCH_CARDS, 'basilisk'),
  R(DUNGEON_CARDS, 'mimic'),

  // ---- 构装体（3） ----
  // ⚠ [PL] / [RU]
  enemy('poldhu', '波尔杜', 'Poldhu', 'construct', 'str', 9, `与古老的波尔杜交战时，你不能使用任何法术。${HE_REMAINS}`),
  // ⚠ [PL] / [RU]
  enemy('nether_golem', '冥界魔像', 'Nether Golem', 'construct', 'craft', 1,
    `魔像的智力等于所有角色拥有的命运标记总数（至少为 1）。若你杀死魔像，将你的命运恢复至初始值，但必须弃掉他，不能作为战利品。${HE_REMAINS}`),
  R(BLOOD_MOON_CARDS, 'flesh_golem'),

  // ---- 邪教徒（1） ----
  R(SACRED_POOL_CARDS, 'wrathborn_witch'),
];

// ======================= 替代结局（3） =======================
const ENDINGS: CardDef[] = [
  // 标准（Standard）
  c(ENDING, 'end_pandoras_box', 'event', '潘多拉魔盒', "Pandora's Box",
    '使用此替代结局时，必须使用冥界牌堆。\n' +
    '一旦有角色抵达谕令王冠，其余时间里所有角色都不能恢复或获得生命，并且入口被封死：其他角色不能再进入谕令王冠。试图进入谕令王冠的角色改为被抛到危难平原。\n' +
    '角色抵达谕令王冠时，必须从冥界牌堆拿 6 张牌，场上每有 1 名其他角色再拿 6 张，在自己面前叠成一叠。\n' +
    '在他的每个回合，他必须从这叠牌顶拿 6 张，逐张对其他任意角色使用，如同该角色刚刚抽到这张牌。\n' +
    '若其他所有角色都被杀死，谕令王冠上的角色赢得游戏！\n' +
    '若这叠牌用完时仍有其他角色存活，谕令王冠上的角色被杀死，所有存活的角色共享胜利！'),
  // 明置（Revealed）
  c(ENDING, 'end_the_gauntlet', 'event', '试炼长廊', 'The Gauntlet',
    '使用此替代结局时，必须使用冥界牌堆。\n' +
    '开局时，在内域的每一格各放 1 张面朝下的冥界牌，在谕令王冠上放 2 张面朝下的冥界牌。\n' +
    `${STAR}进入内域的角色照常选择穿越内域的路线，但在遭遇每一格之前，必须先遭遇该格上的牌。\n` +
    `${STAR}若他未能成功遭遇一张牌，他的回合立即结束，并且下回合必须再次遭遇这张牌，除非他决定折返。\n` +
    `${STAR}折返的角色在返回危难平原途中无视所有冥界牌（包括危难平原上的那张）。\n` +
    `${STAR}一张牌被成功遭遇后，从冥界牌堆抽 1 张替补，面朝下放在该格，由下一个停在这一格的角色遭遇。\n` +
    `${STAR}第一个闯过试炼长廊（成功遭遇谕令王冠上的牌）并抵达谕令王冠的角色赢得游戏！`),
  // 明置（Revealed）
  c(ENDING, 'end_the_hunt', 'event', '狩猎', 'The Hunt',
    '使用此替代结局时，必须使用冥界牌堆。\n' +
    `${STAR}开局时，把此牌与冥界牌堆一起放在版图旁。\n` +
    `${STAR}每当角色要抽冒险牌时，他可以弃掉其中 1 张他不想遭遇的牌，改从冥界牌堆抽 1 张替补，并且必须遭遇这张替补牌。\n` +
    `${STAR}被击败的冥界敌人被兑换或以其他方式弃掉时，不进入弃牌堆，而是面朝下放在该角色的游戏区。\n` +
    `${STAR}若角色被杀死，他必须保留所有被他击败的冥界敌人（面朝下的和战利品）。\n` +
    `${STAR}第一个游戏区中有 4 个或更多被击败的冥界敌人（面朝下的和战利品）并抵达谕令王冠的角色赢得游戏！`),
];

export const NETHER_CARDS: CardDef[] = [...NETHER_DECK, ...ENDINGS];

// ======================= 结局 / 冥界牌堆规则常量 =======================
/** 明置专用的结局（[EN] / [PL] Variant 栏：Revealed / Jawne） */
export const NETHER_REVEALED_ONLY: string[] = ['end_the_gauntlet', 'end_the_hunt'];
/** 暗置专用的结局（潘多拉魔盒是“标准”结局，两种变体都可用） */
export const NETHER_HIDDEN_ONLY: string[] = [];
/** 冥界牌堆只在使用本扩展三张结局之一时才放上桌 */
export const NETHER_DECK_NEEDS_ENDING = true;
/** 各结局如何使用冥界牌堆 */
export const NETHER_ENDING_RULES = {
  /** 潘多拉魔盒：第一个抵达谕令王冠的角色拿 6 × 场上角色数张冥界牌，每回合拿 6 张对其他角色使用；王冠封闭；全场禁疗 */
  end_pandoras_box: { mode: 'pandora', cardsPerCharacter: 6, perTurn: 6, sealCrown: true, noHealing: true, sealedBounceTo: 'i0' },
  /** 试炼长廊：内域每格 1 张、谕令王冠 2 张面朝下冥界牌；遭遇格子前先遭遇牌；失败则回合结束、下回合重来（可折返）；成功后补 1 张 */
  end_the_gauntlet: { mode: 'gauntlet', perInnerSpace: 1, crown: 2, replaceOnSuccess: true },
  /** 狩猎：每次抽冒险牌可换掉 1 张改抽冥界牌；被击败的冥界敌人兑换 / 弃掉时面朝下留在游戏区；死亡也保留；带 4 个到王冠获胜 */
  end_the_hunt: { mode: 'swap', swapPerDraw: 1, defeatedToWin: 4, keepOnDeath: true },
} as const;
/** 结局 id → 是否需要冥界牌堆（三张都需要） */
export const NETHER_ENDING_IDS: string[] = ENDINGS.map((x) => x.id);

// ======================= 其他规则常量 =======================
/** 与已收录扩展同名同效的重印牌 → 原牌 id */
export const NETHER_REPRINTS: Record<string, string> = Object.fromEntries(
  NETHER_DECK.filter((x) => x.id.endsWith('_n')).map((x) => [x.id, x.id.slice(0, -2)]));
/** 有喷吐的龙（在灵能战斗 / 战斗之前结算；回避则不结算） */
export const NETHER_BREATH: string[] = NETHER_DECK.filter((x) => x.sub === 'dragon' && x.text.includes('先喷吐一次')).map((x) => x.id);
/** 掷 1 颗骰决定形态的敌人：下标 0..5 对应骰点 1..6 的属性值 */
export const NETHER_FORMS: Record<string, { stat: 'str' | 'craft'; values: number[]; names: string[] }> = {
  changeling: { stat: 'craft', values: [11, 11, 9, 9, 7, 7], names: ['巫魔', '巫魔', '沼泽怨鬼', '沼泽怨鬼', '附身幽影', '附身幽影'] },
  polymorph: { stat: 'str', values: [10, 10, 8, 8, 6, 6], names: ['山丘巨人', '山丘巨人', '冰霜食人魔', '冰霜食人魔', '哥布林蛮兵', '哥布林蛮兵'] },
};
/** 数值不固定的敌人：match = 等于对手总值；trophies = 等于你的战利品点数（至少 1）；fate = 所有角色命运标记总数（至少 1）；form = 见 NETHER_FORMS */
export const NETHER_VARIABLE_STAT: Record<string, 'match' | 'trophies' | 'fate' | 'form'> = {
  mimic_n: 'match', nightmare_n: 'match', flesh_golem_n: 'trophies', nether_golem: 'fate', changeling: 'form', polymorph: 'form',
};
/** 战斗规则特殊的敌人（引擎钩子提示） */
export const NETHER_COMBAT_HOOKS: Record<string, string> = {
  atlas_ogre: 'plusFate', titan_wraith: 'plusFate',
  blink: 'noPlayerRoll', glimmer: 'noPlayerRoll',
  nether_blight: 'lowerRollKilled', nether_torment: 'lowerRollKilled',
  mist_giant: 'twoDiceLowHigh', mist_dragon_n: 'twoDiceLowHigh',
  boukha: 'noFollowers', crail: 'noObjects', poldhu: 'noSpells',
  wrathborn_wyvern: 'wrathborn', wrathborn_witch_n: 'wrathborn',
  basilisk_n: 'twoDiceHighDoublesKill', dark_fey_n: 'twoDiceHighDoublesToad',
  temple_drake: 'sacrificeFollower', nether_drake_n: 'fateRerollLowerKilled', dragon_toad_n: 'lowerRollToad',
};
