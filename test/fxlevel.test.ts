import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { fxFromAmbient, migratePrefs } from '../src/client/prefs-migrate';
import { DEFAULT_ASK, autoSingle } from '../src/client/game/autoskip';
import type { Decision, LogEntry } from '../src/engine/types';
import type { FxPrefs } from '../src/client/fxlevel';

type P = { ambient?: 'full' | 'lite' | 'off'; fx?: FxPrefs };

// store.ts 在模块顶层读 localStorage、location 并监听 hashchange：先装上最小的浏览器替身，再动态导入
const mem = new Map<string, string>();
const ls = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
};
Object.assign(globalThis, { localStorage: ls, location: { hash: '' }, window: { addEventListener: () => {}, innerWidth: 1280, innerHeight: 720 } });

// 旧版存档：环境特效“关”、倍速 ×2
mem.set('tl.prefs.v1', JSON.stringify({ speed: 0.5, ambient: 'off', tokenStyle: 'disc' }));

let store: typeof import('../src/client/store');
let fx: typeof import('../src/client/fxlevel');
let timing: typeof import('../src/client/game/fx/timing');
beforeAll(async () => {
  store = await import('../src/client/store');
  fx = await import('../src/client/fxlevel');
  timing = await import('../src/client/game/fx/timing');
});

describe('偏好设置迁移（纯函数）', () => {
  it('旧的 ambient 换成 fx，然后去掉', () => {
    const off = migratePrefs<P>({ ambient: 'off' });
    expect(off.changed).toBe(true);
    expect(off.prefs).toEqual({ fx: { anim: 1, vfx: 1, items: { ambient: 0, night: 0 } } });
    expect(migratePrefs<P>({ ambient: 'lite' }).prefs.fx).toEqual({ anim: 1, vfx: 1, items: { ambient: 0.4 } });
    expect(migratePrefs<P>({ ambient: 'full' }).prefs.fx).toEqual({ anim: 1, vfx: 1, items: {} });
  });

  it('已经有 fx 时以 fx 为准，ambient 直接丢掉', () => {
    const r = migratePrefs<P>({ ambient: 'off', fx: { anim: 0.5, vfx: 1, items: { dice: 0 } } });
    expect(r.prefs).toEqual({ fx: { anim: 0.5, vfx: 1, items: { dice: 0 } } });
    expect('ambient' in r.prefs).toBe(false);
  });

  it('fx 里的数值夹到 0–1，坏值丢掉；干净的设置不算改动', () => {
    const bad = migratePrefs({ fx: { anim: 3, vfx: -1, items: { dice: 2, shake: 'x' as unknown as number, glow: 0.5 } } });
    expect(bad.changed).toBe(true);
    expect(bad.prefs.fx).toEqual({ anim: 1, vfx: 0, items: { dice: 1, glow: 0.5 } });
    const ok = migratePrefs({ fx: { anim: 0.6, vfx: 0.3, items: { shake: 0 } } });
    expect(ok.changed).toBe(false);
  });

  it('fxFromAmbient 与 fxPrefs 的兼容读取一致', () => {
    expect(fxFromAmbient(undefined)).toEqual({ anim: 1, vfx: 1, items: {} });
  });
});

describe('store 读取时迁移', () => {
  it('启动时把旧存档迁移好并写回', () => {
    const p = store.prefs.value;
    expect(p.ambient).toBeUndefined();
    expect(p.fx?.items).toEqual({ ambient: 0, night: 0 });
    expect(p.speed).toBe(0.5);
    expect(p.tokenStyle).toBe('disc');
    const saved = JSON.parse(mem.get('tl.prefs.v1')!);
    expect(saved.ambient).toBeUndefined();
    expect(saved.fx.items.night).toBe(0);
  });
});

