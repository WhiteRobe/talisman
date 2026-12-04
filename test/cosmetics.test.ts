// 成就奖励（外观）：奖励定义、解锁计算、装备校验、接口、房间里的座位外观同步，以及“成就只在登录正式账号后开启”的客户端行为。
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ACH, ACHIEVEMENTS, TOTAL_POINTS } from '../src/shared/achievements';
import { SCENE_IDS } from '../src/client/game/board-art';
import {
  BOARD_SCENE, DEFAULT_EQUIP, KINDS, POINT_TIERS, REWARD, REWARDS, applyEquip, boardSceneOf, cleanLook, normalizeEquip, publicLook, sourceText, unlockedRewards, type EquipCtx,
} from '../src/shared/rewards';
import { CHARACTER } from '../src/data';
import { LocalDb } from '../src/local/store';
import { handleApi, type Backend } from '../src/server/api';
import { signSession } from '../src/server/auth';
import { seatLookOf } from '../src/server/cosmetics';
import { RoomCore, sanitizeConfig, type Attach, type Meta, type RoomHost, type RoomSock, type RoomStore, type Runtime } from '../src/server/room';
import { DEFAULT_OPTIONS, type Choice } from '../src/engine/types';
import type { RoomSummary, ServerMsg } from '../src/shared/protocol';
import type { GameView } from '../src/engine/view';
import { blankTally } from '../src/engine/tally';

const ctx = (ach: string[], totals: Record<string, number> = {}, played: string[] = []): EquipCtx => ({ unlocked: unlockedRewards(ach, totals), played: new Set(played) });

describe('奖励定义', () => {
  it('id 唯一；每类都有且只有一个默认外观（称号可以不戴，没有默认）', () => {
    expect(new Set(REWARDS.map((r) => r.id)).size).toBe(REWARDS.length);
    for (const k of KINDS) {
      const base = REWARDS.filter((r) => r.kind === k && r.base);
      expect(base.length, k).toBe(k === 'title' || k === 'portrait' ? 0 : 1);
      if (k !== 'title' && k !== 'portrait') expect(DEFAULT_EQUIP[k], k).toBe(base[0].key);
    }
    // 用户点名的几类都齐
    for (const id of ['dice:ivory', 'dice:ebony', 'dice:bloodmoon', 'dice:frost', 'dice:dragon', 'dice:bone', 'dice:gold', 'base:wood', 'base:brass', 'base:silver', 'base:gold', 'base:dragon', 'base:nether',
      'frame:parchment', 'frame:gilded', 'frame:runic', 'frame:crown', 'title:dragonslayer', 'title:undying', 'title:veteran', 'title:toad_king', 'title:collector',
      'finale:gold', 'finale:fire', 'finale:stars', 'finale:dragon', 'back:gilded', 'back:bloodmoon', 'back:frost', 'back:dragon', 'back:nether',
      'kill:shatter', 'kill:ash', 'kill:ice', 'kill:soul', 'hit:sparks', 'hit:blood', 'hit:gold']) expect(REWARD[id], id).toBeTruthy();
  });

  it('每件非默认奖励都有获得方式；成就里写的奖励都存在；替换立绘的角色都存在', () => {
    for (const a of ACHIEVEMENTS) for (const id of a.reward ?? []) expect(REWARD[id], `${a.id} → ${id}`).toBeTruthy();
    for (const r of REWARDS) expect(sourceText(r.id), r.id).not.toBe('');
    for (const r of REWARDS.filter((x) => x.kind === 'portrait')) {
      expect(CHARACTER[r.char!], r.id).toBeTruthy();
      expect(r.key).toBe(`${r.char}_${r.variant}`);
    }
    expect(ACH.dragon_king.reward).toEqual(['dice:dragon', 'title:dragonslayer']);
    expect(ACH.toad_win.reward).toContain('title:toad_king');
  });

  it('待生图条目：称号徽章、卡背主题纹理、龙纹底座、替换立绘都有提示词', () => {
    const ui = JSON.parse(readFileSync('scripts/artgen/ui-assets.json', 'utf8')) as { kinds: Record<string, unknown>; items: { kind: string; id: string }[] };
    const has = (k: string, id: string) => ui.items.some((x) => x.kind === k && x.id === id);
    expect(ui.kinds.badges && ui.kinds.textures).toBeTruthy();
    for (const r of REWARDS.filter((x) => x.kind === 'title')) expect(has('badges', `title_${r.key}`), r.id).toBe(true);
    for (const r of REWARDS.filter((x) => x.kind === 'back' && !x.base)) expect(has('textures', `back_${r.key}`), r.id).toBe(true);
    expect(has('textures', 'base_dragon') && has('badges', 'frame_crown')).toBe(true);
    const pr = JSON.parse(readFileSync('scripts/artgen/prompts.json', 'utf8')) as { items: { kind: string; id: string }[] };
    for (const r of REWARDS.filter((x) => x.kind === 'portrait')) expect(pr.items.some((x) => x.kind === 'characters' && x.id === r.key), r.id).toBe(true);
  });

  it('点数档位：递增、都在总分之内', () => {
    const pts = POINT_TIERS.map((t) => t.points);
    expect(pts).toEqual([100, 300, 600, 1000, 1600, 2200]);
    expect(TOTAL_POINTS).toBe(2525);
    expect(Math.max(...pts)).toBeLessThan(TOTAL_POINTS);
  });
});

