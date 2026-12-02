// 卡牌倾斜（cardTilt）：手牌小卡、图鉴 / 弹窗 / 决策面板里的卡面跟着鼠标做 3D 倾斜，一道镜面反光跟着移动；
// 跟着鼠标走的悬停大卡（鼠标不在它上面）按鼠标的速度轻轻摆动。
// 只改元素的内联 transform 和两个 CSS 变量（Preact 不管这些），离开时复原；一次指针移动最多处理一帧。
import { lv } from './core';

/** 正在倾斜的卡（鼠标下面那张） */
let cur: HTMLElement | null = null;
let raf = 0;
let px = 0, py = 0;
let target: HTMLElement | null = null;

/** 能倾斜的卡：版图外的卡面、手牌小卡；正在飞行 / 翻面的动画里的不动 */
function tiltable(t: EventTarget | null): HTMLElement | null {
  const el = (t as Element | null)?.closest?.('.card, .mc') as HTMLElement | null;
  if (!el || el.closest('.tfx-layer, .tfx-draw-root, .fx, .hover-card, .lux-closing')) return null;
  return el;
}

/** 小卡悬停时本来的抬起（CSS :hover 的 transform 会被内联样式盖掉，这里补上） */
function lift(el: HTMLElement): string {
  if (!el.classList.contains('mc')) return '';
  return el.classList.contains('hot') ? 'translateY(-8px) scale(1.08)' : 'translateY(-6px) scale(1.06)';
}

function reset(el: HTMLElement) {
  el.style.transform = '';
  el.style.setProperty('--lux-ga', '0');
  // 复原的过渡放完再撤掉内联过渡，免得影响别的动画
  setTimeout(() => {
    if (el !== cur) el.style.transition = '';
  }, 260);
}

function apply() {
  raf = 0;
  const el = target;
  if (cur && cur !== el) reset(cur);
  cur = el;
  if (!el) return;
  const k = lv('cardTilt');
  if (!k) return reset(el);
  const r = el.getBoundingClientRect();
  if (r.width < 8) return;
  const nx = Math.max(-1, Math.min(1, ((px - r.left) / r.width) * 2 - 1));
  const ny = Math.max(-1, Math.min(1, ((py - r.top) / r.height) * 2 - 1));
  const small = r.width < 140;
  const A = (small ? 16 : 11) * k;
  if (!el.style.transition) el.style.transition = 'transform .14s ease-out';
  el.style.transform = `perspective(${small ? 380 : 900}px) ${lift(el)} rotateX(${(-ny * A).toFixed(2)}deg) rotateY(${(nx * A).toFixed(2)}deg)`;
  // 反光带：鼠标在左边时光在右边（像一块被光照着的卡面）
  el.style.setProperty('--lux-gx', `${(50 - nx * 60).toFixed(1)}%`);
  el.style.setProperty('--lux-gy', `${(50 - ny * 40).toFixed(1)}%`);
  el.style.setProperty('--lux-ga', (0.25 + 0.55 * k * Math.min(1, Math.hypot(nx, ny))).toFixed(2));
}

// ---------- 悬停大卡：按鼠标速度摆动 ----------
let swayRaf = 0;
let vx = 0, vy = 0, lx = -1, ly = -1, rx = 0, ry = 0;
function sway() {
  swayRaf = 0;
  const el = document.querySelector<HTMLElement>('.hover-card > .card');
  const k = lv('cardTilt');
  if (!el || !k || document.hidden) {
    rx = ry = vx = vy = 0;
    return;
  }
  // 目标角度随速度，速度自己衰减；角度平滑跟上
  vx *= 0.82;
  vy *= 0.82;
  const tx = Math.max(-14, Math.min(14, vx * 0.6)) * k;
  const ty = Math.max(-10, Math.min(10, -vy * 0.6)) * k;
  ry += (tx - ry) * 0.25;
  rx += (ty - rx) * 0.25;
  el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
  el.style.setProperty('--lux-gx', `${(50 - ry * 4).toFixed(1)}%`);
  el.style.setProperty('--lux-gy', `${(50 + rx * 4).toFixed(1)}%`);
  el.style.setProperty('--lux-ga', Math.min(0.8, 0.2 + Math.hypot(rx, ry) * 0.05).toFixed(2));
  if (Math.abs(rx) + Math.abs(ry) + Math.abs(vx) + Math.abs(vy) > 0.05) swayRaf = requestAnimationFrame(sway);
}

let installed = false;
export function installTilt() {
  if (installed) return;
  installed = true;
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    px = e.clientX;
    py = e.clientY;
    target = tiltable(e.target);
    if ((target || cur) && !raf) raf = requestAnimationFrame(apply);
    if (lx >= 0) {
      vx = vx * 0.5 + (e.clientX - lx) * 0.5;
      vy = vy * 0.5 + (e.clientY - ly) * 0.5;
    }
    lx = e.clientX;
    ly = e.clientY;
    if (!swayRaf && document.querySelector('.hover-card > .card')) swayRaf = requestAnimationFrame(sway);
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => {
    target = null;
    if (!raf) raf = requestAnimationFrame(apply);
  });
}
