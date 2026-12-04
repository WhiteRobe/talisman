// 背景音乐的调度：lookahead 定时器按八分音符步进，提前 LOOKAHEAD 秒把音符排进 AudioContext 时钟。
// 每首曲子一个“乐手”（Player）：自己的淡入淡出、自己的三层（主体 / 战斗 / 紧张）；换曲时新乐手在旧曲的小节线上进来，
// 旧乐手接着演奏一小会儿再淡出（交叉淡入淡出）。心跳层与曲目无关，单独一条时钟。
import * as v from './voices';
import { bus, musicLevel, setSpace } from './core';
import { arrange, fold, rng, scaleNote, switchPoint, vary, voiceLead, HOLD, REST, type Bars, type Phrase } from './theory';
import { TRACKS, scaleOf, type Lead, type SectionDef, type TrackDef } from './tracks';
import { engageCombat, idleLayers, layerMix, setMood, type LayerMix, type LayerState } from './layers';
import type { Mood, Track } from './types';

/** 调度提前量（秒）与定时器间隔（毫秒） */
const LOOKAHEAD = 0.25;
const TICK_MS = 50;
/** 换曲：旧曲在切换点之后再演奏多久（同时淡出） */
const XFADE = 2.4;

interface Player {
  track: Track;
  def: TrackDef;
  out: GainNode;
  base: GainNode;
  combat: GainNode;
  tension: GainNode;
  /** 第 0 小节的时间 */
  origin: number;
  step: number;
  next: number;
  stopAt: number;
  seed: number;
  phrases: Phrase[];
  cycle: number;
  melodies: Map<number, Bars>;
  voicing: number[] | null;
  /** 各乐器的声像通道（按需建，复用） */
  ch: Map<string, AudioNode>;
  applied: LayerMix | null;
}

let players: Player[] = [];
let timer: ReturnType<typeof setInterval> | undefined;
let layers: LayerState = idleLayers();
let heartNext = 0;
let heartBus: GainNode | null = null;
let heartLevel = -1;
let wanted: Track | null = null;
let paused = false;

const stepDur = (d: TrackDef) => 60 / d.bpm / 2;
const barDur = (d: TrackDef) => stepDur(d) * 8;

export const nowPlaying = () => players.find((p) => p.stopAt === Infinity)?.track ?? null;
export const layerState = () => layers;
export function currentPhrase(): { track: Track; section: string; variation: string; lead: string; bar: number } | null {
  const p = players.find((x) => x.stopAt === Infinity);
  if (!p || !bus) return null;
  const bar = Math.max(0, Math.floor((bus.c.currentTime - p.origin) / barDur(p.def)));
  const ph = phraseOf(p, Math.floor(bar / 8));
  return { track: p.track, section: ph.section, variation: ph.variation, lead: p.def.leads[ph.lead] ?? '', bar: bar % 8 };
}

// ---------------------------------------------------------------------------
// 换曲
// ---------------------------------------------------------------------------

function newPlayer(track: Track, origin: number): Player {
  const c = bus!.c;
  const out = c.createGain();
  out.gain.value = 0;
  out.connect(bus!.music);
  const mk = (val: number) => {
    const g = c.createGain();
    g.gain.value = val;
    g.connect(out);
    return g;
  };
  const m = layerMix(layers, c.currentTime);
  return {
    track, def: TRACKS[track], out, base: mk(m.base), combat: mk(m.combat), tension: mk(m.tension),
    origin, step: 0, next: origin, stopAt: Infinity, seed: (Math.random() * 1e9) | 0, phrases: [], cycle: 0,
    melodies: new Map(), voicing: null, ch: new Map(), applied: m,
  };
}

/** 换了 AudioContext（重新初始化）：清掉所有乐手和计时器 */
export function resetMusic() {
  clearInterval(timer);
  timer = undefined;
  for (const p of players) try { p.out.disconnect(); } catch { /* 已断开 */ }
  players = [];
  heartBus = null;
  heartLevel = -1;
  heartNext = 0;
  layers = idleLayers(layers.enabled);
}

