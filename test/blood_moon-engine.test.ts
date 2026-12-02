import { describe, expect, it } from 'vitest';
import { EndTurn, ENGINE_VERSION, Game, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision } from '../src/engine/types';
import { REG, type Hooks } from '../src/engine/registry';
import { fightCreature } from '../src/engine/combat';
import { drawCards, fightGroup } from '../src/engine/encounter';
import { immobilityWindow } from '../src/engine/spells';
import { oneStep } from '../src/engine/turn';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

/** 开一局血月，AI 选完角色后停在第一个回合；三名角色都换成精灵放在外域，方便摆局面 */
function newGame(ending = 'command', seed = 5) {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', 'blood_moon'], ending }, seats: seats(3), v: ENGINE_VERSION });
  runUntil(g, () => g.s.phase === 'play');
  for (const p of g.s.players) Object.assign(p, { char: 'elf', align: 'good', space: 'o1', str: 0, craft: 0, lives: 5, fate: 0, gold: 0, objects: [], followers: [], spells: [], trophies: [], cast: 0, castMax: 0, ditched: [] });
  g.s.ext.night = false;
  return g;
}

function runUntil(g: Game, stop: () => boolean, max = 60000) {
  for (let i = 0; i < max && !g.over && !stop(); i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
  }
}

/** 单独驱动一段生成器：pick 返回 undefined 时交给 AI */
function drive<T>(g: Game, gen: Gen<T>, pick: (d: Decision) => string | undefined = () => undefined): T {
  let r = gen.next(undefined as never);
  for (let i = 0; i < 500 && !r.done; i++) r = gen.next(r.value.map((d) => pick(d) ?? aiChoose(g, d)));
  if (!r.done) throw new Error('决策太多，可能卡住了');
  return r.value;
}
/** 回合结束会抛 EndTurn：吞掉它 */
function driveTurn(g: Game, gen: Gen, pick?: (d: Decision) => string | undefined) {
  try {
    drive(g, gen, pick);
  } catch (e) {
    if (!(e instanceof EndTurn)) throw e;
  }
}
const optWith = (d: Decision, text: string) => d.options.find((o) => o.label.includes(text))?.v;
/** 血月包登记的钩子 */
const bm = REG.hooks.find((h) => h.fixCreatureRoll) as Required<Pick<Hooks, 'turnStart' | 'turnEnd' | 'landOverride' | 'crossRiver' | 'pvpMenu' | 'pvpAction' | 'fightMenu' | 'prayRoll'>>;
const put = (g: Game, space: string, id: string) => {
  const c = g.inst(id);
  g.s.spaces[space].cards.push(c);
  return c;
};

