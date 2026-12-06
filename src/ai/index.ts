// 启发式 AI。每类询问算出各选项的估值（同一套估值给 aiChoose 做决定、给 aiScores 做“推荐选项”），
// 再按档位加随机扰动：novice 扰动大（随意、但大亏的选项估值低得多，扰动盖不过去），adventurer 小。
// 战斗、重掷、遭遇角色按真实胜率（engine/odds.ts）算期望收益；移动看落点的期望价值和离长期目标的距离。
// 评测见 scripts/ai-bench.ts 和 docs/AI.md。
import { REG } from '../engine/registry';
import { CARD, CHARACTER, MIDDLE, OUTER, SPACE } from '../data';
import type { Game } from '../engine/game';
import { capacity, craft, craftValue, hasObj, hasTalisman, isCursed, kindOf, lifeValue, mayNotRoll, objectLoad, strength } from '../engine/stats';
import { itemValue } from '../engine/encounter';
import { barriers, destinations, mustStop, oneStep, regionSpaces } from '../engine/turn';
import { fightOdds, foesAt } from '../engine/odds';
import type { Choice, Decision, Dist3, Option, Player } from '../engine/types';
import { attackDice, deathCost, diceOdds, drawEV, fateCost, fightEV, healValue, lifeCost, sumAtMost, trophyValue } from './eval';

import type { AiLevel } from '../shared/ai-level';
export type { AiLevel };

/** 评测用的开关：把某类改进关掉，和基线比单项的效果（scripts/ai-bench.ts --off=fight,move） */
export const aiTuning = { off: new Set<string>(), p: {} as Record<string, number> };
/**
 * 新手档关掉的高级判断：找领先者交战（hunt）。新手只看眼前这一仗划不划算，不会盯着领先的对手打。
 * （评测时可用 --set=novice_hunt=1 打开对比）
 */
const NOVICE_OFF = ['hunt'];
/** 当前这次估值的档位（scoreAll 开始时设置） */
let curLevel: AiLevel = 'adventurer';
const on = (k: string) => !aiTuning.off.has(k) && !(curLevel === 'novice' && NOVICE_OFF.includes(k) && !aiTuning.p[`novice_${k}`]);
/** 可调参数（评测时用 --set=名字=值 覆盖） */
const P = (k: string, def: number) => aiTuning.p[k] ?? def;

/** 每回合最多主动找一次炼金术士（防止反复进出菜单）。按对局分开记 */
const alchemistTurn = new WeakMap<object, Map<number, number>>();
const alchemistMap = (g: Game) => {
  let m = alchemistTurn.get(g.s);
  if (!m) alchemistTurn.set(g.s, (m = new Map()));
  return m;
};

const NOISE: Record<AiLevel, number> = { novice: 1.1, adventurer: 0.08 };
/** 超过这么多轮还没结束就开始加大随机性 */
const STALL_ROUND = 200;

export function aiChoose(g: Game, d: Decision, level: AiLevel = 'adventurer'): Choice {
  const p = g.p(d.seat);
  // 对局拖得太久（多半是几个角色卡在互相牵制的循环里）：随机性逐渐加大，把循环打破
  curLevel = level;
  const stall = on('stall') && g.s.round > STALL_ROUND ? Math.min(1.5, (g.s.round - STALL_ROUND) / 100) : 0;
  const amp = (aiTuning.p[`noise_${level}`] ?? NOISE[level] ?? 0.08) + stall;
  const noise = () => g.aiRandom() * amp;
  if (d.tag === 'pickChar') return pickBest(d.options, (o) => charPref(o.v) + noise());
  const sc = scoreAll(g, d, level);
  const v = pickBest(d.options, (o, i) => sc[i] + noise());
  if (v === 'alchemist' && d.tag === 'turnMenu') alchemistMap(g).set(p.seat, g.s.turn);
  return v;
}

/**
 * 推荐选项用：AI 对当前询问每个选项的评分（和 aiChoose 同一套估值，但不带随机扰动、不记任何东西）。
 * 选角色这类不按估值挑的询问返回 null。g 可以是只读外壳（视图上算），只用到 g.s / g.p / g.others / g.living
 */
export function aiScores(g: Game, d: Decision): number[] | null {
  const p = g.p(d.seat);
  if (!p || d.tag === 'pickChar') return null;
  return scoreAll(g, d, 'adventurer');
}

function pickBest(options: Option[], score: (o: Option, i: number) => number): Choice {
  let best = options[0];
  let bestScore = -Infinity;
  options.forEach((o, i) => {
    const v = score(o, i);
    if (v > bestScore) {
      bestScore = v;
      best = o;
    }
  });
  return best.v;
}

const rates = (d: Decision) => d.options.map((o) => o.rate ?? 0);

/**
 * 一次估值内的缓存：同一个询问里状态不变，长期目标、哨兵胜率、格上敌人的胜率反复用到（一步前瞻会对几十个格子估值），
 * 算一次就够。每次 scoreAll 开始时清空
 */
let memo: Map<string, unknown> = new Map();
function cached<T>(key: string, f: () => T): T {
  if (memo.has(key)) return memo.get(key) as T;
  const v = f();
  memo.set(key, v);
  return v;
}

