// 收割者逐张核对：补上 / 改正的效果
import { describe, expect, it } from 'vitest';
import { EndTurn, ENGINE_VERSION, Game, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision } from '../src/engine/types';
import { REG, type Hooks } from '../src/engine/registry';
import { characterBattle, fightCreature, rerollDie } from '../src/engine/combat';
import { CARD } from '../src/data';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

function newGame(seed = 5) {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', 'reaper'] }, seats: seats(3), v: ENGINE_VERSION });
  for (let i = 0; i < 60000 && !g.over && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
  }
  for (const p of g.s.players) Object.assign(p, { char: 'elf', align: 'neutral', space: 'o1', str: 0, craft: 0, lives: 5, fate: 0, gold: 0, objects: [], followers: [], spells: [], trophies: [], toad: 0, ditched: [], cast: 0, castMax: 1 });
  g.s.active = 0;
  return g;
}

function drive<T>(g: Game, gen: Gen<T>, pick: (d: Decision) => string | undefined = () => undefined): T | undefined {
  try {
    let r = gen.next(undefined as never);
    for (let i = 0; i < 500 && !r.done; i++) r = gen.next(r.value.map((d) => pick(d) ?? aiChoose(g, d)));
    if (!r.done) throw new Error('决策太多，可能卡住了');
    return r.value;
  } catch (e) {
    if (e instanceof EndTurn) return undefined;
    throw e;
  }
}
const optWith = (d: Decision, text: string) => d.options.find((o) => o.label.includes(text))?.v;
const rp = REG.hooks.find((h) => h.moveRoll && h.extraDraw) as Required<Pick<Hooks, 'turnStart' | 'spaceVisit' | 'fightMenu'>>;

describe('收割者：事件 / 陌生人 / 地点', () => {
  it('狼人：随机选出 1 名随从弃掉，然后以力量 3 攻击你', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.followers = [g.inst('mule'), g.inst('maiden'), g.inst('guide')];
    const prompts: string[] = [];
    drive(g, REG.event.werewolf(g, p, g.inst('werewolf'), false), (d) => {
      prompts.push(d.prompt);
      return undefined;
    });
    expect(p.followers).toHaveLength(2);
    expect(prompts.some((x) => x.includes('狼人'))).toBe(true);
  });

  it('魔术师：可以只换一部分获得的力量 / 技巧', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.str = 3;
    const c = g.inst('magician');
    g.s.spaces[p.space].cards.push(c);
    drive(g, REG.stranger.magician(g, p, c), (d) => optWith(d, '把 2 点获得的力量换成技巧'));
    expect(p.str).toBe(1);
    expect(p.craft).toBe(2);
  });

  it('竞技场：允许灵能攻击的角色（黑暗教徒）可以选灵能战斗', () => {
    const g = newGame();
    const [p, q] = g.s.players;
    p.char = 'dark_cultist';
    q.space = 'o3';
    const c = g.inst('arena');
    g.s.spaces[p.space].cards.push(c);
    const opts: string[] = [];
    drive(g, REG.place.arena(g, p, c), (d) => {
      if (d.seat === p.seat && d.tag === 'pvp') opts.push(...d.options.map((o) => o.label));
      if (d.seat === p.seat && d.tag === 'choice' && d.prompt.includes('竞技场')) return String(q.seat);
      return undefined;
    });
    expect(q.space).toBe(p.space);
    expect(opts.some((x) => x.includes('灵能攻击'))).toBe(true);
  });
});

describe('收割者：敌人', () => {
  it('捕猎者：掷骰不高于技巧时可以选择照常战斗（照常掷攻击骰）', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.craft = 20;
    const c = g.inst('trapper');
    const r = drive(g, REG.enemy.trapper.before!(g, p, c, { name: '捕猎者', value: 2, psychic: false, cards: [c] }), (d) => (d.prompt.includes('捕猎者') && d.tag === 'yesno' ? 'no' : undefined));
    expect(r).toBeUndefined();
    expect(REG.enemy.trapper.noRollIf!(g, p)).toBe(false);
  });

  it('捕猎者：掷骰高于技巧时必须战斗，且不能掷攻击骰', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.toad = 1; // 蟾蜍技巧 1，2 颗骰总高于它
    const c = g.inst('trapper');
    const r = drive(g, REG.enemy.trapper.before!(g, p, c, { name: '捕猎者', value: 2, psychic: false, cards: [c] }));
    expect(r).toBeUndefined();
    expect(REG.enemy.trapper.noRollIf!(g, p)).toBe(true);
  });

  it('缠魂：拜访礼拜堂时必须弃掉（不再询问）', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.followers = [g.inst('haunt')];
    let asked = 0;
    drive(g, rp.spaceVisit(g, p, 'chapel'), () => {
      asked++;
      return undefined;
    });
    expect(asked).toBe(0);
    expect(p.followers).toHaveLength(0);
  });
});

