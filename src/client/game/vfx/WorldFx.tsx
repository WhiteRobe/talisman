// 世界事件的全图特效：风暴、暴风雪、沙暴、火焰风暴、地震、蝗灾、蟾蜍雨、星落、迷雾……抽到（结算）这张事件牌时整块版图来一阵。
// 屏幕空间的一张画布（不跟镜头走，盖满版图区域），放完自己卸掉；常驻的天气（暴风雪期间的雪、迷雾）另在 lux/LuxBoard 里。
// 强度跟设置 → 特效 → 天气；倍速越快放得越短；触屏粒子减半。最多 30 帧。
import { useEffect, useRef, useState } from 'preact/hooks';
import type { LogEntry } from '../../../engine/types';
import { prefs } from '../../store';
import { fxLevel } from '../../fxlevel';
import { shakeBoard } from '../fx/core';

import { WORLD_FX, type WorldKind } from './world-kinds';
export { WORLD_FX, type WorldKind };

/** 各特效倍速 ×1 时的时长（毫秒） */
const DUR: Record<WorldKind, number> = { storm: 4200, rain: 3600, snow: 4200, sand: 3800, fire: 4000, quake: 2600, swarm: 4000, toads: 3600, stars: 3800, dark: 3400, mist: 4200, toxic: 4000, vortex: 3400, flood: 3800, holy: 3200 };

type Burst = { kind: WorldKind; id: number };
let seq = 0;
const subs = new Set<(b: Burst) => void>();

/** Board 把新日志交给 pushVfx，pushVfx 再交到这里：结算事件牌（“事件【…】”）时放对应的全图特效 */
export function pushWorld(fresh: LogEntry[]) {
  if (!prefs.value.speed || fxLevel('weather') <= 0) return;
  const e = [...fresh].reverse().find((x) => x.kind === 'card' && x.card && WORLD_FX[x.card] && x.t.startsWith('事件【'));
  if (!e) return;
  const b = { kind: WORLD_FX[e.card!], id: ++seq };
  for (const f of subs) f(b);
}

type P = { x: number; y: number; vx: number; vy: number; s: number; a: number; ph: number; life?: number };

export function WorldFx() {
  const [burst, setBurst] = useState<Burst | null>(null);
  useEffect(() => {
    const f = (b: Burst) => setBurst(b);
    subs.add(f);
    return () => void subs.delete(f);
  }, []);
  return burst ? <WorldCanvas key={burst.id} kind={burst.kind} onDone={() => setBurst((b) => (b?.id === burst.id ? null : b))} /> : null;
}

