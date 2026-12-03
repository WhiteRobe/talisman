// 地下城逐张核对时改动 / 补上的效果
import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION, EndTurn, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision, type Player } from '../src/engine/types';
import { REG } from '../src/engine/registry';
import { CARD } from '../src/data';
import { drawCards } from '../src/engine/encounter';
import type { Foe } from '../src/engine/combat';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));
const newGame = (seed = 7) => new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', 'dungeon'] }, seats: seats(3), v: ENGINE_VERSION });

function runUntil(g: Game, stop: () => boolean, max = 60000) {
  for (let i = 0; i < max && !g.over && !stop(); i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
  }
}

function drive<T>(g: Game, gen: Gen<T>, pick: (d: Decision) => string | undefined = () => undefined): T {
  let r = gen.next(undefined as never);
  for (let i = 0; !r.done; i++) {
    if (i > 500) throw new Error('决策太多');
    r = gen.next(r.value.map((d) => pick(d) ?? aiChoose(g, d)));
  }
  return r.value;
}

function ready(seed = 7) {
  const g = newGame(seed);
  runUntil(g, () => g.s.phase === 'play');
  for (const p of g.s.players) {
    p.space = 'o1';
    p.fate = 0;
    p.castMax = 9;
    p.cast = 0;
    p.spells = [];
    p.followers = [];
    p.objects = [];
    p.trophies = [];
    p.lives = 4;
    p.toad = 0;
    p.miss = 0;
    p.char = 'assassin';
  }
  for (const st of Object.values(g.s.spaces)) st.cards = [];
  const [a, b, c] = g.s.players;
  g.s.active = a.seat;
  return { g, a, b, c };
}
const give = (g: Game, p: Player, id: string) => {
  const c = g.inst(id);
  const t = CARD[id].type;
  if (t === 'follower') p.followers.push(c);
  else if (t === 'spell') p.spells.push(c);
  else p.objects.push(c);
  return c;
};
const fixDice = (g: Game, ...seq: number[]) => {
  g.d6 = () => seq.shift() ?? 4;
};
/** 地下城卡牌部分的钩子 */
const D = () => REG.hooks.find((h) => h.beforeRoll && h.extraDraw && h.refight)!;
const goblinFoe = (g: Game, id = 'cave_goblin'): Foe => ({ name: '哥布林', value: 2, psychic: false, cards: [g.inst(id)] });
const bonus = (g: Game, p: Player, foe: Foe) => REG.hooks.reduce((a, h) => a + (h.fightBonus?.(g, p, foe.psychic, foe) ?? 0), 0);