describe('奖励解锁计算', () => {
  it('默认外观人人都有；成就直接解锁；点数到档解锁', () => {
    const none = unlockedRewards([]);
    expect(none.has('dice:ivory') && none.has('base:wood') && none.has('finale:gold')).toBe(true);
    expect(none.has('dice:dragon')).toBe(false);
    const u = unlockedRewards(['dragon_king', 'toad_win']);
    expect(u.has('dice:dragon') && u.has('title:dragonslayer') && u.has('title:toad_king')).toBe(true);
    // 屠龙王 50 + 呱呱凯旋 50 = 100：到第一档
    expect(u.has('dice:ebony') && u.has('base:brass')).toBe(true);
    expect(u.has('base:silver')).toBe(false);
    expect(unlockedRewards(['dragon_king']).has('dice:ebony')).toBe(false);
    // 不认识的成就不算点数
    expect(unlockedRewards(['nope', 'dragon_king']).has('dice:ebony')).toBe(false);
  });

  it('全部成就：所有成就 / 点数奖励都解锁；替换立绘看按角色的胜场', () => {
    const all = unlockedRewards(ACHIEVEMENTS.map((a) => a.id));
    // 商店专属款只能用金冠币买，成就解锁不了（见 test/shop.test.ts）
    for (const r of REWARDS.filter((x) => x.kind !== 'portrait' && !x.shop)) expect(all.has(r.id), r.id).toBe(true);
    expect(all.has('portrait:warrior_scarred')).toBe(false);
    const w = unlockedRewards([], { 'charwin:warrior': 3 });
    expect(w.has('portrait:warrior_scarred')).toBe(true);
    expect(w.has('portrait:warrior_gold')).toBe(false);
    expect(unlockedRewards([], { 'charwin:warrior': 6 }).has('portrait:warrior_gold')).toBe(true);
    expect(sourceText('portrait:warrior_scarred')).toBe('用战士赢下 3 局');
    expect(sourceText('base:silver')).toBe('成就点数达到 300');
    expect(sourceText('dice:dragon')).toBe('解锁【屠龙王】');
    // 隐藏成就没解锁前不透露名字
    expect(sourceText('title:toad_king')).toBe('解锁一个隐藏成就');
    expect(sourceText('title:toad_king', () => true)).toBe('解锁【呱呱凯旋】');
  });
});

