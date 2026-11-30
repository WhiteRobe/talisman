// 战斗与灵能战斗：角色对生物、角色对角色。
import { CARD, SPACE } from '../data';
import { EndTurn, type Game, type Gen, canCastNow, castSpell, cardName } from './game';
import {
  alive, canEvadeIn, canOwn, charDef, craft, craftValue, hasFol, hasObj, isChar, kindOf, magicUsable, regionOf, strength, weaponBonus,
} from './stats';
import type { CardInst, FightInfo, Option, Player } from './types';
import { REG, type EnemyRule } from './registry';

export interface Foe {
  name: string;
  /** 生物的力量（战斗）或技巧（灵能战斗） */
  value: number;
  psychic: boolean;
  /** 来自冒险牌的敌人（可作战利品；吟游诗人 / 食尸鬼能力用） */
  cards?: CardInst[];
  dragon?: boolean;
  spirit?: boolean;
  /** 来自注册表的敌人特殊规则 */
  rule?: EnemyRule;
  /** 内域生物：不能回避，也不受法术影响 */
  inner?: boolean;
}

export interface FightCtx {
  /** 符文：生物攻击骰 +2 */
  runes?: boolean;
  /** 诅咒林地：物品加成不算、不能用魔法物品和法术 */
  glade?: boolean;
  /** 不能回避（内域等） */
  noEvade?: boolean;
  /** 只计魔法武器（石魔像） */
  magicWeaponsOnly?: boolean;
  /** 只能由角色本人战斗：不能用召唤物代打（黑暗领主） */
  noProxy?: boolean;
}

export type FightResult = 'win' | 'lose' | 'tie' | 'evade';

interface Prep {
  extra: number;
  assassinate: boolean;
  /** 本场用掉的复活随从 */
  used: CardInst[];
  /** 法术直接决定了结果（火球） */
  result?: FightResult;
  /** 召唤物代打：用它的数值 */
  proxy?: number;
  /** 忠犬代打（输了就死） */
  hound?: boolean;
  /** 本场已用过龙焰魔杖 */
  wand?: boolean;
}

