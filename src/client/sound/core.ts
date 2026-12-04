// 音频图：主音量 → 压缩 → 限幅 → 输出；音乐 / 音效 / 短乐句 / 环境音各走一条总线，
// 共用一个按区域换空间的混响（程序生成的冲激响应，两台卷积器交叉淡入淡出）；短乐句响起时音乐让开（ducking）。
import { bindVoices } from './voices';
import type { SpaceKind } from './tracks';
import type { AudioPrefs } from './types';

export interface Bus {
  c: AudioContext;
  master: GainNode;
  /** 音乐总线（音量 = 音乐音量；开关时淡入淡出） */
  music: GainNode;
  /** 让位：短乐句时把音乐压低 */
  duck: GainNode;
  sfx: GainNode;
  /** 短乐句：跟音效音量走，单独一条好控制混响 */
  sting: GainNode;
  amb: GainNode;
  /** 送往混响的量（各总线各一个） */
  musicSend: GainNode;
  sfxSend: GainNode;
  ambSend: GainNode;
}

export let bus: Bus | null = null;
let prefsOf: () => AudioPrefs = () => { throw new Error('音频没有初始化'); };
export const prefs = () => prefsOf();

const MUSIC_MAX = 0.7;
export const musicLevel = () => (prefs().music ? MUSIC_MAX * prefs().musicVol : 0);
export const sfxLevel = () => (prefs().sfx ? prefs().sfxVol : 0);
const AMB_MAX = 0.5;
export const ambLevel = () => (prefs().ambient ? AMB_MAX * prefs().ambientVol : 0);
export const masterLevel = () => 0.9 * prefs().masterVol;

// ---- 混响空间 ----
interface SpaceDef { len: number; send: number; dark: number; early: number[] }
const SPACES: Record<SpaceKind, SpaceDef> = {
  hall: { len: 3.2, send: 0.42, dark: 0.35, early: [0.021, 0.037, 0.055, 0.078] },
  cave: { len: 4.4, send: 0.5, dark: 0.55, early: [0.045, 0.09, 0.14, 0.21, 0.33] },
  room: { len: 1.3, send: 0.28, dark: 0.3, early: [0.009, 0.017, 0.026] },
  open: { len: 0.9, send: 0.16, dark: 0.2, early: [0.06] },
  forest: { len: 2, send: 0.3, dark: 0.15, early: [0.03, 0.07, 0.11] },
  void: { len: 6, send: 0.55, dark: 0.7, early: [0.12, 0.31] },
};
const irCache = new Map<string, AudioBuffer>();

/** 程序生成的冲激响应：几下早期反射 + 指数衰减的噪声尾巴，高频衰减得比低频快（dark 越大越闷） */
export function makeIR(c: BaseAudioContext, kind: SpaceKind): AudioBuffer {
  const key = `${kind}|${c.sampleRate}`;
  const hit = irCache.get(key);
  if (hit) return hit;
  const d = SPACES[kind];
  const sr = c.sampleRate;
  const len = Math.floor(sr * d.len);
  const ir = c.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const x = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const tt = i / sr;
      const env = Math.exp((-6.9 * tt) / d.len);
      // 低通系数随时间变小：越往后越闷
      const a = Math.max(0.04, 1 - d.dark * (0.3 + (tt / d.len) * 1.6));
      lp += a * (Math.random() * 2 - 1 - lp);
      x[i] = lp * env;
    }
    // 早期反射：左右声道略错开
    for (const [k, e] of d.early.entries()) {
      const at = Math.floor((e + (ch ? 0.004 * (k + 1) : 0)) * sr);
      if (at < len) x[at] += (ch ? -1 : 1) * 0.7 * (1 - k / (d.early.length + 1));
    }
    // 渐入：最开头 5 毫秒抹平，避免“咔”
    for (let i = 0; i < Math.min(len, sr * 0.005); i++) x[i] *= i / (sr * 0.005);
  }
  // 能量归一
  let e = 0;
  for (let ch = 0; ch < 2; ch++) for (const v of ir.getChannelData(ch)) e += v * v;
  const k = 1 / Math.sqrt(Math.max(1e-9, e / 2)) * 0.9;
  for (let ch = 0; ch < 2; ch++) {
    const x = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) x[i] *= k;
  }
  irCache.set(key, ir);
  return ir;
}

