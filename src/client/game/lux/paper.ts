// 面板与弹窗（paper）：打开时像纸张从折痕处展开（纯 CSS，见 styles.css 的 lux 区块）；
// 合上时 Preact 已经把弹窗删掉了，这里复制一份留在原处，折起来淡出后再移除（只处理铺满全屏的 .modal，复制件不受原来的父元素影响）。
// 不是铺满全屏的弹出物（快捷面板、新手引导卡、悬停卡）由组件自己用 useLinger 多留一会儿，CSS 的 .lux-out 负责收起。
import { useEffect, useRef, useState } from 'preact/hooks';
import { prefs } from '../../store';
import { lv } from './core';

let installed = false;
let live = 0;

function fold(node: HTMLElement) {
  const k = lv('paper');
  if (!k || live >= 2 || document.hidden) return;
  const ghost = node.cloneNode(true) as HTMLElement;
  ghost.classList.add('lux-closing');
  ghost.setAttribute('aria-hidden', 'true');
  document.body.appendChild(ghost);
  live++;
  const dur = 300;
  const inner = ghost.firstElementChild as HTMLElement | null;
  inner?.animate([
    { transform: 'perspective(1400px) rotateX(0deg) translateY(0) scale(1)', opacity: 1 },
    { transform: `perspective(1400px) rotateX(${(58 * k).toFixed(1)}deg) translateY(${(-28 * k).toFixed(1)}px) scale(${(1 - 0.08 * k).toFixed(3)})`, opacity: 0 },
  ], { duration: dur, easing: 'cubic-bezier(.5,0,.75,.4)', fill: 'forwards' });
  const a = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur, easing: 'ease-in', fill: 'forwards' });
  a.onfinish = a.oncancel = () => {
    live--;
    ghost.remove();
  };
}

export function installPaper() {
  if (installed || typeof MutationObserver === 'undefined') return;
  installed = true;
  const mo = new MutationObserver((recs) => {
    for (const r of recs) {
      if (!r.removedNodes.length || !(r.target as Node).isConnected) continue;
      for (const n of r.removedNodes) {
        if (n.nodeType === 1 && (n as HTMLElement).classList.contains('modal') && !(n as HTMLElement).classList.contains('lux-closing')) fold(n as HTMLElement);
      }
    }
  });
  mo.observe(document.body, { childList: true, subtree: true });
}

/**
 * 组件内弹出物的收起动画：value 消失（变成假值），或换成另一个（给了 keyOf 且键不同）时，
 * 把上一个值再留 ms 毫秒，交给调用方画成“正在收起”的样子（加 lux-out 类，CSS 里折起 / 淡出），之后返回 null。
 * ms 比 CSS 收起动画略长一点（动画开始得比计时晚几帧，fill 停在透明上，免得没放完就被删掉）。
 * 强度 0（或关掉动画、页面在后台）时直接消失；时长按倍速缩短（和 Board 对有限次数 CSS 动画的加速一致）。
 */
export function useLinger<T>(value: T | null | undefined | false, ms: number, keyOf?: (v: T) => unknown): T | null {
  const st = useRef<{ last: T | null; ghost: T | null; t?: ReturnType<typeof setTimeout> }>({ last: null, ghost: null });
  const [, bump] = useState(0);
  useEffect(() => () => clearTimeout(st.current.t), []);
  const s = st.current;
  const cur = value || null;
  const prev = s.last;
  if (prev !== null && (cur === null || (keyOf && keyOf(cur) !== keyOf(prev)))) {
    clearTimeout(s.t);
    s.ghost = null;
    if (lv('paper') && !document.hidden) {
      s.ghost = prev;
      s.t = setTimeout(() => {
        s.ghost = null;
        bump((n) => n + 1);
      }, ms * (prefs.value.speed || 1));
    }
  } else if (cur !== null && s.ghost !== null && !keyOf) {
    // 同一个弹出物又打开了：不再画收起的那份
    clearTimeout(s.t);
    s.ghost = null;
  }
  s.last = cur;
  return s.ghost;
}
