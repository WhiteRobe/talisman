// 桌游手感动画的时间表：Board 的动画队列、单机 AI 的等待（fxTime）都从这里取，保证两边一致
import { CARD } from '../../../data';
import type { LogEntry } from '../../../engine/types';
import { prefs } from '../../store';
import { fxLevel } from '../../fxlevel';

/** 战斗动画的时间线（毫秒，×1 倍速）：入场 → 冲撞 → 掷骰 → 亮出点数 → 分出胜负 → 结束 */
export const FIGHT_T = { clash: 450, dice: 700, total: 1650, result: 2000, end: 3200 };
/** 命运重掷：原骰被拍回、再滚一次要多出来的时间 */
export const REROLL_MS = 1000;
/** 掷骰：抛出、落地弹跳、停稳、亮出说明 */
export const DICE_MS = 1500;
/** 抽牌 / 翻牌：从牌堆飞出、翻面、停一下给人看、落到目标格 */
export const CARD_MS = 1800;
/** 属性 / 卡牌飞向左侧角色卡 */
export const FLY_MS = 760;
/** 同一批飞行物之间的间隔 */
export const FLY_GAP = 110;
/** 棋子走格（粗略） */
export const MOVE_MS = 800;
/** 阵亡：画面褪成黑白、心跳暗角（lux，cinematic） */
export const DEATH_MS = 1100;
/** 结局过场：压暗 → 王冠与胜者立绘浮现 → 金色粒子 → 过渡到对局总结（lux，cinematic）；倍速再快也至少按 ×2 播 */
export const FINALE_MS = 4600;
export const finaleMs = (sp = prefs.value.speed) => (sp && fxLevel('cinematic') > 0 ? FINALE_MS * Math.max(0.5, sp) : 0);
/** 阵亡的那条日志 */
export const isDeath = (e: LogEntry) => e.kind === 'warn' && e.seat !== undefined && e.t.includes('阵亡了');

/** 动画队列里的一项；ms 是这一项按 ×1 倍速要播多久 */
export type Fx =
  | { kind: 'dice'; e: LogEntry; ms: number; prev?: number[] }
  | { kind: 'card'; e: LogEntry; ms: number }
  | { kind: 'fight'; e: LogEntry; ms: number; pre?: number[] };

const isReroll = (e: LogEntry) => !!e.dice?.length && /重掷/.test(e.t);

/** 战斗前那次（被重掷掉的）攻击骰：往回找同一角色带骰子的记录，中间有重掷才算 */
function fightPre(log: LogEntry[], i: number): number[] | undefined {
  const e = log[i];
  const roll = e.fight?.a.roll;
  if (e.seat === undefined || !roll?.length || !roll[0]) return undefined;
  let first: number[] | undefined;
  let rerolled = false;
  for (let j = i - 1; j >= Math.max(0, i - 30); j--) {
    const x = log[j];
    if (x.fight || x.kind === 'turn') break;
    if (x.seat !== e.seat || !x.dice?.length || x.kind === 'roll') continue;
    if (isReroll(x)) rerolled = true;
    else first = x.dice;
  }
  if (!rerolled || !first || first.length !== roll.length || first.every((d, k) => d === roll[k])) return undefined;
  return first;
}

/** 命运重掷前的那次掷骰（同一角色、同样多颗骰） */
function rollPrev(log: LogEntry[], i: number): number[] | undefined {
  const e = log[i];
  if (!isReroll(e)) return undefined;
  for (let j = i - 1; j >= Math.max(0, i - 12); j--) {
    const x = log[j];
    if (x.kind === 'turn' || x.fight) break;
    if (x.kind === 'roll' && x.seat === e.seat && x.dice?.length === e.dice!.length) return x.dice;
  }
  return undefined;
}

/** log[from..] 这批新日志要排进动画队列的项；skip：不播的日志（超级快进时 AI 行动引起的） */
export function planFx(log: LogEntry[], from: number, skip?: (e: LogEntry) => boolean): Fx[] {
  const out: Fx[] = [];
  for (let i = Math.max(0, from); i < log.length; i++) {
    const e = log[i];
    if (skip?.(e)) continue;
    if (e.fight) {
      const pre = fightPre(log, i);
      out.push({ kind: 'fight', e, pre, ms: FIGHT_T.end + (pre ? REROLL_MS : 0) });
    } else if (e.dice && e.kind === 'roll') {
      const prev = rollPrev(log, i);
      out.push({ kind: 'dice', e, prev, ms: DICE_MS + (prev ? REROLL_MS : 0) });
    } else if (e.kind === 'card' && e.card && CARD[e.card]) {
      // “抽到【X】”紧跟着“事件【X】”：同一张牌只翻一次
      const last = out[out.length - 1];
      if (last?.kind === 'card' && last.e.card === e.card && last.e.seat === e.seat) continue;
      out.push({ kind: 'card', e, ms: CARD_MS });
    }
  }
  return out;
}

/** 战斗时间线：有命运重掷时，掷骰之后的每一步都往后推 */
export function fightTimes(reroll: boolean) {
  const rr = reroll ? REROLL_MS : 0;
  return { clash: FIGHT_T.clash, dice: FIGHT_T.dice, total: FIGHT_T.total + rr, result: FIGHT_T.result + rr, end: FIGHT_T.end + rr, rr };
}

/** 这批新日志的动画要播多久（毫秒，已乘倍速），单机 AI 等它播完再走 */
export function fxTime(log: LogEntry[], from: number): number {
  const sp = prefs.value.speed;
  if (!sp) return 0;
  const fresh = log.slice(from);
  let t = planFx(log, from).reduce((a, f) => a + f.ms, 0);
  if (fresh.some((e) => e.kind === 'move')) t += MOVE_MS;
  // 属性、卡牌飞进左侧角色卡（队列放完之后才飞）
  if (fresh.some((e) => e.kind === 'gain' || e.kind === 'loss')) t += FLY_MS + 2 * FLY_GAP;
  // 大场面（lux）：阵亡的黑白心跳、结局过场
  if (fxLevel('cinematic') > 0) {
    if (fresh.some(isDeath)) t += DEATH_MS;
    if (fresh.some((e) => e.kind === 'end')) return Math.min(t * sp, 20000) + finaleMs(sp);
  }
  // 只是预估：单机 AI 等完这段时间还会再等动画队列真正放完（fx/core 的 whenIdle）
  return Math.min(t, 20000) * sp;
}
