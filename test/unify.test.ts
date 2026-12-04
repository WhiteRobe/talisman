// 统一拦截点：随从被杀死 / 弃掉、拿走物品、进入即停、拜访陌生人 / 地点，以及接上这些入口的各扩展效果
import { describe, expect, it } from 'vitest';
import { EndTurn, ENGINE_VERSION, Game, counterWindow, type Gen } from '../src/engine/game';
import { aiChoose, aiTuning } from '../src/ai';
import { DEFAULT_OPTIONS, type CardInst, type Decision, type Player } from '../src/engine/types';
import { characterBattle, encounterCharacter, fightCreature, type Foe } from '../src/engine/combat';
import { encounterSpace, fightGroup, resolveCards, spaceEffect } from '../src/engine/encounter';
import { resolveEvent, resolvePlace, resolveStranger } from '../src/engine/effects';
import { castFromMenu } from '../src/engine/spells';
import { destinations, mustStop } from '../src/engine/turn';
import { REG, type Hooks } from '../src/engine/registry';

// 开局角色由 AI 挑：这里沿用旧的选角偏好，让各座位的角色和写这些测试时一样（新偏好会挑到能力互相干扰的扩展角色）
aiTuning.off.add('chars');

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));
function newGame(packs: string[], n = 3, seed = 9) {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', ...packs] }, seats: seats(n), v: ENGINE_VERSION });
  for (let i = 0; i < 300 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  return g;
}
/** 驱动生成器：pick 回答决策（缺省“是”，其余交给 AI）；seen 收集出现过的决策；吞掉回合结束 */
function drive<T>(g: Game, gen: Gen<T>, pick: (d: Decision) => string | undefined = () => undefined, seen: Decision[] = []): T | undefined {
  try {
    let r = gen.next(undefined as unknown as string[]);
    while (!r.done) {
      seen.push(...r.value);
      r = gen.next(r.value.map((d) => pick(d) ?? (d.tag === 'yesno' && d.options.some((o) => o.v === 'yes') ? 'yes' : aiChoose(g, d))));
    }
    return r.value;
  } catch (e) {
    if (!(e instanceof EndTurn)) throw e;
  }
}
/** 当前角色和两名旁观者，清空手上的东西，放在同一格 */
function cast(g: Game, space = 'o1'): [Player, Player, Player] {
  const a = g.cur;
  const [b, c] = g.s.players.filter((q) => q !== a);
  for (const q of [a, b, c]) {
    Object.assign(q, { fate: 0, dark: 0, gold: 0, objects: [], followers: [], spells: [], trophies: [], space, cast: 0, castMax: 0 });
  }
  return [a, b, c];
}
const give = (g: Game, list: CardInst[], id: string) => {
  const c = g.inst(id);
  list.push(c);
  return c;
};
/** 临时登记一个钩子 */
function withHook<T>(h: Hooks, f: () => T): T {
  REG.hooks.push(h);
  try {
    return f();
  } finally {
    REG.hooks.splice(REG.hooks.indexOf(h), 1);
  }
}

describe('随从被杀死 / 弃掉：loseFollower', () => {
  it('被杀死时牧师可以救下，被弃掉时不问牧师', () => {
    const g = newGame(['sacred_pool']);
    const [a] = cast(g);
    a.char = 'cleric';
    a.fate = 2;
    const f = give(g, a.followers, 'prince');
    const seen: Decision[] = [];
    expect(drive(g, g.killFollower(a, f, '测试'), undefined, seen)).toBe(true);
    expect(a.followers).toContain(f);
    expect(seen.some((d) => d.prompt.includes('牧师'))).toBe(true);
    const seen2: Decision[] = [];
    drive(g, g.loseFollower(a, f, '测试'), undefined, seen2);
    expect(a.followers).not.toContain(f);
    expect(seen2.some((d) => d.prompt.includes('牧师'))).toBe(false);
  });
  it('女武神可以让被吸血龙杀死的随从复活（扩展的“杀死”也走统一入口）', () => {
    const g = newGame(['highland', 'dragon']);
    const [a] = cast(g);
    a.char = 'valkyrie';
    const f = give(g, a.followers, 'prince');
    drive(g, REG.enemy.vampiric_dragon.onDefeat!(g, a, g.inst('vampiric_dragon')));
    expect(a.followers).toContain(f);
  });
  it('高贵者可以花光明命运拿走别人弃掉的随从（城堡送回王子）', () => {
    const g = newGame(['woodland']);
    const [a, b] = cast(g, 'm15');
    a.lives = 99;
    b.destinies = ['the_noble'];
    b.fate = 2;
    b.dark = 0;
    const prince = give(g, a.followers, 'prince');
    drive(g, spaceEffect(g, a, 'castle'));
    expect(a.followers).not.toContain(prince);
    expect(b.followers).toContain(prince);
    expect(b.fate).toBe(1);
    expect(a.gold).toBe(3);
  });
  it('被杀死的随从高贵者不能拿走', () => {
    const g = newGame(['woodland']);
    const [a, b] = cast(g);
    b.destinies = ['the_noble'];
    b.fate = 2;
    const f = give(g, a.followers, 'prince');
    const seen: Decision[] = [];
    drive(g, g.killFollower(a, f, '测试'), undefined, seen);
    expect(b.followers).toHaveLength(0);
    expect(seen.some((d) => d.prompt.includes('高贵者'))).toBe(false);
  });
});

describe('拿走物品 / 随从：takeFrom', () => {
  it('夺取术会被守财奴之握抵消', () => {
    const g = newGame(['cataclysm']);
    const [a, b] = cast(g);
    const sp = give(g, a.spells, 'acquisition');
    a.castMax = 1;
    give(g, b.spells, 'misers_grasp');
    const sword = give(g, b.objects, 'p_sword');
    const seen: Decision[] = [];
    drive(g, castFromMenu(g, a, String(sp.uid), 'start'), undefined, seen);
    expect(seen.some((d) => d.seat === b.seat && d.prompt.includes('守财奴之握'))).toBe(true);
    expect(b.objects).toContain(sword);
    expect(a.objects).not.toContain(sword);
  });
  it('催眠术带走随从也会被守财奴之握抵消', () => {
    const g = newGame(['cataclysm']);
    const [a, b] = cast(g);
    const sp = give(g, a.spells, 'mesmerism');
    a.castMax = 1;
    give(g, b.spells, 'misers_grasp');
    const f = give(g, b.followers, 'prince');
    drive(g, castFromMenu(g, a, String(sp.uid), 'start'));
    expect(b.followers).toContain(f);
  });
  it('背囊：被夺取术拿物品时可以弃掉背囊保住它', () => {
    const g = newGame(['cataclysm']);
    const [a, b] = cast(g);
    const sp = give(g, a.spells, 'acquisition');
    a.castMax = 1;
    give(g, b.objects, 'p_haversack');
    const sword = give(g, b.objects, 'p_sword');
    drive(g, castFromMenu(g, a, String(sp.uid), 'start'), (d) => (d.seat === a.seat && d.options.some((o) => o.v === String(sword.uid)) ? String(sword.uid) : undefined));
    expect(b.objects).toContain(sword);
    expect(b.objects.some((o) => o.id === 'p_haversack')).toBe(false);
  });
  it('伪装术：被偷窃时也可以回避', () => {
    const g = newGame(['firelands']);
    const [a, b] = cast(g);
    a.char = 'thief';
    b.char = 'dwarf';
    give(g, b.spells, 'disguise');
    const sword = give(g, b.objects, 'p_sword');
    const seen: Decision[] = [];
    drive(g, encounterCharacter(g, a, b), (d) => (d.tag === 'pvp' ? 'steal' : d.options.some((o) => o.v === 'fl:dodge') ? 'fl:dodge' : undefined), seen);
    expect(seen.some((d) => d.seat === b.seat && d.options.some((o) => o.v === 'fl:dodge'))).toBe(true);
    expect(b.objects).toContain(sword);
    expect(b.spells).toHaveLength(0);
  });
});

describe('进入即停', () => {
  it('惊魂夜：进入有敌人的格子必须停下；火墙：任何时候进入都必须停下', () => {
    const g = newGame(['blood_moon']);
    const [a] = cast(g, 'o13');
    g.s.spaces.o15.cards.push(g.inst('wraith'));
    const reach = () => destinations('o13', 4, false, new Set(), g.s.options.packs, 1, false, mustStop(g, a)).map((d) => d.space);
    expect(reach()).toEqual(['o17']);
    (g.s.ext.lunar as string[]).push('fright_night');
    expect(reach()).toEqual(['o15']);
    (g.s.ext.lunar as string[]).splice(0);
    g.s.spaces.o14.cards.push(g.inst('wall_of_fire'));
    expect(reach()).toEqual(['o14']);
  });
  it('原有的蛛网、乌木哨兵照旧', () => {
    const g = newGame(['woodland', 'sacred_pool']);
    const [a] = cast(g);
    a.align = 'good';
    g.s.ext.webs = { o4: 'web' };
    g.s.spaces.o6.cards.push(g.inst('ebony_sentinel'));
    const s = mustStop(g, a);
    expect(s.has('o4')).toBe(true);
    expect(s.has('o6')).toBe(true);
    a.align = 'evil';
    expect(mustStop(g, a).has('o6')).toBe(false);
  });
  it('火墙（遭遇编号 1 的地点）按地点结算：没有护符失去 1 条生命，牌留在格上', () => {
    const g = newGame(['blood_moon']);
    const [a] = cast(g, 'o3');
    const lives = a.lives;
    const wall = g.inst('wall_of_fire');
    g.s.spaces.o3.cards = [wall];
    drive(g, resolveCards(g, a, { blocked: false }));
    expect(a.lives).toBe(lives - 1);
    expect(g.s.spaces.o3.cards).toContain(wall);
  });
});

describe('拜访陌生人 / 地点', () => {
  it('万圣夜：拜访陌生人或地点获得 2 金币', () => {
    const g = newGame(['blood_moon']);
    const [a] = cast(g);
    (g.s.ext.lunar as string[]).push('all_hallows_eve');
    drive(g, resolveStranger(g, a, g.inst('healer')));
    expect(a.gold).toBe(2);
    a.str = 9;
    drive(g, resolvePlace(g, a, g.inst('marsh')));
    expect(a.gold).toBe(4);
  });
});

describe('血月：圣水、盗墓贼、末日之剑', () => {
  it('圣水：沙漠不失去生命', () => {
    const g = newGame(['blood_moon']);
    const [a] = cast(g, 'm9');
    a.align = 'good';
    const lives = a.lives;
    give(g, a.objects, 'holy_water');
    g.s.spaces.m9.cards = [g.inst('p_sword')];
    drive(g, encounterSpace(g, a), (d) => (d.tag === 'take' ? 'done' : undefined));
    expect(a.lives).toBe(lives);
  });
  it('圣水：弃掉它，把即将灵能战斗的敌人一起弃掉', () => {
    const g = newGame(['blood_moon']);
    const [a] = cast(g);
    a.align = 'good';
    const hw = give(g, a.objects, 'holy_water');
    const w = g.inst('wraith');
    g.s.spaces.o1.cards = [w];
    const seen: Decision[] = [];
    drive(g, fightGroup(g, a, [w], true, { blocked: false }), undefined, seen);
    expect(a.objects).not.toContain(hw);
    expect(g.s.spaces.o1.cards).toHaveLength(0);
    expect(seen.some((d) => d.tag === 'fight')).toBe(false);
  });
  it('盗墓贼弃掉的冒险牌放到弃牌堆底', () => {
    const g = newGame(['blood_moon']);
    const [a, b] = cast(g);
    a.char = 'grave_robber';
    g.s.advDiscard = ['healer'];
    g.discard(g.inst('marsh'), a);
    g.discard(g.inst('p_sword'), b);
    g.discard(g.inst('shadow'), b);
    expect(g.s.advDiscard[0]).toBe('marsh');
    expect(g.s.advDiscard[g.s.advDiscard.length - 1]).toBe('shadow');
    // 弃掉随从（经 loseFollower）也算
    const f = give(g, a.followers, 'prince');
    drive(g, g.loseFollower(a, f, '测试'));
    expect(g.s.advDiscard[0]).toBe('prince');
  });
  it('末日之剑：角色对角色战斗中攻击骰掷出 1 自动落败，双方都掷出 1 算平手', () => {
    const g = newGame(['blood_moon']);
    const [a, b] = cast(g);
    give(g, a.objects, 'doomsword');
    const h = REG.hooks.find((x) => x.fightResult && x.visitCard)!;
    g.s.ext.lastFight = { me: 9, foe: 4, myRoll: 1, foeRoll: 3 };
    expect(drive(g, h.fightResult!(g, a, 'win', false, b))).toBe('lose');
    give(g, b.objects, 'doomsword');
    g.s.ext.lastFight = { me: 9, foe: 4, myRoll: 1, foeRoll: 1 };
    expect(drive(g, h.fightResult!(g, a, 'win', false, b))).toBe('tie');
  });
  it('角色对角色时，每一方的结果钩子都看到自己角度的攻击骰', () => {
    const g = newGame([]);
    const [a, b] = cast(g);
    const got: Record<number, { me: number; foe: number; myRoll: number; foeRoll: number }> = {};
    withHook({
      *fightResult(gg, p, result) {
        got[p.seat] = { ...(gg.s.ext.lastFight as { me: number; foe: number; myRoll: number; foeRoll: number }) };
        return result;
      },
    }, () => drive(g, characterBattle(g, a, b, false), (d) => (d.tag === 'reward' ? 'life' : d.tag === 'reroll' || d.tag === 'yesno' ? d.options[d.options.length - 1].v : undefined)));
    expect(got[a.seat].me).toBe(got[b.seat].foe);
    expect(got[a.seat].myRoll).toBe(got[b.seat].foeRoll);
    expect(got[a.seat].myRoll).toBeGreaterThan(0);
  });
});

describe('布卡 / 克雷尔 / 波尔杜的限制', () => {
  const foeOf = (g: Game, id: string): Foe => ({ name: id, value: 7, psychic: id === 'boukha', cards: [g.inst(id)], rule: REG.enemy[id] });
  it('克雷尔：其他扩展的战斗前选项（城市的弓）不出现', () => {
    const g = newGame(['city', 'nether_realm']);
    const [a] = cast(g);
    give(g, a.objects, 'bow');
    const menu = (foe: Foe) => {
      const seen: Decision[] = [];
      drive(g, fightCreature(g, a, foe, {}), (d) => (d.tag === 'fight' ? 'roll' : undefined), seen);
      return seen.find((d) => d.tag === 'fight')!.options.map((o) => o.v);
    };
    a.lives = 99;
    expect(menu({ name: '强盗', value: 1, psychic: false })).toContain('ct:bow');
    expect(menu(foeOf(g, 'crail'))).not.toContain('ct:bow');
  });
  it('克雷尔：失去生命时守护之戒不能用；布卡：殉道圣徒不能用', () => {
    const g = newGame(['highland', 'frostmarch', 'nether_realm']);
    const [a] = cast(g);
    a.lives = 5;
    give(g, a.objects, 'ring_of_protection');
    const seen: Decision[] = [];
    drive(g, g.loseLife(a, 1, '克雷尔', { fight: true, rule: REG.enemy.crail }), undefined, seen);
    expect(a.lives).toBe(4);
    expect(seen.some((d) => d.prompt.includes('守护之戒'))).toBe(false);
    a.objects = [];
    give(g, a.followers, 'hieromartyr');
    const seen2: Decision[] = [];
    drive(g, g.loseLife(a, 1, '布卡', { fight: true, psychic: true, rule: REG.enemy.boukha }), undefined, seen2);
    expect(a.lives).toBe(3);
    expect(seen2.some((d) => d.prompt.includes('殉道圣徒'))).toBe(false);
    // 没有限制时照常可用
    drive(g, g.loseLife(a, 1, '战斗', { fight: true }));
    expect(a.lives).toBe(3);
  });
  it('克雷尔：攻击骰改点数的物品（真理之剑）也不能用', () => {
    const g = newGame(['sacred_pool', 'nether_realm']);
    const [a] = cast(g);
    give(g, a.objects, 'sword_of_truth');
    const h = REG.hooks.find((x) => x.attackRolled)!;
    const roll = (vs: Foe) => {
      const mine = [2];
      drive(g, h.attackRolled!(g, a, { mine, theirs: [5], psychic: false, vs, score: () => [mine[0], 5] }));
      return mine[0];
    };
    expect(roll({ name: '强盗', value: 4, psychic: false })).toBe(6);
    expect(roll(foeOf(g, 'crail'))).toBe(2);
  });
  it('黑龙：城市的全身板甲也不能用', () => {
    const g = newGame(['city', 'dragon']);
    const [a] = cast(g);
    give(g, a.objects, 'full_plate');
    const h = REG.hooks.find((x) => x.fightResult && x.pvpMenu && x.beforeReward && x.fightBonus && x.afterVictory && x.drawBase)!;
    const plateRolls = () => g.s.log.filter((l) => l.t.includes('全身板甲')).length;
    drive(g, h.fightResult!(g, a, 'lose', false, { name: '强盗', value: 4, psychic: false }));
    expect(plateRolls()).toBeGreaterThan(0);
    const before = plateRolls();
    g.s.ext.blackDragon = a.seat;
    expect(drive(g, h.fightResult!(g, a, 'lose', false, { name: '黑龙', value: 7, psychic: false }))).toBe('lose');
    expect(plateRolls()).toBe(before);
    // 龙亡灵（不能用盔甲）也一样
    delete g.s.ext.blackDragon;
    expect(drive(g, h.fightResult!(g, a, 'lose', false, { name: '龙亡灵', value: 7, psychic: false, rule: { noArmour: true } }))).toBe('lose');
    expect(plateRolls()).toBe(before);
  });
});

describe('法术限制', () => {
  it('咒缚护符：在内域时，作用于他的战斗法术（火球）不出现', () => {
    const g = newGame(['reaper', 'cataclysm']);
    const [a, b] = cast(g, 'i2');
    give(g, a.spells, 'fireball');
    a.castMax = 1;
    const menu = () => {
      const seen: Decision[] = [];
      drive(g, characterBattle(g, a, b, false), (d) => (d.tag === 'fight' ? 'roll' : d.tag === 'reward' ? 'life' : undefined), seen);
      return seen.find((d) => d.tag === 'fight' && d.seat === a.seat)!.options.map((o) => o.v);
    };
    b.lives = a.lives = 99;
    expect(menu().some((v) => v.startsWith('bspell:'))).toBe(true);
    give(g, b.objects, 'spellbound_talisman');
    expect(menu().some((v) => v.startsWith('bspell:'))).toBe(false);
  });
  it('咒缚护符：焚咒术不能以他为目标', () => {
    const g = newGame(['firelands', 'cataclysm']);
    const [a, b] = cast(g, 'i2');
    give(g, b.spells, 'counterspell');
    expect(REG.spell.spell_scorch.usable!(g, a)).toBe(true);
    give(g, b.objects, 'spellbound_talisman');
    expect(REG.spell.spell_scorch.usable!(g, a)).toBe(false);
  });
  it('伊夫利特女术士：反制窗口里的反制术也要先焚毁另一个法术', () => {
    const g = newGame(['firelands']);
    const [a, b] = cast(g, 'o5');
    g.s.spaces.o9.cards.push(g.inst('ifrit_sorceress'));
    give(g, b.spells, 'counterspell');
    const other = give(g, b.spells, 'healing');
    const top = g.s.spellDeck[g.s.spellDeck.length - 1];
    expect(drive(g, counterWindow(g, a, '测试法术'), (d) => (d.seat === b.seat && d.options.some((o) => o.v === 'counter') ? 'counter' : undefined))).toBe(true);
    expect(b.spells).not.toContain(other);
    expect((g.s.ext.burnt as string[]).includes('healing')).toBe(true);
    expect((g.s.ext.burnt as string[]).includes(top)).toBe(true);
    // 只剩反制术一个法术时不能施放
    give(g, b.spells, 'counterspell');
    b.cast = 0;
    const seen: Decision[] = [];
    expect(drive(g, counterWindow(g, a, '测试法术'), undefined, seen)).toBe(false);
    expect(seen).toHaveLength(0);
  });
});

describe('火焰之地：征召、烈焰诅咒', () => {
  it('军阀可以征召老妖婆，不被她缠上', () => {
    const g = newGame(['firelands']);
    const [a] = cast(g);
    a.char = 'warlord';
    const keep = give(g, a.followers, 'prince');
    const hag = g.inst('cursed_by_a_hag');
    g.s.spaces.o1.cards = [hag];
    drive(g, resolveEvent(g, a, hag, false));
    expect(a.followers).toContain(keep);
    expect(a.followers.some((f) => f.on?.includes(hag))).toBe(true);
    expect(a.followers.some((f) => f.id === 'cursed_by_a_hag')).toBe(false);
  });
  it('烈焰诅咒：抽到的法术、卡牌效果抽到的牌也被焚毁', () => {
    const g = newGame(['firelands']);
    const [a] = cast(g);
    a.craft = 5;
    g.s.ext.curseFlame = { seat: a.seat, turn: g.s.turn, fired: false };
    drive(g, g.gainSpell(a, 1));
    expect(a.spells).toHaveLength(0);
    const top = g.s.adventure[g.s.adventure.length - 1];
    expect(drive(g, g.drawCard(a))).toBeNull();
    expect((g.s.ext.burnt as string[]).includes(top)).toBe(true);
  });
});

describe('大灾变：奥术后裔、回收', () => {
  it('奥术后裔的 ±1 也提供给战斗攻击骰和移动骰', () => {
    const g = newGame(['cataclysm']);
    const [a] = cast(g);
    a.char = 'arcane_scion';
    give(g, a.spells, 'healing');
    const h = REG.hooks.find((x) => x.adjustRoll && x.afterGainCraft)!;
    const atk = [3];
    drive(g, h.adjustRoll!(g, a, atk, '攻击骰', (d) => (d[0] >= 4 ? 1 : -1), { psychic: false }), (d) => d.options.find((o) => o.v === '0:1')?.v);
    expect(atk).toEqual([4]);
    expect(a.spells).toHaveLength(0);
    give(g, a.spells, 'healing');
    const mv = [2];
    const seen: Decision[] = [];
    drive(g, h.adjustRoll!(g, a, mv, '移动'), (d) => d.options.find((o) => o.v === '0:-1')?.v, seen);
    expect(seen).toHaveLength(1);
    expect(mv).toEqual([1]);
    // AI 不为移动骰花法术
    expect(aiChoose(g, { ...seen[0] })).toBe('keep');
  });
  it('回收：卡牌效果抽牌、地下城牌堆也可以施放', () => {
    const g = newGame(['cataclysm', 'dungeon']);
    const [a, b] = cast(g);
    give(g, b.spells, 'reclamation');
    const want = g.s.dungeonDeck.shift()!;
    g.s.dungeonDiscard.push(want);
    const c = drive(g, g.drawCard(a, 'dungeon'), (d) => (d.seat === b.seat && d.tag === 'spell' ? want : undefined));
    expect(c?.id).toBe(want);
    expect(b.spells).toHaveLength(0);
  });
});
