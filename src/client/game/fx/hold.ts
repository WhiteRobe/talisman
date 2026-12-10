// 与你有关的结算停住：自己的战斗、抽牌翻牌、有后果的掷骰、自己的关键事件缎带，
// 播到“停留”那一帧就停下，点一下（或空格 / 回车 / Esc）才继续；也可以设成停留 X 秒后自动继续（设置 → 游戏性）。
// 这里只放判断：哪一项与本机真人有关、停在哪一帧、从哪一帧接着播。暂停和继续由 Board 的动画队列做
import type { LogEntry } from '../../../engine/types';
import type { Herald } from '../explain';
import { CARD_MS, CARD_T, fightTimes, type Fx } from './timing';

/** 与你有关的结算：'click' 点击后才消失（缺省）；数字 = 停留这么多秒后自动消失 */
export type HoldMine = 'click' | number;
/** 设置面板里的档位 */
export const HOLD_SECS = [2, 4, 6, 10] as const;
/** 读 prefs.holdMine：缺省、旧值、不在档位里的数字都按“点击后才消失” */
export function holdMode(v: unknown): HoldMine {
  return typeof v === 'number' && (HOLD_SECS as readonly number[]).includes(v) ? v : 'click';
}

/** 在线限时：离截止不到这么多毫秒时不再停住（已经停着的也自动继续），留出时间做选择 */
export const HOLD_DEADLINE_MS = 12000;

/** 有后果的掷骰：走 Game.roll 的“X 掷骰（原因）：…”和它的命运重掷；移动骰（含重掷移动骰）不算 */
export function weighty(e: LogEntry): boolean {
  if (e.kind !== 'roll' || !e.dice?.length) return false;
  if (/移动骰/.test(e.t)) return false;
  const m = e.t.match(/掷骰（(.+?)）：/);
  if (m) return m[1] !== '移动';
  // Game.roll 里的命运重掷：“X 花 1 点命运重掷：3、5”（原因写在前一条里，移动骰不会走到这里）
  return /花 1 点命运重掷：/.test(e.t);
}

/** 战斗双方（以及记在这条日志上的角色）的座位：按名字找角色，找不到的是生物 */
export function fightSeats(e: LogEntry, names: string[]): number[] {
  const out = new Set<number>();
  if (e.seat !== undefined) out.add(e.seat);
  if (e.fight) for (const s of [e.fight.a, e.fight.b]) {
    const i = names.indexOf(s.name);
    if (i >= 0) out.add(i);
  }
  return [...out];
}

/**
 * 这一项动画是不是“与你有关的结算”：mine(seat) 判断是不是本机真人座位（单机热座的每个真人、在线时自己的座位）。
 * - 战斗：交战任一方是你；
 * - 抽牌 / 翻牌 / 施法：抽牌者、施法者、拿牌者是你；
 * - 掷骰：你掷的、有后果的掷骰（格子掷骰表、祈祷、威能之门……），移动骰不停
 */
export function holdsFx(f: Fx, names: string[], mine: (seat: number) => boolean): boolean {
  const e = f.e;
  if (f.kind === 'fight') return fightSeats(e, names).some(mine);
  if (f.kind === 'card') return e.seat !== undefined && mine(e.seat);
  return e.seat !== undefined && mine(e.seat) && weighty(e);
}

/** 关键事件缎带：是你的（获得护符、阵亡、出局、变蟾蜍、登上王冠）才停；结局揭晓没有座位，照常 */
export function holdsHerald(h: Herald, mine: (seat: number) => boolean): boolean {
  return h.kind !== 'npc' && h.seat !== undefined && mine(h.seat);
}

/** 继续后的淡出（×1） */
export const FADE_MS = 240;

/**
 * 停在哪一帧、从哪一帧接着播（毫秒，×1 倍速；Board 乘上倍速）：
 * - 抽牌：翻面完成、看牌那一刻停；继续时跳到飞走（跳过原本的停留）；
 * - 战斗：亮出胜负、掉的心飞完之后停；继续时整块淡出；
 * - 掷骰：骰子停稳、说明亮出之后停；继续时淡出。
 * fade：继续后淡出的时长（抽牌自己飞走，不用）
 */
export function holdPoint(f: Fx): { at: number; resume: number; rest: number; fade: boolean } {
  if (f.kind === 'card') {
    return { at: CARD_MS * (CARD_T.flipEnd + 0.04), resume: CARD_MS * CARD_T.leave, rest: CARD_MS * (1 - CARD_T.leave), fade: false };
  }
  if (f.kind === 'fight') {
    const T = fightTimes(!!f.pre, f.tier);
    // 输家掉的心在 result + 150 起飞、飞 760：停在它落地之后（简洁档没有飞心）
    const at = Math.min(T.end - 200, T.result + (f.tier === 'simple' ? 500 : 1100));
    return { at, resume: at, rest: FADE_MS, fade: true };
  }
  const at = Math.max(0, f.ms - 120);
  return { at, resume: at, rest: FADE_MS, fade: true };
}