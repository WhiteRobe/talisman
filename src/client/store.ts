import { signal } from '@preact/signals';
import type { Me } from '../shared/protocol';
import type { AskPrefs } from './game/autoskip';
import { migratePrefs } from './prefs-migrate';

export const me = signal<Me | null | undefined>(undefined);

export type Route =
  | { name: 'home' }
  | { name: 'play' }
  | { name: 'offline'; id: string }
  | { name: 'online' }
  | { name: 'room'; id: string }
  | { name: 'rules' }
  | { name: 'cards' }
  | { name: 'stats' }
  | { name: 'achievements' }
  | { name: 'vault' }
  | { name: 'shop' }
  | { name: 'rank' }
  | { name: 'look' }
  | { name: 'replay'; id: string }
  | { name: 'tutorial' };

function parse(h: string): Route {
  const p = h.replace(/^#\/?/, '').split('/');
  if (p[0] === 'offline' && p[1]) return { name: 'offline', id: p[1] };
  if (p[0] === 'play') return { name: 'play' };
  if (p[0] === 'online') return { name: 'online' };
  if (p[0] === 'room' && p[1]) return { name: 'room', id: p[1] };
  if (p[0] === 'rules') return { name: 'rules' };
  if (p[0] === 'cards') return { name: 'cards' };
  if (p[0] === 'stats') return { name: 'stats' };
  if (p[0] === 'achievements') return { name: 'achievements' };
  if (p[0] === 'vault') return { name: 'vault' };
  if (p[0] === 'shop') return { name: 'shop' };
  if (p[0] === 'rank') return { name: 'rank' };
  if (p[0] === 'look') return { name: 'look' };
  if (p[0] === 'tutorial') return { name: 'tutorial' };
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
  /** 动画速度：1 正常，0.5 快，0 无动画 */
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
  /** 旧版的版图环境特效档位（开 / 简 / 关）。已由 fx 取代：读取时迁移到 fx，fxPrefs() 也兼容读取 */
  ambient?: 'full' | 'lite' | 'off';
  /** 响应类询问的自动跳过：全局档位 + 按来源（卡牌 / 能力）单独设置；缺省“有意义时询问” */
  ask?: AskPrefs;
  /** 版图棋子：立牌（默认）或圆形头像 */
  tokenStyle?: 'standee' | 'disc';
  /** 动画 / 特效的开关与强度（见 fxlevel.ts；缺省为标准预设） */
  fx?: import('./fxlevel').FxPrefs;
  /** 单机 AI 是否在托盘上演示它面前的选项和它的选择（缺省开；关掉时仍等动画放完再走） */
  aiDemo?: boolean;
  /** 只有一个选项、选了也不会错过什么的询问自动确认（缺省开） */
  autoSingle?: boolean;
  /** 悔棋前要再点一次确认（缺省关） */
  undoConfirm?: boolean;
  /**
   * 版图风格：重绘（缺省；Codex 重画的整块连续风景 + 细金格线 + 代码排的中文名牌；风景没画好的版图退回经典）/ 经典（原版扫描图，要在设置里手动选）。
   * 重绘用哪种画风（晨雾 / 暖阳 / 秋色）是成就奖励，存在外观装备里（equip.board），不在这里
   */
  boardStyle?: 'classic' | 'redrawn';
  /** 旧版按版图选的风景（'scene-a' 等 / 'classic' 占位）。已由版图画风奖励取代：读取时迁移（占位 → boardPlaceholder），然后去掉 */
  boardScene?: string;
  /** 开发模式的调试开关：重绘版图用经典底图当风景占位，只看格线和名牌（正式环境忽略） */
  boardPlaceholder?: boolean;
  /** 卡顿时自动降低特效强度（缺省开；见 autofx.ts） */
  autoFx?: boolean;
  /** 悬停卡牌的放大倍数（缺省 1） */
  hoverZoom?: number;
  /** 日志字号（px，缺省 12.5） */
  logFont?: number;
  /** 界面整体缩放（左右两栏、右下角菜单、各页面；版图本身不缩放），缺省 1 */
  uiScale?: number;
  /** 高对比配色 */
  contrast?: boolean;
  /** 色弱友好：座位颜色换一组，阵营 / 力量 / 技巧 / 增减加形状提示 */
  cbSafe?: boolean;
  /** 推荐选项（新手辅助）：缺省时没走完教学关第一章就开、走完就关（见 recommendOn） */
  recommend?: boolean;
  /** 落点风险预览：移动选目的地时，格子信息卡里的“如果停在这里”（缺省开） */
  landing?: boolean;
  /** 与你有关的结算（自己的战斗、抽牌、有后果的掷骰、自己的关键事件缎带）：'click' 停在结果帧上点击后才消失（缺省）；数字 = 停留这么多秒后自动消失（见 game/fx/hold） */
  holdMine?: 'click' | number;
  /** 术语解释：卡牌、日志、托盘问句、格子信息卡、手册里的术语加下划线，悬停看解释（缺省开） */
  terms?: boolean;
}
const PREF_KEY = 'tl.prefs.v1';
function loadPrefs(): Prefs {
  let raw: Partial<Prefs> = {};
  try {
    raw = JSON.parse(localStorage.getItem(PREF_KEY) || '{}') as Partial<Prefs>;
  } catch {
    raw = {};
  }
  const { prefs: p, changed } = migratePrefs(raw);
  const out: Prefs = { speed: 1, sound: true, ...p };
  if (changed) localStorage.setItem(PREF_KEY, JSON.stringify(out));
  return out;
}
export const prefs = signal<Prefs>(loadPrefs());
export function setPrefs(p: Partial<Prefs>) {
  prefs.value = { ...prefs.value, ...p };
  localStorage.setItem(PREF_KEY, JSON.stringify(prefs.value));
}
