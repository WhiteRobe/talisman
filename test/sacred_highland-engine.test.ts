import { describe, expect, it } from 'vitest';
import { EndTurn, Game, ENGINE_VERSION, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision, type Player } from '../src/engine/types';
import { REG } from '../src/engine/registry';
import { characterBattle, encounterCharacter, fightCreature, type Foe } from '../src/engine/combat';
import { drawCards, fightGroup, pray } from '../src/engine/encounter';
import { craft, kindOf } from '../src/engine/stats';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

/** 开一局并让 AI 选完角色（进入对局阶段） */
function newGame(seed = 7, n = 3, packs = ['base', 'sacred_pool', 'highland'], variants: string[] = ['rewards']) {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs, variants }, seats: seats(n), v: ENGINE_VERSION });
  for (let i = 0; i < 2000 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  return g;
}

type Rule = (d: Decision) => string | undefined;
/** 按提示词选选项：label 或 v 包含 want 的第一个 */
const when = (prompt: string | RegExp, want: string): Rule => (d) => {
  if (typeof prompt === 'string' ? !d.prompt.includes(prompt) : !prompt.test(d.prompt)) return undefined;
  return d.options.find((o) => o.v === want || o.label.includes(want))?.v;
};

/** 单独驱动一个生成器：先按规则作答，规则都不匹配就交给 AI。记录所有决策 */
function drive<T>(g: Game, gen: Gen<T>, rules: Rule[] = [], seen: Decision[] = []): T {
  let r = gen.next(undefined as never);
  while (!r.done) {
    const ans = r.value.map((d) => {
      seen.push(d);
      for (const f of rules) {
        const v = f(d);
        if (v !== undefined) return v;
      }
      return aiChoose(g, d);
    });
    r = gen.next(ans);
  }
  return r.value;
}

/** drive，但吞掉 EndTurn（返回 true 表示回合被结束） */
function driveEnd(g: Game, gen: Gen<unknown>, rules: Rule[] = [], seen: Decision[] = []): boolean {
  try {
    drive(g, gen, rules, seen);
    return false;
  } catch (e) {
    if (e instanceof EndTurn) return true;
    throw e;
  }
}

/** 固定之后的骰子（用完了掷 3） */
function dice(g: Game, list: number[]) {
  const q = [...list];
  g.d6 = () => q.shift() ?? 3;
  return q;
}

/** 把某名玩家设成指定角色，清空随身物品 */
function setChar(p: Player, id: string, space = 'o1') {
  Object.assign(p, { char: id, out: false, space, objects: [], followers: [], spells: [], trophies: [], str: 0, craft: 0, lives: 4, fate: 0, dark: 0, gold: 0, toad: 0, miss: 0, rewards: [], quest: null, enslaved: false, inner: null, cast: 0, castMax: 3 });
}

const foeOf = (g: Game, id: string, psychic = false): Foe => {
  const c = g.inst(id);
  return { name: id, value: 4, psychic, cards: [c], rule: REG.enemy[id] };
};
const spHook = () => REG.hooks.find((h) => h.canAttack)!;
const hlHook = () => REG.hooks.find((h) => h.moreDests && h.mayDrawMore)!;

