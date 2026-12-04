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

// ---------- 版图视差（parallax）：LuxBoard 算偏移，两张特效画布按偏移画 ----------
/**
 * 当前的视差偏移（屏幕像素）：bx / by 是版图内容（SVG 里的东西）的偏移，fx / fy 是前景（环境粒子、天气、法术光效）的偏移。
 * SVG 和画布本身都不动，只挪里面的内容：外框、画布、夜色永远和视口对齐，边上不会露出没压暗的版图
 */
export const luxPar = { bx: 0, by: 0, fx: 0, fy: 0 };
const parSubs = new Set<() => void>();
export function onPar(f: () => void): () => void {
  parSubs.add(f);
  return () => void parSubs.delete(f);
}
export function setPar(bx: number, by: number, fx: number, fy: number) {
  Object.assign(luxPar, { bx, by, fx, fy });
  for (const f of parSubs) f();
}

/**
 * SVG 在版图外框里的位置和尺寸（相对外框的内边距盒）：特效画布、色温层按它贴住 SVG。
 * 尺寸取布局尺寸、位置按中心换算，SVG 身上临时有 transform（震屏之类）时量出来也不会偏
 */
export function svgBox(map: HTMLElement, svg: Element): { x: number; y: number; w: number; h: number } {
  const a = map.getBoundingClientRect(), b = svg.getBoundingClientRect();
  const w = svg.clientWidth || b.width, h = svg.clientHeight || b.height;
  return { x: b.left + b.width / 2 - w / 2 - a.left - map.clientLeft, y: b.top + b.height / 2 - h / 2 - a.top - map.clientTop, w, h };
}

/** 元素是否在视口里（IntersectionObserver）：画布滚出屏幕时特效循环停下，滚回来再接着画。返回取消函数 */
export function watchOnScreen(el: Element, f: (on: boolean) => void): () => void {
  if (typeof IntersectionObserver === 'undefined') return () => {};
  const io = new IntersectionObserver((es) => f(es[es.length - 1].isIntersecting));
  io.observe(el);
  return () => io.disconnect();
}
