import { ACH, pointsOf } from '../shared/achievements';
import { BOARD_TOP, type BoardData, type BoardId, type BoardRow } from '../shared/leaderboard';
import { cleanLook } from '../shared/rewards';
import { ADMIN_ID } from './debug';
import type { AppDb } from './types';

/**
 * 排行榜（D1 和本地 node:sqlite 共用，不加表）：
 *   胜场 / 击败 = achievement_progress 里 wins / kills 计数之和；成就点数 = 解锁的成就按稀有度折算；金冠币 = 钱包里结算和每日任务的收入之和。
 * 名次并列时按先到者在前（同分同名次）。本地调试账号不上榜。
 */
async function scores(db: AppDb, board: BoardId): Promise<Map<string, number>> {
  const m = new Map<string, number>();
  if (board === 'wins' || board === 'kills') {
    const rows = await db.all<{ user_id: string; n: number }>('SELECT user_id, SUM(amount) AS n FROM achievement_progress WHERE counter = ? GROUP BY user_id', board);
    for (const r of rows) m.set(r.user_id, Number(r.n));
  } else if (board === 'points') {
    const rows = await db.all<{ user_id: string; ach_id: string }>('SELECT user_id, ach_id FROM achievement_unlocks');
    const by = new Map<string, string[]>();
    for (const r of rows) if (ACH[r.ach_id]) by.set(r.user_id, [...(by.get(r.user_id) ?? []), r.ach_id]);
    for (const [u, ids] of by) m.set(u, pointsOf(ids));
  } else {
    try {
      const rows = await db.all<{ user_id: string; n: number }>("SELECT user_id, SUM(amount) AS n FROM coin_ledger WHERE kind IN ('earn', 'daily') GROUP BY user_id");
      for (const r of rows) m.set(r.user_id, Number(r.n));
    } catch { /* 钱包表还没建 */ }
  }
  m.delete(ADMIN_ID);
  for (const [u, n] of m) if (!(n > 0) || u.startsWith('g_')) m.delete(u);
  return m;
}

export async function leaderboard(db: AppDb, board: BoardId, me: string | null): Promise<BoardData> {
  const m = await scores(db, board);
  const sorted = [...m.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const rankOf: number[] = [];
  sorted.forEach(([, n], i) => (rankOf[i] = i > 0 && sorted[i - 1][1] === n ? rankOf[i - 1] : i + 1));
  const top = sorted.slice(0, BOARD_TOP);
  const myIdx = me ? sorted.findIndex(([u]) => u === me) : -1;
  const ids = [...new Set([...top.map(([u]) => u), ...(myIdx >= 0 ? [me!] : [])])];
  const names = new Map<string, string>();
  const looks = new Map<string, BoardRow['look']>();
  if (ids.length) {
    const qs = ids.map(() => '?').join(',');
    for (const r of await db.all<{ id: string; username: string }>(`SELECT id, username FROM users WHERE id IN (${qs})`, ...ids)) names.set(r.id, r.username);
    try {
      for (const r of await db.all<{ user_id: string; equip: string }>(`SELECT user_id, equip FROM cosmetics WHERE user_id IN (${qs})`, ...ids)) looks.set(r.user_id, cleanLook(JSON.parse(r.equip)));
    } catch { /* 外观表还没建 */ }
  }
  const row = (u: string, n: number, rank: number): BoardRow => ({ rank, name: names.get(u) ?? '无名冒险者', n, ...(looks.get(u) ? { look: looks.get(u) } : {}), ...(u === me ? { me: true } : {}) });
  return {
    board,
    top: top.map(([u, n], i) => row(u, n, rankOf[i])),
    mine: myIdx >= 0 ? row(me!, sorted[myIdx][1], rankOf[myIdx]) : null,
    total: sorted.length,
  };
}
