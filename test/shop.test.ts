// 金冠币与商店：收入公式、每日上限、同一局只结算一次、单机对局服务端回放结算、购买校验（余额、重复、价格以服务端为准）、
// 买下的进宝库能装备、迁移兼容、本地模式（node:sqlite）、接口权限。
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { aiChoose } from '../src/ai';
import { blankTally } from '../src/engine/tally';
import { Game, ENGINE_VERSION } from '../src/engine/game';
import { DEFAULT_OPTIONS, type GameSetup } from '../src/engine/types';
import {
  DAILY_CAP, DEAL_COUNT, EARN, MIN_TURNS, TIER_PRICE, calcEarn, dailyDeals, dayKey, dealPrice, earnInputOf, type EarnInput,
} from '../src/shared/coins';
import { REWARD, REWARDS, SHOP_ITEMS, applyEquip, DEFAULT_EQUIP, sourceText, unlockedRewards } from '../src/shared/rewards';
import { ACHIEVEMENTS } from '../src/shared/achievements';
import { LocalDb } from '../src/local/store';
import { handleApi, type Backend } from '../src/server/api';
import { signSession } from '../src/server/auth';
import { buyItem, creditEarn, itemReady, ownedItems, priceList, settleOffline, shopState } from '../src/server/shop';
import { recordMatch } from '../src/server/types';
import { myCosmetics } from '../src/server/cosmetics';

const base: EarnInput = { won: false, turns: 20, kills: 0, pvp: 0, talismans: 0, deaths: 1, alive: true, crown: false, opponents: 1, humans: 0, ai: 'adventurer', ending: 'command' };
const db = () => new LocalDb(':memory:', 'migrations');
/** 每日任务发的币（对局结算之外的收入，余额里要减掉它再比） */
const dailySum = async (d: LocalDb, user: string) => Number((await d.app.first<{ n: number | null }>("SELECT SUM(amount) AS n FROM coin_ledger WHERE user_id = ? AND kind = 'daily'", user))?.n ?? 0);
const NOW = Date.UTC(2026, 11, 4, 4); // 北京时间 2026-12-04 中午
const give = (d: LocalDb, user: string, n: number, ref = `test:${n}:${Math.random()}`) =>
  d.app.run("INSERT INTO coin_ledger (user_id, ref, kind, amount, day, detail, at) VALUES (?, ?, 'earn', ?, 'x', '{}', 0)", user, ref, n);

