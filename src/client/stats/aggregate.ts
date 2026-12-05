// 战绩统计的聚合：把单机存档和在线战绩整理成统一的“一局”，再按筛选条件汇总。
// 纯函数，不碰 localStorage / 网络（存档摘要的补算和缓存见 cache.ts）。只统计真人玩家（“我”）这一个座位。
import type { MatchStatRow } from '../api';
import type { OfflineSave } from '../game/session';
import { normalizeSeat, winnersOf, type GameDigest, type SeatDigest } from '../../shared/stats';

/** 统一格式的一局 */
export interface StatGame {
  /** o:存档 id / r:房间 id */
  key: string;
  src: 'offline' | 'online';
  /** 复盘路由 */
  replay: string;
  /** 结束时间 */
  at: number;
  /** 时长（毫秒）；不知道时为 null（旧在线记录） */
  ms: number | null;
  rounds: number;
  /** 座位数 */
  players: number;
  packs: string[];
  /** 结局 id；不知道时为 null（旧在线记录） */
  ending: string | null;
  /** 开着龙扩展覆盖板时 ending 是 dragon_overlay，这里是原本抽到 / 指定的结局；没有覆盖或旧记录为 null */
  baseEnding: string | null;
  won: boolean;
  winnerName: string | null;
  /** 我结束时的角色（阵亡没换上新角色时取最后用过的） */
  char: string | null;
  /** 我这局的统计；没有时为 null（旧在线记录） */
  me: SeatDigest | null;
  /** 同局的其他真人（在线对局；AI 不算） */
  rivals: { id: string; name: string; won: boolean }[];
  /** 列表上显示的同局名单 */
  names: string[];
}

/** 一局里“我”是哪个座位：单机取第一个真人座位，在线取自己的账号 */
export const offlineSeat = (s: OfflineSave) => s.seats.findIndex((x) => !x.ai);

/** 单机存档 → 一局；digest 是存档自带或补算出来的摘要（还没算出来时给 null） */
export function fromSave(s: OfflineSave, digest: GameDigest | null): StatGame | null {
  const seat = offlineSeat(s);
  // 导入的存档是别人的对局，不算进自己的战绩（和成就一致）
  if (seat < 0 || !s.summary.over || s.imported) return null;
  const me = digest?.seats[seat] ?? null;
  // 共享胜利：摘要里的 winners、存档摘要里的 winners（名字）都算
  const winnerSeats = digest ? winnersOf(digest) : (s.summary.winners ?? (s.summary.winner ? [s.summary.winner] : [])).map((n) => s.seats.findIndex((x) => x.name === n));
  // 时长：新存档记了实际游玩时间；旧存档按开始到最后一次保存估算，最多算 3 小时（中途搁置过的存档不至于离谱）
  const ms = s.summary.playMs ?? Math.min(Math.max(0, s.updatedAt - s.createdAt), 3 * 3600_000);
  return {
    key: `o:${s.id}`,
    src: 'offline',
    replay: `/replay/local:${s.id}`,
    at: s.updatedAt,
    ms,
    rounds: digest?.rounds ?? s.summary.round,
    players: s.seats.length,
    packs: s.options.packs ?? ['base'],
    ending: digest?.ending ?? (s.options.ending && s.options.ending !== 'random' ? s.options.ending : null),
    baseEnding: digest?.baseEnding ?? null,
    won: winnerSeats.includes(seat),
    winnerName: s.summary.winners?.join('、') ?? s.summary.winner ?? null,
    char: me?.char ?? s.summary.chars[seat] ?? null,
    me,
    rivals: [],
    names: s.seats.map((x) => x.name),
  };
}

