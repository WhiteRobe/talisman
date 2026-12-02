// 法术光效与稀有时刻：火球 / 闪电飞向目标、护盾泡泡、治疗绿光、传送消散聚形、诅咒紫雾、通用魔法阵，
// 以及护符光柱、王冠光环、谕令闪电、结局边光。都画在 VfxLayer 的画布上（版图坐标），一帧一帧按时间算，不留状态。
import { sprite } from './Ambient';
import type { LiveVfx, VfxTarget } from './bus';

type Pt = [number, number];

/** 这一项特效的强度（0–1，来自设置里的“法术光效 / 稀有时刻”）：所有透明度、粒子数都乘它。VfxLayer 画每一项之前设好 */
let K = 1;
export function setFxStrength(k: number) {
  K = Math.max(0, Math.min(1, k));
}
/** 粒子数按强度缩减（至少留几颗） */
const cnt = (n: number) => Math.max(3, Math.round(n * K));

export interface FxCtx {
  g: CanvasRenderingContext2D;
  now: number;
  /** 当前镜头看得见的版图范围 */
  vis: [number, number, number, number];
  seatPos: (seat: number) => Pt | null;
  spacePos: (space: string, badge?: boolean) => Pt | null;
  /** 某名角色最近一次换格（传送特效用） */
  recentMove: (seat: number) => { from: Pt; to: Pt; at: number } | null;
  /** 让棋子本身淡出再淡入（传送） */
  fadeToken: (seat: number, ms: number) => void;
  /** 屏幕轻震 */
  shake: () => void;
}

/** 传送：找到的起止点；waiting 表示还在等棋子换格 */
type Tp = { from: Pt; to: Pt } | 'none';
const tpState = new Map<number, Tp>();
const shook = new Set<number>();

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => 1 - (1 - x) * (1 - x);
const env = (p: number, a = 0.15, b = 0.3) => Math.min(1, p / a, (1 - p) / b);
/** 可重复的伪随机（同一帧里闪电的折线不抖） */
const prand = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

function glow(g: CanvasRenderingContext2D, color: string, x: number, y: number, r: number, a: number, hard = 0.15) {
  if (a <= 0 || r <= 0) return;
  g.globalAlpha = K * Math.min(1, a);
  g.drawImage(sprite(color, hard), x - r, y - r, r * 2, r * 2);
}

function bolt(g: CanvasRenderingContext2D, a: Pt, b: Pt, seed: number, alpha: number, color = '#bfe0ff', width = 9) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const n = Math.max(6, Math.min(16, Math.round(len / 60)));
  const pts: Pt[] = [a];
  for (let i = 1; i < n; i++) {
    const off = (prand(seed + i) - 0.5) * len * 0.16 * Math.sin((i / n) * Math.PI);
    pts.push([a[0] + (dx * i) / n + nx * off, a[1] + (dy * i) / n + ny * off]);
  }
  pts.push(b);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  for (const [w, c, al] of [[width * 3.2, color, 0.25], [width, color, 0.85], [width * 0.35, '#ffffff', 1]] as const) {
    g.globalAlpha = K * (alpha * al);
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts.slice(1)) g.lineTo(p[0], p[1]);
    g.stroke();
  }
}

function burst(g: CanvasRenderingContext2D, at: Pt, p: number, color: string, r = 110) {
  const e = ease(p);
  glow(g, color, at[0], at[1], r * (0.6 + e), (1 - p) * 1, 0.25);
  glow(g, 'rgba(255,255,230,1)', at[0], at[1], r * 0.45 * (1 - p), (1 - p), 0.3);
  g.globalAlpha = K * ((1 - p) * 0.8);
  g.strokeStyle = color;
  g.lineWidth = 8 * (1 - p) + 1;
  g.beginPath();
  g.arc(at[0], at[1], r * 0.3 + r * e, 0, 6.283);
  g.stroke();
}

/** 粒子环：n 个点从中心向外（out）或从外向里（in） */
function ring(g: CanvasRenderingContext2D, at: Pt, p: number, n: number, r: number, color: string, out: boolean, seed: number) {
  for (let i = 0, m = cnt(n); i < m; i++) {
    const a = (i / m) * 6.283 + prand(seed + i) * 0.8;
    const d = (out ? ease(p) : 1 - ease(p)) * r * (0.6 + prand(seed + i * 7) * 0.6);
    glow(g, color, at[0] + Math.cos(a) * d, at[1] + Math.sin(a) * d - (out ? p * 40 : 0), 20 + 16 * prand(seed + i * 3), (out ? 1 - p : p), 0.3);
  }
}

