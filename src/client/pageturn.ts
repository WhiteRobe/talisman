// 书本翻页：一张真正的“书页”以中缝为轴翻过去（3D），正面是旧页、背面是带透印的纸背，新页在底下逐渐露出来。
// 游戏手册（game/Manual.tsx）的翻章和设置面板（settings/Settings.tsx）的切页共用这一套。
//
// 做法：翻页前把当前页的 DOM 克隆下来（连同滚动位置、表单值），换页渲染完后在书里叠一层舞台（.turn-stage）：
// - 书页切成 3 条竖条，一条套一条地铰接：外层整体转 rotateY(0 → -180deg)，每条再比上一条多转一点点，模拟纸张拱起；
// - 正反两面各自 backface-visibility: hidden，正面靠中缝一侧渐暗、远端高光，越过 90° 后背面由暗转亮；
// - 底下的页面上有一道投影跟着书页边缘走，书页落到对面时对面那页也有投影；
// - 所有图层用同一时长、同一缓动的 WAAPI 动画，关键帧按同一条进度采样，光影和角度严格同步。
// 往回翻：同一条时间线倒着取样（书页从对面翻回来，正面是新页，底下垫着旧页）。
// 窄屏单页 / 对面页太窄（设置面板的书签栏）：书页翻过去时淡出，像整页向左卷走。
// 强度 fxLevel('paper')：0（或倍速“无动画”）直接换页；0–1 之间按比例缩短时长、减弱光影与弯曲。
import { useLayoutEffect, useRef } from 'preact/hooks';
import { pageTurnSound } from './audio';
import { fxLevel } from './fxlevel';
import { prefs } from './store';

/** 一页的快照：克隆的 DOM + 各个滚动容器的位置 */
export interface PageSnap {
  node: HTMLElement;
  scrolls: [number, number][];
}

export interface TurnEls {
  /** 书（舞台挂在它下面，书页、投影都按它定位） */
  host: HTMLElement | null;
  /** 翻动的那一页（右页） */
  page: HTMLElement | null;
  /** 对面那页（左页）；窄屏单页时不传或不可见 */
  opposite?: HTMLElement | null;
}

export interface TurnHandle {
  /** 立刻翻完（移除书页和投影） */
  finish(): void;
}

/** 基础时长（毫秒），再乘倍速、按强度缩短 */
export const TURN_MS = 780;
/** 开头稍慢（纸被掀起），中段快，落下减速并有一点点回弹 */
export const TURN_EASE = 'cubic-bezier(.52,.04,.26,1.035)';
const STRIPS = 3;
/** 关键帧采样数 */
const N = 24;

/** 翻页强度：0 = 不翻（直接换页） */
export const turnLevel = () => fxLevel('paper');

/** 克隆一页：滚动位置、输入框的当前值一并记下（cloneNode 不带这些） */
export function snapPage(page: HTMLElement): PageSnap {
  const node = page.cloneNode(true) as HTMLElement;
  const scrolls: [number, number][] = [];
  const src = page.querySelectorAll<HTMLElement>('*');
  const dst = node.querySelectorAll<HTMLElement>('*');
  src.forEach((el, i) => {
    if (el.scrollTop > 0) scrolls.push([i, el.scrollTop]);
    if (el instanceof HTMLInputElement) {
      const d = dst[i] as HTMLInputElement;
      d.value = el.value;
      d.checked = el.checked;
    }
  });
  node.removeAttribute('id');
  node.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
  return { node, scrolls };
}

/** 克隆插进文档后恢复滚动位置 */
function restoreScroll(snap: PageSnap, node: HTMLElement) {
  if (!snap.scrolls.length) return;
  const all = node.querySelectorAll<HTMLElement>('*');
  for (const [i, top] of snap.scrolls) if (all[i]) all[i].scrollTop = top;
}

function cloneOf(snap: PageSnap, cls: string) {
  const n = snap.node.cloneNode(true) as HTMLElement;
  n.classList.add('turn-clone', ...cls.split(' ').filter(Boolean));
  n.setAttribute('aria-hidden', 'true');
  n.setAttribute('inert', '');
  return n;
}

