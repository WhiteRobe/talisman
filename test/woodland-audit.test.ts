// 林地逐张核对（第二轮）：实现与卡面不一致处的修正测试
import { describe, expect, it } from 'vitest';
import { EndTurn, Game, ENGINE_VERSION, type Gen } from '../src/engine/game';
import { aiChoose, aiTuning } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision, type Player } from '../src/engine/types';
import { REG } from '../src/engine/registry';
import { CARDS, OUTER, WOODLAND, WOODLAND_GATE } from '../src/data';
import { darkFate, destiniesOf, fateValue, lifeValue, lightFate } from '../src/engine/stats';
import { fightGroup } from '../src/engine/encounter';
import { crossRiver } from '../src/engine/turn';

// 开局角色由 AI 挑：这里沿用旧的选角偏好，让各座位的角色和写这些测试时一样（新偏好会挑到能力互相干扰的扩展角色）
aiTuning.off.add('chars');

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));
const newGame = (seed = 5, packs = ['base', 'woodland']) => new Game({ seed, options: { ...DEFAULT_OPTIONS, packs }, seats: seats(3), v: ENGINE_VERSION });

function runUntil(g: Game, stop: () => boolean, max = 60000) {
  for (let i = 0; i < max && !g.over && !stop(); i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
  }
}

/** 单独驱动一段效果；pick 返回 undefined 时交给 AI；seen 记下所有决策 */
function drive<T>(g: Game, gen: Gen<T>, pick: (d: Decision) => string | undefined = () => undefined, seen: Decision[] = []): T {
  let r = gen.next(undefined as never);
  for (let i = 0; !r.done; i++) {
    if (i > 500) throw new Error('决策太多');
    r = gen.next(r.value.map((d) => {
      seen.push(d);
      return pick(d) ?? aiChoose(g, d);
    }));
  }
  return r.value;
}
/** drive，吞掉 EndTurn：返回 true 表示回合被结束 */
function driveEnd(g: Game, gen: Gen<unknown>, pick: (d: Decision) => string | undefined = () => undefined, seen: Decision[] = []): boolean {
  try {
    drive(g, gen, pick, seen);
    return false;
  } catch (e) {
    if (e instanceof EndTurn) return true;
    throw e;
  }
}

function ready(seed = 5, packs?: string[]) {
  const g = newGame(seed, packs);
  runUntil(g, () => g.s.phase === 'play');
  for (const p of g.s.players) {
    p.space = 'o1';
    p.fate = 2;
    p.dark = 0;
    p.destinies = [];
    p.pathDestiny = undefined;
    p.path = undefined;
    p.spells = [];
    p.followers = [];
    p.objects = [];
    p.lives = 4;
    p.toad = 0;
    p.str = 0;
    p.craft = 0;
  }
  g.s.active = 0;
  const [a, b, c] = g.s.players;
  return { g, a, b, c };
}
const W = () => REG.hooks.find((h) => h.counter && h.drawDeck)!;
const give = (g: Game, p: Player, id: string) => {
  const c = g.inst(id);
  const t = CARDS.find((x) => x.id === id)!.type;
  if (t === 'follower') p.followers.push(c);
  else if (t === 'spell') p.spells.push(c);
  else p.objects.push(c);
  return c;
};
const fixDice = (g: Game, ...seq: number[]) => {
  g.d6 = () => seq.shift() ?? 4;
};
const ccwOuter = (sp: string, n: number) => OUTER[(OUTER.indexOf(sp) - n + OUTER.length * 2) % OUTER.length];

