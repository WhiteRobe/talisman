// 火焰之地逐张核对：卡面文字与实现一致性的补充测试
import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION, Moved, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision, type GameOptions, type Player } from '../src/engine/types';
import { REG } from '../src/engine/registry';
import { resolveCards } from '../src/engine/encounter';
import { CARD } from '../src/data';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));
const FL = REG.hooks.find((h) => h.pickupMenu)!;
const burnt = (g: Game) => g.s.ext.burnt as string[];

function setup(seed = 1, extra: Partial<GameOptions> = {}) {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', 'firelands'], ...extra }, seats: seats(3), v: ENGINE_VERSION });
  for (let i = 0; i < 2000 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  for (const p of g.s.players) Object.assign(p, { objects: [], followers: [], spells: [], trophies: [], cast: 0, castMax: 5, miss: 0, toad: 0, quest: null });
  for (const st of Object.values(g.s.spaces)) st.cards = [];
  return g;
}
function prep(g: Game, seat: number, char: string, space: string): Player {
  const p = g.s.players[seat];
  Object.assign(p, { char, space, objects: [], followers: [], spells: [], trophies: [], lives: 4, fate: 3, gold: 3, str: 0, craft: 0, cast: 0, castMax: 5, toad: 0, align: 'neutral', alignTurn: -1 });
  return p;
}
/** script 里的选项按顺序优先使用（当前决策里有就用），其余交给 AI；seen 记录所有决策 */
function drive<T>(g: Game, gen: Gen<T>, script: string[] = [], seen: Decision[] = []): T {
  let r = gen.next(undefined as never);
  for (let i = 0; i < 500 && !r.done; i++) {
    r = gen.next(r.value.map((d: Decision) => {
      seen.push(d);
      return script.length && d.options.some((o) => o.v === script[0]) ? script.shift()! : aiChoose(g, d);
    }));
  }
  if (!r.done) throw new Error('生成器没有结束');
  return r.value;
}
function dice(g: Game, list: number[]) {
  const q = [...list];
  g.d6 = () => q.shift() ?? 3;
}

describe('火焰之地核对：随从与物品', () => {
  it('海老人：失去力量还是技巧由持有者选', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    Object.assign(p, { str: 2, craft: 2 });
    p.followers = [g.inst('old_man_of_the_sea')];
    const seen: Decision[] = [];
    drive(g, FL.turnStart!(g, p), ['craft'], seen);
    expect(seen.some((d) => d.prompt.includes('海老人'))).toBe(true);
    expect(p.craft).toBe(1);
    expect(p.str).toBe(2);
    expect(p.followers[0].held).toEqual(['craft']);
  });

  it('余烬魔杖 / 镇尼血裔：自己挑要焚毁 / 弃掉的法术', () => {
    const g = setup();
    const p = prep(g, 0, 'jin_blooded', 'o1');
    p.craft = 3;
    const a = g.inst('crack_the_earth');
    const b = g.inst('desolation');
    p.spells = [a, b];
    p.fate = 1;
    // 镇尼血裔：命运没满时弃掉 b 换 1 点命运
    drive(g, FL.turnStart!(g, p), ['yes', String(b.uid)]);
    expect(p.spells).toContain(a);
    expect(p.spells).not.toContain(b);
    expect(p.fate).toBe(2);

    const g2 = setup();
    const q = prep(g2, 0, 'wizard', 'o1');
    q.objects = [g2.inst('wand_of_cinders')];
    const x = g2.inst('crack_the_earth');
    const y = g2.inst('desolation');
    q.spells = [x, y];
    drive(g2, FL.turnStart!(g2, q), ['yes', String(y.uid)]);
    expect(burnt(g2)).toContain('desolation');
    expect(q.spells).toContain(x);
  });

  it('炼狱之矛：只有选择夺命（对方确实失去生命）时才焚毁物品；防守方获胜也算', () => {
    const g = setup();
    const a = prep(g, 0, 'warrior', 'o1');
    const b = prep(g, 1, 'wizard', 'o1');
    b.objects = [g.inst('inferno_spear')];
    const sw = g.inst('p_sword');
    a.objects = [sw];
    // 防守方 b 战胜攻击方 a，选拿金币：不焚毁
    drive(g, FL.beforeReward!(g, b, a, false));
    drive(g, FL.turnEnd!(g, a));
    expect(a.objects).toContain(sw);
    // 选夺命：afterVictory 里焚毁
    drive(g, FL.beforeReward!(g, b, a, false));
    drive(g, FL.afterVictory!(g, b, a));
    expect(a.objects).not.toContain(sw);
    expect(burnt(g)).toContain('p_sword');
  });

  it('火域之鞭：灵能战斗夺命也焚毁随从', () => {
    const g = setup();
    const a = prep(g, 0, 'warrior', 'o1');
    const b = prep(g, 1, 'wizard', 'o1');
    a.objects = [g.inst('firelands_scourge')];
    const f = g.inst('camel');
    b.followers = [f];
    drive(g, FL.beforeReward!(g, a, b, true));
    drive(g, FL.afterVictory!(g, a, b));
    expect(b.followers).not.toContain(f);
  });

  it('苏莱曼封印、黄铜瓶：魔法物品不能用时不起作用', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    p.objects = [g.inst('suleimans_seal')];
    const e = g.inst('ifrit_invader');
    g.s.spaces.o1.cards.push(e);
    // 毁灭魔法生效中：不问封印
    (g.s as unknown as { destroyMagic: number | null }).destroyMagic = 1;
    const seen: Decision[] = [];
    expect(drive(g, FL.beforeFight!(g, p, e), [], seen)).toBeUndefined();
    expect(seen.some((d) => d.prompt.includes('苏莱曼封印'))).toBe(false);
    // 魔法可用：可以直接击败
    (g.s as unknown as { destroyMagic: number | null }).destroyMagic = null;
    expect(drive(g, FL.beforeFight!(g, p, e), ['yes'])).toBe('skip');
    expect(p.trophies).toContain(e);
  });

  it('魔法铲：内域不能用；已是丘陵 / 田野 / 平原的格子不提供', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o0');
    p.objects = [g.inst('magic_shovel')];
    expect(FL.turnMenu!(g, p).some((o) => o.v.startsWith('fl:shovel'))).toBe(true);
    p.space = 'o1'; // 田野
    expect(FL.turnMenu!(g, p).some((o) => o.v.startsWith('fl:shovel'))).toBe(false);
    p.space = 'i1';
    expect(FL.turnMenu!(g, p).some((o) => o.v.startsWith('fl:shovel'))).toBe(false);
  });
});

