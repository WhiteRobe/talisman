// 战斗胜率：按引擎的攻击点数、掷骰方式和战后结算逐项枚举，算出胜 / 平 / 负的概率分布。
// 纯函数：不改状态、不掷骰（不碰对局随机数），对局回放不受影响。引擎在询问时把结果挂到 Decision 上给界面看，
// 界面（落点风险预览、推荐选项）也直接在视图上调用。
// 枚举顺序与 combat.ts 的 fightCreature / characterBattle 一一对应；改那边的结算时这里要跟着改（test/odds.test.ts 会把两边对拍）。
import { CARD } from '../data';
import type { Game } from './game';
import type { CardInst, Dist3, GameState, OddsBrief, OddsInfo, Player } from './types';

export type { Dist3, OddsBrief, OddsInfo };
import { REG, type EnemyRule } from './registry';
import { attackBase, banned, hookBonus, rollPenalty, type Foe, type FightCtx } from './combat';
import { alive, craftValue, hasFol, hasObj, isChar, kindOf, magicUsable, regionOf, spaceAt, spendLight, weaponPicks } from './stats';

/** 一场战斗的胜率明细 */
export interface FightOdds extends Dist3 {
  /** 被当场杀死的概率（蛇怪掷出对子、冥界疫魔……），已经算在 lose 里 */
  death: number;
  approx: boolean;
  /** 没算进去、可能改变结果的东西（命运重掷、可选的物品 / 法术、对方的战前准备……） */
  notes: string[];
  /** 双方不含攻击骰的攻击点数（界面上的“你 7+骰 对 食人魔 5+骰”） */
  mine: number;
  theirs: number;
  /** 对方不掷攻击骰（暗杀、冰冻） */
  noFoeRoll?: boolean;
  psychic: boolean;
  vs: string;
}

/** 战斗前准备已经生效的部分（prepare 里的进度） */
export interface PrepState {
  extra?: number;
  assassinate?: boolean;
  freeze?: boolean;
  fixedRoll?: number;
  proxy?: number;
  tags?: string[];
}

export interface OddsOpts {
  ctx?: FightCtx;
  /** 我方战斗前准备的进度 */
  prep?: PrepState;
  /** 角色对角色：对方的准备（防守方询问时攻击方已经准备完） */
  theirPrep?: PrepState;
  /** 角色对角色：我是被攻击的一方 */
  defender?: boolean;
}

/**
 * 只读的“对局”外壳：钩子（fightBonus、敌人的动态数值……）只读 g.s / g.p / g.living / g.others。
 * ext 浅拷贝一份，个别钩子里的 `ext.x ??= []` 也碰不到真正的状态；别的方法一概没有，调到就抛错（调用方当作算不准）
 */
export function peekGame(s: GameState): Game {
  const st = { ...s, ext: { ...s.ext } } as GameState;
  const living = () => st.players.filter(alive);
  return {
    s: st,
    p: (i: number) => st.players[i],
    living,
    others: (p: Player) => living().filter((q) => q !== p),
    get cur() {
      return st.players[st.active];
    },
    log() {},
  } as unknown as Game;
}

// ---------------------------------------------------------------------
// 分布的小工具
// ---------------------------------------------------------------------

type W<T> = [T, number][];
const FACES = [1, 2, 3, 4, 5, 6];
const ONE_DIE: W<number> = FACES.map((f) => [f, 1 / 6]);
/** 2 颗取大 / 取小 */
const MAX2: W<number> = FACES.map((k) => [k, (2 * k - 1) / 36]);
const MIN2: W<number> = FACES.map((k) => [k, (13 - 2 * k) / 36]);
/** 2 颗相加，带“是否对子” */
const SUM2: W<{ sum: number; dbl: boolean }> = FACES.flatMap((a) => FACES.map((b): [{ sum: number; dbl: boolean }, number] => [{ sum: a + b, dbl: a === b }, 1 / 36]));

/** 一方攻击骰的一种结果 */
interface Side {
  /** 计入的那颗骰（多颗取大；2 颗相加的连枷记总和）；0 = 没掷骰 */
  top: number;
  /** 骰子颗数（淬毒匕首、被俘获的龙只认 1 颗骰） */
  n: number;
  /** 掷出对子自动落败（鲜血连枷、猎龙人致命一击） */
  auto: boolean;
  /** 连枷掷出对子：对方不能掷攻击骰 */
  stop: boolean;
}

function merge(list: W<Side>): W<Side> {
  const m = new Map<string, [Side, number]>();
  for (const [s, p] of list) {
    const k = `${s.top}|${s.n}|${s.auto ? 1 : 0}|${s.stop ? 1 : 0}`;
    const cur = m.get(k);
    if (cur) cur[1] += p;
    else m.set(k, [s, p]);
  }
  return [...m.values()];
}

/** 一方的攻击骰分布（攻击骰定下来、决定重掷之前） */
interface SideIn {
  g: Game;
  p: Player;
  psychic: boolean;
  rule?: EnemyRule;
  creature: boolean;
  /** 代打（召唤物、忠犬……）：不掷两颗、不能用连枷 */
  proxy: boolean;
  noRoll: boolean;
  fixed?: number;
  tags: string[];
  /** 雾龙：已经定下的点数（两颗里较小的） */
  pairTop?: number;
}

