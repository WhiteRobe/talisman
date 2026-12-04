// 评测基线：src/ai/index.ts 优化前的原样拷贝（只给 scripts/ai-bench.ts 用，别改它）。
// 启发式 AI：大多数选择看引擎给出的 rate；移动和遭遇角色另有评估。
import { REG } from '../src/engine/registry';
import { CARD, MIDDLE, OUTER, SPACE } from '../src/data';
import type { Game } from '../src/engine/game';
import { craft, hasObj, hasTalisman, kindOf, lifeValue, mayNotRoll, strength } from '../src/engine/stats';
import { itemValue } from '../src/engine/encounter';
import type { Choice, Decision, Option, Player } from '../src/engine/types';

export type AiLevel = 'novice' | 'adventurer';

/** 每回合最多主动找一次炼金术士（防止反复进出菜单） */
const alchemistTurn = new Map<number, number>();

export function aiChooseBaseline(g: Game, d: Decision, level: AiLevel = 'adventurer'): Choice {
  const p = g.p(d.seat);
  const noise = () => (level === 'novice' ? g.aiRandom() * 0.8 : g.aiRandom() * 0.08);
  if (d.tag === 'move') return pickBest(d.options, (o) => moveValue(g, p, o) + noise());
  if (d.tag === 'encounter') return pickBest(d.options, (o) => encounterValue(g, p, o) + noise());
  if (d.tag === 'pvp') return pickBest(d.options, (o) => pvpValue(g, p, o) + noise());
  if (d.tag === 'pickChar') return pickBest(d.options, (o) => (CHAR_PREF[o.v] ?? 0) + noise());
  if (d.tag === 'reroll' && d.options.every((o) => o.rate === undefined || o.v === 'keep')) return 'keep';
  if (d.tag === 'drop') {
    // 丢掉价值最低的
    const all = [...p.objects, ...p.followers, ...p.spells];
    if (d.options.every((o) => all.some((c) => String(c.uid) === o.v))) {
      return pickBest(d.options, (o) => {
        const c = all.find((x) => String(x.uid) === o.v);
        return c ? -itemValue(g, p, c) + noise() : o.rate ?? -5;
      });
    }
  }
  if (d.tag === 'turnMenu') {
    // 交金币的任务差钱：让炼金术士把物品换成金币
    const needGold = p.quest?.id === 'q_gold3' ? 3 : p.quest?.id === 'q_gold2' ? 2 : 0;
    if (needGold && p.gold < needGold && d.options.some((o) => o.v === 'alchemist') && alchemistTurn.get(p.seat) !== g.s.turn) {
      alchemistTurn.set(p.seat, g.s.turn);
      return 'alchemist';
    }
    // 生命低时优先治疗
    const heal = d.options.find((o) => o.label.includes('治疗') && p.lives <= 2);
    if (heal) return heal.v;
  }
  if (d.tag === 'target' && d.spaces?.length && d.options.every((o) => SPACE[o.v])) {
    return pickBest(d.options, (o) => spaceValue(g, p, o.v) + noise());
  }
  return pickBest(d.options, (o) => (o.rate ?? 0) + noise());
}

/**
 * 推荐选项用：AI 对当前询问每个选项的评分（和 aiChoose 同一套估值，但不带随机扰动、不记任何东西）。
 * 选角色这类不按估值挑的询问返回 null。g 可以是只读外壳（视图上算），只用到 g.s / g.p / g.others / g.living
 */
export function aiScoresBaseline(g: Game, d: Decision): number[] | null {
  const p = g.p(d.seat);
  if (!p || d.tag === 'pickChar') return null;
  if (d.tag === 'move') return d.options.map((o) => moveValue(g, p, o));
  if (d.tag === 'encounter') return d.options.map((o) => encounterValue(g, p, o));
  if (d.tag === 'pvp') return d.options.map((o) => pvpValue(g, p, o));
  if (d.tag === 'reroll' && d.options.every((o) => o.rate === undefined || o.v === 'keep')) return d.options.map((o) => (o.v === 'keep' ? 1 : 0));
  if (d.tag === 'drop') {
    const all = [...p.objects, ...p.followers, ...p.spells];
    if (d.options.every((o) => all.some((c) => String(c.uid) === o.v))) return d.options.map((o) => -itemValue(g, p, all.find((x) => String(x.uid) === o.v)!));
  }
  if (d.tag === 'turnMenu' && p.lives <= 2 && d.options.some((o) => o.label.includes('治疗'))) return d.options.map((o) => (o.label.includes('治疗') ? 1 : 0));
  if (d.tag === 'target' && d.spaces?.length && d.options.every((o) => SPACE[o.v])) return d.options.map((o) => spaceValue(g, p, o.v));
  return d.options.map((o) => o.rate ?? 0);
}

