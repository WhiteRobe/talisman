// 结算“为什么”明细与对局统计：只增量记录，不改结算结果
import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type FightPart, type FightSideInfo, type GameOptions } from '../src/engine/types';
import { craft, craftParts, strength, strengthParts, type StatCtx } from '../src/engine/stats';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));
const sum = (l: FightPart[] | undefined) => (l ?? []).reduce((a, x) => a + x.n, 0);

/** AI 自对弈；每走 every 步回调一次 */
function play(seed: number, n: number, opts: Partial<GameOptions>, onStep?: (g: Game) => void, every = 7, maxSteps = 60000) {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, ...opts }, seats: seats(n), v: ENGINE_VERSION });
  let r = seed >>> 0 || 1;
  g.aiRandom = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
  let steps = 0;
  while (!g.over && steps < maxSteps) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
    if (onStep && steps % every === 0) onStep(g);
    steps++;
  }
  return g;
}

const CTXS: StatCtx[] = [{}, { battle: true }, { psychic: true }, { battle: true, vsDragon: true }, { psychic: true, vsSpirit: true }, { battle: true, noObjects: true }, { battle: true, noFollowers: true, noWeapons: true }, { battle: true, glade: true }, { battle: true, extra: 2 }];
const PACKS: [string, Partial<GameOptions>][] = [
  ['基础', {}],
  ['地下城 + 城市', { packs: ['base', 'dungeon', 'city'] }],
  ['林地 + 高地 + 血月', { packs: ['base', 'woodland', 'highland', 'blood_moon'] }],
  ['火焰之地 + 先驱者 + 龙', { packs: ['base', 'firelands', 'harbinger', 'dragon'] }],
];

describe('属性明细', () => {
  it('strengthParts / craftParts 各项之和恒等于 strength / craft', () => {
    let checked = 0;
    for (const [i, [, opts]] of PACKS.entries()) {
      play(100 + i, 4, opts, (g) => {
        for (const p of g.s.players) for (const ctx of CTXS) {
          expect(strengthParts(g.s, p, ctx).reduce((a, x) => a + x.n, 0)).toBe(strength(g.s, p, ctx));
          expect(craftParts(g.s, p, ctx).reduce((a, x) => a + x.n, 0)).toBe(craft(g.s, p, ctx));
          checked++;
        }
      });
    }
    expect(checked).toBeGreaterThan(1000);
  }, 240000);

  it('明细里带上了来源名：基础 + 标记 + 物品', () => {
    const g = new Game({ seed: 7, options: { ...DEFAULT_OPTIONS }, seats: seats(2), v: ENGINE_VERSION });
    const p = g.s.players[0];
    p.char = 'warrior';
    p.toad = 0;
    p.str = 1;
    p.objects = [{ uid: 900, id: 'sword' }];
    const parts = strengthParts(g.s, p, { battle: true });
    expect(parts.find((x) => x.src === '基础')?.n).toBe(4);
    expect(parts.find((x) => x.src === '力量标记')?.n).toBe(1);
    expect(parts.find((x) => x.card === 'sword')?.n).toBe(1);
    expect(sum(parts)).toBe(strength(g.s, p, { battle: true }));
    // 变成蟾蜍：只剩 1 点
    p.toad = 3;
    expect(strengthParts(g.s, p, { battle: true })).toEqual([{ src: '蟾蜍', n: 1 }]);
  });
});

describe('战斗明细', () => {
  it('日志里每场战斗：明细之和等于攻击基础值，总点数 = 基础 + 攻击骰（扣减值）+ 骰后加成', () => {
    let fights = 0;
    let other = 0;
    for (const [i, [, opts]] of PACKS.entries()) {
      for (const seed of [1, 2]) {
        const g = play(200 + i * 10 + seed, 4, opts);
        for (const e of g.s.log) {
          if (!e.fight) continue;
          fights++;
          for (const side of [e.fight.a, e.fight.b] as FightSideInfo[]) {
            expect(side.parts).toBeDefined();
            expect(sum(side.parts)).toBe(side.base);
            if (side.parts!.some((x) => x.src === '其他')) other++;
          }
          // 角色一方（左边）的总点数可以由明细完整复原
          const a = e.fight.a;
          const roll = a.roll.length ? Math.max(1, Math.max(...a.roll) - sum(a.pen)) : 0;
          expect(a.total).toBe(a.base + roll + sum(a.post));
        }
      }
    }
    expect(fights).toBeGreaterThan(50);
    // 漏算的来源（记为“其他”）应当极少
    expect(other / fights).toBeLessThan(0.02);
  }, 240000);
});

describe('对局统计', () => {
  it('随对局累计，和日志对得上', () => {
    const g = play(321, 4, {});
    expect(g.over).toBe(true);
    const tally = g.s.tally!;
    expect(tally).toHaveLength(4);
    for (const p of g.s.players) {
      const t = tally[p.seat];
      const fights = g.s.log.filter((e) => e.fight && (e.fight.a.name === p.name || e.fight.b.name === p.name)).length;
      expect(t.fights).toBe(fights);
      expect(t.wins + t.losses).toBeLessThanOrEqual(t.fights);
      expect(t.kills + t.pvpWins).toBe(t.wins);
      expect(t.deaths).toBe(g.s.log.filter((e) => e.seat === p.seat && e.t.includes('阵亡了')).length);
      expect(t.turns).toBeGreaterThan(0);
      expect(t.regions).toContain('outer');
      expect(t.bestStreak).toBeLessThanOrEqual(t.wins);
      if (t.best) expect(t.best.total).toBeGreaterThan(0);
    }
  }, 120000);

  it('没有 tally 的旧状态也能正常继续（字段可缺省）', () => {
    const g = new Game({ seed: 5, options: { ...DEFAULT_OPTIONS }, seats: seats(2), v: ENGINE_VERSION });
    delete g.s.tally;
    let steps = 0;
    while (!g.over && steps++ < 400) {
      const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
      expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
    }
    expect((g.s as { tally?: unknown[] }).tally?.length).toBeGreaterThan(0);
  });
});

describe('被动生效的来源', () => {
  it('盔甲检定写明掷出几、需要几', () => {
    let seen = 0;
    for (const seed of [11, 12, 13, 14]) {
      const g = play(seed, 4, {});
      for (const e of g.s.log) if (/挡住/.test(e.t) && e.t.startsWith('【')) {
        expect(e.t).toMatch(/掷出 \d.*需要 \d 以上/);
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(0);
  }, 120000);
});
