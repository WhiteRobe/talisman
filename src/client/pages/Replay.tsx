import { signal } from '@preact/signals';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Game, ENGINE_VERSION, type HistoryEntry } from '../../engine/game';
import type { GameSetup, LogEntry } from '../../engine/types';
import { viewFor, type GameView } from '../../engine/view';
import { api } from '../api';
import { Board } from '../game/Board';
import { getSave } from '../game/offline';
import type { GameSession } from '../game/session';
import { go } from '../store';

/** 复盘：按记录逐步重放（在线对局或本地存档） */
export function Replay({ id }: { id: string }) {
  const [data, setData] = useState<{ setup: GameSetup; history: HistoryEntry[] } | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (id.startsWith('local:')) {
      const s = getSave(id.slice(6));
      if (!s) return setErr('存档不存在');
      setData({ setup: { seed: s.seed, options: s.options, seats: s.seats, v: ENGINE_VERSION }, history: s.history });
    } else api.replay(id).then(setData).catch((e) => setErr((e as Error).message));
  }, [id]);
  if (err) return <div class="page"><header class="page-top"><button class="btn ghost" onClick={() => go('/')}>← 返回</button><h1>复盘</h1></header><div class="empty-hint">{err}</div></div>;
  if (!data) return <div class="page"><div class="empty-hint">加载中…</div></div>;
  return <Player setup={data.setup} history={data.history} />;
}

function Player({ setup, history }: { setup: GameSetup; history: HistoryEntry[] }) {
  // 每一步之后的回合序号，用来按回合跳转
  const turns = useMemo(() => {
    const g = new Game(setup);
    const out = [g.s.turn];
    for (const h of history) {
      if (g.submit(h.seat, h.v)) break;
      out.push(g.s.turn);
    }
    return out;
  }, [setup, history]);
  const total = turns.length - 1;
  const game = useRef<Game>(new Game(setup));
  const [k, setK] = useState(0);
  const [playing, setPlaying] = useState(false);
  const session = useMemo<GameSession>(() => ({ kind: 'offline', view: signal<GameView | null>(null), log: signal<LogEntry[]>([]), choose: () => {}, close: () => {} }), []);

  const publish = () => {
    const v = viewFor(game.current, null);
    session.view.value = v;
    session.log.value = v.log;
  };
  const jump = (to: number) => {
    to = Math.max(0, Math.min(total, to));
    if (to < k) game.current = Game.replay(setup, history.slice(0, to));
    else for (let i = k; i < to; i++) game.current.submit(history[i].seat, history[i].v);
    setK(to);
  };
  useEffect(publish, [k]);
  useEffect(() => {
    if (!playing) return;
    if (k >= total) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => jump(k + 1), 700);
    return () => clearTimeout(t);
  }, [playing, k]);

  const turnAt = turns[k];
  const prevTurn = () => {
    let i = k - 1;
    while (i > 0 && turns[i] >= turnAt) i--;
    while (i > 0 && turns[i - 1] === turns[i]) i--;
    jump(i);
  };
  const nextTurn = () => {
    let i = k + 1;
    while (i < total && turns[i] === turnAt) i++;
    jump(i);
  };
  const controls = (
    <span class="replay-ctl">
      <button class="btn small" onClick={() => jump(0)} title="开头">⏮</button>
      <button class="btn small" onClick={prevTurn} title="上一回合">◀ 回合</button>
      <button class="btn small" onClick={() => jump(k - 1)} title="上一步">‹</button>
      <button class="btn small primary" onClick={() => setPlaying(!playing)}>{playing ? '暂停' : '播放'}</button>
      <button class="btn small" onClick={() => jump(k + 1)} title="下一步">›</button>
      <button class="btn small" onClick={nextTurn} title="下一回合">回合 ▶</button>
      <button class="btn small" onClick={() => jump(total)} title="结尾">⏭</button>
      <input type="range" min="0" max={total} value={k} onInput={(e) => jump(Number((e.target as HTMLInputElement).value))} />
      <span class="muted">{k}/{total} 步</span>
    </span>
  );
  return <Board session={session} extra={controls} />;
}
