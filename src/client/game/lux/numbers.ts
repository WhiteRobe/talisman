// 数值滚动（numbers）：左侧角色卡的属性、金币变化时，数字像里程表一样滚到新值。
// 和 fx/TableFx 的“数值晚到”协调：那边在飞行物到达前把文字节点改回旧值、到达时再亮出新值。
// 这里不碰文字节点（免得和它抢），只盯“屏幕上实际显示的数”：同一批改动里先变新值又被改回旧值的，最终没变，不滚；
// 等飞行物到达、真的亮出新值时才滚。滚动是叠在原数字上的一列数字（transform 动画），原数字只是暂时设成透明填充。
import { shown } from '../fx/core';
import { prefs } from '../../store';
import { lv, quietSeat } from './core';

/** 和 TableFx 的 holdNode 一致：有 <b> 用 <b>，否则用元素本身；取第一个带数字的直接文字节点 */
function hostOf(el: Element): HTMLElement {
  return (el.querySelector('b') ?? el) as HTMLElement;
}
function textOf(host: HTMLElement): Text | null {
  for (const n of host.childNodes) if (n.nodeType === 3 && /\d/.test(n.nodeValue ?? '')) return n as Text;
  return null;
}
function read(el: Element): number | null {
  const t = textOf(hostOf(el));
  const m = t && /-?\d+/.exec(t.nodeValue ?? '');
  return m ? Number(m[0]) : null;
}

type Roll = { cancel: () => void };
const rolling = new WeakMap<Element, Roll>();

function roll(el: HTMLElement, from: number, to: number) {
  const k = lv('numbers');
  rolling.get(el)?.cancel();
  if (!k || quietSeat() || document.hidden || !shown(el)) return;
  const host = hostOf(el);
  const node = textOf(host);
  if (!node) return;
  const range = document.createRange();
  range.selectNodeContents(node);
  const rr = range.getBoundingClientRect();
  const hr = host.getBoundingClientRect();
  if (rr.width < 1 || rr.height < 4) return;
  // 中间要经过的数：强度越高、差得越多，滚过的格子越多（最多 6 格）
  const diff = Math.abs(to - from);
  const n = Math.max(1, Math.min(diff, Math.round(1 + 5 * k)));
  const seq = Array.from({ length: n + 1 }, (_, i) => Math.round(from + ((to - from) * i) / n));
  const up = to > from;
  const h = rr.height;
  const chars = Math.max(String(from).length, String(to).length);
  const cw = rr.width / Math.max(1, (node.nodeValue ?? '').trim().length || 1);
  const cs = getComputedStyle(host);
  const box = document.createElement('span');
  box.className = 'lux-roll';
  Object.assign(box.style, {
    left: `${rr.left - hr.left - (chars * cw - rr.width) / 2}px`, top: `${rr.top - hr.top}px`, width: `${chars * cw}px`, height: `${h}px`,
    lineHeight: `${h}px`, textShadow: cs.textShadow,
  });
  const col = document.createElement('span');
  col.className = 'lux-roll-col';
  for (const v of up ? seq : [...seq].reverse()) {
    const s = document.createElement('span');
    s.textContent = String(v);
    s.style.height = `${h}px`;
    col.appendChild(s);
  }
  box.appendChild(col);
  const posWas = host.style.position;
  if (cs.position === 'static') host.style.position = 'relative';
  host.appendChild(box);
  const sp = prefs.value.speed || 1;
  const dur = (360 + 70 * n) * sp;
  const a0 = `translateY(${up ? 0 : -n * h}px)`, a1 = `translateY(${up ? -n * h : 0}px)`;
  const anim = col.animate([{ transform: a0 }, { transform: a1 }], { duration: dur, easing: `cubic-bezier(.2,.8,.3,${(1 + 0.25 * k).toFixed(2)})`, fill: 'both' });
  const hide = host.animate([{ webkitTextFillColor: 'transparent', textShadow: 'none' }, { webkitTextFillColor: 'transparent', textShadow: 'none' }] as Keyframe[], { duration: dur });
  let done = false;
  const end = () => {
    if (done) return;
    done = true;
    anim.cancel();
    hide.cancel();
    box.remove();
    host.style.position = posWas;
    if (rolling.get(el) === r) rolling.delete(el);
  };
  const r: Roll = { cancel: end };
  rolling.set(el, r);
  anim.onfinish = end;
}

/** 盯住左栏（角色卡）的数值；返回停止函数 */
export function watchNumbers(root: HTMLElement): () => void {
  const last = new WeakMap<Element, number>();
  const scan = (n: Element) => n.querySelectorAll('[data-stat]').forEach((el) => {
    const v = read(el);
    if (v !== null) last.set(el, v);
  });
  scan(root);
  const mo = new MutationObserver((recs) => {
    const touched = new Set<HTMLElement>();
    for (const r of recs) {
      const t = (r.target.nodeType === 3 ? r.target.parentElement : r.target) as HTMLElement | null;
      if (!t) continue;
      // 新出现的角色卡（切换紧凑 / 完整）：只记下数值
      for (const a of r.addedNodes) if (a.nodeType === 1 && !(a as HTMLElement).classList.contains('lux-roll')) {
        scan(a as HTMLElement);
        if ((a as HTMLElement).matches?.('[data-stat]')) scan(a.parentElement ?? root);
      }
      const el = t.closest('[data-stat]') as HTMLElement | null;
      if (el && root.contains(el)) touched.add(el);
    }
    for (const el of touched) {
      const v = read(el);
      if (v === null) continue;
      const old = last.get(el);
      last.set(el, v);
      if (old !== undefined && old !== v) roll(el, old, v);
    }
  });
  mo.observe(root, { subtree: true, childList: true, characterData: true });
  return () => mo.disconnect();
}
