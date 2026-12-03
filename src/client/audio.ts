// 程序合成的背景音乐与音效（Web Audio，无音频文件，离线可用）。
// 曲风：中世纪奇幻。鲁特琴拨弦、竖笛、风笛式持续低音、手鼓、合唱长音。
import { signal } from '@preact/signals';

export type Sfx =
  | 'click' | 'dice' | 'card' | 'turn' | 'step' | 'clash' | 'win' | 'hit' | 'tie' | 'coin' | 'heal' | 'gain'
  | 'spell' | 'toad' | 'death' | 'portal' | 'thunder' | 'victory' | 'defeat'
  | 'impact' | 'growl' | 'roar' | 'howl' | 'fire' | 'bell' | 'whoosh' | 'chime' | 'curse' | 'night' | 'dawn';

/** 曲目：首页 / 外域 / 中域 / 内域 / 王冠争夺 */
export type Track = 'menu' | 'outer' | 'middle' | 'inner' | 'crown' | 'dungeon' | 'city' | 'highland' | 'woodland' | 'deep' | 'night';

const KEY = 'tl.audio';
export interface AudioPrefs {
  music: boolean;
  sfx: boolean;
  musicVol: number;
  sfxVol: number;
  /** 主音量（乘在音乐、音效、环境音上） */
  masterVol: number;
  /** 环境音：风声、虫鸣、水滴、人声……跟着正在行动的角色所在区域换 */
  ambient: boolean;
  ambientVol: number;
  /** 按区域切换背景音乐（关掉时对局里一直放外域的曲子） */
  regional: boolean;
}
export const DEFAULT_AUDIO: AudioPrefs = { music: true, sfx: true, musicVol: 0.55, sfxVol: 0.8, masterVol: 1, ambient: true, ambientVol: 0.5, regional: true };
const DEFAULT_PREFS = DEFAULT_AUDIO;
export const audioPrefs = signal<AudioPrefs>((() => {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { ...DEFAULT_PREFS };
  }
})());

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicBus: GainNode | null = null;
let sfxBus: GainNode | null = null;
let ambBus: GainNode | null = null;
let reverb: ConvolverNode | null = null;
let reverbSend: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let unlocked = false;

const MUSIC_MAX = 0.4;
const musicLevel = () => MUSIC_MAX * audioPrefs.value.musicVol;
const sfxLevel = () => audioPrefs.value.sfxVol;
const AMB_MAX = 0.5;
const ambLevel = () => (audioPrefs.value.ambient ? AMB_MAX * audioPrefs.value.ambientVol : 0);
const masterLevel = () => 0.9 * audioPrefs.value.masterVol;
const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

function ac(): AudioContext | null {
  if (!unlocked || typeof AudioContext === 'undefined') return null;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = masterLevel();
    master.connect(ctx.destination);
    // 石厅混响：衰减的噪声脉冲响应
    reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.6;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    }
    reverb.buffer = ir;
    reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.35;
    reverbSend.connect(reverb).connect(master);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0;
    musicBus.connect(master);
    musicBus.connect(reverbSend);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = sfxLevel();
    sfxBus.connect(master);
    ambBus = ctx.createGain();
    ambBus.gain.value = ambLevel();
    ambBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended' && document.visibilityState === 'visible') ctx.resume().catch(() => {});
  return ctx;
}

export function setAudioPrefs(p: Partial<AudioPrefs>) {
  audioPrefs.value = { ...audioPrefs.value, ...p };
  localStorage.setItem(KEY, JSON.stringify(audioPrefs.value));
  if (p.music !== undefined || p.regional !== undefined) syncMusic();
  if (ctx && sfxBus && p.sfxVol !== undefined) sfxBus.gain.setTargetAtTime(sfxLevel(), ctx.currentTime, 0.05);
  if (ctx && musicBus && p.musicVol !== undefined && current) musicBus.gain.setTargetAtTime(musicLevel(), ctx.currentTime, 0.1);
  if (ctx && master && p.masterVol !== undefined) master.gain.setTargetAtTime(masterLevel(), ctx.currentTime, 0.05);
  if (ctx && ambBus && (p.ambientVol !== undefined || p.ambient !== undefined)) ambBus.gain.setTargetAtTime(ambLevel(), ctx.currentTime, 0.1);
  if (p.ambient !== undefined) syncAmbience();
}

function unlock() {
  if (unlocked) return;
  unlocked = true;
  ac();
  syncMusic();
  syncAmbience();
}
if (typeof window !== 'undefined') for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { once: true, capture: true });
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.visibilityState === 'hidden') ctx.suspend().catch(() => {});
  else ctx.resume().catch(() => {});
});

// ---------------------------------------------------------------------------
// 乐器
// ---------------------------------------------------------------------------

interface ToneOpts {
  type?: OscillatorType;
  vol?: number;
  slide?: number;
  attack?: number;
  release?: number;
  at?: number;
  dest?: AudioNode;
  filter?: number;
  vibrato?: number;
}

function tone(freq: number, dur: number, o: ToneOpts = {}) {
  const c = ctx;
  if (!c) return;
  const t = o.at ?? c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * o.slide), t + dur);
  if (o.vibrato) {
    const lfo = c.createOscillator();
    const lg = c.createGain();
    lfo.frequency.value = 5.2;
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(freq * o.vibrato, t + Math.min(0.4, dur * 0.5));
    lfo.connect(lg).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
  }
  const v = o.vol ?? 0.2;
  const a = o.attack ?? 0.01;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + a);
  g.gain.setValueAtTime(v, t + Math.max(a, dur - (o.release ?? dur * 0.6)));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node: AudioNode = osc;
  if (o.filter) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.filter;
    osc.connect(f);
    node = f;
  }
  node.connect(g).connect(o.dest ?? sfxBus!);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise(dur: number, o: { vol?: number; freq?: number; q?: number; at?: number; type?: BiquadFilterType; dest?: AudioNode; attack?: number } = {}) {
  const c = ctx;
  if (!c || !noiseBuf) return;
  const t = o.at ?? c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = o.type ?? 'bandpass';
  f.frequency.value = o.freq ?? 1200;
  f.Q.value = o.q ?? 1;
  const g = c.createGain();
  const v = o.vol ?? 0.3;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + (o.attack ?? 0.004));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(o.dest ?? sfxBus!);
  src.start(t, Math.random() * 1.5, dur + 0.05);
}

