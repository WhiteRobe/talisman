// 血月 3 名角色：逐条能力的行为测试（（id#下标）对应 abilities 条目）
import { describe, expect, it } from 'vitest';
import { REG, asked, drive, hero, ok, opt, picks, pull, resp } from './helpers/abilitykit';
import { drawCards, encounterSpace, spaceEffect } from '../src/engine/encounter';

describe('末日预言者', () => {
  it('任何角色抽到敌人时恢复 1 点命运（doomsayer#0）', () => {
    const { g, p, q } = hero('doomsayer');
    p.fate = 1;
    q.space = 'o1';
    g.s.spaces.o1.cards = [];
    g.s.adventure.push('ogre');
    ok(drive(g, drawCards(g, q, 1)));
    expect(p.fate).toBe(2);
  });
  it('任何角色抽到事件时获得 1 个法术（doomsayer#1）', () => {
    const { g, p, q } = hero('doomsayer');
    p.spells = [];
    q.space = 'o1';
    g.s.spaces.o1.cards = [];
    g.s.adventure.push('angel');
    ok(drive(g, drawCards(g, q, 1)));
    expect(p.spells).toHaveLength(1);
  });
  it('自己抽到不是敌人也不是事件的牌，可以多抽 1 张，每回合一次（doomsayer#2）', () => {
    const { g, p } = hero('doomsayer');
    p.space = 'o1';
    g.s.spaces.o1.cards = [];
    g.s.adventure.push('enchanter', 'healer', 'bag_of_gold');
    const n = g.s.adventure.length;
    const r = ok(drive(g, drawCards(g, p, 1), resp('char:doomsayer')));
    expect(asked(r, '末日预言者：要不要多抽 1 张')).toBe(true);
    expect(n - g.s.adventure.length).toBe(2);
    g.s.spaces.o1.cards = [];
    const r2 = ok(drive(g, drawCards(g, p, 1), resp('char:doomsayer')));
    expect(asked(r2, '末日预言者'), '本回合用过了').toBe(false);
  });
});

describe('盗墓贼', () => {
  it('抽牌格可以先抽冒险弃牌堆顶的 1 张，每回合一次（grave_robber#0）', () => {
    const { g, p } = hero('grave_robber');
    p.space = 'o1';
    g.s.spaces.o1.cards = [];
    g.s.advDiscard.push('bag_of_gold');
    ok(drive(g, drawCards(g, p, 1), resp('char:grave_robber')));
    expect(g.s.spaces.o1.cards.map((c) => c.id)).toEqual(['bag_of_gold']);
    g.s.spaces.o1.cards = [];
    g.s.advDiscard.push('two_bags_of_gold');
    const r = ok(drive(g, drawCards(g, p, 1), resp('char:grave_robber')));
    expect(r.asked.some((d) => d.resp?.src === 'char:grave_robber'), '本回合用过了').toBe(false);
  });
  it('弃掉的冒险牌放到弃牌堆底（grave_robber#1）', () => {
    const { g, p } = hero('grave_robber');
    g.s.advDiscard.push('angel');
    g.discard(pull(g, 'ogre'), p);
    expect(g.s.advDiscard[0]).toBe('ogre');
    expect(g.s.advDiscard.at(-1)).toBe('angel');
  });
  it('拜访墓地可以看牌堆顶 8 张，拿走 1 件物品，其余弃到弃牌堆底（grave_robber#2）', () => {
    const { g, p } = hero('grave_robber');
    g.s.adventure.push('ogre', 'angel', 'goblin', 'wolf', 'healer', 'enchanter', 'bear', 'sword');
    g.s.advDiscard.push('storm');
    const n = g.s.adventure.length;
    for (const h of REG.hooks) if (h.spaceVisit) ok(drive(g, h.spaceVisit(g, p, 'graveyard'), opt('sword')));
    expect(p.objects.map((o) => o.id)).toEqual(['sword']);
    expect(n - g.s.adventure.length).toBe(8);
    expect(g.s.advDiscard.at(-1), '原来的弃牌堆顶不变').toBe('storm');
    expect(g.s.advDiscard.slice(0, 7)).toContain('ogre');
  });
});

describe('吸血鬼猎人', () => {
  it('抽完牌后可以调查：弃掉 1 张不是敌人的牌，再抽 1 张必须遭遇（vampire_hunter#0）', () => {
    const { g, p } = hero('vampire_hunter');
    p.space = 'o1';
    g.s.spaces.o1.cards = [];
    g.s.adventure.push('bag_of_gold', 'healer');
    const r = ok(drive(g, drawCards(g, p, 1), (d) => (d.resp?.src === 'char:vampire_hunter' ? d.options.find((o) => o.label.includes('治疗师'))?.v : undefined)));
    expect(asked(r, '吸血鬼猎人：调查')).toBe(true);
    expect(g.s.spaces.o1.cards.map((c) => c.id)).toEqual(['bag_of_gold']);
    expect(r.asked.find((d) => d.resp?.src === 'char:vampire_hunter')!.options.length).toBe(2);
  });
  it('与敌人战斗或灵能战斗时攻击 +1；与角色战斗不加（vampire_hunter#1）', () => {
    const { g, p, q } = hero('vampire_hunter');
    const bonus = (vs: Parameters<NonNullable<(typeof REG.hooks)[number]['fightBonus']>>[3], psychic: boolean) => REG.hooks.reduce((a, h) => a + (h.fightBonus?.(g, p, psychic, vs) ?? 0), 0);
    // 白天 / 夜晚的通用加成（破晓凯旋之类）不在这里：开局没有月相牌生效
    const base = 0;
    expect(bonus({ name: '哥布林', value: 2, psychic: false, cards: [{ uid: -1, id: 'goblin' }] }, false) - base).toBe(1);
    expect(bonus({ name: '怨灵', value: 3, psychic: true, cards: [{ uid: -1, id: 'spectre' }] }, true) - base).toBe(1);
    expect(bonus(q, false)).toBe(0);
  });
  it('拜访墓地可以改为抽 1 张冒险牌，不结算墓地文字（vampire_hunter#2）', () => {
    const { g, p } = hero('vampire_hunter');
    p.space = 'o2';
    g.s.spaces.o2.cards = [];
    g.s.adventure.push('bag_of_gold');
    const r = ok(drive(g, encounterSpace(g, p), picks(resp('char:vampire_hunter'), resp('char:vampire_hunter', 'none'))));
    expect(asked(r, '吸血鬼猎人：要不要在墓地改为抽 1 张')).toBe(true);
    expect(p.lives, '善良角色在墓地本该失去 1 条生命').toBe(4);
    expect(p.gold).toBe(2);
    void spaceEffect;
  });
});
