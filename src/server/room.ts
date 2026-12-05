import { aiChoose } from '../ai';
import { Game, ENGINE_VERSION, type HistoryEntry } from '../engine/game';
import { DEFAULT_OPTIONS, winnersOf, type Choice, type Decision, type GameOptions } from '../engine/types';
import { PACKS } from '../data';
import { viewFor } from '../engine/view';
import { defaultResponse, isResponse } from '../shared/decision-kind';
import type { ClientMsg, RoomConfig, RoomInfo, RoomSummary, Seat, ServerMsg, TurnWait } from '../shared/protocol';
import { digestGame } from '../shared/stats';
import { earnInputOf } from '../shared/coins';
import { aiLevelOf, type AiLevel } from '../shared/ai-level';
import type { SeatLook } from '../shared/rewards';
import type { Identity, MatchRecord } from './types';

/**
 * 一局对局的房间逻辑，与平台无关：开房、入座、出牌、广播、存选择序列、回放恢复、大厅更新、
 * 掉线托管、超时代选、断线重连补齐。
 * Cloudflare 的 GameDO 和本地 Node 服务各自只写一层薄适配（存储、连接列表、定时唤醒）。
 */

/** look：真人的外观（成就奖励，见 shared/rewards.ts 的 SeatLook），每次连上时刷新 */
/** AI 的 level：档位（旧房间没有，按冒险者） */
export type Occupant = { kind: 'human'; id: string; name: string; guest: boolean; look?: SeatLook } | { kind: 'ai'; name: string; level?: AiLevel };

export interface Meta {
  id: string;
  code: string;
  name: string;
  private: boolean;
  status: RoomInfo['status'];
  config: RoomConfig;
  host: Identity;
  seats: (Occupant | null)[];
  seed?: number;
  /** 开局时的引擎版本（旧对局没有，按 1 回放） */
  v?: number;
  /** 开局时冻结的座位名单（回放用）；之后房主让 AI 接管座位也不影响回放。旧对局没有，按 seats 推 */
  players?: { name: string; ai: boolean; aiLevel?: AiLevel }[];
  /** 被房主请离座位的人：不再自动入座 */
  kicked?: string[];
  recorded?: boolean;
  createdAt: number;
  /** 开局时间（战绩统计算时长；旧对局没有） */
  startedAt?: number;
}

/** 运行时计时（持久化，DO 休眠唤醒后倒计时不重来） */
export interface Runtime {
  /** 当前这批询问开始时的步数 */
  batch: number;
  /** 当前这批询问开始的时刻 */
  at: number;
  /** 掉线的真人：userId → 掉线时刻 */
  off: Record<string, number>;
  /** 已经提示过“AI 代打中”的座位（DO 休眠唤醒后据此判断托管状态有没有变化） */
  px?: number[];
}

/** 每个连接上挂的状态（DO 用 serializeAttachment 存，休眠后还在） */
export interface Attach {
  userId: string;
  name: string;
  /** 已经发给这个连接的原始日志长度 */
  logSent: number;
  /** 这个人装备的外观（连上时由平台层从账号读出来；游客没有） */
  look?: SeatLook;
}

export interface RoomSock {
  send(data: string): void;
  getAtt(): Attach;
  setAtt(a: Attach): void;
}

export interface RoomStore {
  load(): { meta: Meta | null; moves: HistoryEntry[]; rt: Runtime | null };
  saveMeta(m: Meta): void;
  saveRuntime(r: Runtime): void;
  putMove(seq: number, seat: number, v: Choice): void;
  clearMoves(): void;
  /** 删掉 seq ≥ from 的记录 */
  truncateMoves(from: number): void;
}

export interface RoomSettings {
  /** AI 每步之间的停顿（毫秒），让真人看得清 */
  aiDelayMs: number;
  /** 掉线多久后由 AI 代打（毫秒） */
  offlineProxyMs: number;
}

export interface RoomHost {
  store: RoomStore;
  /** 当前打开着的连接（正在关闭的不算） */
  sockets(): RoomSock[];
  /** 在 at 时刻调用一次 alarm()（覆盖之前的定时即可） */
  wakeAt(at: number): void;
  /** 更新大厅里的房间摘要 */
  lobby(summary: RoomSummary): void;
  /** 写战绩 */
  record(r: MatchRecord): void;
  settings: RoomSettings;
}

