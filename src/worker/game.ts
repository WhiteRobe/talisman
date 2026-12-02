import { DurableObject } from 'cloudflare:workers';
import { aiChoose } from '../ai';
import { Game, ENGINE_VERSION } from '../engine/game';
import { DEFAULT_OPTIONS, type Choice, type GameOptions } from '../engine/types';
import { PACKS } from '../data';
import { viewFor } from '../engine/view';
import type { ClientMsg, RoomConfig, RoomInfo, RoomSummary, Seat, ServerMsg } from '../shared/protocol';
import { lobbyStub, type Env, type Identity } from './env';

type Occupant = { kind: 'human'; id: string; name: string; guest: boolean } | { kind: 'ai'; name: string };

interface Meta {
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
  recorded?: boolean;
  createdAt: number;
}

interface Attach {
  userId: string;
  name: string;
  logSent: number;
}

const AI_NAMES = ['阿尔德', '贝琳', '卡斯帕', '黛芙妮', '埃德蒙', '菲奥娜'];

/** 一局对局：权威状态。持久化 = 元数据 + 选择序列；唤醒时回放重建。 */
export class GameDO extends DurableObject<Env> {
  private meta: Meta | null = null;
  private game: Game | null = null;
  private aiTimer: ReturnType<typeof setTimeout> | undefined;
  private sentLog = 0;
  private rollWait = 0;
  /** 每个座位当前待决选择开始等待的时间（掉线托管用） */
  private waitSince = new Map<number, number>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS moves (seq INTEGER PRIMARY KEY, seat INTEGER NOT NULL, v TEXT NOT NULL)');
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    const row = ctx.storage.sql.exec<{ v: string }>("SELECT v FROM kv WHERE k = 'meta'").toArray()[0];
    if (row) this.meta = JSON.parse(row.v);
    if (this.meta?.seed !== undefined) {
      const moves = ctx.storage.sql.exec<{ seat: number; v: string }>('SELECT seat, v FROM moves ORDER BY seq').toArray();
      // 旧版本引擎录下的对局：回放到对不上的那一步为止，丢掉之后的记录，从那里接着玩
      const r = Game.replayPartial(this.setup(), moves.map((m) => ({ seat: m.seat, v: m.v as Choice })));
      this.game = r.game;
      if (r.applied < moves.length) ctx.storage.sql.exec('DELETE FROM moves WHERE seq >= ?', r.applied);
      this.sentLog = this.game.s.log.length;
    }
  }

  private setup() {
    const m = this.meta!;
    return {
      seed: m.seed!,
      options: m.config.options,
      seats: m.seats.filter((x): x is Occupant => !!x).map((o) => ({ name: o.name, ai: o.kind === 'ai' })),
      v: m.v ?? 1,
    };
  }

  private saveMeta() {
    this.ctx.storage.sql.exec("INSERT OR REPLACE INTO kv (k, v) VALUES ('meta', ?)", JSON.stringify(this.meta));
  }

  // ---------- RPC（Worker 调用） ----------

  async init(o: { id: string; code: string; name: string; private: boolean; host: Identity; config: RoomConfig }) {
    if (this.meta) return;
    const seats: (Occupant | null)[] = Array(o.config.seats).fill(null);
    seats[0] = { kind: 'human', id: o.host.id, name: o.host.name, guest: o.host.guest };
    this.meta = { ...o, seats, status: 'waiting', createdAt: Date.now() };
    this.saveMeta();
  }

  async replayData() {
    const m = this.meta;
    if (!m || m.seed === undefined || !this.game || m.status !== 'ended') return null;
    return { setup: this.setup(), history: this.game.history };
  }

  // ---------- WebSocket ----------

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    if (!this.meta) return new Response('房间不存在', { status: 404 });
    const user: Identity = { id: req.headers.get('X-User-Id')!, name: decodeURIComponent(req.headers.get('X-User-Name') || '玩家'), guest: req.headers.get('X-Guest') === '1' };
    const m = this.meta;
    // 等待中：没坐下的人自动坐到第一个空座位
    if (m.status === 'waiting' && this.seatOf(user.id) === null) {
      const i = m.seats.findIndex((x) => x === null);
      if (i >= 0) {
        m.seats[i] = { kind: 'human', id: user.id, name: user.name, guest: user.guest };
        this.saveMeta();
        this.updateLobby();
      }
    }
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [user.id]);
    pair[1].serializeAttachment({ userId: user.id, name: user.name, logSent: 0 } satisfies Attach);
    queueMicrotask(() => this.broadcastRoom());
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw === 'ping') return;
    let msg: ClientMsg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    const att = ws.deserializeAttachment() as Attach;
    const m = this.meta!;
    const seat = this.seatOf(att.userId);
    const isHost = att.userId === m.host.id;
    switch (msg.type) {
      case 'hello':
        att.logSent = 0;
        ws.serializeAttachment(att);
        this.sendRoom(ws);
        this.sendView(ws, true);
        this.scheduleAi();
        break;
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
        if (m.status !== 'waiting' || msg.seat < 0 || msg.seat >= m.seats.length) return;
        const target = m.seats[msg.seat];
        if (target && !(target.kind === 'ai' && isHost)) return;
        const occ: Occupant = seat !== null ? m.seats[seat]! : { kind: 'human', id: att.userId, name: att.name, guest: att.userId.startsWith('g_') };
        if (seat !== null) m.seats[seat] = null;
        m.seats[msg.seat] = occ;
        this.saveMeta();
        this.broadcastRoom();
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
        // 房主：踢人 / 放 AI / 清空座位（点一下循环）
        if (!isHost || m.status !== 'waiting' || msg.seat < 0 || msg.seat >= m.seats.length) return;
        const cur = m.seats[msg.seat];
        if (cur?.kind === 'human' && cur.id === m.host.id) return;
        m.seats[msg.seat] = cur === null ? { kind: 'ai', name: this.aiName() } : null;
        this.saveMeta();
        this.broadcastRoom();
        break;
      }
      case 'start': {
        if (!isHost || m.status !== 'waiting') return;
        if (m.config.fillAi) for (let i = 0; i < m.seats.length; i++) if (!m.seats[i]) m.seats[i] = { kind: 'ai', name: this.aiName() };
        m.seats = m.seats.filter((x) => x !== null);
        if (m.seats.length < 2) {
          m.seats = [...m.seats, ...Array(m.config.seats - m.seats.length).fill(null)];
          return this.send(ws, { type: 'error', msg: '至少需要 2 名角色（可以打开“空位由 AI 补上”）' });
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
      case 'chat': {
        const text = String(msg.text || '').slice(0, 200).trim();
        if (!text) return;
        const out: ServerMsg = { type: 'chat', from: att.name, text, at: Date.now() };
        for (const w of this.ctx.getWebSockets()) this.send(w, out);
        break;
      }
    }
  }

  async webSocketClose(ws: WebSocket, code: number) {
    try { ws.close(code === 1006 ? 1000 : code); } catch { /* 已关闭 */ }
    this.broadcastRoom();
    this.scheduleAi();
  }

  async alarm() {
    // 掉线托管：检查一次
    this.scheduleAi();
  }

  // ---------- 对局 ----------

  private aiName() {
    const used = new Set(this.meta!.seats.map((x) => x?.name));
    return 'AI·' + (AI_NAMES.find((n) => !used.has('AI·' + n)) ?? '无名');
  }

  private start() {
    const m = this.meta!;
    m.seed = crypto.getRandomValues(new Uint32Array(1))[0] | 0;
    m.v = ENGINE_VERSION;
    m.status = 'playing';
    m.config.seats = m.seats.length;
    this.saveMeta();
    this.ctx.storage.sql.exec('DELETE FROM moves');
    this.game = new Game(this.setup());
    this.broadcastRoom();
    this.afterChange();
    this.updateLobby();
  }

  private recordMove(i: number) {
    const h = this.game!.history[i];
    this.ctx.storage.sql.exec('INSERT OR REPLACE INTO moves (seq, seat, v) VALUES (?, ?, ?)', i, h.seat, h.v);
  }

  private afterChange() {
    if (this.game) {
      const log = this.game.s.log;
      const fresh = log.slice(Math.min(this.sentLog, log.length));
      const rolls = fresh.filter((e) => e.dice || e.fight).length;
      const cards = fresh.filter((e) => e.kind === 'card' && e.card).length;
      this.sentLog = log.length;
      this.rollWait = Math.min(rolls, 3) * 900 + Math.min(cards, 3) * 700;
    }
    if (this.game?.over) this.finish();
    for (const w of this.ctx.getWebSockets()) this.sendView(w, false);
    this.scheduleAi();
  }

  /** 由 AI 决定的座位：AI 座位，以及掉线超时的真人 */
  private scheduleAi() {
    clearTimeout(this.aiTimer);
    const m = this.meta!;
    const g = this.game;
    if (!g || g.over || m.status !== 'playing') return;
    const occ = m.seats as Occupant[];
    const online = this.online();
    const now = Date.now();
    const timeout = Number(this.env.TURN_TIMEOUT_MS) || 120000;
    const pending = g.waiting.filter((_, i) => g.answers[i] === undefined);
    for (const k of [...this.waitSince.keys()]) if (!pending.some((d) => d.seat === k)) this.waitSince.delete(k);
    let next: { seat: number; at: number } | null = null;
    for (const d of pending) {
      const o = occ[d.seat];
      if (!this.waitSince.has(d.seat)) this.waitSince.set(d.seat, now);
      const humanAway = o.kind === 'human' && !online.has(o.id);
      const at = o.kind === 'ai' ? now : humanAway ? this.waitSince.get(d.seat)! + timeout : Infinity;
      if (at !== Infinity && (!next || at < next.at)) next = { seat: d.seat, at };
    }
    if (!next) return;
    if (next.at > now) {
      // 等真人回来；到点用闹钟唤醒检查
      this.ctx.storage.setAlarm(next.at + 50).catch(() => {});
      return;
    }
    const humanWaiting = pending.some((d) => occ[d.seat].kind === 'human' && online.has((occ[d.seat] as { id: string }).id));
    const delay = (humanWaiting ? 60 : Number(this.env.AI_DELAY_MS) || 700) + this.rollWait;
    const seat = next.seat;
    this.aiTimer = setTimeout(() => {
      const d = g.pendingFor(seat);
      if (!d || this.game !== g) return;
      let v: Choice;
      try {
        v = aiChoose(g, d);
      } catch {
        v = d.options[0].v;
      }
      if (g.submit(seat, v)) g.submit(seat, d.options[0].v);
      this.recordMove(g.history.length - 1);
      this.rollWait = 0;
      this.afterChange();
    }, delay);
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
      const occ = m.seats as Occupant[];
      const players = s.players.map((p, i) => ({ userId: occ[i].kind === 'human' && !(occ[i] as { guest: boolean }).guest ? (occ[i] as { id: string }).id : null, name: p.name, character: p.char ?? p.used.at(-1) ?? null, ai: occ[i].kind === 'ai' }));
      const w = s.winner != null ? players[s.winner] : null;
      const db = this.env.DB;
      this.ctx.waitUntil((async () => {
        const r = await db.prepare('INSERT INTO match_results (room_id, players, winner_user, winner_name, winner_character, reason, rounds, options, finished_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(m.id, JSON.stringify(players), w?.userId ?? null, w?.name ?? null, w?.character ?? null, s.winReason ?? '', s.round, JSON.stringify(m.config.options), Date.now())
          .run();
        const mid = r.meta.last_row_id;
        const users = [...new Set(players.map((p) => p.userId).filter((x): x is string => !!x))];
        if (users.length) await db.batch(users.map((u) => db.prepare('INSERT OR IGNORE INTO match_players (match_id, user_id) VALUES (?, ?)').bind(mid, u)));
      })().catch((e) => console.error('写战绩失败', e)));
    }
  }

  // ---------- 推送 ----------

  private seatOf(userId: string): number | null {
    const i = this.meta?.seats.findIndex((x) => x?.kind === 'human' && x.id === userId) ?? -1;
    return i >= 0 ? i : null;
  }

  private online(): Set<string> {
    return new Set(this.ctx.getWebSockets().map((w) => (w.deserializeAttachment() as Attach).userId));
  }

  private roomInfo(): RoomInfo {
    const m = this.meta!;
    const on = this.online();
    const timeout = Number(this.env.TURN_TIMEOUT_MS) || 120000;
    const seats: (Seat | null)[] = m.seats.map((o, i) => {
      if (!o) return null;
      if (o.kind === 'ai') return { name: o.name, ai: true };
      const since = this.waitSince.get(i);
      return { userId: o.id, name: o.name, online: on.has(o.id), proxy: !on.has(o.id) && since !== undefined && Date.now() - since > timeout };
    });
    return { id: m.id, code: m.code, name: m.name, host: m.host.name, hostId: m.host.id, status: m.status, config: m.config, seats };
  }

  private send(ws: WebSocket, msg: ServerMsg) {
    try { ws.send(JSON.stringify(msg)); } catch { /* 已断开 */ }
  }

  private sendRoom(ws: WebSocket) {
    const att = ws.deserializeAttachment() as Attach;
    this.send(ws, { type: 'room', room: this.roomInfo(), you: this.seatOf(att.userId), host: att.userId === this.meta!.host.id });
  }

  private broadcastRoom() {
    for (const w of this.ctx.getWebSockets()) this.sendRoom(w);
  }

  private sendView(ws: WebSocket, reset: boolean) {
    const g = this.game;
    if (!g) return;
    const att = ws.deserializeAttachment() as Attach;
    const seat = this.seatOf(att.userId);
    const from = reset ? 0 : att.logSent;
    const view = viewFor(g, seat, from);
    att.logSent = g.s.log.length;
    ws.serializeAttachment(att);
    this.send(ws, { type: 'view', view, logReset: reset || from === 0 });
  }

  private updateLobby() {
    const m = this.meta!;
    const summary: RoomSummary = {
      id: m.id, code: m.code, name: m.name, host: m.host.name, status: m.status,
      humans: m.seats.filter((x) => x?.kind === 'human').length, seats: m.seats.length, updatedAt: Date.now(),
    };
    this.ctx.waitUntil(lobbyStub(this.env).upsert(summary).catch(() => {}));
  }
}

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
  };
}
