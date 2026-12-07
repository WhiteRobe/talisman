// 龙 6 名角色：逐条能力的行为测试（（id#下标）对应 abilities 条目）
import { describe, expect, it } from 'vitest';
import { CARD, REG, answer, asked, drive, fixDice, hero, hooks, meet, menuDo, ok, opt, picks, pull, resp, sayYes } from './helpers/abilitykit';
import { CARDS } from '../src/data';
import { castSpell } from '../src/engine/game';
import { characterBattle } from '../src/engine/combat';
import { encounterSpace, pray } from '../src/engine/encounter';
import { dragonRage } from '../src/engine/packs/dragon';

const fightPick = (v: string) => (d: { tag: string; options: { v: string }[] }) => (d.tag === 'fight' ? (d.options.some((o) => o.v === v) ? v : 'roll') : undefined);

describe('猎龙人', () => {
  it('开局有斧头（dragon_hunter#0）', () => {
    expect(hero('dragon_hunter').p.objects.map((o) => o.id)).toEqual(['p_axe']);
  });
  it('可以不掷骰，改为移动到本区域最近的龙那里（dragon_hunter#1）', () => {
    const { g, p } = hero('dragon_hunter');
    p.space = 'o1';
    g.s.spaces.o5.cards = [pull(g, 'dragon')];
    g.s.spaces.o12.cards = [pull(g, 'wyvern_g')];
    menuDo(g, p, '猎龙', opt('o5'));
    expect(p.space).toBe('o5');
  });
  it('与敌人战斗可以致命一击：2 颗骰相加；掷出对子自动落败（dragon_hunter#2）', () => {
    const { g, p } = hero('dragon_hunter');
    p.fate = 0;
    fixDice(g, [5, 6, 1]);
    meet(g, p, ['ogre'], fightPick('dg:deadly'));
    expect(p.trophies.map((t) => t.id)).toEqual(['ogre']);
    p.str = 20;
    // 先掷出普通攻击骰（1），致命一击再掷 2 颗（3、3）
    fixDice(g, [1, 3, 3]);
    meet(g, p, ['goblin'], fightPick('dg:deadly'));
    expect(p.lives, '对子：力量 20 也自动落败').toBe(3);
  });
});

describe('火焰巫师', () => {
  it('回合开始可以获得 1 个法术（fire_wizard#0）', () => {
    const { g, p } = hero('fire_wizard');
    hooks(g, 'turnStart', p);
    expect(p.spells).toHaveLength(1);
  });
  it('即将战斗时可以炎爆：骰 + 智力超过生物力量就杀死它（不留作战利品）；没超过就不能掷攻击骰（fire_wizard#1）', () => {
    const { g, p } = hero('fire_wizard');
    p.fate = 0;
    fixDice(g, [6]);
    meet(g, p, ['ogre'], fightPick('dg:blast'));
    expect(g.s.spaces[p.space].cards).toHaveLength(0);
    expect(p.trophies).toHaveLength(0);
    fixDice(g, [1], 6);
    meet(g, p, ['ogre'], fightPick('dg:blast'));
    const f = g.s.log.filter((l) => l.fight).at(-1)!.fight!;
    expect(f.a.roll.filter(Boolean), '这次不能掷攻击骰').toEqual([]);
  });
  it('炎爆对角色：超过他的力量，他失去 1 条生命（fire_wizard#1）', () => {
    const { g, p, q } = hero('fire_wizard');
    q.space = p.space;
    p.fate = 0;
    fixDice(g, [6]);
    ok(drive(g, characterBattle(g, p, q, false), fightPick('dg:blast')));
    expect(q.lives).toBe(4);
  });
  it('不受龙的喷吐影响（fire_wizard#2）', () => {
    const { g, p } = hero('fire_wizard');
    p.str = 20;
    fixDice(g, [], 6);
    meet(g, p, ['fire_drake'], opt('roll'));
    expect(g.s.log.some((l) => l.t.includes('不受') && l.t.includes('喷吐'))).toBe(true);
    expect(p.lives).toBe(4);
  });
});

describe('驭龙者', () => {
  it('与龙战斗或灵能战斗时攻击骰 +3（dragon_rider#0）', () => {
    const { g, p } = hero('dragon_rider');
    const bonus = (id: string, psychic: boolean) => REG.hooks.reduce((a, h) => a + (h.fightBonus?.(g, p, psychic, { name: CARD[id].name, value: 7, psychic, dragon: true, cards: [{ uid: -1, id }] }) ?? 0), 0);
    expect(bonus('wyvern_g', false)).toBe(3);
    expect(bonus('topaz_dragon', true)).toBe(3);
    expect(REG.hooks.reduce((a, h) => a + (h.fightBonus?.(g, p, false, { name: '哥布林', value: 2, psychic: false, cards: [{ uid: -1, id: 'goblin' }] }) ?? 0), 0)).toBe(0);
  });
  it('击败龙可以俘获它当随从（只能 1 条）：移动骰可以加至多 3，攻击骰掷 2 颗取高（dragon_rider#1）', () => {
    const { g, p } = hero('dragon_rider');
    p.str = 20;
    meet(g, p, ['wyvern_g'], answer('俘获', 'yes'));
    expect(p.followers.map((f) => f.id)).toEqual(['wyvern_g']);
    expect(p.trophies).toHaveLength(0);
    const r = meet(g, p, ['brimstone_wyvern'], answer('俘获', 'yes'));
    expect(asked(r, '俘获'), '已经有 1 条了').toBe(false);
    let steps = 2;
    for (const h of REG.hooks) if (h.moveRoll) {
      const x = ok(drive(g, h.moveRoll(g, p, steps, true), answer('驭龙飞行', '3')));
      if (typeof x.value === 'number') steps = x.value;
    }
    expect(steps).toBe(5);
    fixDice(g, [6]);
    const dice = [2];
    for (const h of REG.hooks) h.attackDice?.(g, p, dice, false, { name: '哥布林', value: 2, psychic: false });
    expect(dice).toEqual([6]);
  });
});

