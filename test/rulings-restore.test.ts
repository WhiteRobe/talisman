// 规则裁定里原先“时机 / 范围比原文窄”的简化，改回原文后的回归测试：
// 闪现、奥术营造（X8）、奥伯龙之弓（W8）、神谕者（D5）、奇迹之地 / 唯一护符 / 诅咒教团（X6）、黑冰（F5）
import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION, Moved, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision, type Player } from '../src/engine/types';
import { MIDDLE, OUTER } from '../src/data';
import { REG } from '../src/engine/registry';
import { resolveCards } from '../src/engine/encounter';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

/** 开好一局、走完选角，停在第一个回合之前；所有角色清空成中立的矮人 */
function ready(packs: string[], ending = 'command', seed = 41): Game {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs, charPick: 'random', ending }, seats: seats(3), v: ENGINE_VERSION });
  for (let i = 0; i < 300 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  for (const p of g.s.players) Object.assign(p, { char: 'dwarf', align: 'neutral', objects: [], followers: [], spells: [], trophies: [], str: 0, craft: 0, lives: 5, fate: 0, dark: 0, toad: 0, miss: 0, cast: 0, gold: 0, tokens: {} });
  return g;
}

/** 单独驱动一个生成器：pick 返回 undefined 时交给 AI */
function drive<T>(g: Game, gen: Gen<T>, pick: (d: Decision) => string | undefined = () => undefined): { value?: T; thrown?: unknown; asked: Decision[] } {
  const asked: Decision[] = [];
  let input: string[] | undefined;
  for (let i = 0; i < 400; i++) {
    let r: IteratorResult<Decision[], T>;
    try {
      r = gen.next(input as string[]);
    } catch (e) {
      return { thrown: e, asked };
    }
    if (r.done) return { value: r.value, asked };
    asked.push(...r.value);
    input = r.value.map((d) => pick(d) ?? aiChoose(g, d));
  }
  throw new Error('决策太多，可能卡住了');
}
/** 依次跑所有扩展的 afterMove 钩子 */
const afterMove = (g: Game, p: Player) => (function* () { for (const h of REG.hooks) if (h.afterMove) yield* h.afterMove(g, p); })();
/** 固定之后掷出的骰子（用完后一律 3） */
function fixDice(g: Game, list: number[]) {
  const q = [...list];
  g.d6 = () => (q.length ? q.shift()! : 3);
}
let uid = 90000;
const card = (id: string) => ({ uid: ++uid, id });

