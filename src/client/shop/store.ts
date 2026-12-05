// 商店的客户端状态：余额、价目表、今日精选、已买下的（服务端为准）。只有登录正式账号时才拉；买东西走 POST，成功后刷新宝库（已解锁的奖励）。
import { DAILY, dailyText } from '../../shared/daily';
import { signal } from '@preact/signals';
import type { CoinSettle, LedgerRow, ShopState } from '../../shared/coins';
import { REWARD } from '../../shared/rewards';
import { api } from '../api';
import { achAccount } from '../achievements/store';
import { cosMine } from '../cosmetics/store';
import { toast } from '../store';

/** 当前账号的商店状态；没登录 / 游客 / 还没拉到时为 null */
export const shopState = signal<ShopState | null>(null);
let shopUser: string | null = null;

export async function loadShop(): Promise<void> {
  const u = achAccount.value;
  if (!u) {
    shopState.value = null;
    return;
  }
  try {
    const s = await api.shop();
    if (achAccount.value?.id === u.id) {
      shopState.value = s;
      shopUser = u.id;
    }
  } catch (e) {
    toast(`商店没打开：${(e as Error).message}`);
  }
}

/** 余额（结局页结算之后顺手更新，商店里马上看得到） */
export function noteSettle(r: CoinSettle) {
  const s = shopState.value;
  if (s && shopUser === achAccount.value?.id) shopState.value = { ...s, balance: r.balance, today: r.today };
}

/** 买一件：服务端定价、扣款；成功后刷新已解锁的奖励（宝库里马上能装备）。返回是否成功 */
export async function buy(id: string): Promise<boolean> {
  const s = shopState.value;
  const price = s?.prices[id];
  if (!s || price === undefined) return false;
  try {
    const r = await api.buy(id, price);
    shopState.value = r.state;
    // 买下的算已解锁：重新拉一次外观（不走 loadCosmetics 的合并，免得拿到买之前发出的那次结果）
    try {
      cosMine.value = await api.cosmetics();
    } catch { /* 下次打开宝库再拉 */ }
    return true;
  } catch (e) {
    const msg = (e as Error).message;
    toast(`没买成：${msg}`);
    // 价格变了 / 余额不对：重新拉一次
    void loadShop();
    return false;
  }
}

export async function loadLedger(): Promise<LedgerRow[]> {
  return api.ledger();
}

/** 交易记录一行的文字 */
export function ledgerText(r: LedgerRow): string {
  if (r.kind === 'buy') return `买下【${REWARD[r.item ?? '']?.name ?? r.item}】`;
  if (r.kind === 'daily') return `每日任务【${DAILY[r.ref.split(':')[2]] ? dailyText(DAILY[r.ref.split(':')[2]]) : '已完成'}】`;
  return r.ref.startsWith('r:') ? '在线对局结算' : '单机对局结算';
}
