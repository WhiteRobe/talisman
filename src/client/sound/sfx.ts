// 音效与短乐句（stinger）。每次播放都有一点随机（音高、时长、声像），免得机械；
// 有内部时间线的音效（抽牌、掷骰）跟着倍速伸缩。短乐句响起时音乐让开。
import * as v from './voices';
import { bus, duck, prefs } from './core';
import { jitter } from './theory';
import type { FightKind, Sfx, SfxOpts, Stinger } from './types';

let lastPlayed: Partial<Record<string, number>> = {};

/** 换了 AudioContext：限频用的时间戳作废 */
export function resetSfx() {
  lastPlayed = {};
  lastPage = -1;
  lastSting = -1;
}
const R = () => Math.random();
/** 音高随机 ±amt（比例） */
const pv = (amt = 0.04) => jitter(1, amt);

/** 各音效的电平修正（按试听台“测响度”的结果把峰值拉到差不多的水平） */
const TRIM: Partial<Record<Sfx, number>> = { dice: 1.6, card: 1.6, flip: 1.6, coin: 1.6, clash: 2.5, impact: 2.5, step: 2, click: 2, hover: 2 };
const STING_TRIM: Partial<Record<Stinger, number>> = { talisman: 2, levelup: 2, achievement: 2, reveal: 2, toad: 1.6, victory: 0.8, crown: 0.85, yourturn: 2 };

function trimmed(to: AudioNode, k = 1): AudioNode {
  if (k === 1) return to;
  const g = bus!.c.createGain();
  g.gain.value = k;
  g.connect(to);
  return g;
}

function out(pan = (R() - 0.5) * 0.4, k = 1): AudioNode {
  return v.panned(trimmed(bus!.sfx, k), pan);
}

/** 抽牌动画的时间线（毫秒，×1 倍速）：飞到中央、翻面（和 fx/timing 的 CARD_MS × CARD_T 一致） */
const CARD_FLIP_S = 2.8 * 0.14;

