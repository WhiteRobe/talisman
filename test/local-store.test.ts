import { describe, expect, it } from 'vitest';
import { LocalDb } from '../src/local/store';
import { LobbyCore } from '../src/server/lobby';
import { RoomCore, sanitizeConfig } from '../src/server/room';
import { recordMatch } from '../src/server/types';

// 本地模式的 node:sqlite 适配：大厅、房间存储、战绩
describe('本地存储', () => {
  it('大厅建房 / 查房间码 / 推送', async () => {
    const db = new LocalDb(':memory:', 'migrations');
    const sent: string[] = [];
    const lobby = new LobbyCore({ sql: db.sql, sockets: () => [{ send: (d) => sent.push(d) }], ensureWake: () => {} });
    const r = await lobby.createRoom({ name: '房', host: '爱丽丝', private: false, seats: 4 });
    expect(lobby.lookup(r.code.toLowerCase())).toEqual({ id: r.id });
    expect(JSON.parse(sent[0])).toMatchObject({ type: 'upsert', room: { id: r.id } });
    expect(lobby.rateLimit('k', 1)).toBe(true);
    expect(lobby.rateLimit('k', 1)).toBe(false);
  });

  it('房间存储重建后局面一致，战绩可写', async () => {
    const db = new LocalDb(':memory:', 'migrations');
    const host = () => ({ store: db.roomStore('r1'), sockets: () => [], wakeAt: () => {}, lobby: () => {}, record: () => {}, settings: { aiDelayMs: 0, offlineProxyMs: 20000 } });
    const core = new RoomCore(host());
    core.init({ id: 'r1', code: 'AAAAAA', name: '房', private: false, host: { id: 'u1', name: '甲', guest: false }, config: sanitizeConfig({ seats: 2 }) });
    expect(db.hasRoom('r1')).toBe(true);
    expect(db.hasRoom('r2')).toBe(false);
    const again = new RoomCore(host());
    expect(again.meta!.name).toBe('房');
    await recordMatch(db.app, { roomId: 'r1', players: [{ userId: 'u1', name: '甲', character: null, ai: false }], winner: null, reason: '测试', rounds: 3, options: {}, finishedAt: 1 });
    const rows = await db.app.all<{ room_id: string }>('SELECT r.room_id FROM match_results r JOIN match_players mp ON mp.match_id = r.id WHERE mp.user_id = ?', 'u1');
    expect(rows).toEqual([{ room_id: 'r1' }]);
  });
});
