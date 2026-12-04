// 声音引擎的入口（按需加载：第一次点击 / 按键之后才取这一块，不占首屏）。audio.ts 把调用转到这里。
import { applyLevels, bus, initCore } from './core';
import { combat, currentPhrase, layerState, mood, musicVolumeChanged, nowPlaying, pauseMusic, playTrack, resetMusic, tick } from './music';
import { ambiencePreview, playAmbience, resetAmbience } from './ambience';
import { pageTurn, playSfx, playStinger, resetSfx } from './sfx';
import { pluck } from './voices';
import { layerMix } from './layers';
import type { AudioPrefs, Mood, Sfx, SfxOpts, Stinger, Track } from './types';

export { playSfx, playStinger, pageTurn, playTrack, playAmbience, combat, tick };

export function init(c: AudioContext, prefs: () => AudioPrefs) {
  resetMusic();
  resetAmbience();
  resetSfx();
  initCore(c, prefs);
  mood({ enabled: prefs().dynamic });
}

export function setMood(m: Mood) {
  mood(m);
}

/** 设置改了：音量平滑跟上，动态音乐开关 */
export function prefsChanged(p: AudioPrefs) {
  applyLevels();
  musicVolumeChanged();
  mood({ enabled: p.dynamic });
}

export function visibility(hidden: boolean) {
  pauseMusic(hidden);
}

/** 设置面板里调音量时的示范音 */
export function preview(kind: 'master' | 'music' | 'sfx' | 'ambient', p: AudioPrefs) {
  if (!bus) return;
  if (kind === 'ambient') return p.ambient && ambiencePreview();
  if (kind === 'music') {
    // 首页没在放音乐时补一个和弦
    if (!nowPlaying() && p.music) {
      const t = bus.c.currentTime;
      bus.music.gain.setTargetAtTime(0.7 * p.musicVol, t, 0.02);
      for (const m of [57, 60, 64]) pluck(m, t, 0.12, bus.music);
      bus.music.gain.setTargetAtTime(0, t + 1.2, 0.2);
    }
    return;
  }
  playSfx(kind === 'master' ? 'chime' : 'coin', { n: 2 });
}

/** 试听台：当前状态 */
export function debugState() {
  const now = bus?.c.currentTime ?? 0;
  const ls = layerState();
  return { time: now, state: bus?.c.state ?? 'none', track: nowPlaying(), phrase: currentPhrase(), layers: ls, mix: layerMix(ls, now) };
}

export type { Sfx, SfxOpts, Stinger, Track };