export const DEFAULT_TURN_TIMEOUT = 90;
export const DEFAULT_REACT_TIMEOUT = 20;
export const DEFAULT_SETTINGS: RoomSettings = { aiDelayMs: 700, offlineProxyMs: 20000 };

const AI_NAMES = ['阿尔德', '贝琳', '卡斯帕', '黛芙妮', '埃德蒙', '菲奥娜'];

/** AI 来做选择的原因：AI 座位 / 掉线托管 / 响应类超时 / 主决策超时 */
type Why = 'ai' | 'proxy' | 'react' | 'main';

export class RoomCore {
  meta: Meta | null = null;
  game: Game | null = null;
  private aiTimer: ReturnType<typeof setTimeout> | undefined;
  private sentLog = 0;
  private rollWait = 0;
  private rt: Runtime = { batch: -1, at: 0, off: {} };
  /** 正在托管的座位 */
  private proxied = new Set<number>();
  private lastTurn = '';
  private wakeSet = 0;

  constructor(private host: RoomHost) {
    const { meta, moves, rt } = host.store.load();
    this.meta = meta;
    if (rt) this.rt = rt;
    if (meta?.seed !== undefined) {
      // 旧版本引擎录下的对局：回放到对不上的那一步为止，丢掉之后的记录，从那里接着玩
      const r = Game.replayPartial(this.setup(), moves);
      this.game = r.game;
      if (r.applied < moves.length) host.store.truncateMoves(r.applied);
      this.sentLog = this.game.s.log.length;
      // 唤醒时恢复已经提示过的托管状态，之后的变化照常提示
      this.proxied = new Set(this.rt.px ?? []);
    }
  }

  private get settings() {
    return this.host.settings;
  }

  private setup() {
    const m = this.meta!;
    return {
      seed: m.seed!,
      options: m.config.options,
      seats: m.players ?? m.seats.filter((x): x is Occupant => !!x).map(seatSetupOf),
      v: m.v ?? 1,
    };
  }

  private saveMeta() {
    this.host.store.saveMeta(this.meta!);
  }

  // ---------- 平台调用 ----------

  init(o: { id: string; code: string; name: string; private: boolean; host: Identity; config: RoomConfig }) {
    if (this.meta) return;
    const seats: (Occupant | null)[] = Array(o.config.seats).fill(null);
    seats[0] = { kind: 'human', id: o.host.id, name: o.host.name, guest: o.host.guest };
    this.meta = { ...o, seats, status: 'waiting', createdAt: Date.now() };
    this.saveMeta();
  }

  replayData() {
    const m = this.meta;
    if (!m || m.seed === undefined || !this.game || m.status !== 'ended') return null;
    return { setup: this.setup(), history: this.game.history };
  }

  /**
   * 有人要连进来：返回挂在连接上的初始状态；房间不存在返回 null。等待中会自动坐到第一个空座位。
   * look：这个人装备的外观（平台层从账号读出来）。已经坐着的（重连、对局中回来）顺手刷新，房间里的人随座位信息一起收到。
   */
  accept(user: Identity, look?: SeatLook): Attach | null {
    const m = this.meta;
    if (!m) return null;
    const lk = user.guest ? undefined : look;
    const cur = this.seatOf(user.id);
    if (cur !== null) {
      const o = m.seats[cur];
      if (o?.kind === 'human' && JSON.stringify(o.look ?? null) !== JSON.stringify(lk ?? null)) {
        const { look: _old, ...rest } = o;
        m.seats[cur] = { ...rest, ...(lk ? { look: lk } : {}) };
        this.saveMeta();
        if (user.id === m.host.id) this.updateLobby();
      }
    } else if (m.status === 'waiting' && !m.kicked?.includes(user.id)) {
      const i = m.seats.findIndex((x) => x === null);
      if (i >= 0) {
        m.seats[i] = { kind: 'human', id: user.id, name: user.name, guest: user.guest, ...(lk ? { look: lk } : {}) };
        this.saveMeta();
        this.updateLobby();
      }
    }
    return { userId: user.id, name: user.name, logSent: 0, ...(lk ? { look: lk } : {}) };
  }

  /** 连接已经登记到 sockets() 里 */
  opened(_ws: RoomSock) {
    this.broadcastRoom();
    this.tick();
  }

  /** 连接断开（已经不在 sockets() 里） */
  closed(_ws: RoomSock) {
    this.tick();
    this.broadcastRoom();
  }

