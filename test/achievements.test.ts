import { describe, expect, it } from 'vitest';
import type { GameView } from '../src/engine/view';
import type { LogEntry, SeatTally } from '../src/engine/types';
import { blankTally } from '../src/engine/tally';
import { ACH, ACHIEVEMENTS, progressUnlocks, sanitizeReport, type AchReport } from '../src/shared/achievements';
import { blankTrack, detectSeat } from '../src/client/achievements/detect';
import { achTracker } from '../src/client/achievements/tracker';
import { batchOf, blankQueue, enqueue, freshUnlocks, markSent } from '../src/client/achievements/queue';
import { LocalDb } from '../src/local/store';
import { handleApi, type Backend } from '../src/server/api';
import { signSession } from '../src/server/auth';

// ---------- 假局面：只填检测会读的字段 ----------

function player(seat: number, o: Record<string, unknown> = {}) {
  return { seat, name: `玩家${seat}`, char: 'warrior', used: ['warrior'], space: 'o0', out: false, toad: 0, objects: [], followers: [], ...o };
}

function view(o: { players?: ReturnType<typeof player>[]; tally?: Partial<SeatTally>[]; phase?: string; winner?: number | null; ending?: string; winReason?: string } = {}): GameView {
  const players = o.players ?? [player(0), player(1)];
  return {
    phase: o.phase ?? 'play',
    players,
    tally: (o.tally ?? []).map((t) => ({ ...blankTally(), ...t })),
    winner: o.winner,
    ending: o.ending ?? 'command',
    winReason: o.winReason,
    log: [],
  } as unknown as GameView;
}

const ids = (r: AchReport) => r.unlocks.map((u) => u.id).sort();

describe('成就定义', () => {
  it('90 个左右（第一批 45 + 第二批 48），id 唯一，字段齐全', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(85);
    expect(ACHIEVEMENTS.length).toBeLessThanOrEqual(100);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) {
      expect(a.name && a.desc && a.icon).toBeTruthy();
      expect(['bronze', 'silver', 'gold']).toContain(a.rarity);
      if (a.counter) expect(a.goal).toBeGreaterThan(0);
    }
    // 要求里点名的都在
    for (const id of ['first_win', 'first_talisman', 'first_crown', 'upset_5', 'streak_5', 'dragon_king', 'chars_all', 'talisman_3', 'objects_10', 'toad_win', 'reaper_3', 'kills_100', 'games_50']) expect(ACH[id]).toBeTruthy();
  });

  it('累计类按进度判定', () => {
    expect(progressUnlocks({ kills: 100, games: 9 }).sort()).toEqual(['kills_100', 'kills_25', 'first_game'].sort());
  });
});

