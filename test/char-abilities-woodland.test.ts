// 林地 5 名角色：逐条能力的行为测试（（id#下标）对应 abilities 条目）
import { describe, expect, it } from 'vitest';
import { REG, answer, asked, countDice, drive, fixDice, hero, hooks, meet, menuDo, ok, opt, picks, pull, resp, sayNo, sayYes } from './helpers/abilitykit';
import { craft, lifeValue, strength, weaponPicks } from '../src/engine/stats';
import { drawCards, encounterSpace, resolveCards, spaceEffect } from '../src/engine/encounter';
import { castSpell } from '../src/engine/game';
import { endOfTurn, rollMove } from '../src/engine/turn';

describe('古橡', () => {
  it('开局 1 个生长标记，任选一面（ancient_oak#0）', () => {
    const { p } = hero('ancient_oak', { pick: opt('growthBlue') });
    expect(p.tokens?.growthBlue).toBe(1);
    expect(p.tokens?.growthRed ?? 0).toBe(0);
  });
  it('上交战利品时可以改放 1 个生长标记，最多 5 个（ancient_oak#1）', () => {
    const { g, p } = hero('ancient_oak', { pick: opt('growthRed') });
    p.trophies = [pull(g, 'giant'), pull(g, 'goblin')];
    const str0 = p.str;
    const r = ok(drive(g, endOfTurn(g, p), picks(answer('换 1 点力量', 'yes'), answer('古橡', 'yes'))));
    expect(asked(r, '古橡：要不要改放 1 个生长标记')).toBe(true);
    expect(p.tokens?.growthRed).toBe(2);
    expect(p.str).toBe(str0);
    p.tokens = { growthRed: 5 };
    p.trophies = [pull(g, 'giant'), pull(g, 'goblin')];
    const r2 = ok(drive(g, endOfTurn(g, p), answer('换 1 点力量', 'yes')));
    expect(asked(r2, '古橡'), '已满 5 个').toBe(false);
    expect(p.str).toBe(str0 + 1);
  });
  it('每个生长标记使生命值 +1；红面力量 +1、蓝面智力 +1（ancient_oak#2）', () => {
    const { g, p, c } = hero('ancient_oak', { pick: opt('growthRed') });
    p.tokens = { growthRed: 2, growthBlue: 1 };
    expect(lifeValue(p)).toBe(c.life + 3);
    expect(strength(g.s, p)).toBe(c.str + 2);
    expect(craft(g.s, p)).toBe(c.craft + 1);
  });
  it('回合开始可以把生长标记翻到任意一面（ancient_oak#3）', () => {
    const { g, p, c } = hero('ancient_oak', { pick: opt('growthRed') });
    p.tokens = { growthRed: 2, growthBlue: 0 };
    menuDo(g, p, '翻转生长标记', answer('几个红面', '0'));
    expect(p.tokens).toMatchObject({ growthRed: 0, growthBlue: 2 });
    expect(craft(g.s, p)).toBe(c.craft + 2);
  });
  it('在树林或森林结束回合时恢复 1 条生命或 1 点命运；回合开始不再触发（ancient_oak#4）', () => {
    const { g, p } = hero('ancient_oak');
    p.space = 'o3';
    p.lives = 2;
    hooks(g, 'turnStart', p);
    expect(p.lives, '回合开始不恢复').toBe(2);
    g.s.active = p.seat;
    hooks(g, 'turnEnd', p, opt('life'));
    expect(p.lives).toBe(3);
    p.space = 'o1';
    hooks(g, 'turnEnd', p, opt('life'));
    expect(p.lives, '田野不恢复').toBe(3);
  });
  it('不能用盔甲和武器（ancient_oak#5）', () => {
    const { g, p } = hero('ancient_oak');
    p.objects = [pull(g, 'p_sword'), pull(g, 'p_helmet')];
    expect(weaponPicks(g.s, p, { battle: true })).toHaveLength(0);
    p.fate = 0;
    const lives = p.lives;
    fixDice(g, [6]);
    ok(drive(g, g.loseLife(p, 1, '战斗', { armour: true, fight: true }), sayYes));
    expect(p.lives).toBe(lives - 1);
  });
});

