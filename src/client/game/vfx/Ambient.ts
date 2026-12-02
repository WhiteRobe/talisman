// 版图环境氛围：按格子所在区域生成少量粒子（飘叶、扬尘、余烬、萤火、炊烟、云雾、幽光、火苗），
// 外加不动的光源（地下城火把、内圈热浪）。全部在版图坐标里算，画到 VfxLayer 的画布上，跟着镜头缩放。
import { SPACE } from '../../../data';
import { spaceAt } from '../../../engine/stats';
import type { GameState } from '../../../engine/types';
import type { GameView } from '../../../engine/view';

export type Rect = [number, number, number, number];
export type AmbientLevel = 'full' | 'lite' | 'off';

type PType = 'leaf' | 'pollen' | 'dust' | 'ember' | 'mote' | 'firefly' | 'smoke' | 'mist' | 'wisp' | 'flame' | 'soot';
interface Emitter { type: PType; rect: Rect; rate: number; acc: number; fire?: boolean }
type GlowKind = 'torch' | 'heat' | 'abyss' | 'fire';
interface Glow { kind: GlowKind; x: number; y: number; r: number; ph: number }
interface P { type: PType; x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; ph: number }

/** 粒子总数上限（开 / 简）；火苗单独一份，免得被别的氛围挤掉 */
export const BUDGET: Record<Exclude<AmbientLevel, 'off'>, { all: number; fire: number; rate: number }> = {
  full: { all: 110, fire: 46, rate: 1 },
  lite: { all: 40, fire: 18, rate: 0.4 },
};

// ---------- 预先画好的光点贴图（比 shadowBlur 便宜得多） ----------
const sprites = new Map<string, HTMLCanvasElement>();
export function sprite(color: string, hard = 0.15): HTMLCanvasElement {
  const key = color + hard;
  let c = sprites.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, color);
  grd.addColorStop(hard, color);
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  sprites.set(key, c);
  return c;
}

const hash = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** 按当前局面和版图生成发射器 / 固定光源（局面变化时重建，平时只读） */
export function buildEmitters(view: GameView, rects: Record<string, Rect>, board: string): { emitters: Emitter[]; glows: Glow[] } {
  const emitters: Emitter[] = [];
  const glows: Glow[] = [];
  const fire = (view.ext.fire as Record<string, number> | undefined) ?? {};
  for (const [id, r] of Object.entries(rects)) {
    const w = r[2] - r[0], h = r[3] - r[1];
    const region = board === 'tower' ? 'inner' : SPACE[id]?.region;
    const kind = SPACE[id] ? spaceAt(view as unknown as GameState, id).kind : '';
    const hs = hash(id);
    const add = (type: PType, rate: number) => emitters.push({ type, rect: r, rate, acc: Math.random() });
    if (fire[id]) {
      emitters.push({ type: 'flame', rect: r, rate: 9 + 3 * Math.min(3, fire[id]), acc: 0, fire: true });
      emitters.push({ type: 'soot', rect: r, rate: 2.4, acc: 0, fire: true });
      glows.push({ kind: 'fire', x: (r[0] + r[2]) / 2, y: r[3] - h * 0.26, r: Math.min(w, h) * 0.5, ph: hs % 5 });
    }
    if (region === 'outer') add(/woods|forest|fields|plains|hills|chapel|village/.test(kind) ? 'leaf' : 'pollen', 0.16);
    else if (region === 'middle') { if (kind === 'desert') add('dust', 1.3); }
    else if (region === 'inner') {
      add('ember', 0.55);
      if (hs % 2 === 0) glows.push({ kind: 'heat', x: (r[0] + r[2]) / 2, y: (r[1] + r[3]) / 2, r: Math.max(w, h) * 0.55, ph: hs % 7 });
    } else if (region === 'crown') add('mote', 0.9);
    else if (region === 'woodland') add('firefly', 0.32);
    else if (region === 'dungeon') {
      // 火把挂在格子的一角，按 id 轮换左上 / 右上
      glows.push({ kind: 'torch', x: hs % 2 ? r[0] + w * 0.16 : r[2] - w * 0.16, y: r[1] + h * 0.18, r: Math.min(w, h) * 0.42, ph: hs % 11 });
    } else if (region === 'city') { if (hs % 3 !== 0) add('smoke', 0.35); }
    else if (region === 'highland') add('mist', 0.09);
    else if (region === 'rat_lair' || region === 'wraith_domain') {
      add('wisp', 0.5);
      glows.push({ kind: 'abyss', x: (r[0] + r[2]) / 2, y: (r[1] + r[3]) / 2, r: Math.max(w, h) * 0.5, ph: hs % 9 });
    }
  }
  return { emitters, glows };
}

