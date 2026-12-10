// 遭遇：格子上的角色、抽牌、按遭遇编号结算卡牌、格子本身的效果。
import { CARD, OUTER, MIDDLE, SPACE } from '../data';
import { EndTurn, GameOver, Moved, type Game, type Gen, canCastNow, lifeStakes, cardWorth, pickWorth, castSpell, cardName, charName as charNameOf, spaceName } from './game';
import {
  spaceAt, alive, canOwn, capacity, isCursed, objectLoad, craft, fateValue, hasFol, hasObj, isChar, kindOf, lifeValue, magicUsable, mayNotRoll, regionOf, spellLimit, strength,
  takeWord,
} from './stats';
import type { CardInst, Option, Player, Quest } from './types';
import { encounterCharacter, enemyValue, fightCreature, type FightCtx } from './combat';
import { brief, fightOddsIn } from './odds';
import { druidShift, encountered, hermitVisit, pileMarks, resolveEvent, resolvePlace, resolveStranger, relocate } from './effects';
import { REG, type EnemyRule } from './registry';
import { pickSpace, sellObjects } from './turn';
import { noteAdd } from './tally';

/** 每次遭遇的上下文 */
export interface EncCtx extends FightCtx {
  /** 有没被击杀、也没被回避的敌人（吟游诗人不打的动物等）：不能拿物品 */
  blocked: boolean;
  /** 哲学家本次遭遇已经换过牌 */
  philosophized?: boolean;
}

/** 遭遇阶段：被移到别的格子就在新格继续遭遇 */
export function* encounterPhase(g: Game, p: Player): Gen {
  for (let guard = 0; guard < 30; guard++) {
    try {
      yield* encounterAt(g, p);
      yield* questCheck(g, p);
      return;
    } catch (e) {
      if (e instanceof Moved) {
        if (!e.encounter) return;
        continue;
      }
      throw e;
    }
  }
}

const CHAR_SPACES_INNER = new Set(['i0', 'i4', 'crown']);

function* encounterAt(g: Game, p: Player): Gen {
  for (const h of REG.hooks) if (h.landOverride && (yield* h.landOverride(g, p))) return;
  const sp = spaceAt(g.s, p.space);
  const st = g.s.spaces[p.space];
  // 妖咒：落在这一格就失去 1 条生命
  const hex = st.cards.find((c) => c.id === 'hex');
  if (hex && !(hasObj(p, 'amulet') && magicUsable(g.s, {}, p))) yield* g.loseLife(p, 1, '妖咒');
  if (sp.id === 'crown') {
    g.s.crownReached = true;
    if (g.s.options.raceToCrown) throw new GameOver(p.seat, '第一个抵达谕令王冠');
    const end = REG.ending[g.s.ending];
    if (end && !g.s.endingRevealed) {
      g.s.endingRevealed = true;
      g.log(`结局揭晓：【${end.name}】——${end.text}`, { kind: 'warn' });
    }
    if (end?.crownArrive) yield* end.crownArrive(g, p);
  }
  // 间谍尾随：本回合不能遭遇被尾随的角色
  const others = g.others(p).filter((q) => q.space === p.space && g.s.ext[`shadow${p.seat}`] !== q.seat);
  // 盗贼公会：王冠上的角色不互相遭遇
  const charsAllowed = (sp.region !== 'inner' || CHAR_SPACES_INNER.has(sp.id)) && !(sp.id === 'crown' && REG.ending[g.s.ending]?.crownShared);
  // 圣复仇者：必须攻击邪恶角色；复仇之魂：必须攻击遇到的角色
  const forced = charsAllowed ? others.filter((q) => (hasFol(p, 'holy_avenger') && q.align === 'evil') || hasFol(p, 'spirit_of_vengeance') || !!g.s.ext.wendigo
    // 血月：狼化者在夜里必须攻击同格的角色
    || (!!g.s.ext[`lycan${p.seat}`] && !!g.s.ext.night && sp.region !== 'inner')) : [];
  if (forced.length) {
    const v = forced.length === 1 ? String(forced[0].seat) : yield* g.ask(p.seat, 'encounter', '你必须攻击这一格的 1 名角色：攻击谁？', forced.map((q) => ({ v: String(q.seat), label: `攻击 ${q.name}`, rate: 0 })), { spaces: [p.space] });
    yield* pvp(g, p, g.p(Number(v)), true);
    return;
  }
  if (others.length && charsAllowed) {
    // 和他战斗的胜率（只给界面看）
    const opts: Option[] = others.map((q) => {
      const o = fightOddsIn(g, p.seat, q, false);
      return { v: 'c' + q.seat, label: `遭遇 ${q.name}`, rate: 0, ...(o ? { odds: brief(o) } : {}) };
    });
    if (sp.id !== 'crown') opts.unshift({ v: 'space', label: `遭遇${sp.name}`, rate: 0.3 });
    const v = opts.length === 1 ? opts[0].v : yield* g.ask(p.seat, 'encounter', '这一格还有其他角色：遭遇谁？', opts, { spaces: [p.space] });
    if (v !== 'space') {
      yield* pvp(g, p, g.p(Number(v.slice(1))));
      return;
    }
  }
  if (sp.region === 'inner' || sp.id === 'crown') {
    yield* innerSpace(g, p, sp.kind);
    return;
  }
  yield* encounterSpace(g, p);
}

/** 遭遇角色，结束后触发扩展钩子（疣疣） */
function* pvp(g: Game, a: Player, b: Player, forced = false): Gen {
  try {
    yield* encounterCharacter(g, a, b, forced);
  } catch (e) {
    if (e instanceof EndTurn && alive(a)) for (const h of REG.hooks) if (h.afterPvp) yield* h.afterPvp(g, a, b, e.why);
    throw e;
  }
}

/** 掷 1 骰；无赖拜访酒馆、神秘人、女魔法师时改为掷 2 骰任选其一 */
function* rogueRoll(g: Game, p: Player, why: string, rate: (d: number) => number): Gen<number> {
  if (!isChar(p, 'rogue')) return (yield* g.roll(p, 1, why, { rate: (x) => rate(x[0]) }))[0];
  const dice = yield* g.roll(p, 2, `${why}（无赖：两颗骰任选）`, { rate: (x) => Math.max(rate(x[0]), rate(x[1])) });
  if (dice[0] === dice[1]) return dice[0];
  return Number(yield* g.ask(p.seat, 'choice', `${why}：用哪个点数？`, dice.map((d) => ({ v: String(d), label: String(d), rate: rate(d) }))));
}

export function* encounterSpace(g: Game, p: Player): Gen {
  // 扩展：格子文字被替换（旧世界的碎片）、改按抽牌格遭遇（游牧民）
  for (const h of REG.hooks) if (h.spaceOverride && (yield* h.spaceOverride(g, p))) return;
  const sp = spaceAt(g.s, p.space);
  // 诅咒林地：不能用物品、魔法物品、法术；大灾变的诅咒林地连随从也不能用（X12）
  const ctx: EncCtx = { blocked: false, glade: sp.kind === 'cursed_glade' || sp.kind === 'cx_cursed_glade', gladeFollowers: sp.kind === 'cx_cursed_glade', runes: sp.kind === 'runes' || sp.kind === 'cx_runes' };
  if (ctx.glade) yield* g.fixSpells(p, true);
  if (sp.kind === 'woods' && isChar(p, 'druid') && p.spells.length < spellLimit(g.s, p)) {
    if (yield* g.yesNo(p.seat, '德鲁伊在树林里：要不要把法术补满？', '补满', '不用', [1, 0], { resp: { src: 'char:druid' } })) yield* g.fillSpells(p);
  }
  if (sp.kind === 'desert') {
    const safe = hasObj(p, 'water_bottle') || hasFol(p, 'camel') || (hasObj(p, 'magic_tankard') && magicUsable(g.s, ctx, p)) || (hasObj(p, 'holy_grail') && magicUsable(g.s, ctx, p)) || (hasObj(p, 'brew_stein') && magicUsable(g.s, ctx, p))
      // 扩展：圣水
      || REG.hooks.some((h) => h.desertSafe?.(g, p));
    if (safe) g.log(`${p.name} 带着水，沙漠伤不到他`, { seat: p.seat });
    else yield* g.loseLife(p, 1, '沙漠');
  }
  for (const h of REG.hooks) if (h.spaceVisit) yield* h.spaceVisit(g, p, sp.kind);
  if (sp.draw) yield* drawCards(g, p, sp.draw);
  yield* resolveCards(g, p, ctx);
  if (!sp.draw) {
    if (REG.space[sp.kind]) yield* meetAt(g, p, sp.kind, REG.space[sp.kind](g, p, sp.kind));
    else yield* spaceEffect(g, p, sp.kind);
  }
  if (ctx.glade) yield* g.fixSpells(p);
}