function sideRolls(o: SideIn): W<Side> {
  const { g, p, psychic, rule } = o;
  const gear = !rule?.noObjects && !rule?.noWeapons;
  let list: W<Side>;
  // 炎爆无效：攻击骰记 0，不能重掷
  const blast = !o.proxy && g.s.ext.blastFail === p.seat;
  let locked = false;
  if (o.pairTop !== undefined) list = [[{ top: o.pairTop, n: 1, auto: false, stop: false }, 1]];
  else if (blast) {
    list = [[{ top: 0, n: 1, auto: false, stop: false }, 1]];
    locked = true;
  } else if (o.fixed && !o.noRoll) list = [[{ top: o.fixed, n: 1, auto: false, stop: false }, 1]];
  else if (o.noRoll) list = [[{ top: 0, n: 1, auto: false, stop: false }, 1]];
  else if (rule?.hinder) list = MIN2.map(([k, w]) => [{ top: k, n: 1, auto: false, stop: false }, w]);
  else if (!psychic && !o.proxy && (isChar(p, 'warrior') || (hasObj(p, 'soul_drinker') && magicUsable(g.s) && gear))) list = MAX2.map(([k, w]) => [{ top: k, n: 2, auto: false, stop: false }, w]);
  else list = ONE_DIE.map(([k, w]) => [{ top: k, n: 1, auto: false, stop: false }, w]);
  // 淬毒匕首：攻击骰掷出 1 时再掷一颗加上（只在和生物战斗时）
  if (o.creature && !psychic && hasObj(p, 'poisoned_dagger') && gear) {
    list = list.flatMap(([s, w]): W<Side> => (s.n === 1 && s.top === 1 ? ONE_DIE.map(([d, w2]) => [{ ...s, top: 1 + d }, w * w2]) : [[s, w]]));
  }
  // 连枷：改掷 2 颗相加，对子时对方不能掷攻击骰
  if (!o.proxy && !o.noRoll && !locked && o.tags.includes('flail')) {
    list = list.flatMap(([s, w]): W<Side> => (s.top ? SUM2.map(([x, w2]) => [{ ...s, top: x.sum, n: 1, stop: x.dbl }, w * w2]) : [[s, w]]));
  }
  // 扩展改写攻击骰（按钩子登记顺序，第一个返回“自动落败”的就停下）：鲜血连枷、被俘获的龙、猎龙人致命一击
  if (!o.proxy && !o.noRoll && o.pairTop === undefined) {
    list = list.flatMap(([s, w]): W<Side> => {
      if (!s.top) return [[s, w]];
      let cur: W<Side> = [[s, w]];
      if (!psychic && hasObj(p, 'flail_of_blood') && !banned(rule, 'weapon')) cur = cur.flatMap(([x, w1]) => SUM2.map(([y, w2]): [Side, number] => [{ ...x, top: y.sum, n: 1, auto: y.dbl }, w1 * w2]));
      return cur.flatMap(([x, w1]): W<Side> => {
        if (x.auto) return [[x, w1]];
        let out: W<Side> = [[x, w1]];
        if (p.followers.some((f) => CARD[f.id]?.sub === 'dragon' && f.charmed) && x.n === 1 && !banned(rule, 'follower')) out = ONE_DIE.map(([d, w2]) => [{ ...x, top: Math.max(x.top, d) }, w1 * w2]);
        if (!psychic && g.s.ext.deadly === p.seat) out = out.flatMap(([y, w2]) => SUM2.map(([z, w3]): [Side, number] => [{ ...y, top: z.sum, n: 1, auto: z.dbl }, w2 * w3]));
        return out;
      });
    });
  }
  return merge(list);
}

/** 本回合的诅咒（算命师）：攻击骰 -1（最低 1） */
const cursedRolls = (g: Game, p: Player) => g.s.options.packs.includes('cataclysm') && g.s.ext[`cursedRolls${p.seat}`] === g.s.turn && g.s.active === p.seat;

/** 攻击骰定下之后、看过双方骰子再改（真理之剑、怒生魔杖）：返回改后的点数分布 */
function attackRolled(g: Game, p: Player, top: number, theirs: number | null, psychic: boolean, rule?: EnemyRule): W<number> {
  const mu = magicUsable(g.s) && !banned(rule, 'object');
  if (psychic && mu && hasObj(p, 'wrathborn_wand') && top < craftValue(p)) return ONE_DIE.map(([d, w]) => [top + d, w]);
  if (!psychic && mu && !banned(rule, 'weapon') && hasObj(p, 'sword_of_truth') && theirs !== null && top < theirs) return [[6, 1]];
  return [[top, 1]];
}

type Res = 'win' | 'tie' | 'lose' | 'death';

/** 落败时的补救：神盾（掷 4–6 改为平手） */
function rescue(g: Game, p: Player, rule?: EnemyRule): number {
  return !rule?.noObjects && p.objects.some((o) => o.id === 'aegis') && magicUsable(g.s) ? 0.5 : 0;
}

/** 血月的月相事件是否生效（不经过 lunar()，那里会往 ext 里写空数组） */
const lunarOn = (g: Game, id: string) => g.s.options.packs.includes('blood_moon') && ((g.s.ext.lunar as string[] | undefined) ?? []).includes(id);

/**
 * 扩展的“战斗结果改写”（fightResult 钩子，按内容包登记顺序：城市 → 高地 → 林地 → 血月 → 冥界）里不用玩家选择的那部分。
 * mine / theirs：双方攻击点数；myRoll / foeRoll：扣过减值的攻击骰（lastFight 里记的值）
 */