/** 战斗前的准备：施放心灵冲击、喝力量药水、付钱给雇佣兵、派出复活 / 魅惑的随从、暗杀 */
function* prepare(g: Game, p: Player, psychic: boolean, ctx: FightCtx, vsName: string, canAssassinate: boolean, start: Option[] = [], foe?: { base: number; twoDice?: boolean; dragon?: boolean }, vs?: Foe | Player): Gen<Prep | 'evade' | 'auto'> {
  const s = g.s;
  const prep: Prep = { extra: 0, assassinate: false, used: [] };
  let charmedUsed = false;
  // 吟游诗人：自动派出最强的一只魅惑动物
  if (!psychic && isChar(p, 'minstrel')) {
    const best = p.followers.filter((f) => f.charmed).sort((a, b) => (CARD[b.id].str ?? 0) - (CARD[a.id].str ?? 0))[0];
    if (best) {
      prep.extra += CARD[best.id].str ?? 0;
      charmedUsed = true;
      g.log(`魅惑的${cardName(best.id)}与 ${p.name} 并肩作战（+${CARD[best.id].str}）`, { seat: p.seat });
    }
  }
  const options = [...start];
  for (;;) {
    let hint: string | undefined;
    if (foe) {
      const mine = attackBase(g, p, psychic, ctx, { name: '', value: 0, psychic, dragon: foe.dragon }) + prep.extra;
      const [w, t] = odds(mine, !psychic && isChar(p, 'warrior'), foe.base, prep.assassinate ? 0 : foe.twoDice ? 2 : 1);
      hint = `你 ${mine}+骰 对 ${vsName} ${foe.base}${prep.assassinate ? '' : '+骰'}：胜 ${Math.round(w * 100)}% · 平 ${Math.round(t * 100)}%`;
    }
    const opts: Option[] = [...options, { v: 'roll', label: '开打（掷攻击骰）', hint, rate: 0.5 }];
    const castOk = canCastNow(g, p) && !ctx.glade;
    if (!psychic) {
      if (castOk) for (const c of p.spells.filter((x) => x.id === 'psionic_blast')) {
        opts.push({ v: 'psionic:' + c.uid, label: `施放【心灵冲击】（力量 +${craftValue(p)}）`, rate: 0.2 });
        break;
      }
      if (hasObj(p, 'potion_of_strength') && magicUsable(s, ctx) && p.potion === 0) opts.push({ v: 'potion', label: '喝下力量药水（本回合力量 +2）', rate: 0.1 });
      if (hasFol(p, 'mercenary') && p.gold >= 1 && p.mercTurn !== s.turn) opts.push({ v: 'merc', label: '付 1 金币让雇佣兵参战（+3）', rate: 0.1 });
      if (!prep.used.length) for (const f of p.followers.filter((x) => x.raised)) opts.push({ v: 'raised:' + f.uid, label: `派出${cardName(f.id)}助战（+${CARD[f.id].str}，战后离去）`, rate: 0 });
    }
    // 忠犬代你作战；龙焰魔杖
    if (!psychic && hasFol(p, 'faithful_hound') && !ctx.noProxy && prep.proxy === undefined) opts.push({ v: 'hound', label: '让忠犬替你作战（力量 3）', rate: -0.1 });
    if (vs && hasObj(p, 'wand_of_dragonfire') && magicUsable(s, ctx) && !prep.wand) opts.push({ v: 'wand', label: `使用龙焰魔杖（1 骰 + 技巧 ${craft(s, p)}）`, rate: 0.4 });
    // 扩展包的战斗法术（火球、召唤、利刃术……）
    if (castOk && vs && prep.proxy === undefined) {
      const seen = new Set<string>();
      for (const c of p.spells) {
        const def = REG.spell[c.id];
        if (!def?.when.includes('battle') || seen.has(c.id) || (ctx.noProxy && def.proxy)) continue;
        if (def.usable && !def.usable(g, p, vs)) continue;
        seen.add(c.id);
        opts.push({ v: 'bspell:' + c.uid, label: `施放【${cardName(c.id)}】`, rate: def.rate ?? 0 });
      }
    }
    if (canAssassinate && isChar(p, 'assassin') && p.space !== 'crown') opts.push({ v: 'assassinate', label: prep.assassinate ? '取消暗杀' : '暗杀（对方不掷骰）', rate: prep.assassinate ? -1 : 0.6 });
    const v = yield* g.ask(p.seat, 'fight', `与${vsName}${psychic ? '进行灵能战斗' : '战斗'}`, opts);
    if (v === 'roll') break;
    if (v === 'evade' || v.startsWith('evade:')) {
      if (v === 'evade:invis' || v === 'evade:immob' || v === 'evade:cloak') {
        const id = v === 'evade:invis' ? 'invisibility' : v === 'evade:cloak' ? 'cloak_of_shadows' : 'immobility';
        const c = p.spells.find((x) => x.id === id)!;
        if (!(yield* castSpell(g, p, c))) {
          options.splice(options.findIndex((o) => o.v === v), 1);
          continue;
        }
      }
      return 'evade';
    }
    if (v === 'auto') return 'auto';
    if (v === 'pay') {
      p.gold--;
      g.log(`${p.name} 付了 1 金币`, { seat: p.seat });
      return 'evade';
    }
    if (v === 'hound') {
      prep.proxy = 3;
      prep.hound = true;
      g.log('忠犬冲了上去', { seat: p.seat });
      continue;
    }
    if (v === 'wand') {
      prep.wand = true;
      const d = g.d6();
      const total = d + craft(s, p);
      if (vs && 'seat' in vs) {
        const st = strength(s, vs, { battle: true });
        g.log(`龙焰：${d}+${craft(s, p)}=${total} 对 ${vs.name} 的力量 ${st}`, { kind: 'roll', dice: [d], seat: p.seat });
        if (total > st) yield* g.loseLife(vs, 1, '龙焰魔杖');
      } else if (vs) {
        g.log(`龙焰：${d}+${craft(s, p)}=${total} 对 ${vs.name} ${(vs as Foe).value}`, { kind: 'roll', dice: [d], seat: p.seat });
        if (total > (vs as Foe).value) {
          prep.result = 'win';
          break;
        }
      }
      continue;
    }
    if (v.startsWith('bspell:')) {
      const c = p.spells.find((x) => String(x.uid) === v.slice(7))!;
      if (!(yield* castSpell(g, p, c))) continue;
      const r = yield* REG.spell[c.id].battle!(g, p, c, vs!, ctx);
      if (r?.extra) prep.extra += r.extra;
      if (r?.proxy !== undefined) prep.proxy = r.proxy;
      if (r?.result) {
        prep.result = r.result;
        break;
      }
      continue;
    }
    if (v === 'assassinate') prep.assassinate = !prep.assassinate;
    else if (v.startsWith('psionic:')) {
      const c = p.spells.find((x) => String(x.uid) === v.slice(8))!;
      if (yield* castSpell(g, p, c)) prep.extra += craftValue(p);
    } else if (v === 'potion') {
      const c = p.objects.find((x) => x.id === 'potion_of_strength')!;
      p.objects = p.objects.filter((x) => x !== c);
      g.discard(c);
      p.potion = 2;
      g.log(`${p.name} 喝下力量药水`, { seat: p.seat });
    } else if (v === 'merc') {
      p.gold--;
      p.mercTurn = s.turn;
      g.log(`${p.name} 付给雇佣兵 1 金币`, { seat: p.seat });
    } else if (v.startsWith('raised:')) {
      const f = p.followers.find((x) => String(x.uid) === v.slice(7))!;
      prep.used.push(f);
      prep.extra += CARD[f.id].str ?? 0;
    }
    void charmedUsed;
  }
  return prep;
}

