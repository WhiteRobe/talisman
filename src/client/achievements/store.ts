// 成就的本机存储、弹出提示队列和账号同步。
// 没登录 / 游客：记在 localStorage（tl.ach.v1），待上传的排着队；登录正式账号后自动补传（服务端幂等合并）。
import { effect, signal } from '@preact/signals';
import { REPORT_MAX, type AchReport } from '../../shared/achievements';
import { api } from '../api';
import { fxLevel } from '../fxlevel';
import { me } from '../store';
import { blankLocal, markSent, mergeRemote, normalizeLocal, pendingBatch, recordLocal, type AchLocal } from './local';
import { achTracker, type AchTracker } from './tracker';

const KEY = 'tl.ach.v1';

function load(): AchLocal {
  try {
    return normalizeLocal(JSON.parse(localStorage.getItem(KEY) || 'null'));
  } catch {
    return blankLocal();
  }
}

/** 本机成就数据（每次改动换一个新对象，页面跟着刷新） */
export const achData = signal<AchLocal>(load());
/** 等着弹出的新成就（一次弹一个） */
export const achPopups = signal<{ id: string; key: number }[]>([]);
/** 同步状态：idle 没登录或还没同步；ok 已同步；error 上次失败 */
export const achSync = signal<{ state: 'idle' | 'busy' | 'ok' | 'error'; msg?: string }>({ state: 'idle' });

let popSeq = 0;

function save(d: AchLocal) {
  achData.value = { ...d };
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* 存不下就算了，下次再记 */
  }
}

/** 已登录正式账号 */
const account = () => (me.value && !me.value.guest ? me.value : null);

/** 记下一次检测结果：新解锁的弹提示（设置里关掉“关键事件缎带”就不弹），然后尝试上传 */
export function recordAch(r: AchReport) {
  const d = structuredClone(achData.value);
  const fresh = recordLocal(d, r);
  save(d);
  if (fresh.length && fxLevel('herald') > 0) achPopups.value = [...achPopups.value, ...fresh.map((id) => ({ id, key: ++popSeq }))].slice(-6);
  scheduleSync();
}

let syncTimer: ReturnType<typeof setTimeout> | undefined;
let syncing = false;

/** 攒一小会儿再传，免得每场战斗都发一次请求 */
function scheduleSync(ms = 1500) {
  if (!account()) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => void syncAch(), ms);
}

/** 补传本机队列，再拉一次账号上的成就。没登录正式账号时什么都不做 */
export async function syncAch(): Promise<void> {
  const u = account();
  if (!u || syncing) return;
  syncing = true;
  achSync.value = { state: 'busy' };
  try {
    for (let i = 0; i < 20; i++) {
      const batch = pendingBatch(achData.value, REPORT_MAX);
      if (!batch) break;
      const mine = await api.reportAchievements(batch);
      const d = structuredClone(achData.value);
      markSent(d, batch);
      mergeRemote(d, u.id, mine);
      save(d);
    }
    const mine = await api.achievements();
    const d = structuredClone(achData.value);
    mergeRemote(d, u.id, mine);
    save(d);
    achSync.value = { state: 'ok' };
  } catch (e) {
    achSync.value = { state: 'error', msg: (e as Error).message };
  } finally {
    syncing = false;
  }
}

/** 给会话用的检测钩子：结果交给本机存储 */
export const sessionTracker = (gameKey: string): AchTracker => achTracker(gameKey, recordAch);

/** 启动时问一次登录状态；之后登录 / 换账号时自动补传 */
export function initAch() {
  if (me.value === undefined) api.me().then((u) => (me.value = u)).catch(() => (me.value = null));
  let last: string | null = null;
  effect(() => {
    const u = account();
    const id = u?.id ?? null;
    if (id && id !== last) void syncAch();
    if (!id) achSync.value = { state: 'idle' };
    last = id;
  });
}
