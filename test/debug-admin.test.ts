// 本地部署的调试账号（admin / admin）：只在 Backend.debug 时能登录、能调调试接口；解锁 / 清除成就和外观、加币、清空；外观带解锁时间
import { describe, expect, it } from 'vitest';
import { REWARDS } from '../src/shared/rewards';
import { LocalDb } from '../src/local/store';
import { handleApi, type Backend } from '../src/server/api';
import { signSession } from '../src/server/auth';

const SECRET = 'test-secret';
const backend = (db: LocalDb, debug: boolean): Backend => ({
  secret: SECRET, pbkdf2Iterations: 1000, db: db.app, debug,
  rateLimit: async () => true, createRoom: async () => ({ id: 'r', code: 'AAAAAA' }), lookup: async () => null, replayData: async () => null, info: () => ({}),
});
async function call(b: Backend, method: string, path: string, user: { id: string; name: string; guest: boolean } | null, body?: unknown) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (user) headers.cookie = `sid=${await signSession(user, SECRET)}`;
  const res = await handleApi(new Request(`http://x${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined }), b, path, '1.2.3.4');
  return { status: res.status, data: await res.json() as Record<string, unknown> };
}
const ADMIN = { id: 'u_admin', name: 'admin', guest: false };

describe('本地调试账号', () => {
  it('线上（没开 debug）：admin / admin 登不上，调试接口不存在', async () => {
    const b = backend(new LocalDb(':memory:', 'migrations'), false);
    expect((await call(b, 'POST', '/api/login', null, { username: 'admin', password: 'admin' })).status).toBe(400);
    expect((await call(b, 'POST', '/api/debug/coins', ADMIN, { amount: 5 })).status).toBe(404);
    expect((await call(b, 'GET', '/api/me', ADMIN)).data.admin).toBeUndefined();
  });

  it('本地：admin / admin 登录带 admin 标记；别人注册不了这个名字，普通账号调不了调试接口', async () => {
    const b = backend(new LocalDb(':memory:', 'migrations'), true);
    const r = await call(b, 'POST', '/api/login', null, { username: 'admin', password: 'admin' });
    expect(r.status).toBe(200);
    expect(r.data).toMatchObject({ id: 'u_admin', admin: true });
    expect((await call(b, 'POST', '/api/register', null, { username: 'Admin', password: '123456' })).status).toBe(400);
    expect((await call(b, 'POST', '/api/debug/coins', { id: 'u_x', name: '甲', guest: false }, { amount: 5 })).status).toBe(404);
  });

  it('解锁 / 清除成就和外观、加币、清空；解锁时间跟着来', async () => {
    const b = backend(new LocalDb(':memory:', 'migrations'), true);
    expect((await call(b, 'POST', '/api/debug/ach', ADMIN, { id: 'dragon_king' })).status).toBe(200);
    let c = await call(b, 'GET', '/api/cosmetics', ADMIN);
    expect(c.data.unlocked).toContain('dice:dragon');
    expect((c.data.since as Record<string, number>)['dice:dragon']).toBeGreaterThan(0);
    // 商店款直接授予：商店里也算拥有
    await call(b, 'POST', '/api/debug/reward', ADMIN, { id: 'portrait:thief_night' });
    expect((await call(b, 'GET', '/api/shop', ADMIN)).data.owned).toContain('portrait:thief_night');
    await call(b, 'POST', '/api/debug/reward', ADMIN, { id: 'portrait:thief_night', on: false });
    expect((await call(b, 'GET', '/api/shop', ADMIN)).data.owned).not.toContain('portrait:thief_night');
    await call(b, 'POST', '/api/debug/coins', ADMIN, { amount: 1000 });
    const shop = await call(b, 'GET', '/api/shop', ADMIN);
    expect(shop.data.balance).toBe(1000);
    expect(shop.data.today).toBe(0);
    await call(b, 'POST', '/api/debug/reward-all', ADMIN, { on: true });
    c = await call(b, 'GET', '/api/cosmetics', ADMIN);
    expect((c.data.unlocked as string[]).length).toBe(REWARDS.length);
    await call(b, 'POST', '/api/debug/reset', ADMIN);
    c = await call(b, 'GET', '/api/cosmetics', ADMIN);
    expect((c.data.unlocked as string[]).length).toBe(REWARDS.filter((x) => x.base).length);
    expect((await call(b, 'GET', '/api/shop', ADMIN)).data.balance).toBe(0);
  });
});