describe('成就检测', () => {
  it('战斗、护符、收集类看 tally 和手牌', () => {
    const v = view({
      players: [player(0, { objects: Array(10).fill({ id: 'sword' }), followers: Array(5).fill({ id: 'mule' }) }), player(1)],
      tally: [{ wins: 6, bestStreak: 5, talismans: 3, upset: { gap: 5, vs: '龙', round: 3, me: 9, them: 10 }, kills: 7, clutch: 1, maxStr: 12 }],
    });
    const r = detectSeat(blankTrack(), v, 0, [], 'o:x');
    expect(ids(r)).toEqual(['clutch', 'first_fight', 'first_talisman', 'followers_5', 'objects_10', 'str_12', 'streak_5', 'talisman_3', 'upset_5'].sort());
    expect(r.progress).toContainEqual({ counter: 'kills', event: 'o:x:0', amount: 7 });
    expect(r.progress).toContainEqual({ counter: 'chars', event: 'warrior', amount: 1 });
    // 别人的座位什么都没有
    expect(detectSeat(blankTrack(), v, 1, [], 'o:x').unlocks).toEqual([]);
  });

  it('以弱胜强差 4 点不算', () => {
    const v = view({ tally: [{ wins: 1, upset: { gap: 4, vs: '巨人', round: 1, me: 5, them: 6 } }] });
    expect(ids(detectSeat(blankTrack(), v, 0, [], 'o:x'))).not.toContain('upset_5');
  });

  it('抵达王冠看日志', () => {
    const log: LogEntry[] = [{ t: '移动', kind: 'move', seat: 0, space: 'crown' }];
    expect(ids(detectSeat(blankTrack(), view(), 0, log, 'o:x'))).toContain('first_crown');
    expect(ids(detectSeat(blankTrack(), view(), 1, log, 'o:x'))).not.toContain('first_crown');
  });

  it('死神找上 3 次还活着；中途阵亡清零', () => {
    const hit: LogEntry = { t: '死神指着 玩家0：“就是你！”', kind: 'warn', seat: 0 };
    const die: LogEntry = { t: '玩家0 的战士阵亡了（死神）', kind: 'warn', seat: 0 };
    const t = blankTrack();
    expect(ids(detectSeat(t, view(), 0, [hit, hit, die, hit], 'o:x'))).not.toContain('reaper_3');
    expect(ids(detectSeat(t, view(), 0, [hit], 'o:x'))).not.toContain('reaper_3');
    expect(ids(detectSeat(t, view(), 0, [hit], 'o:x'))).toContain('reaper_3');
    // 第 3 次就被带走了：不算
    const t2 = blankTrack();
    expect(ids(detectSeat(t2, view(), 0, [hit, hit, hit, die], 'o:x'))).not.toContain('reaper_3');
  });

  it('对局结束：胜场、阵营、结局、变过蟾蜍、卷土重来、龙王', () => {
    const t = blankTrack();
    detectSeat(t, view(), 0, [{ t: '玩家0 变成了蟾蜍（3 回合）', kind: 'warn', seat: 0 }], 'o:x');
    const v = view({ phase: 'over', winner: 0, ending: 'end_dragon_king', tally: [{ deaths: 1 }] });
    const r = detectSeat(t, v, 0, [], 'o:x');
    // 战士是中立角色
    // 没花命运、空着手赢：顺带拿到【不信天命】【轻装上阵】
    expect(ids(r)).toEqual(['comeback', 'dragon_king', 'end_dragon', 'fate_free_win', 'light_win', 'toad_win', 'win_neutral'].sort());
    // 集章：赢过的角色
    expect(r.progress).toContainEqual({ counter: 'wonchars', event: 'warrior', amount: 1 });
    expect(r.progress).toContainEqual({ counter: 'wonchars_base', event: 'warrior', amount: 1 });
    expect(r.progress).toContainEqual({ counter: 'games', event: 'o:x', amount: 1 });
    expect(r.progress).toContainEqual({ counter: 'wins', event: 'o:x', amount: 1 });
    expect(r.progress).toContainEqual({ counter: 'endings', event: 'end_dragon_king', amount: 1 });
    // 按角色的胜场（角色替换立绘的解锁条件）
    expect(r.progress).toContainEqual({ counter: 'charwin:warrior', event: 'o:x', amount: 1 });
    // 输家只记局数
    const lose = detectSeat(blankTrack(), v, 1, [], 'o:x');
    expect(lose.unlocks).toEqual([]);
    expect(lose.progress.map((p) => p.counter).sort()).toEqual(['chars', 'chars_base', 'games']);
  });

  it('会话钩子：同一局重复喂只交一次，计数变大才再交', () => {
    const got: AchReport[] = [];
    const tr = achTracker('o:x', (r) => got.push(r));
    const v1 = view({ tally: [{ wins: 1, kills: 1 }] });
    tr.feed(v1, [], [0]);
    tr.feed(v1, [], [0]);
    expect(got.length).toBe(1);
    tr.feed(view({ tally: [{ wins: 2, kills: 2 }] }), [], [0]);
    expect(got.length).toBe(2);
    expect(got[1]).toEqual({ unlocks: [], progress: [{ counter: 'kills', event: 'o:x:0', amount: 2 }] });
  });

  it('没登录正式账号时不检测：一条都不交；登录后从头补这局的日志', () => {
    const got: AchReport[] = [];
    let on = false;
    const tr = achTracker('o:x', (r) => got.push(r), () => on);
    const hit: LogEntry = { t: '移动', kind: 'move', seat: 0, space: 'crown' };
    tr.feed(view({ tally: [{ wins: 1 }] }), [hit], [0]);
    tr.feed(view({ tally: [{ wins: 2 }] }), [hit], [0]);
    expect(got).toEqual([]);
    on = true;
    tr.feed(view({ tally: [{ wins: 2 }] }), [hit], [0]);
    expect(got.length).toBe(1);
    // 一条命没丢就到了王冠：顺带【毫发无伤】
    expect(got[0].unlocks.map((u) => u.id).sort()).toEqual(['first_crown', 'first_fight', 'no_hurt_crown']);
  });
});

