// 术语悬停解释：把一段文字里的游戏术语加上细虚线下划线，悬停弹出一句解释，点一下翻到手册对应的章节。
// 同一段文字里同一个术语只标第一次；【】里的卡名整段跳过。卡名、角色名等实体的悬停（日志的 richLog）优先，术语只处理实体之间的纯文字。
import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { TERM_BY_WORD, TERM_RE, type Term } from '../terms';
import { prefs } from '../store';
import { cardHover, dropPin, pins, popPin, pushPin } from './pins';
import { lazy } from '../lazy';
import { onTouchOutside, touchMode, touchRecent } from './touch';

// 手册按需加载（首页不带手册正文和图鉴数据）
const ManualModal = lazy(() => import('../game/Manual').then((m) => m.ManualModal));

/** 当前悬停的术语（TermHost 画浮层） */
export const termHover = signal<{ term: Term; x: number; y: number; el?: Element } | null>(null);
// 触屏：点在说明卡外面就收起
onTouchOutside(() => { if (termHover.value) termHover.value = null; });


/** 设置 → 界面 → 术语解释（缺省开） */
export const termsOn = () => prefs.value.terms !== false;

/**
 * 想翻到手册某一章的“接收者”栈：打开着的手册（直接翻页）、对局（打开对局里的手册）。都没有时由 TermHost 自己摊开一本。
 * 后挂上的优先（对局里打开了手册，就让手册翻页）
 */
const handlers: ((id: string) => void)[] = [];
export function useManualHandler(fn: (id: string) => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const h = (id: string) => ref.current(id);
    handlers.push(h);
    return () => {
      const i = handlers.lastIndexOf(h);
      if (i >= 0) handlers.splice(i, 1);
    };
  }, []);
}

const loose = signal<string | null>(null);
/** 打开手册的某一章 */
export function openManualAt(id: string) {
  termHover.value = null;
  const h = handlers[handlers.length - 1];
  if (h) h(id);
  else loose.value = id;
}

/** 一个术语的下划线 */
function TermSpan({ w, term, inManual }: { w: string; term: Term; inManual?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  // 悬停着的那段文字被换掉（翻页、日志刷新、换局面）时收起浮层，不然 mouseleave 永远不会来
  useEffect(() => () => { if (termHover.value?.el && termHover.value.el === ref.current) termHover.value = null; }, []);
  return (
    <span ref={ref} class="term" role="button" tabIndex={0} aria-label={`${w}：${term.tip}（点一下看手册）`}
      onMouseEnter={(e) => (termHover.value = { term, x: e.clientX, y: e.clientY, el: ref.current ?? undefined })}
      onMouseMove={(e) => { if (termHover.value?.el === ref.current) termHover.value = { term, x: e.clientX, y: e.clientY, el: ref.current ?? undefined }; }}
      onMouseLeave={() => { if (termHover.value?.el === ref.current) termHover.value = null; }}
      onClick={(e) => {
        e.stopPropagation();
        // 触屏：第一下只摊开说明卡（卡上有“翻到手册”），不直接跳走
        if (touchRecent()) { termHover.value = { term, x: e.clientX, y: e.clientY, el: ref.current ?? undefined }; return; }
        openManualAt(term.manual);
      }}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); openManualAt(term.manual); } }}
      data-manual={inManual ? term.manual : undefined}>{w}</span>
  );
}

/** 任意小部件套上术语浮层（卡面的力量 / 智力圆章、优先级小签）：悬停弹说明，点一下翻到手册 */
export function TermTip({ term, cls, children }: { term: Term; cls?: string; children: ComponentChildren }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => () => { if (termHover.value?.el && termHover.value.el === ref.current) termHover.value = null; }, []);
  const show = (e: MouseEvent) => (termHover.value = { term, x: e.clientX, y: e.clientY, el: ref.current ?? undefined });
  return (
    <span ref={ref} class={cls} role="button" tabIndex={0} aria-label={`${term.term}：${term.tip}`}
      onMouseEnter={show} onMouseMove={(e) => { if (termHover.value?.el === ref.current) show(e); }}
      onMouseLeave={() => { if (termHover.value?.el === ref.current) termHover.value = null; }}
      onClick={(e) => { e.stopPropagation(); if (touchRecent()) { show(e); return; } openManualAt(term.manual); }}>{children}</span>
  );
}

