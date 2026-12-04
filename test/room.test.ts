import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Choice } from '../src/engine/types';
import { defaultResponse, isResponse } from '../src/shared/decision-kind';
import type { RoomConfig, ServerMsg } from '../src/shared/protocol';
import { RoomCore, sanitizeConfig, type Attach, type Meta, type RoomHost, type RoomSock, type RoomStore, type Runtime } from '../src/server/room';
import type { MatchRecord } from '../src/server/types';

// ---------- 假平台：内存存储 + 假连接 ----------

class MemStore implements RoomStore {
  meta: Meta | null = null;
  rt: Runtime | null = null;
  moves = new Map<number, { seat: number; v: Choice }>();
  load() {
    return {
      meta: this.meta && structuredClone(this.meta),
      rt: this.rt && structuredClone(this.rt),
      moves: [...this.moves.entries()].sort((a, b) => a[0] - b[0]).map(([, m]) => m),
    };
  }
  saveMeta(m: Meta) { this.meta = structuredClone(m); }
  saveRuntime(r: Runtime) { this.rt = structuredClone(r); }
  putMove(seq: number, seat: number, v: Choice) { this.moves.set(seq, { seat, v }); }
  clearMoves() { this.moves.clear(); }
  truncateMoves(from: number) { for (const k of [...this.moves.keys()]) if (k >= from) this.moves.delete(k); }
}

class FakeSock implements RoomSock {
  msgs: ServerMsg[] = [];
  constructor(private att: Attach) {}
  send(d: string) { this.msgs.push(JSON.parse(d)); }
  getAtt() { return this.att; }
  setAtt(a: Attach) { this.att = a; }
  of<T extends ServerMsg['type']>(t: T) { return this.msgs.filter((m): m is Extract<ServerMsg, { type: T }> => m.type === t); }
  last<T extends ServerMsg['type']>(t: T) { return this.of(t).at(-1); }
}

const ALICE = { id: 'u_alice', name: '爱丽丝', guest: false };
const BOB = { id: 'u_bob', name: '鲍勃', guest: false };

function setup(cfg: Partial<RoomConfig> = {}) {
  const store = new MemStore();
  const socks = new Set<FakeSock>();
  const records: MatchRecord[] = [];
  const wakes: number[] = [];
  const host: RoomHost = {
    store,
    sockets: () => [...socks],
    wakeAt: (at) => wakes.push(at),
    lobby: () => {},
    record: (r) => records.push(r),
    settings: { aiDelayMs: 10, offlineProxyMs: 20000 },
  };
  let core = new RoomCore(host);
  const config = sanitizeConfig({ options: { ...DEFAULT_OPTIONS }, seats: 2, fillAi: true, ...cfg });
  core.init({ id: 'room1', code: 'ABCDEF', name: '测试房', private: false, host: ALICE, config });
  const connect = (u: typeof ALICE, hello: Record<string, unknown> = {}) => {
    const att = core.accept(u)!;
    const s = new FakeSock(att);
    socks.add(s);
    core.opened(s);
    core.message(s, JSON.stringify({ type: 'hello', ...hello }));
    return s;
  };
  const drop = (s: FakeSock) => {
    socks.delete(s);
    core.closed(s);
  };
  const send = (s: FakeSock, m: Record<string, unknown>) => core.message(s, JSON.stringify(m));
  /** 模拟 DO 休眠后被唤醒：用同一份存储重建 */
  const reload = () => {
    core = new RoomCore(host);
    return core;
  };
  return { store, socks, records, wakes, connect, drop, send, reload, get core() { return core; } };
}

/** 让某个座位按 AI 的选择走一步（模拟真人点选） */
function playFor(t: ReturnType<typeof setup>, sock: FakeSock, seat: number) {
  const g = t.core.game!;
  const d = g.pendingFor(seat)!;
  t.send(sock, { type: 'choose', seq: g.history.length, v: aiChoose(g, d) });
}

describe('决策分类', () => {
  it('按引擎的 resp 标记区分响应类询问，默认不发动', () => {
    const reroll = { seat: 0, tag: 'reroll' as const, prompt: '', options: [{ v: 'keep', label: '接受结果' }, { v: '0', label: '花 1 点命运重掷' }], resp: { def: 'keep', src: 'rule:命运' } };
    expect(isResponse(reroll)).toBe(true);
    expect(defaultResponse(reroll)).toBe('keep');
    // 没有标记的是主决策，即使选项里有“不……”
    const cliff = { seat: 0, tag: 'yesno' as const, prompt: '', options: [{ v: 'yes', label: '掷骰' }, { v: 'no', label: '不掷骰' }] };
    expect(isResponse(cliff)).toBe(false);
    // 标记的默认项不在选项里时不算
    expect(isResponse({ ...reroll, resp: { def: 'gone', src: 'rule:命运' } })).toBe(false);
  });
});

