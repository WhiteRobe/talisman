// 龙：逐张核对后补上 / 改正的效果
import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type CardInst, type Decision, type FightInfo } from '../src/engine/types';
import { REG } from '../src/engine/registry';
import { characterBattle, enemyValue, fightCreature } from '../src/engine/combat';
import { fightGroup, pray } from '../src/engine/encounter';
import { strength } from '../src/engine/stats';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

function ready(variants: string[] = [], seed = 51, ending = 'command'): Game {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', 'dragon'], variants, ending, charPick: 'random' }, seats: seats(3), v: ENGINE_VERSION });
  for (let i = 0; i < 400 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  return g;
}
function reset(g: Game) {
  for (const p of g.s.players) Object.assign(p, { char: 'dwarf', objects: [], followers: [], spells: [], trophies: [], str: 0, craft: 0, lives: 5, fate: 0, dark: 0, toad: 0, miss: 0, space: 'o1', tokens: {}, enslaved: false });
  g.s.ext.dsleep = [];
  g.s.ext.dscales = {};
}
function drive<T>(g: Game, gen: Gen<T>, pick: (d: Decision) => string | undefined = () => undefined): { value?: T; thrown?: unknown; asked: Decision[] } {
  const asked: Decision[] = [];
  let input: string[] | undefined;
  for (let i = 0; i < 400; i++) {
    let r: IteratorResult<Decision[], T>;
    try {
      r = gen.next(input as string[]);
    } catch (e) {
      return { thrown: e, asked };
    }
    if (r.done) return { value: r.value, asked };
    asked.push(...r.value);
    input = r.value.map((d) => pick(d) ?? aiChoose(g, d));
  }
  throw new Error('决策太多，可能卡住了');
}
function fixDice(g: Game, list: number[]) {
  const q = [...list];
  g.d6 = () => (q.length ? q.shift()! : 3);
}
const lastFight = (g: Game) => [...g.s.log].reverse().find((l) => l.fight)!.fight as FightInfo;
const roll = (d: Decision) => (d.tag === 'fight' ? 'roll' : undefined);
function fightHere(g: Game, id: string, psychic = false, pick: (d: Decision) => string | undefined = roll) {
  const p = g.s.players[0];
  const c: CardInst = { uid: g.s.uid++, id };
  g.s.spaces[p.space].cards = [c];
  return { c, r: drive(g, fightGroup(g, p, [c], psychic, { blocked: false }), pick) };
}
const hooks = () => REG.hooks.find((h) => h.innerMove && h.noEvade)!;

describe('龙：逐张核对', () => {
  it('龙王结局：5–6 落败只失去生命、回合结束，不遭受龙怒；龙鳞不算匹配', () => {
    const g = ready(['dragonNoOverlay'], 51, 'end_dragon_king');
    reset(g);
    const p = g.s.players[0];
    p.space = 'crown';
    p.followers.push({ uid: 9001, id: 'mule' });
    p.objects.push({ uid: 9002, id: 'p_sword' });
    p.spells.push({ uid: 9003, id: 'healing' });
    p.tokens = { scale_varthrax: 3, scale_cadorus: 3, scale_grilipus: 3 };
    fixDice(g, [5, 1, 6]); // 龙王表 5、攻击骰 1、龙王 6
    const r = drive(g, REG.ending.end_dragon_king.crownTurn!(g, p), (d) => (d.prompt.includes('力量还是技巧') ? 'str' : roll(d)));
    expect((r.thrown as Error)?.constructor?.name).toBe('EndTurn');
    expect(p.lives).toBe(4);
    expect([p.followers.length, p.objects.length, p.spells.length]).toEqual([1, 1, 1]);
    expect(lastFight(g).a.base).toBe(strength(g.s, p, { battle: true })); // 没有龙鳞加成
  });

  it('龙王结局：龙王的生命单独记，王冠上没人时恢复', () => {
    const g = ready(['dragonNoOverlay'], 51, 'end_dragon_king');
    reset(g);
    const p = g.s.players[0];
    p.space = 'crown';
    p.str = 12 - strength(g.s, p, { battle: true }) - 4; // 攻击基数 8
    fixDice(g, [6, 6, 1, 1, 6]); // 5–6：赢一次（6 对 1），再战落败（1 对 6）
    drive(g, REG.ending.end_dragon_king.crownTurn!(g, p), (d) => (d.prompt.includes('力量还是技巧') ? 'str' : roll(d)));
    expect(g.s.ext.endKingLives).toBe(4);
    p.space = 'o1';
    drive(g, REG.ending.end_dragon_king.turnStart!(g, p));
    expect(g.s.ext.endKingLives).toBe(5);
  });

  it('群龙领域：抽到有力量的敌人，瓦斯拉克斯牌堆顶牌放到冒险牌堆顶；杀死龙牌敌人从池里收龙鳞', () => {
    const g = ready(['dragonNoOverlay'], 51, 'end_domain_of_dragons');
    reset(g);
    const p = g.s.players[0];
    const v = g.s.decks.varthrax;
    const top = v[v.length - 1];
    const h = hooks();
    drive(g, h.afterDraw!(g, p, [{ uid: 9101, id: 'wolf' }]));
    expect(g.s.adventure[g.s.adventure.length - 1]).toBe(top);
    expect(v.length).toBe(55);
    // 物品 → 卡多鲁斯
    const ct = g.s.decks.cadorus[g.s.decks.cadorus.length - 1];
    h.drewCard!(g, p, { uid: 9102, id: 'p_sword' });
    expect(g.s.adventure[g.s.adventure.length - 1]).toBe(ct);
    // 杀死龙牌敌人：收 1 枚匹配的龙鳞
    p.str = 20;
    const poolBefore = (g.s.ext.dpool as string[]).filter((t) => t === 'scale:varthrax').length;
    fixDice(g, [6, 1]);
    fightHere(g, 'brimstone_wyvern');
    drive(g, h.turnEnd!(g, p));
    expect(p.tokens?.scale_varthrax).toBe(1);
    expect((g.s.ext.dpool as string[]).filter((t) => t === 'scale:varthrax').length).toBe(poolBefore - 1);
  });

  it('火焰巫师：炎爆无效时这次战斗不能掷攻击骰', () => {
    const g = ready();
    reset(g);
    const p = g.s.players[0];
    p.char = 'fire_wizard';
    fixDice(g, [1, 2]); // 炎爆 1 + 技巧 4 = 5 ≤ 8；青铜龙掷 2
    fightHere(g, 'bronze_dragon_g', false, (d) => (d.tag === 'fight' ? (d.options.some((o) => o.v === 'dg:blast') ? 'dg:blast' : 'roll') : undefined));
    const f = lastFight(g);
    expect((f.a.roll ?? []).filter((x) => x > 0)).toEqual([]);
    expect(f.result).toBe('lose');
  });

  it('火焰巫师：炎爆也能对角色用，超过他的力量就让他失去 1 条生命', () => {
    const g = ready();
    reset(g);
    const [a, b] = g.s.players;
    a.char = 'fire_wizard';
    a.space = b.space = 'o1';
    fixDice(g, [6]); // 6 + 4 = 10 > 矮人力量 3
    drive(g, characterBattle(g, a, b, false), (d) => (d.tag === 'fight' && d.seat === a.seat && d.options.some((o) => o.v === 'dg:blast') ? 'dg:blast' : roll(d)));
    expect(b.lives).toBe(4);
    expect(a.lives).toBe(5);
  });

  it('屠龙勇士：不能回避龙（别的敌人照常）', () => {
    const g = ready();
    reset(g);
    const p = g.s.players[0];
    p.char = 'elf';
    p.space = 'o3'; // 树林里精灵可以回避
    const seen: Decision[] = [];
    const fight = (id: string, dragon: boolean) => {
      seen.length = 0;
      fixDice(g, [6, 1]);
      drive(g, fightCreature(g, p, { name: id, value: 2, psychic: false, cards: [{ uid: g.s.uid++, id }], dragon }, {}), (d) => {
        seen.push(d);
        return roll(d);
      });
      return seen.some((d) => d.tag === 'fight' && d.options.some((o) => o.v === 'evade'));
    };
    expect(fight('red_dragon', true)).toBe(true);
    p.followers.push({ uid: 9201, id: 'wyrm_slayer' });
    expect(fight('red_dragon', true)).toBe(false);
    expect(fight('wolf', false)).toBe(true);
  });

  it('龙形挂饰：弃 1 枚龙鳞回避龙，本回合再遇到龙直接回避', () => {
    const g = ready();
    reset(g);
    const p = g.s.players[0];
    p.objects.push({ uid: 9301, id: 'dragon_charm' });
    p.tokens = { scale_cadorus: 1 };
    const pick = (d: Decision) => (d.tag === 'fight' ? (d.options.some((o) => o.v === 'dg:charm') ? 'dg:charm' : 'roll') : undefined);
    const r1 = drive(g, fightCreature(g, p, { name: '红龙', value: 9, psychic: false, cards: [{ uid: 9302, id: 'red_dragon' }], dragon: true }, {}), pick);
    expect(r1.value).toBe('evade');
    expect(p.tokens.scale_cadorus).toBe(0);
    const r2 = drive(g, fightCreature(g, p, { name: '金龙', value: 9, psychic: true, cards: [{ uid: 9303, id: 'gold_dragon' }], dragon: true }, {}), pick);
    expect(r2.value).toBe('evade');
    // 不是龙：没有这个选项
    const r3 = drive(g, fightCreature(g, p, { name: '狼', value: 2, psychic: false, cards: [{ uid: 9304, id: 'wolf' }] }, {}), (d) => {
      expect(d.tag === 'fight' && d.options.some((o) => o.v === 'dg:charm')).toBe(false);
      return roll(d);
    });
    expect(r3.value).not.toBe('evade');
  });

  it('龙形挂饰：刚完成移动时把本区域 1 枚龙鳞拉到脚下（每轮一次）', () => {
    const g = ready();
    reset(g);
    const p = g.s.players[0];
    p.objects.push({ uid: 9311, id: 'dragon_charm' });
    g.s.ext.dscales = { o5: 'grilipus' };
    drive(g, hooks().afterMove!(g, p), (d) => (d.prompt.includes('龙形挂饰') ? 'o5' : undefined));
    expect(g.s.ext.dscales).toEqual({ o1: 'grilipus' });
    g.s.ext.dscales = { o5: 'grilipus' };
    const r = drive(g, hooks().afterMove!(g, p));
    expect(r.asked).toHaveLength(0);
  });

  it('龙火颅骨：掷出攻击骰后弃掉它，自动获胜', () => {
    const g = ready();
    reset(g);
    const p = g.s.players[0];
    p.objects.push({ uid: 9401, id: 'dragonfire_skull' });
    fixDice(g, [1, 6]);
    fightHere(g, 'bronze_dragon_g', false, (d) => (d.prompt.includes('龙火颅骨') ? 'yes' : roll(d)));
    expect(lastFight(g).result).toBe('win');
    expect(p.objects).toHaveLength(0);
    expect(p.trophies.map((t) => t.id)).toContain('bronze_dragon_g');
  });

  it('求战者：掷骰移动途经有敌人的格子可以停下', () => {
    const g = ready();
    reset(g);
    const p = g.s.players[0];
    p.followers.push({ uid: 9501, id: 'battle_seeker' });
    g.s.spaces.o3.cards = [{ uid: 9502, id: 'wolf' }];
    const ds = hooks().moreDests!(g, p, 4).map((d) => d.space);
    expect(ds).toContain('o3');
    p.followers = [];
    expect(hooks().moreDests!(g, p, 4)).toHaveLength(0);
  });

  it('龙魂：可以把牌上的龙鳞放回本区域没有龙鳞的格子', () => {
    const g = ready();
    reset(g);
    const p = g.s.players[0];
    const c: CardInst = { uid: 9601, id: 'dragon_spirits', held: ['cadorus'] };
    g.s.spaces.o1.cards = [c];
    drive(g, REG.stranger.dragon_spirits(g, p, c), (d) => (d.prompt === '龙魂：要做什么？' ? 'put' : d.prompt.includes('放到哪一格') ? 'o7' : undefined));
    expect((g.s.ext.dscales as Record<string, string>).o7).toBe('cadorus');
    expect(c.held).toBeUndefined();
    // 也可以不用
    g.s.ext.dscales = { o2: 'varthrax' };
    drive(g, REG.stranger.dragon_spirits(g, p, c), (d) => (d.prompt === '龙魂：要做什么？' ? 'none' : undefined));
    expect(g.s.ext.dscales).toEqual({ o2: 'varthrax' });
  });

  it('飞龙法杖只能奴役有力量的龙，支配王冠只能奴役有技巧的龙', () => {
    const g = ready();
    reset(g);
    const p = g.s.players[0];
    p.objects.push({ uid: 9701, id: 'wyvern_staff' });
    const r = drive(g, hooks().beforeFight!(g, p, { uid: 9702, id: 'gold_dragon' }));
    expect(r.asked.some((d) => d.prompt.includes('飞龙法杖'))).toBe(false);
    const r2 = drive(g, hooks().beforeFight!(g, p, { uid: 9703, id: 'red_dragon' }), () => 'no');
    expect(r2.asked.some((d) => d.prompt.includes('飞龙法杖'))).toBe(true);
  });

  it('翠绿祭坛：格里利普斯是龙王时可以加 0–3，按结果好坏选', () => {
    const g = ready();
    reset(g);
    const p = g.s.players[0];
    g.s.ext.dragonKing = 'grilipus';
    g.s.ext.verdant = p.seat;
    // 2 颗骰掷 2、2 = 4：+3 → 7（+1 → 5 反而更糟）
    fixDice(g, [2, 2]);
    const r = drive(g, pray(g, p, 'temple'));
    const q = r.asked.find((d) => d.prompt.includes('翠绿祭坛'))!;
    expect(q.options.map((o) => o.v)).toEqual(['0', '1', '2', '3']);
    expect(aiChoose(g, q)).not.toBe('1');
  });

  it('牛头人：没掷移动骰的回合不能冲撞（不沿用别人的移动骰）', () => {
    const g = ready();
    reset(g);
    const p = g.s.players[g.s.active];
    p.char = 'minotaur';
    g.s.ext.minoRoll = { seat: (p.seat + 1) % 3, turn: g.s.turn, n: 6 };
    const foe = { name: '狼', value: 2, psychic: false, cards: [{ uid: 9801, id: 'wolf' }] };
    expect(hooks().fightBonus!(g, p, false, foe)).toBe(0);
    g.s.ext.minoRoll = { seat: p.seat, turn: g.s.turn, n: 5 };
    expect(hooks().fightBonus!(g, p, false, foe)).toBe(5);
  });

  it('龙翼飞行者：只在拜访后的下一回合有效', () => {
    const g = ready();
    reset(g);
    const p = g.s.players[0];
    g.s.ext[`flyer${p.seat}`] = g.s.turn - 1;
    drive(g, hooks().turnEnd!(g, p));
    expect(g.s.ext[`flyer${p.seat}`]).toBeUndefined();
    g.s.ext[`flyer${p.seat}`] = g.s.turn;
    drive(g, hooks().turnEnd!(g, p));
    expect(g.s.ext[`flyer${p.seat}`]).toBe(g.s.turn);
  });

  void enemyValue;
});
