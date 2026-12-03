// 动画层的公共部分：倍速、动画队列的忙闲、飞行物的全屏图层（只用 transform / opacity）、屏幕上的锚点
import { signal } from '@preact/signals';
import { prefs } from '../../store';
import { deckAnchor } from '../pieces';
import { fxLevel } from '../../fxlevel';

/** 超级快进（♾️）：AI 行动引起的动画全部跳过，真人自己的按 ×3（prefs.speed 此时就是 ×3 的 0.33） */
export const turbo = () => !!prefs.value.turbo && !!prefs.value.speed;
/** 当前倍速（0 = 关动画） */
export const fxK = () => prefs.value.speed;

// ---------- 动画队列的忙闲（Board 的掷骰 / 抽牌 / 战斗队列） ----------
/** 共享信号：Board 的动画队列在播时为 true。单机 AI、自动应答、属性飞行都等它放完再走 */
export const fxBusy = signal(false);
let waiters: (() => void)[] = [];
/** Board 的动画队列开始 / 放完时调用 */
export function setQueueBusy(b: boolean) {
  fxBusy.value = b;
  if (b) return;
  const w = waiters;
  waiters = [];
  for (const f of w) f();
}
export const queueBusy = () => fxBusy.peek();
/**
 * 与你有关的结算正停在结果帧上（等点击，或自动模式的停留倒计时）：此时 fxBusy 保持为 true，
 * 单机 AI、自动应答照样等着；whenIdle 的 2 分钟兜底不把停住的时间算进去
 */
export const fxHold = signal(false);
/**
 * 队列空了再执行；expectBusy：这批日志里有要排队的动画（队列马上会忙起来），等它放完。
 * 返回取消函数（单机会话悔棋、关闭时用）
 */
export function whenIdle(fn: () => void, expectBusy = false): () => void {
  let done = false;
  if (!fxBusy.peek() && !expectBusy) {
    fn();
    return () => {};
  }
  let t0 = Date.now();
  let t: ReturnType<typeof setTimeout> | undefined;
  const run = () => {
    if (done) return;
    done = true;
    clearTimeout(t);
    fn();
  };
  waiters.push(run);
  // 兜底：隔一会儿看一眼，队列根本没忙起来（日志没排进队列）或出了意外（卸载）就不再等；队列在播就一直等（最多 2 分钟，只防卡死）。
  // 停在“与你有关的结算”上等玩家点击的时间不算（不然停久了 AI 会抢跑）
  const check = () => {
    if (fxHold.peek()) t0 = Date.now();
    if (!fxBusy.peek() || Date.now() - t0 > 120000) run();
    else t = setTimeout(check, 1200);
  };
  t = setTimeout(check, 1200);
  return () => {
    done = true;
    clearTimeout(t);
  };
}

// ---------- 战斗里分出胜负的那一刻（掉的心从立绘飞向生命值） ----------
type HitFn = (seat: number, from: DOMRect) => void;
const hitFns = new Set<HitFn>();
export function onFightHit(fn: HitFn) {
  hitFns.add(fn);
  return () => void hitFns.delete(fn);
}
export function emitFightHit(seat: number, from: DOMRect) {
  for (const f of hitFns) f(seat, from);
}

// ---------- 飞行物图层 ----------
/** 同时在飞的元素上限（AI 快速对局时不拖慢） */
export const MAX_LIVE = 14;
let live = 0;
let layerEl: HTMLDivElement | null = null;
export function fxLayer(): HTMLDivElement {
  if (layerEl && layerEl.isConnected) return layerEl;
  layerEl = document.createElement('div');
  layerEl.className = 'tfx-layer';
  document.body.appendChild(layerEl);
  return layerEl;
}
export const canFly = (n = 1) => live + n <= MAX_LIVE;
/** 清掉还在飞的元素（只动自己放进去的，不碰 Preact 渲染进来的抽牌动画） */
export function clearLayer() {
  layerEl?.querySelectorAll(':scope > .tfx-fly').forEach((x) => x.getAnimations().forEach((a) => a.cancel()));
  layerEl?.querySelectorAll(':scope > .tfx-fly').forEach((x) => x.remove());
  live = 0;
}