describe('地脉行者', () => {
  it('开局 3 个传送门标记（leywalker#0）', () => {
    expect(hero('leywalker').p.tokens?.portal).toBe(3);
  });
  it('不在内域的角色施法时，可以在他所在格放 1 个传送门（leywalker#1）', () => {
    const { g, p, q } = hero('leywalker');
    const c = pull(g, 'healing');
    q.spells = [c];
    q.castMax = 1;
    q.lives = 3;
    ok(drive(g, castSpell(g, q, c), resp('char:leywalker')));
    expect(g.s.ext[`portals${p.seat}`]).toEqual([q.space]);
    expect(p.tokens?.portal).toBe(2);
  });
  it('可以不正常移动，改为传送到自己的传送门，标记收回（leywalker#2）', () => {
    const { g, p } = hero('leywalker');
    g.s.ext[`portals${p.seat}`] = ['o9'];
    p.tokens = { portal: 2 };
    menuDo(g, p, '穿过传送门', opt('o9'));
    expect(p.space).toBe('o9');
    expect(p.tokens.portal).toBe(3);
    expect(g.s.ext[`portals${p.seat}`]).toEqual([]);
  });
  it('停在符文格或自己的传送门上可以获得 1 个法术（leywalker#3）', () => {
    const { g, p } = hero('leywalker');
    p.space = 'm5';
    g.s.spaces.m5.cards = [pull(g, 'healer')];
    ok(drive(g, encounterSpace(g, p)));
    expect(p.spells).toHaveLength(1);
    g.s.ext[`portals${p.seat}`] = ['o9'];
    p.space = 'o9';
    g.s.spaces.o9.cards = [pull(g, 'healer')];
    ok(drive(g, encounterSpace(g, p)));
    expect(p.spells).toHaveLength(2);
  });
  it('即将战斗时可以弃 1 个法术，这场用智力代替力量（leywalker#4）', () => {
    const { g, p } = hero('leywalker');
    p.spells = [pull(g, 'healing')];
    meet(g, p, ['goblin'], (d) => (d.tag === 'fight' ? (d.options.some((o) => o.v === 'wl:ley') ? 'wl:ley' : 'roll') : undefined));
    expect(p.spells).toHaveLength(0);
    expect(g.s.log.filter((l) => l.fight).at(-1)!.fight!.a.base).toBe(craft(g.s, p));
  });
});

describe('斥候', () => {
  it('开局 5 个隐秘小径标记（scout#0）', () => {
    expect(hero('scout').p.tokens?.hidden).toBe(5);
  });
  it('抽到敌人 / 怪客 / 地点时可以放标记，再多抽 1 张；格上原有的牌不能标（scout#1）', () => {
    const { g, p } = hero('scout');
    p.space = 'o1';
    const old = pull(g, 'healer');
    g.s.spaces.o1.cards = [old];
    g.s.adventure.push('bag_of_gold', 'ogre');
    const r = ok(drive(g, drawCards(g, p, 2), (d) => (d.resp?.src === 'char:scout' ? d.options.find((o) => o.label.includes('食人魔'))?.v : undefined)));
    const d = r.asked.find((x) => x.resp?.src === 'char:scout')!;
    expect(d.options.some((o) => o.label.includes('治疗师')), '原有的治疗师不能标').toBe(false);
    const ogre = g.s.spaces.o1.cards.find((c) => c.id === 'ogre')!;
    expect(ogre.hiddenBy).toBe(p.seat);
    expect(p.tokens?.hidden).toBe(4);
    expect(g.s.spaces.o1.cards.map((c) => c.id)).toContain('bag_of_gold');
  });
  it('放了标记的牌：斥候和别人都不遭遇；牌离开那一格，标记回到角色卡（scout#2）', () => {
    const { g, p, q } = hero('scout');
    const ogre = pull(g, 'ogre');
    ogre.hiddenBy = p.seat;
    p.tokens = { hidden: 4 };
    g.s.ext[`scoutHid${p.seat}`] = { [String(ogre.uid)]: p.space };
    g.s.spaces[p.space].cards = [ogre];
    const r = ok(drive(g, resolveCards(g, p, { blocked: false })));
    expect(r.asked.some((d) => d.tag === 'fight')).toBe(false);
    q.space = p.space;
    const r2 = ok(drive(g, resolveCards(g, q, { blocked: false })));
    expect(r2.asked.some((d) => d.tag === 'fight')).toBe(false);
    expect(g.s.spaces[p.space].cards).toContain(ogre);
    // 被弃掉（毁灭术之类）：标记回来
    g.s.spaces[p.space].cards = [];
    g.discard(ogre);
    hooks(g, 'turnStart', p);
    expect(p.tokens.hidden).toBe(5);
  });
  it('掷移动骰时可以 +1（scout#3）', () => {
    const { g, p } = hero('scout');
    let steps = 3;
    for (const h of REG.hooks) if (h.moveRoll) {
      const r = ok(drive(g, h.moveRoll(g, p, steps, true), resp('char:scout')));
      if (typeof r.value === 'number') steps = r.value;
    }
    expect(steps).toBe(4);
  });
  it('在深渊、峭壁、森林可以不掷骰（scout#4）', () => {
    const { g, p } = hero('scout');
    for (const kind of ['chasm', 'crags', 'forest']) {
      const dice = countDice(g, [1]);
      const r = ok(drive(g, spaceEffect(g, p, kind), sayNo));
      expect(asked(r, '要不要掷骰'), kind).toBe(true);
      expect(dice.n, kind).toBe(0);
    }
  });
});

