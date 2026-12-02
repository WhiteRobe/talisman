// 把界面类设置同步到页面上：缩放、日志字号、高对比 / 色弱友好配色，以及几项纯 CSS 实现的动效强度
// （光晕、卡牌悬停、回合横幅）。在入口处 import 一次即可，prefs 一变就自动更新。
import { effect } from '@preact/signals';
import { SEAT_COLORS } from '../art';
import { fxLevel } from '../fxlevel';
import { prefs } from '../store';

/** 默认的座位颜色 */
export const SEAT_DEFAULT = [...SEAT_COLORS];
/** 色弱友好的座位颜色（Okabe–Ito 色板：朱红、蓝、蓝绿、黄、红紫、天蓝，红绿色弱也分得开） */
export const SEAT_CB = ['#d55e00', '#0072b2', '#009e73', '#f0e442', '#cc79a7', '#56b4e9'];
/** 每个座位配一个形状，色弱友好模式下和颜色一起显示 */
export const SEAT_SHAPES = ['●', '▲', '■', '◆', '★', '⬟'];

export const UI_SCALE = { min: 0.8, max: 1.3, def: 1 };
export const LOG_FONT = { min: 11, max: 17, def: 12.5 };
export const HOVER_ZOOM = { min: 1, max: 1.8, def: 1 };

export function applyPrefs() {
  const p = prefs.value;
  const root = document.documentElement;
  const z = Math.max(UI_SCALE.min, Math.min(UI_SCALE.max, p.uiScale ?? 1));
  root.style.setProperty('--uiz', String(z));
  root.classList.toggle('uiz', Math.abs(z - 1) > 0.001);
  root.style.setProperty('--log-fs', `${p.logFont ?? LOG_FONT.def}px`);
  root.classList.toggle('hc', !!p.contrast);
  root.classList.toggle('cb', !!p.cbSafe);
  // 座位颜色：原地替换数组内容，所有读 SEAT_COLORS 的地方下次渲染就换成新的一组
  SEAT_COLORS.splice(0, SEAT_COLORS.length, ...(p.cbSafe ? SEAT_CB : SEAT_DEFAULT));
  for (let i = 0; i < SEAT_COLORS.length; i++) root.style.setProperty(`--seat-${i}`, SEAT_COLORS[i]);
  // CSS 里的动效：0 时整个关掉，中间值通过变量调幅度
  const glow = fxLevel('glow'), tilt = fxLevel('cardTilt'), turn = fxLevel('turn'), herald = fxLevel('herald');
  root.style.setProperty('--fx-glow', String(glow));
  root.style.setProperty('--fx-tilt', String(tilt));
  root.style.setProperty('--fx-turn', String(turn));
  root.style.setProperty('--fx-herald', String(herald));
  root.classList.toggle('fx-noglow', !glow);
  root.classList.toggle('fx-notilt', !tilt);
  root.classList.toggle('fx-noturn', !turn);
}

if (typeof document !== 'undefined') effect(applyPrefs);
