// AI 的估值工具：生命 / 命运的价值、简化的掷骰胜率、抽冒险牌的期望、战斗的期望收益。
// 全是纯函数：只读状态，不碰对局随机数；对局里逐步播放，单次决策要快（不做蒙特卡洛）。
import { CARDS } from '../data';
import type { Dist3, GameState, Player } from '../engine/types';
import { craft, fateValue, hasTalisman, lifeValue, strength } from '../engine/stats';

/** 一点力量 / 技巧值多少（估值的基本单位） */
export const STAT = 1;

/**
 * 失去 n 条生命的代价。生命越少越贵；失去最后一条就是阵亡（角色、物品、战利品全没了）
 */
export function lifeCost(p: Player, n = 1): number {
  if (n <= 0) return 0;
  const left = p.lives - n;
  if (left <= 0) return deathCost(p);
  let c = 0;
  for (let k = 0; k < n; k++) {
    const after = p.lives - k - 1;
    c += after >= 4 ? 0.35 : after === 3 ? 0.45 : after === 2 ? 0.6 : 0.9;
  }
  return c;
}

/** 阵亡的代价：重新开始一个角色，护符、物品、战利品都留在原地 */
export function deathCost(p: Player): number {
  return 3.5 + (hasTalisman(p) ? 1.2 : 0) + p.objects.length * 0.15 + p.followers.length * 0.15 + (p.str + p.craft) * 0.5;
}

/** 回一条生命值多少 */
export function healValue(p: Player, n = 1): number {
  const max = lifeValue(p);
  let v = 0;
  for (let k = 0; k < n && p.lives + k < max; k++) {
    const at = p.lives + k;
    v += at <= 1 ? 0.9 : at === 2 ? 0.6 : at === 3 ? 0.45 : 0.3;
  }
  return v;
}

/** 花 1 点命运的代价：剩得越少越贵 */
export function fateCost(p: Player): number {
  return p.fate <= 1 ? 0.35 : p.fate === 2 ? 0.28 : 0.22;
}

/** 补 1 点命运值多少 */
export const fateGain = (p: Player) => (p.fate < fateValue(p) ? 0.25 : 0.05);

// ---------------------------------------------------------------------
// 简化的掷骰胜率：攻击点数差 diff，我方 n 颗骰取大，对方 1 颗（foeRoll=false 时对方不掷骰）
// ---------------------------------------------------------------------

const memo = new Map<string, Dist3>();
export function diceOdds(diff: number, myDice = 1, foeRoll = true): Dist3 {
  const k = `${diff}|${myDice}|${foeRoll ? 1 : 0}`;
  const hit = memo.get(k);
  if (hit) return hit;
  let win = 0;
  let tie = 0;
  let lose = 0;
  for (let top = 1; top <= 6; top++) {
    const pTop = myDice <= 1 ? 1 / 6 : (Math.pow(top, myDice) - Math.pow(top - 1, myDice)) / Math.pow(6, myDice);
    if (!foeRoll) {
      const t = diff + top;
      if (t > 0) win += pTop;
      else if (t === 0) tie += pTop;
      else lose += pTop;
      continue;
    }
    for (let f = 1; f <= 6; f++) {
      const t = diff + top - f;
      if (t > 0) win += pTop / 6;
      else if (t === 0) tie += pTop / 6;
      else lose += pTop / 6;
    }
  }
  const r = { win, tie, lose };
  memo.set(k, r);
  return r;
}

/** 战斗攻击骰的颗数（战士 2 颗取大） */
export const attackDice = (p: Player, psychic: boolean) => (!psychic && p.char === 'warrior' ? 2 : 1);

/** 战胜一个力量（技巧）为 v 的生物值多少：战利品攒点数换属性，再加一点清掉威胁的好处 */
export function trophyValue(s: GameState, v: number): number {
  const need = s.options.trophy || 7;
  return 0.12 + (Math.max(0, v) / need) * STAT;
}

/** 一场战斗的期望收益：赢了拿 win 的价值，输了失去 1 条生命（或当场阵亡） */
export function fightEV(p: Player, o: Dist3 & { death?: number }, winValue: number, loseLives = 1): number {
  const death = o.death ?? 0;
  return o.win * winValue - (o.lose - death) * lifeCost(p, loseLives) - death * deathCost(p);
}

// ---------------------------------------------------------------------
// 抽冒险牌的期望：按启用内容包里冒险牌堆的构成（公开信息，不看牌序）
// ---------------------------------------------------------------------

interface DeckMix {
  enemies: { v: number; psychic: boolean; w: number }[];
  /** 非敌人牌的占比 */
  other: number;
}
const mixCache = new Map<string, DeckMix>();

/** 各区域抽牌格用的牌堆 */
const DECK_OF: Record<string, string> = { dungeon: 'dungeon', city: 'city', highland: 'highland', woodland: 'woodland' };

function deckMix(packs: string[], deck = 'adventure'): DeckMix {
  const key = packs.join(',') + '|' + deck;
  const hit = mixCache.get(key);
  if (hit) return hit;
  let total = 0;
  let other = 0;
  const enemies: DeckMix['enemies'] = [];
  const dungeon = packs.includes('dungeon');
  for (const c of CARDS) {
    if (c.deck !== deck || !packs.includes(c.pack)) continue;
    if (c.needsBoard && !(c.needsBoard === 'dungeon' ? dungeon : packs.includes(c.needsBoard))) continue;
    total += c.copies;
    if (c.type === 'enemy' && (c.str !== undefined || c.craft !== undefined)) enemies.push({ v: c.str ?? c.craft ?? 0, psychic: c.str === undefined, w: c.copies });
    else other += c.copies;
  }
  const mix = { enemies: enemies.map((e) => ({ ...e, w: e.w / Math.max(1, total) })), other: other / Math.max(1, total) };
  mixCache.set(key, mix);
  return mix;
}

/** 在抽牌格抽 1 张冒险牌的期望收益（敌人按简化胜率算，其余牌给个平均的好处） */
export function drawEV(s: GameState, p: Player, region = 'outer'): number {
  let mix = deckMix(s.options.packs, DECK_OF[region] ?? 'adventure');
  if (!mix.enemies.length && !mix.other) mix = deckMix(s.options.packs);
  const st = strength(s, p, { battle: true });
  const cr = craft(s, p, { psychic: true });
  let ev = mix.other * 0.2;
  for (const e of mix.enemies) {
    const o = diceOdds((e.psychic ? cr : st) - e.v, attackDice(p, e.psychic));
    ev += e.w * fightEV(p, o, trophyValue(s, e.v));
  }
  return ev;
}

/** n 颗骰之和 ≤ attr 的概率 */
export function sumAtMost(attr: number, n: number): number {
  let dist = [1];
  for (let i = 0; i < n; i++) {
    const next = new Array(dist.length + 6).fill(0);
    dist.forEach((w, s) => {
      for (let f = 1; f <= 6; f++) next[s + f] += w / 6;
    });
    dist = next;
  }
  return dist.reduce((a, w, s) => a + (s <= attr ? w : 0), 0);
}
