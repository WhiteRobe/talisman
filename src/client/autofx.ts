// 卡顿时自动降低特效（设置 → 特效 → “卡顿时自动降档”，缺省开）。
// 不改玩家的设置：只是在 fxLevel 的特效类强度上再乘一个系数（1 → 0.6 → 0.3，最后一档相当于“性能”预设的特效总强度）。
// 量帧：版图特效层（VfxLayer）的绘制循环本来就每帧都跑，顺手把帧间隔报给这里（noteFrame），不另开 rAF 循环；
// 连续 5 秒平均帧间隔超过 32ms（< 31 帧）才降一档，降完 10 秒内不再降。页面隐藏、循环停过（间隔 > 250ms）都重新计时。
// 降到的档位记在本机，下次打开直接用；设置里关掉开关或点“恢复”回到不降。
import { signal } from '@preact/signals';
import { prefs } from './store';

const KEY = 'tl.autofx.v1';
/** 各档的特效强度系数 */
export const AUTO_SCALE = [1, 0.6, 0.3] as const;
const read = () => {
  try {
    const v = Number(localStorage.getItem(KEY) || 0);
    return v >= 0 && v < AUTO_SCALE.length ? Math.floor(v) : 0;
  } catch {
    return 0;
  }
};
/** 当前自动降了几档（0 = 没降） */
export const autoFxStep = signal(typeof localStorage === 'undefined' ? 0 : read());

/** 是否允许自动降档（缺省开） */
export const autoFxOn = () => prefs.value.autoFx !== false;

/** 特效类强度的系数（关掉自动降档时恒为 1） */
export const autoFxScale = () => (autoFxOn() ? AUTO_SCALE[autoFxStep.value] : 1);

export function setAutoFxStep(n: number) {
  autoFxStep.value = Math.max(0, Math.min(AUTO_SCALE.length - 1, n));
  try {
    if (autoFxStep.value) localStorage.setItem(KEY, String(autoFxStep.value));
    else localStorage.removeItem(KEY);
  } catch { /* 存不下就只在这次生效 */ }
}

/** 降档时的提示（Board 里接成 toast；测试里可以换掉） */
export let onAutoFx: ((step: number) => void) | null = null;
export const setOnAutoFx = (f: ((step: number) => void) | null) => { onAutoFx = f; };

const WINDOW_MS = 5000;
const SLOW_MS = 32;
const GAP_MS = 250;
const COOLDOWN_MS = 10000;
let last = 0;
let winStart = 0;
let frames = 0;
let lastStep = -Infinity;

/** 一帧画完：ts 是 rAF 的时间戳。连续的帧才算（间隔超过 GAP_MS 说明循环停过或页面隐藏过，重新计时） */
export function noteFrame(ts: number) {
  if (!autoFxOn() || autoFxStep.value >= AUTO_SCALE.length - 1 || (typeof document !== 'undefined' && document.hidden)) {
    last = 0;
    return;
  }
  if (!last || ts - last > GAP_MS || ts < last) {
    last = ts;
    winStart = ts;
    frames = 0;
    return;
  }
  last = ts;
  frames++;
  const span = ts - winStart;
  if (span < WINDOW_MS) return;
  const avg = span / frames;
  winStart = ts;
  frames = 0;
  if (avg <= SLOW_MS || ts - lastStep < COOLDOWN_MS) return;
  lastStep = ts;
  setAutoFxStep(autoFxStep.value + 1);
  onAutoFx?.(autoFxStep.value);
}

/** 测试用：清掉计时状态 */
export function resetAutoFxClock() {
  last = winStart = frames = 0;
  lastStep = -Infinity;
}