describe('装备校验', () => {
  it('只能装备已解锁的；不认识的报错；称号可以摘掉', () => {
    const c = ctx(['dragon_king']);
    expect(applyEquip(DEFAULT_EQUIP, { dice: 'dragon', title: 'dragonslayer' }, c)).toMatchObject({ dice: 'dragon', title: 'dragonslayer', base: 'wood' });
    expect(applyEquip(DEFAULT_EQUIP, { dice: 'gold' }, c)).toMatch(/^还没解锁【黄金】：成就点数达到 600/);
    expect(applyEquip(DEFAULT_EQUIP, { dice: 'nope' }, c)).toBe('没有这件奖励');
    expect(applyEquip(DEFAULT_EQUIP, { dice: 3 }, c)).toBe('格式不对');
    expect(applyEquip({ ...DEFAULT_EQUIP, title: 'dragonslayer' }, { title: '' }, c)).toMatchObject({ title: '' });
    // 默认外观随时可以换回去
    expect(applyEquip({ ...DEFAULT_EQUIP, dice: 'dragon' }, { dice: 'ivory' }, c)).toMatchObject({ dice: 'ivory' });
    // 不认识的字段忽略
    expect(applyEquip(DEFAULT_EQUIP, { hack: 1 }, c)).toEqual(DEFAULT_EQUIP);
  });

  it('替换立绘按角色单独选；头像只能选玩过的角色或解锁的立绘', () => {
    const c = ctx([], { 'charwin:warrior': 3 }, ['warrior', 'elf']);
    const e = applyEquip(DEFAULT_EQUIP, { art: { warrior: 'scarred' }, avatar: 'char:elf' }, c);
    expect(e).toMatchObject({ art: { warrior: 'scarred' }, avatar: 'char:elf' });
    expect(applyEquip(DEFAULT_EQUIP, { art: { elf: 'night' } }, c)).toMatch(/^还没解锁【精灵·夜战版】/);
    expect(applyEquip(DEFAULT_EQUIP, { art: { elf: 'scarred' } }, c)).toBe('没有这张立绘');
    expect(applyEquip(DEFAULT_EQUIP, { avatar: 'char:troll' }, c)).toBe('还没玩过这个角色，不能当头像');
    expect(applyEquip(DEFAULT_EQUIP, { avatar: 'portrait:warrior_scarred' }, c)).toMatchObject({ avatar: 'portrait:warrior_scarred' });
    expect(applyEquip(DEFAULT_EQUIP, { avatar: 'portrait:elf_night' }, c)).toBe('还没解锁这张立绘');
    // 换回默认立绘
    expect(applyEquip(e as typeof DEFAULT_EQUIP, { art: { warrior: '' } }, c)).toMatchObject({ art: {} });
  });

  it('读出来的装备不可信：没解锁的换回默认', () => {
    const e = normalizeEquip({ dice: 'gold', base: 'brass', title: 'dragonslayer', art: { warrior: 'gold', elf: 'x' }, avatar: 'char:troll' }, ctx(['dragon_king', 'toad_win']));
    expect(e).toEqual({ ...DEFAULT_EQUIP, base: 'brass', title: 'dragonslayer', art: {}, avatar: '' });
    expect(normalizeEquip(null, ctx([]))).toEqual(DEFAULT_EQUIP);
  });

  it('座位外观：只发称号、边框、底座、立绘、头像、头像框、名字颜色，默认的不发；收到的不认识就丢掉', () => {
    expect(publicLook(DEFAULT_EQUIP)).toEqual({});
    const look = publicLook({ ...DEFAULT_EQUIP, dice: 'gold', title: 'veteran', frame: 'crown', base: 'nether', art: { warrior: 'scarred' }, avatar: 'char:elf', avframe: 'flame', name: 'gold' });
    expect(look).toEqual({ title: 'veteran', frame: 'crown', base: 'nether', art: { warrior: 'scarred' }, avatar: 'char:elf', avframe: 'flame', name: 'gold' });
    expect(cleanLook(look)).toEqual(look);
    expect(cleanLook({ title: 'nope', frame: 'crown', art: { warrior: 'zzz' }, avatar: 'http://x', name: '<b>' })).toEqual({ frame: 'crown' });
    expect(cleanLook(null)).toBeUndefined();
  });
});

