import { signal } from '@preact/signals';
import { aiChoose } from '../../ai';
import { Game, ENGINE_VERSION } from '../../engine/game';
import type { Choice, GameOptions, LogEntry } from '../../engine/types';
import { viewFor, type GameView } from '../../engine/view';
import { go, prefs } from '../store';
import { autoAnswer, respName } from './autoskip';
import { askPrefs } from './respond';
import { fxTime } from './fx/timing';
import { queueBusy, turbo, whenIdle } from './fx/core';
import type { AiPeek, GameSession, OfflineSave, RespAhead } from './session';
import { sessionTracker } from '../achievements/store';
import { seatLooks } from '../cosmetics/store';
import { digestGame } from '../../shared/stats';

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

/** 新日志里的动画要播多久（毫秒），AI 等动画播完再走（时间表与 Board 的动画队列同出 fx/timing） */
export { fxTime };

export function offlineSession(save: OfflineSave): GameSession {
  const setup = { seed: save.seed, options: save.options, seats: save.seats, v: save.v ?? 1, ...(save.script ? { script: save.script } : {}) };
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
  // 成就：替这台设备上的真人座位检测（导入的存档、教学关不算，免得把别人的进度记到自己头上）
  const ach = save.imported || save.tutorial ? null : sessionTracker(`o:${save.id}`);
  // 外观（成就奖励）：第一个真人座位用自己账号的装备（没登录时就是默认外观），其他座位默认
  seatLooks.value = { mine: humans.length ? [humans[0]] : [], looks: [] };
  // 游玩时长：每次发布局面累计距上次的时间，挂机的空档最多算 2 分钟；打完以后不再累计
  let playMs = save.summary.playMs ?? 0;
  let tick = Date.now();
  const tickPlay = () => {
    const now = Date.now();
    if (!save.summary.over) playMs += Math.min(now - tick, 120_000);
    tick = now;
    return Math.round(playMs);
  };

  const publish = () => {
    const pending = g.waiting.filter((_, i) => g.answers[i] === undefined);
    // 热座：轮到哪位真人就显示他的视角
    const h = pending.find((d) => humans.includes(d.seat));
    if (h) me = h.seat;
    const v = viewFor(g, me);
    view.value = v;
    log.value = v.log;
    ach?.feed(v, v.log, humans);
    const s = g.s;
    // 教学关不写存档（也就不进“继续冒险”和战绩）
    if (!save.tutorial) putSave({
      ...save,
      history: g.history,
      auto: [...autoSteps],
      updatedAt: Date.now(),
      summary: {
        round: s.round, over: g.over, winner: s.winner != null ? s.players[s.winner].name : null, chars: s.players.map((p) => p.char), playMs: tickPlay(),
        ...(g.over ? { digest: digestGame(s) } : {}),
      },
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

  /** AI 行动引起的日志（超级快进时 Board 不播它们的动画）；按对象记，和 viewFor 过滤后的日志对得上 */
  const aiEntries = new WeakSet<LogEntry>();
  const aiSubmit = (seat: number, v: Choice, fallback: Choice) => {
    const n = g.s.log.length;
    if (g.submit(seat, v)) g.submit(seat, fallback);
    for (let i = n; i < g.s.log.length; i++) aiEntries.add(g.s.log[i]);
  };

  /**
   * 超级快进：先等真人自己的动画（×3）放完，然后 AI 的决定一口气执行到需要真人决定为止。
   * 每批最多跑几十毫秒就发布一次局面、让出主线程，免得页面卡住；中间不演示、不等动画
   */
  const fastForward = () => {
    idleCancel = whenIdle(() => {
      idleCancel = undefined;
      if (closed) return;
      const t0 = performance.now();
      let n = 0;
      while (!g.over && performance.now() - t0 < 40) {
        const d = g.waiting.find((x, i) => g.answers[i] === undefined && save.seats[x.seat].ai);
        if (!d) break;
        let v: Choice;
        try {
          v = aiChoose(g, d);
        } catch (e) {
          console.error(e);
          v = d.options[0].v;
        }
        aiSubmit(d.seat, v, d.options[0].v);
        n++;
      }
      ai.value = null;
      lastLog = g.s.log.length;
      if (n) publish();
      // 还没轮到真人：下一批
      timer = setTimeout(step, 0);
    });
  };

  /** 正在等动画队列放完的那一步（悔棋、关闭时取消） */
  let idleCancel: (() => void) | undefined;
  const stop = () => {
    clearTimeout(timer);
    idleCancel?.();
    idleCancel = undefined;
  };

  const step = () => {
    stop();
    if (closed || g.over) return;
    const d = g.waiting.find((x, i) => g.answers[i] === undefined && save.seats[x.seat].ai);
    if (!d) return;
    if (turbo()) return fastForward();
    const from = lastLog;
    lastLog = g.s.log.length;
    // 真人同时在做主决策（不是响应询问）时，不必在托盘上演示 AI 的选项；但照样等动画播完
    const humanMain = g.waiting.some((x, i) => g.answers[i] === undefined && !save.seats[x.seat].ai && !x.resp);
    const sp = prefs.value.speed;
    // AI 一步一步来：先等动画播完，摆出它面前的选项，过一会儿亮出选择，再执行。
    // 设置里关掉“AI 演示”时不摆选项，但照样先等动画播完
    const demo = !!sp && !humanMain && d.options.length >= 2 && prefs.value.aiDemo !== false;
    const think = demo ? 700 * sp : 30;
    const show = demo ? 650 * sp : 0;
    const run = () => {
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
        aiSubmit(d.seat, v, d.options[0].v);
        publish();
        step();
      };
      // 只有一个选项、或者真人正在做主决策时，不必演示
      if (!demo) return commit();
      ai.value = peek(null);
      timer = setTimeout(() => {
        ai.value = peek(Math.max(0, d.options.findIndex((o) => o.v === v)));
        timer = setTimeout(commit, show);
      }, think);
    };
    // 先按时间表预估等一段（基础停顿 + 这批日志的动画），再等 Board 的动画队列真正放完（积压时会更久）；
    // 真的等过队列的话，再留一点给属性飞行、镜头移动
    timer = setTimeout(() => {
      if (closed) return;
      const waited = queueBusy();
      idleCancel = whenIdle(() => {
        idleCancel = undefined;
        if (waited && sp) timer = setTimeout(run, 350 * sp);
        else run();
      });
    }, 250 * sp + fxTime(g.s.log, from));
  };

  publish();
  step();

  return {
    kind: 'offline',
    mine: (seat: number) => humans.includes(seat),
    aiDriven: (e: LogEntry) => aiEntries.has(e) || (e.seat !== undefined && !!save.seats[e.seat]?.ai),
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
    // 教学关不能悔棋：引导只往前走
    undo: save.tutorial ? undefined : () => {
      // 退回到最近一次真人亲手做的选择之前（自动应答的步一并退回）
      const h = g.history;
      let i = h.length - 1;
      while (i >= 0 && (!humans.includes(h[i].seat) || autoSteps.has(i))) i--;
      if (i < 0) return;
      for (const k of [...autoSteps]) if (k >= i) autoSteps.delete(k);
      stop();
      ai.value = null;
      g = Game.replay(setup, h.slice(0, i));
      lastLog = g.s.log.length;
      publish();
      step();
    },
    replay: save.tutorial ? undefined : () => go(`/replay/local:${save.id}`),
    rematch: save.tutorial ? undefined : () => go(`/offline/${newSave(save.seats, save.options).id}`),
    close: () => {
      closed = true;
      seatLooks.value = { mine: [], looks: [] };
      stop();
      clearTimeout(aheadTimer);
    },
  };
}