describe('待上报队列', () => {
  it('合并：同一事件取较大值，一次性成就保留最早时间；账号上已解锁的不再排队', () => {
    const q = blankQueue();
    enqueue(q, { unlocks: [{ id: 'first_fight', at: 100 }, { id: 'kills_25', at: 1 }], progress: [{ counter: 'kills', event: 'o:a:0', amount: 20 }] });
    enqueue(q, { unlocks: [{ id: 'first_fight', at: 50 }, { id: 'first_crown', at: 9 }], progress: [{ counter: 'kills', event: 'o:a:0', amount: 3 }, { counter: 'kills', event: 'o:b:0', amount: 5 }] }, { first_crown: 1 });
    // 累计类成就不排队（服务端按进度算）；first_crown 账号上已经有了
    expect(q.unlocks).toEqual([{ id: 'first_fight', at: 50 }]);
    expect(q.progress).toEqual([{ counter: 'kills', event: 'o:a:0', amount: 20 }, { counter: 'kills', event: 'o:b:0', amount: 5 }]);
  });

  it('分批上报、传完出队，期间变大的留着；新解锁按服务端返回的差值算', () => {
    const q = blankQueue();
    enqueue(q, { unlocks: [{ id: 'first_fight', at: 100 }], progress: [{ counter: 'kills', event: 'o:a:0', amount: 2 }] });
    const batch = batchOf(q, 300)!;
    enqueue(q, { unlocks: [], progress: [{ counter: 'kills', event: 'o:a:0', amount: 4 }] });
    markSent(q, batch);
    expect(q.unlocks).toEqual([]);
    expect(q.progress).toEqual([{ counter: 'kills', event: 'o:a:0', amount: 4 }]);
    expect(batchOf(blankQueue(), 300)).toBeNull();
    const prev = { unlocks: { first_crown: 1 }, totals: {} };
    expect(freshUnlocks(prev, { unlocks: { first_crown: 1, first_fight: 2, nope: 3 }, totals: {} })).toEqual(['first_fight']);
    // 还没拉到过账号上的成就：不算新解锁（免得把老成就再弹一遍）
    expect(freshUnlocks(null, { unlocks: { first_crown: 1 }, totals: {} })).toEqual([]);
  });

  it('上报校验：不认识的、累计类解锁、越界计数都丢掉', () => {
    const r = sanitizeReport({
      unlocks: [{ id: 'first_fight', at: 9e15 }, { id: 'kills_100', at: 1 }, { id: 'nope', at: 1 }],
      progress: [{ counter: 'kills', event: 'o:a:0', amount: 99999 }, { counter: 'chars', event: 'warrior', amount: 5 }, { counter: 'chars', event: 'nobody', amount: 1 }, { counter: 'bad', event: 'x', amount: 1 }],
    }, 1000);
    expect(r).toEqual({ unlocks: [{ id: 'first_fight', at: 1000 }], progress: [{ counter: 'kills', event: 'o:a:0', amount: 500 }, { counter: 'chars', event: 'warrior', amount: 1 }] });
    expect(sanitizeReport(null)).toBe('上报格式不对');
    // 按角色的胜场：认识的角色才收，每局最多 1
    expect(sanitizeReport({ progress: [{ counter: 'charwin:warrior', event: 'o:a', amount: 3 }, { counter: 'charwin:nobody', event: 'o:a', amount: 1 }] }, 1)).toEqual({ unlocks: [], progress: [{ counter: 'charwin:warrior', event: 'o:a', amount: 1 }] });
  });
});