/** 鲁特琴 / 竖琴拨弦：两个略失谐的三角波 + 快速衰减 + 拨片噪声 */
function pluck(m: number, t: number, vol: number, dest: AudioNode, bright = 2600) {
  const f = mtof(m);
  tone(f, 1.1, { type: 'triangle', vol, attack: 0.004, release: 1.05, at: t, dest, filter: bright });
  tone(f * 2.003, 0.5, { type: 'sine', vol: vol * 0.25, attack: 0.003, release: 0.48, at: t, dest });
  noise(0.025, { freq: 3000, q: 2, vol: vol * 0.25, at: t, dest });
}

/** 竖笛：带颤音的正弦 + 气声 */
function flute(m: number, t: number, dur: number, vol: number, dest: AudioNode) {
  tone(mtof(m), dur, { type: 'sine', vol, attack: 0.06, release: dur * 0.4, at: t, dest, vibrato: 0.006 });
  tone(mtof(m) * 2, dur, { type: 'sine', vol: vol * 0.12, attack: 0.08, release: dur * 0.4, at: t, dest });
  noise(Math.min(dur, 0.25), { freq: mtof(m) * 2, q: 4, vol: vol * 0.2, at: t, dest, attack: 0.03 });
}

/** 风笛式持续低音：滤波后的锯齿波五度 */
function drone(m: number, t: number, dur: number, vol: number, dest: AudioNode) {
  for (const k of [0, 7]) tone(mtof(m + k), dur, { type: 'sawtooth', vol: vol * (k ? 0.6 : 1), attack: dur * 0.3, release: dur * 0.3, at: t, dest, filter: 420 });
}

/** 合唱长音：多个失谐锯齿波经过“啊”音的共振峰 */
function choir(chord: number[], t: number, dur: number, vol: number) {
  const c = ctx;
  if (!c || !musicBus) return;
  const form = c.createBiquadFilter();
  form.type = 'bandpass';
  form.frequency.value = 800;
  form.Q.value = 1.2;
  const form2 = c.createBiquadFilter();
  form2.type = 'bandpass';
  form2.frequency.value = 1150;
  form2.Q.value = 2;
  const out = c.createGain();
  out.gain.value = 1;
  form.connect(out);
  form2.connect(out);
  out.connect(musicBus);
  for (const m of chord) for (const det of [-9, 0, 9]) {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = mtof(m);
    osc.detune.value = det;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.4);
    g.gain.setValueAtTime(vol, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
    osc.connect(g);
    g.connect(form);
    g.connect(form2);
    osc.start(t);
    osc.stop(t + dur + 0.7);
  }
}

/** 手鼓：音高下滑的正弦 + 皮面噪声 */
function frameDrum(t: number, vol: number, dest: AudioNode, low = true) {
  tone(low ? 90 : 160, 0.3, { type: 'sine', vol, slide: 0.6, attack: 0.002, at: t, dest });
  noise(0.08, { freq: low ? 400 : 1200, q: 0.8, vol: vol * 0.5, at: t, dest });
}

// ---------------------------------------------------------------------------
// 音效
// ---------------------------------------------------------------------------

const lastPlayed: Partial<Record<Sfx, number>> = {};