/** 胜率 / 平局率：我方 base + 1 骰（两骰取高），对方 base + n 骰取高（0 = 不掷） */
function odds(mine: number, twoMine: boolean, theirs: number, nTheirs: number): [number, number] {
  const dist = (two: boolean) => [1, 2, 3, 4, 5, 6].map((d) => (two ? (2 * d - 1) / 36 : 1 / 6));
  const a = dist(twoMine);
  const b = nTheirs === 0 ? null : dist(nTheirs === 2);
  let w = 0;
  let t = 0;
  for (let i = 0; i < 6; i++) {
    if (!b) {
      const x = mine + i + 1;
      if (x > theirs) w += a[i];
      else if (x === theirs) t += a[i];
      continue;
    }
    for (let j = 0; j < 6; j++) {
      const x = mine + i + 1;
      const y = theirs + j + 1;
      if (x > y) w += a[i] * b[j];
      else if (x === y) t += a[i] * b[j];
    }
  }
  return [w, t];
}

/** 本场战斗的固定加成（雇佣兵已付钱） */
const mercBonus = (g: Game, p: Player) => (hasFol(p, 'mercenary') && p.mercTurn === g.s.turn ? 3 : 0);

function attackBase(g: Game, p: Player, psychic: boolean, ctx: FightCtx, foe?: Foe) {
  return psychic
    ? craft(g.s, p, { glade: ctx.glade, psychic: true, vsSpirit: foe?.spirit, magicWeaponsOnly: ctx.magicWeaponsOnly })
    : strength(g.s, p, { battle: true, glade: ctx.glade, vsDragon: foe?.dragon, magicWeaponsOnly: ctx.magicWeaponsOnly }) + mercBonus(g, p);
}

function* attackRoll(g: Game, p: Player, psychic: boolean, rule?: EnemyRule, self = true): Gen<number[]> {
  if (rule?.noRoll) return [0];
  const dice = [g.d6()];
  if (rule?.hinder) {
    // 被网缠住：多掷一颗取低
    dice.push(g.d6());
    return [Math.min(...dice)];
  }
  if (!psychic && self && (isChar(p, 'warrior') || (hasObj(p, 'soul_drinker') && magicUsable(g.s)))) dice.push(g.d6());
  // 饮魂剑：掷出对子就吞掉一名随从并融化
  if (!psychic && self && dice.length === 2 && dice[0] === dice[1] && hasObj(p, 'soul_drinker') && !isChar(p, 'warrior')) {
    const sd = p.objects.find((o) => o.id === 'soul_drinker')!;
    p.objects = p.objects.filter((o) => o !== sd);
    g.discard(sd);
    if (p.followers.length) {
      const f = p.followers[g.rand(p.followers.length)];
      p.followers = p.followers.filter((x) => x !== f);
      g.discard(f);
      g.log(`饮魂剑吞噬了${cardName(f.id)}，然后融化了`, { kind: 'warn', seat: p.seat });
    } else g.log('饮魂剑融化了', { kind: 'warn', seat: p.seat });
  }
  return dice;
}

/** 花命运重掷一颗骰子（命运逆转：改为自选点数） */
export function* rerollDie(g: Game, p: Player): Gen<number> {
  const tw = p.spells.find((c) => c.id === 'twist_of_fate');
  if (tw && canCastNow(g, p) && (yield* g.yesNo(p.seat, '施放【命运逆转】，自选这颗骰子的点数？', '施放', '照常重掷', [0.5, 0])) && (yield* castSpell(g, p, tw))) {
    return Number(yield* g.ask(p.seat, 'choice', '选择点数', [6, 5, 4, 3, 2, 1].map((d) => ({ v: String(d), label: String(d), rate: d / 6 }))));
  }
  return g.d6();
}

/** 战败时的补救：神盾（4–6 改为平手）、神助法术 */
function* rescueLoss(g: Game, p: Player): Gen<boolean> {
  const aegis = p.objects.find((o) => o.id === 'aegis');
  if (aegis && magicUsable(g.s)) {
    const [d] = yield* g.roll(p, 1, '神盾', { rate: (x) => (x[0] >= 4 ? 1 : -1) });
    if (d >= 4) {
      g.log('神盾让这次失败变成了平手', { seat: p.seat });
      return true;
    }
  }
  const di = p.spells.find((c) => c.id === 'divine_intervention');
  if (di && canCastNow(g, p) && (yield* g.yesNo(p.seat, '战败了：施放【神助】改为平手？', '施放', '不用', [p.lives <= 2 ? 1 : 0.4, 0])) && (yield* castSpell(g, p, di))) {
    g.log('神助：这次失败变成了平手', { seat: p.seat });
    return true;
  }
  return false;
}

/** 攻击骰的减值（弄臣、缠魂：-1，最低 1） */
export function rollPenalty(p: Player) {
  return p.followers.filter((f) => f.id === 'jester' || f.id === 'haunt').length;
}

const best = (dice: number[]) => Math.max(...dice);

