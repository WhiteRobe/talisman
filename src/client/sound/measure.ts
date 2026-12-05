// 试听台的“测响度”（只在开发模式里用）：用 OfflineAudioContext 把每首曲子（平时 / 战斗层）、每个短乐句和一批音效离线渲染一遍，
// 量出峰值和均方根电平（dBFS），用来检查混音平衡、有没有爆音或几乎听不见的。量完把引擎换回实时的 AudioContext。
import * as eng from './engine';
import { TRACK_IDS } from './tracks';
import type { AudioPrefs, Sfx, Stinger, Track } from './types';

export interface Level { name: string; peak: number; rms: number }

const db = (x: number) => (x > 0 ? Math.round(20 * Math.log10(x) * 10) / 10 : -120);

function levels(buf: AudioBuffer, from: number): { peak: number; rms: number } {
  let peak = 0, sum = 0, n = 0;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = Math.floor(from * buf.sampleRate); i < d.length; i++) {
      const v = Math.abs(d[i]);
      if (v > peak) peak = v;
      sum += v * v;
      n++;
    }
  }
  return { peak: db(peak), rms: db(Math.sqrt(sum / Math.max(1, n))) };
}

async function render(dur: number, prefs: () => AudioPrefs, setup: () => void, from: number, stepped: boolean) {
  const sr = 24000;
  const off = new OfflineAudioContext(2, Math.floor(sr * dur), sr);
  eng.init(off as unknown as AudioContext, prefs);
  setup();
  if (stepped) for (let t = 0.1; t < dur; t += 0.1) void off.suspend(t).then(() => { eng.tick(true); return off.resume(); }).catch(() => {});
  return levels(await off.startRendering(), from);
}

export async function measureAll(prefs: () => AudioPrefs, progress: (s: string) => void): Promise<Level[]> {
  const out: Level[] = [];
  const tracks: Track[] = TRACK_IDS;
  for (const t of tracks) {
    progress(t);
    out.push({ name: t, ...(await render(14, prefs, () => eng.playTrack(t, true), 3, true)) });
    out.push({ name: `${t}+战斗`, ...(await render(14, prefs, () => { eng.playTrack(t, true); eng.combat(60); }, 3, true)) });
    out.push({ name: `${t}+紧张心跳`, ...(await render(14, prefs, () => { eng.playTrack(t, true); eng.setMood({ tension: true, low: true }); }, 3, true)) });
    eng.setMood({ tension: false, low: false });
  }
  eng.setMood({ tension: false, low: false });
  const st: Stinger[] = ['talisman', 'crown', 'death', 'out', 'toad', 'levelup', 'achievement', 'reveal', 'victory', 'defeat', 'yourturn'];
  for (const s of st) {
    progress(s);
    out.push({ name: `乐句:${s}`, ...(await render(4.5, prefs, () => eng.playStinger(s), 0, false)) });
  }
  const sx: Sfx[] = ['dice', 'card', 'clash', 'impact', 'win', 'hit', 'coin', 'spell', 'roar', 'thunder', 'portal', 'click', 'hover', 'step', 'night'];
  for (const s of sx) {
    progress(s);
    out.push({ name: `音效:${s}`, ...(await render(3, prefs, () => eng.playSfx(s, { n: 3 }), 0, false)) });
  }
  return out;
}
