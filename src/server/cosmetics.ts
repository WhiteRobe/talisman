import { pointsOf } from '../shared/achievements';
import { applyEquip, normalizeEquip, publicLook, unlockedRewards, type CosmeticsMine, type EquipCtx, type SeatLook } from '../shared/rewards';
import type { AppDb } from './types';
import { ownedItems } from './shop';

/**
 * 成就奖励（外观）的装备存储（D1 和本地 node:sqlite 共用，见 migrations/0004_cosmetics.sql）。
 * 哪些奖励已解锁由服务端按账号的成就和计数现算（shared/rewards.ts 的 unlockedRewards），只能装备已解锁的；
 * 头像能选的角色立绘 = 账号上记过的“玩过的角色”；商店里买下的商品也算已解锁（server/shop.ts）。
 */

interface Ctx extends EquipCtx {
  points: number;
  charWins: Record<string, number>;
}

async function ctxOf(db: AppDb, user: string): Promise<Ctx> {
  const ids = (await db.all<{ ach_id: string }>('SELECT ach_id FROM achievement_unlocks WHERE user_id = ?', user)).map((r) => r.ach_id);
  const rows = await db.all<{ counter: string; event: string; amount: number }>(
    "SELECT counter, event, amount FROM achievement_progress WHERE user_id = ? AND (counter = 'chars' OR counter LIKE 'charwin:%')", user,
  );
  const played = new Set<string>();
  const totals: Record<string, number> = {};
  const charWins: Record<string, number> = {};
  for (const r of rows) {
    if (r.counter === 'chars') played.add(r.event);
    else {
      totals[r.counter] = (totals[r.counter] ?? 0) + Number(r.amount);
      const c = r.counter.slice('charwin:'.length);
      charWins[c] = (charWins[c] ?? 0) + Number(r.amount);
    }
  }
  // 商店里买下的（钱包表是后加的，读不到当作没买过）
  return { unlocked: unlockedRewards(ids, totals, await ownedItems(db, user)), played, points: pointsOf(ids), charWins };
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
  ({ equip, unlocked: [...c.unlocked].sort(), points: c.points, played: [...c.played].sort(), charWins: c.charWins });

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