describe('林地核对：敌人', () => {
  it('妖精女巫：两颗攻击骰掷出对子，打赢了先收战利品再变蟾蜍、结束回合', () => {
    const { g, a } = ready();
    a.craft = 6;
    a.gold = 3;
    const w = g.inst('fae_witch');
    g.s.spaces.o1.cards.push(w);
    fixDice(g, 3, 3, 3, 3, 3, 3);
    const ended = driveEnd(g, fightGroup(g, a, [w], true, { blocked: false }), (d) => (d.options.some((o) => o.v === 'roll') ? 'roll' : undefined));
    expect(ended).toBe(true);
    expect(a.trophies.some((t) => t.id === 'fae_witch')).toBe(true);
    expect(a.toad).toBe(3);
    expect(a.gold).toBe(0);
  });

  it('妖精女巫：打输 / 打平时直接变蟾蜍；没掷出对子不变', () => {
    const { g, a, b } = ready();
    drive(g, REG.enemy.fae_witch.afterDoubles!(g, a, g.inst('fae_witch'), 'lose'));
    expect(a.toad).toBe(3);
    b.craft = 6;
    const w = g.inst('fae_witch');
    g.s.spaces.o1.cards.push(w);
    g.s.active = b.seat;
    fixDice(g, 3, 3, 5, 3, 5, 3);
    driveEnd(g, fightGroup(g, b, [w], true, { blocked: false }), (d) => (d.options.some((o) => o.v === 'roll') ? 'roll' : undefined));
    expect(b.toad).toBe(0);
  });

  it('妖驹：在主版图落败也逆时针移动 4 格；在林地里退出入口后接着在外域逆时针走', () => {
    const { g, a } = ready();
    a.space = 'o10';
    expect(driveEnd(g, REG.enemy.shaefoal.onDefeat!(g, a, g.inst('shaefoal')))).toBe(true);
    expect(a.space).toBe(ccwOuter('o10', 4));
    a.space = WOODLAND[1];
    expect(driveEnd(g, REG.enemy.shaefoal.onDefeat!(g, a, g.inst('shaefoal')))).toBe(true);
    expect(a.space).toBe(ccwOuter(WOODLAND_GATE, 2));
  });

  it('普卡（黑暗面）：光暗一样多时先失去光明命运（W2）', () => {
    const { g, a, b } = ready();
    a.fate = 2;
    a.dark = 2;
    b.fate = 2;
    b.dark = 1;
    // 遭遇者无命运时结算卡面靠后的 ☾ 段
    const p = g.s.players[2];
    p.fate = 0;
    p.dark = 0;
    drive(g, REG.enemy.puca.before!(g, p, g.inst('puca'), { name: '普卡', value: 1, psychic: false }));
    expect(lightFate(b)).toBe(0);
    expect(darkFate(b)).toBe(1);
    expect(darkFate(a)).toBe(1);
    expect(a.fate).toBe(1);
  });

  it('斯鲁亚（黑暗面）：由被击败者选择哪名随从被杀死', () => {
    const { g, a } = ready();
    a.fate = 1;
    a.dark = 1;
    give(g, a, 'unicorn_w');
    const keep = give(g, a, 'herbalist_w');
    const seen: Decision[] = [];
    drive(g, REG.enemy.sluagh.onDefeat!(g, a, g.inst('sluagh')), (d) => (d.prompt.startsWith('斯鲁亚') ? String(a.followers.find((f) => f.id === 'unicorn_w')!.uid) : undefined), seen);
    expect(seen.some((d) => d.prompt.startsWith('斯鲁亚'))).toBe(true);
    expect(a.followers).toEqual([keep]);
  });
});

