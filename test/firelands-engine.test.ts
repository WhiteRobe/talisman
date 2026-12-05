import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION, EndTurn, Moved, castSpell, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision, type GameOptions, type Player } from '../src/engine/types';
import { REG } from '../src/engine/registry';
import { drawCards, encounterSpace, pickup } from '../src/engine/encounter';
import { canCastNow } from '../src/engine/game';
import { castFromMenu } from '../src/engine/spells';
import { capacity, craft, fateValue, hasTalisman, lifeValue } from '../src/engine/stats';
import { OUTER } from '../src/data';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));
// spaceOverride / adjustRoll 别的扩展也有，用火焰之地独有的钩子定位
const FL = REG.hooks.find((h) => h.pickupMenu)!;
const burnt = (g: Game) => g.s.ext.burnt as string[];

/** 开局（AI 选完角色）后停住，清空所有人的牌，测试自己摆局面 */
function setup(seed = 1, extra: Partial<GameOptions> = {}) {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', 'firelands'], ...extra }, seats: seats(3), v: ENGINE_VERSION });
  for (let i = 0; i < 2000 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  for (const p of g.s.players) Object.assign(p, { objects: [], followers: [], spells: [], trophies: [], cast: 0, castMax: 5, miss: 0, toad: 0, quest: null });
  for (const st of Object.values(g.s.spaces)) st.cards = [];
  return g;
}
function prep(g: Game, seat: number, char: string, space: string): Player {
  const p = g.s.players[seat];
  Object.assign(p, { char, space, objects: [], followers: [], spells: [], trophies: [], lives: 4, fate: 3, gold: 3, str: 0, craft: 0, cast: 0, castMax: 5, toad: 0, align: 'neutral', alignTurn: -1 });
  return p;
}
/** 直接驱动一个生成器：script 里的选项按顺序优先使用（当前决策里有就用），其余交给 AI */
function drive<T>(g: Game, gen: Gen<T>, script: string[] = []): T {
  let r = gen.next(undefined as never);
  for (let i = 0; i < 500 && !r.done; i++) {
    r = gen.next(r.value.map((d: Decision) => (script.length && d.options.some((o) => o.v === script[0]) ? script.shift()! : aiChoose(g, d))));
  }
  if (!r.done) throw new Error('生成器没有结束');
  return r.value;
}
const thrown = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return e;
  }
  return null;
};

