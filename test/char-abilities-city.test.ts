// 城市 6 名角色：逐条能力的行为测试（（id#下标）对应 abilities 条目）
import { describe, expect, it } from 'vitest';
import { CARD, REG, answer, asked, decisionOf, drive, fixDice, hero, label, meet, menuDo, menuOf, ok, opt, picks, pull, resp, sayYes } from './helpers/abilitykit';
import { capacity, craft, objectLoad, strength } from '../src/engine/stats';
import { attackBase, characterBattle, encounterCharacter, hookBonus } from '../src/engine/combat';
import { drawCards, shop, spaceEffect } from '../src/engine/encounter';
import { viewFor } from '../src/engine/view';
import { rollMove } from '../src/engine/turn';

describe('赏金猎人', () => {
  it('击败阵营不同的角色，除通常奖励外再得 1 金币（bounty_hunter#0）', () => {
    const { g, p, q } = hero('bounty_hunter');
    q.space = p.space;
    q.gold = 2;
    q.fate = 0;
    p.fate = 0;
    p.str = 10;
    ok(drive(g, characterBattle(g, p, q, false), opt('gold')));
    expect(p.gold, '1 + 奖励 1 + 赏金 1').toBe(3);
    q.align = 'evil';
    ok(drive(g, characterBattle(g, p, q, false), opt('gold')));
    expect(p.gold, '同阵营：只有通常奖励').toBe(4);
  });
  it('杀死敌人可以得 1 金币（bounty_hunter#1）', () => {
    const { g, p } = hero('bounty_hunter');
    p.str = 20;
    meet(g, p, ['goblin']);
    expect(p.gold).toBe(2);
  });
  it('战斗打平改为获胜（bounty_hunter#2）', () => {
    const { g, p } = hero('bounty_hunter');
    p.fate = 0;
    fixDice(g, [], 3);
    const foe = { name: '哥布林', value: 2, psychic: false, cards: [{ uid: -1, id: 'goblin' }] };
    p.str += 2 - (attackBase(g, p, false, {}, foe) + hookBonus(g, p, false, foe));
    meet(g, p, ['goblin']);
    expect(p.trophies.map((t) => t.id)).toEqual(['goblin']);
    expect(p.lives).toBe(4);
  });
  it('可以从同格角色那里任选 1 张战利品拿走（bounty_hunter#3）', () => {
    const { g, p, q } = hero('bounty_hunter');
    q.space = p.space;
    const t = pull(g, 'ogre');
    q.trophies = [pull(g, 'goblin'), t];
    ok(drive(g, encounterCharacter(g, p, q), picks(opt('ct:trophy'), opt(String(t.uid)))));
    expect(p.trophies).toEqual([t]);
    expect(q.trophies.map((x) => x.id)).toEqual(['goblin']);
  });
});

describe('飞贼', () => {
  it('格上有 2 张以上的牌时可以按任意顺序遭遇（cat_burglar#0）', () => {
    const { g, p } = hero('cat_burglar');
    p.str = 20;
    const r = meet(g, p, ['healer', 'goblin']);
    expect(r.asked.some((d) => d.prompt.includes('顺序') || d.prompt.includes('先遭遇') || d.resp?.src === 'char:cat_burglar')).toBe(true);
  });
  it('拜访能买东西的地方可以改为行窃：骰 + 价格 ≤ 智力就免费拿走，否则失去下一回合并弃掉（基础版铁匠也算）（cat_burglar#1）', () => {
    const { g, p } = hero('cat_burglar');
    p.fate = 0;
    p.gold = 0;
    fixDice(g, [1]);
    const r = ok(drive(g, shop(g, p, [['p_sword', 1]], '铁匠', false), (d) => (d.options.some((o) => o.v === 'steal:p_sword') ? 'steal:p_sword' : 'done')));
    expect(r.asked[0].options.some((o) => o.v === 'steal:p_sword')).toBe(true);
    expect(p.objects.map((o) => o.id)).toEqual(['p_sword']);
    const stock = g.s.purchase.p_axe;
    fixDice(g, [6]);
    const r2 = drive(g, shop(g, p, [['p_axe', 2]], '铁匠', false), opt('steal:p_axe'));
    expect(r2.stop).toBeDefined();
    expect(p.miss).toBe(1);
    expect(p.objects.map((o) => o.id)).toEqual(['p_sword']);
    expect(g.s.purchase.p_axe, '失手的那件放回去').toBe(stock);
  });
});

describe('元素使', () => {
  it('开局选力量或智力 +4，之后每回合可以换一次（elementalist#0）', () => {
    const { g, p, c } = hero('elementalist', { pick: opt('str') });
    expect(strength(g.s, p)).toBe(c.str + 4);
    menuDo(g, p, '元素使');
    expect(strength(g.s, p)).toBe(c.str);
    expect(craft(g.s, p)).toBe(c.craft + 4);
    expect(menuOf(g, p).options.some((o) => o.v === 'ct:elem'), '本回合已经换过').toBe(false);
  });
  it('不用战斗就自动杀死元素，照常留作战利品（elementalist#1）', () => {
    const { g, p } = hero('elementalist');
    const r = meet(g, p, ['air_elemental']);
    expect(r.asked.some((d) => d.tag === 'fight')).toBe(false);
    expect(p.trophies.map((t) => t.id)).toEqual(['air_elemental']);
    expect(p.lives).toBe(4);
  });
});

