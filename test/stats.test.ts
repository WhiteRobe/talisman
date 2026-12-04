import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { MatchStatRow } from '../src/client/api';
import type { OfflineSave } from '../src/client/game/session';
import {
  ALL_FILTER, BASE_ONLY, OVERLAY_SEP, UNKNOWN, applyFilter, causeLabel, drillGames, endingKey, fmtDuration, fmtPct, fromMatch, fromSave, summarize, type StatGame,
} from '../src/client/stats/aggregate';
import { Game } from '../src/engine/game';
import { DEFAULT_OPTIONS } from '../src/engine/types';
import { noteDeath, noteFight, tallyOf } from '../src/engine/tally';
import { LocalDb } from '../src/local/store';
import { recordMatch } from '../src/server/types';
import { DIGEST_VERSION, digestGame, normalizeSeat, type GameDigest, type SeatDigest } from '../src/shared/stats';

const DAY = 86400_000;
const NOW = Date.UTC(2026, 11, 3);

const seat = (o: Partial<SeatDigest> = {}): SeatDigest => ({
  char: 'warrior', used: ['warrior'], alive: true, kills: 0, deaths: 0, talismans: 0, fights: 0, wins: 0, losses: 0, pvpWins: 0, ...o,
});

/** 构造一份打完的单机存档：座位 0 是真人，其余 AI */
function mkSave(id: string, o: { at?: number; won?: boolean; packs?: string[]; players?: number; me?: Partial<SeatDigest>; ending?: string; playMs?: number; digest?: boolean; imported?: boolean } = {}): { save: OfflineSave; digest: GameDigest } {
  const n = o.players ?? 3;
  const seats = Array.from({ length: n }, (_, i) => ({ name: i ? `AI·${i}` : '我', ai: i > 0 }));
  const winner = o.won ? 0 : 1;
  const digest: GameDigest = { v: DIGEST_VERSION, ending: o.ending ?? 'command', rounds: 20, winner, seats: seats.map((_, i) => (i ? seat({ char: 'troll' }) : seat(o.me))) };
  const at = o.at ?? NOW - DAY;
  const save: OfflineSave = {
    id, seed: 1, options: { ...DEFAULT_OPTIONS, packs: o.packs ?? ['base'] }, seats, history: [], createdAt: at - 3600_000, updatedAt: at,
    ...(o.imported ? { imported: at } : {}),
    summary: { round: 20, over: true, winner: seats[winner].name, chars: digest.seats.map((s) => s.char), playMs: o.playMs, ...(o.digest === false ? {} : { digest }) },
  };
  return { save, digest };
}

const sg = (x: { save: OfflineSave; digest: GameDigest }) => fromSave(x.save, x.digest)!;

function mkRow(id: number, o: { at?: number; winner?: string | null; seats?: unknown[] | null; ending?: string | null; started?: number | null; players?: { userId: string | null; name: string; character: string | null; ai: boolean }[] } = {}): MatchStatRow {
  const players = o.players ?? [
    { userId: 'u1', name: '我', character: 'wizard', ai: false },
    { userId: 'u2', name: '老张', character: 'troll', ai: false },
    { userId: null, name: 'AI·甲', character: 'monk', ai: true },
  ];
  const winner = o.winner === undefined ? 'u1' : o.winner;
  const w = players.find((p) => p.userId === winner);
  const at = o.at ?? NOW - 2 * DAY;
  return {
    id, room_id: `room${id}`, players: JSON.stringify(players), winner_user: winner, winner_name: w?.name ?? null, winner_character: w?.character ?? null,
    reason: '', rounds: 30, finished_at: at, options: JSON.stringify({ ...DEFAULT_OPTIONS, packs: ['base', 'city'] }),
    ending: o.ending === undefined ? 'end_thieves_guild' : o.ending, started_at: o.started === undefined ? at - 45 * 60_000 : o.started,
    seats: o.seats === null ? null : JSON.stringify(o.seats ?? [seat({ char: 'wizard', kills: 4, fights: 6, wins: 5, losses: 1, atk: 60, causes: ['败给 老张 的【短剑】'] }), seat(), seat()]),
  };
}