function scoreAll(g: Game, d: Decision, level: AiLevel): number[] {
  memo = new Map();
  curLevel = level;
  const p = g.p(d.seat);
  // 只有一个选项：不用估
  if (d.options.length === 1) return [0];
  switch (d.tag) {
    case 'move':
      return d.options.map((o) => moveValue(g, p, o));
    case 'encounter':
      return d.options.map((o) => encounterValue(g, p, o));
    case 'pvp':
      return d.options.map((o) => pvpValue(g, p, o));
    case 'fight':
      if (on('fight') && d.odds) return fightScores(g, p, d);
      break;
    case 'reroll':
      if (d.options.every((o) => o.rate === undefined || o.v === 'keep')) return d.options.map((o) => (o.v === 'keep' ? 1 : 0));
      if (on('reroll')) return d.options.map((o) => (o.v === 'keep' ? o.rate ?? 0 : (o.rate ?? 0) + 0.15 - fateCost(p) * 0.6));
      break;
    case 'yesno':
      if (on('reroll') && d.odds?.kind === 'reroll' && d.odds.now) return rerollYesNo(p, d);
      break;
    case 'drop': {
      const all = [...p.objects, ...p.followers, ...p.spells];
      if (d.options.every((o) => all.some((c) => String(c.uid) === o.v))) return d.options.map((o) => -aiItemValue(g, p, all.find((x) => String(x.uid) === o.v)!));
      break;
    }
    case 'take':
      if (on('take')) return takeScores(g, p, d);
      break;
    case 'turnMenu':
      return turnMenuScores(g, p, d);
    case 'buy':
      // 想过河却打不过哨兵：木筏能直接渡河（下回合用掉）
      if (on('raft') && wantRaft(g, p)) return d.options.map((o) => (o.v === 'p_raft' || o.v === 'free:p_raft' ? 0.9 : o.rate ?? 0));
      break;
    case 'target':
      if (on('doom') && d.prompt.includes('先驱者') && d.options.every((o) => SPACE[o.v])) return d.options.map((o) => harbingerSpot(g, p, o.v));
      if (d.spaces?.length && d.options.every((o) => SPACE[o.v])) return d.options.map((o) => spaceValue(g, p, o.v));
      break;
  }
  return rates(d);
}

/** 伪经：最后一张预兆被弃掉时握着它的人获胜。末日将近时它是唯一的活路，比什么都值钱 */
const apocryphaWins = (g: Game, id: string) => id === 'the_apocrypha' && doomNear(g);
const aiItemValue = (g: Game, p: Player, c: { id: string; uid: number }) => (apocryphaWins(g, c.id) ? 5 : itemValue(g, p, c as Parameters<typeof itemValue>[2]));

/**
 * 拿格上的东西：背包满了的话拿了就得丢一件，所以按“比身上最没用的那件好多少”算
 * （引擎的估值一律减 0.4，背包里揣着没用的东西时会错过更好的）
 */
function takeScores(g: Game, p: Player, d: Decision): number[] {
  const here = g.s.spaces[p.space]?.cards ?? [];
  const carried = p.objects.filter((o) => !isCursed(o.id) && kindOf(o.id) !== 'talisman');
  const full = objectLoad(p) >= capacity(p);
  const worst = carried.length ? Math.min(...carried.map((o) => itemValue(g, p, o))) : 0;
  return d.options.map((o) => {
    const c = here.find((x) => String(x.uid) === o.v);
    if (c && apocryphaWins(g, c.id) && o.label.startsWith('拿走')) return 3;
    if (!c || !full || CARD[c.id]?.type === 'follower' || !o.label.startsWith('拿走')) return o.rate ?? 0;
    return itemValue(g, p, c) - worst - 0.05;
  });
}

// =====================================================================
// 选角色
// =====================================================================

/** 旧的手排偏好（关掉 chars 时用） */
const CHAR_PREF_OLD: Record<string, number> = { troll: 0.5, warrior: 0.5, wizard: 0.4, dwarf: 0.4, elf: 0.3, assassin: 0.3, priest: 0.3, sorceress: 0.3, monk: 0.2, ghoul: 0.3, druid: 0.2, thief: 0.2, prophetess: 0.2, minstrel: 0.1 };
/**
 * 基础版角色的实测胜率（4 人、随机发角色、AI 自对弈 3000 局，见 docs/AI.md）。
 * 扩展角色没有逐个实测，按属性估：力量最要紧（战斗多、哨兵和地穴看力量），其次生命
 */
const CHAR_WIN: Record<string, number> = { troll: 0.51, assassin: 0.44, warrior: 0.37, monk: 0.3, dwarf: 0.24, druid: 0.23, thief: 0.22, wizard: 0.2, elf: 0.2, sorceress: 0.2, ghoul: 0.18, minstrel: 0.175, prophetess: 0.14, priest: 0.11 };
function charPref(id: string): number {
  if (!on('chars')) return CHAR_PREF_OLD[id] ?? 0;
  if (CHAR_WIN[id] !== undefined) return CHAR_WIN[id];
  const c = CHARACTER[id];
  return c ? 0.1 + 0.035 * c.str + 0.01 * c.craft + 0.02 * c.life : 0.2;
}

