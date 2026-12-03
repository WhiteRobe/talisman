/** 服务端公共类型（Cloudflare Worker 和本地 Node 服务共用） */
import type { SeatDigest } from '../shared/stats';

export interface Identity {
  id: string;
  name: string;
  guest: boolean;
}

export type SqlValue = string | number | null;

/** 同步 SQL：DO 的 ctx.storage.sql 和 node:sqlite 都是同步接口，大厅 / 房间存储直接用 */
export interface Sql {
  all<T = Record<string, unknown>>(query: string, ...args: SqlValue[]): T[];
  run(query: string, ...args: SqlValue[]): void;
}

/** 异步库：线上是 D1，本地是 node:sqlite 包一层。账号、战绩用 */
export interface AppDb {
  all<T = Record<string, unknown>>(query: string, ...args: SqlValue[]): Promise<T[]>;
  first<T = Record<string, unknown>>(query: string, ...args: SqlValue[]): Promise<T | null>;
  run(query: string, ...args: SqlValue[]): Promise<{ lastId: number }>;
}

/** 一局结束后写进战绩库的内容 */
export interface MatchRecord {
  roomId: string;
  players: { userId: string | null; name: string; character: string | null; ai: boolean }[];
  winner: { userId: string | null; name: string; character: string | null } | null;
  reason: string;
  rounds: number;
  options: unknown;
  finishedAt: number;
  /** 统计（没有就不写 match_stats）：结局 id、开局时间、按座位的摘要 */
  ending?: string;
  startedAt?: number | null;
  seats?: SeatDigest[];
}

/** 写战绩（两边共用同一套表结构，见 migrations/） */
export async function recordMatch(db: AppDb, r: MatchRecord): Promise<void> {
  const { lastId } = await db.run(
    'INSERT INTO match_results (room_id, players, winner_user, winner_name, winner_character, reason, rounds, options, finished_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    r.roomId, JSON.stringify(r.players), r.winner?.userId ?? null, r.winner?.name ?? null, r.winner?.character ?? null, r.reason, r.rounds, JSON.stringify(r.options), r.finishedAt,
  );
  const users = [...new Set(r.players.map((p) => p.userId).filter((x): x is string => !!x))];
  for (const u of users) await db.run('INSERT OR IGNORE INTO match_players (match_id, user_id) VALUES (?, ?)', lastId, u);
  if (r.seats) {
    // 统计表是后加的：线上还没执行迁移时写不进去，不影响战绩本身
    try {
      await db.run('INSERT OR REPLACE INTO match_stats (match_id, ending, started_at, seats) VALUES (?, ?, ?, ?)', lastId, r.ending ?? null, r.startedAt ?? null, JSON.stringify(r.seats));
    } catch (e) {
      console.error('写对局统计失败', e);
    }
  }
}
