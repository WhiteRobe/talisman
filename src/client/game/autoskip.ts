// 自动跳过：响应类询问（Decision.resp）按玩家的设置自动选“不发动”。
// 纯函数，不读界面状态：单机会话、在线客户端、测试都用同一套判断。
import { CARD, CHARACTER } from '../../data';
import type { Choice, Decision, Respond } from '../../engine/types';

/** 全局档位：总是询问 / 只在有意义时询问（默认）/ 尽量少问 */
export type AskLevel = 'always' | 'smart' | 'min';
/** 按来源单独设置：总是问 / 不再问（生死关头仍会问） */
export type SrcRule = 'ask' | 'skip';

export interface AskPrefs {
  level: AskLevel;
  src: Record<string, SrcRule>;
  /** 只有一个选项时自动确认（设置 → 游戏性；缺省开） */
  single?: boolean;
}

export const DEFAULT_ASK: AskPrefs = { level: 'smart', src: {} };

export const LEVEL_NAME: Record<AskLevel, string> = { always: '总是询问', smart: '有意义时询问', min: '尽量少问' };
export const LEVEL_HINT: Record<AskLevel, string> = {
  always: '每个可发动的卡牌 / 能力都停下来问你',
  smart: '发动明显不划算，或者不可能让结果变好时，自动选“不发动”',
  min: '只在发动明显有利，或者生死关头时才问',
};

/** “有意义时询问”：发动的最好估值比不发动低这么多就算不划算（AI 也不会发动） */
export const SMART_MARGIN = 0.1;
/** “尽量少问”：发动的估值至少比不发动高这么多才问 */
export const MIN_GAIN = 0.3;

/** 来源显示名：卡牌名 / 角色名 / 引擎给的名字 */
export function respName(r: Pick<Respond, 'src' | 'name'>): string {
  if (r.name) return r.name;
  if (r.src.startsWith('char:')) return CHARACTER[r.src.slice(5)]?.name ?? r.src.slice(5);
  return CARD[r.src]?.name ?? r.src.replace(/^rule:/, '');
}

/** 规则类来源（没有卡牌文字）的说明 */
const RULE_TEXT: Record<string, string> = {
  'rule:fate': '花 1 点命运重掷一颗骰子，必须接受新的结果。',
  'rule:dark_fate': '花 1 点黑暗命运，让对手重掷一颗骰子。',
  'rule:turn_start_spell': '别人回合开始时，可以对他（或对自己）施放手里“任何时候”可用的法术。',
  'rule:any_time': '卡面写着“随时”的法术、物品、随从，可以在这个时候用。',
  'rule:dragon_scale_rage': '弃掉 1 枚对应巨龙的龙鳞，抵消这次龙怒的效果。',
  'rule:vampire': '弃掉随从，代替失去生命。',
};

/** 来源的效果文字：卡牌文字、角色能力，或规则说明（托盘上说明“发动效果是什么”） */
export function respEffect(r: Pick<Respond, 'src'>): string | undefined {
  if (r.src.startsWith('char:')) return CHARACTER[r.src.slice(5)]?.abilities.join(' ');
  return CARD[r.src]?.text ?? RULE_TEXT[r.src];
}

/** 来源对应的卡牌 id（悬停看卡用）；角色能力返回 undefined */
export function respCard(r: Pick<Respond, 'src'>): string | undefined {
  return CARD[r.src] ? r.src : undefined;
}

export type SkipWhy = 'src' | 'none' | 'worse' | 'min' | 'burst' | 'single';

export interface AutoPick {
  v: Choice;
  /** 来源显示名 */
  name: string;
  src: string;
  why: SkipWhy;
}

export const WHY_TEXT: Record<SkipWhy, string> = {
  src: '你设置了这类不再问',
  none: '这次发动不可能让结果更好',
  worse: '发动明显不划算',
  min: '“尽量少问”档位',
  burst: '你选了全部跳过',
  single: '只有这一个选项',
};

/**
 * 这个询问要不要自动应答。返回 null 表示照常询问。
 * 判断顺序：生死关头（stakes high）必问 → 来源单独设置 → 档位。
 * “有意义”：引擎标了 none（不可能改善）就跳过；标了 key（关系到生命 / 胜负且有可能改善）“有意义时询问”档必问；
 * 其余比较选项 rate：发动的最好估值比默认项低 SMART_MARGIN 以上算不划算；“尽量少问”要求至少高 MIN_GAIN 才问。
 * rate 缺失或引擎标了 blind（rate 不是好坏估值）时，“有意义时询问”照常问，“尽量少问”跳过。
 */
export function autoAnswer(d: Decision | undefined | null, ap: AskPrefs): AutoPick | null {
  const r = d?.resp;
  if (!d || !r) return null;
  if (!d.options.some((o) => o.v === r.def)) return null;
  if (r.stakes === 'high') return null;
  const pick = (why: SkipWhy): AutoPick => ({ v: r.def, name: respName(r), src: r.src, why });
  const rule = ap.src[r.src];
  if (rule === 'ask') return null;
  if (rule === 'skip') return pick('src');
  if (ap.level === 'always') return null;
  if (r.stakes === 'none') return pick('none');
  if (r.stakes === 'key' && ap.level === 'smart') return null;
  const def = d.options.find((o) => o.v === r.def)!.rate;
  const alts = d.options.filter((o) => o.v !== r.def).map((o) => o.rate);
  if (r.stakes !== 'blind' && def !== undefined && alts.length && alts.every((x) => x !== undefined)) {
    const best = Math.max(...(alts as number[]));
    if (best <= def - SMART_MARGIN) return pick('worse');
    if (ap.level === 'min' && best < def + MIN_GAIN) return pick('min');
    return null;
  }
  return ap.level === 'min' ? pick('min') : null;
}

/**
 * 只有一个选项、选了也不会错过什么的询问（“与 X 战斗”只剩开打、超限只能弃这一个……）直接代选。
 * 回合菜单、移动、选角色除外：前者是玩家掌握节奏的按钮，后两者要让他看清结果
 */
const SINGLE_OK = new Set(['fight', 'pvp', 'drop', 'encounter', 'target', 'take', 'reward', 'choice', 'buy', 'spell', 'yesno', 'reroll']);
export function autoSingle(d: Decision | undefined | null, ap: AskPrefs): AutoPick | null {
  if (!d || d.options.length !== 1 || ap.level === 'always' || ap.single === false || !SINGLE_OK.has(d.tag)) return null;
  return { v: d.options[0].v, name: d.options[0].label, src: '', why: 'single' };
}

/** 档位和来源设置之外，“全部跳过”连续应答时也不跳过关键时刻 */
export function burstSkippable(d: Decision | undefined | null): boolean {
  return !!d?.resp && d.resp.stakes !== 'high' && d.options.some((o) => o.v === d.resp!.def);
}
