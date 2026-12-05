// rulings 里最后一批“简化 / 未实现”改回卡牌原文后的回归测试（引擎版本 6）：
// “随时”类的打断窗口、牌上的法术按时机施放、原文“可以”改成询问、共享胜利，以及几张核对原文后改过的牌
import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION, GameOver, castSpell, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, winnersOf, type CardInst, type Decision } from '../src/engine/types';
import { BRIDGE, CARD, CARDS, OUTER, SPACES } from '../src/data';
import { REG } from '../src/engine/registry';
import { anyTimeDo, anyTimeMenu, anyTimeWindow } from '../src/engine/anytime';
import { resolveEvent, druidShift } from '../src/engine/effects';
import { drawCards } from '../src/engine/encounter';
import { attackBase, characterBattle } from '../src/engine/combat';
import { immobilityWindow } from '../src/engine/spells';
import { rollMove, sellObjects } from '../src/engine/turn';
import { magicUsable, strength } from '../src/engine/stats';
import { earnInputOf } from '../src/shared/coins';
import { digestGame } from '../src/shared/stats';
import { matchWinnerNames, matchWon } from '../src/client/api';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

/** 开好一局、走完选角，停在第一个回合之前；所有角色清空成中立的矮人 */
function ready(packs: string[], ending = 'command', seed = 41): Game {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs, charPick: 'random', ending }, seats: seats(3), v: ENGINE_VERSION });
  for (let i = 0; i < 300 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  g.s.players.forEach((p, i) => Object.assign(p, {
    char: 'dwarf', align: 'neutral', objects: [], followers: [], spells: [], trophies: [], str: 0, craft: 0, lives: 5, fate: 0, dark: 0, toad: 0, miss: 0,
    cast: 0, castMax: 3, gold: 0, tokens: {}, space: OUTER[i * 2 + 1], rewards: [], quest: null,
  }));
  g.s.active = 0;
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
/** 选项文字里含 text 的那一项（问句含 prompt 时） */
const choose = (prompt: string, text: string) => (d: Decision) => (d.prompt.includes(prompt) ? d.options.find((o) => o.label.includes(text) || o.v === text)?.v : undefined);
function fixDice(g: Game, list: number[]) {
  const q = [...list];
  g.d6 = () => (q.length ? q.shift()! : 3);
}
let uid = 70000;
const card = (id: string): CardInst => ({ uid: ++uid, id });
const idOf = (f: (c: (typeof CARDS)[number]) => boolean) => CARDS.find(f)!.id;
/** 依次跑所有扩展的某个钩子 */
const hooks = <K extends keyof (typeof REG.hooks)[number]>(k: K) => REG.hooks.filter((h) => h[k]).map((h) => h[k]!);

describe('“随时”类的打断窗口（R10 / L33 / S10 / H10）', () => {
  it('灭火术：别人回合里火山喷发要焚毁他的牌之前，他可以先施放，牌不被焚毁', () => {
    const g = ready(['base', 'firelands']);
    const [p, q] = g.s.players;
    q.space = OUTER[5];
    g.s.ext.fire = { [OUTER[5]]: 1 };
    q.objects = [card('p_sword')];
    q.spells = [card('extinguish')];
    const r = drive(g, REG.event.eruption(g, p, card('eruption'), false) as Gen);
    expect(r.thrown).toBeUndefined();
    expect(r.asked.some((d) => d.seat === q.seat && d.options.some((o) => o.label.includes('灭火术')))).toBe(true);
    expect(q.objects.map((o) => o.id)).toEqual(['p_sword']);
    expect(g.s.ext[`extinguish${q.seat}`]).toBeDefined();
    expect(q.lives).toBe(4);
  });

  it('寒冬之油：物品要被焚毁之前可以抹上，本回合物品防火', () => {
    const g = ready(['base', 'firelands']);
    const [p, q] = g.s.players;
    q.space = OUTER[5];
    g.s.ext.fire = { [OUTER[5]]: 1 };
    q.objects = [card('winter_oil'), card('p_sword')];
    drive(g, REG.event.eruption(g, p, card('eruption'), false) as Gen);
    expect(q.objects.map((o) => o.id)).toEqual(['p_sword']);
    expect(g.s.ext[`winterOil${q.seat}`]).toBe(g.s.turn);
  });

  it('圣约瑟芬：即将失去最后 1 条生命时可以先请她治满', () => {
    const g = ready(['base', 'reaper']);
    const [p] = g.s.players;
    p.lives = 1;
    p.followers = [card('st_josephine')];
    const r = drive(g, g.loseLife(p, 1, '测试'));
    expect(r.asked.some((d) => d.resp?.stakes === 'high' && d.options.some((o) => o.label.includes('圣约瑟芬')))).toBe(true);
    expect(p.lives).toBe(4);
    expect(p.followers).toHaveLength(0);
  });

  it('毁灭之杖：别人回合开始时可以削弱领先的人；药剂、祝福在战斗前也能用', () => {
    const g = ready(['base', 'reaper']);
    const [p, q] = g.s.players;
    p.space = 'crown';
    p.str = 3;
    q.objects = [card('rod_of_ruin')];
    drive(g, anyTimeWindow(g, [q], { at: 'other', active: p }));
    expect(p.str).toBe(1);
    expect(q.objects).toHaveLength(0);
    // 战斗前：力量药剂、祝福
    q.objects = [card('elixir_of_might')];
    q.spells = [card('blessed')];
    const menu = anyTimeMenu(g, q, { at: 'battle', psychic: false });
    expect(menu.find((o) => o.label.includes('力量药剂'))?.rate).toBeGreaterThan(0);
    expect(menu.some((o) => o.label.includes('祝福'))).toBe(true);
    // 灵能战斗前力量药剂不划算
    expect(anyTimeMenu(g, q, { at: 'battle', psychic: true }).find((o) => o.label.includes('力量药剂'))?.rate).toBeLessThan(0);
  });

  it('暂时转变：阵营决定结果的遭遇之前也会问（不是德鲁伊也行）', () => {
    const g = ready(['base', 'sacred_pool']);
    const [p] = g.s.players;
    p.align = 'evil';
    p.spells = [card('temporary_change')];
    drive(g, druidShift(g, p, '天使', (a) => (a === 'good' ? 0.5 : a === 'evil' ? -0.6 : 0)));
    expect(p.align).toBe('good');
    expect(g.s.ext[`tempAlign${p.seat}`]).toBeDefined();
    expect(p.spells).toHaveLength(0);
  });

  it('占星师的牌：别人回合开始时也能放回牌堆顶', () => {
    const g = ready(['base', 'highland']);
    const [p, q] = g.s.players;
    const id = idOf((c) => c.deck === 'adventure' && c.pack === 'base' && c.type === 'object');
    g.s.ext[`astro${q.seat}`] = id;
    const opt = anyTimeMenu(g, q, { at: 'other', active: p }).find((o) => o.v === 'any:astrologer:top');
    expect(opt).toBeDefined();
    drive(g, anyTimeDo(g, q, opt!.v, { at: 'other', active: p }));
    expect(g.s.adventure.at(-1)).toBe(id);
    expect(g.s.ext[`astro${q.seat}`]).toBeUndefined();
  });

  it('祝祷术：任何结局下都能在别人回合开始时对他施放（AI 只在持光者下才帮别人）', () => {
    const g = ready(['base', 'blood_moon']);
    const [p, q] = g.s.players;
    q.spells = [card('benediction')];
    const r = drive(g, immobilityWindow(g, p));
    const d = r.asked.find((x) => x.seat === q.seat);
    expect(d?.options.some((o) => o.label.includes(`对 ${p.name} 施放【祝祷术】`))).toBe(true);
    expect(q.spells).toHaveLength(1);
  });
});

describe('牌上的法术、唤法者（H10 / S10 / G21）', () => {
  it('法术石上的反制术：别人对他施法时可以直接用，用完石头碎掉；不占法术上限', () => {
    const g = ready(['base', 'highland']);
    const [p, q] = g.s.players;
    const stone = { ...card('spellstone'), on: [card('counterspell')] };
    q.objects = [stone];
    expect(g.castables(q).map((c) => c.id)).toEqual(['counterspell']);
    expect(q.spells).toHaveLength(0);
    const c = card('nullify');
    p.spells = [c];
    const r = drive(g, castSpell(g, p, c, false, q), (d) => (d.seat === q.seat ? 'counter' : undefined));
    expect(r.value).toBe(false);
    expect(q.objects).toHaveLength(0);
    expect(g.s.spellDiscard).toContain('counterspell');
  });

  it('远古之名上的守护术：要失去生命时照样可以施放，最后一个用完弃掉奖励', () => {
    const g = ready(['base', 'sacred_pool']);
    const [p] = g.s.players;
    p.rewards = ['qr_ancient_names'];
    g.s.ext[`names${p.seat}`] = [card('preservation')];
    drive(g, g.loseLife(p, 1, '测试'));
    expect(p.lives).toBe(5);
    expect(g.s.ext[`names${p.seat}`]).toBeUndefined();
    expect(p.rewards).toEqual([]);
  });

  it('唤法者：拿到的这一轮不能施放，下一轮才行', () => {
    const g = ready(['base', 'dragon']);
    const [p] = g.s.players;
    p.craft = 3;
    g.s.spellDiscard.push('counterspell');
    drive(g, REG.stranger.spell_caller(g, p, card('spell_caller')));
    expect(p.spells.map((c) => c.id)).toEqual(['counterspell']);
    expect(g.castables(p)).toHaveLength(0);
    g.s.round++;
    expect(g.castables(p).map((c) => c.id)).toEqual(['counterspell']);
  });
});

describe('魔法护壳（D13）', () => {
  it('回合结束时也能施放；之后自己的魔法物品不能用，别人的毁灭之杖也选不了他', () => {
    const g = ready(['base', 'dungeon', 'reaper']);
    const [p, q] = g.s.players;
    p.space = 'crown';
    p.spells = [card('magic_shell')];
    p.objects = [card('holy_lance')];
    const before = strength(g.s, p, { battle: true });
    drive(g, anyTimeWindow(g, [p], { at: 'endTurn' }));
    expect(p.shell).toBe(true);
    expect(magicUsable(g.s, {}, p)).toBe(false);
    expect(strength(g.s, p, { battle: true })).toBe(before - 1);
    p.str = 2;
    q.objects = [card('rod_of_ruin')];
    expect(anyTimeMenu(g, q, { at: 'battle', psychic: false, vs: p }).some((o) => o.label.includes('毁灭之杖'))).toBe(false);
  });
});

describe('烈焰王冠（L33）', () => {
  it('戴冠者掷骰移动时可以停在路过的、有别人的格子，并在那里把王冠交出去', () => {
    const g = ready(['base', 'firelands']);
    const [p, q] = g.s.players;
    g.s.ending = 'end_crown_of_flame';
    g.s.ext.flameCrown = p.seat;
    p.space = OUTER[0];
    q.space = OUTER[2];
    const dests = hooks('moreDests').flatMap((f) => f(g, p, 5));
    expect(dests.some((d) => d.space === OUTER[2])).toBe(true);
    p.space = OUTER[2];
    for (const f of hooks('afterMove')) drive(g, f(g, p));
    expect(g.s.ext.flameCrown).toBe(q.seat);
  });
});

describe('原文“可以”改成询问（H10 / S10 / X12）', () => {
  it('恐翼：掷移动骰之前问掷不掷 2 颗；不掷就只用 1 颗', () => {
    const g = ready(['base', 'highland']);
    const [p] = g.s.players;
    p.followers = [card('dreadwing')];
    fixDice(g, [2, 5]);
    const r = drive(g, g.roll(p, 1, '移动', { fate: false }), choose('恐翼', '只掷 1 颗'));
    expect(r.asked.some((d) => d.prompt.includes('恐翼'))).toBe(true);
    expect(g.s.ext[`dreadwing${p.seat}`]).toBeUndefined();
    const r2 = drive(g, g.roll(p, 1, '移动', { fate: false }), choose('恐翼', '掷 2 颗'));
    expect(r2.value).toEqual([5]);
    expect(g.s.ext[`dreadwing${p.seat}`]).toBe(g.s.turn);
  });

  it('高地人在丘陵、克拉文：多抽 1 张要问', () => {
    const g = ready(['base', 'highland', 'sacred_pool']);
    const [p] = g.s.players;
    const hills = SPACES.find((s) => s.kind === 'hills' && s.region === 'outer')!.id;
    p.space = hills;
    p.char = 'highlander';
    // 按冒险牌堆少了几张算（抽到的牌可能自己挪到别的格子）
    const drawn = (f: () => Gen, pick: (d: Decision) => string | undefined) => {
      g.s.spaces[hills].cards = [];
      const n0 = g.s.adventure.length;
      const r = drive(g, f(), pick);
      return { n: n0 - g.s.adventure.length, asked: r.asked };
    };
    expect(drawn(() => drawCards(g, p, 1), choose('高地人', '不用')).n).toBe(1);
    expect(drawn(() => drawCards(g, p, 1), choose('高地人', '多抽')).n).toBe(2);
    p.char = 'dwarf';
    p.followers = [card('kraven')];
    const r = drawn(() => drawCards(g, p, 1), choose('克拉文', '不用'));
    expect(r.asked.some((d) => d.prompt.includes('克拉文'))).toBe(true);
    expect(r.n).toBe(1);
  });

  it('宝箱 + 藏宝图：加几点自己选', () => {
    const g = ready(['base', 'sacred_pool']);
    const [p] = g.s.players;
    const chest = card('treasure_chest_pool');
    p.objects = [chest, card('treasure_map_pool')];
    fixDice(g, [2]);
    let r: ReturnType<typeof drive> | undefined;
    for (const f of hooks('turnAction')) {
      r = drive(g, f(g, p, `sp:chest:${chest.uid}`) as Gen<unknown>, choose('藏宝图', '+1'));
      if (r.value) break;
    }
    expect(r!.asked.some((d) => d.prompt.includes('藏宝图让你至多 +3'))).toBe(true);
    // 2 + 1 = 3：2 金币
    expect(p.gold).toBe(2);
  });

  it('大灾变哨兵：角色自己选战斗还是灵能战斗', () => {
    const g = ready(['base', 'cataclysm']);
    const [p] = g.s.players;
    p.space = OUTER[3];
    p.craft = 2;
    fixDice(g, [2, 6, 1]);
    const r = drive(g, rollMove(g, p), (d) => (d.tag === 'move' ? d.options.find((o) => o.hint?.includes('经哨兵桥'))?.v : choose('哨兵', '灵能战斗')(d)));
    expect(r.asked.some((d) => d.prompt.includes('哨兵（力量 8 或技巧 8）'))).toBe(true);
    expect(g.s.log.some((e) => e.fight?.psychic && e.fight.b.name === '哨兵')).toBe(true);
    expect(p.space).not.toBe(BRIDGE.outer);
  });

  it('虚空恶魔：击败后拿标记还是留作战利品自己选', () => {
    const g = ready(['base', 'cataclysm']);
    const [p] = g.s.players;
    const c = { ...card('void_demon'), held: ['str', 'craft'] };
    drive(g, REG.enemy.void_demon.onKill!(g, p, c), choose('虚空恶魔', '留作战利品'));
    expect(p.trophies).toContain(c);
    expect([p.str, p.craft]).toEqual([0, 0]);
    const c2 = { ...card('void_demon'), held: ['str', 'craft'] };
    drive(g, REG.enemy.void_demon.onKill!(g, p, c2), choose('虚空恶魔', '拿走标记'));
    expect([p.str, p.craft]).toEqual([1, 1]);
    expect(p.trophies).not.toContain(c2);
  });
});

describe('核对原文补上的效果', () => {
  it('治疗药水：可以弃掉它防止随从被杀死；即将失去最后 1 条生命时也能先喝', () => {
    const g = ready(['base', 'city']);
    const [p] = g.s.players;
    const mule = card('p_mule');
    p.objects = [card('healing_potion')];
    p.followers = [mule];
    drive(g, g.killFollower(p, mule, '测试'));
    expect(p.followers).toEqual([mule]);
    expect(p.objects).toHaveLength(0);
    p.objects = [card('healing_potion')];
    p.lives = 1;
    drive(g, g.loseLife(p, 1, '测试'));
    expect(p.lives).toBe(1);
    expect(p.objects).toHaveLength(0);
  });

  it('吉普赛人：别人抽到影响全区域的事件也能避开，其他人照常受影响；自己抽到时避开也不影响别人', () => {
    const g = ready(['base', 'dungeon']);
    const [p, q, r] = g.s.players;
    q.char = 'gypsy';
    for (const x of [p, q, r]) x.space = OUTER[1 + x.seat];
    drive(g, resolveEvent(g, p, card('pestilence'), false), (d) => (d.seat === q.seat ? choose('吉普赛人', '避开')(d) : undefined));
    expect([p.lives, q.lives, r.lives]).toEqual([4, 5, 4]);
    // 吉普赛人自己抽到：他避开，别人照样失去生命
    drive(g, resolveEvent(g, q, card('pestilence'), false), (d) => (d.seat === q.seat ? choose('吉普赛人', '避开')(d) : undefined));
    expect([p.lives, q.lives, r.lives]).toEqual([3, 5, 3]);
    expect(g.s.ext.foreseen).toBeUndefined();
  });

  it('大灾变诅咒林地：随从的加成也不算', () => {
    const g = ready(['base', 'cataclysm']);
    const [p] = g.s.players;
    const fol = idOf((c) => c.type === 'follower' && c.pack === 'base' && !!c.mods?.str);
    p.followers = [card(fol)];
    expect(attackBase(g, p, false, { glade: true, gladeFollowers: true })).toBeLessThan(attackBase(g, p, false, { glade: true }));
  });

  it('拾荒：可以选地下城牌堆；星界幽魂从地下城弃牌堆挑陌生人；星界裂隙遭遇编号 1', () => {
    const g = ready(['base', 'dungeon', 'cataclysm']);
    const [p] = g.s.players;
    const obj = idOf((c) => c.deck === 'dungeon' && c.type === 'object');
    g.s.dungeonDeck.push(obj);
    const r = drive(g, REG.event.scavenging(g, p, card('scavenging'), false) as Gen, choose('拾荒', '地下城'));
    expect(r.asked.some((d) => d.prompt.includes('拾荒'))).toBe(true);
    expect(p.objects.map((o) => o.id)).toContain(obj);
    const str = idOf((c) => c.deck === 'dungeon' && c.type === 'stranger');
    g.s.dungeonDiscard.push(str);
    const spirit = card('astral_spirit');
    g.s.spaces[p.space].cards.push(spirit);
    drive(g, REG.stranger.astral_spirit(g, p, spirit), (d) => d.options.find((o) => o.v === `dungeon:${str}`)?.v);
    expect(g.s.spaces[p.space].cards.map((c) => c.id)).toEqual([str]);
    expect(CARD.astral_rift.enc).toBe(1);
  });

  it('私人请柬：聚会所一次抽的 4 名居民也能换掉 1 名', () => {
    const g = ready(['base', 'cataclysm']);
    const [p] = g.s.players;
    p.objects = [card('personal_invitation')];
    const mp = card('meeting_place');
    const r = drive(g, REG.onDraw.meeting_place(g, p, mp), (d) => (d.prompt.includes('私人请柬') ? d.options[1].v : undefined));
    expect(r.asked.some((d) => d.prompt.includes('私人请柬'))).toBe(true);
    expect(mp.on).toHaveLength(4);
  });

  it('活人偶：别人拿不走、炼金术士随从不能卖，被别的效果弃掉会回到身上；只有城市的炼金术士能收', () => {
    const g = ready(['base', 'blood_moon', 'city']);
    const [p, q] = g.s.players;
    const doll = card('living_doll');
    p.objects = [];
    drive(g, g.give(p, doll));
    expect(doll.owner).toBe(p.seat);
    expect(drive(g, g.takeFrom(q, p, doll)).value).toBe(false);
    expect(p.objects).toContain(doll);
    const r = drive(g, sellObjects(g, p, '炼金术士'));
    expect(r.asked).toHaveLength(0);
    p.objects = [];
    g.discard(doll, p);
    expect(p.objects).toContain(doll);
    drive(g, sellObjects(g, p, '炼金师'), (d) => d.options.find((o) => o.v === String(doll.uid))?.v ?? 'done');
    expect(p.objects).not.toContain(doll);
    expect(p.gold).toBe(1);
  });
});

describe('共享胜利（G21）', () => {
  it('屠龙者：并列最多的角色都记为胜者；金冠币、统计摘要、在线战绩都按全部胜者算', () => {
    const g = ready(['base', 'dragon']);
    const [p, q] = g.s.players;
    g.s.ending = 'end_dragon_slayers';
    g.s.ext.slayerScales = { varthrax: 0, cadorus: 0, grilipus: 1 };
    p.space = 'crown';
    p.str = 20;
    p.craft = 20;
    p.tokens = { scale_varthrax: 2 };
    q.tokens = { scale_cadorus: 3 };
    fixDice(g, [6, 1]);
    const r = drive(g, REG.ending.end_dragon_slayers.crownTurn!(g, p) as Gen<unknown>);
    expect(r.thrown).toBeInstanceOf(GameOver);
    const e = r.thrown as GameOver;
    expect(e.winners).toEqual([p.seat, q.seat]);
    // 交给 Game 收尾（同 resume 捕获 GameOver）
    (g as unknown as { finish(e: GameOver): void }).finish(e);
    expect(winnersOf(g.s)).toEqual([p.seat, q.seat]);
    expect(g.s.log.at(-1)!.t).toContain('共同获胜');
    expect(earnInputOf(g.s, q.seat, { humans: 0 }).won).toBe(true);
    expect(earnInputOf(g.s, 2, { humans: 0 }).won).toBe(false);
    expect(digestGame(g.s).winners).toEqual([p.seat, q.seat]);
    const row = { players: JSON.stringify([{ userId: 'a', name: 'A', won: true }, { userId: 'b', name: 'B', won: true }, { userId: 'c', name: 'C' }]), winner_user: 'a', winner_name: 'A' };
    expect([matchWon(row, 'b'), matchWon(row, 'c')]).toEqual([true, false]);
    expect(matchWinnerNames(row)).toBe('A、B');
  });

  it('只有一名胜者时不记 winners，旧记录照旧按 winner_user', () => {
    const g = ready(['base']);
    (g as unknown as { finish(e: GameOver): void }).finish(new GameOver(1, '测试'));
    expect(g.s.winners).toBeUndefined();
    expect(winnersOf(g.s)).toEqual([1]);
    expect(matchWon({ players: JSON.stringify([{ userId: 'a', name: 'A' }]), winner_user: 'a' }, 'a')).toBe(true);
  });

  it('魔导师的随从：灵能战斗不派随从时不加点（S5）', () => {
    const g = ready(['base', 'sacred_pool']);
    const [a, b] = g.s.players;
    a.char = 'monk';
    b.char = 'magus';
    b.followers = [card('mendicant'), card('mendicant')];
    fixDice(g, [3, 3]);
    const r = drive(g, characterBattle(g, a, b, true), (d) => (d.seat === b.seat && d.options.some((o) => o.v === 'sp:magus:pick') ? 'roll' : undefined));
    expect(r.asked.some((d) => d.options.some((o) => o.v === 'sp:magus:pick'))).toBe(true);
    const f = g.s.log.find((e) => e.fight)!.fight!;
    expect(f.b.base).toBe(4);
  });
});
