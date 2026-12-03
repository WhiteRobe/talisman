import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION, castSpell, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision, type Player } from '../src/engine/types';
import { REG } from '../src/engine/registry';
import { CARDS, CHARACTER } from '../src/data';
import { darkFate, fateValue, lightFate, spendDark, spendLight } from '../src/engine/stats';
import { drawCards, pray } from '../src/engine/encounter';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));
const newGame = (seed = 5, packs = ['base', 'woodland']) => new Game({ seed, options: { ...DEFAULT_OPTIONS, packs }, seats: seats(3), v: ENGINE_VERSION });

/** 让 AI 一直走到某个条件成立（或结束） */
function runUntil(g: Game, stop: () => boolean, max = 60000) {
  for (let i = 0; i < max && !g.over && !stop(); i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
  }
}

/** 单独驱动一段效果；pick 返回 undefined 时交给 AI */
function drive<T>(g: Game, gen: Gen<T>, pick: (d: Decision) => string | undefined = () => undefined): T {
  let r = gen.next(undefined as never);
  for (let i = 0; !r.done; i++) {
    if (i > 500) throw new Error('决策太多');
    r = gen.next(r.value.map((d) => pick(d) ?? aiChoose(g, d)));
  }
  return r.value;
}

/** 开局后把三名角色整理成已知状态：都在外域、没有天命、2 点光明命运 */
function ready(seed = 5) {
  const g = newGame(seed);
  runUntil(g, () => g.s.phase === 'play');
  for (const p of g.s.players) {
    p.space = 'o1';
    p.fate = 2;
    p.dark = 0;
    p.destinies = [];
    p.path = undefined;
    p.spells = [];
    p.followers = [];
    p.objects = [];
    p.lives = 4;
    p.toad = 0;
  }
  const [a, b, c] = g.s.players;
  return { g, a, b, c };
}
/** 林地的钩子 */
const W = () => REG.hooks.find((h) => h.counter && h.drawDeck)!;
const give = (g: Game, p: Player, id: string) => {
  const c = g.inst(id);
  if (CARDS.find((x) => x.id === id)!.type === 'follower') p.followers.push(c);
  else if (CARDS.find((x) => x.id === id)!.type === 'spell') p.spells.push(c);
  else p.objects.push(c);
  return c;
};
/** 掷骰固定点数 */
const fixDice = (g: Game, ...seq: number[]) => {
  g.d6 = () => seq.shift() ?? 4;
};