describe('血月：法术', () => {
  it('野性饥渴：别人即将与生物战斗时施放，生物攻击骰视为 6；夜里持续到施法者下回合开始', () => {
    const g = newGame();
    const [p, q] = g.s.players;
    g.s.active = p.seat;
    q.spells.push(g.inst('feral_hunger'));
    q.craft = 4;
    g.s.ext.night = true;
    const asked: string[] = [];
    drive(g, fightCreature(g, p, { name: '测试怪', value: 3, psychic: false }, {}), (d) => {
      if (d.seat === q.seat && d.tag === 'spell') {
        asked.push(d.prompt);
        return 'yes';
      }
      return undefined;
    });
    expect(asked).toHaveLength(1);
    // 夜晚 +1：3 + 1 + 6
    expect((g.s.ext.lastFight as { foe: number }).foe).toBe(10);
    expect(q.spells).toHaveLength(0);
    expect(g.s.ext.feral).toEqual({ seat: q.seat, turn: g.s.turn });
    // 持续效果：下一场战斗不用再施法
    drive(g, fightCreature(g, p, { name: '测试怪', value: 3, psychic: false }, {}));
    expect((g.s.ext.lastFight as { foe: number }).foe).toBe(10);
    // 施法者的下一个回合开始时失效
    g.s.turn++;
    drive(g, bm.turnStart(g, q));
    expect(g.s.ext.feral).toBeUndefined();
  });

  it('缠身骚灵：别人回合开始时施放，成为随从、每回合只走 1 格，渡河时弃掉', () => {
    const g = newGame();
    const [p, q] = g.s.players;
    q.spells.push(g.inst('haunting_poltergeist'));
    q.craft = 4;
    drive(g, immobilityWindow(g, p), (d) => (d.seat === q.seat ? optWith(d, '缠身骚灵') : undefined));
    expect(p.followers.map((f) => f.id)).toEqual(['haunting_poltergeist']);
    expect(oneStep(g, p)).toBe(true);
    expect(g.s.spellDiscard).not.toContain('haunting_poltergeist');
    bm.crossRiver(g, p);
    expect(p.followers).toHaveLength(0);
    expect(oneStep(g, p)).toBe(false);
    expect(g.s.spellDiscard).toContain('haunting_poltergeist');
  });

  it('缠身骚灵不能主动丢下：回合结束时回到身上', () => {
    const g = newGame();
    const p = g.s.players[0];
    const pg = g.inst('haunting_poltergeist');
    p.followers.push(pg);
    g.ditch(p, pg);
    expect(p.followers).toHaveLength(0);
    drive(g, bm.turnEnd(g, p));
    expect(p.followers).toContain(pg);
    expect(g.s.spaces[p.space].cards).not.toContain(pg);
  });

  it('复活术：杀死敌人后施放，敌人成为一次性助战的随从', () => {
    const g = newGame();
    const p = g.s.players[0];
    g.s.active = p.seat;
    p.str = 30;
    p.craft = 4;
    p.spells.push(g.inst('reanimate'));
    p.castMax = 1;
    const c = put(g, p.space, 'swamp_creature');
    drive(g, fightGroup(g, p, [c], false, { blocked: false }), (d) => (d.prompt.includes('复活术') ? String(c.uid) : undefined));
    expect(p.followers).toContain(c);
    expect(c.bound).toBe('str');
    expect(p.trophies).not.toContain(c);
    expect(g.s.spaces[p.space].cards).not.toContain(c);
    expect(p.spells).toHaveLength(0);
  });

  it('至日仪式：战斗前也能施放（夜里 AI 会翻到白天）', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.craft = 4;
    p.spells.push(g.inst('solstice_ritual'));
    g.s.active = p.seat;
    p.castMax = 1;
    g.s.ext.night = true;
    const foe = { name: '测试怪', value: 3, psychic: false };
    const opt = bm.fightMenu(g, p, false, foe, []).find((o) => o.v === 'bm:solstice');
    expect(opt?.rate).toBeGreaterThan(0);
    g.s.ext.night = false;
    expect(bm.fightMenu(g, p, false, foe, []).find((o) => o.v === 'bm:solstice')?.rate).toBeLessThan(0);
    // 自己回合开始 / 移动后都在菜单里
    expect(REG.spell.solstice_ritual.when).toEqual(['start', 'afterMove']);
  });
});