describe('间谍', () => {
  it('从有其他角色的格子出发（spy#0）', () => {
    const { g, p } = hero('spy');
    expect(g.others(p).some((q) => q.space === p.space)).toBe(true);
  });
  it('每回合一次偷看任意牌堆顶（spy#1）', () => {
    const { g, p } = hero('spy');
    menuDo(g, p, '偷看', opt('adventure'));
    expect(g.s.log.some((l) => l.to === 0 && l.t.includes('牌堆顶是'))).toBe(true);
    expect(menuOf(g, p).options.some((o) => o.v === 'ct:peek')).toBe(false);
  });
  it('随时可以查看别人的法术（spy#2）', () => {
    const { g, q } = hero('spy');
    q.spells = [pull(g, 'healing')];
    expect(viewFor(g, 0).players[1].spells.map((c) => c.id)).toEqual(['healing']);
  });
  it('可以尾随同区域的角色传送到他那一格，本回合不能遭遇他（spy#3）', () => {
    const { g, p, q } = hero('spy');
    p.space = 'o1';
    q.space = 'o9';
    g.s.players[2].space = 'o13';
    menuDo(g, p, '尾随', opt(String(q.seat)));
    expect(p.space).toBe('o9');
    expect(g.s.ext[`shadow${p.seat}`]).toBe(q.seat);
  });
});

describe('酒馆女侍', () => {
  it('开局 5 张药水牌（tavern_maid#0）', () => {
    const { p } = hero('tavern_maid');
    expect(p.objects.filter((o) => CARD[o.id].deck === 'potion')).toHaveLength(5);
  });
  it('拜访酒馆时直接选结果（tavern_maid#1）', () => {
    const { g, p } = hero('tavern_maid');
    const r = ok(drive(g, spaceEffect(g, p, 'tavern'), answer('酒馆女侍', '4')));
    expect(asked(r, '酒馆女侍：这次酒馆要哪个结果')).toBe(true);
    expect(p.gold).toBe(2);
  });
  it('移入有角色的格子可以停下倒酒：每人付 1 金币再掷骰；2 人以上由她定顺序（tavern_maid#2）', () => {
    const { g, p, q } = hero('tavern_maid');
    const z = g.s.players[2];
    // 掷 4 走到 o22，途中 o20 有两名角色：可以停在那里
    p.space = 'o18';
    q.space = z.space = 'o20';
    q.gold = z.gold = 2;
    fixDice(g, [4], 5);
    const r = ok(drive(g, rollMove(g, p), opt('o20')));
    expect(r.asked.find((d) => d.tag === 'move')!.options.some((o) => o.v === 'o20')).toBe(true);
    expect(p.space).toBe('o20');
    const r2 = ok(drive(g, encounterCharacter(g, p, q), picks(opt('ct:drink'), answer('先给谁倒酒', String(z.seat)))));
    expect(asked(r2, '先给谁倒酒')).toBe(true);
    expect(p.gold).toBe(3);
    expect(q.lives, '掷 5：恢复 1 条生命').toBe(6);
  });
});

describe('工匠', () => {
  it('开局从购买牌堆挑 3 件物品（tinkerer#0）', () => {
    const { p } = hero('tinkerer');
    expect([...p.objects, ...p.followers].filter((o) => CARD[o.id].deck === 'purchase')).toHaveLength(3);
  });
  it('物品可以改造成自动随从：效果照常（武器加成、盔甲），不占携带上限（tinkerer#1）', () => {
    const { g, p } = hero('tinkerer');
    const sword = pull(g, 'p_sword');
    const helmet = pull(g, 'p_helmet');
    p.objects = [sword, helmet];
    const s0 = strength(g.s, p, { battle: true });
    menuDo(g, p, '【剑】改造');
    menuDo(g, p, '【头盔】改造');
    expect(p.followers.filter((f) => f.auto)).toHaveLength(2);
    expect(objectLoad(p)).toBe(0);
    expect(capacity(p)).toBe(4);
    expect(strength(g.s, p, { battle: true })).toBe(s0);
    p.fate = 0;
    fixDice(g, [6]);
    ok(drive(g, g.loseLife(p, 1, '战斗', { armour: true, fight: true }), sayYes));
    expect(p.lives, '自动随从头盔掷 6 挡住').toBe(4);
  });
  it('抽完牌后可以弃 1 名自动随从，把这格的牌换掉重抽（tinkerer#2）', () => {
    const { g, p } = hero('tinkerer');
    const a = pull(g, 'p_sword');
    a.auto = true;
    p.followers = [a];
    p.space = 'o1';
    g.s.spaces.o1.cards = [];
    g.s.adventure.push('bag_of_gold', 'ogre');
    const r = ok(drive(g, drawCards(g, p, 1), resp('char:tinkerer', String(a.uid))));
    expect(asked(r, '工匠：要不要弃掉一名自动随从')).toBe(true);
    expect(g.s.spaces.o1.cards.map((c) => c.id)).toEqual(['bag_of_gold']);
    expect(p.followers).toHaveLength(0);
  });
  it('遭遇构装体可以不攻击，把它收为自动随从（tinkerer#3）', () => {
    const { g, p } = hero('tinkerer');
    p.followers = [];
    const r = meet(g, p, ['clockwork_dragon'], answer('工匠', 'yes'));
    expect(asked(r, '改造成自动随从')).toBe(true);
    expect(p.followers.map((f) => [f.id, f.auto])).toEqual([['clockwork_dragon', true]]);
    expect(r.asked.some((d) => d.tag === 'fight')).toBe(false);
  });
});

void REG;
void decisionOf;
void label;
