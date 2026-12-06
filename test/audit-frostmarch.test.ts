// 冰霜之地逐张核对：补上 / 改正的效果
import { describe, expect, it } from 'vitest';
import { EndTurn, ENGINE_VERSION, Game, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision } from '../src/engine/types';
import { REG, type Hooks } from '../src/engine/registry';
import { characterBattle, fightCreature } from '../src/engine/combat';
import { fightGroup } from '../src/engine/encounter';
import { resolveEvent } from '../src/engine/effects';
import { CARD } from '../src/data';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

function newGame(seed = 5, opts: Partial<typeof DEFAULT_OPTIONS> = {}) {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', 'frostmarch'], ...opts }, seats: seats(3), v: ENGINE_VERSION });
  for (let i = 0; i < 60000 && !g.over && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
  }
  for (const p of g.s.players) Object.assign(p, { char: 'elf', align: 'neutral', space: 'o1', str: 0, craft: 0, lives: 5, fate: 0, gold: 0, objects: [], followers: [], spells: [], trophies: [], toad: 0, ditched: [], cast: 0, castMax: 1, quest: null, moreQuests: [], miss: 0 });
  g.s.active = 0;
  return g;
}

function drive<T>(g: Game, gen: Gen<T>, pick: (d: Decision) => string | undefined = () => undefined): { value?: T; ended: boolean; asked: Decision[] } {
  const asked: Decision[] = [];
  try {
    let r = gen.next(undefined as never);
    for (let i = 0; i < 500 && !r.done; i++) {
      asked.push(...r.value);
      r = gen.next(r.value.map((d) => pick(d) ?? aiChoose(g, d)));
    }
    if (!r.done) throw new Error('决策太多，可能卡住了');
    return { value: r.value, ended: false, asked };
  } catch (e) {
    if (e instanceof EndTurn) return { ended: true, asked };
    throw e;
  }
}
const optWith = (d: Decision, text: string) => d.options.find((o) => o.label.includes(text))?.v;
const fm = REG.hooks.find((h) => h.rolled && h.desertSafe && h.onDiscard) as Required<Pick<Hooks, 'turnStart' | 'moveRoll' | 'spaceVisit' | 'beforeRoll' | 'rolled' | 'desertSafe' | 'onDiscard' | 'turnAction'>>;

describe('冰霜之地：事件', () => {
  it('神佑：持续 2 轮（含本轮），到抽牌者第二次回合开始时结束', () => {
    const g = newGame();
    const p = g.s.players[0];
    drive(g, REG.event.divine_protection(g, p, g.inst('divine_protection'), false));
    expect(g.s.ext.divineProtection).toBeTruthy();
    drive(g, fm.turnStart(g, p));
    expect(g.s.ext.divineProtection).toBeTruthy();
    drive(g, fm.turnStart(g, p));
    expect(g.s.ext.divineProtection).toBeUndefined();
  });

  it('命运既定：别人身上的星盘也能避开', () => {
    const g = newGame();
    const [p, q, r] = g.s.players;
    for (const x of [p, q, r]) x.fate = 3;
    q.objects = [g.inst('astrolabe')];
    // 预知统一在事件结算的入口里问（D12）：别人抽到的、影响所有角色的事件也能避开
    drive(g, resolveEvent(g, p, g.inst('fate_bound'), false), (d) => (d.seat === q.seat ? optWith(d, '避开') : undefined));
    expect(p.fate).toBe(0);
    expect(r.fate).toBe(0);
    expect(q.fate).toBe(3);
  });
});

describe('冰霜之地：敌人', () => {
  it('巫妖：牌上的生命标记不加智力', () => {
    const g = newGame();
    const c = g.inst('lich');
    c.n = 2;
    expect(REG.enemy.lich.value!(g, g.s.players[0], true)).toBe(4);
  });

  it('寒颤仙子：只在翻开时逃走，之后照常战斗', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.craft = 3; // 精灵智力 4+3
    const c = g.inst('shiver_nymph');
    g.s.spaces.o1.cards.push(c);
    const first = drive(g, REG.enemy.shiver_nymph.before!(g, p, c, { name: '', value: 2, psychic: true }));
    expect(first.value).toBe('skip');
    expect(g.s.spaces.o2.cards).toContain(c);
    p.space = 'o2';
    const second = drive(g, REG.enemy.shiver_nymph.before!(g, p, c, { name: '', value: 2, psychic: true }));
    expect(second.value).toBeUndefined();
  });
});

