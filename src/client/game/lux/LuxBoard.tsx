// 版图上的“高级感”图层（BoardMap 里挂在 VfxLayer 之后，不接收鼠标）：
// · 一张画布：天气（暴风雪 / 冬季的雪、血月夜里贴地的薄雾）、棋子移动的光尘拖尾与落格扬尘、法术 / 护符的局部光晕；
//   画布叠在整张 SVG 上，拖尾和扬尘先画、再按棋子轮廓擦掉（cutTokens），看起来落在棋子后面；天气和光晕之后再画，仍在棋子前面；
// · 昼夜色温（night）：血月昼夜切换时整张版图的色温渐变；
// · 战斗焦点（focus）：战斗动画期间版图其余部分轻微虚化、加暗角，交战格留在焦点里（只在战斗期间挂上 backdrop-filter）；
// · 版图视差（parallax）：鼠标移动时底图和前景（特效画布里的粒子）反向轻移几像素。
//   只挪 SVG 里的内容和画布里画的东西，SVG、画布本身不动：外框和夜色永远贴着视口，边上不会漏出没压暗的版图。
// 性能：一张画布、最多 30 帧、预渲染光点贴图、粒子数有上限；没有东西要动或页面在后台时循环停下。
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { GameView } from '../../../engine/view';
import { prefs } from '../../store';
import type { Cam } from '../camera';
import { sprite } from '../vfx/Ambient';
import { luxFight, luxPar, lv, onLux, onPar, onVisible, setPar, svgBox, type LuxEvent, watchOnScreen } from './core';
import { lookOf } from '../../cosmetics/store';

type Rect = [number, number, number, number];
type Pt = [number, number];

/** 粒子上限（强度 1 时） */
const CAP = { snowHeavy: 150, snowLight: 55, mist: 9, trail: 110, dust: 60 };

interface Flake { x: number; y: number; vx: number; vy: number; r: number; a: number; ph: number }
interface Puff { x: number; y: number; r: number; vx: number; a: number; ph: number }
/** 版图坐标的粒子（拖尾、扬尘） */
interface Mote { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; dust: boolean; c?: string; glow?: boolean }
interface Move { seat: number; frames: { p: Pt; o: number }[]; ease: boolean; t0: number; dur: number; sc: number; landed: boolean; acc: number }
interface Ring { x: number; y: number; t0: number; life: number; sc: number; c?: string; glow?: boolean }

/**
 * 落地特效（成就奖励，按座位外观；默认扬尘）：落格时扬起的粒子颜色、数量倍率、往上飘还是往外散，以及地上那圈涟漪的颜色。
 * 粒子数仍受“棋子移动与落地”强度和上限约束。
 */
const LAND: Record<string, { c: string; ring: string; n: number; up?: boolean; glow?: boolean }> = {
  gold: { c: 'rgba(255,215,90,1)', ring: 'rgba(255,200,60,1)', n: 1.3, glow: true },
  frost: { c: 'rgba(214,242,255,1)', ring: 'rgba(230,250,255,1)', n: 1.2, glow: true },
  feather: { c: 'rgba(244,236,218,1)', ring: 'rgba(200,180,140,1)', n: 0.6, up: true },
  petals: { c: 'rgba(255,168,196,1)', ring: 'rgba(255,190,210,1)', n: 1, up: true },
  void: { c: 'rgba(150,90,255,1)', ring: 'rgba(110,40,220,1)', n: 1, glow: true },
  flame: { c: 'rgba(255,140,40,1)', ring: 'rgba(80,26,8,1)', n: 1.3, glow: true, up: true },
  thunder: { c: 'rgba(170,210,255,1)', ring: 'rgba(210,235,255,1)', n: 1.1, glow: true },
  // 商店专属
  snow: { c: 'rgba(255,255,255,1)', ring: 'rgba(225,240,255,1)', n: 0.8, up: true },
  sapphire: { c: 'rgba(110,165,255,1)', ring: 'rgba(60,120,240,1)', n: 1.2, glow: true },
  rosegold: { c: 'rgba(246,192,168,1)', ring: 'rgba(220,150,130,1)', n: 1.1, glow: true },
};
interface Glow { seat: number; color: string; big: boolean; t0: number; life: number }