describe('收入公式', () => {
  it('输了只有参与奖；赢了拿大头；表现逐项加；难度相乘', () => {
    expect(calcEarn(base)).toMatchObject({ sum: EARN.play, mul: 1, total: EARN.play });
    const w = calcEarn({ ...base, won: true, kills: 3, pvp: 1, talismans: 2, deaths: 0, crown: true, ending: 'end_dragon_king', opponents: 3 });
    expect(w.lines.map((l) => l.k)).toEqual(['play', 'win', 'kill', 'pvp', 'tal', 'crown', 'safe', 'ending', 'opp']);
    expect(w.sum).toBe(6 + 30 + 3 + 3 + 4 + 5 + 4 + 3);
    expect(w.mul).toBe(1.2);
    expect(w.total).toBe(Math.round(58 * 1.2));
    // 明细里的数字就是结局页显示的
    expect(w.lines.find((l) => l.k === 'kill')).toMatchObject({ n: 3, add: 3 });
  });

  it('次数有上限；真人对手和人数各自加成；新手 AI 打折', () => {
    const c = calcEarn({ ...base, kills: 99, pvp: 99, talismans: 99 });
    expect(c.lines.find((l) => l.k === 'kill')!.n).toBe(EARN.killMax);
    expect(c.lines.find((l) => l.k === 'pvp')!.add).toBe(EARN.pvp * EARN.pvpMax);
    expect(c.lines.find((l) => l.k === 'tal')!.add).toBe(EARN.tal * EARN.talMax);
    const h = calcEarn({ ...base, opponents: 5, humans: 9 });
    expect(h.lines.find((l) => l.k === 'opp')!.mul).toBe(1.4);
    expect(h.lines.find((l) => l.k === 'human')!.mul).toBe(1.3);
    expect(h.mul).toBe(1.82);
    expect(calcEarn({ ...base, ai: 'novice' }).mul).toBe(0.8);
    // 对手全是真人时 AI 档位不算
    expect(calcEarn({ ...base, ai: 'novice', humans: 1 }).lines.some((l) => l.k === 'ai')).toBe(false);
  });

  it('AI 档位系数按真实对手：全是新手 ×0.8，混搭取平均，冒险者不显示', () => {
    const all = calcEarn({ ...base, opponents: 2, aiOpp: ['novice', 'novice'] });
    expect(all.lines.find((l) => l.k === 'ai')).toMatchObject({ mul: 0.8, label: '新手 AI' });
    const mixed = calcEarn({ ...base, opponents: 2, aiOpp: ['novice', 'adventurer'] });
    expect(mixed.lines.find((l) => l.k === 'ai')).toMatchObject({ mul: 0.9, label: '新手 AI 1/2' });
    expect(calcEarn({ ...base, opponents: 2, aiOpp: ['adventurer', 'adventurer'] }).lines.some((l) => l.k === 'ai')).toBe(false);
  });

  it('从局面抽结算数据时带上 AI 对手的档位（旧数据缺省冒险者）', () => {
    const g = new Game({ seed: 3, options: DEFAULT_OPTIONS, seats: [{ name: 'A' }, { name: 'B', ai: true, aiLevel: 'novice' }, { name: 'C', ai: true }, { name: 'D' }], v: ENGINE_VERSION });
    g.s.tally = g.s.players.map(() => blankTally());
    expect(earnInputOf(g.s, 0, { humans: 1, levels: ['adventurer', 'novice', undefined, 'adventurer'] }).aiOpp).toEqual(['novice', 'adventurer']);
    expect(earnInputOf(g.s, 0, { humans: 1 }).aiOpp).toBeUndefined();
  });

  it('对局太短什么都不给', () => {
    expect(calcEarn({ ...base, won: true, turns: MIN_TURNS - 1 })).toMatchObject({ total: 0, lines: [{ k: 'short' }] });
  });

  it('从局面抽结算数据：胜负、统计、王冠、对手人数', () => {
    const g = new Game({ seed: 3, options: DEFAULT_OPTIONS, seats: [{ name: 'A' }, { name: 'B', ai: true }, { name: 'C', ai: true }], v: ENGINE_VERSION });
    g.s.winner = 0;
    g.s.players[0].space = 'crown';
    g.s.tally = g.s.players.map(() => blankTally());
    g.s.tally[0] = { ...g.s.tally[0], turns: 12, kills: 4, pvpWins: 1, talismans: 1, deaths: 0 };
    const i = earnInputOf(g.s, 0, { humans: 0 });
    expect(i).toMatchObject({ won: true, turns: 12, kills: 4, pvp: 1, talismans: 1, deaths: 0, crown: true, opponents: 2, humans: 0 });
  });

  it('北京时间换天', () => {
    expect(dayKey(Date.UTC(2026, 11, 4, 15, 59))).toBe('2026-12-04');
    expect(dayKey(Date.UTC(2026, 11, 4, 16, 0))).toBe('2026-12-05');
  });
});

describe('结算：幂等与每日上限', () => {
  it('同一局只结算一次（重复请求、悔棋后再打完都返回第一次的结果）', async () => {
    const d = db();
    const a = await creditEarn(d.app, 'u1', 'o:1', { ...base, won: true }, NOW);
    expect(a.amount).toBe(36);
    expect(a.dup).toBeUndefined();
    const b = await creditEarn(d.app, 'u1', 'o:1', { ...base, won: true, kills: 9 }, NOW);
    expect(b).toMatchObject({ amount: 36, dup: true });
    expect(b.balance).toBe(36 + await dailySum(d, 'u1'));
    expect(b.calc.total).toBe(36);
    // 别人结算同一局不受影响
    expect((await creditEarn(d.app, 'u2', 'o:1', base, NOW)).amount).toBe(6);
  });

  it('每天最多拿 DAILY_CAP，超出的截掉（明细里有“今日上限”）；第二天重新算', async () => {
    const d = db();
    const big: EarnInput = { ...base, won: true, kills: 12, pvp: 5, talismans: 3, deaths: 0, crown: true, ending: 'x', opponents: 5, humans: 3 };
    let sum = 0;
    let last;
    for (let i = 0; i < 6; i++) {
      last = await creditEarn(d.app, 'u1', `r:room${i}`, big, NOW);
      sum += last.amount;
    }
    expect(sum).toBe(DAILY_CAP);
    expect(last!.amount).toBe(0);
    expect(last!.capped).toBe(last!.calc.total);
    expect(last!.today).toBe(DAILY_CAP);
    const next = await creditEarn(d.app, 'u1', 'r:tomorrow', base, NOW + 86400_000);
    expect(next.amount).toBe(6);
    expect(next.balance).toBe(DAILY_CAP + 6 + await dailySum(d, 'u1'));
  });

  it('在线对局：写战绩时给每个正式账号结算，同一房间只记一次', async () => {
    const d = db();
    const rec = {
      roomId: 'rm1', players: [{ userId: 'u1', name: '甲', character: 'troll', ai: false }, { userId: null, name: 'AI', character: 'elf', ai: true }],
      winner: { userId: 'u1', name: '甲', character: 'troll' }, reason: '', rounds: 9, options: {}, finishedAt: NOW,
      coins: [{ userId: 'u1', input: { ...base, won: true } }],
    };
    await recordMatch(d.app, rec);
    await recordMatch(d.app, rec);
    const st = await shopState(d.app, 'u1', NOW);
    expect(st.balance).toBe(36 + await dailySum(d, 'u1'));
    expect(st.today).toBe(36);
  });
});