/** 角色对生物 */
export function* fightCreature(g: Game, p: Player, foe: Foe, ctx: FightCtx, extraStart: Option[] = []): Gen<FightResult> {
  const rule = foe.rule;
  const start: Option[] = [...extraStart];
  const inner = foe.inner || regionOf(p.space) === 'inner';
  if (!inner && !ctx.noEvade && !rule?.noEvade) {
    const how = canEvadeIn(p);
    if (how) start.push({ v: 'evade', label: `回避（${how}）`, rate: 0.3 });
    if (isChar(p, 'merchant') && p.gold > 0 && foe.cards?.every((c) => CARD[c.id].sub === 'dragon' || CARD[c.id].sub === 'monster')) start.push({ v: 'pay', label: '付 1 金币回避（商人）', rate: 0.35 });
    if (canCastNow(g, p) && !ctx.glade) {
      if (p.spells.some((c) => c.id === 'invisibility')) start.push({ v: 'evade:invis', label: '施放【隐身】回避', rate: 0 });
      if (p.spells.some((c) => c.id === 'cloak_of_shadows')) start.push({ v: 'evade:cloak', label: '施放【暗影斗篷】回避', rate: 0 });
      if (p.spells.some((c) => c.id === 'immobility')) start.push({ v: 'evade:immob', label: '施放【定身】定住它，然后回避', rate: 0 });
    }
  }
  const value = () => (rule?.value ? rule.value(g, p, foe.psychic) : foe.value);
  const prep = yield* prepare(g, p, foe.psychic, ctx, foe.name, true, start, { base: value() + (ctx.runes ? 2 : 0), dragon: foe.dragon, twoDice: rule?.extraDie }, foe);
  if (prep === 'evade') {
    g.log(`${p.name} 回避了${foe.name}`, { seat: p.seat });
    return 'evade';
  }
  if (prep === 'auto') return 'win';
  if (prep.result) {
    g.s.ext.lastFight = { me: 0, foe: 0 };
    return yield* settle(g, p, foe, ctx, prep.result);
  }
  // 召唤物代打：用它的数值，输了不掉血
  const wctx = { ...ctx, magicWeaponsOnly: rule?.magicWeaponsOnly };
  const base = prep.proxy ?? attackBase(g, p, foe.psychic, wctx, foe) + prep.extra;
  const pen = prep.proxy !== undefined ? 0 : rollPenalty(p);
  const noRoll = rule?.noRoll || rule?.noRollIf?.(g, p);
  let dice: number[] = [];
  let foeRoll: number[] = [];
  let foeBase = 0;
  let foeTotal = 0;
  let total = 0;
  let result: FightResult = 'tie';
  for (let attempt = 0; ; attempt++) {
    dice = yield* attackRoll(g, p, foe.psychic, noRoll ? { ...rule, noRoll: true } : rule, prep.proxy === undefined);
    foeRoll = prep.assassinate ? [] : rule?.extraDie ? [Math.max(g.d6(), g.d6())] : [g.d6()];
    foeBase = value() + (ctx.runes && foeRoll.length ? 2 : 0);
    foeTotal = foeBase + (foeRoll[0] ?? 0);
    const myRoll = () => (dice[0] === 0 ? 0 : Math.max(1, best(dice) - pen));
    total = base + myRoll();
    g.log(`${p.name} ${base}+${myRoll()}=${total}　对　${foe.name} ${foeBase}${foeRoll.length ? '+' + foeRoll[0] : '（被暗杀，不掷骰）'}=${foeTotal}`, { seat: p.seat, dice: dice[0] ? [...dice] : undefined });
    if (total <= foeTotal && p.fate > 0 && dice[0] !== 0) {
      const lowI = dice.indexOf(Math.min(...dice));
      const need = foeTotal - base + 1;
      const pWin = Math.max(0, 7 - need) / 6;
      const again = yield* g.yesNo(p.seat, `你 ${total} 对 ${foe.name} ${foeTotal}，花 1 点命运重掷攻击骰？`, '重掷', '接受', [pWin - 0.25 + (total === foeTotal ? 0 : 0.2), 0]);
      if (again) {
        p.fate--;
        dice[lowI] = yield* rerollDie(g, p);
        total = base + myRoll();
        g.log(`${p.name} 花 1 点命运重掷：${dice.join('、')}，攻击 ${total}`, { seat: p.seat, dice: [...dice] });
      }
    }
    result = total > foeTotal ? 'win' : total < foeTotal ? 'lose' : 'tie';
    // 亚马逊：战斗失败或平手时可以重打一次
    if (result !== 'win' && attempt === 0 && !foe.psychic && isChar(p, 'amazon') && prep.proxy === undefined
      && (yield* g.yesNo(p.seat, `${result === 'lose' ? '战败' : '平手'}：亚马逊可以无视结果重打一次（必须接受第二次结果）`, '重打', '接受', [0.6, 0]))) continue;
    break;
  }
  if (result === 'lose' && prep.proxy === undefined && (yield* rescueLoss(g, p))) result = 'tie';
  for (const f of prep.used) {
    p.followers = p.followers.filter((x) => x !== f);
    g.discard(f);
    g.log(`${cardName(f.id)}战斗后离去`, { seat: p.seat });
  }
  g.s.ext.lastFight = { me: total, foe: foeTotal };
  const info: FightInfo = {
    psychic: foe.psychic,
    a: { name: prep.proxy !== undefined ? '召唤物' : p.name, base, roll: dice[0] ? dice : [], total },
    b: { name: foe.name, base: foeBase, roll: foeRoll, total: foeTotal },
    result: result as FightInfo['result'],
  };
  g.log(result === 'win' ? `${p.name} 击败了${foe.name}` : result === 'lose' ? `${p.name} 被${foe.name}击败` : `${p.name} 与${foe.name}打成平手`, { kind: 'fight', seat: p.seat, fight: info });
  if (result === 'lose' && prep.proxy !== undefined) {
    if (prep.hound) {
      const h = p.followers.find((f) => f.id === 'faithful_hound');
      if (h) {
        p.followers = p.followers.filter((f) => f !== h);
        g.discard(h);
      }
      g.log('忠犬战死了，你的回合结束', { seat: p.seat });
    } else g.log('召唤物落败，你的回合结束', { seat: p.seat });
    return 'tie';
  }
  return yield* settle(g, p, foe, ctx, result);
}