  alarm() {
    this.wakeSet = 0;
    this.tick();
  }

  message(ws: RoomSock, raw: string) {
    let msg: ClientMsg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    const m = this.meta;
    if (!m || !msg || typeof msg !== 'object') return;
    const att = ws.getAtt();
    const seat = this.seatOf(att.userId);
    const isHost = att.userId === m.host.id;
    switch (msg.type) {
      case 'hello': {
        // 重连：客户端带回已收到的日志位置，只补发缺的部分；对不上（比如对局被截断过）就整份重发
        const g = this.game;
        let from = 0;
        if (g && typeof msg.log === 'number' && Number.isInteger(msg.log) && msg.log >= 0 && msg.log <= g.s.log.length && (Number(msg.seq) || 0) <= g.history.length) from = msg.log;
        att.logSent = from;
        ws.setAtt(att);
        this.sendRoom(ws);
        this.sendView(ws, from === 0, true);
        this.send(ws, this.turnMsg());
        this.tick();
        break;
      }
      case 'config': {
        if (!isHost || m.status !== 'waiting') return;
        m.config = sanitizeConfig(msg.config);
        // 调整座位数：多出来的座位上的人站起来
        const n = m.config.seats;
        if (m.seats.length > n) {
          const extra = m.seats.slice(n).filter((x): x is Occupant => !!x && x.kind === 'human');
          m.seats = m.seats.slice(0, n);
          for (const o of extra) {
            const i = m.seats.findIndex((x) => x === null);
            if (i >= 0) m.seats[i] = o;
          }
        } else while (m.seats.length < n) m.seats.push(null);
        this.saveMeta();
        this.broadcastRoom();
        this.updateLobby();
        break;
      }
      case 'sit': {
        if (m.status !== 'waiting' || !Number.isInteger(msg.seat) || msg.seat < 0 || msg.seat >= m.seats.length) return;
        if (m.kicked?.includes(att.userId)) return this.send(ws, { type: 'error', msg: '房主请你观战' });
        const target = m.seats[msg.seat];
        if (target && !(target.kind === 'ai' && isHost)) return;
        const occ: Occupant = seat !== null ? m.seats[seat]! : { kind: 'human', id: att.userId, name: att.name, guest: att.userId.startsWith('g_'), ...(att.look ? { look: att.look } : {}) };
        if (seat !== null) m.seats[seat] = null;
        m.seats[msg.seat] = occ;
        this.saveMeta();
        this.broadcastRoom();
        this.updateLobby();
        break;
      }
      case 'leave':
        if (m.status !== 'waiting' || seat === null || isHost) return;
        m.seats[seat] = null;
        this.saveMeta();
        this.broadcastRoom();
        this.updateLobby();
        break;
      case 'kick': {
        if (!isHost || !Number.isInteger(msg.seat) || msg.seat < 0 || msg.seat >= m.seats.length) return;
        const cur = m.seats[msg.seat];
        if (cur?.kind === 'human' && cur.id === m.host.id) return;
        if (m.status === 'waiting') {
          // 等待中：空座 → AI → 空座循环；有人的座位 → 请他起来观战（之后不再自动入座）
          if (cur?.kind === 'human') {
            m.kicked = [...new Set([...(m.kicked ?? []), cur.id])];
            for (const w of this.host.sockets()) if (w.getAtt().userId === cur.id) this.send(w, { type: 'notice', text: '房主请你离开了座位，可以继续观战' });
          }
          m.seats[msg.seat] = cur === null ? this.newAi() : null;
        } else if (m.status === 'playing' && cur?.kind === 'human') {
          // 对局中：把掉线的真人座位永久交给 AI（名字不变）
          if (this.online().has(cur.id)) return this.send(ws, { type: 'error', msg: `${cur.name} 还在线，不能接管` });
          m.seats[msg.seat] = { kind: 'ai', name: cur.name };
          this.proxied.delete(msg.seat);
          this.rt.px = [...this.proxied];
          this.host.store.saveRuntime(this.rt);
          this.notice(`房主让 AI 接管了 ${cur.name} 的座位`);
        } else return;
        this.saveMeta();
        this.broadcastRoom();
        this.updateLobby();
        this.tick();
        break;
      }
      case 'start': {
        if (!isHost || m.status !== 'waiting') return;
        if (m.config.fillAi) for (let i = 0; i < m.seats.length; i++) if (!m.seats[i]) m.seats[i] = this.newAi();
        m.seats = m.seats.filter((x) => x !== null);
        if (m.seats.length < 2) {
          m.seats = [...m.seats, ...Array(m.config.seats - m.seats.length).fill(null)];
          return this.send(ws, { type: 'error', msg: '至少要 2 名玩家（可以打开“开局时空位由 AI 补上”）' });
        }
        this.start();
        break;
      }
      case 'choose': {
        if (!this.game || seat === null || m.status !== 'playing') return;
        if (msg.seq !== this.game.history.length) return this.sendView(ws, false);
        const err = this.game.submit(seat, msg.v);
        if (err) return this.send(ws, { type: 'error', msg: err });
        this.recordMove(this.game.history.length - 1);
        this.afterChange();
        break;
      }
      case 'aiLevel': {
        // 房主给等待中的 AI 座位换档位
        if (!isHost || m.status !== 'waiting' || !Number.isInteger(msg.seat)) return;
        const cur = m.seats[msg.seat];
        if (cur?.kind !== 'ai') return;
        m.seats[msg.seat] = { kind: 'ai', name: cur.name, ...(aiLevelOf(msg.level) === 'novice' ? { level: 'novice' as const } : {}) };
        this.saveMeta();
        this.broadcastRoom();
        break;
      }
      case 'chat': {
        const text = String(msg.text || '').slice(0, 200).trim();
        if (!text) return;
        this.broadcast({ type: 'chat', from: att.name, text, at: Date.now() });
        break;
      }
    }
  }

