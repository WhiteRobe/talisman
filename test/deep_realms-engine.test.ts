import { describe, expect, it } from 'vitest';
import { EndTurn, Game, ENGINE_VERSION, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision, type Player } from '../src/engine/types';
import { encounterCharacter, fightCreature, rerollDie } from '../src/engine/combat';
import { REG } from '../src/engine/registry';
import { craft, strength } from '../src/engine/stats';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));
const newGame = (packs: string[]) => new Game({ seed: 5, options: { ...DEFAULT_OPTIONS, packs: ['base', ...packs] }, seats: seats(3), v: ENGINE_VERSION });

/** 让 AI 走到对局开始 */
function start(g: Game) {
  for (let i = 0; i < 200 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
}
/** 直接驱动一个引擎生成器：pick 回答每个决策（缺省“是”，否则交给 AI） */
function drive<T>(g: Game, gen: Gen<T>, pick: (d: Decision) => string | undefined = () => undefined): T {
  let r = gen.next(undefined as unknown as string[]);
  while (!r.done) r = gen.next(r.value.map((d) => pick(d) ?? (d.tag === 'yesno' ? 'yes' : aiChoose(g, d))));
  return r.value;
}
/** 吞掉回合结束（阵亡等） */
function run(g: Game, gen: Gen<unknown>, pick?: (d: Decision) => string | undefined) {
  try {
    drive(g, gen, pick);
  } catch (e) {
    if (!(e instanceof EndTurn)) throw e;
  }
}
/** 两名不在行动的角色 */
const bystanders = (g: Game): [Player, Player] => {
  const list = g.s.players.filter((q) => q.seat !== g.s.active);
  return [list[0], list[1]];
};

describe('深渊国度：桥牌与隧道牌', () => {
  it('扫把星：花命运重掷出相同的点数就死', () => {
    const g = newGame(['city', 'dungeon', 'deep_realms']);
    start(g);
    const [p] = bystanders(g);
    p.followers = [g.inst('jinx')];
    g.d6 = () => 4;
    drive(g, rerollDie(g, p, 2));
    expect(p.char).not.toBeNull();
    drive(g, rerollDie(g, p, 4));
    expect(p.char).toBeNull();
  });

  it('龙亡灵：不能用武器、盔甲、法术，也不能花命运', () => {
    const rule = REG.enemy.dragon_wraith;
    expect(rule).toMatchObject({ noFate: true, noSpells: true, noWeapons: true, noArmour: true });
    const g = newGame(['city', 'dungeon', 'deep_realms']);
    start(g);
    const [p] = bystanders(g);
    p.char = 'troll';
    p.objects = [g.inst('p_sword')];
    expect(strength(g.s, p, { battle: true, noWeapons: true })).toBeLessThan(strength(g.s, p, { battle: true }));
    // 战斗前的菜单里没有法术
    p.spells = [g.inst('psionic_blast'), g.inst('invisibility')];
    p.cast = 0;
    const seen: string[] = [];
    run(g, fightCreature(g, p, { name: '龙亡灵', value: 7, psychic: true, cards: [g.inst('dragon_wraith')], rule }, {}), (d) => {
      if (d.tag === 'fight' || d.tag === 'yesno') seen.push(...d.options.map((o) => o.v));
      return d.tag === 'fight' ? 'roll' : d.tag === 'yesno' ? 'no' : undefined;
    });
    expect(seen.some((v) => v.startsWith('evade:') || v.startsWith('bspell:'))).toBe(false);
  });

  it('冥河护符：持有者在王冠上时别人不能恢复或获得生命', () => {
    const g = newGame(['city', 'dungeon', 'deep_realms']);
    start(g);
    const [p, q] = bystanders(g);
    q.space = 'crown';
    q.objects = [g.inst('stygian_talisman')];
    p.lives = 1;
    g.gainLife(p, 1);
    expect(p.lives).toBe(1);
    expect(g.heal(p, 1)).toBe(0);
    q.lives = 1;
    g.gainLife(q, 1);
    expect(q.lives).toBe(2);
    q.space = 'o1';
    g.gainLife(p, 1);
    expect(p.lives).toBe(2);
  });

  it('万古之书：在王冠上每轮一次连续进行 2 个回合', () => {
    const g = newGame(['city', 'dungeon', 'deep_realms']);
    start(g);
    const p = g.cur;
    p.space = 'crown';
    p.objects = [g.inst('tome_of_ages')];
    const end = () => { for (const h of REG.hooks) if (h.turnEnd) run(g, h.turnEnd(g, p)); };
    end();
    expect(g.s.extraTurns).toBe(1);
    end();
    expect(g.s.extraTurns).toBe(1);
  });

  it('恐惧号角：12 杀死对方，2 杀死自己', () => {
    const g = newGame(['city', 'dungeon', 'deep_realms']);
    start(g);
    const a = g.cur;
    const [b] = bystanders(g);
    a.objects = [g.inst('horn_of_dread')];
    a.fate = 0;
    g.d6 = () => 6;
    run(g, encounterCharacter(g, a, b));
    expect(b.char).toBeNull();
    const [, c] = bystanders(g);
    g.d6 = () => 1;
    run(g, encounterCharacter(g, a, c));
    expect(a.char).toBeNull();
    expect(c.char).not.toBeNull();
  });
});

describe('冥界：限制交战手段的敌人', () => {
  it('布卡不能用随从、克雷尔不能用物品、波尔杜不能用法术', () => {
    expect(REG.enemy.boukha.noFollowers).toBe(true);
    expect(REG.enemy.crail.noObjects).toBe(true);
    expect(REG.enemy.poldhu.noSpells).toBe(true);
    const g = newGame(['nether_realm']);
    start(g);
    const [p] = bystanders(g);
    p.char = 'troll';
    p.objects = [g.inst('p_sword'), g.inst('p_helmet')];
    p.followers = [g.inst('unicorn')];
    expect(strength(g.s, p, { battle: true, noObjects: true })).toBe(strength(g.s, p, { battle: true }) - 1);
    expect(craft(g.s, p, { noFollowers: true })).toBe(craft(g.s, p) - 1);
    // 波尔杜：战斗前菜单没有心灵冲击
    p.spells = [g.inst('psionic_blast')];
    p.cast = 0;
    const menu = (rule: typeof REG.enemy[string] | undefined) => {
      const seen: string[] = [];
      run(g, fightCreature(g, p, { name: '敌人', value: 1, psychic: false, rule }, {}), (d) => {
        if (d.tag === 'fight') seen.push(...d.options.map((o) => o.v));
        return d.tag === 'fight' ? 'roll' : d.tag === 'yesno' ? 'no' : undefined;
      });
      return seen;
    };
    expect(menu(undefined).some((v) => v.startsWith('psionic:'))).toBe(true);
    p.spells = [g.inst('psionic_blast')];
    expect(menu(REG.enemy.poldhu).some((v) => v.startsWith('psionic:'))).toBe(false);
  });
});