describe('闪现、奥术营造：别人移动后也可以施放（X8）', () => {
  it('闪现：别的角色可以在他移动后把他传送 1 格（AI 把他从宝物上挪到强敌那一格）', () => {
    const g = ready(['base', 'cataclysm']);
    const [p, q] = g.s.players;
    p.space = OUTER[6];
    g.s.spaces[OUTER[6]].cards.push(card('sword'));
    g.s.spaces[OUTER[7]].cards.push(card('dragon'));
    q.space = MIDDLE[3];
    q.spells.push(card('blink_spell'));
    const r = drive(g, afterMove(g, p));
    expect(r.thrown).toBeUndefined();
    expect(p.space).toBe(OUTER[7]);
    expect(q.spells).toHaveLength(0);
  });
  it('闪现：不值得时 AI 不施放；被问的是持有者，不是移动的角色', () => {
    const g = ready(['base', 'cataclysm']);
    const [p, q] = g.s.players;
    p.space = OUTER[6];
    q.spells.push(card('blink_spell'));
    const r = drive(g, afterMove(g, p));
    expect(r.asked.some((d) => d.seat === q.seat && d.options.some((o) => o.v === 'blink'))).toBe(true);
    expect(p.space).toBe(OUTER[6]);
    expect(q.spells).toHaveLength(1);
  });
  it('奥术营造：同区域的角色可以对别人刚停下的格子施放（AI 给善良角色放尸骨场）', () => {
    const g = ready(['base', 'cataclysm']);
    const [p, q, r] = g.s.players;
    p.space = OUTER[9];
    p.align = 'good';
    q.space = OUTER[1];
    q.spells.push(card('arcane_construction'));
    r.space = MIDDLE[1];
    r.spells.push(card('arcane_construction'));
    const res = drive(g, afterMove(g, p));
    expect(res.asked.some((d) => d.seat === r.seat)).toBe(false);
    expect((g.s.ext.terrain as Record<string, string>)[OUTER[9]]).toBe('terrain_bonefield');
    expect(q.spells).toHaveLength(0);
  });
  it('自己施放仍走移动后菜单：奥术营造给自己挑好地形', () => {
    const g = ready(['base', 'cataclysm']);
    const [p] = g.s.players;
    p.space = OUTER[9];
    p.align = 'good';
    drive(g, REG.spell.arcane_construction.cast!(g, p, card('arcane_construction')));
    expect((g.s.ext.terrain as Record<string, string>)[OUTER[9]]).toBe('terrain_monastery');
  });
  it('诅咒教团揭晓后 AI 不互相使绊子', () => {
    const g = ready(['base', 'cataclysm']);
    const [p, q] = g.s.players;
    g.s.ext.cult = true;
    p.space = OUTER[6];
    g.s.spaces[OUTER[6]].cards.push(card('sword'));
    g.s.spaces[OUTER[7]].cards.push(card('dragon'));
    q.spells.push(card('blink_spell'));
    drive(g, afterMove(g, p));
    expect(p.space).toBe(OUTER[6]);
  });
});

describe('奥伯龙之弓：移动之后射击（W8）', () => {
  it('移动后可以花 1 点黑暗命运射 4 格内的角色；回合开始菜单里不再有这个选项', () => {
    const g = ready(['base', 'woodland']);
    const [p, q] = g.s.players;
    p.space = OUTER[3];
    q.space = OUTER[6];
    q.lives = 1;
    g.s.players[2].space = MIDDLE[8];
    Object.assign(p, { fate: 2, dark: 2 });
    p.objects.push(card('oberons_bow'));
    const menu = REG.hooks.flatMap((h) => h.turnMenu?.(g, p) ?? []);
    expect(menu.some((o) => o.label.includes('奥伯龙'))).toBe(false);
    const r = drive(g, afterMove(g, p));
    expect(r.asked.some((d) => d.prompt.includes('奥伯龙之弓'))).toBe(true);
    expect(q.lives <= 0 || q.char === null).toBe(true);
    expect(p.fate).toBe(1);
  });
  it('光明面朝上、没有黑暗命运或射程内没人时不问', () => {
    const g = ready(['base', 'woodland']);
    const [p, q] = g.s.players;
    p.space = OUTER[3];
    q.space = OUTER[6];
    Object.assign(p, { fate: 2, dark: 0 });
    p.objects.push(card('oberons_bow'));
    expect(drive(g, afterMove(g, p)).asked).toHaveLength(0);
    Object.assign(p, { fate: 2, dark: 2 });
    q.space = OUTER[16];
    g.s.players[2].space = OUTER[18];
    expect(drive(g, afterMove(g, p)).asked).toHaveLength(0);
  });
});

describe('神谕者：按任意顺序放回地下城牌堆顶 5 张（D5）', () => {
  it('逐张决定顺序', () => {
    const g = ready(['base', 'dungeon']);
    const [p] = g.s.players;
    g.s.dungeonDeck.push('giant_beetle', 'gnoll', 'torch', 'giant_rat', 'goblin_tunneler');
    // 从上往下依次放成 order
    const order = ['gnoll', 'giant_rat', 'giant_beetle', 'goblin_tunneler', 'torch'];
    drive(g, REG.stranger.oracle(g, p, card('oracle')), (d) => {
      const k = Number(d.prompt.match(/第 (\d) 张/)?.[1]);
      return k ? order[k - 1] : undefined;
    });
    const want = [...order].reverse();
    expect(g.s.dungeonDeck.slice(-5)).toEqual(want);
  });
});

