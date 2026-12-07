// 高地逐张核对：实现与卡面不一致处的回归测试
import { describe, expect, it } from 'vitest';
import { EndTurn, Game, GameOver, ENGINE_VERSION, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision, type Player } from '../src/engine/types';
import { REG } from '../src/engine/registry';
import { characterBattle } from '../src/engine/combat';
import { resolveCards } from '../src/engine/encounter';
import { CARD } from '../src/data';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

function newGame(seed = 7, n = 3, packs = ['base', 'highland']) {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs }, seats: seats(n), v: ENGINE_VERSION });
  for (let i = 0; i < 2000 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  return g;
}

type Rule = (d: Decision) => string | undefined;
const when = (prompt: string | RegExp, want: string): Rule => (d) => {
  if (typeof prompt === 'string' ? !d.prompt.includes(prompt) : !prompt.test(d.prompt)) return undefined;
  return d.options.find((o) => o.v === want || o.label.includes(want))?.v;
};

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

/** drive，吞掉 EndTurn / GameOver（返回抛出的对象） */
function driveCatch(g: Game, gen: Gen<unknown>, rules: Rule[] = [], seen: Decision[] = []): unknown {
  try {
    drive(g, gen, rules, seen);
    return null;
  } catch (e) {
    if (e instanceof EndTurn || e instanceof GameOver) return e;
    throw e;
  }
}

function dice(g: Game, list: number[]) {
  const q = [...list];
  g.d6 = () => q.shift() ?? 3;
  return q;
}

function setChar(p: Player, id: string, space = 'o1') {
  Object.assign(p, { char: id, out: false, space, objects: [], followers: [], spells: [], trophies: [], str: 0, craft: 0, lives: 4, fate: 0, dark: 0, gold: 0, toad: 0, miss: 0, rewards: [], quest: null, enslaved: false, inner: null, cast: 0, castMax: 3 });
}

const hlHook = () => REG.hooks.find((h) => h.moreDests && h.mayDrawMore)!;

describe('高地核对：事件', () => {
  it('隐秘裂隙：坐骑按“被杀死”结算，女武神可以复活', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'valkyrie', 'h2');
    const mule = g.inst('mule');
    const cart = g.inst('horse_and_cart');
    p.followers = [mule, cart];
    drive(g, REG.event.hidden_chasm(g, p, g.inst('hidden_chasm'), false), [when('骡子', '复活'), when('马车', '让它离去')]);
    expect(p.followers).toEqual([mule]);
  });

  it('滚石：在没有环形路径的区域不会砸回自己这一格', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'warrior', 'i1');
    g.s.active = p.seat;
    dice(g, [4]);
    drive(g, REG.event.tumbling_boulder(g, p, g.inst('tumbling_boulder'), false));
    expect(p.lives).toBe(4);
  });

  it('滚石：在外域逆时针滚 6 格，沿途角色失去 1 条生命', () => {
    const g = newGame();
    const [p, q] = g.s.players;
    setChar(p, 'warrior', 'o10');
    setChar(q, 'warrior', 'o6');
    dice(g, [4]);
    drive(g, REG.event.tumbling_boulder(g, p, g.inst('tumbling_boulder'), false));
    expect(p.lives).toBe(4);
    expect(q.lives).toBe(3);
  });
});

describe('高地核对：移动', () => {
  it('手杖：掷出 6 也能加到 7；流浪汉按掷出的 1 结束回合（先于手杖）', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'warrior', 'o1');
    p.objects = [g.inst('walking_stick')];
    expect(drive(g, hlHook().moveRoll!(g, p, 6, true), [when('手杖', 'yes')])).toBe(7);
    p.followers = [g.inst('vagabond')];
    const seen: Decision[] = [];
    expect(driveCatch(g, hlHook().moveRoll!(g, p, 1, true), [when('手杖', 'yes')], seen)).toBeInstanceOf(EndTurn);
    expect(seen.some((d) => d.prompt.includes('手杖'))).toBe(false);
  });

  it('鹰眼术：掷完移动骰后施放，然后选走几格', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'warrior', 'o1');
    g.s.active = p.seat;
    p.spells = [g.inst('eyes_of_the_hawk')];
    expect(REG.spell.eyes_of_the_hawk.when).toEqual([]);
    expect(drive(g, hlHook().moveRoll!(g, p, 5, true), [when('鹰眼术', 'yes'), when('这次移动走几格', '2')])).toBe(2);
    expect(p.spells).toEqual([]);
  });

  it('旅人：峭壁掷骰可以把点数至多加 2', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'warrior', 'o8');
    p.followers = [g.inst('wayfarer')];
    dice(g, [3]);
    const seen: Decision[] = [];
    expect(drive(g, g.roll(p, 1, '峭壁', { rate: (x) => (x[0] >= 4 ? 1 : -1) }), [when('旅人', '2')], seen)).toEqual([5]);
    expect(seen.find((d) => d.prompt.includes('旅人'))?.options.map((o) => o.v)).toEqual(['0', '1', '2']);
    // 别处的掷骰不问
    dice(g, [3]);
    const seen2: Decision[] = [];
    drive(g, g.roll(p, 1, '森林', {}), [], seen2);
    expect(seen2.some((d) => d.prompt.includes('旅人'))).toBe(false);
  });
});

