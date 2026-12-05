// 法术牌的通用施放：依次在各个可能的时机给出机会（回合开始 / 移动后菜单、随时窗口、战斗前、别人回合开始、即将失去最后的生命、
// 反制窗口、整个回合），一旦有这张法术的选项就选它。每个时机都从同一个局面重新开始，直到有一次真的施放出去。
import { castSpell, type Game, type Gen } from '../../src/engine/game';
import type { CardInst, Decision, GameState, Player } from '../../src/engine/types';
import { spellMenu, castFromMenu, immobilityWindow } from '../../src/engine/spells';
import { anyTimeMenu, anyTimeDo, anyTimeWindow } from '../../src/engine/anytime';
import { resolveCards } from '../../src/engine/encounter';
import { turn } from '../../src/engine/turn';
import { CARD, census, drive, fixAi, packsFor, pull, table, whereIs } from './cardkit';

export interface SpellRun {
  g: Game;
  p: Player;
  q: Player;
  c: CardInst;
  how: string;
  at: string;
  thrown?: unknown;
  before: Record<string, number>;
  after: Record<string, number>;
  asked: Decision[];
}

/** 选项里提到这张牌就选它（seat 给出时只替这个座位选） */
export const preferCard = (name: string, seat?: number) => (d: Decision) => {
  if (seat !== undefined && d.seat !== seat) return undefined;
  const o = d.options.find((x) => x.label.includes(`【${name}】`) && !/^(不|别)/.test(x.label));
  if (o) return o.v;
  // 问句里提到这张牌：选“是 / 施放 / 用”
  if (d.prompt.includes(`【${name}】`)) return d.options.find((x) => x.v === 'yes' || /^(施放|使用|用|发动|是)/.test(x.label))?.v;
  return undefined;
};

/** 物品 / 随从：选项文字里出现牌名（不论带不带书名号）就选它；丢弃 / 拿取类询问不算 */
export const preferItem = (name: string, seat?: number) => (d: Decision) => {
  if ((seat !== undefined && d.seat !== seat) || d.tag === 'drop' || d.tag === 'take') return undefined;
  const o = d.options.find((x) => x.label.includes(name) && !/^(不|别)/.test(x.label));
  if (o) return o.v;
  if (d.prompt.includes(name)) return d.options.find((x) => x.v === 'yes' || /^(施放|使用|用|发动|是|喝)/.test(x.label))?.v;
  return undefined;
};

type Step = [string, (g: Game, p: Player, q: Player, c: CardInst) => Gen<unknown> | null];

/** 依次尝试的施放时机 */
const STEPS: Step[] = [
  ...(['start', 'afterMove'] as const).map((t): Step => [t, (g, p, _q, c) => (spellMenu(g, p, t).some((x) => x.v === 'cast:' + c.uid) ? castFromMenu(g, p, String(c.uid), t) : null)]),
  ...(['start', 'afterMove', 'endTurn'] as const).map((at): Step => [`any-${at}`, (g, p, _q, c) => {
    const o = anyTimeMenu(g, p, { at }).find((x) => x.v.includes(`:${c.uid}`) || x.label.includes(`【${CARD[c.id].name}】`));
    return o ? anyTimeDo(g, p, o.v, { at }) : null;
  }]),
  ...['ogre', 'spectre'].map((foe): Step => [`battle-${foe}`, (g, p, q) => {
    q.space = 'o2';
    g.s.spaces[p.space].cards.push(pull(g, foe));
    return resolveCards(g, p, { blocked: false });
  }]),
  ['other', (g, p, q) => {
    g.s.active = q.seat;
    return immobilityWindow(g, q);
  }],
  ['any-other', (g, p, q) => {
    g.s.active = q.seat;
    return anyTimeWindow(g, [p], { at: 'other', active: q });
  }],
  ['lethal', (g, p) => {
    p.lives = 1;
    return g.loseLife(p, 1, '测试');
  }],
  ['counter', (g, p, q) => {
    g.s.active = q.seat;
    q.cast = 0;
    q.castMax = 1;
    q.lives = 2;
    return castSpell(g, q, q.spells[0]);
  }],
  ['turn', (g, p) => turn(g, p)],
];

export function castSpellCard(id: string, opts: { packs?: string[]; setup?: (g: Game, p: Player, q: Player) => void; only?: string[] } = {}): SpellRun {
  const def = CARD[id];
  const g = table(opts.packs ?? packsFor(def.pack));
  {
    const [p, q] = g.s.players;
    p.craft = 4;
    p.str = 2;
    p.lives = 4;
    p.gold = 3;
    q.space = p.space;
    q.objects = [pull(g, 'p_sword')];
    q.gold = 2;
    q.lives = 3;
    q.spells = [pull(g, 'healing')];
    q.followers = [pull(g, 'guide')];
    q.str = 2;
    p.objects = [pull(g, 'p_helmet'), pull(g, 'p_sword')];
    p.lives = 3;
    // 版图上正面朝上的冒险牌：一只怪物、一个灵体（毁灭、位移、召唤风暴、驱魔……要有目标）
    g.s.spaces.o3.cards.push(pull(g, 'ogre'));
    g.s.spaces.o5.cards.push(pull(g, 'spectre'));
    p.spells = [pull(g, id)];
    opts.setup?.(g, p, q);
  }
  const snap = JSON.stringify(g.s);
  const uid = g.s.players[0].spells.find((x) => x.id === id)!.uid;
  const before = census(g.s);
  const asked: Decision[] = [];
  const pick = preferCard(def.name, 0);
  for (const [name, step] of STEPS) {
    if (opts.only && !opts.only.includes(name)) continue;
    g.s = JSON.parse(snap) as GameState;
    fixAi(g);
    const [p, q] = g.s.players;
    const c = p.spells.find((x) => x.uid === uid)!;
    p.cast = 0;
    p.castMax = p.spells.length;
    g.s.active = p.seat;
    const gen = step(g, p, q, c);
    if (!gen) continue;
    const r = drive(g, gen, pick);
    asked.push(...r.asked);
    const cast = !p.spells.includes(c) && g.s.log.some((l) => l.t.includes(`${p.name} 施放【${def.name}】`));
    if (r.thrown || cast) return { g, p, q, c, how: cast ? name : 'none', at: whereIs(g, uid), thrown: r.thrown, before, after: census(g.s), asked };
  }
  g.s = JSON.parse(snap) as GameState;
  const [p, q] = g.s.players;
  return { g, p, q, c: p.spells[0], how: 'none', at: whereIs(g, uid), before, after: census(g.s), asked };
}

