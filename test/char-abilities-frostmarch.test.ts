// 冰霜之地 4 名角色：逐条能力的行为测试（（id#下标）对应 abilities 条目）
import { describe, expect, it } from 'vitest';
import { REG, answer, asked, countDice, decisionOf, drive, hero, meet, offered, ok, opt, picks, pull, resp, sayNo } from './helpers/abilitykit';
import { craft, spellLimit } from '../src/engine/stats';
import { encounterCharacter } from '../src/engine/combat';
import { encounterSpace, questCheck, spaceEffect } from '../src/engine/encounter';
import type { Quest } from '../src/engine/types';

describe('矮妖', () => {
  it('开局 2 个法术（leprechaun#0）', () => {
    expect(hero('leprechaun').p.spells).toHaveLength(2);
  });
  it('在森林可以选择不掷骰（leprechaun#1）', () => {
    const { g, p } = hero('leprechaun');
    const dice = countDice(g, [1]);
    const r = ok(drive(g, spaceEffect(g, p, 'forest'), sayNo));
    expect(asked(r, '森林：要不要掷骰')).toBe(true);
    expect(dice.n).toBe(0);
  });
  it('停在树林可以获得 3 金币（leprechaun#2）', () => {
    const { g, p } = hero('leprechaun');
    p.space = 'o3';
    g.s.spaces.o3.cards = [pull(g, 'healer')];
    ok(drive(g, encounterSpace(g, p), resp('char:leprechaun')));
    expect(p.gold).toBe(4);
  });
  it('移动骰掷出 6 可以传送到同区域任意一格（leprechaun#3）', () => {
    const { g, p } = hero('leprechaun');
    let res: unknown;
    for (const h of REG.hooks) if (h.moveRoll) {
      const r = ok(drive(g, h.moveRoll(g, p, 6, true), picks(resp('char:leprechaun'), (d) => (d.prompt.includes('传送到哪一格') ? 'o12' : undefined))));
      if (r.value === 'land') res = r.value;
      if (res) break;
    }
    expect(res).toBe('land');
    expect(p.space).toBe('o12');
  });
});

describe('死灵法师', () => {
  it('开局 2 个法术（necromancer#0）', () => {
    expect(hero('necromancer').p.spells).toHaveLength(2);
  });
  it('攻击角色时可以选灵能战斗（necromancer#1）', () => {
    const { g, p, q } = hero('necromancer');
    q.space = p.space;
    const r = ok(drive(g, encounterCharacter(g, p, q), opt('battle')));
    expect(r.asked[0].options.some((o) => o.v === 'psychic')).toBe(true);
  });
  it('灵体不会攻击他；智力更高时可以奴役，一场灵能战斗可以派出全部被奴役的灵体（necromancer#2）', () => {
    const { g, p } = hero('necromancer');
    const r0 = meet(g, p, ['wraith'], opt('leave'));
    expect(decisionOf(r0, '不会攻击')!.options.some((o) => o.v === 'enthral'), '亡灵智力 5 不低于 4：不能奴役').toBe(false);
    expect(p.lives).toBe(4);
    meet(g, p, ['spectre'], opt('enthral'));
    meet(g, p, ['shadow'], opt('enthral'));
    expect(p.followers.map((f) => f.bound)).toEqual(['craft', 'craft']);
    const base = craft(g.s, p, { psychic: true });
    p.fate = 0;
    const r = meet(g, p, ['wraith'], (d) => (d.prompt.includes('不会攻击') ? 'attack' : d.tag === 'fight' ? (d.options.some((o) => o.v === 'bound') ? 'bound' : 'roll') : undefined));
    expect(offered(r, 'bound')).toBe(true);
    const f = g.s.log.filter((l) => l.fight).at(-1)!.fight!;
    expect(f.a.base, '怨灵 3 + 暗影 2').toBe(base + 5);
    expect(p.followers, '用过就退场').toHaveLength(0);
  });
});

describe('食人魔酋长', () => {
  it('怪物不会攻击他，但他可以攻击（ogre_chieftain#0）', () => {
    const { g, p } = hero('ogre_chieftain');
    const r = meet(g, p, ['ogre'], opt('leave'));
    expect(decisionOf(r, '不会攻击')!.options.some((o) => o.v === 'attack')).toBe(true);
    expect(p.lives).toBe(6);
    expect(g.s.spaces[p.space].cards.map((c) => c.id)).toEqual(['ogre']);
  });
  it('战斗杀死怪物可以收为随从；一场战斗可以派出全部收服的怪物，用后退场（ogre_chieftain#1）', () => {
    const { g, p } = hero('ogre_chieftain');
    p.str = 20;
    const attack = (d: { prompt: string }) => (d.prompt.includes('不会攻击') ? 'attack' : undefined);
    meet(g, p, ['goblin'], picks(attack, answer('收服', 'yes')));
    meet(g, p, ['hobgoblin'], picks(attack, answer('收服', 'yes')));
    expect(p.followers.map((f) => f.bound)).toEqual(['str', 'str']);
    const r = meet(g, p, ['wolf'], (d) => (d.tag === 'fight' ? (d.options.some((o) => o.v === 'bound') ? 'bound' : 'roll') : undefined));
    expect(r.asked.find((d) => d.tag === 'fight')!.options.find((o) => o.v === 'bound')!.label).toContain('+5');
    expect(p.followers).toHaveLength(0);
    // 动物不是怪物：不问收服
    expect(asked(r, '收服')).toBe(false);
  });
});

describe('术士', () => {
  it('开局 2 个法术，从术士洞穴出发（warlock#0）', () => {
    const { p } = hero('warlock');
    expect(p.spells).toHaveLength(2);
    expect(p.space).toBe('m8');
  });
  it('回合开始可以把法术补满（warlock#1）', () => {
    const { g, p } = hero('warlock');
    p.spells = [];
    for (const h of REG.hooks) if (h.turnStart) ok(drive(g, h.turnStart(g, p), resp('char:warlock')));
    expect(p.spells.length).toBe(spellLimit(g.s, p));
  });
  it('完成任务时可以改为从购买牌堆免费拿 1 张（warlock#2）', () => {
    const { g, p } = hero('warlock');
    p.quest = { id: 'q_enemy', kills: 1 } as Quest;
    const r = drive(g, questCheck(g, p), picks(answer('任务奖励', 'no'), opt('p_sword')));
    if (r.thrown) throw r.thrown;
    expect(asked(r, '任务奖励：拿护符，还是从购买牌堆')).toBe(true);
    expect(p.objects.map((o) => o.id)).toEqual(['p_sword']);
  });
});
