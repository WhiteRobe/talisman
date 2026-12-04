// 环境音：一到两层持续的底噪（风、洞穴回响、人声嘈杂、火焰）+ 隔一会儿冒出来的点缀（鸟叫、虫鸣、水滴、远处的铁链……），
// 点缀的方位随机。跟着背景音乐的区域走，走单独的环境音总线（也送一点进混响）。
import * as v from './voices';
import { bus } from './core';
import type { Track } from './types';

interface Bed { f: number; q: number; vol: number; type: BiquadFilterType; lfo?: number }
interface AmbDef { beds: Bed[]; every?: number; spark?: (t: number, d: AudioNode) => void }

const R = () => Math.random();

function bird(t: number, d: AudioNode) {
  const f = 2600 + R() * 1200;
  const n = 2 + Math.floor(R() * 3);
  for (let i = 0; i < n; i++) v.tone(f * (1 + (R() - 0.5) * 0.15), t + i * 0.12, 0.08, 0.025, d, { slide: R() < 0.5 ? 1.3 : 0.8, attack: 0.005, release: 0.07 });
}
function crickets(t: number, d: AudioNode) {
  const f = 4200 + R() * 400;
  for (let i = 0; i < 5; i++) v.tone(f, t + i * 0.055, 0.03, 0.018, d, { attack: 0.003, release: 0.025 });
}
function drip(t: number, d: AudioNode) {
  v.tone(1300 + R() * 900, t, 0.16, 0.05, d, { slide: 0.5, attack: 0.002, release: 0.15 });
}
function chains(t: number, d: AudioNode) {
  for (let i = 0; i < 4; i++) v.noise(t + i * 0.07 + R() * 0.03, 0.05, 0.03, d, { f: 3500 + R() * 2000, q: 8 });
}
function gust(t: number, d: AudioNode) {
  v.noise(t, 2.4, 0.1, d, { f: 900 + R() * 900, q: 0.7, attack: 1, sweep: 1.6 });
}

const AMB: Partial<Record<Track, AmbDef>> = {
  outer: { beds: [{ f: 520, q: 0.5, vol: 0.32, type: 'lowpass' }], every: 3.2, spark: bird },
  middle: { beds: [{ f: 380, q: 0.6, vol: 0.38, type: 'lowpass' }], every: 5, spark: gust },
  inner: { beds: [{ f: 140, q: 0.7, vol: 0.5, type: 'lowpass' }, { f: 1800, q: 6, vol: 0.03, type: 'bandpass', lfo: 0.5 }], every: 2.6, spark: (t, d) => v.noise(t, 0.05, 0.06, d, { f: 3200, q: 3 }) },
  crown: { beds: [{ f: 160, q: 0.6, vol: 0.45, type: 'lowpass' }, { f: 1200, q: 8, vol: 0.04, type: 'bandpass', lfo: 0.7 }], every: 7, spark: (t, d) => v.noise(t, 2.2, 0.15, d, { f: 90, q: 0.5, type: 'lowpass', attack: 0.4 }) },
  dungeon: { beds: [{ f: 220, q: 1.2, vol: 0.38, type: 'bandpass' }], every: 2.4, spark: (t, d) => (R() < 0.75 ? drip(t, d) : chains(t, d)) },
  city: {
    // 人声嘈杂：两段不同元音位置的噪声，各自起伏
    beds: [{ f: 700, q: 1.2, vol: 0.22, type: 'bandpass', lfo: 0.4 }, { f: 1300, q: 1.5, vol: 0.12, type: 'bandpass', lfo: 0.6 }],
    every: 3.5,
    spark: (t, d) => (R() < 0.5 ? v.noise(t, 0.6, 0.06, d, { f: 1100, q: 2, attack: 0.15 }) : [0, 0.4].forEach((k) => v.tone(900 + R() * 100, t + k, 0.05, 0.03, d, { type: 'triangle', attack: 0.001, release: 0.045 }))),
  },
  highland: { beds: [{ f: 900, q: 0.3, vol: 0.38, type: 'lowpass' }], every: 5.5, spark: (t, d) => (R() < 0.7 ? gust(t, d) : bird(t, d)) },
  woodland: { beds: [{ f: 600, q: 0.5, vol: 0.28, type: 'lowpass' }, { f: 3000, q: 0.8, vol: 0.02, type: 'bandpass', lfo: 0.3 }], every: 2, spark: (t, d) => (R() < 0.6 ? bird(t, d) : v.noise(t, 0.8, 0.04, d, { f: 2500, q: 0.6, attack: 0.3 })) },
  deep: { beds: [{ f: 120, q: 1, vol: 0.48, type: 'lowpass' }], every: 3.5, spark: (t, d) => v.tone(90, t, 1.4, 0.06, d, { slide: 0.7, attack: 0.3 }) },
  night: { beds: [{ f: 300, q: 0.5, vol: 0.28, type: 'lowpass' }], every: 1.3, spark: (t, d) => (R() < 0.92 ? crickets(t, d) : [0, 0.5].forEach((k) => v.tone(430, t + k, 0.35, 0.05, d, { slide: 0.85, attack: 0.04 }))) },
  dragon: { beds: [{ f: 110, q: 0.8, vol: 0.5, type: 'lowpass' }, { f: 700, q: 0.8, vol: 0.06, type: 'bandpass', lfo: 0.2 }], every: 6, spark: (t, d) => v.noise(t, 1.6, 0.18, d, { f: 140, q: 0.5, type: 'lowpass', attack: 0.5, sweep: 0.6 }) },
  fire: { beds: [{ f: 600, q: 0.5, vol: 0.3, type: 'lowpass' }, { f: 2400, q: 0.6, vol: 0.05, type: 'bandpass', lfo: 1.2 }], every: 0.9, spark: (t, d) => { for (let i = 0; i < 3; i++) v.noise(t + R() * 0.6, 0.02, 0.1, d, { f: 2500 + R() * 3000, q: 6 }); } },
  frost: { beds: [{ f: 1800, q: 4, vol: 0.05, type: 'bandpass', lfo: 0.25 }, { f: 400, q: 0.5, vol: 0.3, type: 'lowpass' }], every: 4, spark: (t, d) => (R() < 0.6 ? v.glass(96 + Math.floor(R() * 6), t, 0.01, d, 1) : v.noise(t, 0.3, 0.05, d, { f: 220, q: 6, sweep: 1.5 })) },
  wraith: { beds: [{ f: 160, q: 0.8, vol: 0.42, type: 'lowpass' }, { f: 900, q: 5, vol: 0.04, type: 'bandpass', lfo: 0.35 }], every: 3, spark: (t, d) => (R() < 0.5 ? v.noise(t, 1.2, 0.05, d, { f: 1400, q: 7, sweep: 0.6, attack: 0.4 }) : chains(t, d)) },
  ruin: { beds: [{ f: 700, q: 0.4, vol: 0.34, type: 'lowpass' }], every: 4, spark: (t, d) => (R() < 0.6 ? gust(t, d) : v.noise(t, 0.4, 0.08, d, { f: 400, q: 1, type: 'lowpass' })) },
};

