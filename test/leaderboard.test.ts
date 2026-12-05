// 排行榜：四张榜的数据来源、并列名次、自己的名次、调试账号和游客不上榜、要登录正式账号
import { describe, expect, it } from 'vitest';
import { LocalDb } from '../src/local/store';
import { leaderboard } from '../src/server/leaderboard';
import { handleApi, type Backend } from '../src/server/api';
import { signSession } from '../src/server/auth';
import { RARITY, ACH } from '../src/shared/achievements';

const SECRET = 's';
const backend = (db: LocalDb): Backend => ({ secret: SECRET, pbkdf2Iterations: 1000, db: db.app, rateLimit: async () => true, createRoom: async () => ({ id: 'r', code: 'AAAAAA' }), lookup: async () => null, replayData: async () => null, info: () => ({}) });

async function seed() {
  const d = new LocalDb(':memory:', 'migrations');
  for (const [id, name] of [['u1', '甲'], ['u2', '乙'], ['u3', '丙'], ['u_admin', 'admin']]) await d.app.run('INSERT INTO users (id, username, pass_hash, created_at) VALUES (?, ?, ?, 0)', id, name, 'x');
  const win = (u: string, ev: string, n = 1) => d.app.run("INSERT INTO achievement_progress (user_id, counter, event, amount, updated_at) VALUES (?, 'wins', ?, ?, 0)", u, ev, n);
  await win('u1', 'o:1', 1); await win('u1', 'o:2', 1); await win('u2', 'o:3', 2); await win('u3', 'o:4', 1); await win('u_admin', 'x', 99); await win('g_x', 'o:9', 5);
  await d.app.run("INSERT INTO achievement_unlocks (user_id, ach_id, unlocked_at) VALUES ('u3', 'dragon_king', 0), ('u1', 'first_game', 0)");
  await d.app.run("INSERT INTO coin_ledger (user_id, ref, kind, amount, day, at) VALUES ('u2', 'o:1', 'earn', 40, 'd', 0), ('u2', 'daily:d:x', 'daily', 50, 'd', 0), ('u2', 'buy:x', 'buy', -60, 'd', 0)");
  await d.app.run("INSERT INTO cosmetics (user_id, equip, updated_at) VALUES ('u2', ?, 0)", JSON.stringify({ title: 'dragonslayer', name: 'nope' }));
  return d;
}

describe('排行榜', () => {
  it('胜场：同分同名次；调试账号和游客不上榜；自己的名次单独给', async () => {
    const d = await seed();
    const b = await leaderboard(d.app, 'wins', 'u3');
    expect(b.top.map((r) => [r.name, r.n, r.rank])).toEqual([['甲', 2, 1], ['乙', 2, 1], ['丙', 1, 3]]);
    expect(b.total).toBe(3);
    expect(b.mine).toMatchObject({ name: '丙', rank: 3, me: true });
    // 外观只带合法的（称号留下，不存在的名字颜色丢掉）
    expect(b.top[1].look).toEqual({ title: 'dragonslayer' });
  });
  it('成就点数按稀有度折算；金冠币只算收入不扣花销', async () => {
    const d = await seed();
    const p = await leaderboard(d.app, 'points', null);
    expect(p.top[0]).toMatchObject({ name: '丙', n: RARITY[ACH.dragon_king.rarity].points });
    expect(p.mine).toBeNull();
    const c = await leaderboard(d.app, 'coins', 'u1');
    expect(c.top).toEqual([expect.objectContaining({ name: '乙', n: 90 })]);
    expect(c.mine).toBeNull();
  });
  it('接口要登录正式账号，榜名不对报错', async () => {
    const b = backend(await seed());
    const call = async (user: { id: string; name: string; guest: boolean } | null, q: string) => {
      const headers: Record<string, string> = user ? { cookie: `sid=${await signSession(user, SECRET)}` } : {};
      return (await handleApi(new Request(`http://x/api/leaderboard?${q}`, { headers }), b, '/api/leaderboard', '1')).status;
    };
    expect(await call(null, 'board=wins')).toBe(401);
    expect(await call({ id: 'g_1', name: 'g', guest: true }, 'board=wins')).toBe(401);
    expect(await call({ id: 'u1', name: '甲', guest: false }, 'board=nope')).toBe(400);
    expect(await call({ id: 'u1', name: '甲', guest: false }, 'board=kills')).toBe(200);
  });
});