export function sfx(name: Sfx) {
  if (!audioPrefs.value.sfx) return;
  const c = ac();
  if (!c) return;
  const now = c.currentTime;
  if ((lastPlayed[name] ?? -1) > now - 0.08) return;
  lastPlayed[name] = now;
  switch (name) {
    case 'click':
      tone(800, 0.05, { type: 'triangle', vol: 0.05 });
      break;
    case 'dice':
      // 骰子在木桌上滚动
      for (let i = 0; i < 7; i++) noise(0.04, { freq: 1400 + Math.random() * 1400, vol: 0.22, q: 4, at: now + i * 0.06 + Math.random() * 0.02 });
      noise(0.07, { freq: 700, q: 2, vol: 0.18, at: now + 0.45 });
      break;
    case 'card':
      noise(0.12, { freq: 3800, q: 0.6, vol: 0.16 });
      noise(0.08, { freq: 6000, q: 1.5, vol: 0.07, at: now + 0.06 });
      break;
    case 'turn':
      // 号角短鸣
      tone(392, 0.16, { type: 'sawtooth', vol: 0.05, filter: 1600 });
      tone(587, 0.36, { type: 'sawtooth', vol: 0.055, filter: 1800, at: now + 0.13 });
      break;
    case 'step':
      for (let i = 0; i < 3; i++) noise(0.06, { freq: 500, q: 1.5, vol: 0.12, at: now + i * 0.13 });
      break;
    case 'clash':
      // 刀剑相击
      noise(0.25, { freq: 5200, q: 6, vol: 0.18 });
      tone(2400, 0.4, { type: 'square', vol: 0.025, slide: 0.98, filter: 6000 });
      tone(3170, 0.3, { type: 'sine', vol: 0.04, slide: 0.99 });
      break;
    case 'win':
      [523, 659, 784].forEach((f, i) => tone(f, 0.3, { type: 'sawtooth', vol: 0.05, filter: 2200, at: now + i * 0.1 }));
      break;
    case 'hit':
      noise(0.18, { freq: 180, vol: 0.4, type: 'lowpass' });
      tone(130, 0.3, { type: 'sine', vol: 0.18, slide: 0.5 });
      break;
    case 'tie':
      noise(0.15, { freq: 2600, q: 5, vol: 0.12 });
      tone(330, 0.25, { type: 'triangle', vol: 0.06 });
      break;
    case 'coin':
      tone(1568, 0.09, { type: 'square', vol: 0.03, filter: 5000 });
      tone(2093, 0.25, { type: 'square', vol: 0.03, filter: 5000, at: now + 0.07 });
      break;
    case 'heal':
      [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.5, { type: 'sine', vol: 0.04, at: now + i * 0.06 }));
      break;
    case 'gain':
      tone(660, 0.12, { type: 'triangle', vol: 0.06 });
      tone(990, 0.3, { type: 'triangle', vol: 0.06, at: now + 0.09 });
      break;
    case 'spell':
      // 法术闪光：上行琶音 + 高频沙沙声
      [72, 76, 79, 84, 88].forEach((m, i) => tone(mtof(m), 0.6, { type: 'sine', vol: 0.035, at: now + i * 0.05 }));
      noise(0.8, { freq: 7000, q: 1, vol: 0.05, attack: 0.2 });
      break;
    case 'toad':
      for (let i = 0; i < 2; i++) {
        tone(160, 0.14, { type: 'square', vol: 0.06, slide: 0.55, filter: 900, at: now + i * 0.22 });
        noise(0.1, { freq: 500, q: 3, vol: 0.06, at: now + i * 0.22 });
      }
      break;
    case 'death':
      // 丧钟
      for (const [f, v] of [[110, 0.14], [220, 0.06], [277, 0.03], [440, 0.02]] as const) tone(f, 2.6, { type: 'sine', vol: v, attack: 0.005, release: 2.5 });
      break;
    case 'portal':
      noise(1.2, { freq: 400, q: 0.7, vol: 0.18, type: 'bandpass', attack: 0.3 });
      tone(110, 1.2, { type: 'sawtooth', vol: 0.05, slide: 4, filter: 900 });
      break;
    case 'thunder':
      noise(0.08, { freq: 3000, vol: 0.3, type: 'highpass' });
      noise(2.2, { freq: 160, q: 0.4, vol: 0.5, type: 'lowpass', at: now + 0.05, attack: 0.05 });
      tone(55, 2, { type: 'sawtooth', vol: 0.06, filter: 200, at: now + 0.05 });
      break;
    case 'victory':
      [523, 659, 784].forEach((f, i) => tone(f, 0.35, { type: 'sawtooth', vol: 0.06, filter: 2400, at: now + i * 0.16 }));
      [523, 659, 784, 1046].forEach((f) => tone(f, 1.6, { type: 'sawtooth', vol: 0.045, filter: 2600, at: now + 0.5 }));
      frameDrum(now + 0.5, 0.3, sfxBus!);
      break;
    case 'impact':
      // 战斗冲撞：闷响 + 金属碰撞
      noise(0.3, { freq: 140, vol: 0.5, type: 'lowpass' });
      tone(70, 0.4, { type: 'sine', vol: 0.25, slide: 0.4 });
      noise(0.2, { freq: 4200, q: 4, vol: 0.14, at: now + 0.02 });
      break;
    case 'growl':
      // 怪物低吼：带颤动的低频锯齿波
      tone(85, 0.9, { type: 'sawtooth', vol: 0.09, filter: 380, vibrato: 0.08, attack: 0.08, slide: 0.8 });
      noise(0.8, { freq: 260, q: 1.2, vol: 0.12, attack: 0.1 });
      break;
    case 'roar':
      // 巨龙咆哮：下滑的嘶吼 + 呼啸
      tone(220, 1.6, { type: 'sawtooth', vol: 0.1, filter: 900, slide: 0.35, vibrato: 0.05, attack: 0.05 });
      tone(110, 1.6, { type: 'square', vol: 0.05, filter: 500, slide: 0.4, attack: 0.05 });
      noise(1.6, { freq: 700, q: 0.5, vol: 0.22, attack: 0.08 });
      break;
    case 'howl':
      // 狼嚎：上滑后长长下落
      tone(380, 0.5, { type: 'sine', vol: 0.06, slide: 1.6, attack: 0.15 });
      tone(600, 1.6, { type: 'sine', vol: 0.06, slide: 0.55, vibrato: 0.012, attack: 0.05, at: now + 0.45 });
      break;
    case 'fire':
      // 火焰噼啪
      noise(1.1, { freq: 900, q: 0.6, vol: 0.12, attack: 0.2 });
      for (let i = 0; i < 8; i++) noise(0.02, { freq: 2500 + Math.random() * 3000, q: 6, vol: 0.18, at: now + Math.random() * 1 });
      break;
    case 'bell':
      // 预兆钟声
      for (const [f, v] of [[196, 0.1], [392, 0.05], [494, 0.03], [784, 0.015]] as const) tone(f, 2.2, { type: 'sine', vol: v, attack: 0.003, release: 2.1 });
      break;
    case 'whoosh':
      noise(0.45, { freq: 1200, q: 0.8, vol: 0.16, attack: 0.15, type: 'bandpass' });
      break;
    case 'chime':
      [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.7, { type: 'sine', vol: 0.035, at: now + i * 0.08, release: 0.6 }));
      break;
    case 'curse':
      // 不协和的下行音
      tone(311, 0.9, { type: 'triangle', vol: 0.07, slide: 0.7 });
      tone(330, 0.9, { type: 'triangle', vol: 0.06, slide: 0.7 });
      noise(0.6, { freq: 300, q: 2, vol: 0.06, attack: 0.1 });
      break;
    case 'night':
      // 夜幕：猫头鹰两声
      for (const at of [0, 0.55]) tone(440, 0.35, { type: 'sine', vol: 0.07, slide: 0.85, attack: 0.04, at: now + at });
      tone(110, 2.4, { type: 'sine', vol: 0.05, attack: 0.6, release: 1.6 });
      break;
    case 'dawn':
      // 天亮：明亮的上行号音
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, { type: 'triangle', vol: 0.05, at: now + i * 0.12 }));
      break;
    case 'defeat':
      [440, 415, 392, 330].forEach((f, i) => tone(f, 0.55, { type: 'triangle', vol: 0.08, at: now + i * 0.38 }));
      tone(110, 1.8, { type: 'sawtooth', vol: 0.06, filter: 400, at: now + 1.1 });
      break;
  }
}