describe('收割者：物品 / 随从', () => {
  it('支配之杖：奴役遭遇的敌人，之后的战斗可以派它助战；杖随之弃掉', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.align = 'evil';
    p.objects = [g.inst('staff_of_mastery')];
    const e = g.inst('gargoyle');
    g.s.spaces[p.space].cards.push(e);
    const foe = { name: '石像鬼', value: 5, psychic: false, cards: [e], rule: REG.enemy[e.id] };
    const r = drive(g, fightCreature(g, p, foe, {}), (d) => optWith(d, '支配之杖'));
    expect(r).toBe('evade');
    expect(p.objects).toHaveLength(0);
    expect(p.followers.map((f) => f.id)).toEqual(['gargoyle']);
    expect(p.followers[0].raised).toBe(true);
    expect(g.s.spaces[p.space].cards).not.toContain(e);
    // 下一场战斗菜单里能派它助战
    const labels: string[] = [];
    drive(g, fightCreature(g, p, { name: '测试怪', value: 1, psychic: false }, {}), (d) => {
      if (d.tag === 'fight') labels.push(...d.options.map((o) => o.label));
      return undefined;
    });
    expect(labels.some((x) => x.includes('石像鬼') && x.includes('+5'))).toBe(true);
  });

  it('善良角色不能持有支配之杖', () => {
    expect(CARD['staff_of_mastery'].mods?.forbid).toBe('good');
  });

  it('窃命刃 / 战马 / 屠魔者：角色对角色同样生效', () => {
    const g = newGame();
    const [p, q] = g.s.players;
    q.space = p.space;
    p.str = 60;
    p.objects = [g.inst('fate_stealer')];
    q.followers = [g.inst('warhorse'), g.inst('fiend_slayer')];
    drive(g, characterBattle(g, p, q, false), (d) => (d.seat === p.seat && d.tag === 'reward' ? 'life' : undefined));
    expect(q.lives).toBe(4);
    expect(p.fate).toBe(1);
    expect(q.followers).toHaveLength(0);
  });

  it('命运宝珠：花命运重掷时可以选择不用', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.objects = [g.inst('orb_of_destiny')];
    let asked = false;
    drive(g, rerollDie(g, p), (d) => {
      if (d.prompt.includes('命运宝珠')) {
        asked = true;
        return 'no';
      }
      return undefined;
    });
    expect(asked).toBe(true);
    expect(p.objects).toHaveLength(1);
  });
});

describe('收割者：法术', () => {
  it('暗影斗篷：施放后直到自己下回合开始，都可以回避生物和角色', () => {
    const g = newGame();
    const [p, q] = g.s.players;
    p.spells = [g.inst('cloak_of_shadows')];
    const r = drive(g, fightCreature(g, p, { name: '测试怪', value: 9, psychic: false }, {}), (d) => (d.tag === 'fight' ? optWith(d, '暗影斗篷') : undefined));
    expect(r).toBe('evade');
    expect(p.spells).toHaveLength(0);
    // 同一回合的下一场：不用再施法
    const r2 = drive(g, fightCreature(g, p, { name: '测试怪', value: 9, psychic: false }, {}), (d) => (d.tag === 'fight' ? optWith(d, '暗影斗篷仍有效') : undefined));
    expect(r2).toBe('evade');
    // 别人回合攻击他：也能回避
    const menu = REG.hooks.flatMap((h) => h.evadeMenu?.(g, p, q) ?? []);
    expect(menu.some((o) => o.v === 'rp:cloak')).toBe(true);
    // 自己的下回合开始时失效
    drive(g, rp.turnStart(g, p));
    expect(REG.hooks.flatMap((h) => h.evadeMenu?.(g, p, q) ?? []).some((o) => o.v === 'rp:cloak')).toBe(false);
  });

  it('祝福、致富（随时对自己施放）：移动后也能施放', () => {
    expect(REG.spell.blessed.when).toContain('afterMove');
    expect(REG.spell.enrich.when).toContain('afterMove');
  });
});