export type Pt = { x: number; y: number };
export const centerOf = (r: DOMRect): Pt => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

/** 把 el 放进图层，从 from 沿弧线飞到 to（屏幕坐标，元素中心对齐），飞完移除 */
export function fly(el: HTMLElement, from: Pt, to: Pt, o: {
  dur: number; delay?: number; arc?: number; s0?: number; s1?: number; o1?: number; spin?: number; pop?: boolean; onArrive?: () => void;
}): boolean {
  const k = fxK();
  if (!k || !canFly()) return false;
  live++;
  el.classList.add('tfx-fly');
  el.style.left = '0';
  el.style.top = '0';
  fxLayer().appendChild(el);
  const w = el.offsetWidth, h = el.offsetHeight;
  const s0 = o.s0 ?? 1, s1 = o.s1 ?? 1;
  const at = (p: Pt, s: number, r = 0) => `translate(${p.x - w / 2}px, ${p.y - h / 2}px) scale(${s}) rotate(${r}deg)`;
  const mid = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - (o.arc ?? 80) };
  const frames: Keyframe[] = o.pop
    ? [
      { transform: at(from, s0 * 0.4), opacity: 0 },
      { transform: at({ x: from.x, y: from.y - 18 }, s0 * 1.35), opacity: 1, offset: 0.16 },
      { transform: at({ x: from.x, y: from.y - 22 }, s0), opacity: 1, offset: 0.26, easing: 'cubic-bezier(.5,0,.6,1)' },
      { transform: at(mid, (s0 + s1) / 2 * 1.08, (o.spin ?? 0) / 2), opacity: 1, offset: 0.62, easing: 'cubic-bezier(.3,0,.7,1)' },
      { transform: at(to, s1, o.spin ?? 0), opacity: o.o1 ?? 1 },
    ]
    : [
      { transform: at(from, s0), opacity: 1, easing: 'cubic-bezier(.4,0,.7,1)' },
      { transform: at(mid, (s0 + s1) / 2, (o.spin ?? 0) / 2), opacity: 1, offset: 0.5, easing: 'cubic-bezier(.3,0,.6,1)' },
      { transform: at(to, s1, o.spin ?? 0), opacity: o.o1 ?? 1 },
    ];
  const a = el.animate(frames, { duration: o.dur * k, delay: (o.delay ?? 0) * k, fill: 'both' });
  let done = false;
  const end = () => {
    if (done) return;
    done = true;
    live = Math.max(0, live - 1);
    el.remove();
    o.onArrive?.();
  };
  a.onfinish = end;
  a.oncancel = end;
  return true;
}

/** 原地浮字（左侧角色卡看不到时的退路）：从 at 往上飘、淡出 */
export function floatAt(el: HTMLElement, at: Pt, delay = 0) {
  const k = fxK();
  if (!k || !canFly()) return;
  live++;
  el.classList.add('tfx-fly');
  el.style.left = '0';
  el.style.top = '0';
  fxLayer().appendChild(el);
  const w = el.offsetWidth, h = el.offsetHeight;
  const tr = (dy: number, s: number) => `translate(${at.x - w / 2}px, ${at.y - h / 2 + dy}px) scale(${s})`;
  const a = el.animate([
    { transform: tr(0, 0.6), opacity: 0 },
    { transform: tr(-30, 1.25), opacity: 1, offset: 0.15 },
    { transform: tr(-40, 1), opacity: 1, offset: 0.3 },
    { transform: tr(-60, 1), opacity: 1, offset: 0.8 },
    { transform: tr(-90, 1), opacity: 0 },
  ], { duration: 1500 * k, delay: delay * k, fill: 'both', easing: 'cubic-bezier(.2,.8,.3,1)' });
  a.onfinish = a.oncancel = () => {
    live = Math.max(0, live - 1);
    el.remove();
  };
}