// =====================================================================
// 回合菜单
// =====================================================================

function turnMenuScores(g: Game, p: Player, d: Decision): number[] {
  const needGold = p.quest?.id === 'q_gold3' ? 3 : p.quest?.id === 'q_gold2' ? 2 : 0;
  const alch = needGold && p.gold < needGold && alchemistMap(g).get(p.seat) !== g.s.turn;
  const heal = p.lives <= 2 && d.options.some((o) => o.label.includes('治疗'));
  return d.options.map((o) => {
    if (alch && o.v === 'alchemist') return 5;
    if (heal) return o.label.includes('治疗') ? 1 : 0;
    // 在王冠上、属性还不够对决龙王：末日将近时不再走下去攒属性，留下来碰运气
    if (o.v === 'leavecrown' && REG.ending[g.s.ending]?.crownSoft && doomNear(g)) return -1;
    // 传送（法术 / 酒馆巫师 / 探路者）：本区域最好的落点比掷骰的期望好得多才用（法术用掉了也是代价）
    if ((o.v === 'teleport' || o.v === 'tavern') && on('teleport')) return 0.5 + teleportGain(g, p) - (o.v === 'teleport' ? 0.35 : 0.05);
    // 木筏渡河：想去中域、又打不过哨兵时直接渡过去
    if (o.v === 'raft' && on('raft')) return wantRaft(g, p) ? 1.2 : -0.5;
    // 回合开始施放的法术不占移动（施放完菜单还会再问一次）：有用的就先放掉
    if (on('spells') && o.v.startsWith('cast:') && (o.rate ?? 0) >= 0.2) return 0.6 + (o.rate ?? 0);
    return o.rate ?? 0;
  });
}

// =====================================================================
// 战斗：按胜率算期望收益；战前的加成在胜率不够时才用
// =====================================================================

/** 胜利的价值：生物按战利品算，角色按“拿走他的东西或让他失去生命”算 */
function winValueOf(g: Game, p: Player, d: Decision): number {
  const o = d.odds!;
  const q = g.living().find((x) => x !== p && x.name === o.vs);
  if (q) return pvpWinValue(g, p, q);
  return trophyValue(g.s, o.theirs ?? 3);
}

/** 加成项：从选项文字里读出 +N；特殊的（冰冻、暗杀、幸运符）按对方不掷骰 / 攻击骰取 6 */
function boostOf(o: Option, p: Player): { plus?: number; noFoe?: boolean; six?: boolean; cost: number } | null {
  const v = o.v;
  const m = o.label.match(/[+＋](\d+)/);
  if (v === 'assassinate') return o.label.startsWith('取消') ? null : { noFoe: true, cost: 0 };
  if (v === 'freeze') return { noFoe: true, cost: 0.3 };
  if (v === 'charm') return { six: true, cost: 0.35 };
  if (v.startsWith('psionic:')) return { plus: craftValue(p), cost: 0.3 };
  if (v === 'potion') return { plus: 2, cost: 0.35 };
  if (v === 'merc') return { plus: 3, cost: 0.15 };
  if (v.startsWith('raised:')) return { plus: m ? Number(m[1]) : 2, cost: 0.3 };
  if (v === 'bound') return { plus: m ? Number(m[1]) : 2, cost: 0.2 };
  return null;
}

/** 把胜率按攻击点数差平移 shift（用简化模型的差值修正真实胜率） */
function shifted(o: Dist3, diff: number, dice: number, b: { plus?: number; noFoe?: boolean; six?: boolean }): Dist3 {
  const before = diceOdds(diff, dice);
  let after: Dist3;
  if (b.six) after = diceOdds(diff + 6, 0, true);
  else if (b.noFoe) after = diceOdds(diff + (b.plus ?? 0), dice, false);
  else after = diceOdds(diff + (b.plus ?? 0), dice);
  const clamp = (x: number) => Math.max(0, Math.min(1, x));
  const win = clamp(o.win + after.win - before.win);
  const lose = clamp(o.lose + after.lose - before.lose);
  return { win, lose, tie: clamp(1 - win - lose) };
}

function fightScores(g: Game, p: Player, d: Decision): number[] {
  const o = d.odds!;
  const W = winValueOf(g, p, d);
  const rollEV = fightEV(p, o, W);
  const diff = (o.mine ?? 0) - (o.theirs ?? 0);
  const dice = attackDice(p, o.psychic);
  return d.options.map((x) => {
    if (x.v === 'roll') return rollEV;
    if (x.v === 'evade' || x.v.startsWith('evade:')) return x.v === 'evade' ? 0 : -0.25;
    if (x.v === 'pay') return -0.15;
    const b = boostOf(x, p);
    if (b) {
      const a = shifted(o, diff, dice, b);
      // 胜率已经很高时加成几乎没用，别浪费
      return fightEV(p, { ...a, death: o.death }, W) - b.cost;
    }
    // 其他战前选项（扩展法术、物品）：引擎估值为正、且这场仗没把握时才用
    const r = x.rate ?? 0;
    return r > 0 && o.win < 0.75 ? rollEV + r * 0.5 - 0.05 : rollEV - 0.3 + r * 0.2;
  });
}

