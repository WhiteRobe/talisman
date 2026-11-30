// 遭遇：格子上的角色、抽牌、按遭遇编号结算卡牌、格子本身的效果。
import { CARD, OUTER, MIDDLE, SPACE } from '../data';
import { EndTurn, GameOver, Moved, type Game, type Gen, canCastNow, castSpell, cardName, spaceName } from './game';
import {
  alive, canOwn, capacity, objectLoad, craft, fateValue, hasFol, hasObj, isChar, kindOf, lifeValue, magicUsable, mayNotRoll, regionOf, spellLimit, strength,
} from './stats';
import type { CardInst, Option, Player } from './types';
import { encounterCharacter, enemyValue, fightCreature, type FightCtx } from './combat';
import { hermitVisit, resolveEvent, resolvePlace, resolveStranger, relocate } from './effects';
import { REG, type EnemyRule } from './registry';
import { pickSpace, sellObjects } from './turn';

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
  const sp = SPACE[p.space];
  const st = g.s.spaces[p.space];
  // 妖咒：落在这一格就失去 1 条生命
  const hex = st.cards.find((c) => c.id === 'hex');
  if (hex && !(hasObj(p, 'amulet') && magicUsable(g.s))) yield* g.loseLife(p, 1, '妖咒');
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
  const others = g.others(p).filter((q) => q.space === p.space);
  const charsAllowed = sp.region !== 'inner' || CHAR_SPACES_INNER.has(sp.id);
  // 圣复仇者：必须攻击邪恶角色；复仇之魂：必须攻击遇到的角色
  const forced = charsAllowed ? others.filter((q) => (hasFol(p, 'holy_avenger') && q.align === 'evil') || hasFol(p, 'spirit_of_vengeance')) : [];
  if (forced.length) {
    const v = forced.length === 1 ? String(forced[0].seat) : yield* g.ask(p.seat, 'encounter', '你必须攻击这里的一名角色', forced.map((q) => ({ v: String(q.seat), label: `攻击 ${q.name}`, rate: 0 })), { spaces: [p.space] });
    yield* encounterCharacter(g, p, g.p(Number(v)), true);
    return;
  }
  if (others.length && charsAllowed) {
    const opts: Option[] = others.map((q) => ({ v: 'c' + q.seat, label: `遭遇 ${q.name}`, rate: 0 }));
    if (sp.id !== 'crown') opts.unshift({ v: 'space', label: `遭遇${sp.name}`, rate: 0.3 });
    const v = opts.length === 1 ? opts[0].v : yield* g.ask(p.seat, 'encounter', '这一格还有其他角色', opts, { spaces: [p.space] });
    if (v !== 'space') {
      yield* encounterCharacter(g, p, g.p(Number(v.slice(1))));
      return;
    }
  }
  if (sp.region === 'inner' || sp.id === 'crown') {
    yield* innerSpace(g, p, sp.kind);
    return;
  }
  yield* encounterSpace(g, p);
}

export function* encounterSpace(g: Game, p: Player): Gen {
  const sp = SPACE[p.space];
  const ctx: EncCtx = { blocked: false, glade: sp.kind === 'cursed_glade', runes: sp.kind === 'runes' };
  if (ctx.glade) yield* g.fixSpells(p, true);
  if (sp.kind === 'woods' && isChar(p, 'druid') && p.spells.length < spellLimit(g.s, p)) {
    if (yield* g.yesNo(p.seat, '德鲁伊在树林中：补满法术？', '补满', '不用', [1, 0])) yield* g.fillSpells(p);
  }
  if (sp.kind === 'desert') {
    const safe = hasObj(p, 'water_bottle') || (hasObj(p, 'holy_grail') && magicUsable(g.s, ctx));
    if (safe) g.log(`${p.name} 带着水，沙漠没能伤到他`, { seat: p.seat });
    else yield* g.loseLife(p, 1, '沙漠');
  }
  for (const h of REG.hooks) if (h.spaceVisit) yield* h.spaceVisit(g, p, sp.kind);
  if (sp.draw) yield* drawCards(g, p, sp.draw);
  yield* resolveCards(g, p, ctx);
  if (!sp.draw) {
    if (REG.space[sp.kind]) yield* REG.space[sp.kind](g, p, sp.kind);
    else yield* spaceEffect(g, p, sp.kind);
  }
  if (ctx.glade) yield* g.fixSpells(p);
}