interface S {
  cam: Cam;
  /** 上一次画画布时用的镜头 */
  drawnCam?: Cam;
  view: GameView;
  snow: number;
  mist: number;
  flakes: Flake[];
  puffs: Puff[];
  motes: Mote[];
  moves: Move[];
  rings: Ring[];
  glows: Glow[];
  raf: number;
  last: number;
  size: { w: number; h: number; dpr: number };
  /** 画布在视口里（滚出屏幕时天气循环停下） */
  onScreen: boolean;
}

/** 天气：暴风雪（大雪）；冰霜之地的冬季效果（黑冰、温迪戈之嚎、冰雪女王结局）小雪；血月的夜里起雾 */
function weatherOf(v: GameView): { snow: number; mist: number } {
  const frost = v.options.packs.includes('frostmarch') && (!!v.ext.blackIce || !!v.ext.wendigo || v.ending === 'end_ice_queen');
  return { snow: v.blizzard ? 1 : frost ? 0.4 : 0, mist: v.options.packs.includes('blood_moon') && v.ext.night ? 1 : 0 };
}

/** 按 Token 的关键帧算出移动路线（每段中间有抬起点，和 BoardMap 的 Token 一致） */
function framesOf(pts: Pt[], sc: number): { p: Pt; o: number }[] {
  const segs = pts.length - 1;
  const out: { p: Pt; o: number }[] = [];
  pts.forEach((q, i) => {
    out.push({ p: [q[0], q[1] + 50 * sc], o: i / segs });
    if (i < segs) {
      const n = pts[i + 1];
      const lift = Math.min(segs > 1 ? 70 : 180, Math.hypot(n[0] - q[0], n[1] - q[1]) * (segs > 1 ? 0.25 : 0.3));
      out.push({ p: [(q[0] + n[0]) / 2, (q[1] + n[1]) / 2 - lift + 50 * sc], o: (i + 0.5) / segs });
    }
  });
  return out;
}
function posAt(m: Move, t: number): Pt {
  const u = m.ease ? (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2) : t;
  const f = m.frames;
  for (let i = 1; i < f.length; i++) {
    if (u <= f[i].o) {
      const a = f[i - 1], b = f[i];
      const k = (u - a.o) / Math.max(1e-6, b.o - a.o);
      return [a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k];
    }
  }
  return f[f.length - 1].p;
}

/** 棋子挖空时要量的几块主体：立牌的底座、立牌（异形图 / 纸板）、名签；圆形头像的圆盘和名签 */
const TOKEN_PARTS = '.std-base-top, .std-base-side, .standee > g > image, .standee > g > rect, .standee > rect:not(.std-glow), :scope > circle[r="66"], :scope > rect';
/** 异形立牌图（透明底）：挖空时按图里不透明的部分擦，不留方框 */
const cutImgs = new Map<string, HTMLImageElement>();
function cutImg(href: string): HTMLImageElement | null {
  if (!href) return null;
  let im = cutImgs.get(href);
  if (!im) {
    im = new Image();
    im.src = href;
    cutImgs.set(href, im);
  }
  return im.complete && im.naturalWidth ? im : null;
}

/**
 * 把棋子占的地方从画布上擦掉（destination-out）：之前画的光尘拖尾、落格扬尘就像落在棋子后面。
 * 画布叠在整张 SVG 上面，没法插到棋子底下，只能这样“挖洞”；按棋子当前的屏幕位置量（含移动动画），
 * 只在有拖尾 / 扬尘时调用，每个棋子量几块，开销很小。
 */