/** 翻书页的沙沙声：掀起时纸边的一声轻擦，翻过去时一阵气流，落下时轻轻一拍。dur：这一页翻多久（毫秒），受音效开关控制 */
let lastPage = -1;
export function pageTurnSound(dur: number) {
  if (!audioPrefs.value.sfx) return;
  const c = ac();
  if (!c || !noiseBuf) return;
  const now = c.currentTime;
  if (lastPage > now - 0.06) return;
  lastPage = now;
  const d = Math.max(0.18, Math.min(1.2, dur / 1000));
  noise(0.05, { freq: 5200, q: 1.4, vol: 0.05, attack: 0.006 });
  noise(0.035, { freq: 3400, q: 2.5, vol: 0.035, at: now + 0.03 });
  noise(d * 0.55, { freq: 2200, q: 0.55, vol: 0.06, attack: d * 0.25, at: now + d * 0.12 });
  noise(d * 0.3, { freq: 6500, q: 0.9, vol: 0.025, attack: d * 0.12, at: now + d * 0.2 });
  noise(0.07, { freq: 900, q: 0.9, vol: 0.05, type: 'lowpass', at: now + d * 0.82 });
}

// ---------------------------------------------------------------------------
// 背景音乐：lookahead 调度，按八分音符步进
// ---------------------------------------------------------------------------

interface TrackDef {
  bpm: number;
  /** 每小节一个和弦（MIDI，根音在前） */
  chords: number[][];
  step(i: number, t: number, dur: number, chord: number[]): void;
}

/** 按和弦与小节生成旋律音：从调式音阶里挑和弦音附近的音 */
function scaleNote(scale: number[], root: number, deg: number) {
  const n = scale.length;
  const o = Math.floor(deg / n);
  return root + scale[((deg % n) + n) % n] + 12 * o;
}

const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const MIXO = [0, 2, 4, 5, 7, 9, 10];
const AEOLIAN = [0, 2, 3, 5, 7, 8, 10];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];

// 每首曲子 8 小节的旋律骨架（音阶级数，-99 = 休止），两小节一句
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const MELODIES: Record<Track, number[][]> = {
  deep: [[0, -99, -99, -99, -99, -99, -99, -99], [1, -99, -99, -99, -99, -99, -99, -99], [-99, -99, 3, -99, -99, -99, -99, -99], [2, -99, -99, -99, -99, -99, -99, -99],
    [5, -99, -99, -99, 4, -99, -99, -99], [3, -99, -99, -99, -99, -99, -99, -99], [1, -99, -99, -99, 0, -99, -99, -99], [-1, -99, -99, -99, -99, -99, -99, -99]],
  night: [[4, -99, -99, 3, 2, -99, -99, -99], [0, -99, -99, -99, -99, -99, -99, -99], [2, -99, 3, -99, 4, -99, -99, -99], [2, -99, -99, -99, -99, -99, -99, -99],
    [5, -99, -99, 4, 3, -99, -99, -99], [2, -99, -99, -99, 0, -99, -99, -99], [1, -99, 2, -99, 0, -99, -99, -99], [-1, -99, -99, -99, -99, -99, -99, -99]],
  dungeon: [[0, -99, -99, -99, -99, -99, 1, -99], [0, -99, -99, -99, -99, -99, -99, -99], [-1, -99, -99, -99, 0, -99, -99, -99], [-3, -99, -99, -99, -99, -99, -99, -99],
    [3, -99, -99, 1, 0, -99, -99, -99], [1, -99, -99, -99, -99, -99, -99, -99], [0, -99, 1, -99, 3, -99, 1, -99], [0, -99, -99, -99, -99, -99, -99, -99]],
  city: [[4, 4, 5, 4, 2, -99, 0, -99], [1, 2, 4, -99, 2, -99, -99, -99], [4, 5, 7, 7, 5, 4, 5, -99], [4, -99, 2, -99, -99, -99, -99, -99],
    [7, 7, 8, 7, 5, 4, 2, -99], [4, 5, 4, 2, 1, -99, -99, -99], [0, 1, 2, 4, 5, 4, 2, 1], [0, -99, -99, -99, -99, -99, -99, -99]],
  highland: [[0, -99, 2, 4, 5, -99, 4, 2], [4, -99, -99, -99, 2, -99, 0, -99], [5, -99, 7, -99, 8, 7, 5, 4], [5, -99, -99, -99, -99, -99, -99, -99],
    [7, -99, 8, 7, 5, -99, 4, 5], [7, -99, -99, -99, 5, -99, 4, -99], [2, -99, 4, 5, 4, -99, 2, 1], [0, -99, -99, -99, -99, -99, -99, -99]],
  woodland: [[2, -99, 4, -99, 6, -99, 7, -99], [6, -99, -99, -99, 4, -99, -99, -99], [2, -99, 4, -99, 7, -99, 9, -99], [7, -99, -99, -99, -99, -99, -99, -99],
    [9, -99, 7, -99, 6, -99, 4, -99], [6, -99, -99, -99, 2, -99, -99, -99], [4, -99, 6, -99, 4, -99, 2, -99], [0, -99, -99, -99, -99, -99, -99, -99]],
  menu: [[4, -99, 3, 2, 3, -99, 4, 5], [4, -99, -99, -99, 2, -99, 0, -99], [2, -99, 3, 4, 5, -99, 4, 3], [2, -99, -99, -99, -99, -99, -99, -99],
    [7, -99, 6, 5, 4, -99, 5, 6], [7, -99, -99, -99, 5, -99, 4, -99], [3, -99, 2, 1, 2, -99, 4, 3], [0, -99, -99, -99, -99, -99, -99, -99]],
  outer: [[0, 2, 4, 2, 5, 4, 2, -99], [1, 2, 3, -99, 4, -99, 2, -99], [4, 5, 7, 5, 4, 2, 4, -99], [2, -99, 1, -99, 0, -99, -99, -99],
    [4, 4, 5, 7, 8, 7, 5, -99], [4, -99, 5, 4, 2, -99, 1, -99], [0, 2, 4, 5, 4, 2, 1, -99], [0, -99, -99, -99, -99, -99, -99, -99]],
  middle: [[4, -99, -99, 3, 4, -99, 1, -99], [0, -99, -99, -99, -99, -99, -99, -99], [4, -99, 5, -99, 6, -99, 4, -99], [3, -99, -99, -99, -99, -99, -99, -99],
    [7, -99, -99, 6, 5, -99, 4, -99], [3, -99, 1, -99, 0, -99, -99, -99], [1, -99, 3, -99, 4, -99, 1, -99], [0, -99, -99, -99, -99, -99, -99, -99]],
  inner: [[0, -99, -99, -99, 1, -99, -99, -99], [0, -99, -99, -99, -99, -99, -99, -99], [3, -99, -99, -99, 1, -99, -99, -99], [0, -99, -99, -99, -1, -99, -99, -99],
    [4, -99, -99, -99, 3, -99, 1, -99], [0, -99, -99, -99, -99, -99, -99, -99], [1, -99, -99, -99, 3, -99, 1, -99], [0, -99, -99, -99, -99, -99, -99, -99]],
  crown: [[0, -99, 3, -99, 4, 3, 1, -99], [0, -99, -99, -99, -1, -99, 0, -99], [4, -99, 5, -99, 7, 5, 4, -99], [3, -99, -99, -99, 1, -99, -99, -99],
    [7, -99, 8, 7, 5, -99, 4, -99], [3, -99, 4, 3, 1, -99, 0, -99], [-1, -99, 0, -99, 1, -99, 3, -99], [0, -99, -99, -99, -99, -99, -99, -99]],
};