/** 想放哪首（null = 停）。真正切换在下一个小节线上；skipIntro：从 A 段开始（测响度用） */
export function playTrack(t: Track | null, skipIntro = false) {
  wanted = t;
  if (!bus) return;
  const c = bus.c;
  const now = c.currentTime;
  const cur = players.find((p) => p.stopAt === Infinity);
  if ((cur?.track ?? null) === t) return;
  // 音乐总线跟着开关淡入淡出
  bus.music.gain.cancelScheduledValues(now);
  bus.music.gain.setValueAtTime(bus.music.gain.value, now);
  bus.music.gain.linearRampToValueAtTime(t ? musicLevel() : 0, now + (t ? 0.4 : 1.5));
  let at = now + 0.12;
  if (cur) {
    at = switchPoint(now + 0.08, cur.origin, barDur(cur.def), stepDur(cur.def) * 2);
    cur.stopAt = at + XFADE;
    cur.out.gain.cancelScheduledValues(now);
    cur.out.gain.setValueAtTime(cur.out.gain.value, now);
    cur.out.gain.setValueAtTime(cur.out.gain.value, at);
    cur.out.gain.linearRampToValueAtTime(0, at + XFADE);
  }
  if (!t) return;
  const p = newPlayer(t, at);
  if (skipIntro) p.step = 64;
  p.out.gain.setValueAtTime(0, now);
  p.out.gain.setValueAtTime(0, at);
  p.out.gain.linearRampToValueAtTime(1, at + (cur ? 1.6 : 2.5));
  players.push(p);
  setSpace(p.def.space);
  ensureTimer();
  tick();
}

export function musicVolumeChanged() {
  if (!bus) return;
  const now = bus.c.currentTime;
  bus.music.gain.cancelScheduledValues(now);
  bus.music.gain.setTargetAtTime(nowPlaying() ? musicLevel() : 0, now, 0.1);
}

function ensureTimer() {
  if (!timer && !paused) timer = setInterval(tick, TICK_MS);
}

/** 页面隐藏时停掉调度（AudioContext 也会挂起），回来时从当前时间接着排 */
export function pauseMusic(hidden: boolean) {
  paused = hidden;
  if (hidden) {
    clearInterval(timer);
    timer = undefined;
  } else if (players.length || layers.low) ensureTimer();
}

// ---------------------------------------------------------------------------
// 动态分层
// ---------------------------------------------------------------------------

export function combat(durSec: number) {
  if (!bus) return;
  layers = engageCombat(layers, bus.c.currentTime, durSec);
  ensureTimer();
}

export function mood(m: Mood & { enabled?: boolean }) {
  layers = setMood(layers, m);
  if (bus && (layers.low || players.length)) ensureTimer();
}

function applyLayers(now: number) {
  const m = layerMix(layers, now);
  for (const p of players) {
    const a = p.applied;
    if (a && Math.abs(a.base - m.base) < 0.02 && Math.abs(a.combat - m.combat) < 0.02 && Math.abs(a.tension - m.tension) < 0.02) continue;
    p.base.gain.setTargetAtTime(m.base, now, 0.5);
    p.combat.gain.setTargetAtTime(m.combat, now, m.combat > (a?.combat ?? 0) ? 0.25 : 0.9);
    p.tension.gain.setTargetAtTime(m.tension, now, 1.2);
    p.applied = m;
  }
  // 心跳：自己的生命只剩 1 条时，每秒一下左右
  // 换过 AudioContext（试听台测响度）时旧的总线作废
  if (heartBus?.context && heartBus.context !== bus!.c) heartBus = null;
  if (!heartBus) {
    heartBus = bus!.c.createGain();
    heartBus.gain.value = 0;
    heartBus.connect(bus!.music);
  }
  const hl = nowPlaying() ? m.heart : 0;
  if (Math.abs(hl - heartLevel) > 0.01) {
    heartBus.gain.setTargetAtTime(hl, now, 0.8);
    heartLevel = hl;
  }
  if (hl > 0 || heartBus.gain.value > 0.01) {
    if (heartNext < now) heartNext = now + 0.05;
    while (heartNext < now + LOOKAHEAD) {
      v.heartbeat(heartNext, 0.28, heartBus);
      heartNext += 60 / (m.combat > 0.3 ? 84 : 66);
    }
  }
  return m;
}