describe('地下城：卡牌效果核对', () => {
  it('屠哥布林者：对标题含哥布林 / 大地精的敌人改为 +3（与别的武器按最优挑）', () => {
    const { g, a } = ready();
    give(g, a, 'goblin_slayer');
    expect(bonus(g, a, goblinFoe(g))).toBe(2);
    expect(bonus(g, a, goblinFoe(g, 'hobgoblin'))).toBe(2);
    expect(bonus(g, a, { name: '巨鼠', value: 3, psychic: false, cards: [g.inst('giant_rat')] })).toBe(0);
    give(g, a, 'sword');
    expect(bonus(g, a, goblinFoe(g))).toBe(2);
    // 魔法物品不能用时不加
    g.s.destroyMagic = a.seat;
    expect(bonus(g, a, goblinFoe(g))).toBe(0);
  });

  it('哥布林王：按英文标题数哥布林 / 大地精（不数自己）', () => {
    const { g, a } = ready();
    g.s.spaces.o3.cards.push(g.inst('goblin'), g.inst('hobgoblin_d'), g.inst('goblin_king'));
    expect(REG.enemy.goblin_king.value!(g, a, false)).toBe(7);
  });

  it('预言宝珠：格上已有牌、本来不用抽时不多抽', () => {
    const { g, a } = ready();
    give(g, a, 'orb_of_prophecy');
    a.space = 'o3';
    g.s.spaces.o3.cards.push(g.inst('giant_rat'));
    drive(g, drawCards(g, a, 1));
    expect(g.s.spaces.o3.cards).toHaveLength(1);
  });

  it('塌方：当前角色掷出 3–4 也要等地牢里所有人掷完', () => {
    const { g, a, b } = ready();
    a.space = 'd2';
    b.space = 'd3';
    fixDice(g, 3, 1);
    let ended = false;
    try {
      drive(g, REG.event.cave_in(g, a, g.inst('cave_in'), false));
    } catch (e) {
      ended = e instanceof EndTurn;
    }
    expect(ended).toBe(true);
    expect(a.miss).toBe(1);
    expect(b.lives).toBe(3);
  });

  it('怪物坑：先抽牌，再和格上原有的牌一起遭遇（格子效果不重复）', () => {
    const { g, a } = ready();
    a.space = 'd24';
    fixDice(g, 2);
    drive(g, D().spaceVisit!(g, a, 'monster_pit'));
    expect(g.s.spaces.d24.cards.length).toBe(2);
    expect(g.s.ext[`dgPre${a.seat}`]).toBe('d24');
    // 之后格子处理器不再抽牌
    const before = g.s.dungeonDeck.length;
    g.s.spaces.d24.cards = [];
    drive(g, REG.space.monster_pit(g, a, 'monster_pit'));
    expect(g.s.dungeonDeck.length).toBe(before);
  });

  it('灌铅骰：掷移动骰之前选点数；战斗前可以把攻击骰定为 6', () => {
    const { g, a } = ready();
    give(g, a, 'weighted_dice');
    const r = drive(g, D().beforeRoll!(g, a, 1, '移动'), (d) => (d.options.some((o) => o.v === 'yes') ? 'yes' : '5'));
    expect(r).toBe(5);
    expect(a.objects).toHaveLength(0);
    give(g, a, 'weighted_dice');
    const opts = D().fightMenu!(g, a, false, goblinFoe(g), []);
    expect(opts.map((o) => o.v)).toContain('dg:weighted');
    const mod = drive(g, D().fightAction!(g, a, 'dg:weighted', false, goblinFoe(g), []));
    expect(mod?.fixedRoll).toBe(6);
  });

  it('复原：可以防止自己的随从被杀死', () => {
    const { g, a } = ready();
    give(g, a, 'restoration');
    const f = give(g, a, 'tunnel_fighter');
    const kept = drive(g, g.killFollower(a, f, '测试'), (d) => (d.options.some((o) => o.v === 'yes') ? 'yes' : undefined));
    expect(kept).toBe(true);
    expect(a.followers).toContain(f);
    expect(a.spells).toHaveLength(0);
  });

  it('时间漩涡：要失去回合时可以施放抵消', () => {
    const { g, a } = ready();
    give(g, a, 'temporal_vortex');
    a.miss = 1;
    const ok = drive(g, D().skipTurn!(g, a), () => 'yes');
    expect(ok).toBe(true);
    expect(a.spells).toHaveLength(0);
  });

  it('虚弱：角色的力量不能因此低于印刷的力量值', () => {
    const { g, a, b } = ready();
    b.str = 1;
    const r = drive(g, REG.spell.weakness.battle!(g, a, g.inst('weakness'), b, {}));
    expect(r?.extra).toBe(1);
    b.str = 0;
    expect(REG.spell.weakness.usable!(g, a, b)).toBe(false);
    const r2 = drive(g, REG.spell.weakness.battle!(g, a, g.inst('weakness'), goblinFoe(g), {}));
    expect(r2?.extra).toBe(3);
  });

  it('死亡之指：灵能战斗不能用', () => {
    const { g, a } = ready();
    expect(REG.spell.finger_of_death.usable!(g, a, { name: '暗影', value: 2, psychic: true })).toBe(false);
    expect(REG.spell.finger_of_death.usable!(g, a, goblinFoe(g))).toBe(true);
  });

  it('活雕像：魔法物品不能用时，魔法武器也不算', () => {
    const { g, a } = ready();
    give(g, a, 'soul_drinker');
    const c = g.inst('living_statue');
    expect(REG.enemy.living_statue.winCheck!(g, a, c)).toBe(true);
    g.s.destroyMagic = a.seat;
    expect(REG.enemy.living_statue.winCheck!(g, a, c)).toBe(false);
  });

  it('剑客：在田野多抽 1 张由玩家决定', () => {
    const { g, a } = ready();
    a.char = 'swashbuckler';
    drive(g, D().spaceVisit!(g, a, 'fields'), () => 'no');
    expect(D().extraDraw!(g, a)).toBe(0);
    drive(g, D().spaceVisit!(g, a, 'fields'), () => 'yes');
    expect(D().extraDraw!(g, a)).toBe(1);
    expect(D().extraDraw!(g, a)).toBe(0);
  });

  it('羽衣：花命运重掷移动骰后补回 1 点命运', () => {
    const { g, a } = ready();
    give(g, a, 'cloak_of_feathers');
    a.fate = 0;
    drive(g, D().moveRoll!(g, a, 3, false));
    expect(a.fate).toBe(1);
  });

  it('独行矮人：在地牢外抽到时，后退 / 前进按逆 / 顺时针移动', () => {
    const { g, a } = ready();
    a.space = 'o5';
    fixDice(g, 2);
    let moved = false;
    try {
      drive(g, REG.event.lone_dwarf(g, a, g.inst('lone_dwarf'), false));
    } catch {
      moved = true;
    }
    expect(moved).toBe(true);
    expect(a.space).toBe('o3');
  });

  it('亚马逊：和角色战斗落败也可以重打', () => {
    const { g, a, b } = ready();
    a.char = 'amazon';
    expect(drive(g, D().refight!(g, a, 'lose', false, b), () => 'yes')).toBe(true);
    // 和生物的重打由核心处理，这里不再问
    expect(drive(g, D().refight!(g, a, 'lose', false, goblinFoe(g)), () => 'yes')).toBe(false);
  });

  it('复仇之魂文字按原文：获胜后可以把它塞给对方', () => {
    expect(CARD.spirit_of_vengeance.text).toContain('若你获胜，可以强迫他收下复仇之魂');
  });
});

