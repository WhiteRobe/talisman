// 战绩统计摘要：一局结束时从 GameState（含 tally）里抽出每个座位的统计。
// 客户端（单机存档 summary、旧存档重放补算）和服务端（在线对局写 match_stats）共用同一份格式。
// 所有字段都可能缺（旧存档、旧在线记录），读的时候一律按缺省处理。
import type { GameState } from '../engine/types';
export { winnersOf } from '../engine/types';

/** 一个座位这局的统计 */
export interface SeatDigest {
  /** 结束时的角色（阵亡没换上新角色时取最后用过的） */
  char: string | null;
  /** 这局用过的全部角色 */
  used: string[];
  /** 结束时还活着（有角色、没出局） */
  alive: boolean;
  kills: number;
  deaths: number;
  talismans: number;
  fights: number;
  wins: number;
  losses: number;
  pvpWins: number;
  /** 攻击点数之和（旧引擎没有） */
  atk?: number;
  /** 以弱胜强的场数（旧引擎没有） */
  upsets?: number;
  /** 攻击点数最高的一战 */
  best?: { total: number; vs: string; them: number; result: 'win' | 'lose' | 'tie' };
  /** 以弱胜强差距最大的一战 */
  upset?: { gap: number; vs: string; me: number; them: number };
  /** 每次阵亡的死因 */
  causes?: string[];
}

/** 一局的统计摘要 */
export interface GameDigest {
  /** 摘要格式版本：加字段时加一，客户端缓存据此作废重算 */
  v: number;
  /** 结局 id（'command' 为标准谕令术） */
  ending: string;
  /** 开着龙扩展覆盖板时，ending 一律是 dragon_overlay（龙王）；这里记原本抽到 / 指定的结局（v2 起，旧摘要没有） */
  baseEnding?: string;
  rounds: number;
  winner: number | null;
  /**
   * 共享胜利时的全部胜者（只有一名胜者时没有）。读的时候用 winnersOf。
   * 没有为它升摘要版本：旧摘要缺这个字段时按 winner 算就是对的（升版本会让旧存档全部重放，旧引擎的存档回放不完整）
   */
  winners?: number[];
  seats: SeatDigest[];
}

/** 2：加了 baseEnding（龙王覆盖时原本的结局） */
export const DIGEST_VERSION = 2;

const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);

/** 龙王覆盖时原本的结局（引擎在龙扩展开局时记在 ext.baseEnding）；没有覆盖时为 null */
export function baseEndingOf(s: Pick<GameState, 'ending' | 'ext'>): string | null {
  const b = s.ext?.baseEnding;
  return s.ending === 'dragon_overlay' && typeof b === 'string' && /^[a-z_]{1,40}$/.test(b) && !['dragon_overlay', 'random', 'hidden'].includes(b) ? b : null;
}

/** 从局面抽摘要（不改动局面） */
export function digestGame(s: GameState): GameDigest {
  return {
    v: DIGEST_VERSION,
    ending: s.ending || 'command',
    ...(baseEndingOf(s) ? { baseEnding: baseEndingOf(s)! } : {}),
    rounds: s.round,
    winner: s.winner ?? null,
    ...(s.winners && s.winners.length > 1 ? { winners: [...s.winners] } : {}),
    seats: s.players.map((p) => {
      const t = s.tally?.[p.seat];
      const d: SeatDigest = {
        char: p.char ?? p.used.at(-1) ?? null,
        used: [...new Set([...p.used, ...(p.char ? [p.char] : [])])],
        alive: !!p.char && !p.out,
        kills: num(t?.kills), deaths: num(t?.deaths), talismans: num(t?.talismans),
        fights: num(t?.fights), wins: num(t?.wins), losses: num(t?.losses), pvpWins: num(t?.pvpWins),
      };
      if (t?.atk !== undefined) d.atk = t.atk;
      if (t?.upsets !== undefined) d.upsets = t.upsets;
      if (t?.best) d.best = { total: t.best.total, vs: t.best.vs, them: t.best.them, result: t.best.result };
      if (t?.upset) d.upset = { gap: t.upset.gap, vs: t.upset.vs, me: t.upset.me, them: t.upset.them };
      if (t?.causes?.length) d.causes = [...t.causes];
      return d;
    }),
  };
}

/** 读出来的座位摘要不可信（旧记录、手改存档）：缺什么补什么，类型不对的丢掉 */
export function normalizeSeat(raw: unknown): SeatDigest | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const d: SeatDigest = {
    char: typeof r.char === 'string' ? r.char : null,
    used: Array.isArray(r.used) ? r.used.filter((x): x is string => typeof x === 'string') : [],
    alive: r.alive === true,
    kills: num(r.kills), deaths: num(r.deaths), talismans: num(r.talismans),
    fights: num(r.fights), wins: num(r.wins), losses: num(r.losses), pvpWins: num(r.pvpWins),
  };
  if (typeof r.atk === 'number') d.atk = r.atk;
  if (typeof r.upsets === 'number') d.upsets = r.upsets;
  const b = r.best as SeatDigest['best'];
  if (b && typeof b.total === 'number') d.best = { total: b.total, vs: String(b.vs ?? ''), them: num(b.them), result: b.result === 'win' || b.result === 'lose' ? b.result : 'tie' };
  const u = r.upset as SeatDigest['upset'];
  if (u && typeof u.gap === 'number') d.upset = { gap: u.gap, vs: String(u.vs ?? ''), me: num(u.me), them: num(u.them) };
  if (Array.isArray(r.causes)) d.causes = r.causes.filter((x): x is string => typeof x === 'string').slice(0, 50);
  return d;
}