describe('林地：天命的被动触发', () => {
  it('天选者：别人获得命运时恢复 1 点光明命运，光明 / 黑暗命运可以互相当作对方花', () => {
    const { g, a, b } = ready();
    a.destinies = ['the_fated'];
    a.fate = 1;
    a.dark = 1;
    expect(spendLight(a)).toBe(1);
    expect(spendDark(a)).toBe(1);
    g.gainFate(b, 1);
    expect(a.fate).toBe(2);
    expect(lightFate(a)).toBe(1);
    // 自己获得不触发
    const before = a.fate;
    g.gainFate(a, 1, 'dark');
    expect(a.fate).toBe(before + 1);
  });

  it('富有者：有人经 gainGold 获得金币就获得 1 点光明命运（可以超过命运值）；光明命运可以换成金币', () => {
    const { g, a, b } = ready();
    a.destinies = ['the_wealthy'];
    a.fate = fateValue(a);
    g.gainGold(b, 2);
    expect(a.fate).toBe(fateValue(a) + 1);
    const gold = a.gold;
    const fate = a.fate;
    const r = drive(g, W().turnAction!(g, a, 'wl:wealthy'));
    expect(r).toBe(true);
    expect(a.gold).toBe(gold + 1);
    // 换金币不算“获得金币”，不会再得命运
    expect(a.fate).toBe(fate - 1);
  });

  it('不朽者：别人恢复生命时恢复 1 点黑暗命运；厄运者在回合结束时可以让他少得 1 条', () => {
    const { g, a, b, c } = ready();
    a.destinies = ['the_immortal'];
    a.fate = 1;
    c.destinies = ['the_doomed'];
    c.fate = 2;
    c.dark = 2;
    b.lives = 2;
    g.heal(b, 2);
    expect(b.lives).toBe(4);
    expect(darkFate(a)).toBe(1);
    drive(g, W().turnEnd!(g, b), (d) => (d.seat === c.seat && d.prompt.includes('厄运者') ? 'yes' : undefined));
    expect(b.lives).toBe(3);
    expect(darkFate(c)).toBe(1);
  });

  it('蒙福者：有人祈祷时恢复 1 点光明命运', () => {
    const { g, a, b } = ready();
    a.destinies = ['the_blessed'];
    a.fate = 0;
    a.space = 'o6';
    b.fate = 0;
    fixDice(g, 1);
    drive(g, pray(g, b, 'chapel'));
    expect(lightFate(a)).toBe(1);
  });

  it('勇者：攻击骰掷出 6 时恢复；厄运者：别人战败时恢复', () => {
    const { g, a, b, c } = ready();
    a.destinies = ['the_champion'];
    a.fate = 0;
    c.destinies = ['the_doomed'];
    c.fate = 0;
    drive(g, W().fightOver!(g, b, 'lose', false, [6]));
    expect(lightFate(a)).toBe(1);
    expect(darkFate(c)).toBe(1);
    // 自己战败不触发厄运者
    drive(g, W().fightOver!(g, c, 'lose', false, [2]));
    expect(darkFate(c)).toBe(1);
  });

  it('开悟者：有角色成功施法；虚无者：另一名角色成功施法', () => {
    const { g, a, b, c } = ready();
    a.destinies = ['the_enlightened'];
    a.fate = 0;
    c.destinies = ['the_void'];
    c.fate = 0;
    const sp = give(g, b, 'healing');
    b.castMax = 1;
    expect(drive(g, castSpell(g, b, sp))).toBe(true);
    expect(lightFate(a)).toBe(1);
    expect(darkFate(c)).toBe(1);
  });

  it('高贵者 / 智者：抽到随从 / 事件时恢复光明命运', () => {
    const { g, a, b } = ready();
    a.destinies = ['the_noble', 'the_wise'];
    a.fate = 0;
    g.s.adventure.push('pixie', 'faerie_feast');
    const st = g.s.spaces[b.space];
    st.cards = [];
    drive(g, drawCards(g, b, 2));
    expect(st.cards.map((c) => c.id)).toEqual(['faerie_feast', 'pixie']);
    expect(lightFate(a)).toBe(2);
  });

  it('离间者：获得随从时恢复 1 点黑暗命运', () => {
    const { g, a } = ready();
    a.destinies = ['the_divisive'];
    a.fate = 0;
    drive(g, g.give(a, g.inst('pixie')));
    expect(darkFate(a)).toBe(1);
  });

  it('流浪者：有人移动掷出 1 时恢复黑暗命运；可以花黑暗命运替别人选定移动点数', () => {
    const { g, a, b } = ready();
    a.destinies = ['the_vagabond'];
    a.fate = 1;
    a.dark = 0;
    expect(drive(g, W().moveRoll!(g, b, 1, true), () => 'no')).toBe(1);
    expect(darkFate(a)).toBe(1);
    const steps = drive(g, W().moveRoll!(g, b, 5, true), (d) => (d.seat === a.seat && d.prompt.includes('流浪者') ? '2' : undefined));
    expect(steps).toBe(2);
    expect(a.fate).toBe(1);
    expect(darkFate(a)).toBe(0);
  });
});