// ---------- 服务端路由：本地 node:sqlite 当 D1 ----------

const SECRET = 'test-secret';

function backend(db: LocalDb): Backend {
  return {
    secret: SECRET, pbkdf2Iterations: 1000, db: db.app,
    rateLimit: async () => true,
    createRoom: async () => ({ id: 'r', code: 'AAAAAA' }),
    lookup: async () => null,
    replayData: async () => null,
    info: () => ({}),
  };
}

async function call(b: Backend, method: string, path: string, user: { id: string; name: string; guest: boolean } | null, body?: unknown) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (user) headers.cookie = `sid=${await signSession(user, SECRET)}`;
  const res = await handleApi(new Request(`http://x${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined }), b, path, '1.2.3.4');
  return { status: res.status, data: await res.json() as Record<string, unknown> };
}

describe('成就接口', () => {
  const U = { id: 'u_a', name: '甲', guest: false };

  it('上报幂等：重复上报不重复计，累计类由服务端判定', async () => {
    const db = new LocalDb(':memory:', 'migrations');
    const b = backend(db);
    const rep = { unlocks: [{ id: 'first_fight', at: 500 }, { id: 'kills_25', at: 1 }], progress: [{ counter: 'kills', event: 'o:a:0', amount: 20 }, { counter: 'games', event: 'o:a', amount: 1 }] };
    const r1 = await call(b, 'POST', '/api/achievements', U, rep);
    expect(r1.status).toBe(200);
    const r2 = await call(b, 'POST', '/api/achievements', U, rep);
    expect(r2.data).toEqual(r1.data);
    expect((r2.data.totals as Record<string, number>)).toEqual({ kills: 20, games: 1 });
    expect(Object.keys(r2.data.unlocks as object).sort()).toEqual(['first_fight', 'first_game']);
    // 同一局计数变大：只算最大的那次；换一局再加
    await call(b, 'POST', '/api/achievements', U, { progress: [{ counter: 'kills', event: 'o:a:0', amount: 22 }, { counter: 'kills', event: 'o:b:0', amount: 3 }] });
    const mine = await call(b, 'GET', '/api/achievements', U);
    expect((mine.data.totals as Record<string, number>).kills).toBe(25);
    expect((mine.data.unlocks as Record<string, number>).first_fight).toBe(500);
    expect((mine.data.unlocks as Record<string, number>).kills_25).toBeGreaterThan(0);
    // 更早的解锁时间覆盖
    await call(b, 'POST', '/api/achievements', U, { unlocks: [{ id: 'first_fight', at: 100 }] });
    expect(((await call(b, 'GET', '/api/achievements', U)).data.unlocks as Record<string, number>).first_fight).toBe(100);
    // 全站解锁率（不用登录）
    const rates = await call(b, 'GET', '/api/achievements/rates', null);
    expect(rates.data.players).toBe(1);
    expect((rates.data.counts as Record<string, number>).first_fight).toBe(1);
  });

  it('没登录 401，游客 403，各人数据分开', async () => {
    const db = new LocalDb(':memory:', 'migrations');
    const b = backend(db);
    expect((await call(b, 'GET', '/api/achievements', null)).status).toBe(401);
    expect((await call(b, 'POST', '/api/achievements', { id: 'g_x', name: '游客0001', guest: true }, { unlocks: [] })).status).toBe(403);
    await call(b, 'POST', '/api/achievements', U, { unlocks: [{ id: 'first_crown', at: 1 }] });
    const other = await call(b, 'GET', '/api/achievements', { id: 'u_b', name: '乙', guest: false });
    expect(other.data).toEqual({ unlocks: {}, totals: {} });
  });
});
