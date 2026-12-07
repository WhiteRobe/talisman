// 地下城 5 名角色：逐条能力的行为测试（（id#下标）对应 abilities 条目）
import { describe, expect, it } from 'vitest';
import { REG, answer, asked, countDice, drive, fixDice, hero, label, meet, ok, opt, picks, pull, resp, sayYes } from './helpers/abilitykit';
import { strength } from '../src/engine/stats';
import { characterBattle } from '../src/engine/combat';
import { encounterSpace, resolveCards, spaceEffect } from '../src/engine/encounter';
import { castSpell } from '../src/engine/game';

describe('亚马逊', () => {
  it('移动时掷 2 颗骰任选一个点数（amazon#0）', () => {
    const { g, p } = hero('amazon');
    countDice(g, [5]);
    let steps = 2;
    let chose = false;
    for (const h of REG.hooks) if (h.moveRoll) {
      const r = ok(drive(g, h.moveRoll(g, p, steps, true), (d) => (d.prompt.includes('用哪个点数') ? ((chose = true), '5') : undefined)));
      if (typeof r.value === 'number') steps = r.value;
    }
    expect(chose).toBe(true);
    expect(steps).toBe(5);
  });
  it('战斗落败或打平可以再战一次，只算第二次（生物和角色都行）（amazon#1）', () => {
    const { g, p, q } = hero('amazon');
    p.fate = 0;
    // 亚马逊 3 对哥布林 2：第一次 1 对 6 输，重打 6 对 1 赢
    fixDice(g, [1, 6, 6, 1]);
    const r = meet(g, p, ['goblin'], resp('char:amazon'));
    expect(asked(r, '亚马逊可以不算这次')).toBe(true);
    expect(p.trophies.map((t) => t.id)).toEqual(['goblin']);
    expect(p.lives).toBe(4);
    q.space = p.space;
    q.fate = 0;
    fixDice(g, [1, 6, 6, 1]);
    const r2 = ok(drive(g, characterBattle(g, p, q, false), picks(resp('char:amazon'), opt('life'))));
    expect(asked(r2, '亚马逊可以不算这次')).toBe(true);
    expect(q.lives).toBe(4);
    expect(p.lives).toBe(4);
  });
});

describe('角斗士', () => {
  it('开局有头盔（gladiator#0）', () => {
    expect(hero('gladiator').p.objects.map((o) => o.id)).toEqual(['p_helmet']);
  });
  it('用盔甲掷骰时 +1（头盔掷 5 + 1 = 6 挡住）（gladiator#1）', () => {
    const { g, p } = hero('gladiator');
    p.fate = 0;
    fixDice(g, [5]);
    ok(drive(g, g.loseLife(p, 1, '战斗', { armour: true, fight: true }), sayYes));
    expect(p.lives).toBe(5);
  });
  it('每名参战的随从使战斗力量 +1（gladiator#2）', () => {
    const { g, p } = hero('gladiator');
    p.followers = [pull(g, 'guide'), pull(g, 'mule')];
    expect(strength(g.s, p, { battle: true }) - strength(g.s, p)).toBe(2);
  });
  it('被角色在战斗中击败时，胜者还可以杀死他 1 名随从（gladiator#3）', () => {
    const { g, p, q } = hero('gladiator');
    q.space = p.space;
    q.str = 20;
    q.fate = 0;
    p.fate = 0;
    p.objects = [];
    p.followers = [pull(g, 'guide')];
    const r = ok(drive(g, characterBattle(g, q, p, false), picks(answer('角斗士的随从', 'yes'), opt('gold'))));
    expect(asked(r, '角斗士的随从也参战了')).toBe(true);
    expect(p.followers).toHaveLength(0);
  });
});