describe('蛛后', () => {
  it('开局 6 个蜘蛛标记（spider_queen#0）', () => {
    expect(hero('spider_queen').p.tokens?.spider).toBe(6);
  });
  it('回合开始可以把 1 个蛛网放到有角色的格子（spider_queen#1）', () => {
    const { g, p, q } = hero('spider_queen');
    menuDo(g, p, '放蛛网', opt(q.space));
    expect(g.s.ext.webs).toEqual({ [q.space]: 'web' });
    expect(p.tokens?.spider).toBe(5);
  });
  it('别人进入蛛网必须停下，蛛后可以选择停下；有人停在蛛网上就翻成爬蛛（spider_queen#2）', () => {
    const { g, p, q } = hero('spider_queen');
    g.s.ext.webs = { o3: 'web' };
    q.space = 'o1';
    q.fate = 0;
    fixDice(g, [4]);
    const r = ok(drive(g, rollMove(g, q)));
    expect(r.asked.find((d) => d.tag === 'move')!.options.map((o) => o.v)).not.toContain('o5');
    p.space = 'o1';
    p.fate = 0;
    fixDice(g, [4]);
    const r2 = ok(drive(g, rollMove(g, p), opt('o3')));
    const moves = r2.asked.find((d) => d.tag === 'move')!.options.map((o) => o.v);
    expect(moves).toEqual(expect.arrayContaining(['o3', 'o5']));
    expect(p.space).toBe('o3');
    for (const h of REG.hooks) if (h.afterMove) ok(drive(g, h.afterMove(g, p)));
    expect(g.s.ext.webs).toEqual({ o3: 'crawler' });
  });
  it('有人在爬蛛格掷骰时，蛛后可以收回爬蛛让点数 ±1（spider_queen#3）', () => {
    const { g, p, q } = hero('spider_queen');
    g.s.ext.webs = { [q.space]: 'crawler' };
    p.tokens = { spider: 5 };
    const dice = [4];
    for (const h of REG.hooks) if (h.adjustRoll) ok(drive(g, h.adjustRoll(g, q, dice, '峭壁', (d) => d[0]), answer('蛛后', '0:-1')));
    expect(dice).toEqual([3]);
    expect(p.tokens.spider).toBe(6);
    expect(g.s.ext.webs).toEqual({});
  });
});

describe('图腾战士', () => {
  it('开局有斧头（totem_warrior#0）', () => {
    expect(hero('totem_warrior').p.objects.map((o) => o.id)).toEqual(['p_axe']);
  });
  it('战斗或灵能战斗击败敌人得 1 个图腾之灵，最多 3 个（totem_warrior#1）', () => {
    const { g, p } = hero('totem_warrior');
    p.str = 20;
    p.craft = 20;
    meet(g, p, ['goblin']);
    meet(g, p, ['spectre']);
    expect(p.tokens?.totem).toBe(2);
    meet(g, p, ['wolf']);
    meet(g, p, ['bear']);
    expect(p.tokens?.totem).toBe(3);
  });
  it('掷攻击骰之后可以弃 1 个图腾之灵，攻击 +1（打平变赢）（totem_warrior#2）', () => {
    const { g, p } = hero('totem_warrior');
    p.tokens = { totem: 1 };
    p.fate = 0;
    fixDice(g, [], 3);
    // 图腾战士 3 + 斧头 1 − 1 对大地精 3：骰子都是 3，打平
    p.str = -1;
    const r = meet(g, p, ['hobgoblin'], picks(resp('char:totem_warrior'), opt('roll')));
    expect(r.asked.find((d) => d.tag === 'fight')!.options.some((o) => o.v === 'wl:totem'), '不在掷骰前问').toBe(false);
    expect(asked(r, '弃掉 1 个图腾之灵')).toBe(true);
    expect(p.trophies.map((t) => t.id)).toEqual(['hobgoblin']);
    expect(p.tokens.totem).toBe(1);
  });
  it('回合开始可以弃 1 个图腾之灵恢复生命 / 命运或得 1 个法术（totem_warrior#3）', () => {
    const { g, p } = hero('totem_warrior');
    p.tokens = { totem: 2 };
    p.lives = 2;
    menuDo(g, p, '图腾之灵', opt('life'));
    expect(p.lives).toBe(3);
    expect(p.tokens.totem).toBe(1);
  });
});