describe('版图画风（重绘版图的三张风景）', () => {
  it('三档：晨雾默认（人人都有），暖阳挂【四方游历】，秋色挂【林地的终章】；分别对应 B / A / C', () => {
    expect(REWARDS.filter((r) => r.kind === 'board').map((r) => [r.key, r.name, !!r.base])).toEqual([['mist', '晨雾', true], ['warm', '暖阳', false], ['autumn', '秋色', false]]);
    expect(DEFAULT_EQUIP.board).toBe('mist');
    expect(BOARD_SCENE).toEqual({ warm: 'scene-a', mist: 'scene-b', autumn: 'scene-c' });
    for (const id of Object.values(BOARD_SCENE)) expect(SCENE_IDS as readonly string[]).toContain(id);
    expect(ACH.regions_5.reward).toEqual(['title:wanderer', 'board:warm']);
    expect(ACH.end_woodland.reward).toEqual(['board:autumn']);
    // 两个都是银牌（难度中等），都不是隐藏成就：没解锁时锁定提示直接写出成就名
    expect([ACH.regions_5.rarity, ACH.end_woodland.rarity]).toEqual(['silver', 'silver']);
    expect(sourceText('board:mist')).toBe('默认外观');
    expect(sourceText('board:autumn')).toBe('解锁【林地的终章】');
    expect(sourceText('board:warm')).toBe('解锁【四方游历】');
    expect(ACH.regions_5.hidden).toBeFalsy();
  });

  it('解锁与装备：没解锁的装不上，解锁后能装；读出来没解锁的退回晨雾', () => {
    expect(unlockedRewards([]).has('board:mist')).toBe(true);
    expect(unlockedRewards([]).has('board:warm')).toBe(false);
    const u = unlockedRewards(['regions_5', 'end_woodland']);
    expect(u.has('board:warm') && u.has('board:autumn')).toBe(true);
    expect(applyEquip(DEFAULT_EQUIP, { board: 'warm' }, ctx([]))).toMatch(/^还没解锁【暖阳】/);
    expect(applyEquip(DEFAULT_EQUIP, { board: 'autumn' }, ctx(['end_woodland']))).toMatchObject({ board: 'autumn' });
    expect(applyEquip(DEFAULT_EQUIP, { board: 'classic' }, ctx([]))).toBe('没有这件奖励');
    expect(normalizeEquip({ board: 'warm' }, ctx([])).board).toBe('mist');
    expect(normalizeEquip({ board: 'warm' }, ctx(['regions_5'])).board).toBe('warm');
    // 只影响自己看到的画面：不发给房间
    expect(publicLook({ ...DEFAULT_EQUIP, board: 'autumn' })).toEqual({});
  });

  it('实际用哪张风景：没解锁 / 不认识的一律退回 B', () => {
    expect(boardSceneOf(undefined)).toBe('scene-b');
    expect(boardSceneOf('mist')).toBe('scene-b');
    expect(boardSceneOf('warm')).toBe('scene-b');
    expect(boardSceneOf('warm', new Set(['board:warm']))).toBe('scene-a');
    expect(boardSceneOf('autumn', unlockedRewards(['end_woodland']))).toBe('scene-c');
    expect(boardSceneOf('autumn', unlockedRewards(['regions_5']))).toBe('scene-b');
    expect(boardSceneOf('scene-a', new Set(['board:scene-a']))).toBe('scene-b');
  });
});

// ---------- 接口：本地 node:sqlite 当 D1 ----------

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