const TRACKS: Record<Track, TrackDef> = {
  // 深渊国度：全音阶般的悬浮感，极低的持续音 + 远处的钟，几乎没有节拍
  deep: {
    bpm: 50,
    chords: [[40, 46, 50], [42, 46, 52], [40, 44, 50], [38, 44, 48], [40, 46, 50], [42, 48, 52], [36, 42, 46], [40, 46, 50]],
    step(i, t, dur, chord) {
      const bar = Math.floor(i / 8) % 8;
      const s = i % 8;
      const dest = musicBus!;
      if (s === 0) {
        drone(28, t, dur * 8, 0.05, dest);
        tone(mtof(chord[1]), dur * 8, { type: 'sine', vol: 0.03, attack: 1.5, release: dur * 4, at: t, dest, vibrato: 0.01 });
      }
      if (s === 2 && bar % 2 === 0) tone(mtof(chord[2] + 24), 2.5, { type: 'sine', vol: 0.025, attack: 0.003, release: 2.4, at: t, dest });
      if (s === 5) noise(0.9, { freq: 160, q: 0.6, vol: 0.03, at: t, dest, attack: 0.4 });
      const n = MELODIES.deep[bar][s];
      if (n !== -99) flute(scaleNote([0, 2, 4, 6, 8, 10], 52, n), t, dur * 4, 0.03, dest);
    },
  },
  // 夜晚（血月）：A 自然小调的摇篮曲，竖笛 + 稀疏的拨弦
  night: {
    bpm: 64,
    chords: [[45, 48, 52], [41, 45, 48], [43, 47, 50], [40, 44, 47], [45, 48, 52], [38, 41, 45], [40, 44, 47], [45, 48, 52]],
    step(i, t, dur, chord) {
      const bar = Math.floor(i / 8) % 8;
      const s = i % 8;
      const dest = musicBus!;
      if (s === 0) tone(mtof(chord[0] - 12), dur * 8, { type: 'triangle', vol: 0.06, attack: 0.6, release: dur * 3, at: t, dest });
      if (s === 0 || s === 3 || s === 6) pluck(chord[(s / 3) % 3] + 12, t, 0.04, dest, 1400);
      const n = MELODIES.night[bar][s];
      if (n !== -99) flute(scaleNote(AEOLIAN, 69, n), t, dur * 2.5, 0.04, dest);
    },
  },
  // 地下城：A 弗里几亚，空洞的低音与滴水声，很慢
  dungeon: {
    bpm: 60,
    chords: [[45, 48, 52], [46, 50, 53], [45, 48, 52], [43, 46, 50], [45, 48, 52], [46, 50, 53], [41, 45, 48], [45, 48, 52]],
    step(i, t, dur, chord) {
      const bar = Math.floor(i / 8) % 8;
      const s = i % 8;
      const dest = musicBus!;
      if (s === 0) {
        drone(33, t, dur * 8, 0.05, dest);
        tone(mtof(chord[0] - 12), dur * 8, { type: 'triangle', vol: 0.08, attack: 0.8, release: dur * 3, at: t, dest });
      }
      // 滴水：高音短拨弦，节奏不规则
      if ((s === 3 && bar % 2) || (s === 6 && bar % 3 === 0) || (s === 1 && bar === 5)) pluck(chord[2] + 36, t, 0.03, dest, 5000);
      if (s === 4) noise(0.5, { freq: 220, q: 0.5, vol: 0.025, at: t, dest, attack: 0.2 });
      const n = MELODIES.dungeon[bar][s];
      if (n !== -99) flute(scaleNote(PHRYGIAN, 57, n), t, dur * 3, 0.035, dest);
    },
  },
  // 城市：F 大调（混合利底亚），热闹的集市，鲁特琴与手鼓
  city: {
    bpm: 124,
    chords: [[41, 45, 48], [46, 50, 53], [41, 45, 48], [48, 52, 55], [41, 45, 48], [39, 43, 46], [46, 50, 53], [48, 52, 55]],
    step(i, t, dur, chord) {
      const bar = Math.floor(i / 8) % 8;
      const s = i % 8;
      const dest = musicBus!;
      if (s % 2 === 0) pluck(chord[0] + 12, t, 0.06, dest, 1800);
      else pluck(chord[(s >> 1) % 3] + 24, t, 0.04, dest);
      if (s === 0 || s === 4) frameDrum(t, 0.1, dest, true);
      if (s === 2 || s === 6) frameDrum(t, 0.06, dest, false);
      if (s === 7) noise(0.05, { freq: 4000, q: 1, vol: 0.03, at: t, dest });
      const n = MELODIES.city[bar][s];
      if (n !== -99) flute(scaleNote(MIXO, 65, n) + 12, t, dur * 0.9, 0.04, dest);
    },
  },
  // 高地：D 混合利底亚，风笛般的五度持续音与快步舞曲
  highland: {
    bpm: 104,
    chords: [[38, 42, 45], [36, 40, 43], [38, 42, 45], [43, 47, 50], [38, 42, 45], [36, 40, 43], [43, 47, 50], [38, 42, 45]],
    step(i, t, dur, chord) {
      const bar = Math.floor(i / 8) % 8;
      const s = i % 8;
      const dest = musicBus!;
      if (s === 0) {
        // 风笛的两根低音管：根音与五度
        tone(mtof(38), dur * 8, { type: 'sawtooth', vol: 0.025, attack: 0.3, release: 0.4, at: t, dest, filter: 700 });
        tone(mtof(45), dur * 8, { type: 'sawtooth', vol: 0.018, attack: 0.3, release: 0.4, at: t, dest, filter: 700 });
      }
      if (s === 0 || s === 3 || s === 6) frameDrum(t, s === 0 ? 0.12 : 0.07, dest, s === 0);
      const n = MELODIES.highland[bar][s];
      if (n !== -99) tone(mtof(scaleNote(MIXO, 62, n) + 12), dur * 1.1, { type: 'sawtooth', vol: 0.03, attack: 0.01, at: t, dest, filter: 2400, vibrato: 0.003 });
    },
  },
  // 林地：E 利底亚，精灵般的竖琴、合唱与长笛
  woodland: {
    bpm: 88,
    chords: [[40, 44, 47], [42, 46, 49], [40, 44, 47], [45, 49, 52], [40, 44, 47], [42, 46, 49], [47, 51, 54], [40, 44, 47]],
    step(i, t, dur, chord) {
      const bar = Math.floor(i / 8) % 8;
      const s = i % 8;
      const dest = musicBus!;
      if (s === 0) choir(chord.map((m) => m + 12), t, dur * 8, 0.007);
      const up = [0, 1, 2, 3, 4, 3, 2, 1][s];
      pluck([chord[0], chord[1], chord[2], chord[0] + 12, chord[1] + 12][up] + 24, t, 0.035, dest, 4200);
      const n = MELODIES.woodland[bar][s];
      if (n !== -99) flute(scaleNote(LYDIAN, 64, n) + 12, t, dur * 2.2, 0.04, dest);
    },
  },
  // 首页：D 多利亚，像旅店里的鲁特琴叙事曲
  menu: {
    bpm: 76,
    chords: [[50, 53, 57], [48, 52, 55], [50, 53, 57], [45, 48, 52], [46, 50, 53], [48, 52, 55], [43, 46, 50], [45, 49, 52]],
    step(i, t, dur, chord) {
      const bar = Math.floor(i / 8) % 8;
      const s = i % 8;
      const dest = musicBus!;
      if (s === 0) drone(38, t, dur * 8, 0.035, dest);
      // 鲁特琴分解和弦
      const arp = [0, 1, 2, 1, 0, 2, 1, 2][s];
      pluck(chord[arp] + 12, t, s % 2 ? 0.05 : 0.07, dest);
      if (s === 0 || s === 4) pluck(chord[0], t, 0.08, dest, 1200);
      const n = MELODIES.menu[bar][s];
      if (n !== -99) flute(scaleNote(DORIAN, 62, n) + 12, t, dur * 1.8, 0.05, dest);
    },
  },
  // 外域：G 混合利底亚，田园风 6/8 舞曲（八分音符分组 3+3+2）
  outer: {
    bpm: 112,
    chords: [[43, 47, 50], [41, 45, 48], [43, 47, 50], [38, 42, 45], [43, 47, 50], [36, 40, 43], [41, 45, 48], [43, 47, 50]],
    step(i, t, dur, chord) {
      const bar = Math.floor(i / 8) % 8;
      const s = i % 8;
      const dest = musicBus!;
      if (s === 0) drone(31, t, dur * 8, 0.03, dest);
      if (s === 0 || s === 3 || s === 6) {
        pluck(chord[0] + 12, t, 0.07, dest, 1600);
        frameDrum(t, s === 0 ? 0.12 : 0.07, dest, s === 0);
      } else pluck(chord[(s % 3)] + 24, t, 0.035, dest);
      const n = MELODIES.outer[bar][s];
      if (n !== -99) flute(scaleNote(MIXO, 67, n), t, dur * 1.1, 0.045, dest);
    },
  },
  // 中域：E 小调（多利亚），神秘的竖琴与低音长笛，节奏放慢
  middle: {
    bpm: 84,
    chords: [[40, 43, 47], [38, 42, 45], [36, 40, 43], [38, 42, 45], [40, 43, 47], [45, 48, 52], [43, 47, 50], [47, 51, 54]],
    step(i, t, dur, chord) {
      const bar = Math.floor(i / 8) % 8;
      const s = i % 8;
      const dest = musicBus!;
      if (s === 0) {
        drone(28, t, dur * 8, 0.035, dest);
        choir(chord.map((m) => m + 12), t, dur * 8, 0.006);
      }
      // 竖琴：上行再下行
      const up = [0, 1, 2, 3, 4, 3, 2, 1][s];
      const harp = [chord[0], chord[1], chord[2], chord[0] + 12, chord[1] + 12][up] + 12;
      pluck(harp, t, 0.04, dest, 3200);
      if (s === 0) frameDrum(t, 0.08, dest);
      const n = MELODIES.middle[bar][s];
      if (n !== -99) flute(scaleNote(DORIAN, 64, n), t, dur * 3, 0.04, dest);
    },
  },
  // 内域：C 弗里几亚，阴沉的合唱、定音鼓、慢速
  inner: {
    bpm: 66,
    chords: [[36, 39, 43], [37, 41, 44], [36, 39, 43], [34, 37, 41], [36, 39, 43], [37, 41, 44], [39, 43, 46], [36, 39, 43]],
    step(i, t, dur, chord) {
      const bar = Math.floor(i / 8) % 8;
      const s = i % 8;
      const dest = musicBus!;
      if (s === 0) {
        choir(chord.map((m) => m + 12), t, dur * 8, 0.01);
        tone(mtof(chord[0] - 12), dur * 8, { type: 'triangle', vol: 0.12, attack: 0.5, release: dur * 3, at: t, dest });
      }
      if (s === 0) tone(65, 1.4, { type: 'sine', vol: 0.22, slide: 0.8, at: t, dest });
      if (s === 4 && bar % 2) tone(58, 1.2, { type: 'sine', vol: 0.15, slide: 0.8, at: t, dest });
      if (s === 6) noise(0.4, { freq: 300, q: 0.6, vol: 0.03, at: t, dest, attack: 0.1 });
      const n = MELODIES.inner[bar][s];
      if (n !== -99) tone(mtof(scaleNote(PHRYGIAN, 60, n)), dur * 3.6, { type: 'sawtooth', vol: 0.022, attack: 0.2, release: dur * 2, at: t, dest, filter: 900, vibrato: 0.004 });
    },
  },
  // 王冠争夺：A 小调，急促的战鼓与号角
  crown: {
    bpm: 126,
    chords: [[45, 48, 52], [41, 45, 48], [43, 47, 50], [40, 44, 47], [45, 48, 52], [38, 41, 45], [40, 44, 47], [45, 48, 52]],
    step(i, t, dur, chord) {
      const bar = Math.floor(i / 8) % 8;
      const s = i % 8;
      const dest = musicBus!;
      if (s === 0) choir(chord.map((m) => m + 12), t, dur * 8, 0.008);
      if (s % 2 === 0) tone(mtof(chord[0] - 12), dur * 1.6, { type: 'sawtooth', vol: 0.05, filter: 500, at: t, dest });
      // 战鼓：咚 咚 哒咚
      if (s === 0 || s === 3 || s === 4 || s === 6) frameDrum(t, s === 0 ? 0.16 : 0.1, dest, s !== 6);
      if (s === 7) noise(0.06, { freq: 1800, q: 1, vol: 0.05, at: t, dest });
      const n = MELODIES.crown[bar][s];
      if (n !== -99) tone(mtof(scaleNote(AEOLIAN, 69, n)), dur * 1.6, { type: 'sawtooth', vol: 0.035, attack: 0.02, at: t, dest, filter: 2000 });
    },
  },
};

