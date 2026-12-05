// 金冠币：账号上的货币。对局结束时由服务端结算发放，只发给登录的正式账号（游客、没登录没有），在商店里买外观。
// 客户端（结局页明细、商店）和服务端（结算、扣款）共用这一份：收入公式、每日上限、商品价格、今日精选。
// 金额一律以服务端算的为准：客户端只拿来显示。
import type { DailyState } from './daily';
import { winnersOf, type GameState } from '../engine/types';
import { aiLevelOf, type AiLevel } from './ai-level';

export const COIN_NAME = '金冠币';

// ---------------------------------------------------------------------------
// 收入
// ---------------------------------------------------------------------------

/** 每天（北京时间）最多从对局里拿到这么多；超出的部分不发 */
export const DAILY_CAP = 300;

/** AI 档位：对手 AI 越强系数越高（座位设置里的 aiLevel，见 shared/ai-level.ts） */
export type AiTier = AiLevel;
export const AI_TIER_MUL: Record<AiTier, number> = { novice: 0.8, adventurer: 1 };
export const AI_TIER_ZH: Record<AiTier, string> = { novice: '新手', adventurer: '冒险者' };

/** 结算一个座位要用到的数据（服务端从对局局面里抽，见 earnInputOf） */
export interface EarnInput {
  won: boolean;
  /** 这个座位自己进行的回合数 */
  turns: number;
  kills: number;
  pvp: number;
  talismans: number;
  deaths: number;
  /** 结束时还活着 */
  alive: boolean;
  /** 结束时站在谕令王冠上 */
  crown: boolean;
  /** 对手人数（其他座位） */
  opponents: number;
  /** 其中真人对手（只有在线对局算） */
  humans: number;
  /** AI 对手的档位（没有 AI 对手时不算）；aiOpp 有值时以 aiOpp 为准 */
  ai: AiTier;
  /** 每个 AI 对手的档位（混搭时系数取平均）；旧数据没有 */
  aiOpp?: AiTier[];
  /** 结局 id（command 为标准谕令术） */
  ending: string;
  /** 结束时的角色和阵营（每日任务用；旧数据没有） */
  char?: string;
  align?: 'good' | 'neutral' | 'evil';
}

/** 明细的一行：加法项（add）或乘法项（mul） */
export interface EarnLine {
  k: 'play' | 'win' | 'kill' | 'pvp' | 'tal' | 'crown' | 'safe' | 'ending' | 'opp' | 'human' | 'ai' | 'short';
  icon: string;
  label: string;
  /** 次数（击杀 3、护符 2……） */
  n?: number;
  add?: number;
  mul?: number;
}

export interface EarnCalc {
  lines: EarnLine[];
  /** 加法项之和 */
  sum: number;
  /** 乘法项之积（保留两位小数） */
  mul: number;
  /** 乘完取整：这局本来能拿多少（还没算每日上限） */
  total: number;
}

/** 对局太短（自己不到这么多回合）只给参与奖都不给：防止开了就结束的局刷币 */
export const MIN_TURNS = 3;

/** 各项的单价和次数上限 */
export const EARN = {
  play: 6,
  win: 30,
  kill: 1, killMax: 12,
  pvp: 3, pvpMax: 5,
  tal: 2, talMax: 3,
  crown: 5,
  safe: 4,
  ending: 3,
  /** 每多 1 个对手 +0.1（最多 5 个对手 ×1.4） */
  opp: 0.1,
  /** 每个真人对手再 +0.1（最多 3 个） */
  human: 0.1, humanMax: 3,
} as const;

const r2 = (x: number) => Math.round(x * 100) / 100;

/** 收入公式：基础（参与 / 胜利）+ 表现（杀死敌人、击败角色、护符、登上王冠、无阵亡、替代结局），再乘难度（对手人数、真人对手、AI 档位） */
export function calcEarn(i: EarnInput): EarnCalc {
  if (i.turns < MIN_TURNS) return { lines: [{ k: 'short', icon: '⌛', label: '对局太短' }], sum: 0, mul: 1, total: 0 };
  const lines: EarnLine[] = [{ k: 'play', icon: '🥾', label: '打完一局', add: EARN.play }];
  if (i.won) lines.push({ k: 'win', icon: '🏆', label: '胜利', add: EARN.win });
  const cnt = (k: EarnLine['k'], icon: string, label: string, n: number, each: number, max: number) => {
    const m = Math.max(0, Math.min(Math.floor(n), max));
    if (m > 0) lines.push({ k, icon, label, n: m, add: m * each });
  };
  cnt('kill', '⚔️', '杀死敌人', i.kills, EARN.kill, EARN.killMax);
  cnt('pvp', '🤺', '击败角色', i.pvp, EARN.pvp, EARN.pvpMax);
  cnt('tal', '🔱', '护符', i.talismans, EARN.tal, EARN.talMax);
  if (i.crown) lines.push({ k: 'crown', icon: '♛', label: '登上王冠', add: EARN.crown });
  if (i.deaths === 0 && i.alive) lines.push({ k: 'safe', icon: '🛡', label: '无阵亡', add: EARN.safe });
  if (i.ending && i.ending !== 'command') lines.push({ k: 'ending', icon: '📜', label: '替代结局', add: EARN.ending });
  const sum = lines.reduce((s, l) => s + (l.add ?? 0), 0);
  // 难度系数
  const opp = Math.max(1, Math.min(5, Math.floor(i.opponents)));
  const humans = Math.max(0, Math.min(EARN.humanMax, Math.floor(i.humans), opp));
  let mul = 1;
  if (opp > 1) {
    const m = r2(1 + (opp - 1) * EARN.opp);
    lines.push({ k: 'opp', icon: '👥', label: `${opp} 个对手`, mul: m });
    mul *= m;
  }
  if (humans > 0) {
    const m = r2(1 + humans * EARN.human);
    lines.push({ k: 'human', icon: '🤝', label: `真人对手 ${humans}`, mul: m });
    mul *= m;
  }
  const tiers = i.aiOpp?.length ? i.aiOpp.map(aiLevelOf) : opp > humans ? [aiLevelOf(i.ai)] : [];
  const aiTier = tiers.length ? r2(tiers.reduce((a, t) => a + (AI_TIER_MUL[t] ?? 1), 0) / tiers.length) : 1;
  if (aiTier !== 1) {
    const nov = tiers.filter((t) => t === 'novice').length;
    const label = nov === tiers.length ? `${AI_TIER_ZH.novice} AI` : `${AI_TIER_ZH.novice} AI ${nov}/${tiers.length}`;
    lines.push({ k: 'ai', icon: '🌱', label, mul: aiTier });
    mul *= aiTier;
  }
  mul = r2(mul);
  return { lines, sum, mul, total: Math.round(sum * mul) };
}

