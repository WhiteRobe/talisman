// 逐张牌 / 逐个角色 / 逐个结局单元测试的公用工具：
// 按扩展缓存一个开好的局面（走完选角），每个用例深拷贝一份状态来用；单独驱动生成器，询问交给 AI 或指定的选择。
import { expect } from 'vitest';
import { EndTurn, Game, GameOver, Moved, ENGINE_VERSION, type Gen } from '../../src/engine/game';
import { aiChoose } from '../../src/ai';
import { DEFAULT_OPTIONS, type CardInst, type Decision, type GameState, type Player } from '../../src/engine/types';
import { CARD, CARDS, CHARACTER, type CardDef } from '../../src/data';
import { alive, spaceAt } from '../../src/engine/stats';
import { REG } from '../../src/engine/registry';
import { relocate } from '../../src/engine/effects';
import { resolveCards } from '../../src/engine/encounter';
import '../../src/engine/packs';

export const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

/** 各扩展开局还需要一起启用的扩展 */
const DEPS: Record<string, string[]> = { deep_realms: ['city', 'dungeon'], promo: ['reaper'] };

/** 测这张牌要启用哪些扩展 */
export function packsFor(pack: string, extra: string[] = []): string[] {
  const list = ['base', pack, ...(DEPS[pack] ?? []), ...extra];
  return [...new Set(list)].filter((x) => x !== '__dragon_overlay');
}

const templates = new Map<string, { g: Game; s: string }>();

/** 固定的 AI 随机数（测试可重复） */
export function fixAi(g: Game, seed = 7) {
  let r = seed >>> 0 || 1;
  g.aiRandom = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
}

/**
 * 开好一局（3 人）、走完选角，停在第一个回合之前；所有角色清空成中立的矮人，站在外域不同格子上。
 * 同一组扩展只真正开一次局，之后深拷贝状态
 */
export function table(packs: string[], opts: { ending?: string; variants?: string[]; seed?: number } = {}): Game {
  const ending = opts.ending ?? 'command';
  const key = `${packs.join(',')}|${ending}|${(opts.variants ?? []).join(',')}|${opts.seed ?? 41}`;
  let t = templates.get(key);
  if (!t) {
    const g = new Game({ seed: opts.seed ?? 41, options: { ...DEFAULT_OPTIONS, packs, charPick: 'random', ending, variants: opts.variants ?? [] }, seats: seats(3), v: ENGINE_VERSION });
    fixAi(g);
    for (let i = 0; i < 400 && g.s.phase !== 'play'; i++) {
      const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
      g.submit(d.seat, aiChoose(g, d));
    }
    const outer = ['o1', 'o7', 'o13'];
    g.s.players.forEach((p, i) => {
      // 身上原有的牌放回去（守恒检查按状态里的牌算，不放回也不影响，但保持干净）
      for (const c of [...p.objects, ...p.followers, ...p.spells, ...p.trophies]) g.discard(c);
      Object.assign(p, {
        char: 'dwarf', align: 'neutral', objects: [], followers: [], spells: [], trophies: [], str: 0, craft: 0, lives: 5, fate: 1, dark: 0, toad: 0, miss: 0,
        cast: 0, castMax: 0, gold: 1, tokens: {}, space: outer[i], rewards: [], quest: null, moreQuests: undefined, inner: null, path: undefined, destinies: [], pathDestiny: undefined, next: null,
      });
    });
    // 版图上开局摆的牌（城市商店、遗物、居民……）保留；清空外域 / 中域的冒险牌
    for (const [id, st] of Object.entries(g.s.spaces)) if (/^[om]\d+$/.test(id)) st.cards = st.cards.filter((c) => !['adventure'].includes(CARD[c.id]?.deck ?? ''));
    g.s.active = 0;
    g.s.log = [];
    t = { g, s: JSON.stringify(g.s) };
    templates.set(key, t);
  }
  t.g.s = JSON.parse(t.s) as GameState;
  t.g.d6 = Game.prototype.d6;
  t.g.lastRollForced = false;
  fixAi(t.g);
  return t.g;
}

export interface Driven<T> {
  value?: T;
  /** 正常的提前结束：回合结束、被移走、对局结束 */
  stop?: EndTurn | Moved | GameOver;
  thrown?: unknown;
  asked: Decision[];
  /** 每个询问的回答（与 asked 一一对应） */
  answers: string[];
  steps: number;
}