describe('火焰之地核对：事件、伊夫利特', () => {
  it('伊夫利特苏丹：没有能焚毁的牌时必须放火', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    g.s.spaces.o3.cards.push(g.inst('ifrit_sultan'));
    const seen: Decision[] = [];
    drive(g, FL.turnStart!(g, p), ['no'], seen);
    expect((g.s.ext.fire as Record<string, number>).o1).toBe(1);
    expect(seen.some((d) => d.prompt.includes('伊夫利特苏丹'))).toBe(false);
  });

  it('海市蜃楼：由左边的角色掷骰（进日志）并决定方向', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o5');
    prep(g, 1, 'wizard', 'o20');
    dice(g, [2]);
    let moved = false;
    try {
      drive(g, REG.event.mirage(g, p, g.inst('mirage'), false));
    } catch (e) {
      moved = e instanceof Moved;
    }
    expect(moved).toBe(true);
    expect(g.s.log.some((l) => l.t.includes('AI2 掷骰（海市蜃楼'))).toBe(true);
    expect(['o3', 'o7']).toContain(p.space);
  });

  it('英雄崛起：战胜角色不论选哪项奖励都得 1 点命运；落败失去 1 点', () => {
    const g = setup(3, { ending: 'end_a_hero_rises' });
    const a = prep(g, 0, 'warrior', 'o1');
    const b = prep(g, 1, 'wizard', 'o1');
    drive(g, FL.beforeReward!(g, a, b, false));
    expect(a.fate).toBe(4);
    // 夺命的 afterVictory 不重复给
    drive(g, FL.afterVictory!(g, a, b));
    expect(a.fate).toBe(4);
    // 战胜敌人：afterVictory（无败者）给 1 点
    drive(g, FL.afterVictory!(g, a, null));
    expect(a.fate).toBe(5);
    expect(drive(g, FL.fightResult!(g, b, 'lose', false, a))).toBe('lose');
    expect(b.fate).toBe(2);
  });

  it('裂地术：可以选已有火域标记的格子，格上角色照样失去生命', () => {
    const g = setup();
    const p = prep(g, 0, 'wizard', 'o1');
    const q = prep(g, 1, 'warrior', 'o4');
    (g.s.ext.fire as Record<string, number>).o4 = 1;
    drive(g, REG.spell.crack_the_earth.cast!(g, p, g.inst('crack_the_earth')), ['o4']);
    expect(q.lives).toBe(3);
    expect((g.s.ext.fire as Record<string, number>).o4).toBe(1);
  });
});