describe('火焰之地：法术', () => {
  it('灼热好奇：看牌堆顶 5 张，焚毁 3 张（防火牌不能焚毁），其余放回顶上', () => {
    const g = setup();
    const p = prep(g, 0, 'wizard', 'o1');
    g.s.adventure.push('scimitar', 'camel', 'cultist_of_flame', 'flame_rift', 'mirage');
    const n = g.s.adventure.length;
    drive(g, REG.spell.burning_curiosity.cast!(g, p, g.inst('burning_curiosity')) as Gen<unknown>);
    expect(g.s.adventure.length).toBe(n - 3);
    expect(burnt(g)).toEqual(expect.arrayContaining(['cultist_of_flame', 'mirage']));
    expect(burnt(g)).not.toContain('flame_rift');
    expect(g.s.adventure.slice(-2)).toContain('flame_rift');
  });

  it('燎原大火：掷完移动骰后焚毁本区域另一名角色的物品', () => {
    const g = setup();
    const p = prep(g, 0, 'thief', 'o1');
    const q = prep(g, 1, 'warrior', 'o9');
    const sw = g.inst('scimitar');
    q.objects = [sw];
    p.spells = [g.inst('conflagration')];
    g.s.active = 0;
    expect(drive(g, FL.moveRoll!(g, p, 3, true), [String(sw.uid)])).toBe(3);
    expect(q.objects).toEqual([]);
    expect(burnt(g)).toContain('scimitar');
    expect(p.spells).toEqual([]);
  });

  it('伪装术：本回合可以回避生物、随意换阵营，回合结束恢复原阵营', () => {
    const g = setup();
    const p = prep(g, 0, 'wizard', 'o1');
    p.align = 'good';
    g.s.active = 0;
    drive(g, REG.spell.disguise.cast!(g, p, g.inst('disguise')) as Gen<unknown>);
    const foe = { name: '巨人', value: 9, psychic: false };
    expect(FL.fightMenu!(g, p, false, foe, [], {}).find((o) => o.v === 'fl:disguise')!.rate).toBeGreaterThan(0.5);
    expect(drive(g, FL.fightAction!(g, p, 'fl:disguise', false, foe, []))).toEqual({ evade: true });
    expect(FL.fightMenu!(g, p, false, foe, [], { noEvade: true }).some((o) => o.v === 'fl:disguise')).toBe(false);
    drive(g, FL.turnAction!(g, p, 'fl:dalign:evil'));
    expect(p.align).toBe('evil');
    drive(g, FL.turnAction!(g, p, 'fl:dalign:neutral'));
    expect(p.align).toBe('neutral');
    drive(g, FL.turnEnd!(g, p));
    expect(p.align).toBe('good');
  });

  it('伪装术：被攻击时可以当场施放来回避（攻击方没有这个选项）', () => {
    const g = setup();
    const a = prep(g, 0, 'warrior', 'o1');
    const b = prep(g, 1, 'wizard', 'o1');
    b.spells = [g.inst('disguise')];
    g.s.active = 0;
    expect(FL.fightMenu!(g, b, false, a, [], {}).some((o) => o.v === 'fl:disguise')).toBe(true);
    a.spells = [g.inst('disguise')];
    expect(FL.fightMenu!(g, a, false, b, [], {}).some((o) => o.v === 'fl:disguise')).toBe(false);
  });

  it('烈火报复：输给敌人时焚毁自己的牌和那个敌人', () => {
    const g = setup();
    const p = prep(g, 0, 'wizard', 'o1');
    p.lives = 1;
    p.spells = [g.inst('fiery_retribution')];
    p.objects = [g.inst('scimitar')];
    g.s.active = 0;
    const e = g.inst('cultist_of_flame');
    g.s.spaces.o1.cards.push(e);
    expect(drive(g, FL.fightResult!(g, p, 'lose', false, { name: '邪教徒', value: 2, psychic: false, cards: [e] }))).toBe('lose');
    expect(g.s.spaces.o1.cards).toEqual([]);
    expect(burnt(g)).toEqual(expect.arrayContaining(['cultist_of_flame', 'scimitar']));
    expect(p.objects).toEqual([]);
  });

  it('烈火报复：输给角色时对方失去 2 条生命，并焚毁物品、随从和随机 1 个法术', () => {
    const g = setup();
    const p = prep(g, 0, 'wizard', 'o1');
    const q = prep(g, 1, 'warrior', 'o1');
    p.lives = 1;
    p.spells = [g.inst('fiery_retribution')];
    q.objects = [g.inst('p_sword')];
    q.followers = [g.inst('camel')];
    // 不给他灭火术：手里有灭火术的话，牌要被焚毁之前他会先施放（随时，L33）
    q.spells = [g.inst('healing')];
    g.s.active = 1;
    expect(drive(g, FL.fightResult!(g, p, 'lose', false, q))).toBe('lose');
    expect(q.lives).toBe(2);
    expect([q.objects.length, q.followers.length, q.spells.length]).toEqual([0, 0, 0]);
  });

  it('焚咒术：抵消正在施放的法术并把它焚毁；也可以让人随机焚毁 1 个法术', () => {
    const g = setup();
    const p = prep(g, 0, 'wizard', 'o1');
    const q = prep(g, 1, 'wizard', 'o9');
    const c = g.inst('crack_the_earth');
    p.spells = [c, g.inst('healing')];
    q.spells = [g.inst('spell_scorch')];
    g.s.active = 0;
    expect(drive(g, castSpell(g, p, c), ['counter'])).toBe(false);
    expect(g.s.spellDiscard).not.toContain('crack_the_earth');
    expect(burnt(g)).toContain('crack_the_earth');
    expect(g.s.spellDiscard).toContain('spell_scorch');
    // 随机焚毁
    drive(g, REG.spell.spell_scorch.castOn!(g, q, p, g.inst('spell_scorch')) as Gen<unknown>);
    expect(p.spells).toEqual([]);
    expect(burnt(g)).toContain('healing');
  });

  it('苏莱曼之令：弃掉或移走本区域的灵体 / 元素', () => {
    const g = setup();
    const p = prep(g, 0, 'wizard', 'o1');
    const a = g.inst('ifrit_invader');
    const b = g.inst('ifrit_raider');
    g.s.spaces.o5.cards.push(a);
    g.s.spaces.o7.cards.push(b);
    expect(REG.spell.suleimans_command.usable!(g, p)).toBe(true);
    drive(g, REG.spell.suleimans_command.cast!(g, p, g.inst('suleimans_command')) as Gen<unknown>, [String(a.uid), 'discard']);
    expect(g.s.spaces.o5.cards).toEqual([]);
    expect(g.s.advDiscard).toContain('ifrit_invader');
    drive(g, REG.spell.suleimans_command.cast!(g, p, g.inst('suleimans_command')) as Gen<unknown>, ['move', 'm3']);
    expect(g.s.spaces.o7.cards).toEqual([]);
    expect(g.s.spaces.m3.cards).toContain(b);
  });

  it('邪眼：只能对同一格的角色施放', () => {
    const g = setup();
    const p = prep(g, 0, 'wizard', 'o1');
    const q = prep(g, 1, 'warrior', 'o5');
    expect(REG.spell.evil_eye.usable!(g, p, q)).toBe(false);
    q.space = 'o1';
    expect(REG.spell.evil_eye.usable!(g, p, q)).toBe(true);
  });

  it('烈焰诅咒：本回合获得的物品被焚毁，结束移动时脚下着火', () => {
    const g = setup();
    const p = prep(g, 0, 'wizard', 'o1');
    const q = prep(g, 1, 'warrior', 'o3');
    g.s.active = 1;
    drive(g, REG.spell.curse_of_flame.castOn!(g, p, q, g.inst('curse_of_flame')) as Gen<unknown>);
    expect(drive(g, g.give(q, g.inst('scimitar')))).toBe(false);
    expect(burnt(g)).toContain('scimitar');
    drive(g, FL.landOverride!(g, q));
    expect((g.s.ext.fire as Record<string, number>).o3).toBe(1);
  });
});