describe('血月：物品与随从', () => {
  it('法老之冠：迫使生物重掷攻击骰，每回合一次', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.str = -20;
    p.objects.push(g.inst('pharaohs_crown'));
    let asked = 0;
    const pick = (d: Decision) => (d.prompt.includes('法老之冠') ? (asked++, 'yes') : undefined);
    drive(g, fightCreature(g, p, { name: '测试怪', value: 3, psychic: false }, {}), pick);
    expect(asked).toBe(1);
    expect(g.s.log.some((e) => e.t.includes('重掷攻击骰'))).toBe(true);
    expect(g.s.ext[`pharaoh${p.seat}`]).toBe(g.s.turn);
    drive(g, fightCreature(g, p, { name: '测试怪', value: 3, psychic: false }, {}), pick);
    expect(asked).toBe(1);
  });

  it('持火炬者：被敌人击败后可以立即再战一次（每回合一次）', () => {
    const g = newGame();
    const p = g.s.players[0];
    g.s.active = p.seat;
    p.str = -20;
    p.followers.push(g.inst('torchbearer'));
    const c = put(g, p.space, 'swamp_creature');
    let asked = 0;
    driveTurn(g, fightGroup(g, p, [c], false, { blocked: false }), (d) => (d.prompt.includes('持火炬者') ? (asked++, 'yes') : undefined));
    expect(asked).toBe(1);
    // 两次落败各失去 1 条生命
    expect(p.lives).toBe(3);
    expect(g.s.ext[`torch${p.seat}`]).toBe(g.s.turn);
  });

  it('自画像：失去生命时可以改弃画上的生命，4 条用完后弃掉', () => {
    const g = newGame();
    const p = g.s.players[0];
    const sp = g.inst('self_portrait');
    p.objects.push(sp);
    drive(g, g.loseLife(p, 3, '测试'));
    expect(p.lives).toBe(5);
    expect(sp.n).toBe(1);
    drive(g, g.loseLife(p, 2, '测试'));
    expect(p.lives).toBe(4);
    expect(p.objects).not.toContain(sp);
  });

  it('鬼木魔杖：灵体进弃牌堆后可以获得法术', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.craft = 4;
    p.objects.push(g.inst('ghostwood_wand'));
    g.discard(g.inst('duskwood_wraith'));
    g.discard(g.inst('swamp_creature'));
    expect(g.s.ext[`ghostwood${p.seat}`]).toBe(1);
    drive(g, bm.turnEnd(g, g.s.players[1]));
    expect(p.spells).toHaveLength(1);
    expect(g.s.ext[`ghostwood${p.seat}`]).toBeUndefined();
  });

  it('活人偶：拿到就抛弃其他物品，之后不能再拿物品；丢下后会回来', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.objects.push(g.inst('p_sword'), g.inst('p_helmet'));
    const doll = g.inst('living_doll');
    drive(g, g.give(p, doll));
    expect(p.objects).toEqual([doll]);
    expect(g.s.spaces[p.space].cards.map((c) => c.id).sort()).toEqual(['p_helmet', 'p_sword']);
    const axe = g.inst('p_axe');
    expect(drive(g, g.give(p, axe))).toBe(false);
    expect(g.s.spaces[p.space].cards).toContain(axe);
    expect(p.ditched).toContain(axe.uid);
    // 丢下人偶：回合结束时回来
    g.ditch(p, doll);
    drive(g, bm.turnEnd(g, p));
    expect(p.objects).toContain(doll);
  });

  it('活人偶：抽到就必须拿走', () => {
    const g = newGame();
    const p = g.s.players[0];
    g.s.active = p.seat;
    p.objects.push(g.inst('p_sword'));
    g.s.adventure.push('living_doll');
    drive(g, drawCards(g, p, 1));
    expect(p.objects.map((o) => o.id)).toEqual(['living_doll']);
  });

  it('新娘：要弃掉 1 张战利品才跟随；可以对角色发动灵能攻击', () => {
    const g = newGame();
    const [p, q] = g.s.players;
    const bride = g.inst('the_bride');
    expect(drive(g, g.give(p, bride))).toBe(false);
    expect(g.s.spaces[p.space].cards).toContain(bride);
    g.s.spaces[p.space].cards = [];
    const t = g.inst('swamp_creature');
    p.trophies.push(t);
    expect(drive(g, g.give(p, bride), (d) => (d.prompt.includes('新娘') ? String(t.uid) : undefined))).toBe(true);
    expect(p.followers).toContain(bride);
    expect(p.trophies).toHaveLength(0);
    expect(bm.pvpMenu(g, p, q).some((o) => o.v === 'psychic')).toBe(true);
  });

  it('不给糖就捣蛋：停在别人格上，拿走他 1 件物品并把此牌交给他', () => {
    const g = newGame();
    const [a, b] = g.s.players;
    const tt = g.inst('tricks_and_treats');
    const sword = g.inst('p_sword');
    a.objects.push(tt);
    b.objects.push(sword);
    expect(bm.pvpMenu(g, a, b).some((o) => o.v === 'bm:treat')).toBe(true);
    expect(drive(g, bm.pvpAction(g, a, b, 'bm:treat'))).toBe(true);
    expect(a.objects).toEqual([sword]);
    expect(b.objects).toEqual([tt]);
  });

  it('小红帽：移动后把本区域最近的敌人引到自己格上', () => {
    const g = newGame();
    const p = g.s.players[0];
    g.s.active = p.seat;
    p.space = 'o1';
    p.followers.push(g.inst('red_riding_hood'));
    const far = put(g, 'o6', 'swamp_creature');
    const near = put(g, 'o22', 'swamp_creature');
    drive(g, bm.landOverride(g, p));
    expect(g.s.spaces.o1.cards).toContain(near);
    expect(g.s.spaces.o6.cards).toContain(far);
    // 每回合一次
    const near2 = put(g, 'o3', 'swamp_creature');
    drive(g, bm.landOverride(g, p));
    expect(g.s.spaces.o3.cards).toContain(near2);
  });

  it('守夜人：弃掉刚抽到的牌另抽一张，随后离开', () => {
    const g = newGame();
    const p = g.s.players[0];
    g.s.active = p.seat;
    p.followers.push(g.inst('keeper_of_the_vigil'));
    g.s.adventure.push('cairn_caretaker', 'zombie_dragon');
    drive(g, drawCards(g, p, 1), (d) => (d.prompt.includes('守夜人') ? optWith(d, '僵尸龙') : undefined));
    expect(g.s.spaces[p.space].cards.map((c) => c.id)).toEqual(['cairn_caretaker']);
    expect(p.followers).toHaveLength(0);
  });

  it('祈祷书：祈祷掷骰后可以加至多 3', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.objects.push(g.inst('prayer_book'));
    expect(drive(g, bm.prayRoll(g, p, 2))).toBe(5);
  });
});