/** 抽牌格：补足到 n 张 */
export function* drawCards(g: Game, p: Player, n: number): Gen {
  const st = g.s.spaces[p.space];
  const orb = p.objects.some((o) => o.id === 'orb_of_prophecy') && magicUsable(g.s);
  const extra = REG.hooks.reduce((a, h) => a + (h.extraDraw?.(g, p) ?? 0), 0) + (orb ? 1 : 0);
  const k = n - st.cards.length + extra;
  if (k <= 0) return;
  const drawn: CardInst[] = [];
  const deck = g.deckFor(p);
  for (let i = 0; i < k; i++) {
    const c = g.drawAdventure(deck);
    if (!c) break;
    drawn.push(c);
    st.cards.push(c);
    g.log(`${p.name} 抽到【${cardName(c.id)}】`, { kind: 'card', seat: p.seat, card: c.id, space: p.space });
  }
  // 女先知 / 知识宝珠：弃掉一张不想遭遇的，再抽一张
  // 预言宝珠：多抽的那张要弃掉一张
  if (orb && drawn.length > 1) {
    const v = yield* g.ask(p.seat, 'drop', '预言宝珠：弃掉一张你不想遭遇的牌', drawn.map((c) => ({ v: String(c.uid), label: `弃掉【${cardName(c.id)}】`, rate: cardThreat(g, p, c) })));
    const c = drawn.find((x) => String(x.uid) === v)!;
    drawn.splice(drawn.indexOf(c), 1);
    st.cards = st.cards.filter((x) => x !== c);
    g.discard(c);
  }
  // 改易法术：同样的效果，要施法
  const alteration = p.spells.find((c) => c.id === 'alteration');
  const canAlter = !!alteration && canCastNow(g, p);
  if (drawn.length && (isChar(p, 'prophetess') || (hasObj(p, 'orb_of_knowledge') && magicUsable(g.s)) || canAlter)) {
    const v = yield* g.ask(p.seat, 'choice', `可以弃掉一张不想遭遇的牌，再抽一张（必须遭遇）${!isChar(p, 'prophetess') && !hasObj(p, 'orb_of_knowledge') ? '：施放【改易】' : ''}`, [
      { v: 'keep', label: '都保留', rate: 0 },
      ...drawn.map((c) => ({ v: String(c.uid), label: `弃掉【${cardName(c.id)}】`, rate: cardThreat(g, p, c) })),
    ]);
    const viaSpell = v !== 'keep' && !isChar(p, 'prophetess') && !(hasObj(p, 'orb_of_knowledge') && magicUsable(g.s));
    if (v !== 'keep' && (!viaSpell || (yield* castSpell(g, p, alteration!)))) {
      const c = drawn.find((x) => String(x.uid) === v)!;
      drawn.splice(drawn.indexOf(c), 1);
      st.cards = st.cards.filter((x) => x !== c);
      g.discard(c);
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
    st.cards = st.cards.filter((x) => x !== c);
    if (yield* relocate(g, p, c)) continue;
    st.cards.push(c);
  }
}

/** AI 用：这张牌有多想弃掉（越大越想弃） */
function cardThreat(g: Game, p: Player, c: CardInst): number {
  const d = CARD[c.id];
  if (d.type === 'enemy') {
    const mine = d.sub === 'spirit' ? craft(g.s, p) : strength(g.s, p, { battle: true });
    return (enemyValue(c) - mine) / 4;
  }
  if (['evil_darkness', 'storm', 'siren', 'pestilence', 'raiders', 'magical_vortex'].includes(c.id)) return 0.4;
  if (d.type === 'object' || d.type === 'magic' || d.type === 'follower') return -0.5;
  return -0.1;
}

/** 按遭遇编号结算格上的牌：事件 → 敌人（2、3）→ 陌生人 → 拿取物品 → 地点 */
export function* resolveCards(g: Game, p: Player, ctx: EncCtx): Gen {
  const st = g.s.spaces[p.space];
  if (isChar(p, 'philosopher') && !ctx.philosophized && regionOf(p.space) !== 'inner') {
    ctx.philosophized = true;
    const face = st.cards.filter((c) => CARD[c.id]?.deck === 'adventure' || CARD[c.id]?.deck === 'dungeon');
    if (face.length) {
      const v = yield* g.ask(p.seat, 'choice', '哲学家：可以弃掉格上一张不想遭遇的牌，再抽一张替换（必须遭遇）', [
        { v: 'keep', label: '不换', rate: 0 },
        ...face.map((c) => ({ v: String(c.uid), label: `弃掉【${cardName(c.id)}】`, rate: cardThreat(g, p, c) })),
      ]);
      const c = face.find((x) => String(x.uid) === v);
      if (c) {
        st.cards = st.cards.filter((x) => x !== c);
        g.discard(c);
        const r = g.drawAdventure(g.deckFor(p));
        if (r) {
          g.log(`${p.name} 换掉【${cardName(c.id)}】，抽到【${cardName(r.id)}】`, { kind: 'card', seat: p.seat, card: r.id });
          if (!(yield* relocate(g, p, r))) st.cards.push(r);
        }
      }
    }
  }
  const enc = (c: CardInst) => CARD[c.id]?.enc ?? 0;
  const type = (c: CardInst) => CARD[c.id]?.type;
  // 1. 事件，以及必须带走的随从（老妖婆、骚灵）
  for (const c of st.cards.filter((x) => enc(x) === 1)) {
    if (!st.cards.includes(c) || !alive(p)) continue;
    g.s.focus = c.id;
    const rest = st.cards.some((x) => x !== c);
    if (type(c) === 'enemy') yield* fightGroup(g, p, [c], CARD[c.id].sub === 'spirit' || CARD[c.id].sub === 'cultist', ctx);
    else yield* resolveEvent(g, p, c, rest);
  }
  // 2. 敌人：同一编号的合为一体
  for (const n of [2, 3]) {
    const group = st.cards.filter((x) => type(x) === 'enemy' && enc(x) === n);
    if (!group.length) continue;
    // 只有技巧值的敌人（黑暗精灵等）用灵能战斗，单独结算
    const mind = group.filter((x) => CARD[x.id].craft !== undefined && CARD[x.id].str === undefined && !CARD[x.id].either);
    const body = group.filter((x) => !mind.includes(x));
    if (n === 2) {
      if (body.length) yield* fightGroup(g, p, body, false, ctx);
      if (mind.length) yield* fightGroup(g, p, mind.filter((x) => st.cards.includes(x)), true, ctx);
    } else yield* fightGroup(g, p, group, true, ctx);
  }
  // 3. 陌生人
  for (const c of st.cards.filter((x) => type(x) === 'stranger')) {
    if (!st.cards.includes(c)) continue;
    g.s.focus = c.id;
    yield* resolveStranger(g, p, c);
  }
  // 4. 拿取物品、随从、金币
  if (!ctx.blocked) yield* pickup(g, p);
  // 5. 地点
  for (const c of st.cards.filter((x) => type(x) === 'place')) {
    if (!st.cards.includes(c)) continue;
    g.s.focus = c.id;
    yield* resolvePlace(g, p, c);
  }
  g.s.focus = undefined;
}

export function* fightGroup(g: Game, p: Player, group: CardInst[], psychic: boolean, ctx: EncCtx): Gen {
  const st = g.s.spaces[p.space];
  let fighters = [...group];
  // 吟游诗人：动物和龙不会攻击他；可以选择攻击或魅惑动物
  if (isChar(p, 'minstrel') && !psychic) {
    for (const c of group.filter((x) => CARD[x.id].sub === 'animal' || CARD[x.id].sub === 'dragon')) {
      const animal = CARD[c.id].sub === 'animal';
      const opts: Option[] = [{ v: 'attack', label: `攻击${cardName(c.id)}`, rate: 0 }, { v: 'leave', label: '不理它', rate: 0.1 }];
      if (animal) opts.splice(1, 0, { v: 'charm', label: `魅惑${cardName(c.id)}（掷骰大于 ${enemyValue(c)}）`, rate: (6 - enemyValue(c)) / 6 });
      const v = yield* g.ask(p.seat, 'choice', `${cardName(c.id)}不会攻击吟游诗人`, opts, { card: c.id });
      if (v === 'attack') continue;
      fighters = fighters.filter((x) => x !== c);
      if (v === 'charm') {
        const [d] = yield* g.roll(p, 1, '魅惑', { rate: (x) => (x[0] > enemyValue(c) ? 1 : -1) });
        if (d > enemyValue(c)) {
          st.cards = st.cards.filter((x) => x !== c);
          c.charmed = true;
          p.followers.push(c);
          g.log(`${p.name} 魅惑了${cardName(c.id)}，它成了随从`, { seat: p.seat, card: c.id });
          continue;
        }
        g.log('魅惑失败', { seat: p.seat });
      }
      ctx.blocked = true;
    }
  }
  // 强盗：付 1 金币就不攻击
  for (const c of fighters.filter((x) => x.id === 'bandit')) {
    if (p.gold < 1) continue;
    if (yield* g.yesNo(p.seat, '强盗：付 1 金币他就不攻击你', '付 1 金币', '跟他打', [0.1, 0], { card: c.id })) {
      p.gold--;
      g.log(`${p.name} 给了强盗 1 金币`, { seat: p.seat });
      fighters = fighters.filter((x) => x !== c);
    }
  }
  // 牧师 / 十字架：直接消灭灵体
  if (psychic && (isChar(p, 'priest') || (hasObj(p, 'cross') && magicUsable(g.s, ctx)))) {
    const ok = yield* g.yesNo(p.seat, `直接消灭${fighters.map((c) => cardName(c.id)).join('、')}（不进行灵能战斗，不能留作战利品）？`, '消灭', '正常战斗', [0.8, 0]);
    if (ok) {
      for (const c of fighters) {
        st.cards = st.cards.filter((x) => x !== c);
        g.discard(c);
        g.log(`${p.name} 消灭了${cardName(c.id)}`, { seat: p.seat, card: c.id });
        if (isChar(p, 'priest')) yield* g.gainSpell(p, 1);
        if (p.quest) p.quest.kills = (p.quest.kills ?? 0) + 1;
      }
      return;
    }
  }
  // 放逐卷轴：把一个敌人连同卷轴一起弃掉
  const scroll = p.objects.find((o) => o.id === 'scroll_of_exile');
  if (scroll && magicUsable(g.s) && fighters.length) {
    const v = yield* g.ask(p.seat, 'choice', '放逐卷轴：要放逐一个敌人吗？', [
      { v: 'no', label: '不用', rate: 0 },
      ...fighters.map((c) => ({ v: String(c.uid), label: `放逐${cardName(c.id)}`, rate: (enemyValue(c) - (psychic ? craft(g.s, p) : strength(g.s, p, { battle: true }))) / 4 })),
    ]);
    const c = fighters.find((x) => String(x.uid) === v);
    if (c) {
      fighters = fighters.filter((x) => x !== c);
      st.cards = st.cards.filter((x) => x !== c);
      g.discard(c);
      p.objects = p.objects.filter((o) => o !== scroll);
      g.discard(scroll);
      g.log(`${cardName(c.id)}被放逐了`, { seat: p.seat });
    }
  }
  // 扩展包敌人：战斗前的特殊处理（逃跑、陷阱、回避检定……）
  for (const c of [...fighters]) {
    const rule = REG.enemy[c.id];
    if (rule?.before && (yield* rule.before(g, p, c, { name: cardName(c.id), value: enemyValue(c), psychic })) === 'skip') fighters = fighters.filter((x) => x !== c);
  }
  if (!fighters.length) return;
  g.s.focus = fighters[0].id;
  // 可选力量或技巧作战的敌人
  if (fighters.length === 1 && CARD[fighters[0].id].either) {
    const d = CARD[fighters[0].id];
    psychic = (yield* g.ask(p.seat, 'choice', `${d.name}：用力量还是技巧与它作战？`, [
      { v: 'str', label: `力量（你 ${strength(g.s, p, { battle: true })} 对 ${d.str}）`, rate: (strength(g.s, p, { battle: true }) - d.str!) / 5 },
      { v: 'craft', label: `技巧（你 ${craft(g.s, p, { psychic: true })} 对 ${d.craft}）`, rate: (craft(g.s, p, { psychic: true }) - d.craft!) / 5 },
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
  const r = yield* fightCreature(g, p, { name, value, psychic, cards: fighters, dragon: fighters.some((c) => CARD[c.id].sub === 'dragon'), spirit: fighters.some((c) => CARD[c.id].sub === 'spirit'), rule }, { ...ctx, noEvade: ctx.noEvade || rule?.noEvade });
  if (r === 'evade') return;
  if (r !== 'win') throw new EndTurn('战败');
  for (const c of fighters) {
    st.cards = st.cards.filter((x) => x !== c);
    const er = REG.enemy[c.id];
    if (g.s.ext.wandKill) {
      g.discard(c);
      continue;
    }
    if (er?.onKill) yield* er.onKill(g, p, c);
    else if (er?.noTrophy) g.discard(c);
    else yield* keepTrophy(g, p, c, psychic);
  }
  delete g.s.ext.wandKill;
  if (p.quest) p.quest.kills = (p.quest.kills ?? 0) + fighters.length;
}

/** 杀死敌人后：留作战利品，或（食尸鬼）复活成随从 */
export function* keepTrophy(g: Game, p: Player, c: CardInst, psychic: boolean): Gen {
  p.trophies.push(c);
  if (!psychic && isChar(p, 'ghoul')) {
    const raise = yield* g.yesNo(p.seat, `把${cardName(c.id)}复活成随从（之后可为一场战斗 +${enemyValue(c)}），还是留作战利品？`, '复活为随从', '留作战利品', [enemyValue(c) >= 4 ? 0.4 : 0, 0.2]);
    if (raise) {
      c.raised = true;
      p.trophies = p.trophies.filter((x) => x !== c);
      p.followers.push(c);
      g.log(`${p.name} 复活了${cardName(c.id)}`, { seat: p.seat, card: c.id });
      return;
    }
  }
}

/** 拿取格上的物品、随从、金币 */
export function* pickup(g: Game, p: Player): Gen {
  const st = g.s.spaces[p.space];
  for (;;) {
    const items = st.cards.filter((c) => {
      const t = CARD[c.id]?.type;
      return (t === 'object' || t === 'magic' || t === 'follower') && !p.ditched.includes(c.uid) && !c.jailed && c.id !== 'cursed_by_a_hag' && c.id !== 'poltergeist';
    });
    const opts: Option[] = [];
    if (st.gold > 0) opts.push({ v: 'gold', label: `拿走 ${st.gold} 金币`, rate: 1 });
    for (const c of items) {
      if (!canOwn(p, c.id)) continue;
      if (kindOf(c.id) === 'mercenary' && p.gold < 1) continue;
      if (CARD[c.id].type === 'follower' && hasFol(p, 'cursed_by_a_hag')) continue;
      if (c.id === 'familiar' && p.lives <= 1) continue;
      const label = kindOf(c.id) === 'mercenary' ? '付 1 金币雇佣【雇佣兵】' : c.id === 'familiar' ? '失去 1 条生命收下【魔宠】' : `拿走【${cardName(c.id)}】`;
      opts.push({ v: String(c.uid), label, rate: itemValue(g, p, c) });
    }
    if (!opts.length) return;
    opts.push({ v: 'done', label: '不拿了', rate: 0 });
    const v = yield* g.ask(p.seat, 'take', `${spaceName(p.space)}上有可以拿的东西`, opts, { spaces: [p.space] });
    if (v === 'done') return;
    if (v === 'gold') {
      g.gainGold(p, st.gold);
      st.gold = 0;
      continue;
    }
    const c = items.find((x) => String(x.uid) === v)!;
    if (kindOf(c.id) === 'mercenary') {
      p.gold--;
      g.log(`${p.name} 付 1 金币雇佣了雇佣兵`, { seat: p.seat });
    }
    if (c.id === 'familiar') {
      st.cards = st.cards.filter((x) => x !== c);
      p.followers.push(c);
      yield* g.loseLife(p, 1, '收下魔宠');
      if (!alive(p)) return;
      p.followers = p.followers.filter((x) => x !== c);
    }
    st.cards = st.cards.filter((x) => x !== c);
    yield* g.give(p, c);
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
  let v = base[k] ?? 0.2;
  if (['sword', 'axe', 'holy_lance', 'runesword'].includes(k) && (isChar(p, 'monk') || isChar(p, 'priest'))) v = 0.05;
  if (['armour', 'shield', 'helmet'].includes(k) && isChar(p, 'monk')) v = 0.05;
  if (k === 'talisman' && p.objects.some((o) => kindOf(o.id) === 'talisman')) v = 0.1;
  return full ? v - 0.4 : v;
}

// =====================================================================
// 格子效果（外域、中域的非抽牌格）
// =====================================================================

function* spaceEffect(g: Game, p: Player, kind: string): Gen {
  const s = g.s;
  switch (kind) {
    case 'village': return yield* village(g, p);
    case 'city': return yield* city(g, p);
    case 'graveyard': {
      if (p.align === 'good') {
        if (hasObj(p, 'cross') && magicUsable(s)) g.log('十字架保护了你');
        else yield* g.loseLife(p, 1, '墓地');
      } else if (p.align === 'neutral') yield* payRestore(g, p, 'fate');
      else {
        const v = yield* g.ask(p.seat, 'choice', '墓地（邪恶）', [
          { v: 'fate', label: '免费恢复命运至命运值', rate: (fateValue(p) - p.fate) / 3 },
          { v: 'pray', label: '祈祷（掷 1 骰：5 获得 1 命运，6 获得 1 法术）', rate: 0.15 },
        ]);
        if (v === 'fate') g.replenishFate(p);
        else yield* pray(g, p, 'graveyard');
      }
      return;
    }
    case 'chapel': {
      if (p.align === 'evil') {
        if (hasObj(p, 'cross') && magicUsable(s)) g.log('十字架保护了你');
        else yield* g.loseLife(p, 1, '礼拜堂');
      } else if (p.align === 'neutral') yield* payRestore(g, p, 'life');
      else {
        const v = yield* g.ask(p.seat, 'choice', '礼拜堂（善良）', [
          { v: 'heal', label: '免费治疗至生命值', rate: (lifeValue(p) - p.lives) / 3 },
          { v: 'pray', label: '祈祷（掷 1 骰：5 获得 1 生命，6 获得 1 法术）', rate: 0.15 },
        ]);
        if (v === 'heal') g.heal(p);
        else yield* pray(g, p, 'chapel');
      }
      return;
    }
    case 'crags': {
      if (mayNotRoll(p, 'crags') && !(yield* g.yesNo(p.seat, '峭壁：你可以不掷骰', '掷骰', '不掷（安全）', [-0.2, 0.1]))) return;
      const [d] = yield* g.roll(p, 1, '峭壁', { rate: (x) => [0, -0.6, -0.8, -0.8, 0.1, 0.1, 0.8][x[0]] });
      if (d === 1) {
        const r = yield* fightCreature(g, p, { name: '灵体', value: 4, psychic: true }, {});
        if (r === 'lose' || r === 'tie') throw new EndTurn();
      } else if (d <= 3) {
        g.log(`${p.name} 迷路了，失去下一回合`, { seat: p.seat });
        p.miss++;
      } else if (d === 6) {
        g.log('一位野蛮人领你走出峭壁');
        g.gainStr(p, 1);
      } else g.log('平安无事');
      return;
    }
    case 'forest': {
      if (mayNotRoll(p, 'forest') && !(yield* g.yesNo(p.seat, '森林：你可以不掷骰', '掷骰', '不掷（安全）', [-0.2, 0.1]))) return;
      const [d] = yield* g.roll(p, 1, '森林', { rate: (x) => [0, -0.5, -0.8, -0.8, 0.1, 0.1, 0.8][x[0]] });
      if (d === 1) {
        const r = yield* fightCreature(g, p, { name: '山贼', value: 4, psychic: false }, {});
        if (r === 'lose' || r === 'tie') throw new EndTurn();
      } else if (d <= 3) {
        g.log(`${p.name} 迷路了，失去下一回合`, { seat: p.seat });
        p.miss++;
      } else if (d === 6) {
        g.log('一位游侠领你走出森林');
        yield* g.gainCraft(p, 1);
      } else g.log('平安无事');
      return;
    }
    case 'tavern': {
      let [d] = yield* g.roll(p, 1, '酒馆', { rate: (x) => [0, -0.8, -0.3, -0.3, 0.3, 0.3, 0.2][x[0]] });
      if (isChar(p, 'swashbuckler') && d < 6 && (yield* g.yesNo(p.seat, `酒馆掷出 ${d}，剑客可以 +1`, `+1（${d + 1}）`, `保持 ${d}`, [[0, -0.8, -0.3, -0.3, 0.3, 0.3, 0.2][d + 1], [0, -0.8, -0.3, -0.3, 0.3, 0.3, 0.2][d]]))) d++;
      if (d === 1) {
        g.log(`${p.name} 喝得烂醉，失去一回合`, { seat: p.seat });
        p.miss++;
      } else if (d === 2) {
        g.log('喝醉了，和一个农夫打了起来');
        const r = yield* fightCreature(g, p, { name: '农夫', value: 3, psychic: false }, {});
        if (r === 'lose' || r === 'tie') throw new EndTurn();
      } else if (d === 3) {
        g.log('赌钱输了');
        g.loseGold(p, 1);
      } else if (d === 4) {
        g.log('赌钱赢了');
        g.gainGold(p, 1);
      } else if (d === 5) {
        p.next = 'teleport';
        g.log('一位巫师答应下回合把你传送到本区域任意一格');
      } else {
        p.next = 'ferry';
        g.log('一位船夫答应下回合送你去神殿');
      }
      return;
    }
    case 'black_knight': {
      const opts: Option[] = [{ v: 'life', label: '失去 1 条生命', rate: -0.6 }];
      if (p.gold > 0) opts.unshift({ v: 'gold', label: '付 1 金币', rate: -0.2 });
      const v = opts.length > 1 ? yield* g.ask(p.seat, 'choice', '黑骑士：接受一项惩罚', opts) : 'life';
      if (v === 'gold') g.loseGold(p, 1);
      else yield* g.loseLife(p, 1, '黑骑士');
      return;
    }
    case 'chasm': {
      if (mayNotRoll(p, 'chasm') && !(yield* g.yesNo(p.seat, '深渊：你可以不掷骰', '掷骰', '不掷（安全）', [p.followers.some((f) => f.id === 'cursed_by_a_hag' || f.id === 'poltergeist') ? 0.2 : -0.3, 0.1]))) return;
      const [d] = yield* g.roll(p, 1, '深渊', { rate: (x) => (x[0] <= 2 ? -1 : 0.3) });
      if (d <= 2) yield* g.loseLife(p, 1, '跌入深渊');
      for (const f of [...p.followers]) {
        const fd = g.d6();
        g.log(`为${cardName(f.id)}掷骰：${fd}`, { kind: 'roll', seat: p.seat, dice: [fd] });
        if (fd <= 2) {
          p.followers = p.followers.filter((x) => x !== f);
          g.discard(f);
          g.log(`${cardName(f.id)}跌入深渊`, { seat: p.seat });
        }
      }
      yield* g.fixObjects(p);
      yield* g.fixSpells(p);
      return;
    }
    case 'warlock': return yield* warlock(g, p);
    case 'temple': return yield* pray(g, p, 'temple');
    case 'castle': {
      const royal = p.followers.find((f) => kindOf(f.id) === 'prince' || kindOf(f.id) === 'princess');
      if (royal && p.lives < lifeValue(p)) g.heal(p, 2);
      if (p.lives < lifeValue(p)) yield* payRestore(g, p, 'life');
      for (const f of p.followers.filter((x) => kindOf(x.id) === 'prince' || kindOf(x.id) === 'princess')) {
        if (yield* g.yesNo(p.seat, `把${cardName(f.id)}送回城堡换 3 金币？`, '换 3 金币', '留着', [0.1, 0])) {
          p.followers = p.followers.filter((x) => x !== f);
          g.discard(f);
          g.gainGold(p, 3);
        }
      }
      return;
    }
  }
}

/** 花金币恢复生命（1 金币 1 条）或命运 */
function* payRestore(g: Game, p: Player, what: 'life' | 'fate', max = 99): Gen {
  const missing = Math.min(max, what === 'life' ? lifeValue(p) - p.lives : fateValue(p) - p.fate);
  const n = Math.min(missing, p.gold);
  if (n <= 0) {
    g.log(what === 'life' ? '不需要治疗或付不起钱' : '不需要恢复命运或付不起钱', { seat: p.seat });
    return;
  }
  const opts: Option[] = [];
  for (let i = n; i >= 0; i--) opts.push({ v: String(i), label: i ? `花 ${i} 金币${what === 'life' ? '治疗' : '恢复'} ${i} 点` : '不花钱', rate: i === n ? 0.5 : i === 0 ? 0 : 0.2 });
  const v = Number(yield* g.ask(p.seat, 'buy', what === 'life' ? '治疗：每条生命 1 金币' : '恢复命运：每点 1 金币', opts));
  if (!v) return;
  p.gold -= v;
  if (what === 'life') g.heal(p, v);
  else g.replenishFate(p, v);
}

/** 祈祷：礼拜堂 / 墓地 1 骰，神殿 2 骰。武僧、牧师可以 +1。 */
export function* pray(g: Game, p: Player, where: 'chapel' | 'graveyard' | 'temple'): Gen {
  const n = where === 'temple' ? 2 : 1;
  const bonus = isChar(p, 'monk') || isChar(p, 'priest') || (p.objects.some((o) => o.id === 'anointed_robe') && magicUsable(g.s));
  const knight = isChar(p, 'knight');
  const val = (sum: number) => {
    if (where !== 'temple') return sum >= 5 ? 0.8 : 0;
    return ({ 2: -1, 3: -0.7, 4: -0.4, 5: -0.8, 6: 0.5, 7: 0.5, 8: 0.5, 9: 0.5, 10: 0.7, 11: 0.6, 12: 0.8 } as Record<number, number>)[Math.min(12, sum)] ?? 0.8;
  };
  const dice = yield* g.roll(p, n, '祈祷', { rate: (d) => val(d.reduce((a, b) => a + b, 0) + (bonus ? 1 : 0)) });
  let sum = dice.reduce((a, b) => a + b, 0);
  if (bonus) {
    const plus = where !== 'temple' || (yield* g.yesNo(p.seat, `祈祷结果 ${sum}，要 +1 吗？`, `+1（${sum + 1}）`, `保持 ${sum}`, [val(sum + 1), val(sum)]));
    if (plus && sum < 12) {
      sum++;
      g.log(`虔诚的信仰让结果 +1：${sum}`, { seat: p.seat });
    }
  }
  if (knight) {
    const add = Number(yield* g.ask(p.seat, 'choice', `祈祷结果 ${sum}，骑士可以加 0–2`, [0, 1, 2].map((k) => ({ v: String(k), label: k ? `+${k}（${Math.min(12, sum + k)}）` : `保持 ${sum}`, rate: val(Math.min(12, sum + k)) }))));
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
          g.log('没有随从可失去');
          break;
        }
        const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(p.seat, 'drop', '失去一名随从', list.map((f) => ({ v: String(f.uid), label: cardName(f.id) })));
        const f = list.find((x) => String(x.uid) === v)!;
        p.followers = p.followers.filter((x) => x !== f);
        g.discard(f);
        g.log(`${p.name} 失去了随从${cardName(f.id)}`, { seat: p.seat });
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
        if (!t) g.log('护符已经没有了');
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
  const canSmith = BLACKSMITH.some(([id, price]) => s.purchase[id] > 0 && (p.gold >= price || isChar(p, 'thief')));
  const canHeal = p.gold >= 1 && p.lives < lifeValue(p);
  const opts: Option[] = [];
  if (canSmith) opts.push({ v: 'smith', label: '铁匠：购买装备', rate: 0.4 });
  if (canHeal) opts.push({ v: 'healer', label: '治疗师：1 金币治疗 1 条生命', rate: (lifeValue(p) - p.lives) / 3 });
  opts.push({ v: 'mystic', label: '神秘人（掷 1 骰）', rate: 0.15 });
  const v = opts.length > 1 ? yield* g.ask(p.seat, 'choice', '村庄：拜访铁匠、治疗师或神秘人', opts) : 'mystic';
  if (v === 'smith') yield* shop(g, p, BLACKSMITH, '铁匠');
  else if (v === 'healer') yield* payRestore(g, p, 'life');
  else {
    const hag = p.followers.find((f) => f.id === 'cursed_by_a_hag');
    const [d] = yield* g.roll(p, 1, '神秘人', { rate: (x) => [0, p.align === 'evil' ? 0 : -0.4, 0, 0, p.align === 'good' ? 0 : 0.1, 0.6, 0.6][x[0]] });
    if (d === 1) g.setAlign(p, 'evil');
    else if (d === 4) g.setAlign(p, 'good');
    else if (d === 5) yield* g.gainCraft(p, 1);
    else if (d === 6) yield* g.gainSpell(p, 1);
    else g.log('神秘人没有理你');
    if (hag && p.followers.includes(hag) && (yield* g.yesNo(p.seat, '拜访过神秘人，可以甩掉老妖婆了', '甩掉老妖婆', '留着', [1, -1]))) {
      p.followers = p.followers.filter((f) => f !== hag);
      g.discard(hag);
      g.log(`${p.name} 甩掉了老妖婆`, { seat: p.seat });
    }
  }
  if (isChar(p, 'thief') && v !== 'smith') yield* thiefFreebie(g, p);
}

/** 盗贼：在村庄、集市、集市日免费拿一张购买牌 */
export function* thiefFreebie(g: Game, p: Player): Gen {
  const s = g.s;
  const ids = Object.keys(s.purchase).filter((id) => s.purchase[id] > 0);
  if (!ids.length) return;
  const v = yield* g.ask(p.seat, 'buy', '盗贼：从购买牌堆免费拿一张', [
    ...ids.map((id) => ({ v: id, label: cardName(id), rate: itemValue(g, p, g.inst(id)) })),
    { v: 'none', label: '不拿', rate: 0 },
  ]);
  if (v === 'none') return;
  const c = g.takePurchase(v);
  if (c) yield* g.give(p, c);
}

/** 商店：按价格购买购买牌（铁匠、集市、集市日） */
export function* shop(g: Game, p: Player, list: [string, number][], who: string): Gen {
  const s = g.s;
  let freebie = isChar(p, 'thief');
  for (;;) {
    const opts: Option[] = [];
    for (const [id, price] of list) {
      if (!s.purchase[id]) continue;
      if (freebie) opts.push({ v: 'free:' + id, label: `免费拿【${cardName(id)}】（盗贼）`, rate: itemValue(g, p, { uid: 0, id }) });
      if (p.gold >= price) opts.push({ v: id, label: `买【${cardName(id)}】${price} 金币`, rate: itemValue(g, p, { uid: 0, id }) - price * 0.15 });
    }
    if (!opts.length) return;
    opts.push({ v: 'done', label: '不买了', rate: 0 });
    const v = yield* g.ask(p.seat, 'buy', `${who}`, opts);
    if (v === 'done') return;
    const free = v.startsWith('free:');
    const id = free ? v.slice(5) : v;
    const c = g.takePurchase(id);
    if (!c) continue;
    if (free) freebie = false;
    else p.gold -= list.find((x) => x[0] === id)![1];
    yield* g.give(p, c);
  }
}

function* city(g: Game, p: Player): Gen {
  const canDoc = p.gold >= 1 && p.lives < lifeValue(p);
  const canAlch = p.objects.length > 0;
  const opts: Option[] = [];
  if (canDoc) opts.push({ v: 'doctor', label: '医生：1 金币治疗 1 条生命（至多 2 条）', rate: (lifeValue(p) - p.lives) / 3 });
  if (canAlch) opts.push({ v: 'alchemist', label: '炼金师：把物品换成金币', rate: -0.2 });
  opts.push({ v: 'enchantress', label: '女魔法师（掷 1 骰）', rate: 0.1 });
  const v = opts.length > 1 ? yield* g.ask(p.seat, 'choice', '城市：拜访医生、炼金师或女魔法师', opts) : 'enchantress';
  if (v === 'doctor') yield* payRestore(g, p, 'life', 2);
  else if (v === 'alchemist') yield* sellObjects(g, p, '炼金师', true);
  else {
    const [d] = yield* g.roll(p, 1, '女魔法师', { rate: (x) => [0, -1, -0.3, -0.3, 0.5, 0.5, 0.6][x[0]] });
    if (d === 1) g.toadify(p);
    else if (d === 2) g.loseStr(p, 1);
    else if (d === 3) yield* g.loseCraft(p, 1);
    else if (d === 4) yield* g.gainCraft(p, 1);
    else if (d === 5) g.gainStr(p, 1);
    else yield* g.gainSpell(p, 1);
  }
}

// ---------- 术士任务 ----------

/** 基础版掷骰任务表：骰点 → 任务 id（与收割者的任务卡共用一套判定） */
const ROLL_QUESTS = ['', 'q_life', 'q_enemy', 'q_follower', 'q_magic', 'q_gold3', 'q_gold2'];
const QUEST_TEXT: Record<string, string> = {
  q_life: '夺取另一名角色 1 条生命', q_enemy: '杀死 1 个敌人', q_follower: '交付 1 名随从', q_magic: '交付 1 件魔法物品',
  q_gold3: '交付 3 金币', q_gold2: '交付 2 金币', q_spell: '交付 1 个法术', q_fate: '交付 1 点命运',
  q_trophy_str: '交付合计 5 点力量的战利品', q_trophy_craft: '交付合计 5 点技巧的战利品', q_city: '前往城市', q_glade: '前往诅咒林地',
};
export const questText = (id: string) => QUEST_TEXT[id] ?? id;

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
  const cards = g.s.options.variants.includes('quests');
  if (cards && !g.s.quests.length) {
    g.log('术士的任务卡已经全部完成了');
    return;
  }
  const how = cards ? '从任务卡里挑一张' : '掷 1 骰决定任务';
  if (!(yield* g.yesNo(p.seat, `术士洞穴：要接受任务吗？（${how}，完成后获得护符；未完成前不能打开威能之门）`, '接受任务', '不接', [p.objects.some((o) => kindOf(o.id) === 'talisman') ? -0.5 : 0.5, 0]))) return;
  let id: string;
  if (cards) {
    id = yield* g.ask(p.seat, 'choice', '挑选一张任务卡', g.s.quests.map((q) => ({ v: q, label: questText(q), rate: questRate(g, p, q) })));
    g.s.quests = g.s.quests.filter((q) => q !== id);
  } else {
    const [d] = yield* g.roll(p, 1, '术士任务', { rate: (x) => [0, -0.3, 0.2, 0, 0, -0.2, 0.2][x[0]] });
    id = ROLL_QUESTS[d];
  }
  p.quest = { id, kills: 0 };
  g.log(`${p.name} 接受任务：${questText(id)}`, { kind: 'warn', seat: p.seat });
  yield* questCheck(g, p);
}

/** 交付一张卡（随从 / 魔法物品 / 法术） */
function* deliver(g: Game, p: Player, list: CardInst[], what: string, from: 'followers' | 'objects' | 'spells'): Gen<boolean> {
  if (!list.length) return false;
  const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(p.seat, 'drop', `任务：交付一${what}`, list.map((x) => ({ v: String(x.uid), label: cardName(x.id) })));
  const c = list.find((x) => String(x.uid) === v)!;
  p[from] = p[from].filter((x) => x !== c);
  g.discard(c);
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
    g.discard(c);
  }
  return true;
}

/** 能完成任务时必须立即完成：交付后被传送回术士洞穴，获得护符，回合结束 */
export function* questCheck(g: Game, p: Player): Gen {
  const q = p.quest;
  if (!q || !alive(p)) return;
  let ok = false;
  const custom = REG.quest[q.id];
  if (custom) ok = custom.check ? custom.check(g, p) : custom.deliver ? yield* custom.deliver(g, p) : false;
  else switch (q.id) {
    case 'q_life': ok = !!q.lifeTaken; break;
    case 'q_enemy': ok = (q.kills ?? 0) > 0; break;
    case 'q_follower': ok = yield* deliver(g, p, p.followers.filter((x) => x.id !== 'cursed_by_a_hag' && x.id !== 'poltergeist' && x.id !== 'jester'), '名随从', 'followers'); break;
    case 'q_magic': ok = yield* deliver(g, p, p.objects.filter((x) => CARD[x.id].type === 'magic'), '件魔法物品', 'objects'); break;
    case 'q_spell': ok = yield* deliver(g, p, p.spells, '个法术', 'spells'); break;
    case 'q_gold3': case 'q_gold2': {
      const need = q.id === 'q_gold3' ? 3 : 2;
      if (p.gold >= need) {
        p.gold -= need;
        ok = true;
      }
      break;
    }
    case 'q_fate':
      if (p.fate >= 1) {
        p.fate--;
        ok = true;
      }
      break;
    case 'q_trophy_str': ok = yield* deliverTrophies(g, p, 'str'); break;
    case 'q_trophy_craft': ok = yield* deliverTrophies(g, p, 'craft'); break;
    case 'q_city': ok = p.space === 'o12'; break;
    case 'q_glade': ok = p.space === 'm4'; break;
  }
  if (!ok) return;
  p.quest = null;
  g.log(`${p.name} 完成了术士的任务！`, { kind: 'warn', seat: p.seat });
  g.moveTo(p, 'm8', '被术士传送');
  const t = g.takeTalisman();
  if (t) yield* g.give(p, t);
  else g.log('护符已经没有了');
  throw new EndTurn('任务完成');
}

// =====================================================================
// 内域
// =====================================================================

function* innerSpace(g: Game, p: Player, kind: string): Gen {
  const s = g.s;
  const st = p.inner ?? (p.inner = { done: false });
  const hermit = s.spaces[p.space].cards.find((c) => c.id === 'hermit');
  if (hermit) yield* hermitVisit(g, p, hermit);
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
      const r = dice.reduce((a, b) => a + b, 0) - attr - (tool ? 2 : 0);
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
        ]);
        if (v === 'no') break;
        const f = fols.find((x) => String(x.uid) === v)!;
        p.followers = p.followers.filter((x) => x !== f);
        g.discard(f);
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
        const r = yield* fightCreature(g, p, { name: `坑魔（剩 ${st.pits} 只）`, value: 4, psychic: false, inner: true }, { noEvade: true });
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
      const r = yield* fightCreature(g, p, { name: `狼人（力量 ${st.werewolf}）`, value: st.werewolf, psychic: false, inner: true }, { noEvade: true });
      if (r === 'win') st.done = true;
      return;
    }
    case 'death': {
      const mine = yield* g.roll(p, 2, '与死神掷骰', { rate: (d) => (d[0] + d[1] - 7) / 5 });
      const death = [g.d6(), g.d6()];
      const a = mine[0] + mine[1];
      const b = death[0] + death[1];
      g.log(`死神掷出 ${death.join('、')}：你 ${a} 对 死神 ${b}`, { kind: 'roll', dice: death });
      if (a > b) {
        st.done = true;
        g.log(`${p.name} 赢了死神，下回合可以继续前进`, { seat: p.seat });
      } else if (a < b) yield* g.loseLife(p, 1, '输给死神');
      else g.log('平局，下回合再与死神掷骰');
      return;
    }
  }
}

export { OUTER, MIDDLE, canCastNow, pickSpace };
