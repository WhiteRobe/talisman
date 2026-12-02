import { signal } from '@preact/signals';
import { aiChoose } from '../../ai';
import { Game, ENGINE_VERSION } from '../../engine/game';
import type { Choice, GameOptions, LogEntry } from '../../engine/types';
import { viewFor, type GameView } from '../../engine/view';
import { go, prefs } from '../store';
import { autoAnswer, respName } from './autoskip';
import { askPrefs } from './respond';
import type { AiPeek, GameSession, OfflineSave, RespAhead } from './session';

const KEY = 'tl.saves.v1';

export function listSaves(): OfflineSave[] {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, OfflineSave>;
    return Object.values(all).sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function getSave(id: string): OfflineSave | undefined {
  return listSaves().find((s) => s.id === id);
}

export function putSave(s: OfflineSave) {
  const all = Object.fromEntries(listSaves().map((x) => [x.id, x]));
  all[s.id] = s;
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // 存储满了：删掉最旧的已结束存档再试
    const old = listSaves().filter((x) => x.summary.over).pop();
    if (old) {
      delete all[old.id];
      localStorage.setItem(KEY, JSON.stringify(all));
    }
  }
}

export function deleteSave(id: string) {
  const all = Object.fromEntries(listSaves().map((x) => [x.id, x]));
  delete all[id];
  localStorage.setItem(KEY, JSON.stringify(all));
}

export function newSave(seats: { name: string; ai: boolean }[], options: GameOptions): OfflineSave {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const seed = crypto.getRandomValues(new Uint32Array(1))[0] | 0;
  const now = Date.now();
  const save: OfflineSave = { id, seed, options, seats, v: ENGINE_VERSION, history: [], createdAt: now, updatedAt: now, summary: { round: 1, over: false, chars: [] } };
  putSave(save);
  return save;
}

/** 新日志里的动画要播多久（毫秒），AI 等动画播完再走 */
export function fxTime(entries: LogEntry[]): number {
  const sp = prefs.value.speed;
  if (!sp) return 0;
  let t = 0;
  for (const e of entries) {
    if (e.fight) t += 3300;
    else if (e.dice) t += 1600;
    else if (e.kind === 'card' && e.card) t += 1200;
    else if (e.kind === 'move') t += 800;
  }
  return Math.min(t, 7000) * sp;
}

