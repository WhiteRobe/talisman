// 本机的成就记录与待上传队列：纯数据操作，不碰 localStorage / 网络（store.ts 负责读写和同步）。
// 合并规则与服务端一致：解锁保留最早时间；计数按 (计数器, 事件) 取较大值。重复记录、重复上传都不会多算。
import { ACH, COUNTERS, progressUnlocks, type AchMine, type AchProgress, type AchReport, type CounterKey } from '../../shared/achievements';

export interface AchLocal {
  v: 1;
  /** 本机看到的解锁（含从账号拉下来的）：成就 id → 解锁时间 */
  unlocks: Record<string, number>;
  /** 本机记下的计数：计数器 → 事件 → 数值 */
  progress: Partial<Record<CounterKey, Record<string, number>>>;
  /** 最近一次从账号拉到的计数总数（登录过才有） */
  remote?: { user: string; totals: Partial<Record<CounterKey, number>>; at: number };
  /** 还没传上去的 */
  pending: AchReport;
}

export const blankLocal = (): AchLocal => ({ v: 1, unlocks: {}, progress: {}, pending: { unlocks: [], progress: [] } });

/** 读出来的东西不可信：缺什么补什么 */
export function normalizeLocal(raw: unknown): AchLocal {
  const d = blankLocal();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Partial<AchLocal>;
  if (r.unlocks && typeof r.unlocks === 'object') for (const [k, v] of Object.entries(r.unlocks)) if (ACH[k] && typeof v === 'number') d.unlocks[k] = v;
  if (r.progress && typeof r.progress === 'object') {
    for (const [c, evs] of Object.entries(r.progress)) {
      if (!(c in COUNTERS) || !evs || typeof evs !== 'object') continue;
      d.progress[c as CounterKey] = Object.fromEntries(Object.entries(evs).filter(([, n]) => typeof n === 'number'));
    }
  }
  if (r.remote && typeof r.remote.user === 'string') d.remote = { user: r.remote.user, totals: { ...r.remote.totals }, at: Number(r.remote.at) || 0 };
  if (r.pending) {
    d.pending.unlocks = Array.isArray(r.pending.unlocks) ? r.pending.unlocks.filter((x) => x && ACH[x.id]) : [];
    d.pending.progress = Array.isArray(r.pending.progress) ? r.pending.progress.filter((x) => x && x.counter in COUNTERS) : [];
  }
  return d;
}

/** 本机计数总数 */
export function localTotals(d: AchLocal): Partial<Record<CounterKey, number>> {
  const out: Partial<Record<CounterKey, number>> = {};
  for (const [c, evs] of Object.entries(d.progress)) out[c as CounterKey] = Object.values(evs ?? {}).reduce((a, n) => a + n, 0);
  return out;
}

/** 展示用的总数：本机和账号取较大的（登录后补传完两边就一致了） */
export function displayTotals(d: AchLocal): Partial<Record<CounterKey, number>> {
  const out = localTotals(d);
  for (const [c, n] of Object.entries(d.remote?.totals ?? {})) out[c as CounterKey] = Math.max(out[c as CounterKey] ?? 0, n ?? 0);
  return out;
}

const pkey = (p: { counter: string; event: string }) => `${p.counter}|${p.event}`;

/**
 * 记下一次检测结果（幂等）。返回这次新解锁的成就 id（弹提示用）。
 * 一次性成就进待上传队列；计数变大了也进队列（同一事件只留一条最大的）。
 */
export function recordLocal(d: AchLocal, r: AchReport): string[] {
  const fresh: string[] = [];
  for (const u of r.unlocks) {
    if (!ACH[u.id]) continue;
    if (d.unlocks[u.id] === undefined) {
      d.unlocks[u.id] = u.at;
      fresh.push(u.id);
      if (!ACH[u.id].counter) d.pending.unlocks.push(u);
    } else if (u.at < d.unlocks[u.id]) d.unlocks[u.id] = u.at;
  }
  for (const p of r.progress) {
    const evs = (d.progress[p.counter] ??= {});
    if ((evs[p.event] ?? 0) >= p.amount) continue;
    evs[p.event] = p.amount;
    const i = d.pending.progress.findIndex((x) => pkey(x) === pkey(p));
    if (i >= 0) d.pending.progress[i] = { ...p, amount: Math.max(p.amount, d.pending.progress[i].amount) };
    else d.pending.progress.push({ ...p });
  }
  // 累计类：进度够了就算解锁
  const now = r.unlocks[0]?.at ?? Date.now();
  for (const id of progressUnlocks(displayTotals(d))) {
    if (d.unlocks[id] !== undefined) continue;
    d.unlocks[id] = now;
    fresh.push(id);
  }
  return fresh;
}

/** 待上传的内容（按服务端一次的上限分批，这里只取第一批） */
export function pendingBatch(d: AchLocal, max: number): AchReport | null {
  const unlocks = d.pending.unlocks.slice(0, max);
  const progress = d.pending.progress.slice(0, Math.max(0, max - unlocks.length));
  return unlocks.length || progress.length ? { unlocks, progress } : null;
}

/** 一批上传成功：从队列里去掉（上传期间又变大的计数留着下次再传） */
export function markSent(d: AchLocal, sent: AchReport) {
  const ids = new Set(sent.unlocks.map((u) => u.id));
  d.pending.unlocks = d.pending.unlocks.filter((u) => !ids.has(u.id));
  const got = new Map<string, number>(sent.progress.map((p: AchProgress) => [pkey(p), p.amount]));
  d.pending.progress = d.pending.progress.filter((p) => !(got.has(pkey(p)) && got.get(pkey(p))! >= p.amount));
}

/** 合并账号上的成就（换设备、补传之后）：账号上有、本机没有的直接记上，不弹提示 */
export function mergeRemote(d: AchLocal, user: string, mine: AchMine, now = Date.now()) {
  for (const [id, at] of Object.entries(mine.unlocks)) {
    if (!ACH[id]) continue;
    if (d.unlocks[id] === undefined || at < d.unlocks[id]) d.unlocks[id] = at;
  }
  d.remote = { user, totals: { ...mine.totals }, at: now };
}