export function playSfx(name: Sfx, o: SfxOpts = {}) {
  if (!bus || !prefs().sfx) return;
  if ((name === 'click' || name === 'hover') && !prefs().ui) return;
  const c = bus.c;
  const now = c.currentTime;
  if ((lastPlayed[name] ?? -1) > now - (name === 'hover' ? 0.06 : 0.08)) return;
  lastPlayed[name] = now;
  const sp = Math.max(0.3, Math.min(2.5, o.sp || 1));
  const d = out(undefined, TRIM[name]);
  const t = now + 0.005;
  switch (name) {
    case 'click':
      v.tone(1500 * pv(0.06), t, 0.035, 0.035, d, { type: 'triangle', attack: 0.001, release: 0.03 });
      v.noise(t, 0.015, 0.03, d, { f: 4200, q: 3 });
      break;
    case 'hover':
      v.tone(2600 * pv(0.05), t, 0.03, 0.008, d, { attack: 0.003, release: 0.025 });
      break;
    case 'dice': {
      // 每颗骰子落桌后弹几下、越弹越近越轻，最后一下滚停
      const n = Math.max(1, Math.min(6, o.n ?? 2));
      for (let i = 0; i < n; i++) {
        let at = t + (0.12 + i * 0.05 + R() * 0.05) * sp;
        let gap = (0.13 + R() * 0.05) * sp;
        let vol = 0.26 / Math.sqrt(n);
        const bounces = 4 + Math.floor(R() * 3);
        for (let b = 0; b < bounces; b++) {
          v.noise(at, 0.035, vol, d, { f: 1800 + R() * 1800, q: 4 });
          v.tone(380 + R() * 260, at, 0.05, vol * 0.35, d, { type: 'triangle', attack: 0.001, release: 0.045 });
          at += gap;
          gap *= 0.62;
          vol *= 0.62;
        }
        v.noise(at, 0.18 * sp, vol * 0.8, d, { f: 2600, q: 2, attack: 0.02 });
      }
      break;
    }
    case 'card':
      // 从牌堆滑出 → 翻面的一声“啪”
      v.noise(t, 0.2, 0.09, d, { f: 2200, q: 0.8, sweep: 2, attack: 0.03 });
      v.noise(t + CARD_FLIP_S * sp, 0.06, 0.12, d, { f: 5200 * pv(), q: 1.2 });
      v.noise(t + CARD_FLIP_S * sp + 0.02, 0.05, 0.08, d, { f: 900, q: 1, type: 'lowpass' });
      break;
    case 'flip':
      v.noise(t, 0.06, 0.12, d, { f: 5200 * pv(), q: 1.2 });
      v.noise(t + 0.02, 0.05, 0.07, d, { f: 900, q: 1, type: 'lowpass' });
      break;
    case 'turn':
      // 号角短鸣
      v.horn(67, t, 0.18, 0.05, d);
      v.horn(74, t + 0.16, 0.42, 0.055, d);
      break;
    case 'step':
      for (let i = 0; i < 3; i++) v.noise(t + i * (0.13 + R() * 0.03), 0.07, 0.11 * pv(0.2), d, { f: 450 * pv(0.2), q: 1.4 });
      break;
    case 'clash':
    case 'impact':
      fightHit(o.kind ?? 'blade', t, d, name === 'impact');
      break;
    case 'win':
      [0, 4, 7, 12].forEach((k, i) => v.pluck(72 + k, t + i * 0.07, 0.12, d, { bright: 0.85, decay: 1.2 }));
      v.horn(79, t + 0.24, 0.5, 0.03, d);
      break;
    case 'hit':
      v.noise(t, 0.2, 0.4, d, { f: 200 * pv(0.15), type: 'lowpass' });
      v.tone(130 * pv(0.1), t, 0.3, 0.2, d, { slide: 0.5 });
      v.noise(t + 0.01, 0.12, 0.08, d, { f: 1400, q: 1.5 });
      break;
    case 'tie':
      v.noise(t, 0.15, 0.12, d, { f: 2600 * pv(), q: 5 });
      v.tone(330 * pv(), t, 0.3, 0.06, d, { type: 'triangle' });
      v.tone(311 * pv(), t + 0.05, 0.3, 0.04, d, { type: 'triangle' });
      break;
    case 'coin': {
      // 金币数量感：1 枚一声叮，多枚叮叮当当，再多还有一阵钱堆的沙沙声
      const n = Math.max(1, Math.min(8, o.n ?? 1));
      for (let i = 0; i < n; i++) {
        const at = t + i * (0.055 + R() * 0.04);
        const f = 2300 * pv(0.12);
        v.tone(f, at, 0.25, 0.035, d, { attack: 0.001, release: 0.24 });
        v.tone(f * 1.48, at, 0.18, 0.02, d, { attack: 0.001, release: 0.17 });
        v.noise(at, 0.02, 0.05, d, { f: 6000, q: 2 });
      }
      if (n >= 4) v.noise(t + 0.05, 0.08 * n, 0.05, d, { f: 5500, q: 0.8, attack: 0.05 });
      break;
    }
    case 'heal':
      [79, 83, 86, 91].forEach((m, i) => v.glass(m, t + i * 0.07, 0.03, d, 1));
      v.choir([67, 71, 74], t, 0.9, 0.006, d, 'a');
      break;
    case 'gain':
      v.pluck(76, t, 0.12, d, { bright: 0.8 });
      v.pluck(83, t + 0.09, 0.12, d, { bright: 0.8 });
      break;
    case 'spell':
      // 法术闪光：上行琶音 + 高频沙沙声 + 一阵气流
      [72, 76, 79, 84, 88].forEach((m, i) => v.glass(m + (R() < 0.3 ? 2 : 0), t + i * 0.05, 0.025, d, 0.8));
      v.noise(t, 0.9, 0.05, d, { f: 7000, q: 1, attack: 0.25 });
      v.noise(t + 0.1, 0.5, 0.08, d, { f: 800, q: 0.8, sweep: 4, attack: 0.2 });
      break;
    case 'toad':
      for (let i = 0; i < 2; i++) {
        const at = t + i * (0.22 + R() * 0.05);
        v.tone(150 * pv(0.1), at, 0.15, 0.07, d, { type: 'square', slide: 0.55, filter: 900 });
        v.noise(at, 0.1, 0.06, d, { f: 500, q: 3 });
      }
      break;
    case 'death':
      v.bell(40, t, 0.12, d, 3.5);
      break;
    case 'portal':
      v.noise(t, 1.3, 0.18, d, { f: 300, q: 1.5, sweep: 6, attack: 0.4 });
      v.tone(110, t, 1.2, 0.05, d, { type: 'sawtooth', slide: 4, filter: 1200 });
      v.glass(84, t + 1, 0.03, d, 1.2);
      break;
    case 'thunder':
      v.noise(t, 0.08, 0.3, d, { f: 3000, type: 'highpass' });
      v.noise(t + 0.05, 2.4 * pv(0.15), 0.5, d, { f: 160, q: 0.4, type: 'lowpass', attack: 0.05 });
      v.noise(t + 0.4 + R() * 0.3, 1.6, 0.25, d, { f: 90, q: 0.4, type: 'lowpass', attack: 0.2 });
      v.tone(52, t + 0.05, 2, 0.06, d, { type: 'sawtooth', filter: 200 });
      break;
    case 'victory':
    case 'defeat':
      playStinger(name);
      break;
    case 'growl':
      v.tone(85 * pv(0.12), t, 0.9, 0.09, d, { type: 'sawtooth', filter: 380, vibrato: 0.08, vibRate: 9, attack: 0.08, slide: 0.8 });
      v.noise(t, 0.8, 0.12, d, { f: 260, q: 1.2, attack: 0.1 });
      break;
    case 'roar':
      // 巨龙：下滑的嘶吼 + 胸腔共鸣 + 呼啸
      v.tone(230 * pv(0.08), t, 1.7, 0.1, d, { type: 'sawtooth', filter: 1000, slide: 0.35, vibrato: 0.05, vibRate: 11, attack: 0.05 });
      v.tone(110 * pv(0.08), t, 1.7, 0.06, d, { type: 'square', filter: 500, slide: 0.4, attack: 0.05 });
      v.noise(t, 1.7, 0.22, d, { f: 700, q: 0.5, attack: 0.08, sweep: 0.5 });
      v.noise(t + 0.1, 1.2, 0.2, d, { f: 120, q: 0.5, type: 'lowpass', attack: 0.2 });
      break;
    case 'howl':
      v.tone(380 * pv(0.08), t, 0.5, 0.06, d, { slide: 1.6, attack: 0.15 });
      v.tone(600 * pv(0.08), t + 0.45, 1.6, 0.06, d, { slide: 0.55, vibrato: 0.012, attack: 0.05 });
      v.tone(1200 * pv(0.08), t + 0.45, 1.4, 0.012, d, { slide: 0.55, attack: 0.05 });
      break;
    case 'wail':
      // 亡灵：两道失谐的哀鸣，忽高忽低 + 阴风
      v.tone(520 * pv(0.1), t, 1.8, 0.04, d, { slide: 0.6, vibrato: 0.03, vibRate: 3.5, attack: 0.5 });
      v.tone(540 * pv(0.1), t + 0.1, 1.7, 0.03, d, { slide: 0.55, vibrato: 0.03, vibRate: 4.2, attack: 0.5 });
      v.noise(t, 2, 0.1, d, { f: 900, q: 3, sweep: 0.4, attack: 0.6 });
      break;
    case 'elemental':
      // 元素：大地的轰鸣 + 噼啪 + 呼啸
      v.noise(t, 1.4, 0.3, d, { f: 110, q: 0.5, type: 'lowpass', attack: 0.15 });
      v.noise(t + 0.1, 1, 0.12, d, { f: 1500, q: 0.6, sweep: 3, attack: 0.3 });
      for (let i = 0; i < 6; i++) v.noise(t + R() * 1.1, 0.02, 0.14, d, { f: 2500 + R() * 3000, q: 6 });
      break;
    case 'demon':
      v.tone(62 * pv(0.1), t, 1.4, 0.09, d, { type: 'sawtooth', filter: 300, vibrato: 0.1, vibRate: 13, attack: 0.1, slide: 0.7 });
      v.tone(93 * pv(0.1), t, 1.4, 0.05, d, { type: 'square', filter: 420, slide: 0.65, attack: 0.1 });
      v.noise(t, 1.3, 0.16, d, { f: 340, q: 2, sweep: 0.5, attack: 0.3 });
      break;
    case 'fire':
      v.noise(t, 1.1, 0.12, d, { f: 900, q: 0.6, attack: 0.2 });
      for (let i = 0; i < 9; i++) v.noise(t + R() * 1, 0.02, 0.18, d, { f: 2500 + R() * 3000, q: 6 });
      break;
    case 'bell':
      v.bell(55 * pv(0.01), t, 0.09, d, 3);
      break;
    case 'whoosh':
      v.noise(t, 0.45 * pv(0.2), 0.16, d, { f: 700 * pv(0.2), q: 0.8, attack: 0.15, sweep: 3 });
      break;
    case 'chime':
      [84, 88, 91, 96].forEach((m, i) => v.glass(m, t + i * 0.08, 0.028, d, 0.9));
      break;
    case 'curse':
      v.tone(311, t, 0.9, 0.07, d, { type: 'triangle', slide: 0.7 });
      v.tone(330, t, 0.9, 0.06, d, { type: 'triangle', slide: 0.7 });
      v.noise(t, 0.6, 0.06, d, { f: 300, q: 2, attack: 0.1 });
      break;
    case 'night':
      // 夜幕：一阵低沉的长音 + 猫头鹰两声 + 远处的狼
      for (const at of [0.3, 0.85]) v.tone(440 * pv(0.03), t + at, 0.35, 0.06, d, { slide: 0.85, attack: 0.04 });
      v.strings([45, 52, 57], t, 2.6, 0.012, d, true);
      v.tone(500, t + 1.6, 1.4, 0.025, d, { slide: 0.6, vibrato: 0.01, attack: 0.3 });
      break;
    case 'dawn':
      // 天亮：明亮的上行号音 + 鸟叫
      [60, 64, 67, 72].forEach((m, i) => v.horn(m, t + i * 0.13, 0.5, 0.03, d));
      for (let i = 0; i < 4; i++) v.tone(3000 + R() * 800, t + 0.7 + i * 0.12, 0.08, 0.02, d, { slide: 1.25 });
      break;
  }
}

