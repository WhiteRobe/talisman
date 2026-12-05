// 每日任务：每天（北京时间换天）从三档里各抽一个，完成就送金冠币（不占对局结算的每日上限）。
// 进度按今天结算过的对局算（单机、在线都算；服务端从钱包里每局结算记下的输入现算，客户端说了不算）。
import type { EarnInput } from './coins';

export interface DailyDef {
  id: string;
  icon: string;
  /** 任务说明（{n} 换成目标数） */
  text: string;
  goal: number;
  reward: number;
  /** 一局对进度的贡献 */
  step: (i: EarnInput) => number;
}

const ALIGN_ZH = { good: '善良', neutral: '中立', evil: '邪恶' } as const;

/** 三档任务池：简单 / 中等 / 困难 */
export const DAILY_POOL: DailyDef[][] = [
  [
    { id: 'play2', icon: '🎲', text: '打完 {n} 局', goal: 2, reward: 50, step: () => 1 },
    { id: 'win1', icon: '🏆', text: '赢下 {n} 局', goal: 1, reward: 60, step: (i) => (i.won ? 1 : 0) },
    { id: 'kills6', icon: '⚔️', text: '累计击败 {n} 个敌人', goal: 6, reward: 50, step: (i) => i.kills },
    { id: 'tal1', icon: '✦', text: '拿到 {n} 张护符', goal: 1, reward: 50, step: (i) => i.talismans },
  ],
  [
    ...(Object.keys(ALIGN_ZH) as (keyof typeof ALIGN_ZH)[]).map((a): DailyDef => (
      { id: `win_${a}`, icon: a === 'good' ? '😇' : a === 'evil' ? '😈' : '☯️', text: `用${ALIGN_ZH[a]}角色赢下 {n} 局`, goal: 1, reward: 90, step: (i) => (i.won && i.align === a ? 1 : 0) })),
    { id: 'pvp2', icon: '🤺', text: '在战斗中打赢其他角色 {n} 次', goal: 2, reward: 80, step: (i) => i.pvp },
    { id: 'nodeath', icon: '🛡️', text: '一次都不阵亡地打完 {n} 局', goal: 1, reward: 80, step: (i) => (i.deaths === 0 && i.alive ? 1 : 0) },
    { id: 'big_table', icon: '👥', text: '和 3 个以上对手打完 {n} 局', goal: 1, reward: 80, step: (i) => (i.opponents >= 3 ? 1 : 0) },
  ],
  [
    { id: 'win2', icon: '👑', text: '赢下 {n} 局', goal: 2, reward: 120, step: (i) => (i.won ? 1 : 0) },
    { id: 'alt_end', icon: '📜', text: '在替代结局下赢下 {n} 局', goal: 1, reward: 120, step: (i) => (i.won && i.ending !== 'command' ? 1 : 0) },
    { id: 'crown', icon: '♛', text: '结束时站在谕令王冠上 {n} 次', goal: 1, reward: 120, step: (i) => (i.crown ? 1 : 0) },
    { id: 'swift', icon: '💨', text: '在自己的 30 个回合内赢下 {n} 局', goal: 1, reward: 120, step: (i) => (i.won && i.turns <= 30 ? 1 : 0) },
  ],
];

export const DAILY: Record<string, DailyDef> = Object.fromEntries(DAILY_POOL.flat().map((d) => [d.id, d]));

const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7) >>> 0;

/** 这一天的三个任务（每档一个，按日期定，人人一样） */
export function dailyOf(day: string): DailyDef[] {
  return DAILY_POOL.map((pool, k) => pool[hash(`${day}#${k}`) % pool.length]);
}

export const dailyText = (d: DailyDef) => d.text.replace('{n}', String(d.goal));

/** 一个任务今天的进度（按今天结算过的各局输入） */
export const dailyProgress = (d: DailyDef, games: EarnInput[]) => Math.min(d.goal, games.reduce((n, i) => n + d.step(i), 0));

/** 商店顶部显示的今日任务 */
export interface DailyState {
  day: string;
  quests: { id: string; icon: string; text: string; reward: number; goal: number; progress: number; done: boolean }[];
}