/** 抽牌格：补足到 n 张 */
export function* drawCards(g: Game, p: Player, n: number): Gen {
  const st = g.s.spaces[p.space];
  const orb = p.objects.some((o) => o.id === 'orb_of_prophecy') && magicUsable(g.s, {}, p);
  let extra = REG.hooks.reduce((a, h) => a + (h.extraDraw?.(g, p) ?? 0), 0);
  let base = n - st.cards.length;
  for (const h of REG.hooks) {
    const b = h.drawBase?.(g, p, n);
    if (b !== undefined && b !== null) base = b;
  }
  // 高地人在丘陵、克拉文：原文是“可以”多抽 1 张，问一下
  for (const h of REG.hooks) if (h.mayDrawMore) extra += yield* h.mayDrawMore(g, p, base + extra);
  // 预言宝珠：只在本来就要抽牌时多抽 1 张（格上已有牌、不用抽时不触发）
  if (orb && base + extra > 0) extra++;
  const k = base + extra;
  if (k <= 0) return;
  const drawn: CardInst[] = [];
  // 扩展：先从别处拿牌（盗墓贼抽冒险弃牌堆顶），计入要抽的张数
  for (const h of REG.hooks) if (h.beforeDraw && drawn.length < k) for (const c of yield* h.beforeDraw(g, p, k - drawn.length)) {
    drawn.push(c);
    st.cards.push(c);
    g.log(`${p.name} 抽到【${cardName(c.id)}】`, { kind: 'card', seat: p.seat, card: c.id, space: p.space });
  }
  const deck = g.deckFor(p);
  // 扩展：即将抽牌（回收）
  for (const h of REG.hooks) if (h.preDraw) yield* h.preDraw(g, p, deck);
  for (let i = drawn.length; i < k; i++) {
    const c = g.drawAdventure(deck);
    if (!c) break;
    drawn.push(c);
    st.cards.push(c);
    g.log(`${p.name} 抽到【${cardName(c.id)}】`, { kind: 'card', seat: p.seat, card: c.id, space: p.space });
  }
  // 女先知 / 知识宝珠：弃掉一张不想遭遇的，再抽一张
  // 预言宝珠：多抽的那张要弃掉一张
  if (orb && drawn.length > 1) {
    const v = yield* g.ask(p.seat, 'drop', '【预言宝珠】：弃掉 1 张你不想遭遇的牌', drawn.map((c) => ({ v: String(c.uid), label: `弃掉【${cardName(c.id)}】`, rate: cardThreat(g, p, c) })));
    const c = drawn.find((x) => String(x.uid) === v)!;
    drawn.splice(drawn.indexOf(c), 1);
    st.cards = st.cards.filter((x) => x !== c);
    g.discard(c, p);
  }
  // 改易法术：同样的效果，要施法
  const alteration = g.castable(p, 'alteration');
  // 诅咒林地：不能用魔法物品（知识宝珠）
  const kind = spaceAt(g.s, p.space).kind;
  const glade = kind === 'cursed_glade' || kind === 'cx_cursed_glade';
  const orbOk = hasObj(p, 'orb_of_knowledge') && magicUsable(g.s, { glade }, p);
  const canAlter = !!alteration && canCastNow(g, p) && !glade;
  if (drawn.length && (isChar(p, 'prophetess') || orbOk || canAlter)) {
    const v = yield* g.ask(p.seat, 'choice', `可以弃掉 1 张不想遭遇的牌，再抽 1 张（新抽的必须遭遇）${!isChar(p, 'prophetess') && !orbOk ? '：施放【改易】' : ''}`, [
      { v: 'keep', label: '都保留', rate: 0 },
      ...drawn.map((c) => ({ v: String(c.uid), label: `弃掉【${cardName(c.id)}】`, rate: cardThreat(g, p, c) })),
    ], { resp: { def: 'keep', src: isChar(p, 'prophetess') ? 'char:prophetess' : orbOk ? 'orb_of_knowledge' : 'alteration' } });
    const viaSpell = v !== 'keep' && !isChar(p, 'prophetess') && !orbOk;
    if (v !== 'keep' && (!viaSpell || (yield* castSpell(g, p, alteration!)))) {
      const c = drawn.find((x) => String(x.uid) === v)!;
      drawn.splice(drawn.indexOf(c), 1);
      st.cards = st.cards.filter((x) => x !== c);
      g.discard(c, p);
      const r = g.drawAdventure(deck);
      if (r) {
        drawn.push(r);
        st.cards.push(r);
        g.log(`${p.name} 弃掉【${cardName(c.id)}】，改抽到【${cardName(r.id)}】`, { kind: 'card', seat: p.seat, card: r.id, space: p.space });
      }
    }
  }
  // 会把自己放到别处的牌（幽灵、隐士）最先处理
  for (const c of drawn) {
    // 之前的牌（火元素）可能已经把它弃掉了
    if (!st.cards.includes(c)) continue;
    st.cards = st.cards.filter((x) => x !== c);
    if (yield* relocate(g, p, c)) continue;
    st.cards.push(c);
  }
  for (const h of REG.hooks) if (h.afterDraw) yield* h.afterDraw(g, p, drawn);
}

/** AI 用：这张牌有多想弃掉（越大越想弃） */
export function cardThreat(g: Game, p: Player, c: CardInst): number {
  const d = CARD[c.id];
  if (d.type === 'enemy') {
    const mine = d.sub === 'spirit' ? craft(g.s, p) : strength(g.s, p, { battle: true });
    return (enemyValue(c) - mine) / 4;
  }
  if (['evil_darkness', 'storm', 'siren', 'pestilence', 'raiders', 'magical_vortex'].includes(c.id)) return 0.4;
  if (d.type === 'object' || d.type === 'magic' || d.type === 'follower') return -0.5;
  return -0.1;
}

/** 按遭遇编号结算格上的牌：事件 → 敌人（2、3）→ 怪客 → 拿取物品 → 地点 */
export function* resolveCards(g: Game, p: Player, ctx: EncCtx): Gen {
  const st = g.s.spaces[p.space];
  // 放了斥候隐秘小径标记的牌不遭遇
  const vis = () => st.cards.filter((c) => c.hiddenBy === undefined);
  if (isChar(p, 'philosopher') && !ctx.philosophized && regionOf(p.space) !== 'inner') {
    ctx.philosophized = true;
    const face = st.cards.filter((c) => CARD[c.id]?.deck === 'adventure' || CARD[c.id]?.deck === 'dungeon' || CARD[c.id]?.deck === 'city');
    if (face.length) {
      const v = yield* g.ask(p.seat, 'choice', '哲学家：可以弃掉这一格 1 张不想遭遇的牌，再抽 1 张顶替（新抽的必须遭遇）', [
        { v: 'keep', label: '不换', rate: 0 },
        ...face.map((c) => ({ v: String(c.uid), label: `弃掉【${cardName(c.id)}】`, rate: cardThreat(g, p, c) })),
      ], { resp: { def: 'keep', src: 'char:philosopher' } });
      const c = face.find((x) => String(x.uid) === v);
      if (c) {
        st.cards = st.cards.filter((x) => x !== c);
        g.discard(c, p);
        const r = yield* g.drawCard(p);
        if (r) {
          g.log(`${p.name} 换掉【${cardName(c.id)}】，抽到【${cardName(r.id)}】`, { kind: 'card', seat: p.seat, card: r.id });
          if (!(yield* relocate(g, p, r))) st.cards.push(r);
        }
      }
    }
  }
  // 扩展：飞贼按任意顺序遭遇；拾荒者先拿物品（物品视为遭遇编号 1）
  for (const h of REG.hooks) if (h.beforeResolve && (yield* h.beforeResolve(g, p, ctx))) {
    g.s.focus = undefined;
    return;
  }
  const enc = (c: CardInst) => CARD[c.id]?.enc ?? 0;
  const type = (c: CardInst) => CARD[c.id]?.type;
  // 1. 事件，以及必须带走的随从（老妖婆、骚灵）
  for (const c of vis().filter((x) => enc(x) === 1)) {
    if (!st.cards.includes(c) || !alive(p)) continue;
    g.s.focus = c.id;
    const rest = st.cards.some((x) => x !== c);
    if (type(c) === 'enemy') yield* fightGroup(g, p, [c], CARD[c.id].sub === 'spirit' || CARD[c.id].sub === 'cultist', ctx);
    else yield* resolveEvent(g, p, c, rest);
  }
  // 2. 敌人：同一编号的合为一体
  for (const n of [2, 3]) {
    const group = vis().filter((x) => type(x) === 'enemy' && enc(x) === n);
    if (!group.length) continue;
    // 只有智力值的敌人（黑暗精灵等）用灵能战斗，单独结算
    const mind = group.filter((x) => CARD[x.id].craft !== undefined && CARD[x.id].str === undefined && !CARD[x.id].either);
    const body = group.filter((x) => !mind.includes(x));
    if (n === 2) {
      if (body.length) yield* fightGroup(g, p, body, false, ctx);
      if (mind.length) yield* fightGroup(g, p, mind.filter((x) => st.cards.includes(x)), true, ctx);
    } else yield* fightGroup(g, p, group, true, ctx);
  }
  // 蔓延的死亡（先驱者预兆）：怪客和随从改当敌人－亡灵
  for (const c of vis().filter((x) => type(x) === 'stranger' || type(x) === 'follower' || type(x) === 'denizen')) {
    const v = REG.hooks.reduce<number | null>((a, h) => a ?? h.asEnemy?.(g, c) ?? null, null);
    if (v === null || !st.cards.includes(c) || !alive(p)) continue;
    const r = yield* fightCreature(g, p, { name: `${cardName(c.id)}（${type(c) === 'denizen' ? '邪教徒' : '亡灵'}）`, value: v, psychic: false, cards: [c] }, ctx);
    if (r === 'evade') {
      ctx.blocked = true;
      continue;
    }
    if (r !== 'win') throw new EndTurn('战败');
    st.cards = st.cards.filter((x) => x !== c);
    g.discard(c, p);
  }
  // 王室敕令：把一个怪客或地点连同敕令一起弃掉
  const decree = p.objects.find((o) => o.id === 'royal_decree');
  const banishable = vis().filter((x) => type(x) === 'stranger' || type(x) === 'place');
  if (decree && banishable.length) {
    const v = yield* g.ask(p.seat, 'choice', '【王室敕令】：要不要放逐 1 个怪客或地点？', [{ v: 'no', label: '不用', rate: 0 }, ...banishable.map((c) => ({ v: String(c.uid), label: `放逐【${cardName(c.id)}】`, rate: -0.2 }))], { resp: { def: 'no', src: 'royal_decree' } });
    const c = banishable.find((x) => String(x.uid) === v);
    if (c) {
      st.cards = st.cards.filter((x) => x !== c);
      g.discard(c, p);
      p.objects = p.objects.filter((o) => o !== decree);
      g.discard(decree, p);
      g.log(`【${cardName(c.id)}】被【王室敕令】放逐了`, { seat: p.seat });
    }
  }
  // 3. 怪客
  for (const c of vis().filter((x) => type(x) === 'stranger')) {
    if (!st.cards.includes(c)) continue;
    g.s.focus = c.id;
    yield* resolveStranger(g, p, c);
  }
  // 4. 拿取物品、随从、金币
  if (!ctx.blocked) yield* pickup(g, p);
  // 5. 地点（遭遇编号 1 的地点已经在第 1 步结算过）
  for (const c of vis().filter((x) => type(x) === 'place' && enc(x) !== 1)) {
    if (!st.cards.includes(c)) continue;
    // 扩展：可以忽略地点牌（游牧民）
    let skip = false;
    for (const h of REG.hooks) if (!skip && h.beforePlace) skip = yield* h.beforePlace(g, p, c);
    if (skip) continue;
    g.s.focus = c.id;
    yield* resolvePlace(g, p, c);
  }
  g.s.focus = undefined;
}

