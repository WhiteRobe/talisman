// 基础版逐张核对时修正的卡牌效果
import { describe, expect, it } from 'vitest';
import { EndTurn, Game, ENGINE_VERSION, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision, type Player } from '../src/engine/types';
import { drawCards, pray, spaceEffect } from '../src/engine/encounter';
import { characterBattle } from '../src/engine/combat';
import { resolveEvent, resolvePlace } from '../src/engine/effects';
import { turn } from '../src/engine/turn';
import { kindOf } from '../src/engine/stats';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

function newGame(): Game {
  const g = new Game({ seed: 3, options: { ...DEFAULT_OPTIONS }, seats: seats(2), v: ENGINE_VERSION });
  for (let i = 0; i < 200 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  for (const p of g.s.players) Object.assign(p, { char: 'elf', align: 'neutral', space: 'o1', str: 0, craft: 0, lives: 4, fate: 0, gold: 0, objects: [], followers: [], spells: [], trophies: [], toad: 0, miss: 0, ditched: [], cast: 0, castMax: 0, quest: null, next: null });
  return g;
}

/** 驱动生成器：pick 回答决策（缺省交给 AI），记下所有问过的决策；吞掉回合结束 */
function drive<T>(g: Game, gen: Gen<T>, pick: (d: Decision) => string | undefined = () => undefined): { value?: T; asked: Decision[] } {
  const asked: Decision[] = [];
  try {
    let r = gen.next(undefined as unknown as string[]);
    while (!r.done) {
      asked.push(...r.value);
      r = gen.next(r.value.map((d) => pick(d) ?? aiChoose(g, d)));
    }
    return { value: r.value, asked };
  } catch (e) {
    if (!(e instanceof EndTurn)) throw e;
    return { asked };
  }
}

const inst = (g: Game, id: string) => g.inst(id);

describe('木筏 / 斧头', () => {
  it('在树林用斧头造的木筏留到下一回合，可以渡河', () => {
    const g = newGame();
    const p = g.cur;
    p.space = 'o3';
    p.objects = [inst(g, 'axe')];
    drive(g, turn(g, p), (d) => (d.tag === 'turnMenu' ? (d.options.some((o) => o.v === 'buildraft') ? 'buildraft' : undefined) : undefined));
    expect(p.objects.some((o) => kindOf(o.id) === 'raft')).toBe(true);
    // 下一回合：菜单里有“乘木筏渡河”，回合结束后木筏放回
    let offered = false;
    drive(g, turn(g, p), (d) => {
      if (d.tag === 'turnMenu' && d.options.some((o) => o.v === 'raft')) {
        offered = true;
        return 'raft';
      }
      return undefined;
    });
    expect(offered).toBe(true);
    expect(p.space.startsWith('m')).toBe(true);
    expect(p.objects.some((o) => kindOf(o.id) === 'raft')).toBe(false);
  });
});

describe('盗贼', () => {
  it('在村庄找治疗师时，也能从整个购买牌堆免费拿 1 张（如骡子）', () => {
    const g = newGame();
    const p = g.cur;
    Object.assign(p, { char: 'thief', space: 'o0', gold: 1, lives: 2 });
    const before = p.followers.length;
    drive(g, spaceEffect(g, p, 'village'), (d) => {
      if (d.prompt.startsWith('村庄')) return 'healer';
      if (d.prompt.startsWith('盗贼')) return 'p_mule';
      return undefined;
    });
    expect(p.followers.length).toBe(before + 1);
    expect(kindOf(p.followers[0].id)).toBe('mule');
  });
  it('在集市可以免费拿集市不卖的盔甲', () => {
    const g = newGame();
    const p = g.cur;
    Object.assign(p, { char: 'thief', gold: 0 });
    const m = inst(g, 'market');
    g.s.spaces[p.space].cards.push(m);
    drive(g, resolvePlace(g, p, m), (d) => (d.prompt.startsWith('盗贼') ? 'p_armour' : d.tag === 'buy' ? 'done' : undefined));
    expect(p.objects.map((o) => kindOf(o.id))).toEqual(['armour']);
  });
});

describe('武僧 / 牧师祈祷 +1', () => {
  it('礼拜堂掷出 5 时询问要不要 +1（法术满了就留着 5 拿生命）', () => {
    const g = newGame();
    const p = g.cur;
    Object.assign(p, { char: 'monk', align: 'good', lives: 3 });
    p.spells = [inst(g, 'healing')];
    g.d6 = () => 5;
    const { asked } = drive(g, pray(g, p, 'chapel'));
    expect(asked.some((d) => d.prompt.includes('要不要 +1'))).toBe(true);
    // 武僧技巧 3、法术已满：AI 保留 5，获得 1 条生命
    expect(p.lives).toBe(4);
  });
  it('掷出 4 时自动 +1', () => {
    const g = newGame();
    const p = g.cur;
    Object.assign(p, { char: 'priest', align: 'good', lives: 3 });
    g.d6 = () => 4;
    const { asked } = drive(g, pray(g, p, 'chapel'));
    expect(asked.some((d) => d.prompt.includes('要不要 +1'))).toBe(false);
    expect(p.lives).toBe(4);
  });
});

describe('知识宝珠', () => {
  it('在诅咒林地不能用（魔法物品无效）', () => {
    const g = newGame();
    const p = g.cur;
    p.space = 'm4';
    p.objects = [inst(g, 'orb_of_knowledge')];
    g.s.spaces.m4.cards = [];
    const { asked } = drive(g, drawCards(g, p, 1));
    expect(asked.some((d) => d.prompt.includes('不想遭遇'))).toBe(false);
    p.space = 'o1';
    g.s.spaces.o1.cards = [];
    expect(drive(g, drawCards(g, p, 1)).asked.some((d) => d.prompt.includes('不想遭遇'))).toBe(true);
  });
});

describe('符文剑', () => {
  it('不能用武器的角色（牧师）即使带着也不回生命；能用的角色击败角色并夺命时回 1 条', () => {
    const g = newGame();
    const [a, b] = g.s.players;
    Object.assign(a, { char: 'warrior', align: 'evil', lives: 3, str: 20 });
    Object.assign(b, { char: 'elf', lives: 4 });
    a.objects = [inst(g, 'runesword')];
    drive(g, characterBattle(g, a, b, false), (d) => (d.tag === 'reward' ? 'life' : d.tag === 'yesno' ? 'no' : undefined));
    expect(b.lives).toBe(3);
    expect(a.lives).toBe(4);
  });
});

describe('守护术', () => {
  it('随从要被杀死时可以施放守护术保住', () => {
    const g = newGame();
    const p = g.cur;
    p.craft = 3;
    p.spells = [inst(g, 'preservation')];
    p.castMax = 1;
    const f = inst(g, 'maiden');
    p.followers = [f];
    const { value } = drive(g, g.killFollower(p, f, '深渊'), (d) => (d.prompt.includes('守护术') ? 'yes' : undefined));
    expect(value).toBe(true);
    expect(p.followers).toContain(f);
    expect(p.spells).toHaveLength(0);
  });
});

describe('德鲁伊随时改阵营', () => {
  it('遇到天使前可以换成善良，获得 1 条生命', () => {
    const g = newGame();
    const p = g.cur;
    Object.assign(p, { char: 'druid', align: 'neutral', lives: 3 });
    const c = inst(g, 'angel');
    g.s.spaces[p.space].cards.push(c);
    drive(g, resolveEvent(g, p, c, false));
    expect(p.align).toBe('good');
    expect(p.lives).toBe(4);
  });
  it('本回合已经换过就不再问；梅菲斯托仍会强制把他变成邪恶', () => {
    const g = newGame();
    const p = g.cur;
    Object.assign(p, { char: 'druid', align: 'neutral' });
    g.setAlign(p, 'good');
    const c = inst(g, 'mephistopheles');
    g.s.spaces[p.space].cards.push(c);
    const { asked } = drive(g, resolveEvent(g, p, c, false));
    expect(asked.some((d) => d.prompt.startsWith('德鲁伊'))).toBe(false);
    expect(p.align).toBe('evil');
  });
  it('非德鲁伊不问', () => {
    const g = newGame();
    const p: Player = g.cur;
    Object.assign(p, { char: 'elf', align: 'neutral', lives: 3 });
    const c = inst(g, 'angel');
    g.s.spaces[p.space].cards.push(c);
    const { asked } = drive(g, resolveEvent(g, p, c, false));
    expect(asked).toHaveLength(0);
    expect(p.lives).toBe(3);
  });
});
