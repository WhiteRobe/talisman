import { DurableObject } from 'cloudflare:workers';
import type { RoomSummary } from '../shared/protocol';
import { LobbyCore } from '../server/lobby';
import type { Env } from './env';
import { doSql } from './game';

/** 全局单例：大厅逻辑见 server/lobby.ts，这里只做 DO 适配 */
export class LobbyDO extends DurableObject<Env> {
  private core: LobbyCore;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    this.core = new LobbyCore({
      sql: doSql(ctx.storage.sql),
      sockets: () => ctx.getWebSockets(),
      ensureWake: async (at) => {
        if ((await ctx.storage.getAlarm()) == null) await ctx.storage.setAlarm(at);
      },
    });
  }

  async rateLimit(key: string, max = 20): Promise<boolean> {
    return this.core.rateLimit(key, max);
  }

  async createRoom(opts: { name: string; host: string; private: boolean; seats: number }): Promise<{ id: string; code: string }> {
    return this.core.createRoom(opts);
  }

  async lookup(code: string): Promise<{ id: string } | null> {
    return this.core.lookup(code);
  }

  async upsert(summary: RoomSummary): Promise<void> {
    this.core.upsert(summary);
  }

  async remove(id: string): Promise<void> {
    this.core.remove(id);
  }

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    this.core.opened(pair[1]);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws: WebSocket, msg: string | ArrayBuffer) {
    if (typeof msg === 'string') this.core.message(ws, msg);
  }

  async webSocketClose(ws: WebSocket, code: number) {
    try { ws.close(code === 1006 ? 1000 : code); } catch { /* 已关闭 */ }
  }

  async alarm() {
    await this.core.alarm();
  }
}
