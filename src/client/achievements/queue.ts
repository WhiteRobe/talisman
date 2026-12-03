// 待上报队列（只在内存里，登录正式账号时才有）：纯数据操作，不碰网络（store.ts 负责上报）。
// 合并规则与服务端一致：解锁保留最早时间；计数按 (计数器, 事件) 取较大值。重复记录、重复上报都不会多算。
import { ACH, type AchMine, type AchReport } from '../../shared/achievements';

export const blankQueue = (): AchReport => ({ unlocks: [], progress: [] });

const pkey = (p: { counter: string; event: string }) => `${p.counter}|${p.event}`;

/** 把一次检测结果并进队列。known：账号上已经解锁的（一次性成就已解锁的不再排队） */
export function enqueue(q: AchReport, r: AchReport, known?: Record<string, number>) {
  for (const u of r.unlocks) {
    if (!ACH[u.id] || ACH[u.id].counter || known?.[u.id] !== undefined) continue;
    const i = q.unlocks.findIndex((x) => x.id === u.id);
    if (i < 0) q.unlocks.push({ ...u });
    else if (u.at < q.unlocks[i].at) q.unlocks[i] = { ...u };
  }
  for (const p of r.progress) {
    const i = q.progress.findIndex((x) => pkey(x) === pkey(p));
    if (i < 0) q.progress.push({ ...p });
    else if (p.amount > q.progress[i].amount) q.progress[i] = { ...p };
  }
}

/** 一批要上报的（按服务端一次的上限分批，这里只取第一批）；空队列返回 null */
export function batchOf(q: AchReport, max: number): AchReport | null {
  const unlocks = q.unlocks.slice(0, max);
  const progress = q.progress.slice(0, Math.max(0, max - unlocks.length));
  return unlocks.length || progress.length ? { unlocks, progress } : null;
}

/** 一批上报成功：从队列里去掉（上报期间又变大的计数留着下次再传） */
export function markSent(q: AchReport, sent: AchReport) {
  const ids = new Set(sent.unlocks.map((u) => u.id));
  q.unlocks = q.unlocks.filter((u) => !ids.has(u.id));
  const got = new Map<string, number>(sent.progress.map((p) => [pkey(p), p.amount]));
  q.progress = q.progress.filter((p) => !(got.has(pkey(p)) && got.get(pkey(p))! >= p.amount));
}

/** 服务端返回的最新成就里，比上次多出来的（弹提示用）。prev 为 null（还没拉到过）时不算新解锁 */
export function freshUnlocks(prev: AchMine | null, next: AchMine): string[] {
  if (!prev) return [];
  return Object.keys(next.unlocks).filter((id) => ACH[id] && prev.unlocks[id] === undefined);
}