const ATTACK_COLOR = { fire: 'rgba(255,140,40,1)', bolt: 'rgba(170,210,255,1)', ice: 'rgba(170,240,255,1)', force: 'rgba(200,140,255,1)' };

function targetPos(c: FxCtx, t: VfxTarget | null, caster: Pt | null): Pt | null {
  if (!t) return caster ? [caster[0] + 70, caster[1] - 90] : null;
  if ('seat' in t) return c.seatPos(t.seat);
  return c.spacePos(t.space, t.badge);
}

/** 画一项特效；返回 false 表示放完了，可以移除 */
export function drawVfx(c: FxCtx, e: LiveVfx): boolean {
  const g = c.g;
  const p = (c.now - e.t0) / e.dur;
  if (p < 0) return true;
  if (p >= 1 && !(e.k === 'spell' && e.kind === 'teleport' && !tpState.has(e.id))) {
    tpState.delete(e.id);
    shook.delete(e.id);
    return false;
  }
  switch (e.k) {
    case 'spell': {
      const A = c.seatPos(e.from);
      if (e.kind === 'attack') {
        const B = targetPos(c, e.to, A);
        if (!A || !B) return true;
        const col = ATTACK_COLOR[e.style];
        if (e.style === 'bolt') {
          glow(g, col, A[0], A[1], 90, env(p) * 0.7);
          if (p > 0.12 && p < 0.62) bolt(g, A, B, e.id * 100 + Math.floor(c.now / 70), 1 - Math.abs(p - 0.37) * 2);
          if (p > 0.3) burst(g, B, clamp((p - 0.3) / 0.7), col, 120);
        } else {
          const T = 0.6;
          const dx = B[0] - A[0], dy = B[1] - A[1];
          const lift = Math.max(80, Math.hypot(dx, dy) * 0.35);
          const at = (q: number): Pt => [A[0] + dx * q, A[1] + dy * q - Math.sin(q * Math.PI) * lift];
          glow(g, col, A[0], A[1], 80, Math.max(0, 1 - p / 0.3) * 0.8);
          if (p < T) {
            const q = ease(p / T);
            for (let k = 6; k >= 0; k--) {
              const qq = Math.max(0, q - k * 0.035);
              const [x, y] = at(qq);
              glow(g, col, x, y, (e.style === 'fire' ? 70 : 56) * (1 - k / 8), (1 - k / 7) * 0.9, 0.25);
            }
            const [x, y] = at(q);
            glow(g, 'rgba(255,255,240,1)', x, y, 30, 1, 0.4);
          } else burst(g, B, (p - T) / (1 - T), col, e.style === 'fire' ? 220 : 180);
        }
        return true;
      }
      if (e.kind === 'teleport') {
        let tp = tpState.get(e.id);
        if (!tp) {
          const m = c.recentMove(e.from);
          if (m && Math.abs(m.at - e.t0) < 1800) {
            tp = { from: m.from, to: m.to };
            tpState.set(e.id, tp);
            e.t0 = c.now;
            c.fadeToken(e.from, e.dur);
            return true;
          }
          // 等不到换格（被反制、只是换了移动方式）：在施法者身上闪一下
          if (c.now - e.t0 > 2400) {
            tpState.set(e.id, 'none');
            e.t0 = c.now;
          }
          return true;
        }
        if (tp === 'none') {
          if (A) ring(g, A, p, 12, 120, 'rgba(160,200,255,1)', true, e.id);
          return true;
        }
        if (p < 0.55) {
          ring(g, tp.from, p / 0.55, 22, 170, 'rgba(150,210,255,1)', true, e.id);
          glow(g, 'rgba(170,220,255,1)', tp.from[0], tp.from[1], 130, (1 - p / 0.55) * 0.8, 0.2);
        }
        if (p > 0.35) {
          const q = clamp((p - 0.35) / 0.6);
          ring(g, tp.to, q, 22, 170, 'rgba(190,230,255,1)', false, e.id + 50);
          glow(g, 'rgba(200,235,255,1)', tp.to[0], tp.to[1], 120 * q, Math.sin(q * Math.PI) * 0.8);
        }
        return true;
      }
      const T = targetPos(c, e.to, A) ?? A;
      if (!T) return true;
      if (e.kind === 'shield') {
        const r = 125 * ease(clamp(p / 0.3));
        const a = env(p, 0.1, 0.35);
        const grd = g.createRadialGradient(T[0], T[1], r * 0.2, T[0], T[1], r);
        grd.addColorStop(0, 'rgba(140,200,255,0)');
        grd.addColorStop(0.75, 'rgba(140,200,255,0.18)');
        grd.addColorStop(1, 'rgba(200,235,255,0.6)');
        g.globalAlpha = K * (a);
        g.fillStyle = grd;
        g.beginPath();
        g.arc(T[0], T[1], Math.max(1, r), 0, 6.283);
        g.fill();
        g.strokeStyle = 'rgba(220,245,255,0.9)';
        g.lineWidth = 5;
        for (let i = 0; i < 6; i++) {
          const a0 = i * 1.047 + p * 2.2;
          g.beginPath();
          g.arc(T[0], T[1], Math.max(1, r), a0, a0 + 0.55);
          g.stroke();
        }
        glow(g, 'rgba(255,255,255,1)', T[0] - r * 0.35, T[1] - r * 0.4, r * 0.25, a * 0.6, 0.3);
        return true;
      }
      if (e.kind === 'heal') {
        glow(g, 'rgba(90,255,120,0.9)', T[0], T[1] + 30, 160, env(p) * 0.8, 0.08);
        for (let i = 0, m = cnt(14); i < m; i++) {
          const ph = prand(e.id + i);
          const q = clamp(p * 1.4 - ph * 0.4);
          if (q <= 0 || q >= 1) continue;
          glow(g, 'rgba(140,255,150,1)', T[0] + (ph - 0.5) * 160 + Math.sin(q * 6 + i) * 10, T[1] + 60 - q * 260, 15 + 10 * prand(e.id + i * 5), Math.sin(q * Math.PI), 0.35);
        }
        return true;
      }
      if (e.kind === 'curse') {
        if (A && T !== A && p < 0.35) {
          const q = p / 0.35;
          glow(g, 'rgba(150,60,200,1)', A[0] + (T[0] - A[0]) * q, A[1] + (T[1] - A[1]) * q, 40, 0.8, 0.2);
        }
        const q = clamp((p - (A && T !== A ? 0.25 : 0)) / 0.75);
        const fog = Math.sin(q * Math.PI);
        glow(g, 'rgba(20,0,35,1)', T[0], T[1], 170, fog * 0.6, 0.2);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * 6.283 + prand(e.id + i) * 0.7 + q * 0.8;
          const d = 30 + ease(q) * 90;
          const s = 60 + 70 * q;
          glow(g, i % 2 ? 'rgba(30,5,45,1)' : 'rgba(120,40,170,1)', T[0] + Math.cos(a) * d, T[1] + Math.sin(a) * d * 0.6 - q * 40, s, fog * 0.75, 0.15);
        }
        g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 8; i++) glow(g, 'rgba(200,110,255,1)', T[0] + (prand(e.id * 3 + i) - 0.5) * 160, T[1] - q * 140 * prand(e.id + i * 9), 13, fog, 0.4);
        g.globalCompositeOperation = 'source-over';
        return true;
      }
      // arcane：旋转的符文环 + 上升的光点
      {
        const a = env(p);
        const r = 115;
        glow(g, 'rgba(190,130,255,1)', T[0], T[1] + 40, 150, a * 0.55, 0.1);
        g.globalAlpha = K * (a);
        g.strokeStyle = 'rgba(255,215,140,1)';
        g.lineWidth = 9;
        g.beginPath();
        g.ellipse(T[0], T[1] + 40, r, r * 0.45, 0, 0, 6.283);
        g.stroke();
        g.strokeStyle = 'rgba(220,170,255,1)';
        g.lineWidth = 10;
        for (let i = 0; i < 8; i++) {
          const ang = i * 0.785 + p * 3;
          const x = T[0] + Math.cos(ang) * r, y = T[1] + 40 + Math.sin(ang) * r * 0.45;
          g.beginPath();
          g.moveTo(x - 7, y);
          g.lineTo(x + 7, y);
          g.stroke();
        }
        for (let i = 0; i < 10; i++) {
          const q = clamp(p * 1.3 - prand(e.id + i) * 0.3);
          glow(g, 'rgba(230,190,255,1)', T[0] + (prand(e.id + i * 2) - 0.5) * 2 * r, T[1] + 40 - q * 220, 15, Math.sin(q * Math.PI), 0.35);
        }
        return true;
      }
    }
    case 'pillar': {
      const at = c.seatPos(e.seat);
      if (!at) return true;
      const a = env(p, 0.12, 0.35);
      const w = 70 + 30 * Math.sin(p * 20) * 0.2;
      const top = c.vis[1] - 50;
      const grd = g.createLinearGradient(at[0] - w, 0, at[0] + w, 0);
      grd.addColorStop(0, 'rgba(255,200,60,0)');
      grd.addColorStop(0.35, 'rgba(255,210,90,0.55)');
      grd.addColorStop(0.5, 'rgba(255,250,220,0.95)');
      grd.addColorStop(0.65, 'rgba(255,210,90,0.55)');
      grd.addColorStop(1, 'rgba(255,200,60,0)');
      g.globalAlpha = K * (a);
      g.fillStyle = grd;
      const h = (at[1] - top) * ease(clamp(p / 0.18));
      g.fillRect(at[0] - w, at[1] - h, w * 2, h);
      glow(g, 'rgba(255,220,110,1)', at[0], at[1], 190, a * 0.9, 0.1);
      for (let i = 0, m = cnt(16); i < m; i++) {
        const q = (p * 1.6 + prand(e.id + i)) % 1;
        glow(g, 'rgba(255,240,170,1)', at[0] + (prand(e.id + i * 4) - 0.5) * w * 1.6, at[1] - q * Math.min(900, at[1] - top), 9, a * Math.sin(q * Math.PI), 0.35);
      }
      return true;
    }
    case 'crown': {
      const at = c.spacePos('crown');
      if (!at) return true;
      if (!shook.has(e.id)) { shook.add(e.id); c.shake(); }
      const a = env(p, 0.1, 0.4);
      glow(g, 'rgba(255,215,90,1)', at[0], at[1], 260 * ease(clamp(p / 0.4)), a * 0.75, 0.08);
      g.save();
      g.translate(at[0], at[1]);
      g.rotate(p * 0.9);
      g.globalAlpha = K * (a * 0.55);
      g.fillStyle = 'rgba(255,230,140,1)';
      const R = 330 * ease(clamp(p / 0.5));
      for (let i = 0; i < 16; i++) {
        g.rotate(6.283 / 16);
        g.beginPath();
        g.moveTo(-9, 0);
        g.lineTo(9, 0);
        g.lineTo(0, -R);
        g.fill();
      }
      g.restore();
      g.globalAlpha = K * (a);
      g.strokeStyle = 'rgba(255,240,180,1)';
      g.lineWidth = 7;
      g.beginPath();
      g.arc(at[0], at[1], 90 + 170 * ease(p), 0, 6.283);
      g.stroke();
      return true;
    }
    case 'charge': {
      const at = c.spacePos('crown');
      if (!at) return true;
      const a = env(p, 0.4, 0.2);
      glow(g, 'rgba(200,170,255,1)', at[0], at[1], 120 + 90 * p + Math.sin(c.now / 40) * 12, a, 0.15);
      glow(g, 'rgba(255,255,255,1)', at[0], at[1], 40 + 30 * p, a, 0.4);
      return true;
    }
    case 'smite': {
      const B = c.seatPos(e.seat);
      if (!B) return true;
      const A: Pt = c.spacePos('crown') ?? [B[0] - 120, c.vis[1] - 40];
      if (p < 0.55) bolt(g, A, B, e.id * 100 + Math.floor(c.now / 60), 1 - p / 0.55, '#d8c0ff', 11);
      burst(g, B, clamp((p - 0.1) / 0.9), 'rgba(210,180,255,1)', 130);
      return true;
    }
    case 'reveal': {
      // 屏幕坐标：沿画布四边一圈金光
      const cv = g.canvas;
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      const a = env(p, 0.15, 0.45) * (0.75 + 0.25 * Math.sin(p * 18));
      const W = cv.width, H = cv.height, d = Math.min(W, H) * 0.09;
      const edge = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
        const grd = g.createLinearGradient(x0, y0, x1, y1);
        grd.addColorStop(0, 'rgba(255,215,100,0.85)');
        grd.addColorStop(1, 'rgba(255,215,100,0)');
        g.fillStyle = grd;
        g.fillRect(rx, ry, rw, rh);
      };
      g.globalAlpha = K * (a);
      edge(0, 0, 0, d, 0, 0, W, d);
      edge(0, H, 0, H - d, 0, H - d, W, d);
      edge(0, 0, d, 0, 0, 0, d, H);
      edge(W, 0, W - d, 0, W - d, 0, d, H);
      g.restore();
      return true;
    }
  }
  return false;
}
