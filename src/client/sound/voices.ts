// 乐器：全部用 Web Audio 程序合成。鲁特琴 / 竖琴用 Karplus-Strong 拨弦（离线算好的波形缓存复用），
// 竖笛带气声与延迟颤音，提琴 / 弦乐垫音用失谐锯齿波叠加，合唱过元音共振峰，鼓类有音高下滑的“体”和噪声的“皮”。
import { mtof } from './theory';

let c: BaseAudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;
const waves: Record<string, PeriodicWave> = {};

/** 噪声缓冲（2 秒白噪声，所有噪声音色共用） */
export const noiseBuffer = () => noiseBuf;

export function bindVoices(ctx: BaseAudioContext) {
  c = ctx;
  noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  for (const k of Object.keys(waves)) delete waves[k];
  ksCache.clear();
}

// ---------------------------------------------------------------------------
// 安全的参数工具：时间不为负、指数包络不到 0、所有数都是有限值
// ---------------------------------------------------------------------------

const EPS = 0.0001;
export const fin = (x: number, d = 0) => (Number.isFinite(x) ? x : d);
const T = (t: number) => Math.max(0, fin(t));
const V = (v: number) => Math.max(EPS, fin(v, EPS));

/** 打击型包络：t 起 attack 秒升到 peak，再用 decay 秒指数衰减到无声 */
export function perc(p: AudioParam, t: number, peak: number, attack: number, decay: number) {
  const a = Math.max(0.001, attack);
  p.setValueAtTime(EPS, T(t));
  p.exponentialRampToValueAtTime(V(peak), T(t + a));
  p.exponentialRampToValueAtTime(EPS, T(t + a + Math.max(0.01, decay)));
}

/** 持续型包络：attack 升起，保持到 dur − release，release 秒收掉 */
export function sustain(p: AudioParam, t: number, peak: number, dur: number, attack: number, release: number) {
  const a = Math.max(0.005, Math.min(attack, dur * 0.8));
  const r = Math.max(0.02, release);
  p.setValueAtTime(EPS, T(t));
  p.exponentialRampToValueAtTime(V(peak), T(t + a));
  p.setValueAtTime(V(peak), T(Math.max(t + a, t + dur - r)));
  p.exponentialRampToValueAtTime(EPS, T(t + Math.max(a + 0.01, dur)));
}

function osc(type: OscillatorType | PeriodicWave, f: number, t: number, stop: number): OscillatorNode {
  const o = c!.createOscillator();
  if (typeof type === 'object') o.setPeriodicWave(type);
  else o.type = type as OscillatorType;
  o.frequency.setValueAtTime(Math.max(1, fin(f, 440)), T(t));
  o.start(T(t));
  o.stop(T(stop));
  return o;
}

function gain(v = 1): GainNode {
  const g = c!.createGain();
  g.gain.value = fin(v, 0);
  return g;
}

function filt(type: BiquadFilterType, f: number, q = 0.7): BiquadFilterNode {
  const b = c!.createBiquadFilter();
  b.type = type;
  b.frequency.value = Math.max(10, Math.min(20000, fin(f, 1000)));
  b.Q.value = fin(q, 0.7);
  return b;
}

/** 声像：-1 左 … 1 右（老浏览器没有 StereoPanner 就直接连） */
export function panned(dest: AudioNode, pan: number): AudioNode {
  if (!c || !pan || typeof c.createStereoPanner !== 'function') return dest;
  const p = c.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, fin(pan)));
  p.connect(dest);
  return p;
}

function wave(name: string, re: number[], im?: number[]): PeriodicWave {
  if (waves[name]) return waves[name];
  const r = new Float32Array([0, ...re]);
  const i = im ? new Float32Array([0, ...im]) : new Float32Array(r.length);
  return (waves[name] = c!.createPeriodicWave(r, i));
}
// 竖笛：基音强、二次泛音弱、偶有三次
const fluteWave = () => wave('flute', [0, 0, 0, 0, 0, 0], [1, 0.22, 0.09, 0.03, 0.015, 0.006]);
// 肖姆管 / 风笛：奇次泛音多，鼻音重
const reedWave = () => wave('reed', [0, 0, 0, 0, 0, 0, 0, 0, 0], [1, 0.5, 0.65, 0.3, 0.42, 0.18, 0.25, 0.1, 0.12]);
// 管风琴：基音 + 八度 + 十二度
const organWave = () => wave('organ', [0, 0, 0, 0], [1, 0.6, 0.35, 0.2]);