  // ---------- 对局 ----------

  /** 新放上去的 AI：档位按房间设置的默认档位 */
  private newAi(): Occupant {
    const lv = aiLevelOf(this.meta!.config.aiLevel);
    return { kind: 'ai', name: this.aiName(), ...(lv === 'novice' ? { level: lv } : {}) };
  }

  private aiName() {
    const used = new Set(this.meta!.seats.map((x) => x?.name));
    return 'AI·' + (AI_NAMES.find((n) => !used.has('AI·' + n)) ?? '无名');
  }

  private start() {
    const m = this.meta!;
    m.seed = crypto.getRandomValues(new Uint32Array(1))[0] | 0;
    m.v = ENGINE_VERSION;
    m.status = 'playing';
    m.startedAt = Date.now();
    m.config.seats = m.seats.length;
    m.players = (m.seats as Occupant[]).map(seatSetupOf);
    this.saveMeta();
    this.host.store.clearMoves();
    this.game = new Game(this.setup());
    this.sentLog = 0;
    this.broadcastRoom();
    this.afterChange();
    this.updateLobby();
  }

  private recordMove(i: number) {
    const h = this.game!.history[i];
    this.host.store.putMove(i, h.seat, h.v);
  }

  private afterChange() {
    if (this.game) {
      const log = this.game.s.log;
      const fresh = log.slice(Math.min(this.sentLog, log.length));
      const rolls = fresh.filter((e) => e.dice || e.fight).length;
      const cards = fresh.filter((e) => e.kind === 'card' && e.card).length;
      this.sentLog = log.length;
      // 等客户端把骰子、翻牌动画放完再让 AI 接着走
      this.rollWait = Math.min(rolls, 3) * 900 + Math.min(cards, 3) * 700;
    }
    if (this.game?.over) this.finish();
    for (const w of this.host.sockets()) this.sendView(w, false);
    this.tick();
  }

  /** 这一问的超时（毫秒）；0 = 不限时。房间里只有一个真人时没人在等，不限时 */
  private limitFor(d: Decision): number {
    const m = this.meta!;
    const humans = m.seats.filter((x) => x?.kind === 'human').length;
    if (humans < 2) return 0;
    const c = m.config;
    const sec = isResponse(d) ? (c.reactTimeout ?? DEFAULT_REACT_TIMEOUT) : (c.turnTimeout ?? DEFAULT_TURN_TIMEOUT);
    return Math.max(0, sec) * 1000;
  }

  private pending(): Decision[] {
    const g = this.game;
    return g ? g.waiting.filter((_, i) => g.answers[i] === undefined) : [];
  }

  private computeProxied(now: number, online: Set<string>): Set<number> {
    const out = new Set<number>();
    const m = this.meta;
    if (!m || m.status !== 'playing') return out;
    m.seats.forEach((o, i) => {
      if (o?.kind !== 'human' || online.has(o.id)) return;
      const since = this.rt.off[o.id];
      if (since !== undefined && now - since >= this.settings.offlineProxyMs) out.add(i);
    });
    return out;
  }

