// 火焰之地 4 名角色：逐条能力的行为测试（（id#下标）对应 abilities 条目）
import { describe, expect, it } from 'vitest';
import { REG, answer, asked, drive, hero, hooks, meet, menuDo, ok, opt, picks, pull, resp } from './helpers/abilitykit';
import { FIRELANDS_CONSCRIPT } from '../src/data/firelands';
import { capacity, craft, objectLoad, weaponPicks } from '../src/engine/stats';
import { characterBattle } from '../src/engine/combat';
import { encounterSpace, pickup } from '../src/engine/encounter';
import { counterWindow } from '../src/engine/game';

describe('军阀', () => {
  it('遭遇随从时可以征召：拿走它，视作“战斗中力量 +1”（warlord#0）', () => {
    const { g, p } = hero('warlord');
    g.s.spaces[p.space].cards = [pull(g, 'maiden')];
    const foe = { name: '哥布林', value: 2, psychic: false, cards: [{ uid: -1, id: 'goblin' }] };
    const bonus = () => REG.hooks.reduce((a, h) => a + (h.fightBonus?.(g, p, false, foe) ?? 0), 0);
    const b0 = bonus();
    const c0 = craft(g.s, p);
    const r = ok(drive(g, pickup(g, p), (d) => d.options.find((o) => o.v.startsWith('fl:conscript:'))?.v ?? d.options.find((o) => o.v === 'done' || o.v === 'none')?.v));
    expect(r.asked[0].options.some((o) => o.v.startsWith('fl:conscript:'))).toBe(true);
    expect(p.followers.map((f) => f.id)).toEqual([FIRELANDS_CONSCRIPT.id]);
    expect(bonus(), '战斗中 +1').toBe(b0 + 1);
    expect(craft(g.s, p), '少女的智力 +2 等文字都不算').toBe(c0);
  });
  it('战斗中击败角色，还可以把他的 1 名随从征召过来（warlord#1）', () => {
    const { g, p, q } = hero('warlord');
    q.space = p.space;
    q.followers = [pull(g, 'guide')];
    q.fate = 0;
    p.fate = 0;
    p.str = 10;
    ok(drive(g, characterBattle(g, p, q, false), picks(resp('char:warlord', String(q.followers[0].uid)), opt('gold'), opt('life'))));
    expect(q.followers).toHaveLength(0);
    expect(p.followers.map((f) => f.id)).toEqual([FIRELANDS_CONSCRIPT.id]);
  });
  it('即将失去生命时可以弃掉 1 名被征召的随从，防止失去这条生命（warlord#2）', () => {
    const { g, p } = hero('warlord');
    g.s.spaces[p.space].cards = [pull(g, 'guide')];
    ok(drive(g, pickup(g, p), (d) => d.options.find((o) => o.v.startsWith('fl:conscript:'))?.v ?? d.options.find((o) => o.v === 'done' || o.v === 'none')?.v));
    ok(drive(g, g.loseLife(p, 1, '测试'), resp('char:warlord')));
    expect(p.lives).toBe(4);
    expect(p.followers).toHaveLength(0);
  });
});

describe('苦行僧', () => {
  it('开局有剑和水壶（dervish#0）', () => {
    expect(hero('dervish').p.objects.map((o) => o.id).sort()).toEqual(['p_sword', 'p_water_bottle']);
  });
  it('1 件武器不计入携带上限（dervish#1）', () => {
    const { g, p } = hero('dervish');
    p.objects = [pull(g, 'p_sword'), pull(g, 'p_axe'), pull(g, 'p_helmet')];
    expect(objectLoad(p)).toBe(2);
    expect(capacity(p)).toBe(4);
  });
  it('战斗中可以同时用两件武器（dervish#2）', () => {
    const { g, p } = hero('dervish');
    p.objects = [pull(g, 'p_sword'), pull(g, 'p_axe')];
    expect(weaponPicks(g.s, p, { battle: true })).toHaveLength(2);
  });
  it('战斗击败敌人并收作战利品后，可以移动等于它力量的格数再遭遇（dervish#3）', () => {
    const { g, p } = hero('dervish');
    p.space = 'o1';
    p.str = 20;
    g.s.active = p.seat;
    const r = meet(g, p, ['goblin'], picks(resp('char:dervish'), (d) => (d.prompt.includes('移动 2 格') ? 'o3' : undefined)));
    expect(asked(r, '苦行僧：要不要乘胜移动 2 格')).toBe(true);
    expect(r.stop).toBeDefined();
    expect(p.space).toBe('o3');
  });
});

