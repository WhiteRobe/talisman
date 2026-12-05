// 血月逐张核对：卡面文字与实现不一致处的补测
import { describe, expect, it } from 'vitest';
import { EndTurn, ENGINE_VERSION, Game, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision } from '../src/engine/types';
import { REG, type Hooks } from '../src/engine/registry';
import { fightGroup } from '../src/engine/encounter';
import { craft, strength } from '../src/engine/stats';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

function newGame(ending = 'command', seed = 5) {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', 'blood_moon'], ending }, seats: seats(3), v: ENGINE_VERSION });
  for (let i = 0; i < 60000 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
  }
  for (const p of g.s.players) Object.assign(p, { char: 'elf', align: 'good', space: 'o1', str: 0, craft: 0, lives: 4, fate: 0, gold: 0, objects: [], followers: [], spells: [], trophies: [], cast: 0, castMax: 0, ditched: [] });
  g.s.ext.night = false;
  return g;
}

function drive<T>(g: Game, gen: Gen<T>, pick: (d: Decision) => string | undefined = () => undefined): T {
  let r = gen.next(undefined as never);
  for (let i = 0; i < 500 && !r.done; i++) r = gen.next(r.value.map((d) => pick(d) ?? aiChoose(g, d)));
  if (!r.done) throw new Error('决策太多，可能卡住了');
  return r.value;
}
function driveTurn(g: Game, gen: Gen, pick?: (d: Decision) => string | undefined) {
  try {
    drive(g, gen, pick);
  } catch (e) {
    if (!(e instanceof EndTurn)) throw e;
  }
}
const optWith = (d: Decision, text: string) => d.options.find((o) => o.label.includes(text))?.v;
const bm = REG.hooks.find((h) => h.fixCreatureRoll) as Required<Hooks>;
const put = (g: Game, space: string, id: string) => {
  const c = g.inst(id);
  g.s.spaces[space].cards.push(c);
  return c;
};
const dice = (g: Game, list: number[]) => {
  const q = [...list];
  g.d6 = () => q.shift() ?? 3;
};

describe('血月核对：敌人', () => {
  it('夜行猎手：成为随从后，白昼来临时弃掉', () => {
    const g = newGame();
    const p = g.s.players[0];
    g.s.ext.night = true;
    p.followers.push(g.inst('night_stalker'));
    drive(g, REG.spell.solstice_ritual.cast!(g, p, g.inst('solstice_ritual')));
    expect(g.s.ext.night).toBe(false);
    expect(p.followers).toHaveLength(0);
    expect(g.s.advDiscard).toContain('night_stalker');
  });

  it('夜行猎手：战斗中已被弃掉（午夜狼嚎的狼人表 6）就不会再缠上你，牌不会复制', () => {
    const g = newGame();
    const p = g.s.players[0];
    g.s.ext.night = true;
    const c = g.inst('night_stalker');
    expect(drive(g, REG.enemy.night_stalker.replaceLoss!(g, p, c))).toBe(false);
    expect(p.followers).toHaveLength(0);
    g.s.spaces[p.space].cards.push(c);
    expect(drive(g, REG.enemy.night_stalker.replaceLoss!(g, p, c))).toBe(true);
    expect(p.followers).toContain(c);
  });

  it('无头骑士：落败后在下一回合移动结束时才追到你的格子', () => {
    const g = newGame();
    const p = g.s.players[0];
    g.s.active = p.seat;
    const c = put(g, 'o5', 'headless_horseman');
    drive(g, REG.enemy.headless_horseman.onDefeat!(g, p, c));
    drive(g, bm.turnEnd(g, p));
    drive(g, bm.afterMove(g, p));
    expect(g.s.spaces.o5.cards).toContain(c);
    g.s.turn++;
    drive(g, bm.afterMove(g, p));
    expect(g.s.spaces.o1.cards).toContain(c);
    expect(g.s.spaces.o5.cards).not.toContain(c);
  });
});