/** 单独驱动一个生成器：pick 返回 undefined 时交给 AI。回合结束 / 移动 / 对局结束算正常结束 */
export function drive<T>(g: Game, gen: Gen<T>, pick: (d: Decision) => string | undefined = () => undefined, limit = 600): Driven<T> {
  const asked: Decision[] = [];
  const answers: string[] = [];
  let input: string[] | undefined;
  for (let i = 0; i < limit; i++) {
    let r: IteratorResult<Decision[], T>;
    try {
      r = gen.next(input as string[]);
    } catch (e) {
      if (e instanceof EndTurn || e instanceof Moved || e instanceof GameOver) return { stop: e, asked, answers, steps: i };
      return { thrown: e, asked, answers, steps: i };
    }
    if (r.done) return { value: r.value, asked, answers, steps: i };
    asked.push(...r.value);
    input = r.value.map((d) => {
      const v = pick(d) ?? aiChoose(g, d);
      if (!d.options.some((o) => o.v === v)) throw new Error(`选项不存在：${v}（${d.prompt}）`);
      answers.push(v);
      return v;
    });
  }
  throw new Error(`决策超过 ${limit} 步，可能卡住了：${asked.slice(-6).map((d) => d.prompt + " → " + d.options.map((o) => o.label).join("|")).join(" ／ ")}`);
}

/** 选项文字里含 text 的那一项（问句含 prompt 时） */
export const choose = (prompt: string, text: string) => (d: Decision) => (d.prompt.includes(prompt) ? d.options.find((o) => o.label.includes(text) || o.v === text)?.v : undefined);
/** 依次尝试多个 pick */
export const picks = (...fs: ((d: Decision) => string | undefined)[]) => (d: Decision) => {
  for (const f of fs) {
    const v = f(d);
    if (v !== undefined) return v;
  }
  return undefined;
};
/** 是否题一律答“是” / 一律答“否” */
export const sayYes = (d: Decision) => (d.tag === 'yesno' ? 'yes' : undefined);
export const sayNo = (d: Decision) => (d.tag === 'yesno' ? 'no' : undefined);

/** 骰子按列表依次出，用完后恒为 dflt */
export function fixDice(g: Game, list: number[], dflt = 3) {
  const q = [...list];
  g.d6 = () => (q.length ? q.shift()! : dflt);
}

/** 新的卡牌实例 */
export const inst = (g: Game, id: string): CardInst => g.inst(id);

/** 从牌堆里拿出一张（守恒：牌是从状态里拿出来的，不是凭空造的）；牌堆里没有就从弃牌堆或别处找，再没有就新造 */
export function pull(g: Game, id: string): CardInst {
  const s = g.s;
  const def = CARD[id];
  const piles: string[][] = [s.adventure, s.advDiscard, s.dungeonDeck, s.dungeonDiscard, s.cityDiscard, s.spellDeck, s.spellDiscard, s.treasures, s.quests, ...Object.values(s.decks)];
  for (const pile of piles) {
    const i = pile.lastIndexOf(id);
    if (i >= 0) {
      pile.splice(i, 1);
      return g.inst(id);
    }
  }
  if (def?.deck === 'purchase' && (s.purchase[id] ?? 0) > 0) {
    s.purchase[id]--;
    return g.inst(id);
  }
  if (def?.deck === 'talisman' && id === 'talisman_card' && s.talismans > 0) {
    s.talismans--;
    return g.inst(id);
  }
  // 版图上开局摆的（遗物、居民、商店里的……）
  for (const st of Object.values(s.spaces)) {
    const c = st.cards.find((x) => x.id === id);
    if (c) {
      st.cards = st.cards.filter((x) => x !== c);
      return c;
    }
  }
  return g.inst(id);
}

// ---------------- 守恒 ----------------

const FAMILY = (deck: string) => (['adventure', 'dungeon', 'city', 'highland', 'woodland'].includes(deck) ? 'adv' : ['varthrax', 'cadorus', 'grilipus'].includes(deck) ? 'dragon' : deck);
/** 守恒检查覆盖的牌族（同 scripts/sim.ts） */
export const TRACKED = ['adv', 'harbinger', 'dragon', 'nether', 'bridge', 'tunnel', 'armoury', 'pet', 'emporium', 'potion', 'stables', 'spell', 'purchase', 'talisman'];