export function* fightGroup(g: Game, p: Player, group: CardInst[], psychic: boolean, ctx: EncCtx): Gen {
  const st = g.s.spaces[p.space];
  let fighters = [...group];
  // 不会主动攻击的生物：吟游诗人的动物和龙、死灵法师的灵体、食人魔酋长的怪物
  const passive = (c: CardInst) => {
    const sub = CARD[c.id].sub;
    if (isChar(p, 'minstrel')) return sub === 'animal' || sub === 'dragon';
    if (isChar(p, 'necromancer')) return sub === 'spirit';
    if (isChar(p, 'ogre_chieftain')) return sub === 'monster';
    return false;
  };
  for (const c of group.filter(passive)) {
    const sub = CARD[c.id].sub;
    const opts: Option[] = [{ v: 'attack', label: `攻击${cardName(c.id)}`, rate: 0 }, { v: 'leave', label: '不理它', rate: 0.1 }];
    if (isChar(p, 'minstrel') && sub === 'animal') opts.splice(1, 0, { v: 'charm', label: `魅惑${cardName(c.id)}（掷骰大于 ${enemyValue(c)}）`, rate: (6 - enemyValue(c)) / 6 });
    if (isChar(p, 'necromancer') && craft(g.s, p) > enemyValue(c)) opts.splice(1, 0, { v: 'enthral', label: `奴役${cardName(c.id)}（一次灵能战斗中 +${enemyValue(c)}）`, rate: 0.6 });
    const v = yield* g.ask(p.seat, 'choice', `${cardName(c.id)}不会攻击${charNameOf(p)}`, opts, { card: c.id });
    if (v === 'attack') continue;
    fighters = fighters.filter((x) => x !== c);
    if (v === 'enthral') {
      st.cards = st.cards.filter((x) => x !== c);
      c.bound = 'craft';
      p.followers.push(c);
      g.log(`${p.name} 奴役了${cardName(c.id)}`, { seat: p.seat, card: c.id });
      continue;
    }
    if (v === 'charm') {
      const [d] = yield* g.roll(p, 1, '魅惑', { rate: (x) => (x[0] > enemyValue(c) ? 1 : -1) });
      if (d > enemyValue(c)) {
        st.cards = st.cards.filter((x) => x !== c);
        c.charmed = true;
        p.followers.push(c);
        g.log(`${p.name} 魅惑了${cardName(c.id)}，它成了随从`, { seat: p.seat, card: c.id });
        continue;
      }
      g.log(`${p.name} 魅惑失败`, { seat: p.seat });
    }
    ctx.blocked = true;
  }
  // 强盗：付 1 金币就不攻击
  for (const c of fighters.filter((x) => x.id === 'bandit')) {
    if (p.gold < 1) continue;
    if (yield* g.yesNo(p.seat, '强盗：要不要付他 1 金币？付了他就不攻击你', '付 1 金币', '跟他打', [0.1, 0], { card: c.id })) {
      p.gold--;
      g.log(`${p.name} 给了强盗 1 金币`, { seat: p.seat });
      fighters = fighters.filter((x) => x !== c);
    }
  }
  // 牧师 / 十字架：直接消灭灵体
  if (psychic && (isChar(p, 'priest') || isChar(p, 'cleric') || (hasObj(p, 'cross') && magicUsable(g.s, ctx, p)))) {
    const ok = yield* g.yesNo(p.seat, `要不要直接消灭${fighters.map((c) => cardName(c.id)).join('、')}？（不用灵能战斗，但不能留作战利品）`, '消灭', '照常战斗', [0.8, 0], { resp: { src: isChar(p, 'priest') ? 'char:priest' : isChar(p, 'cleric') ? 'char:cleric' : 'cross' } });
    if (ok) {
      for (const c of fighters) {
        st.cards = st.cards.filter((x) => x !== c);
        g.discard(c, p);
        g.log(`${p.name} 消灭了${cardName(c.id)}`, { seat: p.seat, card: c.id });
        if (isChar(p, 'priest')) yield* g.gainSpell(p, 1);
        if (isChar(p, 'cleric')) g.replenishFate(p, 1);
        for (const q of [p.quest, ...(p.moreQuests ?? [])]) if (q) {
          q.kills = (q.kills ?? 0) + 1;
          (q.killed ??= []).push('spirit');
        }
      }
      return;
    }
  }
  // 半人马：替你赶走一个即将遭遇的敌人（一次）
  if (g.s.ext[`centaur${p.seat}`] && fighters.length) {
    const v = yield* g.ask(p.seat, 'choice', '半人马：要不要赶走 1 个敌人？', [{ v: 'no', label: '留着下次', rate: 0 }, ...fighters.map((c) => ({ v: String(c.uid), label: `赶走${cardName(c.id)}`, rate: (enemyValue(c) - (psychic ? craft(g.s, p) : strength(g.s, p, { battle: true }))) / 4 }))], { resp: { def: 'no', src: 'centaur' } });
    const c = fighters.find((x) => String(x.uid) === v);
    if (c) {
      fighters = fighters.filter((x) => x !== c);
      st.cards = st.cards.filter((x) => x !== c);
      g.discard(c, p);
      delete g.s.ext[`centaur${p.seat}`];
      g.log(`半人马赶走了${cardName(c.id)}，然后离去`, { seat: p.seat });
    }
  }
  // 放逐卷轴：把一个敌人连同卷轴一起弃掉
  const scroll = p.objects.find((o) => o.id === 'scroll_of_exile');
  if (scroll && magicUsable(g.s, {}, p) && fighters.length) {
    const v = yield* g.ask(p.seat, 'choice', '【放逐卷轴】：要不要放逐 1 个敌人？', [
      { v: 'no', label: '不用', rate: 0 },
      ...fighters.map((c) => ({ v: String(c.uid), label: `放逐${cardName(c.id)}`, rate: (enemyValue(c) - (psychic ? craft(g.s, p) : strength(g.s, p, { battle: true }))) / 4 })),
    ], { resp: { def: 'no', src: 'scroll_of_exile' } });
    const c = fighters.find((x) => String(x.uid) === v);
    if (c) {
      fighters = fighters.filter((x) => x !== c);
      st.cards = st.cards.filter((x) => x !== c);
      g.discard(c, p);
      p.objects = p.objects.filter((o) => o !== scroll);
      g.discard(scroll, p);
      g.log(`${cardName(c.id)}被放逐了`, { seat: p.seat });
    }
  }
  // 扩展：与这组敌人交战之前（圣水：弃掉即将灵能战斗的敌人）
  for (const h of REG.hooks) if (h.beforeEngage && fighters.length && alive(p)) {
    const gone = yield* h.beforeEngage(g, p, fighters, psychic);
    if (gone?.length) fighters = fighters.filter((x) => !gone.includes(x));
  }
  // 扩展钩子：元素使自动杀死元素、工匠收编构装体、臭臭挪走敌人
  for (const c of [...fighters]) for (const h of REG.hooks) {
    if (fighters.includes(c) && h.beforeFight && (yield* h.beforeFight(g, p, c)) === 'skip') fighters = fighters.filter((x) => x !== c);
  }
  // 扩展包敌人：战斗前的特殊处理（逃跑、陷阱、回避检定……）
  for (const c of [...fighters]) {
    const rule = REG.enemy[c.id];
    if (rule?.before && (yield* rule.before(g, p, c, { name: cardName(c.id), value: enemyValue(c), psychic })) === 'skip') fighters = fighters.filter((x) => x !== c);
  }
  if (!fighters.length) return;
  g.s.focus = fighters[0].id;
  // 东方龙之类：强制用较弱的属性
  const force = fighters.length === 1 ? REG.enemy[fighters[0].id]?.forceStat?.(g, p) : undefined;
  if (force) psychic = force === 'craft';
  // 可选力量或智力作战的敌人
  if (fighters.length === 1 && CARD[fighters[0].id].either && !force) {
    const d = CARD[fighters[0].id];
    // 两种打法各自的胜率（只给界面看）
    const od = (ps: boolean) => {
      const c = fighters[0];
      const o = fightOddsIn(g, p.seat, { name: d.name, value: ps ? d.craft! : d.str!, psychic: ps, cards: [c], dragon: d.sub === 'dragon', spirit: d.sub === 'spirit', rule: REG.enemy[c.id] }, ps, { ctx });
      return o ? { odds: brief(o) } : {};
    };
    psychic = (yield* g.ask(p.seat, 'choice', `${d.name}：用力量还是智力和它打？`, [
      { v: 'str', label: `力量（你 ${strength(g.s, p, { battle: true })} 对 ${d.str}）`, rate: (strength(g.s, p, { battle: true }) - d.str!) / 5, ...od(false) },
      { v: 'craft', label: `智力（你 ${craft(g.s, p, { psychic: true })} 对 ${d.craft}）`, rate: (craft(g.s, p, { psychic: true }) - d.craft!) / 5, ...od(true) },
    ], { card: d.id })) === 'craft';
  }
  const name = fighters.map((c) => cardName(c.id)).join(' + ');
  const rules = fighters.map((c) => REG.enemy[c.id]).filter(Boolean);
  const rule = rules.length ? Object.assign({}, ...rules) as EnemyRule : undefined;
  const statOf = (c: CardInst) => {
    const d = CARD[c.id];
    if (d.either) return psychic ? d.craft! : d.str!;
    return enemyValue(c) + (c.n ?? 0);
  };
  const dynamic = fighters.filter((c) => REG.enemy[c.id]?.value);
  if (rule && dynamic.length) rule.value = (gg, pp, ps) => fighters.reduce((a, c) => a + (REG.enemy[c.id]?.value ? REG.enemy[c.id].value!(gg, pp, ps) : statOf(c)), 0);
  const value = fighters.reduce((a, c) => a + statOf(c), 0);
  const foe = { name, value, psychic, cards: fighters, dragon: fighters.some((c) => CARD[c.id].sub === 'dragon'), spirit: fighters.some((c) => CARD[c.id].sub === 'spirit'), rule };
  const marks = pileMarks(g, fighters);
  let r = yield* fightCreature(g, p, foe, { ...ctx, noEvade: ctx.noEvade || rule?.noEvade });
  // 扩展：落败后可以立即再战（持火炬者）
  while (r === 'lose' && alive(p) && fighters.every((c) => st.cards.includes(c))) {
    let again = false;
    for (const h of REG.hooks) if (!again && h.fightAgain) again = yield* h.fightAgain(g, p, fighters);
    if (!again) break;
    r = yield* fightCreature(g, p, foe, { ...ctx, noEvade: ctx.noEvade || rule?.noEvade });
  }
  if (r === 'evade') return;
  if (r !== 'win') {
    // 扩展：遭遇之后（奇迹之地：没打赢也可以掷骰收走）
    yield* encountered(g, p, fighters, marks);
    throw new EndTurn('战败');
  }
  for (const c of fighters) {
    st.cards = st.cards.filter((x) => x !== c);
    const er = REG.enemy[c.id];
    if (REG.hooks.some((h) => h.takeKill?.(g, p, c))) continue;
    if (g.s.ext.wandKill || REG.hooks.some((h) => h.noTrophy?.(g, p, c))) {
      g.discard(c, p);
      continue;
    }
    if (er?.onKill) {
      // 扩展敌人自己结算击杀（很多是直接收进战利品）：收进战利品了就照样问食尸鬼 / 食人魔酋长要不要复活 / 收服
      offered.delete(c);
      yield* er.onKill(g, p, c);
      if (!offered.has(c) && p.trophies.includes(c)) yield* raiseKill(g, p, c, psychic);
    } else if (er?.noTrophy) g.discard(c, p);
    else yield* keepTrophy(g, p, c, psychic);
  }
  delete g.s.ext.wandKill;
  for (const q of [p.quest, ...(p.moreQuests ?? [])]) if (q) {
    q.kills = (q.kills ?? 0) + fighters.length;
    for (const c of fighters) (q.killed ??= []).push(CARD[c.id].sub ?? '');
  }
  yield* encountered(g, p, fighters, marks);
  // 扩展：击杀之后（战后移动）
  for (const h of REG.hooks) if (h.afterKill) yield* h.afterKill(g, p, fighters, psychic);
}

