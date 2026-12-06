// 深渊国度接进核心移动图（rulings D1）：沿箭头走进国度、进入即停、逃离时第 1 步回到相邻格
import { describe, expect, it } from 'vitest';
import { EndTurn, Game, ENGINE_VERSION, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision } from '../src/engine/types';
import { destinations, turn } from '../src/engine/turn';
import { isDeepRealmSpace } from '../src/data';

const PACKS = ['base', 'city', 'dungeon', 'deep_realms'];
const reach = (from: string, n: number, packs: string[] = PACKS, dir?: 1 | -1) => destinations(from, n, false, new Set(), packs, dir).map((d) => d.space).sort();
const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

function ready(seed = 5): Game {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: PACKS, charPick: 'random' }, seats: seats(3), v: ENGINE_VERSION });
  for (let i = 0; i < 300 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  return g;
}
/** 驱动一个生成器；pick 不管的决策交给 AI。返回问过的所有决策 */
function drive(g: Game, gen: Gen<unknown>, pick: (d: Decision) => string | undefined = () => undefined): Decision[] {
  const asked: Decision[] = [];
  let r = gen.next(undefined as unknown as string[]);
  for (let i = 0; i < 400 && !r.done; i++) {
    asked.push(...r.value);
    r = gen.next(r.value.map((d) => pick(d) ?? aiChoose(g, d)));
  }
  return asked;
}
function runTurn(g: Game, pick: (d: Decision) => string | undefined) {
  try {
    return drive(g, turn(g, g.cur), pick);
  } catch (e) {
    if (!(e instanceof EndTurn)) throw e;
    return [];
  }
}
/** 把当前角色摆到某格，清掉干扰（随从、法术、移动类物品） */
function place(g: Game, space: string) {
  const p = g.cur;
  Object.assign(p, { space, followers: [], spells: [], objects: [], miss: 0, toad: 0, lives: 5, str: 6, craft: 6, fate: 0 });
  return p;
}

describe('深渊国度：移动可达性', () => {
  it('从城市北侧小巷 / 盗贼巷沿箭头花 1 步进入，进入即停', () => {
    // 盗贼巷掷 1：可以进旧下水道、无赖公会，或顺箭头到北侧小巷
    expect(reach('c14', 1)).toEqual(['c15', 'c24', 'x2']);
    // 掷 2：途经北侧小巷时也能拐进鼠道；进去就停，不会继续往国度深处走
    const two = reach('c14', 2);
    expect(two).toContain('x1');
    expect(two).toContain('x2');
    expect(two).not.toContain('x3');
    expect(two).not.toContain('x4');
  });

  it('从地下城隧道 / 洞窟进入骷髅通道 / 地下墓穴（顺逆箭头都可以路过入口格）', () => {
    expect(reach('d8', 1)).toEqual(['d7', 'd9', 'x4']);
    expect(reach('d7', 2)).toEqual(expect.arrayContaining(['x4', 'd9', 'd5']));
    expect(reach('d10', 2)).toEqual(['d12', 'd8', 'x5']);
    expect(reach('d6', 3)).toContain('x4');
  });

  it('没开深渊国度（或缺城市 / 地下城）时没有这条分支', () => {
    expect(reach('c14', 2, ['base', 'city', 'dungeon']).some(isDeepRealmSpace)).toBe(false);
    expect(reach('d8', 2, ['base', 'dungeon', 'deep_realms']).some(isDeepRealmSpace)).toBe(false);
  });

  it('逃离：第 1 步逆箭头回到相邻格，再按那块版图走完点数，本次移动不能再进国度', () => {
    expect(reach('x1', 1)).toEqual(['c15']);
    expect(reach('x2', 1)).toEqual(['c14']);
    // 城市里只能顺箭头：盗贼巷 → 北侧小巷，或花 1 步进无赖公会
    expect(reach('x2', 2)).toEqual(['c15', 'c24']);
    expect(reach('x1', 3).some(isDeepRealmSpace)).toBe(false);
    // 地下城可以前后走
    expect(reach('x4', 2)).toEqual(['d7', 'd9']);
    expect(reach('x5', 3).some(isDeepRealmSpace)).toBe(false);
    // 鼠巢 / 王座厅按同一国度的隧道格算
    expect(reach('x3', 1)).toEqual(['c14']);
    expect(reach('x6', 1)).toEqual(['d9']);
  });

  it('屏障挡住国度格就进不去；误导术限定方向时城市里照样能拐进去', () => {
    expect(destinations('c14', 1, false, new Set(['x2']), PACKS).map((d) => d.space)).not.toContain('x2');
    expect(reach('c14', 1, PACKS, -1)).toContain('x2');
  });
});

