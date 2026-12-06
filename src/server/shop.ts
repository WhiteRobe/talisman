import { aiLevelOf } from '../shared/ai-level';
import { Game, ENGINE_VERSION, type HistoryEntry } from '../engine/game';
import type { GameSetup } from '../engine/types';
import {
  DAILY_CAP, TIER_PRICE, calcEarn, dailyDeals, dayKey, dealPrice, earnInputOf,
  type CoinSettle, type EarnCalc, type EarnInput, type LedgerRow, type ShopState,
} from '../shared/coins';
import { REWARD, SHOP_ITEMS, type RewardDef } from '../shared/rewards';
import { dailyOf, dailyProgress, dailyText, type DailyState } from '../shared/daily';
import { ART_CHARS, ART_UI } from '../client/art-manifest';
import type { AppDb } from './types';

/**
 * 金冠币与商店（D1 和本地 node:sqlite 共用，见 migrations/0005_shop.sql）。
 * 钱包就是一张流水表：余额 = 流水之和，已买下的 = buy 流水。每次改动只有一条带条件的 INSERT，
 *   结算：金额在语句里按“每日上限 − 今天已拿”截断；UNIQUE(user_id, ref) 让同一局只结算一次；
 *   购买：只有余额够时才插入（扣款），同一件商品只能插入一次。
 * 价格只以这里为准：客户端只传商品 id（附带它看到的价格，对不上就提示价格变了）。
 */

// ---------- 目录 ----------

/** 商店里的替换立绘要等位图画好才卖（没画好的不在价目表里，买不了） */
export const itemReady = (r: RewardDef) => !r.art || (r.char ? ART_CHARS.has(r.key) : r.kind === 'table' && ART_UI.has(`tables/${r.key}`));

/** 某天的价目表（含今日精选折扣）和今日精选。今日精选只从不用等位图的商品里挑 */
export function priceList(day: string, ready: (r: RewardDef) => boolean = itemReady): { prices: Record<string, number>; deals: { id: string; was: number }[] } {
  const items = SHOP_ITEMS.filter(ready);
  const deals = dailyDeals(day, items.filter((x) => !x.art).map((x) => x.id));
  const prices: Record<string, number> = {};
  for (const x of items) prices[x.id] = TIER_PRICE[x.shop!];
  for (const id of deals) prices[id] = dealPrice(prices[id]);
  return { prices, deals: deals.map((id) => ({ id, was: TIER_PRICE[REWARD[id].shop!] })) };
}

// ---------- 读 ----------

export async function balanceOf(db: AppDb, user: string): Promise<number> {
  const r = await db.first<{ n: number | null }>('SELECT SUM(amount) AS n FROM coin_ledger WHERE user_id = ?', user);
  return Number(r?.n ?? 0);
}

async function earnedOn(db: AppDb, user: string, day: string): Promise<number> {
  const r = await db.first<{ n: number | null }>("SELECT SUM(amount) AS n FROM coin_ledger WHERE user_id = ? AND day = ? AND kind = 'earn'", user, day);
  return Number(r?.n ?? 0);
}

/** 买下的商品 id（cosmetics 也用它判断解锁）。表还没建时当作没买过 */
export async function ownedItems(db: AppDb, user: string): Promise<string[]> {
  try {
    // grant：本地调试账号直接授予的（server/debug.ts）
    const rows = await db.all<{ ref: string }>("SELECT ref FROM coin_ledger WHERE user_id = ? AND kind IN ('buy', 'grant')", user);
    return rows.map((r) => r.ref.slice(r.ref.indexOf(':') + 1)).filter((id) => REWARD[id]?.shop);
  } catch {
    return [];
  }
}

export async function shopState(db: AppDb, user: string, now = Date.now()): Promise<ShopState> {
  const day = dayKey(now);
  const { prices, deals } = priceList(day);
  return { balance: await balanceOf(db, user), day, today: await earnedOn(db, user, day), cap: DAILY_CAP, owned: await ownedItems(db, user), prices, deals, daily: await dailyState(db, user, now) };
}

export async function ledgerOf(db: AppDb, user: string, limit = 60): Promise<LedgerRow[]> {
  const rows = await db.all<{ ref: string; kind: 'earn' | 'buy' | 'daily'; amount: number; at: number; detail: string | null }>(
    "SELECT ref, kind, amount, at, detail FROM coin_ledger WHERE user_id = ? AND kind != 'grant' ORDER BY at DESC, id DESC LIMIT ?", user, limit,
  );
  return rows.map((r) => {
    // 本地调试账号加的币：当作一笔结算显示
    if (r.kind === 'daily') return { ref: r.ref, kind: 'daily' as const, amount: Number(r.amount), at: Number(r.at) };
    if ((r.kind as string) === 'debug') return { ref: r.ref, kind: 'earn' as const, amount: Number(r.amount), at: Number(r.at), total: Number(r.amount) };
    const out: LedgerRow = { ref: r.ref, kind: r.kind, amount: Number(r.amount), at: Number(r.at) };
    if (r.kind === 'buy') out.item = r.ref.slice(4);
    else {
      try {
        out.total = (JSON.parse(r.detail ?? '{}') as EarnCalc).total;
      } catch { /* 旧格式 */ }
    }
    return out;
  });
}