function resultHooks(g: Game, p: Player, r: Res, psychic: boolean, vs: Foe | Player, f: { mine: number; theirs: number; myRoll: number; foeRoll: number; bothDoom?: boolean }): W<Res> {
  if (r === 'death') return [['death', 1]];
  const rule = 'seat' in vs ? undefined : vs.rule;
  const foe = 'seat' in vs ? null : vs;
  let out: W<Res> = [[r, 1]];
  const step = (fn: (x: Res) => W<Res>) => {
    out = out.flatMap(([x, w]) => fn(x).map(([y, w2]): [Res, number] => [y, w * w2]));
  };
  // 城市：赏金猎人不接受平手；全身板甲掷 4–6 把落败改为平手
  step((x) => (x === 'tie' && isChar(p, 'bounty_hunter') ? [['win', 1]] : [[x, 1]]));
  const plate = p.objects.find((o) => kindOf(o.id) === 'full_plate');
  const plateOk = !!plate && !psychic && !banned(rule, 'armour') && (g.s.ext.blackDragon !== p.seat || CARD[plate.id]?.type === 'magic');
  step((x) => (x === 'lose' && plateOk ? [['tie', 0.5], ['lose', 0.5]] : [[x, 1]]));
  // 高地：幻身术替你挡下这次失败
  step((x) => (x === 'lose' && g.s.ext[`simulacrum${p.seat}`] === g.s.turn ? [['tie', 1]] : [[x, 1]]));
  // 林地：精灵弓（这场确实用上了它）差 2 点以内的落败改为平手
  const bowUsed = !psychic && hasObj(p, 'elven_bow') && weaponPicks(g.s, p, { battle: true, noObjects: rule?.noObjects, noWeapons: rule?.noWeapons }).some((w) => w.id === 'elven_bow');
  step((x) => (x === 'lose' && bowUsed && f.theirs - f.mine <= 2 ? [['tie', 1]] : [[x, 1]]));
  // 血月：末日之剑攻击骰掷出 1 自动落败（双方都掷出 1 算平手）；白昼神盾：输给生物改为平手
  if (g.s.options.packs.includes('blood_moon')) {
    const doom = !psychic && f.myRoll === 1 && hasObj(p, 'doomsword') && magicUsable(g.s);
    step((x) => (doom ? (f.bothDoom ? [[x === 'tie' ? x : 'tie', 1]] : [[x === 'lose' ? x : 'lose', 1]]) : [[x, 1]]));
    if (foe && lunarOn(g, 'aegis_of_daylight')) step((x) => (x === 'lose' ? [['tie', 1]] : [[x, 1]]));
  }
  // 冥界：攻击骰比冥界疫魔 / 冥界苦魂低就被当场杀死
  if (g.s.options.packs.includes('nether_realm') && foe?.cards?.some((c) => c.id === 'nether_blight' || c.id === 'nether_torment') && f.myRoll < f.foeRoll) step(() => [['death', 1]]);
  return out;
}

/** 没算进去、但可能改变结果的可选效果（要玩家当场决定的） */
function optionalNotes(g: Game, p: Player, psychic: boolean, rule: EnemyRule | undefined, creature: boolean): string[] {
  const out: string[] = [];
  const mu = magicUsable(g.s) && !rule?.noObjects;
  if (!rule?.noFate && spendLight(p) > 0) out.push('命运重掷');
  const has = (id: string, ok = true) => ok && (hasObj(p, id) || hasFol(p, id));
  if (creature && has('fang', !rule?.noFollowers)) out.push('【獠牙】重掷');
  if (p.objects.some((o) => o.id === 'magic_lamp' && (o.n ?? 0) > 0) && mu) out.push('【神灯】改点数');
  if (has('lucky_charm', !rule?.noObjects) || p.objects.some((o) => kindOf(o.id) === 'lucky_charm') && !rule?.noObjects) out.push('【幸运符】');
  if (creature && has('pharaohs_crown', mu)) out.push('【法老之冠】');
  if (has('rusty_boomstick', !psychic && !rule?.noObjects)) out.push('【锈火铳】');
  if (has('dragonfire_skull', mu)) out.push('【龙火颅骨】');
  if (creature && has('baleful_eye', !psychic && mu)) out.push('【邪眼】');
  if (creature && psychic && has('celestial_bauble', mu)) out.push('【天界宝珠】');
  if (has('guardian_angel', !rule?.noFollowers)) out.push('【守护天使】');
  if (has('dragonscale_shirt')) out.push('【龙鳞衫】');
  if (p.spells.some((c) => c.id === 'divine_intervention') && !rule?.noSpells) out.push('【神助】');
  if (p.spells.some((c) => c.id === 'retribution') && !rule?.noSpells) out.push('【报复术】');
  if (p.rewards?.some((r) => r === 'qr_moon_charm' || r === 'qr_gift_of_the_wild')) out.push('改攻击骰的任务奖励');
  if (creature && g.living().some((q) => q.objects.some((o) => o.id === 'mabs_charm'))) out.push('【玛布的护身符】');
  return out;
}

// ---------------------------------------------------------------------
// 角色对生物
// ---------------------------------------------------------------------

interface CreatureIn {
  g: Game;
  p: Player;
  foe: Foe;
  ctx: FightCtx;
  prep: PrepState;
}

