// 桌面动画：属性增减从棋子飞向左侧角色卡的数值；物品 / 随从 / 法术飞进角色卡、弃掉的飞向弃牌处；换人时角色卡高亮滑出
// 只看局面的前后差异，不渲染任何东西（飞行物放在全屏图层里）
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { CARD } from '../../../data';
import { alive } from '../../../engine/stats';
import type { GameView, PlayerView } from '../../../engine/view';
import { TYPE_ICON, cardArt, hasCardArt } from '../../art';
import type { GameSession } from '../session';
import {
  bagEl, bump, centerOf, clearLayer, deckPt, floatAt, fly, fxK, mapRect, miniCard, onFightHit, seatPanel, spacePt, statEl, tokenPt, turbo, whenIdle,
  type Pt, type StatKey,
} from './core';
import { FLY_GAP, FLY_MS, planFx } from './timing';
import { fxLevel } from '../../fxlevel';

const STATS: [key: 'lives' | 'gold' | 'fate' | 'str' | 'craft', el: StatKey, icon: string, color: string][] = [
  ['lives', 'life', '♥', '#ff6a5a'], ['str', 'str', '⚔', '#ff9a6a'], ['craft', 'craft', '✦', '#7ab8ff'], ['fate', 'fate', '★', '#c9a0ff'], ['gold', 'gold', '●', '#ffd84a'],
];

type Snap = { char: string | null; alive: boolean; space: string; lives: number; gold: number; fate: number; str: number; craft: number; bag: Map<number, string>; spells: Map<number, string>; spellCount: number };
const snap = (p: PlayerView): Snap => ({
  char: p.char, alive: alive(p), space: p.space, lives: p.lives, gold: p.gold, fate: p.fate, str: p.str, craft: p.craft,
  bag: new Map([...p.objects, ...p.followers].map((c) => [c.uid, c.id])),
  spells: new Map(p.spells.map((c) => [c.uid, c.id])),
  spellCount: p.spellCount,
});

type Job = { seat: number; run: (from?: DOMRect) => void; lives?: number; done?: boolean };

// ---------- 数值“晚到”：飞行物到达之前，角色卡上先显示旧数值 ----------
type Hold = { node: Text; shown: string; target: string; n: number };
const holds = new Map<Text, Hold>();
let holdTimer: ReturnType<typeof setTimeout> | undefined;
function holdNode(el: HTMLElement): Text | null {
  const host = el.querySelector('b') ?? el;
  for (const n of host.childNodes) if (n.nodeType === 3 && /\d/.test(n.nodeValue ?? '')) return n as Text;
  return null;
}
function hold(el: HTMLElement | null, dv: number): Text | null {
  if (!el) return null;
  const node = holdNode(el);
  if (!node) return null;
  const now = node.nodeValue ?? '';
  const h = holds.get(node);
  if (h) {
    h.target = now;
    h.n++;
    node.nodeValue = h.shown;
    return node;
  }
  const m = /-?\d+/.exec(now);
  if (!m) return null;
  const shown = now.replace(m[0], String(Number(m[0]) - dv));
  node.nodeValue = shown;
  holds.set(node, { node, shown, target: now, n: 1 });
  // 兜底：无论如何几秒后都亮出真实数值
  clearTimeout(holdTimer);
  holdTimer = setTimeout(releaseAll, 9000);
  return node;
}
function release(node: Text | null) {
  const h = node && holds.get(node);
  if (!h) return;
  if (--h.n > 0) return;
  holds.delete(node!);
  if (node!.nodeValue === h.shown) node!.nodeValue = h.target;
}
function releaseAll() {
  for (const h of holds.values()) if (h.node.nodeValue === h.shown) h.node.nodeValue = h.target;
  holds.clear();
}

function statChip(text: string, color: string, big = false) {
  const el = document.createElement('div');
  el.className = `tfx-stat ${big ? 'big' : ''}`;
  el.style.color = color;
  el.textContent = text;
  return el;
}

/** 棋子位置；不在当前版图上时从版图下沿中间出来 */
function fromToken(seat: number): Pt {
  const t = tokenPt(seat);
  if (t) return t;
  const m = mapRect();
  return m ? { x: m.left + m.width / 2, y: m.bottom - 40 } : { x: innerWidth / 2, y: innerHeight * 0.7 };
}