describe('火焰之地：物品', () => {
  it('魔法地图：代替掷骰传送到同名格', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    p.objects = [g.inst('enchanted_map')];
    expect(FL.turnMenu!(g, p).some((o) => o.v === 'fl:map')).toBe(true);
    expect(drive(g, FL.turnAction!(g, p, 'fl:map'), ['o13'])).toBe('land');
    expect(p.space).toBe('o13');
  });

  it('烈焰宝珠：多抽 1 张，再焚毁其中 1 张', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o3');
    p.objects = [g.inst('orb_of_flames')];
    g.s.active = 0;
    drive(g, FL.spaceVisit!(g, p, 'woods'), ['yes']);
    expect(g.s.ext.orbFlames).toBe(0);
    g.s.adventure.push('scimitar', 'cultist_of_flame');
    drive(g, drawCards(g, p, 1));
    expect(g.s.spaces.o3.cards.map((c) => c.id)).toEqual(['scimitar']);
    expect(burnt(g)).toContain('cultist_of_flame');
    expect(g.s.ext.orbFlames).toBeUndefined();
  });

  it('喀新风弯刀：内域以外战斗获胜后移动 1 格并遭遇（每回合一次）', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    p.objects = [g.inst('shamshir_of_khamsin')];
    g.s.active = 0;
    const e = thrown(() => drive(g, FL.afterKill!(g, p, [], false), ['yes']));
    expect(e).toBeInstanceOf(Moved);
    expect(['o0', 'o2']).toContain(p.space);
    expect(thrown(() => drive(g, FL.afterKill!(g, p, [], false), ['yes']))).toBeNull();
    // 灵能战斗不算
    g.s.turn++;
    expect(thrown(() => drive(g, FL.afterKill!(g, p, [], true), ['yes']))).toBeNull();
  });

  it('黄铜瓶：弃掉瓶里的敌人，施放法术弃牌堆顶的法术，之后焚毁它', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    const bottle = g.inst('brass_bottle');
    bottle.on = [g.inst('ifrit_invader')];
    p.objects = [bottle];
    p.lives = 2;
    p.castMax = 0;
    g.s.active = 0;
    g.s.spellDiscard.push('healing');
    const opt = FL.turnMenu!(g, p).find((o) => o.v === 'fl:bottle:' + bottle.uid);
    expect(opt).toBeTruthy();
    drive(g, FL.turnAction!(g, p, opt!.v));
    expect(p.lives).toBe(lifeValue(p));
    expect(g.s.spellDiscard).not.toContain('healing');
    expect(burnt(g)).toContain('healing');
    expect(g.s.advDiscard).toContain('ifrit_invader');
    expect(bottle.on).toBeUndefined();
    expect(p.spells).toEqual([]);
  });

  it('神灯：花灯上的命运改骰子，用完后补 3 点交给左边的角色', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    const lamp = g.inst('magic_lamp');
    drive(g, g.give(p, lamp));
    expect(lamp.n).toBe(3);
    lamp.n = 1;
    const dice = [2];
    drive(g, FL.adjustRoll!(g, p, dice, '测试', (d) => (d[0] >= 6 ? 1 : -1)), ['0:6']);
    expect(dice).toEqual([6]);
    expect(p.objects).not.toContain(lamp);
    expect(g.s.players[1].objects).toContain(lamp);
    expect(lamp.n).toBe(3);
  });

  it('弯刀：战斗中攻击骰掷出 6 时结果 +2（灵能战斗不算）', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    p.objects = [g.inst('scimitar')];
    const d1 = [6];
    drive(g, FL.adjustRoll!(g, p, d1, '攻击骰', undefined, { psychic: false }));
    expect(d1).toEqual([8]);
    const d2 = [6];
    drive(g, FL.adjustRoll!(g, p, d2, '攻击骰', undefined, { psychic: true }));
    expect(d2).toEqual([6]);
  });

  it('乐园之种：移动后把所在格变成树林，种子回到森林', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o8');
    const seeds = g.inst('seeds_of_paradise');
    p.objects = [seeds];
    g.s.active = 0;
    drive(g, FL.landOverride!(g, p));
    expect((g.s.ext.terrain as Record<string, string>).o8).toBe('terrain_woods');
    expect(p.objects).toEqual([]);
    expect(g.s.spaces.o22.cards).toContain(seeds);
  });

  it('巴尔希地图集：可以挪动地形牌', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    const atlas = g.inst('atlas_of_al_balkhi');
    p.objects = [atlas];
    (g.s.ext.terrain as Record<string, string>).o3 = 'terrain_desert';
    drive(g, FL.turnAction!(g, p, 'fl:atlas:' + atlas.uid), ['o5']);
    expect(g.s.ext.terrain).toEqual({ o5: 'terrain_desert' });
    expect(p.fate).toBe(2);
  });

  it('伊夫利特斗篷：输给伊夫利特时弃掉', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    p.objects = [g.inst('ifrit_cloak')];
    drive(g, FL.fightResult!(g, p, 'lose', false, { name: '伊夫利特', value: 3, psychic: false, cards: [g.inst('ifrit_invader')] }));
    expect(p.objects).toEqual([]);
  });

  it('永恒护符算作护符', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    p.objects = [g.inst('eternal_talisman')];
    expect(hasTalisman(p)).toBe(true);
  });
});