function pickBest(options: Option[], score: (o: Option) => number): Choice {
  let best = options[0];
  let bestScore = -Infinity;
  for (const o of options) {
    const v = score(o);
    if (v > bestScore) {
      bestScore = v;
      best = o;
    }
  }
  return best.v;
}

const CHAR_PREF: Record<string, number> = { troll: 0.5, warrior: 0.5, wizard: 0.4, dwarf: 0.4, elf: 0.3, assassin: 0.3, priest: 0.3, sorceress: 0.3, monk: 0.2, ghoul: 0.3, druid: 0.2, thief: 0.2, prophetess: 0.2, minstrel: 0.1 };

/** 角色强度：用于决定何时冲内域（开威能之门用不带武器的力量或技巧） */
const power = (g: Game, p: Player) => Math.max(strength(g.s, p), craft(g.s, p));
/** 闯内域的门槛：开门（2 骰 ≤ 属性）和矿坑 / 地穴（3 骰 − 属性 ≤ 0）都要属性够高，太早进去只会被送回来 */
const GO_INNER = 10;

function ringDist(a: string, b: string): number {
  const ring = a.startsWith('o') ? OUTER : MIDDLE;
  if (!b.startsWith(a[0])) return 99;
  const i = ring.indexOf(a);
  const j = ring.indexOf(b);
  const d = Math.abs(i - j);
  return Math.min(d, ring.length - d);
}

/** 别人占着谕令王冠（自己不在王冠上） */
const rivalOnCrown = (g: Game, p: Player) => g.s.crownReached && p.space !== 'crown' && g.others(p).some((q) => q.space === 'crown');

/** 当前的长期目标格 */
function goal(g: Game, p: Player): string | null {
  // 结局指定的目标（诅咒教团：去拦邪教徒）；只剩 1 条命时先回血
  const eg = endGoal(g, p);
  if (eg && p.lives >= 2) return eg;
  const pw = power(g, p);
  const bstr = strength(g.s, p, { battle: true });
  const inMid = p.space.startsWith('m');
  // 有人占着王冠时回血只是拖延（谕令术迟早磨死自己），不再优先回血
  if (p.lives <= 2 && p.gold >= 1 && !rivalOnCrown(g, p)) return inMid ? 'm15' : p.align === 'good' ? 'o6' : 'o0';
  // 没有护符：同一区域的格子上躺着护符（阵亡角色留下的）就去捡
  if (!hasTalisman(p)) {
    const ring = p.space.startsWith('o') ? OUTER : p.space.startsWith('m') ? MIDDLE : [];
    let best: string | null = null;
    // 格上有敌人挡着就拿不到（打不过的话会一直白跑），这种不算
    for (const x of ring) if (g.s.spaces[x]?.cards.some((c) => kindOf(c.id) === 'talisman') && !g.s.spaces[x].cards.some((c) => CARD[c.id]?.type === 'enemy') && (!best || ringDist(p.space, x) < ringDist(p.space, best))) best = x;
    if (best) return best;
  }
  // 有人占着王冠：谕令术迟早磨死自己，有护符就赶紧去抢
  const rival = g.s.crownReached && g.others(p).some((q) => q.space === 'crown');
  if (inMid) {
    if (hasTalisman(p) && ((pw >= GO_INNER && p.lives >= 3) || rival) && !p.quest) return 'm0';
    if (!hasTalisman(p) && !p.quest) return 'm8';
    return null;
  }
  // 外域：够强就去哨兵桥过河；有人占着王冠时不能再磨蹭（谕令术会把人慢慢磨死，原地回血只会拖死整局）
  if ((bstr >= 8 && p.lives >= 3) || (pw >= 8 && hasTalisman(p) && bstr >= 7 && p.lives >= 3) || rival) return 'o4';
  return null;
}

const endGoal = (g: Game, p: Player) => REG.ending[g.s.ending]?.aiGoal?.(g, p) ?? null;

