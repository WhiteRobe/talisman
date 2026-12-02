import { signal } from '@preact/signals';
import type { Me } from '../shared/protocol';
import type { AskPrefs } from './game/autoskip';

export const me = signal<Me | null | undefined>(undefined);

export type Route =
  | { name: 'home' }
  | { name: 'offline'; id: string }
  | { name: 'online' }
  | { name: 'room'; id: string }
  | { name: 'rules' }
  | { name: 'cards' }
  | { name: 'stats' }
  | { name: 'replay'; id: string };

function parse(h: string): Route {
  const p = h.replace(/^#\/?/, '').split('/');
  if (p[0] === 'offline' && p[1]) return { name: 'offline', id: p[1] };
  if (p[0] === 'online') return { name: 'online' };
  if (p[0] === 'room' && p[1]) return { name: 'room', id: p[1] };
  if (p[0] === 'rules') return { name: 'rules' };
  if (p[0] === 'cards') return { name: 'cards' };
  if (p[0] === 'stats') return { name: 'stats' };
  if (p[0] === 'replay' && p[1]) return { name: 'replay', id: decodeURIComponent(p[1]) };
  return { name: 'home' };
}

export const route = signal<Route>(parse(location.hash));
window.addEventListener('hashchange', () => (route.value = parse(location.hash)));

export function go(path: string) {
  location.hash = path;
}

export const toastMsg = signal<string | null>(null);
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(msg: string) {
  toastMsg.value = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastMsg.value = null), 2800);
}

/** 界面设置（本地保存） */
export interface Prefs {
  /** 动画速度：1 正常，0.5 快，0 关闭 */
  speed: number;
  /** 超级快进（♾️）：开着时 speed 固定为 0.33（×3，真人自己的动画按它播），AI 行动一路快进、不播动画 */
  turbo?: boolean;
  sound: boolean;
  /** 各块版图的旋转（顺时针 90° 的次数） */
  rot?: Record<string, number>;
  /** 新手引导（默认开启） */
  tutorial?: boolean;
  /** 版图镜头：follow 跟随正在操作的角色；lock 固定在玩家自己调好的位置 */
  camMode?: 'follow' | 'lock';
  /** 锁定时各块版图（含旋转方向）的镜头 */
  cams?: Record<string, { z: number; cx: number; cy: number }>;
  /** 左栏用紧凑角色条（默认）还是完整角色卡 */
  compactPlayers?: boolean;
  /** 右侧日志栏是否收起 */
  logClosed?: boolean;
  /** 版图环境特效（氛围粒子、血月夜色）：开 / 简 / 关，缺省开 */
  ambient?: 'full' | 'lite' | 'off';
  /** 响应类询问的自动跳过：全局档位 + 按来源（卡牌 / 能力）单独设置；缺省“有意义时询问” */
  ask?: AskPrefs;
  /** 版图棋子：立牌（默认）或圆形头像 */
  tokenStyle?: 'standee' | 'disc';
  /** 动画 / 特效的开关与强度（见 fxlevel.ts；缺省为标准预设） */
  fx?: import('./fxlevel').FxPrefs;
}
const PREF_KEY = 'tl.prefs.v1';
export const prefs = signal<Prefs>({ speed: 1, sound: true, ...(JSON.parse(localStorage.getItem(PREF_KEY) || '{}') as Partial<Prefs>) });
export function setPrefs(p: Partial<Prefs>) {
  prefs.value = { ...prefs.value, ...p };
  localStorage.setItem(PREF_KEY, JSON.stringify(prefs.value));
}
