import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS } from '../src/engine/types';
import { destinations } from '../src/engine/turn';
import { viewFor } from '../src/engine/view';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

function play(seed: number, n: number, maxSteps = 100000, reaper = false, extra: Partial<typeof DEFAULT_OPTIONS> = {}) {
  const g = new Game({ seed, options: { ...(reaper ? { ...DEFAULT_OPTIONS, packs: ['base', 'reaper'], variants: ['reaper', 'quests'] } : { ...DEFAULT_OPTIONS }), ...extra }, seats: seats(n), v: ENGINE_VERSION });
  // AI 的随机性也固定下来，测试可重复
  let r = seed >>> 0 || 1;
  g.aiRandom = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
  let steps = 0;
  while (!g.over && steps < maxSteps) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
    steps++;
  }
  return g;
}

describe('移动', () => {
  it('外域掷 1：左右各一格', () => {
    expect(destinations('o0', 1, true).map((d) => d.space).sort()).toEqual(['o1', 'o23']);
  });
  it('规则书范例：墓地掷 6 经哨兵桥停在威能之门', () => {
    const d = destinations('o2', 6, true);
    expect(d.find((x) => x.v === 'm0')?.via).toBe('out');
    expect(d.some((x) => x.portal)).toBe(false);
    expect(destinations('o2', 7, true).some((x) => x.portal && x.via === 'out')).toBe(true);
  });
  it('有任务时不能开威能之门', () => {
    expect(destinations('m15', 2, false).some((x) => x.portal)).toBe(false);
  });
});

describe('对局', () => {
  it('AI 自对弈能正常结束', () => {
    for (const [seed, n] of [[11, 2], [22, 4], [33, 6]] as const) {
      const g = play(seed, n);
      expect(g.over).toBe(true);
      expect(g.s.winner).not.toBeUndefined();
    }
  }, 120000);

  it('收割者扩展：AI 自对弈能正常结束', () => {
    for (const [seed, n] of [[44, 3], [55, 4]] as const) {
      const g = play(seed, n, 100000, true);
      expect(g.over).toBe(true);
    }
  }, 120000);

  it('结局：地下城的赢家通吃能结束对局', () => {
    const g = play(66, 3, 100000, false, { packs: ['base', 'dungeon'], ending: 'winner_takes_all' });
    expect(g.over).toBe(true);
    expect(g.s.ending).toBe('winner_takes_all');
  }, 120000);

  it('暗置结局在视图里隐藏', () => {
    const g = play(77, 2, 30, false, { packs: ['base', 'dungeon'], ending: 'random', endingHidden: true });
    expect(viewFor(g, 0).ending).toBe('hidden');
  });

  it('回放得到相同局面', () => {
    const g = play(5, 3, 600);
    const r = Game.replay(g.setup, g.history);
    expect(JSON.stringify(r.s)).toBe(JSON.stringify(g.s));
  });

  it('视图不泄露牌堆和他人的法术', () => {
    const g = play(9, 3, 400);
    const v = viewFor(g, 0);
    expect('adventure' in v).toBe(false);
    for (const p of v.players) if (p.seat !== 0 && p.char !== 'prophetess' && g.s.players[0].char !== 'prophetess') expect(p.spells).toEqual([]);
    expect(v.log.every((e) => e.to === undefined || e.to === 0)).toBe(true);
  });
});

describe('地下城移动', () => {
  it('从废墟进入地下城算 1 步', () => {
    const d = destinations('o20', 2, true, new Set(), true).map((x) => x.space);
    expect(d).toContain('d2');
    expect(destinations('o20', 2, true, new Set(), false).map((x) => x.space)).not.toContain('d2');
  });
  it('规则书示例：酒馆掷 5 → 地牢第 3 格', () => {
    expect(destinations('o18', 5, true, new Set(), true).map((x) => x.space)).toContain('d3');
  });
  it('从隧道往回掷 4 可以走出地下城到外域', () => {
    const d = destinations('d3', 4, true, new Set(), true).map((x) => x.space);
    expect(d).toContain('o19');
    expect(d).toContain('o21');
  });
  it('宝藏室必须停下', () => {
    const d = destinations('d27', 5, true, new Set(), true).map((x) => x.space);
    expect(d).toContain('d29');
  });
});

describe('按座位计时的效果', () => {
  it('施放者出局后，暴风雪仍会在两轮后结束（改由下一名在局玩家的回合计时）', () => {
    const g = play(12, 3, 0);
    for (let i = 0; i < 2000 && g.s.phase !== 'play'; i++) {
      const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
      g.submit(d.seat, aiChoose(g, d));
    }
    // 牌堆里的暴风雪会重新计时，先拿掉
    g.s.adventure = g.s.adventure.filter((id) => !id.startsWith('blizzard'));
    g.s.players[1].out = true;
    g.s.blizzard = { seat: 1, left: 2 };
    const round = g.s.round;
    for (let i = 0; i < 20000 && !g.over && g.s.blizzard && g.s.round <= round + 3; i++) {
      const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
      expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
    }
    expect(g.over).toBe(false);
    expect(g.s.blizzard).toBeNull();
  });
});