/** 生物这一方的攻击骰（掷出、钩子固定点数、怒生再掷之后） */
function foeRolls(g: Game, foe: Foe): W<{ r: number; deadly: boolean }> {
  const rule = foe.rule;
  let list: W<{ r: number; deadly: boolean }>;
  if (rule?.extraDie || rule?.deadlyDoubles) list = FACES.flatMap((a) => FACES.map((b): [{ r: number; deadly: boolean }, number] => [{ r: Math.max(a, b), deadly: !!rule.deadlyDoubles && a === b }, 1 / 36]));
  else list = ONE_DIE.map(([d, w]) => [{ r: d, deadly: false }, w]);
  if (feralActive(g, foe)) list = [[{ r: 6, deadly: false }, 1]];
  if (rule?.bonusDie) list = list.flatMap(([x, w]): W<{ r: number; deadly: boolean }> => (rule.bonusDie!(x.r) ? ONE_DIE.map(([d, w2]) => [{ ...x, r: x.r + d }, w * w2]) : [[x, w]]));
  return list;
}

/** 野性饥渴（夜里施放，到施法者下回合开始）：生物的攻击骰算 6 */
function feralActive(g: Game, foe: Foe): boolean {
  if (!g.s.options.packs.includes('blood_moon') || foe.inner) return false;
  const fh = g.s.ext.feral as { seat: number; turn: number } | undefined;
  if (!fh) return false;
  const caster = g.s.players[fh.seat];
  return !((fh.seat === g.s.active && g.s.turn > fh.turn) || !caster || !alive(caster));
}

function creatureOdds(o: CreatureIn): FightOdds {
  const { g, p, foe, ctx, prep } = o;
  const rule = foe.rule;
  const psychic = foe.psychic;
  const notes: string[] = [];
  let approx = false;
  const proxy = prep.proxy !== undefined;
  const wctx = { ...ctx, magicWeaponsOnly: rule?.magicWeaponsOnly };
  const base = proxy ? prep.proxy! : attackBase(g, p, psychic, wctx, foe) + (prep.extra ?? 0) + hookBonus(g, p, psychic, foe);
  const pen = proxy ? 0 : rollPenalty(g, p);
  const value = rule?.value ? rule.value(g, p, psychic) : foe.value;
  const tmod = g.s.options.packs.includes('blood_moon') ? (g.s.ext.night ? 1 : -1) * Math.max(1, foe.cards?.length ?? 1) : 0;
  const noRoll = !!(rule?.noRoll || rule?.noRollIf?.(g, p));
  const noFoe = !!(prep.assassinate || prep.freeze);
  const runes = ctx.runes ? 2 : 0;
  const foeBase = (rolled: boolean) => value + (rolled ? runes : 0) + tmod;
  const cursed = !proxy && cursedRolls(g, p);
  const regen = rule?.regen ? rule.regen / 6 : 0;
  let winCheck = true;
  if (rule?.winCheck && foe.cards?.[0]) winCheck = rule.winCheck(g, p, foe.cards[0]);
  const autoLose = (top: number) => !!top && !!rule?.autoLoseIf?.(g, p, top);
  // 先驱者的使者们：看角色的攻击骰给自己加点，算不准
  if (foe.cards?.some((c) => REG.enemy[c.id]?.afterRoll)) {
    approx = true;
    notes.push(`${foe.name}会看你的攻击骰再加点`);
  }
  if (g.s.ext[`emissary${p.seat}`]) approx = true;
  // 蛛后的爬蛛：她可以让这一格的掷骰 ±1
  if ((g.s.ext.webs as Record<string, string> | undefined)?.[p.space] === 'crawler' && g.living().some((q) => isChar(q, 'spider_queen'))) {
    approx = true;
    notes.push('爬蛛可能让攻击骰 ±1');
  }

  /** 一次交手（攻击骰都掷出来之后）的结局：返回 [交手当场的结果, 战后结算后的结果, 概率] */
  const finish = (m: Side, foeRoll: number | null, deadly: boolean): [Res, Res, number][] => {
    const out: [Res, Res, number][] = [];
    let top = m.top;
    if (top && cursed) top = Math.max(1, top - 1);
    const tops: W<number> = top && !proxy ? attackRolled(g, p, top, foeRoll, psychic, rule) : [[top, 1]];
    for (const [t, w] of tops) {
      const myRoll = t === 0 ? 0 : Math.max(1, t - pen);
      const total = base + myRoll;
      const foeTotal = Math.max(1, foeBase(foeRoll !== null) + (foeRoll ?? 0));
      let r: Res = total > foeTotal ? 'win' : total < foeTotal ? 'lose' : 'tie';
      if (m.auto) r = 'lose';
      if (autoLose(t)) r = 'lose';
      if (deadly) r = 'death';
      const pre = r;
      let fin: W<Res> = [[r, 1]];
      if (!proxy && r === 'lose') {
        const s = rescue(g, p, rule);
        if (s) fin = [['tie', s], ['lose', 1 - s]];
      }
      if (!proxy) fin = fin.flatMap(([x, w2]) => resultHooks(g, p, x, psychic, foe, { mine: total, theirs: foeTotal, myRoll, foeRoll: foeRoll ?? 0 }).map(([y, w3]): [Res, number] => [y, w2 * w3]));
      // 战胜之后：活雕像打不碎、再生
      fin = fin.flatMap(([x, w2]): W<Res> => (x !== 'win' ? [[x, w2]] : !winCheck ? [['tie', w2]] : regen ? [['tie', w2 * regen], ['win', w2 * (1 - regen)]] : [[x, w2]]));
      for (const [x, w2] of fin) out.push([pre, x, w * w2]);
    }
    return out;
  };

  const all: [Res, Res, number][] = [];
  const pairRoll = !!rule?.pairRoll && !noRoll;
  const sideIn = { g, p, psychic, rule, creature: true, proxy, noRoll, fixed: prep.fixedRoll, tags: prep.tags ?? [] };
  if (pairRoll) {
    // 雾龙：战前掷 2 颗骰，角色用较小的、它用较大的
    for (const a of FACES) for (const b of FACES) {
      for (const [m, w] of sideRolls({ ...sideIn, pairTop: Math.min(a, b) })) {
        let foeR: number | null = noFoe || m.stop ? null : Math.max(a, b);
        const fixed = foeR !== null && feralActive(g, foe);
        if (fixed) foeR = 6;
        const bonus: W<number | null> = foeR !== null && rule?.bonusDie?.(foeR) ? ONE_DIE.map(([d, w2]) => [foeR! + d, w2]) : [[foeR, 1]];
        for (const [fr, w2] of bonus) for (const x of finish(m, fr, false)) all.push([x[0], x[1], x[2] * w * w2 / 36]);
      }
    }
  } else {
    const fr = foeRolls(g, foe);
    for (const [m, w] of sideRolls(sideIn)) {
      if (noFoe || m.stop) for (const x of finish(m, null, false)) all.push([x[0], x[1], x[2] * w]);
      else for (const [f, w2] of fr) for (const x of finish(m, f.r, f.deadly)) all.push([x[0], x[1], x[2] * w * w2]);
    }
  }
  let dist = tally(all.map(([, x, w]) => [x, w]));
  // 亚马逊：输了或打平可以重打一次（按每次都重打估算）
  if (!psychic && !proxy && isChar(p, 'amazon')) {
    const again = all.filter(([pre]) => pre === 'lose' || pre === 'tie').reduce((a, [, , w]) => a + w, 0);
    const keep = tally(all.filter(([pre]) => pre === 'win' || pre === 'death').map(([, x, w]) => [x, w]));
    dist = { win: keep.win + again * dist.win, tie: keep.tie + again * dist.tie, lose: keep.lose + again * dist.lose, death: keep.death + again * dist.death };
    approx = true;
    notes.push('按亚马逊输了、打平都重打一次计算');
  }
  if (!proxy) notes.push(...optionalNotes(g, p, psychic, rule, true).map((x) => `未计入：${x}`));
  return { win: dist.win, tie: dist.tie, lose: dist.lose + dist.death, death: dist.death, approx, notes, mine: base, theirs: foeBase(!noFoe), noFoeRoll: noFoe || undefined, psychic, vs: foe.name };
}