let want: Track | null = null;
let current: Track | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
let nextTime = 0;
let stepIdx = 0;

/** 设置当前应该播放的曲目（null 表示静音），换曲时淡入淡出 */
export function setMusicTrack(t: Track | null) {
  want = t;
  syncMusic();
}

function syncMusic() {
  // 不按区域切换：对局里一直放外域的曲子（首页仍是首页的曲子）
  const pick = want && !audioPrefs.value.regional && want !== 'menu' ? 'outer' : want;
  const target = audioPrefs.value.music ? pick : null;
  if (!unlocked) return;
  const c = ac();
  if (!c || !musicBus) return;
  if (target === current && (target === null || timer)) return;
  const now = c.currentTime;
  musicBus.gain.cancelScheduledValues(now);
  musicBus.gain.setValueAtTime(musicBus.gain.value, now);
  musicBus.gain.linearRampToValueAtTime(0, now + 1.2);
  clearInterval(timer);
  timer = undefined;
  current = target;
  if (!target) return;
  setTimeout(() => {
    if (current !== target || !ctx || !musicBus) return;
    nextTime = ctx.currentTime + 0.1;
    stepIdx = 0;
    const g = musicBus.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(0, ctx.currentTime);
    g.linearRampToValueAtTime(musicLevel(), ctx.currentTime + 2.5);
    clearInterval(timer);
    timer = setInterval(tick, 60);
    tick();
  }, 1250);
}

