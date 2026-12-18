/**
 * 静态托管版的本地账号：没有服务器，打开就是调试账号 admin（和本地部署的 admin / admin 一样能用调试模式）。
 * 成就、外观、金冠币、交易记录都存在这台设备的浏览器里（localStorage），换设备或清了浏览器数据就没了。
 * 算法和服务器一样（server/achievements.ts、cosmetics.ts、shop.ts、debug.ts），只是把数据表换成了一份 JSON。
 */
import { ACH, RARITY, pointsOf, progressUnlocks, sanitizeReport, type AchMine, type AchReport } from '../shared/achievements';
import { POINT_TIERS, REWARD, REWARDS, SHOP_ITEMS, applyEquip, normalizeEquip, unlockedRewards, type CosmeticsMine, type EquipCtx } from '../shared/rewards';
import { DAILY_CAP, TIER_PRICE, calcEarn, dailyDeals, dealPrice, type CoinSettle, type EarnCalc, type EarnInput, type LedgerRow, type ShopState } from '../shared/coins';
import { dailyOf, dailyProgress, dailyText, type DailyState } from '../shared/daily';
import { aiLevelOf } from '../shared/ai-level';
import { ART_CHARS, ART_UI } from './art-manifest';

export const ADMIN = { id: 'u_admin', name: 'admin', guest: false, admin: true } as const;

type Row = { ref: string; kind: 'earn' | 'buy' | 'daily' | 'grant' | 'debug'; amount: number; day: string; detail: string | null; at: number };
interface Doc {
  /** 成就 id → 解锁时间 */
  unlocks: Record<string, number>;
  /** `${计数器}|${事件}` → 数量和更新时间 */
  progress: Record<string, { amount: number; at: number }>;
  ledger: Row[];
  equip: unknown;
}
const blank = (): Doc => ({ unlocks: {}, progress: {}, ledger: [], equip: null });

const dayOf = (now: number) => new Date(now + 8 * 3600e3).toISOString().slice(0, 10);
const itemReady = (id: string) => {
  const r = REWARD[id];
  return !!r && (!r.art || (r.char ? ART_CHARS.has(r.key) : r.kind === 'table' && ART_UI.has(`tables/${r.key}`)));
};

