import { describe, expect, it } from 'vitest';
import { EndTurn, Game, ENGINE_VERSION } from '../src/engine/game';
import { resolveCards } from '../src/engine/encounter';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS } from '../src/engine/types';
import { destinations, regionSpaces } from '../src/engine/turn';
import { viewFor } from '../src/engine/view';
import { capacity, kindOf, objectLoad } from '../src/engine/stats';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));
const dests = (from: string, n: number) => destinations(from, n, true, new Set(), false, undefined, true).map((d) => d.space).sort();

function play(seed: number, ending = 'command') {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', 'city'], ending }, seats: seats(4), v: ENGINE_VERSION });
  let r = seed >>> 0 || 1;
  g.aiRandom = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
  let steps = 0;
  while (!g.over && steps < 60000) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
    steps++;
  }
  return g;
}

describe('城市移动', () => {
  it('规则书示例：从树林掷 5 → 城市格（2）→ 城门（3）→ 停在皇家巷', () => {
    expect(dests('o10', 5)).toContain('c3');
  });
  it('规则书示例：从演说者之角掷 4 → 城门 → 城市格 → 外域再走 2 格到丘陵或树林', () => {
    const d = dests('c18', 4);
    expect(d).toContain('o10');
    expect(d).toContain('o14');
  });
  it('规则书示例：从贵族街掷 2 可进学院、药剂店或走到元素大道，不能逆行', () => {
    const d = dests('c6', 2);
    expect(d).toEqual(expect.arrayContaining(['c27', 'c28', 'c8']));
    expect(d).not.toContain('c5');
  });
  it('在商店开始：先花 1 步回到街道，不能再进同一家店', () => {
    expect(dests('c28', 1)).toEqual(['c6']);
    expect(dests('c28', 2)).toEqual(['c7']);
    const d = dests('c28', 3);
    expect(d).toContain('c27');
    expect(d).toContain('c8');
    expect(d).not.toContain('c28');
  });
  it('没启用城市时城市格不能进城；监狱不能走进去', () => {
    expect(destinations('o11', 2, true).some((x) => x.space.startsWith('c'))).toBe(false);
    for (let n = 1; n <= 12; n++) expect(dests('c1', n)).not.toContain('c30');
  });
  it('城市里的传送范围不含监狱', () => {
    const r = regionSpaces('c5');
    expect(r).toHaveLength(29);
    expect(r).not.toContain('c30');
  });
});

describe('城市规则', () => {
  it('重印牌与原牌同效', () => {
    expect(kindOf('riding_horse_c')).toBe('riding_horse');
    expect(kindOf('mirror_shield_c')).toBe('mirror_shield');
  });
  it('饰品不占携带上限', () => {
    const g = new Game({ seed: 3, options: { ...DEFAULT_OPTIONS, packs: ['base', 'city'] }, seats: seats(2) });
    const p = g.s.players[0];
    p.objects = ['p_sword', 'p_axe', 'p_helmet', 'p_shield'].map((id) => g.inst(id));
    p.objects.push(g.inst('stiletto'), g.inst('healing_potion'), g.inst('wanted_spirit'));
    expect(objectLoad(p)).toBe(4);
    expect(objectLoad(p) <= capacity(p)).toBe(true);
  });
  it('开局：城门上有 3 张通缉令，商店牌堆存在，视图不泄露牌序', () => {
    const g = new Game({ seed: 5, options: { ...DEFAULT_OPTIONS, packs: ['base', 'city'] }, seats: seats(2) });
    expect((g.s.ext.posters as string[]).length).toBe(3);
    expect(g.s.decks.armoury.length).toBe(12);
    const v = viewFor(g, 0);
    expect('decks' in v).toBe(false);
    expect(v.deckCounts.city).toBe(82);
    expect(v.stock.armoury.length).toBe(12);
  });
  it('AI 自对弈（城市）能正常结束', () => {
    const g = play(11);
    expect(g.over).toBe(true);
  });
  it('商人公会结局能正常结束', () => {
    const g = play(21, 'end_merchants_guild');
    expect(g.over).toBe(true);
  });
  it('盗贼公会结局能正常结束', () => {
    const g = play(31, 'end_thieves_guild');
    expect(g.over).toBe(true);
  });
});

describe('飞贼', () => {
  it('可以按任意顺序遭遇格上的牌：先拿物品再打敌人', () => {
    const g = new Game({ seed: 3, options: { ...DEFAULT_OPTIONS, packs: ['base', 'city'] }, seats: seats(3), v: ENGINE_VERSION });
    for (let i = 0; i < 200 && g.s.phase !== 'play'; i++) {
      const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
      g.submit(d.seat, aiChoose(g, d));
    }
    const p = g.s.players.find((q) => q.seat !== g.s.active)!;
    p.char = 'cat_burglar';
    p.space = 'o1';
    p.fate = 0;
    p.objects = [];
    const sword = g.inst('sword');
    g.s.spaces.o1.cards = [g.inst('dragon'), sword];
    g.d6 = () => 1;
    const asked: string[] = [];
    try {
      const gen = resolveCards(g, p, { blocked: false });
      let r = gen.next(undefined as unknown as string[]);
      while (!r.done) r = gen.next(r.value.map((d) => {
        if (d.prompt.startsWith('飞贼')) asked.push(...d.options.map((o) => o.v));
        return d.prompt.startsWith('飞贼') && d.options.some((o) => o.v === 'take') ? 'take' : d.tag === 'fight' ? 'roll' : d.tag === 'take' ? String(sword.uid) : aiChoose(g, d);
      }));
    } catch (e) {
      if (!(e instanceof EndTurn)) throw e;
    }
    expect(asked).toContain('take');
    // 打输了也已经拿到了剑
    expect(p.objects).toContain(sword);
    expect(g.s.spaces.o1.cards.map((c) => c.id)).toEqual(['dragon']);
  });
});