/** 一段带滤波的噪声 */
export function noise(t: number, dur: number, vol: number, dest: AudioNode, o: { f?: number; q?: number; type?: BiquadFilterType; attack?: number; sweep?: number } = {}) {
  if (!c || !noiseBuf) return;
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  const f = filt(o.type ?? 'bandpass', o.f ?? 1200, o.q ?? 1);
  if (o.sweep) f.frequency.exponentialRampToValueAtTime(Math.max(20, Math.min(20000, (o.f ?? 1200) * o.sweep)), T(t + dur));
  const g = gain(0);
  perc(g.gain, t, vol, o.attack ?? 0.004, Math.max(0.01, dur - (o.attack ?? 0.004)));
  s.connect(f).connect(g).connect(dest);
  s.start(T(t), Math.random() * 1.5, Math.max(0.02, dur + 0.05));
}

/** 一个简单的音（音效用）：可滑音、可颤音、可低通 */
export function tone(f: number, t: number, dur: number, vol: number, dest: AudioNode, o: { type?: OscillatorType; slide?: number; attack?: number; release?: number; filter?: number; vibrato?: number; vibRate?: number } = {}) {
  if (!c) return;
  const ob = osc(o.type ?? 'sine', f, t, t + dur + 0.05);
  if (o.slide) ob.frequency.exponentialRampToValueAtTime(Math.max(20, f * o.slide), T(t + dur));
  if (o.vibrato) {
    const l = osc('sine', o.vibRate ?? 5.5, t, t + dur + 0.05);
    const lg = gain(0);
    lg.gain.setValueAtTime(0, T(t));
    lg.gain.linearRampToValueAtTime(f * o.vibrato, T(t + Math.min(0.4, dur * 0.5)));
    l.connect(lg).connect(ob.frequency);
  }
  const g = gain(0);
  sustain(g.gain, t, vol, dur, o.attack ?? 0.01, o.release ?? dur * 0.6);
  let n: AudioNode = ob;
  if (o.filter) n = n.connect(filt('lowpass', o.filter));
  n.connect(g).connect(dest);
}

// ---------------------------------------------------------------------------
// Karplus-Strong 拨弦：按音高 / 亮度 / 衰减时长离线算一段波形，缓存起来反复用
// ---------------------------------------------------------------------------

const KS_SR = 32000;
const ksCache = new Map<string, AudioBuffer>();

function ksBuffer(m: number, bright: number, decay: number): { buf: AudioBuffer; rate: number } {
  const f = mtof(m);
  const N = Math.max(2, Math.round(KS_SR / f - 0.5));
  const bq = Math.round(bright * 4) / 4;
  const dq = Math.round(decay * 4) / 4;
  const key = `${N}|${bq}|${dq}`;
  let buf = ksCache.get(key);
  if (!buf) {
    const len = Math.floor(KS_SR * (dq + 0.1));
    buf = c!.createBuffer(1, len, KS_SR);
    const y = buf.getChannelData(0);
    // 激励：低通过的噪声（亮度越低越圆润），再减去延迟一截的自己（拨弦位置：靠近琴码更亮、更“鼻音”）
    const lp = 0.25 + 0.7 * bq;
    let prev = 0;
    const ex = new Float32Array(N);
    for (let i = 0; i < N; i++) ex[i] = prev = prev + lp * (Math.random() * 2 - 1 - prev);
    const pos = Math.max(1, Math.floor(N * 0.14));
    for (let i = 0; i < N; i++) y[i] = ex[i] - 0.6 * (i >= pos ? ex[i - pos] : 0);
    // 每个周期的损耗：让衰减到 −60 dB 的时间约等于 decay
    const rho = Math.pow(0.001, 1 / (f * Math.max(0.2, dq)));
    const s = 0.5 - 0.1 * (1 - bq);
    for (let i = N; i < len; i++) y[i] = rho * ((1 - s) * y[i - N] + s * y[i - N - 1 < 0 ? 0 : i - N - 1]);
    let peak = 0;
    for (let i = 0; i < Math.min(len, N * 4); i++) peak = Math.max(peak, Math.abs(y[i]));
    const k = peak > 0 ? 0.9 / peak : 1;
    for (let i = 0; i < len; i++) y[i] *= k;
    if (ksCache.size > 120) ksCache.delete(ksCache.keys().next().value!);
    ksCache.set(key, buf);
  } else {
    // 用到就挪到最新（LRU）
    ksCache.delete(key);
    ksCache.set(key, buf);
  }
  const s = 0.5 - 0.1 * (1 - bq);
  return { buf, rate: f / (KS_SR / (N + s)) };
}