function tick() {
  if (!ctx || !current || ctx.state !== 'running') return;
  const def = TRACKS[current];
  if (nextTime < ctx.currentTime - 0.5) nextTime = ctx.currentTime + 0.05;
  while (nextTime < ctx.currentTime + 0.3) {
    const dur = 60 / def.bpm / 2;
    const chord = def.chords[Math.floor(stepIdx / 8) % def.chords.length];
    def.step(stepIdx, nextTime, dur, chord);
    nextTime += dur;
    stepIdx = (stepIdx + 1) % (8 * def.chords.length);
  }
}

// ---------------------------------------------------------------------------
// 环境音：一层持续的底噪（风、洞穴回响、城里的人声嘈杂）+ 隔一会儿冒出来的点缀（鸟叫、虫鸣、水滴、火星）
// 跟着背景音乐的区域走（Board 调 setMusicTrack 时一起换），走单独的 ambBus
// ---------------------------------------------------------------------------

type AmbDef = { freq: number; q: number; vol: number; type: BiquadFilterType; spark?: (t: number) => void; every?: number };
const AMB: Partial<Record<Track, AmbDef>> = {
  outer: { freq: 520, q: 0.5, vol: 0.35, type: 'lowpass', every: 3.2, spark: (t) => { const f = 2600 + Math.random() * 900; tone(f, 0.09, { type: 'sine', vol: 0.03, slide: 1.25, at: t, dest: ambBus! }); tone(f * 1.1, 0.08, { type: 'sine', vol: 0.025, slide: 0.9, at: t + 0.13, dest: ambBus! }); } },
  middle: { freq: 380, q: 0.6, vol: 0.4, type: 'lowpass', every: 5, spark: (t) => noise(1.6, { freq: 900, q: 0.4, vol: 0.12, at: t, dest: ambBus!, attack: 0.6 }) },
  inner: { freq: 140, q: 0.7, vol: 0.55, type: 'lowpass', every: 2.4, spark: (t) => noise(0.05, { freq: 3200, q: 3, vol: 0.06, at: t, dest: ambBus! }) },
  crown: { freq: 160, q: 0.6, vol: 0.5, type: 'lowpass' },
  dungeon: { freq: 220, q: 1.2, vol: 0.4, type: 'bandpass', every: 2.6, spark: (t) => tone(1400 + Math.random() * 600, 0.18, { type: 'sine', vol: 0.05, slide: 0.55, at: t, dest: ambBus! }) },
  city: { freq: 700, q: 0.8, vol: 0.3, type: 'bandpass', every: 4, spark: (t) => noise(0.6, { freq: 1100, q: 2, vol: 0.06, at: t, dest: ambBus!, attack: 0.15 }) },
  highland: { freq: 900, q: 0.3, vol: 0.4, type: 'lowpass', every: 6, spark: (t) => noise(2.2, { freq: 1600, q: 0.6, vol: 0.1, at: t, dest: ambBus!, attack: 0.9 }) },
  woodland: { freq: 600, q: 0.5, vol: 0.3, type: 'lowpass', every: 2.2, spark: (t) => { for (let i = 0; i < 3; i++) tone(3200 + Math.random() * 500, 0.06, { type: 'sine', vol: 0.02, at: t + i * 0.09, dest: ambBus! }); } },
  deep: { freq: 120, q: 1, vol: 0.5, type: 'lowpass', every: 3.5, spark: (t) => tone(90, 1.4, { type: 'sine', vol: 0.06, slide: 0.7, at: t, dest: ambBus! }) },
  night: { freq: 300, q: 0.5, vol: 0.3, type: 'lowpass', every: 1.4, spark: (t) => { for (let i = 0; i < 4; i++) tone(4200, 0.03, { type: 'sine', vol: 0.025, at: t + i * 0.06, dest: ambBus! }); } },
};

