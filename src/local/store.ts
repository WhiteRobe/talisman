import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import type { Choice } from '../engine/types';
import type { Meta, RoomStore, Runtime } from '../server/room';
import type { AppDb, Sql, SqlValue } from '../server/types';

/**
 * 本地模式的存储：一个 node:sqlite 库文件装下线上 D1（账号、战绩）、大厅 DO 和所有房间 DO 的数据。
 * 表结构：D1 部分（账号、战绩、成就）启动时按顺序跑一遍 migrations/ 里的 SQL（都是 IF NOT EXISTS，新加的迁移文件自动建表）；大厅表由 LobbyCore 自己建；房间表加一列 room 区分。
 */
export class LocalDb {
  readonly db: DatabaseSync;
  private stmts = new Map<string, StatementSync>();

  constructor(file: string, migrationsDir: string) {
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
    for (const f of readdirSync(migrationsDir).filter((x) => x.endsWith('.sql')).sort()) this.db.exec(readFileSync(join(migrationsDir, f), 'utf8'));
    this.db.exec(`CREATE TABLE IF NOT EXISTS room_kv (room TEXT NOT NULL, k TEXT NOT NULL, v TEXT NOT NULL, PRIMARY KEY (room, k));
      CREATE TABLE IF NOT EXISTS room_moves (room TEXT NOT NULL, seq INTEGER NOT NULL, seat INTEGER NOT NULL, v TEXT NOT NULL, PRIMARY KEY (room, seq));
      CREATE TABLE IF NOT EXISTS local_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);`);
  }

  private stmt(q: string) {
    let s = this.stmts.get(q);
    if (!s) this.stmts.set(q, (s = this.db.prepare(q)));
    return s;
  }

  /** 同步接口（大厅、房间用） */
  readonly sql: Sql = {
    all: <T>(q: string, ...a: SqlValue[]) => this.stmt(q).all(...a) as T[],
    run: (q: string, ...a: SqlValue[]) => void this.stmt(q).run(...a),
  };

  /** 异步接口（账号、战绩用，对应线上 D1） */
  readonly app: AppDb = {
    all: async <T>(q: string, ...a: SqlValue[]) => this.stmt(q).all(...a) as T[],
    first: async <T>(q: string, ...a: SqlValue[]) => (this.stmt(q).get(...a) as T | undefined) ?? null,
    run: async (q: string, ...a: SqlValue[]) => {
      const r = this.stmt(q).run(...a);
      return { lastId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
  };

  getKv(k: string): string | null {
    return this.sql.all<{ v: string }>('SELECT v FROM local_kv WHERE k = ?', k)[0]?.v ?? null;
  }

  setKv(k: string, v: string) {
    this.sql.run('INSERT OR REPLACE INTO local_kv (k, v) VALUES (?, ?)', k, v);
  }

  hasRoom(id: string): boolean {
    return this.sql.all("SELECT 1 FROM room_kv WHERE room = ? AND k = 'meta'", id).length > 0;
  }

  /** 某个房间的存储（对应线上每个 GameDO 自己的 kv + moves） */
  roomStore(room: string): RoomStore {
    const sql = this.sql;
    const get = <T>(k: string) => {
      const row = sql.all<{ v: string }>('SELECT v FROM room_kv WHERE room = ? AND k = ?', room, k)[0];
      return row ? (JSON.parse(row.v) as T) : null;
    };
    const put = (k: string, v: unknown) => sql.run('INSERT OR REPLACE INTO room_kv (room, k, v) VALUES (?, ?, ?)', room, k, JSON.stringify(v));
    return {
      load: () => ({
        meta: get<Meta>('meta'),
        rt: get<Runtime>('rt'),
        moves: sql.all<{ seat: number; v: string }>('SELECT seat, v FROM room_moves WHERE room = ? ORDER BY seq', room).map((m) => ({ seat: m.seat, v: m.v as Choice })),
      }),
      saveMeta: (m) => put('meta', m),
      saveRuntime: (r) => put('rt', r),
      putMove: (seq, seat, v) => sql.run('INSERT OR REPLACE INTO room_moves (room, seq, seat, v) VALUES (?, ?, ?, ?)', room, seq, seat, v),
      clearMoves: () => sql.run('DELETE FROM room_moves WHERE room = ?', room),
      truncateMoves: (from) => sql.run('DELETE FROM room_moves WHERE room = ? AND seq >= ?', room, from),
    };
  }
}
