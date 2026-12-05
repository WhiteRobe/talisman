import { PageScene } from '../ui/PageScene';
import { signal } from '@preact/signals';
import { RichSelect } from '../RichSelect';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Game, type HistoryEntry } from '../../engine/game';
import type { GameSetup, LogEntry } from '../../engine/types';
import { viewFor, type GameView } from '../../engine/view';
import { api } from '../api';
import { Board } from '../game/Board';
import { getSave } from '../game/offline';
import { buildSaveFile, downloadJson, replayToSave, saveFileName } from '../game/saveio';
import type { GameSession } from '../game/session';
import { go } from '../store';
import { SEAT_COLORS } from '../art';
import { CHARACTER } from '../../data';

/** 回放速度：每步间隔（毫秒） */
const RATES: [number, string][] = [[1400, '×0.5'], [700, '×1'], [350, '×2'], [150, '×4']];

/** 复盘：按记录逐步重放（在线对局或本地存档） */
export function Replay({ id }: { id: string }) {
  const [data, setData] = useState<{ setup: GameSetup; history: HistoryEntry[] } | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (id.startsWith('local:')) {
      const s = getSave(id.slice(6));
      if (!s) return setErr('存档不存在');
      setData({ setup: { seed: s.seed, options: s.options, seats: s.seats, v: s.v ?? 1 }, history: s.history });
    } else api.replay(id).then(setData).catch((e) => setErr((e as Error).message));
  }, [id]);
  if (err) return <div class="page"><PageScene id="replay" /><header class="page-top"><button class="btn ghost" onClick={() => go('/')}>← 返回</button><h1>复盘</h1></header><div class="empty-hint">{err}</div></div>;
  if (!data) return <div class="page"><PageScene id="replay" /><div class="empty-hint">加载中……</div></div>;
  // 导出回放：本机存档原样导出；在线对局转成一份已结束的存档
  const exportFile = () => {
    const s = id.startsWith('local:') ? getSave(id.slice(6)) : replayToSave(data.setup, data.history, id);
    if (s) downloadJson(saveFileName('replay', s), buildSaveFile([s], 'replay'));
  };
  return <Player setup={data.setup} history={data.history} onExport={exportFile} />;
}

