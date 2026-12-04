// 设置面板的全局状态：开在哪一页、倍速档位、新手引导的重置。对局里的齿轮、首页、托盘的“已自动跳过”提示都从这里打开面板
import { signal } from '@preact/signals';
import { prefs, setPrefs } from '../store';

export type SettingsTab = 'play' | 'anim' | 'vfx' | 'view' | 'look' | 'sound' | 'ui';
export const TABS: [SettingsTab, string, string][] = [
  ['play', '游戏性', '♞'],
  ['anim', '动画', '⟳'],
  ['vfx', '特效', '✦'],
  ['view', '画面', '◈'],
  ['look', '装扮', '♛'],
  ['sound', '声音', '♪'],
  ['ui', '界面', '☰'],
];

/** 面板开着时是哪一页；null = 关着 */
export const settingsTab = signal<SettingsTab | null>(null);
/** 上次看的那页（再打开时回到这里） */
let lastTab: SettingsTab = 'play';
export function openSettings(tab?: SettingsTab) {
  settingsTab.value = tab ?? lastTab;
  lastTab = settingsTab.value;
}
export function closeSettings() {
  if (settingsTab.value) lastTab = settingsTab.value;
  settingsTab.value = null;
}

/** 新手引导“已看过的提示”的存储位置（Board 读，设置面板重置） */
export const TIPS_KEY = 'tl.tips.v1';
/** 每次重置加一：Board 据此重新读取已看过的提示 */
export const tipsEpoch = signal(0);
export function resetTips() {
  localStorage.removeItem(TIPS_KEY);
  tipsEpoch.value++;
}

/** 倍速：prefs.speed 是动画 / AI 等待时间的倍数，越小越快，0 = 无动画（不播放任何动画）；
 *  超级快进 ♾️ 用单独的 prefs.turbo 表示（speed 固定为 ×3 的 0.33，真人自己的动画按它播，AI 行动一路快进） */
export const SPEEDS: { sp: number; turbo?: boolean; label: string }[] = [
  { sp: 1, label: '×1' }, { sp: 0.67, label: '×1.5' }, { sp: 0.5, label: '×2' }, { sp: 0.33, label: '×3' }, { sp: 0.33, turbo: true, label: '♾️' }, { sp: 0, label: '无动画' },
];
export const speedIdx = () => {
  const { speed, turbo } = prefs.value;
  const i = SPEEDS.findIndex((x) => Math.abs(x.sp - speed) < 0.01 && !!x.turbo === (!!turbo && speed > 0));
  return i < 0 ? 0 : i;
};
export const setSpeed = (i: number) => setPrefs({ speed: SPEEDS[i].sp, turbo: !!SPEEDS[i].turbo });
export const nextSpeed = () => setSpeed((speedIdx() + 1) % SPEEDS.length);
export const speedLabel = () => SPEEDS[speedIdx()].label;
export const speedHint = (i: number) => (SPEEDS[i].turbo ? '超级快进：跳过 AI 的动画，直到需要你决定' : SPEEDS[i].sp ? `动画 ${SPEEDS[i].label}` : '无动画：不播放任何动画');
