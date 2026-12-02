// 先驱者：K11 里原先简化掉的几条（预卜术重排、黑暗束缚、地貌转移、鲜血连枷、旧世界的碎片）
import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision } from '../src/engine/types';
import { DUNGEON, MIDDLE } from '../src/data';
import { REG } from '../src/engine/registry';
import { characterBattle } from '../src/engine/combat';
import { encounterSpace } from '../src/engine/encounter';
import { destinations } from '../src/engine/turn';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

/** 开好一局、走完选角，停在第一个回合之前 */
function ready(packs: string[] = ['base', 'harbinger'], seed = 31): Game {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs, charPick: 'random' }, seats: seats(3), v: ENGINE_VERSION });
  for (let i = 0; i < 200 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  for (const p of g.s.players) Object.assign(p, { char: 'dwarf', objects: [], followers: [], spells: [], trophies: [], str: 0, craft: 0, lives: 5, fate: 0, dark: 0, toad: 0, miss: 0 });
  return g;
}

/** 单独驱动一个生成器：pick 返回 undefined 时交给 AI */
function drive<T>(g: Game, gen: Gen<T>, pick: (d: Decision) => string | undefined = () => undefined): { value?: T; thrown?: unknown; asked: Decision[] } {
  const asked: Decision[] = [];
  let input: string[] | undefined;
  for (let i = 0; i < 400; i++) {
    let r: IteratorResult<Decision[], T>;
    try {
      r = gen.next(input as string[]);
    } catch (e) {
      return { thrown: e, asked };
    }
    if (r.done) return { value: r.value, asked };
    asked.push(...r.value);
    input = r.value.map((d) => pick(d) ?? aiChoose(g, d));
  }
  throw new Error('决策太多，可能卡住了');
}

/** 固定之后掷出的骰子（用完后一律 3） */
function fixDice(g: Game, list: number[]) {
  const q = [...list];
  g.d6 = () => (q.length ? q.shift()! : 3);
}

const hook = <K extends keyof (typeof REG.hooks)[number]>(k: K) => REG.hooks.filter((h) => h[k]).map((h) => h[k]!);