/** 战斗结果的后续：失去生命、再生、符文剑 / 窃命刃、战胜奖励 */
function* settle(g: Game, p: Player, foe: Foe, ctx: FightCtx, result: FightResult): Gen<FightResult> {
  const rule = foe.rule;
  const card = foe.cards?.[0];
  if (result === 'lose' || result === 'tie') for (const c of foe.cards ?? []) if (REG.enemy[c.id]?.afterFight) yield* REG.enemy[c.id].afterFight!(g, p, c, result);
  if (result === 'lose') {
    if (card && rule?.replaceLoss && (yield* rule.replaceLoss(g, p, card))) return result;
    const lost = yield* g.loseLife(p, 1, foe.name, { armour: !foe.psychic, fight: true });
    if (lost && card && rule?.onDefeat && alive(p)) yield* rule.onDefeat(g, p, card);
    // 屠魔者在战败时离开；战马在战斗中失去生命时离开
    for (const f of p.followers.filter((x) => x.id === 'fiend_slayer' || (lost && x.id === 'warhorse'))) {
      p.followers = p.followers.filter((x) => x !== f);
      g.discard(f);
      g.log(`${cardName(f.id)}离开了你`, { seat: p.seat });
    }
    return result;
  }
  if (result === 'win' && foe.cards?.length) {
    const holders = g.others(p).filter((q) => q.spells.some((c) => c.id === 'resurrection') && canCastNow(g, q));
    if (holders.length) {
      const ans = yield* g.askAll(holders.map((q) => ({ seat: q.seat, tag: 'spell' as const, prompt: `${p.name} 杀死了${foe.name}，施放【复生】让它复活（算作平手）？`, options: [{ v: 'yes', label: '施放复生', rate: -0.1 }, { v: 'no', label: '不施放', rate: 0 }] })));
      const i = ans.indexOf('yes');
      if (i >= 0 && (yield* castSpell(g, holders[i], holders[i].spells.find((c) => c.id === 'resurrection')!))) {
        g.log(`${foe.name}复活了，算作平手`);
        return 'tie';
      }
    }
  }
  if (result === 'win' && rule?.winCheck && card && !rule.winCheck(g, p, card)) {
    g.log(`${foe.name}没有被真正摧毁，算作平手`);
    return 'tie';
  }
  if (result === 'win' && rule?.regen) {
    const d = g.d6();
    g.log(`${foe.name}再生检定：${d}`, { kind: 'roll', dice: [d] });
    if (d <= rule.regen) {
      g.log(`${foe.name}再生了，算作平手`);
      return 'tie';
    }
  }
  if (result === 'win' && !foe.psychic) yield* swashbuckle(g, p);
  if (result === 'win' && foe.cards?.length) {
    if (!foe.psychic && runeswordUsable(g, p, ctx)) g.gainLife(p, 1);
    if (!foe.psychic && hasObj(p, 'fate_stealer') && magicUsable(g.s, ctx)) g.gainFate(p, 1);
    for (const h of REG.hooks) if (h.afterVictory) yield* h.afterVictory(g, p, null);
  }
  return result;
}

/** 剑客：自己回合内赢得战斗，可以多进行一个回合（每轮一次） */
function* swashbuckle(g: Game, p: Player): Gen {
  if (!isChar(p, 'swashbuckler') || g.s.active !== p.seat || p.swashRound === g.s.round) return;
  p.swashRound = g.s.round;
  g.s.extraTurns++;
  g.log(`${p.name} 乘胜追击，将多进行一个回合`, { kind: 'warn', seat: p.seat });
}

function runeswordUsable(g: Game, p: Player, ctx: FightCtx) {
  return hasObj(p, 'runesword') && magicUsable(g.s, ctx) && weaponBonus(g.s, p, { battle: true, glade: ctx.glade }) > 0;
}

// =====================================================================
// 角色对角色
// =====================================================================

export const PSYCHIC_ATTACKERS = ['wizard', 'sorceress', 'ghoul', 'dark_cultist'];