/** 鲁特琴 / 竖琴拨弦；bright 0–1，decay 余音秒数 */
export function pluck(m: number, t: number, vol: number, dest: AudioNode, o: { bright?: number; decay?: number; detune?: number } = {}) {
  if (!c) return;
  const { buf, rate } = ksBuffer(m, o.bright ?? 0.55, o.decay ?? 1.4);
  const s = c.createBufferSource();
  s.buffer = buf;
  s.playbackRate.value = fin(rate * 2 ** ((o.detune ?? (Math.random() - 0.5) * 6) / 1200), 1);
  const g = gain(fin(vol));
  s.connect(g).connect(dest);
  s.start(T(t));
}

// ---------------------------------------------------------------------------
// 持续音乐器
// ---------------------------------------------------------------------------

/** 延迟起振的颤音：前 delay 秒没有颤音，之后 depth（频率比例）逐渐加深 */
function vibrato(p: AudioParam, f: number, t: number, dur: number, depth: number, rate = 5.2, delay = 0.25) {
  const l = osc('sine', rate * (0.94 + Math.random() * 0.12), t, t + dur + 0.1);
  const lg = gain(0);
  lg.gain.setValueAtTime(0, T(t));
  lg.gain.setValueAtTime(0, T(t + Math.min(delay, dur * 0.5)));
  lg.gain.linearRampToValueAtTime(f * depth, T(t + Math.min(delay + 0.4, dur * 0.9)));
  l.connect(lg).connect(p);
}

/** 竖笛：柔和的泛音 + 起音时的“吹气”声 + 轻微的音高滑入 + 延迟颤音 */
export function flute(m: number, t: number, dur: number, vol: number, dest: AudioNode) {
  if (!c) return;
  const f = mtof(m);
  const o = osc(fluteWave(), f, t, t + dur + 0.1);
  o.frequency.setValueAtTime(f * 0.985, T(t));
  o.frequency.exponentialRampToValueAtTime(f, T(t + 0.06));
  if (dur > 0.3) vibrato(o.frequency, f, t, dur, 0.007);
  const g = gain(0);
  sustain(g.gain, t, vol, dur, 0.045, Math.min(0.25, dur * 0.4));
  o.connect(g).connect(dest);
  // 气声：起音一下“噗”，之后一丝持续的气流
  if (noiseBuf) {
    const s = c.createBufferSource();
    s.buffer = noiseBuf;
    const bp = filt('bandpass', f * 2, 2.5);
    const ng = gain(0);
    ng.gain.setValueAtTime(EPS, T(t));
    ng.gain.exponentialRampToValueAtTime(V(vol * 0.35), T(t + 0.02));
    ng.gain.exponentialRampToValueAtTime(V(vol * 0.06), T(t + 0.12));
    ng.gain.setValueAtTime(V(vol * 0.06), T(t + Math.max(0.13, dur - 0.1)));
    ng.gain.exponentialRampToValueAtTime(EPS, T(t + Math.max(0.14, dur)));
    s.connect(bp).connect(ng).connect(dest);
    s.start(T(t), Math.random() * 1.5, dur + 0.1);
  }
}