function WorldCanvas({ kind, onDone }: { kind: WorldKind; onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const host = cv?.parentElement;
    if (!cv || !host) return;
    const g = cv.getContext('2d');
    if (!g) return;
    // 天气缺省 0.8 就是满强度（这阵特效本来就短）
    const lvl = Math.min(1, fxLevel('weather') / 0.8);
    const touch = matchMedia('(hover: none)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, touch ? 1.25 : 1.5);
    const W = host.clientWidth, H = host.clientHeight;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    cv.style.width = `${W}px`;
    cv.style.height = `${H}px`;
    g.scale(dpr, dpr);
    const k = prefs.value.speed || 1;
    const dur = DUR[kind] * k;
    const cap = (n: number) => Math.round(n * lvl * (touch ? 0.5 : 1) * Math.min(1.4, Math.max(0.6, (W * H) / (1200 * 700))));
    const R = Math.random;
    const ps: P[] = [];
    const spawn = (n: number, f: () => P) => { for (let i = 0; i < n; i++) ps.push(f()); };
    // 闪电：时间点（0–1）→ 一道折线
    const bolts: { at: number; pts: [number, number][] }[] = [];
    const bolt = (at: number) => {
      let x = W * (0.15 + R() * 0.7), y = -10;
      const pts: [number, number][] = [[x, y]];
      while (y < H * (0.55 + R() * 0.35)) { x += (R() - 0.5) * 70; y += 30 + R() * 40; pts.push([x, y]); }
      bolts.push({ at, pts });
    };
    switch (kind) {
      case 'storm': spawn(cap(260), () => ({ x: R() * W * 1.3 - W * 0.15, y: R() * H, vx: -260, vy: 1100 + R() * 400, s: 14 + R() * 12, a: 0.4 + R() * 0.4, ph: 0 })); bolt(0.18); bolt(0.46); bolt(0.72); break;
      case 'rain': case 'flood': spawn(cap(kind === 'flood' ? 240 : 180), () => ({ x: R() * W * 1.2 - W * 0.1, y: R() * H, vx: -60, vy: 900 + R() * 300, s: 10 + R() * 10, a: 0.2 + R() * 0.3, ph: 0 })); break;
      case 'snow': spawn(cap(220), () => ({ x: R() * W, y: R() * H, vx: -40 - R() * 60, vy: 50 + R() * 70, s: 1.5 + R() * 3, a: 0.5 + R() * 0.5, ph: R() * 6 })); break;
      case 'sand': spawn(cap(260), () => ({ x: R() * W, y: R() * H, vx: 700 + R() * 500, vy: (R() - 0.5) * 60, s: 6 + R() * 18, a: 0.25 + R() * 0.4, ph: R() * 6 })); break;
      case 'fire': spawn(cap(170), () => ({ x: R() * W, y: H * (0.4 + R() * 0.7), vx: (R() - 0.5) * 30, vy: -(60 + R() * 120), s: 1.5 + R() * 3, a: 0.6 + R() * 0.4, ph: R() * 6 })); break;
      case 'quake': spawn(cap(120), () => ({ x: R() * W, y: -R() * H * 0.6, vx: (R() - 0.5) * 20, vy: 120 + R() * 220, s: 1.5 + R() * 3.5, a: 0.4 + R() * 0.5, ph: R() * 6 })); break;
      case 'swarm': spawn(cap(420), () => ({ x: -R() * W * 0.8, y: H * (0.2 + R() * 0.6), vx: 380 + R() * 260, vy: 0, s: 1.2 + R() * 1.6, a: 0.7 + R() * 0.3, ph: R() * 6 })); break;
      case 'toads': spawn(cap(60), () => ({ x: R() * W, y: -R() * H, vx: (R() - 0.5) * 40, vy: 260 + R() * 220, s: 5 + R() * 5, a: 1, ph: R() * 6 })); break;
      case 'stars': spawn(cap(14), () => ({ x: W * (0.2 + R() * 1.0), y: -R() * H * 0.5, vx: -(500 + R() * 300), vy: 320 + R() * 200, s: 50 + R() * 50, a: 1, ph: R() * dur })); spawn(cap(90), () => ({ x: R() * W, y: R() * H, vx: 0, vy: 0, s: 0.8 + R() * 1.4, a: 0.3 + R() * 0.7, ph: R() * 6, life: 1 })); break;
      case 'mist': case 'toxic': spawn(cap(26), () => ({ x: R() * W * 1.2 - W * 0.1, y: R() * H, vx: 20 + R() * 40, vy: (R() - 0.5) * 8, s: 120 + R() * 160, a: 0.18 + R() * 0.18, ph: R() * 6 })); break;
      case 'vortex': spawn(cap(200), () => ({ x: 0, y: 0, vx: 0.8 + R() * 1.6, vy: 0, s: 1.2 + R() * 2.2, a: 0.5 + R() * 0.5, ph: R() * Math.PI * 2, life: 40 + R() * Math.max(W, H) * 0.55 })); break;
      case 'holy': spawn(cap(80), () => ({ x: R() * W, y: H * (0.3 + R() * 0.8), vx: (R() - 0.5) * 10, vy: -(20 + R() * 40), s: 1.5 + R() * 2.5, a: 0.6 + R() * 0.4, ph: R() * 6 })); break;
      case 'dark': break;
    }
    if (kind === 'quake') { shakeBoard(1.6); setTimeout(() => shakeBoard(1.1), 700 * k); setTimeout(() => shakeBoard(0.7), 1400 * k); }
    if (kind === 'storm') setTimeout(() => shakeBoard(0.6), 0.46 * dur);

    const t0 = performance.now();
    let last = t0, raf = 0, prev = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - prev < 32) return; // 最多约 30 帧
      prev = now;
      const dt = Math.min(0.06, (now - last) / 1000) / k;
      last = now;
      const t = (now - t0) / dur;
      if (t >= 1) { cancelAnimationFrame(raf); onDone(); return; }
      // 包络：前 12% 淡入，后 25% 淡出
      const env = Math.min(1, t / 0.12, (1 - t) / 0.25) * lvl;
      g.clearRect(0, 0, W, H);
      const wash = (c: string, a: number) => { g.globalAlpha = a * env; g.fillStyle = c; g.fillRect(0, 0, W, H); };
      const vign = (c: string, a: number) => {
        const grd = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.75);
        grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, c);
        g.globalAlpha = a * env; g.fillStyle = grd; g.fillRect(0, 0, W, H);
      };
      g.lineCap = 'round';
      switch (kind) {
        case 'storm': case 'rain': case 'flood': {
          wash(kind === 'storm' ? '#060c18' : kind === 'flood' ? '#0a2a44' : '#1a2a3a', kind === 'storm' ? 0.55 : 0.3);
          if (kind === 'storm') vign('rgba(0,0,8,1)', 0.5);
          g.strokeStyle = kind === 'flood' ? '#bfe4ff' : '#dfeaf8';
          g.lineWidth = 1.6;
          for (const p of ps) {
            p.x += p.vx * dt; p.y += p.vy * dt;
            if (p.y > H + 20) { p.y = -20; p.x = R() * W * 1.3 - W * 0.15; }
            const n = Math.hypot(p.vx, p.vy);
            g.globalAlpha = p.a * env;
            g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - (p.vx / n) * p.s, p.y - (p.vy / n) * p.s); g.stroke();
          }
          if (kind === 'flood') {
            // 水位从底下涨上来，波纹起伏
            const lv = H * (1 - 0.32 * Math.min(1, t / 0.6));
            g.globalAlpha = 0.35 * env; g.fillStyle = '#1d5d8a';
            g.beginPath(); g.moveTo(0, H);
            for (let x = 0; x <= W; x += 24) g.lineTo(x, lv + Math.sin(x / 60 + now / 300) * 8);
            g.lineTo(W, H); g.closePath(); g.fill();
          }
          for (const b of bolts) {
            const d = t - b.at;
            if (d < 0 || d > 0.07) continue;
            const f = 1 - d / 0.07;
            wash('#e8f0ff', 0.55 * f);
            g.globalAlpha = f * env; g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.shadowColor = '#9cc8ff'; g.shadowBlur = 18;
            g.beginPath(); b.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
            g.shadowBlur = 0;
          }
          break;
        }
        case 'snow': {
          wash('#c8d8ec', 0.26);
          g.fillStyle = '#ffffff';
          for (const p of ps) {
            p.ph += dt * 2; p.x += (p.vx + Math.sin(p.ph) * 30) * dt; p.y += p.vy * dt;
            if (p.y > H + 5) { p.y = -5; p.x = R() * W; }
            if (p.x < -5) p.x = W + 5;
            g.globalAlpha = p.a * env;
            g.beginPath(); g.arc(p.x, p.y, p.s, 0, 7); g.fill();
          }
          vign('rgba(225,238,255,1)', 0.55);
          break;
        }
        case 'sand': {
          wash('#b8803a', 0.45);
          g.strokeStyle = '#f0c888'; g.lineWidth = 1.4;
          for (const p of ps) {
            p.ph += dt * 3; p.x += p.vx * dt; p.y += (p.vy + Math.sin(p.ph) * 40) * dt;
            if (p.x > W + 30) { p.x = -30; p.y = R() * H; }
            g.globalAlpha = p.a * env;
            g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.s, p.y); g.stroke();
          }
          vign('rgba(120,70,20,1)', 0.6);
          break;
        }
        case 'fire': {
          const grd = g.createLinearGradient(0, H, 0, H * 0.3);
          grd.addColorStop(0, 'rgba(220,70,10,0.75)'); grd.addColorStop(1, 'rgba(120,20,0,0)');
          g.globalAlpha = env * (0.85 + 0.15 * Math.sin(now / 120)); g.fillStyle = grd; g.fillRect(0, 0, W, H);
          wash('#3a0c00', 0.28);
          for (const p of ps) {
            p.ph += dt * 4; p.x += (p.vx + Math.sin(p.ph) * 25) * dt; p.y += p.vy * dt;
            if (p.y < -10) { p.y = H + 10; p.x = R() * W; }
            g.globalAlpha = p.a * env * (0.6 + 0.4 * Math.sin(p.ph * 2));
            g.fillStyle = p.s > 3 ? '#ffd27a' : '#ff8a2a';
            g.beginPath(); g.arc(p.x, p.y, p.s, 0, 7); g.fill();
          }
          break;
        }
        case 'quake': {
          wash('#3a2410', 0.24);
          g.fillStyle = '#8a6a44';
          for (const p of ps) {
            p.vy += 400 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
            if (p.y > H + 10) continue;
            g.globalAlpha = p.a * env;
            g.fillRect(p.x, p.y, p.s, p.s);
          }
          vign('rgba(40,24,10,0.9)', 0.35);
          break;
        }
        case 'swarm': {
          wash('#2a2a10', 0.25);
          g.fillStyle = '#120f04';
          for (const p of ps) {
            p.ph += dt * 9; p.x += p.vx * dt; p.y += Math.sin(p.ph) * 60 * dt + Math.sin(p.x / 90 + now / 400) * 30 * dt;
            if (p.x > W + 10) { p.x = -10 - R() * 80; p.y = H * (0.15 + R() * 0.7); }
            g.globalAlpha = p.a * env;
            g.beginPath(); g.ellipse(p.x, p.y, p.s * 1.8, p.s, 0, 0, 7); g.fill();
          }
          break;
        }
        case 'toads': {
          wash('#1a3a14', 0.14);
          for (const p of ps) {
            p.ph += dt * 5; p.x += p.vx * dt; p.y += p.vy * dt;
            if (p.y > H + 20) { p.y = -20; p.x = R() * W; }
            g.globalAlpha = env;
            g.fillStyle = '#5a8a2a';
            g.beginPath(); g.ellipse(p.x, p.y, p.s * 1.2, p.s, Math.sin(p.ph) * 0.5, 0, 7); g.fill();
            g.fillStyle = '#c8e070';
            g.beginPath(); g.arc(p.x - p.s * 0.45, p.y - p.s * 0.6, p.s * 0.28, 0, 7); g.arc(p.x + p.s * 0.45, p.y - p.s * 0.6, p.s * 0.28, 0, 7); g.fill();
          }
          break;
        }
        case 'stars': {
          wash('#0a0c2a', 0.5);
          for (const p of ps) {
            if (p.life) { g.globalAlpha = p.a * env * (0.5 + 0.5 * Math.sin(now / 300 + p.ph)); g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(p.x, p.y, p.s, 0, 7); g.fill(); continue; }
            if (now - t0 < p.ph * 0.7) continue;
            p.x += p.vx * dt; p.y += p.vy * dt;
            const n = Math.hypot(p.vx, p.vy);
            const grd = g.createLinearGradient(p.x, p.y, p.x - (p.vx / n) * p.s * 2, p.y - (p.vy / n) * p.s * 2);
            grd.addColorStop(0, 'rgba(255,248,220,1)'); grd.addColorStop(1, 'rgba(255,220,140,0)');
            g.globalAlpha = env; g.strokeStyle = grd; g.lineWidth = 2.2;
            g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - (p.vx / n) * p.s * 2, p.y - (p.vy / n) * p.s * 2); g.stroke();
          }
          break;
        }
        case 'dark': {
          vign('rgba(6,2,12,1)', 0.85 + 0.1 * Math.sin(now / 260));
          wash('#100616', 0.3);
          break;
        }
        case 'mist': case 'toxic': {
          const c = kind === 'toxic' ? '130,190,90' : '220,226,236';
          for (const p of ps) {
            p.x += p.vx * dt; p.y += p.vy * dt;
            if (p.x - p.s > W) p.x = -p.s;
            const grd = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s);
            grd.addColorStop(0, `rgba(${c},1)`); grd.addColorStop(1, `rgba(${c},0)`);
            g.globalAlpha = p.a * env; g.fillStyle = grd; g.fillRect(p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
          }
          if (kind === 'toxic') wash('#2a4a10', 0.14);
          break;
        }
        case 'vortex': {
          wash('#1a0a2a', 0.3);
          const cx = W / 2, cy = H / 2;
          for (const p of ps) {
            p.ph += p.vx * dt * (1 + 120 / (p.life! + 20));
            p.life = Math.max(10, p.life! - 60 * dt);
            const x = cx + Math.cos(p.ph) * p.life!, y = cy + Math.sin(p.ph) * p.life! * 0.6;
            g.globalAlpha = p.a * env;
            g.fillStyle = p.s > 2 ? '#e0b0ff' : '#9a6aff';
            g.beginPath(); g.arc(x, y, p.s, 0, 7); g.fill();
          }
          const grd = g.createRadialGradient(cx, cy, 0, cx, cy, Math.min(W, H) * 0.3);
          grd.addColorStop(0, 'rgba(200,140,255,0.5)'); grd.addColorStop(1, 'rgba(120,60,200,0)');
          g.globalAlpha = env * (0.7 + 0.3 * Math.sin(now / 150)); g.fillStyle = grd; g.fillRect(0, 0, W, H);
          break;
        }
        case 'holy': {
          const grd = g.createLinearGradient(0, 0, 0, H);
          grd.addColorStop(0, 'rgba(255,240,190,0.55)'); grd.addColorStop(1, 'rgba(255,230,160,0)');
          g.globalAlpha = env; g.fillStyle = grd; g.fillRect(0, 0, W, H);
          g.fillStyle = '#fff3c0';
          for (const p of ps) {
            p.ph += dt * 3; p.x += p.vx * dt; p.y += p.vy * dt;
            g.globalAlpha = p.a * env * (0.5 + 0.5 * Math.sin(p.ph));
            g.beginPath(); g.arc(p.x, p.y, p.s, 0, 7); g.fill();
          }
          break;
        }
      }
      g.globalAlpha = 1;
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} class={`world-fx world-${kind}`} aria-hidden="true" />;
}
