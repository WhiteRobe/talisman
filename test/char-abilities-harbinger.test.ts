// 先驱者 3 名角色：逐条能力的行为测试（（id#下标）对应 abilities 条目）
import { describe, expect, it } from 'vitest';
import { REG, asked, drive, fixDice, hero, hooks, meet, menuDo, menuOf, ok, opt, picks, pull, resp } from './helpers/abilitykit';
import { craft, spellLimit, strength } from '../src/engine/stats';
import { encounterCharacter } from '../src/engine/combat';
import { pray } from '../src/engine/encounter';
import type { CardInst } from '../src/engine/types';

const giftsOf = (g: { s: { ext: Record<string, unknown> } }, seat: number) => (g.s.ext[`gifts${seat}`] ?? []) as CardInst[];

describe('飞升神祇', () => {
  it('开局 4 张神赐，不算法术、不占法术上限（ascendant_divine#0）', () => {
    const { g, p } = hero('ascendant_divine');
    expect(giftsOf(g, p.seat)).toHaveLength(4);
    expect(p.spells).toHaveLength(0);
    // 神赐不占法术上限：还能照常补满法术
    expect(spellLimit(g.s, p)).toBeGreaterThan(0);
  });
  it('获得力量或智力时，神赐不超过 4 张就再拿 1 张（ascendant_divine#1）', () => {
    const { g, p } = hero('ascendant_divine');
    g.s.ext[`gifts${p.seat}`] = giftsOf(g, p.seat).slice(0, 2);
    g.gainStr(p, 1);
    ok(drive(g, g.gainCraft(p, 1)));
    hooks(g, 'turnEnd', p);
    expect(giftsOf(g, p.seat)).toHaveLength(4);
    g.gainStr(p, 1);
    hooks(g, 'turnEnd', p);
    expect(giftsOf(g, p.seat), '4 张时还能再拿 1 张（“不超过 4 张”）').toHaveLength(5);
    g.gainStr(p, 1);
    hooks(g, 'turnEnd', p);
    expect(giftsOf(g, p.seat)).toHaveLength(5);
  });
  it('每轮一次把 1 张神赐当作法术施放，不占本回合施法次数（ascendant_divine#2）', () => {
    const { g, p } = hero('ascendant_divine');
    p.lives = 2;
    const gift = pull(g, 'healing');
    g.s.ext[`gifts${p.seat}`] = [gift];
    menuDo(g, p, '神赐', opt(String(p.seat)));
    expect(giftsOf(g, p.seat)).toHaveLength(0);
    expect(p.lives).toBe(4);
    expect(p.cast).toBe(0);
    g.s.ext[`gifts${p.seat}`] = [pull(g, 'healing')];
    expect(menuOf(g, p).options.some((o) => String(o.v).startsWith('hb:gift:')), '本轮用过了').toBe(false);
  });
  it('回合开始可以弃 1 张神赐抽 1 个法术（ascendant_divine#3）', () => {
    const { g, p } = hero('ascendant_divine');
    menuDo(g, p, '弃掉 1 份神赐');
    expect(giftsOf(g, p.seat)).toHaveLength(3);
    expect(p.spells).toHaveLength(1);
  });
});

describe('天界使者', () => {
  it('始终善良：变中立无效；变邪恶无效并失去 1 条生命（celestial#0）', () => {
    const { g, p } = hero('celestial');
    g.setAlign(p, 'neutral');
    hooks(g, 'turnEnd', p);
    expect(p.align).toBe('good');
    expect(p.lives).toBe(4);
    g.setAlign(p, 'evil');
    hooks(g, 'turnEnd', p);
    expect(p.align).toBe('good');
    expect(p.lives).toBe(3);
  });
  it('智力等于当前命运（celestial#1）', () => {
    const { g, p } = hero('celestial');
    p.fate = 1;
    expect(craft(g.s, p)).toBe(1);
    p.fate = 5;
    expect(craft(g.s, p)).toBe(5);
  });
  it('祈祷掷骰后可以无视结果，改为恢复 1 点命运（celestial#2）', () => {
    const { g, p } = hero('celestial');
    p.fate = 2;
    fixDice(g, [2]);
    const r = ok(drive(g, pray(g, p, 'chapel'), resp('char:celestial')));
    expect(asked(r, '天界使者可以不管结果')).toBe(true);
    expect(p.fate).toBe(3);
  });
  it('获得生命时获得 1 点命运，恢复生命时恢复 1 点命运（celestial#3）', () => {
    const { g, p } = hero('celestial');
    p.fate = 4;
    g.gainLife(p, 1);
    expect(p.fate, '获得可以超过命运值').toBe(5);
    p.lives = 2;
    p.fate = 1;
    g.heal(p, 1);
    expect(p.fate).toBe(2);
  });
  it('攻击邪恶或中立角色时可以灵能战斗，赢了必须拿走 1 点命运代替通常奖励（celestial#4）', () => {
    const { g, p, q } = hero('celestial');
    q.space = p.space;
    q.fate = 2;
    q.gold = 3;
    p.fate = 4;
    fixDice(g, [6, 1]);
    const r = ok(drive(g, encounterCharacter(g, p, q), picks(opt('hb:celestial'), (d) => (d.tag === 'reroll' || d.tag === 'yesno' ? d.options.find((o) => o.v === 'no' || o.v === 'keep')?.v : undefined))));
    expect(r.asked[0].options.some((o) => o.v === 'hb:celestial')).toBe(true);
    expect(r.asked.some((d) => d.tag === 'reward')).toBe(false);
    expect(q.fate).toBe(1);
    expect(q.gold).toBe(3);
    expect(p.fate).toBe(5);
    q.align = 'good';
    const r2 = drive(g, encounterCharacter(g, p, q), opt('battle'));
    expect(r2.asked[0].options.some((o) => o.v === 'hb:celestial'), '善良角色不行').toBe(false);
  });
});

describe('附身者', () => {
  it('始终邪恶：变中立无效；变善良无效并失去 1 条生命（possessed#0）', () => {
    const { g, p } = hero('possessed');
    g.setAlign(p, 'good');
    hooks(g, 'turnEnd', p);
    expect(p.align).toBe('evil');
    expect(p.lives).toBe(4);
  });
  it('力量等于当前生命（possessed#1）', () => {
    const { g, p } = hero('possessed');
    p.lives = 2;
    expect(strength(g.s, p)).toBe(2);
  });
  it('战斗中击败敌人可以恢复 1 条生命（possessed#2）', () => {
    const { g, p } = hero('possessed');
    p.lives = 3;
    p.str = 20;
    meet(g, p, ['goblin']);
    expect(p.lives).toBe(4);
  });
  it('回合开始可以蹂躏所在格的 1 张怪客或地点：弃掉它，恢复 1 条生命（possessed#3）', () => {
    const { g, p } = hero('possessed');
    p.lives = 3;
    const h = pull(g, 'healer');
    g.s.spaces[p.space].cards = [h];
    hooks(g, 'turnStart', p, resp('char:possessed', String(h.uid)));
    expect(p.lives).toBe(4);
    expect(g.s.spaces[p.space].cards).toHaveLength(0);
    void REG;
  });
});