describe('圣池：任务奖励与命运', () => {
  it('亡者之运：牌上 4 点命运可以代替支付，用完弃掉', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'cleric');
    p.rewards = ['qr_luck_of_the_dead'];
    g.s.ext.lotd0 = 4;
    expect(g.fateToSpend(p)).toBe(4);
    // 自己没有命运也能花牌上的命运重掷
    dice(g, [1, 6]);
    const got = drive(g, g.roll(p, 1, '测试', { rate: (x) => x[0] / 6 }), [when('测试', '0')]);
    expect(got).toEqual([6]);
    expect(g.s.ext.lotd0).toBe(3);
    for (let i = 0; i < 3; i++) g.payFate(p);
    expect(p.rewards).toEqual([]);
    expect(g.fateToSpend(p)).toBe(0);
    expect(p.fate).toBe(0);
  });

  it('月之咒、荒野之赐：掷骰之后改点数', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'cleric');
    p.rewards = ['qr_moon_charm', 'qr_gift_of_the_wild'];
    dice(g, [2]);
    expect(drive(g, g.roll(p, 1, '测试', { rate: (x) => (x[0] >= 6 ? 1 : -1) }))).toEqual([6]);
    expect(p.rewards).toEqual(['qr_gift_of_the_wild']);
    dice(g, [3]);
    // 荒野之赐给 +2（AI 在 +2 / +3 间只差 0.01，会被随机扰动盖过，所以显式选）
    const seen: Decision[] = [];
    expect(drive(g, g.roll(p, 1, '测试', { rate: (x) => (x[0] >= 5 ? 1 : -1) }), [when('荒野之赐', '2')], seen)).toEqual([5]);
    expect(seen.find((d) => d.prompt.includes('荒野之赐'))?.options.map((o) => o.v)).toEqual(['0', '1', '2', '3']);
    expect(p.rewards).toEqual([]);
  });

  it('吉兆：多抽 1 张再弃掉 1 张', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'cleric', 'o1');
    p.rewards = ['qr_auspice'];
    g.s.spaces.o1.cards = [];
    g.s.adventure.push('pit_fiend', 'infernal_legion');
    drive(g, drawCards(g, p, 1), [when('吉兆：弃掉它', 'yes'), when('吉兆：弃掉一张', '弃掉【地狱军团】')]);
    expect(p.rewards).toEqual([]);
    expect(g.s.spaces.o1.cards.map((c) => c.id)).toEqual(['pit_fiend']);
  });

  it('占卜师：事件按玩家选的顺序放回牌堆顶', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'cleric', 'o1');
    g.s.adventure.push('pit_fiend', 'equinox', 'fallen_angel', 'pit_fiend', 'pit_fiend', 'angel_of_mercy');
    const c = g.inst('augur');
    g.s.spaces.o1.cards = [c];
    drive(g, REG.stranger.augur(g, p, c), [when('第 1 张', 'equinox'), when('第 2 张', 'angel_of_mercy')]);
    expect(g.s.adventure.slice(-3)).toEqual(['fallen_angel', 'angel_of_mercy', 'equinox']);
  });
});

describe('圣池：角色', () => {
  it('侠义骑士：不攻击力量比自己低的角色（王冠上除外）', () => {
    const g = newGame();
    const [a, b] = g.s.players;
    setChar(a, 'chivalric_knight', 'o1');
    setChar(b, 'cleric', 'o1');
    a.str = 2;
    const seen: Decision[] = [];
    driveEnd(g, encounterCharacter(g, a, b), [], seen);
    expect(seen.some((d) => d.options.some((o) => o.v === 'battle'))).toBe(false);
    a.space = b.space = 'crown';
    expect(spHook().canAttack!(g, a, b, false)).toBe(true);
  });

  it('侠义骑士援助击杀：加上力量值，拿任务奖励并失去下一回合', () => {
    const g = newGame();
    const [p, k] = g.s.players;
    setChar(p, 'cleric', 'o1');
    setChar(k, 'chivalric_knight', 'o5');
    const c = g.inst('pit_fiend');
    g.s.spaces.o1.cards = [c];
    const before = g.s.decks.reward.length;
    // 牧师 3 + 4 对 深渊恶魔 4 + 4：要靠骑士 +3 才能赢
    dice(g, [4, 4]);
    driveEnd(g, fightGroup(g, p, [c], false, { blocked: false }), [when('赶过去援助', 'yes'), when('和', 'roll')]);
    expect(k.space).toBe('o1');
    expect(p.trophies.map((x) => x.id)).toEqual(['pit_fiend']);
    expect(k.miss).toBe(1);
    expect(g.s.decks.reward.length).toBe(before - 1);
  });

  it('牧师：每回合一次弃命运防止失去生命', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'cleric');
    p.fate = 2;
    p.lives = 3;
    drive(g, g.loseLife(p, 1, '测试'), [when('牧师', 'yes')]);
    expect([p.lives, p.fate]).toEqual([3, 1]);
    drive(g, g.loseLife(p, 1, '测试'), [when('牧师', 'yes')]);
    expect([p.lives, p.fate]).toEqual([2, 1]);
  });

  it('牧师：祈祷前恢复 1 点命运；虔敬术直接选结果', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'cleric');
    p.spells = [g.inst('reverence')];
    g.d6 = () => {
      throw new Error('虔敬术不该掷骰');
    };
    drive(g, pray(g, p, 'chapel'), [when('虔敬术', 'yes'), when('祈祷结果选几', '6')]);
    expect(p.fate).toBe(1);
    expect(p.spells.length).toBe(1);
    expect(p.spells[0].id).not.toBe('reverence');
  });

  it('托钵僧：祈祷后付金币加点', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'chivalric_knight');
    p.followers = [g.inst('mendicant')];
    p.gold = 3;
    p.lives = 2;
    dice(g, [4]);
    drive(g, pray(g, p, 'chapel'), [when('托钵僧', '1')]);
    expect([p.gold, p.lives]).toEqual([2, 3]);
  });
});