function cutTokens(g: CanvasRenderingContext2D, map: Element, cb: DOMRect, dpr: number) {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.globalCompositeOperation = 'destination-out';
  g.globalAlpha = 1;
  g.fillStyle = '#000';
  for (const tok of map.querySelectorAll(':scope > svg .tok-p')) {
    for (const el of tok.querySelectorAll<SVGGraphicsElement>(TOKEN_PARTS)) {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const x = r.left - cb.left, y = r.top - cb.top, w = r.width, h = r.height;
      if (x > cb.width || y > cb.height || x + w < 0 || y + h < 0) continue;
      const tag = el.tagName;
      if (tag === 'image') {
        // xMidYMax meet：图按比例缩进框里，水平居中、贴底
        const im = cutImg(el.getAttribute('href') ?? '');
        if (im) {
          const k = Math.min(w / im.naturalWidth, h / im.naturalHeight);
          const iw = im.naturalWidth * k, ih = im.naturalHeight * k;
          g.drawImage(im, x + (w - iw) / 2, y + h - ih, iw, ih);
          continue;
        }
      }
      g.beginPath();
      if (tag === 'circle' || tag === 'ellipse') g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      else if (tag === 'path') g.roundRect(x, y, w, h, [2, 2, { x: w / 2, y: h * 0.6 }, { x: w / 2, y: h * 0.6 }]);
      else g.roundRect(x, y, w, h, Math.min(8, w / 2, h / 2));
      g.fill();
    }
  }
  g.globalCompositeOperation = 'source-over';
}