/** 提琴 / 低音提琴：两个失谐锯齿波，滤波器随起音打开，带颤音；tremolo 时快速抖弓 */
export function bowed(m: number, t: number, dur: number, vol: number, dest: AudioNode, o: { bright?: number; attack?: number; tremolo?: boolean; vib?: number } = {}) {
  if (!c) return;
  const f = mtof(m);
  const lp = filt('lowpass', f * 2, 1.2);
  const bright = o.bright ?? 0.6;
  lp.frequency.setValueAtTime(Math.min(18000, f * 2), T(t));
  lp.frequency.linearRampToValueAtTime(Math.min(18000, f * (3 + 6 * bright)), T(t + Math.min(0.15, dur * 0.5)));
  const g = gain(0);
  sustain(g.gain, t, vol, dur, o.attack ?? 0.07, Math.min(0.3, dur * 0.4));
  for (const det of [-7, 6]) {
    const s = osc('sawtooth', f, t, t + dur + 0.1);
    s.detune.value = det;
    if (dur > 0.35 && (o.vib ?? 0.005) > 0) vibrato(s.frequency, f, t, dur, o.vib ?? 0.005, 5.6, 0.18);
    s.connect(lp);
  }
  let out: AudioNode = g;
  if (o.tremolo) {
    const tg = gain(0.6);
    const l = osc('sine', 11 + Math.random() * 2, t, t + dur + 0.1);
    const lg = gain(0.4);
    l.connect(lg).connect(tg.gain);
    g.connect(tg);
    out = tg;
  }
  // 琴身共鸣：一个宽峰
  const body = filt('peaking', 500, 1);
  body.gain.value = 4;
  lp.connect(body).connect(g);
  out.connect(dest);
}

/** 号角：锯齿波，滤波器起音时“张开”，音高从下面滑进来 */
export function horn(m: number, t: number, dur: number, vol: number, dest: AudioNode) {
  if (!c) return;
  const f = mtof(m);
  const lp = filt('lowpass', f * 1.2, 2);
  lp.frequency.setValueAtTime(f * 1.2, T(t));
  lp.frequency.exponentialRampToValueAtTime(Math.min(16000, f * 5.5), T(t + 0.08));
  lp.frequency.exponentialRampToValueAtTime(Math.min(16000, f * 3), T(t + 0.35));
  const g = gain(0);
  sustain(g.gain, t, vol, dur, 0.05, Math.min(0.25, dur * 0.4));
  for (const det of [0, 9]) {
    const s = osc('sawtooth', f, t, t + dur + 0.1);
    s.detune.setValueAtTime(det - 35, T(t));
    s.detune.linearRampToValueAtTime(det, T(t + 0.07));
    s.connect(lp);
  }
  lp.connect(g).connect(dest);
}

/** 肖姆管 / 风笛主管：鼻音重的簧片声；pipes 时每个音前带一个短促的装饰音 */
export function reed(m: number, t: number, dur: number, vol: number, dest: AudioNode, pipes = false) {
  if (!c) return;
  const f = mtof(m);
  const o = osc(reedWave(), f, t, t + dur + 0.1);
  if (pipes && dur > 0.15) {
    o.frequency.setValueAtTime(f * 1.335, T(t));
    o.frequency.setValueAtTime(f, T(t + 0.035));
  }
  if (dur > 0.4) vibrato(o.frequency, f, t, dur, 0.004, 6, 0.3);
  const bp = filt('bandpass', pipes ? 1400 : 1100, 0.9);
  const lp = filt('lowpass', pipes ? 4200 : 3200, 0.7);
  const g = gain(0);
  sustain(g.gain, t, vol, dur, 0.02, Math.min(0.12, dur * 0.3));
  const dry = gain(0.5);
  o.connect(bp).connect(g);
  o.connect(lp).connect(dry).connect(g);
  g.connect(dest);
}

/** 风笛 / 手摇琴式持续低音：根音 + 五度（+ 低八度），起落都很慢 */
export function drone(m: number, t: number, dur: number, vol: number, dest: AudioNode) {
  if (!c) return;
  const lp = filt('lowpass', 520, 0.8);
  const g = gain(0);
  sustain(g.gain, t, vol, dur, Math.min(1.2, dur * 0.3), Math.min(1.2, dur * 0.3));
  for (const [k, v, det] of [[0, 1, -4], [7, 0.55, 3], [-12, 0.5, 0]] as const) {
    const s = osc(reedWave(), mtof(m + k), t, t + dur + 0.1);
    s.detune.value = det;
    const sg = gain(v);
    s.connect(sg).connect(lp);
  }
  lp.connect(g).connect(dest);
}