// ---------- 结算 ----------

async function settleRow(db: AppDb, user: string, ref: string, dup: boolean, now: number): Promise<CoinSettle | null> {
  const row = await db.first<{ amount: number; detail: string; day: string }>("SELECT amount, detail, day FROM coin_ledger WHERE user_id = ? AND ref = ? AND kind = 'earn'", user, ref);
  if (!row) return null;
  // detail 里还记着这局的结算输入（每日任务用），不发给客户端
  const { input: _input, ...calc } = JSON.parse(row.detail) as EarnCalc & { input?: EarnInput };
  const amount = Number(row.amount);
  return {
    ref, amount, calc, capped: Math.max(0, calc.total - amount),
    balance: await balanceOf(db, user), today: await earnedOn(db, user, dup ? dayKey(now) : row.day), ...(dup ? { dup: true } : {}),
  };
}

/**
 * 给一局结算金冠币（幂等）：同一个 ref 只记一次，重复调用返回第一次的结果（dup）。
 * 实际到账 = min(这局算出来的, 每日上限 − 今天已拿)，在同一条 INSERT 里算，并发结算也不会超过上限。
 */
export async function creditEarn(db: AppDb, user: string, ref: string, input: EarnInput, now = Date.now()): Promise<CoinSettle> {
  const calc = calcEarn(input);
  const day = dayKey(now);
  const { changes } = await db.run(
    `INSERT OR IGNORE INTO coin_ledger (user_id, ref, kind, amount, day, detail, at)
     SELECT ?, ?, 'earn', MAX(0, MIN(?, ? - COALESCE((SELECT SUM(amount) FROM coin_ledger WHERE user_id = ? AND day = ? AND kind = 'earn'), 0))), ?, ?, ?`,
    user, ref, calc.total, DAILY_CAP, user, day, day, JSON.stringify({ ...calc, input }), now,
  );
  const out = await settleRow(db, user, ref, changes === 0, now);
  if (!out) throw new Error('结算失败');
  // 这局算进今天的每日任务；新完成的跟着结算结果一起返回
  if (changes) {
    const daily = await creditDaily(db, user, now);
    if (daily.length) {
      out.daily = daily;
      out.balance = await balanceOf(db, user);
    }
  }
  return out;
}

// ---------- 每日任务 ----------

/** 今天结算过的各局输入（旧记录没有输入，不算） */
async function gamesOn(db: AppDb, user: string, day: string): Promise<EarnInput[]> {
  const rows = await db.all<{ detail: string | null }>("SELECT detail FROM coin_ledger WHERE user_id = ? AND day = ? AND kind = 'earn' AND ref NOT LIKE 'dbg:%'", user, day);
  const out: EarnInput[] = [];
  for (const r of rows) {
    try {
      const d = JSON.parse(r.detail ?? '{}') as { input?: EarnInput };
      if (d.input) out.push(d.input);
    } catch { /* 旧格式 */ }
  }
  return out;
}

/** 今日任务的进度（商店顶部显示） */
export async function dailyState(db: AppDb, user: string, now = Date.now()): Promise<DailyState> {
  const day = dayKey(now);
  const games = await gamesOn(db, user, day);
  const done = new Set((await db.all<{ ref: string }>("SELECT ref FROM coin_ledger WHERE user_id = ? AND day = ? AND kind = 'daily'", user, day)).map((r) => r.ref.split(':')[2]));
  return {
    day,
    quests: dailyOf(day).map((d) => ({ id: d.id, icon: d.icon, text: dailyText(d), reward: d.reward, goal: d.goal, progress: dailyProgress(d, games), done: done.has(d.id) })),
  };
}

/** 发放今天新完成的每日任务（幂等：每个任务每天一条 daily:<日期>:<任务> 流水） */
export async function creditDaily(db: AppDb, user: string, now = Date.now()): Promise<{ id: string; text: string; reward: number }[]> {
  const st = await dailyState(db, user, now);
  const out: { id: string; text: string; reward: number }[] = [];
  for (const q of st.quests) {
    if (q.done || q.progress < q.goal) continue;
    const { changes } = await db.run(
      "INSERT OR IGNORE INTO coin_ledger (user_id, ref, kind, amount, day, detail, at) VALUES (?, ?, 'daily', ?, ?, NULL, ?)",
      user, `daily:${st.day}:${q.id}`, q.reward, st.day, now,
    );
    if (changes) out.push({ id: q.id, text: q.text, reward: q.reward });
  }
  return out;
}