describe('圣池：法术与物品', () => {
  it('心智衰弱：智力 -3 但不低于智力值，回合结束恢复；对生物 +3', () => {
    const g = newGame();
    const [p, t] = g.s.players;
    setChar(p, 'cleric');
    setChar(t, 'chivalric_knight');
    t.craft = 2;
    const c = g.inst('feeble_mind');
    drive(g, REG.spell.feeble_mind.castOn!(g, p, t, c) as Gen<unknown>);
    expect(craft(g.s, t)).toBe(3);
    drive(g, spHook().turnEnd!(g, p));
    expect(craft(g.s, t)).toBe(5);
    const r = drive(g, REG.spell.feeble_mind.battle!(g, p, c, foeOf(g, 'shadowsoul', true), {}) as Gen<{ extra?: number } | void>);
    expect(r).toEqual({ extra: 3 });
  });

  it('小漩涡：一格里的角色弃掉全部法术，妖咒被卷走', () => {
    const g = newGame();
    const [p, a, b] = g.s.players;
    setChar(p, 'cleric', 'o1');
    setChar(a, 'cleric', 'o3');
    setChar(b, 'cleric', 'o3');
    p.spells = [g.inst('mini_vortex')];
    a.spells = [g.inst('reverence')];
    b.spells = [g.inst('stasis')];
    g.s.spaces.o3.cards.push({ ...g.inst('hex'), owner: 1, n: 3 });
    expect(REG.spell.mini_vortex.usable!(g, p)).toBe(true);
    drive(g, REG.spell.mini_vortex.cast!(g, p, p.spells[0]) as Gen<unknown>);
    expect([a.spells.length, b.spells.length]).toEqual([0, 0]);
    expect(g.s.spaces.o3.cards.some((c) => c.id === 'hex')).toBe(false);
  });

  it('厄运术：别人即将掷骰时让骰子直接为 1，不能重掷', () => {
    const g = newGame();
    const [p, q] = g.s.players;
    setChar(p, 'cleric');
    setChar(q, 'cleric', 'o5');
    p.fate = 3;
    q.spells = [g.inst('misfortune')];
    const seen: Decision[] = [];
    const got = drive(g, g.roll(p, 1, '测试', { rate: (x) => (x[0] >= 4 ? 1 : -1) }), [], seen);
    expect(got).toEqual([1]);
    expect(q.spells.length).toBe(0);
    expect(seen.some((d) => d.tag === 'reroll')).toBe(false);
    expect(p.fate).toBe(3);
  });

  it('报复术：落败后无视结果再打一次', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'cleric', 'o1');
    p.spells = [g.inst('retribution')];
    // 第一次 1 对 6 落败，第二次 6 对 1 获胜
    dice(g, [1, 6, 6, 1]);
    const r = drive(g, fightCreature(g, p, foeOf(g, 'pit_fiend'), {}), [when('报复术', 'yes'), when('和', 'roll')]);
    expect(r).toBe('win');
    expect(p.spells.length).toBe(0);
    expect(p.lives).toBe(4);
  });

  it('报复术：角色之间的战斗也能再打一次', () => {
    const g = newGame();
    const [a, b] = g.s.players;
    g.s.active = 0;
    setChar(a, 'cleric', 'o1');
    setChar(b, 'cleric', 'o1');
    a.spells = [g.inst('retribution')];
    // 第一次 1 对 6，第二次 6 对 1
    dice(g, [1, 6, 6, 1]);
    drive(g, characterBattle(g, a, b, false), [when('报复术', 'yes'), when(/和.*战斗/, 'roll'), when('选一项奖励', 'life')]);
    expect([a.lives, b.lives]).toEqual([4, 3]);
    expect(a.spells.length).toBe(0);
  });

  it('魔导师在灵能战斗中落败：胜者可以杀死他 1 名参战的随从', () => {
    const g = newGame();
    const [a, b] = g.s.players;
    g.s.active = 0;
    setChar(a, 'cleric', 'o1');
    setChar(b, 'magus', 'o1');
    b.followers = [g.inst('mendicant')];
    // 牧师智力 4 + 6 对 魔导师智力 4 + 随从 1 + 1（魔导师自己选让随从参战，S5）
    dice(g, [6, 1]);
    const send: Rule = (d) => (d.seat === b.seat && d.options.some((o) => o.v === 'sp:magus:all') ? 'sp:magus:all' : undefined);
    drive(g, characterBattle(g, a, b, true), [when('再杀死', 'yes'), send, when(/和.*灵能战斗/, 'roll'), when('选一项奖励', 'life')]);
    expect(b.followers).toEqual([]);
    expect(b.lives).toBe(3);
  });

  it('魔导师：随从不参战时 +0，胜者也不能杀死他的随从', () => {
    const g = newGame();
    const [a, b] = g.s.players;
    g.s.active = 0;
    setChar(a, 'cleric', 'o1');
    setChar(b, 'magus', 'o1');
    b.followers = [g.inst('mendicant')];
    dice(g, [6, 1]);
    const seen: Decision[] = [];
    drive(g, characterBattle(g, a, b, true), [when(/和.*灵能战斗/, 'roll'), when('选一项奖励', 'life')], seen);
    expect(seen.some((d) => d.seat === b.seat && d.options.some((o) => o.v === 'sp:magus:pick' || o.v === 'sp:magus:all'))).toBe(true);
    expect(seen.some((d) => d.prompt.includes('再杀死'))).toBe(false);
    expect(b.followers).toHaveLength(1);
  });

  it('誓约神谕者：抽牌后可以换掉一张', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'cleric', 'o1');
    p.followers = [g.inst('oathsworn_oracle')];
    g.s.spaces.o1.cards = [];
    g.s.adventure.push('gilded_compass', 'infernal_legion');
    drive(g, drawCards(g, p, 1), [when('誓约神谕者', '弃掉【地狱军团】')]);
    expect(g.s.spaces.o1.cards.map((c) => c.id)).toEqual(['gilded_compass']);
  });

  it('停滞术：截下刚抽到的牌，抽牌者补抽；施法者回合开始放回牌堆顶', () => {
    const g = newGame();
    const [p, q] = g.s.players;
    setChar(p, 'cleric', 'o1');
    setChar(q, 'cleric', 'o5');
    q.spells = [g.inst('stasis')];
    g.s.spaces.o1.cards = [];
    g.s.adventure.push('pit_fiend', 'gilded_compass');
    drive(g, drawCards(g, p, 1), [when('停滞术', '截下【镀金罗盘】')]);
    expect(g.s.spaces.o1.cards.map((c) => c.id)).toEqual(['pit_fiend']);
    expect(g.s.ext.stasis1).toEqual(['gilded_compass']);
    drive(g, spHook().turnStart!(g, q));
    expect(g.s.adventure[g.s.adventure.length - 1]).toBe('gilded_compass');
    expect(g.s.ext.stasis1).toBeUndefined();
  });

  it('真理之剑：攻击骰低于对手时改为 6', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'cleric', 'o1');
    p.objects = [g.inst('sword_of_truth')];
    // 牧师 3 + 剑 1 + 2 对 深渊恶魔 4 + 5：改成 6 后 10 > 9
    dice(g, [2, 5]);
    expect(drive(g, fightCreature(g, p, foeOf(g, 'pit_fiend'), {}), [when('和', 'roll')])).toBe('win');
  });

  it('怒生魔杖：攻击骰低于智力值时再掷 1 骰加上', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'dread_knight', 'o1');
    p.objects = [g.inst('wrathborn_wand')];
    // 恐怖骑士智力 3 + 魔杖 1 + 1（低于智力值 3，再加 5）= 10 对 影魂 4 + 5
    dice(g, [1, 5, 5]);
    expect(drive(g, fightCreature(g, p, foeOf(g, 'shadowsoul', true), {}), [when('和', 'roll')])).toBe('win');
  });
});