let ambWant: Track | null = null;
type AmbCur = { track: Track; src: AudioBufferSourceNode; lfo: OscillatorNode; g: GainNode; timer?: ReturnType<typeof setInterval> };
let ambCur: AmbCur | null = null;

function syncAmbience() {
  const target = audioPrefs.value.ambient && ambWant && AMB[ambWant] ? ambWant : null;
  if (!unlocked) return;
  const c = ac();
  if (!c || !ambBus || !noiseBuf) return;
  if (ambCur?.track === target) return;
  if (ambCur) {
    const old = ambCur;
    clearInterval(old.timer);
    old.g.gain.setTargetAtTime(0, c.currentTime, 0.5);
    setTimeout(() => { try { old.src.stop(); old.lfo.stop(); } catch { /* 已停 */ } }, 2500);
    ambCur = null;
  }
  if (!target) return;
  const d = AMB[target]!;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = d.type;
  f.frequency.value = d.freq;
  f.Q.value = d.q;
  // 风声起伏：慢速 LFO 推动滤波频率
  const lfo = c.createOscillator();
  const lg = c.createGain();
  lfo.frequency.value = 0.08 + Math.random() * 0.05;
  lg.gain.value = d.freq * 0.35;
  lfo.connect(lg).connect(f.frequency);
  lfo.start();
  const g = c.createGain();
  g.gain.setValueAtTime(0, c.currentTime);
  g.gain.linearRampToValueAtTime(d.vol, c.currentTime + 2);
  src.connect(f).connect(g).connect(ambBus);
  src.start();
  const cur: AmbCur = { track: target, src, lfo, g };
  if (d.spark && d.every) cur.timer = setInterval(() => {
    if (!ctx || ctx.state !== 'running' || ambCur !== cur) return;
    if (Math.random() < 0.6) d.spark!(ctx.currentTime + Math.random() * 0.5);
  }, d.every * 1000);
  ambCur = cur;
}

/** 环境音跟着哪个区域（null = 不放，例如首页） */
export function setAmbience(t: Track | null) {
  ambWant = t === 'menu' ? null : t;
  syncAmbience();
}

let lastPreview = 0;
/**
 * 设置面板里调音量时的示范音：master / sfx 播一个音效，ambient 放一小段风声，music 本身就在放（首页没在放时补一个和弦）。
 * 限频：拖动滑条时最多每 260 毫秒一次
 */
export function previewSound(kind: 'master' | 'music' | 'sfx' | 'ambient') {
  const now = performance.now();
  if (now - lastPreview < 260) return;
  lastPreview = now;
  unlock();
  const c = ac();
  if (!c) return;
  if (kind === 'ambient') {
    if (ambBus && audioPrefs.value.ambient) noise(1.1, { freq: 600, q: 0.5, vol: 0.5, type: 'lowpass', dest: ambBus, attack: 0.3 });
    return;
  }
  if (kind === 'music') {
    if (!current && musicBus && audioPrefs.value.music) {
      musicBus.gain.setTargetAtTime(musicLevel(), c.currentTime, 0.02);
      for (const m of [57, 60, 64]) pluck(m, c.currentTime, 0.08, musicBus);
      musicBus.gain.setTargetAtTime(0, c.currentTime + 1.2, 0.2);
    }
    return;
  }
  sfx(kind === 'master' ? 'chime' : 'coin');
}
