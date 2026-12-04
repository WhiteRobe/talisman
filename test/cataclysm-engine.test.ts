import { describe, expect, it } from 'vitest';
import { EndTurn, Game, ENGINE_VERSION, armourNeed, spaceName, type Gen } from '../src/engine/game';
import { aiChoose, aiTuning } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision, type Player } from '../src/engine/types';
import { hasTalisman, kindOf, objectLoad, protectedObj, spaceAt, spellImmune } from '../src/engine/stats';
import { characterBattle, fightCreature } from '../src/engine/combat';
import { drawCards } from '../src/engine/encounter';
import { REG } from '../src/engine/registry';

// 开局角色由 AI 挑：这里沿用旧的选角偏好，让各座位的角色和写这些测试时一样（新偏好会挑到能力互相干扰的扩展角色）
aiTuning.off.add('chars');

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));
const newGame = (ending = 'command') => new Game({ seed: 9, options: { ...DEFAULT_OPTIONS, packs: ['base', 'cataclysm'], ending }, seats: seats(3), v: ENGINE_VERSION });

/** 让 AI 走到对局开始 */
function start(g: Game) {
  for (let i = 0; i < 200 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  return g;
}
/** 直接驱动一个引擎生成器：pick 回答每个决策（缺省“是”，否则交给 AI）；吞掉回合结束 */
function drive<T>(g: Game, gen: Gen<T>, pick: (d: Decision) => string | undefined = () => undefined): T | undefined {
  try {
    let r = gen.next(undefined as unknown as string[]);
    while (!r.done) r = gen.next(r.value.map((d) => pick(d) ?? (d.tag === 'yesno' ? 'yes' : aiChoose(g, d))));
    return r.value;
  } catch (e) {
    if (!(e instanceof EndTurn)) throw e;
  }
}
/** 依次跑所有扩展的某个钩子 */
function hook<K extends 'turnStart' | 'turnEnd' | 'landOverride' | 'afterCross'>(g: Game, k: K, p: Player, pick?: (d: Decision) => string | undefined) {
  for (const h of REG.hooks) {
    const f = h[k] as ((g: Game, p: Player) => Gen<unknown>) | undefined;
    if (f) drive(g, f(g, p), pick);
  }
}
/** 行动中的角色和两名旁观者 */
const cast = (g: Game): [Player, Player, Player] => {
  const a = g.cur;
  const [b, c] = g.s.players.filter((q) => q !== a);
  for (const q of [a, b, c]) {
    q.fate = 0;
    q.objects = [];
    q.followers = [];
    q.spells = [];
    q.space = 'o1';
  }
  return [a, b, c];
};

describe('大灾变规则', () => {
  it('整块版图换成大灾变版图，默认结局是永恒王冠', () => {
    const g = newGame();
    expect(spaceAt(g.s, 'm1').kind).toBe('cx_castle');
    expect(spaceAt(g.s, 'm15').kind).toBe('hills');
    expect(spaceAt(g.s, 'o0').kind).toBe('cx_village');
    expect(spaceName('m1')).toBe('城堡');
    expect(g.s.ending).toBe('end_eternal_crown');
  });
  it('遗物面朝下放在格子上，护符改为护符牌堆', () => {
    const g = newGame();
    const rem = g.s.ext.remnants as Record<string, string[]>;
    expect(rem.o20).toHaveLength(2);
    expect(g.s.decks.ctalisman).toHaveLength(6);
    expect(g.s.talismans).toBe(0);
    const t = g.takeTalisman()!;
    expect(t.id).not.toBe('talisman_card');
  });
  it('伪护符不能用来进烈焰谷', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.objects = [{ uid: 1, id: 'false_talisman' }];
    expect(hasTalisman(p)).toBe(false);
    p.objects.push({ uid: 2, id: 'talisman_of_power' });
    expect(hasTalisman(p)).toBe(true);
  });
  it('重印后缀 _k', () => {
    expect(kindOf('rune_gate_k')).toBe('rune_gate');
  });
});

