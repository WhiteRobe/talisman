import type { LobbyMsg, RoomSummary } from '../shared/protocol';
import { randomId } from './auth';
import type { Sql } from './types';

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const STALE_MS = 3 * 24 * 3600e3; // 三天没动静的房间从大厅移除（对局本身仍在房间存储里）

interface RateEntry { n: number; reset: number }

export interface LobbySock {
  send(data: string): void;
}

/** 平台适配层提供的能力 */
export interface LobbyHost {
  sql: Sql;
  /** 当前连着大厅的连接 */
  sockets(): LobbySock[];
  /** 最晚在 at 时调用一次 alarm()（已有更早的定时就不用改） */
  ensureWake(at: number): void | Promise<void>;
}

/** 大厅：房间摘要、房间码映射、大厅推送、登录限流（仅内存）。线上是单例 DO，本地是进程里的一个对象。 */
export class LobbyCore {
  private rate = new Map<string, RateEntry>();

  constructor(private host: LobbyHost) {
    host.sql.run(`CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      private INTEGER NOT NULL,
      summary TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    )`);
  }

  /** 返回 true 表示放行。窗口 10 分钟内最多 max 次。 */
  rateLimit(key: string, max = 20): boolean {
    const now = Date.now();
    const e = this.rate.get(key);
    if (!e || e.reset < now) {
      this.rate.set(key, { n: 1, reset: now + 600e3 });
      if (this.rate.size > 5000) this.rate.clear();
      return true;
    }
    return ++e.n <= max;
  }

  async createRoom(opts: { name: string; host: string; private: boolean; seats: number }): Promise<{ id: string; code: string }> {
    const sql = this.host.sql;
    const id = randomId('', 8);
    let code = '';
    for (;;) {
      const r = crypto.getRandomValues(new Uint8Array(6));
      code = Array.from(r, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
      if (!sql.all('SELECT 1 FROM rooms WHERE code = ?', code).length) break;
    }
    const summary: RoomSummary = { id, code, name: opts.name, host: opts.host, status: 'waiting', humans: 1, seats: opts.seats, updatedAt: Date.now() };
    sql.run('INSERT INTO rooms (id, code, private, summary, updated_at) VALUES (?, ?, ?, ?, ?)', id, code, opts.private ? 1 : 0, JSON.stringify(summary), summary.updatedAt);
    if (!opts.private) this.broadcast({ type: 'upsert', room: summary });
    await this.ensureAlarm();
    return { id, code };
  }

  lookup(code: string): { id: string } | null {
    const row = this.host.sql.all<{ id: string }>('SELECT id FROM rooms WHERE code = ?', code.toUpperCase())[0];
    return row ? { id: row.id } : null;
  }

  upsert(summary: RoomSummary): void {
    const sql = this.host.sql;
    const row = sql.all<{ private: number }>('SELECT private FROM rooms WHERE id = ?', summary.id)[0];
    if (!row) return;
    sql.run('UPDATE rooms SET summary = ?, updated_at = ? WHERE id = ?', JSON.stringify(summary), summary.updatedAt, summary.id);
    if (row.private) return;
    this.broadcast(summary.status === 'ended' ? { type: 'remove', id: summary.id } : { type: 'upsert', room: summary });
  }

  remove(id: string): void {
    this.host.sql.run('DELETE FROM rooms WHERE id = ?', id);
    this.broadcast({ type: 'remove', id });
  }

  /** 新连接：先推一份完整列表 */
  opened(ws: LobbySock) {
    ws.send(JSON.stringify({ type: 'rooms', rooms: this.listPublic() } satisfies LobbyMsg));
  }

  message(ws: LobbySock, msg: string) {
    if (msg === 'list') this.opened(ws);
  }

  async alarm() {
    const cutoff = Date.now() - STALE_MS;
    const stale = this.host.sql.all<{ id: string }>('SELECT id FROM rooms WHERE updated_at < ?', cutoff);
    for (const r of stale) this.remove(r.id);
    await this.ensureAlarm();
  }

  private async ensureAlarm() {
    const any = this.host.sql.all('SELECT 1 FROM rooms LIMIT 1').length > 0;
    if (any) await this.host.ensureWake(Date.now() + 6 * 3600e3);
  }

  private listPublic(): RoomSummary[] {
    return this.host.sql
      .all<{ summary: string }>('SELECT summary FROM rooms WHERE private = 0 ORDER BY updated_at DESC LIMIT 100')
      .map((r) => JSON.parse(r.summary) as RoomSummary)
      .filter((s) => s.status !== 'ended');
  }

  private broadcast(msg: LobbyMsg) {
    const data = JSON.stringify(msg);
    for (const ws of this.host.sockets()) {
      try { ws.send(data); } catch { /* 断开的连接由 close 回调处理 */ }
    }
  }
}
