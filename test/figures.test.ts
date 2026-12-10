// 地图事件对手 / 格子人物的形象：引擎把形象 id 带给界面（Foe.art → FightSideInfo.art，Game.meet → Decision.npc，Option.npc）
import { describe, expect, it } from 'vitest';
import { EndTurn, Game, ENGINE_VERSION, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision } from '../src/engine/types';
import { spaceEffect } from '../src/engine/encounter';
import { fightCreature } from '../src/engine/combat';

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


describe('形象', () => {
  it('村庄的菜单每一项带人物形象，找神秘人掷骰时的询问也带', () => {
    const g = newGame();
    const p = g.cur;
    Object.assign(p, { space: 'o0', gold: 3, lives: 2 });
    const { asked } = drive(g, spaceEffect(g, p, 'village'), (d) => (d.prompt.startsWith('村庄') ? 'mystic' : undefined));
    const menu = asked.find((d) => d.prompt.startsWith('村庄'))!;
    expect(menu.options.find((o) => o.v === 'mystic')?.npc).toBe('dz_village_mystic');
    expect(menu.options.find((o) => o.v === 'healer')?.npc).toBe('healer');
    expect(menu.npc).toBeUndefined();
    const after = asked.slice(asked.indexOf(menu) + 1).filter((d) => d.seat === p.seat);
    for (const d of after) expect(d.npc).toBe('dz_village_mystic');
    expect(g.npc).toBeNull();
  });
  it('不是冒险牌的对手：战斗记录里带上形象 id', () => {
    const g = newGame();
    const p = g.cur;
    drive(g, fightCreature(g, p, { name: '哨兵', value: 9, psychic: false, art: 'sentinel' }, {}));
    const e = [...g.s.log].reverse().find((x) => x.fight);
    expect(e?.fight?.b.art).toBe('sentinel');
    expect(e?.fight?.b.card).toBeUndefined();
  });
  it('礼拜堂（善良）的询问带牧师形象', () => {
    const g = newGame();
    const p = g.cur;
    Object.assign(p, { space: 'o6', align: 'good', lives: 2 });
    const { asked } = drive(g, spaceEffect(g, p, 'chapel'));
    expect(asked.filter((d) => d.seat === p.seat).every((d) => d.npc === 'priest')).toBe(true);
    expect(asked.length).toBeGreaterThan(0);
  });
});
