// 龙：G10 里原先没做 / 简化掉的牌和三个可选规则
import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION, Moved, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type CardInst, type Decision, type FightInfo } from '../src/engine/types';
import { PLAIN } from '../src/data';
import { REG } from '../src/engine/registry';
import { characterBattle, enemyValue, fightCreature } from '../src/engine/combat';
import { fightGroup } from '../src/engine/encounter';
import { spaceAt } from '../src/engine/stats';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

function ready(variants: string[] = [], seed = 51, packs = ['base', 'dragon']): Game {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs, variants, charPick: 'random' }, seats: seats(3), v: ENGINE_VERSION });
  for (let i = 0; i < 400 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  return g;
}
function reset(g: Game) {
  for (const p of g.s.players) Object.assign(p, { char: 'dwarf', objects: [], followers: [], spells: [], trophies: [], str: 0, craft: 0, lives: 5, fate: 0, dark: 0, toad: 0, miss: 0, space: 'o1', tokens: {} });
  g.s.ext.dsleep = [];
}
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
function fixDice(g: Game, list: number[]) {
  const q = [...list];
  g.d6 = () => (q.length ? q.shift()! : 3);
}
const lastFight = (g: Game) => [...g.s.log].reverse().find((l) => l.fight)!.fight as FightInfo;
const roll = (d: Decision) => (d.tag === 'fight' ? 'roll' : undefined);
/** 把一张敌人放到角色脚下并与它战斗 */
function fightHere(g: Game, id: string, psychic = false, pick: (d: Decision) => string | undefined = roll) {
  const p = g.s.players[0];
  const c: CardInst = { uid: g.s.uid++, id };
  g.s.spaces[p.space].cards = [c];
  return { c, r: drive(g, fightGroup(g, p, [c], psychic, { blocked: false }), pick) };
}
const dragonHooks = () => REG.hooks.find((h) => h.innerMove)!;