export function TableFx({ session, view }: { session: GameSession; view: GameView }) {
  const prev = useRef<Map<number, Snap> | null>(null);
  const lastLog = useRef(-1);
  const lastActive = useRef<number | null>(null);
  const jobs = useRef<Job[]>([]);

  // 战斗分出胜负：掉的心从输家立绘飞向生命值
  useEffect(() => onFightHit((seat, rect) => {
    const j = jobs.current.find((x) => !x.done && x.seat === seat && x.lives);
    if (!j) return;
    j.done = true;
    j.run(rect);
  }), []);

  useEffect(() => () => {
    releaseAll();
    clearLayer();
  }, []);

  useLayoutEffect(() => {
    const log = session.log.peek();
    const before = prev.current;
    const now = new Map(view.players.map((p) => [p.seat, snap(p)]));
    prev.current = now;
    const from = lastLog.current;
    lastLog.current = log.length;
    const k = fxK();
    // 首次加载、复盘往回跳、在线重连补发、关动画：只记下局面，不播
    const silent = !!session.silent && log.length <= session.silent.peek();
    // 超级快进：这次变化全是 AI 行动引起的，也只记下局面
    const fast = turbo() && !!session.aiDriven && from >= 0 && log.length > from && log.slice(from).every((e) => session.aiDriven!(e));
    if (!before || from < 0 || log.length < from || silent || fast || !k) {
      lastActive.current = view.active;
      if (!k || fast) releaseAll();
      return;
    }

    // ---- 换人：左侧角色卡高亮滑出（和回合横幅同时）；幅度跟着“回合切换”的强度 ----
    const turnLv = fxLevel('turn');
    if (turnLv && view.phase === 'play' && lastActive.current !== null && lastActive.current !== view.active) {
      const el = seatPanel(view.active);
      el?.animate([
        { transform: 'translateX(0)', boxShadow: '0 0 0 0 #e8b83000' },
        { transform: `translateX(${12 * turnLv}px)`, boxShadow: `0 0 ${22 * turnLv}px ${4 * turnLv}px #e8b830cc`, offset: 0.35 },
        { transform: 'translateX(0)', boxShadow: '0 0 0 0 #e8b83000' },
      ], { duration: 900 * k, easing: 'cubic-bezier(.3,1.4,.5,1)' });
      if (el && turnLv >= 0.5) {
        // 一道金光从左往右扫过角色卡
        const r = el.getBoundingClientRect();
        const sw = document.createElement('div');
        sw.className = 'tfx-sweep';
        sw.style.width = `${r.width}px`;
        sw.style.height = `${r.height}px`;
        fly(sw, centerOf(r), centerOf(r), { dur: 900, arc: 0 });
      }
    }
    lastActive.current = view.active;

    // 设置 → 动画：卡牌飞行 / 属性飞行，关掉的那类不飞（数值直接显示新值）
    const cardOn = fxLevel('cardFly') > 0, statOn = fxLevel('statFly') > 0;
    const add: Job[] = [];
    for (const p of view.players) {
      const a = before.get(p.seat), b = now.get(p.seat)!;
      // 换了角色、刚进局、阵亡：不算变化
      if (!a || a.char !== b.char || !b.char || !b.alive || !a.alive) continue;
      const seat = p.seat;

      // ---- 卡牌：拿到的飞进角色卡，弃掉的飞向弃牌处（留在格上的落到格子） ----
      const cardJobs: Job[] = [];
      for (const [uid, id] of b.bag) if (!a.bag.has(uid)) cardJobs.push(cardJob(seat, id, 'in', false));
      for (const [uid, id] of a.bag) if (!b.bag.has(uid)) {
        const ditched = view.spaces[b.space]?.cards.some((c) => c.uid === uid);
        cardJobs.push(cardJob(seat, id, ditched ? 'space' : 'out', false, b.space));
      }
      if (b.spells.size || a.spells.size) {
        for (const [uid, id] of b.spells) if (!a.spells.has(uid)) cardJobs.push(cardJob(seat, id, 'in', true));
        for (const [uid, id] of a.spells) if (!b.spells.has(uid)) cardJobs.push(cardJob(seat, id, 'out', true));
      } else {
        const ds = b.spellCount - a.spellCount;
        for (let i = 0; i < Math.min(3, Math.abs(ds)); i++) cardJobs.push(cardJob(seat, null, ds > 0 ? 'in' : 'out', true));
      }
      if (cardOn) add.push(...cardJobs.slice(0, 4));

      // ---- 属性 ----
      if (statOn) for (const [key, sk, icon, color] of STATS) {
        const dv = b[key] - a[key];
        if (!dv) continue;
        const el = statEl(seat, sk);
        const node = hold(el, dv);
        const text = `${dv > 0 ? '+' : '−'}${Math.abs(dv)} ${icon}`;
        add.push({
          seat,
          lives: key === 'lives' && dv < 0 ? dv : undefined,
          run: (rect?: DOMRect) => {
            const target = statEl(seat, sk);
            const arrive = () => {
              release(node);
              bump(target, dv > 0, color);
            };
            if (!target) {
              floatAt(statChip(text, color, true), fromToken(seat));
              return arrive();
            }
            const to = centerOf(target.getBoundingClientRect());
            if (rect) {
              // 战斗里输了：一颗颗心从立绘里掉出来飞向生命值
              const src = centerOf(rect);
              const sl = fxLevel('statFly');
              const n = sl < 0.5 ? 1 : Math.min(3, Math.abs(dv));
              let left = n;
              const one = () => { if (--left === 0) arrive(); };
              for (let i = 0; i < n; i++) {
                const ok = fly(statChip(i === 0 ? text : icon, color, i === 0), { x: src.x + (i - (n - 1) / 2) * 26, y: src.y }, to, { dur: FLY_MS + 100, delay: i * FLY_GAP, arc: 120 * sl, s0: 0.9 + 0.4 * sl, s1: 0.6, pop: sl >= 0.5, onArrive: one });
                if (!ok) one();
              }
              return;
            }
            const sl = fxLevel('statFly');
            if (!fly(statChip(text, color, true), fromToken(seat), to, { dur: FLY_MS, arc: 90 * sl, s0: 0.8 + 0.3 * sl, s1: 0.6, pop: sl >= 0.5, onArrive: arrive })) arrive();
          },
        });
      }
    }
    if (!add.length) return;
    // 有掷骰 / 抽牌 / 战斗动画要播：等它们放完再飞
    const expect = planFx(log, from).length > 0;
    jobs.current = [...jobs.current.filter((j) => !j.done), ...add];
    whenIdle(() => {
      let i = 0;
      for (const j of add) {
        if (j.done) continue;
        j.done = true;
        const d = i++ * FLY_GAP * (fxK() || 0);
        if (d) setTimeout(() => j.run(), d);
        else j.run();
      }
      jobs.current = jobs.current.filter((j) => !j.done);
    }, expect);
  }, [view]);

  return null;
}

