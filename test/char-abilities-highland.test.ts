// 高地 6 名角色：逐条能力的行为测试（（id#下标）对应 abilities 条目）
import { describe, expect, it } from 'vitest';
import { REG, answer, asked, countDice, decisionOf, drive, fixDice, hero, label, meet, menuDo, ok, opt, picks, pull, resp, sayNo } from './helpers/abilitykit';
import { canEvadeIn, lifeValue, spellLimit, strength } from '../src/engine/stats';
import { characterBattle, encounterCharacter } from '../src/engine/combat';
import { drawCards, encounterSpace, spaceEffect } from '../src/engine/encounter';
import { castSpell } from '../src/engine/game';

describe('炼金师', () => {
  it('开局 5 金币（alchemist_char#0）', () => {
    expect(hero('alchemist_char').p.gold).toBe(5);
  });
  it('把物品炼成金币：普通物品 1、魔法物品 3（alchemist_char#1）', () => {
    const { g, p } = hero('alchemist_char');
    p.objects = [pull(g, 'p_sword'), pull(g, 'ring')];
    menuDo(g, p, '炼金', (d) => (d.prompt.includes('炼成金币') ? (d.options.find((o) => o.v !== 'done')?.v ?? 'done') : undefined));
    expect(p.gold).toBe(9);
    expect(p.objects).toHaveLength(0);
  });
  it('把金币炼成药剂：每 1 金币恢复 1 条生命 / 1 点命运或得 1 个法术（alchemist_char#2）', () => {
    const { g, p } = hero('alchemist_char');
    p.lives = 2;
    p.fate = 1;
    const order = ['life', 'fate', 'spell', 'done'];
    menuDo(g, p, '炼药', (d) => (d.prompt.includes('炼药') ? order.shift() : undefined));
    expect(p.gold).toBe(2);
    expect(p.lives).toBe(3);
    expect(p.fate).toBe(2);
    expect(p.spells).toHaveLength(1);
  });
});

describe('高地人', () => {
  it('在峭壁、深渊可以不掷骰（highlander#0）', () => {
    const { g, p } = hero('highlander');
    for (const kind of ['crags', 'chasm']) {
      const dice = countDice(g, [1]);
      const r = ok(drive(g, spaceEffect(g, p, kind), sayNo));
      expect(asked(r, '要不要掷骰'), kind).toBe(true);
      expect(dice.n, kind).toBe(0);
    }
  });
  it('停在丘陵可以多抽 1 张，两张都要遭遇（highlander#1）', () => {
    const { g, p } = hero('highlander');
    p.space = 'o5';
    g.s.spaces.o5.cards = [];
    g.s.adventure.push('healer', 'enchanter');
    const n = g.s.adventure.length;
    const r = ok(drive(g, drawCards(g, p, 1), resp('char:highlander')));
    expect(asked(r, '高地人：在丘陵要不要多抽 1 张')).toBe(true);
    expect(n - g.s.adventure.length).toBe(2);
  });
  it('即将战斗时可以冲锋：攻击 +2，失去下一回合（highlander#2）', () => {
    const { g, p } = hero('highlander');
    const base = strength(g.s, p, { battle: true });
    meet(g, p, ['goblin'], (d) => (d.tag === 'fight' ? (d.options.some((o) => o.v === 'hl:charge') ? 'hl:charge' : 'roll') : undefined));
    expect(g.s.log.filter((l) => l.fight).at(-1)!.fight!.a.base).toBe(base + 2);
    expect(p.miss).toBe(1);
  });
});

describe('无赖', () => {
  it('同时和一个以上的敌人战斗时，掷 1 颗骰加到攻击点数上（rogue#0）', () => {
    const { g, p } = hero('rogue');
    p.fate = 0;
    fixDice(g, [4], 3);
    const base = strength(g.s, p, { battle: true });
    const r = meet(g, p, ['goblin', 'wolf'], (d) => (d.tag === 'fight' ? (d.options.some((o) => o.v === 'hl:rogue') ? 'hl:rogue' : 'roll') : undefined));
    expect(r.asked.find((d) => d.tag === 'fight')!.options.some((o) => o.v === 'hl:rogue')).toBe(true);
    expect(g.s.log.filter((l) => l.fight).at(-1)!.fight!.a.base).toBe(base + 4);
    const r2 = meet(g, p, ['goblin'], opt('roll'));
    expect(r2.asked.find((d) => d.tag === 'fight')!.options.some((o) => o.v === 'hl:rogue'), '只有一个敌人时没有').toBe(false);
  });
  it('击败角色选拿金币时可以改为拿走全部金币（rogue#1）', () => {
    const { g, p, q } = hero('rogue');
    p.str = 20;
    p.fate = 0;
    q.space = p.space;
    q.gold = 4;
    ok(drive(g, characterBattle(g, p, q, false), opt('allgold')));
    expect(p.gold).toBe(5);
    expect(q.gold).toBe(0);
  });
  it('拜访酒馆、神秘人、女魔法师时掷 2 颗骰任选一个（rogue#2）', () => {
    const { g, p } = hero('rogue');
    p.fate = 0;
    fixDice(g, [1, 4]);
    const r = ok(drive(g, spaceEffect(g, p, 'tavern'), answer('用哪个点数', '4')));
    expect(asked(r, '酒馆：用哪个点数')).toBe(true);
    expect(p.gold).toBe(2);
  });
});

