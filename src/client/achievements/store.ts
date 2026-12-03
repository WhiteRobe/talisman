// 成就的账号同步与弹出提示。成就只在登录正式账号后才有，由服务端记录：
//   没登录 / 游客：不检测、不弹提示、不写本地；
//   正式账号：打开页面时拉一次账号上的成就（GET），局内检测结果排进内存队列、攒一小会儿上报（POST），
//   服务端返回的最新成就和上次比，多出来的才弹提示（解锁状态以服务端为准，不会重复弹）。
import { computed, effect, signal } from '@preact/signals';
import { REPORT_MAX, type AchMine, type AchReport } from '../../shared/achievements';
import { api } from '../api';
import { fxLevel } from '../fxlevel';
import { me } from '../store';
import { batchOf, blankQueue, enqueue, freshUnlocks, markSent } from './queue';
import { achTracker, type AchTracker } from './tracker';

/** 旧版本把游客 / 未登录的成就存在这里，现在作废：启动时直接清掉，不迁移 */
const OLD_KEY = 'tl.ach.v1';

/** 账号上的成就（服务端为准）；没登录、游客或还没拉到时为 null */
export const achMine = signal<AchMine | null>(null);
/** 等着弹出的新成就（一次弹一个） */
export const achPopups = signal<{ id: string; key: number }[]>([]);
/** 同步状态：idle 没登录或还没同步；ok 已同步；error 上次失败 */
export const achSync = signal<{ state: 'idle' | 'busy' | 'ok' | 'error'; msg?: string }>({ state: 'idle' });

/** 已登录正式账号（成就和奖励只在这时开启） */
export const achAccount = computed(() => (me.value && !me.value.guest ? me.value : null));

let popSeq = 0;
/** 待上报的检测结果（只在内存里，属于 queueUser 这个账号） */
let queue: AchReport = blankQueue();
let queueUser: string | null = null;
/** achMine 是哪个账号的 */
let mineUser: string | null = null;

/** 记下一次检测结果：没登录正式账号时什么都不做；否则排队，稍后上报 */
export function recordAch(r: AchReport) {
  const u = achAccount.value;
  if (!u) return;
  if (queueUser !== u.id) {
    queue = blankQueue();
    queueUser = u.id;
  }
  enqueue(queue, r, mineUser === u.id ? achMine.value?.unlocks : undefined);
  if (queue.unlocks.length || queue.progress.length) scheduleSync();
}

let syncTimer: ReturnType<typeof setTimeout> | undefined;
let syncing = false;
let again = false;

/** 攒一小会儿再传，免得每场战斗都发一次请求 */
function scheduleSync(ms = 1500) {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => void syncAch(), ms);
}

function setMine(user: string, mine: AchMine, pop: boolean) {
  const fresh = pop && mineUser === user ? freshUnlocks(achMine.value, mine) : [];
  mineUser = user;
  achMine.value = mine;
  // 设置里关掉“关键事件缎带”就不弹
  if (fresh.length && fxLevel('herald') > 0) achPopups.value = [...achPopups.value, ...fresh.map((id) => ({ id, key: ++popSeq }))].slice(-6);
}

/** 拉一次账号上的成就（还没拉过时先拉），再把队列传上去。没登录正式账号时什么都不做 */
export async function syncAch(): Promise<void> {
  const u = achAccount.value;
  if (!u) return;
  if (syncing) {
    again = true;
    return;
  }
  syncing = true;
  achSync.value = { state: 'busy' };
  try {
    // 先知道账号上已经有哪些：上报后的差值才是真正的新解锁
    if (mineUser !== u.id || !achMine.value) setMine(u.id, await api.achievements(), false);
    if (queueUser === u.id) {
      for (let i = 0; i < 20; i++) {
        const batch = batchOf(queue, REPORT_MAX);
        if (!batch) break;
        const mine = await api.reportAchievements(batch);
        if (achAccount.value?.id !== u.id) return;
        markSent(queue, batch);
        setMine(u.id, mine, true);
      }
    }
    achSync.value = { state: 'ok' };
  } catch (e) {
    achSync.value = { state: 'error', msg: (e as Error).message };
  } finally {
    syncing = false;
    if (again) {
      again = false;
      scheduleSync(300);
    }
  }
}

/** 给会话用的检测钩子：只有登录正式账号时才检测（没登录不检测、不记） */
export const sessionTracker = (gameKey: string): AchTracker => achTracker(gameKey, recordAch, () => !!achAccount.value);

/** 启动时清掉旧的本地记录、问一次登录状态；之后登录 / 换账号时重新拉取，退出登录时清空 */
export function initAch() {
  try {
    localStorage.removeItem(OLD_KEY);
  } catch {
    /* 存储不可用就算了 */
  }
  if (me.value === undefined) api.me().then((u) => (me.value = u)).catch(() => (me.value = null));
  let last: string | null = null;
  effect(() => {
    const id = achAccount.value?.id ?? null;
    if (id === last) return;
    last = id;
    queue = blankQueue();
    queueUser = id;
    achMine.value = null;
    mineUser = null;
    achSync.value = { state: 'idle' };
    if (id) void syncAch();
  });
}