describe('战绩统计：数据整理', () => {
  it('单机存档：取第一个真人座位，导入的和没打完的不算', () => {
    const { save, digest } = mkSave('a', { won: true, me: { char: 'wizard' } });
    const g = fromSave(save, digest)!;
    expect(g).toMatchObject({ key: 'o:a', src: 'offline', won: true, char: 'wizard', players: 3, ending: 'command', replay: '/replay/local:a' });
    expect(fromSave(mkSave('b', { imported: true }).save, null)).toBeNull();
    const open = mkSave('c').save;
    open.summary.over = false;
    expect(fromSave(open, null)).toBeNull();
  });

  it('单机旧存档：没有摘要时按 summary 判胜负，时长按开始到最后保存估算（最多 3 小时）', () => {
    const { save } = mkSave('old', { won: true, digest: false });
    const g = fromSave(save, null)!;
    expect(g.won).toBe(true);
    expect(g.me).toBeNull();
    expect(g.ms).toBe(3600_000);
    save.createdAt = save.updatedAt - 10 * 3600_000;
    expect(fromSave(save, null)!.ms).toBe(3 * 3600_000);
    expect(fromSave(mkSave('p', { playMs: 1234 }).save, null)!.ms).toBe(1234);
  });

  it('在线战绩：认出自己的座位、对手和胜负；旧记录缺统计列按缺省处理', () => {
    const g = fromMatch(mkRow(1), 'u1')!;
    expect(g).toMatchObject({ key: 'r:room1', src: 'online', won: true, char: 'wizard', ending: 'end_thieves_guild', ms: 45 * 60_000, packs: ['base', 'city'] });
    expect(g.rivals).toEqual([{ id: 'u2', name: '老张', won: false }]);
    expect(g.me?.kills).toBe(4);
    const old = fromMatch(mkRow(2, { seats: null, ending: null, started: null, winner: 'u2' }), 'u1')!;
    expect(old).toMatchObject({ won: false, me: null, ending: null, ms: null, char: 'wizard' });
    expect(old.rivals[0].won).toBe(true);
    expect(fromMatch(mkRow(3), 'u9')).toBeNull();
    // 坏 JSON 不炸
    expect(fromMatch({ ...mkRow(4), seats: '{坏', options: '' }, 'u1')).toMatchObject({ me: null, packs: ['base'] });
  });

  it('normalizeSeat 丢掉类型不对的字段', () => {
    expect(normalizeSeat(null)).toBeNull();
    const s = normalizeSeat({ char: 3, kills: '5', causes: ['龙', 7], best: { total: 12, vs: '龙', them: 9, result: 'win' } })!;
    expect(s).toMatchObject({ char: null, kills: 0, causes: ['龙'], best: { total: 12, result: 'win' } });
    expect(s.atk).toBeUndefined();
  });
});

