/** 服务端公共类型（Cloudflare Worker 和本地 Node 服务共用） */
import type { SeatDigest } from '../shared/stats';
import type { EarnInput } from '../shared/coins';
import { creditEarn } from './shop';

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
  /** changes：这条语句改动的行数（INSERT OR IGNORE 没插进去时为 0；商店扣款、结算幂等靠它判断） */
  run(query: string, ...args: SqlValue[]): Promise<{ lastId: number; changes: number }>;
}

/** 一局结束后写进战绩库的内容 */
export interface MatchRecord {
  roomId: string;
  /** won：这名玩家是胜者之一（共享胜利时有多名；winner_user 列只放得下一个，共同胜者记在这份 JSON 里，不加列） */
  players: { userId: string | null; name: string; character: string | null; ai: boolean; won?: boolean }[];
  winner: { userId: string | null; name: string; character: string | null } | null;
  reason: string;
  rounds: number;
  options: unknown;
  finishedAt: number;
  /** 统计（没有就不写 match_stats）：结局 id、开局时间、按座位的摘要 */
  ending?: string;
  /** 龙王覆盖时原本的结局（ending 是 dragon_overlay）。不加列：并进 match_results.options 的 JSON（baseEnding 键），旧记录没有 */
  baseEnding?: string;
  startedAt?: number | null;
  seats?: SeatDigest[];
  /** 金冠币结算：每个正式账号座位的结算数据（服务端在房间里从局面抽出，见 shared/coins.ts） */
  coins?: { userId: string; input: EarnInput }[];
}

/** 写战绩（两边共用同一套表结构，见 migrations/） */
export async function recordMatch(db: AppDb, r: MatchRecord): Promise<void> {
  const { lastId } = await db.run(
    'INSERT INTO match_results (room_id, players, winner_user, winner_name, winner_character, reason, rounds, options, finished_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    r.roomId, JSON.stringify(r.players), r.winner?.userId ?? null, r.winner?.name ?? null, r.winner?.character ?? null, r.reason, r.rounds, JSON.stringify(r.baseEnding && r.options && typeof r.options === 'object' ? { ...r.options, baseEnding: r.baseEnding } : r.options), r.finishedAt,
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
  // 金冠币：同一局（房间）每人只结算一次；钱包表是后加的，线上还没执行迁移时不影响战绩
  for (const c of r.coins ?? []) {
    try {
      await creditEarn(db, c.userId, `r:${r.roomId}`, c.input, r.finishedAt);
    } catch (e) {
      console.error('金冠币结算失败', e);
    }
  }
}