describe('火焰之地：随从', () => {
  it('受缚伊夫利特：遭遇前焚毁 1 张冒险牌，然后逃到逆时针 6 格', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o0');
    const bi = g.inst('bound_ifrit');
    p.followers = [bi];
    const e = g.inst('cultist_of_flame');
    g.s.spaces.o0.cards.push(e);
    g.s.active = 0;
    drive(g, FL.spaceVisit!(g, p, 'village'), [String(e.uid)]);
    expect(g.s.spaces.o0.cards).toEqual([]);
    expect(burnt(g)).toContain('cultist_of_flame');
    expect(p.followers).toEqual([]);
    expect(g.s.spaces[OUTER[18]].cards).toContain(bi);
  });

  it('说书人：从牌堆底拿 3 张，回合开始放回牌堆顶，拿光了交给右边的角色', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    g.s.adventure.unshift('scimitar', 'camel', 'mirage');
    const tw = g.inst('taleweaver');
    drive(g, g.give(p, tw));
    expect(tw.on!.map((c) => c.id)).toEqual(['scimitar', 'camel', 'mirage']);
    g.s.active = 0;
    for (let i = 0; i < 3; i++) drive(g, FL.turnStart!(g, p), ['0']);
    expect(g.s.adventure.slice(-3)).toEqual(['scimitar', 'camel', 'mirage']);
    expect(p.followers).toEqual([]);
    expect(g.s.players[2].followers).toContain(tw);
    expect(tw.on).toHaveLength(3);
  });

  it('虔诚铁匠：焚毁 1 件物品，从弃牌堆换 1 件物品', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    p.followers = [g.inst('devout_blacksmith')];
    const helm = g.inst('p_helmet');
    p.objects = [helm];
    g.s.advDiscard.push('scimitar', 'orb_of_flames');
    g.s.active = 0;
    drive(g, FL.turnStart!(g, p), [String(helm.uid)]);
    expect(p.objects.map((o) => o.id)).toEqual(['scimitar']);
    expect(burnt(g)).toContain('p_helmet');
    expect(g.s.advDiscard).toEqual(['orb_of_flames']);
  });

  it('忠诚维齐尔：即将失去最后 1 条生命时改为失去 1 点技巧', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    p.followers = [g.inst('loyal_vizier')];
    p.lives = 1;
    p.craft = 1;
    drive(g, g.loseLife(p, 1, '测试'));
    expect([p.lives, p.craft]).toEqual([1, 0]);
  });
});