export function offlineSession(save: OfflineSave): GameSession {
  const setup = { seed: save.seed, options: save.options, seats: save.seats, v: save.v ?? 1 };
  let g: Game;
  try {
    // 旧版本引擎的存档：回放到对不上的那一步为止，从那里接着玩
    const r = Game.replayPartial(setup, save.history);
    g = r.game;
    if (r.applied < save.history.length) console.warn(`存档回放到第 ${r.applied} / ${save.history.length} 步，之后的记录与当前规则对不上，已丢弃`);
  } catch (e) {
    console.error(e);
    g = new Game(setup);
  }
  const view = signal<GameView | null>(null);
  const log = signal<LogEntry[]>([]);
  const ai = signal<AiPeek | null>(null);
  const ahead = signal<RespAhead | null>(null);
  // 自动应答的步（history 下标）：悔棋时一并退回，不然会停在一个立刻又被自动跳过的询问上
  const autoSteps = new Set<number>((save.auto ?? []).filter((k) => k < g.history.length));
  let aheadTimer: ReturnType<typeof setTimeout> | undefined;
  const humans = save.seats.map((s, i) => (s.ai ? -1 : i)).filter((i) => i >= 0);
  let me = humans[0] ?? null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;
  let lastLog = g.s.log.length;

  const publish = () => {
    const pending = g.waiting.filter((_, i) => g.answers[i] === undefined);
    // 热座：轮到哪位真人就显示他的视角
    const h = pending.find((d) => humans.includes(d.seat));
    if (h) me = h.seat;
    const v = viewFor(g, me);
    view.value = v;
    log.value = v.log;
    const s = g.s;
    putSave({
      ...save,
      history: g.history,
      auto: [...autoSteps],
      updatedAt: Date.now(),
      summary: { round: s.round, over: g.over, winner: s.winner != null ? s.players[s.winner].name : null, chars: s.players.map((p) => p.char) },
    });
    lookahead();
  };

  /**
   * 预演：当前是真人的响应询问时，另起一局回放到这里、一路选“不发动”，看紧接着还会问他哪些响应
   * （中间插进别人的选择、主决策就停）。不改动真正的对局，只给托盘显示“还有 N 个可发动”
   */
  const lookahead = () => {
    clearTimeout(aheadTimer);
    const d = me !== null ? g.pendingFor(me) : undefined;
    if (!d?.resp || autoAnswer(d, askPrefs())) {
      ahead.value = null;
      return;
    }
    const seq = g.history.length;
    const cur = g;
    aheadTimer = setTimeout(() => {
      if (closed || g !== cur || g.history.length !== seq) return;
      const list: RespAhead['list'] = [];
      try {
        const sim = Game.replay(setup, g.history);
        let x = d;
        for (let k = 0; k < 8 && x.resp; k++) {
          if (sim.submit(x.seat, x.resp.def)) break;
          const pend = sim.waiting.filter((_, i) => sim.answers[i] === undefined);
          if (pend.length !== 1 || pend[0].seat !== d.seat || !pend[0].resp) break;
          x = pend[0];
          // 本来就会被自动跳过的不算
          if (!autoAnswer(x, askPrefs())) list.push({ src: x.resp!.src, name: respName(x.resp!), prompt: x.prompt });
        }
      } catch (e) {
        console.warn(e);
      }
      ahead.value = { seq, list };
    }, 0);
  };

  const step = () => {
    clearTimeout(timer);
    if (closed || g.over) return;
    const d = g.waiting.find((x, i) => g.answers[i] === undefined && save.seats[x.seat].ai);
    if (!d) return;
    const fresh = g.s.log.slice(lastLog);
    lastLog = g.s.log.length;
    const humanWaiting = g.waiting.some((x, i) => g.answers[i] === undefined && !save.seats[x.seat].ai);
    const sp = prefs.value.speed;
    // AI 一步一步来：先等动画播完，摆出它面前的选项，过一会儿亮出选择，再执行
    const think = humanWaiting || !sp ? 30 : 700 * sp;
    const show = humanWaiting || !sp ? 0 : 650 * sp;
    timer = setTimeout(() => {
      if (closed) return;
      let v: Choice;
      try {
        v = aiChoose(g, d);
      } catch (e) {
        console.error(e);
        v = d.options[0].v;
      }
      const peek = (pick: number | null): AiPeek => ({ seat: d.seat, prompt: d.prompt, options: d.options.map((o) => ({ v: String(o.v), label: o.label, hint: o.hint })), pick, spaces: d.spaces, card: d.card });
      const commit = () => {
        if (closed) return;
        ai.value = null;
        if (g.submit(d.seat, v)) g.submit(d.seat, d.options[0].v);
        publish();
        step();
      };
      // 只有一个选项、或者有人类同时在等时，不必演示
      if (!show || d.options.length < 2) return commit();
      ai.value = peek(null);
      timer = setTimeout(() => {
        ai.value = peek(Math.max(0, d.options.findIndex((o) => o.v === v)));
        timer = setTimeout(commit, show);
      }, think);
    }, (humanWaiting ? 30 : 250 * (sp || 0)) + fxTime(fresh));
  };

  publish();
  step();

  return {
    kind: 'offline',
    view,
    log,
    ai,
    ahead,
    choose: (v: Choice, meta?: { auto?: boolean }) => {
      if (me === null) return;
      const at = g.history.length;
      const err = g.submit(me, v);
      if (err) {
        console.warn(err);
        return;
      }
      if (meta?.auto) autoSteps.add(at);
      lastLog = Math.min(lastLog, g.s.log.length);
      publish();
      step();
    },
    undo: () => {
      // 退回到最近一次真人亲手做的选择之前（自动应答的步一并退回）
      const h = g.history;
      let i = h.length - 1;
      while (i >= 0 && (!humans.includes(h[i].seat) || autoSteps.has(i))) i--;
      if (i < 0) return;
      for (const k of [...autoSteps]) if (k >= i) autoSteps.delete(k);
      clearTimeout(timer);
      g = Game.replay(setup, h.slice(0, i));
      lastLog = g.s.log.length;
      publish();
      step();
    },
    replay: () => go(`/replay/local:${save.id}`),
    rematch: () => go(`/offline/${newSave(save.seats, save.options).id}`),
    close: () => {
      closed = true;
      clearTimeout(timer);
      clearTimeout(aheadTimer);
    },
  };
}