describe('高地', () => {
  it('幸运石：放 2 点命运，支付时先用石头上的，用完碎掉', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'valkyrie');
    p.fate = 1;
    drive(g, g.give(p, g.inst('luckstone')));
    expect(p.objects.find((o) => o.id === 'luckstone')?.n).toBe(2);
    expect(g.fateToSpend(p)).toBe(3);
    g.payFate(p);
    g.payFate(p);
    expect(p.objects.some((o) => o.id === 'luckstone')).toBe(false);
    expect(p.fate).toBe(1);
  });

  it('女武神：随从被杀死时可以复活（每名每回合一次）', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'valkyrie');
    const f = g.inst('mendicant');
    p.followers = [f];
    expect(drive(g, g.killFollower(p, f))).toBe(true);
    expect(p.followers).toEqual([f]);
    expect(drive(g, g.killFollower(p, f))).toBe(false);
    expect(p.followers).toEqual([]);
  });

  it('寻宝人：途经有物品的格可以提前停下；落败就离开', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'valkyrie', 'o1');
    p.followers = [g.inst('treasure_hunter')];
    g.s.spaces.o3.cards = [g.inst('gilded_compass')];
    expect(hlHook().moreDests!(g, p, 4).map((d) => d.space)).toEqual(['o3']);
    dice(g, [1, 6]);
    driveEnd(g, fightCreature(g, p, foeOf(g, 'pit_fiend'), {}), [when('和', 'roll')]);
    expect(p.followers.some((f) => kindOf(f.id) === 'treasure_hunter')).toBe(false);
  });

  it('法术剑：灵能战斗获胜并杀死敌人，得 1 个法术', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'cleric', 'o1');
    p.objects = [g.inst('spellsword')];
    dice(g, [6, 1]);
    expect(drive(g, fightCreature(g, p, foeOf(g, 'shadowsoul', true), {}), [when('和', 'roll')])).toBe('win');
    expect(p.spells.length).toBe(1);
  });

  it('鞭风者：不能对它施放法术', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'cleric', 'o1');
    p.spells = [g.inst('feeble_mind'), g.inst('soul_shatter'), g.inst('immobility'), g.inst('bolster')];
    const seen: Decision[] = [];
    dice(g, [6, 1]);
    drive(g, fightCreature(g, p, foeOf(g, 'windlasher', true), {}), [when('和', 'roll')], seen);
    const opts = seen.filter((d) => d.tag === 'fight').flatMap((d) => d.options.map((o) => o.label));
    expect(opts.some((l) => l.includes('心智衰弱') || l.includes('碎魂术') || l.includes('定身'))).toBe(false);
    // 对自己施放的法术不受影响
    expect(opts.some((l) => l.includes('鼓舞'))).toBe(true);
    // 换成普通灵体就可以
    seen.length = 0;
    dice(g, [6, 1]);
    drive(g, fightCreature(g, p, foeOf(g, 'shadowsoul', true), {}), [when('和', 'roll')], seen);
    expect(seen.filter((d) => d.tag === 'fight').flatMap((d) => d.options.map((o) => o.label)).some((l) => l.includes('心智衰弱'))).toBe(true);
  });

  it('友善巨人：在角色战中赢了也要抛弃在格上；打平被杀死、回合结束', () => {
    const g = newGame();
    const [a, b] = g.s.players;
    g.s.active = 0;
    setChar(a, 'valkyrie', 'o1');
    setChar(b, 'cleric', 'o1');
    const giant = g.inst('friendly_giant');
    a.followers = [giant];
    // 巨人 6 + 6 对 牧师 3 + 1
    dice(g, [6, 1]);
    driveEnd(g, characterBattle(g, a, b, false), [when('和', 'hl:giant'), when(/和.*战斗/, 'roll')]);
    expect(b.lives).toBe(3);
    expect(a.followers).toEqual([]);
    expect(g.s.spaces.o1.cards).toContain(giant);
    // 打平：巨人被杀死（女武神可以复活），回合结束
    g.s.spaces.o1.cards = [];
    a.followers = [giant];
    dice(g, [1, 4]);
    const ended = driveEnd(g, characterBattle(g, a, b, false), [when('和', 'hl:giant'), when(/和.*战斗/, 'roll'), when('女武神', 'no')]);
    expect(ended).toBe(true);
    expect(a.followers).toEqual([]);
    expect(g.s.spaces.o1.cards).not.toContain(giant);
  });
});

describe('AI 自对弈（圣池 + 高地）', () => {
  it('能正常结束，回放一致', () => {
    for (const seed of [101, 202, 303]) {
      const g = newGame(seed, 4);
      let r = seed;
      g.aiRandom = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
      for (let i = 0; i < 100000 && !g.over; i++) {
        const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
        expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
      }
      expect(g.over).toBe(true);
      const re = Game.replay(g.setup, g.history);
      expect(JSON.stringify(re.s)).toBe(JSON.stringify(g.s));
    }
  }, 120000);
});