describe('深渊国度：进入与离开的流程', () => {
  it('掷骰移动走进鼠道：停下并抽 2 张桥牌，回合结束洗回桥牌堆', () => {
    const g = ready();
    const p = place(g, 'c14');
    g.d6 = () => 2;
    const asked = runTurn(g, (d) => (d.tag === 'turnMenu' ? 'roll' : d.tag === 'move' ? 'x1' : undefined));
    const mv = asked.find((d) => d.tag === 'move')!;
    expect(mv.spaces).toContain('x1');
    expect(mv.options.find((o) => o.v === 'x1')!.hint).toContain('进入深渊国度');
    expect(p.space).toBe('x1');
    expect(g.s.log.some((l) => l.space === 'x1' && l.kind === 'card')).toBe(true);
    // 回合结束：桥格清空
    expect(g.s.spaces.x1.cards).toEqual([]);
    // 回合开始菜单里不再有“进入深渊国度”的捷径
    expect(asked.some((d) => d.options.some((o) => o.v === 'dr:enter'))).toBe(false);
  });

  it('走进旧下水道：拿 3 张隧道牌叠在面前，翻开最上面一张', () => {
    const g = ready();
    const p = place(g, 'c14');
    g.d6 = () => 1;
    const before = (g.s.decks.tunnel ?? []).length;
    runTurn(g, (d) => (d.tag === 'turnMenu' ? 'roll' : d.tag === 'move' ? 'x2' : undefined));
    expect(p.space).toBe('x2');
    expect((g.s.decks.tunnel ?? []).length).toBe(before - 3);
  });

  it('下一回合继续深入（不掷骰）：鼠道过桥到骷髅通道', () => {
    const g = ready();
    const p = place(g, 'x1');
    g.d6 = () => 3;
    const asked = runTurn(g, (d) => (d.prompt.includes('继续深入') ? 'yes' : undefined));
    expect(p.space).toBe('x4');
    // 继续深入不掷骰，也不出移动菜单
    expect(asked.some((d) => d.tag === 'move' || d.tag === 'turnMenu')).toBe(false);
  });

  it('逃离：照常掷骰，第 1 步回到盗贼巷，弃掉剩下的隧道牌', () => {
    const g = ready();
    const p = place(g, 'x2');
    g.s.ext[`drTunnel${p.seat}`] = ['rat_pack'];
    g.d6 = () => 2;
    const asked = runTurn(g, (d) => (d.prompt.includes('继续深入') ? 'no' : d.tag === 'move' ? 'c15' : undefined));
    const mv = asked.find((d) => d.tag === 'move')!;
    expect(mv.options.map((o) => o.v).sort()).toEqual(expect.arrayContaining(['c15', 'c24']));
    expect(mv.spaces!.some(isDeepRealmSpace)).toBe(false);
    expect(p.space).toBe('c15');
    expect(g.s.ext[`drTunnel${p.seat}`]).toEqual([]);
  });
});

describe('深渊国度：AI 是否走进去', () => {
  const decision = (seat: number): Decision => ({
    seat, tag: 'move', prompt: '移动 2 格：去哪一格？', spaces: ['x1', 'c16'],
    options: [{ v: 'x1', label: '鼠道' }, { v: 'c16', label: '鹅卵石巷' }],
  });
  it('强的角色愿意下去，弱的或残血的不下去', () => {
    const g = ready();
    const p = place(g, 'c15');
    g.s.spaces.c16.cards = [];
    // 巨魔：力量 6、智力 1
    Object.assign(p, { char: 'troll', str: 4, craft: 3, lives: 5 });
    expect(aiChoose(g, decision(p.seat))).toBe('x1');
    Object.assign(p, { str: 0, craft: 0 });
    expect(aiChoose(g, decision(p.seat))).toBe('c16');
    Object.assign(p, { str: 4, craft: 3, lives: 2 });
    expect(aiChoose(g, decision(p.seat))).toBe('c16');
  });
});

describe('深渊国度：整局 AI 自对弈', () => {
  it('城市 + 地下城 + 深渊国度能跑完，AI 会沿箭头走进国度', () => {
    let entered = 0;
    for (const seed of [11, 12, 13, 14]) {
      const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: PACKS, trophy: 5, bonusStat: true }, seats: seats(4), v: ENGINE_VERSION });
      // AI 的随机性也固定下来，整局测试可重复
      let r = seed >>> 0 || 1;
      g.aiRandom = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
      const seen = new Set<number>();
      for (let i = 0; i < 80000 && !g.over; i++) {
        const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
        expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
        for (const p of g.s.players) if (isDeepRealmSpace(p.space)) seen.add(p.seat);
      }
      expect(g.over).toBe(true);
      entered += seen.size;
    }
    expect(entered).toBeGreaterThan(0);
  });
});