/**
 * 把文字里的术语标出来。seen 记着这段文字里已经标过的术语（跨几段调用时传同一个，保证只标第一次）；skip 是不标的手册章节。
 * 关掉“术语解释”时原样返回文字
 */
export function termify(t: string, seen: Set<string> = new Set(), skip?: string): ComponentChildren {
  if (!t || !termsOn()) return t;
  const out: ComponentChildren[] = [];
  let last = 0;
  for (const m of t.matchAll(TERM_RE)) {
    const w = m[0];
    if (w.startsWith('【')) continue;
    const term = TERM_BY_WORD.get(w);
    // skip：手册里正在看的这一章，指回本章的术语不标
    if (!term || seen.has(term.term) || term.manual === skip) continue;
    seen.add(term.term);
    const i = m.index ?? 0;
    if (i > last) out.push(t.slice(last, i));
    out.push(<TermSpan w={w} term={term} />);
    last = i + w.length;
  }
  if (!out.length) return t;
  if (last < t.length) out.push(t.slice(last));
  return out;
}

/** 一段带术语下划线的文字 */
export function TermText({ t, seen }: { t: string; seen?: Set<string> }) {
  return <>{termify(t, seen)}</>;
}

/** 浮层和“没人接手时的手册”：挂在应用根上 */
export function TermHost() {
  const h0 = termHover.value;
  // 保险：悬停的元素已经不在页面上了（整块被替换）就不画
  const h = h0 && (!h0.el || h0.el.isConnected) ? h0 : null;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key === 'Escape' && pins.value.length) { e.stopImmediatePropagation(); e.preventDefault(); popPin(); return; }
      if (e.key !== 'x' && e.key !== 'X') return;
      const h = termHover.value;
      if (h) { e.preventDefault(); pushPin({ kind: 'term', term: h.term, x: h.x, y: h.y }); termHover.value = null; }
      // 没有任何悬停：收起最上面一层（对局里悬停着卡牌时交给对局去钉）
      else if (!cardHover.active() && pins.value.length) { e.preventDefault(); popPin(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  useEffect(() => {
    const off = () => { if (termHover.value) termHover.value = null; };
    window.addEventListener('hashchange', off);
    window.addEventListener('wheel', off, { passive: true });
    return () => {
      window.removeEventListener('hashchange', off);
      window.removeEventListener('wheel', off);
    };
  }, []);
  const id = loose.value;
  return (
    <>
      {h && (touchMode() ? (
        // 触屏：贴底的说明卡，点别处收起
        <div class="term-tip sheet" role="dialog">
          <b>{h.term.term}</b>
          <span>{termify(h.term.tip, new Set([h.term.term]))}</span>
          <button type="button" class="term-pin-go" onClick={() => openManualAt(h.term.manual)}>📖 翻到手册</button>
        </div>
      ) : (
        <div class="term-tip" role="tooltip" style={{ left: `${Math.min(h.x + 14, window.innerWidth - 300)}px`, top: `${Math.min(h.y + 16, window.innerHeight - 110)}px` }}>
          <b>{h.term.term}</b>
          <span>{h.term.tip}</span>
          <small>点一下翻到手册<span class="desk-only"> · 按 X 钉住</span></small>
        </div>
      ))}
      {pins.value.map((p, i) => p.kind === 'term' && (
        <div key={p.seq} class="term-tip pinned" role="dialog" style={{ zIndex: 380 + i, left: `${Math.min(p.x + 14, window.innerWidth - 300)}px`, top: `${Math.min(p.y + 16, window.innerHeight - 110)}px` }}>
          <button type="button" class="term-pin-x" title="收起（X 或 Esc）" onClick={() => dropPin(p.seq)}>✕</button>
          <b>📌 {p.term.term}</b>
          <span>{termify(p.term.tip, new Set([p.term.term]))}</span>
          <button type="button" class="term-pin-go" onClick={() => { dropPin(p.seq); openManualAt(p.term.manual); }}>📖 翻到手册</button>
        </div>
      ))}
      {id && <ManualModal start={id} onClose={() => (loose.value = null)} />}
    </>
  );
}