describe('血月核对：法术', () => {
  it('吸取生命：弃掉敌人（不留作战利品、不算杀死），按它的数值治疗', () => {
    const g = newGame();
    const p = g.s.players[0];
    g.s.active = p.seat;
    p.lives = 1;
    p.craft = 4;
    p.castMax = 1;
    p.spells.push(g.inst('drain_life'));
    (g.s.ext.lunar as string[] | undefined ?? (g.s.ext.lunar = [])).push('vampiric_thirst');
    const c = put(g, p.space, 'swamp_creature');
    drive(g, fightGroup(g, p, [c], false, { blocked: false }), (d) => optWith(d, '吸取生命'));
    expect(p.trophies).toHaveLength(0);
    expect(g.s.advDiscard).toContain('swamp_creature');
    // 精灵生命值 4：治疗 3 条；嗜血渴望（杀死敌人 +1 命）不触发
    expect(p.lives).toBe(4);
    expect(g.s.ext.drained).toBeUndefined();
  });

  it('祝祷术：自己回合开始时可以对自己施放（白天共 4 条）；别人回合开始时任何结局下都能对他施放，只在持光者下划算', () => {
    const g = newGame();
    const [p] = g.s.players;
    const sp = REG.spell.benediction;
    expect(sp.when).toContain('start');
    expect(sp.when).toContain('other');
    expect(sp.rateOn!(g, p, g.s.players[1])).toBeLessThan(0);
    drive(g, sp.cast!(g, p, g.inst('benediction')));
    expect(p.lives).toBe(8);
    g.s.ext.night = true;
    drive(g, sp.cast!(g, p, g.inst('benediction')));
    expect(p.lives).toBe(10);
    const lb = newGame('end_lightbearers');
    expect(REG.spell.benediction.rateOn!(lb, lb.s.players[1], lb.s.players[0])).toBeGreaterThan(0);
  });
});

describe('血月核对：陌生人', () => {
  it('疯狂炼金术士（6）：可以只换一部分力量', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.str = 3;
    const c = put(g, p.space, 'deranged_alchemist');
    dice(g, [6]);
    drive(g, REG.stranger.deranged_alchemist(g, p, c), (d) => (d.prompt.includes('要不要转换') ? 'toCraft' : d.prompt.includes('换几点') ? '2' : undefined));
    expect(p.str).toBe(1);
    expect(p.craft).toBe(2);
    expect(g.s.spaces[p.space].cards).not.toContain(c);
  });

  it('石冢守墓人：每张战利品换 1 点力量或技巧，由你选', () => {
    const g = newGame();
    const p = g.s.players[0];
    const t = g.inst('swamp_creature');
    p.trophies.push(t);
    const c = put(g, p.space, 'cairn_caretaker');
    drive(g, REG.stranger.cairn_caretaker(g, p, c), (d) => (d.prompt.includes('弃掉哪张') ? String(t.uid) : d.prompt.includes('力量还是') ? 'craft' : undefined));
    expect(p.craft).toBe(1);
    expect(p.str).toBe(0);
    expect(p.trophies).toHaveLength(0);
  });
});