describe('火焰之地：角色', () => {
  it('军阀：征召随从（无视文字，战斗 +1），弃掉它防止失去生命，阵亡时原牌留在格上', () => {
    const g = setup();
    const p = prep(g, 0, 'warlord', 'o1');
    p.align = 'evil';
    const viz = g.inst('loyal_vizier');
    g.s.spaces.o1.cards.push(viz);
    g.s.active = 0;
    drive(g, pickup(g, p), ['fl:conscript:' + viz.uid, 'done']);
    expect(p.followers.map((f) => f.id)).toEqual(['conscripted_follower']);
    expect(craft(g.s, p)).toBe(3);
    expect(FL.fightBonus!(g, p, false, { name: 'x', value: 1, psychic: false })).toBe(1);
    expect(FL.fightBonus!(g, p, true, { name: 'x', value: 1, psychic: true })).toBe(0);
    // 击败角色：额外征召他的随从（骆驼的携带加成不算）
    const q = prep(g, 1, 'wizard', 'o1');
    const camel = g.inst('camel');
    q.followers = [camel];
    drive(g, FL.beforeReward!(g, p, q, false), [String(camel.uid)]);
    expect(q.followers).toEqual([]);
    expect(p.followers).toHaveLength(2);
    expect(capacity(p)).toBe(4);
    // 失去生命：弃掉 1 名征召随从代替
    drive(g, g.loseLife(p, 1, '测试'));
    expect(p.lives).toBe(4);
    expect(p.followers).toHaveLength(1);
    expect(g.s.advDiscard).toContain('loyal_vizier');
    // 阵亡：原牌留在格上
    drive(g, FL.onDeath!(g, p));
    expect(p.followers).toEqual([camel]);
  });

  it('军阀：可以征召海老人', () => {
    const g = setup();
    const p = prep(g, 0, 'warlord', 'o1');
    const old = g.inst('old_man_of_the_sea');
    expect(drive(g, REG.onDraw.old_man_of_the_sea(g, p, old))).toBe(true);
    expect(p.followers[0].id).toBe('conscripted_follower');
    expect(p.followers[0].on).toEqual([old]);
  });

  it('苦行僧：杀死敌人取作战利品后，移动等于其力量的格数并遭遇', () => {
    const g = setup();
    const p = prep(g, 0, 'dervish', 'o1');
    const e = g.inst('cultist_of_flame');
    p.trophies = [e];
    g.s.active = 0;
    expect(thrown(() => drive(g, FL.afterKill!(g, p, [e], false), ['yes']))).toBeInstanceOf(Moved);
    expect(['o3', 'o23']).toContain(p.space);
  });

  it('镇尼血裔：花 2 点命运约束别人对他施放的法术，改投给施法者', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    const q = prep(g, 1, 'jin_blooded', 'o5');
    const nu = g.inst('nullify');
    p.spells = [nu, g.inst('extinguish')];
    q.spells = [g.inst('healing')];
    q.fate = 4;
    g.s.active = 0;
    p.castMax = 2;
    drive(g, castFromMenu(g, p, String(nu.uid), 'start'), ['bind', '0']);
    expect(q.spells.map((c) => c.id)).toEqual(['healing']);
    expect(q.fate).toBe(2);
    expect(p.spells).toEqual([]);
  });

  it('镇尼血裔：也可以只拿 1 点命运，法术照常生效', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    const q = prep(g, 1, 'jin_blooded', 'o5');
    const nu = g.inst('nullify');
    p.spells = [nu];
    q.spells = [g.inst('healing')];
    q.fate = 1;
    g.s.active = 0;
    drive(g, castFromMenu(g, p, String(nu.uid), 'start'), ['fate']);
    expect(q.spells).toEqual([]);
    expect(q.fate).toBe(2);
  });

  it('游牧民：把沙漠当作“抽 1 张牌”的格子（不失去生命）；可以忽略地点牌', () => {
    const g = setup();
    const p = prep(g, 0, 'nomad', 'm9');
    g.s.active = 0;
    g.s.adventure.push('scimitar');
    drive(g, encounterSpace(g, p), ['yes']);
    expect(p.lives).toBe(4);
    expect([...p.objects, ...g.s.spaces.m9.cards].map((c) => c.id)).toContain('scimitar');
    expect(drive(g, FL.beforePlace!(g, p, g.inst('lava_pools')))).toBe(true);
  });
});