/**
 * 从对局局面抽出某个座位的结算数据（服务端用：在线对局在房间里算，单机对局回放后算）。
 * humans：其他座位里有几个真人（单机热座的真人不算，只有在线对局传）。
 * levels：按座位号的 AI 档位（开局座位设置里的 aiLevel，缺省冒险者）；AI 对手 = 开局时是 AI 的其他座位
 */
export function earnInputOf(s: GameState, seat: number, o: { humans: number; ai?: AiTier; levels?: (AiTier | undefined)[] }): EarnInput {
  const p = s.players[seat];
  const t = s.tally?.[seat];
  const aiOpp = o.levels ? s.players.filter((q, j) => j !== seat && q.ai).map((q) => aiLevelOf(o.levels![q.seat])) : undefined;
  return {
    // 共享胜利（屠龙者并列、审判日同阵营……）：每名胜者都算赢
    won: winnersOf(s).includes(seat),
    turns: t?.turns ?? 0,
    kills: t?.kills ?? 0,
    pvp: t?.pvpWins ?? 0,
    talismans: t?.talismans ?? 0,
    deaths: t?.deaths ?? 0,
    alive: !!p?.char && !p.out,
    crown: p?.space === 'crown' && !p.out,
    opponents: s.players.length - 1,
    humans: o.humans,
    ai: o.ai ?? 'adventurer',
    ...(aiOpp?.length ? { aiOpp } : {}),
    ending: s.ending || 'command',
    ...(p?.char ? { char: p.char, align: p.align } : {}),
  };
}

/** 北京时间的日期（每日上限、今日精选都按这个换天） */
export function dayKey(now: number): string {
  return new Date(now + 8 * 3600_000).toISOString().slice(0, 10);
}

/** 一次结算的结果（POST /api/shop/settle、GET /api/shop/settle 的返回） */
export interface CoinSettle {
  /** 这局的编号：r:<房间 id>（在线）/ o:<种子>（单机） */
  ref: string;
  /** 实际到账 */
  amount: number;
  calc: EarnCalc;
  /** 被每日上限扣掉的部分 */
  capped: number;
  /** 结算后的余额 */
  balance: number;
  /** 今天已经从对局里拿到的（含这局） */
  today: number;
  /** 这局之前已经结算过（重复请求、悔棋 / 重开后再打完） */
  dup?: boolean;
  /** 这局结算后完成的每日任务（各送多少金冠币） */
  daily?: { id: string; text: string; reward: number }[];
}

// ---------------------------------------------------------------------------
// 商店
// ---------------------------------------------------------------------------

/** 价格分档 */
export type ShopTier = 'common' | 'rare' | 'legendary';
export const TIER_ZH: Record<ShopTier, string> = { common: '普通', rare: '稀有', legendary: '传说' };
export const TIER_PRICE: Record<ShopTier, number> = { common: 150, rare: 400, legendary: 900 };

/** 今日精选：每天几件、打几折（价格按 10 取整） */
export const DEAL_COUNT = 4;
export const DEAL_OFF = 0.3;

/** 字符串 → 32 位种子 */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** 今日精选：按日期做种子从候选里挑几件（同一天谁算都一样） */
export function dailyDeals(day: string, candidates: string[]): string[] {
  const list = [...candidates].sort();
  let x = hash(`deal:${day}`) || 1;
  const rnd = () => {
    x ^= x << 13; x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5; x >>>= 0;
    return x / 4294967296;
  };
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list.slice(0, DEAL_COUNT);
}

export const dealPrice = (base: number) => Math.max(10, Math.round((base * (1 - DEAL_OFF)) / 10) * 10);

/** 商店目录（GET /api/shop 的返回）：价格以这里为准 */
export interface ShopState {
  balance: number;
  day: string;
  /** 今天从对局里拿到的 / 每日上限 */
  today: number;
  cap: number;
  /** 已买下的奖励 id */
  owned: string[];
  /** 奖励 id → 现价（含今日精选折扣；还在绘制中的不在里面） */
  prices: Record<string, number>;
  /** 今日精选：奖励 id 和原价 */
  deals: { id: string; was: number }[];
  /** 今日任务 */
  daily?: DailyState;
}

/** 交易记录的一行 */
export interface LedgerRow {
  ref: string;
  kind: 'earn' | 'buy' | 'daily';
  amount: number;
  at: number;
  /** 买：奖励 id；赚：这局本来能拿多少 */
  item?: string;
  total?: number;
}
