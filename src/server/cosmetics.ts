import { ACH, pointsOf } from '../shared/achievements';
import { POINT_TIERS, REWARDS, applyEquip, normalizeEquip, publicLook, unlockedRewards, type CosmeticsMine, type EquipCtx, type SeatLook } from '../shared/rewards';
import type { AppDb } from './types';
import { grantedItems } from './debug';

/**
 * 成就奖励（外观）的装备存储（D1 和本地 node:sqlite 共用，见 migrations/0004_cosmetics.sql）。
 * 哪些奖励已解锁由服务端按账号的成就和计数现算（shared/rewards.ts 的 unlockedRewards），只能装备已解锁的；
 * 头像能选的角色立绘 = 账号上记过的“玩过的角色”；商店里买下的商品也算已解锁（server/shop.ts）。
 */

interface Ctx extends EquipCtx {
  points: number;
  charWins: Record<string, number>;
  since: Record<string, number>;
}

/** 买下的商品和买下的时间（表还没建时当作没买过） */
async function boughtItems(db: AppDb, user: string): Promise<{ id: string; at: number }[]> {
  try {
    const rows = await db.all<{ ref: string; at: number }>("SELECT ref, at FROM coin_ledger WHERE user_id = ? AND kind = 'buy'", user);
    return rows.map((r) => ({ id: r.ref.slice(4), at: Number(r.at) }));
  } catch {
    return [];
  }
}

async function ctxOf(db: AppDb, user: string): Promise<Ctx> {
  const achRows = (await db.all<{ ach_id: string; unlocked_at: number }>('SELECT ach_id, unlocked_at FROM achievement_unlocks WHERE user_id = ?', user))
    .filter((r) => ACH[r.ach_id]).sort((a, b) => Number(a.unlocked_at) - Number(b.unlocked_at));
  const ids = achRows.map((r) => r.ach_id);
  const rows = await db.all<{ counter: string; event: string; amount: number; updated_at: number }>(
    "SELECT counter, event, amount, updated_at FROM achievement_progress WHERE user_id = ? AND (counter = 'chars' OR counter LIKE 'charwin:%') ORDER BY updated_at", user,
  );
  const played = new Set<string>();
  const totals: Record<string, number> = {};
  const charWins: Record<string, number> = {};
  // 解锁时间：成就款 = 成就解锁时间；点数档 = 点数够数的那一刻；角色胜场款 = 赢够局数的那一刻；商店款 = 买下的时间
  const since: Record<string, number> = {};
  const first = (id: string, at: number) => { if (!(id in since) || at < since[id]) since[id] = at; };
  const winsAt: Record<string, number[]> = {};
  for (const r of rows) {
    if (r.counter === 'chars') played.add(r.event);
    else {
      totals[r.counter] = (totals[r.counter] ?? 0) + Number(r.amount);
      const c = r.counter.slice('charwin:'.length);
      charWins[c] = (charWins[c] ?? 0) + Number(r.amount);
      (winsAt[c] ??= []).push(...Array<number>(Number(r.amount)).fill(Number(r.updated_at)));
    }
  }
  let pts = 0;
  for (const r of achRows) {
    const at = Number(r.unlocked_at);
    for (const rw of ACH[r.ach_id].reward ?? []) first(rw, at);
    const before = pts;
    pts = pointsOf(ids.slice(0, ids.indexOf(r.ach_id) + 1));
    for (const t of POINT_TIERS) if (before < t.points && pts >= t.points) for (const rw of t.rewards) first(rw, at);
  }
  for (const x of REWARDS) if (x.char && !x.shop && x.wins && winsAt[x.char]?.[x.wins - 1] !== undefined) first(x.id, winsAt[x.char][x.wins - 1]);
  const bought = await boughtItems(db, user);
  const granted = await grantedItems(db, user);
  for (const x of [...bought, ...granted]) first(x.id, x.at);
  const unlocked = unlockedRewards(ids, totals, bought.map((x) => x.id));
  // 本地调试账号授予的（任何一件都行）
  for (const x of granted) unlocked.add(x.id);
  for (const id of Object.keys(since)) if (!unlocked.has(id)) delete since[id];
  return { unlocked, played, points: pointsOf(ids), charWins, since };
}

async function storedEquip(db: AppDb, user: string): Promise<unknown> {
  // 表是后加的：线上还没执行迁移时当作没装备过
  try {
    const row = await db.first<{ equip: string }>('SELECT equip FROM cosmetics WHERE user_id = ?', user);
    return row ? JSON.parse(row.equip) : null;
  } catch {
    return null;
  }
}

const mineOf = (c: Ctx, equip: CosmeticsMine['equip']): CosmeticsMine =>
  ({ equip, unlocked: [...c.unlocked].sort(), points: c.points, played: [...c.played].sort(), charWins: c.charWins, since: c.since });

/** 某个账号的装备、已解锁的奖励、成就点数、玩过的角色 */
export async function myCosmetics(db: AppDb, user: string): Promise<CosmeticsMine> {
  const c = await ctxOf(db, user);
  return mineOf(c, normalizeEquip(await storedEquip(db, user), c));
}

/** 改装备（可以只带要改的几类）。没解锁的返回错误文字 */
export async function saveCosmetics(db: AppDb, user: string, raw: unknown, now = Date.now()): Promise<CosmeticsMine | string> {
  const c = await ctxOf(db, user);
  const next = applyEquip(normalizeEquip(await storedEquip(db, user), c), raw, c);
  if (typeof next === 'string') return next;
  await db.run(
    'INSERT INTO cosmetics (user_id, equip, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET equip = excluded.equip, updated_at = excluded.updated_at',
    user, JSON.stringify(next), now,
  );
  return mineOf(c, next);
}

/** 入座 / 建房时发给其他人的外观（称号、边框、底座、立绘、头像、头像框、名字颜色）；全是默认（或读不到）就返回 undefined */
export async function seatLookOf(db: AppDb, user: string): Promise<SeatLook | undefined> {
  try {
    const raw = await storedEquip(db, user);
    if (!raw) return undefined;
    const look = publicLook(normalizeEquip(raw, await ctxOf(db, user)));
    return Object.keys(look).length ? look : undefined;
  } catch {
    return undefined;
  }
}