describe('冰霜之地：物品与地点', () => {
  it('暗影圣杯：在沙漠中不失去生命', () => {
    const g = newGame();
    const p = g.s.players[0];
    expect(fm.desertSafe(g, p)).toBe(false);
    p.objects = [g.inst('chalice_of_shadow')];
    expect(fm.desertSafe(g, p)).toBe(true);
  });

  it('幻视之湖被弃掉时，湖上的任务回到任务牌堆', () => {
    const g = newGame(5, { variants: ['quests'] });
    const n = g.s.quests.length;
    const c = g.inst('lake_of_visions');
    c.held = g.s.quests.splice(0, 3);
    g.discard(c);
    expect(g.s.quests.length).toBe(n);
    expect(c.held).toBeUndefined();
  });

  it('宝箱：持有藏宝图时抽 10 张，藏宝图不用交出', () => {
    const g = newGame();
    const p = g.s.players[0];
    const chest = g.inst('treasure_chest');
    p.objects = [chest, g.inst('treasure_map')];
    const before = g.s.adventure.length;
    drive(g, fm.turnAction(g, p, 'fm:' + chest.uid));
    expect(p.objects.some((o) => o.id === 'treasure_map')).toBe(true);
    expect(p.objects.some((o) => o.id === 'treasure_chest')).toBe(false);
    expect(before - g.s.adventure.length).toBe(10);
  });

  it('嬗变炉：可以只换一部分获得的力量', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.str = 3;
    const c = g.inst('transmutor');
    g.s.spaces.o1.cards.push(c);
    let done = false;
    for (let seed = 0; seed < 40 && !done; seed++) {
      g.s.rng = seed + 1;
      p.str = 3;
      p.craft = 0;
      p.toad = 0;
      const r = drive(g, REG.place.transmutor(g, p, c), (d) => (d.prompt.includes('嬗变炉：要不要') ? optWith(d, '把 2 点获得的力量换成智力') : undefined));
      if (r.asked.some((d) => d.prompt.includes('嬗变炉：要不要'))) {
        expect(p.str).toBe(1);
        expect(p.craft).toBe(2);
        done = true;
      }
    }
    expect(done).toBe(true);
  });

  it('召唤号角：每回合只能吹一次', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.space = 'o1';
    p.objects = [g.inst('horn_of_summoning')];
    g.s.spaces.o5.cards.push(g.inst('ice_bear'), g.inst('winter_wolf'));
    const count = () => g.s.spaces.o1.cards.filter((c) => CARD[c.id].type === 'enemy').length;
    drive(g, fm.spaceVisit(g, p, 'fields'), (d) => (d.prompt.includes('召唤号角') ? d.options.find((o) => o.v !== 'none')!.v : undefined));
    expect(count()).toBe(1);
    const asked = drive(g, fm.spaceVisit(g, p, 'fields'), (d) => (d.prompt.includes('召唤号角') ? d.options.find((o) => o.v !== 'none')!.v : undefined)).asked;
    expect(asked.some((d) => d.prompt.includes('召唤号角'))).toBe(false);
    expect(count()).toBe(1);
  });

  it('幸运符：有结果评估的掷骰前可以弃掉直接选点数', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.objects = [g.inst('lucky_charm')];
    const r = drive(g, g.roll(p, 1, '测试', { rate: (x) => (x[0] === 3 ? 1 : -1) }), (d) => (d.prompt.includes('幸运符') ? optWith(d, '用幸运符') : d.prompt.includes('要几点') ? '3' : undefined));
    expect(r.value).toEqual([3]);
    expect(p.objects).toHaveLength(0);
  });

  it('女勇士代打角色：赢了对方只失去 1 条生命（不领普通奖励），输了她被杀死', () => {
    let won = false;
    let lost = false;
    for (let seed = 1; seed < 60 && !(won && lost); seed++) {
      const g = newGame(seed);
      const [p, q] = g.s.players;
      p.followers = [g.inst('champion')];
      q.gold = 3;
      const lives = q.lives;
      const r = drive(g, characterBattle(g, p, q, false), (d) => (d.seat === p.seat && d.tag === 'fight' ? optWith(d, '替你作战') ?? 'roll' : undefined));
      expect(r.asked.some((d) => d.seat === p.seat && d.tag === 'reward')).toBe(false);
      if (q.lives < lives) {
        won = true;
        expect(q.lives).toBe(lives - 1);
        expect(q.gold).toBe(3);
      }
      if (!p.followers.length) lost = true;
    }
    expect(won && lost).toBe(true);
  });
});