/** 低音（拨弦低音 / 提琴低音的短音） */
export function bass(m: number, t: number, dur: number, vol: number, dest: AudioNode, bowedBass = false) {
  if (bowedBass) return bowed(m, t, dur, vol, dest, { bright: 0.25, attack: 0.04, vib: 0 });
  pluck(m, t, vol, dest, { bright: 0.25, decay: Math.min(2, dur + 0.6) });
}

const VOWELS = { a: [800, 1150, 2900], o: [500, 900, 2600], u: [350, 700, 2500], e: [500, 1700, 2500] };

/** 合唱长音：每个音三个失谐锯齿波，经过元音共振峰；起音很慢 */
export function choir(notes: number[], t: number, dur: number, vol: number, dest: AudioNode, vowel: keyof typeof VOWELS = 'a') {
  if (!c) return;
  const out = gain(0);
  sustain(out.gain, t, 1, dur + 0.6, Math.min(1.4, dur * 0.35), Math.min(1.2, dur * 0.4));
  const pre = gain(1);
  VOWELS[vowel].forEach((fq, i) => {
    const bp = filt('bandpass', fq, i === 0 ? 4 : 6);
    const bg = gain(i === 0 ? 1 : i === 1 ? 0.6 : 0.2);
    pre.connect(bp).connect(bg).connect(out);
  });
  for (const m of notes) for (const det of [-11, 0, 10]) {
    const s = osc('sawtooth', mtof(m), t, t + dur + 0.8);
    s.detune.value = det + (Math.random() - 0.5) * 4;
    vibrato(s.frequency, mtof(m), t, dur + 0.7, 0.003, 4.6, 0.5);
    const sg = gain(fin(vol));
    s.connect(sg).connect(pre);
  }
  out.connect(dest);
}

/** 弦乐垫音：每个音两个失谐锯齿波，柔和低通 */
export function strings(notes: number[], t: number, dur: number, vol: number, dest: AudioNode, dark = false) {
  if (!c) return;
  const lp = filt('lowpass', dark ? 1100 : 2200, 0.5);
  const g = gain(0);
  sustain(g.gain, t, 1, dur + 0.4, Math.min(1, dur * 0.3), Math.min(1, dur * 0.35));
  for (const m of notes) for (const det of [-8, 7]) {
    const s = osc('sawtooth', mtof(m), t, t + dur + 0.6);
    s.detune.value = det;
    const sg = gain(fin(vol));
    s.connect(sg).connect(lp);
  }
  lp.connect(g).connect(dest);
}

/** 管风琴垫音 */
export function organ(notes: number[], t: number, dur: number, vol: number, dest: AudioNode) {
  if (!c) return;
  const g = gain(0);
  sustain(g.gain, t, 1, dur, 0.2, 0.4);
  for (const m of notes) {
    const s = osc(organWave(), mtof(m), t, t + dur + 0.1);
    const sg = gain(fin(vol));
    s.connect(sg).connect(g);
  }
  g.connect(dest);
}

// ---------------------------------------------------------------------------
// 打击乐
// ---------------------------------------------------------------------------

/** 手鼓：音高下滑的“体” + 皮面噪声 */
export function frameDrum(t: number, vol: number, dest: AudioNode, low = true) {
  if (!c) return;
  const f0 = low ? 120 : 210;
  const b = osc('sine', f0, t, t + 0.5);
  b.frequency.exponentialRampToValueAtTime(f0 * 0.6, T(t + 0.25));
  const g = gain(0);
  perc(g.gain, t, vol, 0.002, low ? 0.35 : 0.18);
  b.connect(g).connect(dest);
  noise(t, low ? 0.07 : 0.05, vol * 0.45, dest, { f: low ? 700 : 2200, q: 0.9 });
}

/** 中东手鼓（darbuka）：doum 低沉、tek 清脆、ka 轻 */
export function darbuka(t: number, vol: number, dest: AudioNode, kind: 'doum' | 'tek' | 'ka') {
  if (kind === 'doum') return frameDrum(t, vol, dest, true);
  const v = kind === 'tek' ? vol : vol * 0.55;
  noise(t, 0.05, v * 0.7, dest, { f: 3600, q: 2.5 });
  tone(640, t, 0.06, v * 0.4, dest, { slide: 0.8, attack: 0.001, release: 0.05 });
}