describe('高地核对：敌人与随从', () => {
  it('寒颤仙子（高地重印）：在高地里顺箭头逃走 1 格', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'wizard', 'h5');
    const c = g.inst('shiver_nymph_h');
    g.s.spaces.h5.cards = [c];
    expect(drive(g, REG.enemy.shiver_nymph_h.before!(g, p, c, { name: 'x', value: 2, psychic: true, cards: [c] }) as Gen<unknown>)).toBe('skip');
    expect(g.s.spaces.h5.cards).toEqual([]);
    expect(g.s.spaces.h6.cards).toContain(c);
    expect(CARD.shiver_nymph_h.text).not.toContain('翻开时');
  });

  it('喜鹊：没有抽牌也先拿格上的物品，再打敌人', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'warrior', 'o1');
    g.s.active = p.seat;
    p.followers = [g.inst('magpie')];
    const sword = g.inst('sword');
    const ogre = g.inst('ogre');
    g.s.spaces.o1.cards = [ogre, sword];
    let hadSword = false;
    const seen: Decision[] = [];
    driveCatch(g, resolveCards(g, p, { blocked: false }), [(d) => {
      if (d.prompt.includes('喜鹊')) return 'yes';
      if (!hadSword && p.objects.includes(sword) && g.s.spaces.o1.cards.includes(ogre)) hadSword = true;
      return undefined;
    }], seen);
    expect(seen.some((d) => d.prompt.includes('喜鹊'))).toBe(true);
    expect(hadSword).toBe(true);
  });
});

describe('高地核对：地点', () => {
  it('战锣：可以召来内域的角色', () => {
    const g = newGame();
    const [p, q] = g.s.players;
    setChar(p, 'warrior', 'h3');
    setChar(q, 'priest', 'i1');
    g.s.active = p.seat;
    p.str = 5;
    const c = g.inst('gong_of_war');
    g.s.spaces.h3.cards = [c];
    const seen: Decision[] = [];
    driveCatch(g, REG.place.gong_of_war(g, p, c), [when('战锣', q.name)], seen);
    expect(seen.find((d) => d.prompt.includes('战锣'))?.options.some((o) => o.v === String(q.seat))).toBe(true);
    expect(q.space).toBe('h3');
  });

  it('三池：生命已满也可以喝下获得 1 条生命', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'warrior', 'h3');
    const c = g.inst('well_of_life');
    g.s.spaces.h3.cards = [c];
    drive(g, REG.place.well_of_life(g, p, c), [when('生命之井', 'life')]);
    expect(p.lives).toBe(5);
  });
});