describe('血月：陌生人与角色', () => {
  it('提灯精灵：把冒险牌堆顶放在选定角色面前，他下回合开始时放回堆顶', () => {
    const g = newGame();
    const [p, q] = g.s.players;
    g.s.adventure.push('cairn_caretaker');
    const n = g.s.adventure.length;
    drive(g, REG.stranger.lantern_sprite(g, p, g.inst('lantern_sprite')), (d) => (d.prompt.includes('提灯精灵') ? String(q.seat) : undefined));
    expect(g.s.adventure).toHaveLength(n - 1);
    expect(g.s.decks[`lantern${q.seat}`]).toEqual(['cairn_caretaker']);
    // 只有查看的人在日志里看到牌名
    expect(g.s.log.filter((e) => e.t.includes('石冢守墓人')).every((e) => e.to === p.seat)).toBe(true);
    g.s.turn++;
    drive(g, bm.turnStart(g, q));
    expect(g.s.adventure[g.s.adventure.length - 1]).toBe('cairn_caretaker');
    expect(g.s.decks[`lantern${q.seat}`]).toBeUndefined();
  });

  it('盗墓贼：先抽冒险弃牌堆顶的牌，其余照常从牌堆抽（每回合一次）', () => {
    const g = newGame();
    const p = g.s.players[0];
    g.s.active = p.seat;
    p.char = 'grave_robber';
    g.s.advDiscard.push('cairn_caretaker');
    const n = g.s.adventure.length;
    drive(g, drawCards(g, p, 2), (d) => (d.prompt.includes('盗墓贼') ? 'yes' : undefined));
    const ids = g.s.spaces[p.space].cards.map((c) => c.id);
    expect(ids).toContain('cairn_caretaker');
    expect(g.s.adventure.length).toBeLessThanOrEqual(n - 1);
    expect(g.s.ext[`robber${p.seat}`]).toBe(g.s.turn);
  });

  it('末日预言者：抽到不是敌人也不是事件的牌可以多抽 1 张（每回合一次）', () => {
    const g = newGame();
    const p = g.s.players[0];
    g.s.active = p.seat;
    p.char = 'doomsayer';
    g.s.adventure.push('swamp_creature', 'cairn_caretaker');
    drive(g, drawCards(g, p, 1), (d) => (d.prompt.includes('末日预言者') ? 'yes' : undefined));
    expect(g.s.spaces[p.space].cards.map((c) => c.id)).toEqual(['cairn_caretaker', 'swamp_creature']);
    expect(g.s.ext[`doom${p.seat}`]).toBe(g.s.turn);
  });
});

describe('血月：持光者结局', () => {
  const lb = () => newGame('end_lightbearers');

  it('阵营始终善良：要改变阵营时改为失去 1 条生命', () => {
    const g = lb();
    const p = g.s.players[0];
    expect(g.setAlign(p, 'evil')).toBe(false);
    expect(p.align).toBe('good');
    drive(g, bm.turnEnd(g, p));
    expect(p.lives).toBe(4);
  });

  it('相遇时自由交换物品；不能互相攻击', () => {
    const g = lb();
    const [a, b] = g.s.players;
    const sword = g.inst('p_sword');
    a.objects.push(sword);
    expect(bm.pvpMenu(g, a, b).some((o) => o.v === 'bm:swap')).toBe(true);
    let step = 0;
    drive(g, bm.pvpAction(g, a, b, 'bm:swap'), (d) => (d.seat === a.seat ? (step++ === 0 ? `a:${sword.uid}` : 'done') : undefined));
    expect(b.objects).toContain(sword);
    expect(a.objects).not.toContain(sword);
    // AI 自己交换也会结束
    drive(g, bm.pvpAction(g, a, b, 'bm:swap'));
  });

  it('同格的角色战斗时把力量值相加', () => {
    const g = lb();
    const [a, b, c] = g.s.players;
    b.space = a.space;
    c.space = 'o9';
    const opt = bm.fightMenu(g, a, false, { name: '测试怪', value: 3, psychic: false }, []).find((o) => o.v === 'bm:light');
    // 精灵力量 3：只有同格的 b
    expect(opt?.label).toContain('+3');
  });
});

describe('血月：整局', () => {
  it('AI 不会卡在新加的决策上：每个回合的决策数有限，对局一直往前走（随机结局 / 持光者）', () => {
    for (const [seed, ending] of [[31, 'random'], [32, 'end_lightbearers'], [33, 'command'], [34, 'random'], [35, 'end_lightbearers'], [36, 'command']] as const) {
      const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', 'blood_moon'], ending, endingHidden: seed === 34 }, seats: seats(4), v: ENGINE_VERSION });
      let turn = 0;
      let steps = 0;
      // AI 的启发式偶尔会两人互耗（在王冠上谕令术 vs 治疗）一直不结束，这不算卡住；只要求回合在推进
      for (let i = 0; i < 20000 && !g.over; i++) {
        const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
        expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
        if (g.s.turn !== turn) [turn, steps] = [g.s.turn, 0];
        expect(++steps, `seed ${seed} turn ${turn}`).toBeLessThan(400);
      }
      expect(g.over || g.s.turn > 500, `seed ${seed}`).toBe(true);
    }
  }, 60000);
});