describe('fxLevel', () => {
  beforeEach(() => store.setPrefs({ speed: 1, turbo: false, fx: undefined, ambient: undefined }));

  it('缺省就是 FX_DEFAULT（标准预设）', () => {
    for (const k of Object.keys(fx.FX_DEFAULT) as (keyof typeof fx.FX_DEFAULT)[]) expect(fx.fxLevel(k)).toBeCloseTo(fx.FX_DEFAULT[k]);
    expect(fx.fxPresetOf()).toBe('standard');
  });

  it('分项 × 大类总强度，夹在 0–1', () => {
    fx.setFx({ anim: 0.5, items: { dice: 0.8 } });
    expect(fx.fxLevel('dice')).toBeCloseTo(0.4);
    expect(fx.fxLevel('ambient')).toBe(1);
    fx.setFx({ vfx: 0.5, items: { glow: 1 } });
    expect(fx.fxLevel('glow')).toBeCloseTo(0.5);
    expect(fx.fxOn('dice')).toBe(true);
    fx.setFx({ items: { dice: 0 } });
    expect(fx.fxOn('dice')).toBe(false);
  });

  it('倍速“关”时动画类恒为 0，特效类不受影响', () => {
    store.setPrefs({ speed: 0 });
    expect(fx.fxLevel('dice')).toBe(0);
    expect(fx.fxLevel('fight')).toBe(0);
    expect(fx.fightTier()).toBe('off');
    expect(fx.fxLevel('ambient')).toBe(1);
  });

  it('没有 fx 时兼容旧的 ambient', () => {
    store.setPrefs({ ambient: 'lite' });
    expect(fx.fxLevel('ambient')).toBeCloseTo(0.4);
    store.setPrefs({ ambient: 'off' });
    expect(fx.fxLevel('night')).toBe(0);
    // 设置面板一改就迁移成 fx，ambient 去掉
    fx.setFx({ items: { dice: 0.5 } });
    expect(store.prefs.value.ambient).toBeUndefined();
    expect(fx.fxLevel('night')).toBe(0);
  });

  it('一键预设整套替换，能认出当前是哪个预设', () => {
    fx.setFx({ items: { dice: 0.1 } });
    fx.applyFxPreset('perf');
    expect(fx.fxPresetOf()).toBe('perf');
    expect(fx.fxLevel('dice')).toBeCloseTo(0.6);
    expect(fx.fxLevel('shake')).toBe(0);
    expect(fx.fightTier()).toBe('simple');
    fx.applyFxPreset('lavish');
    expect(fx.fxPresetOf()).toBe('lavish');
    expect(fx.fxLevel('shake')).toBe(1);
    expect(fx.fightTier()).toBe('cinema');
    fx.setFx({ items: { glow: 0.3 } });
    expect(fx.fxPresetOf()).toBeNull();
  });

  it('战斗四档：按总强度反推分项，实际强度落在这一档', () => {
    for (const total of [1, 0.9, 0.6, 0.3]) {
      fx.setFx({ anim: total });
      for (const [t] of fx.FIGHT_TIERS) {
        // 总强度不够的档位在面板上是禁用的
        if (total < fx.FIGHT_TIER_MIN[t]) continue;
        fx.setFightTier(t);
        expect(fx.fightTier(), `${total} ${t}`).toBe(t);
      }
    }
  });

  it('恢复默认只动一类', () => {
    fx.setFx({ anim: 0.3, vfx: 0.4, items: { dice: 0, glow: 0 } });
    fx.resetFx('anim');
    expect(fx.fxPrefs()).toEqual({ anim: 1, vfx: 0.4, items: { glow: 0 } });
    fx.resetFx('vfx');
    expect(fx.fxPrefs()).toEqual({ anim: 1, vfx: 1, items: {} });
  });
});

describe('时间表跟着开关和档位走（Board 的队列和单机 AI 的等待同出这里）', () => {
  const roll = (seat = 0): LogEntry => ({ kind: 'roll', t: '掷骰', seat, dice: [4] } as LogEntry);
  const fight = (): LogEntry => ({ kind: 'info', t: '战斗', seat: 0, fight: { psychic: false, result: 'win', a: { name: 'A', base: 3, total: 7, roll: [4] }, b: { name: 'B', base: 3, total: 5, roll: [2] } } } as unknown as LogEntry);
  const move = (): LogEntry => ({ kind: 'move', t: '移动', seat: 0, space: 'o1' } as LogEntry);
  const log = [roll(), fight(), move()];
  beforeEach(() => store.setPrefs({ speed: 1, turbo: false, fx: undefined, ambient: undefined }));

  it('标准：掷骰 + 电影档战斗 + 走格', () => {
    const plan = timing.planFx(log, 0);
    expect(plan.map((f) => f.kind)).toEqual(['dice', 'fight']);
    expect(plan[1]).toMatchObject({ tier: 'cinema', ms: timing.FIGHT_T.end });
    expect(timing.fxTime(log, 0)).toBe(timing.DICE_MS + timing.FIGHT_T.end + timing.MOVE_MS);
  });

  it('关掉掷骰和棋子移动：不排队、AI 不干等', () => {
    fx.setFx({ items: { dice: 0, token: 0 } });
    expect(timing.planFx(log, 0).map((f) => f.kind)).toEqual(['fight']);
    expect(timing.fxTime(log, 0)).toBe(timing.FIGHT_T.end);
  });

  it('战斗档位决定时长；关掉时不排队', () => {
    fx.setFightTier('standard');
    expect(timing.planFx(log, 0)[1]).toMatchObject({ tier: 'standard', ms: timing.FIGHT_T.end * timing.FIGHT_STD });
    fx.setFightTier('simple');
    expect(timing.planFx(log, 0)[1]).toMatchObject({ tier: 'simple', ms: timing.FIGHT_SIMPLE.end });
    fx.setFightTier('off');
    expect(timing.planFx(log, 0).some((f) => f.kind === 'fight')).toBe(false);
  });

  it('fightTimes 各档的节点都在结束之前', () => {
    for (const t of ['cinema', 'standard', 'simple'] as const) {
      const T = timing.fightTimes(true, t);
      expect(T.result).toBeLessThan(T.end);
      expect(T.total).toBeLessThanOrEqual(T.result);
    }
  });

  it('倍速：时长乘倍速；关动画时为 0', () => {
    store.setPrefs({ speed: 0.5 });
    expect(timing.fxTime(log, 0)).toBe((timing.DICE_MS + timing.FIGHT_T.end + timing.MOVE_MS) * 0.5);
    store.setPrefs({ speed: 0 });
    expect(timing.fxTime(log, 0)).toBe(0);
    expect(timing.planFx(log, 0)).toEqual([]);
  });
});

describe('只有一个选项时自动确认', () => {
  const one: Decision = { seat: 0, tag: 'fight', prompt: '与 X 战斗', options: [{ v: 'fight', label: '开打' }] };
  it('缺省开；关掉后照常询问', () => {
    expect(autoSingle(one, DEFAULT_ASK)?.why).toBe('single');
    expect(autoSingle(one, { ...DEFAULT_ASK, single: false })).toBeNull();
  });
});
