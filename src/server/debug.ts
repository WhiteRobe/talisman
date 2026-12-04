import { ACH } from '../shared/achievements';
import { REWARD, REWARDS } from '../shared/rewards';
import type { AppDb } from './types';

/**
 * 本地部署的调试账号（admin / admin）：随意解锁、清除成就和外观，加金冠币。线上 Worker 不开（Backend.debug 为假）。
 * 不加表：成就直接写 achievement_unlocks；外观记成钱包里金额为 0 的 grant 行（和商店买下的 buy 行一样算已拥有）。
 */
export const ADMIN_ID = 'u_admin';
export const ADMIN_NAME = 'admin';

const dayOf = (now: number) => new Date(now + 8 * 3600e3).toISOString().slice(0, 10);

/** 调试授予的外观（钱包里的 grant 行） */
export async function grantedItems(db: AppDb, user: string): Promise<{ id: string; at: number }[]> {
  try {
    const rows = await db.all<{ ref: string; at: number }>("SELECT ref, at FROM coin_ledger WHERE user_id = ? AND kind = 'grant'", user);
    return rows.map((r) => ({ id: r.ref.slice('grant:'.length), at: Number(r.at) })).filter((x) => REWARD[x.id]);
  } catch {
    return [];
  }
}

async function setAch(db: AppDb, user: string, id: string, on: boolean, now: number) {
  if (on) await db.run('INSERT OR IGNORE INTO achievement_unlocks (user_id, ach_id, unlocked_at) VALUES (?, ?, ?)', user, id, now);
  else await db.run('DELETE FROM achievement_unlocks WHERE user_id = ? AND ach_id = ?', user, id);
}

async function setReward(db: AppDb, user: string, id: string, on: boolean, now: number) {
  if (on) await db.run("INSERT OR IGNORE INTO coin_ledger (user_id, ref, kind, amount, day, detail, at) VALUES (?, ?, 'grant', 0, ?, NULL, ?)", user, `grant:${id}`, dayOf(now), now);
  else await db.run('DELETE FROM coin_ledger WHERE user_id = ? AND ref IN (?, ?)', user, `grant:${id}`, `buy:${id}`);
}

/** 处理 /api/debug/*；返回 null 表示路径不对 */
export async function debugOp(db: AppDb, user: string, op: string, b: Record<string, unknown>, now = Date.now()): Promise<string | null> {
  const on = b.on !== false;
  const id = typeof b.id === 'string' ? b.id : '';
  switch (op) {
    case 'ach':
      if (!ACH[id]) return '没有这个成就';
      await setAch(db, user, id, on, now);
      return '';
    case 'ach-all':
      if (!on) await db.run('DELETE FROM achievement_unlocks WHERE user_id = ?', user);
      else for (const a of Object.keys(ACH)) await setAch(db, user, a, true, now);
      return '';
    case 'reward':
      if (!REWARD[id] || REWARD[id].base) return '没有这件外观';
      await setReward(db, user, id, on, now);
      return '';
    case 'reward-all':
      if (!on) await db.run("DELETE FROM coin_ledger WHERE user_id = ? AND kind IN ('grant', 'buy')", user);
      else for (const r of REWARDS.filter((x) => !x.base)) await setReward(db, user, r.id, true, now);
      return '';
    case 'coins': {
      const n = Math.trunc(Number(b.amount));
      if (!Number.isFinite(n) || !n) return '金额不对';
      await db.run("INSERT INTO coin_ledger (user_id, ref, kind, amount, day, detail, at) VALUES (?, ?, 'debug', ?, ?, NULL, ?)", user, `dbg:${now}:${Math.random().toString(36).slice(2, 8)}`, n, dayOf(now), now);
      return '';
    }
    case 'reset':
      // 清空：成就、计数、钱包、装备全部回到新账号
      for (const t of ['achievement_unlocks', 'achievement_progress', 'coin_ledger', 'cosmetics']) await db.run(`DELETE FROM ${t} WHERE user_id = ?`, user);
      return '';
  }
  return null;
}
