// 静态托管版的本地账号：没有服务器，成就、外观、金冠币存在浏览器里，算法和服务器一致
import { describe, expect, it } from 'vitest';
import { createLocalAccount } from '../src/client/local-account';
import { ACH } from '../src/shared/achievements';
import { REWARD, SHOP_ITEMS } from '../src/shared/rewards';
import { calcEarn, type EarnInput } from '../src/shared/coins';

function acct() {
  let saved: unknown = null;
  const a = createLocalAccount(() => saved, (d) => (saved = d));
  const call = async (method: string, path: string, body?: unknown): Promise<any> => {
    const r = a.handle(method, path, body);
    if (r === undefined) throw new Error('没有这个接口');
    return r;
  };
  const reopen = () => createLocalAccount(() => saved, (d) => (saved = d));
  return { call, reopen };
}
const game: EarnInput = { won: true, turns: 10, kills: 2, pvp: 0, talismans: 1, deaths: 0, alive: true, crown: false, opponents: 3, humans: 0, ai: 'adventurer', ending: 'command' };

describe('本地账号', () => {
  it('打开就是调试账号 admin', async () => {
    const { call } = acct();
    expect(await call('GET', '/api/me')).toEqual({ id: 'u_admin', name: 'admin', guest: false, admin: true });
  });

  it('成就：上报计数够了自动解锁累计类，重复上报不重复记', async () => {
    const { call } = acct();
    const first = await call('POST', '/api/achievements', { unlocks: [], progress: [{ counter: 'games', event: 'g1', amount: 1 }] });
    expect(first.totals.games).toBe(1);
    const again = await call('POST', '/api/achievements', { unlocks: [], progress: [{ counter: 'games', event: 'g1', amount: 1 }] });
    expect(again.totals.games).toBe(1);
    const goal = Object.values(ACH).find((a) => a.counter === 'games')!.goal!;
    const more = await call('POST', '/api/achievements', { unlocks: [], progress: [{ counter: 'games', event: 'g2', amount: goal }] });
    expect(more.totals.games).toBe(goal + 1);
    expect(Object.keys(more.unlocks).length).toBeGreaterThan(0);
  });

  it('外观：只能装备已解锁的；调试授予后可以装备', async () => {
    const { call } = acct();
    const shopItem = SHOP_ITEMS.find((x) => !x.art)!;
    const mine = await call('GET', '/api/cosmetics') as { unlocked: string[] };
    expect(mine.unlocked).not.toContain(shopItem.id);
    await expect(call('PUT', '/api/cosmetics', { [shopItem.kind]: shopItem.key })).rejects.toThrow();
    await call('POST', '/api/debug/reward-all', { on: true });
    const after = await call('GET', '/api/cosmetics') as { unlocked: string[] };
    expect(after.unlocked).toContain(shopItem.id);
  });

  it('金冠币：调试加币、买东西扣款、同一件只能买一次', async () => {
    const { call } = acct();
    await call('POST', '/api/debug/coins', { amount: 1000 });
    const s = await call('GET', '/api/shop') as { balance: number; prices: Record<string, number> };
    expect(s.balance).toBe(1000);
    const id = Object.keys(s.prices).find((k) => s.prices[k] <= 1000)!;
    const r = await call('POST', '/api/shop/buy', { id, price: s.prices[id] }) as { state: { balance: number; owned: string[] } };
    expect(r.state.balance).toBe(1000 - s.prices[id]);
    expect(r.state.owned).toContain(id);
    await expect(call('POST', '/api/shop/buy', { id, price: s.prices[id] })).rejects.toThrow('已经买过了');
    const ledger = await call('GET', '/api/shop/ledger') as { kind: string; item?: string }[];
    expect(ledger.some((x) => x.kind === 'buy' && x.item === id)).toBe(true);
  });

  it('清空：成就、外观、金冠币都回到新账号', async () => {
    const { call } = acct();
    await call('POST', '/api/debug/ach-all', { on: true });
    await call('POST', '/api/debug/coins', { amount: 500 });
    await call('POST', '/api/debug/reset', {});
    expect(Object.keys((await call('GET', '/api/achievements') as { unlocks: object }).unlocks).length).toBe(0);
    expect((await call('GET', '/api/shop') as { balance: number }).balance).toBe(0);
  });

  it('存下来再打开：还在', async () => {
    const a = acct();
    await a.call('POST', '/api/debug/coins', { amount: 300 });
    const b = a.reopen();
    expect((await b.handle('GET', '/api/shop') as { balance: number }).balance).toBe(300);
  });

  it('单机打完一局：回放后结算金冠币，同一局只结算一次', async () => {
    const { call } = acct();
    const { Game, ENGINE_VERSION } = await import('../src/engine/game');
    const { aiChoose } = await import('../src/ai');
    const { DEFAULT_OPTIONS } = await import('../src/engine/types');
    const setup = { seed: 5, options: { ...DEFAULT_OPTIONS }, seats: [{ name: 'A', ai: false }, { name: 'B', ai: true }, { name: 'C', ai: true }], v: ENGINE_VERSION };
    const g = new Game(setup);
    for (let i = 0; i < 20000 && !g.over; i++) {
      const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
      g.submit(d.seat, aiChoose(g, d));
    }
    expect(g.over).toBe(true);
    const r = (await call('POST', '/api/shop/settle', { setup, history: g.history })) as { amount: number; balance: number; dup?: boolean; daily?: { reward: number }[] };
    expect(r.amount).toBeGreaterThan(0);
    // 余额 = 这局到账 + 顺带完成的每日任务
    expect(r.balance).toBe(r.amount + (r.daily ?? []).reduce((n, q) => n + q.reward, 0));
    const again = (await call('POST', '/api/shop/settle', { setup, history: g.history })) as { amount: number; dup?: boolean };
    expect(again.dup).toBe(true);
    expect(again.amount).toBe(r.amount);
  }, 60000);

  it('在线对局的接口没有', async () => {
    const { call } = acct();
    await expect(call('GET', '/api/leaderboard?board=wins')).rejects.toThrow('没有这个接口');
  });

  it('收入公式和服务器共用一份', () => {
    expect(calcEarn(game).total).toBeGreaterThan(0);
    expect(REWARD[SHOP_ITEMS[0].id].shop).toBeTruthy();
  });
});