function tally(list: W<Res>): Dist3 & { death: number } {
  const d = { win: 0, tie: 0, lose: 0, death: 0 };
  for (const [x, w] of list) d[x] += w;
  return d;
}

// ---------------------------------------------------------------------
// 角色对角色
// ---------------------------------------------------------------------

function pvpOdds(g: Game, a: Player, b: Player, psychic: boolean, pa: PrepState, pb: PrepState, attackerAsks: boolean): FightOdds {
  const notes: string[] = [];
  const ctx: FightCtx = {};
  const avenger = hasFol(a, 'holy_avenger') && b.align === 'evil';
  const proxyA = pa.proxy !== undefined;
  const proxyB = pb.proxy !== undefined;
  const baseA = proxyA ? pa.proxy! : attackBase(g, a, psychic, ctx) + (pa.extra ?? 0) + (avenger ? 3 : 0) + hookBonus(g, a, psychic, b);
  const baseB = proxyB ? pb.proxy! : attackBase(g, b, psychic, ctx) + (pb.extra ?? 0) + hookBonus(g, b, psychic, a);
  const penA = proxyA ? 0 : rollPenalty(g, a);
  const penB = proxyB ? 0 : rollPenalty(g, b);
  // 角色对角色的攻击骰：代打者照样按角色掷（战士 2 颗），连枷和鲜血连枷只认本人
  const side = (p: Player, pr: PrepState, frozen: boolean): W<Side> => (frozen ? [[{ top: 0, n: 1, auto: false, stop: false }, 1]] : sideRolls({ g, p, psychic, creature: false, proxy: pr.proxy !== undefined, noRoll: false, fixed: pr.proxy === undefined ? pr.fixedRoll : undefined, tags: pr.tags ?? [] }).map(([s, w]) => [pr.proxy !== undefined ? { ...s, auto: false, stop: false } : s, w]));
  const sa = side(a, pa, !!pb.freeze);
  const sb = side(b, pb, false);
  const noB = !!(pa.assassinate || pa.freeze);
  const curA = !proxyA && cursedRolls(g, a);
  const curB = !proxyB && cursedRolls(g, b);
  const res: W<Res> = [];
  for (const [ma, wa] of sa) {
    const bRolls: W<Side | null> = noB || ma.stop ? [[null, 1]] : sb;
    for (const [mb, wb] of bRolls) {
      // 对方的连枷掷出对子：我方攻击骰作废（也就谈不上鲜血连枷的对子）
      const zeroA = !!mb?.stop && !pa.freeze;
      let ta = zeroA ? 0 : ma.top;
      let tb = mb ? mb.top : 0;
      const autoA = !zeroA && !proxyA && !!ma.top && ma.auto;
      const autoB = !!mb && !proxyB && !!mb.top && mb.auto;
      if (ta && curA) ta = Math.max(1, ta - 1);
      if (tb && curB) tb = Math.max(1, tb - 1);
      // 攻击方先、防守方后：真理之剑 / 怒生魔杖
      const aT: W<number> = ta && !proxyA ? attackRolled(g, a, ta, mb ? tb : null, psychic) : [[ta, 1]];
      for (const [xa, w1] of aT) {
        const bT: W<number> = mb && tb && !proxyB ? attackRolled(g, b, tb, xa ? xa : null, psychic) : [[tb, 1]];
        for (const [xb, w2] of bT) {
          const rollA = xa ? Math.max(1, xa - penA) : 0;
          const rollB = mb && xb ? Math.max(1, xb - penB) : 0;
          const ta2 = baseA + rollA;
          const tb2 = baseB + rollB;
          let r: Res = ta2 > tb2 ? 'win' : ta2 < tb2 ? 'lose' : 'tie';
          if (autoA !== autoB) r = autoA ? 'lose' : 'win';
          else if (autoA) r = 'tie';
          // 双方的结果改写钩子（从各自的角度），然后落败的一方用神盾补救
          const flip = (x: Res): Res => (x === 'win' ? 'lose' : x === 'lose' ? 'win' : x);
          const bothDoom = !psychic && rollA === 1 && rollB === 1 && hasObj(a, 'doomsword') && hasObj(b, 'doomsword');
          let fin: W<Res> = [[r, 1]];
          if (!proxyA) fin = fin.flatMap(([x, w]) => resultHooks(g, a, x, psychic, b, { mine: ta2, theirs: tb2, myRoll: rollA, foeRoll: rollB, bothDoom }).map(([y, w3]): [Res, number] => [y === 'death' ? 'lose' : y, w * w3]));
          if (!proxyB) fin = fin.flatMap(([x, w]) => resultHooks(g, b, flip(x), psychic, a, { mine: tb2, theirs: ta2, myRoll: rollB, foeRoll: rollA, bothDoom }).map(([y, w3]): [Res, number] => [flip(y === 'death' ? 'lose' : y), w * w3]));
          fin = fin.flatMap(([x, w]): W<Res> => {
            if (x === 'lose' && !proxyA) {
              const s = rescue(g, a);
              return s ? [['tie', w * s], ['lose', w * (1 - s)]] : [[x, w]];
            }
            if (x === 'win' && !proxyB) {
              const s = rescue(g, b);
              return s ? [['tie', w * s], ['win', w * (1 - s)]] : [[x, w]];
            }
            return [[x, w]];
          });
          for (const [x, w] of fin) res.push([x, wa * wb * w1 * w2 * w]);
        }
      }
    }
  }
  const d = tally(res);
  // 攻击方问的时候，防守方还没做战前准备（他的法术也看不到）；双方都还可以花命运重掷
  if (attackerAsks) notes.push(`${b.name} 战前可能还有加成`);
  notes.push('未计入：双方的命运重掷');
  return { win: d.win, tie: d.tie, lose: d.lose, death: 0, approx: true, notes, mine: baseA, theirs: baseB, noFoeRoll: noB || undefined, psychic, vs: b.name };
}