function spawn(e: Emitter): P {
  const [x0, y0, x1, y1] = e.rect;
  const w = x1 - x0, h = y1 - y0;
  const x = rnd(x0 + w * 0.1, x1 - w * 0.1), y = rnd(y0 + h * 0.1, y1 - h * 0.1);
  switch (e.type) {
    case 'leaf': return { type: 'leaf', x, y: y0 + h * 0.1, vx: rnd(18, 40), vy: rnd(22, 40), age: 0, life: rnd(5, 8), size: rnd(9, 15), ph: rnd(0, 6.28) };
    case 'pollen': return { type: 'pollen', x, y, vx: rnd(-6, 6), vy: rnd(-14, -6), age: 0, life: rnd(4, 7), size: rnd(5, 8), ph: rnd(0, 6.28) };
    case 'dust': return { type: 'dust', x: x0 + w * 0.15, y: rnd(y0 + h * 0.45, y1 - h * 0.1), vx: rnd(70, 120), vy: rnd(-10, 2), age: 0, life: rnd(1.8, 2.8), size: rnd(26, 48), ph: 0 };
    case 'ember': return { type: 'ember', x, y: y1 - h * 0.15, vx: rnd(-10, 10), vy: rnd(-70, -40), age: 0, life: rnd(2.2, 3.6), size: rnd(6, 11), ph: rnd(0, 6.28) };
    case 'mote': return { type: 'mote', x, y, vx: rnd(-8, 8), vy: rnd(-30, -16), age: 0, life: rnd(2.5, 4), size: rnd(7, 12), ph: rnd(0, 6.28) };
    case 'firefly': return { type: 'firefly', x, y, vx: 0, vy: 0, age: 0, life: rnd(4, 7), size: rnd(10, 15), ph: rnd(0, 6.28) };
    case 'smoke': return { type: 'smoke', x: x0 + w * (0.2 + (e.acc % 0.1)), y: y0 + h * 0.3, vx: rnd(6, 14), vy: rnd(-26, -16), age: 0, life: rnd(3.5, 5), size: rnd(14, 20), ph: 0 };
    case 'mist': return { type: 'mist', x: x0 - w * 0.2, y: rnd(y0 + h * 0.2, y1 - h * 0.2), vx: rnd(16, 26), vy: rnd(-3, 3), age: 0, life: rnd(9, 13), size: rnd(130, 200), ph: 0 };
    case 'wisp': return { type: 'wisp', x, y: y1 - h * 0.2, vx: 0, vy: rnd(-24, -12), age: 0, life: rnd(3, 5), size: rnd(10, 16), ph: rnd(0, 6.28) };
    case 'flame': {
      // 火苗聚在格子下半部中间，越靠中间越高
      const u = (Math.random() + Math.random() - 1) * 0.5;
      return { type: 'flame', x: (x0 + x1) / 2 + u * w * 0.55, y: y1 - h * rnd(0.16, 0.26), vx: rnd(-10, 10) - u * 20, vy: rnd(-150, -95) * (1 - Math.abs(u)), age: 0, life: rnd(0.45, 0.8), size: rnd(22, 36) * (1 - Math.abs(u) * 0.8), ph: 0 };
    }
    case 'soot': return { type: 'soot', x: (x0 + x1) / 2 + rnd(-0.18, 0.18) * w, y: y1 - h * 0.42, vx: rnd(-4, 14), vy: rnd(-55, -35), age: 0, life: rnd(2, 3), size: rnd(22, 32), ph: 0 };
  }
}