/** 数值到达：跳一下、发光（WAAPI，不改元素的 class，免得和 Preact 打架）；幅度跟着“数值滚动”的强度 */
export function bump(el: Element | null, good: boolean, color?: string) {
  const k = fxK();
  const a = fxLevel('numbers');
  if (!el || !k || !a) return;
  const c = color ?? (good ? '#ffe08a' : '#ff6a5a');
  (el as HTMLElement).animate([
    { transform: 'scale(1)', filter: 'none' },
    { transform: `scale(${1 + 0.55 * a})`, filter: `drop-shadow(0 0 ${6 * a}px ${c}) brightness(${1 + 0.6 * a})`, offset: 0.3 },
    { transform: `scale(${1 - 0.08 * a})`, offset: 0.65 },
    { transform: 'scale(1)', filter: 'none' },
  ], { duration: 520 * k, easing: 'ease-out' });
}

/**
 * 屏幕震动：版图（不在对局里时是 fallback 元素，例如设置面板）抖一下。
 * level 缺省取“屏幕震动”的强度，strength 是这次事件本身的力度（王冠 1、战斗受击 0.6……）
 */
export function shakeBoard(strength = 1, level = fxLevel('shake'), fallback?: Element | null) {
  const a = 9 * level * strength;
  if (a < 0.5) return;
  // 整块版图（连外框、特效画布一起）抖：只抖 SVG 的话它会和夜色画布错开，边上漏出一条没压暗的版图
  const el = document.querySelector('.board-wrap .map') ?? fallback;
  if (!el) return;
  const frames = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ transform: i === 6 ? 'none' : `translate(${(i % 2 ? -1 : 1) * a * (1 - i / 6)}px, ${(i % 3 - 1) * a * 0.6 * (1 - i / 6)}px)` }));
  (el as HTMLElement).animate(frames, { duration: 480 * (fxK() || 1), composite: 'add' });
}

// ---------- 锚点 ----------
/** 元素是否真的显示在屏幕上 */
export function shown(el: Element | null | undefined): el is HTMLElement {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 2 && r.height > 2 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
}

/** 左侧玩家卡片（紧凑条或完整卡） */
export function seatPanel(seat: number): HTMLElement | null {
  const el = document.querySelector<HTMLElement>(`.g-left [data-fx-seat="${seat}"]`)
    ?? document.querySelectorAll<HTMLElement>('.g-left .pmini, .g-left .pcard')[seat] ?? null;
  return shown(el) ? el : null;
}

export type StatKey = 'str' | 'craft' | 'fate' | 'gold' | 'life';
/** 角色卡上某项数值 */
export function statEl(seat: number, key: StatKey): HTMLElement | null {
  const p = seatPanel(seat);
  const el = p?.querySelector<HTMLElement>(`.s-${key}`);
  return shown(el) ? el : p;
}

/** 角色卡上的背包 / 法术位置 */
export function bagEl(seat: number, spell: boolean): HTMLElement | null {
  const p = seatPanel(seat);
  if (!p) return null;
  const ic = p.querySelectorAll<HTMLElement>('.pm-ic')[spell ? 1 : 0];
  if (shown(ic)) return ic;
  const it = p.querySelector<HTMLElement>(spell ? '.pc-spells, .pc-items' : '.pc-items');
  if (shown(it)) return it;
  const ava = p.querySelector<HTMLElement>('.pm-ava, .pc-ava');
  return shown(ava) ? ava : p;
}

/** 版图（中间一栏的地图）在屏幕上的范围 */
export function mapRect(): DOMRect | null {
  const m = document.querySelector('.board-wrap .map');
  return shown(m) ? m.getBoundingClientRect() : null;
}