/** 铃鼓：几片小钹的沙沙声 */
export function tambourine(t: number, vol: number, dest: AudioNode) {
  for (let i = 0; i < 3; i++) noise(t + i * 0.008, 0.12, vol * (1 - i * 0.25), dest, { f: 7000 + i * 900, q: 3, type: 'bandpass' });
}

/** 战鼓（太鼓式）：很低的体 + 皮面拍击 */
export function warDrum(t: number, vol: number, dest: AudioNode, pitch = 1) {
  if (!c) return;
  const b = osc('sine', 75 * pitch, t, t + 1);
  b.frequency.exponentialRampToValueAtTime(42 * pitch, T(t + 0.6));
  const g = gain(0);
  perc(g.gain, t, vol, 0.003, 0.8);
  b.connect(g).connect(dest);
  noise(t, 0.12, vol * 0.5, dest, { f: 260, q: 0.6, type: 'lowpass' });
  noise(t, 0.03, vol * 0.25, dest, { f: 1800, q: 1 });
}

/** 定音鼓：有音高的长鼓声 */
export function timpani(m: number, t: number, vol: number, dest: AudioNode) {
  if (!c) return;
  const f = mtof(m);
  for (const [k, v, d] of [[1, 1, 1.6], [1.5, 0.35, 0.9], [1.98, 0.2, 0.6]] as const) {
    const b = osc('sine', f * k, t, t + d + 0.1);
    b.frequency.exponentialRampToValueAtTime(f * k * 0.985, T(t + d));
    const g = gain(0);
    perc(g.gain, t, vol * v, 0.004, d);
    b.connect(g).connect(dest);
  }
  noise(t, 0.08, vol * 0.3, dest, { f: 400, q: 0.7, type: 'lowpass' });
}

/** 木鱼 / 钟表的嘀嗒 */
export function woodblock(t: number, vol: number, dest: AudioNode, high = true) {
  tone(high ? 1250 : 820, t, 0.05, vol, dest, { attack: 0.001, release: 0.045 });
  noise(t, 0.02, vol * 0.4, dest, { f: high ? 2500 : 1600, q: 4 });
}

/** 钟：非谐泛音，各自衰减 */
const BELL = [[0.5, 0.7, 1], [1, 1, 0.8], [1.183, 0.6, 0.55], [1.506, 0.45, 0.45], [2, 0.4, 0.4], [2.514, 0.25, 0.3], [3.011, 0.18, 0.22], [4.166, 0.1, 0.15]] as const;
export function bell(m: number, t: number, vol: number, dest: AudioNode, dur = 3) {
  if (!c) return;
  const f = mtof(m);
  for (const [k, v, d] of BELL) {
    if (f * k > 16000) continue;
    const b = osc('sine', f * k, t, t + dur * d + 0.1);
    const g = gain(0);
    perc(g.gain, t, vol * v, 0.002, dur * d);
    b.connect(g).connect(dest);
  }
}

/** 冰晶 / 玻璃钟片：明亮短促的非谐泛音 */
export function glass(m: number, t: number, vol: number, dest: AudioNode, dur = 1.4) {
  const f = mtof(m);
  for (const [k, v, d] of [[1, 1, 1], [2.76, 0.4, 0.5], [5.4, 0.2, 0.25]] as const) {
    if (f * k < 16000) tone(f * k, t, dur * d, vol * v, dest, { attack: 0.002, release: dur * d * 0.95 });
  }
}

/** 心跳：咚—咚 */
export function heartbeat(t: number, vol: number, dest: AudioNode) {
  if (!c) return;
  for (const [dt, v] of [[0, 1], [0.26, 0.7]] as const) {
    const b = osc('sine', 62, t + dt, t + dt + 0.3);
    b.frequency.exponentialRampToValueAtTime(38, T(t + dt + 0.16));
    const g = gain(0);
    perc(g.gain, t + dt, vol * v, 0.008, 0.2);
    b.connect(g).connect(dest);
    noise(t + dt, 0.06, vol * v * 0.3, dest, { f: 120, q: 0.5, type: 'lowpass' });
  }
}