/** 重掷攻击骰（是 / 否）：重掷后和不重掷的期望收益之差，减去命运的代价 */
function rerollYesNo(p: Player, d: Decision): number[] {
  const o = d.odds!;
  const W = d.odds!.psychic ? 0.6 : 0.6;
  const after = fightEV(p, o, W);
  const now = fightEV(p, o.now!, W);
  const free = d.prompt.includes('免费');
  const gain = after - now - (free ? 0 : fateCost(p));
  return d.options.map((x) => (x.v === 'yes' ? gain : x.v === 'no' ? 0 : x.rate ?? 0));
}

// =====================================================================
// 长期目标
// =====================================================================

/** 角色强度：用于决定何时冲内域（开威能之门用不带武器的力量或智力） */
const power = (g: Game, p: Player) => Math.max(strength(g.s, p), craft(g.s, p));
/** 闯内域的门槛：开门（2 骰 ≤ 属性）和矿坑 / 地穴（3 骰 − 属性 ≤ 0）都要属性够高，太早进去只会被送回来 */
const GO_INNER_DEF = 9;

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

/**
 * 末日将近（先驱者扩展）：预兆只剩这么几张，最后一张被弃掉时所有人都输（除非有人握着伪经）；或者结局自己的倒计时快到了（aiHurry，持光者）。
 * 这时再稳扎稳打只会一起输：和“有人占着王冠”一样不再回血、不再等属性，直奔王冠；登顶条件只是实力门槛的结局（crownSoft，龙王）也不再等
 */
const doomNear = (g: Game) => on('doom') && ((g.s.options.packs.includes('harbinger') && Array.isArray(g.s.ext.omens) && (g.s.ext.omens as string[]).length <= P('doomAt', 3)) || !!REG.ending[g.s.ending]?.aiHurry?.(g));
/**
 * 把先驱者移到哪一格（遭遇先驱者、古历）：和先驱者同区域的角色抽牌改抽先驱者牌，七道征兆都在那副牌里，
 * 每抽到一道就弃一张预兆。放到没人（或人最少）的区域，先驱者牌就抽得少，末日来得慢。握着伪经的人反过来
 */
function harbingerSpot(g: Game, p: Player, id: string): number {
  const region = SPACE[id]?.region;
  const n = g.living().filter((q) => SPACE[q.space]?.region === region).length;
  return (p.objects.some((o) => o.id === 'the_apocrypha') ? n : -n) + (g.living().some((q) => q.space === id) ? -0.1 : 0);
}

/** 要赶时间：别人占着王冠，或者末日将近 */
const hurry = (g: Game, p: Player) => rivalOnCrown(g, p) || doomNear(g);

/** 够格闯内域：有护符、属性够、生命够（有人占着王冠时不能再等） */
function innerReady(g: Game, p: Player): boolean {
  if (!hasTalisman(p)) return false;
  if (hurry(g, p)) return true;
  // 抢先：有对手已经带着护符进了内域，门槛放低，别等到他登顶
  const rush = on('race') && g.others(p).some((q) => hasTalisman(q) && (SPACE[q.space]?.region === 'inner' || q.space === 'm0'));
  const gap = rush ? P('rushGap', 2) : 0;
  return power(g, p) >= P('goInner', GO_INNER_DEF) - gap && p.lives >= P('innerLives', 3) - (rush ? 1 : 0);
}

/** 当前的长期目标格 */
function goal(g: Game, p: Player): string | null {
  return cached(`goal${p.seat}`, () => goalOf(g, p));
}

function goalOf(g: Game, p: Player): string | null {
  // 结局指定的目标（诅咒教团：去拦邪教徒）；只剩 1 条命时先回血
  const eg = endGoal(g, p);
  if (eg && p.lives >= 2) return eg;
  const bstr = strength(g.s, p, { battle: true });
  const inMid = p.space.startsWith('m');
  // 有人占着王冠时回血只是拖延（谕令术迟早磨死自己），不再优先回血
  if (p.lives <= P('healAt', 2) && p.gold >= 1 && !hurry(g, p)) return inMid ? 'm15' : p.align === 'good' ? 'o6' : 'o0';
  // 没有护符：同一区域的格子上躺着护符（阵亡角色留下的）就去捡
  if (!hasTalisman(p)) {
    const ring = p.space.startsWith('o') ? OUTER : p.space.startsWith('m') ? MIDDLE : [];
    let best: string | null = null;
    // 格上有敌人挡着就拿不到（打不过的话会一直白跑），这种不算
    for (const x of ring) if (g.s.spaces[x]?.cards.some((c) => kindOf(c.id) === 'talisman') && !g.s.spaces[x].cards.some((c) => CARD[c.id]?.type === 'enemy') && (!best || ringDist(p.space, x) < ringDist(p.space, best))) best = x;
    if (best) return best;
  }
  const rival = hurry(g, p);
  // 术士任务要去某一格：城市（外域）、诅咒林地（中域）
  const qg = on('quest') ? questGoal(g, p) : null;
  if (qg) return qg;
  if (inMid) {
    if (innerReady(g, p) && !p.quest) return 'm0';
    if (!hasTalisman(p) && !p.quest) return 'm8';
    return null;
  }
  // 外域：够强就去哨兵桥过河；有人占着王冠时不能再磨蹭
  if (rival) return 'o4';
  if (on('bridge')) return crossOK(g, p) ? 'o4' : null;
  if ((bstr >= 8 && p.lives >= 3) || (power(g, p) >= 8 && hasTalisman(p) && bstr >= 7 && p.lives >= 3)) return 'o4';
  return null;
}

