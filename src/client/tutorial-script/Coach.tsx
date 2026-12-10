// 教学关的引导层：盖在对局界面上，每步一张羊皮纸引导卡 + 聚光灯。
// 只允许点当前这一步要点的东西（托盘选项 / 版图格子），别的地方点了会提示“先点这里”。
// 不改对局界面本身：按 CSS 选择器找到要高亮的元素，每帧量一次位置（镜头移动、托盘展开都跟得上）
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { SPACE } from '../../data';
import type { GameSession } from '../game/session';
import { whenIdle } from '../game/fx/core';
import { go } from '../store';
import { markChapterDone } from './progress';
import { settle, type Chapter, type Spot } from './script';

/** 高亮框（视口坐标）；act：这一步要点的东西 */
interface Box { x: number; y: number; w: number; h: number; label?: string; at?: Spot['at']; act?: boolean }

/** 不受限制的地方：引导卡本身、离开 / 快捷菜单、跳过动画、卡牌预览、设置和手册、窄屏的日志抽屉 */
const FREE = '.tt-card, .back-btn, .hud, .fx, .herald, .modal, .set-modal, .lux-finale, .drawer-handle, .drawer-scrim, .side-tabs';
/** 放引导卡时躲开的高亮框：比这个面积（占视口的比例）大的框不躲（整块版图、整个左栏） */
const BIG = 0.12;
const PAD = 6;