describe('奇迹之地：遭遇之后掷骰收牌（X6）', () => {
  it('事件结算完后可以按技巧收走（从弃牌堆取回），不在抽到时问', () => {
    const g = ready(['base', 'cataclysm'], 'end_lands_of_wonder');
    const [p] = g.s.players;
    p.craft = 6;
    p.space = OUTER[9];
    const ev = card('angel');
    g.s.spaces[p.space].cards.push(ev);
    const before = g.s.advDiscard.length;
    fixDice(g, [1, 1]);
    const r = drive(g, resolveCards(g, p, { blocked: false }), (d) => (d.prompt.startsWith('奇迹之地') ? String(ev.uid) : undefined));
    expect(r.thrown).toBeUndefined();
    expect(p.tokens?.wonder).toBe(1);
    expect(g.s.advDiscard.length).toBe(before);
    expect(g.s.spaces[p.space].cards).not.toContain(ev);
  });
  it('拿起物品后可以按力量收走；力量类、技巧类每回合各一次', () => {
    const g = ready(['base', 'cataclysm'], 'end_lands_of_wonder');
    const [p] = g.s.players;
    p.str = 6;
    p.craft = 6;
    p.space = OUTER[9];
    const sword = card('sword');
    const axe = card('axe');
    g.s.spaces[p.space].cards.push(sword, axe);
    fixDice(g, [1, 1]);
    const r = drive(g, resolveCards(g, p, { blocked: false }), (d) => (d.prompt.startsWith('奇迹之地') ? d.options.find((o) => o.v !== 'no')!.v : undefined));
    expect(r.asked.filter((d) => d.prompt.startsWith('奇迹之地'))).toHaveLength(1);
    expect(p.tokens?.wonder).toBe(1);
    expect(p.objects).toHaveLength(1);
    // 同一回合再遇到事件：技巧类还能用一次
    const ev = card('angel');
    g.s.spaces[p.space].cards.push(ev);
    fixDice(g, [1, 1]);
    drive(g, resolveCards(g, p, { blocked: false }), (d) => (d.prompt.startsWith('奇迹之地') ? String(ev.uid) : undefined));
    expect(p.tokens?.wonder).toBe(2);
  });
  it('击败敌人后可以把战利品收走；掷骰失败照常留作战利品', () => {
    const g = ready(['base', 'cataclysm'], 'end_lands_of_wonder');
    const [p] = g.s.players;
    p.str = 3;
    p.space = OUTER[9];
    const wolf = card('wolf');
    g.s.spaces[p.space].cards.push(wolf);
    // 攻击骰 6 对 1，然后奇迹之地掷 6+6 失败
    fixDice(g, [6, 1, 6, 6]);
    drive(g, resolveCards(g, p, { blocked: false }), (d) => (d.prompt.startsWith('奇迹之地') ? String(wolf.uid) : d.tag === 'reroll' ? 'keep' : undefined));
    expect(p.trophies).toContain(wolf);
    expect(p.tokens?.wonder ?? 0).toBe(0);
  });
});

describe('唯一护符：从别人手里拿走（X6）', () => {
  it('护符牌堆空了时，获得护符改为从持有者手里拿走唯一护符', () => {
    const g = ready(['base', 'cataclysm'], 'end_one_talisman');
    const [p, q] = g.s.players;
    const one = g.s.ext.oneTalisman as string;
    const t = g.takeTalisman(q)!;
    expect(t.id).toBe(one);
    q.objects.push(t);
    expect(g.talismanLeft(p)).toBe(true);
    expect(g.talismanLeft(q)).toBe(false);
    expect(g.takeTalisman(q)).toBeNull();
    const t2 = g.takeTalisman(p)!;
    expect(t2).toBe(t);
    expect(q.objects).toHaveLength(0);
  });
  it('放在格子上的唯一护符也会被拿走；要弃掉时改为抛弃在持有者脚下', () => {
    const g = ready(['base', 'cataclysm'], 'end_one_talisman');
    const [p, q] = g.s.players;
    const t = g.takeTalisman(q)!;
    q.space = OUTER[11];
    // 先从手里拿掉再弃（大多数弃牌代码的顺序）：按最后的持有者找位置
    g.s.ext.oneHolder = q.seat;
    g.discard(t);
    expect(g.s.spaces[OUTER[11]].cards).toContain(t);
    expect(g.s.decks.ctalisman).toHaveLength(0);
    expect(g.takeTalisman(p)).toBe(t);
    expect(g.s.spaces[OUTER[11]].cards).not.toContain(t);
  });
});

