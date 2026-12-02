// 面板与弹窗（paper）：打开时像纸张从折痕处展开（纯 CSS，见 styles.css 的 lux 区块）；
// 合上时 Preact 已经把弹窗删掉了，这里复制一份留在原处，折起来淡出后再移除（只处理铺满全屏的 .modal，复制件不受原来的父元素影响）。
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