describe('房间：入座与开局', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('等待中自动入座、观战、房主放 AI / 请离', () => {
    const t = setup({ seats: 3 });
    const a = t.connect(ALICE);
    const b = t.connect(BOB);
    const room = b.last('room')!;
    expect(room.you).toBe(1);
    expect(room.room.seats.map((x) => x?.name ?? null)).toEqual(['爱丽丝', '鲍勃', null]);
    // 房主把空座改成 AI
    t.send(a, { type: 'kick', seat: 2 });
    expect(t.core.meta!.seats[2]).toMatchObject({ kind: 'ai' });
    // 房主请鲍勃离座：变成观战，之后不能再坐下
    t.send(a, { type: 'kick', seat: 1 });
    expect(t.core.meta!.seats[1]).toBeNull();
    expect(b.last('room')!.you).toBeNull();
    expect(b.last('room')!.room.spectators).toEqual(['鲍勃']);
    t.send(b, { type: 'sit', seat: 1 });
    expect(t.core.meta!.seats[1]).toBeNull();
    // 座位满了的人进来只能观战
    const t2 = setup({ seats: 2 });
    t2.connect(ALICE);
    t2.connect(BOB);
    const c = t2.connect({ id: 'u_carol', name: '卡罗尔', guest: false });
    expect(c.last('room')!.you).toBeNull();
  });

  it('AI 难度：补位按房间默认档位，房主能逐个改，开局名单和座位信息里都带上；旧配置缺省冒险者', () => {
    expect(sanitizeConfig({ options: { ...DEFAULT_OPTIONS }, seats: 3, fillAi: true }).aiLevel).toBe('adventurer');
    expect(sanitizeConfig({ options: { ...DEFAULT_OPTIONS }, seats: 3, fillAi: true, aiLevel: 'xx' as never }).aiLevel).toBe('adventurer');
    const t = setup({ seats: 3, aiLevel: 'novice' });
    const a = t.connect(ALICE);
    const b = t.connect(BOB);
    t.send(a, { type: 'kick', seat: 2 });
    expect(t.core.meta!.seats[2]).toMatchObject({ kind: 'ai', level: 'novice' });
    expect(a.last('room')!.room.seats[2]).toMatchObject({ ai: true, aiLevel: 'novice' });
    // 非房主改不了；房主改成冒险者
    t.send(b, { type: 'aiLevel', seat: 2, level: 'adventurer' });
    expect(t.core.meta!.seats[2]).toMatchObject({ level: 'novice' });
    t.send(a, { type: 'aiLevel', seat: 2, level: 'adventurer' });
    expect(a.last('room')!.room.seats[2]).toMatchObject({ aiLevel: 'adventurer' });
    t.send(a, { type: 'aiLevel', seat: 2, level: 'novice' });
    // 真人座位不能设档位
    t.send(a, { type: 'aiLevel', seat: 1, level: 'novice' });
    expect(t.core.meta!.seats[1]).toMatchObject({ kind: 'human' });
    t.send(a, { type: 'start' });
    expect(t.core.meta!.players).toEqual([{ name: '爱丽丝', ai: false }, { name: '鲍勃', ai: false }, { name: t.core.meta!.seats[2]!.name, ai: true, aiLevel: 'novice' }]);
    // 旧房间（Occupant 没有 level）：按冒险者
    const t2 = setup({ seats: 2 });
    const a2 = t2.connect(ALICE);
    t2.store.meta!.seats[1] = { kind: 'ai', name: 'AI·旧' };
    t2.reload();
    t2.send(a2, { type: 'hello' });
    expect(a2.last('room')!.room.seats[1]).toMatchObject({ aiLevel: 'adventurer' });
  });

  it('开局、出牌、存选择序列、回放恢复', () => {
    const t = setup();
    const a = t.connect(ALICE);
    const b = t.connect(BOB);
    t.send(a, { type: 'start' });
    expect(t.core.meta!.status).toBe('playing');
    expect(a.last('view')).toBeTruthy();
    expect(b.last('view')!.view.me).toBe(1);
    // 两人轮流按 AI 的选择走几十步
    for (let i = 0; i < 40 && !t.core.game!.over; i++) {
      const w = t.core.game!.waiting.find((_, j) => t.core.game!.answers[j] === undefined)!;
      playFor(t, w.seat === 0 ? a : b, w.seat);
    }
    const g = t.core.game!;
    expect(g.history.length).toBeGreaterThanOrEqual(10);
    expect(t.store.moves.size).toBe(g.history.length);
    // 非法：不是自己的选择
    const idle = g.waiting.some((d, j) => d.seat === 0 && g.answers[j] === undefined) ? b : a;
    const before = g.history.length;
    t.send(idle, { type: 'choose', seq: before, v: 'xxx' });
    expect(g.history.length).toBe(before);
    // 休眠唤醒：用存储重建，局面一致
    const c2 = t.reload();
    expect(c2.game!.history.length).toBe(g.history.length);
    expect(c2.game!.s.log.length).toBe(g.s.log.length);
    expect(JSON.stringify(c2.game!.s.players)).toBe(JSON.stringify(g.s.players));
  });
});