function spaceValue(g: Game, p: Player, id: string): number {
  const sp = SPACE[id];
  const st = g.s.spaces[id];
  const pw = power(g, p);
  // 深渊国度：进去就停下，之后要连闯桥牌、隧道牌和统治者；够强、生命够多才下去
  if (sp.region === 'rat_lair' || sp.region === 'wraith_domain') {
    const tough = strength(g.s, p, { battle: true }) + craft(g.s, p);
    return p.lives >= 3 && tough >= 12 && !rivalOnCrown(g, p) ? 0.3 + Math.min(0.6, (tough - 12) * 0.1) : -0.8;
  }
  // 火焰之地：别在着火的格子停下
  let v = (g.s.ext.fire as Record<string, number> | undefined)?.[id] ? -0.8 : 0;
  if (sp.draw) {
    v = 0.25 + (sp.draw - 1) * 0.1;
    for (const c of st.cards) {
      const d = CARD[c.id];
      if (!d) continue;
      if (d.type === 'enemy') {
        const mine = d.sub === 'spirit' ? craft(g.s, p) : strength(g.s, p, { battle: true });
        const diff = mine - (d.str ?? d.craft ?? 0);
        // 有人占着王冠时不能再绕路躲怪（绕来绕去只会把整局拖死）
        v += diff >= 2 ? 0.3 : diff >= 0 ? 0 : rivalOnCrown(g, p) ? -0.2 : diff >= -2 ? -0.4 : -1;
      // 物品按对自己的价值算（背包满了的东西不再吸引人，否则会围着一堆丢下的装备打转）
      } else if (d.type === 'object' || d.type === 'magic' || d.type === 'follower') v += Math.min(0.4, Math.max(0, itemValue(g, p, c)));
      else if (d.type === 'place' || d.type === 'stranger') v += 0.15;
      // 血月的暴民：狼化者遇上就死
      if (c.id === 'peasant_mob' && g.s.ext[`lycan${p.seat}`]) v -= 5;
    }
  } else {
    const k = sp.kind;
    const hurt = lifeValue(p) - p.lives;
    switch (k) {
      case 'village': v = hurt > 0 && p.gold ? 0.3 + hurt * 0.15 : p.gold >= 3 ? 0.3 : 0.1; break;
      case 'city': v = hurt > 0 && p.gold ? 0.2 + hurt * 0.1 : 0.05; break;
      case 'chapel': v = p.align === 'evil' ? -0.8 : p.align === 'good' ? 0.2 + hurt * 0.2 : hurt && p.gold ? 0.2 : 0; break;
      case 'graveyard': v = p.align === 'good' ? -0.8 : p.align === 'evil' ? 0.25 : 0.05; break;
      case 'crags': case 'forest': v = mayNotRoll(p, k) ? 0 : -0.35; break;
      case 'tavern': v = -0.05; break;
      case 'black_knight': v = -0.4; break;
      case 'chasm': v = mayNotRoll(p, k) ? 0 : -0.3; break;
      case 'warlock': v = !hasTalisman(p) && !p.quest ? 0.5 : -0.1; break;
      case 'temple': v = pw >= 7 ? 0.2 : -0.1; break;
      case 'castle': v = hurt > 0 && p.gold ? 0.4 : 0; break;
      case 'desert': v = p.lives <= 1 && !hasObj(p, 'water_bottle') ? -4 : -0.45; break;
      default: v = 0;
    }
  }
  if (id.startsWith('m')) v += pw >= 8 ? 0.2 : pw <= 5 ? -0.3 : 0;
  // 其他角色：打得过就加分（接了夺命任务更要去）
  for (const q of g.others(p)) if (q.space === id) {
    const diff = strength(g.s, p, { battle: true }) - strength(g.s, q, { battle: true });
    v += diff >= 2 ? 0.25 : diff <= -2 ? -0.1 : 0;
    if (p.quest?.id === 'q_life' && diff >= 0) v += 0.8;
  }
  if (p.quest?.id === 'q_enemy' && sp.draw) v += 0.2;
  // 结局给格子的额外吸引力（诅咒教团：有邪教徒的格子）
  v += REG.ending[g.s.ending]?.aiSpace?.(g, p, id) ?? 0;
  const tgt = goal(g, p);
  if (tgt) {
    const d = ringDist(id, tgt);
    // 目标的引力要压过路边格子的诱惑，否则一步一格时会来回打转
    const w = rivalOnCrown(g, p) ? 2.5 : 1;
    v += w * (d === 0 ? 1.6 : d < 99 ? 1.3 - d * 0.2 : 0);
  }
  return v;
}

