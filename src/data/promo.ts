// 促销卡（Promo）。来源：docs/research-expansions.md Part N（N.10）。
//
//   冒险牌 'adventure'：2 张——Instructor（陌生人）、Doppelganger（敌人·怪物），The Reaper 的预购赠卡
//     （5 版 Reaper Classic 把它们并进了冒险牌；R4 收割者 90 张不含这两张，见 Part B）。
//   替代结局 ending：2 张（id 前缀 end_）——Crown of Command、Danse Macabre，FFG 官网发布的可打印结局卡，都是“标准”结局。
//     Danse Macabre 要用到收割者（The Reaper）的死神（Grim Reaper）和死神表（PROMO_ENDING_REQUIRES）。
// 卡面文字：Instructor / Doppelganger 按 5 版英文原文（research-expansions Part B，[5e]），与 [PL] / [RU] 核对；
//   两张结局按 talismanwiki（Wayback 存档）英文页，与 [RU] 核对（[PL] 没有结局页）。
// id 都用本名（与已收录的牌没有重名）。

import type { CardDef, CardType, DeckId } from './types';

const PACK = 'promo';
const A: DeckId = 'adventure';
const ENDING: DeckId = 'ending';

type Opt = Partial<Pick<CardDef, 'sub' | 'enc' | 'str' | 'craft'>>;

function c(deck: DeckId, id: string, type: CardType, name: string, en: string, text: string, opt: Opt = {}): CardDef {
  return { id, pack: PACK, deck, type, name, en, copies: 1, text, ...opt };
}
/** 星标：影响所有角色，不论身处哪个区域 */
const STAR = '★';

export const PROMO_CARDS: CardDef[] = [
  c(A, 'instructor', 'stranger', '教官', 'Instructor',
    '教官将留在这里直到游戏结束。他乐意教你，但要收费。你每支付 3 金币，必须失去 1 个回合，并获得 1 点力量或 1 点技巧（任选）。', { enc: 4 }),
  // 力量“?”：始终与对手相同（同地下城拟形怪），数据写 0
  c(A, 'doppelganger', 'enemy', '二重身', 'Doppelganger',
    '二重身的力量总值始终与对手相同（包括所有加成）。若你杀死它，获得 1 点力量，但须将它弃掉，不能作为战利品保留。它会留在这里，直到被杀死。',
    { enc: 2, sub: 'monster', str: 0 }),
  // 标准（Standard）
  c(ENDING, 'end_crown_of_command', 'event', '谕令王冠', 'Crown of Command',
    '若谕令王冠上只有一名角色，他必须在自己每个回合开始时施放一次谕令术：掷出 1、2 或 3，法术无效；掷出 4、5 或 6，其他所有角色各失去 1 条生命。\n' +
    '若谕令王冠上还有其他角色，他必须遭遇那名角色，而不施放谕令术。'),
  // 标准（Standard）；第一条影响所有角色（⚠ 星标按文意推断）
  c(ENDING, 'end_danse_macabre', 'event', '死亡之舞', 'Danse Macabre',
    `${STAR}每当角色在死神表上掷骰，点数须减 1（最低为 1）。\n` +
    '若谕令王冠上只有一名角色，他必须派死神去拜访任意区域中的任意一名角色。\n' +
    '若谕令王冠上还有其他角色，他在回合开始时必须攻击那名角色，而不是派死神去拜访其他角色。'),
];

/** 明置 / 暗置专用的结局：两张都是标准结局，两种变体都能用 */
export const PROMO_REVEALED_ONLY: string[] = [];
export const PROMO_HIDDEN_ONLY: string[] = [];
/** 结局 → 需要的扩展 */
export const PROMO_ENDING_REQUIRES: Record<string, string[]> = { end_crown_of_command: [], end_danse_macabre: ['reaper'] };
/** 死亡之舞：死神表掷骰修正（最低为 1） */
export const DANSE_MACABRE_REAPER_MOD = -1;
/** 谕令王冠结局：独自在王冠上时每回合开始施放谕令术，4–6 其他角色各失 1 命 */
export const CROWN_OF_COMMAND_HIT_ON = [4, 5, 6];
/** 数值等于对手总值的敌人 */
export const PROMO_VARIABLE_STAT: Record<string, 'match'> = { doppelganger: 'match' };
/** 教官：每 3 金币换 1 点力量 / 技巧并失去 1 回合；留在格上直到游戏结束 */
export const INSTRUCTOR_PRICE = 3;
