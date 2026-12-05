// 版图风格（经典 / 晨雾 / 暖阳 / 秋色）的客户端行为：旧设置的迁移、游客与正式账号能选哪些、没解锁的退回晨雾、选画风时装备并切到重绘。
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { migratePrefs } from '../src/client/prefs-migrate';
import { DEFAULT_EQUIP, unlockedRewards, type CosmeticsMine } from '../src/shared/rewards';

describe('旧版图设置的迁移', () => {
  it('boardScene 去掉：经典占位换成开发模式的 boardPlaceholder，指定的候选不再保留', () => {
    const ph = migratePrefs({ boardStyle: 'redrawn', boardScene: 'classic' });
    expect(ph.changed).toBe(true);
    expect(ph.prefs).toEqual({ boardStyle: 'redrawn', boardPlaceholder: true });
    const a = migratePrefs({ boardStyle: 'redrawn', boardScene: 'scene-a' });
    expect(a.prefs).toEqual({ boardStyle: 'redrawn' });
    expect(migratePrefs({ boardStyle: 'classic', boardScene: undefined }).prefs).toEqual({ boardStyle: 'classic' });
  });
  it('不认识的 boardStyle 回到缺省的重绘；干净的设置不算改动', () => {
    const bad = migratePrefs({ boardStyle: 'warm' as unknown as 'redrawn' });
    expect(bad.changed).toBe(true);
    expect('boardStyle' in bad.prefs).toBe(false);
    expect(migratePrefs({ boardStyle: 'redrawn' }).changed).toBe(false);
    expect(migratePrefs({ boardStyle: 'classic', boardPlaceholder: true }).changed).toBe(false);
  });
});

describe('版图风格的选择（客户端）', () => {
  const mem = new Map<string, string>();
  const puts: unknown[] = [];
  let reject = false;
  let store: typeof import('../src/client/store');
  let cos: typeof import('../src/client/cosmetics/store');
  const mine = (ach: string[], board = 'mist'): CosmeticsMine => ({ equip: { ...DEFAULT_EQUIP, board }, unlocked: [...unlockedRewards(ach)], points: 0, played: [], charWins: {} });

  beforeAll(async () => {
    Object.assign(globalThis, {
      localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k), clear: () => mem.clear() },
      location: { hash: '' },
      window: { addEventListener: () => {}, innerWidth: 1280, innerHeight: 720 },
    });
    vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      if (path === '/api/cosmetics' && init?.method === 'PUT') {
        puts.push(body);
        if (reject) return new Response(JSON.stringify({ error: '还没解锁' }), { status: 403 });
        const cur = cos.cosMine.value!;
        return new Response(JSON.stringify({ ...cur, equip: { ...cur.equip, ...body } }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: '未登录' }), { status: 401 });
    });
    // 旧版存档：重绘 + 指定 C
    mem.set('tl.prefs.v1', JSON.stringify({ speed: 1, boardStyle: 'redrawn', boardScene: 'scene-c' }));
    store = await import('../src/client/store');
    cos = await import('../src/client/cosmetics/store');
  });
  afterAll(() => vi.unstubAllGlobals());

  it('旧存档读进来不报错：boardScene 被迁移掉，没登录时用晨雾', () => {
    expect(store.prefs.value.boardStyle).toBe('redrawn');
    expect('boardScene' in store.prefs.value).toBe(false);
    expect(JSON.parse(mem.get('tl.prefs.v1')!).boardScene).toBeUndefined();
    expect(cos.myBoardStyle.value).toBe('mist');
    expect(cos.myBoardScene.value).toBe('scene-b');
  });

  it('游客：经典和晨雾能选，暖阳 / 秋色锁着（悬停提示登录 + 获得条件）', async () => {
    store.me.value = { id: 'g_1', name: '游客0001', guest: true };
    expect(cos.BOARD_STYLES.map((b) => b.name)).toEqual(['经典', '晨雾', '暖阳', '秋色']);
    expect(cos.BOARD_STYLES.map((b) => cos.boardStyleOpen(b.key))).toEqual([true, true, false, false]);
    expect(cos.boardStyleLock('autumn')).toBe('登录正式账号后解锁【林地的终章】');
    expect(await cos.pickBoardStyle('autumn')).toBe(false);
    expect(store.prefs.value.boardStyle).toBe('redrawn');
    expect(await cos.pickBoardStyle('classic')).toBe(true);
    expect(cos.myBoardStyle.value).toBe('classic');
    expect(await cos.pickBoardStyle('mist')).toBe(true);
    expect(store.prefs.value.boardStyle).toBe('redrawn');
    expect(cos.myBoardStyle.value).toBe('mist');
    expect(puts).toEqual([]);
  });

  it('正式账号：解锁了才能选；选画风会装备到账号并切到重绘', async () => {
    store.me.value = { id: 'u_1', name: '甲', guest: false };
    cos.cosMine.value = mine(['end_woodland']);
    expect(cos.boardStyleOpen('autumn')).toBe(true);
    expect(cos.boardStyleOpen('warm')).toBe(false);
    expect(cos.boardStyleLock('warm')).toBe('解锁【四方游历】');
    store.setPrefs({ boardStyle: 'classic' });
    expect(await cos.pickBoardStyle('autumn')).toBe(true);
    expect(puts).toEqual([{ board: 'autumn' }]);
    expect(store.prefs.value.boardStyle).toBe('redrawn');
    expect(cos.myBoardStyle.value).toBe('autumn');
    expect(cos.myBoardScene.value).toBe('scene-c');
    // 已经装备着：不再发请求
    expect(await cos.pickBoardStyle('autumn')).toBe(true);
    expect(puts).toHaveLength(1);
  });

  it('服务端拒绝：装备换回来，版图风格不变', async () => {
    reject = true;
    store.setPrefs({ boardStyle: 'classic' });
    expect(await cos.pickBoardStyle('mist')).toBe(false);
    expect(cos.cosMine.value!.equip.board).toBe('autumn');
    expect(store.prefs.value.boardStyle).toBe('classic');
    reject = false;
  });

  it('存着没解锁的画风（比如装备数据过时）也退回晨雾；退出登录同样', () => {
    store.setPrefs({ boardStyle: 'redrawn' });
    cos.cosMine.value = mine([], 'warm');
    expect(cos.myBoardStyle.value).toBe('mist');
    expect(cos.myBoardScene.value).toBe('scene-b');
    cos.cosMine.value = mine(['regions_5'], 'warm');
    expect(cos.myBoardScene.value).toBe('scene-a');
    store.me.value = null;
    expect(cos.myBoardScene.value).toBe('scene-b');
  });
});