  /**
   * 调度：谁该由 AI 来选、什么时候。每次局面或连接变化都调一次。
   * - AI 座位：稍等一下就选
   * - 掉线超过 offlineProxyMs 的真人：AI 代打，重连后交还
   * - 在线真人：响应类询问超时选默认的不发动；主决策超时由 AI 代选
   */
  private tick() {
    clearTimeout(this.aiTimer);
    this.aiTimer = undefined;
    const m = this.meta;
    const g = this.game;
    if (!m || !g || g.over || m.status !== 'playing') {
      if (m) this.pushTurn();
      return;
    }
    const now = Date.now();
    const online = this.online();
    const rt = this.rt;
    let dirty = false;
    // 掉线计时
    for (const o of m.seats) {
      if (o?.kind !== 'human') continue;
      if (online.has(o.id)) {
        if (o.id in rt.off) {
          delete rt.off[o.id];
          dirty = true;
        }
      } else if (!(o.id in rt.off)) {
        rt.off[o.id] = now;
        dirty = true;
      }
    }
    // 当前这批询问开始的时刻（一批里有人先答了，其余人的倒计时不重来）
    const batch = g.history.length - g.answers.filter((a) => a !== undefined).length;
    if (rt.batch !== batch) {
      rt.batch = batch;
      rt.at = now + this.rollWait;
      dirty = true;
    }
    if (dirty) this.host.store.saveRuntime(rt);

    // 托管状态变化：提示所有人
    const prox = this.computeProxied(now, online);
    let changed = false;
    for (const i of prox) if (!this.proxied.has(i)) {
      this.notice(`${m.seats[i]!.name} 掉线，AI 代打中`);
      changed = true;
    }
    for (const i of this.proxied) if (!prox.has(i)) {
      const o = m.seats[i];
      if (o?.kind === 'human') this.notice(online.has(o.id) ? `${o.name} 回来了，交还操控` : `${o.name} 的座位已由 AI 接管`);
      changed = true;
    }
    this.proxied = prox;
    if (changed) {
      rt.px = [...prox];
      this.host.store.saveRuntime(rt);
      this.broadcastRoom();
    }

    let wake = Infinity;
    // 还没到托管时间的掉线真人：到点叫醒一次
    m.seats.forEach((o, i) => {
      if (o?.kind === 'human' && !online.has(o.id) && !prox.has(i)) wake = Math.min(wake, rt.off[o.id] + this.settings.offlineProxyMs);
    });
    const pending = this.pending();
    let next: { seat: number; at: number; why: Why } | null = null;
    for (const d of pending) {
      const o = m.seats[d.seat];
      if (!o) continue;
      let at: number;
      let why: Why;
      if (o.kind === 'ai') [at, why] = [now, 'ai'];
      else if (prox.has(d.seat)) [at, why] = [now, 'proxy'];
      else {
        const lim = this.limitFor(d);
        at = lim ? rt.at + lim : Infinity;
        why = isResponse(d) ? 'react' : 'main';
      }
      if (at < (next?.at ?? Infinity)) next = { seat: d.seat, at, why };
    }
    this.pushTurn();
    if (next && next.at <= now) {
      const humanWaiting = pending.some((d) => {
        const o = m.seats[d.seat];
        return o?.kind === 'human' && !prox.has(d.seat);
      });
      const auto = next.why === 'ai' || next.why === 'proxy';
      const delay = auto ? (humanWaiting ? 60 : this.settings.aiDelayMs) + this.rollWait : 0;
      const { seat, why } = next;
      this.aiTimer = setTimeout(() => this.act(g, seat, why), delay);
    } else if (next) wake = Math.min(wake, next.at);
    // 同一个时刻不重复设定时（DO 的闹钟是一次存储写入）
    if (wake < Infinity && wake + 50 !== this.wakeSet) {
      this.wakeSet = wake + 50;
      this.host.wakeAt(this.wakeSet);
    }
  }