/** 本次击杀已经问过复活 / 收服的敌人（扩展 onKill 里自己调了 keepTrophy 的，不再重复问） */
const offered = new WeakSet<CardInst>();

/** 杀死敌人后：留作战利品，或（食尸鬼）复活成随从 */
export function* keepTrophy(g: Game, p: Player, c: CardInst, psychic: boolean): Gen {
  p.trophies.push(c);
  yield* raiseKill(g, p, c, psychic);
}

/**
 * 刚收进战利品的敌人：食人魔酋长可以收服怪物、食尸鬼可以复活（都只限战斗，不含灵能战斗）。
 * 估值：一次性助战 +力量，比 1/7 点力量的战利品值钱；身边已经攒了几名的，再要就没那么值了。
 * 两边的估值不能差太多：响应询问在“有意义时询问”档会把明显不划算的一方自动跳过（之前复活的估值是 0、战利品 0.2，
 * 力量 4 以下的敌人从来不问，直接收成战利品）
 */
function* raiseKill(g: Game, p: Player, c: CardInst, psychic: boolean): Gen {
  offered.add(c);
  if (psychic || !p.trophies.includes(c)) return;
  const v = enemyValue(c);
  const keepRate = 0.15 + 0.03 * v;
  if (isChar(p, 'ogre_chieftain') && CARD[c.id].sub === 'monster') {
    const held = p.followers.filter((f) => f.bound === 'str').length;
    if (yield* g.yesNo(p.seat, `收服${cardName(c.id)}当随从（一次战斗中 +${v}），还是留作战利品？`, '收服', '战利品', [0.3 + 0.05 * v - 0.05 * held, keepRate], { resp: { src: 'char:ogre_chieftain' } })) {
      p.trophies = p.trophies.filter((x) => x !== c);
      c.bound = 'str';
      p.followers.push(c);
      g.log(`${p.name} 收服了${cardName(c.id)}`, { seat: p.seat, card: c.id });
    }
    return;
  }
  if (isChar(p, 'ghoul')) {
    const held = p.followers.filter((f) => f.raised).length;
    if (yield* g.yesNo(p.seat, `把${cardName(c.id)}复活成随从（以后可以在一场战斗里 +${v}），还是留作战利品？`, '复活为随从', '留作战利品', [0.3 + 0.05 * v - 0.1 * held, keepRate], { resp: { src: 'char:ghoul' } })) {
      c.raised = true;
      p.trophies = p.trophies.filter((x) => x !== c);
      p.followers.push(c);
      g.log(`${p.name} 复活了${cardName(c.id)}`, { seat: p.seat, card: c.id });
    }
  }
}

/** 拿取格上的物品、随从、金币 */
export function* pickup(g: Game, p: Player): Gen {
  const st = g.s.spaces[p.space];
  const tried = new Set<number>();
  for (;;) {
    const items = st.cards.filter((c) => {
      const t = CARD[c.id]?.type;
      return (t === 'object' || t === 'magic' || t === 'follower') && !p.ditched.includes(c.uid) && !c.jailed && c.id !== 'cursed_by_a_hag' && c.id !== 'poltergeist';
    });
    // 受诅咒的物品 / 随从：必须拿取（即使已达携带上限）
    const cursed = items.find((c) => isCursed(c.id) && !tried.has(c.uid) && canOwn(p, c.id) && !(CARD[c.id].type === 'follower' && hasFol(p, 'cursed_by_a_hag')));
    if (cursed) {
      tried.add(cursed.uid);
      g.log(`${p.name} 必须拿走受诅咒的【${cardName(cursed.id)}】`, { kind: 'warn', seat: p.seat, card: cursed.id });
      st.cards = st.cards.filter((x) => x !== cursed);
      const cm = pileMarks(g, [cursed]);
      yield* g.give(p, cursed);
      yield* encountered(g, p, [cursed], cm);
      if (!alive(p)) return;
      continue;
    }
    const opts: Option[] = [];
    if (st.gold > 0) opts.push({ v: 'gold', label: `拿走 ${st.gold} 金币`, rate: 1 });
    for (const c of items) {
      if (!canOwn(p, c.id)) continue;
      if ((kindOf(c.id) === 'mercenary' || c.id === 'porter' || c.id === 'mendicant') && p.gold < 1) continue;
      if (CARD[c.id].type === 'follower' && hasFol(p, 'cursed_by_a_hag')) continue;
      if (c.id === 'familiar' && p.lives <= 1) continue;
      const label = kindOf(c.id) === 'mercenary' || c.id === 'porter' || c.id === 'mendicant' ? `付 1 金币雇佣【${cardName(c.id)}】` : c.id === 'familiar' ? '失去 1 条生命带走【魔宠】' : `${takeWord(c.id)}【${cardName(c.id)}】`;
      opts.push({ v: String(c.uid), label, rate: itemValue(g, p, c) });
    }
    // 扩展：军阀征召随从
    for (const h of REG.hooks) if (h.pickupMenu) opts.push(...h.pickupMenu(g, p, items));
    if (!opts.length) return;
    opts.push({ v: 'done', label: '不拿了', rate: 0 });
    const v = yield* g.ask(p.seat, 'take', `${spaceName(p.space)}上有东西可以拿`, opts, { spaces: [p.space] });
    if (v === 'done') return;
    let hooked = false;
    for (const h of REG.hooks) if (!hooked && h.pickupAction) hooked = yield* h.pickupAction(g, p, v);
    if (hooked) {
      if (!alive(p)) return;
      continue;
    }
    if (v === 'gold') {
      g.gainGold(p, st.gold);
      st.gold = 0;
      continue;
    }
    const c = items.find((x) => String(x.uid) === v)!;
    if (kindOf(c.id) === 'mercenary' || c.id === 'porter' || c.id === 'mendicant') {
      p.gold--;
      g.log(`${p.name} 付 1 金币雇佣了${cardName(c.id)}`, { seat: p.seat });
    }
    if (c.id === 'familiar') {
      st.cards = st.cards.filter((x) => x !== c);
      p.followers.push(c);
      yield* g.loseLife(p, 1, '收下魔宠');
      if (!alive(p)) return;
      p.followers = p.followers.filter((x) => x !== c);
    }
    st.cards = st.cards.filter((x) => x !== c);
    const marks = pileMarks(g, [c]);
    yield* g.give(p, c);
    yield* encountered(g, p, [c], marks);
  }
}

/** AI 用：物品价值 */
export function itemValue(g: Game, p: Player, c: CardInst): number {
  const k = kindOf(c.id);
  const full = objectLoad(p) >= capacity(p) && CARD[c.id].type !== 'follower' && c.id !== 'concealed_pouch';
  const base: Record<string, number> = {
    talisman: 1, solomons_crown: 0.9, ring: 0.8, magic_belt: 0.7, holy_lance: 0.7, runesword: 0.7, holy_grail: 0.7, unicorn: 0.8, maiden: 0.7,
    armour: 0.6, shield: 0.5, helmet: 0.4, sword: 0.5, axe: 0.5, wand: 0.5, orb_of_knowledge: 0.4, cross: 0.4, amulet: 0.1, potion_of_strength: 0.4,
    mule: 0.4, gnome: 0.4, guide: 0.4, pixie: 0.3, prince: 0.5, princess: 0.5, alchemist: 0.2, mercenary: 0.3, water_bottle: 0.2, raft: 0.1,
  };
  // 金币袋拿到就变成金币，不占位置
  if (k === 'bag_of_gold' || k === 'two_bags_of_gold' || k === 'three_bags_of_gold') return 0.5;
  let v = base[k] ?? 0.2;
  if (['sword', 'axe', 'holy_lance', 'runesword'].includes(k) && (isChar(p, 'monk') || isChar(p, 'priest'))) v = 0.05;
  if (['armour', 'shield', 'helmet'].includes(k) && isChar(p, 'monk')) v = 0.05;
  // 已经有另一张护符时，多出的这张才不值钱（不能把手上唯一的那张也算进去）
  if (k === 'talisman' && p.objects.some((o) => o !== c && o.uid !== c.uid && kindOf(o.id) === 'talisman')) v = 0.1;
  return full ? v - 0.4 : v;
}

// =====================================================================
// 格子效果（外域、中域的非抽牌格）
// =====================================================================

