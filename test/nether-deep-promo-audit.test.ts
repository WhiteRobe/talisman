// 冥界 / 深渊国度 / 促销卡逐张核对时补上或改正的实现
import { describe, expect, it } from 'vitest';
import { EndTurn, Game, GameOver, Moved, ENGINE_VERSION, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision, type Player } from '../src/engine/types';
import { fightCreature } from '../src/engine/combat';
import { REG } from '../src/engine/registry';
import { CARD } from '../src/data';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));
const newGame = (packs: string[], ending = 'command') => new Game({ seed: 7, options: { ...DEFAULT_OPTIONS, packs: ['base', ...packs], ending }, seats: seats(3), v: ENGINE_VERSION });

function start(g: Game) {
  for (let i = 0; i < 200 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
}
function drive<T>(g: Game, gen: Gen<T>, pick: (d: Decision) => string | undefined = () => undefined): T {
  let r = gen.next(undefined as unknown as string[]);
  while (!r.done) r = gen.next(r.value.map((d) => pick(d) ?? (d.tag === 'yesno' ? 'yes' : aiChoose(g, d))));
  return r.value;
}
function run(g: Game, gen: Gen<unknown>, pick?: (d: Decision) => string | undefined) {
  try {
    drive(g, gen, pick);
  } catch (e) {
    if (!(e instanceof EndTurn) && !(e instanceof Moved)) throw e;
  }
}
const bystanders = (g: Game): [Player, Player] => {
  const list = g.s.players.filter((q) => q.seat !== g.s.active);
  return [list[0], list[1]];
};
/** 按顺序给出骰子点数，用完后一直给最后一个 */
const dice = (g: Game, seq: number[]) => {
  let i = 0;
  g.d6 = () => seq[Math.min(i++, seq.length - 1)];
};
const foeOf = (g: Game, id: string, value?: number) => {
  const d = CARD[id];
  const psychic = d.craft !== undefined && d.str === undefined;
  return { name: d.name, value: value ?? (psychic ? d.craft! : d.str!), psychic, cards: [g.inst(id)], rule: REG.enemy[id] };
};
const fightOpts = (d: Decision) => (d.tag === 'fight' ? 'roll' : d.tag === 'yesno' ? 'no' : undefined);

describe('冥界牌', () => {
  it('雾巨人：同雾龙，战前掷的同一对骰子，角色用较低的、它用较高的', () => {
    expect(REG.enemy.mist_giant).toMatchObject({ pairRoll: true });
    expect(REG.enemy.mist_giant.hinder).toBeUndefined();
    const g = newGame(['nether_realm']);
    start(g);
    const [p] = bystanders(g);
    p.fate = 0;
    dice(g, [2, 5]);
    run(g, fightCreature(g, p, foeOf(g, 'mist_giant'), {}), fightOpts);
    expect(g.s.log.some((l) => l.t.includes('用较小的 2，它用较大的 5'))).toBe(true);
  });

  it('奥术龙 / 冥界巨龙：龙盔、龙鳞衫、火焰巫师免疫喷吐（裁定 G5）', () => {
    const g = newGame(['nether_realm', 'dragon']);
    start(g);
    const [p] = bystanders(g);
    p.spells = [g.inst('psionic_blast')];
    p.objects = [g.inst('dragon_helm')];
    p.lives = 4;
    p.fate = 6;
    dice(g, [1]);
    run(g, REG.enemy.arcane_dragon.before!(g, p, g.inst('arcane_dragon'), foeOf(g, 'arcane_dragon')));
    run(g, REG.enemy.nether_wyrm.before!(g, p, g.inst('nether_wyrm'), foeOf(g, 'nether_wyrm')));
    expect(p.lives).toBe(4);
    p.objects = [];
    run(g, REG.enemy.arcane_dragon.before!(g, p, g.inst('arcane_dragon'), foeOf(g, 'arcane_dragon')));
    run(g, REG.enemy.nether_wyrm.before!(g, p, g.inst('nether_wyrm'), foeOf(g, 'nether_wyrm')));
    expect(p.lives).toBe(2);
  });

  it('冥界祸灵：只有这场战斗真的失去生命才投奔左边的角色', () => {
    const g = newGame(['nether_realm']);
    start(g);
    const [p] = bystanders(g);
    p.fate = 0;
    p.lives = 5;
    p.followers = [g.inst('nether_bane')];
    p.objects = [g.inst('armour')];
    // 落败，但盔甲挡下了：祸灵留下；之后别的原因失去生命也不走
    dice(g, [1, 6]);
    run(g, fightCreature(g, p, foeOf(g, 'ogre', 20), {}), fightOpts);
    expect(p.lives).toBe(5);
    run(g, g.loseLife(p, 1, '测试'));
    expect(p.followers.some((f) => f.id === 'nether_bane')).toBe(true);
    // 落败并失去生命：祸灵离开
    p.objects = [];
    dice(g, [1]);
    run(g, fightCreature(g, p, foeOf(g, 'ogre', 20), {}), fightOpts);
    expect(p.followers.some((f) => f.id === 'nether_bane')).toBe(false);
    expect(g.s.players.some((q) => q !== p && q.followers.some((f) => f.id === 'nether_bane'))).toBe(true);
  });

  it('死亡追猎者（冥界重印）：落败并失去生命就被杀死；获胜后可以甩掉', () => {
    const g = newGame(['nether_realm']);
    start(g);
    const [p, q] = bystanders(g);
    p.fate = 0;
    p.lives = 5;
    p.followers = [g.inst('deathstalker_n')];
    dice(g, [1]);
    run(g, fightCreature(g, p, foeOf(g, 'ogre', 20), {}), fightOpts);
    expect(p.char).toBeNull();
    q.fate = 0;
    q.followers = [g.inst('deathstalker_n')];
    dice(g, [6, 1]);
    run(g, fightCreature(g, q, foeOf(g, 'goblin', 1), {}), (d) => (d.tag === 'fight' ? 'roll' : d.tag === 'yesno' ? (d.prompt.includes('死亡追猎者') ? 'yes' : 'no') : undefined));
    expect(q.followers.some((f) => f.id === 'deathstalker_n')).toBe(false);
  });

  it('潘多拉魔盒：持盒者在牌叠用完之前死了，幸存者共享胜利', () => {
    const g = newGame(['nether_realm'], 'end_pandoras_box');
    start(g);
    const [p] = bystanders(g);
    g.s.ext.pandora = p.seat;
    expect(() => REG.ending.end_pandoras_box.check!(g)).not.toThrow();
    p.char = null;
    p.lives = 0;
    expect(() => REG.ending.end_pandoras_box.check!(g)).toThrow(GameOver);
  });
});

describe('深渊国度', () => {
  const deep = () => {
    const g = newGame(['city', 'dungeon', 'deep_realms']);
    start(g);
    return g;
  };

  it('阿克巴的复仇：真护符才能解除（伪护符不算）', () => {
    const g = deep();
    const [p] = bystanders(g);
    p.lives = 4;
    p.objects = [g.inst('false_talisman')];
    run(g, REG.place.akbars_revenge(g, p, g.inst('akbars_revenge')));
    expect(p.lives).toBe(3);
    expect(g.s.ext[`mustFlee${p.seat}`]).toBe(true);
    delete g.s.ext[`mustFlee${p.seat}`];
    p.objects = [g.inst('talisman')];
    run(g, REG.place.akbars_revenge(g, p, g.inst('akbars_revenge')));
    expect(p.lives).toBe(3);
  });

  it('鼠后：随从不能代替角色作战（不出现忠犬代打）', () => {
    const g = deep();
    const p = g.p(g.s.active);
    p.space = 'x3';
    p.followers = [g.inst('faithful_hound')];
    const seen: string[] = [];
    run(g, (function* () {
      for (const h of REG.hooks) if (h.landOverride && (yield* h.landOverride(g, p))) return;
    })(), (d) => {
      if (d.tag === 'fight') seen.push(...d.options.map((o) => o.v));
      return fightOpts(d);
    });
    expect(seen.length).toBeGreaterThan(0);
    expect(seen).not.toContain('hound');
  });

  it('隧道：叠里还有牌时不遭遇格上的冒险牌；最后一张结算完再遭遇格上的牌', () => {
    const g = deep();
    const p = g.p(g.s.active);
    p.space = 'x2';
    p.lives = 9;
    const gold = g.inst('bag_of_gold');
    g.s.spaces.x2.cards = [gold];
    g.s.ext[`drTunnel${p.seat}`] = ['portcullis', 'sliding_walls_tunnel'];
    g.s.ext[`tunnelDone${p.seat}`] = 'x2';
    g.s.decks.tunnel = [];
    const land = () => run(g, (function* () {
      for (const h of REG.hooks) if (h.landOverride && (yield* h.landOverride(g, p))) return;
    })());
    dice(g, [1]);
    const before = p.gold;
    land();
    // 翻开移墙，叠里还剩吊闸：金币袋没被遭遇
    expect(g.s.spaces.x2.cards).toContain(gold);
    expect(p.gold).toBe(before);
    // 牌一直留在格上，临时的“不遭遇 / 不能拿”标记结算完就撤掉
    expect(gold.hiddenBy).toBeUndefined();
    expect(p.ditched).not.toContain(gold.uid);
    land();
    // 吊闸是最后一张（牌堆空，没补进牌）：之后遭遇格上的牌
    expect(g.s.spaces.x2.cards).not.toContain(gold);
  });

  it('吸血蝠群、爬行软泥（桥牌）沿用地下城原牌的效果', () => {
    expect(REG.enemy.vampire_bats_bridge).toBe(REG.enemy.vampire_bats);
    expect(REG.enemy.crawling_slime_bridge).toBe(REG.enemy.crawling_slime);
  });

  it('箱子（桥牌）：可以在回合菜单里打开', () => {
    const g = deep();
    const p = g.p(g.s.active);
    p.objects = [g.inst('chest_e')];
    const opts = REG.hooks.flatMap((h) => h.turnMenu?.(g, p) ?? []);
    const o = opts.find((x) => x.label === '打开箱子');
    expect(o).toBeDefined();
    p.char = 'wizard';
    dice(g, [1]);
    const gold = p.gold;
    run(g, (function* () {
      for (const h of REG.hooks) if (h.turnAction && (yield* h.turnAction(g, p, o!.v))) return;
    })());
    expect(p.gold).toBe(gold + 3);
    expect(p.objects.length).toBe(0);
  });

  it('万古之书：毁灭魔法期间不能用来取消失去回合', () => {
    const g = deep();
    const [p] = bystanders(g);
    p.objects = [g.inst('tome_of_ages')];
    p.fate = 2;
    g.s.destroyMagic = p.seat;
    let used = false;
    for (const h of REG.hooks) if (h.skipTurn && drive(g, h.skipTurn(g, p))) used = true;
    expect(used).toBe(false);
    g.s.destroyMagic = null;
    for (const h of REG.hooks) if (h.skipTurn && drive(g, h.skipTurn(g, p))) used = true;
    expect(used).toBe(true);
    expect(p.fate).toBe(1);
  });
});