describe('忠犬在角色对角色战中', () => {
  it('代打获胜：对方只失去 1 条生命（不能改拿物品）；代打落败：忠犬被杀死', async () => {
    const { characterBattle } = await import('../src/engine/combat');
    for (const win of [true, false]) {
      const { g, a, b } = ready(11);
      const hound = g.inst('faithful_hound');
      a.followers = [hound];
      b.objects = [g.inst('sword')];
      a.char = 'elf';
      b.char = 'elf';
      b.str = win ? -10 : 20;
      const asked: Decision[] = [];
      let sent = false;
      try {
        drive(g, characterBattle(g, a, b, false), (d) => {
          asked.push(d);
          if (d.tag === 'fight' && d.seat === a.seat && !sent && d.options.some((o) => o.v === 'hound')) {
            sent = true;
            return 'hound';
          }
          if (d.tag === 'fight') return 'roll';
          if (d.tag === 'yesno') return 'no';
          return undefined;
        });
      } catch (e) {
        if (!(e instanceof EndTurn)) throw e;
      }
      expect(sent).toBe(true);
      expect(asked.some((d) => d.tag === 'reward')).toBe(false);
      if (win) {
        expect(b.lives).toBe(3);
        expect(b.objects).toHaveLength(1);
        expect(a.followers).toContain(hound);
      } else {
        expect(a.lives).toBe(4);
        expect(a.followers).not.toContain(hound);
      }
    }
  });
});