function Player({ setup, history, onExport }: { setup: GameSetup; history: HistoryEntry[]; onExport: () => void }) {
  // 每一步之后的回合序号（用来按回合跳转），以及每个回合是谁的
  const { turns, starts } = useMemo(() => {
    const g = new Game(setup);
    const out = [g.s.turn];
    // 每个回合的第一步：步数、轮次、行动者
    const st: { step: number; turn: number; round: number; seat: number; char: string | null }[] = [];
    const mark = (i: number) => {
      if (g.s.turn > 0 && st[st.length - 1]?.turn !== g.s.turn) st.push({ step: i, turn: g.s.turn, round: g.s.round, seat: g.s.active, char: g.s.players[g.s.active]?.char ?? null });
    };
    mark(0);
    for (const h of history) {
      if (g.submit(h.seat, h.v)) break;
      out.push(g.s.turn);
      mark(out.length - 1);
    }
    return { turns: out, starts: st };
  }, [setup, history]);
  const total = turns.length - 1;
  const game = useRef<Game>(new Game(setup));
  const [k, setK] = useState(0);
  // 游戏实际回放到的步数（同步更新：连按快捷键时 state 还没刷新，不能用 k 算）
  const at = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(700);
  const session = useMemo<GameSession>(() => ({ kind: 'offline', view: signal<GameView | null>(null), log: signal<LogEntry[]>([]), choose: () => {}, close: () => {} }), []);

  const publish = () => {
    const v = viewFor(game.current, null);
    session.view.value = v;
    session.log.value = v.log;
  };
  const jump = (to: number) => {
    to = Math.max(0, Math.min(total, to));
    if (to < at.current) game.current = Game.replay(setup, history.slice(0, to));
    else for (let i = at.current; i < to; i++) game.current.submit(history[i].seat, history[i].v);
    at.current = to;
    setK(to);
  };
  useEffect(publish, [k]);
  useEffect(() => {
    if (!playing) return;
    if (k >= total) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => jump(k + 1), rate);
    return () => clearTimeout(t);
  }, [playing, k, rate]);

  const prevTurn = () => {
    const turnAt = turns[at.current];
    let i = at.current - 1;
    while (i > 0 && turns[i] >= turnAt) i--;
    while (i > 0 && turns[i - 1] === turns[i]) i--;
    jump(i);
  };
  const nextTurn = () => {
    const turnAt = turns[at.current];
    let i = at.current + 1;
    while (i < total && turns[i] === turnAt) i++;
    jump(i);
  };
  // 键盘：← → 一步，Shift + ← → 一个回合，P / 空格 播放暂停
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'SELECT' || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowLeft') e.shiftKey ? prevTurn() : jump(at.current - 1);
      else if (e.key === 'ArrowRight') e.shiftKey ? nextTurn() : jump(at.current + 1);
      else if (e.key === 'p' || e.key === 'P' || e.key === ' ') setPlaying((x) => !x);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  // 当前所在的回合
  let curStart = -1;
  for (let i = 0; i < starts.length && starts[i].step <= k; i++) curStart = i;
  const cur = curStart >= 0 ? starts[curStart] : null;
  const curName = cur ? setup.seats[cur.seat]?.name : '';
  const controls = (
    <div class="replay-box">
      <div class="replay-now">
        {cur ? <><i style={{ background: SEAT_COLORS[cur.seat] }} />第 <b>{cur.round}</b> 轮 · <b style={{ color: SEAT_COLORS[cur.seat] }}>{curName}</b>{cur.char ? `（${CHARACTER[cur.char]?.name}）` : ''} 的回合</> : '开局：选角色'}
        <span class="replay-jump"><RichSelect value={String(curStart)} onChange={(v) => { const i = Number(v); if (starts[i]) jump(starts[i].step); }} options={[
          ...(curStart < 0 ? [{ value: '-1', label: '开局' }] : []),
          ...starts.map((s0, i) => ({ value: String(i), group: `第 ${s0.round} 轮`, label: `${setup.seats[s0.seat]?.name ?? ''}${s0.char ? `（${CHARACTER[s0.char]?.name}）` : ''}` })),
        ]} /></span>
      </div>
    <span class="replay-ctl">
      <button class="btn small" onClick={() => jump(0)} title="跳到开局">⏮ 开头</button>
      <button class="btn small" onClick={prevTurn} title="上一回合">◀ 回合</button>
      <button class="btn small" onClick={() => jump(k - 1)} title="退回一步">‹ 上一步</button>
      <button class="btn small primary" onClick={() => setPlaying(!playing)}>{playing ? '暂停' : '播放'}</button>
      <button class="btn small" onClick={() => jump(k + 1)} title="前进一步">下一步 ›</button>
      <button class="btn small" onClick={nextTurn} title="下一回合">回合 ▶</button>
      <button class="btn small" onClick={() => jump(total)} title="跳到最后">结尾 ⏭</button>
      <input type="range" min="0" max={total} value={k} onInput={(e) => jump(Number((e.target as HTMLInputElement).value))} />
      <span class="muted">{k}/{total} 步</span>
      <button class="btn small" onClick={onExport} title="导出这局的回放文件，别人导入后能看">导出</button>
      <span class="replay-rate"><RichSelect value={String(rate)} onChange={(v) => setRate(Number(v))} options={RATES.map(([ms, label]) => ({ value: String(ms), label }))} /></span>
    </span>
    </div>
  );
  return <Board session={session} extra={controls} leave={{ to: '/stats', label: '回战绩', hint: '回到我的战绩' }} />;
}
