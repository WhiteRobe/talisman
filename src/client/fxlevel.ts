// 动画 / 特效的开关与强度：设置面板写，各动画、特效读。
// 每一项是 0–1 的强度（0 = 关），实际强度 = 分项 × 所属大类的总强度。缺省值即“标准”预设。
import { prefs, setPrefs } from './store';

/** 动画类（与倍速配合：倍速管快慢，这里管有没有、多夸张） */
export const ANIM_KEYS = {
  dice: '掷骰（3D 骰子）',
  cardFly: '抽牌 / 卡牌飞行',
  statFly: '属性飞向角色卡',
  fight: '战斗动画',
  turn: '回合切换',
  shake: '屏幕震动',
  herald: '关键事件缎带',
  cardTilt: '卡牌悬停倾斜与反光',
  token: '棋子移动与落地',
  numbers: '数值滚动',
  press: '按钮按下反馈（墨迹 / 金粉）',
  paper: '面板与弹窗的纸张展开',
} as const;

/** 特效类 */
export const VFX_KEYS = {
  ambient: '环境氛围（粒子）',
  night: '昼夜光影',
  spells: '法术光效',
  rare: '稀有时刻（护符、王冠、结局）',
  weather: '天气',
  focus: '战斗焦点（虚化 / 暗角）',
  glow: '光晕',
  parallax: '版图视差',
  cinematic: '大场面过场（结局、阵亡）',
} as const;

export type AnimKey = keyof typeof ANIM_KEYS;
export type VfxKey = keyof typeof VFX_KEYS;
export type FxKey = AnimKey | VfxKey;

export interface FxPrefs {
  /** 两个大类的总强度 0–1 */
  anim: number;
  vfx: number;
  /** 分项强度 0–1（缺省见 FX_DEFAULT） */
  items: Partial<Record<FxKey, number>>;
}

/** 标准预设的分项强度 */
export const FX_DEFAULT: Record<FxKey, number> = {
  dice: 1, cardFly: 1, statFly: 1, fight: 1, turn: 1, shake: 0.6, herald: 1, cardTilt: 1, token: 1, numbers: 1, press: 1, paper: 1,
  ambient: 1, night: 1, spells: 1, rare: 1, weather: 0.8, focus: 0.7, glow: 0.8, parallax: 0.5, cinematic: 1,
};

/** 一键预设 */
export const FX_PRESETS: Record<'perf' | 'standard' | 'lavish', FxPrefs> = {
  perf: { anim: 0.6, vfx: 0.3, items: { shake: 0, cardTilt: 0, parallax: 0, focus: 0, glow: 0, weather: 0, ambient: 0.4 } },
  standard: { anim: 1, vfx: 1, items: {} },
  lavish: { anim: 1, vfx: 1, items: { shake: 1, weather: 1, focus: 1, glow: 1, parallax: 1 } },
};

const isAnim = (k: FxKey): k is AnimKey => k in ANIM_KEYS;

/** 当前的 FxPrefs（兼容旧的 ambient 开 / 简 / 关） */
export function fxPrefs(): FxPrefs {
  const p = prefs.value.fx;
  if (p) return p;
  const amb = prefs.value.ambient;
  return { anim: 1, vfx: 1, items: amb === 'off' ? { ambient: 0, night: 0 } : amb === 'lite' ? { ambient: 0.4 } : {} };
}

/**
 * 某一项此刻的强度 0–1：分项 × 大类总强度。动画类在“关动画”（speed 0）时恒为 0。
 * 用法：`const k = fxLevel('shake'); if (!k) return; amplitude *= k;`
 */
export function fxLevel(key: FxKey): number {
  if (isAnim(key) && !prefs.value.speed) return 0;
  const p = fxPrefs();
  const item = p.items[key] ?? FX_DEFAULT[key];
  return Math.max(0, Math.min(1, item * (isAnim(key) ? p.anim : p.vfx)));
}

/** 是否开启（强度 > 0） */
export const fxOn = (key: FxKey) => fxLevel(key) > 0;

export function setFx(patch: Partial<FxPrefs>) {
  const cur = fxPrefs();
  setPrefs({ fx: { ...cur, ...patch, items: { ...cur.items, ...(patch.items ?? {}) } } });
}