describe('戏法师', () => {
  it('开局 1 个法术（conjurer#0）', () => {
    expect(hero('conjurer').p.spells).toHaveLength(1);
  });
  it('施放最后一个法术后再得 1 个（conjurer#1）', () => {
    const { g, p } = hero('conjurer');
    p.lives = 2;
    p.spells = [pull(g, 'healing')];
    p.castMax = 1;
    ok(drive(g, castSpell(g, p, p.spells[0])));
    expect(p.spells).toHaveLength(1);
  });
  it('抽牌格还没有牌时，可以把同区域一张冒险牌变过来（每轮一次）（conjurer#2）', () => {
    const { g, p } = hero('conjurer');
    p.space = 'o1';
    g.s.spaces.o1.cards = [];
    const bag = pull(g, 'bag_of_gold');
    g.s.spaces.o3.cards = [bag];
    const n = g.s.adventure.length;
    ok(drive(g, encounterSpace(g, p), resp('char:conjurer', String(bag.uid))));
    expect(g.s.spaces.o3.cards).toHaveLength(0);
    expect(g.s.adventure.length, '已经有牌了，不再抽').toBe(n);
    expect(p.gold).toBe(2);
    g.s.spaces.o3.cards = [pull(g, 'bag_of_gold')];
    const r = ok(drive(g, encounterSpace(g, p)));
    expect(r.asked.some((d) => d.resp?.src === 'char:conjurer'), '本轮用过了').toBe(false);
  });
});

describe('龙之女祭司', () => {
  it('开局 2 个法术（dragon_priestess#0）', () => {
    expect(hero('dragon_priestess').p.spells).toHaveLength(2);
  });
  it('遭遇邪教徒可以收为随从，不攻击（dragon_priestess#1）', () => {
    const { g, p } = hero('dragon_priestess');
    const cultist = CARDS.find((c) => c.sub === 'cultist' && c.pack === 'dragon' && c.type === 'enemy' && c.deck === 'adventure') ?? CARDS.find((c) => c.id === 'varthrax_zealot')!;
    const r = meet(g, p, [cultist.id], resp('char:dragon_priestess'));
    expect(r.asked.some((d) => d.tag === 'fight')).toBe(false);
    expect(p.followers.map((f) => f.id)).toEqual([cultist.id]);
  });
  it('祈祷掷骰后可以让随从举行仪式，每名 +1（dragon_priestess#2）', () => {
    const { g, p } = hero('dragon_priestess');
    p.followers = [pull(g, 'guide'), pull(g, 'mule')];
    p.fate = 0;
    p.spells = [];
    fixDice(g, [4]);
    const r = ok(drive(g, pray(g, p, 'chapel'), answer('让几名随从参加仪式', '2')));
    expect(asked(r, '让几名随从参加仪式')).toBe(true);
    expect(p.spells, '4 + 2 = 6：获得法术').toHaveLength(1);
  });
  it('遭遇龙可以献祭：弃 1 张牌，在神殿祈祷；被奴役改为失去下一回合（dragon_priestess#3）', () => {
    const { g, p } = hero('dragon_priestess');
    p.fate = 0;
    const s = p.spells[0];
    fixDice(g, [2, 3]);
    const r = meet(g, p, ['wyvern_g'], picks(answer('献祭', 'yes'), opt(String(s.uid))));
    expect(r.asked.some((d) => d.tag === 'fight')).toBe(false);
    expect(p.spells).not.toContain(s);
    expect(p.enslaved).toBeFalsy();
    expect(p.miss, '神殿掷 5 是被奴役：改为失去下一回合').toBe(1);
  });
  it('不受龙怒影响（dragon_priestess#4）', () => {
    const { g, p } = hero('dragon_priestess');
    const spells = p.spells.length;
    ok(drive(g, dragonRage(g, p, 'grilipus'), sayYes));
    expect(p.spells).toHaveLength(spells);
    expect(p.lives).toBe(4);
  });
});

describe('牛头人', () => {
  it('自己回合里即将战斗时冲撞：移动骰点数加到力量上（minotaur#0）', () => {
    const { g, p } = hero('minotaur');
    g.s.active = p.seat;
    for (const h of REG.hooks) if (h.moveRoll) ok(drive(g, h.moveRoll(g, p, 5, true)));
    const bonus = () => REG.hooks.reduce((a, h) => a + (h.fightBonus?.(g, p, false, { name: '哥布林', value: 2, psychic: false, cards: [{ uid: -1, id: 'goblin' }] }) ?? 0), 0);
    expect(bonus()).toBe(5);
    g.s.active = 1;
    expect(bonus(), '别人的回合不算').toBe(0);
  });
  it('不能用任何盔甲（含信仰之盾这类盔甲物品）（minotaur#1）', () => {
    const { g, p } = hero('minotaur');
    p.objects = [pull(g, 'p_helmet')];
    p.fate = 0;
    fixDice(g, [6]);
    ok(drive(g, g.loseLife(p, 1, '战斗', { armour: true, fight: true }), sayYes));
    expect(p.lives).toBe(4);
  });
});
