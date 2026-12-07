// 圣池 4 名角色：逐条能力的行为测试（（id#下标）对应 abilities 条目）
import { describe, expect, it } from 'vitest';
import { REG, answer, asked, drive, fixDice, hero, hooks, meet, ok, opt, picks, pull, resp, yesTo } from './helpers/abilitykit';
import { craft, kindOf } from '../src/engine/stats';
import { characterBattle } from '../src/engine/combat';
import { pray, spaceEffect } from '../src/engine/encounter';

describe('侠义骑士', () => {
  it('开局有坐骑；丢了坐骑，拜访城堡时免费再拿 1 匹（chivalric_knight#0）', () => {
    const { g, p } = hero('chivalric_knight');
    const horse = p.followers.find((f) => kindOf(f.id) === 'riding_horse')!;
    expect(horse).toBeDefined();
    p.followers = [];
    g.discard(horse);
    for (const h of REG.hooks) if (h.spaceVisit) ok(drive(g, h.spaceVisit(g, p, 'castle')));
    expect(p.followers.some((f) => kindOf(f.id) === 'riding_horse')).toBe(true);
  });
  it('同区域别人和敌人战斗时可以去援助：加上力量值，杀死敌人得 1 张任务奖励并失去下一回合（chivalric_knight#1）', () => {
    const { g, p, q } = hero('chivalric_knight');
    p.space = 'o3';
    q.space = 'o9';
    q.fate = 0;
    q.str = -3;
    fixDice(g, [], 3);
    // 矮人 3 − 3 对哥布林 2：自己 3 比 5 输；骑士力量 3 援助后 6 比 5 赢
    const rewards = p.rewards?.length ?? 0;
    const r = meet(g, q, ['goblin'], picks(resp('char:chivalric_knight'), opt('roll')));
    expect(asked(r, '要不要赶过去助战')).toBe(true);
    expect(p.space).toBe('o9');
    expect(q.trophies.map((t) => t.id)).toEqual(['goblin']);
    expect(p.miss).toBe(1);
    expect(p.rewards?.length ?? 0).toBe(rewards + 1);
  });
  it('不能在战斗中攻击力量比自己低的角色，谕令王冠上除外（chivalric_knight#2）', () => {
    const { g, p, q } = hero('chivalric_knight');
    const can = (psy: boolean) => REG.hooks.every((h) => h.canAttack?.(g, p, q, psy) ?? true);
    expect(can(false)).toBe(true);
    q.str = -1;
    expect(can(false)).toBe(false);
    expect(can(true), '灵能战斗不受限').toBe(true);
    p.space = q.space = 'crown';
    expect(can(false)).toBe(true);
  });
});

describe('牧师（圣池）', () => {
  it('即将祈祷时恢复 1 点命运（cleric#0）', () => {
    const { g, p } = hero('cleric');
    p.fate = 1;
    fixDice(g, [5]);
    ok(drive(g, pray(g, p, 'chapel')));
    expect(p.fate).toBe(2);
  });
  it('可以直接消灭灵体：不留作战利品，恢复 1 点命运（cleric#1）', () => {
    const { g, p } = hero('cleric');
    p.fate = 1;
    meet(g, p, ['spectre'], yesTo('直接消灭'));
    expect(p.trophies).toHaveLength(0);
    expect(g.s.spaces[p.space].cards).toHaveLength(0);
    expect(p.fate).toBe(2);
  });
  it('弃 1 点命运防止失去 1 条生命或随从被杀死，每回合只能一次（cleric#2）', () => {
    const { g, p } = hero('cleric');
    ok(drive(g, g.loseLife(p, 1, '测试'), resp('char:cleric')));
    expect(p.lives).toBe(3);
    expect(p.fate).toBe(2);
    const f = pull(g, 'guide');
    p.followers = [f];
    const r = ok(drive(g, g.killFollower(p, f, '测试'), resp('char:cleric')));
    expect(r.asked.some((d) => d.resp?.src === 'char:cleric'), '这回合用过了').toBe(false);
    expect(p.followers).toHaveLength(0);
    g.s.turn++;
    const f2 = pull(g, 'mule');
    p.followers = [f2];
    ok(drive(g, g.killFollower(p, f2, '测试'), resp('char:cleric')));
    expect(p.followers).toEqual([f2]);
    expect(p.fate).toBe(1);
  });
});

describe('恐怖骑士', () => {
  it('开局有战马；丢了战马，拜访墓地时免费再拿 1 匹（dread_knight#0）', () => {
    const { g, p } = hero('dread_knight');
    const horse = p.followers.find((f) => kindOf(f.id) === 'warhorse')!;
    expect(horse).toBeDefined();
    p.followers = [];
    g.discard(horse);
    ok(drive(g, spaceEffect(g, p, 'graveyard'), opt('fate')));
    for (const h of REG.hooks) if (h.spaceVisit) ok(drive(g, h.spaceVisit(g, p, 'graveyard')));
    expect(p.followers.some((f) => kindOf(f.id) === 'warhorse')).toBe(true);
  });
  it('杀死敌人可以获得 1 个法术（dread_knight#1）', () => {
    const { g, p } = hero('dread_knight');
    p.str = 20;
    meet(g, p, ['goblin']);
    expect(p.spells).toHaveLength(1);
  });
});

describe('魔导师', () => {
  it('开局 1 个法术（magus#0）', () => {
    expect(hero('magus').p.spells).toHaveLength(1);
  });
  it('回合开始没有法术时获得 1 个（magus#1）', () => {
    const { g, p } = hero('magus');
    p.spells = [];
    hooks(g, 'turnStart', p);
    expect(p.spells).toHaveLength(1);
  });
  it('灵能战斗中可以让随从并肩作战（每名 +1）；在灵能战斗中被角色击败时，胜者还能杀死其中 1 名（magus#2）', () => {
    const { g, p, q } = hero('magus');
    p.followers = [pull(g, 'guide'), pull(g, 'mule')];
    p.fate = 0;
    const base = craft(g.s, p, { psychic: true });
    meet(g, p, ['spectre'], (d) => (d.tag === 'fight' ? (d.options.some((o) => o.v === 'sp:magus:all') ? 'sp:magus:all' : 'roll') : undefined));
    expect(g.s.log.filter((l) => l.fight).at(-1)!.fight!.a.base).toBe(base + 2);
    // 被灵能攻击并落败
    q.space = p.space;
    q.craft = 20;
    q.fate = 0;
    const r = ok(drive(g, characterBattle(g, q, p, true), (d) => (d.seat === 0 && d.tag === 'fight' ? (d.options.some((o) => o.v === 'sp:magus:all') ? 'sp:magus:all' : 'roll') : answer('随从也参加了灵能战斗', 'yes')(d) ?? (d.tag === 'reward' ? 'life' : undefined))));
    expect(asked(r, '随从也参加了灵能战斗')).toBe(true);
    expect(p.followers).toHaveLength(1);
  });
});