describe('诅咒教团：AI 会去拦邪教徒（X6）', () => {
  const cultGame = () => {
    const g = ready(['base', 'cataclysm'], 'end_cult_of_the_damned');
    g.s.ext.cult = true;
    for (const st of Object.values(g.s.spaces)) st.cards = st.cards.filter((c) => !c.id.startsWith('dz_'));
    return g;
  };
  it('有邪教徒的格子打得过就落上去', () => {
    const g = cultGame();
    const [p] = g.s.players;
    p.space = OUTER[6];
    p.str = 2;
    g.s.spaces[OUTER[9]].cards.push(card('dz_beggar'));
    const d: Decision = { seat: p.seat, tag: 'move', prompt: '移动', options: [{ v: OUTER[3], label: 'a' }, { v: OUTER[9], label: 'b' }, { v: OUTER[2], label: 'c' }] };
    expect(aiChoose(g, d)).toBe(OUTER[9]);
  });
  it('目标：同一环就去邪教徒那里，在另一环先去桥；不进内域', () => {
    const g = cultGame();
    const [p] = g.s.players;
    const end = REG.ending.end_cult_of_the_damned;
    g.s.spaces[MIDDLE[5]].cards.push(card('dz_beggar'));
    p.space = OUTER[10];
    expect(end.aiGoal!(g, p)).toBe('o4');
    p.space = MIDDLE[9];
    expect(end.aiGoal!(g, p)).toBe(MIDDLE[5]);
    p.str = 8;
    p.objects.push(card('talisman'));
    const d: Decision = { seat: p.seat, tag: 'move', prompt: '移动', options: [{ v: 'portal', label: '尝试打开威能之门' }, { v: MIDDLE[6], label: 'x' }] };
    expect(aiChoose(g, d)).toBe(MIDDLE[6]);
  });
  it('教团苏醒后登上王冠不会赢：内域里的 AI 往回走', () => {
    const g = cultGame();
    const [p] = g.s.players;
    g.s.spaces[MIDDLE[5]].cards.push(card('dz_beggar'));
    expect(REG.ending.end_cult_of_the_damned.crownReady!(g, p)).toBe(false);
    p.space = 'i0';
    const d: Decision = { seat: p.seat, tag: 'move', prompt: '内域', options: [{ v: 'i1', label: '前往矿坑' }, { v: 'm0', label: '离开内域' }] };
    expect(aiChoose(g, d)).toBe('m0');
  });
});

describe('黑冰：沿移动方向滑（F5）', () => {
  const iced = (from: string, to: string) => {
    const g = ready(['base', 'frostmarch']);
    const p = g.cur;
    g.s.ext.blackIce = { space: to, owner: (p.seat + 1) % 3 };
    g.s.ext.hopFrom = from;
    g.s.ext.hopTurn = g.s.turn;
    p.space = to;
    const r = drive(g, (function* () { for (const h of REG.hooks) if (h.spaceVisit) yield* h.spaceVisit(g, p, 'fields'); })());
    expect(r.thrown).toBeInstanceOf(Moved);
    return p.space;
  };
  it('逆时针走过来就继续逆时针滑', () => {
    expect(iced(OUTER[8], OUTER[5])).toBe(OUTER[4]);
  });
  it('顺时针走过来就继续顺时针滑', () => {
    expect(iced(OUTER[2], OUTER[5])).toBe(OUTER[6]);
  });
});