/** 状态里能找到的所有牌（按牌族计数）。牌堆、弃牌堆、格子、角色身上、牌上放着的、扩展状态里记着的 */
export function census(s: GameState): Record<string, number> {
  const have: Record<string, number> = {};
  const add = (id: unknown) => {
    if (typeof id !== 'string') return;
    const d = CARD[id];
    if (!d) return;
    const f = FAMILY(d.deck);
    have[f] = (have[f] ?? 0) + 1;
  };
  // 法术指环封存的法术同时记在角色的法术里，指环上的记录不重复计
  const ringed = new Set(s.players.flatMap((p) => p.spells.map((x) => x.ring).filter((x) => x !== undefined)));
  const addInst = (c: CardInst) => {
    add(c.id);
    for (const o of c.on ?? []) addInst(o);
    if (c.id === 'wanted_list') for (const h of c.held ?? []) add(h);
    // 灯神寄存的法术、远古之名等载着的法术 id
    if (c.id !== 'wanted_list' && c.id !== 'pantheon' && !(c.id === 'spell_ring' && ringed.has(c.uid))) for (const h of c.held ?? []) add(h);
  };
  for (const [id, n] of Object.entries(s.purchase)) if (CARD[id]) have.purchase = (have.purchase ?? 0) + n;
  have.talisman = (have.talisman ?? 0) + s.talismans;
  for (const id of [...s.adventure, ...s.advDiscard, ...s.dungeonDeck, ...s.dungeonDiscard, ...s.cityDiscard, ...s.spellDeck, ...s.spellDiscard]) add(id);
  for (const [k, v] of Object.entries(s.decks)) if (k !== 'city_discard') for (const id of v) add(id);
  for (const st of Object.values(s.spaces)) st.cards.forEach(addInst);
  for (const p of s.players) {
    [...p.objects, ...p.followers, ...p.spells, ...p.trophies].forEach(addInst);
    for (const id of [p.path, p.pathDestiny, ...(p.destinies ?? []), ...(p.rewards ?? [])]) add(id);
  }
  // 扩展状态里记着的牌：字符串数组 / 卡牌实例（只认 ext 的直接字段和一层嵌套）
  const walk = (v: unknown, depth: number) => {
    if (depth > 3 || v === null || v === undefined) return;
    if (typeof v === 'string') return add(v);
    if (Array.isArray(v)) return v.forEach((x) => walk(x, depth + 1));
    if (typeof v === 'object') {
      const o = v as Record<string, unknown>;
      if (typeof o.uid === 'number' && typeof o.id === 'string') return addInst(o as unknown as CardInst);
      for (const x of Object.values(o)) walk(x, depth + 1);
    }
  };
  for (const [k, v] of Object.entries(s.ext)) if (!EXT_SKIP.has(k)) walk(v, 0);
  return have;
}
/** ext 里不是“牌”的字段（只是记个牌名，比如最近一场战斗、正在结算的牌） */
const EXT_SKIP = new Set(['lastFight', 'focus', 'lastCard', 'lastKill', 'seen']);

/** 断言两次普查各牌族张数相同 */
export function expectConserved(before: Record<string, number>, after: Record<string, number>, what: string) {
  for (const f of TRACKED) expect(after[f] ?? 0, `${what}：${f} 牌数守恒`).toBe(before[f] ?? 0);
}

/** 角色数值在合法范围 */
export function expectSane(g: Game, what: string) {
  for (const p of g.s.players) {
    expect(p.gold, `${what}：${p.name} 金币`).toBeGreaterThanOrEqual(0);
    expect(p.fate, `${what}：${p.name} 命运`).toBeGreaterThanOrEqual(0);
    expect(p.lives, `${what}：${p.name} 生命`).toBeGreaterThanOrEqual(0);
    if (alive(p)) expect(p.lives, `${what}：${p.name} 活着就有生命`).toBeGreaterThan(0);
    expect(Number.isFinite(p.str) && Number.isFinite(p.craft), `${what}：${p.name} 属性是数`).toBe(true);
  }
}

/** 某个实例此刻在哪里 */
export function whereIs(g: Game, uid: number): string {
  const s = g.s;
  for (const p of s.players) {
    for (const [k, list] of [['objects', p.objects], ['followers', p.followers], ['spells', p.spells], ['trophies', p.trophies]] as const) {
      for (const c of list) {
        if (c.uid === uid) return `${k}:${p.seat}`;
        if (c.on?.some((o) => o.uid === uid)) return `on:${p.seat}`;
      }
    }
  }
  for (const [id, st] of Object.entries(s.spaces)) for (const c of st.cards) {
    if (c.uid === uid) return `space:${id}`;
    if (c.on?.some((o) => o.uid === uid)) return `onspace:${id}`;
  }
  if (JSON.stringify(s.ext).includes(`"uid":${uid},`)) return 'ext';
  return 'gone';
}