  /** 由 AI（或默认项）替某个座位做出当前选择 */
  private act(g: Game, seat: number, why: Why) {
    const d = g.pendingFor(seat);
    if (!d || this.game !== g) return;
    let v: Choice | null = why === 'react' ? defaultResponse(d) : null;
    if (v === null) {
      try {
        // AI 座位按它的档位；掉线托管、超时代选替真人做决定，用冒险者
        const o = this.meta!.seats[seat];
        v = aiChoose(g, d, why === 'ai' && o?.kind === 'ai' ? aiLevelOf(o.level) : 'adventurer');
      } catch {
        v = d.options[0].v;
      }
    }
    if (g.submit(seat, v)) g.submit(seat, d.options[0].v);
    this.recordMove(g.history.length - 1);
    this.rollWait = 0;
    const name = this.meta!.seats[seat]?.name ?? '';
    if (why === 'main') this.notice(`${name} 超时，由 AI 代选`);
    else if (why === 'react') this.notice(`${name} 超时，默认不发动`);
    this.afterChange();
  }

  private finish() {
    const m = this.meta!;
    if (m.status === 'ended') return;
    m.status = 'ended';
    this.saveMeta();
    clearTimeout(this.aiTimer);
    this.broadcastRoom();
    this.updateLobby();
    if (!m.recorded && this.game) {
      m.recorded = true;
      this.saveMeta();
      const s = this.game.s;
      const setup = this.setup().seats;
      const occ = m.seats as Occupant[];
      const won = winnersOf(s);
      const players = s.players.map((p, i) => {
        const o = occ[i];
        return { userId: o?.kind === 'human' && !o.guest ? o.id : null, name: p.name, character: p.char ?? p.used.at(-1) ?? null, ai: setup[i]?.ai ?? o?.kind === 'ai', ...(won.includes(i) ? { won: true } : {}) };
      });
      const w = s.winner != null ? players[s.winner] : null;
      const dg = digestGame(s);
      // 金冠币：每个正式账号座位（开局时是真人、现在还是本人）按服务端局面结算；真人对手数按开局名单算
      const humanSeats = setup.map((x, i) => (x && !x.ai ? i : -1)).filter((i) => i >= 0);
      const levels = setup.map((x) => aiLevelOf(x?.aiLevel));
      const coins = players.flatMap((p, i) => (p.userId ? [{ userId: p.userId, input: earnInputOf(s, i, { humans: humanSeats.filter((j) => j !== i).length, levels }) }] : []));
      this.host.record({
        roomId: m.id, players, winner: w ? { userId: w.userId, name: w.name, character: w.character } : null,
        reason: s.winReason ?? '', rounds: s.round, options: m.config.options, finishedAt: Date.now(),
        ending: dg.ending, ...(dg.baseEnding ? { baseEnding: dg.baseEnding } : {}), startedAt: m.startedAt ?? null, seats: dg.seats,
        ...(coins.length ? { coins } : {}),
      });
    }
  }

  // ---------- 推送 ----------

  private seatOf(userId: string): number | null {
    const i = this.meta?.seats.findIndex((x) => x?.kind === 'human' && x.id === userId) ?? -1;
    return i >= 0 ? i : null;
  }

  private online(): Set<string> {
    return new Set(this.host.sockets().map((w) => w.getAtt().userId));
  }

  roomInfo(): RoomInfo {
    const m = this.meta!;
    const socks = this.host.sockets().map((w) => w.getAtt());
    const on = new Set(socks.map((a) => a.userId));
    const seats: (Seat | null)[] = m.seats.map((o, i) => {
      if (!o) return null;
      if (o.kind === 'ai') return { name: o.name, ai: true, aiLevel: aiLevelOf(o.level) };
      return { userId: o.id, name: o.name, online: on.has(o.id), proxy: this.proxied.has(i), ...(o.look ? { look: o.look } : {}) };
    });
    const seated = new Set(m.seats.map((o) => (o?.kind === 'human' ? o.id : '')));
    const spectators = [...new Map(socks.filter((a) => !seated.has(a.userId)).map((a) => [a.userId, a.name])).values()];
    return { id: m.id, code: m.code, name: m.name, host: m.host.name, hostId: m.host.id, status: m.status, config: m.config, seats, spectators };
  }

  private turnMsg(): ServerMsg {
    const m = this.meta;
    const waits: TurnWait[] = [];
    if (m && this.game && m.status === 'playing') {
      for (const d of this.pending()) {
        const o = m.seats[d.seat];
        const ai = !o || o.kind === 'ai' || this.proxied.has(d.seat);
        const lim = ai ? 0 : this.limitFor(d);
        waits.push({ seat: d.seat, deadline: lim ? this.rt.at + lim : null, react: isResponse(d), ai });
      }
    }
    return { type: 'turn', waits, now: Date.now() };
  }