describe('林地核对：陌生人 / 地点 / 事件', () => {
  it('蟾蜍王：在主版图把你变成蟾蜍后，逆时针跳 3 格', () => {
    const { g, a } = ready();
    a.space = 'o10';
    const k = g.inst('toad_king');
    g.s.spaces.o10.cards.push(k);
    expect(driveEnd(g, REG.stranger.toad_king(g, a, k))).toBe(true);
    expect(a.toad).toBe(3);
    expect(g.s.spaces.o10.cards).not.toContain(k);
    expect(g.s.spaces[ccwOuter('o10', 3)].cards).toContain(k);
  });

  it('妖精教母：无缚时也会离开（置入弃牌堆）', () => {
    const { g, a } = ready();
    // 光 1 暗 1 = 无缚
    a.fate = 2;
    a.dark = 1;
    const c = g.inst('faerie_godmother');
    g.s.spaces.o1.cards.push(c);
    const before = { str: a.str, craft: a.craft };
    drive(g, REG.stranger.faerie_godmother(g, a, c));
    expect(g.s.spaces.o1.cards).not.toContain(c);
    expect(a.str).toBe(before.str);
    expect(a.craft).toBe(before.craft);
  });

  it('乌尔德（黑暗面）：命运设为命运值——多了也降到命运值', () => {
    const { g, a } = ready();
    a.fate = fateValue(a) + 2;
    a.dark = a.fate;
    const home = a.space;
    const c = g.inst('urdr');
    driveEnd(g, REG.stranger.urdr(g, a, c));
    expect(a.fate).toBe(fateValue(a));
    void home;
  });

  it('乌尔德（光明面）：生命设为生命值——多了也降到生命值', () => {
    const { g, a } = ready();
    a.lives = lifeValue(a) + 2;
    driveEnd(g, REG.stranger.urdr(g, a, g.inst('urdr')));
    expect(a.lives).toBe(lifeValue(a));
  });

  it('兀尔德之泉：先结算命运之缚，再问要不要花 5 点命运换天命', () => {
    const { g, a, b } = ready();
    a.fate = 4;
    a.dark = 0;
    b.fate = 1;
    b.dark = 1;
    const c = g.inst('urdarbrunnr');
    drive(g, REG.place.urdarbrunnr(g, a, c), (d) => (d.prompt.startsWith('兀尔德之泉：让谁') ? String(b.seat) : d.prompt.includes('换 1 张天命') ? 'yes' : undefined));
    expect(b.fate).toBe(0);
    expect(a.destinies?.length).toBe(1);
    expect(a.fate).toBe(0);
  });

  it('神秘迷雾：遭遇者变成蟾蜍时，本区域其他角色照样掷骰', () => {
    const { g, a, b, c } = ready();
    for (const q of [a, b, c]) q.fate = 0;
    fixDice(g, 1, 3, 3);
    const lb = b.lives;
    const lc = c.lives;
    expect(driveEnd(g, REG.event.mysterious_mist(g, a, g.inst('mysterious_mist'), false))).toBe(true);
    expect(a.toad).toBe(3);
    expect(b.lives).toBe(lb + 1);
    expect(c.lives).toBe(lc + 1);
  });

  it('命运织锦重织：命运全部翻面，结局换成另一张暗置结局，抽到者偷看', () => {
    const { g, a } = ready();
    a.fate = 3;
    a.dark = 1;
    g.s.ending = 'end_judged_by_fate';
    drive(g, REG.event.tapestry_rewoven(g, a, g.inst('tapestry_rewoven'), false));
    expect(darkFate(a)).toBe(2);
    expect(g.s.ending).not.toBe('end_judged_by_fate');
    expect(REG.ending[g.s.ending].revealedOnly).toBeFalsy();
    expect(g.s.log.some((l) => l.to === a.seat && l.t.includes('偷看'))).toBe(true);
  });

  it('芭芭雅嘎（4）：由你选择哪名随从被杀死', () => {
    const { g, a } = ready();
    a.fate = 0;
    a.dark = 0;
    give(g, a, 'unicorn_w');
    const keep = give(g, a, 'herbalist_w');
    fixDice(g, 4);
    drive(g, REG.stranger.baba_yaga(g, a, g.inst('baba_yaga')), (d) => (d.prompt.startsWith('芭芭雅嘎：哪名') ? String(a.followers.find((f) => f.id === 'unicorn_w')!.uid) : undefined));
    expect(a.followers).toEqual([keep]);
  });

  it('妖精丘（黑暗面）：可以选放回林地牌堆还是冒险牌堆顶', () => {
    const { g, a } = ready();
    a.fate = 1;
    a.dark = 1;
    g.s.decks.woodland_discard = ['puca'];
    const top = g.s.adventure.length;
    drive(g, REG.place.faerie_mound(g, a, g.inst('faerie_mound')), (d) => (d.prompt.includes('放到哪个牌堆顶') ? 'no' : undefined));
    expect(g.s.adventure.length).toBe(top + 1);
    expect(g.s.adventure[g.s.adventure.length - 1]).toBe('puca');
  });
});

