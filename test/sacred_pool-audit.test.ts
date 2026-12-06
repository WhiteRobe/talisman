// 圣池逐张核对（2026-12）：实现与卡面文字不一致处的修正
import { describe, expect, it } from 'vitest';
import { EndTurn, Game, ENGINE_VERSION, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision, type Player } from '../src/engine/types';
import { REG } from '../src/engine/registry';
import { fightCreature, type Foe } from '../src/engine/combat';
import { drawCards, spaceEffect } from '../src/engine/encounter';
import { alive, canOwn, fateValue } from '../src/engine/stats';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

function newGame(seed = 7, n = 3, packs = ['base', 'sacred_pool'], variants: string[] = ['rewards']) {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs, variants }, seats: seats(n), v: ENGINE_VERSION });
  for (let i = 0; i < 2000 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  return g;
}

type Rule = (d: Decision) => string | undefined;
const when = (prompt: string | RegExp, want: string): Rule => (d) => {
  if (typeof prompt === 'string' ? !d.prompt.includes(prompt) : !prompt.test(d.prompt)) return undefined;
  return d.options.find((o) => o.v === want || o.label.includes(want))?.v;
};

function drive<T>(g: Game, gen: Gen<T>, rules: Rule[] = [], seen: Decision[] = []): T {
  let r = gen.next(undefined as never);
  while (!r.done) {
    const ans = r.value.map((d) => {
      seen.push(d);
      for (const f of rules) {
        const v = f(d);
        if (v !== undefined) return v;
      }
      return aiChoose(g, d);
    });
    r = gen.next(ans);
  }
  return r.value;
}

function driveEnd(g: Game, gen: Gen<unknown>, rules: Rule[] = [], seen: Decision[] = []): boolean {
  try {
    drive(g, gen, rules, seen);
    return false;
  } catch (e) {
    if (e instanceof EndTurn) return true;
    throw e;
  }
}

function dice(g: Game, list: number[]) {
  const q = [...list];
  g.d6 = () => q.shift() ?? 3;
  return q;
}

function setChar(p: Player, id: string, space = 'o1') {
  Object.assign(p, { char: id, out: false, space, objects: [], followers: [], spells: [], trophies: [], str: 0, craft: 0, lives: 4, fate: 0, dark: 0, gold: 0, toad: 0, miss: 0, rewards: [], quest: null, enslaved: false, inner: null, cast: 0, castMax: 3 });
}

const foeOf = (g: Game, id: string, value: number, psychic = false): Foe => {
  const c = g.inst(id);
  return { name: id, value, psychic, cards: [c], rule: REG.enemy[id] };
};
/** 圣池包的钩子（只有它登记了 canAttack） */
const sp = () => REG.hooks.find((h) => h.canAttack)!;

describe('圣池核对：敌人', () => {
  it('黑暗妖精：两颗攻击骰掷出对子，战斗结束后变成蟾蜍（赢了也一样）', () => {
    const g = newGame();
    const p = g.s.players[1];
    setChar(p, 'chivalric_knight');
    p.craft = 3;
    // 角色攻击骰 6；妖精掷 3、3（对子）
    dice(g, [6, 3, 3]);
    const r = drive(g, fightCreature(g, p, foeOf(g, 'dark_fey', 2, true), {}), [when('和', 'roll')]);
    expect(r).toBe('win');
    expect(p.toad).toBeGreaterThan(0);
  });

  it('黑暗妖精：没掷出对子就不变', () => {
    const g = newGame();
    const p = g.s.players[1];
    setChar(p, 'chivalric_knight');
    p.craft = 3;
    dice(g, [6, 3, 4]);
    drive(g, fightCreature(g, p, foeOf(g, 'dark_fey', 2, true), {}), [when('和', 'roll')]);
    expect(p.toad).toBe(0);
  });

  it('火鬃马：被食尸鬼复活成随从后，不能再拿它换坐骑（不会复制出一张牌）', () => {
    const g = newGame();
    const p = g.s.players[1];
    setChar(p, 'ghoul');
    const c = g.inst('firemane');
    const seen: Decision[] = [];
    drive(g, REG.enemy.firemane.onKill!(g, p, c), [when('复活', 'yes')], seen);
    expect(p.followers).toContain(c);
    expect(g.s.advDiscard).not.toContain('firemane');
    expect(seen.some((d) => d.prompt.includes('火鬃马：'))).toBe(false);
    // 留作战利品时照常可以换
    setChar(p, 'chivalric_knight');
    const c2 = g.inst('firemane');
    drive(g, REG.enemy.firemane.onKill!(g, p, c2), [when('火鬃马：', 'yes')]);
    expect(p.trophies).toEqual([]);
    expect(p.followers.map((f) => f.id)).toEqual(['riding_horse_s']);
  });

  it('天军：邪恶角色不能回避；地狱军团：善良角色不能回避', () => {
    const g = newGame();
    const p = g.s.players[1];
    setChar(p, 'dread_knight');
    p.align = 'evil';
    expect(REG.enemy.heavenly_host.noEvadeIf!(g, p)).toBe(true);
    expect(REG.enemy.infernal_legion.noEvadeIf!(g, p)).toBe(false);
    p.spells = [g.inst('invisibility')];
    const seen: Decision[] = [];
    dice(g, [6, 1]);
    drive(g, fightCreature(g, p, foeOf(g, 'heavenly_host', 1, true), {}), [], seen);
    expect(seen.some((d) => d.options.some((o) => o.v === 'evade:invis'))).toBe(false);
    // 同一张牌，中立角色可以施放隐身回避
    setChar(p, 'dread_knight');
    p.align = 'neutral';
    p.spells = [g.inst('invisibility')];
    const seen2: Decision[] = [];
    dice(g, [6, 1]);
    drive(g, fightCreature(g, p, foeOf(g, 'heavenly_host', 1, true), {}), [], seen2);
    expect(seen2.some((d) => d.options.some((o) => o.v === 'evade:invis'))).toBe(true);
  });
});