describe('火焰之地核对：地点', () => {
  it('献祭祭坛：加多少由你定，4–5 档在命运和生命之间选', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    const t = g.inst('cultist_of_flame'); // 力量 2
    p.trophies = [t];
    p.lives = 2;
    dice(g, [3]);
    // 掷 3，最多 +2：可取 3（无事）/ 4–5（1 命运或 1 生命）；取 5，再选生命
    drive(g, REG.place.sacrificial_altar(g, p, g.inst('sacrificial_altar')), [String(t.uid), '5', 'yes']);
    expect(p.lives).toBe(3);
    expect(p.trophies).toEqual([]);
  });

  it('大集市：遭遇完买下的牌后，大集市留在格上', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    const bz = g.inst('grand_bazaar');
    g.s.spaces.o1.cards.push(bz);
    g.s.adventure.push('ifrit_gold', 'ifrit_gold', 'scimitar', 'camel', 'mirage');
    drive(g, resolveCards(g, p, { blocked: false }), ['yes', '0', 'done']);
    expect(g.s.spaces.o1.cards).toContain(bz);
  });

  it('奇迹洞窟：抽 3 张加入此格，洞窟本身留在格上', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    const cave = g.inst('caves_of_wonder');
    g.s.spaces.o1.cards.push(cave);
    g.s.adventure.push('ifrit_raider', 'scimitar', 'nefarious_vizier');
    const n = g.s.adventure.length;
    try {
      drive(g, resolveCards(g, p, { blocked: false }));
    } catch {
      // 可能战败结束回合
    }
    expect(g.s.adventure.length).toBe(n - 3);
    expect(g.s.spaces.o1.cards).toContain(cave);
    expect(g.s.advDiscard).not.toContain('caves_of_wonder');
  });

  it('荒原：弃掉本格与相邻格其他正面朝上的冒险牌，荒原留下', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o5');
    const w = g.inst('wasteland');
    const near = g.inst('scimitar');
    const far = g.inst('camel');
    g.s.spaces.o5.cards.push(w);
    g.s.spaces.o6.cards.push(near);
    g.s.spaces.o9.cards.push(far);
    drive(g, resolveCards(g, p, { blocked: false }));
    expect(g.s.spaces.o5.cards).toContain(w);
    expect(g.s.spaces.o6.cards).not.toContain(near);
    expect(g.s.spaces.o9.cards).toContain(far);
  });
});

describe('火焰之地核对：结局与文字', () => {
  it('烈焰蔓延翻开后不能走进角落版图（只能留在外域 / 中域）', () => {
    const g = setup(1, { ending: 'end_spreading_flames', endingHidden: true, packs: ['base', 'firelands', 'dungeon'] });
    const p = prep(g, 0, 'warrior', 'o1');
    const dg = Object.keys(g.s.spaces).find((x) => !x.startsWith('o') && !x.startsWith('m') && !x.startsWith('i') && x !== 'crown')!;
    expect(FL.moveFilter!(g, p, { space: dg })).toBe(true);
    g.s.ext.noInner = true;
    expect(FL.moveFilter!(g, p, { space: dg })).toBe(false);
    expect(FL.moveFilter!(g, p, { space: 'm3' })).toBe(true);
  });

  it('喀新风弯刀：“在你的回合中限一次”', () => {
    expect(CARD.shamshir_of_khamsin.text).toContain('在你的回合中限一次');
  });
});

describe('火焰之地核对：询问期间牌不悬空', () => {
  it('军阀征召海老人：询问时海老人已经骑在背上，征召后换成被征召的随从', () => {
    const g = setup();
    const p = prep(g, 0, 'warlord', 'o1');
    const c = g.inst('old_man_of_the_sea');
    const gen = REG.onDraw.old_man_of_the_sea(g, p, c);
    let r = gen.next(undefined as never);
    expect(r.done).toBe(false);
    expect(p.followers).toContain(c);
    r = gen.next((r.value as Decision[]).map(() => 'yes'));
    expect(r.done).toBe(true);
    expect(p.followers.includes(c)).toBe(false);
    expect(p.followers.some((f) => f.on?.includes(c))).toBe(true);
  });

  it('大集市：遭遇买下的牌时大集市一直留在格上', () => {
    const g = setup();
    const p = prep(g, 0, 'warrior', 'o1');
    p.gold = 1;
    const bz = g.inst('grand_bazaar');
    g.s.spaces.o1.cards.push(bz);
    g.s.adventure.push('bag_of_gold');
    // 买下一只能遭遇的敌人：战斗询问时大集市仍在格上（只是暂时不遭遇）
    g.s.adventure.push('wolf');
    const gen = REG.place.grand_bazaar(g, p, bz);
    let r = gen.next(undefined as never);
    let fights = 0;
    while (!r.done) {
      const ds = r.value as Decision[];
      if (ds.some((d) => d.tag === 'fight')) {
        fights++;
        expect(g.s.spaces.o1.cards).toContain(bz);
      }
      r = gen.next(ds.map((d) => (d.prompt.includes('大集市：要不要') ? 'yes' : d.prompt.includes('付 1 金币') ? (d.options.find((o) => o.label === '狼')?.v ?? 'done') : aiChoose(g, d))));
    }
    expect(fights).toBeGreaterThan(0);
    expect(g.s.spaces.o1.cards).toContain(bz);
    expect(bz.hiddenBy).toBeUndefined();
  });
});