describe('火焰之地：贵族伊夫利特', () => {
  it('伊夫利特女术士：本区域施法前要焚毁另一个法术和法术牌堆顶；没有别的法术就不能施法', () => {
    const g = setup();
    const p = prep(g, 0, 'thief', 'o1');
    g.s.spaces.o5.cards.push(g.inst('ifrit_sorceress'));
    g.s.active = 0;
    const c = g.inst('extinguish');
    p.spells = [c];
    expect(canCastNow(g, p)).toBe(false);
    p.spells.push(g.inst('crack_the_earth'));
    expect(canCastNow(g, p)).toBe(true);
    const deck = g.s.spellDeck.length;
    const top = g.s.spellDeck[deck - 1];
    expect(drive(g, castSpell(g, p, c))).toBe(true);
    expect(p.spells).toEqual([]);
    expect(burnt(g)).toEqual(expect.arrayContaining(['crack_the_earth', top]));
    expect(g.s.spellDeck.length).toBe(deck - 1);
    // 在别的区域不受影响
    p.space = 'm3';
    p.spells = [g.inst('extinguish')];
    expect(canCastNow(g, p)).toBe(true);
  });

  it('伊夫利特酋长：抽到伊夫利特敌人时，在离酋长最近的无火格放火', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    g.s.spaces.o9.cards.push(g.inst('ifrit_sheikh'));
    (g.s.ext.fire as Record<string, number>).o9 = 1;
    const inv = g.inst('ifrit_invader');
    g.s.spaces.o1.cards.push(inv);
    g.s.active = 0;
    drive(g, FL.afterDraw!(g, p, [inv]));
    const fire = g.s.ext.fire as Record<string, number>;
    expect(Object.keys(fire).length).toBe(2);
    expect(!!fire.o8 || !!fire.o10).toBe(true);
  });
});

describe('火焰之地：结局与陌生人', () => {
  it('英雄崛起：命运已满时“恢复命运”改为获得 1 点', () => {
    const g = setup(3, { ending: 'end_a_hero_rises' });
    const p = prep(g, 0, 'warrior', 'o1');
    p.fate = fateValue(p);
    expect(g.replenishFate(p)).toBe(1);
    expect(p.fate).toBe(fateValue(p) + 1);
  });

  it('镇尼苏丹：可以从另一名角色那里拿走 1 件物品', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    const q = prep(g, 1, 'wizard', 'o5');
    const sw = g.inst('scimitar');
    q.objects = [sw];
    const c = g.inst('djinn_sultan');
    g.s.spaces.o1.cards.push(c);
    drive(g, REG.stranger.djinn_sultan(g, p, c), ['take', String(sw.uid)]);
    expect(q.objects).toEqual([]);
    expect(p.objects).toContain(sw);
  });
});

describe('火焰之地：AI 自对弈', () => {
  function play(seed: number, extra: Partial<GameOptions>) {
    const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', 'firelands'], charPick: 'random', ...extra }, seats: seats(4), v: ENGINE_VERSION });
    let r = seed >>> 0 || 1;
    g.aiRandom = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
    for (let i = 0; i < 100000 && !g.over; i++) {
      const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
      expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
    }
    return g;
  }
  it('各种结局都能正常结束，回放一致', () => {
    for (const [seed, extra] of [[101, {}], [102, { ending: 'end_a_hero_rises' }], [103, { ending: 'random', endingHidden: true }], [104, {}], [105, { ending: 'random', endingHidden: true }]] as const) {
      const g = play(seed, extra);
      expect(g.over, `seed ${seed}`).toBe(true);
      const again = Game.replay(g.setup, g.history);
      expect(JSON.stringify(again.s)).toBe(JSON.stringify(g.s));
    }
  }, 300000);
  void EndTurn;
});