describe('外观接口', () => {
  const U = { id: 'u_a', name: '甲', guest: false };
  const G = { id: 'g_x', name: '游客0001', guest: true };

  it('没登录 401，游客 403（成就和外观都不收）', async () => {
    const b = backend(new LocalDb(':memory:', 'migrations'));
    expect((await call(b, 'GET', '/api/cosmetics', null)).status).toBe(401);
    expect((await call(b, 'GET', '/api/cosmetics', G)).status).toBe(403);
    expect((await call(b, 'PUT', '/api/cosmetics', G, { dice: 'ivory' })).status).toBe(403);
    expect((await call(b, 'POST', '/api/achievements', G, { unlocks: [{ id: 'first_fight', at: 1 }] })).status).toBe(403);
    expect((await call(b, 'GET', '/api/achievements', G)).status).toBe(403);
  });

  it('服务端按已解锁的成就判断能装备什么，装备存到账号', async () => {
    const db = new LocalDb(':memory:', 'migrations');
    const b = backend(db);
    const first = await call(b, 'GET', '/api/cosmetics', U);
    expect(first.status).toBe(200);
    expect(first.data.equip).toEqual(DEFAULT_EQUIP);
    expect(first.data.points).toBe(0);
    // 没解锁：403
    const bad = await call(b, 'PUT', '/api/cosmetics', U, { dice: 'dragon' });
    expect(bad.status).toBe(403);
    expect(String(bad.data.error)).toContain('屠龙王');
    expect((await call(b, 'PUT', '/api/cosmetics', U, { dice: 'nope' })).status).toBe(400);
    // 解锁屠龙王 + 呱呱凯旋（100 点），用战士赢 3 局，玩过精灵
    await call(b, 'POST', '/api/achievements', U, {
      unlocks: [{ id: 'dragon_king', at: 1 }, { id: 'toad_win', at: 2 }],
      progress: [1, 2, 3].map((i) => ({ counter: 'charwin:warrior', event: `o:g${i}`, amount: 1 })).concat([{ counter: 'chars', event: 'elf', amount: 1 }]),
    });
    const mine = await call(b, 'GET', '/api/cosmetics', U);
    expect(mine.data.points).toBe(100);
    expect(mine.data.unlocked).toEqual(expect.arrayContaining(['dice:dragon', 'title:dragonslayer', 'title:toad_king', 'dice:ebony', 'base:brass', 'portrait:warrior_scarred']));
    expect(mine.data.played).toEqual(['elf']);
    expect(mine.data.charWins).toEqual({ warrior: 3 });
    const ok = await call(b, 'PUT', '/api/cosmetics', U, { dice: 'dragon', title: 'toad_king', base: 'brass', art: { warrior: 'scarred' }, avatar: 'char:elf' });
    expect(ok.status).toBe(200);
    // 再改一类，其他的保留
    await call(b, 'PUT', '/api/cosmetics', U, { title: 'dragonslayer' });
    const again = await call(b, 'GET', '/api/cosmetics', U);
    expect(again.data.equip).toMatchObject({ dice: 'dragon', title: 'dragonslayer', base: 'brass', art: { warrior: 'scarred' }, avatar: 'char:elf' });
    // 发给房间的座位外观：骰子不在里面
    expect(await seatLookOf(db.app, U.id)).toEqual({ title: 'dragonslayer', base: 'brass', art: { warrior: 'scarred' }, avatar: 'char:elf' });
    // 版图画风：解锁【四方游历】后能装暖阳，装备存到账号（不需要新表，装备整份存在 cosmetics.equip 里）
    expect((await call(b, 'PUT', '/api/cosmetics', U, { board: 'warm' })).status).toBe(403);
    await call(b, 'POST', '/api/achievements', U, { unlocks: [{ id: 'regions_5', at: 3 }] });
    expect((await call(b, 'PUT', '/api/cosmetics', U, { board: 'warm' })).status).toBe(200);
    expect((await call(b, 'GET', '/api/cosmetics', U)).data.equip).toMatchObject({ board: 'warm', dice: 'dragon' });
    expect(await seatLookOf(db.app, U.id)).toEqual({ title: 'dragonslayer', base: 'brass', art: { warrior: 'scarred' }, avatar: 'char:elf' });
    // 别人的账号还是默认
    expect((await call(b, 'GET', '/api/cosmetics', { id: 'u_b', name: '乙', guest: false })).data.equip).toEqual(DEFAULT_EQUIP);
    expect(await seatLookOf(db.app, 'u_b')).toBeUndefined();
  });
});