describe('先驱者 K11', () => {
  it('预卜术：查看牌堆顶 4 张后可以任意重排', () => {
    const g = ready();
    const p = g.s.players[0];
    g.s.adventure.push('dragon', 'bag_of_gold', 'hermit', 'wolf'); // 牌堆顶是 wolf
    p.spells.push({ uid: 9001, id: 'augury' });
    const order = ['hermit', 'wolf', 'dragon'];
    const r = drive(g, REG.spell.augury.cast!(g, p, p.spells[0]) as Gen<unknown>, (d) => {
      if (d.prompt.includes('查看哪个牌堆')) return 'adventure';
      if (d.prompt.includes('从上往下')) return order.shift();
      return undefined;
    });
    expect(r.thrown).toBeUndefined();
    expect(g.s.adventure.slice(-4).reverse()).toEqual(['hermit', 'wolf', 'dragon', 'bag_of_gold']);
  });

  it('黑暗束缚：施法者决定方向，可以停在途中任意一格（不限外域 / 中域）', () => {
    const g = ready(['base', 'harbinger', 'dungeon']);
    const [caster, t] = g.s.players;
    const reach = (k: number, d: 1 | -1) => destinations(t.space, k, false, new Set(), g.s.options.packs, d, false, new Set());
    const choose = hook('moveChoice')[0];
    // 中域：掷 3，可以停在两个方向上 1–3 格内的任意一格
    t.space = MIDDLE[5];
    g.s.ext[`bind${t.seat}`] = caster.seat;
    let seen: string[] = [];
    let r = drive(g, choose(g, t, 3, reach), (d) => {
      seen = d.options.map((o) => o.v);
      expect(d.seat).toBe(caster.seat);
      return MIDDLE[4];
    });
    expect(seen).toEqual(expect.arrayContaining([MIDDLE[2], MIDDLE[3], MIDDLE[4], MIDDLE[6], MIDDLE[7], MIDDLE[8]]));
    expect(seen.filter((x) => x.startsWith('m'))).toHaveLength(6);
    expect(r.value?.space).toBe(MIDDLE[4]);
    expect(g.s.ext[`bind${t.seat}`]).toBeUndefined();
    // 地下城：一样可以前进或往回走
    t.space = DUNGEON[4];
    g.s.ext[`bind${t.seat}`] = caster.seat;
    r = drive(g, choose(g, t, 2, reach), (d) => (d.options.some((o) => o.v === DUNGEON[2]) ? DUNGEON[2] : undefined));
    expect(r.value?.space).toBe(DUNGEON[2]);
    // 没被束缚：照常由角色自己选
    expect(drive(g, choose(g, t, 2, reach)).value).toBeNull();
    // 能对城市、地下城里的角色施放；内域里不掷骰，不能施放
    expect(REG.spell.dark_binding.usable!(g, caster, t)).toBe(true);
    t.space = 'i3';
    expect(REG.spell.dark_binding.usable!(g, caster, t)).toBe(false);
  });

  it('地貌转移：别的角色可以在他移动后对他施放，把强敌挪到他脚下', () => {
    const g = ready();
    const [p, q] = g.s.players;
    p.space = MIDDLE[2];
    g.s.spaces[MIDDLE[5]].cards.push({ uid: 9101, id: 'dragon' });
    q.spells.push({ uid: 9102, id: 'terra_shift' });
    q.cast = 0;
    const r = drive(g, (function* () { for (const f of hook('afterMove')) yield* f(g, p); })());
    expect(r.thrown).toBeUndefined();
    expect(g.s.spaces[p.space].cards.map((c) => c.id)).toContain('dragon');
    expect(g.s.spaces[MIDDLE[5]].cards).toHaveLength(0);
    expect(q.spells).toHaveLength(0);
  });

  it('鲜血连枷在角色对角色的战斗里也生效：掷出对子自动落败', () => {
    const g = ready();
    const [a, b] = g.s.players;
    a.space = b.space = MIDDLE[0];
    a.objects.push({ uid: 9201, id: 'flail_of_blood' });
    a.str = 20; // 正常点数远高于对手，仍然要因为对子落败
    fixDice(g, [6, 1, 4, 4]); // a 的攻击骰、b 的攻击骰、连枷的两颗骰（对子）
    const lives = a.lives;
    const r = drive(g, characterBattle(g, a, b, false), (d) => (d.tag === 'reward' ? 'life' : undefined));
    expect(r.thrown).toBeUndefined();
    expect(a.lives).toBe(lives - 1);
    expect(g.s.log.some((l) => l.t.includes('掷出对子，自动落败'))).toBe(true);
  });

  it('旧世界的碎片：格上有其他角色、选择遭遇格子时也替换格子文字；已有牌就不抽', () => {
    const g = ready();
    const [p, q] = g.s.players;
    g.s.ext.omens = ['omen_shards_of_the_old_world'];
    p.space = q.space = 'o1';
    const st = g.s.spaces.o1;
    st.cards = [];
    let lives = p.lives;
    drive(g, encounterSpace(g, p), (d) => (d.tag === 'fight' ? 'roll' : undefined));
    expect(p.lives).toBeLessThanOrEqual(lives - 1);
    expect(g.s.log.some((l) => l.t.includes('旧世界的碎片'))).toBe(true);
    // 已有牌：失去生命但不抽
    st.cards = [{ uid: 9301, id: 'bag_of_gold' }];
    p.lives = lives = 5;
    const deck = g.s.adventure.length;
    drive(g, encounterSpace(g, p));
    expect(p.lives).toBe(lives - 1);
    expect(g.s.adventure.length).toBe(deck);
  });

  it('AI 整局能跑完（先驱者 + 地下城 + 城市）', () => {
    for (const seed of [41, 42]) {
      const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', 'harbinger', 'dungeon', 'city'] }, seats: seats(4), v: ENGINE_VERSION });
      for (let i = 0; i < 60000 && !g.over; i++) {
        const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
        expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
      }
      expect(g.over).toBe(true);
    }
  });
});