describe('高地核对：法术与角色', () => {
  it('幻身术：赢下的那场之后就失效，不会留到同回合下一场', () => {
    const g = newGame();
    const p = g.s.players[0];
    setChar(p, 'warrior', 'o1');
    g.s.ext[`simulacrum${p.seat}`] = g.s.turn;
    const h = REG.hooks.find((x) => x.fightResult && x.moreDests)!;
    expect(drive(g, h.fightResult!(g, p, 'win', false, undefined))).toBe('win');
    expect(drive(g, h.fightResult!(g, p, 'lose', false, undefined))).toBe('lose');
  });

  it('碎魂术：只在灵能战斗前出现，对角色也一样', () => {
    const g = newGame();
    const [a, b] = g.s.players;
    setChar(a, 'wizard', 'o1');
    setChar(b, 'warrior', 'o1');
    g.s.active = a.seat;
    const spell = () => [g.inst('soul_shatter')];
    a.spells = spell();
    dice(g, [6, 1, 6, 1, 6, 1]);
    const seen: Decision[] = [];
    driveCatch(g, characterBattle(g, a, b, false), [when('奖励', 'gold')], seen);
    expect(seen.some((d) => d.options.some((o) => o.label.includes('碎魂术')))).toBe(false);
    a.spells = spell();
    b.lives = 4;
    const seen2: Decision[] = [];
    driveCatch(g, characterBattle(g, a, b, true), [when('奖励', 'gold')], seen2);
    expect(seen2.some((d) => d.options.some((o) => o.label.includes('碎魂术')))).toBe(true);
  });

  it('无赖：击败角色选金币时可以拿走全部金币', () => {
    const g = newGame();
    const [a, b] = g.s.players;
    setChar(a, 'rogue', 'o1');
    setChar(b, 'warrior', 'o1');
    g.s.active = a.seat;
    a.str = 10;
    b.gold = 5;
    dice(g, [6, 1]);
    driveCatch(g, characterBattle(g, a, b, false), [when('奖励', 'allgold')]);
    expect(b.gold).toBe(0);
    expect(a.gold).toBe(5);
  });

  it('大混战：发起攻击的角色可以选灵能战斗', () => {
    const g = newGame(7, 3, ['base', 'highland']);
    const [a, b, c] = g.s.players;
    setChar(a, 'wizard', 'crown');
    setChar(b, 'warrior', 'o1');
    setChar(c, 'warrior', 'o2');
    b.objects = [g.inst('talisman')];
    a.craft = 10;
    b.lives = 1;
    g.s.active = a.seat;
    dice(g, [6, 1]);
    const seen: Decision[] = [];
    const r = driveCatch(g, REG.ending.end_battle_royale.crownArrive!(g, a), [when('大混战：和', 'yes')], seen);
    expect(seen.some((d) => d.prompt.includes('大混战：和'))).toBe(true);
    expect(c.out).toBe(true);
    expect(r).toBeInstanceOf(GameOver);
    expect((r as GameOver).winner).toBe(a.seat);
  });
});

describe('高地核对：符文门重印牌', () => {
  const hl = () => REG.hooks.find((h) => h.turnMenu && h.turnAction && h.turnEnd && String(h.turnAction).includes('hl:'))!;
  const canRune = (g: Game, p: Player) => hl().turnMenu!(g, p).some((o) => o.v === 'hl:rune');

  it('高地 / 林地的符文门：下一回合可以传送到另一张符文门或符文格，用过的符文门弃掉', () => {
    const g = newGame(7, 3, ['base', 'highland', 'woodland']);
    const p = g.s.players[0];
    p.space = 'o1';
    g.s.active = p.seat;
    const gate = g.inst('rune_gate_h');
    g.s.spaces.o1.cards.push(gate);
    const other = g.inst('rune_gate_w');
    g.s.spaces.o5.cards.push(other);
    drive(g, REG.place.rune_gate_h(g, p, gate));
    // 当回合还不能用
    expect(canRune(g, p)).toBe(false);
    g.s.turn++;
    expect(canRune(g, p)).toBe(true);
    expect(drive(g, hl().turnAction!(g, p, 'hl:rune'), [when('传送到哪一格', 'o5')])).toBe('land');
    expect(p.space).toBe('o5');
    expect(g.s.spaces.o1.cards).not.toContain(gate);
    expect(g.s.spaces.o5.cards).toContain(other);
  });

  it('符文门只管下一回合：那一回合没用就作废；林地版和高地冒险牌堆版共用这份效果', () => {
    const g = newGame(7, 3, ['base', 'highland', 'woodland']);
    const p = g.s.players[0];
    p.space = 'o1';
    g.s.active = p.seat;
    for (const id of ['rune_gate_w', 'rune_gate_h_adv']) expect(REG.place[id]).toBeDefined();
    const gate = g.inst('rune_gate_w');
    g.s.spaces.o1.cards.push(gate);
    drive(g, REG.place.rune_gate_w(g, p, gate));
    drive(g, hl().turnEnd!(g, p));
    g.s.turn++;
    expect(canRune(g, p)).toBe(true);
    drive(g, hl().turnEnd!(g, p));
    expect(canRune(g, p)).toBe(false);
  });
});