let revs: { conv: ConvolverNode; wet: GainNode }[] = [];
let revActive = 0;
let curSpace: SpaceKind | null = null;

/** 换混响空间：在空闲的那台卷积器里装上新空间，交叉淡入淡出 */
export function setSpace(kind: SpaceKind) {
  if (!bus || kind === curSpace) return;
  const { c } = bus;
  const now = c.currentTime;
  const first = curSpace === null;
  curSpace = kind;
  const nextI = first ? revActive : 1 - revActive;
  const nx = revs[nextI];
  // 卷积器的 buffer 只能设一次：每次换空间换一台新的卷积器
  const conv = c.createConvolver();
  conv.buffer = makeIR(c, kind);
  try { nx.conv.disconnect(); } catch { /* 已断开 */ }
  bus.musicSend.disconnect();
  bus.sfxSend.disconnect();
  bus.ambSend.disconnect();
  nx.conv = conv;
  conv.connect(nx.wet);
  for (const r of revs) {
    bus.musicSend.connect(r.conv);
    bus.sfxSend.connect(r.conv);
    bus.ambSend.connect(r.conv);
  }
  const d = SPACES[kind];
  nx.wet.gain.cancelScheduledValues(now);
  nx.wet.gain.setValueAtTime(first ? d.send : nx.wet.gain.value, now);
  if (!first) nx.wet.gain.linearRampToValueAtTime(d.send, now + 1.8);
  if (!first) {
    const old = revs[revActive];
    old.wet.gain.cancelScheduledValues(now);
    old.wet.gain.setValueAtTime(old.wet.gain.value, now);
    old.wet.gain.linearRampToValueAtTime(0, now + 1.8);
  }
  revActive = nextI;
}

/** 音乐让位：压到 amount，保持 hold 秒后慢慢回来 */
export function duck(amount: number, hold: number) {
  if (!bus) return;
  const g = bus.duck.gain;
  const now = bus.c.currentTime;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  g.setTargetAtTime(amount, now, 0.06);
  g.setTargetAtTime(1, now + hold, 0.6);
}

export function initCore(c: AudioContext, getPrefs: () => AudioPrefs): Bus {
  prefsOf = getPrefs;
  bindVoices(c);
  const master = c.createGain();
  master.gain.value = masterLevel();
  // 轻压缩把整体捏紧一点，再一级快速限幅防爆音
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 10;
  comp.ratio.value = 3;
  comp.attack.value = 0.01;
  comp.release.value = 0.25;
  const lim = c.createDynamicsCompressor();
  lim.threshold.value = -2;
  lim.knee.value = 0;
  lim.ratio.value = 20;
  lim.attack.value = 0.002;
  lim.release.value = 0.1;
  master.connect(comp).connect(lim).connect(c.destination);

  const g = (v: number, to: AudioNode) => {
    const n = c.createGain();
    n.gain.value = v;
    n.connect(to);
    return n;
  };
  const duckN = g(1, master);
  const music = g(0, duckN);
  const sfx = g(sfxLevel(), master);
  const sting = g(sfxLevel(), master);
  const amb = g(ambLevel(), master);
  const musicSend = c.createGain();
  const sfxSend = c.createGain();
  sfxSend.gain.value = 0.35;
  const ambSend = c.createGain();
  ambSend.gain.value = 0.25;
  // 音乐的混响跟着让位一起压低：从 music 之后取
  music.connect(musicSend);
  sfx.connect(sfxSend);
  sting.connect(sfxSend);
  amb.connect(ambSend);
  revs = [0, 1].map(() => {
    const conv = c.createConvolver();
    const wet = c.createGain();
    wet.gain.value = 0;
    conv.connect(wet);
    wet.connect(master);
    return { conv, wet };
  });
  revActive = 0;
  curSpace = null;
  bus = { c, master, music, duck: duckN, sfx, sting, amb, musicSend, sfxSend, ambSend };
  setSpace('room');
  return bus;
}

/** 音量设置改了：各总线平滑跟上 */
export function applyLevels() {
  if (!bus) return;
  const now = bus.c.currentTime;
  bus.master.gain.setTargetAtTime(masterLevel(), now, 0.05);
  bus.sfx.gain.setTargetAtTime(sfxLevel(), now, 0.05);
  bus.sting.gain.setTargetAtTime(sfxLevel(), now, 0.05);
  bus.amb.gain.setTargetAtTime(ambLevel(), now, 0.1);
}