const flipOdds = (o: FightOdds, vs: string): FightOdds => ({ ...o, win: o.lose, lose: o.win, mine: o.theirs, theirs: o.mine, vs });

// ---------------------------------------------------------------------
// 对外接口
// ---------------------------------------------------------------------

/**
 * seat 和 foe 战斗的胜率。foe 是生物（Foe）、另一名角色（Player）或座位号。psychic 只对角色对角色有用（生物按 Foe.psychic）。
 * 算不了（钩子出错等）时返回 null；算得出但有不确定因素时 approx 为 true。
 */
export function fightOdds(state: GameState, seat: number, foe: Foe | Player | number, psychic: boolean, opts: OddsOpts = {}): FightOdds | null {
  return fightOddsIn(peekGame(state), seat, foe, psychic, opts);
}

/** 同 fightOdds，但直接用引擎里的 Game（结算途中调用；照样不改状态、不碰随机数） */
export function fightOddsIn(g0: Game, seat: number, foe: Foe | Player | number, psychic: boolean, opts: OddsOpts = {}): FightOdds | null {
  const g = 'setup' in g0 ? peekGame(g0.s) : g0;
  const p = g.s.players[seat];
  if (!p || !alive(p)) return null;
  try {
    const vs = typeof foe === 'number' ? g.s.players[foe] : foe;
    if (!vs) return null;
    if ('seat' in vs) {
      const q = g.s.players[vs.seat];
      if (opts.defender) return flipOdds(pvpOdds(g, q, p, psychic, opts.theirPrep ?? {}, opts.prep ?? {}, false), q.name);
      return pvpOdds(g, p, q, psychic, opts.prep ?? {}, opts.theirPrep ?? {}, true);
    }
    const inner = vs.inner || regionOf(p.space) === 'inner';
    return creatureOdds({ g, p, foe: { ...vs, inner }, ctx: opts.ctx ?? {}, prep: opts.prep ?? {} });
  } catch {
    return null;
  }
}