describe('冰霜之地：法术', () => {
  it('命途：抽到的任务作为正式任务接下', () => {
    const g = newGame(5, { variants: ['quests'] });
    const [p, q] = g.s.players;
    p.spells = [g.inst('path_of_destiny')];
    drive(g, REG.spell.path_of_destiny.castOn!(g, p, q, p.spells[0]));
    expect(q.quest !== null || (q.questsDone ?? 0) > 0 || q.miss > 0).toBe(true);
    expect(q.moreQuests ?? []).toHaveLength(0);
  });

  it('荣耀印记：掷骰后可以把点数加上去', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.spells = [g.inst('marked_for_glory')];
    const dice = [2];
    drive(g, fm.rolled(g, p, dice, '测试', (x) => (x[0] >= 6 ? 1 : -1)), (d) => (d.prompt.includes('荣耀印记') && d.tag !== 'choice' ? optWith(d, '施放') : undefined));
    expect(dice).toEqual([6]);
    expect(p.spells).toHaveLength(0);
  });

  it('黑冰：别人掷出移动骰后可以施放', () => {
    const g = newGame();
    const [p, q] = g.s.players;
    q.spells = [g.inst('black_ice')];
    q.space = 'o10';
    p.space = 'o1';
    drive(g, fm.moveRoll(g, p, 3, true), (d) => (d.seat === q.seat && d.prompt.includes('黑冰') ? (d.tag === 'target' ? 'o4' : optWith(d, '施放')) : undefined));
    expect(g.s.ext.blackIce).toEqual({ space: 'o4', owner: q.seat });
    expect(q.spells).toHaveLength(0);
  });

  it('蟾蜍术对角色：对方变成蟾蜍，战斗照常进行（不再算平手）', () => {
    let hit = false;
    for (let seed = 1; seed < 40 && !hit; seed++) {
      const g = newGame(seed);
      const [p, q] = g.s.players;
      const r = drive(g, REG.spell.toadify.battle!(g, p, g.inst('toadify'), q, {}));
      if (q.toad > 0) {
        hit = true;
        expect(r.value).toBeUndefined();
      }
    }
    expect(hit).toBe(true);
  });

  it('变形术：换上来的敌人接着战斗', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.str = 10;
    const bear = g.inst('frost_giant');
    const elk = g.inst('icecap_elk');
    g.s.spaces.o1.cards.push(bear);
    g.s.spaces.o7.cards.push(elk);
    const foe = { name: '霜巨人', value: 6, psychic: false, cards: [bear] };
    drive(g, REG.spell.metamorph.battle!(g, p, g.inst('metamorph'), foe, {}), (d) => (d.prompt.includes('换成哪个敌人') ? String(elk.uid) : undefined));
    expect(g.s.spaces.o1.cards).not.toContain(bear);
    // 力量 13 打力量 1 的麋鹿：要么赢下留作战利品，要么（极少）平手留在格上
    expect(p.trophies.includes(elk) || g.s.spaces.o1.cards.includes(elk)).toBe(true);
    expect(g.s.spaces.o7.cards).not.toContain(elk);
    void fightGroup;
    void fightCreature;
  });
});

describe('冰霜之地：结局', () => {
  it('王冠与权杖：王冠上还有别人时，回合开始必须攻击，可以选灵能战斗', () => {
    const g = newGame();
    const [p, q] = g.s.players;
    g.s.ending = 'end_crown_and_sceptre';
    p.space = 'crown';
    q.space = 'crown';
    const r = drive(g, fm.turnStart(g, p), (d) => (d.prompt.includes('灵能战斗攻击') ? 'psychic' : undefined));
    expect(r.ended).toBe(true);
    expect(r.asked.some((d) => d.prompt.includes('王冠与权杖'))).toBe(true);
  });

  it('冰雪女王：落败掷出 5–6 时可以选择留在王冠上', () => {
    let offered = false;
    for (let seed = 1; seed < 80 && !offered; seed++) {
      const g = newGame(seed);
      const p = g.s.players[0];
      g.s.ending = 'end_ice_queen';
      p.space = 'crown';
      p.lives = 9;
      const r = drive(g, REG.ending.end_ice_queen.crownTurn!(g, p), (d) => (d.prompt.includes('逃回危难平原') ? optWith(d, '留下') : undefined));
      if (r.asked.some((d) => d.prompt.includes('逃回危难平原'))) {
        offered = true;
        expect(p.space).toBe('crown');
      }
    }
    expect(offered).toBe(true);
  });
});

describe('冰霜之地的金币袋', () => {
  it('一袋金币 / 两袋金币拿到就换成金币，不占物品栏', () => {
    const g = newGame();
    const p = g.s.players[0];
    drive(g, g.give(p, g.inst('bag_of_gold_f')));
    drive(g, g.give(p, g.inst('two_bags_of_gold_f')));
    expect(p.gold).toBe(3);
    expect(p.objects).toHaveLength(0);
  });
});