describe('大灾变：角色能力', () => {
  it('奥术后裔：停在有其他角色的格子可以拿走 1 个法术', () => {
    const g = start(newGame());
    const [a, b] = cast(g);
    a.char = 'arcane_scion';
    b.spells = [g.inst('counterspell')];
    hook(g, 'landOverride', a, (d) => d.options.find((o) => o.v.includes(':'))?.v);
    expect(b.spells).toHaveLength(0);
    expect(a.spells.map((c) => c.id)).toContain('counterspell');
  });
  it('奥术后裔：任何角色获得技巧时可以获得 1 个法术；掷骰后弃 1 个法术把点数 ±1', () => {
    const g = start(newGame());
    const [a, b] = cast(g);
    a.char = 'arcane_scion';
    drive(g, g.gainCraft(b, 1));
    expect(a.spells).toHaveLength(1);
    g.d6 = () => 3;
    const dice = drive(g, g.roll(a, 1, '测试', { rate: (x) => (x[0] >= 4 ? 1 : -1) }));
    expect(dice).toEqual([4]);
    expect(a.spells).toHaveLength(0);
  });
  it('黑骑士：停在有其他角色的格子可以威吓（付 1 金币或失去 1 条生命）', () => {
    const g = start(newGame());
    const [a, b] = cast(g);
    a.char = 'black_knight';
    g.s.players.filter((q) => q !== a && q !== b).forEach((q) => { q.space = 'o5'; });
    a.gold = 0;
    b.gold = 2;
    hook(g, 'landOverride', a, (d) => (d.seat === b.seat ? 'yes' : undefined));
    expect(b.gold).toBe(1);
    expect(a.gold).toBe(1);
  });
  it('拾荒者：物品视为遭遇编号 1、回合结束可以藏起 1 件物品', () => {
    const g = start(newGame());
    const [a, b] = cast(g);
    a.char = 'scavenger';
    const st = g.s.spaces[a.space];
    const sword = g.inst('sword');
    st.cards = [g.inst('dragon'), sword];
    for (const h of REG.hooks) if (h.beforeResolve) drive(g, h.beforeResolve(g, a, { blocked: false }), (d) => (d.tag === 'take' ? String(sword.uid) : undefined));
    expect(a.objects).toContain(sword);
    expect(st.cards.map((c) => c.id)).toEqual(['dragon']);
    hook(g, 'turnEnd', a);
    expect(sword.pouched).toBe(true);
    expect(protectedObj(sword)).toBe(true);
    void b;
  });
});

describe('大灾变：法术', () => {
  it('死亡契约：让另一名角色代你失去生命，然后失去 1 点力量和 1 点技巧', () => {
    const g = start(newGame());
    const [, b, c] = cast(g);
    b.spells = [g.inst('death_pact')];
    b.cast = 0;
    b.str = 1;
    b.craft = 1;
    const lb = b.lives;
    const lc = c.lives;
    drive(g, g.loseLife(b, 2, '测试'), (d) => (d.tag === 'target' ? String(c.seat) : undefined));
    expect(b.lives).toBe(lb);
    expect(c.lives).toBe(Math.max(0, lc - 2));
    expect([b.str, b.craft]).toEqual([0, 0]);
  });
  it('守财奴之握：别人要拿走你的物品时抵消，并反拿他 1 件', () => {
    const g = start(newGame());
    const [a, b] = cast(g);
    b.spells = [g.inst('misers_grasp')];
    b.cast = 0;
    const mine = g.inst('p_sword');
    b.objects = [mine];
    const theirs = g.inst('p_shield');
    a.objects = [theirs];
    let cancelled = false;
    for (const h of REG.hooks) if (h.beforeTake) cancelled = !!drive(g, h.beforeTake(g, a, b, mine)) || cancelled;
    expect(cancelled).toBe(true);
    expect(b.objects).toContain(theirs);
    expect(a.objects).toHaveLength(0);
  });
  it('回收：别人即将抽冒险牌时，把弃牌堆的一张牌放到牌堆顶', () => {
    const g = start(newGame());
    const [a, b] = cast(g);
    b.spells = [g.inst('reclamation')];
    b.cast = 0;
    g.s.spaces.o1.cards = [];
    g.s.advDiscard.push('dragon');
    drive(g, drawCards(g, a, 1), (d) => (d.seat === b.seat && d.tag === 'spell' ? 'dragon' : undefined));
    expect(g.s.spaces.o1.cards.map((c) => c.id)).toContain('dragon');
    expect(b.spells).toHaveLength(0);
  });
  it('咒缚护符：在内域时法术无效，在外面照常', () => {
    const g = start(newGame());
    const [a] = cast(g);
    a.objects = [g.inst('spellbound_talisman')];
    expect(spellImmune(g.s, a)).toBe(false);
    a.space = 'i1';
    expect(spellImmune(g.s, a)).toBe(true);
  });
});