/** AI 把一局下完（座位 0 在开局设置里是真人，选择也由 AI 代做）；返回开局设置和选择序列 */
function playOut(seed: number, level: 'novice' | 'adventurer' = 'adventurer'): { setup: GameSetup; history: { seat: number; v: string }[]; g: Game } {
  const setup: GameSetup = { seed, options: { ...DEFAULT_OPTIONS, raceToCrown: true, trophy: 3 }, seats: [{ name: '我', ai: false }, { name: 'AI', ai: true, ...(level === 'novice' ? { aiLevel: level } : {}) }], v: ENGINE_VERSION };
  const g = new Game(setup);
  // AI 的随机性固定下来：同一个种子每次都打出同一局（不然偶尔会顺手完成每日任务，余额对不上）
  let r = seed >>> 0 || 1;
  g.aiRandom = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let i = 0; i < 40000 && !g.over; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    if (g.submit(d.seat, aiChoose(g, d, d.seat === 1 ? level : 'adventurer'))) g.submit(d.seat, d.options[0].v);
  }
  return { setup, history: g.history.map((h) => ({ ...h })), g };
}

describe('单机对局：服务端回放后结算', () => {
  const game = playOut(11);

  it('回放出来的胜负和统计由服务端算；同一个种子只结算一次', async () => {
    expect(game.g.over).toBe(true);
    expect(game.history.length).toBeGreaterThan(50);
    const d = db();
    const r = await settleOffline(d.app, 'u1', { setup: game.setup, history: game.history }, NOW);
    if (typeof r === 'string') throw new Error(r);
    const expectTotal = calcEarn(earnInputOf(game.g.s, 0, { humans: 0 })).total;
    expect(r.amount).toBe(expectTotal);
    expect(r.ref).toBe(`o:${game.setup.seed}`);
    // 重复上报（或悔棋后再打完）：不再回放、不重复发
    const again = await settleOffline(d.app, 'u1', { setup: game.setup, history: game.history.slice(0, -1) }, NOW);
    // 余额按第一次结算后的算（这局顺手完成每日任务时，任务奖励也在余额里）
    expect(again).toMatchObject({ amount: expectTotal, dup: true, balance: r.balance });
  });

  it('对手是新手档 AI：回放校验通过，系数 ×0.8 写进明细', async () => {
    const nov = playOut(12, 'novice');
    expect(nov.g.over).toBe(true);
    const d = db();
    const r = await settleOffline(d.app, 'u1', { setup: nov.setup, history: nov.history }, NOW);
    if (typeof r === 'string') throw new Error(r);
    expect(r.calc.lines.find((l) => l.k === 'ai')).toMatchObject({ mul: 0.8 });
    expect(r.amount).toBe(calcEarn(earnInputOf(nov.g.s, 0, { humans: 0, levels: [undefined, 'novice'] })).total);
  });

  it('改过的选择序列、没打完、教学关、旧版本存档都不结算', async () => {
    const d = db();
    const forged = game.history.map((h, i) => (i === 5 ? { ...h, v: 'zzz' } : h));
    expect(await settleOffline(d.app, 'u1', { setup: game.setup, history: forged }, NOW)).toBe('回放对不上，这局不结算');
    expect(await settleOffline(d.app, 'u1', { setup: game.setup, history: game.history.slice(0, 50) }, NOW)).toBe('对局还没结束');
    expect(await settleOffline(d.app, 'u1', { setup: { ...game.setup, script: { idle: [1] } }, history: game.history }, NOW)).toBe('教学关不结算');
    expect(await settleOffline(d.app, 'u1', { setup: { ...game.setup, v: 1 }, history: game.history }, NOW)).toBe('旧版本的存档不结算');
    expect(await settleOffline(d.app, 'u1', { setup: { ...game.setup, seats: game.setup.seats.map((s) => ({ ...s, ai: true })) }, history: game.history }, NOW)).toBe('没有真人座位');
    expect(await settleOffline(d.app, 'u1', null, NOW)).toBe('对局数据不对');
    expect((await shopState(d.app, 'u1', NOW)).balance).toBe(0);
  });
});