/** 卡牌飞行：in 从棋子飞进角色卡；out 从角色卡飞向弃牌处并淡出；space 从角色卡落到所在格 */
function cardJob(seat: number, id: string | null, dir: 'in' | 'out' | 'space', spell: boolean, space?: string): Job {
  return {
    seat,
    run: () => {
      const d = id ? CARD[id] : undefined;
      const el = miniCard(d ? id : null, id && hasCardArt(id) ? cardArt(id, true) : null, d?.name ?? '', TYPE_ICON[d?.type ?? 'spell'] ?? '✦');
      const slot = bagEl(seat, spell);
      const cl = fxLevel('cardFly');
      if (dir === 'in') {
        if (!slot) return;
        fly(el, fromToken(seat), centerOf(slot.getBoundingClientRect()), { dur: FLY_MS + 120, arc: 110 * cl, s0: 0.7 + 0.3 * cl, s1: 0.35, pop: cl >= 0.5, spin: -8 * cl, onArrive: () => bump(slot, true) });
        return;
      }
      const src = slot ? centerOf(slot.getBoundingClientRect()) : fromToken(seat);
      const to = dir === 'space' ? spacePt(space) ?? fromToken(seat) : deckPt('discard');
      fly(el, src, to, { dur: FLY_MS + 200, arc: 70 * cl, s0: 0.45, s1: dir === 'space' ? 0.3 : 0.55, o1: 0, spin: dir === 'out' ? 14 : 0 });
    },
  };
}
