// 设置面板的基础控件：一行设置、分段选择、开关、滑条、动画 / 特效分项（开关 + 强度滑条）
import type { ComponentChildren } from 'preact';
import { ANIM_KEYS, fxItem, fxLevel, fxPrefs, setFx, type FxKey, FX_DEFAULT } from '../fxlevel';

/** 一行：左边名称和说明，右边控件 */
export function Row({ label, hint, children, wide, dim }: { label: ComponentChildren; hint?: ComponentChildren; children: ComponentChildren; wide?: boolean; dim?: boolean }) {
  return (
    <div class={`st-row2 ${wide ? 'wide' : ''} ${dim ? 'dim' : ''}`}>
      <div class="st-label">
        <b>{label}</b>
        {hint && <small>{hint}</small>}
      </div>
      <div class="st-ctl">{children}</div>
    </div>
  );
}

/** 小节标题 */
export function Sec({ title, children }: { title: string; children?: ComponentChildren }) {
  return (
    <section class="st-sec">
      <h3 class="st-h"><span>{title}</span></h3>
      {children}
    </section>
  );
}

/** 分段选择；list 的第三项是悬停说明，第四项为 true 时禁用 */
export function Seg<T extends string | number>({ value, list, set, label }: { value: T; list: [T, ComponentChildren, string?, boolean?][]; set: (v: T) => void; label?: string }) {
  return (
    <span class="st-seg" role="radiogroup" aria-label={label}>
      {list.map(([v, l, t, off]) => (
        <button type="button" role="radio" aria-checked={v === value} class={v === value ? 'on' : ''} title={t} disabled={off} onClick={() => set(v)}>{l}</button>
      ))}
    </span>
  );
}

/** 开关 */
export function Toggle({ on, set, label }: { on: boolean; set: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} class={`st-toggle ${on ? 'on' : ''}`} onClick={() => set(!on)}>
      <i />
      <span>{on ? '开' : '关'}</span>
    </button>
  );
}

/** 滑条（拖动时即时生效）；fmt 是右边显示的数值 */
export function Slider({ value, min = 0, max = 1, step = 0.05, set, fmt, disabled, label }: {
  value: number; min?: number; max?: number; step?: number; set: (v: number) => void; fmt?: (v: number) => string; disabled?: boolean; label?: string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <span class={`st-slider ${disabled ? 'off' : ''}`}>
      <input type="range" min={min} max={max} step={step} value={value} disabled={disabled} aria-label={label}
        style={{ '--p': `${pct}%` } as Record<string, string>}
        onInput={(e) => set(Number((e.target as HTMLInputElement).value))} />
      <em>{fmt ? fmt(value) : `${Math.round(value * 100)}%`}</em>
    </span>
  );
}

export const pct = (v: number) => `${Math.round(v * 100)}%`;

/** 开关打开时恢复到的强度：关之前的值记在这里，没有就用缺省 */
const lastOn: Partial<Record<FxKey, number>> = {};

/**
 * 动画 / 特效的一项：开关 + 强度滑条（分项值 0–1）；右边小字是乘上大类总强度后的实际强度。
 * onChange：改完之后的回调（预览用，参数是新的实际强度）
 */
export function FxRow({ k, label, onChange, extra }: { k: FxKey; label: string; onChange?: (lv: number) => void; extra?: ComponentChildren }) {
  const p = fxPrefs();
  const v = fxItem(k, p);
  const on = v > 0;
  const eff = fxLevel(k);
  const total = k in ANIM_KEYS ? p.anim : p.vfx;
  const set = (x: number) => {
    if (x > 0) lastOn[k] = x;
    setFx({ items: { [k]: x } });
    onChange?.(fxLevel(k));
  };
  return (
    <Row label={label} hint={on && Math.abs(eff - v) > 0.005 ? `实际 ${pct(eff)}（× 总强度 ${pct(total)}）` : undefined} dim={!on}>
      {extra}
      <Toggle on={on} label={label} set={(t) => {
        if (!t) lastOn[k] = v;
        set(t ? lastOn[k] || FX_DEFAULT[k] || 1 : 0);
      }} />
      <Slider value={v} set={set} disabled={!on} label={`${label}强度`} />
    </Row>
  );
}