// ---------------------------------------------------------------------------
// 演奏
// ---------------------------------------------------------------------------

/** force：离线渲染（测响度）时上下文是挂起状态，也照样排 */
export function tick(force = false) {
  if (!bus || (bus.c.state !== 'running' && !force)) return;
  const now = bus.c.currentTime;
  const c = bus.c;
  players = players.filter((p) => !p.out.context || p.out.context === c);
  const mix = applyLayers(now);
  for (const p of players) {
    // 卡顿 / 后台回来：别补一大堆过期的音，直接跳到现在
    if (p.next < now - 0.3) {
      const sd = stepDur(p.def);
      const skip = Math.ceil((now - p.next) / sd);
      p.step += skip;
      p.next += skip * sd;
    }
    while (p.next < now + LOOKAHEAD && p.next < p.stopAt) {
      try {
        renderStep(p, p.step, p.next, mix);
      } catch (e) {
        console.error(e);
      }
      p.step++;
      p.next += stepDur(p.def);
    }
  }
  // 淡出完的乐手断开
  players = players.filter((p) => {
    if (p.stopAt !== Infinity && now > p.stopAt + 3) {
      try { p.out.disconnect(); } catch { /* 已断开 */ }
      return false;
    }
    return true;
  });
  if (!players.length && !layers.low) {
    clearInterval(timer);
    timer = undefined;
  }
}

function phraseOf(p: Player, idx: number): Phrase {
  while (p.phrases.length <= idx) {
    p.phrases.push(...arrange(p.seed + p.cycle * 7919, { leads: p.def.leads.length, hasC: !!p.def.sections.C, intro: p.cycle === 0 }));
    p.cycle++;
  }
  return p.phrases[idx];
}

function sectionOf(def: TrackDef, ph: Phrase): SectionDef {
  if (ph.section === 'C') return def.sections.C ?? def.sections.B;
  if (ph.section === 'B') return def.sections.B;
  return def.sections.A;
}

/** 声像通道：每个乐器一个固定方位（复用） */
function chan(p: Player, name: string, pan: number, layer: GainNode): AudioNode {
  const key = `${name}|${layer === p.base ? 'b' : layer === p.combat ? 'c' : 't'}`;
  let n = p.ch.get(key);
  if (!n) {
    n = v.panned(layer, pan);
    p.ch.set(key, n);
  }
  return n;
}

const PAN: Record<string, number> = { lute: -0.35, harp: 0.4, flute: 0.2, fiddle: -0.2, horn: 0.1, choir: 0, pipes: 0.15, shawm: 0.15, drum: 0, bass: 0, pad: 0, spark: 0.5, counter: -0.4 };

/** 人性化：时间 ±6 毫秒、力度 ±10% */
const hum = (t: number) => t + (Math.random() - 0.5) * 0.012;
const vel = (x: number) => x * (0.9 + Math.random() * 0.2);

function playLead(lead: Lead, m: number, t: number, dur: number, vol: number, dest: AudioNode) {
  switch (lead) {
    case 'flute': return v.flute(m, t, dur, 0.055 * vol, dest);
    case 'fiddle': return v.bowed(m, t, dur, 0.032 * vol, dest, { bright: 0.65 });
    case 'lute': return v.pluck(m, t, 0.13 * vol, dest, { bright: 0.7, decay: Math.max(1, dur + 0.5) });
    case 'harp': return v.pluck(m, t, 0.12 * vol, dest, { bright: 0.85, decay: 2.2 });
    case 'horn': return v.horn(m - 12, t, dur, 0.03 * vol, dest);
    case 'choir': return v.choir([m - 12], t, Math.max(0.4, dur), 0.012 * vol, dest, 'o');
    case 'pipes': return v.reed(m, t, dur, 0.026 * vol, dest, true);
    case 'shawm': return v.reed(m, t, dur, 0.028 * vol, dest);
  }
}