describe('林地：花命运的反应', () => {
  it('受诅者：花 1 点黑暗命运取消别人的光明命运重掷', () => {
    const { g, a, b } = ready();
    b.destinies = ['the_cursed'];
    b.fate = 2;
    b.dark = 2;
    fixDice(g, 2, 6);
    const dice = drive(g, g.roll(a, 1, '测试', { rate: (x) => x[0] / 6 }), (d) => (d.tag === 'reroll' ? '0' : d.seat === b.seat ? 'yes' : undefined));
    expect(dice).toEqual([2]);
    expect(a.fate).toBe(1);
    expect(darkFate(b)).toBe(1);
  });

  it('受诅者：别人花黑暗命运迫使角色重掷时恢复', () => {
    const { g, a, b, c } = ready();
    c.destinies = ['the_cursed'];
    c.fate = 0;
    expect(drive(g, W().fateReroll!(g, a, 'dark', b))).toBe(false);
    expect(darkFate(c)).toBe(1);
  });

  it('小精灵伙伴（光明之缚）：自己花光明命运重掷，最终结果 +1', () => {
    const { g, a } = ready();
    give(g, a, 'piskie_companion');
    fixDice(g, 1, 3);
    const dice = drive(g, g.roll(a, 1, '测试', { rate: (x) => x[0] / 6 }), (d) => (d.tag === 'reroll' ? '0' : undefined));
    expect(dice).toEqual([4]);
  });

  it('断线术（黑暗之缚）：取消别人的重掷，并让他失去全部命运', () => {
    const { g, a, b } = ready();
    a.fate = 3;
    b.fate = 2;
    b.dark = 2;
    give(g, b, 'cut_the_thread');
    fixDice(g, 2, 6);
    const dice = drive(g, g.roll(a, 1, '测试', { rate: (x) => x[0] / 6 }), (d) => (d.tag === 'reroll' ? '0' : d.seat === b.seat ? 'yes' : undefined));
    expect(dice).toEqual([2]);
    expect(a.fate).toBe(0);
    expect(b.spells).toHaveLength(0);
  });

  it('断线术（光明之缚）：取消效果，施法者恢复全部命运', () => {
    const { g, a, b } = ready();
    b.fate = 1;
    give(g, b, 'cut_the_thread');
    a.destinies = ['the_enlightened'];
    a.fate = 2;
    const spells = a.spells.length;
    drive(g, W().turnAction!(g, a, 'wl:enlightened'), (d) => (d.seat === b.seat ? 'yes' : undefined));
    expect(a.spells.length).toBe(spells);
    // 花掉 1 点，又因 b 成功施法（开悟者）恢复 1 点
    expect(a.fate).toBe(2);
    expect(b.fate).toBe(fateValue(b));
  });

  it('虚无者：花 1 点黑暗命运使别人的法术无效（谕令术除外）', () => {
    const { g, a, b } = ready();
    b.destinies = ['the_void'];
    b.fate = 1;
    b.dark = 1;
    const sp = give(g, a, 'healing');
    a.castMax = 1;
    expect(drive(g, castSpell(g, a, sp, false, b), (d) => (d.seat === b.seat ? 'yes' : undefined))).toBe(false);
    expect(b.fate).toBe(0);
    b.fate = 1;
    b.dark = 1;
    expect(drive(g, W().counter!(g, a, '谕令术'), () => 'yes')).toBe(false);
  });

  it('玛布的护身符：花光明命运重掷与自己交战的敌人的攻击骰', () => {
    const { g, a, b } = ready();
    give(g, a, 'mabs_charm');
    fixDice(g, 1);
    const r = drive(g, W().foeRoll!(g, a, { name: '狼', value: 4, psychic: false }, 6, 7, 4), (d) => (d.seat === a.seat ? 'yes' : undefined));
    expect(r).toBe(1);
    expect(a.fate).toBe(1);
    // 别人交战时要花黑暗命运：没有就不问
    expect(drive(g, W().foeRoll!(g, b, { name: '狼', value: 4, psychic: false }, 6, 7, 4))).toBeNull();
  });

  it('蛛后：收回爬蛛让爬蛛格上的掷骰 -1', () => {
    const { g, a, b } = ready();
    a.char = 'spider_queen';
    a.tokens = { spider: 0 };
    g.s.ext.webs = { [b.space]: 'crawler' };
    b.fate = 0;
    fixDice(g, 5);
    // 蛛后明确选 -1（AI 的随机扰动可能盖过 -1 与不用之间的小差距）
    const dice = drive(g, g.roll(b, 1, '测试', { rate: (x) => x[0] / 6 }), (d) => (d.seat === a.seat && d.prompt.startsWith('蛛后') ? '0:-1' : undefined));
    expect(dice).toEqual([4]);
    expect(a.tokens.spider).toBe(1);
    expect((g.s.ext.webs as Record<string, string>)[b.space]).toBeUndefined();
  });
});