/** 元素在 host 里的布局位置（不受 transform 影响） */
function boxIn(el: HTMLElement, host: HTMLElement) {
  let x = 0, y = 0;
  let e: HTMLElement | null = el;
  while (e && e !== host) {
    x += e.offsetLeft;
    y += e.offsetTop;
    const p = e.offsetParent as HTMLElement | null;
    if (p && p !== host && host.contains(p)) {
      x += p.clientLeft;
      y += p.clientTop;
    }
    e = p && host.contains(p) ? p : null;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

const div = (cls: string, style: Partial<CSSStyleDeclaration> = {}) => {
  const d = document.createElement('div');
  d.className = cls;
  Object.assign(d.style, style);
  return d;
};
const px = (n: number) => `${n.toFixed(2)}px`;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };

/**
 * 翻一页。old：换页前的快照；els.page 此时已经是新页。dir 1 = 下一页（右往左翻），-1 = 上一页（左往右翻回来）
 * 返回句柄（finish 立刻翻完）；条件不满足（强度 0、元素不在）时返回 null，等于直接换页
 */
export function turnPage(old: PageSnap, els: TurnEls, dir: 1 | -1): TurnHandle | null {
  const { host, page } = els;
  const k = turnLevel();
  if (!host || !page || !page.isConnected || k <= 0 || typeof page.animate !== 'function') return null;
  const pg = boxIn(page, host);
  if (pg.w < 40 || pg.h < 40) return null;
  const opp = els.opposite && els.opposite.offsetWidth > 0 && getComputedStyle(els.opposite).visibility !== 'hidden' ? boxIn(els.opposite, host) : null;
  const book = !!opp && opp.x + opp.w <= pg.x + 2;

  // 中缝（转轴）：两页之间的书脊正中；单页时就在页的左边缘
  const axisX = book ? (opp!.x + opp!.w + pg.x) / 2 : pg.x;
  const axisOff = pg.x - axisX;
  // 书页落到对面时横向缩成对面那页的宽，不至于伸出书外；对面太窄（设置的书签栏）或单页：翻过去时淡出，像整页卷走
  const ratio = book ? (opp!.w + axisOff) / (pg.w + axisOff) : 1;
  const fold = book && ratio >= 0.5;
  const sx = book ? Math.max(0.4, Math.min(1, ratio)) : 1;
  const maxA = fold ? 180 : book ? 168 : 158;
  const fadeFrom = fold ? 0.9 : 0.5;
  const P = Math.max(1600, pg.w * 4);
  const dur = TURN_MS * (prefs.value.speed || 1) * (0.55 + 0.45 * k);
  const curl = 9 * k;

  const front = dir > 0 ? old : snapPage(page);
  const stage = div('turn-stage', { perspective: px(P), perspectiveOrigin: `${px(axisX)} ${px(pg.y + pg.h / 2)}` });
  stage.setAttribute('aria-hidden', 'true');
  const rect = (b: { x: number; y: number; w: number; h: number }) => ({ left: px(b.x), top: px(b.y), width: px(b.w), height: px(b.h) });

  // 往回翻：新页已经渲染好了，底下先垫一张旧页，书页翻回来盖住它
  if (dir < 0) {
    const under = div('turn-under', rect(pg));
    under.appendChild(cloneOf(old, ''));
    stage.appendChild(under);
  }
  // 底下那页上的投影
  const cast = div('turn-cast', rect(pg));
  const castBand = div('turn-band turn-band-r', { width: px(pg.w) });
  cast.appendChild(castBand);
  stage.appendChild(cast);
  // 对面那页上的投影
  let oppBand: HTMLElement | null = null;
  if (opp) {
    const oc = div('turn-cast turn-cast-l', rect(opp));
    oppBand = div('turn-band turn-band-l', { width: px(opp.w) });
    oc.appendChild(oppBand);
    stage.appendChild(oc);
  }

  // 书页：外层转整体角度，竖条一条套一条地铰接
  const leaf = div('turn-leaf', { ...rect(pg), transformOrigin: `${px(-axisOff)} 50%` });
  const sw = pg.w / STRIPS;
  const strips: HTMLElement[] = [];
  const faces: HTMLElement[] = [];
  const fShades: HTMLElement[] = [];
  const bShades: HTMLElement[] = [];
  const clones: HTMLElement[] = [];
  let parent: HTMLElement = leaf;
  for (let i = 0; i < STRIPS; i++) {
    const last = i === STRIPS - 1;
    const strip = div('turn-strip', { left: i ? px(sw) : '0px', width: px(sw + (last ? 0 : 0.6)), height: px(pg.h) });
    // 正面：旧页（往回翻时是新页）的这一条
    const f = div(`turn-face turn-front${last ? ' turn-edge' : ''}`);
    const fin = div('turn-inner', { left: px(-i * sw), width: px(pg.w) });
    const fc = cloneOf(front, '');
    fin.appendChild(fc);
    clones.push(fc);
    const fs = div('turn-shade turn-shade-f');
    fin.appendChild(fs);
    f.appendChild(fin);
    // 背面：纸背 + 淡淡的透印（正面的字从背后看是反的）
    const b = div(`turn-face turn-back${last ? ' turn-edge' : ''}`);
    const bin = div('turn-inner', { left: '0px', width: px(pg.w), transformOrigin: '0 0', transform: `translateX(${px(i * sw + sw)}) scaleX(-1)` });
    const ghost = cloneOf(front, 'turn-ghost');
    bin.appendChild(ghost);
    clones.push(ghost);
    const bs = div('turn-shade turn-shade-b');
    bin.appendChild(bs);
    b.appendChild(bin);
    strip.appendChild(f);
    strip.appendChild(b);
    parent.appendChild(strip);
    parent = strip;
    strips.push(strip);
    faces.push(f, b);
    fShades.push(fs);
    bShades.push(bs);
  }
  stage.appendChild(leaf);
  host.appendChild(stage);
  for (const c of clones) restoreScroll(front, c);
  if (dir < 0) restoreScroll(old, stage.querySelector('.turn-under > .turn-clone')!);

  // ---- 同一条时间线：q = 翻过去的进度（0 = 平躺在右边，1 = 落到对面）；往回翻就倒着取样 ----
  // 弯曲：掀起时外缘领先（纸拱起），落下时外缘落后，两头都是平的
  const curlAt = (q: number) => -curl * Math.sin(2 * Math.PI * q) * (q < 0.5 ? 1 : 0.8);
  const edgeAt = (a: number, q: number) => {
    // 书页外缘在屏幕上的横坐标：沿着各条铰接的竖条走到外缘，再做透视投影
    const scale = 1 + (sx - 1) * q;
    const d = curlAt(q);
    let x = axisOff * Math.cos((a * Math.PI) / 180), z = axisOff * Math.sin((a * Math.PI) / 180);
    for (let i = 0; i < STRIPS; i++) {
      const t = ((a - i * d) * Math.PI) / 180;
      x += sw * scale * Math.cos(t);
      z += sw * scale * Math.sin(t);
    }
    return axisX + (x * P) / (P - z);
  };
  const kf = {
    leaf: [] as Keyframe[], strip: [] as Keyframe[], face: [] as Keyframe[], fs: [] as Keyframe[], bs: [] as Keyframe[],
    cast: [] as Keyframe[], opp: [] as Keyframe[],
  };
  for (let j = 0; j <= N; j++) {
    const offset = j / N;
    const q = dir > 0 ? offset : 1 - offset;
    const a = q * maxA;
    const s = Math.sin((a * Math.PI) / 180);
    kf.leaf.push({ offset, transform: `rotateY(${(-a).toFixed(3)}deg) scaleX(${(1 + (sx - 1) * q).toFixed(4)})` });
    kf.strip.push({ offset, transform: `rotateY(${curlAt(q).toFixed(3)}deg)` });
    kf.face.push({ offset, opacity: q <= fadeFrom ? 1 : 1 - smooth((q - fadeFrom) / (1 - fadeFrom)) });
    // 正面：越竖起来越暗（靠中缝一侧最暗，远端留一道高光）
    kf.fs.push({ offset, opacity: k * Math.pow(clamp01(q / 0.5), 0.85) });
    // 背面：刚越过 90° 时最暗，落下时变亮
    kf.bs.push({ offset, opacity: k * (q < 0.5 ? 1 : 0.18 + 0.82 * Math.pow(1 - (q - 0.5) / 0.5, 1.3)) });
    // 底下那页的投影：翻起时贴着书页外缘、从外往中缝推，越竖越宽越淡；越过 90° 后缩回中缝
    let e: number, bw: number, op: number;
    if (a <= 90) {
      e = Math.max(0, edgeAt(a, q) - pg.x);
      bw = pg.w * (0.05 + 0.42 * s);
      op = 0.28 + 0.62 * Math.sqrt(s);
      if (q < 0.02) op *= q / 0.02;
    } else {
      e = 0;
      bw = pg.w * (0.03 + 0.5 * s);
      op = 0.15 + 0.75 * s;
    }
    kf.cast.push({ offset, transform: `translateX(${px(e)}) scaleX(${(bw / pg.w).toFixed(4)})`, opacity: k * op });
    // 对面那页的投影：书页落下时出现，越贴近越窄越浓，落定后随书页淡出
    if (opp) {
      let oe = opp.w, obw = opp.w * 0.3, oop = 0;
      if (a > 90) {
        oe = Math.min(opp.w, edgeAt(a, q) - opp.x);
        obw = opp.w * (0.04 + 0.5 * s);
        oop = 0.2 + 0.6 * (1 - s);
        if (q > fadeFrom) oop *= 1 - smooth((q - fadeFrom) / (1 - fadeFrom));
      } else {
        oop = 0.18 * smooth((a - 60) / 30);
        obw = opp.w * 0.35;
      }
      kf.opp.push({ offset, transform: `translateX(${px(oe - opp.w)}) scaleX(${(obw / opp.w).toFixed(4)})`, opacity: k * oop });
    }
  }

  const timing: KeyframeAnimationOptions = { duration: dur, easing: TURN_EASE, fill: 'both' };
  const anims: Animation[] = [
    leaf.animate(kf.leaf, timing),
    ...strips.slice(1).map((s) => s.animate(kf.strip, timing)),
    ...faces.map((f) => f.animate(kf.face, timing)),
    ...fShades.map((s) => s.animate(kf.fs, timing)),
    ...bShades.map((s) => s.animate(kf.bs, timing)),
    castBand.animate(kf.cast, timing),
    ...(oppBand ? [oppBand.animate(kf.opp, timing)] : []),
  ];
  pageTurnSound(dur);

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    for (const an of anims) an.cancel();
    stage.remove();
  };
  anims[0].onfinish = finish;
  // 兜底：动画被暂停 / 后台标签页节流时也别一直留着（调试暂停时别提前清掉：只在没有被暂停时生效）
  const guard = setInterval(() => {
    if (done) return clearInterval(guard);
    if (anims[0].playState === 'finished' || !stage.isConnected) {
      clearInterval(guard);
      finish();
    }
  }, 500);
  return { finish };
}