/** 任务要去的格子（不在对应区域时先过桥） */
function questGoal(g: Game, p: Player): string | null {
  const id = p.quest?.id;
  const ring = SPACE[p.space]?.region;
  if (id === 'q_city') return ring === 'outer' ? 'o12' : ring === 'middle' ? 'm3' : null;
  if (id === 'q_glade') return ring === 'middle' ? 'm4' : ring === 'outer' && crossOK(g, p) ? 'o4' : null;
  return null;
}

const endGoal = (g: Game, p: Player) => REG.ending[g.s.ending]?.aiGoal?.(g, p) ?? null;

// =====================================================================
// 格子的价值
// =====================================================================

/** 格上看得见的敌人：按真实胜率算期望（不会主动攻击的不算） */
function enemiesEV(g: Game, p: Player, id: string): number | null {
  if (!on('move')) return null;
  return cached(`foes${p.seat}:${id}`, () => {
    let groups;
    try {
      groups = foesAt(g.s, p.seat, id);
    } catch {
      return null;
    }
    return groups.length ? groupsEV(g, p, groups) : null;
  });
}

function groupsEV(g: Game, p: Player, groups: ReturnType<typeof foesAt>): number {
  let v = 0;
  for (const f of groups) {
    if (f.passive) continue;
    const o = f.odds;
    if (!o) {
      v -= 0.4;
      continue;
    }
    v += fightEV(p, o, trophyValue(g.s, f.foe.value));
  }
  return v;
}

function spaceValue(g: Game, p: Player, id: string): number {
  return cached(`sv${p.seat}:${id}`, () => spaceValueOf(g, p, id));
}