describe('林地：高贵者 / 智者的主动能力', () => {
  it('高贵者：别人抛弃的随从，回合结束时可以花光明命运拿走', () => {
    const { g, a, b } = ready();
    a.destinies = ['the_noble'];
    const f = give(g, b, 'pixie');
    g.ditch(b, f);
    drive(g, W().turnEnd!(g, b), (d) => (d.seat === a.seat && d.prompt.includes('高贵者') ? 'yes' : undefined));
    expect(a.followers).toContain(f);
    expect(a.fate).toBe(1);
  });

  it('智者：花 1 点光明命运弃掉抽到的牌再抽等量的牌', () => {
    const { g, a } = ready();
    a.destinies = ['the_wise'];
    const st = g.s.spaces[a.space];
    st.cards = [];
    g.s.adventure.push('pixie', 'wolf');
    drive(g, drawCards(g, a, 1), (d) => (d.prompt.startsWith('智者：要不要花') ? d.options.find((o) => o.label.includes('狼'))!.v : d.prompt.startsWith('智者：再') ? 'done' : undefined));
    expect(st.cards.map((c) => c.id)).toEqual(['pixie']);
    expect(a.fate).toBe(1);
  });
});

describe('林地：变形与斯库尔德', () => {
  it('变形：换成随机未用角色 3 回合，然后恢复原形', () => {
    const { g, a } = ready();
    const orig = a.char!;
    drive(g, REG.event.transformed(g, a, g.inst('transformed'), false));
    expect(a.char).not.toBe(orig);
    expect(g.s.players.some((q) => q.used.includes(a.char!))).toBe(false);
    expect(a.align).toBe(CHARACTER[a.char!].align);
    for (let i = 0; i < 2; i++) drive(g, W().turnEnd!(g, a));
    expect(a.char).not.toBe(orig);
    drive(g, W().turnEnd!(g, a));
    expect(a.char).toBe(orig);
    expect(g.s.ext[`xform${a.seat}`]).toBeUndefined();
  });

  it('斯库尔德：看牌堆顶 10 张、按命运弃牌，剩下的成为私人牌摞，抽冒险牌先从这里抽', () => {
    const { g, a, b } = ready();
    a.fate = 1;
    const top = g.s.adventure.slice(-10);
    drive(g, REG.event.skuld(g, a, g.inst('skuld'), false), (d) => (d.prompt.startsWith('斯库尔德') ? String(top.length - 1) : undefined));
    const pile = g.s.decks[`skuld${a.seat}`];
    expect(pile).toEqual(top.slice(0, 9));
    expect(g.s.advDiscard).toContain(top[9]);
    // 只有 a 改抽私人牌摞
    expect(g.deckFor(a)).toBe(`own:skuld${a.seat}:adventure`);
    expect(g.deckFor(b)).toBe('adventure');
    for (let i = 8; i >= 0; i--) expect(g.drawAdventure(g.deckFor(a))!.id).toBe(top[i]);
    expect(g.s.decks[`skuld${a.seat}`]).toBeUndefined();
    expect(g.deckFor(a)).toBe('adventure');
  });
});

describe('林地：AI 自对弈', () => {
  it('人人带着天命、护身符、小精灵伙伴和断线术，整局能正常推进', () => {
    for (const seed of [31, 32]) {
      const g = newGame(seed);
      let r = seed;
      g.aiRandom = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
      runUntil(g, () => g.s.phase === 'play');
      const all = CARDS.filter((c) => c.deck === 'destiny').map((c) => c.id);
      g.s.players.forEach((p, i) => {
        p.destinies = all.slice(i * 4, i * 4 + 4);
        p.fate = fateValue(p);
        p.dark = i;
        give(g, p, i === 0 ? 'mabs_charm' : i === 1 ? 'piskie_companion' : 'cut_the_thread');
      });
      runUntil(g, () => g.s.turn > 150, 20000);
      expect(g.over || g.s.turn > 150).toBe(true);
    }
  });
});