/** 遭遇另一名角色：攻击或使用能力。之后回合结束。 */
export function* encounterCharacter(g: Game, a: Player, b: Player): Gen {
  const opts: Option[] = [];
  // 骑士不攻击善良角色（谕令王冠上除外）
  const mayAttack = !(isChar(a, 'knight') && b.align === 'good' && a.space !== 'crown');
  if (mayAttack) opts.push({ v: 'battle', label: `攻击 ${b.name}`, rate: 0.3 });
  if (mayAttack && a.toad === 0 && PSYCHIC_ATTACKERS.includes(a.char!)) opts.push({ v: 'psychic', label: `对 ${b.name} 发动灵能攻击`, rate: 0.3 });
  if (isChar(a, 'merchant') && a.objects.length && b.objects.length) opts.push({ v: 'trade', label: `和 ${b.name} 交换一件物品`, rate: 0.2 });
  if (isChar(a, 'thief') && (b.gold > 0 || b.objects.length)) opts.push({ v: 'steal', label: `偷 ${b.name} 1 金币或 1 件物品`, rate: 0.6 });
  if (isChar(a, 'sorceress') && (b.gold > 0 || b.objects.length)) opts.push({ v: 'beguile', label: `蛊惑 ${b.name}（成功则拿 1 金币或 1 件物品）`, rate: 0.3 });
  const takeable = (f: CardInst, ids: string[] | null, except: string[]) => !f.raised && !f.charmed && f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist' && (ids ? ids.includes(kindOf(f.id)) : !except.includes(kindOf(f.id)));
  if (isChar(a, 'sorceress') && b.followers.some((f) => takeable(f, null, ['maiden', 'unicorn', 'princess']))) opts.push({ v: 'takeFollower', label: `夺走 ${b.name} 的一名随从`, rate: 0.5 });
  if (isChar(a, 'minstrel') && b.followers.some((f) => takeable(f, ['maiden', 'princess'], []))) opts.push({ v: 'takeMaiden', label: `带走 ${b.name} 的少女或公主`, rate: 0.6 });
  if (!opts.length) {
    g.log(`${a.name} 不能攻击善良的 ${b.name}`, { seat: a.seat });
    throw new EndTurn();
  }
  const v = yield* g.ask(a.seat, 'pvp', `遭遇 ${b.name}`, opts);
  if (v === 'trade') {
    const mine = yield* g.ask(a.seat, 'target', '拿出你的哪件物品？', a.objects.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemRate(o.id) })));
    const theirs = yield* g.ask(a.seat, 'target', `换 ${b.name} 的哪件物品？`, b.objects.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: itemRate(o.id) })));
    const x = a.objects.find((o) => String(o.uid) === mine)!;
    const y = b.objects.find((o) => String(o.uid) === theirs)!;
    a.objects = a.objects.filter((o) => o !== x);
    b.objects = b.objects.filter((o) => o !== y);
    g.log(`${a.name} 用【${cardName(x.id)}】换走了 ${b.name} 的【${cardName(y.id)}】`, { seat: a.seat });
    a.objects.push(y);
    b.objects.push(x);
    for (const pl of [a, b]) for (const o of [...pl.objects]) if (!canOwn(pl, o.id)) g.ditch(pl, o);
    yield* g.fixSpells(a);
    yield* g.fixSpells(b);
    throw new EndTurn();
  }
  g.log(`${a.name} 遭遇 ${b.name}`, { seat: a.seat });

  // 被攻击或被使用能力的一方可以回避
  if (yield* defenderEvades(g, b, a)) throw new EndTurn('对方回避');

  if (v === 'steal' || v === 'beguile') {
    if (v === 'beguile') {
      const need = b.align === 'good' ? 6 : b.align === 'neutral' ? 5 : 4;
      const [d] = yield* g.roll(a, 1, '蛊惑', { rate: (x) => (x[0] >= need ? 1 : -1) });
      if (d < need) {
        g.log('蛊惑失败', { seat: a.seat });
        throw new EndTurn();
      }
    }
    yield* takeGoldOrObject(g, a, b);
    throw new EndTurn();
  }
  if (v === 'takeFollower' || v === 'takeMaiden') {
    const list = b.followers.filter((f) => (v === 'takeMaiden' ? takeable(f, ['maiden', 'princess'], []) : takeable(f, null, ['maiden', 'unicorn', 'princess'])));
    const pick = yield* g.ask(a.seat, 'target', '带走哪名随从？', list.map((f) => ({ v: String(f.uid), label: cardName(f.id) })));
    const f = list.find((x) => String(x.uid) === pick)!;
    b.followers = b.followers.filter((x) => x !== f);
    yield* g.give(a, f);
    yield* g.fixObjects(b);
    throw new EndTurn();
  }
  yield* characterBattle(g, a, b, v === 'psychic');
  throw new EndTurn();
}