/** 重掷询问时的现状：攻击骰、对方的攻击点数都已经定了 */
export interface RerollSpot {
  /** 我方现在的攻击骰（战士 2 颗），重掷的是最小的那颗 */
  dice: number[];
  base: number;
  pen: number;
  /** 对方的攻击骰（没掷为 null）和不含骰的攻击点数 */
  foeRoll: number | null;
  foeBase: number;
  /** 已经确定的“自动落败”（鲜血连枷掷出对子）、致命一击 */
  auto?: boolean;
  deadly?: boolean;
}

/**
 * 与生物战斗、花命运重掷攻击骰：重掷后和不重掷的结果分布（之后的真理之剑、神盾、再生……照样算进去）。
 * 露娜、命运逆转、命运宝珠这些改法和后续的可选效果不算，approx 标出来。
 */
export function rerollOddsIn(g0: Game, seat: number, foe: Foe, spot: RerollSpot): { after: FightOdds; now: FightOdds } | null {
  const g = 'setup' in g0 ? peekGame(g0.s) : g0;
  const p = g.s.players[seat];
  try {
    const rule = foe.rule;
    const psychic = foe.psychic;
    const low = spot.dice.indexOf(Math.min(...spot.dice));
    const topOf = (d: number[]) => Math.max(...d);
    const notes: string[] = [];
    let approx = false;
    if (hasFol(p, 'luna') || p.spells.some((c) => c.id === 'twist_of_fate') || p.objects.some((o) => o.id === 'orb_of_destiny')) {
      approx = true;
      notes.push('露娜 / 命运逆转 / 命运宝珠可以挑点数，按普通重掷计算');
    }
    if (spot.dice.length === 1 && spot.dice[0] > 6) {
      approx = true;
      notes.push('两颗相加的攻击骰只重掷其中一部分，按整颗重掷估算');
    }
    const regen = rule?.regen ? rule.regen / 6 : 0;
    const winCheck = rule?.winCheck && foe.cards?.[0] ? rule.winCheck(g, p, foe.cards[0]) : true;
    const cursed = cursedRolls(g, p);
    const run = (tops: W<number>): FightOdds => {
      const out: W<Res> = [];
      for (const [t0, w0] of tops) {
        const t1 = t0 && cursed ? Math.max(1, t0 - 1) : t0;
        for (const [t, w] of t1 ? attackRolled(g, p, t1, spot.foeRoll, psychic, rule) : [[t1, 1]] as W<number>) {
          const myRoll = t ? Math.max(1, t - spot.pen) : 0;
          const total = spot.base + myRoll;
          const foeTotal = Math.max(1, spot.foeBase + (spot.foeRoll ?? 0));
          let r: Res = total > foeTotal ? 'win' : total < foeTotal ? 'lose' : 'tie';
          if (spot.auto) r = 'lose';
          if (t && rule?.autoLoseIf?.(g, p, t)) r = 'lose';
          if (spot.deadly) r = 'death';
          let fin: W<Res> = [[r, 1]];
          if (r === 'lose') {
            const s = rescue(g, p, rule);
            if (s) fin = [['tie', s], ['lose', 1 - s]];
          }
          fin = fin.flatMap(([x, w2]) => resultHooks(g, p, x, psychic, foe, { mine: total, theirs: foeTotal, myRoll, foeRoll: spot.foeRoll ?? 0 }).map(([y, w3]): [Res, number] => [y, w2 * w3]));
          fin = fin.flatMap(([x, w2]): W<Res> => (x !== 'win' ? [[x, w2]] : !winCheck ? [['tie', w2]] : regen ? [['tie', w2 * regen], ['win', w2 * (1 - regen)]] : [[x, w2]]));
          for (const [x, w2] of fin) out.push([x, w0 * w * w2]);
        }
      }
      const d = tally(out);
      return { win: d.win, tie: d.tie, lose: d.lose + d.death, death: d.death, approx, notes, mine: spot.base, theirs: spot.foeBase, psychic, vs: foe.name };
    };
    const after = run(FACES.map((f) => [topOf(spot.dice.map((x, i) => (i === low ? f : x))), 1 / 6]));
    const now = run([[topOf(spot.dice), 1]]);
    if (!psychic && isChar(p, 'amazon')) {
      after.approx = true;
      after.notes = [...after.notes, '亚马逊还可以重打一次（未计入）'];
    }
    return { after, now };
  } catch {
    return null;
  }
}

/** 角色对角色的重掷：对方的攻击点数已经定了（对方之后也许还会重掷，标“约”） */
export function rerollPvpOdds(mine: number[], base: number, pen: number, theirs: number): { after: Dist3; now: Dist3 } {
  const low = mine.indexOf(Math.min(...mine));
  const res = (top: number): Dist3 => {
    const t = base + (top ? Math.max(1, top - pen) : 0);
    return { win: t > theirs ? 1 : 0, tie: t === theirs ? 1 : 0, lose: t < theirs ? 1 : 0 };
  };
  const after = { win: 0, tie: 0, lose: 0 };
  for (const f of FACES) {
    const r = res(Math.max(...mine.map((x, i) => (i === low ? f : x))));
    after.win += r.win / 6;
    after.tie += r.tie / 6;
    after.lose += r.lose / 6;
  }
  return { after, now: res(Math.max(...mine)) };
}

/** 胜率的简要版（挂在选项上） */
export const brief = (o: Dist3 & { approx?: boolean }): OddsBrief => ({ win: o.win, tie: o.tie, lose: o.lose, ...(o.approx ? { approx: true } : {}) });

