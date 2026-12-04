// 用一个假的 AudioContext 把整套调度跑一遍：所有曲目（含分层）、所有音效和短乐句。
// 无头环境听不到声音，这里验证的是：不抛错、没有 NaN / 无穷大参数、指数包络不到 0、时间不为负、节点数量可控。
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { DEFAULT_AUDIO } from '../src/client/audio';
import type { AudioPrefs, Sfx, Stinger } from '../src/client/sound/types';
import { TRACK_IDS } from '../src/client/sound/tracks';

const problems: string[] = [];
let created = 0;
const bad = (what: string, x: unknown) => problems.push(`${what}: ${String(x)}`);
const checkNum = (what: string, v: number) => { if (!Number.isFinite(v)) bad(what, v); };
const checkT = (what: string, t: number) => { if (!Number.isFinite(t) || t < 0) bad(what, t); };

class Param {
  private v: number;
  constructor(v = 0) { this.v = v; }
  get value() { return this.v; }
  set value(x: number) { checkNum('value', x); this.v = x; }
  setValueAtTime(x: number, t: number) { checkNum('setValueAtTime', x); checkT('setValueAtTime.t', t); this.v = x; return this; }
  linearRampToValueAtTime(x: number, t: number) { checkNum('linearRamp', x); checkT('linearRamp.t', t); this.v = x; return this; }
  exponentialRampToValueAtTime(x: number, t: number) {
    checkNum('expRamp', x); checkT('expRamp.t', t);
    if (x <= 0) bad('expRamp 到 0 或负数', x);
    this.v = x;
    return this;
  }
  setTargetAtTime(x: number, t: number, tc: number) { checkNum('setTarget', x); checkT('setTarget.t', t); checkNum('setTarget.tc', tc); if (tc <= 0) bad('setTarget.tc', tc); return this; }
  cancelScheduledValues(t: number) { checkT('cancel.t', t); return this; }
}
class Node {
  ctx: unknown = null;
  constructor() { created++; }
  connect<T>(n: T): T {
    if (!n) bad('connect', n);
    const o = (n as { ctx?: unknown }).ctx;
    if (o && this.ctx && o !== this.ctx) bad('跨 AudioContext 连接', '');
    return n;
  }
  disconnect() {}
}
class Gain extends Node { gain = new Param(1); }
class Osc extends Node {
  frequency = new Param(440); detune = new Param(0);
  private t = 'sine';
  get type() { return this.t; }
  set type(x: string) { if (!['sine', 'square', 'sawtooth', 'triangle'].includes(x)) bad('osc.type', x); this.t = x; }
  setPeriodicWave(w: unknown) { if (!w) bad('wave', w); }
  start(t = 0) { checkT('osc.start', t); }
  stop(t = 0) { checkT('osc.stop', t); }
}
class Src extends Node {
  buffer: unknown = null; loop = false; playbackRate = new Param(1);
  start(t = 0, off = 0, dur?: number) { checkT('src.start', t); checkT('src.offset', off); if (dur !== undefined) checkT('src.dur', dur); if (!this.buffer) bad('src 没有 buffer', null); }
  stop(t = 0) { checkT('src.stop', t); }
}
class Biquad extends Node { type = 'lowpass'; frequency = new Param(350); Q = new Param(1); gain = new Param(0); }
class Conv extends Node { buffer: unknown = null; }
class Comp extends Node { threshold = new Param(); knee = new Param(); ratio = new Param(); attack = new Param(); release = new Param(); }
class Pan extends Node { pan = new Param(0); }
class Buf {
  private d: Float32Array[];
  constructor(public numberOfChannels: number, public length: number, public sampleRate: number) {
    if (!(length > 0) || !Number.isInteger(length)) bad('buffer.length', length);
    this.d = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  }
  getChannelData(i: number) { return this.d[i]; }
}

const own = <T extends Node>(c: unknown, n: T): T => { n.ctx = c; return n; };
class FakeCtx {
  currentTime = 0;
  sampleRate = 48000;
  state = 'running';
  destination = own(this, new Node());
  createGain() { return own(this, new Gain()); }
  createOscillator() { return own(this, new Osc()); }
  createBufferSource() { return own(this, new Src()); }
  createBiquadFilter() { return own(this, new Biquad()); }
  createConvolver() { return own(this, new Conv()); }
  createDynamicsCompressor() { return own(this, new Comp()); }
  createStereoPanner() { return own(this, new Pan()); }
  createBuffer(ch: number, len: number, sr: number) { return new Buf(ch, len, sr); }
  createPeriodicWave(re: Float32Array, im: Float32Array) { if (re.length !== im.length) bad('wave 长度', re.length); return {}; }
  resume() { return Promise.resolve(); }
  suspend() { return Promise.resolve(); }
}

const prefs: AudioPrefs = { ...DEFAULT_AUDIO };
const ctx = new FakeCtx();
let eng: typeof import('../src/client/sound/engine');
let music: typeof import('../src/client/sound/music');