function moveValue(g: Game, p: Player, o: Option): number {
  // 结局条件还没满足：先别去王冠
  const end = REG.ending[g.s.ending];
  if (end?.crownReady && !end.crownReady(g, p)) {
    if (o.v === 'portal' || o.v === 'crown' || o.v === 'i4') return -1;
    if (o.v === 'back' || (o.v === 'm0' && p.space === 'i0')) return 1;
  }
  // 结局要求留在外面（诅咒教团：拦邪教徒），别进内域
  if (endGoal(g, p) && (o.v === 'portal' || SPACE[o.v]?.region === 'inner' || o.v === 'crown')) return -1;
  if (o.v === 'portal') {
    const pw = power(g, p);
    const rival = g.s.crownReached && g.others(p).some((q) => q.space === 'crown');
    return hasTalisman(p) && ((pw >= GO_INNER && p.lives >= 3) || rival) ? 6 : -1;
  }
  // 引擎给“再次挑战”打了负分（冰霜尖塔生命不多）：宁可回头，别原地空等
  if (o.v === 'stay') return (o.rate ?? 0) < 0 ? -2 : 1;
  if (o.v === 'reroll') return 0.02;
  if (o.v === 'back') return -1;
  if (o.v === 'm0' && p.space === 'i0') return hasTalisman(p) ? -1 : 0.5;
  if (SPACE[o.v]?.region === 'inner' || o.v === 'crown') {
    if (o.v === 'crown' || o.v === 'i4') return 2;
    const viaMines = o.v === 'i1';
    const viaCrypt = o.v === 'i7';
    if (viaMines || viaCrypt) return viaMines ? craft(g.s, p) / 10 : strength(g.s, p) / 10;
    return 1;
  }
  let v = SPACE[o.v] ? spaceValue(g, p, o.v) : 0;
  // 有人占着王冠时硬着头皮过桥（在外域回血只会把整局拖死）
  const rival = g.s.crownReached && g.others(p).some((q) => q.space === 'crown');
  // 过桥要先打赢力量 9 的哨兵：生命不多时别去送死（除非有人占着王冠）
  if (o.hint?.includes('经哨兵桥过河')) v += rival ? 0.1 : p.lives <= 2 ? -3 : strength(g.s, p, { battle: true }) >= 8 ? 0.1 : -0.9;
  // 目标是过桥：真正过到中域的落点比停在哨兵格更好
  if (p.space.startsWith('o') && o.v.startsWith('m') && goal(g, p) === 'o4') v += 5;
  // 目标在外域：经桥回到外域
  if (p.space.startsWith('m') && o.v.startsWith('o') && goal(g, p) === 'm3') v += 5;
  return v;
}

function encounterValue(g: Game, p: Player, o: Option): number {
  if (o.v === 'space') return 0.3;
  const q = g.p(Number(o.v.slice(1)));
  const diff = Math.max(strength(g.s, p, { battle: true }) - strength(g.s, q, { battle: true }), craft(g.s, p) - craft(g.s, q));
  const loot = q.objects.length * 0.15 + q.gold * 0.05 + (hasTalisman(q) && !hasTalisman(p) ? 0.4 : 0);
  const quest = p.quest?.id === 'q_life' && diff >= 0 ? 0.6 : 0;
  return (diff >= 2 ? 0.5 : diff >= 1 ? 0.2 : -0.5) + loot + quest + (p.char === 'thief' && (q.gold || q.objects.length) ? 0.6 : 0);
}

function pvpValue(g: Game, p: Player, o: Option): number {
  const q = g.living().find((x) => o.label.includes(x.name) && x !== p);
  if (!q) return o.rate ?? 0;
  // 谕令王冠上只有打倒对方才有用：偷东西、交易都只会让对局拖下去
  const crown = p.space === 'crown' ? 3 : 0;
  if (o.v === 'battle') return crown + (strength(g.s, p, { battle: true }) - strength(g.s, q, { battle: true })) / 4;
  if (o.v === 'psychic') return crown + (craft(g.s, p) - craft(g.s, q)) / 4;
  return crown ? -1 : o.rate ?? 0;
}
