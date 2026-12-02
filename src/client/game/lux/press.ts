// 按钮按下（press）：按下的位置晕开一圈墨迹，溅出几粒金粉。全部放在一个不接收鼠标的固定图层里，只动 transform / opacity。
import { lv } from './core';

/** 同时在场的元素上限 */
const MAX = 36;
let layer: HTMLDivElement | null = null;
let live = 0;

function getLayer(): HTMLDivElement {
  if (layer && layer.isConnected) return layer;
  layer = document.createElement('div');
  layer.className = 'lux-press-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);
  return layer;
}

function spawn(cls: string, x: number, y: number, frames: Keyframe[], dur: number) {
  if (live >= MAX) return;
  const el = document.createElement('i');
  el.className = cls;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  getLayer().appendChild(el);
  live++;
  const a = el.animate(frames, { duration: dur, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
  a.onfinish = a.oncancel = () => {
    live--;
    el.remove();
  };
}

let installed = false;
export function installPress() {
  if (installed) return;
  installed = true;
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || document.hidden) return;
    const b = (e.target as Element | null)?.closest?.('button, .btn, [role="button"]') as HTMLButtonElement | null;
    if (!b || b.disabled) return;
    const k = lv('press');
    if (!k) return;
    const x = e.clientX, y = e.clientY;
    // 墨迹按按钮大小晕开，金粉往四周溅
    const r = b.getBoundingClientRect();
    const size = Math.max(26, Math.min(90, Math.max(r.width, r.height) * 0.9));
    spawn('lux-ink', x, y, [
      { transform: 'translate(-50%,-50%) scale(.15)', opacity: 0.55 * k },
      { transform: `translate(-50%,-50%) scale(${(size / 40).toFixed(2)})`, opacity: 0 },
    ], 520);
    const n = Math.round(3 + 5 * k);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.6;
      const d = (14 + Math.random() * 22) * (0.6 + 0.4 * k);
      spawn('lux-mote', x, y, [
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
        { transform: `translate(calc(-50% + ${(Math.cos(a) * d).toFixed(1)}px), calc(-50% + ${(Math.sin(a) * d - 6).toFixed(1)}px)) scale(.3)`, opacity: 0 },
      ], 420 + Math.random() * 260);
    }
  }, { capture: true, passive: true });
}