describe('大灾变：物品与护符', () => {
  it('尖刺盾：在战斗中攻击持盾者要先失去 1 条生命；落败时 5–6 免伤', () => {
    expect(armourNeed('p_spiked_shield')).toBe(5);
    const g = start(newGame());
    const [a, b] = cast(g);
    b.objects = [g.inst('p_spiked_shield')];
    a.lives = 3;
    a.str = 30;
    drive(g, characterBattle(g, a, b, false), (d) => (d.tag === 'reward' ? 'life' : d.tag === 'fight' ? 'roll' : undefined));
    expect(a.lives).toBe(2);
  });
  it('医疗包：失去生命时掷 6 防止全部；掷 1 弃掉医疗包', () => {
    const g = start(newGame());
    const [, b] = cast(g);
    b.objects = [g.inst('p_healers_kit')];
    b.lives = 4;
    g.d6 = () => 6;
    drive(g, g.loseLife(b, 2, '测试'));
    expect(b.lives).toBe(4);
    g.d6 = () => 1;
    drive(g, g.loseLife(b, 2, '测试'));
    expect(b.lives).toBe(2);
    expect(b.objects).toHaveLength(0);
  });
  it('守护护符：在内域时每回合至多失去 1 条生命', () => {
    const g = start(newGame());
    const [, b] = cast(g);
    b.objects = [g.inst('talisman_of_protection')];
    b.space = 'i1';
    b.lives = 5;
    drive(g, g.loseLife(b, 3, '测试'));
    expect(b.lives).toBe(4);
    drive(g, g.loseLife(b, 1, '测试'));
    expect(b.lives).toBe(4);
  });
  it('谴责护符：别人开威能之门多掷 2 颗骰', () => {
    const g = start(newGame());
    const [a, b] = cast(g);
    const extra = () => REG.hooks.reduce((n, h) => n + (h.portalDice?.(g, a) ?? 0), 0);
    expect(extra()).toBe(0);
    b.objects = [g.inst('talisman_of_censure')];
    expect(extra()).toBe(2);
  });
  it('锈火铳：战斗掷骰之后弃 1 件物品让攻击 +2', () => {
    const g = start(newGame());
    const [, b] = cast(g);
    b.char = 'troll';
    b.str = 0;
    b.objects = [g.inst('rusty_boomstick')];
    g.d6 = () => 3;
    const r = drive(g, fightCreature(g, b, { name: '靶子', value: 7, psychic: false }, { noEvade: true }), (d) => (d.tag === 'fight' ? 'roll' : undefined));
    expect(r).toBe('win');
    expect(b.objects).toHaveLength(0);
  });
  it('时间宝珠：花 1 个标记连续两回合，用完后交给左边的玩家', () => {
    const g = start(newGame());
    const [a, b] = cast(g);
    const orb = g.inst('orb_of_time');
    orb.n = 1;
    a.objects = [orb];
    hook(g, 'turnStart', a);
    expect(g.s.extraTurns).toBe(1);
    const left = g.s.players[(a.seat + 1) % g.s.players.length];
    expect(left.objects).toContain(orb);
    expect(orb.n).toBe(3);
    void b;
  });
  it('残破圣物：别人从冒险牌堆抽到物品时，弃掉圣物拿走它；藏宝图攒金币', () => {
    const g = start(newGame());
    const [a, b] = cast(g);
    b.objects = [g.inst('broken_relic')];
    const map = g.inst('treasure_map_cataclysm');
    a.objects = [map];
    g.s.spaces.o1.cards = [];
    g.s.adventure.push('personal_invitation');
    drive(g, drawCards(g, a, 1));
    expect(b.objects.map((c) => c.id)).toEqual(['personal_invitation']);
    expect(map.n).toBe(1);
  });
  it('咸水镇潜水者：渡河时掷 5–6 拿冒险弃牌堆最上面的物品', () => {
    const g = start(newGame());
    const [a] = cast(g);
    a.followers = [g.inst('brakwater_diver')];
    g.s.advDiscard.push('sword');
    g.d6 = () => 6;
    hook(g, 'afterCross', a);
    expect(a.objects.map((c) => c.id)).toContain('sword');
  });
  it('蒸汽车不计入携带上限', () => {
    const g = start(newGame());
    const [a] = cast(g);
    a.objects = [g.inst('steam_wagon'), g.inst('p_sword')];
    expect(objectLoad(a)).toBe(1);
  });
});