/** 战斗的碰撞声：刀剑铿锵 / 拳脚闷响 / 灵能的嗡鸣 / 法术的爆裂 */
function fightHit(kind: FightKind, t: number, d: AudioNode, big: boolean) {
  const k = big ? 1 : 0.75;
  if (kind === 'blade') {
    v.noise(t, 0.25, 0.2 * k, d, { f: 5200 * pv(), q: 6 });
    for (const f of [2400, 3170, 4130]) v.tone(f * pv(0.03), t, 0.5, 0.025 * k, d, { attack: 0.001, release: 0.49 });
    if (big) v.noise(t, 0.25, 0.4, d, { f: 150, type: 'lowpass' });
  } else if (kind === 'brawl') {
    v.noise(t, 0.25, 0.5 * k, d, { f: 160 * pv(0.15), type: 'lowpass' });
    v.tone(80 * pv(0.1), t, 0.35, 0.25 * k, d, { slide: 0.45 });
    v.noise(t + 0.01, 0.1, 0.12 * k, d, { f: 900, q: 1.5 });
  } else if (kind === 'psychic') {
    v.tone(220 * pv(), t, 0.9, 0.06 * k, d, { slide: 0.5, vibrato: 0.04, vibRate: 7 });
    v.tone(233 * pv(), t, 0.9, 0.05 * k, d, { slide: 0.5 });
    v.glass(88, t + 0.05, 0.03 * k, d, 1.2);
    v.noise(t, 0.7, 0.1 * k, d, { f: 2000, q: 4, sweep: 0.3, attack: 0.05 });
  } else {
    v.noise(t, 0.4, 0.2 * k, d, { f: 3000, q: 0.8, sweep: 0.2 });
    [76, 83, 88].forEach((m, i) => v.glass(m, t + i * 0.03, 0.025 * k, d, 0.7));
    v.tone(160, t, 0.4, 0.12 * k, d, { slide: 0.4 });
  }
}

