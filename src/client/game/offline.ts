import { signal } from '@preact/signals';
import { aiChoose } from '../../ai';
import { Game, ENGINE_VERSION } from '../../engine/game';
import type { Choice, GameOptions, LogEntry } from '../../engine/types';
import { viewFor, type GameView } from '../../engine/view';
import { prefs } from '../store';
import type { GameSession, OfflineSave } from './session';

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
    if (e.fight) t += 1500;
    else if (e.dice) t += 700;
    else if (e.kind === 'card' && e.card) t += 900;
  }
  return Math.min(t, 4000) * sp;
}

export function offlineSession(save: OfflineSave): GameSession {
  const setup = { seed: save.seed, options: save.options, seats: save.seats, v: save.v ?? 1 };
  let g: Game;
  try {
    g = Game.replay(setup, save.history);
  } catch (e) {
    console.error(e);
    g = new Game(setup);
  }
  const view = signal<GameView | null>(null);
  const log = signal<LogEntry[]>([]);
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
      updatedAt: Date.now(),
      summary: { round: s.round, over: g.over, winner: s.winner != null ? s.players[s.winner].name : null, chars: s.players.map((p) => p.char) },
    });
  };

  const step = () => {
    clearTimeout(timer);
    if (closed || g.over) return;
    const d = g.waiting.find((x, i) => g.answers[i] === undefined && save.seats[x.seat].ai);
    if (!d) return;
    const fresh = g.s.log.slice(lastLog);
    lastLog = g.s.log.length;
    const humanWaiting = g.waiting.some((x, i) => g.answers[i] === undefined && !save.seats[x.seat].ai);
    const base = prefs.value.speed ? 450 * prefs.value.speed : 30;
    timer = setTimeout(() => {
      if (closed) return;
      let v: Choice;
      try {
        v = aiChoose(g, d);
      } catch (e) {
        console.error(e);
        v = d.options[0].v;
      }
      if (g.submit(d.seat, v)) g.submit(d.seat, d.options[0].v);
      publish();
      step();
    }, (humanWaiting ? 30 : base) + fxTime(fresh));
  };

  publish();
  step();

  return {
    kind: 'offline',
    view,
    log,
    choose: (v: Choice) => {
      if (me === null) return;
      const err = g.submit(me, v);
      if (err) {
        console.warn(err);
        return;
      }
      lastLog = Math.min(lastLog, g.s.log.length);
      publish();
      step();
    },
    undo: () => {
      // 退回到最近一次真人选择之前
      const h = g.history;
      let i = h.length - 1;
      while (i >= 0 && !humans.includes(h[i].seat)) i--;
      if (i < 0) return;
      clearTimeout(timer);
      g = Game.replay(setup, h.slice(0, i));
      lastLog = g.s.log.length;
      publish();
      step();
    },
    close: () => {
      closed = true;
      clearTimeout(timer);
    },
  };
}