describe('圣池核对：随从', () => {
  it('死亡追猎者：落败但盔甲挡住了伤害，不会被杀死', () => {
    const g = newGame();
    const p = g.s.players[1];
    setChar(p, 'chivalric_knight');
    p.followers = [g.inst('deathstalker')];
    p.objects = [g.inst('armour')];
    // 攻击骰 1 对 6 落败；盔甲掷 6 挡住
    dice(g, [1, 6, 6]);
    drive(g, fightCreature(g, p, foeOf(g, 'pit_fiend', 4), {}), [when('和', 'roll')]);
    expect(alive(p)).toBe(true);
    expect(p.lives).toBe(4);
    // 之后别的原因失去生命也不算
    drive(g, g.loseLife(p, 1, '测试'));
    expect(alive(p)).toBe(true);
    expect(p.lives).toBe(3);
  });

  it('死亡追猎者：落败并失去生命就被杀死', () => {
    const g = newGame();
    const p = g.s.players[1];
    setChar(p, 'chivalric_knight');
    p.followers = [g.inst('deathstalker')];
    dice(g, [1, 6]);
    drive(g, fightCreature(g, p, foeOf(g, 'pit_fiend', 4), {}), [when('和', 'roll')]);
    expect(alive(p)).toBe(false);
  });

  it('正义捍卫者：遭遇他主人的角色把他带走，主人回避了就不走', () => {
    const g = newGame();
    const [a, b] = [g.s.players[1], g.s.players[2]];
    setChar(a, 'cleric');
    setChar(b, 'chivalric_knight');
    b.followers = [g.inst('defender_of_justice')];
    drive(g, sp().afterPvp!(g, a, b, '对方回避'));
    expect(b.followers.map((f) => f.id)).toEqual(['defender_of_justice']);
    drive(g, sp().afterPvp!(g, a, b, ''));
    expect(b.followers).toEqual([]);
    expect(a.followers.map((f) => f.id)).toEqual(['defender_of_justice']);
  });

  it('誓约向导 / 誓约神谕者：只有持有任务时才会加入', () => {
    const g = newGame();
    const p = g.s.players[1];
    setChar(p, 'cleric');
    expect(canOwn(p, 'oathsworn_guide')).toBe(false);
    expect(canOwn(p, 'oathsworn_oracle')).toBe(false);
    p.quest = { id: 'q_enemy' } as Player['quest'];
    expect(canOwn(p, 'oathsworn_guide')).toBe(true);
    expect(canOwn(p, 'oathsworn_oracle')).toBe(true);
  });

  it('伪先知：拜访女魔法师之后才可以甩掉，只到城市不算', () => {
    const g = newGame();
    const p = g.s.players[1];
    setChar(p, 'cleric', 'o12');
    p.followers = [g.inst('false_prophet')];
    // 只遭遇城市之前（spaceVisit）不再询问
    const seen: Decision[] = [];
    drive(g, sp().spaceVisit!(g, p, 'city'), [], seen);
    expect(seen.some((d) => d.prompt.includes('伪先知'))).toBe(false);
    // 没东西卖、生命满：只能找女魔法师，掷 4 得 1 点智力
    dice(g, [4]);
    drive(g, spaceEffect(g, p, 'city'));
    drive(g, sp().turnEnd!(g, p), [when('伪先知', 'yes')]);
    expect(p.followers).toEqual([]);
  });

  it('任务奖励“人情债”：翻出的随从可以不拿（不拿就没有奖励）', () => {
    const g = newGame();
    const p = g.s.players[1];
    setChar(p, 'cleric');
    g.s.decks.reward.push('qr_a_favour_owed');
    g.s.adventure.push('mendicant', 'pit_fiend');
    drive(g, sp().questReward!(g, p), [when('拿护符', '抽任务奖励'), when('托钵僧', 'no')]);
    expect(p.followers).toEqual([]);
    expect(g.s.advDiscard.slice(-2)).toEqual(['pit_fiend', 'mendicant']);
  });
});

