// 战斗胜率（engine/odds.ts）：和引擎真实结算逐颗骰子穷举出来的分布对拍，并检查它是纯函数
import { describe, expect, it } from 'vitest';
import { EndTurn, Game, ENGINE_VERSION, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision, type GameOptions, type Player } from '../src/engine/types';
import { characterBattle, fightCreature, type Foe, type FightCtx } from '../src/engine/combat';
import { fightOdds, foesAt } from '../src/engine/odds';
import { REG } from '../src/engine/registry';
import { CARD } from '../src/data';
import { alive } from '../src/engine/stats';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

function newGame(packs: string[] = ['base'], extra: Partial<GameOptions> = {}): Game {
  const g = new Game({ seed: 3, options: { ...DEFAULT_OPTIONS, packs, ...extra }, seats: seats(2), v: ENGINE_VERSION });
  for (let i = 0; i < 300 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  for (const p of g.s.players) Object.assign(p, { char: 'elf', align: 'neutral', space: 'o1', str: 0, craft: 0, lives: 4, fate: 0, gold: 0, objects: [], followers: [], spells: [], trophies: [], toad: 0, miss: 0, ditched: [], cast: 0, castMax: 0, quest: null, next: null, potion: 0, path: undefined });
  g.s.log = [];
  return g;
}

class More {}

/** 战斗中的询问：开打、不重掷、亚马逊重打；其余取“不”或第一项 */
const defaultPick = (d: Decision): string => {
  if (d.tag === 'fight') return 'roll';
  if (d.prompt.includes('亚马逊')) return 'yes';
  if (d.options.some((o) => o.v === 'no')) return 'no';
  if (d.options.some((o) => o.v === 'keep')) return 'keep';
  return d.options[0].v;
};

function drive<T>(gen: Gen<T>, pick: (d: Decision) => string): T | undefined {
  try {
    let r = gen.next(undefined as unknown as string[]);
    while (!r.done) r = gen.next(r.value.map(pick));
    return r.value;
  } catch (e) {
    if (e instanceof EndTurn) return undefined;
    throw e;
  }
}

/**
 * 穷举引擎的真实结算：每颗 d6 都分 6 支（深度优先，用到哪颗骰就分到哪），按概率累计结局。
 * prefix 是固定下来的开头几颗骰（不分支）。outcome 返回结局的名字
 */
function enumerate(g: Game, run: (g: Game) => Gen<unknown>, outcome: (g: Game, ret: unknown) => string, pick: (d: Decision) => string = defaultPick, prefix: number[] = []): Record<string, number> {
  const snap = structuredClone(g.s);
  const out: Record<string, number> = {};
  const stack: number[][] = [[...prefix]];
  const own = g.d6;
  while (stack.length) {
    const seq = stack.pop()!;
    g.s = structuredClone(snap);
    let i = 0;
    g.d6 = () => {
      if (i < seq.length) return seq[i++];
      throw new More();
    };
    try {
      const ret = drive(run(g), pick);
      const k = outcome(g, ret);
      out[k] = (out[k] ?? 0) + 6 ** -(seq.length - prefix.length);
    } catch (e) {
      if (!(e instanceof More)) throw e;
      for (let f = 1; f <= 6; f++) stack.push([...seq, f]);
    }
  }
  g.d6 = own;
  g.s = snap;
  return out;
}

const foeOf = (g: Game, id: string, psychic?: boolean): Foe => {
  const d = CARD[id];
  const ps = psychic ?? (d.str === undefined);
  return { name: d.name, value: ps ? d.craft! : d.str!, psychic: ps, cards: [g.inst(id)], dragon: d.sub === 'dragon', spirit: d.sub === 'spirit', rule: REG.enemy[id] };
};

/** 引擎穷举出来的胜 / 平 / 负（被杀死算负，另记 death） */
function engineCreature(g: Game, seat: number, foe: Foe, ctx: FightCtx = {}, pick?: (d: Decision) => string) {
  const r = enumerate(g, (gg) => fightCreature(gg, gg.s.players[seat], foe, ctx), (gg, ret) => (!alive(gg.s.players[seat]) ? 'death' : String(ret)), pick);
  return { win: r.win ?? 0, tie: r.tie ?? 0, lose: (r.lose ?? 0) + (r.death ?? 0), death: r.death ?? 0 };
}

function expectSame(o: { win: number; tie: number; lose: number; death?: number } | null, e: { win: number; tie: number; lose: number; death?: number }) {
  expect(o).not.toBeNull();
  expect(o!.win).toBeCloseTo(e.win, 9);
  expect(o!.tie).toBeCloseTo(e.tie, 9);
  expect(o!.lose).toBeCloseTo(e.lose, 9);
  if (e.death !== undefined) expect(o!.death ?? 0).toBeCloseTo(e.death, 9);
  expect(o!.win + o!.tie + o!.lose).toBeCloseTo(1, 9);
}

function setup(g: Game, seat: number, o: Partial<Player>) {
  Object.assign(g.s.players[seat], o);
  return g.s.players[seat];
}

describe('战斗胜率：与引擎穷举一致', () => {
  it('普通战斗：精灵（力量 3）+ 剑 对 食人魔（力量 5）', () => {
    const g = newGame();
    setup(g, 0, { objects: [g.inst('sword')] });
    const foe = foeOf(g, 'ogre');
    const o = fightOdds(g.s, 0, foe, false);
    expect(o!.mine).toBe(4);
    expect(o!.theirs).toBe(5);
    expect(o!.approx).toBe(false);
    expectSame(o, engineCreature(g, 0, foe));
    // 手算：4+a 对 5+b，赢要 a ≥ b+2：10/36；平 a = b+1：5/36
    expect(o!.win).toBeCloseTo(10 / 36, 9);
    expect(o!.tie).toBeCloseTo(5 / 36, 9);
  });

  it('灵能战斗用智力：精灵（智力 4）对 幽灵（智力 4）', () => {
    const g = newGame();
    const foe = foeOf(g, 'ghost');
    const o = fightOdds(g.s, 0, foe, true);
    expect(o!.psychic).toBe(true);
    expect(o!.mine).toBe(4);
    expectSame(o, engineCreature(g, 0, foe));
    expect(o!.tie).toBeCloseTo(6 / 36, 9);
  });

  it('战士掷 2 颗取大 + 武器 + 随从加成，对再生的洞穴巨魔', () => {
    const g = newGame();
    setup(g, 0, { char: 'warrior', objects: [g.inst('sword'), g.inst('axe')], followers: [g.inst('unicorn')] });
    const foe = foeOf(g, 'cave_troll');
    const o = fightOdds(g.s, 0, foe, false);
    // 战士 4 + 两件武器 2 + 独角兽 1
    expect(o!.mine).toBe(7);
    expectSame(o, engineCreature(g, 0, foe));
  });

  it('血月：夜晚生物 +1、白天 −1', () => {
    for (const night of [true, false]) {
      const g = newGame(['base', 'blood_moon']);
      g.s.ext.night = night;
      const foe = foeOf(g, 'bear');
      const o = fightOdds(g.s, 0, foe, false);
      expect(o!.theirs).toBe(3 + (night ? 1 : -1));
      expectSame(o, engineCreature(g, 0, foe));
    }
  });

  it('特殊掷法：狼群多掷一颗取大、蛇怪的致命对子、雾龙、哥布林陷阱匠、怒生飞龙', () => {
    for (const id of ['pack_of_wolves', 'basilisk', 'mist_dragon', 'goblin_trapsmith', 'wrathborn_wyvern', 'sky_screecher']) {
      const g = newGame(['base', 'reaper', 'frostmarch', 'dragon', 'nether_realm']);
      setup(g, 0, { char: 'warrior', objects: [g.inst('sword')] });
      const foe = foeOf(g, id);
      const o = fightOdds(g.s, 0, foe, foe.psychic);
      const e = engineCreature(g, 0, foe);
      expectSame(o, e);
      if (id === 'basilisk') expect(o!.death).toBeCloseTo(1 / 6, 9);
    }
  }, 30000); // 穷举较慢，机器忙（并行跑自对弈）时 5 秒会超时

  it('攻击骰减值、淬毒匕首、神盾、全身板甲、鲜血连枷、真理之剑、精灵弓、末日之剑', () => {
    const cases: [string[], Partial<Player> & { items: string[]; fols?: string[] }, string][] = [
      [['base'], { items: ['poisoned_dagger'], fols: ['jester'] }, 'ogre'],
      [['base'], { items: ['aegis', 'sword'] }, 'ogre'],
      [['base', 'city'], { items: ['full_plate'] }, 'cave_troll'],
      [['base', 'harbinger'], { items: ['flail_of_blood'] }, 'ogre'],
      [['base', 'sacred_pool'], { items: ['sword_of_truth'] }, 'ogre'],
      [['base', 'woodland'], { items: ['elven_bow'] }, 'cave_troll'],
      [['base', 'blood_moon'], { items: ['doomsword'] }, 'cave_troll'],
      [['base', 'nether_realm'], { items: ['sword'] }, 'nether_blight'],
    ];
    for (const [packs, o, id] of cases) {
      const g = newGame(packs);
      setup(g, 0, { objects: o.items.map((x) => g.inst(x)), followers: (o.fols ?? []).map((x) => g.inst(x)) });
      const foe = foeOf(g, id);
      expectSame(fightOdds(g.s, 0, foe, false), engineCreature(g, 0, foe));
    }
  });

  it('符文（生物 +2）与暗杀（对方不掷骰）', () => {
    const g = newGame();
    const foe = foeOf(g, 'ogre');
    expectSame(fightOdds(g.s, 0, foe, false, { ctx: { runes: true } }), engineCreature(g, 0, foe, { runes: true }));
    setup(g, 0, { char: 'assassin' });
    const o = fightOdds(g.s, 0, foe, false, { prep: { assassinate: true } });
    expect(o!.noFoeRoll).toBe(true);
    let toggled = false;
    const pick = (d: Decision) => {
      if (d.tag === 'fight' && !toggled) {
        toggled = true;
        return 'assassinate';
      }
      return defaultPick(d);
    };
    const e = enumerate(g, (gg) => {
      toggled = false;
      return fightCreature(gg, gg.s.players[0], foe, {});
    }, (_, ret) => String(ret), pick);
    expectSame(o, { win: e.win ?? 0, tie: e.tie ?? 0, lose: e.lose ?? 0 });
  });

  it('亚马逊输了、打平都重打：标“约”，按每次都重打的结果和引擎一致', () => {
    const g = newGame(['base', 'dungeon']);
    setup(g, 0, { char: 'amazon' });
    const foe = foeOf(g, 'ogre');
    const o = fightOdds(g.s, 0, foe, false);
    expect(o!.approx).toBe(true);
    expectSame(o, engineCreature(g, 0, foe));
  });

  it('战斗前的询问上挂着同样的胜率', () => {
    const g = newGame();
    setup(g, 0, { objects: [g.inst('sword')] });
    const foe = foeOf(g, 'ogre');
    const o = fightOdds(g.s, 0, foe, false)!;
    const gen = fightCreature(g, g.s.players[0], foe, {});
    const r = gen.next(undefined as unknown as string[]);
    const d = (r.value as Decision[])[0];
    expect(d.tag).toBe('fight');
    expect(d.odds!.win).toBeCloseTo(o.win, 12);
    expect(d.odds!.kind).toBe('fight');
    expect(d.options.find((x) => x.v === 'roll')!.odds!.win).toBeCloseTo(o.win, 12);
  });
});

describe('重掷后的胜率', () => {
  it('攻击骰掷出 2、食人魔掷出 3：询问上的“重掷后胜率”与引擎穷举一致', () => {
    for (const [mine, theirs, char] of [[2, 3, 'elf'], [1, 4, 'warrior'], [3, 3, 'elf']] as const) {
      const g = newGame();
      setup(g, 0, { char, fate: 1, objects: [g.inst('sword')] });
      const foe = foeOf(g, 'ogre');
      let seen: Decision['odds'];
      const pickYes = (d: Decision) => {
        if (d.tag === 'yesno' && d.prompt.includes('命运重掷攻击骰')) {
          seen = d.odds;
          return 'yes';
        }
        return defaultPick(d);
      };
      const prefix = char === 'warrior' ? [mine, mine, theirs] : [mine, theirs];
      const e = enumerate(g, (gg) => fightCreature(gg, gg.s.players[0], foe, {}), (_, ret) => String(ret), pickYes, prefix);
      expect(seen?.kind).toBe('reroll');
      expectSame(seen!, { win: e.win ?? 0, tie: e.tie ?? 0, lose: e.lose ?? 0 });
      // 不重掷：结果已定
      const now = enumerate(g, (gg) => fightCreature(gg, gg.s.players[0], foe, {}), (_, ret) => String(ret), defaultPick, prefix);
      expectSame({ ...seen!.now!, death: undefined }, { win: now.win ?? 0, tie: now.tie ?? 0, lose: now.lose ?? 0 });
    }
  });
});

describe('角色对角色', () => {
  /** 引擎穷举：攻击方视角的结果（从日志里的战斗条目读） */
  function enginePvp(g: Game, a: number, b: number, psychic: boolean) {
    const r = enumerate(g, (gg) => characterBattle(gg, gg.s.players[a], gg.s.players[b], psychic), (gg) => {
      const e = [...gg.s.log].reverse().find((x) => x.fight);
      return e!.fight!.result;
    });
    return { win: r.win ?? 0, tie: r.tie ?? 0, lose: r.lose ?? 0 };
  }

  it('战士 + 剑 对 巨魔；巫师灵能攻击 精灵；防守方视角正好反过来', () => {
    const g = newGame();
    setup(g, 0, { char: 'warrior', objects: [g.inst('sword')] });
    setup(g, 1, { char: 'troll', objects: [g.inst('aegis')] });
    const o = fightOdds(g.s, 0, 1, false)!;
    expect(o.approx).toBe(true);
    expectSame(o, enginePvp(g, 0, 1, false));
    const d = fightOdds(g.s, 1, 0, false, { defender: true })!;
    expect(d.win).toBeCloseTo(o.lose, 12);
    expect(d.lose).toBeCloseTo(o.win, 12);

    const h = newGame();
    setup(h, 0, { char: 'wizard' });
    setup(h, 1, { char: 'elf', followers: [h.inst('jester')] });
    expectSame(fightOdds(h.s, 0, 1, true), enginePvp(h, 0, 1, true));
  });
});

describe('纯函数', () => {
  it('不改状态、不消耗随机数', () => {
    const g = newGame(['base', 'blood_moon', 'harbinger', 'dragon', 'woodland']);
    setup(g, 0, { char: 'warrior', objects: [g.inst('sword'), g.inst('aegis')], followers: [g.inst('unicorn')] });
    g.s.spaces.o2.cards.push(g.inst('ogre'), g.inst('wolf'), g.inst('ghost'));
    const ogre = foeOf(g, 'ogre');
    const before = JSON.stringify(g.s);
    const rng = g.s.rngCount;
    for (let i = 0; i < 3; i++) {
      fightOdds(g.s, 0, ogre, false);
      fightOdds(g.s, 0, 1, false);
      fightOdds(g.s, 0, 1, true);
      foesAt(g.s, 0, 'o2');
    }
    expect(g.s.rngCount).toBe(rng);
    expect(JSON.stringify(g.s)).toBe(before);
  });

  it('格上的敌人按遭遇编号分组：食人魔 + 狼合为一体，幽灵单独灵能战斗', () => {
    const g = newGame();
    g.s.spaces.o2.cards.push(g.inst('ogre'), g.inst('wolf'), g.inst('ghost'));
    const groups = foesAt(g.s, 0, 'o2');
    expect(groups.map((x) => [x.foe.value, x.foe.psychic])).toEqual([[7, false], [4, true]]);
    expect(groups[0].odds!.theirs).toBe(7);
  });
});
