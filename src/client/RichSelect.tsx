// 带说明的下拉选择：左边分组列表，右边说明随鼠标 / 方向键移动即时切换（不用等悬停）。
// 替代原生 <select>：原生下拉没法定制样式，option 的 title 也要停很久才出提示。
import { useEffect, useRef, useState } from 'preact/hooks';

export interface RichOption {
  value: string;
  label: string;
  /** 分组标题（相邻同组的选项归在一起） */
  group?: string;
  /** 右侧说明 */
  desc?: string;
  /** 说明里的副标题（例如所属扩展） */
  sub?: string;
  icon?: string;
}

export function RichSelect({ value, options, onChange, placeholder = '请选择', disabled, title }: {
  value: string;
  options: RichOption[];
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
  /** 说明面板的标题（缺省用选项名） */
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const [hot, setHot] = useState(0);
  const [up, setUp] = useState(false);
  const [room, setRoom] = useState(440);
  const wrap = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const cur = options.find((o) => o.value === value);
  const shown = options[hot] ?? cur;
  // 没有任何说明时只显示列表
  const plain = !options.some((o) => o.desc);

  const show = () => {
    if (disabled) return;
    setHot(Math.max(0, options.findIndex((o) => o.value === value)));
    // 下方放不下就向上展开
    const r = wrap.current?.getBoundingClientRect();
    const below = r ? innerHeight - r.bottom - 14 : 440;
    const above = r ? r.top - 14 : 0;
    const goUp = below < 360 && above > below;
    setUp(goUp);
    setRoom(Math.max(200, Math.min(440, goUp ? above : below)));
    setOpen(true);
  };
  const pick = (i: number) => {
    const o = options[i];
    if (o) onChange(o.value);
    setOpen(false);
  };

  // 点外面关闭
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener('pointerdown', down, true);
    return () => removeEventListener('pointerdown', down, true);
  }, [open]);
  // 高亮项保持在可见范围内
  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-i="${hot}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, hot]);

  const onKey = (e: KeyboardEvent) => {
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); show(); }
      return;
    }
    if (e.key === 'ArrowDown') setHot((h) => Math.min(options.length - 1, h + 1));
    else if (e.key === 'ArrowUp') setHot((h) => Math.max(0, h - 1));
    else if (e.key === 'Enter' || e.key === ' ') pick(hot);
    else if (e.key === 'Escape') setOpen(false);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div class={`rsel ${open ? 'open' : ''} ${disabled ? 'disabled' : ''}`} ref={wrap} onKeyDown={onKey}>
      <button type="button" class="rsel-btn" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} onClick={() => (open ? setOpen(false) : show())}>
        {cur?.icon && <i class="rsel-ic">{cur.icon}</i>}
        <span class="rsel-cur">{cur ? (cur.group && !cur.label.startsWith(cur.group) ? <><small>{cur.group} · </small>{cur.label}</> : cur.label) : placeholder}</span>
        <i class="rsel-caret">▾</i>
      </button>
      {open && (
        <div class={`rsel-pop ${up ? 'up' : ''} ${plain ? 'plain' : ''}`} role="listbox" style={{ maxHeight: `${room}px` }}>
          <div class="rsel-list" ref={list}>
            {options.map((o, i) => (
              <>
                {o.group && o.group !== options[i - 1]?.group && <div class="rsel-group">{o.group}</div>}
                <div data-i={i} role="option" aria-selected={o.value === value}
                  class={`rsel-opt ${i === hot ? 'hot' : ''} ${o.value === value ? 'sel' : ''}`}
                  onPointerEnter={() => setHot(i)} onClick={() => pick(i)}>
                  {o.icon && <i class="rsel-ic">{o.icon}</i>}
                  <span>{o.label}</span>
                  {o.value === value && <i class="rsel-tick">✓</i>}
                </div>
              </>
            ))}
          </div>
          {shown && !plain && (
            <div class="rsel-detail" key={shown.value}>
              {shown.sub && <small class="rsel-sub">{shown.sub}</small>}
              <b class="rsel-title">{title && shown === cur ? title : shown.label}</b>
              <div class="rsel-orn">❦</div>
              <p>{shown.desc || '暂无说明。'}</p>
              {shown.value !== value && <span class="rsel-hint">点击选择</span>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