/** 翻书页：掀起时纸边轻擦，翻过去一阵气流，落下轻轻一拍。dur：这一页翻多久（毫秒） */
let lastPage = -1;
export function pageTurn(dur: number) {
  if (!bus || !prefs().sfx) return;
  const now = bus.c.currentTime;
  if (lastPage > now - 0.06) return;
  lastPage = now;
  const d = Math.max(0.18, Math.min(1.2, dur / 1000));
  const o = out(0.2);
  v.noise(now, 0.05, 0.05, o, { f: 5200 * pv(), q: 1.4, attack: 0.006 });
  v.noise(now + 0.03, 0.035, 0.035, o, { f: 3400, q: 2.5 });
  v.noise(now + d * 0.12, d * 0.55, 0.06, o, { f: 2200 * pv(), q: 0.55, attack: d * 0.25 });
  v.noise(now + d * 0.2, d * 0.3, 0.025, o, { f: 6500, q: 0.9, attack: d * 0.12 });
  v.noise(now + d * 0.82, 0.07, 0.05, o, { f: 900, q: 0.9, type: 'lowpass' });
}

// ---------------------------------------------------------------------------
// 短乐句
// ---------------------------------------------------------------------------

/** 各短乐句的长度（秒）：音乐让位这么久 */
export const STINGER_LEN: Record<Stinger, number> = {
  talisman: 2.6, crown: 3, death: 3.2, out: 2.6, toad: 1.6, levelup: 1.3, achievement: 1.9, reveal: 2.4, victory: 3.8, defeat: 3.4, yourturn: 1.2,
};

