// 声音的对外接口（首屏）：设置、开关、以及对局各处调用的 sfx / stinger / setMusicTrack / setAmbience / musicCombat / musicMood。
// 真正的合成引擎（sound/engine.ts，程序合成的中世纪奇幻配乐、音效与环境音，无音频文件、离线可用）在第一次点击或按键后才加载：
// 那一下同步建好 AudioContext（移动端必须在手势里解锁），引擎取到后把当前该放的曲目、环境音、局势补上。
import { signal } from '@preact/signals';
import type { AudioPrefs, Mood, Sfx, SfxOpts, Stinger, Track } from './sound/types';

export type { AudioPrefs, FightKind, Sfx, SfxOpts, Stinger, Track, Mood } from './sound/types';
type Engine = typeof import('./sound/engine');

const KEY = 'tl.audio';
export const DEFAULT_AUDIO: AudioPrefs = { music: true, sfx: true, musicVol: 0.55, sfxVol: 0.8, masterVol: 1, ambient: true, ambientVol: 0.5, regional: true, dynamic: true, ui: true };
export const audioPrefs = signal<AudioPrefs>((() => {
  try {
    return { ...DEFAULT_AUDIO, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { ...DEFAULT_AUDIO };
  }
})());

let ctx: AudioContext | null = null;
let engine: Engine | null = null;
let loading: Promise<Engine | null> | null = null;
let want: Track | null = null;
let ambWant: Track | null = null;
let moodNow: Mood = {};

/** 引擎（已加载才有） */
const E = () => (engine && ctx ? engine : null);

export function setAudioPrefs(p: Partial<AudioPrefs>) {
  audioPrefs.value = { ...audioPrefs.value, ...p };
  try { localStorage.setItem(KEY, JSON.stringify(audioPrefs.value)); } catch { /* 隐私模式 */ }
  const e = E();
  if (!e) return;
  e.prefsChanged(audioPrefs.value);
  if (p.music !== undefined || p.regional !== undefined) syncMusic();
  if (p.ambient !== undefined) syncAmbience();
}

// ---------------------------------------------------------------------------
// 解锁与加载
// ---------------------------------------------------------------------------

const GESTURES = ['pointerdown', 'keydown', 'touchend'] as const;

function unlock() {
  if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return;
  if (!ctx) {
    try {
      ctx = new AudioContext({ latencyHint: 'interactive' });
    } catch {
      return;
    }
    // iOS：在手势里放一段无声的缓冲才算真正解锁
    try {
      const b = ctx.createBufferSource();
      b.buffer = ctx.createBuffer(1, 1, 22050);
      b.connect(ctx.destination);
      b.start();
    } catch { /* 忽略 */ }
  }
  if (ctx.state !== 'running' && document.visibilityState === 'visible') ctx.resume().catch(() => {});
  void loadEngine();
}

/** 加载引擎（试听台也直接调用）；没有 Web Audio 时返回 null */
export function loadEngine(): Promise<Engine | null> {
  if (!ctx) {
    unlock();
    if (!ctx) return Promise.resolve(null);
  }
  return (loading ??= import('./sound/engine').then(
    (m) => {
      engine = m;
      m.init(ctx!, () => audioPrefs.value);
      m.setMood(moodNow);
      syncMusic();
      syncAmbience();
      return m;
    },
    (e) => {
      console.error(e);
      loading = null;
      return null;
    },
  ));
}

if (typeof window !== 'undefined') {
  // 每次手势都检查一下：iOS 来电、切后台之后 AudioContext 会被挂起
  for (const ev of GESTURES) window.addEventListener(ev, unlock, { capture: true, passive: true });
  installUiSounds();
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  const hidden = document.visibilityState === 'hidden';
  if (hidden) ctx.suspend().catch(() => {});
  else ctx.resume().catch(() => {});
  E()?.visibility(hidden);
});

// ---------------------------------------------------------------------------
// 对外接口
// ---------------------------------------------------------------------------

/** 播一个音效。opts.n：骰子颗数 / 金币数；opts.sp：倍速；opts.kind：战斗类型 */
export function sfx(name: Sfx, opts?: SfxOpts) {
  if (!audioPrefs.value.sfx) return;
  E()?.playSfx(name, opts);
}

/** 短乐句：拿到护符、登上王冠、阵亡……背景音乐会短暂让开 */
export function stinger(name: Stinger) {
  if (!audioPrefs.value.sfx) return;
  E()?.playStinger(name);
}

/** 设置当前应该播放的曲目（null 表示静音）；在小节线上交叉淡入淡出 */
export function setMusicTrack(t: Track | null) {
  want = t;
  syncMusic();
}

function syncMusic() {
  const p = audioPrefs.value;
  // 不按区域切换：对局里一直放外域的曲子（首页仍是首页的曲子）
  const pick = want && !p.regional && want !== 'menu' ? 'outer' : want;
  E()?.playTrack(p.music ? pick : null);
}

/** 环境音跟着哪个区域（null = 不放，例如首页） */
export function setAmbience(t: Track | null) {
  ambWant = t === 'menu' ? null : t;
  syncAmbience();
}

function syncAmbience() {
  E()?.playAmbience(audioPrefs.value.ambient ? ambWant : null);
}

/** 动态音乐：战斗开始（dur：战斗动画还要放多少秒） */
export function musicCombat(dur: number) {
  E()?.combat(dur);
}

/** 动态音乐：局势（有人登上王冠 / 末日临近；自己只剩 1 条生命） */
export function musicMood(m: Mood) {
  moodNow = { ...moodNow, ...m };
  E()?.setMood(moodNow);
}

/** 翻书页的沙沙声。dur：这一页翻多久（毫秒） */
export function pageTurnSound(dur: number) {
  if (!audioPrefs.value.sfx) return;
  E()?.pageTurn(dur);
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
  void loadEngine().then((e) => e?.preview(kind, audioPrefs.value));
}

// ---------------------------------------------------------------------------
// 界面音效：点按钮“嗒”一声，鼠标悬停极轻的一下（设置 → 声音 → 界面音效）
// ---------------------------------------------------------------------------

const CLICKABLE = 'button:not([disabled]), [role="button"], [role="tab"], [role="switch"], a[href], summary, .opt';

function installUiSounds() {
  let lastHover: Element | null = null;
  const canHover = typeof matchMedia !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches;
  window.addEventListener('pointerdown', (e) => {
    if (!audioPrefs.value.ui) return;
    const el = (e.target as Element | null)?.closest?.(CLICKABLE);
    if (el) sfx('click');
  }, { capture: true, passive: true });
  if (canHover) window.addEventListener('pointerover', (e) => {
    if (!audioPrefs.value.ui) return;
    const el = (e.target as Element | null)?.closest?.(CLICKABLE) ?? null;
    if (el && el !== lastHover) sfx('hover');
    lastHover = el;
  }, { passive: true });
}

/** 试听台：测完响度后把引擎接回实时的 AudioContext，补上当前的曲目、环境音和局势 */
export function reinitEngine() {
  const e = E();
  if (!e) return;
  e.init(ctx!, () => audioPrefs.value);
  e.setMood(moodNow);
  syncMusic();
  syncAmbience();
}

/** 试听台：引擎当前状态 */
export const audioDebug = () => E()?.debugState() ?? null;