describe('血月核对：物品与随从', () => {
  it('亡者之书：灵能战斗中杀死的敌人可以放在书上，之后弃掉它们为灵能战斗加技巧', () => {
    const g = newGame();
    const p = g.s.players[0];
    g.s.active = p.seat;
    p.craft = 30;
    const book = g.inst('book_of_the_dead');
    p.objects.push(book);
    const c = put(g, p.space, 'duskwood_wraith');
    drive(g, fightGroup(g, p, [c], true, { blocked: false }), (d) => (d.prompt.includes('亡者之书') ? 'yes' : undefined));
    expect(book.on).toContain(c);
    expect(p.trophies).not.toContain(c);
    const opt = bm.fightMenu(g, p, true, { name: '测试怪', value: 3, psychic: true }, []).find((o) => o.v === 'bm:book');
    expect(opt?.label).toContain('+2');
  });

  it('狼毒草：狼化者可以弃掉它来弃掉狼化牌', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.objects.push(g.inst('wolfsbane'));
    expect(bm.turnMenu(g, p).some((o) => o.v === 'bm:cure')).toBe(false);
    g.s.ext[`lycan${p.seat}`] = true;
    expect(bm.turnMenu(g, p).some((o) => o.v === 'bm:cure')).toBe(true);
    drive(g, bm.turnAction(g, p, 'bm:cure'));
    expect(g.s.ext[`lycan${p.seat}`]).toBeUndefined();
    expect(p.objects).toHaveLength(0);
  });

  it('夜幕斗篷：夜里被角色攻击时可以回避', () => {
    const g = newGame();
    const [a, b] = g.s.players;
    b.objects.push(g.inst('nightshroud'));
    expect(bm.evadeMenu(g, b, a)).toHaveLength(0);
    g.s.ext.night = true;
    expect(bm.evadeMenu(g, b, a).map((o) => o.v)).toEqual(['bm:shroud']);
    expect(drive(g, bm.evadeAction(g, b, a, 'bm:shroud'))).toBe(true);
  });

  it('汲能权杖：击败角色时由你选拿力量还是技巧', () => {
    const g = newGame();
    const [a, b] = g.s.players;
    a.objects.push(g.inst('syphoning_sceptre'));
    b.str = 1;
    b.craft = 1;
    const ok = drive(g, bm.beforeReward(g, a, b, false), (d) => (d.prompt.includes('要不要拿走') ? 'yes' : d.prompt.includes('哪一项') ? 'craft' : undefined));
    expect(ok).toBe(true);
    expect(b.craft).toBe(0);
    expect(b.str).toBe(1);
    expect(a.craft).toBe(1);
  });

  it('黑猫：不能获得或恢复命运；在自己回合掷出 1 时可以甩掉', () => {
    const g = newGame();
    const p = g.s.players[0];
    g.s.active = p.seat;
    p.followers.push(g.inst('black_cat'));
    g.gainFate(p, 2);
    g.replenishFate(p);
    expect(p.fate).toBe(0);
    dice(g, [1]);
    drive(g, g.roll(p, 1, '测试', {}), (d) => (d.prompt.includes('黑猫') ? 'yes' : undefined));
    expect(p.followers).toHaveLength(0);
    g.gainFate(p, 1);
    expect(p.fate).toBe(1);
  });

  it('屠狼者：白天力量 +2、夜晚技巧 +2（常驻属性，不只在战斗中）', () => {
    const g = newGame();
    const p = g.s.players[0];
    const s0 = strength(g.s, p);
    const c0 = craft(g.s, p);
    p.followers.push(g.inst('wolf_slayer'));
    expect(strength(g.s, p)).toBe(s0 + 2);
    expect(craft(g.s, p)).toBe(c0);
    g.s.ext.night = true;
    expect(strength(g.s, p)).toBe(s0);
    expect(craft(g.s, p)).toBe(c0 + 2);
    expect(bm.fightBonus(g, p, true, { name: '测试怪', value: 3, psychic: true })).toBe(0);
  });

  it('晨歌：移动后可以弃掉所在格任意冒险牌（不只敌人）', () => {
    const g = newGame();
    const p = g.s.players[0];
    (g.s.ext.lunar ??= []) as string[];
    (g.s.ext.lunar as string[]).push('morning_song');
    const c = put(g, p.space, 'prayer_book');
    drive(g, bm.spaceVisit(g, p, 'fields'), (d) => (d.prompt.includes('晨歌') ? 'yes' : undefined));
    expect(g.s.spaces[p.space].cards).not.toContain(c);
  });
});

describe('血月核对：角色与结局', () => {
  it('吸血鬼猎人：拜访墓地时可以改为抽 1 张冒险牌', () => {
    const g = newGame();
    const p = g.s.players[0];
    g.s.active = p.seat;
    p.char = 'vampire_hunter';
    p.space = 'o2';
    g.s.adventure.push('prayer_book');
    let done = false;
    driveTurn(g, (function* () {
      done = yield* bm.spaceOverride(g, p);
    })(), (d) => (d.prompt.includes('吸血鬼猎人') ? 'yes' : undefined));
    expect(done).toBe(true);
    expect(g.s.log.some((e) => e.t.includes('抽到【祈祷书】'))).toBe(true);
  });

  it('血月狼人结局：狼化者登上王冠时不战斗，从下回合开始攻击别人', () => {
    const g = newGame('end_blood_moon_werewolf');
    const [p, q] = g.s.players;
    g.s.ext[`lycan${p.seat}`] = true;
    p.space = 'crown';
    let asked = 0;
    drive(g, REG.ending.end_blood_moon_werewolf.crownArrive!(g, p), () => (asked++, undefined));
    expect(asked).toBe(0);
    expect(q.lives).toBe(4);
  });
});

describe('血月核对：自对弈查出的问题', () => {
  it('灾火之龙的吐息不烧正和它一起战斗的敌人（否则同一张牌会既进弃牌堆又成为战利品）', () => {
    const g = newGame();
    const p = g.s.players[0];
    const dragon = put(g, 'o1', 'balefire_dragon');
    const wolf = put(g, 'o1', 'wolf');
    const far = put(g, 'o5', 'wolf');
    dice(g, [6]);
    drive(g, REG.enemy.balefire_dragon.before!(g, p, dragon, { name: '灾火之龙', value: 7, psychic: false }));
    expect(g.s.spaces.o1.cards).toContain(wolf);
    expect(g.s.spaces.o5.cards).not.toContain(far);
    expect(g.s.advDiscard).toContain('wolf');
  });
});