describe('大灾变：AI 自对弈', () => {
  // 开局优先挑大灾变的 5 名角色，让新能力都跑到
  const CX_CHARS = ['arcane_scion', 'barbarian', 'black_knight', 'mutant', 'scavenger'];
  for (const seed of [3, 4, 5, 6]) it(`种子 ${seed} 能正常结束`, () => {
    const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', 'cataclysm', 'city'], charPick: 'choose3' }, seats: seats(4), v: ENGINE_VERSION });
    let r = seed;
    g.aiRandom = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
    for (let i = 0; i < 60000 && !g.over; i++) {
      const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
      const pick = d.tag === 'pickChar' ? d.options.find((o) => CX_CHARS.includes(o.v))?.v : undefined;
      expect(g.submit(d.seat, pick ?? aiChoose(g, d))).toBeNull();
    }
    expect(g.over).toBe(true);
  });
});

describe('大灾变：居民', () => {
  it('拍卖师：所有角色同时秘密出价，出价最高者各挑 1 张购买牌', () => {
    const g = start(newGame());
    const [a, b, c] = cast(g);
    for (const q of [a, b, c]) q.gold = 3;
    g.s.decks.denizen.push('dz_auctioneer');
    a.space = 'o12';
    g.s.spaces.o12.cards = [];
    drive(g, REG.space.cx_city(g, a, 'cx_city'), (d) => (d.tag === 'buy' && d.prompt.includes('秘密出价') ? (d.seat === a.seat ? '2' : '1') : d.tag === 'yesno' ? 'no' : undefined));
    expect(a.gold).toBe(1);
    expect(b.gold).toBe(2);
    expect(a.objects).toHaveLength(1);
    expect(b.objects).toHaveLength(0);
  });
  it('车夫：付 1 金币，下回合掷 3 颗骰、走不超过点数之和的任意格；车夫去你选的城镇', () => {
    const g = start(newGame());
    const [a] = cast(g);
    a.gold = 2;
    g.s.decks.denizen.push('dz_wagoner');
    a.space = 'o18';
    g.s.spaces.o18.cards = [];
    drive(g, REG.space.cx_tavern(g, a, 'cx_tavern'), (d) => (d.tag === 'target' ? 'o0' : d.tag === 'yesno' && d.prompt.startsWith('付 1 金币再拜访') ? 'no' : undefined));
    expect(a.gold).toBe(1);
    expect(g.s.spaces.o0.cards.map((c) => c.id)).toContain('dz_wagoner');
    expect(g.s.ext[`wagon${a.seat}`]).toBe(true);
    g.s.ext[`wagonUp${a.seat}`] = g.s.turn;
    expect(REG.hooks.some((h) => h.moveUpTo?.(g, a))).toBe(true);
  });
});