// ---------- 房间：座位外观随座位信息同步 ----------

class MemStore implements RoomStore {
  meta: Meta | null = null;
  load() { return { meta: this.meta && structuredClone(this.meta), rt: null as Runtime | null, moves: [] as { seat: number; v: Choice }[] }; }
  saveMeta(m: Meta) { this.meta = structuredClone(m); }
  saveRuntime() {}
  putMove() {}
  clearMoves() {}
  truncateMoves() {}
}
class FakeSock implements RoomSock {
  msgs: ServerMsg[] = [];
  constructor(private att: Attach) {}
  send(d: string) { this.msgs.push(JSON.parse(d)); }
  getAtt() { return this.att; }
  setAtt(a: Attach) { this.att = a; }
  room() { return this.msgs.filter((m): m is Extract<ServerMsg, { type: 'room' }> => m.type === 'room').at(-1)!; }
}

describe('房间里的座位外观', () => {
  it('入座 / 重连时带上各自的外观，所有人都收到；游客的不收；大厅里有房主的外观', () => {
    const socks = new Set<FakeSock>();
    const lobby: RoomSummary[] = [];
    const host: RoomHost = { store: new MemStore(), sockets: () => [...socks], wakeAt: () => {}, lobby: (s) => lobby.push(s), record: () => {}, settings: { aiDelayMs: 10, offlineProxyMs: 20000 } };
    const core = new RoomCore(host);
    const A = { id: 'u_a', name: '甲', guest: false };
    const B = { id: 'u_b', name: '乙', guest: false };
    const G = { id: 'g_c', name: '游客', guest: true };
    core.init({ id: 'r1', code: 'ABCDEF', name: '房', private: false, host: A, config: sanitizeConfig({ options: { ...DEFAULT_OPTIONS }, seats: 3, fillAi: true }) });
    const join = (u: typeof A, look?: object) => {
      const s = new FakeSock(core.accept(u, look as never)!);
      socks.add(s);
      core.opened(s);
      return s;
    };
    const a = join(A, { title: 'dragonslayer', frame: 'crown' });
    const b = join(B, { avatar: 'char:elf', name: 'gold' });
    join(G, { title: 'veteran' });
    const seats = a.room().room.seats;
    expect(seats[0]?.look).toEqual({ title: 'dragonslayer', frame: 'crown' });
    expect(seats[1]?.look).toEqual({ avatar: 'char:elf', name: 'gold' });
    expect(seats[2]?.look).toBeUndefined();
    expect(b.room().room.seats[0]?.look).toEqual({ title: 'dragonslayer', frame: 'crown' });
    expect(lobby.at(-1)?.hostLook).toEqual({ title: 'dragonslayer', frame: 'crown' });
    // 换了装备再连上：刷新
    join(A, { title: 'veteran' });
    expect(b.room().room.seats[0]?.look).toEqual({ title: 'veteran' });
    expect(lobby.at(-1)?.hostLook).toEqual({ title: 'veteran' });
  });
});

// ---------- 客户端：没登录 / 游客不检测、不弹提示、不写本地；正式账号以服务端为准 ----------

