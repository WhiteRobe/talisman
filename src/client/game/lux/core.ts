// “高级感”特效的公共部分：强度读取、超级快进时的静默判断、版图特效的事件总线、页面后台暂停。
// 所有新效果都从 fxLevel 读强度（0 = 完全不出现），这里只是包一层便于统一处理。
import { signal } from '@preact/signals';
import type { LogEntry } from '../../../engine/types';
import { fxLevel, type FxKey } from '../../fxlevel';
import { prefs } from '../../store';
import type { GameSession } from '../session';

/** 某项效果此刻的强度 0–1 */
export const lv = (k: FxKey) => fxLevel(k);

/** 超级快进（♾️）是否开着 */
const turboOn = () => !!prefs.value.turbo && !!prefs.value.speed;

// ---------- 超级快进：AI 驱动的效果不播 ----------
let session: GameSession | null = null;
/** 最近一批新日志是否全是 AI 行动引起的（超级快进时这批不播） */
let quietBatch = false;
export function setLuxSession(s: GameSession | null) {
  session = s;
}
export function setQuietBatch(q: boolean) {
  quietBatch = q;
}
/** 这条日志在超级快进下要不要静默（结局除外，和 Board 的规则一致） */
export function quietEntry(e: LogEntry): boolean {
  return turboOn() && !!session?.aiDriven && e.kind !== 'end' && session.aiDriven(e);
}
/** 某个座位的动作（棋子移动等，拿不到日志时按座位判断）是否静默；不给座位时看最近一批日志 */
export function quietSeat(seat?: number): boolean {
  if (!turboOn() || !session?.aiDriven) return false;
  if (seat === undefined) return quietBatch;
  return quietBatch || session.aiDriven({ t: '', seat });
}

// ---------- 版图特效总线（LuxRoot / Token 发出，LuxBoard 画） ----------
export type LuxEvent =
  /** 棋子沿路线移动：pts 为版图坐标的关键帧（含每段中间的抬起点），dur 毫秒（已乘倍速） */
  | { k: 'move'; seat: number; pts: [number, number][]; dur: number; sc: number; t0: number }
  /** 法术 / 护符出现时的局部光晕 */
  | { k: 'glow'; seat: number; color: string; big?: boolean; t0: number; delay: number };

const subs = new Set<(e: LuxEvent) => void>();
export function onLux(f: (e: LuxEvent) => void): () => void {
  subs.add(f);
  return () => void subs.delete(f);
}
export function emitLux(e: LuxEvent) {
  for (const f of subs) f(e);
}

/** 正在播的战斗（Board 动画队列里的 fight 项）：版图其余部分虚化、加暗角 */
export const luxFight = signal<{ seat: number; key: string } | null>(null);

// ---------- 页面在后台时暂停 ----------
const wakers = new Set<() => void>();
/** 页面从后台回来时叫醒各个循环 */
export function onVisible(f: () => void): () => void {
  wakers.add(f);
  return () => void wakers.delete(f);
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) for (const f of wakers) f();
  });
}

/** 有没有开“减少动态效果” */
export const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
