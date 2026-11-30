// 启发式 AI：大多数选择看引擎给出的 rate；移动和遭遇角色另有评估。
import { REG } from '../engine/registry';
import { CARD, MIDDLE, OUTER, SPACE } from '../data';
import type { Game } from '../engine/game';
import { craft, hasTalisman, lifeValue, mayNotRoll, strength } from '../engine/stats';
import { itemValue } from '../engine/encounter';
import type { Choice, Decision, Option, Player } from '../engine/types';

export type AiLevel = 'novice' | 'adventurer';

export function aiChoose(g: Game, d: Decision, level: AiLevel = 'adventurer'): Choice {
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
    // 生命低时优先治疗
    const heal = d.options.find((o) => o.label.includes('治疗') && p.lives <= 2);
    if (heal) return heal.v;
  }
  if (d.tag === 'target' && d.spaces?.length && d.options.every((o) => SPACE[o.v])) {
    return pickBest(d.options, (o) => spaceValue(g, p, o.v) + noise());
  }
  return pickBest(d.options, (o) => (o.rate ?? 0) + noise());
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

function ringDist(a: string, b: string): number {
  const ring = a.startsWith('o') ? OUTER : MIDDLE;
  if (!b.startsWith(a[0])) return 99;
  const i = ring.indexOf(a);
  const j = ring.indexOf(b);
  const d = Math.abs(i - j);
  return Math.min(d, ring.length - d);
}

/** 当前的长期目标格 */
function goal(g: Game, p: Player): string | null {
  const pw = power(g, p);
  const bstr = strength(g.s, p, { battle: true });
  const inMid = p.space.startsWith('m');
  if (p.lives <= 2 && p.gold >= 1) return inMid ? 'm15' : p.align === 'good' ? 'o6' : 'o0';
  if (inMid) {
    if (hasTalisman(p) && pw >= 7 && !p.quest) return 'm0';
    if (!hasTalisman(p) && !p.quest) return 'm8';
    return null;
  }
  // 外域：够强就去哨兵桥过河
  if (bstr >= 8 || (pw >= 8 && hasTalisman(p) && bstr >= 7)) return 'o4';
  return null;
}

function spaceValue(g: Game, p: Player, id: string): number {
  const sp = SPACE[id];
  const st = g.s.spaces[id];
  const pw = power(g, p);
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
        v += diff >= 2 ? 0.3 : diff >= 0 ? 0 : diff >= -2 ? -0.4 : -1;
      } else if (d.type === 'object' || d.type === 'magic' || d.type === 'follower') v += 0.4;
      else if (d.type === 'place' || d.type === 'stranger') v += 0.15;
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
      case 'desert': v = -0.45; break;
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
  const tgt = goal(g, p);
  if (tgt) {
    const d = ringDist(id, tgt);
    v += d === 0 ? 0.8 : d < 99 ? 0.5 - d * 0.06 : 0;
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
  if (o.v === 'portal') {
    const pw = power(g, p);
    return hasTalisman(p) && pw >= 7 ? 2 : -1;
  }
  if (o.v === 'stay') return 1;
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
  if (o.hint?.includes('经哨兵桥过河')) v += strength(g.s, p, { battle: true }) >= 8 ? 0.1 : -0.9;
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
  if (o.v === 'battle') return (strength(g.s, p, { battle: true }) - strength(g.s, q, { battle: true })) / 4;
  if (o.v === 'psychic') return (craft(g.s, p) - craft(g.s, q)) / 4;
  return o.rate ?? 0;
}
