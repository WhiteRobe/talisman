// 全站共用的基础控件：分段按钮、滑块开关、数量步进器、胶囊勾选。
// 同一类控件只用这一套，样式在 styles.css 的“共用控件”一节：深色页面用深色皮，设置面板、快捷面板这类羊皮纸面板里自动换成浅色皮。
import type { ComponentChildren } from 'preact';
import { AI_LEVEL_META, aiLevelOf, nextAiLevel, type AiLevel } from '../../shared/ai-level';

/** 分段按钮（单选）；list 的第三项是悬停说明，第四项为 true 时禁用。small：紧凑一号；wrap：选项多时换行、上下留白 */
export function Seg<T extends string | number>({ value, list, set, label, disabled, small, wrap }: {
  value: T; list: [T, ComponentChildren, string?, boolean?][]; set: (v: T) => void; label?: string; disabled?: boolean; small?: boolean; wrap?: boolean;
}) {
  return (
    <span class={`seg${small ? ' small' : ''}${wrap ? ' wrap' : ''}`} role="radiogroup" aria-label={label}>
      {list.map(([v, l, t, off]) => (
        <button type="button" role="radio" aria-checked={v === value} class={v === value ? 'on' : ''} title={t} disabled={disabled || off} onClick={() => set(v)}>{l}</button>
      ))}
    </span>
  );
}

/** 滑块开关；children 是开关右边的说明文字（点文字也能切换），不给时显示“开 / 关” */
export function Toggle({ on, set, label, disabled, children }: { on: boolean; set: (v: boolean) => void; label?: string; disabled?: boolean; children?: ComponentChildren }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} class={`toggle ${on ? 'on' : ''}${children ? ' labeled' : ''}`} onClick={() => set(!on)}>
      <i />
      <span>{children ?? (on ? '开' : '关')}</span>
    </button>
  );
}

/** 数量步进器：“－ 4 ＋” */
export function Stepper({ value, min, max, set, label, disabled }: { value: number; min: number; max: number; set: (v: number) => void; label?: string; disabled?: boolean }) {
  return (
    <div class="stepper" role="group" aria-label={label}>
      <button type="button" class="btn small" aria-label={label ? `${label}减一` : '减一'} disabled={disabled || value <= min} onClick={() => set(value - 1)}>－</button>
      <span aria-live="polite">{value}</span>
      <button type="button" class="btn small" aria-label={label ? `${label}加一` : '加一'} disabled={disabled || value >= max} onClick={() => set(value + 1)}>＋</button>
    </div>
  );
}

/** 胶囊勾选：点一下开 / 关（不传 on 时是普通的胶囊按钮，比如“按建议打开”） */
export function Chip({ on, onClick, title, small, class: cls, children }: { on?: boolean; onClick: () => void; title?: string; small?: boolean; class?: string; children: ComponentChildren }) {
  return (
    <button type="button" class={`chip${small ? ' small' : ''}${on ? ' on' : ''}${cls ? ' ' + cls : ''}`} aria-pressed={on === undefined ? undefined : on} title={title} onClick={onClick}>{children}</button>
  );
}

/** AI 档位：图标 + 短名的小胶囊，点一下在 🌱 新手 / ⚔️ 冒险者 之间切换；悬停一句说明。不给 set 时只显示 */
export function AiLevelPick({ value, set }: { value: AiLevel | undefined; set?: (v: AiLevel) => void }) {
  const lv = aiLevelOf(value);
  const m = AI_LEVEL_META[lv];
  const tip = set ? `${m.tip}（点击切换为${AI_LEVEL_META[nextAiLevel(lv)].name}）` : m.tip;
  return (
    <button type="button" class={`ai-lv ai-lv-${lv}`} title={tip} aria-label={`AI 难度：${m.name}`} disabled={!set} onClick={() => set?.(nextAiLevel(lv))}>
      <i aria-hidden="true">{m.icon}</i>{m.name}
    </button>
  );
}
