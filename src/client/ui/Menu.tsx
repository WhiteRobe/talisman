// 下拉操作菜单：“⋯”按钮点开一列操作，每一项都写成“图标 + 文字”（悬停提示只做补充说明）。
// 点外面、按 Esc、选了某一项都会合上；下方放不下时向上展开。首页存档的“⋯”、存档区的“⋯ 管理”共用
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';

export interface MenuItem {
  icon: string;
  label: string;
  onClick: () => void;
  /** 补充说明：显示在文字下面一行 */
  hint?: string;
  /** 删除这类危险操作：红色 */
  danger?: boolean;
  disabled?: boolean;
}

export function Menu({ items, label, title, class: cls, children }: {
  items: MenuItem[];
  /** 按钮的无障碍名称 */
  label: string;
  title?: string;
  class?: string;
  /** 按钮里显示的内容 */
  children: ComponentChildren;
}) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    addEventListener('pointerdown', down, true);
    addEventListener('keydown', key, true);
    // 打开后把焦点放到第一项，方向键 / Tab 可以接着选
    wrap.current?.querySelector<HTMLElement>('.menu-pop button:not(:disabled)')?.focus();
    return () => {
      removeEventListener('pointerdown', down, true);
      removeEventListener('keydown', key, true);
    };
  }, [open]);
  const toggle = (e: MouseEvent) => {
    e.stopPropagation();
    if (!open) {
      const r = wrap.current?.getBoundingClientRect();
      setUp(!!r && innerHeight - r.bottom < 60 + items.length * 46 && r.top > innerHeight - r.bottom);
    }
    setOpen(!open);
  };
  const onKey = (e: KeyboardEvent) => {
    if (!open || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
    const list = [...(wrap.current?.querySelectorAll<HTMLElement>('.menu-pop button:not(:disabled)') ?? [])];
    const i = list.indexOf(document.activeElement as HTMLElement);
    list[(i + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length]?.focus();
    e.preventDefault();
  };
  return (
    <div class={`menu${open ? ' open' : ''}${cls ? ' ' + cls : ''}`} ref={wrap} onKeyDown={onKey}>
      <button type="button" class="menu-btn" aria-haspopup="menu" aria-expanded={open} aria-label={label} title={title} onClick={toggle}>{children}</button>
      {open && (
        <div class={`menu-pop${up ? ' up' : ''}`} role="menu">
          {items.map((it) => (
            <button type="button" role="menuitem" class={it.danger ? 'danger' : ''} disabled={it.disabled} onClick={(e) => { e.stopPropagation(); setOpen(false); it.onClick(); }}>
              <i aria-hidden="true">{it.icon}</i>
              <span>{it.label}{it.hint && <small>{it.hint}</small>}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