export function* spaceEffect(g: Game, p: Player, kind: string): Gen {
  const s = g.s;
  switch (kind) {
    case 'village': return yield* village(g, p);
    case 'city': return yield* city(g, p);
    case 'graveyard': {
      yield* druidShift(g, p, '墓地', (a) => (a === 'evil' ? 0.1 + (fateValue(p) - p.fate) / 3 : a === 'good' ? (hasObj(p, 'cross') && magicUsable(s, {}, p) ? 0 : -0.6) : 0));
      // 女吸血鬼：可以把生命回满
      if (isChar(p, 'vampiress') && p.lives < lifeValue(p) && (yield* g.yesNo(p.seat, '女吸血鬼：要不要在墓地把生命回满？', '回满生命', '照常遭遇', [1, 0], { resp: { src: 'char:vampiress' } }))) {
        g.heal(p);
        return;
      }
      // 女武神：可以像邪恶角色一样拜访墓地
      const asEvil = p.align === 'evil' || (isChar(p, 'valkyrie') && (yield* g.yesNo(p.seat, '女武神：要不要按邪恶角色拜访墓地？', '按邪恶', `按${p.align === 'good' ? '善良' : '中立'}`, [0.8, 0], { resp: { src: 'char:valkyrie' } })));
      if (asEvil) {
        const v = yield* g.ask(p.seat, 'choice', '墓地（邪恶）', [
          { v: 'fate', label: '免费把命运补满', rate: (fateValue(p) - p.fate) / 3 },
          { v: 'pray', label: '祈祷（掷 1 颗骰：5 获得 1 点命运，6 获得 1 个法术）', rate: 0.15 },
        ]);
        if (v === 'fate') g.replenishFate(p);
        else yield* pray(g, p, 'graveyard');
        return;
      }
      if (p.align === 'good') {
        if (hasObj(p, 'cross') && magicUsable(s, {}, p)) g.log(`【十字架】保护了 ${p.name}`);
        else yield* g.loseLife(p, 1, '墓地');
      } else if (p.align === 'neutral') yield* payRestore(g, p, 'fate');
      else {
        const v = yield* g.ask(p.seat, 'choice', '墓地（邪恶）', [
          { v: 'fate', label: '免费把命运补满', rate: (fateValue(p) - p.fate) / 3 },
          { v: 'pray', label: '祈祷（掷 1 颗骰：5 获得 1 点命运，6 获得 1 个法术）', rate: 0.15 },
        ]);
        if (v === 'fate') g.replenishFate(p);
        else yield* pray(g, p, 'graveyard');
      }
      return;
    }
    case 'chapel': return yield* g.meet(p, 'priest', (function* () {
      yield* druidShift(g, p, '礼拜堂', (a) => (a === 'good' ? 0.1 + (lifeValue(p) - p.lives) / 3 : a === 'evil' ? (hasObj(p, 'cross') && magicUsable(s, {}, p) ? 0 : -0.6) : 0));
      if (p.align === 'evil') {
        if (hasObj(p, 'cross') && magicUsable(s, {}, p)) g.log(`【十字架】保护了 ${p.name}`);
        else yield* g.loseLife(p, 1, '礼拜堂');
      } else if (p.align === 'neutral') yield* payRestore(g, p, 'life');
      else {
        const v = yield* g.ask(p.seat, 'choice', '礼拜堂（善良）', [
          { v: 'heal', label: '免费把生命补满', rate: (lifeValue(p) - p.lives) / 3 },
          { v: 'pray', label: '祈祷（掷 1 颗骰：5 获得 1 条生命，6 获得 1 个法术）', rate: 0.15 },
        ]);
        if (v === 'heal') g.heal(p);
        else yield* pray(g, p, 'chapel');
      }
    })());
    case 'crags': {
      if (mayNotRoll(p, 'crags') && !(yield* g.yesNo(p.seat, '峭壁：要不要掷骰？（你可以不掷）', '掷骰', '不掷（安全）', [-0.2, 0.1]))) return;
      const [d] = yield* g.roll(p, 1, '峭壁', { rate: (x) => [0, -0.6, -0.8, -0.8, 0.1, 0.1, 0.8][x[0]] });
      if (d === 1) {
        const r = yield* fightCreature(g, p, { name: '灵体', value: 4, psychic: true, art: 'spirit' }, {});
        if (r === 'lose' || r === 'tie') throw new EndTurn();
      } else if (d <= 3) {
        g.log(`${p.name} 迷路了，失去下一回合`, { seat: p.seat });
        p.miss++;
      } else if (d === 6) {
        g.log(`一名蛮族战士领 ${p.name} 走出峭壁`, { seat: p.seat, npc: 'barbarian' });
        g.gainStr(p, 1);
      } else g.log('平安无事');
      return;
    }
    case 'forest': {
      if (mayNotRoll(p, 'forest') && !(yield* g.yesNo(p.seat, '森林：要不要掷骰？（你可以不掷）', '掷骰', '不掷（安全）', [-0.2, 0.1]))) return;
      const [d] = yield* g.roll(p, 1, '森林', { rate: (x) => [0, -0.5, -0.8, -0.8, 0.1, 0.1, 0.8][x[0]] });
      if (d === 1) {
        const r = yield* fightCreature(g, p, { name: '山贼', value: 4, psychic: false, art: 'brigand|bandit' }, {});
        if (r === 'lose' || r === 'tie') throw new EndTurn();
      } else if (d <= 3) {
        g.log(`${p.name} 迷路了，失去下一回合`, { seat: p.seat });
        p.miss++;
      } else if (d === 6) {
        g.log(`一名游侠领 ${p.name} 走出森林`, { seat: p.seat, npc: 'ranger' });
        yield* g.gainCraft(p, 1);
      } else g.log('平安无事');
      return;
    }
    case 'tavern': {
      markVisit(p, 'tavern');
      // 酒馆女侍：直接选择结果
      let [d] = isChar(p, 'tavern_maid')
        ? [Number(yield* g.ask(p.seat, 'choice', '酒馆女侍：这次酒馆要哪个结果？', [['4', '赢 1 金币', 0.4], ['5', '巫师：下回合传送', 0.3], ['6', '船夫：下回合去神殿', 0.2], ['3', '输 1 金币', -0.3], ['2', '和农夫打架', -0.3], ['1', '烂醉，失去一回合', -0.8]].map(([v, label, rate]) => ({ v: v as string, label: label as string, rate: rate as number }))))]
        : [yield* rogueRoll(g, p, '酒馆', (x) => [0, -0.8, -0.3, -0.3, 0.3, 0.3, 0.2][x])];
      if (isChar(p, 'swashbuckler') && d < 6 && (yield* g.yesNo(p.seat, `酒馆掷出 ${d}：剑客可以 +1，要不要加？`, `+1（${d + 1}）`, `保持 ${d}`, [[0, -0.8, -0.3, -0.3, 0.3, 0.3, 0.2][d + 1], [0, -0.8, -0.3, -0.3, 0.3, 0.3, 0.2][d]], { resp: { src: 'char:swashbuckler' } }))) d++;
      if (d === 1) {
        g.log(`${p.name} 喝得烂醉，失去一回合`, { seat: p.seat });
        p.miss++;
      } else if (d === 2) {
        g.log(`${p.name} 喝醉了，和一个农夫打了起来`, { seat: p.seat, npc: 'dz_farmer' });
        const r = yield* fightCreature(g, p, { name: '农夫', value: 3, psychic: false, art: 'dz_farmer' }, {});
        if (r === 'lose' || r === 'tie') throw new EndTurn();
      } else if (d === 3) {
        g.log(`${p.name} 赌钱输了`);
        g.loseGold(p, 1);
      } else if (d === 4) {
        g.log(`${p.name} 赌钱赢了`);
        g.gainGold(p, 1);
      } else if (d === 5) {
        p.next = 'teleport';
        g.log(`一位巫师答应下回合把 ${p.name} 传送到本区域任意一格`, { seat: p.seat, npc: 'dz_old_wizard' });
      } else {
        p.next = 'ferry';
        g.log(`一位船夫答应下回合送 ${p.name} 去神殿`, { seat: p.seat, npc: 'dz_boatman' });
      }
      return;
    }
    case 'black_knight': {
      markVisit(p, 'black_knight');
      const opts: Option[] = [{ v: 'life', label: '失去 1 条生命', rate: -0.6 }];
      if (p.gold > 0) opts.unshift({ v: 'gold', label: '付 1 金币', rate: -0.2 });
      const v = opts.length > 1 ? yield* g.ask(p.seat, 'choice', '黑骑士：选一项惩罚', opts, { npc: 'black_knight' }) : 'life';
      if (v === 'gold') g.loseGold(p, 1);
      else yield* g.loseLife(p, 1, '黑骑士');
      return;
    }
    case 'chasm': {
      if (mayNotRoll(p, 'chasm') && !(yield* g.yesNo(p.seat, '深渊：要不要掷骰？（你可以不掷）', '掷骰', '不掷（安全）', [p.followers.some((f) => f.id === 'cursed_by_a_hag' || f.id === 'poltergeist') ? 0.2 : -0.3, 0.1]))) return;
      const [d] = yield* g.roll(p, 1, '深渊', { rate: (x) => (x[0] <= 2 ? -1 : 0.3) });
      if (d <= 2) yield* g.loseLife(p, 1, '跌入深渊');
      let saved = false;
      let asked = false;
      for (const f of [...p.followers]) {
        const fd = g.d6();
        g.log(`为${cardName(f.id)}掷骰：${fd}`, { kind: 'roll', seat: p.seat, dice: [fd] });
        if (fd > 2 || saved) continue;
        // 生魂替身：第一名要跌下去、值得保的随从出现时问一次，免掉的是整个深渊对随从的效果
        if (!asked && cardWorth(f) > 0) {
          asked = true;
          if (yield* g.fetchSave(p, '在深渊里失去随从', cardWorth(f))) {
            saved = true;
            continue;
          }
        }
        if (!(yield* g.killFollower(p, f, '深渊'))) g.log(`${cardName(f.id)}跌入深渊`, { seat: p.seat });
      }
      yield* g.fixObjects(p);
      yield* g.fixSpells(p);
      return;
    }
    case 'warlock': return yield* g.meet(p, 'warlock', warlock(g, p));
    case 'temple':
      markVisit(p, 'temple');
      return yield* g.meet(p, 'dz_temple_priest', pray(g, p, 'temple'));
    case 'castle': return yield* g.meet(p, 'castle_physician', (function* () {
      const royal = p.followers.find((f) => kindOf(f.id) === 'prince' || kindOf(f.id) === 'princess');
      if (royal && p.lives < lifeValue(p)) g.heal(p, 2);
      if (p.lives < lifeValue(p)) yield* payRestore(g, p, 'life');
      for (const f of p.followers.filter((x) => kindOf(x.id) === 'prince' || kindOf(x.id) === 'princess')) {
        if (yield* g.yesNo(p.seat, `要不要把${cardName(f.id)}送回城堡，换 3 金币？`, '换 3 金币', '留着', [0.1, 0], { resp: { src: f.id } })) {
          yield* g.loseFollower(p, f, '送回城堡');
          g.gainGold(p, 3);
        }
      }
    })());
  }
}

/** 花金币恢复生命（1 金币 1 条）或命运 */
function* payRestore(g: Game, p: Player, what: 'life' | 'fate', max = 99): Gen {
  const missing = Math.min(max, what === 'life' ? lifeValue(p) - p.lives : fateValue(p) - p.fate);
  const n = Math.min(missing, p.gold);
  if (n <= 0) {
    g.log(what === 'life' ? `${p.name} 不需要治疗，或者付不起钱` : `${p.name} 不需要恢复命运，或者付不起钱`, { seat: p.seat });
    return;
  }
  const opts: Option[] = [];
  for (let i = n; i >= 0; i--) opts.push({ v: String(i), label: i ? `花 ${i} 金币${what === 'life' ? `治疗 ${i} 条` : `恢复 ${i} 点`}` : '不花钱', rate: i === n ? 0.5 : i === 0 ? 0 : 0.2 });
  const v = Number(yield* g.ask(p.seat, 'buy', what === 'life' ? '治疗：每条生命 1 金币' : '恢复命运：每点 1 金币', opts));
  if (!v) return;
  p.gold -= v;
  if (what === 'life') g.heal(p, v);
  else g.replenishFate(p, v);
}

