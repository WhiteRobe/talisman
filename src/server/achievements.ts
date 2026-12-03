import { ACH, progressUnlocks, type AchMine, type AchReport, type CounterKey } from '../shared/achievements';
import type { AppDb } from './types';

/**
 * 成就存储（D1 和本地 node:sqlite 共用同一套表，见 migrations/0002_achievements.sql）。
 * 幂等：解锁按 (用户, 成就) 去重、保留最早时间；计数按 (用户, 计数器, 事件) 去重、取较大值。
 */

/** 某个用户的全部计数器总数 */
async function totalsOf(db: AppDb, user: string): Promise<Partial<Record<CounterKey, number>>> {
  const rows = await db.all<{ counter: CounterKey; n: number }>('SELECT counter, SUM(amount) AS n FROM achievement_progress WHERE user_id = ? GROUP BY counter', user);
  return Object.fromEntries(rows.map((r) => [r.counter, Number(r.n)]));
}

export async function myAchievements(db: AppDb, user: string): Promise<AchMine> {
  const rows = await db.all<{ ach_id: string; unlocked_at: number }>('SELECT ach_id, unlocked_at FROM achievement_unlocks WHERE user_id = ?', user);
  return {
    unlocks: Object.fromEntries(rows.filter((r) => ACH[r.ach_id]).map((r) => [r.ach_id, Number(r.unlocked_at)])),
    totals: await totalsOf(db, user),
  };
}

/** 写入一次上报（已校验过），然后按进度补上累计类成就；返回最新的个人成就 */
export async function applyReport(db: AppDb, user: string, r: AchReport, now = Date.now()): Promise<AchMine> {
  for (const u of r.unlocks) {
    await db.run(
      'INSERT INTO achievement_unlocks (user_id, ach_id, unlocked_at) VALUES (?, ?, ?) ON CONFLICT(user_id, ach_id) DO UPDATE SET unlocked_at = MIN(unlocked_at, excluded.unlocked_at)',
      user, u.id, u.at,
    );
  }
  for (const p of r.progress) {
    await db.run(
      'INSERT INTO achievement_progress (user_id, counter, event, amount, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, counter, event) DO UPDATE SET amount = MAX(amount, excluded.amount), updated_at = excluded.updated_at',
      user, p.counter, p.event, p.amount, now,
    );
  }
  // 累计类：进度够了就记下解锁（已解锁的不动）
  const totals = await totalsOf(db, user);
  for (const id of progressUnlocks(totals)) {
    await db.run('INSERT OR IGNORE INTO achievement_unlocks (user_id, ach_id, unlocked_at) VALUES (?, ?, ?)', user, id, now);
  }
  return myAchievements(db, user);
}

/** 全站解锁率：有过成就记录的玩家数，以及每个成就的解锁人数 */
export async function achievementRates(db: AppDb): Promise<{ players: number; counts: Record<string, number> }> {
  const p = await db.first<{ n: number }>('SELECT COUNT(*) AS n FROM (SELECT user_id FROM achievement_unlocks UNION SELECT user_id FROM achievement_progress)');
  const rows = await db.all<{ ach_id: string; n: number }>('SELECT ach_id, COUNT(*) AS n FROM achievement_unlocks GROUP BY ach_id');
  return { players: Number(p?.n ?? 0), counts: Object.fromEntries(rows.filter((r) => ACH[r.ach_id]).map((r) => [r.ach_id, Number(r.n)])) };
}