describe('吉普赛人', () => {
  it('开局 1 个法术（gypsy#0）', () => {
    expect(hero('gypsy').p.spells).toHaveLength(1);
  });
  it('有事件被抽出时可以预知，自己不受影响、别人照常（gypsy#1）', () => {
    const { g, p, q } = hero('gypsy');
    // 别人在同一区域抽到瘟疫：吉普赛人避开，抽到的人照常失去生命
    q.space = 'o7';
    p.space = 'o9';
    g.s.spaces.o7.cards = [pull(g, 'pestilence')];
    const r = ok(drive(g, resolveCards(g, q, { blocked: false }), resp('char:gypsy')));
    expect(r.asked.some((d) => d.seat === 0 && d.resp?.src === 'char:gypsy')).toBe(true);
    expect(p.lives).toBe(4);
    expect(q.lives).toBe(4);
  });
  it('别人把法术弃掉时可以拿走（gypsy#2）', () => {
    const { g, p, q } = hero('gypsy');
    p.spells = [];
    const c = pull(g, 'healing');
    q.spells = [c];
    q.castMax = 1;
    q.cast = 0;
    q.lives = 3;
    ok(drive(g, castSpell(g, q, c), (d) => (d.resp?.src === 'char:gypsy' ? 'yes' : d.seat === 1 && d.options.some((o) => o.v === String(q.seat)) ? String(q.seat) : undefined)));
    expect(p.spells.map((x) => x.id)).toEqual(['healing']);
  });
});

describe('哲学家', () => {
  it('开局 1 个法术（philosopher#0）', () => {
    expect(hero('philosopher').p.spells).toHaveLength(1);
  });
  it('停在有冒险牌的格子可以换掉 1 张，补抽的必须遭遇（philosopher#1）', () => {
    const { g, p } = hero('philosopher');
    g.s.adventure.push('bag_of_gold');
    const r = meet(g, p, ['ogre'], picks(resp('char:philosopher', ''), label('食人魔')));
    expect(asked(r, '哲学家')).toBe(true);
    expect(g.s.advDiscard).toContain('ogre');
    expect(p.lives).toBe(4);
  });
  it('抽到不想要的法术可以弃掉重抽，重抽的必须留下（philosopher#2）', () => {
    const { g, p } = hero('philosopher');
    p.spells = [];
    g.s.spellDeck.push('healing', 'teleport');
    const r = ok(drive(g, g.gainSpell(p, 1), resp('char:philosopher', 'no')));
    expect(r.asked.filter((d) => d.resp?.src === 'char:philosopher')).toHaveLength(1);
    expect(p.spells.map((x) => x.id)).toEqual(['healing']);
  });
});

describe('剑客', () => {
  it('自己回合里赢得战斗，额外进行一个回合（每轮一次）（swashbuckler#0）', () => {
    const { g, p } = hero('swashbuckler');
    p.str = 20;
    meet(g, p, ['goblin']);
    expect(g.s.extraTurns).toBe(1);
    meet(g, p, ['wolf']);
    expect(g.s.extraTurns).toBe(1);
  });
  it('停在田野可以多抽 1 张，两张都要遭遇（swashbuckler#1）', () => {
    const { g, p } = hero('swashbuckler');
    p.space = 'o1';
    g.s.spaces.o1.cards = [];
    g.s.adventure.push('healer', 'enchanter');
    const n = g.s.adventure.length;
    const r = ok(drive(g, encounterSpace(g, p), resp('char:swashbuckler')));
    expect(asked(r, '剑客：要不要在田野多抽 1 张')).toBe(true);
    expect(n - g.s.adventure.length).toBe(2);
  });
  it('在酒馆掷骰后可以 +1（swashbuckler#2）', () => {
    const { g, p } = hero('swashbuckler');
    p.fate = 0;
    fixDice(g, [3]);
    const r = ok(drive(g, spaceEffect(g, p, 'tavern'), resp('char:swashbuckler')));
    expect(asked(r, '剑客可以 +1')).toBe(true);
    expect(p.gold, '3 → 4：赌钱赢 1 金币').toBe(2);
  });
});
