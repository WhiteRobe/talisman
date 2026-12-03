// 对局界面的“高级感”总挂载点（Board 里挂一次）：
// · 读新日志：法术 / 护符的局部光晕（交给版图上的 LuxBoard 画）、阵亡的黑白心跳、结局过场；
// · 把动画队列里正在播的战斗告诉版图（战斗焦点：虚化 + 暗角）；
// · 左侧角色卡的数值滚动。
// 超级快进时 AI 行动引起的都不播（结局除外，和 Board 一致）。
import { useEffect, useRef, useState } from 'preact/hooks';
import { CARD } from '../../../data';
import { kindOf } from '../../../engine/stats';
import type { LogEntry } from '../../../engine/types';
import type { GameView } from '../../../engine/view';
import { prefs } from '../../store';
import { whenIdle } from '../fx/core';
import { DEATH_MS, finaleMs, isDeath, planFx, type Fx } from '../fx/timing';
import type { GameSession } from '../session';
import { spellFxOf, type SpellFxKind } from '../vfx/spell-types';
import { emitLux, luxFight, lv, quietEntry, setLuxSession, setQuietBatch } from './core';
import { Finale } from './Finale';
import { watchNumbers } from './numbers';

const SPELL_GLOW: Record<SpellFxKind, string> = {
  attack: 'rgba(255,130,60,1)', shield: 'rgba(140,210,255,1)', heal: 'rgba(140,255,170,1)',
  teleport: 'rgba(200,140,255,1)', curse: 'rgba(170,80,220,1)', arcane: 'rgba(160,190,255,1)',
};

// ---------- 结局过场的状态：Board 弹出总结前问一声 ----------
let finaleState: 'idle' | 'pending' | 'playing' = 'idle';
let finaleWaiters: (() => void)[] = [];
function finaleDone() {
  finaleState = 'idle';
  const w = finaleWaiters;
  finaleWaiters = [];
  for (const f of w) f();
}
/** 结局过场没在播就立刻执行，否则等它放完（返回取消函数） */
export function afterFinale(fn: () => void): () => void {
  if (finaleState === 'idle') {
    fn();
    return () => {};
  }
  finaleWaiters.push(fn);
  return () => void (finaleWaiters = finaleWaiters.filter((f) => f !== fn));
}

/** 倍速再快也不低于 min：返回给 CSS 的时长倍数（Board 会把有限次数的 CSS 动画按 1/倍速加速，这里先抵消一部分） */
const floorMul = (min: number) => {
  const sp = prefs.value.speed || 1;
  return Math.max(min, sp) / sp;
};

/** noFinale：不放结局过场（教学关的结束由教学关自己画） */
export function LuxRoot({ session, view, fx, noFinale = false }: { session: GameSession; view: GameView; fx: Fx | null; noFinale?: boolean }) {
  const log = session.log.value;
  const seen = useRef(-1);
  const seenRender = useRef(-1);
  const [death, setDeath] = useState<{ id: number; seat: number } | null>(null);
  const [finale, setFinale] = useState<{ id: number } | null>(null);
  const seq = useRef(0);

  // 渲染时就判断这批新日志是不是全由 AI 引起（棋子移动等在本次提交的 layout effect 里就要用到）
  if (log.length !== seenRender.current) {
    const from = seenRender.current;
    seenRender.current = log.length;
    const fresh = from >= 0 && log.length > from ? log.slice(from) : [];
    setQuietBatch(fresh.length > 0 && fresh.every(quietEntry));
  }

  useEffect(() => {
    setLuxSession(session);
    return () => {
      setLuxSession(null);
      luxFight.value = null;
      if (finaleState !== 'idle') finaleDone();
    };
  }, [session]);

  // 新日志
  useEffect(() => {
    if (seen.current < 0 || log.length < seen.current || (session.silent && log.length <= session.silent.peek())) {
      seen.current = log.length;
      return;
    }
    const from = seen.current;
    seen.current = log.length;
    const fresh = log.slice(from).filter((e) => !quietEntry(e));
    if (!fresh.length || !prefs.value.speed) return;
    glows(fresh);
    const expect = planFx(log, from).length > 0;
    const dead = fresh.filter(isDeath);
    if (dead.length && lv('cinematic')) {
      const seat = dead[dead.length - 1].seat!;
      whenIdle(() => setDeath({ id: ++seq.current, seat }), expect);
    }
    if (!noFinale && fresh.some((e) => e.kind === 'end') && finaleMs() > 0) {
      finaleState = 'pending';
      whenIdle(() => {
        setTimeout(() => {
          finaleState = 'playing';
          setFinale({ id: ++seq.current });
        }, 450 * (prefs.value.speed || 1));
      }, expect);
    }
  }, [log.length]);

  // 正在播的战斗 → 版图焦点
  useEffect(() => {
    luxFight.value = fx?.kind === 'fight' && fx.e.seat !== undefined && !quietEntry(fx.e) ? { seat: fx.e.seat, key: fx.e.t } : null;
  }, [fx]);

  // 数值滚动：盯住左栏
  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.game .g-left');
    return root ? watchNumbers(root) : undefined;
  }, []);

  // 阵亡：约 1 秒后撤掉
  useEffect(() => {
    if (!death) return;
    const t = setTimeout(() => setDeath(null), DEATH_MS * (prefs.value.speed || 1) * floorMul(0.7) + 150);
    return () => clearTimeout(t);
  }, [death?.id]);

  const k = lv('cinematic');
  return (
    <>
      {death && k > 0 && (
        // 两层直接挂在 .game 下（不包一层容器）：包在固定定位的容器里会自成层叠上下文，饱和度混合就只和空容器混合了
        <>
          <i key={'g' + death.id} class="lux-death-gray" aria-hidden="true" style={{ '--k': k.toFixed(2), '--m': floorMul(0.7).toFixed(3) } as Record<string, string>} />
          <i key={'b' + death.id} class="lux-death-beat" aria-hidden="true" style={{ '--k': k.toFixed(2), '--m': floorMul(0.7).toFixed(3) } as Record<string, string>} />
        </>
      )}
      {finale && (
        <Finale key={finale.id} view={view} mul={floorMul(0.5)} k={Math.max(0.2, k)} onDone={finaleDone} onClose={() => setFinale(null)} />
      )}
    </>
  );
}

/** 法术施放、获得护符：施放者 / 得主的棋子周围亮起一圈光 */
function glows(fresh: LogEntry[]) {
  if (!lv('glow')) return;
  const now = performance.now();
  let n = 0;
  for (const e of fresh) {
    if (n >= 4 || e.seat === undefined) continue;
    if (e.kind === 'card' && e.card && CARD[e.card] && e.t.includes('施放')) {
      emitLux({ k: 'glow', seat: e.seat, color: SPELL_GLOW[spellFxOf(e.card)], t0: now, delay: n * 160 });
      n++;
    } else if (e.kind === 'gain' && e.card && (kindOf(e.card) === 'talisman' || CARD[e.card]?.deck === 'talisman') && e.card !== 'false_talisman') {
      emitLux({ k: 'glow', seat: e.seat, color: 'rgba(255,214,110,1)', big: true, t0: now, delay: n * 160 });
      n++;
    }
  }
}