function renderStep(p: Player, k: number, t0: number, mix: LayerMix) {
  const def = p.def;
  const sd = stepDur(def);
  const bd = sd * 8;
  const bar = Math.floor(k / 8);
  const s = k % 8;
  const pi = Math.floor(bar / 8);
  const bi = bar % 8;
  const ph = phraseOf(p, pi);
  const sec = sectionOf(def, ph);
  const scale = scaleOf(def);
  const chord = sec.chords[bi].map((x) => def.root + x);
  const dens = ph.density;
  const r = rng(p.seed + k * 31);
  if (s === 0) p.voicing = voiceLead(p.voicing, chord.map((x) => x + 12), 52, 71);
  const vc = p.voicing ?? chord;
  const base = p.base;
  const t = t0;

  // ---- 低音 ----
  const bassCh = chan(p, 'bass', PAN.bass, base);
  const lowRoot = fold(chord[0], 31, 47);
  if (def.bass === 'drone' && s === 0 && bi % 2 === 0) v.drone(fold(def.root, 36, 47), t, bd * 2 + 0.3, 0.045, bassCh);
  else if (def.bass === 'pedal' && s === 0) v.bowed(lowRoot, t, bd + 0.15, 0.035 * (dens < 0.5 ? 0.7 : 1), bassCh, { bright: 0.2, attack: 0.35, vib: 0 });
  else if (def.bass === 'walk' && s % 2 === 0 && dens >= 0.5) {
    const walk = [0, 7, 12, 7][s / 2];
    v.bass(fold(chord[0] + walk, 31, 50), hum(t), sd * 2, vel(0.16), bassCh);
  }

  // ---- 垫音 ----
  if (def.pad && s === 0 && (dens >= 0.5 || def.feel === 'still')) {
    const padCh = chan(p, 'pad', PAN.pad, base);
    const pv = vc.slice(0, 3);
    if (def.pad === 'choir') v.choir(pv, t, bd, 0.0065 * dens, padCh, ph.section === 'B' ? 'a' : 'o');
    else if (def.pad === 'strings') v.strings(pv, t, bd, 0.011 * dens, padCh, def.feel === 'still');
    else v.organ(pv, t, bd, 0.02 * dens, padCh);
  }

  // ---- 伴奏织体 ----
  const lute = chan(p, 'lute', PAN.lute, base);
  const harp = chan(p, 'harp', PAN.harp, base);
  const arp = [vc[0], vc[1], vc[2] ?? vc[0] + 7, vc[0] + 12, vc[1] + 12];
  if (dens >= 0.5 || def.feel === 'still' || def.feel === 'pulse') {
    switch (def.feel) {
      case 'jig': {
        if (s === 0 || s === 3 || s === 6) v.pluck(s === 0 ? chord[0] + 12 : arp[s === 3 ? 1 : 2], hum(t), vel(0.14), lute, { bright: 0.5 });
        else if (dens >= 0.8) v.pluck(arp[(s % 3) + 1] + 12, hum(t), vel(0.06), lute, { bright: 0.65, decay: 0.8 });
        break;
      }
      case 'ballad': {
        if (dens >= 0.8 || s % 2 === 0) v.pluck(arp[[0, 1, 2, 3, 4, 3, 2, 1][s]] + 12, hum(t), vel(0.09), harp, { bright: 0.75, decay: 2 });
        if (s === 0) v.pluck(chord[0] + 12, t, 0.12, lute, { bright: 0.4, decay: 2 });
        break;
      }
      case 'march': {
        if (s === 0 || s === 4 || (dens >= 0.8 && (s === 2 || s === 6))) {
          vc.forEach((m, i) => v.pluck(m, hum(t + i * 0.014), vel(s % 4 === 0 ? 0.09 : 0.05), lute, { bright: 0.6, decay: 0.9 }));
        }
        if (dens >= 1) v.bowed(chord[0] + 12, t, sd * 0.6, 0.016 * (s % 2 ? 0.7 : 1), chan(p, 'counter', PAN.counter, base), { bright: 0.5, attack: 0.01, vib: 0 });
        break;
      }
      case 'dance': {
        if (s % 2 === 0) { if (def.bass !== 'walk') v.pluck(fold(chord[0], 36, 50), hum(t), vel(0.15), lute, { bright: 0.35 }); }
        else vc.forEach((m, i) => v.pluck(m, hum(t + i * 0.01), vel(0.055), lute, { bright: 0.65, decay: 0.5 }));
        break;
      }
      case 'still': {
        if (s === 3 && bi % 2 === 1) v.pluck(vc[vc.length - 1] + 12, hum(t), vel(0.06), harp, { bright: 0.5, decay: 2.5 });
        break;
      }
      case 'pulse': {
        const n = s % 2 === 0 ? chord[0] + 12 : (vc[2] ?? chord[0] + 19);
        v.pluck(n, hum(t), vel(s === 0 || s === 3 || s === 6 ? 0.11 : 0.06) * (dens < 0.5 ? 0.6 : 1), lute, { bright: 0.35, decay: 0.35 });
        break;
      }
    }
  }

  // ---- 打击乐 ----
  const drum = chan(p, 'drum', PAN.drum, base);
  if (def.drums === 'distant') {
    if (s === 0 && bi % 2 === 0) v.warDrum(t, 0.07, drum, 0.8);
  } else if (def.drums !== 'none' && dens >= 0.6) {
    if (def.drums === 'frame') {
      if (s === 0) v.frameDrum(hum(t), vel(0.16), drum, true);
      else if (s === 3 || s === 6) v.frameDrum(hum(t), vel(0.09), drum, false);
      else if (dens >= 1 && s === 5) v.frameDrum(hum(t), 0.04, drum, false);
    } else if (def.drums === 'tabor') {
      if (s === 0 || s === 4) v.darbuka(hum(t), vel(0.17), drum, 'doum');
      else if (s === 1 || s === 3 || s === 6) v.darbuka(hum(t), vel(0.1), drum, 'tek');
      else if (dens >= 0.8) v.darbuka(hum(t), vel(0.06), drum, 'ka');
      if (dens >= 1 && (s === 2 || s === 6)) v.tambourine(hum(t), 0.03, drum);
    } else if (def.drums === 'war') {
      if (def.feel === 'still') {
        if (s === 0 && bi % 2 === 0) v.timpani(fold(chord[0], 36, 48), t, 0.2, drum);
        if (bi === 7 && s >= 4) v.timpani(fold(chord[0], 36, 48), t, 0.06 + 0.02 * (s - 4), drum);
      } else {
        if (s === 0) v.warDrum(hum(t), vel(0.17), drum);
        else if (s === 4) v.warDrum(hum(t), vel(0.11), drum, 1.1);
        else if (s === 6 || s === 7) v.frameDrum(hum(t), vel(0.07), drum, false);
      }
    }
  }

  // ---- 点缀 ----
  const spark = chan(p, 'spark', PAN.spark * (r() < 0.5 ? -1 : 1), base);
  if (def.sparkle === 'drip' && s % 2 === 1 && r() < 0.16) v.pluck(chord[2] + 36 + (r() < 0.5 ? 0 : 5), t, 0.045, spark, { bright: 0.95, decay: 0.45 });
  else if (def.sparkle === 'bell' && s === 0 && (bi === 0 || (bi === 4 && dens >= 0.8))) v.bell(fold(chord[0], 60, 72) + 12, t, 0.028, spark, 4);
  else if (def.sparkle === 'chime' && r() < 0.07) v.glass(fold(scaleNote(scale, def.root, Math.floor(r() * 7)), 84, 96), t, 0.012, spark);
  else if (def.sparkle === 'harp' && s === 0 && bi === 0 && dens >= 0.5) {
    for (let i = 0; i < 8; i++) v.pluck(scaleNote(scale, def.root + 24, i), t + i * 0.06, 0.05, harp, { bright: 0.9, decay: 1.6 });
  }

  // ---- 旋律 ----
  let melody = p.melodies.get(pi);
  if (!melody) {
    melody = vary(sec.melody, ph.variation, rng(p.seed + pi * 101));
    p.melodies.set(pi, melody);
    if (p.melodies.size > 4) p.melodies.delete(p.melodies.keys().next().value!);
  }
  const row = melody[bi];
  const n = row[s];
  if (n !== REST && n !== HOLD) {
    // 时值：后面的延音 + 休止上最多延长 sustain 个八分音符
    let len = 1, holds = 0, rests = 0;
    for (let j = s + 1; j < 8; j++) {
      if (row[j] === HOLD) { holds++; continue; }
      if (row[j] === REST && holds === 0) { rests++; continue; }
      break;
    }
    len = Math.max(1 + holds, Math.min(1 + rests, def.sustain));
    const m = scaleNote(scale, def.root + def.mel, n);
    const lead = def.leads[ph.lead] ?? def.leads[0];
    const lv = ph.section === 'intro' ? 0.7 : ph.section === 'C' ? 0.85 : 1;
    playLead(lead, m, hum(t), len * sd * 0.95, vel(lv), chan(p, lead, PAN[lead] ?? 0, base));
    // 和声副旋律：全员段落里，强拍上的音在下方三度再来一遍
    if (dens >= 1 && s % 4 === 0 && ph.section !== 'C') {
      const other: Lead = lead === 'harp' || lead === 'lute' ? 'flute' : 'harp';
      playLead(other, scaleNote(scale, def.root + def.mel, n - 2), hum(t), len * sd * 0.95, 0.5, chan(p, 'counter', PAN.counter, base));
    }
  }

  // ---- 战斗层：战鼓 + 低音推进 + 铜管重音 ----
  if (mix.combat > 0.01 || p.applied && p.applied.combat > 0.01) {
    const cb = p.combat;
    const cd = chan(p, 'drum', 0, cb);
    if (s === 0 || s === 4) v.warDrum(hum(t), vel(s === 0 ? 0.19 : 0.14), cd);
    else if (s === 3 || s === 6) v.warDrum(hum(t), vel(0.095), cd, 1.25);
    else if (s === 7) v.frameDrum(hum(t), 0.08, cd, false);
    const accent = s === 0 || s === 3 || s === 6;
    v.bowed(fold(chord[0], 33, 45), t, sd * 0.85, accent ? 0.034 : 0.022, chan(p, 'bass', 0, cb), { bright: 0.35, attack: 0.008, vib: 0 });
    if (s === 0 && bi % 2 === 0) vc.forEach((m) => v.horn(m, t, sd * 2.5, 0.012, chan(p, 'horn', 0.1, cb)));
  }

  // ---- 紧张层：高音弦乐震音 + 极低的持续音 + 钟表般的嘀嗒 ----
  if (mix.tension > 0.01 || p.applied && p.applied.tension > 0.01) {
    const tb = p.tension;
    if (s === 0) {
      v.bowed(fold(chord[1], 72, 84), t, bd + 0.1, 0.011, chan(p, 'fiddle', -0.3, tb), { tremolo: true, bright: 0.5, attack: 0.2, vib: 0 });
      v.bowed(fold(chord[2] ?? chord[0] + 7, 74, 86), t, bd + 0.1, 0.009, chan(p, 'fiddle', 0.3, tb), { tremolo: true, bright: 0.5, attack: 0.2, vib: 0 });
    }
    if (s === 0 && bi % 2 === 0) v.bowed(fold(def.root, 26, 37), t, bd * 2 + 0.2, 0.03, chan(p, 'bass', 0, tb), { bright: 0.12, attack: 0.6, vib: 0 });
    if (s % 2 === 0) v.woodblock(t, s === 0 ? 0.03 : 0.018, chan(p, 'drum', 0.2, tb), s === 0);
    if (bi === 7 && s === 4) v.bowed(fold(chord[0] + 1, 60, 72), t, sd * 4, 0.012, chan(p, 'fiddle', 0, tb), { bright: 0.4, attack: 0.3 });
  }
}

/** 当前想放的曲目（试听台用） */
export const wantedTrack = () => wanted;