beforeAll(async () => {
  vi.useFakeTimers();
  eng = await import('../src/client/sound/engine');
  music = await import('../src/client/sound/music');
  eng.init(ctx as unknown as AudioContext, () => prefs);
});
afterAll(() => vi.useRealTimers());

/** 把假时钟往前走 sec 秒，每 50 毫秒调度一次 */
function run(sec: number) {
  const end = ctx.currentTime + sec;
  while (ctx.currentTime < end) {
    ctx.currentTime += 0.05;
    music.tick();
  }
}

describe('声音引擎（假 AudioContext）', () => {
  it.each(TRACK_IDS)('%s：演奏一轮多（含战斗层、紧张层、心跳），参数都合法', (t) => {
    problems.length = 0;
    eng.playTrack(t);
    run(4);
    expect(eng.debugState().track).toBe(t);
    eng.combat(3);
    eng.setMood({ tension: true, low: true });
    run(20);
    eng.setMood({ tension: false, low: false });
    // 一首曲子一轮（引子 + 6 段，每段 8 小节）：慢曲要好几分钟，这里抽一段跑够两段以上
    run(50);
    expect(problems.slice(0, 5)).toEqual([]);
  });

  it('换曲在小节线上交叉淡入淡出，旧乐手放完会被清掉', () => {
    eng.playTrack('outer');
    run(3);
    eng.playTrack('dungeon');
    run(1);
    expect(eng.debugState().track).toBe('dungeon');
    run(10);
    eng.playTrack(null);
    run(8);
    expect(eng.debugState().track).toBe(null);
  });

  it('所有音效（带数量、倍速、战斗类型）和短乐句', () => {
    problems.length = 0;
    const all: Sfx[] = ['click', 'hover', 'dice', 'card', 'flip', 'turn', 'step', 'clash', 'win', 'hit', 'tie', 'coin', 'heal', 'gain', 'spell', 'toad', 'death', 'portal', 'thunder', 'victory', 'defeat', 'impact', 'growl', 'roar', 'howl', 'wail', 'elemental', 'demon', 'fire', 'bell', 'whoosh', 'chime', 'curse', 'night', 'dawn'];
    for (const s of all) {
      for (const o of [{}, { n: 1, sp: 0.5 }, { n: 6, sp: 2, kind: 'psychic' as const }, { kind: 'brawl' as const }, { kind: 'magic' as const }, { n: 0, sp: 0 }]) {
        eng.playSfx(s, o);
        ctx.currentTime += 0.5;
      }
    }
    const st: Stinger[] = ['talisman', 'crown', 'death', 'out', 'toad', 'levelup', 'achievement', 'reveal', 'victory', 'defeat'];
    for (const s of st) {
      eng.playStinger(s);
      ctx.currentTime += 1;
    }
    eng.pageTurn(600);
    eng.pageTurn(NaN);
    expect(problems.slice(0, 5)).toEqual([]);
  });

  it('环境音：每个区域都能换上，关掉也不出错', () => {
    problems.length = 0;
    for (const t of TRACK_IDS) {
      eng.playAmbience(t);
      vi.advanceTimersByTime(8000);
      ctx.currentTime += 8;
    }
    eng.playAmbience(null);
    vi.advanceTimersByTime(4000);
    expect(problems.slice(0, 5)).toEqual([]);
  });

  it('关掉音效时不发声；预览、设置变更不出错', () => {
    problems.length = 0;
    const before = created;
    prefs.sfx = false;
    eng.playSfx('dice', { n: 3 });
    eng.playStinger('victory');
    expect(created).toBe(before);
    prefs.sfx = true;
    for (const k of ['master', 'music', 'sfx', 'ambient'] as const) eng.preview(k, prefs);
    eng.prefsChanged({ ...prefs, dynamic: false });
    eng.visibility(true);
    eng.visibility(false);
    expect(problems).toEqual([]);
  });

  it('换一个 AudioContext 重新初始化（试听台测响度）：不会把新旧上下文的节点连在一起', () => {
    problems.length = 0;
    eng.playTrack('crown');
    eng.combat(20);
    eng.setMood({ tension: true, low: true });
    run(3);
    const other = new FakeCtx();
    eng.init(other as unknown as AudioContext, () => prefs);
    eng.playTrack('dragon', true);
    eng.combat(20);
    eng.setMood({ tension: true, low: true });
    for (let i = 0; i < 60; i++) { other.currentTime += 0.05; music.tick(true); }
    eng.playStinger('victory');
    eng.playSfx('dice', { n: 3 });
    eng.playAmbience('dragon');
    vi.advanceTimersByTime(10000);
    eng.init(ctx as unknown as AudioContext, () => prefs);
    eng.setMood({ tension: false, low: false });
    eng.playTrack('menu');
    run(3);
    expect(problems.slice(0, 5)).toEqual([]);
  });

  it('每秒新建的节点数可控（城市曲 + 战斗层，最热闹的情形）', () => {
    eng.prefsChanged(prefs);
    eng.playTrack('city');
    run(40);
    eng.combat(30);
    const before = created;
    run(10);
    const perSec = (created - before) / 10;
    expect(perSec).toBeGreaterThan(20);
    expect(perSec).toBeLessThan(900);
  });
});