let lastSting = -1;
export function playStinger(name: Stinger) {
  if (!bus || !prefs().sfx) return;
  const now = bus.c.currentTime;
  if (lastSting > now - 0.4) return;
  lastSting = now;
  const d = trimmed(bus.sting, STING_TRIM[name]);
  const t = now + 0.03;
  duck(prefs().music ? 0.28 : 1, STINGER_LEN[name] * 0.8);
  switch (name) {
    case 'talisman':
      // 护符：竖琴琶音扶摇直上，合唱的大三和弦张开，最后一声钟
      [62, 66, 69, 74, 78, 81, 86].forEach((m, i) => v.pluck(m, t + i * 0.065, 0.13, d, { bright: 0.9, decay: 2 }));
      v.choir([62, 66, 69, 74], t + 0.2, 1.8, 0.009, d, 'a');
      v.bell(86, t + 0.5, 0.035, d, 2.5);
      v.glass(98, t + 0.55, 0.015, d, 1.5);
      break;
    case 'crown':
      // 登上王冠：号角三连音 + 长音，战鼓、钹，合唱
      [67, 72, 76].forEach((m, i) => v.horn(m, t + i * 0.13, 0.14, 0.05, d));
      v.horn(79, t + 0.4, 1.6, 0.055, d);
      v.horn(72, t + 0.4, 1.6, 0.035, d);
      v.warDrum(t + 0.4, 0.3, d);
      v.noise(t + 0.4, 1.8, 0.08, d, { f: 8000, q: 0.6, attack: 0.005 });
      v.choir([60, 64, 67, 72], t + 0.4, 2, 0.009, d, 'a');
      break;
    case 'death':
      // 阵亡：低沉的丧钟两下，合唱下行，低音弦乐
      v.bell(40, t, 0.13, d, 3.5);
      v.bell(40, t + 1.3, 0.09, d, 3);
      v.choir([64, 67, 71], t + 0.1, 1.2, 0.008, d, 'o');
      v.choir([60, 64, 67], t + 1.2, 1.6, 0.008, d, 'o');
      v.strings([40, 47], t, 3, 0.015, d, true);
      break;
    case 'out':
      v.bell(36, t, 0.14, d, 4);
      v.drone(36, t, 2.6, 0.05, d);
      v.choir([60, 63, 67], t + 0.3, 1.8, 0.007, d, 'u');
      break;
    case 'toad':
      // 变蟾蜍：滑稽的簧管下行 + 两声呱
      [67, 66, 65, 62].forEach((m, i) => v.reed(m, t + i * 0.16, 0.15, 0.04, d));
      for (let i = 0; i < 2; i++) {
        const at = t + 0.75 + i * 0.25;
        v.tone(150, at, 0.15, 0.08, d, { type: 'square', slide: 0.55, filter: 900 });
        v.noise(at, 0.1, 0.07, d, { f: 500, q: 3 });
      }
      break;
    case 'yourturn':
      // 轮到你：两声清亮的钟片 + 号角上行短句，比回合号角醒目、不抢音乐
      v.glass(88, t, 0.03, d, 0.9);
      v.glass(95, t + 0.12, 0.028, d, 1.1);
      v.horn(67, t + 0.05, 0.16, 0.045, d);
      v.horn(74, t + 0.2, 0.16, 0.048, d);
      v.horn(79, t + 0.36, 0.55, 0.052, d);
      v.pluck(79, t + 0.36, 0.08, d, { bright: 0.8, decay: 1.2 });
      break;
    case 'levelup':
      // 属性提升：快速上行的拨弦 + 号角短音 + 闪光
      [67, 71, 74, 79].forEach((m, i) => v.pluck(m, t + i * 0.05, 0.13, d, { bright: 0.85, decay: 1.2 }));
      v.horn(79, t + 0.22, 0.6, 0.035, d);
      v.glass(91, t + 0.25, 0.02, d, 1);
      break;
    case 'achievement':
      // 成就：五声音阶的钟片 + 竖琴
      [72, 74, 76, 79, 84].forEach((m, i) => v.glass(m + 12, t + i * 0.09, 0.025, d, 1.2));
      [60, 67, 72].forEach((m, i) => v.pluck(m, t + i * 0.09, 0.1, d, { bright: 0.7, decay: 2 }));
      v.bell(84, t + 0.5, 0.02, d, 2);
      break;
    case 'reveal':
      // 结局揭晓：全音阶的竖琴滑奏 + 低沉的合唱 + 钟
      [0, 2, 4, 6, 8, 10, 12, 14].forEach((k, i) => v.pluck(62 + k, t + i * 0.07, 0.09, d, { bright: 0.8, decay: 1.8 }));
      v.choir([50, 57, 62], t + 0.2, 2, 0.008, d, 'o');
      v.bell(74, t + 0.6, 0.03, d, 2.5);
      break;
    case 'victory':
      // 胜利：号角的凯旋句 + 定音鼓滚奏 + 钹 + 合唱
      [[72, 0, 0.18], [72, 0.2, 0.1], [72, 0.32, 0.1], [76, 0.44, 0.25], [79, 0.72, 0.3], [84, 1.05, 2]].forEach(([m, at, du]) => v.horn(m, t + at, du, 0.05, d));
      v.horn(76, t + 1.05, 2, 0.035, d);
      v.horn(67, t + 1.05, 2, 0.03, d);
      for (let i = 0; i < 8; i++) v.timpani(48, t + 0.6 + i * 0.055, 0.05 + i * 0.012, d);
      v.timpani(48, t + 1.05, 0.25, d);
      v.noise(t + 1.05, 2.4, 0.09, d, { f: 8000, q: 0.6, attack: 0.005 });
      v.choir([60, 64, 67, 72], t + 1.05, 2.4, 0.009, d, 'a');
      break;
    case 'defeat':
      // 落败：提琴下行的小调句，低沉的合唱，定音鼓轻轻收尾
      [[69, 0, 0.5], [68, 0.45, 0.5], [67, 0.9, 0.5], [64, 1.35, 1.6]].forEach(([m, at, du]) => v.bowed(m, t + at, du, 0.035, d, { bright: 0.5 }));
      v.choir([57, 60, 64], t + 1.3, 2, 0.008, d, 'o');
      v.timpani(45, t + 1.35, 0.15, d);
      v.strings([33, 40], t + 1.2, 2.2, 0.015, d, true);
      break;
  }
}