/** 查一局的结算（在线对局：房间结束后由服务端写入，客户端来取）；还没结算返回 null */
export const settledOf = (db: AppDb, user: string, ref: string, now = Date.now()) => settleRow(db, user, ref, true, now);

/** 单机对局一次最多上报多少步（再长的对局也到不了） */
export const OFFLINE_MAX_STEPS = 30000;

/**
 * 单机对局结算：客户端交上开局设置（种子、选项、座位）和完整的选择序列，服务端用引擎从头回放，
 * 局面、胜负、统计全由服务端算（客户端说了不算）。只认：当前引擎版本、没有剧本（教学关）、至少一个 AI 对手或热座、已经结束的对局。
 * 结算的是第一个真人座位（和客户端“自己”的座位一致）；单机的真人对手（热座）不算真人加成。
 * 同一个种子只结算一次：悔棋、重开后再打完都不会重复发。
 */
export async function settleOffline(db: AppDb, user: string, raw: unknown, now = Date.now()): Promise<CoinSettle | string> {
  const b = (raw ?? {}) as { setup?: unknown; history?: unknown };
  const setup = b.setup as GameSetup | undefined;
  const history = b.history as HistoryEntry[] | undefined;
  if (!setup || typeof setup !== 'object' || !Number.isInteger(setup.seed) || !Array.isArray(setup.seats) || !setup.options || typeof setup.options !== 'object') return '对局数据不对';
  if (setup.script) return '教学关不结算';
  if (setup.v !== ENGINE_VERSION) return '旧版本的存档不结算';
  if (setup.seats.length < 2 || setup.seats.length > 6) return '对局数据不对';
  if (!Array.isArray(history) || history.length > OFFLINE_MAX_STEPS || !history.every((h) => h && Number.isInteger(h.seat) && typeof h.v === 'string' && h.v.length <= 200)) return '对局数据不对';
  const me = setup.seats.findIndex((x) => !x.ai);
  if (me < 0) return '没有真人座位';
  const ref = `o:${setup.seed}`;
  // 已经结算过：不用再回放
  const done = await settledOf(db, user, ref, now);
  if (done) return done;
  let g: Game;
  try {
    g = Game.replay({ seed: setup.seed, options: setup.options, seats: setup.seats.map((x) => ({ name: String(x.name ?? '').slice(0, 20), ai: !!x.ai })), v: ENGINE_VERSION }, history.map((h) => ({ seat: h.seat, v: h.v })));
  } catch {
    return '回放对不上，这局不结算';
  }
  if (!g.over) return '对局还没结束';
  // AI 档位只影响 AI 怎么选（选择序列里已经定死），回放不需要；结算按座位设置的档位算系数（旧存档没有，按冒险者）
  return creditEarn(db, user, ref, earnInputOf(g.s, me, { humans: 0, levels: setup.seats.map((x) => aiLevelOf(x.aiLevel)) }), now);
}

// ---------- 购买 ----------

export type BuyResult = { ok: true; state: ShopState; item: string; price: number } | { ok: false; status: number; error: string; price?: number };

/** 买一件商品：服务端定价、余额够才扣、同一件只能买一次 */
export async function buyItem(db: AppDb, user: string, raw: unknown, now = Date.now()): Promise<BuyResult> {
  const b = (raw ?? {}) as { id?: unknown; price?: unknown };
  const id = typeof b.id === 'string' ? b.id : '';
  const def = REWARD[id];
  if (!def?.shop) return { ok: false, status: 404, error: '没有这件商品' };
  if (!itemReady(def)) return { ok: false, status: 409, error: '这件还在绘制中，画好了才上架' };
  const day = dayKey(now);
  const price = priceList(day).prices[id];
  if (typeof b.price === 'number' && b.price !== price) return { ok: false, status: 409, error: `价格变了：现在是 ${price}`, price };
  const { changes } = await db.run(
    `INSERT OR IGNORE INTO coin_ledger (user_id, ref, kind, amount, day, detail, at)
     SELECT ?, ?, 'buy', ?, ?, ?, ? WHERE COALESCE((SELECT SUM(amount) FROM coin_ledger WHERE user_id = ?), 0) >= ?`,
    user, `buy:${id}`, -price, day, JSON.stringify({ id, price }), now, user, price,
  );
  if (!changes) {
    const had = await db.first("SELECT 1 AS x FROM coin_ledger WHERE user_id = ? AND ref = ?", user, `buy:${id}`);
    if (had) return { ok: false, status: 409, error: '已经买过了' };
    return { ok: false, status: 402, error: '金冠币不够', price };
  }
  return { ok: true, state: await shopState(db, user, now), item: id, price };
}