type Cur = { track: Track; nodes: AudioScheduledSourceNode[]; g: GainNode; timer?: ReturnType<typeof setInterval> };
let cur: Cur | null = null;

/** 换环境音（null = 静音）；旧的慢慢淡出 */
export function playAmbience(target: Track | null) {
  const t = target && AMB[target] ? target : null;
  if (!bus) return;
  const c = bus.c;
  if ((cur?.track ?? null) === t) return;
  if (cur) {
    const old = cur;
    clearInterval(old.timer);
    old.g.gain.setTargetAtTime(0, c.currentTime, 0.6);
    setTimeout(() => {
      for (const n of old.nodes) try { n.stop(); } catch { /* 已停 */ }
      try { old.g.disconnect(); } catch { /* 已断开 */ }
    }, 3000);
    cur = null;
  }
  if (!t) return;
  const d = AMB[t]!;
  const g = c.createGain();
  g.gain.setValueAtTime(0, c.currentTime);
  g.gain.linearRampToValueAtTime(1, c.currentTime + 2.5);
  g.connect(bus.amb);
  const nodes: AudioScheduledSourceNode[] = [];
  const nb = v.noiseBuffer();
  for (const b of d.beds) {
    if (!nb) break;
    const src = c.createBufferSource();
    src.buffer = nb;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = b.type;
    f.frequency.value = b.f;
    f.Q.value = b.q;
    // 风声起伏：慢速 LFO 推动滤波频率；另一个更慢的推动音量
    const lfo = c.createOscillator();
    lfo.frequency.value = (b.lfo ?? 0.08) * (0.8 + R() * 0.4);
    const lg = c.createGain();
    lg.gain.value = b.f * 0.35;
    lfo.connect(lg).connect(f.frequency);
    const bg = c.createGain();
    bg.gain.value = b.vol;
    const alfo = c.createOscillator();
    alfo.frequency.value = 0.05 + R() * 0.05;
    const ag = c.createGain();
    ag.gain.value = b.vol * 0.3;
    alfo.connect(ag).connect(bg.gain);
    src.connect(f).connect(bg).connect(g);
    src.start(c.currentTime, R() * 1.5);
    lfo.start();
    alfo.start();
    nodes.push(src, lfo, alfo);
  }
  const me: Cur = { track: t, nodes, g };
  if (d.spark && d.every) me.timer = setInterval(() => {
    if (!bus || bus.c.state !== 'running' || cur !== me) return;
    if (R() < 0.6) d.spark!(bus.c.currentTime + R() * 0.5, v.panned(g, (R() - 0.5) * 1.4));
  }, d.every * 1000);
  cur = me;
}

/** 换了 AudioContext：旧的环境音直接停掉 */
export function resetAmbience() {
  if (!cur) return;
  clearInterval(cur.timer);
  for (const n of cur.nodes) try { n.stop(); } catch { /* 已停 */ }
  try { cur.g.disconnect(); } catch { /* 已断开 */ }
  cur = null;
}

/** 调音量时的示范：一小段风声 */
export function ambiencePreview() {
  if (!bus) return;
  v.noise(bus.c.currentTime, 1.1, 0.5, bus.amb, { f: 600, q: 0.5, type: 'lowpass', attack: 0.3 });
}