/** 一份存在浏览器里的账号；load / save 可以换成别的（测试用内存） */
export function createLocalAccount(load: () => unknown, save: (d: Doc) => void) {
  let doc: Doc = blank();
  try {
    const raw = load() as Partial<Doc> | null | undefined;
    if (raw && typeof raw === 'object') doc = { unlocks: raw.unlocks ?? {}, progress: raw.progress ?? {}, ledger: Array.isArray(raw.ledger) ? raw.ledger : [], equip: raw.equip ?? null };
  } catch {
    /* 读不出来就当新账号 */
  }
  const commit = () => {
    try {
      save(doc);
    } catch {
      /* 存储满了 / 不可用：这次改动只在内存里，刷新后丢失 */
    }
  };

  // ---------- 成就 ----------

  const totalsOf = (): Partial<Record<string, number>> => {
    const out: Partial<Record<string, number>> = {};
    for (const [k, p] of Object.entries(doc.progress)) out[k.split('|')[0]] = (out[k.split('|')[0]] ?? 0) + p.amount;
    return out;
  };
  const myAchievements = (): AchMine => ({ unlocks: Object.fromEntries(Object.entries(doc.unlocks).filter(([id]) => ACH[id])), totals: totalsOf() });

  const applyReport = (r: AchReport, now: number): AchMine => {
    for (const u of r.unlocks) doc.unlocks[u.id] = Math.min(doc.unlocks[u.id] ?? Infinity, u.at);
    for (const p of r.progress) {
      const k = `${p.counter}|${p.event}`;
      doc.progress[k] = { amount: Math.max(doc.progress[k]?.amount ?? 0, p.amount), at: now };
    }
    for (const id of progressUnlocks(totalsOf())) if (!doc.unlocks[id]) doc.unlocks[id] = now;
    commit();
    return myAchievements();
  };

  // ---------- 外观 ----------

  const ctxOf = (): EquipCtx & { points: number; charWins: Record<string, number>; since: Record<string, number> } => {
    const achRows = Object.entries(doc.unlocks).filter(([id]) => ACH[id]).sort((a, b) => a[1] - b[1]);
    const ids = achRows.map(([id]) => id);
    const played = new Set<string>();
    const totals: Record<string, number> = {};
    const charWins: Record<string, number> = {};
    const winsAt: Record<string, number[]> = {};
    const rows = Object.entries(doc.progress).map(([k, p]) => ({ counter: k.split('|')[0], event: k.split('|').slice(1).join('|'), ...p })).sort((a, b) => a.at - b.at);
    for (const r of rows) {
      if (r.counter === 'chars') played.add(r.event);
      else {
        const c = r.counter.slice('charwin:'.length);
        totals[r.counter] = (totals[r.counter] ?? 0) + r.amount;
        charWins[c] = (charWins[c] ?? 0) + r.amount;
        (winsAt[c] ??= []).push(...Array<number>(r.amount).fill(r.at));
      }
    }
    // 解锁时间：成就款 = 成就解锁时间；点数档 = 点数够数的那一刻；角色胜场款 = 赢够局数的那一刻；商店款 = 买下的时间
    const since: Record<string, number> = {};
    const first = (id: string, at: number) => {
      if (!(id in since) || at < since[id]) since[id] = at;
    };
    let pts = 0;
    achRows.forEach(([id, at]) => {
      for (const rw of ACH[id].reward ?? []) first(rw, at);
      const before = pts;
      pts += RARITY[ACH[id].rarity].points;
      for (const t of POINT_TIERS) if (before < t.points && pts >= t.points) for (const rw of t.rewards) first(rw, at);
    });
    for (const x of REWARDS) if (x.char && !x.shop && x.wins && winsAt[x.char]?.[x.wins - 1] !== undefined) first(x.id, winsAt[x.char][x.wins - 1]);
    const owned: string[] = [];
    for (const r of doc.ledger) if (r.kind === 'buy' || r.kind === 'grant') {
      const id = r.ref.slice(r.ref.indexOf(':') + 1);
      if (REWARD[id]) {
        first(id, r.at);
        if (r.kind === 'buy') owned.push(id);
      }
    }
    const unlocked = unlockedRewards(ids, totals, owned);
    for (const r of doc.ledger) if (r.kind === 'grant') unlocked.add(r.ref.slice('grant:'.length));
    for (const id of Object.keys(since)) if (!unlocked.has(id)) delete since[id];
    return { unlocked, played, points: pointsOf(ids), charWins, since };
  };

  const mineOf = (c: ReturnType<typeof ctxOf>, equip: CosmeticsMine['equip']): CosmeticsMine => ({ equip, unlocked: [...c.unlocked].sort(), points: c.points, played: [...c.played].sort(), charWins: c.charWins, since: c.since });

  const myCosmetics = (): CosmeticsMine => {
    const c = ctxOf();
    return mineOf(c, normalizeEquip(doc.equip, c));
  };
  const saveCosmetics = (raw: unknown): CosmeticsMine | string => {
    const c = ctxOf();
    const next = applyEquip(normalizeEquip(doc.equip, c), raw, c);
    if (typeof next === 'string') return next;
    doc.equip = next;
    commit();
    return mineOf(c, next);
  };

  // ---------- 金冠币与商店 ----------

  const balance = () => doc.ledger.reduce((s, r) => s + r.amount, 0);
  const earnedOn = (day: string) => doc.ledger.filter((r) => r.kind === 'earn' && r.day === day).reduce((s, r) => s + r.amount, 0);
  const ownedItems = () => doc.ledger.filter((r) => r.kind === 'buy' || r.kind === 'grant').map((r) => r.ref.slice(r.ref.indexOf(':') + 1)).filter((id) => REWARD[id]?.shop);

  const priceList = (day: string) => {
    const items = SHOP_ITEMS.filter((x) => itemReady(x.id));
    const deals = dailyDeals(day, items.filter((x) => !x.art).map((x) => x.id));
    const prices: Record<string, number> = {};
    for (const x of items) prices[x.id] = TIER_PRICE[x.shop!];
    for (const id of deals) prices[id] = dealPrice(prices[id]);
    return { prices, deals: deals.map((id) => ({ id, was: TIER_PRICE[REWARD[id].shop!] })) };
  };

  const dailyState = (now: number): DailyState => {
    const day = dayOf(now);
    const games: EarnInput[] = [];
    for (const r of doc.ledger) {
      if (r.kind !== 'earn' || r.day !== day || r.ref.startsWith('dbg:')) continue;
      try {
        const d = JSON.parse(r.detail ?? '{}') as { input?: EarnInput };
        if (d.input) games.push(d.input);
      } catch {
        /* 旧格式 */
      }
    }
    const done = new Set(doc.ledger.filter((r) => r.kind === 'daily' && r.day === day).map((r) => r.ref.split(':')[2]));
    return { day, quests: dailyOf(day).map((d) => ({ id: d.id, icon: d.icon, text: dailyText(d), reward: d.reward, goal: d.goal, progress: dailyProgress(d, games), done: done.has(d.id) })) };
  };

  const shopState = (now: number): ShopState => {
    const day = dayOf(now);
    const { prices, deals } = priceList(day);
    return { balance: balance(), day, today: earnedOn(day), cap: DAILY_CAP, owned: ownedItems(), prices, deals, daily: dailyState(now) };
  };

  const settleRow = (ref: string, dup: boolean, now: number): CoinSettle | null => {
    const row = doc.ledger.find((r) => r.ref === ref && r.kind === 'earn');
    if (!row) return null;
    const { input: _input, ...calc } = JSON.parse(row.detail ?? '{}') as EarnCalc & { input?: EarnInput };
    return { ref, amount: row.amount, calc, capped: Math.max(0, calc.total - row.amount), balance: balance(), today: earnedOn(dup ? dayOf(now) : row.day), ...(dup ? { dup: true } : {}) };
  };

  const creditEarn = (ref: string, input: EarnInput, now: number): CoinSettle => {
    const calc = calcEarn(input);
    const day = dayOf(now);
    const amount = Math.max(0, Math.min(calc.total, DAILY_CAP - earnedOn(day)));
    doc.ledger.push({ ref, kind: 'earn', amount, day, detail: JSON.stringify({ ...calc, input }), at: now });
    commit();
    const out = settleRow(ref, false, now)!;
    const daily = creditDaily(now);
    if (daily.length) {
      out.daily = daily;
      out.balance = balance();
    }
    return out;
  };

  const creditDaily = (now: number): { id: string; text: string; reward: number }[] => {
    const st = dailyState(now);
    const out: { id: string; text: string; reward: number }[] = [];
    for (const q of st.quests) {
      if (q.done || q.progress < q.goal) continue;
      doc.ledger.push({ ref: `daily:${st.day}:${q.id}`, kind: 'daily', amount: q.reward, day: st.day, detail: null, at: now });
      out.push({ id: q.id, text: q.text, reward: q.reward });
    }
    if (out.length) commit();
    return out;
  };

  const ledgerOf = (): LedgerRow[] =>
    doc.ledger
      .filter((r) => r.kind !== 'grant')
      .sort((a, b) => b.at - a.at)
      .slice(0, 60)
      .map((r) => {
        if (r.kind === 'daily') return { ref: r.ref, kind: 'daily' as const, amount: r.amount, at: r.at };
        if (r.kind === 'debug') return { ref: r.ref, kind: 'earn' as const, amount: r.amount, at: r.at, total: r.amount };
        const out: LedgerRow = { ref: r.ref, kind: r.kind as 'earn' | 'buy', amount: r.amount, at: r.at };
        if (r.kind === 'buy') out.item = r.ref.slice(4);
        else {
          try {
            out.total = (JSON.parse(r.detail ?? '{}') as EarnCalc).total;
          } catch {
            /* 旧格式 */
          }
        }
        return out;
      });

  const buyItem = (raw: unknown, now: number): { ok: true; state: ShopState; item: string; price: number } | { ok: false; status: number; error: string; price?: number } => {
    const b = (raw ?? {}) as { id?: unknown; price?: unknown };
    const id = typeof b.id === 'string' ? b.id : '';
    const def = REWARD[id];
    if (!def?.shop) return { ok: false, status: 404, error: '没有这件商品' };
    if (!itemReady(id)) return { ok: false, status: 409, error: '这件还在绘制中，画好了才上架' };
    const price = priceList(dayOf(now)).prices[id];
    if (typeof b.price === 'number' && b.price !== price) return { ok: false, status: 409, error: `价格变了：现在是 ${price}`, price };
    if (doc.ledger.some((r) => r.ref === `buy:${id}`)) return { ok: false, status: 409, error: '已经买过了' };
    if (balance() < price) return { ok: false, status: 402, error: '金冠币不够', price };
    doc.ledger.push({ ref: `buy:${id}`, kind: 'buy', amount: -price, day: dayOf(now), detail: JSON.stringify({ id, price }), at: now });
    commit();
    return { ok: true, state: shopState(now), item: id, price };
  };

  /** 单机对局结算：和服务器一样，用引擎把这一局从头回放一遍再算（见 server/shop.ts 的 settleOffline） */
  const settleOffline = async (raw: unknown, now: number): Promise<CoinSettle | string> => {
    const b = (raw ?? {}) as { setup?: { seed?: unknown; seats?: unknown; options?: unknown; script?: unknown; v?: unknown }; history?: unknown };
    const setup = b.setup;
    if (!setup || typeof setup !== 'object' || !Number.isInteger(setup.seed) || !Array.isArray(setup.seats) || !setup.options || typeof setup.options !== 'object') return '对局数据不对';
    if (setup.script) return '教学关不结算';
    if (setup.seats.length < 2 || setup.seats.length > 6) return '对局数据不对';
    const history = b.history as { seat: number; v: string }[] | undefined;
    if (!Array.isArray(history) || history.length > 30000 || !history.every((h) => h && Number.isInteger(h.seat) && typeof h.v === 'string' && h.v.length <= 200)) return '对局数据不对';
    const seats = setup.seats as { name?: unknown; ai?: boolean; aiLevel?: unknown }[];
    const me = seats.findIndex((x) => !x.ai);
    if (me < 0) return '没有真人座位';
    const ref = `o:${setup.seed}`;
    const done = settleRow(ref, true, now);
    if (done) return done;
    const { Game, ENGINE_VERSION } = await import('../engine/game');
    if (setup.v !== ENGINE_VERSION) return '旧版本的存档不结算';
    let g: InstanceType<typeof Game>;
    try {
      g = Game.replay({ seed: setup.seed as number, options: setup.options as never, seats: seats.map((x) => ({ name: String(x.name ?? '').slice(0, 20), ai: !!x.ai })), v: ENGINE_VERSION } as never, history.map((h) => ({ seat: h.seat, v: h.v })));
    } catch {
      return '回放对不上，这局不结算';
    }
    if (!g.over) return '对局还没结束';
    const { earnInputOf } = await import('../shared/coins');
    return creditEarn(ref, earnInputOf(g.s, me, { humans: 0, levels: seats.map((x) => aiLevelOf(x.aiLevel)) }), now);
  };

  // ---------- 调试 ----------

  const debugOp = (op: string, b: Record<string, unknown>, now: number): string | null => {
    const on = b.on !== false;
    const id = typeof b.id === 'string' ? b.id : '';
    switch (op) {
      case 'ach':
        if (!ACH[id]) return '没有这个成就';
        if (on) doc.unlocks[id] ??= now;
        else delete doc.unlocks[id];
        return '';
      case 'ach-all':
        if (!on) doc.unlocks = {};
        else for (const a of Object.keys(ACH)) doc.unlocks[a] ??= now;
        return '';
      case 'reward':
        if (!REWARD[id] || REWARD[id].base) return '没有这件外观';
        setReward(id, on, now);
        return '';
      case 'reward-all':
        if (!on) doc.ledger = doc.ledger.filter((r) => r.kind !== 'grant' && r.kind !== 'buy');
        else for (const r of REWARDS.filter((x) => !x.base)) setReward(r.id, true, now);
        return '';
      case 'coins': {
        const n = Math.trunc(Number(b.amount));
        if (!Number.isFinite(n) || !n) return '金额不对';
        doc.ledger.push({ ref: `dbg:${now}:${Math.random().toString(36).slice(2, 8)}`, kind: 'debug', amount: n, day: dayOf(now), detail: null, at: now });
        return '';
      }
      case 'reset':
        doc = blank();
        return '';
    }
    return null;
  };
  const setReward = (id: string, on: boolean, now: number) => {
    doc.ledger = doc.ledger.filter((r) => r.ref !== `grant:${id}` && r.ref !== `buy:${id}`);
    if (on) doc.ledger.push({ ref: `grant:${id}`, kind: 'grant', amount: 0, day: dayOf(now), detail: null, at: now });
  };

  // ---------- 路由 ----------

  /** 和服务器同一套 /api 路径；不认识的路径返回 undefined（调用方报“没有连服务器”） */
  const handle = (method: string, path: string, body?: unknown): unknown | Promise<unknown> | undefined => {
    const now = Date.now();
    if (path === '/api/me' && method === 'GET') return { ...ADMIN };
    if (path === '/api/achievements' && method === 'GET') return myAchievements();
    if (path === '/api/achievements' && method === 'POST') {
      const r = sanitizeReport(body);
      return typeof r === 'string' ? Promise.reject(new Error(r)) : applyReport(r, now);
    }
    if (path === '/api/cosmetics' && method === 'GET') return myCosmetics();
    if (path === '/api/cosmetics' && method === 'PUT') {
      const r = saveCosmetics(body);
      return typeof r === 'string' ? Promise.reject(new Error(r)) : r;
    }
    if (path === '/api/shop' && method === 'GET') return shopState(now);
    if (path === '/api/shop/ledger' && method === 'GET') return ledgerOf();
    if (path === '/api/shop/buy' && method === 'POST') {
      const r = buyItem(body, now);
      return r.ok ? r : Promise.reject(new Error(r.error));
    }
    if (path === '/api/shop/settle' && method === 'POST') {
      return settleOffline(body, now).then((r) => {
        if (typeof r === 'string') throw new Error(r);
        return r;
      });
    }
    if (path === '/api/achievements/rates' && method === 'GET') {
      const counts: Record<string, number> = {};
      for (const id of Object.keys(doc.unlocks)) if (ACH[id]) counts[id] = 1;
      return { players: 1, counts };
    }
    if (path === '/api/matches' && method === 'GET') return [];
    if (path === '/api/matches/stats' && method === 'GET') return [];
    const dm = /^\/api\/debug\/([a-z-]+)$/.exec(path);
    if (dm && method === 'POST') {
      const r = debugOp(dm[1], (body ?? {}) as Record<string, unknown>, now);
      if (r === null) return undefined;
      commit();
      return r ? Promise.reject(new Error(r)) : { ok: true };
    }
    return undefined;
  };

  return { handle };
}

const KEY = 'tl.localacct.v1';
let inst: ReturnType<typeof createLocalAccount> | undefined;
/** 浏览器里共用的一份账号 */
export const localAccount = () => {
  if (!inst) {
    const read = () => {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : null;
    };
    inst = createLocalAccount(read, (d) => localStorage.setItem(KEY, JSON.stringify(d)));
  }
  return inst;
};