describe('战绩统计：汇总', () => {
  const games: StatGame[] = [
    sg(mkSave('s1', { at: NOW - 40 * DAY, won: true, me: { char: 'wizard', kills: 3, fights: 4, wins: 3, losses: 1, atk: 40, alive: true, best: { total: 15, vs: '龙', them: 12, result: 'win' } }, playMs: 30 * 60_000 })),
    sg(mkSave('s2', { at: NOW - 3 * DAY, won: false, packs: ['base', 'dungeon'], players: 4, me: { char: 'wizard', kills: 1, deaths: 2, fights: 2, wins: 1, losses: 1, atk: 14, alive: false, causes: ['龙', '沙漠'], upsets: 1, upset: { gap: 3, vs: '巨人', me: 9, them: 8 } }, ending: 'winner_takes_all', playMs: 60 * 60_000 })),
    sg(mkSave('s3', { at: NOW - 1 * DAY, won: false, me: { char: 'troll', deaths: 1, causes: ['龙'], alive: false }, playMs: 15 * 60_000 })),
    fromMatch(mkRow(1, { at: NOW - 2 * DAY }), 'u1')!,
    fromMatch(mkRow(2, { at: NOW - 60 * DAY, seats: null, ending: null, started: null, winner: 'u2' }), 'u1')!,
  ];

  it('总览：局数、胜率、时长、最常玩角色、最近走势', () => {
    const s = summarize(games);
    expect(s.games).toBe(5);
    expect(s.wins).toBe(2);
    expect(fmtPct(s.rate)).toBe('40%');
    expect(s.timed).toBe(4);
    expect(s.totalMs).toBe((30 + 60 + 15 + 45) * 60_000);
    expect(s.topChar).toEqual({ id: 'wizard', n: 4 });
    expect(s.recent.map((g) => g.key)).toEqual(['r:room2', 'o:s1', 'o:s2', 'r:room1', 'o:s3']);
    expect(summarize([]).rate).toBe(0);
  });

  it('角色：场次、胜率、存活率、平均杀敌（只算有摘要的局）', () => {
    const w = summarize(games).chars.find((c) => c.id === 'wizard')!;
    expect(w).toMatchObject({ n: 4, wins: 2, known: 3, alive: 2, kills: 3 + 1 + 4 });
  });

  it('结局与扩展：未知结局单列，只开基础版单列，多扩展分别记', () => {
    const s = summarize(games);
    expect(s.endings).toEqual(expect.arrayContaining([{ id: 'command', n: 2, wins: 1 }, { id: 'winner_takes_all', n: 1, wins: 0 }, { id: UNKNOWN, n: 1, wins: 0 }]));
    expect(s.packs).toEqual(expect.arrayContaining([{ id: BASE_ONLY, n: 2, wins: 1 }, { id: 'city', n: 2, wins: 1 }, { id: 'dungeon', n: 1, wins: 0 }]));
  });

  it('战斗与死亡：总数、平均攻击点数、最强一击、以弱胜强、死因归类', () => {
    const c = summarize(games).combat;
    expect(c).toMatchObject({ known: 4, fights: 12, wins: 9, losses: 3, kills: 8, deaths: 3, upsets: 1 });
    expect(c.atk / c.atkFights).toBeCloseTo((40 + 14 + 60) / 12);
    expect(c.best).toMatchObject({ total: 15, vs: '龙' });
    expect(c.best!.game.key).toBe('o:s1');
    expect(c.bigUpset).toMatchObject({ gap: 3, vs: '巨人' });
    expect(c.causes).toEqual([{ id: '龙', n: 2 }, { id: '沙漠', n: 1 }, { id: '败给其他角色', n: 1 }]);
    expect(causeLabel('败给 老张')).toBe('败给其他角色');
  });

  it('对手：同局次数和双方胜场', () => {
    expect(summarize(games).rivals).toEqual([{ id: 'u2', name: '老张', n: 2, myWins: 1, theirWins: 1 }]);
  });

  it('筛选：来源、时间范围、人数', () => {
    expect(applyFilter(games, ALL_FILTER, NOW)).toHaveLength(5);
    expect(applyFilter(games, { ...ALL_FILTER, src: 'online' }, NOW)).toHaveLength(2);
    expect(applyFilter(games, { ...ALL_FILTER, days: 30 }, NOW).map((g) => g.key).sort()).toEqual(['o:s2', 'o:s3', 'r:room1']);
    expect(applyFilter(games, { ...ALL_FILTER, days: 7, src: 'offline' }, NOW)).toHaveLength(2);
    expect(applyFilter(games, { ...ALL_FILTER, players: 4 }, NOW).map((g) => g.key)).toEqual(['o:s2']);
  });

  it('下钻：按角色 / 结局 / 扩展 / 死因 / 对手，按时间倒序', () => {
    expect(drillGames(games, { kind: 'char', id: 'wizard' }).map((g) => g.key)).toEqual(['r:room1', 'o:s2', 'o:s1', 'r:room2']);
    expect(drillGames(games, { kind: 'ending', id: UNKNOWN }).map((g) => g.key)).toEqual(['r:room2']);
    expect(drillGames(games, { kind: 'pack', id: BASE_ONLY }).map((g) => g.key)).toEqual(['o:s3', 'o:s1']);
    expect(drillGames(games, { kind: 'cause', id: '龙' }).map((g) => g.key)).toEqual(['o:s3', 'o:s2']);
    expect(drillGames(games, { kind: 'rival', id: 'u2' })).toHaveLength(2);
  });

  it('时长格式', () => {
    expect(fmtDuration(20_000)).toBe('不到 1 分');
    expect(fmtDuration(38 * 60_000)).toBe('38 分');
    expect(fmtDuration(135 * 60_000)).toBe('2 小时 15 分');
    expect(fmtDuration(120 * 60_000)).toBe('2 小时');
  });
});