describe('小仙子', () => {
  it('开局 2 个法术（sprite#0）', () => {
    expect(hero('sprite').p.spells).toHaveLength(2);
  });
  it('施法后法术少于 2 个立即补上；回合开始也补到 2 个（sprite#1）', () => {
    const { g, p } = hero('sprite');
    p.lives = 2;
    p.spells = [pull(g, 'healing'), pull(g, 'healing')];
    p.castMax = 2;
    ok(drive(g, castSpell(g, p, p.spells[0])));
    expect(p.spells).toHaveLength(2);
    p.spells = [];
    for (const h of REG.hooks) if (h.turnStart) ok(drive(g, h.turnStart(g, p)));
    expect(p.spells).toHaveLength(Math.min(2, spellLimit(g.s, p)));
  });
  it('在树林和森林可以回避生物和角色（sprite#2）', () => {
    const { g, p } = hero('sprite');
    for (const sp of ['o3', 'o22']) {
      p.space = sp;
      expect(canEvadeIn(p), sp).toContain('小仙子');
    }
    p.space = 'o1';
    expect(canEvadeIn(p)).toBeNull();
    p.space = 'o3';
    const r = meet(g, p, ['ogre'], opt('evade'));
    expect(asked(r, '战斗')).toBe(true);
    expect(p.lives).toBe(4);
  });
});

describe('女武神', () => {
  it('战斗中攻击点数 +1（灵能战斗不加）（valkyrie#0）', () => {
    const { g, p } = hero('valkyrie');
    const bonus = (psychic: boolean) => REG.hooks.reduce((a, h) => a + (h.fightBonus?.(g, p, psychic, { name: '测试', value: 3, psychic }) ?? 0), 0);
    expect(bonus(false)).toBe(1);
    expect(bonus(true)).toBe(0);
  });
  it('可以像邪恶角色一样拜访墓地（valkyrie#1）', () => {
    const { g, p } = hero('valkyrie');
    p.fate = 0;
    const r = ok(drive(g, spaceEffect(g, p, 'graveyard'), picks(resp('char:valkyrie'), opt('fate'))));
    expect(asked(r, '女武神：要不要按邪恶角色拜访墓地')).toBe(true);
    expect(p.lives).toBe(4);
    expect(p.fate).toBe(3);
  });
  it('随从被杀死时可以让它复活，每名随从每回合一次（valkyrie#2）', () => {
    const { g, p } = hero('valkyrie');
    const f = pull(g, 'guide');
    p.followers = [f];
    ok(drive(g, g.killFollower(p, f, '测试'), resp('char:valkyrie')));
    expect(p.followers).toEqual([f]);
    const r = ok(drive(g, g.killFollower(p, f, '测试'), resp('char:valkyrie')));
    expect(r.asked.some((d) => d.resp?.src === 'char:valkyrie'), '同一回合不能再复活它').toBe(false);
    expect(p.followers).toHaveLength(0);
  });
});

describe('女吸血鬼', () => {
  it('攻击角色时可以选灵能战斗（vampiress#0）', () => {
    const { g, p, q } = hero('vampiress');
    q.space = p.space;
    const r = ok(drive(g, encounterCharacter(g, p, q), opt('battle')));
    expect(r.asked[0].options.some((o) => o.v === 'psychic')).toBe(true);
  });
  it('拜访墓地可以把生命回满（vampiress#1）', () => {
    const { g, p } = hero('vampiress');
    p.lives = 2;
    p.space = 'o2';
    ok(drive(g, encounterSpace(g, p), resp('char:vampiress')));
    expect(p.lives).toBe(lifeValue(p));
  });
  it('可以从同格角色那里任选 1 名随从拿走（vampiress#2）', () => {
    const { g, p, q } = hero('vampiress');
    q.space = p.space;
    const m = pull(g, 'maiden');
    q.followers = [pull(g, 'guide'), m];
    ok(drive(g, encounterCharacter(g, p, q), picks(opt('hl:takefol'), opt(String(m.uid)))));
    expect(p.followers).toEqual([m]);
  });
  it('回合里可以吸干随从的生命力：每名恢复 1 条生命（vampiress#3）', () => {
    const { g, p } = hero('vampiress');
    p.lives = 2;
    p.followers = [pull(g, 'guide'), pull(g, 'mule')];
    menuDo(g, p, '吸取', (d) => (d.prompt.includes('吸取哪名') ? d.options.find((o) => o.v !== 'done')?.v : undefined));
    expect(p.followers).toHaveLength(0);
    expect(p.lives).toBe(4);
  });
});

void decisionOf;
void label;