/** 祈祷：礼拜堂 / 墓地 1 骰，神殿 2 骰。武僧、牧师可以 +1。 */
export function* pray(g: Game, p: Player, where: 'chapel' | 'graveyard' | 'temple'): Gen {
  const n = where === 'temple' ? 2 : 1;
  const bonus = isChar(p, 'monk') || isChar(p, 'priest') || (p.objects.some((o) => o.id === 'anointed_robe') && magicUsable(g.s, {}, p));
  const knight = isChar(p, 'knight');
  const val = (sum: number) => {
    // 礼拜堂 / 墓地：6 是法术（法术已满就白拿），5 是生命 / 命运
    if (where !== 'temple') return sum >= 6 ? (p.spells.length < spellLimit(g.s, p) ? 0.8 : 0.1) : sum === 5 ? 0.7 : 0;
    return ({ 2: -1, 3: -0.7, 4: -0.4, 5: -0.8, 6: 0.5, 7: 0.5, 8: 0.5, 9: 0.5, 10: 0.7, 11: 0.6, 12: 0.8 } as Record<number, number>)[Math.min(12, sum)] ?? 0.8;
  };
  const rate = (d: number[]) => val(d.reduce((a, b) => a + b, 0) + (bonus ? 1 : 0));
  // 扩展：即将祈祷（牧师恢复 1 点命运、虔敬术直接选结果）
  let chosen: number[] | undefined;
  for (const h of REG.hooks) if (h.beforePray) {
    const r = yield* h.beforePray(g, p, where, n, rate);
    if (r && !chosen) chosen = r;
  }
  const dice = chosen ?? (yield* g.roll(p, n, '祈祷', { rate }));
  let sum = dice.reduce((a, b) => a + b, 0);
  // 天界使者（放弃结果改恢复命运）、被逐教士（+0–2）、托钵僧（付金币加点）
  for (const h of REG.hooks) if (h.prayRoll) {
    const r = yield* h.prayRoll(g, p, sum, where);
    if (r === 'skip') return;
    sum = r;
  }
  if (bonus) {
    // 礼拜堂 / 墓地：5 → 6 是把“生命 / 命运”换成“法术”，要问；其余 +1 只会更好
    const plus = (where !== 'temple' && sum !== 5) || (yield* g.yesNo(p.seat, `祈祷结果是 ${sum}，要不要 +1？`, `+1（${sum + 1}）`, `保持 ${sum}`, [val(sum + 1), val(sum)], { resp: { src: isChar(p, 'monk') ? 'char:monk' : isChar(p, 'priest') ? 'char:priest' : 'anointed_robe' } }));
    if (plus && sum < 12) {
      sum++;
      g.log(`虔诚的信仰让结果 +1：${sum}`, { seat: p.seat });
    }
  }
  if (knight) {
    const add = Number(yield* g.ask(p.seat, 'choice', `祈祷结果是 ${sum}：骑士可以加 0–2，加多少？`, [0, 1, 2].map((k) => ({ v: String(k), label: k ? `+${k}（${Math.min(12, sum + k)}）` : `保持 ${sum}`, rate: val(Math.min(12, sum + k)) })), { resp: { def: '0', src: 'char:knight' } }));
    if (add) {
      sum = Math.min(12, sum + add);
      g.log(`骑士的信仰让结果 +${add}：${sum}`, { seat: p.seat });
    }
  }
  if (where === 'chapel') {
    if (sum === 5) g.gainLife(p, 1);
    else if (sum >= 6) yield* g.gainSpell(p, 1);
    else g.log('祈祷没有得到回应');
  } else if (where === 'graveyard') {
    if (sum === 5) g.gainFate(p, 1);
    else if (sum >= 6) yield* g.gainSpell(p, 1);
    else g.log('祈祷没有得到回应');
  } else {
    switch (sum) {
      case 2: yield* g.loseLife(p, 2, '神殿'); break;
      case 3: yield* g.loseLife(p, 1, '神殿'); break;
      case 4: {
        const fols = p.followers.filter((f) => f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist');
        const list = fols.length ? fols : p.followers;
        if (!list.length) {
          g.log(`${p.name} 没有随从可以失去`);
          break;
        }
        if (yield* g.fetchSave(p, '失去 1 名随从', pickWorth(list))) break;
        const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(p.seat, 'drop', '失去哪名随从？', list.map((f) => ({ v: String(f.uid), label: cardName(f.id) })));
        const f = list.find((x) => String(x.uid) === v)!;
        g.log(`${p.name} 失去了随从${cardName(f.id)}`, { seat: p.seat });
        yield* g.loseFollower(p, f, '神殿');
        yield* g.fixObjects(p);
        yield* g.fixSpells(p);
        break;
      }
      case 5:
        p.enslaved = true;
        g.log(`${p.name} 被神殿奴役，要掷出 4–6 才能离开`, { kind: 'warn', seat: p.seat });
        break;
      case 6: g.gainStr(p, 1); break;
      case 7: yield* g.gainCraft(p, 1); break;
      case 8: case 9: yield* g.gainSpell(p, 1); break;
      case 10: {
        const t = g.takeTalisman();
        if (!t) g.log('护符已经发完了');
        else yield* g.give(p, t);
        break;
      }
      case 11: g.gainFate(p, 2); break;
      default: g.gainLife(p, 2);
    }
  }
}

const BLACKSMITH: [string, number][] = [['p_helmet', 2], ['p_sword', 2], ['p_axe', 3], ['p_shield', 3], ['p_armour', 4]];

function* village(g: Game, p: Player): Gen {
  const s = g.s;
  const canSmith = BLACKSMITH.some(([id, price]) => s.purchase[id] > 0 && p.gold >= price);
  const canHeal = p.gold >= 1 && p.lives < lifeValue(p);
  const opts: Option[] = [];
  if (canSmith) opts.push({ v: 'smith', label: '找铁匠买装备', rate: 0.4, npc: 'blacksmith|dz_blacksmith' });
  if (canHeal) opts.push({ v: 'healer', label: '治疗师：1 金币治疗 1 条生命', rate: (lifeValue(p) - p.lives) / 3, npc: 'healer' });
  opts.push({ v: 'mystic', label: '神秘人（掷 1 颗骰）', rate: 0.15, npc: 'dz_village_mystic' });
  const v = opts.length > 1 ? yield* g.ask(p.seat, 'choice', '村庄：拜访谁？', opts) : 'mystic';
  if (v === 'smith') yield* g.meet(p, 'blacksmith|dz_blacksmith', shop(g, p, BLACKSMITH, '铁匠', false));
  else if (v === 'healer') yield* g.meet(p, 'healer', payRestore(g, p, 'life'));
  else yield* g.meet(p, 'dz_village_mystic', (function* () {
    markVisit(p, 'mystic');
    const hag = p.followers.find((f) => f.id === 'cursed_by_a_hag');
    const d = yield* rogueRoll(g, p, '神秘人', (x) => [0, p.align === 'evil' ? 0 : -0.4, 0, 0, p.align === 'good' ? 0 : 0.1, 0.6, 0.6][x]);
    // 强制转阵营，不受“每回合只能换一次”限制
    if (d === 1 || d === 4) p.alignTurn = -1;
    if (d === 1) g.setAlign(p, 'evil');
    else if (d === 4) g.setAlign(p, 'good');
    else if (d === 5) yield* g.gainCraft(p, 1);
    else if (d === 6) yield* g.gainSpell(p, 1);
    else g.log(`神秘人没理 ${p.name}`);
    if (hag && p.followers.includes(hag) && (yield* g.yesNo(p.seat, '拜访过神秘人，可以甩掉老妖婆了', '甩掉老妖婆', '留着', [1, -1], { resp: { src: 'cursed_by_a_hag' } }))) {
      yield* g.loseFollower(p, hag, '神秘人');
      g.log(`${p.name} 甩掉了老妖婆`, { seat: p.seat });
    }
  })());
  // 盗贼：拜访村庄（不管找谁）都可以从整个购买牌堆免费拿 1 张
  if (isChar(p, 'thief')) yield* thiefFreebie(g, p);
}

/** 盗贼：在村庄、集市、集市日免费拿一张购买牌 */
export function* thiefFreebie(g: Game, p: Player): Gen {
  const s = g.s;
  const ids = Object.keys(s.purchase).filter((id) => s.purchase[id] > 0);
  if (!ids.length) return;
  const v = yield* g.ask(p.seat, 'buy', '盗贼：从购买牌堆免费拿 1 张', [
    ...ids.map((id) => ({ v: id, label: cardName(id), rate: itemValue(g, p, g.inst(id)) })),
    { v: 'none', label: '不拿', rate: 0 },
  ]);
  if (v === 'none') return;
  const c = g.takePurchase(v);
  if (c) yield* g.give(p, c);
}

/** 商店：按价格购买购买牌（铁匠、集市、集市日）。thiefFree：盗贼可以在这份清单里免费拿 1 张（基础版的村庄、集市、集市日改由 thiefFreebie 从整个购买牌堆拿） */
export function* shop(g: Game, p: Player, list: [string, number][], who: string, thiefFree = true): Gen {
  const s = g.s;
  let freebie = thiefFree && isChar(p, 'thief');
  // 飞贼：可以改为行窃（每次拜访一次）：骰 + 价格 ≤ 智力就免费拿走，否则失去下一回合并弃掉它
  let burgle = isChar(p, 'cat_burglar');
  for (;;) {
    const opts: Option[] = [];
    const cr = craft(s, p);
    for (const [id, price] of list) {
      if (!s.purchase[id]) continue;
      if (freebie) opts.push({ v: 'free:' + id, label: `免费拿【${cardName(id)}】（盗贼）`, rate: itemValue(g, p, { uid: 0, id }) });
      if (p.gold >= price) opts.push({ v: id, label: `买【${cardName(id)}】（${price} 金币）`, rate: itemValue(g, p, { uid: 0, id }) - price * 0.15 });
      if (burgle && canOwn(p, id)) opts.push({ v: 'steal:' + id, label: `行窃【${cardName(id)}】（骰 + ${price} ≤ 智力 ${cr}）`, rate: (cr - price - 3.5) / 3 });
    }
    if (!opts.length) return;
    opts.push({ v: 'done', label: '不买了', rate: 0 });
    const v = yield* g.ask(p.seat, 'buy', `${who}`, opts);
    if (v === 'done') return;
    if (v.startsWith('steal:')) {
      burgle = false;
      const id = v.slice(6);
      const price = list.find((x) => x[0] === id)![1];
      const [d] = yield* g.roll(p, 1, `行窃【${cardName(id)}】（价格 ${price}）`, { rate: (x) => (x[0] + price <= cr ? 1 : -1) });
      const c = g.takePurchase(id);
      if (!c) continue;
      if (d + price <= cr) {
        g.log(`${p.name} 神不知鬼不觉地偷走了【${cardName(id)}】`, { kind: 'gain', seat: p.seat });
        yield* g.give(p, c);
        continue;
      }
      g.log(`${p.name} 行窃失手，失去下一回合`, { kind: 'loss', seat: p.seat });
      g.discard(c);
      p.miss++;
      throw new EndTurn('行窃失手');
    }
    const free = v.startsWith('free:');
    const id = free ? v.slice(5) : v;
    const c = g.takePurchase(id);
    if (!c) continue;
    if (free) freebie = false;
    else {
      p.gold -= list.find((x) => x[0] === id)![1];
      noteAdd(g.s, p, 'bought');
    }
    yield* g.give(p, c);
  }
}

function* city(g: Game, p: Player): Gen {
  const canDoc = p.gold >= 1 && p.lives < lifeValue(p);
  const canAlch = p.objects.length > 0;
  const opts: Option[] = [];
  if (canDoc) opts.push({ v: 'doctor', label: '医生：1 金币治疗 1 条生命（最多 2 条）', rate: (lifeValue(p) - p.lives) / 3, npc: 'dz_doctor' });
  if (canAlch) opts.push({ v: 'alchemist', label: '炼金师：把物品换成金币', rate: -0.2, npc: 'dz_alchemist' });
  opts.push({ v: 'enchantress', label: '女魔法师（掷 1 颗骰）', rate: 0.1, npc: 'dz_enchantress' });
  const v = opts.length > 1 ? yield* g.ask(p.seat, 'choice', '城市：拜访谁？', opts) : 'enchantress';
  if (v === 'doctor') yield* g.meet(p, 'dz_doctor', payRestore(g, p, 'life', 2));
  else if (v === 'alchemist') {
    markVisit(p, 'alchemist');
    yield* g.meet(p, 'dz_alchemist', sellObjects(g, p, '炼金师', true));
  } else yield* g.meet(p, 'dz_enchantress', (function* () {
    markVisit(p, 'enchantress');
    const d = yield* rogueRoll(g, p, '女魔法师', (x) => [0, -1, -0.3, -0.3, 0.5, 0.5, 0.6][x]);
    if (d === 1) g.toadify(p);
    else if (d === 2) yield* g.forceStr(p, 1);
    else if (d === 3) yield* g.forceCraft(p, 1);
    else if (d === 4) yield* g.gainCraft(p, 1);
    else if (d === 5) g.gainStr(p, 1);
    else yield* g.gainSpell(p, 1);
  })());
}

// ---------- 术士任务 ----------

/** 基础版掷骰任务表：骰点 → 任务 id（与收割者的任务卡共用一套判定） */
const ROLL_QUESTS = ['', 'q_life', 'q_enemy', 'q_follower', 'q_magic', 'q_gold3', 'q_gold2'];
const QUEST_TEXT: Record<string, string | undefined> = {
  q_life: '夺取另一名角色 1 条生命', q_enemy: '杀死 1 个敌人', q_follower: '交付 1 名随从', q_magic: '交付 1 件魔法物品',
  q_gold3: '交付 3 金币', q_gold2: '交付 2 金币', q_spell: '交付 1 个法术', q_fate: '交付 1 点命运',
  q_trophy_str: '交付合计 5 点力量的战利品', q_trophy_craft: '交付合计 5 点智力的战利品', q_city: '前往城市', q_glade: '前往诅咒林地',
};
export const questText = (id: string) => QUEST_TEXT[id] ?? CARD[id]?.name ?? id;

/** AI 选任务卡的偏好 */
function questRate(g: Game, p: Player, id: string): number {
  switch (id) {
    case 'q_gold2': return p.gold >= 2 ? 1 : 0.4;
    case 'q_gold3': return p.gold >= 3 ? 1 : 0.3;
    case 'q_fate': return p.fate >= 1 ? 0.9 : 0.2;
    case 'q_spell': return p.spells.length ? 0.9 : 0.2;
    case 'q_follower': return p.followers.length ? 0.8 : 0.2;
    case 'q_magic': return p.objects.some((o) => CARD[o.id].type === 'magic' && kindOf(o.id) !== 'talisman') ? 0.7 : 0.1;
    case 'q_enemy': return 0.5;
    case 'q_glade': return 0.6;
    case 'q_city': return 0.3;
    default: return 0.2;
  }
}

function* warlock(g: Game, p: Player): Gen {
  if (p.quest) {
    g.log(`${p.name} 的任务还没完成：${questText(p.quest.id)}`, { seat: p.seat });
    return;
  }
  // 冰霜之地·伪圣杯：在城堡甩掉它之前不能接任务
  if (p.objects.some((o) => o.id === 'false_grail')) {
    g.log(`${p.name} 带着伪圣杯，不能接任务`, { seat: p.seat });
    return;
  }
  const cards = g.s.options.variants.includes('quests');
  if (cards && !g.s.quests.length) {
    g.log('术士的任务卡已经全部完成了');
    return;
  }
  const how = cards ? '从任务卡里挑一张' : '掷 1 颗骰决定任务';
  if (!(yield* g.yesNo(p.seat, `术士洞穴：要不要接任务？（${how}，完成后获得护符；没完成之前不能打开威能之门）`, '接受任务', '不接', [p.objects.some((o) => kindOf(o.id) === 'talisman') ? -0.5 : 0.5, 0]))) return;
  let id: string;
  if (cards && g.s.options.packs.includes('frostmarch')) {
    // 冰霜之地：改为抽任务牌堆顶的一张
    id = g.s.quests.pop()!;
  } else if (cards) {
    id = yield* g.ask(p.seat, 'choice', '挑 1 张任务卡', g.s.quests.map((q) => ({ v: q, label: questText(q), rate: questRate(g, p, q) })));
    g.s.quests = g.s.quests.filter((q) => q !== id);
  } else {
    const [d] = yield* g.roll(p, 1, '术士任务', { rate: (x) => [0, -0.3, 0.2, 0, 0, -0.2, 0.2][x[0]] });
    id = ROLL_QUESTS[d];
  }
  yield* acceptQuest(g, p, id);
}

/** 接受一个任务（掷骰任务会先换成具体任务；失去 2 回合类当场完成） */
export function* acceptQuest(g: Game, p: Player, id: string, extra = false): Gen {
  if (id === 'q_fm_roll') {
    const [d] = yield* g.roll(p, 1, '掷骰决定任务', { rate: (x) => [0, -0.3, 0.2, 0, 0, -0.2, 0.2][x[0]] });
    id = ROLL_QUESTS[d];
  }
  const q: Quest = { id, kills: 0, killed: [], visited: [], base: { str: p.str, craft: p.craft } };
  if (extra || p.quest) (p.moreQuests ??= []).push(q);
  else p.quest = q;
  g.log(`${p.name} 接下任务：${questText(id)}`, { kind: 'warn', seat: p.seat });
  if (id === 'q_fm_skip2') {
    p.miss += 2;
    g.log(`${p.name} 要失去接下来的 2 个回合`, { seat: p.seat });
  }
  yield* questCheck(g, p);
}

/** 记下任务相关的拜访 / 行动 */
export function markVisit(p: Player, key: string) {
  for (const q of [p.quest, ...(p.moreQuests ?? [])]) if (q) (q.visited ??= []).push(key);
}

/** 把任务放回任务牌堆（冰霜之地：放回后重洗） */
export function returnQuest(g: Game, id: string) {
  if (CARD[id]?.deck !== 'quest' || !g.s.options.variants.includes('quests')) return;
  g.s.quests.push(id);
  if (g.s.options.packs.includes('frostmarch')) for (let i = g.s.quests.length - 1; i > 0; i--) {
    const j = g.rand(i + 1);
    [g.s.quests[i], g.s.quests[j]] = [g.s.quests[j], g.s.quests[i]];
  }
}

/** 交付一张卡（随从 / 魔法物品 / 法术） */
function* deliver(g: Game, p: Player, list: CardInst[], what: string, from: 'followers' | 'objects' | 'spells'): Gen<boolean> {
  if (!list.length) return false;
  const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(p.seat, 'drop', `任务：交付一${what}`, list.map((x) => ({ v: String(x.uid), label: cardName(x.id) })));
  const c = list.find((x) => String(x.uid) === v)!;
  p[from] = p[from].filter((x) => x !== c);
  g.discard(c, p);
  yield* g.fixObjects(p);
  yield* g.fixSpells(p);
  return true;
}

/** 交付合计 ≥5 点的战利品 */
function* deliverTrophies(g: Game, p: Player, stat: 'str' | 'craft'): Gen<boolean> {
  const list = p.trophies.filter((c) => CARD[c.id][stat]).sort((a, b) => CARD[a.id][stat]! - CARD[b.id][stat]!);
  if (list.reduce((a, c) => a + CARD[c.id][stat]!, 0) < 5) return false;
  // 先选能凑够 5 点的最小组合
  let pick: CardInst[] = list;
  let best = Infinity;
  const n = Math.min(list.length, 12);
  for (let m = 1; m < 1 << n; m++) {
    let sum = 0;
    const sel: CardInst[] = [];
    for (let i = 0; i < n; i++) if (m & (1 << i)) { sum += CARD[list[i].id][stat]!; sel.push(list[i]); }
    if (sum >= 5 && sum < best) { best = sum; pick = sel; }
  }
  for (const c of pick) {
    p.trophies = p.trophies.filter((x) => x !== c);
    g.discard(c, p);
  }
  return true;
}

/** 交付 n 件 / 名 */
function* deliverN(g: Game, p: Player, list: () => CardInst[], n: number, what: string, from: 'followers' | 'objects'): Gen<boolean> {
  if (list().length < n) return false;
  for (let i = 0; i < n; i++) yield* deliver(g, p, list(), what, from);
  return true;
}

/** 某个任务现在是否完成（交付类会当场交付） */
function* questDone(g: Game, p: Player, q: Quest): Gen<boolean> {
  const custom = REG.quest[q.id];
  if (custom) return custom.check ? custom.check(g, p) : custom.deliver ? yield* custom.deliver(g, p) : false;
  const visited = (k: string) => !!q.visited?.includes(k);
  const killed = (k: string) => !!q.killed?.includes(k);
  const fol = () => p.followers.filter((x) => x.id !== 'cursed_by_a_hag' && x.id !== 'poltergeist' && x.id !== 'jester');
  switch (q.id) {
    case 'q_life': return !!q.lifeTaken;
    case 'q_enemy': return (q.kills ?? 0) > 0;
    case 'q_follower': return yield* deliver(g, p, fol(), '名随从', 'followers');
    case 'q_magic': return yield* deliver(g, p, p.objects.filter((x) => CARD[x.id].type === 'magic'), '件魔法物品', 'objects');
    case 'q_spell': return yield* deliver(g, p, p.spells, '个法术', 'spells');
    case 'q_gold3': case 'q_gold2': {
      const need = q.id === 'q_gold3' ? 3 : 2;
      if (p.gold < need) return false;
      p.gold -= need;
      return true;
    }
    case 'q_fate':
      if (p.fate < 1) return false;
      p.fate--;
      return true;
    case 'q_trophy_str': return yield* deliverTrophies(g, p, 'str');
    case 'q_trophy_craft': return yield* deliverTrophies(g, p, 'craft');
    case 'q_city': return p.space === 'o12';
    case 'q_glade': return p.space === 'm4';
    // ---- 冰霜之地 ----
    case 'q_fm_sentinel': return visited('sentinel');
    case 'q_fm_trophy7': {
      const t = p.trophies.find((c) => (CARD[c.id].str ?? CARD[c.id].craft ?? 0) >= 7);
      if (!t) return false;
      p.trophies = p.trophies.filter((x) => x !== t);
      g.discard(t, p);
      return true;
    }
    case 'q_fm_armour': return yield* deliver(g, p, p.objects.filter((x) => CARD[x.id].sub === 'armour'), '件盔甲', 'objects');
    case 'q_fm_weapon': return yield* deliver(g, p, p.objects.filter((x) => CARD[x.id].sub === 'weapon'), '件武器', 'objects');
    case 'q_fm_followers2': return yield* deliverN(g, p, fol, 2, '名随从', 'followers');
    case 'q_fm_objects2': return yield* deliverN(g, p, () => p.objects, 2, '件物品', 'objects');
    case 'q_fm_gain_craft': return p.craft > (q.base?.craft ?? 0);
    case 'q_fm_gain_str': return p.str > (q.base?.str ?? 0);
    case 'q_fm_give_gold': return visited('gave_gold');
    case 'q_fm_animal': return killed('animal');
    case 'q_fm_dragon': return killed('dragon');
    case 'q_fm_monster': return killed('monster');
    case 'q_fm_spirit': return killed('spirit');
    case 'q_fm_lose_craft':
      if (p.craft < 1) return false;
      p.craft--;
      yield* g.fixSpells(p);
      return true;
    case 'q_fm_lose_str':
      if (p.str < 1) return false;
      p.str--;
      return true;
    case 'q_fm_life':
      if (p.lives < 2) return false;
      p.lives--;
      g.log(`${p.name} 献上 1 条生命`, { kind: 'loss', seat: p.seat });
      return true;
    case 'q_fm_skip2': return true;
    case 'q_fm_temple': return visited('temple');
    case 'q_fm_alchemist': return visited('alchemist');
    case 'q_fm_enchantress': return visited('enchantress');
    case 'q_fm_black_knight': return visited('black_knight');
    case 'q_fm_mystic': return visited('mystic');
    case 'q_fm_tavern': return visited('tavern');
  }
  return false;
}

/** 能完成任务时必须立即完成：交付后被传送回术士洞穴，获得护符，回合结束 */
export function* questCheck(g: Game, p: Player): Gen {
  if (!alive(p)) return;
  const all = [p.quest, ...(p.moreQuests ?? [])].filter((x): x is Quest => !!x);
  const multi = g.s.ending === 'end_warlock_quests';
  for (const q of all) {
    if (!(yield* questDone(g, p, q))) continue;
    if (p.quest === q) p.quest = p.moreQuests?.shift() ?? null;
    else p.moreQuests = (p.moreQuests ?? []).filter((x) => x !== q);
    g.log(`${p.name} 完成了任务：${questText(q.id)}`, { kind: 'warn', seat: p.seat });
    noteAdd(g.s, p, 'quests');
    if (multi) {
      // “术士任务”结局：任务面朝下留着计数，第 4 个才有奖励
      p.questsDone = (p.questsDone ?? 0) + 1;
      if (p.questsDone !== 4) continue;
    }
    g.moveTo(p, 'm8', '被术士传送');
    let handled = false;
    for (const h of REG.hooks) if (!handled && h.questReward) handled = yield* h.questReward(g, p);
    // 术士（角色）：可以改拿一张购买牌
    if (handled) {
      // 扩展已经发了奖励（圣池的任务奖励）
    } else if (isChar(p, 'warlock') && Object.values(g.s.purchase).some((n) => n > 0)
      && !(yield* g.yesNo(p.seat, '任务奖励：拿护符，还是从购买牌堆免费挑一张？', '拿护符', '挑购买牌', [p.objects.some((o) => kindOf(o.id) === 'talisman') ? -0.5 : 0.8, 0]))) {
      const ids = Object.keys(g.s.purchase).filter((id) => g.s.purchase[id] > 0);
      const v = yield* g.ask(p.seat, 'buy', '挑一张购买牌', ids.map((id) => ({ v: id, label: cardName(id), rate: itemValue(g, p, { uid: 0, id }) })));
      const c = g.takePurchase(v);
      if (c) yield* g.give(p, c);
    } else {
      const t = g.takeTalisman();
      if (t) yield* g.give(p, t);
      else g.log('护符已经发完了');
    }
    throw new EndTurn('任务完成');
  }
}

// =====================================================================
// 内域
// =====================================================================

/** 扩展版图上有人坐镇的格子：在这里打交道时托盘上画出这个人（形象 id，见 Decision.npc；“|”后是没画好时借用的卡牌插画） */
const SPACE_NPC: Record<string, string> = {
  soothsayer: 'soothsayer', armoury: 'armourer', magic_emporium: 'emporium_merchant', stables: 'stable_master', menagerie: 'menagerie_keeper',
  apothecary: 'apothecary', wharf: 'dz_boatman', rogues_guild: 'guildmaster', sorcerer: 'sorcerer', academy: 'academy_tutor', high_temple: 'dz_temple_priest',
  guard_room: 'dungeon_guard|night_guard', torture_chamber: 'torturer', cell: 'prisoner', faerie_ring: 'faerie', faerie_village: 'faerie',
};
const meetAt = (g: Game, p: Player, kind: string, body: Gen): Gen => (SPACE_NPC[kind] ? g.meet(p, SPACE_NPC[kind], body) : body);

export function* innerSpace(g: Game, p: Player, kind: string): Gen {
  const s = g.s;
  const st = p.inner ?? (p.inner = { done: false });
  const hermit = s.spaces[p.space].cards.find((c) => c.id === 'hermit');
  if (hermit) yield* hermitVisit(g, p, hermit);
  // 覆盖板（龙之国度）的内域格子
  if (REG.space[kind]) return yield* meetAt(g, p, kind, REG.space[kind](g, p, kind));
  switch (kind) {
    case 'plain_of_peril':
    case 'valley_of_fire':
    case 'crown':
      st.done = true;
      // 格上的物品（阵亡角色留下的）可以拿
      yield* pickup(g, p);
      return;
    case 'mines':
    case 'crypt': {
      const mines = kind === 'mines';
      const n = mines && (isChar(p, 'dwarf') || hasFol(p, 'gnome')) ? 2 : 3;
      const attr = mines ? craft(s, p) : strength(s, p);
      const dest = (r: number) => (r <= 0 ? p.space : r === 1 ? 'i0' : r <= 3 ? 'm0' : r <= 5 ? 'm8' : mines ? 'o18' : 'o12');
      const dice = yield* g.roll(p, n, mines ? '矿坑' : '地穴', { rate: (d) => {
        const r = d.reduce((a, b) => a + b, 0) - attr;
        return r <= 0 ? 0.8 : r === 1 ? 0 : r <= 3 ? -0.5 : r <= 5 ? -0.7 : -1;
      } });
      const tool = mines ? hasObj(p, 'map') : hasObj(p, 'shovel');
      // 受诅咒的护符：结果 +3
      const curse = hasObj(p, 'cursed_talisman') ? 3 : 0;
      if (curse) g.log('受诅咒的护符让结果 +3', { kind: 'warn', seat: p.seat });
      const r = dice.reduce((a, b) => a + b, 0) - attr - (tool ? 2 : 0) + curse;
      if (tool) g.log(`${mines ? '地图' : '铲子'}让结果 −2`, { seat: p.seat });
      const to = dest(r);
      g.log(`结果 ${dice.reduce((a, b) => a + b, 0)} − ${attr} = ${r}`, { seat: p.seat });
      st.done = true;
      if (to === p.space) {
        g.log(`${p.name} 留在${spaceName(to)}`, { seat: p.seat });
        return;
      }
      g.moveTo(p, to, '被送');
      if (to === 'i0') p.inner = { done: true };
      throw new Moved(true);
    }
    case 'vampire': {
      const [d] = yield* g.roll(p, 1, '吸血鬼', { rate: (x) => (x[0] <= 2 ? 0.3 : x[0] <= 4 ? -0.3 : -0.8) });
      let n = d <= 2 ? 1 : d <= 4 ? 2 : 3;
      g.log(`吸血鬼要吸走 ${n} 条生命`, { seat: p.seat });
      while (n > 0) {
        const fols = p.followers.filter((f) => f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist');
        if (!fols.length) break;
        const v = yield* g.ask(p.seat, 'drop', `还要失去 ${n} 条生命：可以弃掉随从抵消，每名抵 1 条`, [
          { v: 'no', label: '不再弃随从', rate: p.lives > n ? 0.2 : -1 },
          ...fols.map((f) => ({ v: String(f.uid), label: `弃掉${cardName(f.id)}`, rate: p.lives > n ? -0.2 : 0.8 })),
        ], { resp: { def: 'no', src: 'rule:vampire', name: '吸血鬼', stakes: lifeStakes(p, n) } });
        if (v === 'no') break;
        const f = fols.find((x) => String(x.uid) === v)!;
        yield* g.loseFollower(p, f, '吸血鬼');
        n--;
      }
      yield* g.fixObjects(p);
      yield* g.fixSpells(p);
      if (n > 0) yield* g.loseLife(p, n, '吸血鬼');
      st.done = true;
      return;
    }
    case 'pits': {
      if (!st.pits) {
        const [d] = yield* g.roll(p, 1, '坑魔数量', { rate: (x) => (4 - x[0]) / 3 });
        st.pits = d;
        g.log(`深坑里爬出 ${d} 只坑魔`, { seat: p.seat });
      }
      while (st.pits > 0) {
        const r = yield* fightCreature(g, p, { name: `坑魔（剩 ${st.pits} 只）`, value: 4, psychic: false, inner: true, art: 'pit_fiend' }, { noEvade: true });
        if (r !== 'win') throw new EndTurn();
        st.pits--;
      }
      st.done = true;
      return;
    }
    case 'werewolf': {
      if (!st.werewolf) {
        const dice = yield* g.roll(p, 2, '狼人力量', { rate: (d) => (8 - d[0] - d[1]) / 5 });
        st.werewolf = dice[0] + dice[1];
        g.log(`狼人的力量是 ${st.werewolf}`, { seat: p.seat });
      }
      const r = yield* fightCreature(g, p, { name: `狼人（力量 ${st.werewolf}）`, value: st.werewolf, psychic: false, inner: true, art: 'werewolf_lair|werewolf' }, { noEvade: true });
      if (r === 'win') st.done = true;
      return;
    }
    case 'death': {
      const mine = yield* g.roll(p, 2, '与死神掷骰', { rate: (d) => (d[0] + d[1] - 7) / 5 });
      const death = [g.d6(), g.d6()];
      const a = mine[0] + mine[1];
      const b = death[0] + death[1];
      g.log(`死神掷出 ${death.join('、')}：${p.name} ${a} 对 死神 ${b}`, { kind: 'roll', dice: death });
      if (a > b) {
        st.done = true;
        g.log(`${p.name} 赢了死神，下回合可以继续前进`, { seat: p.seat });
      } else if (a < b) yield* g.loseLife(p, 1, '输给死神');
      else g.log('平手，下回合再和死神比一次');
      return;
    }
  }
}

export { OUTER, MIDDLE, canCastNow, pickSpace };