describe('林地核对：物品 / 随从', () => {
  it('精灵弓：只在战斗中、并且确实用上了它时把小败改成平手', () => {
    const { g, a } = ready();
    give(g, a, 'elven_bow');
    g.s.ext.lastFight = { me: 5, foe: 6 };
    expect(drive(g, W().fightResult!(g, a, 'lose', true, undefined))).toBe('lose');
    g.s.ext.lastFight = { me: 5, foe: 6 };
    expect(drive(g, W().fightResult!(g, a, 'lose', false, undefined))).toBe('tie');
    a.char = 'ancient_oak';
    g.s.ext.lastFight = { me: 5, foe: 6 };
    expect(drive(g, W().fightResult!(g, a, 'lose', false, undefined))).toBe('lose');
  });

  it('丽安南：获得力量或技巧时当场 +1 命运，每次 -1 生命在回合结束时结算', () => {
    const { g, a } = ready();
    give(g, a, 'leanan');
    a.fate = 0;
    a.dark = 0;
    drive(g, g.gainCraft(a, 1));
    expect(a.fate).toBe(1);
    g.gainStr(a, 1);
    expect(a.fate).toBe(2);
    expect(a.lives).toBe(4);
    drive(g, W().turnEnd!(g, a));
    expect(a.lives).toBe(2);
  });

  it('温蒂妮（黑暗面）：别人即将渡河时弃掉温蒂妮，让他的回合立即结束', () => {
    const { g, a, b } = ready();
    b.fate = 1;
    b.dark = 1;
    const u = give(g, b, 'undine');
    expect(driveEnd(g, crossRiver(g, a), (d) => (d.prompt.includes('温蒂妮') ? 'yes' : undefined))).toBe(true);
    expect(b.followers).not.toContain(u);
  });

  it('温蒂妮（光明面）：如同乘木筏渡河，芭芭雅嘎的小屋照样离开', () => {
    const { g, a } = ready();
    give(g, a, 'undine');
    give(g, a, 'baba_yagas_hut');
    a.space = Object.keys(g.s.spaces).find((x) => x.startsWith('o') && W().turnMenu!(g, { ...a, space: x } as Player).some((o) => o.v === 'wl:undine'))!;
    expect(a.space).toBeTruthy();
    const r = drive(g, W().turnAction!(g, a, 'wl:undine'));
    expect(r).toBe('land');
    expect(a.followers.length).toBe(0);
    expect(a.space.startsWith('m')).toBe(true);
  });

  it('幸运币：持有者的回合里，别人不能花黑暗命运（流浪者）', () => {
    const { g, a, b } = ready();
    b.destinies = ['the_vagabond'];
    b.fate = 2;
    b.dark = 2;
    give(g, a, 'lucky_coin');
    const seen: Decision[] = [];
    drive(g, W().moveRoll!(g, a, 3, true), () => undefined, seen);
    expect(seen.some((d) => d.prompt.startsWith('流浪者'))).toBe(false);
    a.objects = [];
    drive(g, W().moveRoll!(g, a, 3, true), () => undefined, seen);
    expect(seen.some((d) => d.prompt.startsWith('流浪者'))).toBe(true);
  });
});