describe('镇尼血裔', () => {
  it('开局 2 个法术（jin_blooded#0）', () => {
    expect(hero('jin_blooded').p.spells).toHaveLength(2);
  });
  it('回合开始可以弃 1 个法术换 1 点命运（jin_blooded#1）', () => {
    const { g, p } = hero('jin_blooded');
    p.fate = 1;
    hooks(g, 'turnStart', p, (d) => (d.prompt.includes('换 1 点命运') ? 'yes' : d.tag === 'yesno' ? 'no' : undefined));
    expect(p.fate).toBe(2);
    expect(p.spells).toHaveLength(1);
  });
  it('回合结束可以花 1 点命运抽 1 个法术（jin_blooded#2）', () => {
    const { g, p } = hero('jin_blooded');
    p.spells = [];
    p.fate = 2;
    hooks(g, 'turnEnd', p, (d) => (d.prompt.includes('花 1 点命运抽 1 个法术') ? 'yes' : undefined));
    expect(p.spells).toHaveLength(1);
    expect(p.fate).toBe(1);
  });
  it('别人对他施法时可以获得 1 点命运，或花 2 点命运约束它改投别人（jin_blooded#3）', () => {
    const { g, p, q } = hero('jin_blooded');
    p.fate = 1;
    const r = ok(drive(g, counterWindow(g, q, '虚无', p, 'nullify'), resp('char:jin_blooded', 'fate')));
    expect(r.value).toBe(false);
    expect(p.fate).toBe(2);
    q.spells = [pull(g, 'healing')];
    const r2 = ok(drive(g, counterWindow(g, q, '虚无', p, 'nullify'), picks(resp('char:jin_blooded', 'bind'), opt(String(q.seat)))));
    expect(r2.value, '法术对他不生效').toBe(true);
    expect(p.fate).toBe(0);
    expect(q.spells, '改投回施法者：他的法术全弃掉').toHaveLength(0);
  });
});

describe('游牧民', () => {
  it('遭遇内域以外的格子时可以改按“抽 1 张牌（已有牌不抽）”结算（nomad#0）', () => {
    const { g, p } = hero('nomad');
    p.space = 'o2';
    g.s.spaces.o2.cards = [];
    g.s.adventure.push('bag_of_gold');
    const r = ok(drive(g, encounterSpace(g, p), resp('char:nomad')));
    expect(asked(r, '游牧民：要不要无视')).toBe(true);
    expect(p.gold).toBe(2);
    expect(p.lives).toBe(4);
  });
  it('遭遇地点牌时可以忽略它（nomad#1）', () => {
    const { g, p } = hero('nomad');
    const r = meet(g, p, ['maze'], resp('char:nomad'));
    expect(asked(r, '游牧民：要不要忽略地点【迷宫】')).toBe(true);
    expect(p.miss).toBe(0);
  });
  it('可以花 1 点命运留在原地遭遇这一格；上一回合用过就不能再用（nomad#2）', () => {
    const { g, p } = hero('nomad');
    p.space = 'o1';
    g.s.spaces.o1.cards = [pull(g, 'bag_of_gold')];
    const fate = p.fate;
    menuDo(g, p, '留在原地');
    expect(p.fate).toBe(fate - 1);
    expect(g.s.ext[`nomadStay${p.seat}`]).toBe(g.s.round);
    g.s.round++;
    const opts = REG.hooks.flatMap((h) => h.turnMenu?.(g, p) ?? []);
    expect(opts.some((o) => o.v === 'fl:stay')).toBe(false);
  });
});