describe('龙 G10', () => {
  it('黑龙：落败时不能用非魔法盔甲抵挡，魔法盔甲照常', () => {
    const g = ready();
    reset(g);
    const p = g.s.players[0];
    p.objects.push({ uid: 9401, id: 'p_armour' });
    fixDice(g, [1, 6, 6]); // 攻击骰 1、黑龙 6、（盔甲检定 6 不该被用到）
    fightHere(g, 'black_dragon');
    expect(p.lives).toBe(4);
    expect(g.s.log.some((l) => l.t.includes('盔甲抵挡'))).toBe(false);
    // 魔法盾可以用
    reset(g);
    p.objects.push({ uid: 9402, id: 'magic_shield' });
    fixDice(g, [1, 6, 6]);
    fightHere(g, 'black_dragon');
    expect(p.lives).toBe(5);
    // 别的敌人：普通盔甲照常
    reset(g);
    delete g.s.ext.blackDragon;
    p.objects.push({ uid: 9403, id: 'p_armour' });
    fixDice(g, [1, 6, 6]);
    fightHere(g, 'wolf');
    expect(p.lives).toBe(5);
  });

  it('冥界幼龙：花命运重掷攻击骰掷得更低就被杀死', () => {
    const g = ready();
    reset(g);
    const p = g.s.players[0];
    p.fate = 1;
    fixDice(g, [3, 6, 2]);
    const { r } = fightHere(g, 'nether_drake', true, (d) => (d.tag === 'fight' ? 'roll' : d.prompt.includes('花 1 点命运重掷攻击骰') ? 'yes' : undefined));
    expect(r.thrown).toBeDefined();
    expect(p.char).toBeNull();
    // 重掷得更高：照常
    reset(g);
    p.fate = 1;
    fixDice(g, [3, 6, 5]);
    fightHere(g, 'nether_drake', true, (d) => (d.tag === 'fight' ? 'roll' : d.prompt.includes('花 1 点命运重掷攻击骰') ? 'yes' : undefined));
    expect(p.char).toBe('dwarf');
  });

  it('雾龙：同一对骰子，角色用较低的、龙用较高的', () => {
    const g = ready();
    reset(g);
    g.s.players[0].craft = 20;
    fixDice(g, [5, 2]);
    fightHere(g, 'mist_dragon', true);
    const f = lastFight(g);
    expect([f.a.roll, f.b.roll]).toEqual([[2], [5]]);
    expect(f.result).toBe('win');
  });

  it('龙蟾：攻击骰低于它的攻击骰，战斗结算后变成蟾蜍（赢了也一样）', () => {
    const g = ready();
    reset(g);
    const p = g.s.players[0];
    p.str = 10;
    fixDice(g, [1, 6]);
    fightHere(g, 'dragon_toad');
    expect(p.trophies.map((t) => t.id)).toContain('dragon_toad');
    expect(p.toad).toBe(3);
    // 攻击骰更高：不变
    reset(g);
    p.str = 10;
    fixDice(g, [6, 1]);
    fightHere(g, 'dragon_toad');
    expect(p.toad).toBe(0);
    // 落败：先失去生命，再变成蟾蜍
    reset(g);
    fixDice(g, [1, 6]);
    p.str = -5;
    fightHere(g, 'dragon_toad');
    expect([p.lives, p.toad]).toEqual([4, 3]);
  });

  it('被俘获的龙在角色对角色的战斗里也能掷 2 颗取高', () => {
    const g = ready();
    reset(g);
    const [a, b] = g.s.players;
    a.space = b.space = 'o1';
    a.followers.push({ uid: 9501, id: 'dragon', charmed: true });
    fixDice(g, [1, 3, 6]); // a 的攻击骰 1、b 的 3、被俘获的龙让 a 多掷的 6
    drive(g, characterBattle(g, a, b, false), (d) => (d.tag === 'reward' ? 'life' : undefined));
    const f = lastFight(g);
    expect(f.a.roll).toEqual([6]);
    expect(f.result).toBe('win');
  });

  it('翠绿女巫：抽法术时多抽 1 张，再弃掉 1 张', () => {
    const g = ready();
    reset(g);
    const p = g.s.players[0];
    p.craft = 3;
    p.followers.push({ uid: 9601, id: 'verdant_witch' });
    const dis = g.s.spellDiscard.length;
    const r = drive(g, g.gainSpell(p, 1), (d) => (d.prompt.includes('翠绿女巫') && d.tag === 'yesno' ? 'yes' : undefined));
    expect(r.thrown).toBeUndefined();
    expect(p.spells).toHaveLength(1);
    expect(g.s.spellDiscard.length).toBe(dis + 1);
  });

  it('勇武战旗：代替你战斗的随从力量 +3', () => {
    const g = ready();
    reset(g);
    const p = g.s.players[0];
    p.followers.push({ uid: 9701, id: 'faithful_hound' });
    p.objects.push({ uid: 9702, id: 'banner_of_valour' });
    const wolf: CardInst = { uid: 9703, id: 'wolf' };
    fixDice(g, [3, 3]);
    let sent = false;
    drive(g, fightCreature(g, p, { name: '狼', value: enemyValue(wolf), psychic: false, cards: [wolf] }, {}), (d) => {
      if (d.tag !== 'fight') return undefined;
      if (!sent) {
        sent = true;
        return 'hound';
      }
      return 'roll';
    });
    expect(lastFight(g).a.base).toBe(6);
  });

  it('龙语者：查看龙王牌堆顶 5 张并重排', () => {
    const g = ready();
    reset(g);
    const p = g.s.players[0];
    const king = g.s.ext.dragonKing as string;
    const deck = g.s.decks[king];
    const top = deck.slice(-5).reverse();
    const want = [...new Set(top)].reverse();
    // 按 want 的顺序从上往下摆：原来最底下的那张换到最上面
    drive(g, REG.stranger.dragon_speaker(g, p, { uid: 9801, id: 'dragon_speaker' }), (d) => (d.prompt.includes('从上往下') ? want.find((id) => d.options.some((o) => o.v === id)) : undefined));
    expect(deck.slice(-5).sort()).toEqual([...top].sort());
    expect(deck[deck.length - 1]).toBe(want[0]);
  });

  it('龙王之怒：龙王再次加冕时，有他龙鳞的格子上的角色遭受龙怒、格上的牌全被弃掉', () => {
    const g = ready(['dragonWrath']);
    reset(g);
    const [p, q] = g.s.players;
    const k = g.s.ext.dragonKing as 'varthrax' | 'cadorus' | 'grilipus';
    const other = k === 'varthrax' ? 'cadorus' : 'varthrax';
    (g.s.ext.lordScales as Record<string, number>)[k] = 2;
    g.s.ext.dscales = { o3: k, o9: other };
    p.space = 'o20';
    q.space = 'o3';
    q.lives = 5;
    g.s.spaces.o3.cards = [{ uid: 9901, id: 'wolf' }];
    g.s.spaces.o9.cards = [{ uid: 9902, id: 'wolf' }];
    (g.s.ext.dpool as string[]).push('scale:' + k);
    drive(g, dragonHooks().turnStart!(g, p));
    expect(q.lives).toBe(4); // 没有随从 / 物品 / 法术可弃，改为失去 1 条生命
    expect(g.s.spaces.o3.cards).toHaveLength(0);
    expect(g.s.spaces.o9.cards).toHaveLength(1);
    expect((g.s.ext.dscales as Record<string, string>).o3).toBe(k);
    expect((g.s.ext.dscales as Record<string, string>).o20).toBe(k);
  });

  it('龙之孵化：开局每名角色在起始格两侧各放 1 枚龙鳞，翻开的其他标记洗回池中', () => {
    // 开局掷骰都不能花命运重掷，没有额外的决定；第一回合可能已经抽过龙标记，所以按总数守恒检查
    const g = ready(['dragonSpawn'], 61);
    const placed = Object.keys(g.s.ext.dscales as Record<string, string>).length;
    const held = g.s.players.reduce((a, p) => a + Object.values(p.tokens ?? {}).reduce((x, y) => x + y, 0), 0);
    const lords = Object.values(g.s.ext.lordScales as Record<string, number>).reduce((a, b) => a + b, 0);
    expect(placed).toBeGreaterThanOrEqual(6);
    expect((g.s.ext.dpool as string[]).length + (g.s.ext.dgone as string[]).length + placed + held + lords).toBe(140);
    expect(g.s.ext.spawnAside).toBeUndefined();
  });

  it('王冠挑战：主版图内域照常，走到谕令王冠后被移到龙之塔底层，在塔里攀登', () => {
    const g = ready(['dragonChallenge']);
    reset(g);
    const p = g.s.players[0];
    expect([g.s.ext.dragonOverlay, g.s.ext.dragonChallenge, g.s.ending]).toEqual(['tower', true, 'dragon_overlay']);
    expect(spaceAt(g.s, 'i1').kind).toBe('mines');
    // 主版图的危难平原：照常走内域
    p.space = PLAIN;
    p.inner = { done: true };
    expect(drive(g, dragonHooks().innerMove!(g, p)).value).toBeNull();
    // 走到主版图的王冠：移到龙之塔底层
    p.space = 'crown';
    g.s.crownReached = true;
    const r = drive(g, REG.ending.dragon_overlay.crownArrive!(g, p));
    expect(r.thrown).toBeInstanceOf(Moved);
    expect([p.space, g.s.ext[`tower${p.seat}`], g.s.crownReached]).toEqual([PLAIN, PLAIN, false]);
    // 在塔里：回合开始攀登
    p.str = 30;
    p.craft = 30;
    drive(g, dragonHooks().innerMove!(g, p), (d) => (d.prompt.includes('向上攀登') ? 'yes' : d.tag === 'fight' ? 'roll' : undefined));
    expect(p.space.startsWith('dt')).toBe(true);
    expect(g.s.ext[`tower${p.seat}`]).toBe(p.space);
  });

  it('AI 整局能跑完（三个可选规则 + 先驱者）', () => {
    for (const [seed, variants] of [[71, ['dragonChallenge', 'dragonWrath', 'dragonSpawn']], [72, ['dragonWrath', 'dragonSpawn']]] as const) {
      const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', 'dragon', 'harbinger'], variants: [...variants] }, seats: seats(3), v: ENGINE_VERSION });
      for (let i = 0; i < 80000 && !g.over; i++) {
        const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
        expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
      }
      expect(g.over).toBe(true);
    }
  });
});