/** 一块版图的氛围状态：发射器、固定光源、活着的粒子 */
export class Ambient {
  emitters: Emitter[] = [];
  glows: Glow[] = [];
  ps: P[] = [];
  setup(view: GameView, rects: Record<string, Rect>, board: string) {
    const b = buildEmitters(view, rects, board);
    this.emitters = b.emitters;
    this.glows = b.glows;
    // 换了局面（火灭了、换版图）：不在任何发射器格子里的旧粒子自然消失即可，不强行清空
  }
  clear() { this.ps.length = 0; }
  /** dt 秒；view：当前可见的版图范围（只在看得见的格子里生成） */
  step(dt: number, level: Exclude<AmbientLevel, 'off'>, vis: Rect) {
    const B = BUDGET[level];
    let nAll = 0, nFire = 0;
    for (const p of this.ps) (p.type === 'flame' || p.type === 'soot' ? nFire++ : nAll++);
    for (const e of this.emitters) {
      const r = e.rect;
      if (r[2] < vis[0] || r[0] > vis[2] || r[3] < vis[1] || r[1] > vis[3]) continue;
      e.acc += e.rate * dt * B.rate;
      while (e.acc >= 1) {
        e.acc -= 1;
        if (e.fire ? nFire >= B.fire : nAll >= B.all) { e.acc = 0; break; }
        this.ps.push(spawn(e));
        if (e.fire) nFire++; else nAll++;
      }
    }
    const ps = this.ps;
    let j = 0;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      p.age += dt;
      if (p.age >= p.life) continue;
      if (p.type === 'leaf') { p.x += (p.vx + Math.sin(p.age * 2 + p.ph) * 30) * dt; p.y += p.vy * dt; }
      else if (p.type === 'firefly') { p.x += Math.sin(p.age * 0.9 + p.ph) * 26 * dt; p.y += Math.cos(p.age * 1.3 + p.ph * 2) * 20 * dt; }
      else if (p.type === 'wisp' || p.type === 'ember' || p.type === 'mote') { p.x += (p.vx + Math.sin(p.age * 3 + p.ph) * 14) * dt; p.y += p.vy * dt; }
      else { p.x += p.vx * dt; p.y += p.vy * dt; }
      ps[j++] = p;
    }
    ps.length = j;
  }
  draw(g: CanvasRenderingContext2D, t: number) {
    // 固定光源
    for (const L of this.glows) {
      if (L.kind === 'torch') {
        const f = 0.75 + 0.15 * Math.sin(t * 9 + L.ph) + 0.1 * Math.sin(t * 23 + L.ph * 3);
        g.globalAlpha = 0.5 * f;
        const rr = L.r * (0.9 + 0.1 * f);
        g.drawImage(sprite('rgba(255,150,50,0.55)', 0.05), L.x - rr, L.y - rr, rr * 2, rr * 2);
        g.globalAlpha = 0.9 * f;
        g.drawImage(sprite('rgba(255,220,140,1)', 0.2), L.x - 14, L.y - 18, 28, 36);
      } else if (L.kind === 'heat') {
        g.globalAlpha = 0.12 + 0.06 * Math.sin(t * 1.3 + L.ph);
        g.drawImage(sprite('rgba(255,110,40,0.6)', 0.05), L.x - L.r, L.y - L.r * 0.8 - Math.sin(t * 0.8 + L.ph) * 10, L.r * 2, L.r * 1.6);
      } else if (L.kind === 'fire') {
        g.globalAlpha = 0.45 + 0.12 * Math.sin(t * 11 + L.ph) + 0.08 * Math.sin(t * 27 + L.ph);
        g.drawImage(sprite('rgba(255,120,30,0.8)', 0.05), L.x - L.r, L.y - L.r * 0.7, L.r * 2, L.r * 1.4);
      } else {
        g.globalAlpha = 0.16 + 0.08 * Math.sin(t * 1.1 + L.ph);
        g.drawImage(sprite('rgba(90,230,210,0.6)', 0.05), L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
      }
    }
    for (const p of this.ps) {
      const k = p.age / p.life;
      const fade = Math.min(1, k * 5, (1 - k) * 3);
      switch (p.type) {
        case 'leaf': {
          g.globalAlpha = 0.75 * fade;
          g.fillStyle = (p.ph | 0) % 2 ? '#a7c24a' : '#d79a36';
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.age * 2.4 + p.ph);
          g.scale(1, Math.abs(Math.sin(p.age * 3 + p.ph)) * 0.7 + 0.3);
          g.beginPath();
          g.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, 6.283);
          g.fill();
          g.restore();
          break;
        }
        case 'pollen': g.globalAlpha = 0.7 * fade; g.drawImage(sprite('rgba(255,240,150,1)', 0.3), p.x - p.size, p.y - p.size, p.size * 2, p.size * 2); break;
        case 'dust': { const s = p.size * (1 + k * 1.2); g.globalAlpha = 0.3 * fade; g.drawImage(sprite('rgba(214,178,120,0.9)', 0.1), p.x - s, p.y - s * 0.6, s * 2, s * 1.2); break; }
        case 'ember': g.globalAlpha = fade * (0.6 + 0.4 * Math.sin(p.age * 14 + p.ph)); g.drawImage(sprite('rgba(255,150,60,1)', 0.25), p.x - p.size, p.y - p.size, p.size * 2, p.size * 2); break;
        case 'mote': g.globalAlpha = fade * 0.85; g.drawImage(sprite('rgba(255,225,120,1)', 0.25), p.x - p.size, p.y - p.size, p.size * 2, p.size * 2); break;
        case 'firefly': { const b = 0.5 + 0.5 * Math.sin(p.age * 4 + p.ph); g.globalAlpha = fade * (0.25 + 0.75 * b); const s = p.size * (1 + b * 0.6); g.drawImage(sprite('rgba(214,255,120,1)', 0.18), p.x - s, p.y - s, s * 2, s * 2); break; }
        case 'smoke': { const s = p.size * (1 + k * 2.2); g.globalAlpha = 0.32 * fade; g.drawImage(sprite('rgba(200,200,200,0.9)', 0.1), p.x - s, p.y - s, s * 2, s * 2); break; }
        case 'mist': { const s = p.size; g.globalAlpha = 0.16 * Math.min(1, k * 3, (1 - k) * 3); g.drawImage(sprite('rgba(235,240,250,0.9)', 0.05), p.x - s * 1.6, p.y - s * 0.6, s * 3.2, s * 1.2); break; }
        case 'wisp': g.globalAlpha = fade * (0.5 + 0.3 * Math.sin(p.age * 5 + p.ph)); g.drawImage(sprite('rgba(120,255,225,1)', 0.2), p.x - p.size, p.y - p.size * 1.4, p.size * 2, p.size * 2.8); break;
        case 'flame': {
          const s = p.size * (1 - k * 0.7);
          g.globalAlpha = 0.9 * Math.min(1, (1 - k) * 2);
          g.drawImage(sprite(k < 0.35 ? 'rgba(255,230,120,1)' : 'rgba(255,110,30,1)', 0.25), p.x - s, p.y - s * 1.5, s * 2, s * 3);
          break;
        }
        case 'soot': { const s = p.size * (1 + k * 1.8); g.globalAlpha = 0.45 * fade; g.drawImage(sprite('rgba(50,44,40,0.95)', 0.15), p.x - s, p.y - s, s * 2, s * 2); break; }
      }
    }
    g.globalAlpha = 1;
  }
}
