import type { BoardData, BoardId } from '../shared/leaderboard';
import type { GameSetup } from '../engine/types';
import type { HistoryEntry } from '../engine/game';
import type { Me, RoomConfig } from '../shared/protocol';
import type { AchMine, AchReport } from '../shared/achievements';
import type { CosmeticsMine, Equip } from '../shared/rewards';
import type { CoinSettle, LedgerRow, ShopState } from '../shared/coins';
import { localAccount } from './local-account';

/** 静态托管版（npm run build:share）只有前端、没有服务器：账号相关的接口由浏览器里的本地账号处理（local-account.ts），其余直接报错 */
export const NO_SERVER = !!import.meta.env.VITE_NO_SERVER;
const NO_SERVER_MSG = '这个版本没有连服务器，在线对局和排行榜要到正式版里看';

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (NO_SERVER) {
    const r = localAccount().handle(method, path, body);
    if (r === undefined) throw new Error(NO_SERVER_MSG);
    return r as Promise<T>;
  }
  const res = await fetch(path, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  const text = await res.text();
  let data: { error?: string } | null = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* 非 JSON */
  }
  if (res.status === 429 && !data?.error) throw new Error('服务器今天的免费请求额度用完了（Cloudflare 免费版），北京时间 8 点后恢复。单机模式不受影响');
  if (!res.ok) throw new Error(data?.error || `请求失败（${res.status}）`);
  return data as T;
}

export interface MatchRow {
  id: number;
  room_id: string;
  players: string;
  winner_user: string | null;
  winner_name: string | null;
  winner_character: string | null;
  reason: string;
  rounds: number;
  finished_at: number;
}

/** players JSON 里的一项（won：共享胜利时的共同胜者，旧记录没有） */
interface MatchPlayer { userId: string | null; name: string; won?: boolean }
const matchPlayers = (m: Pick<MatchRow, 'players'>): MatchPlayer[] => {
  try {
    const v = JSON.parse(m.players) as unknown;
    return Array.isArray(v) ? (v as MatchPlayer[]) : [];
  } catch {
    return [];
  }
};
/** 这局 userId 赢了没有：共享胜利的共同胜者记在 players 的 won 上（winner_user 列只放得下一个），旧记录按 winner_user */
export function matchWon(m: Pick<MatchRow, 'players' | 'winner_user'>, userId: string | null): boolean {
  if (!userId) return false;
  const ps = matchPlayers(m);
  if (ps.some((p) => p.won)) return ps.some((p) => p.won && p.userId === userId);
  return m.winner_user === userId;
}
/** 胜者的名字（共享胜利时用顿号连起来）；无人获胜为 null */
export function matchWinnerNames(m: Pick<MatchRow, 'players' | 'winner_name'>): string | null {
  const ps = matchPlayers(m).filter((p) => p.won);
  return ps.length ? ps.map((p) => p.name).join('、') : m.winner_name;
}

/** /api/matches/stats 的一行：比 MatchRow 多出选项和统计（旧对局的统计列为空） */
export interface MatchStatRow extends MatchRow {
  options: string;
  ending: string | null;
  started_at: number | null;
  seats: string | null;
}

export const api = {
  me: () => call<Me>('GET', '/api/me'),
  login: (username: string, password: string) => call<Me>('POST', '/api/login', { username, password }),
  register: (username: string, password: string) => call<Me>('POST', '/api/register', { username, password }),
  guest: () => call<Me>('POST', '/api/guest', {}),
  /** 本地部署的调试账号：ach / ach-all / reward / reward-all / coins / reset */
  debug: (op: string, body: Record<string, unknown> = {}) => call<{ ok: true }>('POST', `/api/debug/${op}`, body),
  logout: () => call<unknown>('POST', '/api/logout', {}),
  createRoom: (name: string, config: RoomConfig, isPrivate: boolean) => call<{ id: string; code: string }>('POST', '/api/rooms', { name, config, private: isPrivate }),
  joinByCode: (code: string) => call<{ id: string }>('POST', '/api/rooms/join', { code }),
  matches: () => call<MatchRow[]>('GET', '/api/matches'),
  matchStats: () => call<MatchStatRow[]>('GET', '/api/matches/stats'),
  achievements: () => call<AchMine>('GET', '/api/achievements'),
  reportAchievements: (r: AchReport) => call<AchMine>('POST', '/api/achievements', r),
  achievementRates: () => call<{ players: number; counts: Record<string, number> }>('GET', '/api/achievements/rates'),
  cosmetics: () => call<CosmeticsMine>('GET', '/api/cosmetics'),
  saveCosmetics: (e: Partial<Equip>) => call<CosmeticsMine>('PUT', '/api/cosmetics', e),
  shop: () => call<ShopState>('GET', '/api/shop'),
  leaderboard: (board: BoardId) => call<BoardData>('GET', `/api/leaderboard?board=${board}`),
  ledger: () => call<LedgerRow[]>('GET', '/api/shop/ledger'),
  buy: (id: string, price: number) => call<{ ok: true; state: ShopState; item: string; price: number }>('POST', '/api/shop/buy', { id, price }),
  settleOffline: (setup: GameSetup, history: HistoryEntry[]) => call<CoinSettle>('POST', '/api/shop/settle', { setup, history }),
  settleOnline: (roomId: string) => call<CoinSettle>('GET', `/api/shop/settle?room=${encodeURIComponent(roomId)}`),
  replay: (roomId: string) => call<{ setup: GameSetup; history: HistoryEntry[] }>('GET', `/api/replay/${roomId}`),
};