// ---------------- 物品 / 随从：拿到手，再在各个时机找机会用 ----------------

export interface UseRun {
  g: Game;
  p: Player;
  c: CardInst;
  /** 拿到手之后在哪（objects / followers / 别处） */
  got: string;
  /** 在哪个时机用上了（选了提到这张牌的选项）；'passive' 表示从没被问到（常驻效果） */
  how: string;
  thrown?: unknown;
  before: Record<string, number>;
  after: Record<string, number>;
}

const USE_STEPS: Step[] = [
  ['turn', (g, p) => turn(g, p)],
  ...(['start', 'afterMove', 'endTurn'] as const).map((at): Step => [`any-${at}`, (g, p) => anyTimeWindow(g, [p], { at })]),
  ['any-other', (g, p, q) => {
    g.s.active = q.seat;
    return anyTimeWindow(g, [p], { at: 'other', active: q });
  }],
  ...['ogre', 'spectre'].map((foe): Step => [`battle-${foe}`, (g, p, q) => {
    q.space = 'o2';
    g.s.spaces[p.space].cards.push(pull(g, foe));
    return resolveCards(g, p, { blocked: false });
  }]),
  ['lose-fight', (g, p) => g.loseLife(p, 1, '战斗', { armour: true, fight: true })],
  ['lethal', (g, p) => {
    p.lives = 1;
    return g.loseLife(p, 1, '测试');
  }],
];

/** 把一件物品 / 随从交给 0 号座位（经 give，触发获得时的效果），再依次在各个时机找机会用它 */
export function useItemCard(id: string, opts: {
  packs?: string[];
  variants?: string[];
  ending?: string;
  setup?: (g: Game, p: Player, q: Player) => void;
  steps?: string[];
  /** 怎样拿到这张牌（缺省经 give 拿到手）：路途 / 天命 / 任务奖励之类另有放法 */
  grant?: (g: Game, p: Player, c: CardInst) => Gen<unknown> | void;
} = {}): UseRun {
  const def = CARD[id];
  const g = table(opts.packs ?? packsFor(def.pack, def.needsBoard ? [def.needsBoard] : []), { variants: opts.variants, ending: opts.ending });
  const [p0, q0] = g.s.players;
  p0.craft = 2;
  p0.str = 2;
  p0.gold = 3;
  p0.fate = 2;
  p0.lives = 3;
  p0.trophies = [pull(g, 'goblin')];
  q0.space = 'o2';
  q0.gold = 2;
  opts.setup?.(g, p0, q0);
  const c = pull(g, id);
  // 拿出来的牌先算在格子上，守恒检查才对得上
  g.s.spaces[p0.space].cards.push(c);
  const before = census(g.s);
  g.s.spaces[p0.space].cards = g.s.spaces[p0.space].cards.filter((x) => x !== c);
  const r0 = drive(g, opts.grant ? opts.grant(g, p0, c) ?? (function* () {})() : g.give(p0, c));
  const got = whereIs(g, c.uid);
  if (r0.thrown) return { g, p: p0, c, got, how: 'give', thrown: r0.thrown, before, after: census(g.s) };
  const snap = JSON.stringify(g.s);
  const prefer = preferItem(def.name, 0);
  const mentions = (d: Decision, v: string) => d.tag !== 'drop' && d.tag !== 'take' && (d.prompt.includes(def.name) || !!d.options.find((o) => o.v === v)?.label.includes(def.name));
  for (const [name, step] of USE_STEPS) {
    if (opts.steps && !opts.steps.includes(name)) continue;
    g.s = JSON.parse(snap) as GameState;
    fixAi(g);
    const [p, q] = g.s.players;
    p.cast = 0;
    p.castMax = p.spells.length;
    g.s.active = p.seat;
    const gen = step(g, p, q, c);
    if (!gen) continue;
    // 可以反复用的（煽动家改阵营、暗袋换物品……）：每个时机最多主动选 3 次，免得原地打转
    let n = 0;
    const pick = (d: Decision) => (n < 3 ? (() => { const v = prefer(d); if (v !== undefined) n++; return v; })() : undefined);
    const r = drive(g, gen, pick);
    if (r.thrown) return { g, p, c, got, how: name, thrown: r.thrown, before, after: census(g.s) };
    if (r.asked.some((d, i) => d.seat === p.seat && mentions(d, r.answers[i]))) return { g, p, c, got, how: name, before, after: census(g.s) };
  }
  g.s = JSON.parse(snap) as GameState;
  return { g, p: g.s.players[0], c, got, how: 'passive', before, after: census(g.s) };
}