describe('成就只在登录正式账号后开启（客户端）', () => {
  const mem = new Map<string, string>();
  const calls: { method: string; path: string; body?: unknown }[] = [];
  let server: { unlocks: Record<string, number>; totals: Record<string, number> } = { unlocks: { first_crown: 5 }, totals: {} };
  let ach: typeof import('../src/client/achievements/store');
  let store: typeof import('../src/client/store');

  beforeAll(async () => {
    Object.assign(globalThis, {
      localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k), clear: () => mem.clear() },
      location: { hash: '' },
      window: { addEventListener: () => {}, innerWidth: 1280, innerHeight: 720 },
    });
    vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, path, body });
      let data: unknown = { error: '未登录' };
      let status = 401;
      if (path === '/api/achievements') {
        status = 200;
        if (method === 'POST') for (const u of (body as { unlocks: { id: string; at: number }[] }).unlocks) server.unlocks[u.id] ??= u.at;
        data = server;
      }
      return new Response(JSON.stringify(data), { status });
    });
    // 旧版本留下的本地游客记录：要被清掉
    mem.set('tl.ach.v1', JSON.stringify({ v: 1, unlocks: { first_fight: 1 } }));
    store = await import('../src/client/store');
    ach = await import('../src/client/achievements/store');
    vi.useFakeTimers();
  });
  afterAll(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const view = (wins: number) => ({
    phase: 'play', players: [{ seat: 0, name: '甲', char: 'warrior', used: ['warrior'], space: 'o0', out: false, toad: 0, objects: [], followers: [] }],
    tally: [{ ...blankTally(), wins, hurt: 1 }], log: [],
  }) as unknown as GameView;

  it('游客：不检测、不上报、不弹提示、不写本地；旧的本地记录被清掉', async () => {
    store.me.value = { id: 'g_1', name: '游客0001', guest: true };
    ach.initAch();
    expect(mem.has('tl.ach.v1')).toBe(false);
    const tr = ach.sessionTracker('o:x');
    tr.feed(view(1), [], [0]);
    ach.recordAch({ unlocks: [{ id: 'first_fight', at: 1 }], progress: [] });
    await vi.advanceTimersByTimeAsync(3000);
    expect(calls.filter((c) => c.path.startsWith('/api/achievements'))).toEqual([]);
    expect(ach.achPopups.value).toEqual([]);
    expect(ach.achMine.value).toBeNull();
    expect([...mem.keys()].filter((k) => k.startsWith('tl.ach'))).toEqual([]);
  });

  it('没登录也一样', async () => {
    store.me.value = null;
    ach.sessionTracker('o:y').feed(view(1), [], [0]);
    await vi.advanceTimersByTimeAsync(3000);
    expect(calls.filter((c) => c.path.startsWith('/api/achievements'))).toEqual([]);
  });

  it('正式账号：先拉账号上的成就，局内检测到的上报给当前账号，只弹服务端确认的新解锁', async () => {
    store.me.value = { id: 'u_1', name: '甲', guest: false };
    await vi.advanceTimersByTimeAsync(10);
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual(['GET /api/achievements']);
    expect(ach.achMine.value?.unlocks).toEqual({ first_crown: 5 });
    // 已经解锁过的不再上报、不弹
    const tr = ach.sessionTracker('o:z');
    tr.feed(view(1), [{ t: '移动', kind: 'move', seat: 0, space: 'crown' }], [0]);
    await vi.advanceTimersByTimeAsync(2000);
    const post = calls.find((c) => c.method === 'POST')!;
    expect((post.body as { unlocks: { id: string }[] }).unlocks.map((u) => u.id)).toEqual(['first_fight']);
    expect(ach.achPopups.value.map((p) => p.id)).toEqual(['first_fight']);
    expect([...mem.keys()].filter((k) => k.startsWith('tl.ach'))).toEqual([]);
  });

  it('退出登录：清空账号上的成就，之后不再上报', async () => {
    store.me.value = null;
    const n = calls.length;
    ach.recordAch({ unlocks: [{ id: 'clutch', at: 1 }], progress: [] });
    await vi.advanceTimersByTimeAsync(3000);
    expect(ach.achMine.value).toBeNull();
    expect(calls.length).toBe(n);
  });
});