describe('房间：掉线托管、超时、重连', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function started(cfg: Partial<RoomConfig> = {}) {
    const t = setup(cfg);
    const a = t.connect(ALICE);
    const b = t.connect(BOB);
    t.send(a, { type: 'start' });
    return { t, a, b };
  }

  it('掉线超过 20 秒由 AI 代打，重连后交还', () => {
    const { t, a, b } = started({ turnTimeout: 0, reactTimeout: 0 });
    const g = t.core.game!;
    // 开局选角色是同时询问两人
    expect(g.pendingFor(1)).toBeTruthy();
    t.drop(b);
    vi.advanceTimersByTime(19000);
    expect(g.pendingFor(1)).toBeTruthy();
    expect(a.of('notice').some((n) => n.text.includes('掉线'))).toBe(false);
    // 平台按 wakeAt 叫醒
    expect(t.wakes.at(-1)!).toBeGreaterThan(Date.now());
    vi.advanceTimersByTime(1100);
    t.core.alarm();
    expect(a.of('notice').some((n) => n.text === '鲍勃 掉线，AI 代打中')).toBe(true);
    expect(a.last('room')!.room.seats[1]!.proxy).toBe(true);
    vi.advanceTimersByTime(100);
    expect(g.pendingFor(1)).toBeUndefined();
    // 爱丽丝继续玩，鲍勃的回合由 AI 走
    const seq0 = g.history.length;
    for (let i = 0; i < 30 && !g.over; i++) {
      const d = g.pendingFor(0);
      if (d) playFor(t, a, 0);
      vi.advanceTimersByTime(5000);
    }
    const bobMoves = g.history.slice(seq0).filter((h) => h.seat === 1).length;
    expect(bobMoves).toBeGreaterThan(0);
    // 重连：交还操控
    const b2 = t.connect(BOB, {});
    expect(a.of('notice').some((n) => n.text === '鲍勃 回来了，交还操控')).toBe(true);
    expect(b2.last('room')!.room.seats[1]!.proxy).toBe(false);
    // 交还后 AI 不再替他选
    if (!g.over) {
      for (let i = 0; i < 40 && !g.pendingFor(1); i++) {
        if (g.pendingFor(0)) playFor(t, a, 0);
        vi.advanceTimersByTime(3000);
      }
      if (g.pendingFor(1)) {
        const n = g.history.length;
        vi.advanceTimersByTime(60000);
        expect(g.history.length).toBe(n);
      }
    }
  });

  it('DO 休眠唤醒后照样提示掉线托管', () => {
    const { t, a, b } = started({ turnTimeout: 0, reactTimeout: 0 });
    t.drop(b);
    vi.advanceTimersByTime(5000);
    // 没人说话，DO 休眠；闹钟到点时用存储重建再调 alarm
    const core = t.reload();
    vi.advanceTimersByTime(16000);
    core.alarm();
    expect(a.of('notice').some((n) => n.text === '鲍勃 掉线，AI 代打中')).toBe(true);
    // 再休眠一次：已经提示过的不重复提示，重连时照常交还
    const n = a.of('notice').length;
    t.reload().alarm();
    expect(a.of('notice').length).toBe(n);
    t.connect(BOB);
    expect(a.of('notice').some((x) => x.text === '鲍勃 回来了，交还操控')).toBe(true);
  });

  it('主决策超时由 AI 代选，所有人都能看到倒计时', () => {
    const { t, a, b } = started({ turnTimeout: 30, reactTimeout: 10 });
    const g = t.core.game!;
    const turn = a.last('turn')!;
    expect(turn.waits.map((w) => w.seat).sort()).toEqual([0, 1]);
    expect(turn.waits[0].deadline).toBe(turn.now + 30000);
    expect(b.last('turn')!.waits.length).toBe(2);
    // 爱丽丝选了，鲍勃一直不选
    playFor(t, a, 0);
    const stuck = g.pendingFor(1);
    expect(stuck).toBeTruthy();
    vi.advanceTimersByTime(29000);
    t.core.alarm();
    expect(g.pendingFor(1)).toBe(stuck);
    vi.advanceTimersByTime(1100);
    t.core.alarm();
    vi.advanceTimersByTime(10);
    // 超时的那一问已由 AI 代选（AI 的选择可能马上又引出鲍勃的下一问，所以不要求此刻没有待选）
    expect(g.pendingFor(1)).not.toBe(stuck);
    expect(a.of('notice').some((n) => n.text === '鲍勃 超时，由 AI 代选')).toBe(true);
  });

  it('可选响应类询问超时自动选默认的不发动', () => {
    const { t, a, b } = started({ turnTimeout: 0, reactTimeout: 10 });
    const g = t.core.game!;
    const socks = [a, b];
    // 两人按 AI 的选择推进，直到有人遇到响应类询问（重掷 / 施放 / 是否）
    let hit: { seat: number; v: Choice } | null = null;
    for (let i = 0; i < 3000 && !g.over && !hit; i++) {
      const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
      if (isResponse(d)) hit = { seat: d.seat, v: defaultResponse(d)! };
      else playFor(t, socks[d.seat], d.seat);
    }
    expect(hit).toBeTruthy();
    const n = g.history.length;
    const w = a.last('turn')!.waits.find((x) => x.seat === hit!.seat)!;
    expect(w.react).toBe(true);
    // 倒计时从骰子 / 翻牌动画放完后开始算
    expect(w.deadline! - Date.now()).toBeGreaterThanOrEqual(10000);
    vi.advanceTimersByTime(w.deadline! - Date.now() - 1000);
    t.core.alarm();
    expect(g.history.length).toBe(n);
    vi.advanceTimersByTime(1100);
    t.core.alarm();
    vi.advanceTimersByTime(10);
    expect(g.history[n]).toEqual({ seat: hit!.seat, v: hit!.v });
  });

  it('只有一位真人时不计时', () => {
    const t = setup({ turnTimeout: 30 });
    const a = t.connect(ALICE);
    t.send(a, { type: 'start' });
    const g = t.core.game!;
    vi.advanceTimersByTime(5000);
    const d = g.pendingFor(0);
    expect(d).toBeTruthy();
    expect(a.last('turn')!.waits.find((w) => w.seat === 0)!.deadline).toBeNull();
    vi.advanceTimersByTime(120000);
    t.core.alarm();
    expect(g.pendingFor(0)).toBe(d);
  });

  it('重连只补发缺的日志，并标记为补发', () => {
    const { t, a, b } = started({ turnTimeout: 0, reactTimeout: 0 });
    const g = t.core.game!;
    for (let i = 0; i < 6; i++) {
      const w = g.waiting.find((_, j) => g.answers[j] === undefined)!;
      playFor(t, w.seat === 0 ? a : b, w.seat);
    }
    const end = b.last('view')!.logEnd!;
    const seq = b.last('view')!.view.seq;
    const shown = b.of('view').reduce((n, m) => (m.logReset ? m.view.log.length : n + m.view.log.length), 0);
    t.drop(b);
    // 鲍勃不在的这几秒，爱丽丝接着走
    for (let i = 0; i < 6 && g.pendingFor(0); i++) playFor(t, a, 0);
    const b2 = t.connect(BOB, { log: end, seq });
    const v = b2.last('view')!;
    expect(v.catchup).toBe(true);
    expect(v.logReset).toBe(false);
    expect(v.logEnd).toBe(g.s.log.length);
    const full = t.core.game && (b2.of('view')[0].view.log.length + shown);
    // 补齐后与一次性拿完整日志的结果一样长
    const fresh = t.connect(BOB);
    expect(full).toBe(fresh.last('view')!.view.log.length);
    expect(fresh.last('view')!.logReset).toBe(true);
    // 对不上的位置（比服务器还长）就整份重发
    const bad = t.connect(BOB, { log: g.s.log.length + 5, seq });
    expect(bad.last('view')!.logReset).toBe(true);
  });

  it('房主让 AI 接管掉线的座位，对局结束写战绩', () => {
    const { t, a, b } = started({ turnTimeout: 0, reactTimeout: 0 });
    t.drop(b);
    t.send(a, { type: 'kick', seat: 1 });
    expect(t.core.meta!.seats[1]).toEqual({ kind: 'ai', name: '鲍勃' });
    // 回放用的名单不变
    expect(t.core.meta!.players![1]).toEqual({ name: '鲍勃', ai: false });
    const g = t.core.game!;
    for (let i = 0; i < 4000 && !g.over; i++) {
      if (g.pendingFor(0)) playFor(t, a, 0);
      vi.advanceTimersByTime(5000);
    }
    if (g.over) {
      expect(t.core.meta!.status).toBe('ended');
      expect(t.records.length).toBe(1);
      // 金冠币：只给还坐着的正式账号结算（被 AI 接管的鲍勃没有）；开局时的真人对手照算
      expect(t.records[0].coins?.map((c) => c.userId)).toEqual([ALICE.id]);
      expect(t.records[0].coins![0].input).toMatchObject({ humans: 1, opponents: 1, won: g.s.winner === 0 });
      expect(t.core.replayData()!.history.length).toBe(g.history.length);
    }
    expect(t.reload().game!.history.length).toBe(g.history.length);
  });
});
