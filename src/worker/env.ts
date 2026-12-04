import type { LobbyDO } from './lobby';
import type { GameDO } from './game';
import type { AppDb, SqlValue } from '../server/types';
import type { RoomSettings } from '../server/room';

export type { Identity } from '../server/types';

export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  LOBBY: DurableObjectNamespace<LobbyDO>;
  GAME: DurableObjectNamespace<GameDO>;
  SESSION_SECRET: string;
  PBKDF2_ITERATIONS: string;
  AI_DELAY_MS: string;
  /** 掉线多久后由 AI 代打（毫秒） */
  OFFLINE_PROXY_MS?: string;
}

export function lobbyStub(env: Env) {
  return env.LOBBY.get(env.LOBBY.idFromName('lobby'));
}

export function gameStub(env: Env, roomId: string) {
  return env.GAME.get(env.GAME.idFromName(roomId));
}

/** D1 包成共用的 AppDb 接口 */
export function d1Db(db: D1Database): AppDb {
  return {
    all: async <T>(q: string, ...a: SqlValue[]) => (await db.prepare(q).bind(...a).all<T>()).results,
    first: <T>(q: string, ...a: SqlValue[]) => db.prepare(q).bind(...a).first<T>(),
    run: async (q: string, ...a: SqlValue[]) => {
      const m = (await db.prepare(q).bind(...a).run()).meta;
      return { lastId: m.last_row_id, changes: m.changes };
    },
  };
}

export function roomSettings(env: Env): RoomSettings {
  return {
    aiDelayMs: Number(env.AI_DELAY_MS) || 700,
    offlineProxyMs: Number(env.OFFLINE_PROXY_MS) || 20000,
  };
}