describe('战绩统计：引擎摘要与服务端存储', () => {
  it('tally 记下攻击点数、以弱胜强次数和死因，digestGame 抽出来', () => {
    const g = new Game({ seed: 7, options: DEFAULT_OPTIONS, seats: [{ name: '甲' }, { name: '乙', ai: true }] });
    const p = g.s.players[0];
    const me = { name: '甲', base: 3, roll: [4], total: 7 };
    noteFight(g.s, p, me, { name: '巨人', base: 6, roll: [1], total: 7 }, 'tie', true);
    noteFight(g.s, p, { ...me, total: 9 }, { name: '巨人', base: 6, roll: [1], total: 7 }, 'win', true);
    noteDeath(g.s, p, '龙');
    const t = tallyOf(g.s, 0);
    expect(t).toMatchObject({ fights: 2, atk: 16, upsets: 1, deaths: 1, causes: ['龙'] });
    const d = digestGame(g.s);
    expect(d.v).toBe(DIGEST_VERSION);
    expect(d.seats[0]).toMatchObject({ fights: 2, wins: 1, kills: 1, atk: 16, upsets: 1, deaths: 1, causes: ['龙'], best: { total: 9, vs: '巨人' } });
    // 旧状态没有 tally：全是缺省
    delete g.s.tally;
    expect(digestGame(g.s).seats[1]).toMatchObject({ fights: 0, kills: 0 });
    expect(digestGame(g.s).seats[1].atk).toBeUndefined();
  });

  it('recordMatch 写 match_stats；没有统计的旧写法照样能查，统计列为空', async () => {
    const db = new LocalDb(':memory:', 'migrations');
    const base = { players: [{ userId: 'u1', name: '甲', character: 'wizard', ai: false }], winner: null, reason: '', rounds: 3, options: {}, finishedAt: 100 };
    await recordMatch(db.app, { ...base, roomId: 'r1', ending: 'command', startedAt: 40, seats: [seat({ kills: 2 })] });
    await recordMatch(db.app, { ...base, roomId: 'r2', finishedAt: 200 });
    const rows = await db.app.all<{ room_id: string; ending: string | null; started_at: number | null; seats: string | null }>(
      'SELECT r.room_id, s.ending, s.started_at, s.seats FROM match_results r JOIN match_players mp ON mp.match_id = r.id LEFT JOIN match_stats s ON s.match_id = r.id WHERE mp.user_id = ? ORDER BY r.finished_at',
      'u1',
    );
    expect(rows[0]).toMatchObject({ room_id: 'r1', ending: 'command', started_at: 40 });
    expect(JSON.parse(rows[0].seats!)[0].kills).toBe(2);
    expect(rows[1]).toMatchObject({ room_id: 'r2', ending: null, started_at: null, seats: null });
  });

  it('迁移可以对同一个库重复执行（本地模式每次启动都跑一遍）', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'tl-stats-')), 'db.sqlite');
    new LocalDb(file, 'migrations').db.close();
    expect(() => new LocalDb(file, 'migrations').db.close()).not.toThrow();
  });
});