/**
 * Preact 里用：key 变了就翻页。order 用来判断方向（新 key 在后面 = 下一页）。
 * 渲染函数里发现 key 变了时 DOM 还是旧的，此时拍快照；换页提交后（layout effect）开始翻。
 * 上一次没翻完就来了新的一页：先把上一次直接翻完，再拍快照、开始这一次，不会叠出好几张书页。
 */
export function usePageTurn(key: string, order: readonly string[], els: () => TurnEls) {
  const prevKey = useRef(key);
  const active = useRef<TurnHandle | null>(null);
  const pending = useRef<{ snap: PageSnap; dir: 1 | -1 } | null>(null);
  if (prevKey.current !== key) {
    const from = prevKey.current;
    prevKey.current = key;
    active.current?.finish();
    active.current = null;
    pending.current = null;
    const page = els().page;
    if (key && from && page && page.isConnected && turnLevel() > 0) {
      const dir = order.indexOf(key) >= order.indexOf(from) ? 1 : -1;
      pending.current = { snap: snapPage(page), dir };
    }
  }
  useLayoutEffect(() => {
    const p = pending.current;
    pending.current = null;
    if (p) active.current = turnPage(p.snap, els(), p.dir);
  }, [key]);
  useLayoutEffect(() => () => active.current?.finish(), []);
}