export function LuxBoard({ view, rects, cam, board }: { view: GameView; rects: Record<string, Rect>; cam: Cam; board: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const sRef = useRef<S | null>(null);
  const w = weatherOf(view);
  if (!sRef.current) sRef.current = { cam, view, snow: 0, mist: 0, flakes: [], puffs: [], motes: [], moves: [], rings: [], glows: [], raf: 0, last: 0, size: { w: 0, h: 0, dpr: 1 }, onScreen: true };
  const S = sRef.current;
  S.cam = cam;
  const camMoved = () => { const d = S.drawnCam, c = S.cam; return !d || d.x !== c.x || d.y !== c.y || d.w !== c.w || d.h !== c.h; };
  // 镜头一变就在同一帧重画（不等 30 帧的节流，也不等空闲的循环醒来），否则缩放 / 平移时画布上的东西落后版图一两帧，看着像抖
  // 视差偏移按版图坐标存在 SVG 上，缩放变了要按新的比例重算
  const reparallax = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    if (!camMoved()) return;
    cancelAnimationFrame(S.raf);
    S.raf = 0;
    frame(performance.now());
    reparallax.current?.();
  }, [cam.x, cam.y, cam.w, cam.h]);
  S.view = view;
  S.snow = w.snow;
  S.mist = w.mist;

  // ---- 昼夜色温：只在血月里有昼夜 ----
  const moon = view.options.packs.includes('blood_moon');
  const night = moon && !!view.ext.night;
  const lastNight = useRef(night);
  const [flash, setFlash] = useState<null | 'dusk' | 'dawn'>(null);
  useEffect(() => {
    if (lastNight.current === night) return;
    lastNight.current = night;
    if (!lv('night')) return;
    setFlash(night ? 'dusk' : 'dawn');
    const t = setTimeout(() => setFlash(null), 3000 * (prefs.value.speed || 1));
    return () => clearTimeout(t);
  }, [night]);

  // ---- 贴住 SVG ----
  useEffect(() => {
    const el = wrap.current;
    const map = el?.parentElement;
    const svg = map?.querySelector<SVGSVGElement>(':scope > svg');
    if (!el || !map || !svg) return;
    const fit = () => {
      const b = svgBox(map, svg);
      Object.assign(el.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
      const c = cv.current;
      if (c) {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        c.width = Math.max(1, Math.round(b.w * dpr));
        c.height = Math.max(1, Math.round(b.h * dpr));
        S.size = { w: b.w, h: b.h, dpr };
      }
      kick();
    };
    // SVG 和外框都要盯：外框内边距变了（SVG 尺寸不变、位置变了）也要重新贴
    const ro = new ResizeObserver(fit);
    ro.observe(svg);
    ro.observe(map);
    fit();
    const off = onLux(onEvent);
    const offV = onVisible(kick);
    const offP = onPar(kick);
    const offS = watchOnScreen(el, (on) => { S.onScreen = on; if (on) kick(); });
    return () => { ro.disconnect(); off(); offV(); offP(); offS(); cancelAnimationFrame(S.raf); S.raf = 0; };
  }, []);

  // ---- 视差 ----
  // SVG 元素和两张画布本身都不动（挪 SVG 会压到金色外框上，挪画布边上会空出一条，夜里就是视口边上一条没压暗的亮边）：
  // SVG 里的内容用 CSS translate 挪（--map-par，版图坐标），画布按 luxPar 把内容画偏
  useEffect(() => {
    const map = wrap.current?.parentElement;
    const svg = map?.querySelector<SVGSVGElement>(':scope > svg');
    if (!map || !svg) return;
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    const reset = () => {
      x = y = 0;
      svg.style.removeProperty('--map-par');
      if (luxPar.bx || luxPar.by || luxPar.fx || luxPar.fy) setPar(0, 0, 0, 0);
    };
    /** 按当前的偏移写到 SVG 和画布上 */
    const write = (k: number) => {
      const B = 6 * k, F = 4 * k;
      // 屏幕像素 → 版图坐标（SVG 里 CSS 的 px 就是 viewBox 的单位）
      const cam = S.cam, sz = S.size;
      const s = sz.w && cam.w ? Math.min(sz.w / cam.w, sz.h / cam.h) : 1;
      svg.style.setProperty('--map-par', `${((-x * B) / s).toFixed(2)}px ${((-y * B) / s).toFixed(2)}px`);
      setPar(-x * B, -y * B, x * F, y * F);
    };
    const apply = () => {
      raf = 0;
      const k = lv('parallax');
      if (!k || document.hidden) return reset();
      x += (tx - x) * 0.18;
      y += (ty - y) * 0.18;
      write(k);
      if (Math.abs(tx - x) + Math.abs(ty - y) > 0.004) raf = requestAnimationFrame(apply);
    };
    // 镜头缩放后同一帧里按新比例重写偏移（偏移存的是版图单位，等下一帧才改的话，这一帧内容会按旧比例偏出去再弹回来）
    reparallax.current = () => {
      const k = lv('parallax');
      if ((x || y) && k && !document.hidden) write(k);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || map.classList.contains('dragging') || !lv('parallax')) return;
      const r = map.getBoundingClientRect();
      tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      if (!raf) raf = requestAnimationFrame(apply);
    };
    const leave = () => {
      tx = ty = 0;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    map.addEventListener('pointermove', move, { passive: true });
    map.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      map.removeEventListener('pointermove', move);
      map.removeEventListener('pointerleave', leave);
      reparallax.current = null;
      reset();
    };
  }, []);

  function onEvent(e: LuxEvent) {
    const sp = prefs.value.speed || 1;
    if (e.k === 'move') {
      if (S.moves.length > 6) S.moves.shift();
      S.moves.push({ seat: e.seat, frames: framesOf(e.pts, e.sc), ease: e.pts.length === 2, t0: e.t0, dur: Math.max(120, e.dur), sc: e.sc, landed: false, acc: 0 });
    } else {
      if (S.glows.length > 5) S.glows.shift();
      S.glows.push({ seat: e.seat, color: e.color, big: !!e.big, t0: e.t0 + e.delay * sp, life: (e.big ? 2400 : 1600) * sp });
    }
    kick();
  }

  function kick() {
    if (!S.raf && !document.hidden) S.raf = requestAnimationFrame(frame);
  }

  function frame(ts: number) {
    S.raf = 0;
    const c = cv.current;
    if (!c || document.hidden) { S.last = 0; return; }
    const weather = lv('weather');
    const wActive = weather > 0 && (S.snow > 0 || S.mist > 0) && S.onScreen;
    const busy = S.motes.length || S.moves.length || S.rings.length || S.glows.length;
    // 最多 30 帧
    if (!camMoved() && S.last && ts - S.last < 31 && (wActive || busy)) { S.raf = requestAnimationFrame(frame); return; }
    const dt = Math.min(0.06, S.last ? (ts - S.last) / 1000 : 0.016);
    S.last = ts;
    const g = c.getContext('2d');
    if (!g) return;
    const { w: cw, h: ch, dpr } = S.size;
    const cam = S.cam;
    S.drawnCam = cam;
    const s = Math.min(cw / cam.w, ch / cam.h);
    // 拖尾、扬尘贴着版图，跟着版图内容的视差偏移
    const ox = (cw - cam.w * s) / 2 - cam.x * s + luxPar.bx, oy = (ch - cam.h * s) / 2 - cam.y * s + luxPar.by;
    const now = performance.now();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over';

    // ---------- 棋子：光尘拖尾、落格扬尘（版图坐标） ----------
    g.setTransform(s * dpr, 0, 0, s * dpr, ox * dpr, oy * dpr);
    const tk = lv('token');
    for (let i = 0; i < S.moves.length; i++) {
      const m = S.moves[i];
      const t = (now - m.t0) / m.dur;
      if (t < 0) continue;
      if (t >= 1) {
        if (!m.landed && tk) {
          m.landed = true;
          const [x, y] = m.frames[m.frames.length - 1].p;
          const L = LAND[lookOf(m.seat).land ?? ''];
          const n = Math.round(CAP.dust * 0.25 * tk * (L?.n ?? 1));
          for (let j = 0; j < n && S.motes.length < CAP.trail + CAP.dust; j++) {
            const a = (j / n) * Math.PI * 2 + Math.random() * 0.4;
            const v = (110 + Math.random() * 110) * m.sc;
            S.motes.push({
              x: x + Math.cos(a) * 58 * m.sc, y: y + 8 * m.sc + Math.sin(a) * 16 * m.sc, vx: Math.cos(a) * v * (L?.up ? 0.5 : 1), vy: L?.up ? -40 - Math.random() * 70 : Math.sin(a) * v * 0.3,
              age: 0, life: (L?.up ? 0.9 : 0.45) + Math.random() * 0.3, size: (9 + Math.random() * 10) * m.sc * (L ? 0.75 : 1), dust: true, c: L?.c, glow: L?.glow,
            });
          }
          S.rings.push({ x, y, t0: now, life: 520 * (prefs.value.speed || 1), sc: m.sc, c: L?.ring, glow: L?.glow });
        }
        S.moves.splice(i--, 1);
        continue;
      }
      if (!tk) continue;
      // 光尘：每帧在棋子底座处撒几粒
      m.acc += dt * 38 * tk;
      const [x, y] = posAt(m, t);
      while (m.acc >= 1 && S.motes.length < Math.round(CAP.trail * tk)) {
        m.acc -= 1;
        S.motes.push({ x: x + (Math.random() - 0.5) * 50 * m.sc, y: y + (Math.random() - 0.5) * 16 * m.sc, vx: (Math.random() - 0.5) * 20, vy: -20 - Math.random() * 30, age: 0, life: 0.7 + Math.random() * 0.5, size: (7 + Math.random() * 10) * m.sc, dust: false });
      }
      m.acc = Math.min(m.acc, 2);
    }
    if (S.motes.length) {
      const gold = sprite('rgba(255,220,130,1)', 0.25);
      const dust = sprite('rgba(170,140,100,1)', 0.2);
      for (let i = 0; i < S.motes.length; i++) {
        const p = S.motes[i];
        p.age += dt;
        if (p.age >= p.life) { S.motes.splice(i--, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const drag = p.dust ? 0.86 : 0.97;
        p.vx *= drag;
        p.vy *= drag;
        const q = p.age / p.life;
        g.globalCompositeOperation = p.dust && !p.glow ? 'source-over' : 'lighter';
        g.globalAlpha = (p.dust && !p.c ? 0.38 : 0.8) * (1 - q) * Math.min(1, p.age * 10);
        const sz = p.size * (p.dust ? 1 + q * 0.9 : 1 - q * 0.5);
        g.drawImage(p.c ? sprite(p.c, 0.3) : p.dust ? dust : gold, p.x - sz, p.y - sz, sz * 2, sz * 2);
      }
      g.globalCompositeOperation = 'source-over';
    }
    for (let i = 0; i < S.rings.length; i++) {
      const r = S.rings[i];
      const p = (now - r.t0) / r.life;
      if (p >= 1) { S.rings.splice(i--, 1); continue; }
      g.globalAlpha = (r.glow ? 0.7 : 0.45) * (1 - p) * tk;
      g.globalCompositeOperation = r.glow ? 'lighter' : 'source-over';
      g.strokeStyle = r.c ?? 'rgba(120,90,50,1)';
      g.lineWidth = 6 * r.sc * (1 - p) + 1;
      g.beginPath();
      g.ellipse(r.x, r.y, (30 + 90 * p) * r.sc, (10 + 28 * p) * r.sc, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';

    // ---------- 挖掉棋子：拖尾和扬尘贴着地面，应该在棋子后面（画布叠在整张 SVG 上，只能按棋子的轮廓擦掉） ----------
    const mapEl = wrap.current?.parentElement;
    if ((S.motes.length || S.rings.length) && mapEl) cutTokens(g, mapEl, c.getBoundingClientRect(), dpr);

    // ---------- 天气（屏幕坐标，跟着前景的视差偏移） ----------
    g.setTransform(dpr, 0, 0, dpr, luxPar.fx * dpr, luxPar.fy * dpr);
    // 薄雾：贴着版图下半部分慢慢飘
    const nPuff = wActive && S.mist ? Math.round(CAP.mist * weather) : 0;
    while (S.puffs.length < nPuff) S.puffs.push({ x: Math.random() * cw, y: ch * (0.3 + Math.random() * 0.75), r: cw * (0.12 + Math.random() * 0.14), vx: (6 + Math.random() * 14) * (Math.random() < 0.5 ? -1 : 1), a: 0, ph: Math.random() * 6 });
    if (S.puffs.length > nPuff) S.puffs.length = nPuff;
    if (S.puffs.length) {
      const img = sprite('rgba(214,196,214,1)', 0.05);
      for (const p of S.puffs) {
        p.x += p.vx * dt;
        if (p.x < -p.r) p.x = cw + p.r;
        if (p.x > cw + p.r) p.x = -p.r;
        p.a = Math.min(1, p.a + dt * 0.4);
        g.globalAlpha = p.a * (0.24 + 0.06 * Math.sin(ts / 2400 + p.ph)) * weather * (0.6 + 0.4 * (p.y / ch));
        g.drawImage(img, p.x - p.r, p.y - p.r * 0.55, p.r * 2, p.r * 1.1);
      }
    }
    // 雪：暴风雪斜着刮，冬季效果是零星小雪
    const heavy = S.snow >= 1;
    const nFlake = wActive && S.snow ? Math.round((heavy ? CAP.snowHeavy : CAP.snowLight) * weather) : 0;
    while (S.flakes.length < nFlake) {
      const r = heavy ? 1.2 + Math.random() * 2.6 : 1 + Math.random() * 2.2;
      S.flakes.push({ x: Math.random() * cw, y: Math.random() * ch - (S.flakes.length ? 0 : 0), vx: heavy ? 70 + Math.random() * 90 : 8 + Math.random() * 18, vy: (heavy ? 90 : 26) + r * (heavy ? 30 : 12), r, a: 0.5 + Math.random() * 0.5, ph: Math.random() * 6 });
    }
    if (S.flakes.length > nFlake) S.flakes.length = nFlake;
    if (S.flakes.length) {
      const img = sprite('rgba(255,255,255,1)', 0.35);
      for (const f of S.flakes) {
        f.x += (f.vx + Math.sin(ts / 700 + f.ph) * (heavy ? 30 : 14)) * dt;
        f.y += f.vy * dt;
        if (f.y > ch + 6) { f.y = -6; f.x = Math.random() * cw - (heavy ? ch * 0.4 : 0); }
        if (f.x > cw + 6) f.x -= cw + 12;
        g.globalAlpha = f.a * (0.55 + 0.45 * weather);
        g.drawImage(img, f.x - f.r * 2, f.y - f.r * 2, f.r * 4, f.r * 4);
      }
      if (heavy) {
        // 暴风雪：四周泛白（铺满整张画布，不跟视差挪，免得边上空出一条）
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        const grd = g.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.35, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
        grd.addColorStop(0, 'rgba(230,240,255,0)');
        grd.addColorStop(1, `rgba(230,240,255,${(0.22 * weather).toFixed(3)})`);
        g.globalAlpha = 1;
        g.fillStyle = grd;
        g.fillRect(0, 0, cw, ch);
      }
    }

    // ---------- 局部光晕（跟着棋子，屏幕坐标） ----------
    const host = wrap.current;
    const glowK = lv('glow');
    if (S.glows.length && host) {
      // 按画布自己的位置换算（量的是棋子在屏幕上的实际位置，已经含视差偏移）
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const hb = c.getBoundingClientRect();
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < S.glows.length; i++) {
        const o = S.glows[i];
        const p = (now - o.t0) / o.life;
        if (p < 0) continue;
        const tok = host.parentElement?.querySelector(`.tok-s${o.seat}`);
        if (p >= 1 || !tok || !glowK) { S.glows.splice(i--, 1); continue; }
        const r = tok.getBoundingClientRect();
        const x = r.left + r.width / 2 - hb.left, y = r.top + r.height * 0.45 - hb.top;
        const R = Math.max(40, r.height) * (o.big ? 1.35 : 0.95);
        const env = p < 0.18 ? p / 0.18 : 1 - (p - 0.18) / 0.82;
        g.globalAlpha = 0.75 * glowK * env;
        const img = sprite(o.color, 0.08);
        g.drawImage(img, x - R, y - R, R * 2, R * 2);
        // 一圈往外扩的光环
        g.globalAlpha = 0.5 * glowK * (1 - p);
        g.strokeStyle = o.color;
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(x, y + r.height * 0.4, R * (0.3 + 0.9 * p), R * (0.1 + 0.3 * p), 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.globalCompositeOperation = 'source-over';
    }

    g.globalAlpha = 1;
    if (wActive || S.motes.length || S.moves.length || S.rings.length || S.glows.length) S.raf = requestAnimationFrame(frame);
    else S.last = 0;
  }

  // 每次重绘（镜头、局面、设置变化）补画一帧
  useEffect(() => kick());

  // ---- 战斗焦点 ----
  const fight = luxFight.value;
  const fk = lv('focus');
  let focus: { x: number; y: number; r: number } | null = null;
  if (fight && fk && S.size.w) {
    const sp = view.players[fight.seat]?.space;
    const r = sp ? rects[sp] : undefined;
    if (r) {
      const { w: cw, h: ch } = S.size;
      const s = Math.min(cw / cam.w, ch / cam.h);
      const ox = (cw - cam.w * s) / 2 - cam.x * s, oy = (ch - cam.h * s) / 2 - cam.y * s;
      focus = { x: ((r[0] + r[2]) / 2) * s + ox, y: ((r[1] + r[3]) / 2) * s + oy, r: Math.max(r[2] - r[0], r[3] - r[1]) * s * 0.7 };
    } else focus = { x: S.size.w / 2, y: S.size.h / 2, r: Math.min(S.size.w, S.size.h) * 0.2 };
  }
  const nk = lv('night');
  void board;
  return (
    <div class="lux-board" ref={wrap} aria-hidden="true">
      {moon && nk > 0 && <div class={`lux-temp ${night ? 'night' : 'day'}`}>{flash && <i key={flash} class={`lux-temp-flash ${flash}`} />}</div>}
      <canvas class="lux-canvas" ref={cv} />
      {focus && (
        <div key={fight!.key} class="lux-focus" style={{ '--fx': `${focus.x.toFixed(0)}px`, '--fy': `${focus.y.toFixed(0)}px`, '--fr': `${focus.r.toFixed(0)}px` } as Record<string, string>}>
          <i class="lux-focus-blur" />
          <i class="lux-focus-vig" />
        </div>
      )}
    </div>
  );
}