describe('战绩统计：龙王覆盖时记下原本的结局', () => {
  it('开着龙扩展覆盖板：摘要的 ending 是 dragon_overlay，baseEnding 是原本指定的结局；不用覆盖板时没有 baseEnding', () => {
    const mk = (variants: string[]) => new Game({ seed: 3, options: { ...DEFAULT_OPTIONS, packs: ['base', 'dragon'], ending: 'end_dragon_king', variants }, seats: [{ name: '甲', ai: true }, { name: '乙', ai: true }] });
    const d = digestGame(mk([]).s);
    expect(d).toMatchObject({ ending: 'dragon_overlay', baseEnding: 'end_dragon_king' });
    const n = digestGame(mk(['dragonNoOverlay']).s);
    expect(n.ending).toBe('end_dragon_king');
    expect(n.baseEnding).toBeUndefined();
  });

  it('在线：recordMatch 把原结局并进 options 的 JSON，fromMatch 读出来；结局统计按“原结局 + 覆盖”分开记，旧记录照旧', async () => {
    const db = new LocalDb(':memory:', 'migrations');
    const players = [{ userId: 'u1', name: '甲', character: 'wizard', ai: false }];
    const base = { players, winner: null, reason: '', rounds: 3, options: { packs: ['base', 'dragon'] }, seats: [seat()] };
    await recordMatch(db.app, { ...base, roomId: 'r1', finishedAt: 100, ending: 'dragon_overlay', baseEnding: 'end_dragon_king' });
    await recordMatch(db.app, { ...base, roomId: 'r2', finishedAt: 200, ending: 'dragon_overlay' });
    const rows = await db.app.all<MatchStatRow>(
      'SELECT r.id, r.room_id, r.players, r.winner_user, r.winner_name, r.winner_character, r.reason, r.rounds, r.options, r.finished_at, s.ending, s.started_at, s.seats FROM match_results r LEFT JOIN match_stats s ON s.match_id = r.id ORDER BY r.finished_at',
    );
    expect(JSON.parse(rows[0].options)).toMatchObject({ packs: ['base', 'dragon'], baseEnding: 'end_dragon_king' });
    expect(JSON.parse(rows[1].options).baseEnding).toBeUndefined();
    const [a, b] = rows.map((r) => fromMatch(r, 'u1')!);
    expect(a).toMatchObject({ ending: 'dragon_overlay', baseEnding: 'end_dragon_king', packs: ['base', 'dragon'] });
    expect(b).toMatchObject({ ending: 'dragon_overlay', baseEnding: null });
    expect(endingKey(a)).toBe(`end_dragon_king${OVERLAY_SEP}dragon_overlay`);
    const s = summarize([a, b]);
    expect(s.endings).toEqual(expect.arrayContaining([{ id: endingKey(a), n: 1, wins: 0 }, { id: 'dragon_overlay', n: 1, wins: 0 }]));
    expect(drillGames([a, b], { kind: 'ending', id: endingKey(a) }).map((g) => g.key)).toEqual(['r:r1']);
  });

  it('单机：摘要里的 baseEnding 带到统计里；旧摘要没有时为 null', () => {
    const x = mkSave('d1', { ending: 'dragon_overlay' });
    expect(sg(x).baseEnding).toBeNull();
    x.digest.baseEnding = 'end_dragon_slayers';
    expect(endingKey(sg(x))).toBe(`end_dragon_slayers${OVERLAY_SEP}dragon_overlay`);
  });
});