function* defenderEvades(g: Game, b: Player, a: Player): Gen<boolean> {
  const opts: Option[] = [];
  const how = regionOf(b.space) !== 'crown' ? canEvadeIn(b) : null;
  if (how) opts.push({ v: 'evade', label: `回避（${how}）`, rate: 0.4 });
  if (canCastNow(g, b) && b.spells.some((c) => c.id === 'invisibility')) opts.push({ v: 'invis', label: '施放【隐身】回避', rate: 0.2 });
  if (canCastNow(g, b) && b.spells.some((c) => c.id === 'cloak_of_shadows')) opts.push({ v: 'cloak', label: '施放【暗影斗篷】回避', rate: 0.2 });
  if (!opts.length) return false;
  opts.push({ v: 'no', label: '不回避', rate: 0 });
  const v = yield* g.ask(b.seat, 'yesno', `${a.name} 要对你出手，是否回避？`, opts);
  if (v === 'no') return false;
  if (v === 'invis' && !(yield* castSpell(g, b, b.spells.find((c) => c.id === 'invisibility')!))) return false;
  if (v === 'cloak' && !(yield* castSpell(g, b, b.spells.find((c) => c.id === 'cloak_of_shadows')!))) return false;
  g.log(`${b.name} 回避了 ${a.name}`, { seat: b.seat });
  return true;
}

function* takeGoldOrObject(g: Game, a: Player, b: Player): Gen {
  const opts: Option[] = [];
  if (b.gold > 0) opts.push({ v: 'gold', label: '1 金币', rate: 0.3 });
  for (const o of b.objects) opts.push({ v: String(o.uid), label: cardName(o.id), rate: kindOf(o.id) === 'talisman' ? 1 : 0.4 });
  if (!opts.length) return;
  const v = yield* g.ask(a.seat, 'reward', `从 ${b.name} 那里拿走什么？`, opts);
  if (v === 'gold') {
    b.gold--;
    a.gold++;
    g.log(`${a.name} 从 ${b.name} 那里拿走 1 金币`, { seat: a.seat });
    return;
  }
  const o = b.objects.find((x) => String(x.uid) === v)!;
  b.objects = b.objects.filter((x) => x !== o);
  g.log(`${a.name} 从 ${b.name} 那里拿走【${cardName(o.id)}】`, { seat: a.seat, card: o.id });
  yield* g.give(a, o);
  yield* g.fixSpells(b);

}

/** 两名角色交战。攻击方可选灵能战斗（巫师、女术士、食尸鬼）。 */
export function* characterBattle(g: Game, a: Player, b: Player, psychic: boolean): Gen {
  const ctx: FightCtx = {};
  const pa = yield* prepare(g, a, psychic, ctx, b.name, true, [], { base: attackBase(g, b, psychic, ctx), twoDice: !psychic && isChar(b, 'warrior') }, b);
  if (pa === 'evade' || pa === 'auto' || pa.result) return;
  const pb = yield* prepare(g, b, psychic, ctx, a.name, false, [], { base: attackBase(g, a, psychic, ctx), twoDice: !psychic && isChar(a, 'warrior') }, a);
  if (pb === 'evade' || pb === 'auto' || pb.result) return;
  const baseA = pa.proxy ?? attackBase(g, a, psychic, ctx) + pa.extra;
  const baseB = pb.proxy ?? attackBase(g, b, psychic, ctx) + pb.extra;
  const da = yield* attackRoll(g, a, psychic);
  const db = pa.assassinate ? [] : yield* attackRoll(g, b, psychic);
  const penA = pa.proxy !== undefined ? 0 : rollPenalty(a);
  const penB = pb.proxy !== undefined ? 0 : rollPenalty(b);
  const tot = () => [baseA + Math.max(1, best(da) - penA), baseB + (db.length ? Math.max(1, best(db) - penB) : 0)];
  let [ta, tb] = tot();
  g.log(`${a.name} ${baseA}+${best(da)}=${ta}　对　${b.name} ${baseB}${db.length ? '+' + best(db) : '（被暗杀）'}=${tb}`, { seat: a.seat });
  // 先攻击方、后防守方决定是否重掷
  for (const [who, dice, base] of [[a, da, baseA], [b, db, baseB]] as const) {
    [ta, tb] = tot();
    const mine = who === a ? ta : tb;
    const theirs = who === a ? tb : ta;
    if (!dice.length || who.fate <= 0 || mine > theirs) continue;
    const need = theirs - base + 1;
    const again = yield* g.yesNo(who.seat, `你 ${mine} 对 ${theirs}，花 1 点命运重掷攻击骰？`, '重掷', '接受', [Math.max(0, 7 - need) / 6 - 0.2, 0]);
    if (again) {
      who.fate--;
      const i = dice.indexOf(Math.min(...dice));
      (dice as number[])[i] = yield* rerollDie(g, who);
      g.log(`${who.name} 花 1 点命运重掷：${dice.join('、')}`, { seat: who.seat });
    }
  }
  [ta, tb] = tot();
  for (const [pl, pr] of [[a, pa], [b, pb]] as const) for (const f of pr.used) {
    pl.followers = pl.followers.filter((x) => x !== f);
    g.discard(f);
  }
  const info: FightInfo = {
    psychic,
    a: { name: a.name, base: baseA, roll: da, total: ta },
    b: { name: b.name, base: baseB, roll: db, total: tb },
    result: ta > tb ? 'win' : ta < tb ? 'lose' : 'tie',
  };
  if (ta === tb) {
    g.log(`${a.name} 与 ${b.name} 打成平手`, { kind: 'fight', seat: a.seat, fight: info });
    return;
  }
  const [win, lose] = ta > tb ? [a, b] : [b, a];
  if ((lose === a ? pa : pb).proxy === undefined && (yield* rescueLoss(g, lose))) {
    g.log(`${a.name} 与 ${b.name} 打成平手`, { kind: 'fight', seat: a.seat, fight: { ...info, result: 'tie' } });
    return;
  }
  g.log(`${win.name} 战胜了 ${lose.name}`, { kind: 'fight', seat: win.seat, fight: info });
  if (!psychic) yield* swashbuckle(g, win);
  // 召唤物落败：对方不能领奖
  if ((lose === a ? pa : pb).proxy !== undefined) return;
  yield* claimReward(g, win, lose, psychic, win === a && pa.assassinate);
}

