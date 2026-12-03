import { DurableObject } from 'cloudflare:workers';
import type { Choice } from '../engine/types';
import { RoomCore, type Attach, type Meta, type RoomSock, type RoomStore, type Runtime } from '../server/room';
import { recordMatch, type Sql, type SqlValue } from '../server/types';
import { seatLookOf } from '../server/cosmetics';
import type { RoomConfig } from '../shared/protocol';
import { d1Db, lobbyStub, roomSettings, type Env, type Identity } from './env';

export { sanitizeConfig } from '../server/room';

/** DO 自带的 SQLite 包成共用的 Sql 接口 */
export function doSql(s: SqlStorage): Sql {
  return {
    all: <T>(q: string, ...a: SqlValue[]) => s.exec(q, ...a).toArray() as T[],
    run: (q: string, ...a: SqlValue[]) => void s.exec(q, ...a),
  };
}

/** 房间存储：每个 DO 自己一份 kv（meta / 运行时计时）+ moves */
function doRoomStore(sql: Sql): RoomStore {
  sql.run('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
  sql.run('CREATE TABLE IF NOT EXISTS moves (seq INTEGER PRIMARY KEY, seat INTEGER NOT NULL, v TEXT NOT NULL)');
  const get = <T>(k: string) => {
    const row = sql.all<{ v: string }>('SELECT v FROM kv WHERE k = ?', k)[0];
    return row ? (JSON.parse(row.v) as T) : null;
  };
  const put = (k: string, v: unknown) => sql.run('INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)', k, JSON.stringify(v));
  return {
    load: () => ({
      meta: get<Meta>('meta'),
      rt: get<Runtime>('rt'),
      moves: sql.all<{ seat: number; v: string }>('SELECT seat, v FROM moves ORDER BY seq').map((m) => ({ seat: m.seat, v: m.v as Choice })),
    }),
    saveMeta: (m) => put('meta', m),
    saveRuntime: (r) => put('rt', r),
    putMove: (seq, seat, v) => sql.run('INSERT OR REPLACE INTO moves (seq, seat, v) VALUES (?, ?, ?)', seq, seat, v),
    clearMoves: () => sql.run('DELETE FROM moves'),
    truncateMoves: (from) => sql.run('DELETE FROM moves WHERE seq >= ?', from),
  };
}

/** 休眠 WebSocket 包成共用的 RoomSock：状态存在 attachment 里，休眠后还在 */
const wrap = (ws: WebSocket): RoomSock => ({
  send: (d) => ws.send(d),
  getAtt: () => ws.deserializeAttachment() as Attach,
  setAtt: (a) => ws.serializeAttachment(a),
});

/** 一局对局。房间逻辑见 server/room.ts，这里只做 DO 适配：存储、连接、闹钟、大厅、战绩。 */
export class GameDO extends DurableObject<Env> {
  private core: RoomCore;
  /** 正在关闭的连接：close 回调里它可能还在 getWebSockets() 里，不能算在线 */
  private closing: WebSocket | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    this.core = new RoomCore({
      store: doRoomStore(doSql(ctx.storage.sql)),
      sockets: () => ctx.getWebSockets().filter((w) => w !== this.closing).map(wrap),
      wakeAt: (at) => void ctx.storage.setAlarm(at).catch(() => {}),
      lobby: (s) => ctx.waitUntil(lobbyStub(env).upsert(s).catch(() => {})),
      record: (r) => ctx.waitUntil(recordMatch(d1Db(env.DB), r).catch((e) => console.error('写战绩失败', e))),
      settings: roomSettings(env),
    });
  }

  // ---------- RPC（Worker 调用） ----------

  async init(o: { id: string; code: string; name: string; private: boolean; host: Identity; config: RoomConfig }) {
    this.core.init(o);
  }

  async replayData() {
    return this.core.replayData();
  }

  // ---------- WebSocket ----------

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const user: Identity = { id: req.headers.get('X-User-Id')!, name: decodeURIComponent(req.headers.get('X-User-Name') || '玩家'), guest: req.headers.get('X-Guest') === '1' };
    // 座位外观（称号、边框、底座）：每次连上都从账号读一次，房间里的人随座位信息一起收到
    const look = user.guest ? undefined : await seatLookOf(d1Db(this.env.DB), user.id);
    const att = this.core.accept(user, look);
    if (!att) return new Response('房间不存在', { status: 404 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [user.id]);
    pair[1].serializeAttachment(att);
    const ws = pair[1];
    queueMicrotask(() => this.core.opened(wrap(ws)));
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw === 'ping') return;
    this.core.message(wrap(ws), raw);
  }

  async webSocketClose(ws: WebSocket, code: number) {
    try { ws.close(code === 1006 ? 1000 : code); } catch { /* 已关闭 */ }
    this.closing = ws;
    try {
      this.core.closed(wrap(ws));
    } finally {
      this.closing = null;
    }
  }

  async alarm() {
    this.core.alarm();
  }
}