function firstVisible(sel: string): Element | null {
  for (const el of document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

const overlap = (a: Box, b: Box) => a.x < b.x + b.w + PAD && b.x - PAD < a.x + a.w && a.y < b.y + b.h + PAD && b.y - PAD < a.y + a.h;

/**
 * chapter：这一章的剧本；onNext：去下一章（最后一章没有）；onMenu：回章节页
 */
export function Coach({ session, chapter, onFinish, onRestart, onNext, onMenu }: {
  session: GameSession; chapter: Chapter; onFinish: () => void; onRestart: () => void; onNext?: () => void; onMenu: () => void;
}) {
  const STEPS = chapter.steps;
  const view = session.view.value;
  const [idx, setIdx] = useState(0);
  // 局面推进了就翻到下一步；等掷骰、战斗这些动画放完再翻，免得结果还没演出来就先剧透了
  const target = view ? settle(idx, view, STEPS) : idx;
  const pending = target !== idx;
  useEffect(() => {
    if (!pending) return;
    let cancel: (() => void) | undefined;
    const t = setTimeout(() => {
      cancel = whenIdle(() => setIdx((cur) => {
        const v = session.view.peek();
        return v ? settle(cur, v, STEPS) : cur;
      }));
    }, 150);
    return () => {
      clearTimeout(t);
      cancel?.();
    };
  }, [target, idx]);
  const i = idx;
  const step = STEPS[i];
  const want = !pending && view?.decision && step.want ? step.want(view) : null;
  const wantSels = want ? [`.board-wrap > .tray .tile[data-v="${CSS.escape(want)}"]`, ...(SPACE[want] ? [`.board-wrap [data-sp="${want}"]`] : [])] : [];
  const spots: (Spot & { act?: boolean })[] = [...(view && step.spots ? step.spots(view) : []), ...wantSels.map((sel) => ({ sel, act: true }))];

  const [boxes, setBoxes] = useState<Box[]>([]);
  const [wrap, setWrap] = useState<Box | null>(null);
  const [nudge, setNudge] = useState(0);
  const latest = useRef({ spots, wantSels, want });
  latest.current = { spots, wantSels, want };

  // 每帧量一次高亮框的位置，并给允许点的元素打上标记（CSS 据此把其余选项灰掉）
  useEffect(() => {
    let raf = 0;
    let last = '';
    let lastWrap = '';
    const tick = () => {
      const { spots: sp, wantSels: ws } = latest.current;
      // 托盘选项多了会横向滚动：要点的那一张滚进可见范围
      for (const sel of ws) {
        const el = firstVisible(sel);
        const box = el?.closest('.tray-opts');
        if (!el || !box) continue;
        const r = el.getBoundingClientRect(), c = box.getBoundingClientRect();
        if (r.right > c.right) box.scrollLeft += r.right - c.right + 4;
        else if (r.left < c.left) box.scrollLeft -= c.left - r.left + 4;
      }
      const out: Box[] = [];
      for (const s of sp) {
        const el = firstVisible(s.sel);
        if (!el) continue;
        let { left, top, right, bottom } = el.getBoundingClientRect();
        // 滚出托盘可见范围、移出版图视野的部分不框（镜头拉近时版图上的格子可能在框外）
        const clip = el.closest('.tray-opts, .board-wrap')?.getBoundingClientRect();
        if (clip) {
          left = Math.max(left, clip.left);
          right = Math.min(right, clip.right);
          top = Math.max(top, clip.top);
          bottom = Math.min(bottom, clip.bottom);
          if (right - left < 8 || bottom - top < 8) continue;
        }
        out.push({ x: Math.round(left), y: Math.round(top), w: Math.round(right - left), h: Math.round(bottom - top), label: s.label, at: s.at, act: s.act });
      }
      const ok = new Set<Element>();
      for (const sel of ws) for (const el of document.querySelectorAll(sel)) ok.add(el);
      for (const el of document.querySelectorAll('[data-tt-ok]')) if (!ok.has(el)) el.removeAttribute('data-tt-ok');
      for (const el of ok) if (!el.hasAttribute('data-tt-ok')) el.setAttribute('data-tt-ok', '');
      const key = JSON.stringify(out);
      if (key !== last) {
        last = key;
        setBoxes(out);
      }
      const w = document.querySelector('.board-wrap')?.getBoundingClientRect();
      const wk = w ? `${Math.round(w.left)},${Math.round(w.top)},${Math.round(w.width)},${Math.round(w.height)}` : '';
      if (wk !== lastWrap) {
        lastWrap = wk;
        setWrap(w ? { x: Math.round(w.left), y: Math.round(w.top), w: Math.round(w.width), h: Math.round(w.height) } : null);
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    document.body.classList.add('tt-on');
    return () => {
      cancelAnimationFrame(raf);
      document.body.classList.remove('tt-on');
      for (const el of document.querySelectorAll('[data-tt-ok]')) el.removeAttribute('data-tt-ok');
    };
  }, []);

  // 只放行这一步的操作：点别处 / 按别的数字键都拦下来，提示“先点这里”
  useEffect(() => {
    const block = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      setNudge(Date.now());
    };
    const onClick = (e: MouseEvent) => {
      const t = e.target;
      if (!(t instanceof Element) || t.closest(FREE) || t.closest('[data-tt-ok]')) return;
      block(e);
    };
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || document.querySelector('.modal, .set-modal')) return;
      const n = e.key === ' ' ? 1 : Number(e.key);
      if (!(n >= 1 && n <= 9)) return;
      const { want: w } = latest.current;
      if (w && session.view.peek()?.decision?.options[n - 1]?.v === w) return;
      block(e);
    };
    window.addEventListener('click', onClick, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('click', onClick, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [session]);

  // “先点这里”亮一会儿就收起
  useEffect(() => {
    if (!nudge) return;
    const t = setTimeout(() => setNudge(0), 1600);
    return () => clearTimeout(t);
  }, [nudge]);

  // 走到最后一步：记下完成
  useEffect(() => {
    if (!step.last) return;
    markChapterDone(chapter.id);
    onFinish();
  }, [step.last]);

  // 引导卡的位置：先试版图左上、右上，再试版图下半，躲开要点的小框；开场白和最后一步放在正中
  const cardRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 360, h: 200 });
  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const w = el.offsetWidth, h = el.offsetHeight;
    if (Math.abs(w - size.w) > 2 || Math.abs(h - size.h) > 2) setSize({ w, h });
  });
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const area = (b: Box) => (b.w * b.h) / (vw * vh);
  const avoid = boxes.filter((b) => area(b) < BIG);
  const f = wrap ?? { x: 0, y: 0, w: vw, h: vh };
  const center = !!step.last || !!step.center;
  const cands: Box[] = center
    ? [{ x: f.x + (f.w - size.w) / 2, y: f.y + Math.max(16, (f.h - size.h) / 2 - 40), w: size.w, h: size.h }]
    : [
        { x: f.x + 16, y: f.y + 16, w: size.w, h: size.h },
        { x: f.x + f.w - size.w - 16, y: f.y + 16, w: size.w, h: size.h },
        { x: f.x + 16, y: f.y + f.h * 0.42, w: size.w, h: size.h },
        { x: f.x + f.w - size.w - 16, y: f.y + f.h * 0.42, w: size.w, h: size.h },
      ];
  const pos = cands.find((c) => !avoid.some((b) => overlap(c, b))) ?? cands[0];

  if (!view) return null;
  const act = boxes.find((b) => b.act);
  const nudging = nudge > 0;
  const n = STEPS.length;
  const text = step.phone && matchMedia('(max-width: 760px)').matches ? step.phone : typeof step.text === 'function' ? step.text(view) : step.text;
  const skip = () => go('/');
  return (
    <div class="tt-layer">
      <svg class="tt-dim" width={vw} height={vh} aria-hidden="true">
        <defs>
          <mask id="tt-mask">
            <rect width="100%" height="100%" fill="white" />
            {boxes.map((b) => <rect x={b.x - PAD} y={b.y - PAD} width={b.w + PAD * 2} height={b.h + PAD * 2} rx="10" fill="black" />)}
          </mask>
        </defs>
        <rect width="100%" height="100%" class="tt-shade" mask="url(#tt-mask)" />
      </svg>
      {boxes.map((b, k) => (
        <div key={`${step.id}-${k}-${nudging ? nudge : 0}`} class={`tt-ring ${b.act ? 'act' : ''} ${b.act && nudging ? 'nudge' : ''}`}
          style={{ left: `${b.x - PAD}px`, top: `${b.y - PAD}px`, width: `${b.w + PAD * 2}px`, height: `${b.h + PAD * 2}px` }}>
          {b.label && <span class={`tt-label at-${b.at ?? 'corner'}`}>{b.label}</span>}
        </div>
      ))}
      {act && nudging && <div class="tt-here" style={{ left: `${act.x + act.w / 2}px`, top: `${act.y - PAD}px` }}>先点这里</div>}
      <div ref={cardRef} key={step.id} class={`tt-card ${step.last ? 'tt-final' : ''} ${pending ? 'tt-pending' : ''}`} data-tt-step={step.id} role="dialog" aria-live="polite"
        style={{ left: `${Math.max(8, Math.min(pos.x, vw - size.w - 8))}px`, top: `${Math.max(8, Math.min(pos.y, vh - size.h - 8))}px` }}>
        {step.last && <div class="tt-burst" aria-hidden="true">{Array.from({ length: 14 }, (_, k) => <i style={{ '--k': k } as Record<string, number>} />)}</div>}
        <div class="tt-head"><span>📜 {chapter.no} · {chapter.title}</span><small>{i + 1} / {n}</small></div>
        <h3>{step.title}</h3>
        <p>{text}</p>
        <div class="tt-btns">
          {step.last ? (
            onNext ? (
              <>
                <button type="button" class="btn primary" onClick={onNext}>下一章</button>
                <button type="button" class="btn" onClick={() => go('/')}>回首页</button>
                <button type="button" class="tt-skip" onClick={onMenu}>章节列表</button>
              </>
            ) : (
              <>
                <button type="button" class="btn primary" onClick={() => go('/play')}>开一局正式对局</button>
                <button type="button" class="btn" onClick={onMenu}>章节列表</button>
                <button type="button" class="tt-skip" onClick={onRestart}>再玩一遍</button>
              </>
            )
          ) : step.want ? (
            <span class={`tt-wait ${nudging ? 'nudge' : ''}`}>👉 点亮起来的地方</span>
          ) : (
            <button type="button" class={`btn primary ${nudging ? 'tt-shake' : ''}`} disabled={pending} onClick={() => setIdx(settle(i + 1, view, STEPS))}>下一步</button>
          )}
          {!step.last && <button type="button" class="tt-skip" title="随时可以从首页重新开始" onClick={skip}>跳过教学</button>}
        </div>
      </div>
    </div>
  );
}