describe('商店目录', () => {
  it('商店专属款不挂成就；成就奖励不在商店卖；每类都有新货；价格分三档', () => {
    const achRewards = new Set(ACHIEVEMENTS.flatMap((a) => a.reward ?? []));
    for (const r of SHOP_ITEMS) {
      expect(achRewards.has(r.id), r.id).toBe(false);
      expect(r.base).toBeFalsy();
      expect(TIER_PRICE[r.shop!]).toBeGreaterThan(0);
      expect(sourceText(r.id)).toMatch(/^商店 · \d+ 金冠币$/);
    }
    // 全部成就也解锁不了商店款
    const all = unlockedRewards(ACHIEVEMENTS.map((a) => a.id), Object.fromEntries(REWARDS.filter((x) => x.char).map((x) => [`charwin:${x.char}`, 99])));
    for (const r of SHOP_ITEMS) expect(all.has(r.id), r.id).toBe(false);
    for (const k of ['dice', 'back', 'base', 'frame', 'avframe', 'name', 'title', 'kill', 'hit', 'finale', 'land', 'aura', 'portrait']) expect(SHOP_ITEMS.some((r) => r.kind === k), k).toBe(true);
    expect(new Set(SHOP_ITEMS.map((r) => r.shop))).toEqual(new Set(['common', 'rare', 'legendary']));
  });

  it('今日精选：同一天谁算都一样，换天会变；打七折；不含要等位图的立绘', () => {
    const ids = SHOP_ITEMS.filter((x) => !x.art).map((x) => x.id);
    const a = dailyDeals('2026-12-04', ids);
    expect(a).toHaveLength(DEAL_COUNT);
    expect(dailyDeals('2026-12-04', [...ids].reverse())).toEqual(a);
    const days = new Set(['2026-12-05', '2026-12-06', '2026-12-07'].map((d) => dailyDeals(d, ids).join()));
    expect(days.size).toBeGreaterThan(1);
    const pl = priceList('2026-12-04', () => true);
    for (const id of a) expect(pl.prices[id]).toBe(dealPrice(TIER_PRICE[REWARD[id].shop!]));
    expect(dealPrice(400)).toBe(280);
    expect(pl.deals.map((x) => x.id)).toEqual(a);
  });

  it('替换立绘没画好不上架', () => {
    const p = SHOP_ITEMS.find((x) => x.art && x.char)!;
    expect(priceList('2026-12-04', (r) => !r.art).prices[p.id]).toBeUndefined();
    expect(priceList('2026-12-04', () => true).prices[p.id]).toBe(TIER_PRICE.legendary);
    expect(itemReady(REWARD['dice:sapphire'])).toBe(true);
    // 桌面也一样：位图没画好不上架
    const t = SHOP_ITEMS.find((x) => x.kind === 'table')!;
    expect(t.art).toBe(true);
    expect(priceList('2026-12-04', (r) => !r.art).prices[t.id]).toBeUndefined();
  });
});

describe('购买', () => {
  const id = 'dice:sapphire';
  it('余额不足不扣；够了扣款、进宝库；不能重复买；价格以服务端为准', async () => {
    const d = db();
    const day = dayKey(NOW);
    const price = priceList(day).prices[id];
    expect(await buyItem(d.app, 'u1', { id }, NOW)).toMatchObject({ ok: false, status: 402, error: '金冠币不够' });
    await give(d, 'u1', price + 5);
    // 客户端报的价格不对：不扣，告诉它现价
    expect(await buyItem(d.app, 'u1', { id, price: 1 }, NOW)).toMatchObject({ ok: false, status: 409, price });
    const ok = await buyItem(d.app, 'u1', { id, price }, NOW);
    expect(ok).toMatchObject({ ok: true, price });
    if (!ok.ok) return;
    expect(ok.state.balance).toBe(5);
    expect(ok.state.owned).toEqual([id]);
    expect(await buyItem(d.app, 'u1', { id }, NOW)).toMatchObject({ ok: false, status: 409, error: '已经买过了' });
    expect(await ownedItems(d.app, 'u1')).toEqual([id]);
    // 进宝库：已解锁、能装备
    const mine = await myCosmetics(d.app, 'u1');
    expect(mine.unlocked).toContain(id);
    expect(applyEquip(DEFAULT_EQUIP, { dice: 'sapphire' }, { unlocked: new Set(mine.unlocked), played: new Set() })).toMatchObject({ dice: 'sapphire' });
  });

  it('不卖的东西买不了（成就奖励、不认识的、默认外观）', async () => {
    const d = db();
    await give(d, 'u1', 99999);
    for (const x of ['dice:dragon', 'nope', 'dice:ivory', '']) expect(await buyItem(d.app, 'u1', { id: x }, NOW)).toMatchObject({ ok: false, status: 404 });
  });

  it('余额只够一件时并发买两件：只成交一件，余额不会变负', async () => {
    const d = db();
    const day = dayKey(NOW);
    const a = 'name:rosegold', b = 'name:sapphire';
    const pa = priceList(day).prices[a];
    await give(d, 'u1', pa);
    const rs = await Promise.all([buyItem(d.app, 'u1', { id: a }, NOW), buyItem(d.app, 'u1', { id: b }, NOW)]);
    expect(rs.filter((r) => r.ok)).toHaveLength(1);
    expect((await shopState(d.app, 'u1', NOW)).balance).toBeGreaterThanOrEqual(0);
  });
});

