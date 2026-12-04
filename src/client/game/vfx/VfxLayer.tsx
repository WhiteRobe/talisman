// 版图特效层：盖在版图 SVG 上的一张画布（不接收鼠标），画环境氛围、血月夜色、法术光效和稀有时刻。
// 所有东西用版图坐标算，每帧按镜头（viewBox）换算到屏幕，所以缩放、拖动、旋转都对得上。
// 性能：一张画布、最多 30 帧、预渲染光点贴图、粒子数有上限；没有东西要动时循环自己停下。
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import type { GameView } from '../../../engine/view';
import { spaceOccupants, tokenSlot } from '../pieces';
import { prefs } from '../../store';
import type { Cam } from '../camera';
import { Ambient, sprite, type Rect } from './Ambient';
import { live, onVfx, vfxKeyOf } from './bus';
import { drawVfx, setFxStrength, type FxCtx } from './SpellFx';
import { fxLevel } from '../../fxlevel';
import { shakeBoard } from '../fx/core';
import { luxPar, onPar, onVisible, svgBox, watchOnScreen } from '../lux/core';
import { noteFrame } from '../../autofx';

type Pt = [number, number];

/** 环境氛围的强度 0–1（设置 → 特效 → 环境氛围；兼容旧的 ambient 开 / 简 / 关） */
export const ambientLevel = () => fxLevel('ambient');

/** 棋子在格子里的实际位置（和 BoardMap 的排位一致：同格的人偶也占位置，立牌 / 圆形按设置） */
function tokenSpots(view: GameView, rects: Record<string, Rect>): Map<number, Pt> {
  const standee = prefs.value.tokenStyle !== 'disc';
  const out = new Map<number, Pt>();
  for (const [id, list] of spaceOccupants(view, rects)) {
    const r = rects[id];
    const cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2;
    list.forEach((o, k) => {
      if (o.seat === undefined) return;
      const { ox, oy } = tokenSlot(list.length, k, standee);
      out.set(o.seat, [cx + ox, cy + oy - 6]);
    });
  }
  return out;
}

interface S {
  view: GameView;
  rects: Record<string, Rect>;
  cam: Cam;
  /** 上一次画画布时用的镜头 */
  drawnCam?: Cam;
  board: string;
  amb: Ambient;
  ambKey: string;
  /** 平滑跟着棋子的位置（夜色光圈、法术起点） */
  pos: Map<number, Pt>;
  spots: Map<number, Pt>;
  lastSpace: Map<number, string>;
  moves: Map<number, { from: Pt; to: Pt; at: number }>;
  nightA: number;
  raf: number;
  last: number;
  size: { w: number; h: number; dpr: number };
  /** 画布在视口里（滚出屏幕时循环停下） */
  onScreen: boolean;
}