/** 牌离开版图后这张牌 id 在弃牌堆 / 牌堆里的张数（判断“弃掉了”） */
export function pileCount(g: Game, id: string): number {
  const s = g.s;
  const all = [s.adventure, s.advDiscard, s.dungeonDeck, s.dungeonDiscard, s.cityDiscard, s.spellDeck, s.spellDiscard, ...Object.values(s.decks)];
  return all.reduce((a, l) => a + l.filter((x) => x === id).length, 0) + (CARD[id]?.deck === 'purchase' ? s.purchase[id] ?? 0 : 0);
}

/** 这一区域里一个抽牌格（遭遇完牌后不再结算格子文字） */
export function drawSpace(g: Game, region: string, not: string[] = []): string {
  for (const id of Object.keys(g.s.spaces)) {
    const sp = spaceAt(g.s, id);
    if (sp.region === region && sp.draw && !not.includes(id) && !g.s.spaces[id].cards.length) return id;
  }
  for (const id of Object.keys(g.s.spaces)) {
    const sp = spaceAt(g.s, id);
    if (sp.region === region && sp.draw && !not.includes(id)) return id;
  }
  throw new Error(`没有 ${region} 的抽牌格`);
}

/** 牌堆 → 遭遇它的区域 */
export const DECK_REGION: Record<string, string> = {
  adventure: 'outer', dungeon: 'dungeon', city: 'city', highland: 'highland', woodland: 'woodland', harbinger: 'outer',
  varthrax: 'outer', cadorus: 'outer', grilipus: 'outer', nether: 'outer', bridge: 'rat_lair', tunnel: 'wraith_domain', remnant: 'outer', denizen: 'outer',
};

/** 卡牌 id 清单（数据驱动测试用） */
export const cardsOf = (f: (c: CardDef) => boolean) => CARDS.filter(f);
export const charIds = () => Object.keys(CHARACTER);
export { CARD, CARDS, CHARACTER, REG };
export type { Player };

// ---------------- 覆盖登记 ----------------

/** 被测到的 id（各测试文件登记；覆盖率检查测试读取 test/helpers/covered 下的清单） */
export const COVERED = { cards: new Set<string>(), chars: new Set<string>(), endings: new Set<string>() };

// ---------------- 遭遇一张冒险类牌 ----------------

export interface EncounterRun {
  g: Game;
  p: Player;
  c: CardInst;
  space: string;
  r: Driven<void>;
  before: Record<string, number>;
  after: Record<string, number>;
  /** 遭遇前后的数值 */
  was: { lives: number; gold: number; fate: number; str: number; craft: number };
  /** 牌最后在哪里（whereIs） */
  at: string;
}

/**
 * 让 0 号座位在合适区域的抽牌格遭遇一张牌：模拟抽到（会把自己放到别处的牌先处理），再按遭遇编号结算格上的牌。
 * strong：力量 / 技巧标记各 +30（必胜）；否则保持矮人的原始数值
 */
export function encounterCard(id: string, opts: { strong?: boolean; packs?: string[]; ending?: string; setup?: (g: Game, p: Player) => void; pick?: (d: Decision) => string | undefined; dice?: number[] } = {}): EncounterRun {
  const def = CARD[id];
  const g = table(opts.packs ?? packsFor(def.pack, def.needsBoard ? [def.needsBoard] : []), { ending: opts.ending });
  const p = g.s.players[0];
  const region = DECK_REGION[def.deck] ?? 'outer';
  const space = drawSpace(g, region);
  p.space = space;
  if (opts.strong) {
    p.str = 30;
    p.craft = 30;
  }
  // 指定骰子时命运清零（免得 AI 花命运重掷，结果不再是指定的点数）
  if (opts.dice) {
    fixDice(g, opts.dice);
    p.fate = 0;
  }
  opts.setup?.(g, p);
  const c = pull(g, id);
  const st = g.s.spaces[space];
  st.cards.push(c);
  const before = census(g.s);
  const was = { lives: p.lives, gold: p.gold, fate: p.fate, str: p.str, craft: p.craft };
  const r = drive(g, (function* () {
    st.cards = st.cards.filter((x) => x !== c);
    if (!(yield* relocate(g, p, c))) st.cards.push(c);
    yield* resolveCards(g, p, { blocked: false });
  })(), opts.pick);
  return { g, p, c, space, r, before, after: census(g.s), was, at: whereIs(g, c.uid) };
}