// ---------- 接口 ----------

const SECRET = 'test-secret';
const backend = (d: LocalDb): Backend => ({
  secret: SECRET, pbkdf2Iterations: 1000, db: d.app, rateLimit: async () => true,
  createRoom: async () => ({ id: 'r', code: 'AAAAAA' }), lookup: async () => null, replayData: async () => null, info: () => ({}),
});
async function call(b: Backend, method: string, path: string, user: { id: string; name: string; guest: boolean } | null, body?: unknown) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (user) headers.cookie = `sid=${await signSession(user, SECRET)}`;
  const res = await handleApi(new Request(`http://x${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined }), b, path, '1.2.3.4');
  return { status: res.status, data: await res.json() as Record<string, unknown> };
}

describe('商店接口（本地模式 node:sqlite 当 D1）', () => {
  const U = { id: 'u_a', name: '甲', guest: false };
  const G = { id: 'g_x', name: '游客0001', guest: true };

  it('没登录 401，游客 403', async () => {
    const b = backend(db());
    expect((await call(b, 'GET', '/api/shop', null)).status).toBe(401);
    for (const [m, p] of [['GET', '/api/shop'], ['GET', '/api/shop/ledger'], ['POST', '/api/shop/buy'], ['POST', '/api/shop/settle'], ['GET', '/api/shop/settle?room=abcd']]) {
      expect((await call(b, m, p, G, m === 'POST' ? {} : undefined)).status, p).toBe(403);
    }
  });

  it('查目录、买、看记录；在线结算还没写入时 404', async () => {
    const d = db();
    const b = backend(d);
    const st = await call(b, 'GET', '/api/shop', U);
    expect(st.status).toBe(200);
    expect(st.data).toMatchObject({ balance: 0, cap: DAILY_CAP, owned: [] });
    expect(Object.keys(st.data.prices as object).length).toBeGreaterThan(20);
    expect((await call(b, 'GET', '/api/shop/settle?room=rm9', U)).status).toBe(404);
    expect((await call(b, 'POST', '/api/shop/buy', U, { id: 'base:marble' })).status).toBe(402);
    await give(d, U.id, 1000);
    const ok = await call(b, 'POST', '/api/shop/buy', U, { id: 'base:marble' });
    expect(ok.status).toBe(200);
    const led = await call(b, 'GET', '/api/shop/ledger', U);
    expect((led.data as unknown as { kind: string; item?: string }[])[0]).toMatchObject({ kind: 'buy', item: 'base:marble' });
    // 买下后在外观接口里能装备
    expect((await call(b, 'PUT', '/api/cosmetics', U, { base: 'marble' })).status).toBe(200);
    expect((await call(b, 'PUT', '/api/cosmetics', U, { base: 'pearl' })).status).toBe(403);
  });

  it('迁移可以重复执行（本地模式每次启动都重跑）；旧库没有钱包表时外观照常', async () => {
    const d = db();
    await give(d, 'u1', 7, 'keep');
    // 在同一个库上再跑一遍全部迁移：不报错、数据还在
    for (const f of readdirSync('migrations').filter((x) => x.endsWith('.sql')).sort()) d.db.exec(readFileSync(`migrations/${f}`, 'utf8'));
    expect((await shopState(d.app, 'u1', NOW)).balance).toBe(7);
    d.db.exec('DROP TABLE coin_ledger');
    expect(await ownedItems(d.app, 'u1')).toEqual([]);
    expect((await myCosmetics(d.app, 'u1')).unlocked).toContain('dice:ivory');
  });
});