/** 版图图片实际画出来的范围（和地图视口取交集） */
export function boardRect(): DOMRect | null {
  const m = mapRect();
  if (!m) return null;
  const g = document.querySelector('.board-wrap .map svg > g');
  const r = g?.getBoundingClientRect();
  if (!r || r.width < 10) return m;
  const x0 = Math.max(m.left, r.left), y0 = Math.max(m.top, r.top), x1 = Math.min(m.right, r.right), y1 = Math.min(m.bottom, r.bottom);
  return x1 - x0 > 40 && y1 - y0 > 40 ? new DOMRect(x0, y0, x1 - x0, y1 - y0) : m;
}

/** 棋子中心（不在当前版图 / 镜头外时返回 null） */
export function tokenPt(seat: number): Pt | null {
  const t = document.querySelector(`.board-wrap .map .tok-s${seat}`);
  const m = mapRect();
  if (!t || !m) return null;
  const r = t.getBoundingClientRect();
  const c = { x: r.left + r.width / 2, y: r.top + r.height * 0.42 };
  return c.x > m.left && c.x < m.right && c.y > m.top && c.y < m.bottom ? c : null;
}

/** 格子中心 */
export function spacePt(id: string | undefined): Pt | null {
  if (!id) return null;
  const el = document.querySelector(`.board-wrap .map .sp[data-sp="${id}"]`);
  const m = mapRect();
  if (!el || !m) return null;
  const c = centerOf(el.getBoundingClientRect());
  return c.x > m.left && c.x < m.right && c.y > m.top && c.y < m.bottom ? c : null;
}

/** 抽牌的起点：局势页的牌堆；不可见时用版图上的位置：冒险类牌堆在右上边缘，法术在左上，购买 / 护符在上沿中间；弃牌在右下 */
export function deckPt(deck: string | 'discard'): Pt {
  // 右栏“局势”页开着、那一摞在可见范围里（没被滚出面板）时，从局势页的牌堆飞出；否则退回版图边缘
  if (deck !== 'discard') {
    const el = deckAnchor(deck);
    if (shown(el)) {
      const r = el.getBoundingClientRect();
      const box = el.closest('.state-panel')?.getBoundingClientRect();
      // 扩展牌堆那一排放不下时横向滚动：滚到看不见的那一摞也不算
      const row = el.closest('.ds-more')?.getBoundingClientRect();
      const cy = r.top + r.height / 2, cx = r.left + r.width / 2;
      if ((!box || (cy > box.top && cy < box.bottom)) && (!row || (cx > row.left && cx < row.right))) return centerOf(r);
    }
  }
  const b = boardRect() ?? new DOMRect(innerWidth * 0.3, innerHeight * 0.2, innerWidth * 0.4, innerHeight * 0.6);
  const at = (fx: number, fy: number): Pt => ({ x: b.left + b.width * fx, y: b.top + b.height * fy });
  if (deck === 'discard') return at(0.93, 0.88);
  if (deck === 'spell') return at(0.07, 0.14);
  if (deck === 'purchase' || deck === 'talisman' || deck === 'treasure' || deck === 'relic' || deck === 'reward') return at(0.5, 0.08);
  return at(0.93, 0.14);
}

/** 迷你卡背 / 卡面（飞行用） */
export function miniCard(id: string | null, art: string | null, name: string, icon: string): HTMLElement {
  const el = document.createElement('div');
  el.className = `tfx-mini ${id ? '' : 'back'}`;
  if (id) {
    const ic = document.createElement('i');
    ic.textContent = icon;
    el.appendChild(ic);
    if (art) {
      const img = document.createElement('img');
      img.src = art;
      img.alt = '';
      img.onerror = () => img.remove();
      el.appendChild(img);
    }
    const b = document.createElement('b');
    b.textContent = name;
    el.appendChild(b);
  }
  return el;
}