function parse<T>(text: string | null | undefined, fallback: T): T {
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

/** 在线战绩 → 一局（我不在这局里时返回 null） */
export function fromMatch(r: MatchStatRow, myId: string): StatGame | null {
  const ps = parse<{ userId: string | null; name: string; character: string | null; ai: boolean; won?: boolean }[]>(r.players, []);
  // 共享胜利的共同胜者记在 players 的 won 上（winner_user 列只有一个）；旧记录没有，按 winner_user 判断
  const coWon = ps.some((p) => p.won);
  const wonOf = (p: (typeof ps)[number]) => (coWon ? !!p.won : p.userId ? r.winner_user === p.userId : !r.winner_user && r.winner_name === p.name);
  const seat = ps.findIndex((p) => p.userId === myId);
  if (seat < 0) return null;
  const opts = parse<{ packs?: string[]; baseEnding?: unknown }>(r.options, {});
  const seats = parse<unknown[]>(r.seats, []);
  const me = normalizeSeat(seats[seat]);
  const won = coWon ? !!ps[seat].won : !!r.winner_user && r.winner_user === myId;
  return {
    key: `r:${r.room_id}`,
    src: 'online',
    replay: `/replay/${r.room_id}`,
    at: r.finished_at,
    ms: r.started_at && r.finished_at > r.started_at ? r.finished_at - r.started_at : null,
    rounds: r.rounds,
    players: ps.length,
    packs: Array.isArray(opts.packs) ? opts.packs : ['base'],
    ending: r.ending ?? null,
    // 原结局并在 options 的 JSON 里（见 server/types.ts recordMatch），旧记录没有
    baseEnding: r.ending && typeof opts.baseEnding === 'string' && /^[a-z_]{1,40}$/.test(opts.baseEnding) ? opts.baseEnding : null,
    won,
    winnerName: coWon ? ps.filter((p) => p.won).map((p) => p.name).join('、') : r.winner_name,
    char: me?.char ?? ps[seat].character ?? null,
    me,
    rivals: ps.filter((p, i) => i !== seat && !p.ai).map((p) => {
      const id = p.userId ?? `name:${p.name}`;
      return { id, name: p.name, won: wonOf(p) };
    }),
    names: ps.map((p) => p.name),
  };
}

// ---------------------------------------------------------------------------
// 筛选
// ---------------------------------------------------------------------------

export interface StatFilter {
  src: 'all' | 'offline' | 'online';
  /** 时间范围：全部 / 最近 N 天 */
  days: 0 | 7 | 30;
  /** 人数：0 为不限 */
  players: number;
}

export const ALL_FILTER: StatFilter = { src: 'all', days: 0, players: 0 };

export function applyFilter(games: StatGame[], f: StatFilter, now = Date.now()): StatGame[] {
  const from = f.days ? now - f.days * 86400_000 : -Infinity;
  return games.filter((g) => (f.src === 'all' || g.src === f.src) && g.at >= from && (!f.players || g.players === f.players));
}

/** 下钻：按角色 / 结局 / 扩展 / 死因 / 对手挑出相关对局 */
export type Drill =
  | { kind: 'char'; id: string }
  | { kind: 'ending'; id: string }
  | { kind: 'pack'; id: string }
  | { kind: 'cause'; id: string }
  | { kind: 'rival'; id: string };

export function drillGames(games: StatGame[], d: Drill): StatGame[] {
  const hit = (g: StatGame) => {
    if (d.kind === 'char') return g.char === d.id;
    if (d.kind === 'ending') return endingKey(g) === d.id;
    if (d.kind === 'pack') return d.id === BASE_ONLY ? !expansions(g).length : g.packs.includes(d.id);
    if (d.kind === 'cause') return (g.me?.causes ?? []).some((c) => causeLabel(c) === d.id);
    return g.rivals.some((r) => r.id === d.id);
  };
  return games.filter(hit).sort((a, b) => b.at - a.at);
}

// ---------------------------------------------------------------------------
// 汇总
// ---------------------------------------------------------------------------

/** 结局未知（旧在线记录） */
export const UNKNOWN = '?';
/** 原结局和覆盖结局拼成的统计键里的分隔符：“end_eagle_king+dragon_overlay” */
export const OVERLAY_SEP = '+';
/** 结局统计 / 下钻用的键：龙王覆盖的局按“原结局 + 覆盖”分开记（旧记录不知道原结局，照旧记在覆盖结局下） */
export const endingKey = (g: Pick<StatGame, 'ending' | 'baseEnding'>) => (g.ending ? (g.baseEnding ? `${g.baseEnding}${OVERLAY_SEP}${g.ending}` : g.ending) : UNKNOWN);
/** “只开基础版”这一行的 id */
export const BASE_ONLY = 'base';

/** 不算扩展的包：基础版本身 */
const expansions = (g: StatGame) => g.packs.filter((p) => p !== 'base');

/** 死因归类：败给其他角色的，不管对方是谁、用什么武器，都归到一起 */
export function causeLabel(why: string): string {
  if (why.startsWith('败给 ')) return '败给其他角色';
  return why.trim() || '未知';
}

export interface Tally { n: number; wins: number }

export interface CharRow extends Tally {
  id: string;
  /** 结束时还活着的局数 / 有摘要的局数 */
  alive: number;
  known: number;
  kills: number;
}

export interface StatsSummary {
  games: number;
  wins: number;
  /** 胜率 0–1；没有对局时为 0 */
  rate: number;
  /** 知道时长的局数和总时长 */
  timed: number;
  totalMs: number;
  avgRounds: number;
  topChar: { id: string; n: number } | null;
  /** 最近 10 局（从早到晚） */
  recent: StatGame[];
  chars: CharRow[];
  endings: (Tally & { id: string })[];
  /** 各扩展（开了这个扩展的对局）；BASE_ONLY 一行是只开基础版的 */
  packs: (Tally & { id: string })[];
  combat: {
    /** 有统计摘要的局数（旧在线记录没有） */
    known: number;
    fights: number;
    wins: number;
    losses: number;
    kills: number;
    deaths: number;
    /** 攻击点数之和 / 记了攻击点数的战斗数 */
    atk: number;
    atkFights: number;
    upsets: number;
    best: { total: number; vs: string; them: number; result: string; game: StatGame } | null;
    bigUpset: { gap: number; vs: string; me: number; them: number; game: StatGame } | null;
    causes: { id: string; n: number }[];
  };
  rivals: { id: string; name: string; n: number; myWins: number; theirWins: number }[];
}

const bump = <K>(m: Map<K, Tally>, k: K, won: boolean) => {
  const t = m.get(k) ?? { n: 0, wins: 0 };
  t.n++;
  if (won) t.wins++;
  m.set(k, t);
};

const byCount = <T extends { n: number }>(a: T, b: T) => b.n - a.n;

export function summarize(games: StatGame[]): StatsSummary {
  const sorted = [...games].sort((a, b) => a.at - b.at);
  const wins = games.filter((g) => g.won).length;
  const timedGames = games.filter((g) => g.ms !== null);

  const chars = new Map<string, CharRow>();
  const endings = new Map<string, Tally>();
  const packs = new Map<string, Tally>();
  const causes = new Map<string, number>();
  const rivals = new Map<string, { id: string; name: string; n: number; myWins: number; theirWins: number }>();
  const combat: StatsSummary['combat'] = { known: 0, fights: 0, wins: 0, losses: 0, kills: 0, deaths: 0, atk: 0, atkFights: 0, upsets: 0, best: null, bigUpset: null, causes: [] };

  for (const g of sorted) {
    if (g.char) {
      const c = chars.get(g.char) ?? { id: g.char, n: 0, wins: 0, alive: 0, known: 0, kills: 0 };
      c.n++;
      if (g.won) c.wins++;
      if (g.me) {
        c.known++;
        if (g.me.alive) c.alive++;
        c.kills += g.me.kills;
      }
      chars.set(g.char, c);
    }
    bump(endings, endingKey(g), g.won);
    const ex = expansions(g);
    if (!ex.length) bump(packs, BASE_ONLY, g.won);
    for (const p of ex) bump(packs, p, g.won);

    const m = g.me;
    if (m) {
      combat.known++;
      combat.fights += m.fights;
      combat.wins += m.wins;
      combat.losses += m.losses;
      combat.kills += m.kills;
      combat.deaths += m.deaths;
      if (m.atk !== undefined) {
        combat.atk += m.atk;
        combat.atkFights += m.fights;
      }
      combat.upsets += m.upsets ?? (m.upset ? 1 : 0);
      if (m.best && m.best.total > (combat.best?.total ?? -1)) combat.best = { ...m.best, game: g };
      if (m.upset && m.upset.gap > (combat.bigUpset?.gap ?? 0)) combat.bigUpset = { ...m.upset, game: g };
      for (const c of m.causes ?? []) causes.set(causeLabel(c), (causes.get(causeLabel(c)) ?? 0) + 1);
    }
    for (const r of g.rivals) {
      const x = rivals.get(r.id) ?? { id: r.id, name: r.name, n: 0, myWins: 0, theirWins: 0 };
      x.n++;
      x.name = r.name;
      if (g.won) x.myWins++;
      if (r.won) x.theirWins++;
      rivals.set(r.id, x);
    }
  }
  combat.causes = [...causes].map(([id, n]) => ({ id, n })).sort(byCount);

  const charRows = [...chars.values()].sort((a, b) => b.n - a.n || b.wins - a.wins);
  return {
    games: games.length,
    wins,
    rate: games.length ? wins / games.length : 0,
    timed: timedGames.length,
    totalMs: timedGames.reduce((s, g) => s + (g.ms ?? 0), 0),
    avgRounds: games.length ? games.reduce((s, g) => s + g.rounds, 0) / games.length : 0,
    topChar: charRows[0] ? { id: charRows[0].id, n: charRows[0].n } : null,
    recent: sorted.slice(-10),
    chars: charRows,
    endings: [...endings].map(([id, t]) => ({ id, ...t })).sort(byCount),
    packs: [...packs].map(([id, t]) => ({ id, ...t })).sort(byCount),
    combat,
    rivals: [...rivals.values()].sort(byCount),
  };
}

// ---------------------------------------------------------------------------
// 数字格式
// ---------------------------------------------------------------------------

/** 时长：“2 小时 15 分”“38 分”“不到 1 分” */
export function fmtDuration(ms: number): string {
  const min = Math.round(ms / 60_000);
  if (min < 1) return '不到 1 分';
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} 分`;
  return m ? `${h} 小时 ${m} 分` : `${h} 小时`;
}

/** 百分比取整：“37%” */
export const fmtPct = (x: number) => `${Math.round(x * 100)}%`;

/** 胜率（没有场次时为“—”） */
export const fmtRate = (t: Tally) => (t.n ? fmtPct(t.wins / t.n) : '—');

/** 一位小数，整数不带“.0” */
export const fmt1 = (x: number) => (Math.round(x * 10) / 10).toString();