/** 挂到询问上的胜率 */
export function oddsInfo(o: FightOdds, kind: 'fight' | 'reroll' = 'fight', now?: Dist3): OddsInfo {
  return {
    kind, vs: o.vs, psychic: o.psychic, win: o.win, tie: o.tie, lose: o.lose,
    ...(o.death ? { death: o.death } : {}), ...(o.approx ? { approx: true } : {}), ...(o.notes.length ? { notes: o.notes } : {}),
    mine: o.mine, theirs: o.theirs, ...(now ? { now: { win: now.win, tie: now.tie, lose: now.lose } } : {}),
  };
}

// ---------------------------------------------------------------------
// 格上的敌人（落点风险预览）：按 resolveCards 的分组方式，只看翻开在格子上的牌
// ---------------------------------------------------------------------

export interface FoeGroup {
  foe: Foe;
  /** 可选力量或智力作战的敌人：两种都算了，odds 是较好的那种 */
  either?: boolean;
  /** 不会主动攻击（吟游诗人的动物、死灵法师的灵体……） */
  passive?: boolean;
  odds: FightOdds | null;
}

/** seat 停在 space 时要面对的敌人组（同遭遇编号合为一体）和各自的胜率 */
export function foesAt(state: GameState, seat: number, space: string): FoeGroup[] {
  const g = peekGame(state);
  const p = g.s.players[seat];
  const st = g.s.spaces[space];
  if (!p || !st) return [];
  // 按停在那一格算（地形、泥沼、区域都看落点）
  const at: Player = { ...p, space };
  const players = g.s.players.map((q) => (q.seat === seat ? at : q));
  const gg = peekGame({ ...g.s, players });
  const enc = (c: CardInst) => CARD[c.id]?.enc ?? 0;
  const vis = st.cards.filter((c) => c.hiddenBy === undefined && CARD[c.id]?.type === 'enemy');
  const groups: [CardInst[], boolean][] = [];
  for (const c of vis.filter((x) => enc(x) === 1)) groups.push([[c], CARD[c.id].sub === 'spirit' || CARD[c.id].sub === 'cultist']);
  for (const n of [2, 3]) {
    const group = vis.filter((x) => enc(x) === n);
    if (!group.length) continue;
    const mind = group.filter((x) => CARD[x.id].craft !== undefined && CARD[x.id].str === undefined && !CARD[x.id].either);
    const body = group.filter((x) => !mind.includes(x));
    if (n === 2) {
      if (body.length) groups.push([body, false]);
      if (mind.length) groups.push([mind, true]);
    } else groups.push([group, true]);
  }
  const spKind = spaceAt(gg.s, space).kind;
  const ctx: FightCtx = { glade: spKind === 'cursed_glade' || spKind === 'cx_cursed_glade', gladeFollowers: spKind === 'cx_cursed_glade', runes: spKind === 'runes' || spKind === 'cx_runes' };
  const out: FoeGroup[] = [];
  for (const [cards, psy0] of groups) {
    const passive = cards.every((c) => {
      const sub = CARD[c.id].sub;
      if (isChar(at, 'minstrel')) return sub === 'animal' || sub === 'dragon';
      if (isChar(at, 'necromancer')) return sub === 'spirit';
      if (isChar(at, 'ogre_chieftain')) return sub === 'monster';
      return false;
    });
    const mk = (psychic: boolean): Foe => {
      const rules = cards.map((c) => REG.enemy[c.id]).filter(Boolean);
      const rule = rules.length ? (Object.assign({}, ...rules) as EnemyRule) : undefined;
      const statOf = (c: CardInst) => {
        const d = CARD[c.id];
        if (d.either) return psychic ? d.craft! : d.str!;
        return (d.str ?? d.craft ?? 0) + (c.n ?? 0);
      };
      if (rule && cards.some((c) => REG.enemy[c.id]?.value)) rule.value = (g2, p2, ps) => cards.reduce((a, c) => a + (REG.enemy[c.id]?.value ? REG.enemy[c.id].value!(g2, p2, ps) : statOf(c)), 0);
      return { name: cards.map((c) => CARD[c.id].name).join(' + '), value: cards.reduce((a, c) => a + statOf(c), 0), psychic, cards, dragon: cards.some((c) => CARD[c.id].sub === 'dragon'), spirit: cards.some((c) => CARD[c.id].sub === 'spirit'), rule };
    };
    let force: 'str' | 'craft' | undefined;
    try {
      force = cards.length === 1 ? REG.enemy[cards[0].id]?.forceStat?.(gg, at) : undefined;
    } catch {
      force = undefined;
    }
    const either = cards.length === 1 && !!CARD[cards[0].id].either && !force;
    const psy = force ? force === 'craft' : psy0;
    const ctxF = { ...ctx, noEvade: false };
    if (either) {
      const a = fightOddsIn(gg, seat, mk(false), false, { ctx: ctxF });
      const b = fightOddsIn(gg, seat, mk(true), true, { ctx: ctxF });
      const best = !a ? b : !b ? a : b.win - b.lose > a.win - a.lose ? b : a;
      out.push({ foe: best?.psychic ? mk(true) : mk(false), either: true, passive, odds: best });
    } else {
      const foe = mk(psy);
      out.push({ foe, passive, odds: fightOddsIn(gg, seat, foe, psy, { ctx: ctxF }) });
    }
  }
  return out;
}