function* claimReward(g: Game, win: Player, lose: Player, psychic: boolean, assassinated: boolean): Gen {
  // 金像：败者必须交出金像，代替普通奖励
  const statue = lose.objects.find((o) => o.id === 'golden_statue');
  if (statue) {
    lose.objects = lose.objects.filter((o) => o !== statue);
    g.log(`${win.name} 拿走了 ${lose.name} 的金像`, { seat: win.seat });
    yield* g.give(win, statue);
    return;
  }
  const opts: Option[] = [{ v: 'life', label: `让 ${lose.name} 失去 1 条生命`, rate: lose.lives <= 1 ? 1 : 0.4 }];
  const jester = win.followers.find((f) => f.id === 'jester');
  if (jester) opts.push({ v: 'jester', label: `把弄臣塞给 ${lose.name}`, rate: 0.6 });
  if (!assassinated) {
    if (lose.gold > 0) opts.push({ v: 'gold', label: '拿走 1 金币', rate: 0.2 });
    for (const o of lose.objects) opts.push({ v: String(o.uid), label: `拿走【${cardName(o.id)}】`, rate: kindOf(o.id) === 'talisman' ? 0.9 : 0.35 });
  }
  const v = yield* g.ask(win.seat, 'reward', '选择胜利奖励', opts);
  if (v === 'jester') {
    win.followers = win.followers.filter((f) => f !== jester);
    lose.followers.push(jester!);
    g.log(`${win.name} 把弄臣塞给了 ${lose.name}`, { seat: win.seat });
    return;
  }
  if (v === 'life') {
    const before = g.s.spaces[lose.space].cards.length;
    const lost = yield* g.loseLife(lose, 1, `败给 ${win.name}`, { armour: !psychic, fight: true });
    if (lost > 0) {
      if (psychic && isChar(win, 'ghoul')) g.gainLife(win, 1);
      else if (!psychic && hasObj(win, 'runesword') && magicUsable(g.s)) g.gainLife(win, 1);
      if (win.quest) win.quest.lifeTaken = true;
      for (const h of REG.hooks) if (h.afterVictory) yield* h.afterVictory(g, win, lose);
    }
    // 对方阵亡：胜者可以拿走他留下的任何东西
    if (!alive(lose)) {
      const st = g.s.spaces[lose.space];
      const dropped = st.cards.slice(before);
      for (;;) {
        const left = dropped.filter((c) => st.cards.includes(c) && !win.ditched.includes(c.uid) && canOwn(win, c.id) && !(CARD[c.id].type === 'follower' && hasFol(win, 'cursed_by_a_hag')));
        const o: Option[] = left.map((c) => ({ v: String(c.uid), label: `拿走【${cardName(c.id)}】`, rate: 0.4 }));
        if (st.gold > 0) o.push({ v: 'gold', label: `拿走 ${st.gold} 金币`, rate: 0.5 });
        if (!o.length) break;
        o.push({ v: 'done', label: '完成', rate: 0 });
        const pick = yield* g.ask(win.seat, 'take', `${lose.name} 阵亡了，拿走他的东西`, o);
        if (pick === 'done') break;
        if (pick === 'gold') {
          g.gainGold(win, st.gold);
          st.gold = 0;
          continue;
        }
        const c = left.find((x) => String(x.uid) === pick)!;
        st.cards = st.cards.filter((x) => x !== c);
        yield* g.give(win, c);
      }
    }
    return;
  }
  if (v === 'gold') {
    lose.gold--;
    win.gold++;
    g.log(`${win.name} 拿走 ${lose.name} 1 金币`, { seat: win.seat });
    return;
  }
  const o = lose.objects.find((x) => String(x.uid) === v)!;
  lose.objects = lose.objects.filter((x) => x !== o);
  g.log(`${win.name} 拿走 ${lose.name} 的【${cardName(o.id)}】`, { seat: win.seat, card: o.id });
  yield* g.give(win, o);
  yield* g.fixSpells(lose);

}

export const enemyValue = (c: CardInst) => CARD[c.id].str ?? CARD[c.id].craft ?? 0;
const itemRate = (id: string) => (kindOf(id) === 'talisman' ? 1 : CARD[id]?.type === 'magic' ? 0.6 : 0.3);
export const spaceKind = (id: string) => SPACE[id].kind;
export { charDef };
