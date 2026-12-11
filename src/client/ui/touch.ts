// 触屏：手机上“点一下”会顺带触发电脑上的悬停（mouseenter），悬浮卡和点开的大图叠在一起。
// 这里记下最近一次手指按下的时间，悬浮层据此改成贴底的说明卡（hc-sheet），点别处收起。
let last = 0;
const outside: (() => void)[] = [];

if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    last = Date.now();
    // 点在说明卡外面：收起所有说明卡（这一下如果又点在别的术语上，随后的 mouseenter 会再打开新的）
    if (!(e.target as Element | null)?.closest?.('.hc-sheet, .term-tip.sheet')) for (const f of outside) f();
  }, true);
}

/** 刚刚是手指（或笔）在点：之后约一秒内的悬停事件都当作点按 */
export const touchRecent = () => Date.now() - last < 1000;

/** 没有鼠标悬停的设备，或者刚刚是手指点的 */
export const touchMode = () => touchRecent() || (typeof matchMedia !== 'undefined' && matchMedia('(hover: none)').matches);

/** 手指点在说明卡外面时要做的事（收起悬浮层）；返回取消登记的函数 */
export function onTouchOutside(fn: () => void) {
  outside.push(fn);
  return () => {
    const i = outside.indexOf(fn);
    if (i >= 0) outside.splice(i, 1);
  };
}