  /** 等待信息有变化才广播 */
  private pushTurn() {
    const msg = this.turnMsg() as Extract<ServerMsg, { type: 'turn' }>;
    const key = JSON.stringify(msg.waits);
    if (key === this.lastTurn) return;
    this.lastTurn = key;
    this.broadcast(msg);
  }

  private notice(text: string) {
    this.broadcast({ type: 'notice', text });
  }

  private send(ws: RoomSock, msg: ServerMsg) {
    try { ws.send(JSON.stringify(msg)); } catch { /* 已断开 */ }
  }

  private broadcast(msg: ServerMsg) {
    const data = JSON.stringify(msg);
    for (const w of this.host.sockets()) {
      try { w.send(data); } catch { /* 已断开 */ }
    }
  }

  private sendRoom(ws: RoomSock) {
    const att = ws.getAtt();
    this.send(ws, { type: 'room', room: this.roomInfo(), you: this.seatOf(att.userId), host: att.userId === this.meta!.host.id });
  }

  private broadcastRoom() {
    if (!this.meta) return;
    for (const w of this.host.sockets()) this.sendRoom(w);
  }

  private sendView(ws: RoomSock, reset: boolean, catchup = false) {
    const g = this.game;
    if (!g) return;
    const att = ws.getAtt();
    const seat = this.seatOf(att.userId);
    const from = reset ? 0 : Math.min(att.logSent, g.s.log.length);
    const view = viewFor(g, seat, from);
    att.logSent = g.s.log.length;
    ws.setAtt(att);
    this.send(ws, { type: 'view', view, logReset: reset || from === 0, logEnd: g.s.log.length, catchup });
  }

  private updateLobby() {
    const m = this.meta!;
    const ho = m.seats.find((x) => x?.kind === 'human' && x.id === m.host.id);
    const hostLook = ho?.kind === 'human' ? ho.look : undefined;
    this.host.lobby({
      id: m.id, code: m.code, name: m.name, host: m.host.name, status: m.status,
      humans: m.seats.filter((x) => x?.kind === 'human').length, seats: m.seats.length, updatedAt: Date.now(),
      ...(hostLook ? { hostLook } : {}),
    });
  }
}

const clampSec = (v: unknown, def: number, max: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(max, Math.round(n))) : def;
};

/** 开局座位名单的一项（AI 档位只在新手档时写，旧数据缺省就是冒险者） */
const seatSetupOf = (o: Occupant) => ({ name: o.name, ai: o.kind === 'ai', ...(o.kind === 'ai' && o.level === 'novice' ? { aiLevel: 'novice' as const } : {}) });

export function sanitizeConfig(c: Partial<RoomConfig> | undefined): RoomConfig {
  const o: Partial<GameOptions> = c?.options ?? DEFAULT_OPTIONS;
  const trophy = ([7, 6, 5, 3] as const).find((x) => x === Number(o.trophy)) ?? 7;
  return {
    options: {
      trophy,
      raceToCrown: o.raceToCrown === true,
      charPick: o.charPick === 'random' ? 'random' : 'choose3',
      bonusStat: o.bonusStat === true,
      packs: ['base', ...(Array.isArray(o.packs) ? o.packs.filter((x) => typeof x === 'string' && x !== 'base' && PACKS.some((p) => p.id === x)) : [])],
      variants: (Array.isArray(o.variants) ? o.variants : []).filter((v) => ['reaper', 'quests', 'rewards', 'dragonTower', 'dragonNoOverlay', 'dragonChallenge', 'dragonWrath', 'dragonSpawn'].includes(v)),
      ending: typeof o.ending === 'string' && /^[a-z_]{1,40}$/.test(o.ending) ? o.ending : 'command',
      endingHidden: o.endingHidden === true,
    },
    seats: Math.max(2, Math.min(6, Math.round(Number(c?.seats) || 4))),
    fillAi: c?.fillAi !== false,
    aiLevel: aiLevelOf(c?.aiLevel),
    turnTimeout: clampSec(c?.turnTimeout, DEFAULT_TURN_TIMEOUT, 600),
    reactTimeout: clampSec(c?.reactTimeout, DEFAULT_REACT_TIMEOUT, 120),
  };
}