describe('圣池核对：物品与地点', () => {
  it('邪眼：掷完攻击骰、落后时才询问，弃掉后自动获胜', () => {
    const g = newGame();
    const p = g.s.players[1];
    setChar(p, 'dread_knight');
    p.align = 'evil';
    p.objects = [g.inst('baleful_eye')];
    const seen: Decision[] = [];
    dice(g, [1, 6]);
    const r = drive(g, fightCreature(g, p, foeOf(g, 'pit_fiend', 4), {}), [when('和', 'roll'), when('邪眼', 'yes')], seen);
    expect(r).toBe('win');
    expect(p.objects).toEqual([]);
    // 战斗前菜单里不再有邪眼
    expect(seen.some((d) => d.options.some((o) => o.label.includes('邪眼') && !d.prompt.includes('邪眼')))).toBe(false);
  });

  it('藏宝图：每抽到 1 件物品额外得 1 金币，格上原有的物品不算', () => {
    const g = newGame();
    const p = g.s.players[1];
    setChar(p, 'cleric', 'o1');
    p.objects = [g.inst('treasure_map_pool')];
    g.s.spaces.o1.cards = [g.inst('gilded_compass')];
    g.s.adventure.push('treasure_chest_pool', 'gilded_compass', 'baleful_eye');
    drive(g, drawCards(g, p, 4));
    expect(p.gold).toBe(3);
  });

  it('大教堂视为拜访礼拜堂：神圣遗物补满命运', () => {
    const g = newGame();
    const p = g.s.players[1];
    setChar(p, 'chivalric_knight');
    p.objects = [g.inst('holy_relic')];
    const c = g.inst('cathedral');
    g.s.spaces.o1.cards = [c];
    dice(g, [1]);
    drive(g, REG.place.cathedral(g, p, c));
    expect(p.fate).toBe(fateValue(p));
  });

  it('万神殿（R4）：每种阵营卡只有 1 张，拿过的阵营不能再选', () => {
    const g = newGame();
    const [a, b] = [g.s.players[1], g.s.players[2]];
    setChar(a, 'cleric');
    setChar(b, 'chivalric_knight');
    a.align = b.align = 'good';
    const c = g.inst('pantheon_s');
    g.s.spaces.o1.cards = [c];
    drive(g, REG.place.pantheon_s(g, a, c), [when('万神殿', 'neutral')]);
    expect(a.align).toBe('neutral');
    const seen: Decision[] = [];
    drive(g, REG.place.pantheon_s(g, b, c), [when('万神殿', 'evil')], seen);
    expect(seen.find((d) => d.prompt.includes('万神殿'))!.options.map((o) => o.v)).toEqual(['none', 'evil']);
    expect(b.align).toBe('evil');
  });

  it('财富传闻：两张可以同时在场，各自计金币', () => {
    const g = newGame();
    const p = g.s.players[1];
    setChar(p, 'cleric', 'o1');
    dice(g, [2, 1]);
    drive(g, REG.event.rumour_of_riches_pool(g, p, g.inst('rumour_of_riches_pool'), true));
    drive(g, REG.event.rumour_of_riches_pool(g, p, g.inst('rumour_of_riches_pool'), true));
    for (let i = 0; i < 4; i++) drive(g, sp().moveRoll!(g, p, 1, true));
    expect(p.gold).toBe(3);
    expect(g.s.ext.rumourPools).toBeUndefined();
  });
});

describe('圣池核对：法术、奖励与结局', () => {
  it('神裁术掷出 1：直接被杀死（牧师弃命运也挡不住）', () => {
    const g = newGame();
    const [q, t] = [g.s.players[1], g.s.players[2]];
    setChar(q, 'magus');
    setChar(t, 'cleric');
    t.fate = 2;
    // 花命运重掷也还是 1
    dice(g, [1, 1, 1]);
    driveEnd(g, REG.spell.vindication.castOn!(g, q, t, g.inst('vindication')), [when('牧师', 'yes')]);
    expect(alive(t)).toBe(false);
  });

  it('圣池结局：“立即弃掉”的奖励也面朝下留着计数', () => {
    const g = newGame();
    const p = g.s.players[1];
    setChar(p, 'cleric');
    g.s.ending = 'end_sacred_pool';
    for (let i = 0; i < 4; i++) {
      g.s.decks.reward.push('qr_vast_wealth');
      drive(g, sp().questReward!(g, p), [when('拿护符', '抽任务奖励')]);
    }
    expect(p.rewards).toEqual([]);
    expect(p.gold).toBe(12);
    expect(REG.ending.end_sacred_pool.crownReady!(g, p)).toBe(true);
  });
});