function spaceValueOf(g: Game, p: Player, id: string): number {
  const sp = SPACE[id];
  const st = g.s.spaces[id];
  const pw = power(g, p);
  if (!sp || !st) return 0;
  // 深渊国度：进去就停下，之后要连闯桥牌、隧道牌和统治者；够强、生命够多才下去
  if (sp.region === 'rat_lair' || sp.region === 'wraith_domain') {
    const tough = strength(g.s, p, { battle: true }) + craft(g.s, p);
    // （和抽牌格同一把尺子：里面要连着遭遇好几张牌，强角色期望为正）
    return p.lives >= 3 && tough >= 12 && !hurry(g, p) ? 0.3 + Math.min(0.6, (tough - 12) * 0.1) + (on('move') ? 0.15 + Math.max(0, drawEV(g.s, p)) : 0) : -0.8;
  }
  // 火焰之地：别在着火的格子停下
  let v = (g.s.ext.fire as Record<string, number> | undefined)?.[id] ? -0.8 : 0;
  if (sp.draw) {
    const known = enemiesEV(g, p, id);
    const smart = on('move') && known !== null;
    // 要抽的牌按牌堆构成估期望，格上看得见的敌人按真实胜率
    if (on('move')) v = 0.15 + Math.max(0, sp.draw - st.cards.length) * (0.12 + cached(`draw${p.seat}:${sp.region}`, () => drawEV(g.s, p, sp.region))) + (known ?? 0);
    else v = 0.25 + (sp.draw - 1) * 0.1;
    // 沙漠：没带水先失去 1 条生命
    if (sp.kind === 'desert' && on('desert') && !desertSafe(p)) v -= 0.1 + lifeCost(p);
    for (const c of st.cards) {
      const d = CARD[c.id];
      if (!d) continue;
      if (d.type === 'enemy') {
        if (smart) continue;
        const mine = d.sub === 'spirit' ? craft(g.s, p) : strength(g.s, p, { battle: true });
        const diff = mine - (d.str ?? d.craft ?? 0);
        // 有人占着王冠时不能再绕路躲怪（绕来绕去只会把整局拖死）
        v += diff >= 2 ? 0.3 : diff >= 0 ? 0 : hurry(g, p) ? -0.2 : diff >= -2 ? -0.4 : -1;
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
      // 沙漠：没有水壶就失去 1 条生命
      case 'desert': v = hasObj(p, 'water_bottle') ? 0 : on('move') ? -0.1 - lifeCost(p) : p.lives <= 1 ? -4 : -0.45; break;
      default: v = 0;
    }
    // 不抽牌的格子上也可能有敌人（阵亡角色留下的、扩展放上去的）
    const known = enemiesEV(g, p, id);
    if (known !== null) v += known;
  }
  if (id.startsWith('m')) v += pw >= 8 ? 0.2 : pw <= 5 ? -0.3 : 0;
  // 其他角色：打得过就加分（接了夺命任务更要去）
  for (const q of g.others(p)) if (q.space === id) {
    // 按真实胜率：打得过、对方又领先（带着护符、离王冠近）时值得去找他
    const o = on('hunt') && SPACE[id]?.region !== 'inner' ? cached(`pvp${p.seat}:${q.seat}`, () => fightOdds(g.s, p.seat, q, false)) : null;
    if (o) {
      v += Math.max(0, fightEV(p, o, pvpWinValue(g, p, q))) * 0.6;
      continue;
    }
    const diff = strength(g.s, p, { battle: true }) - strength(g.s, q, { battle: true });
    v += diff >= 2 ? 0.25 : diff <= -2 ? -0.1 : 0;
    if (p.quest?.id === 'q_life' && diff >= 0) v += 0.8;
  }
  if (p.quest?.id === 'q_enemy' && sp.draw) v += 0.2;
  // 先驱者所在格：停上去要在先驱者表上掷骰，弃预兆、抽先驱者牌、往各冒险牌堆顶塞先驱者牌（七道征兆在里面）的结果多过放回预兆的，
  // 末日更近一步，绕开（握着伪经的人反而想去）
  if (on('doom') && g.s.ext.harbinger === id) v += p.objects.some((o) => o.id === 'the_apocrypha') ? 0.4 : -0.6;
  // 结局给格子的额外吸引力（诅咒教团：有邪教徒的格子）
  v += REG.ending[g.s.ending]?.aiSpace?.(g, p, id) ?? 0;
  const tgt = goal(g, p);
  if (tgt) {
    const d = ringDist(id, tgt);
    // 目标的引力要压过路边格子的诱惑，否则一步一格时会来回打转
    const w = hurry(g, p) ? 2.5 : 1;
    v += w * (d === 0 ? 1.6 : d < 99 ? 1.3 - d * 0.2 : 0);
  }
  return v;
}

/** 传送到本区域任意一格，比掷骰移动（一步前瞻的期望）多赚多少 */
function teleportGain(g: Game, p: Player): number {
  const list = regionSpaces(p.space).filter((x) => x !== p.space && SPACE[x]);
  if (!list.length) return -1;
  let best = -Infinity;
  for (const x of list) best = Math.max(best, spaceValue(g, p, x) + P('look', 0.3) * lookahead(g, p, x));
  return best - lookahead(g, p, p.space) * (1 + P('look', 0.3));
}

/** 在外域、想进中域（有护符、属性差不多够闯内域、生命够），但哨兵桥打不过：坐木筏 */
function wantRaft(g: Game, p: Player): boolean {
  if (!p.space.startsWith('o') || p.quest) return false;
  if (hurry(g, p)) return hasTalisman(p);
  return hasTalisman(p) && power(g, p) >= P('goInner', GO_INNER_DEF) - P('raftGap', 2) && p.lives >= 3 && !crossOK(g, p);
}

/** 值得去哨兵桥过河：胜率够（输了失去 1 条生命、停在桥头，下回合接着打），或者已经该进内域了 */
function crossOK(g: Game, p: Player): boolean {
  const o = sentinelOdds(g, p);
  if (!o) return false;
  if (p.lives >= 3 && o.win >= P('bridgeWin', 0.5)) return true;
  return hasTalisman(p) && power(g, p) >= P('goInner', GO_INNER_DEF) - 1 && p.lives >= 4 && o.win >= P('bridgeWin', 0.5) - 0.15;
}

function sentinelOdds(g: Game, p: Player) {
  return cached(`sentinel${p.seat}`, () => sentinelOddsOf(g, p));
}

function sentinelOddsOf(g: Game, p: Player) {
  const cx = g.s.options.packs.includes('cataclysm');
  const psychic = cx && craft(g.s, p, { psychic: true }) > strength(g.s, p, { battle: true });
  return fightOdds(g.s, p.seat, { name: '哨兵', value: cx ? 8 : 9, psychic }, psychic);
}

/** 带着水（沙漠伤不到） */
const desertSafe = (p: Player) => hasObj(p, 'water_bottle') || p.followers.some((f) => f.id === 'camel') || hasObj(p, 'magic_tankard') || hasObj(p, 'holy_grail') || hasObj(p, 'brew_stein');

/** 和哨兵（力量 9；大灾变 8，可选力量或智力）打一场的期望：输了停在桥头、失去 1 条生命 */
function sentinelEV(g: Game, p: Player): number {
  const o = sentinelOdds(g, p);
  if (!o) return -0.5;
  return fightEV(p, o, 0.3);
}

// =====================================================================
// 内域
// =====================================================================

/** 矿坑（智力）/ 地穴（力量）：3 颗骰（矮人、侏儒在矿坑掷 2 颗）之和 ≤ 属性才能留下，地图 / 铲子 −2 */
function innerGatePass(g: Game, p: Player, mines: boolean): number {
  const n = mines && (p.char === 'dwarf' || p.followers.some((f) => kindOf(f.id) === 'gnome')) ? 2 : 3;
  const attr = (mines ? craft(g.s, p) : strength(g.s, p)) + ((mines ? hasObj(p, 'map') : hasObj(p, 'shovel')) ? 2 : 0) - (hasObj(p, 'cursed_talisman') ? 3 : 0);
  return sumAtMost(attr, n);
}

/** 走某条内域路线后面的关卡预计要失去多少条生命 */
function innerPathLoss(g: Game, p: Player, mines: boolean): number {
  const st = strength(g.s, p, { battle: true });
  if (mines) {
    // 吸血鬼：1 / 2 / 3 条（随从可以抵）；坑魔：1–6 只力量 4，每输一场失去 1 条
    const vamp = Math.max(0.5, 2 - p.followers.length * 0.5);
    const lose4 = diceOdds(st - 4, attackDice(p, false));
    const perPit = lose4.lose / Math.max(0.05, lose4.win);
    return vamp + 3.5 * perPit;
  }
  // 死神：赢之前平均输 1 次；狼人：力量 2 骰（平均 7）
  const wolf = diceOdds(st - 7, attackDice(p, false));
  return 1 + wolf.lose / Math.max(0.05, wolf.win);
}

function innerOptionValue(g: Game, p: Player, to: string): number {
  if (to === 'crown' || to === 'i4') return 2;
  if (!on('inner')) {
    if (to === 'i1') return craft(g.s, p) / 10;
    if (to === 'i7') return strength(g.s, p) / 10;
    return 1;
  }
  if (to === 'i1' || to === 'i7') {
    const mines = to === 'i1';
    const pass = innerGatePass(g, p, mines);
    const loss = innerPathLoss(g, p, mines);
    return 0.5 + pass * 1.5 - loss * 0.25;
  }
  return 1;
}

/** 在内域关卡格（死神、狼人、深坑）再挑战一次的价值；回头 = 一路走回危难平原 */
function stayValue(g: Game, p: Player, o: Option): number {
  if ((o.rate ?? 0) < 0) return -2;
  if (!on('inner')) return 1;
  if (hurry(g, p)) return 1;
  const kind = SPACE[p.space]?.kind;
  if (kind === 'death') {
    // 2 骰对 2 骰：赢 44%、输 44%（失去 1 条生命）
    const ev = 0.44 * 1 - 0.44 * lifeCost(p);
    return ev > -0.6 ? 1 : -1.5;
  }
  if (kind === 'werewolf') {
    const wv = (g.s.spaces[p.space] as { werewolf?: number }).werewolf ?? 7;
    const od = fightOdds(g.s, p.seat, { name: '狼人', value: wv, psychic: false, inner: true }, false);
    const ev = od ? fightEV(p, od, 1) : 0;
    return ev > -0.6 ? 1 : -1.5;
  }
  if (kind === 'pits') {
    const n = (g.s.spaces[p.space] as { pits?: number }).pits ?? 3;
    const od = fightOdds(g.s, p.seat, { name: '坑魔', value: 4, psychic: false, inner: true }, false);
    const perLoss = od ? od.lose / Math.max(0.05, od.win) : 1;
    return lifeCost(p, Math.min(p.lives, Math.ceil(n * perLoss))) < 2.5 || p.lives > n * perLoss + 1 ? 1 : -1.5;
  }
  return 1;
}

/**
 * 一步前瞻：停在 from 之后，下回合掷骰（1–6 等概率）能到的最好落点的平均价值。
 * 让 AI 看得出“停在这里，下一步够得着村庄 / 目标”，少在原地兜圈子。只看外域、中域
 */
function lookahead(g: Game, p: Player, from: string): number {
  const r = SPACE[from]?.region;
  if (r !== 'outer' && r !== 'middle') return 0;
  let blocked: Set<string>;
  let stops: Set<string>;
  let one: boolean;
  try {
    blocked = cached('barriers', () => barriers(g));
    stops = cached(`stops${p.seat}`, () => mustStop(g, p));
    one = cached(`one${p.seat}`, () => oneStep(g, p));
  } catch {
    return 0;
  }
  const portalOk = !p.quest && !p.moreQuests?.length;
  let sum = 0;
  let n = 0;
  for (let k = 1; k <= (one ? 1 : 6); k++) {
    let best = -Infinity;
    for (const d of destinations(from, k, portalOk, blocked, g.s.options.packs, undefined, false, stops)) {
      const v = d.portal ? (innerReady(g, p) ? 2 : -1) : d.space === p.space ? -0.2 : SPACE[d.space] ? spaceValue(g, p, d.space) + (d.via === 'out' ? sentinelEV(g, p) : 0) : 0;
      if (v > best) best = v;
    }
    if (best > -Infinity) {
      sum += best;
      n++;
    }
  }
  return n ? sum / n : 0;
}

function moveValue(g: Game, p: Player, o: Option): number {
  // 结局条件还没满足：先别去王冠
  const end = REG.ending[g.s.ending];
  if (end?.crownReady && !end.crownReady(g, p) && !(end.crownSoft && doomNear(g))) {
    if (o.v === 'portal' || o.v === 'crown' || o.v === 'i4') return -1;
    if (o.v === 'back' || (o.v === 'm0' && p.space === 'i0')) return 1;
  }
  // 结局要求留在外面（诅咒教团：拦邪教徒），别进内域
  if (endGoal(g, p) && (o.v === 'portal' || SPACE[o.v]?.region === 'inner' || o.v === 'crown')) return -1;
  if (o.v === 'portal') return innerReady(g, p) ? 6 : -1;
  // 引擎给“再次挑战”打了负分（冰霜尖塔生命不多）：宁可回头，别原地空等
  if (o.v === 'stay') return stayValue(g, p, o);
  // 花命运重掷移动骰：几乎不用（试过按前瞻期望决定，命运留给战斗更划算）
  if (o.v === 'reroll') return 0.02;
  if (o.v === 'back') return -1;
  if (o.v === 'm0' && p.space === 'i0') return hasTalisman(p) ? -1 : 0.5;
  if (SPACE[o.v]?.region === 'inner' || o.v === 'crown') return innerOptionValue(g, p, o.v);
  let v = SPACE[o.v] ? spaceValue(g, p, o.v) : 0;
  if (SPACE[o.v] && on('look')) v += P('look', 0.3) * lookahead(g, p, o.v);
  const rival = hurry(g, p);
  // 过桥要先打赢哨兵：生命不多时别去送死（除非有人占着王冠）
  if (o.hint?.includes('经哨兵桥过河')) {
    if (on('move')) v += rival ? 0.1 : sentinelEV(g, p);
    else v += rival ? 0.1 : p.lives <= 2 ? -3 : strength(g.s, p, { battle: true }) >= 8 ? 0.1 : -0.9;
  }
  // 目标是过桥：真正过到中域的落点比停在哨兵格更好
  if (p.space.startsWith('o') && o.v.startsWith('m') && goal(g, p) === 'o4') v += 5;
  // 目标在外域：经桥回到外域
  if (p.space.startsWith('m') && o.v.startsWith('o') && goal(g, p) === 'm3') v += 5;
  return v;
}

// =====================================================================
// 遭遇角色
// =====================================================================

/** 打赢角色的价值：拿他 1 件东西 / 1 金币，或让他失去 1 条生命（王冠上让对手失去生命最要紧） */
function pvpWinValue(g: Game, p: Player, q: Player): number {
  const loot = Math.max(q.gold > 0 ? 0.25 : 0, ...q.objects.map((c) => (kindOf(c.id) === 'talisman' && !hasTalisman(p) ? 1.2 : Math.max(0, itemValue(g, p, c)))));
  const harm = q.lives <= 1 ? 1.2 : 0.35;
  const crown = p.space === 'crown' || q.space === 'crown' ? 1.5 : 0;
  return Math.max(loot, harm) + crown + (p.quest?.id === 'q_life' ? 0.6 : 0) + (on('hunt') ? P('hunt', 0.3) * leaderScore(g, q) : 0);
}

/** 对手离获胜多近：带着护符、到了中域 / 内域、属性够闯内域（打击领先者的价值） */
function leaderScore(g: Game, q: Player): number {
  const r = SPACE[q.space]?.region;
  return (hasTalisman(q) ? 1 : 0) + (r === 'middle' ? 0.5 : r === 'inner' ? 1.5 : r === 'crown' ? 2 : 0) + Math.max(0, power(g, q) - 6) * 0.15;
}

function pvpOddsOf(g: Game, p: Player, q: Player, psychic: boolean, o?: Option): Dist3 | null {
  if (o?.odds) return o.odds;
  return fightOdds(g.s, p.seat, q, psychic);
}

function encounterValue(g: Game, p: Player, o: Option): number {
  if (o.v === 'space') return 0.3;
  const q = g.p(Number(o.v.slice(1)));
  if (on('pvp')) {
    const ob = pvpOddsOf(g, p, q, false, o);
    const op = fightOdds(g.s, p.seat, q, true);
    const best = [ob, op].filter((x): x is Dist3 => !!x).map((x) => fightEV(p, x, pvpWinValue(g, p, q)));
    const ev = best.length ? Math.max(...best) : -0.5;
    // 盗贼：偷东西不用打
    const thief = p.char === 'thief' && (q.gold || q.objects.length) ? 0.6 : 0;
    return Math.max(ev + 0.1, thief);
  }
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
  if (on('pvp') && (o.v === 'battle' || o.v === 'psychic')) {
    const od = pvpOddsOf(g, p, q, o.v === 'psychic', o);
    if (od) return crown + fightEV(p, od, pvpWinValue(g, p, q));
  }
  if (o.v === 'battle') return crown + (strength(g.s, p, { battle: true }) - strength(g.s, q, { battle: true })) / 4;
  if (o.v === 'psychic') return crown + (craft(g.s, p) - craft(g.s, q)) / 4;
  return crown ? -1 : o.rate ?? 0;
}

// 供测试：估值工具
export { lifeCost, deathCost, healValue, fightEV };