describe('林地核对：路途 / 法术', () => {
  it('宿命之途：路途上的天命算作拥有（命运值 +1、天命之剑可以持有），离开路途后作废', () => {
    const { g, a } = ready();
    g.s.decks.destiny = ['the_blessed'];
    const fv = fateValue(a);
    const lv = lifeValue(a);
    drive(g, W().turnStart!(g, a));
    a.space = WOODLAND[2];
    // 用 Faerie Trod 的路径换上宿命之途
    g.s.decks.path = ['wyrd_path'];
    drive(g, REG.event.faerie_trod(g, a, g.inst('faerie_trod'), false));
    expect(a.path).toBe('wyrd_path');
    expect(destiniesOf(a)).toEqual(['the_blessed']);
    expect(fateValue(a)).toBe(fv + 1);
    expect(lifeValue(a)).toBe(lv + 1);
    a.space = 'o1';
    drive(g, W().turnStart!(g, a));
    expect(a.path).toBeUndefined();
    expect(destiniesOf(a)).toEqual([]);
  });

  it('财运之途：看掷出的移动骰，斥候 +1 之后的点数不算', () => {
    const { g, a } = ready();
    a.char = 'scout';
    a.path = 'path_of_fortune';
    const gold = a.gold;
    const n = drive(g, W().moveRoll!(g, a, 3, true), (d) => (d.prompt.startsWith('斥候') ? 'yes' : undefined));
    expect(n).toBe(4);
    expect(a.gold).toBe(gold);
    drive(g, W().moveRoll!(g, a, 4, true), (d) => (d.prompt.startsWith('斥候') ? 'no' : undefined));
    expect(a.gold).toBe(gold + 1);
  });

  it('坦途的天命：可以移到其他角落版图（林地和内域以外的任意一格）', () => {
    const { g, a } = ready(5, ['base', 'woodland', 'highland']);
    a.path = 'clear_path';
    a.space = WOODLAND[WOODLAND.length - 1];
    const seen: Decision[] = [];
    try {
      drive(g, REG.space.meeting_with_destiny(g, a, 'meeting_with_destiny'), (d) => (d.prompt.startsWith('坦途') ? 'h1' : undefined), seen);
    } catch {
      // Moved
    }
    const d = seen.find((x) => x.prompt.startsWith('坦途'))!;
    expect(d.options.some((o) => o.v === 'h1')).toBe(true);
    expect(d.options.some((o) => o.v.startsWith('w') || o.v.startsWith('i') || o.v === 'crown')).toBe(false);
    expect(a.space).toBe('h1');
  });

  it('铸命术：自己回合开始对自己施放（光明面抽天命）；别人回合开始对有天命的人施放（黑暗面弃天命）', () => {
    const { g, a, b } = ready();
    const fd = REG.spell.forge_destiny;
    g.s.decks.destiny = ['the_wise'];
    a.fate = 3;
    a.dark = 0;
    expect(fd.usable!(g, a)).toBe(true);
    expect(fd.usable!(g, a, b)).toBe(false);
    drive(g, fd.cast!(g, a, g.inst('forge_destiny')));
    expect(a.destinies).toEqual(['the_wise']);
    expect(a.fate).toBe(1);
    b.fate = 3;
    b.dark = 3;
    expect(fd.usable!(g, b, a)).toBe(true);
    drive(g, fd.castOn!(g, b, a, g.inst('forge_destiny')));
    expect(a.destinies).toEqual([]);
    expect(b.fate).toBe(1);
  });

  it('回春术：回满之后可以弃掉任意件物品、随从或法术', () => {
    const { g, a } = ready();
    a.lives = 1;
    const u = give(g, a, 'unicorn_w');
    give(g, a, 'lucky_coin');
    let n = 0;
    drive(g, REG.spell.rejuvenation.cast!(g, a, g.inst('rejuvenation')), (d) => (d.prompt.startsWith('回春术') ? (n++ === 0 ? String(u.uid) : 'done') : undefined));
    expect(a.lives).toBe(lifeValue(a));
    expect(a.followers).not.toContain(u);
    expect(a.objects.length).toBe(1);
  });
});

describe('林地核对：询问期间牌不悬空', () => {
  it('斯库尔德：挑要弃的牌时，看过的牌已经是私人牌摞', () => {
    const { g, a } = ready();
    const total = () => g.s.adventure.length + g.s.advDiscard.length + (g.s.decks[`skuld${a.seat}`]?.length ?? 0);
    const before = total();
    let asked = 0;
    drive(g, REG.event.skuld(g, a, g.inst('skuld'), false), (d) => {
      if (!d.prompt.startsWith('斯库尔德')) return undefined;
      asked++;
      expect(total()).toBe(before);
      return asked === 1 ? d.options[1].v : 'done';
    });
    expect(asked).toBe(2);
    expect(g.s.decks[`skuld${a.seat}`]).toHaveLength(9);
    expect(total()).toBe(before);
  });

  it('高贵者：别人弃掉随从、问要不要拿走时，随从还在原主身上', () => {
    const { g, a, b } = ready();
    b.destinies = ['the_noble'];
    const f = give(g, a, 'unicorn_w');
    let asked = 0;
    drive(g, g.loseFollower(a, f, '测试'), (d) => {
      if (!d.prompt.startsWith('高贵者')) return undefined;
      asked++;
      expect(a.followers).toContain(f);
      return 'no';
    });
    expect(asked).toBe(1);
    expect(a.followers).not.toContain(f);
  });
});
