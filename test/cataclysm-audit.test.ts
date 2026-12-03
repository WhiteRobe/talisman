// 大灾变逐张核对时改过的实现：每条对应一张牌（或一格）的卡面文字。
import { describe, expect, it } from 'vitest';
import { EndTurn, Game, ENGINE_VERSION, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision, type Player } from '../src/engine/types';
import { craft, craftParts, strength, strengthParts } from '../src/engine/stats';
import { characterBattle } from '../src/engine/combat';
import { REG } from '../src/engine/registry';
import type { Foe } from '../src/engine/combat';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));
const newGame = (ending = 'command') => new Game({ seed: 9, options: { ...DEFAULT_OPTIONS, packs: ['base', 'cataclysm'], ending }, seats: seats(3), v: ENGINE_VERSION });

function start(g: Game) {
  for (let i = 0; i < 200 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  return g;
}
/** 驱动引擎生成器：pick 回答决策（缺省“是”，否则交给 AI）；seen 记下所有决策；吞掉回合结束 */
function drive<T>(g: Game, gen: Gen<T>, pick: (d: Decision) => string | undefined = () => undefined, seen: Decision[] = []): T | undefined {
  try {
    let r = gen.next(undefined as unknown as string[]);
    while (!r.done) {
      seen.push(...r.value);
      r = gen.next(r.value.map((d) => pick(d) ?? (d.tag === 'yesno' ? 'yes' : aiChoose(g, d))));
    }
    return r.value;
  } catch (e) {
    if (!(e instanceof EndTurn)) throw e;
  }
}
const cast = (g: Game): [Player, Player, Player] => {
  const a = g.cur;
  const [b, c] = g.s.players.filter((q) => q !== a);
  for (const q of [a, b, c]) {
    q.fate = 0;
    q.objects = [];
    q.followers = [];
    q.spells = [];
    q.trophies = [];
    q.space = 'o1';
    q.align = 'neutral';
  }
  return [a, b, c];
};
const sum = (list: { n: number }[]) => list.reduce((x, y) => x + y.n, 0);
const hookBonus = (g: Game, p: Player, psychic: boolean, vs: Foe | Player) => REG.hooks.reduce((a, h) => a + (h.fightBonus?.(g, p, psychic, vs) ?? 0), 0);

describe('大灾变核对：护符的属性加成', () => {
  it('力量护符：在中域 / 内域时力量 +2（属性本身，不只是战斗）；外域没有', () => {
    const g = start(newGame());
    const [a] = cast(g);
    a.objects = [g.inst('talisman_of_power')];
    const base = strength(g.s, a);
    a.space = 'm2';
    expect(strength(g.s, a)).toBe(base + 2);
    expect(sum(strengthParts(g.s, a))).toBe(strength(g.s, a));
    expect(sum(strengthParts(g.s, a, { battle: true }))).toBe(strength(g.s, a, { battle: true }));
    // 不再在战斗里重复加
    expect(hookBonus(g, a, false, { name: '敌人', value: 3, psychic: false })).toBe(0);
    // 诅咒林地 / 魔法凋零：魔法物品不能用
    expect(strength(g.s, a, { glade: true })).toBe(base);
  });
  it('智慧护符：在中域 / 内域时技巧 +2；不朽护符：有角色在谕令王冠上时力量、技巧各 +5', () => {
    const g = start(newGame());
    const [a, b] = cast(g);
    a.objects = [g.inst('talisman_of_wisdom'), g.inst('ageless_talisman')];
    const c0 = craft(g.s, a);
    const s0 = strength(g.s, a);
    a.space = 'm2';
    expect(craft(g.s, a)).toBe(c0 + 2);
    b.space = 'crown';
    expect(craft(g.s, a)).toBe(c0 + 7);
    expect(strength(g.s, a)).toBe(s0 + 5);
    expect(sum(craftParts(g.s, a, { psychic: true }))).toBe(craft(g.s, a, { psychic: true }));
  });
});

describe('大灾变核对：格子与地形', () => {
  it('前哨站：在这里与生物战斗时你的攻击 +2（之前错给了生物 +2）', () => {
    const g = start(newGame());
    const [a, b] = cast(g);
    (g.s.ext.terrain ??= {} as Record<string, string>);
    (g.s.ext.terrain as Record<string, string>).o1 = 'terrain_outpost';
    expect(hookBonus(g, a, false, { name: '敌人', value: 3, psychic: false })).toBe(2);
    expect(hookBonus(g, a, true, { name: '敌人', value: 3, psychic: true })).toBe(2);
    // 与角色战斗不算“生物”
    expect(hookBonus(g, a, false, b)).toBe(0);
  });
  it('沙漠：圣杯等基础版的免伤魔法物品同样有效', () => {
    const g = start(newGame());
    const [a] = cast(g);
    a.space = 'm9';
    a.lives = 4;
    a.objects = [g.inst('holy_grail')];
    for (const h of REG.hooks) if (h.spaceVisit) drive(g, h.spaceVisit(g, a, 'cx_desert'));
    expect(a.lives).toBe(4);
    a.objects = [];
    for (const h of REG.hooks) if (h.spaceVisit) drive(g, h.spaceVisit(g, a, 'cx_desert'));
    expect(a.lives).toBe(3);
  });
  it('危难平原：胜者必须夺走对方 1 条生命（不问奖励）', () => {
    const g = start(newGame());
    const [a, b] = cast(g);
    a.space = b.space = 'i0';
    a.str = 40;
    b.lives = 4;
    const seen: Decision[] = [];
    drive(g, REG.space.cx_plain_of_peril(g, a, 'cx_plain_of_peril'), (d) => (d.tag === 'fight' ? 'roll' : undefined), seen);
    expect(seen.some((d) => d.tag === 'reward')).toBe(false);
    expect(b.lives).toBe(3);
    expect(g.s.ext.wendigo).toBeUndefined();
    expect(g.s.ext.cxPeril).toBeUndefined();
  });
});

describe('大灾变核对：角色', () => {
  it('变异者：任何“变成蟾蜍”的效果都可以改为失去 1 条生命', () => {
    const g = new Game({ seed: 3, options: { ...DEFAULT_OPTIONS, packs: ['base', 'cataclysm'] }, seats: seats(3), v: ENGINE_VERSION });
    start(g);
    const a = g.cur;
    a.char = 'mutant';
    a.lives = 3;
    g.toadify(a);
    expect(a.toad).toBe(0);
    expect(a.lives).toBe(2);
    a.lives = 1;
    g.toadify(a);
    expect(a.toad).toBe(3);
  });
  it('野蛮人：灵能战斗落败要失去生命时，掷 4–6 不失去', () => {
    const g = start(newGame());
    const [a] = cast(g);
    a.char = 'barbarian';
    a.lives = 4;
    g.d6 = () => 5;
    drive(g, g.loseLife(a, 1, '测试', { fight: true, psychic: true }));
    expect(a.lives).toBe(4);
    g.d6 = () => 3;
    drive(g, g.loseLife(a, 1, '测试', { fight: true, psychic: true }));
    expect(a.lives).toBe(3);
    // 普通战斗不算
    g.d6 = () => 6;
    drive(g, g.loseLife(a, 1, '测试', { fight: true }));
    expect(a.lives).toBe(2);
  });
});

describe('大灾变核对：术士任务的标记时机', () => {
  it('人民的捍卫者：拜访格上的陌生人就放标记；直面劲敌：攻击另一名角色时放标记', () => {
    const g = start(newGame());
    const [a, b] = cast(g);
    a.quest = { id: 'q_cx_champion_of_the_people', visited: [] } as unknown as Player['quest'];
    for (const h of REG.hooks) if (h.visitCard) drive(g, h.visitCard(g, a, g.inst('fugitive_demon'), 'stranger'));
    expect(a.quest!.visited!.filter((x) => x === 'cxtok')).toHaveLength(1);
    // 只是抽到陌生人、没有拜访，不放标记
    for (const h of REG.hooks) if (h.afterDraw) drive(g, h.afterDraw(g, a, [g.inst('fugitive_demon')]));
    expect(a.quest!.visited!.filter((x) => x === 'cxtok')).toHaveLength(1);
    a.quest = { id: 'q_cx_face_thy_rivals', visited: [] } as unknown as Player['quest'];
    a.str = 40;
    drive(g, characterBattle(g, a, b, false), (d) => (d.tag === 'reward' ? 'gold' : d.tag === 'fight' ? 'roll' : undefined));
    expect(a.quest!.visited!.filter((x) => x === 'cxtok')).toHaveLength(1);
  });
  it('见识奇观：遭遇事件（不论怎么来的）放标记', () => {
    const g = start(newGame());
    const [a] = cast(g);
    a.quest = { id: 'q_cx_witness_strange', visited: [] } as unknown as Player['quest'];
    for (const h of REG.hooks) if (h.afterEncounter) drive(g, h.afterEncounter(g, a, [g.inst('hidden_power')], [0]));
    expect(a.quest!.visited!.filter((x) => x === 'cxtok')).toHaveLength(1);
  });
});

describe('大灾变核对：卡牌', () => {
  it('不期而遇：拜访后把居民移到你选的居民格（不按特质弃掉）', () => {
    const g = start(newGame());
    const [a] = cast(g);
    g.s.decks.denizen.push('dz_beggar');
    drive(g, REG.event.chance_meeting(g, a, g.inst('chance_meeting'), false), (d) => (d.tag === 'target' ? 'm1' : undefined));
    expect(g.s.spaces.m1.cards.map((c) => c.id)).toContain('dz_beggar');
  });
  it('王室女使 6：挑来的居民按这一格的特质留下', () => {
    const g = start(newGame());
    const [a] = cast(g);
    a.space = 'o12';
    g.s.spaces.o12.cards = [g.inst('dz_royal_emissary')];
    g.s.decks.denizen = g.s.decks.denizen.filter((x) => x !== 'dz_doctor' && x !== 'dz_beggar');
    g.s.decks.denizen.unshift('dz_doctor');
    g.s.decks.denizen.push('dz_beggar');
    g.d6 = () => 6;
    drive(g, REG.space.cx_city(g, a, 'cx_city'), (d) => (d.prompt.includes('王室女使邀你入宫') ? 'dz_doctor'
      : d.prompt.includes('拜访哪一位居民') ? d.options.find((o) => o.label === '王室女使')?.v : d.tag === 'yesno' ? 'no' : undefined));
    // 医生的特质有城市：留在城市
    expect(g.s.spaces.o12.cards.map((c) => c.id)).toContain('dz_doctor');
  });
  it('王室女使 2：失去 1 金币还是 1 回合由自己选', () => {
    const g = start(newGame());
    const [a] = cast(g);
    a.space = 'o12';
    a.gold = 3;
    g.s.spaces.o12.cards = [g.inst('dz_royal_emissary')];
    g.s.ext.denizensGone = true;
    g.d6 = () => 2;
    const miss = a.miss;
    drive(g, REG.space.cx_city(g, a, 'cx_city'), (d) => (d.prompt.includes('拜访哪一位居民') ? d.options.find((o) => o.label === '王室女使')?.v : d.prompt.includes('献礼') ? 'no' : d.tag === 'yesno' ? 'no' : undefined));
    expect(a.miss).toBe(miss + 1);
    expect(a.gold).toBe(3);
  });
  it('游方祭司：中立角色可以变为善良或邪恶', () => {
    const g = start(newGame());
    const [a] = cast(g);
    a.space = 'o12';
    g.s.spaces.o12.cards = [g.inst('dz_itinerant_priest')];
    g.s.ext.denizensGone = true;
    drive(g, REG.space.cx_city(g, a, 'cx_city'), (d) => (d.prompt.includes('游方祭司') ? 'good' : undefined));
    expect(a.align).toBe('good');
  });
  it('堕落牧师：善良角色可以改为掷骰祈祷（1 变为邪恶）', () => {
    const g = start(newGame());
    const [a] = cast(g);
    a.align = 'good';
    a.space = 'o6';
    a.lives = 9;
    g.s.spaces.o6.cards = [g.inst('dz_corrupt_chaplain')];
    g.s.ext.denizensGone = true;
    g.d6 = () => 1;
    drive(g, REG.space.cx_chapel(g, a, 'cx_chapel'), (d) => (d.prompt.includes('堕落牧师') ? 'pray' : undefined));
    expect(a.align).toBe('evil');
  });
  it('荒木林奴隶贩子：可以改为把任意区域里正面朝上的陌生人送到森林', () => {
    const g = start(newGame());
    const [a] = cast(g);
    a.followers = [g.inst('mule')];
    const st = g.inst('fugitive_demon');
    g.s.spaces.o9.cards = [st];
    const slaver = g.inst('blightwood_slaver');
    drive(g, REG.onDraw.blightwood_slaver(g, a, slaver), (d) => (d.prompt.includes('奴隶贩子') ? 's' + st.uid : undefined));
    expect(g.s.spaces.o22.cards).toContain(st);
    expect(g.s.spaces.o9.cards).not.toContain(st);
    expect(a.followers).toHaveLength(1);
  });
  it('变异术：回合开始施放时自己选力量还是技巧 +5', () => {
    const g = start(newGame());
    const [a] = cast(g);
    a.str = 9;
    drive(g, REG.spell.mutation.cast!(g, a, g.inst('mutation')) as Gen<unknown>, (d) => (d.tag === 'yesno' ? 'no' : undefined));
    expect(a.boostCraft).toBe(5);
    expect(a.potion).toBe(0);
  });
  it('食腐兽群（遗物）：击败后弃掉 1 张战利品', () => {
    const g = start(newGame());
    const [a] = cast(g);
    a.trophies = [g.inst('wolf')];
    drive(g, REG.enemy.scavenging_beasts_k.onKill!(g, a, g.inst('scavenging_beasts_k')));
    expect(a.trophies).toHaveLength(1);
  });
  it('符文门（遗物）：下一回合可以传送到符文格，用过就弃掉', () => {
    const g = start(newGame());
    const [a] = cast(g);
    const gate = g.inst('rune_gate_k');
    g.s.spaces.o1.cards = [gate];
    drive(g, REG.place.rune_gate_k(g, a, gate));
    const menu = () => REG.hooks.flatMap((h) => h.turnMenu?.(g, a) ?? []).map((o) => o.v);
    expect(menu()).not.toContain('cx:rune');
    g.s.turn++;
    expect(menu()).toContain('cx:rune');
    let r: unknown;
    for (const h of REG.hooks) if (h.turnAction && r === undefined) {
      const x = drive(g, h.turnAction(g, a, 'cx:rune'), (d) => (d.tag === 'target' ? 'm5' : undefined));
      if (x) r = x;
    }
    expect(r).toBe('land');
    expect(a.space).toBe('m5');
    expect(g.s.spaces.o1.cards).not.toContain(gate);
  });
  it('腐鼻犬：叼来弃牌堆顶的敌人当战利品，再弃掉原有的 1 张（询问时新战利品已经在手里）', () => {
    const g = start(newGame());
    const [a] = cast(g);
    a.followers = [g.inst('rotsnout_dog')];
    a.trophies = [g.inst('wolf'), g.inst('bear')];
    g.s.advDiscard.push('dragon');
    let during = 0;
    for (const h of REG.hooks) if (h.turnStart) drive(g, h.turnStart(g, a), (d) => {
      if (d.prompt.includes('弃掉哪张战利品')) during = a.trophies.length;
      return d.tag === 'yesno' && d.prompt.includes('时间宝珠') ? 'no' : undefined;
    });
    expect(a.trophies.map((t) => t.id)).toContain('dragon');
    expect(a.trophies).toHaveLength(2);
    expect(during).toBe(3);
  });
  it('算命师 4–5：排牌时牌一直留在冒险牌堆里', () => {
    const g = start(newGame());
    const [a] = cast(g);
    a.space = 'o0';
    g.s.spaces.o0.cards = [g.inst('dz_fortune_teller')];
    g.s.ext.denizensGone = true;
    g.d6 = () => 4;
    const n = g.s.adventure.length;
    const sizes: number[] = [];
    drive(g, REG.space.cx_village(g, a, 'cx_village'), (d) => {
      if (d.prompt.startsWith('算命师')) sizes.push(g.s.adventure.length);
      return undefined;
    });
    expect(sizes.length).toBeGreaterThan(0);
    expect(sizes.every((x) => x === n)).toBe(true);
    expect(g.s.adventure.length).toBe(n);
  });
});