export function VfxLayer({ view, rects, cam, board }: { view: GameView; rects: Record<string, Rect>; cam: Cam; board: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const sRef = useRef<S | null>(null);
  if (!sRef.current) sRef.current = { view, rects, cam, board, amb: new Ambient(), ambKey: '', pos: new Map(), spots: new Map(), lastSpace: new Map(), moves: new Map(), nightA: view.ext.night ? fxLevel('night') : 0, raf: 0, last: 0, size: { w: 0, h: 0, dpr: 1 }, onScreen: true };
  const S = sRef.current;
  S.view = view;
  S.rects = rects;
  S.cam = cam;
  const camMoved = () => { const d = S.drawnCam, c = S.cam; return !d || d.x !== c.x || d.y !== c.y || d.w !== c.w || d.h !== c.h; };
  // 镜头一变就在同一帧重画（不等 30 帧的节流，也不等空闲的循环醒来），否则缩放 / 平移时画布上的东西落后版图一两帧，看着像抖
  useLayoutEffect(() => {
    if (!camMoved()) return;
    cancelAnimationFrame(S.raf);
    S.raf = 0;
    frame(performance.now());
  }, [cam.x, cam.y, cam.w, cam.h]);
  S.board = board;
  const level = ambientLevel();

  // 局面 / 版图变了：重建发射器，记下棋子换格（传送特效用）
  const firstR = Object.values(rects)[0];
  const ambKey = `${board}|${view.seq}|${firstR?.join(',')}|${JSON.stringify(view.ext.fire ?? null)}|${JSON.stringify(view.ext.terrain ?? null)}`;
  useEffect(() => {
    if (S.ambKey !== ambKey) {
      if (!S.ambKey.startsWith(board + '|') || S.ambKey.split('|')[2] !== String(firstR?.join(','))) S.amb.clear();
      S.ambKey = ambKey;
      S.amb.setup(view, rects, board);
    }
    S.spots = tokenSpots(view, rects);
    const now = performance.now();
    for (const p of view.players) {
      const old = S.lastSpace.get(p.seat);
      if (old && old !== p.space && rects[old] && rects[p.space]) {
        const c = (r: Rect): Pt => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
        S.moves.set(p.seat, { from: S.pos.get(p.seat) ?? c(rects[old]), to: S.spots.get(p.seat) ?? c(rects[p.space]), at: now });
      }
      S.lastSpace.set(p.seat, p.space);
    }
  });

  // 画布贴住 SVG（版图外框有内边距），尺寸变化时重设分辨率
  useEffect(() => {
    const cv = ref.current;
    const map = cv?.parentElement;
    const svg = map?.querySelector<SVGSVGElement>(':scope > svg');
    if (!cv || !map || !svg) return;
    const fit = () => {
      const b = svgBox(map, svg);
      const dpr = Math.min(window.devicePixelRatio || 1, ambientLevel() < 0.5 ? 1 : 1.5);
      Object.assign(cv.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
      cv.width = Math.max(1, Math.round(b.w * dpr));
      cv.height = Math.max(1, Math.round(b.h * dpr));
      S.size = { w: b.w, h: b.h, dpr };
      kick();
    };
    // SVG 和外框都要盯：外框内边距变了（SVG 尺寸不变、位置变了）也要重新贴
    const ro = new ResizeObserver(fit);
    ro.observe(svg);
    ro.observe(map);
    fit();
    const off = onVfx(kick);
    // 视差：画布本身不动，按偏移重画
    const offP = onPar(kick);
    // 页面切回来、画布滚回视口：循环接着跑（隐藏 / 滚出去时环境粒子停在原地，不白画）
    const offV = onVisible(kick);
    const offS = watchOnScreen(cv, (on) => { S.onScreen = on; if (on) kick(); });
    return () => { ro.disconnect(); off(); offP(); offV(); offS(); cancelAnimationFrame(S.raf); S.raf = 0; };
  }, []);

  function kick() {
    if (!S.raf) S.raf = requestAnimationFrame(frame);
  }

  function frame(ts: number) {
    S.raf = 0;
    const cv = ref.current;
    if (!cv) return;
    noteFrame(ts);
    const lvl = ambientLevel();
    const nightLv = fxLevel('night');
    const k = prefs.value.speed;
    const moving = lvl > 0 && k > 0 && !document.hidden && S.onScreen;
    // 最多 30 帧
    if (!camMoved() && S.last && ts - S.last < 31 && (moving || live.length)) { S.raf = requestAnimationFrame(frame); return; }
    const dt = Math.min(0.06, S.last ? (ts - S.last) / 1000 : 0.016);
    S.last = ts;
    const g = cv.getContext('2d');
    if (!g) return;
    const { w: cw, h: ch, dpr } = S.size;
    const cam = S.cam;
    S.drawnCam = cam;
    const s = Math.min(cw / cam.w, ch / cam.h);
    const ox0 = (cw - cam.w * s) / 2 - cam.x * s, oy0 = (ch - cam.h * s) / 2 - cam.y * s;
    // 视差：夜色里的光圈、暖光贴着版图（跟版图内容挪），环境粒子和法术光效在前景（反向挪）；
    // 压暗的那层底色总是铺满整张画布，不跟着挪
    const ox = ox0 + luxPar.bx, oy = oy0 + luxPar.by;
    const fx = ox0 + luxPar.fx, fy = oy0 + luxPar.fy;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cv.width, cv.height);
    g.globalCompositeOperation = 'source-over';

    // 棋子位置平滑跟随（棋子换格时有一段跳跃动画）
    let lerping = false;
    const f = 1 - Math.exp(-dt * 7);
    for (const [seat, t] of S.spots) {
      const p = S.pos.get(seat);
      if (!p) { S.pos.set(seat, [t[0], t[1]]); continue; }
      if (Math.abs(p[0] - t[0]) + Math.abs(p[1] - t[1]) > 2) { lerping = true; p[0] += (t[0] - p[0]) * f; p[1] += (t[1] - p[1]) * f; } else { p[0] = t[0]; p[1] = t[1]; }
    }
    for (const seat of [...S.pos.keys()]) if (!S.spots.has(seat)) S.pos.delete(seat);

    // 血月夜色：整体压暗，棋子周围留一圈暖光
    const v = S.view;
    const nightT = nightLv > 0 && v.options.packs.includes('blood_moon') && v.ext.night ? nightLv : 0;
    const fading = Math.abs(S.nightA - nightT) > 0.01;
    S.nightA = fading ? S.nightA + Math.sign(nightT - S.nightA) * Math.min(Math.abs(nightT - S.nightA), dt / 1.6) : nightT;
    cv.classList.toggle('night', S.nightA > 0.5 * Math.max(nightLv, 0.01));
    if (S.nightA > 0.01) {
      g.globalAlpha = 0.62 * S.nightA;
      g.fillStyle = '#05071a';
      g.fillRect(0, 0, cv.width, cv.height);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'destination-out';
      const R = 260 * s * dpr;
      for (const p of S.pos.values()) {
        const x = (p[0] * s + ox) * dpr, y = (p[1] * s + oy) * dpr;
        g.drawImage(sprite('rgba(0,0,0,1)', 0.35), x - R, y - R, R * 2, R * 2);
      }
      g.globalCompositeOperation = 'source-over';
    }

    // 版图坐标
    g.setTransform(s * dpr, 0, 0, s * dpr, ox * dpr, oy * dpr);
    if (S.nightA > 0.01) {
      for (const p of S.pos.values()) {
        g.globalAlpha = 0.32 * S.nightA;
        g.drawImage(sprite('rgba(255,160,70,0.7)', 0.05), p[0] - 210, p[1] - 200, 420, 420);
      }
      g.globalAlpha = 1;
    }
    g.setTransform(s * dpr, 0, 0, s * dpr, fx * dpr, fy * dpr);
    const vis: [number, number, number, number] = [cam.x - 100, cam.y - 100, cam.x + cam.w + 100, cam.y + cam.h + 100];
    if (lvl > 0) {
      if (moving) S.amb.step(dt, lvl, vis);
      S.amb.draw(g, ts / 1000, 0.5 + 0.5 * lvl);
    }

    // 法术与稀有时刻
    if (live.length) {
      const ctx: FxCtx = {
        g, now: performance.now(), vis,
        seatPos: (seat) => S.pos.get(seat) ?? null,
        spacePos: (id, badge) => {
          const r = S.rects[id];
          if (!r) return null;
          return badge ? [r[2] - 57, r[1] + 49] : [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
        },
        recentMove: (seat) => S.moves.get(seat) ?? null,
        fadeToken: (seat, ms) => {
          const el = cv.parentElement?.querySelector(`.tok-p.seat-${seat}`);
          el?.animate([{ opacity: 1 }, { opacity: 0, offset: 0.3 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], { duration: ms });
        },
        shake: () => shakeBoard(0.8),
      };
      for (let i = 0; i < live.length; i++) {
        const e = live[i];
        // 设置里关掉的类别：直接丢掉；其余按强度调透明度和粒子数
        const lv = fxLevel(vfxKeyOf(e));
        if (!lv) { live.splice(i--, 1); continue; }
        setFxStrength(lv);
        // 光效用叠加混合更亮；诅咒的黑雾要正常混合才压得暗
        g.globalCompositeOperation = e.k === 'spell' && e.kind === 'curse' ? 'source-over' : 'lighter';
        if (!drawVfx(ctx, e)) live.splice(i--, 1);
      }
      setFxStrength(1);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
    if (moving || live.length || fading || lerping) S.raf = requestAnimationFrame(frame);
    else S.last = 0;
  }

  // 每次重绘（镜头移动、局面变化、设置变化）都补画一帧
  useEffect(() => kick());
  void level;
  return <canvas ref={ref} class="vfx-canvas" aria-hidden="true" />;
}
