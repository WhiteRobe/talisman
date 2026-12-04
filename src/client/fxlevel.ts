// 动画 / 特效的开关与强度：设置面板写，各动画、特效读。
// 每一项是 0–1 的强度（0 = 关），实际强度 = 分项 × 所属大类的总强度。缺省值即“标准”预设。
import { prefs, setPrefs } from './store';
import { fxFromAmbient } from './prefs-migrate';
import { autoFxScale } from './autofx';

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
  morph: '变身（蟾蜍 / 狼化 / 变形）',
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
  ambient: 1, night: 1, spells: 1, rare: 1, weather: 0.8, focus: 0.7, glow: 0.8, parallax: 0.5, cinematic: 1, morph: 1,
};

/** 一键预设 */
export const FX_PRESETS: Record<'perf' | 'standard' | 'lavish', FxPrefs> = {
  // 性能：战斗动画落在“简洁”档（0.6 × 0.6 = 0.36）
  perf: { anim: 0.6, vfx: 0.3, items: { fight: 0.6, shake: 0, cardTilt: 0, parallax: 0, focus: 0, glow: 0, weather: 0, ambient: 0.4 } },
  standard: { anim: 1, vfx: 1, items: {} },
  lavish: { anim: 1, vfx: 1, items: { shake: 1, weather: 1, focus: 1, glow: 1, parallax: 1 } },
};

const isAnim = (k: FxKey): k is AnimKey => k in ANIM_KEYS;

/** 当前的 FxPrefs（兼容旧的 ambient 开 / 简 / 关） */
export function fxPrefs(): FxPrefs {
  const p = prefs.value.fx;
  if (p) return p;
  return fxFromAmbient(prefs.value.ambient);
}

/**
 * 某一项此刻的强度 0–1：分项 × 大类总强度。动画类在“关动画”（speed 0）时恒为 0。
 * 用法：`const k = fxLevel('shake'); if (!k) return; amplitude *= k;`
 */
export function fxLevel(key: FxKey): number {
  if (isAnim(key) && !prefs.value.speed) return 0;
  const p = fxPrefs();
  const item = p.items[key] ?? FX_DEFAULT[key];
  // 特效类再乘自动降档的系数（卡顿时 1 → 0.6 → 0.3，见 autofx.ts；动画类不动）
  return Math.max(0, Math.min(1, item * (isAnim(key) ? p.anim : p.vfx * autoFxScale())));
}

/** 是否开启（强度 > 0） */
export const fxOn = (key: FxKey) => fxLevel(key) > 0;

export function setFx(patch: Partial<FxPrefs>) {
  const cur = fxPrefs();
  setPrefs({ fx: { ...cur, ...patch, items: { ...cur.items, ...(patch.items ?? {}) } }, ambient: undefined });
}

export type FxPreset = keyof typeof FX_PRESETS;

/** 套用一键预设（整套替换，不和当前的分项合并） */
export function applyFxPreset(name: FxPreset) {
  const p = FX_PRESETS[name];
  setPrefs({ fx: { anim: p.anim, vfx: p.vfx, items: { ...p.items } }, ambient: undefined });
}

/** 某一大类恢复默认（总强度 1、分项回到 FX_DEFAULT），另一类不动 */
export function resetFx(kind: 'anim' | 'vfx') {
  const cur = fxPrefs();
  const items = Object.fromEntries(Object.entries(cur.items).filter(([k]) => isAnim(k as FxKey) !== (kind === 'anim')));
  setPrefs({ fx: { ...cur, [kind]: 1, items }, ambient: undefined });
}

/** 分项在 FxPrefs 里的值（未单独设置时取 FX_DEFAULT） */
export const fxItem = (key: FxKey, p: FxPrefs = fxPrefs()) => p.items[key] ?? FX_DEFAULT[key];

/** 当前设置正好等于哪个预设（逐项比较实际强度）；都不是返回 null */
export function fxPresetOf(p: FxPrefs = fxPrefs()): FxPreset | null {
  const eff = (x: FxPrefs, k: FxKey) => Math.min(1, fxItem(k, x) * (isAnim(k) ? x.anim : x.vfx));
  const keys = [...Object.keys(ANIM_KEYS), ...Object.keys(VFX_KEYS)] as FxKey[];
  for (const name of Object.keys(FX_PRESETS) as FxPreset[]) {
    if (keys.every((k) => Math.abs(eff(p, k) - eff(FX_PRESETS[name], k)) < 0.011)) return name;
  }
  return null;
}

/** 战斗动画的档位（由 fight 的实际强度换算）：电影 / 标准 / 简洁 / 关 */
export type FightTier = 'cinema' | 'standard' | 'simple' | 'off';
/** 档位、名称、设成这一档时的实际强度 */
export const FIGHT_TIERS: [FightTier, string, number][] = [['cinema', '电影', 1], ['standard', '标准', 0.65], ['simple', '简洁', 0.3], ['off', '关', 0]];
/** 各档的实际强度下限（动画总强度低于它时这一档够不着） */
export const FIGHT_TIER_MIN: Record<FightTier, number> = { cinema: 0.85, standard: 0.45, simple: 0.0001, off: 0 };
export function fightTier(lv = fxLevel('fight')): FightTier {
  if (lv <= 0) return 'off';
  if (lv < FIGHT_TIER_MIN.standard) return 'simple';
  if (lv < FIGHT_TIER_MIN.cinema) return 'standard';
  return 'cinema';
}
/** 设成某一档：按动画总强度反推分项，让实际强度落在这一档 */
export function setFightTier(t: FightTier) {
  const target = FIGHT_TIERS.find((x) => x[0] === t)![2];
  const total = fxPrefs().anim || 1;
  setFx({ items: { fight: Math.min(1, target / total) } });
}
