// 先驱者逐张核对时补上 / 改正的效果
import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION, castSpell, counterWindow, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision } from '../src/engine/types';
import { CARD, MIDDLE, OUTER } from '../src/data';
import { REG } from '../src/engine/registry';
import type { Foe } from '../src/engine/combat';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

function ready(seed = 51): Game {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', 'harbinger'], charPick: 'random' }, seats: seats(3), v: ENGINE_VERSION });
  for (let i = 0; i < 200 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  for (const p of g.s.players) Object.assign(p, { char: 'dwarf', objects: [], followers: [], spells: [], trophies: [], str: 0, craft: 0, lives: 5, fate: 0, dark: 0, toad: 0, miss: 0, cast: 0, gold: 0, align: 'neutral' });
  return g;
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
const hook = <K extends keyof (typeof REG.hooks)[number]>(k: K) => REG.hooks.filter((h) => h[k]).map((h) => h[k]!);
let uid = 9500;
const inst = (id: string) => ({ uid: uid++, id });

describe('先驱者逐张核对', () => {
  it('奥术反噬：施放法术后失去 1 条生命或 1 点命运', () => {
    const g = ready();
    const p = g.s.players[0];
    g.s.ext.omens = ['omen_arcane_feedback'];
    p.craft = 4;
    p.fate = 0;
    const c = inst('healing');
    p.spells.push(c);
    expect(drive(g, castSpell(g, p, c)).thrown).toBeUndefined();
    expect(p.lives).toBe(4);
    // 有命运时可以改失去命运
    p.fate = 2;
    const c2 = inst('healing');
    p.spells.push(c2);
    drive(g, castSpell(g, p, c2), (d) => (d.prompt.includes('奥术反噬') ? 'yes' : undefined));
    expect([p.lives, p.fate]).toEqual([4, 1]);
  });

  it('力量满溢：施放法术后立即补 1 个法术（技巧允许时）；神赐不触发', () => {
    const g = ready();
    const p = g.s.players[0];
    g.s.ext.omens = ['omen_power_overwhelming'];
    p.craft = 3;
    const c = inst('healing');
    p.spells.push(c);
    drive(g, castSpell(g, p, c));
    expect(p.spells).toHaveLength(1);
    expect(p.spells[0]).not.toBe(c);
    // 神赐
    const c3 = inst('healing');
    p.spells = [c3];
    g.s.ext.giftCasting = p.seat;
    drive(g, castSpell(g, p, c3));
    delete g.s.ext.giftCasting;
    expect(p.spells).toHaveLength(0);
  });

  it('贪婪 / 欲望祭坛可以拿走受诅咒的物品和随从', () => {
    const g = ready();
    const [p, q] = g.s.players;
    g.s.ext.omens = ['omen_prophecy_armageddon', 'omen_doom', 'omen_plague'];
    q.objects.push(inst('black_astrolabe'));
    const altar = inst('altar_of_greed');
    g.s.spaces[p.space].cards.push(altar);
    const r = drive(g, REG.place.altar_of_greed(g, p, altar) as Gen<unknown>, (d) => (d.prompt.includes('贪婪祭坛：要不要') ? 'yes' : undefined));
    expect(r.thrown).toBeUndefined();
    expect(p.objects.map((o) => o.id)).toContain('black_astrolabe');
    expect(q.objects).toHaveLength(0);
    q.followers.push(inst('white_maiden'));
    const altar2 = inst('altar_of_desire');
    g.s.spaces[p.space].cards.push(altar2);
    drive(g, REG.place.altar_of_desire(g, p, altar2) as Gen<unknown>, (d) => (d.prompt.includes('欲望祭坛：要不要') ? 'yes' : undefined));
    expect(p.followers.map((f) => f.id)).toContain('white_maiden');
  });

  it('神圣献祭可以献出受诅咒的魔法物品', () => {
    const g = ready();
    const p = g.s.players[0];
    p.objects.push(inst('worldeater_box'));
    p.lives = 1;
    expect(REG.spell.sacred_offering.usable!(g, p, p)).toBe(true);
    drive(g, REG.spell.sacred_offering.cast!(g, p, inst('sacred_offering')) as Gen<unknown>, (d) => (d.prompt.includes('恢复全部生命') ? 'yes' : undefined));
    expect(p.objects).toHaveLength(0);
    expect(p.lives).toBeGreaterThan(1);
  });

  it('驱散术：施法者也可以弃掉受诅咒的魔法物品保住法术', () => {
    const g = ready();
    const [p, q] = g.s.players;
    p.objects.push(inst('cursed_talisman'));
    q.spells.push(inst('dispellation'));
    const r = drive(g, counterWindow(g, p, '治疗术'), (d) => (d.seat === q.seat ? 'counter' : d.seat === p.seat ? String(p.objects[0].uid) : undefined));
    expect(r.value).toBe(false);
    expect(p.objects).toHaveLength(0);
  });

  it('十字路口恶魔：两个愿望不能相同', () => {
    const g = ready();
    const p = g.s.players[0];
    g.s.ext.omens = ['omen_prophecy_armageddon', 'omen_doom', 'omen_plague', 'omen_war', 'omen_famine', 'omen_death'];
    const devil = inst('crossroads_devil');
    g.s.spaces[p.space].cards.push(devil);
    const second: string[] = [];
    drive(g, REG.stranger.crossroads_devil(g, p, devil) as Gen<unknown>, (d) => {
      if (d.prompt.includes('要不要弃掉')) return 'yes';
      if (d.prompt.includes('第 1 个愿望')) return 'str';
      if (d.prompt.includes('第 2 个愿望')) {
        second.push(...d.options.map((o) => o.v));
        return 'craft';
      }
      return undefined;
    });
    expect(second).not.toContain('str');
    expect([p.str, p.craft]).toEqual([1, 1]);
  });

  it('附身者只在战斗（不是灵能战斗）中击败敌人后恢复生命', () => {
    const g = ready();
    const p = g.s.players[0];
    p.char = 'possessed';
    p.lives = 3;
    const foe = (psychic: boolean): Foe => ({ name: '狼', value: 3, psychic, cards: [inst('wolf')] });
    drive(g, (function* () { for (const f of hook('afterVictory')) yield* f(g, p, null, foe(true)); })());
    expect(p.lives).toBe(3);
    drive(g, (function* () { for (const f of hook('afterVictory')) yield* f(g, p, null, foe(false)); })());
    expect(p.lives).toBe(4);
  });

  it('蔓延的死亡：被当作亡灵的陌生人 / 随从攻击 +2', () => {
    const g = ready();
    const p = g.s.players[0];
    g.s.ext.omens = ['omen_spreading_death'];
    const bonus = (id: string) => hook('fightBonus').reduce((a, f) => a + f(g, p, false, { name: id, value: 3, psychic: false, cards: [inst(id)] }), 0);
    expect(bonus('hermit')).toBe(-2);
    expect(bonus('wolf')).toBe(0);
    expect(bonus('skeleton')).toBe(-2);
  });

  it('启示：放到冒险牌堆顶时可以任意排序', () => {
    const g = ready();
    const p = g.s.players[0];
    g.s.decks.harbinger.push('nephilim', 'skeleton', 'witch_cat', 'stones_of_time'); // 顶：stones_of_time
    const order = ['skeleton', 'stones_of_time', 'witch_cat'];
    const c = inst('revelations');
    const r = drive(g, REG.event.revelations(g, p, c, false) as Gen<unknown>, (d) => (d.prompt.includes('从上往下') ? order.shift() : undefined));
    expect(r.thrown).toBeUndefined();
    expect(g.s.adventure.slice(-4).reverse()).toEqual(['skeleton', 'stones_of_time', 'witch_cat', 'nephilim']);
  });

  it('洞开的坟墓：可以从先驱者弃牌堆拿物品', () => {
    const g = ready();
    const p = g.s.players[0];
    g.s.ext.omens = ['omen_prophecy_rise_of_the_dead', 'omen_open_graves', 'omen_spiteful_ghosts'];
    g.s.decks.harbinger_discard = ['white_maiden'];
    g.s.active = p.seat;
    let seen: string[] = [];
    const r = drive(g, REG.event.third_sign(g, p, inst('third_sign'), false) as Gen<unknown>, (d) => {
      if (d.seat === p.seat && d.prompt.includes('洞开的坟墓')) {
        seen = d.options.map((o) => o.v);
        return 'harbinger|white_maiden';
      }
      return 'none';
    });
    expect(r.thrown).toBeUndefined();
    expect(seen).toContain('harbinger|white_maiden');
    expect(p.followers.map((f) => f.id)).toContain('white_maiden');
    expect(g.s.decks.harbinger_discard).not.toContain('white_maiden');
  });

  it('掷骰最低者事件：由抽到的角色选把地形放到哪名最低者脚下', () => {
    const g = ready();
    const [p, q, r3] = g.s.players;
    p.space = OUTER[1];
    q.space = OUTER[3];
    r3.space = MIDDLE[3];
    g.s.ext.terrain = {};
    fixDice(g, [1, 1, 5]);
    let asked = false;
    drive(g, REG.event.falling_stars(g, p, inst('falling_stars'), false) as Gen<unknown>, (d) => {
      if (d.prompt.includes('陨坑')) {
        asked = true;
        return OUTER[3];
      }
      return undefined;
    });
    expect(asked).toBe(true);
    expect((g.s.ext.terrain as Record<string, string>)[OUTER[3]]).toBe('terrain_crater');
    expect([p.lives, q.lives, r3.lives]).toEqual([4, 4, 5]);
    expect(CARD.rain_of_toads.name).toBe('蟾蜍雨');
  });

  it('黑色星盘：在内域第一次抽到事件也掷先驱者表', () => {
    const g = ready();
    const p = g.s.players[0];
    p.space = 'i1';
    g.s.active = p.seat;
    p.objects.push(inst('black_astrolabe'));
    drive(g, (function* () { for (const f of hook('afterDraw')) yield* f(g, p, [inst('storm')]); })());
    expect(g.s.log.some((l) => l.t.includes('先驱者表'))).toBe(true);
    expect(g.s.ext.harbinger).toBeNull();
  });

  it('预卜术：回合开始和移动之后都能施放', () => {
    expect(REG.spell.augury.when).toEqual(['start', 'afterMove']);
  });
});
