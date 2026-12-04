// 本地部署的调试模式（admin / admin 登录后才有）：随意解锁、清除成就和外观，加金冠币。开关记在本机
import { computed, signal } from '@preact/signals';
import { api } from './api';
import { syncAch } from './achievements/store';
import { loadCosmetics } from './cosmetics/store';
import { loadShop } from './shop/store';
import { me, toast } from './store';

const KEY = 'tl.debug';
/** 当前账号是本地调试账号 */
export const isAdmin = computed(() => !!me.value?.admin);
const on = signal(localStorage.getItem(KEY) === '1');
/** 调试模式开着（只对调试账号生效） */
export const debugMode = computed(() => isAdmin.value && on.value);
export function setDebugMode(v: boolean) {
  on.value = v;
  localStorage.setItem(KEY, v ? '1' : '0');
}

/** 调一次调试接口，然后重新拉成就、外观、商店 */
export async function debugDo(op: string, body: Record<string, unknown> = {}): Promise<void> {
  try {
    await api.debug(op, body);
  } catch (e) {
    toast(`调试失败：${(e as Error).message}`);
    return;
  }
  await Promise.all([syncAch(), loadCosmetics(), loadShop()]);
}
