// 抽牌 / 翻牌：卡背从牌堆飞到版图中央，翻面给人看清，再缩小落到目标格（遭遇处）；
// 施放法术：从施法者的角色卡飞出、翻开，用完飞向弃牌处淡出
import { createPortal } from 'preact/compat';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { CARD } from '../../../data';
import type { LogEntry } from '../../../engine/types';
import { CardView } from '../CardView';
import { bagEl, centerOf, deckPt, fxK, fxLayer, mapRect, spacePt, tokenPt, type Pt } from './core';
import { CARD_MS } from './timing';
import { fxLevel } from '../../fxlevel';
import { CardBack } from '../CardBack';
import { myEquip } from '../../cosmetics/store';

/** 时间线（占 CARD_MS 的比例）：飞到中央（约 0.3 秒）→ 翻面（约 0.2 秒）→ 停留看牌（约 1.9 秒）→ 飞走（约 0.36 秒） */
const T = { arrive: 0.103, flipEnd: 0.18, leave: 0.871 };

export function CardDraw({ e, color }: { e: LogEntry; color: string }) {
  const id = e.card!;
  const cast = /施放/.test(e.t) && e.seat !== undefined;
  const box = useRef<HTMLDivElement>(null);
  const flip = useRef<HTMLDivElement>(null);
  const who = useRef<HTMLDivElement>(null);
  const deck = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const theme = myEquip.value.back !== 'classic' ? myEquip.value.back : null;
  useLayoutEffect(() => {
    const el = box.current, f = flip.current, w = who.current, dk = deck.current, rg = ring.current;
    if (!el || !f || !w || !dk || !rg) return;
    const k = fxK() || 1;
    const m = mapRect() ?? new DOMRect(0, 0, innerWidth, innerHeight);
    const mid: Pt = { x: m.left + m.width / 2, y: m.top + m.height * 0.47 };
    const slot = cast ? bagEl(e.seat!, true) : null;
    const src: Pt = slot ? centerOf(slot.getBoundingClientRect()) : cast ? tokenPt(e.seat!) ?? mid : deckPt(CARD[id]?.deck ?? 'adventure');
    const dst: Pt = cast ? deckPt('discard') : spacePt(e.space) ?? (e.seat !== undefined ? tokenPt(e.seat) : null) ?? mid;
    const bw = el.offsetWidth, bh = el.offsetHeight;
    // 卡太高时缩小一点，免得超出版图
    // 强度低时卡亮得小一些、飞得平一些
    const cl = fxLevel('cardFly') || 1;
    const fit = Math.min(1, (m.height * 0.8) / bh, (m.width * 0.6) / bw) * (0.7 + 0.3 * cl);
    const at = (p: Pt, s: number, r = 0) => `translate(${p.x - bw / 2}px, ${p.y - bh / 2}px) scale(${s}) rotate(${r}deg)`;
    const opt = { duration: CARD_MS * k, fill: 'both' as FillMode };
    const ease = 'cubic-bezier(.25,.8,.35,1)';
    const lift = { x: (mid.x + dst.x) / 2, y: Math.min(mid.y, dst.y) - 60 * cl };
    const anims = [
      el.animate([
        { transform: at(src, 0.2, -16), opacity: 0, easing: ease },
        { transform: at(src, 0.24, -16), opacity: 1, offset: 0.03, easing: ease },
        { opacity: 1, transform: at(mid, fit, 0), offset: T.arrive },
        { opacity: 1, transform: at(mid, fit * 1.03, 0), offset: T.flipEnd + 0.03 },
        { opacity: 1, transform: at(mid, fit, 0), offset: T.leave, easing: 'cubic-bezier(.5,0,.7,1)' },
        { opacity: 1, transform: at(lift, fit * 0.45, cast ? 10 : -4), offset: (T.leave + 1) / 2, easing: 'cubic-bezier(.3,0,.6,1)' },
        { transform: at(dst, cast ? 0.22 : 0.12, cast ? 20 : 0), opacity: cast ? 0 : 0.9, offset: 0.97 },
        { transform: at(dst, cast ? 0.22 : 0.1, cast ? 20 : 0), opacity: 0 },
      ], opt),
      f.animate([
        { transform: 'rotateY(180deg)' },
        { transform: 'rotateY(180deg)', offset: T.arrive, easing: 'cubic-bezier(.4,0,.3,1)' },
        { transform: 'rotateY(0deg)', offset: T.flipEnd },
        { transform: 'rotateY(0deg)' },
      ], opt),
      w.animate([
        { opacity: 0, transform: 'translate(-50%, 8px)' },
        { opacity: 0, transform: 'translate(-50%, 8px)', offset: T.flipEnd - 0.04 },
        { opacity: 1, transform: 'translate(-50%, 0)', offset: T.flipEnd + 0.02 },
        { opacity: 1, transform: 'translate(-50%, 0)', offset: T.leave - 0.02 },
        { opacity: 0, transform: 'translate(-50%, 0)', offset: T.leave + 0.04 },
        { opacity: 0 },
      ], opt),
      // 牌堆：抽牌时在起点亮一下（施法从角色卡出来，没有牌堆）
      dk.animate(cast ? [{ opacity: 0 }, { opacity: 0 }] : [
        { transform: `translate(${src.x}px, ${src.y}px) scale(0.6)`, opacity: 0 },
        { transform: `translate(${src.x}px, ${src.y}px) scale(1)`, opacity: 1, offset: 0.04 },
        { transform: `translate(${src.x}px, ${src.y}px) scale(1)`, opacity: 1, offset: 0.16 },
        { transform: `translate(${src.x}px, ${src.y}px) scale(0.9)`, opacity: 0, offset: 0.3 },
        { opacity: 0, transform: `translate(${src.x}px, ${src.y}px)` },
      ], opt),
      // 落点：一圈光
      rg.animate([
        { transform: `translate(${dst.x}px, ${dst.y}px) scale(0.2)`, opacity: 0 },
        { transform: `translate(${dst.x}px, ${dst.y}px) scale(0.2)`, opacity: 0, offset: 0.9 },
        { transform: `translate(${dst.x}px, ${dst.y}px) scale(0.6)`, opacity: 1, offset: 0.95 },
        { transform: `translate(${dst.x}px, ${dst.y}px) scale(1.3)`, opacity: 0 },
      ], opt),
    ];
    return () => anims.forEach((a) => a.cancel());
  }, []);
  return createPortal(
    <div class="tfx-draw-root">
      <div class={`tfx-deck ${CARD[id]?.deck === 'spell' ? 'spell' : ''}`} ref={deck}><i /><i /><i /></div>
      <div class={`tfx-ring ${cast ? 'cast' : ''}`} ref={ring} />
      <div class="tfx-draw" ref={box}>
        <div class="tfx-who" ref={who} style={{ color }}>{e.t}</div>
        <div class="tfx-flip" ref={flip}>
          <div class="tfx-face"><CardView id={id} size="md" /></div>
          {/* 卡背主题（成就奖励）：装备了就换成主题卡背，经典的保持原样 */}
          <div class={`tfx-back ${CARD[id]?.deck === 'spell' ? 'spell' : ''} ${theme ? 'themed' : ''}`}>{theme && <CardBack deck={CARD[id]?.deck ?? 'adventure'} theme={theme} />}<span>✦</span></div>
        </div>
      </div>
    </div>,
    fxLayer(),
  );
}
