// 龙：王冠挑战（Challenge for the Crown）的塔底 / 塔顶是独立的格子（rulings G12）
import { describe, expect, it } from 'vitest';
import { EndTurn, Game, GameOver, ENGINE_VERSION, Moved, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision } from '../src/engine/types';
import { PLAIN, SPACE, TOWER_BASE, TOWER_TOP } from '../src/data';
import { REG } from '../src/engine/registry';
import { encounterPhase } from '../src/engine/encounter';
import { turn } from '../src/engine/turn';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

function ready(variants: string[] = ['dragonChallenge'], seed = 51): Game {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', 'dragon'], variants, charPick: 'random' }, seats: seats(3), v: ENGINE_VERSION });
  for (let i = 0; i < 400 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  return g;
}
function drive(g: Game, gen: Gen<unknown>, pick: (d: Decision) => string | undefined = () => undefined): { thrown?: unknown; asked: Decision[] } {
  const asked: Decision[] = [];
  let input: string[] | undefined;
  for (let i = 0; i < 600; i++) {
    let r: IteratorResult<Decision[], unknown>;
    try {
      r = gen.next(input as string[]);
    } catch (e) {
      return { thrown: e, asked };
    }
    if (r.done) return { asked };
    asked.push(...r.value);
    input = r.value.map((d) => pick(d) ?? aiChoose(g, d));
  }
  throw new Error('决策太多，可能卡住了');
}
/** 当前行动的角色：清空装备，摆到某格 */
function place(g: Game, space: string, str = 0, craft = 0) {
  const p = g.cur;
  Object.assign(p, { char: 'warrior', space, objects: [], followers: [], spells: [], trophies: [], str, craft, lives: 5, fate: 0, toad: 0, miss: 0, tokens: {} });
  g.s.ext.dsleep = [];
  return p;
}
const dragonHooks = () => REG.hooks.find((h) => h.innerMove)!;

describe('王冠挑战：塔底 / 塔顶独立成格', () => {
  it('塔底、塔顶有自己的格子，开局就在版图上', () => {
    const g = ready();
    expect(SPACE[TOWER_BASE]).toMatchObject({ region: 'inner', name: '危难平原（塔底）' });
    expect(SPACE[TOWER_TOP]).toMatchObject({ region: 'inner', name: '谕令王冠（塔顶）' });
    expect(g.s.spaces[TOWER_BASE]).toBeDefined();
    expect(g.s.spaces[TOWER_TOP]).toBeDefined();
  });

  it('走到主版图的谕令王冠：移到塔底（不和主版图的危难平原共用），不算抵达王冠', () => {
    const g = ready();
    const p = place(g, 'crown');
    g.s.crownReached = true;
    const r = drive(g, REG.ending.dragon_overlay.crownArrive!(g, p));
    expect(r.thrown).toBeInstanceOf(Moved);
    expect(p.space).toBe(TOWER_BASE);
    expect(p.space).not.toBe(PLAIN);
    expect(g.s.crownReached).toBe(false);
  });

  it('在塔底选择离开：回到主版图的危难平原，之后照常走主版图内域', () => {
    const g = ready();
    const p = place(g, TOWER_BASE);
    drive(g, dragonHooks().innerMove!(g, p), (d) => (d.prompt.includes('向上攀登') ? 'no' : undefined));
    expect(p.space).toBe(PLAIN);
    // 主版图的危难平原不再被当成塔底
    expect(drive(g, dragonHooks().innerMove!(g, p)).asked.length).toBe(0);
  });

  it('在塔里攀登：从塔底往上走，塔里的龙牌在回合结束时弃掉，主版图危难平原不受影响', () => {
    const g = ready();
    const p = place(g, TOWER_BASE, 30, 30);
    g.s.spaces[PLAIN].cards = [g.inst('wolf')];
    drive(g, dragonHooks().innerMove!(g, p), (d) => (d.prompt.includes('向上攀登') ? 'yes' : d.tag === 'fight' ? 'roll' : undefined));
    expect(/^dt([1-9]|1[0-5])$/.test(p.space)).toBe(true);
    for (const h of REG.hooks) if (h.turnEnd) drive(g, h.turnEnd(g, p));
    expect(g.s.spaces[PLAIN].cards.map((c) => c.id)).toEqual(['wolf']);
  });

  it('登上塔顶：立即与龙王对决，这时才算抵达谕令王冠', () => {
    const g = ready();
    const p = place(g, 'dt14', 40, 40);
    g.s.crownReached = false;
    // 第 14 格攀登后到塔顶，落地遭遇就是对决
    const climb = drive(g, dragonHooks().innerMove!(g, p), (d) => (d.tag === 'fight' ? 'roll' : undefined));
    expect(climb.thrown).toBeUndefined();
    expect(p.space).toBe(TOWER_TOP);
    const r = drive(g, encounterPhase(g, p), (d) => (d.tag === 'fight' ? 'roll' : undefined));
    expect(r.thrown).toBeInstanceOf(GameOver);
    expect(g.s.crownReached).toBe(true);
    expect(g.s.ext.kingFought).toBe(true);
  });

  it('在塔顶开始回合：再次与龙王对决（平局 / 落败后留在塔顶）', () => {
    const g = ready();
    const p = place(g, TOWER_TOP, 0, 0);
    g.d6 = () => 1;
    const r = drive(g, turn(g, p), (d) => (d.tag === 'fight' ? 'roll' : undefined));
    expect(r.thrown === undefined || r.thrown instanceof EndTurn).toBe(true);
    expect(r.asked.some((d) => d.prompt.includes('对决'))).toBe(true);
    if (p.char) expect(p.space).toBe(TOWER_TOP);
  });

  it('覆盖板模式（不开王冠挑战）照旧：塔底就是 i0，塔顶就是谕令王冠', () => {
    const g = ready(['dragonTower']);
    const p = place(g, 'dt14', 40, 40);
    drive(g, dragonHooks().innerMove!(g, p), (d) => (d.tag === 'fight' ? 'roll' : undefined));
    expect(p.space).toBe('crown');
  });
});

describe('王冠挑战：整局 AI 自对弈', () => {
  it('龙 + 王冠挑战（含快速规则）能跑完；没人同时出现在主版图王冠和塔上', () => {
    let tower = 0;
    for (const seed of [81, 82, 83]) {
      const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', 'dragon'], variants: ['dragonChallenge'], trophy: 5, bonusStat: true }, seats: seats(3), v: ENGINE_VERSION });
      for (let i = 0; i < 120000 && !g.over; i++) {
        const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
        expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
        for (const p of g.s.players) if (/^dt\d/.test(p.space)) tower++;
      }
      expect(g.over).toBe(true);
      // 王冠挑战下击败龙王只会发生在塔顶
      if (/龙王/.test(g.s.winReason ?? '')) expect(g.s.players[g.s.winner!].space).toBe(TOWER_TOP);
    }
    expect(tower).toBeGreaterThan(0);
  });
});
