// 偏好设置的迁移：读本地存档时把旧字段换成新字段（纯函数，不碰 DOM，方便测试）
import type { FxPrefs } from './fxlevel';

type Amb = 'full' | 'lite' | 'off' | undefined;

/** 旧的环境特效档位（开 / 简 / 关）对应的 FxPrefs */
export function fxFromAmbient(amb: Amb): FxPrefs {
  return { anim: 1, vfx: 1, items: amb === 'off' ? { ambient: 0, night: 0 } : amb === 'lite' ? { ambient: 0.4 } : {} };
}

const clamp01 = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : d);

/** 版图相关的旧字段 */
interface BoardPrefs {
  boardStyle?: 'classic' | 'redrawn';
  boardScene?: string;
  boardPlaceholder?: boolean;
}

/**
 * 迁移规则：
 * - ambient（开 / 简 / 关）→ fx（已有 fx 时以 fx 为准），然后去掉 ambient；
 * - fx 里的数值夹到 0–1，不是数字的分项丢掉；
 * - boardScene（旧版按版图选风景）：'classic' 占位 → boardPlaceholder（开发模式的调试开关），指定的候选不再保留（画风改由成就奖励决定），然后去掉 boardScene；
 * - boardStyle 不是 'classic' / 'redrawn' 的去掉（回到缺省的重绘）；
 * - 其余字段原样保留。
 */
export function migratePrefs<T extends { ambient?: Amb; fx?: FxPrefs } & BoardPrefs>(raw: T): { prefs: T; changed: boolean } {
  const p = { ...raw };
  let changed = false;
  if ('boardScene' in p) {
    if (p.boardScene === 'classic') p.boardPlaceholder = true;
    delete p.boardScene;
    changed = true;
  }
  if ('boardStyle' in p && p.boardStyle !== 'classic' && p.boardStyle !== 'redrawn') {
    delete p.boardStyle;
    changed = true;
  }
  if ('ambient' in p) {
    if (!p.fx && p.ambient) p.fx = fxFromAmbient(p.ambient);
    delete p.ambient;
    changed = true;
  }
  if (p.fx) {
    const items: FxPrefs['items'] = {};
    for (const [k, v] of Object.entries(p.fx.items ?? {})) if (typeof v === 'number' && Number.isFinite(v)) items[k as keyof FxPrefs['items']] = clamp01(v, 1);
    const fx: FxPrefs = { anim: clamp01(p.fx.anim, 1), vfx: clamp01(p.fx.vfx, 1), items };
    if (JSON.stringify(fx) !== JSON.stringify(p.fx)) changed = true;
    p.fx = fx;
  }
  return { prefs: p, changed };
}
