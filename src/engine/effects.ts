// 冒险牌效果：事件、怪客、地点。
import { CARD, MIDDLE, OUTER, SPACE } from '../data';
import { EndTurn, Moved, type Game, type Gen, canCastNow, cardName, castSpell, spaceName } from './game';
import { alive, canOwn, craft, fateValue, hasFol, hasObj, isChar, kindOf, lifeValue, magicUsable, regionOf, spellLimit, strength } from './stats';
import type { CardInst, Option, Player } from './types';
import { ALIGN_ZH, type Alignment } from './types';
import { fightCreature } from './combat';
import { shop, thiefFreebie } from './encounter';
import { pickSpace, regionSpaces } from './turn';
import { REG } from './registry';

const MARKET: [string, number][] = [['p_sword', 1], ['p_helmet', 1], ['p_water_bottle', 1], ['p_shield', 2], ['p_mule', 2], ['p_raft', 3]];

function removeFrom(g: Game, p: Player, c: CardInst) {
  const st = g.s.spaces[p.space];
  st.cards = st.cards.filter((x) => x !== c);
}

/** AI 用：一张冒险类牌被抽到有多好（物品、随从好，敌人坏） */
export function cardAppeal(id: string): number {
  const t = CARD[id]?.type;
  return ['object', 'magic', 'follower'].includes(t) ? 0.5 : t === 'enemy' ? -0.3 : t === 'event' ? -0.1 : 0.1;
}

/** 查看牌堆顶 n 张，按自选顺序放回（预卜术、龙语者）。list 末尾是牌堆顶；从上往下逐张选，rate 给 AI 估计这张被抽到的好坏 */
export function* arrangeTop(g: Game, p: Player, list: string[], n: number, what: string, rate: (id: string) => number): Gen {
  // 排好之前牌留在牌堆里（不让牌在询问期间悬空），排好后一次换上
  const k = Math.min(n, list.length);
  const top = list.slice(list.length - k).reverse();
  if (!top.length) return;
  g.log(`${what}：牌堆顶 ${top.length} 张是 ${top.map(cardName).join('、')}`, { to: p.seat });
  const order: string[] = [];
  while (new Set(top).size > 1) {
    const ids = [...new Set(top)];
    const v = yield* g.ask(p.seat, 'choice', `${what}：从上往下第 ${order.length + 1} 张放哪一张？`, ids.map((id) => ({ v: id, label: cardName(id), rate: rate(id) })));
    order.push(top.splice(top.indexOf(v), 1)[0]);
  }
  order.push(...top);
  list.splice(list.length - k, k, ...order.reverse());
  g.log(`${p.name} 重新排列了牌堆顶的 ${order.length} 张牌`, { seat: p.seat });
}

/** 失去回合：当前角色立即结束回合；若没有其他牌要遭遇，则改为跳过下一回合 */
export function* missTurn(g: Game, q: Player, rest: boolean): Gen {
  if (q.seat === g.s.active) {
    if (!rest) q.miss++;
    g.log(`${q.name} 失去一回合`, { seat: q.seat });
    throw new EndTurn('失去回合');
  }
  q.miss++;
  g.log(`${q.name} 会失去下一回合`, { seat: q.seat });
}

/** 暂时转变：把 t 的阵营改成 a，2 轮内（包括本回合）有效，到期恢复（到期见圣池包的 turnStart） */
export function applyTempChange(g: Game, t: Player, a: Alignment) {
  const from = t.align;
  t.alignTurn = -1;
  if (g.setAlign(t, a)) g.s.ext[`tempAlign${t.seat}`] = { until: g.s.round + 2, from };
}

/**
 * 德鲁伊 / 德鲁伊法杖“可以随意改变阵营”（每回合一次）、暂时转变（随时施放）：在阵营决定结果的遭遇之前询问
 * （FAQ：抽到影响阵营的事件时可以立刻改阵营）。rate 给出各阵营下这次遭遇的好坏；换阵营要丢下的物品另扣分。各阵营结果都一样时不问。
 */
export function* druidShift(g: Game, p: Player, what: string, rate: (a: Alignment) => number): Gen {
  if (!alive(p)) return;
  const staff = hasObj(p, 'druid_staff') && magicUsable(g.s, {}, p);
  const free = (isChar(p, 'druid') || staff) && p.alignTurn !== g.s.turn;
  const tc = g.castable(p, 'temporary_change') && canCastNow(g, p) ? g.castable(p, 'temporary_change') : undefined;
  if (!free && !tc) return;
  const all: Alignment[] = ['good', 'neutral', 'evil'];
  const score = (a: Alignment) => rate(a) - (a === p.align ? 0 : 0.5 * p.objects.filter((o) => !canOwn({ ...p, align: a }, o.id)).length + 0.05);
  if (all.every((a) => rate(a) === rate(p.align))) return;
  const who = isChar(p, 'druid') && free ? '德鲁伊' : free ? '德鲁伊法杖' : '暂时转变';
  const v = yield* g.ask(p.seat, 'choice', `${who}：结算【${what}】之前，要不要改变阵营？（现在是${ALIGN_ZH[p.align]}${free ? '，每回合只能换一次' : ''}）`, all.map((a) => ({
    v: a === p.align ? a : free ? a : `tc:${a}`,
    label: a === p.align ? `保持${ALIGN_ZH[a]}` : free ? `换成${ALIGN_ZH[a]}阵营` : `施放【暂时转变】换成${ALIGN_ZH[a]}`,
    rate: score(a) - (a !== p.align && !free ? 0.3 : 0),
  })), { resp: { def: p.align, src: isChar(p, 'druid') && free ? 'char:druid' : free ? 'druid_staff' : 'temporary_change' } });
  if (v === p.align) return;
  if (v.startsWith('tc:')) {
    if (yield* castSpell(g, p, tc!)) applyTempChange(g, p, v.slice(3) as Alignment);
    return;
  }
  g.setAlign(p, v as Alignment);
}

const inRegion = (g: Game, region: string) => g.living().filter((q) => regionOf(q.space) === region);

/** 遭遇之前：记下这些牌所属弃牌堆的长度（奇迹之地要从弃牌堆里取回刚弃掉的那张） */
export function pileMarks(g: Game, cards: CardInst[]): number[] {
  return cards.map((c) => g.discardPile(c.id)?.length ?? 0);
}
/** 遭遇完一张（一组）牌之后：扩展钩子（奇迹之地）。回合因此结束 / 角色被移走时也照样询问 */
export function* encountered(g: Game, p: Player, cards: CardInst[], marks: number[]): Gen {
  if (!alive(p)) return;
  for (const h of REG.hooks) if (h.afterEncounter) yield* h.afterEncounter(g, p, cards, marks);
}
/** 包一层：结算 body，然后（含回合因此结束时）触发 encountered */
function* withEncountered(g: Game, p: Player, c: CardInst, body: Gen): Gen {
  const marks = pileMarks(g, [c]);
  try {
    yield* body;
  } catch (e) {
    if (e instanceof EndTurn || e instanceof Moved) yield* encountered(g, p, [c], marks);
    throw e;
  }
  yield* encountered(g, p, [c], marks);
}

export function* resolveEvent(g: Game, p: Player, c: CardInst, rest: boolean): Gen {
  yield* withEncountered(g, p, c, eventBody(g, p, c, rest));
}

function* eventBody(g: Game, p: Player, c: CardInst, rest: boolean): Gen {
  const s = g.s;
  const d = CARD[c.id];
  if (d.type === 'follower') {
    // 老妖婆 / 骚灵：必须带走
    removeFrom(g, p, c);
    // 扩展：另行处理（军阀征召）
    for (const h of REG.hooks) if (h.forcedFollower && (yield* h.forcedFollower(g, p, c))) return;
    if (c.id === 'cursed_by_a_hag') {
      // 先缠上再赶走其他随从：赶走时可能有人提问（高贵者），老妖婆不能悬空
      p.followers.push(c);
      for (const f of p.followers.filter((x) => x !== c)) yield* g.loseFollower(p, f, '老妖婆');
      p.followers = [c];
      g.log(`${p.name} 被老妖婆缠上了，其他随从全都离开了`, { kind: 'warn', seat: p.seat, card: c.id });
      yield* g.fixObjects(p);
      yield* g.fixSpells(p);
    } else if (c.id === 'poltergeist') {
      p.followers.push(c);
      g.log(`${p.name} 被骚灵缠上了，每回合只能走 1 格`, { kind: 'warn', seat: p.seat, card: c.id });
    } else {
      p.followers.push(c);
      g.log(`${p.name} 必须收下【${d.name}】`, { kind: 'warn', seat: p.seat, card: c.id });
      if (REG.onGain[c.id]) yield* REG.onGain[c.id](g, p, c);
    }
    return;
  }
  // 遭遇编号 1 的地点（火墙、闹鬼村落……）：按地点结算，牌留在格上（要弃掉的由效果自己弃）
  if (d.type === 'place' && !REG.event[c.id] && REG.place[c.id]) return yield* resolvePlace(g, p, c);
  removeFrom(g, p, c);
  g.discard(c, p);
  g.log(`事件【${d.name}】`, { kind: 'card', seat: p.seat, card: c.id });
  // 预知（吉普赛人、星盘：任何人抽到的事件；卢格的斗篷：自己遭遇的事件）可以选择不受影响，其他角色照常受影响（D12）。
  // 只影响抽到它的人的事件：他避开就整张不结算；影响其他角色的事件（所有角色 / 本区域的角色……）照常结算，只是避开的人不算在内
  const wide = WIDE_EVENT.test(d.text);
  const harm = eventHarm(d.text);
  const out: number[] = [];
  const seer = isChar(p, 'gypsy') ? 'char:gypsy' : hasObj(p, 'astrolabe') ? 'astrolabe' : hasObj(p, 'lughs_cloak') && magicUsable(g.s, {}, p) ? 'lughs_cloak' : null;
  if (seer && (yield* g.yesNo(p.seat, `${seerName(seer)}预知了【${d.name}】，要不要避开？（只是对你不生效）`, '避开', '照常结算', [harm, 0], { resp: { src: seer, stakes: 'blind' } }))) {
    g.log(`${p.name} 预知了这个事件，没有受到影响`, { seat: p.seat });
    if (!wide) return;
    out.push(p.seat);
  }
  if (wide) for (const q of g.others(p)) {
    const qs = isChar(q, 'gypsy') ? 'char:gypsy' : hasObj(q, 'astrolabe') ? 'astrolabe' : null;
    if (qs && (yield* g.yesNo(q.seat, `${p.name} 抽到了【${d.name}】：${seerName(qs)}要不要避开它？（只是对你不生效）`, '避开', '照常结算', [harm, 0], { resp: { src: qs, stakes: 'blind' } }))) {
      g.log(`${q.name} 预知了这个事件，没有受到影响`, { seat: q.seat });
      out.push(q.seat);
    }
  }
  if (!out.length) return yield* eventEffect(g, p, c, rest);
  // 避开的人这期间不算在“所有角色 / 本区域的角色”里（g.living / g.others 跳过他们）
  const before = g.s.ext.foreseen;
  g.s.ext.foreseen = out;
  try {
    yield* eventEffect(g, p, c, rest);
  } finally {
    if (before === undefined) delete g.s.ext.foreseen;
    else g.s.ext.foreseen = before;
  }
}

/** 影响其他角色的事件（所有角色、本区域的角色……）：预知者避开时其余角色照常结算 */
const WIDE_EVENT = /所有角色|每名角色|其他角色|其他所有|每个角色|所有其他|同一区域.*角色|本区域.*角色|区域内.*角色|所有在|每一名|所有人|其他人/;
/** AI 用：事件对自己大概是坏事（要避开）还是好事（不避开） */
function eventHarm(text: string): number {
  const bad = /失去|弃掉你|弃掉他|弃掉自己|蟾蜍|监狱|杀死|被埋|砸中|奴役/.test(text);
  const good = /获得|恢复|购买|补满|治疗/.test(text);
  return bad ? 0.5 : good ? -0.4 : 0.1;
}
const seerName = (src: string) => (src === 'char:gypsy' ? '吉普赛人' : src === 'lughs_cloak' ? '卢格的斗篷' : '星盘');

function* eventEffect(g: Game, p: Player, c: CardInst, rest: boolean): Gen {
  const s = g.s;
  const d = CARD[c.id];
  if (REG.event[c.id]) return yield* REG.event[c.id](g, p, c, rest);
  const k = kindOf(c.id);
  if (k === 'angel' || k === 'devil') yield* druidShift(g, p, d.name, (a) => (a === 'neutral' ? 0 : (a === 'good') === (k === 'angel') ? 0.5 : -0.6));
  if (k === 'mephistopheles') yield* druidShift(g, p, d.name, (a) => (a === 'evil' ? 0.5 : 0));
  switch (k) {
    case 'angel':
      if (p.align === 'good') g.gainLife(p, 1);
      else if (p.align === 'evil') yield* g.loseLife(p, 1, '天使');
      return;
    case 'devil':
      if (p.align === 'evil') g.gainLife(p, 1);
      else if (p.align === 'good') yield* g.loseLife(p, 1, '魔鬼');
      return;
    case 'blizzard':
      s.blizzard = { seat: p.seat, left: 2 };
      g.log('暴风雪来了：接下来两轮，所有角色每回合只能走 1 格', { kind: 'warn' });
      return;
    case 'book_of_spells':
      yield* g.fillSpells(p);
      return;
    case 'evil_darkness': {
      const hit = g.living().filter((q) => q.align !== 'evil');
      for (const q of hit.filter((x) => x !== p)) yield* missTurn(g, q, rest);
      if (hit.includes(p)) yield* missTurn(g, p, rest);
      return;
    }
    case 'siren':
    case 'storm': {
      const hit = inRegion(g, regionOf(p.space));
      for (const q of hit.filter((x) => x !== p)) yield* missTurn(g, q, rest);
      if (hit.includes(p)) yield* missTurn(g, p, rest);
      return;
    }
    case 'pestilence':
      for (const q of inRegion(g, regionOf(p.space))) yield* g.loseLife(q, 1, '瘟疫');
      return;
    case 'imp': {
      const to = ['o8', 'o22', 'o18', 'o20', 'm2', 'm4'];
      const [r] = yield* g.roll(p, 1, '小恶魔传送', {});
      g.moveTo(p, to[r - 1], '被小恶魔传送');
      throw new Moved(true);
    }
    case 'magical_vortex':
      for (const q of g.living()) {
        // 生魂替身：被要求弃掉全部法术
        if (yield* g.fetchSave(q, `弃掉全部 ${q.spells.length} 个法术`, q.spells.length)) continue;
        for (const sp of q.spells) g.discard(sp);
        q.spells = [];
      }
      g.log('所有角色的法术都被卷走了', { kind: 'warn' });
      return;
    case 'market_day': {
      const order = [...s.players.slice(p.seat), ...s.players.slice(0, p.seat)].filter(alive);
      for (const q of order) {
        if (isChar(q, 'thief')) yield* thiefFreebie(g, q);
        yield* shop(g, q, MARKET, '集市日', false);
      }
      return;
    }
    case 'mephistopheles':
      if (p.align === 'evil') yield* g.gainCraft(p, 1);
      else {
        // 强制转阵营，不受“每回合只能换一次”限制（德鲁伊本回合换过也照转）
        p.alignTurn = -1;
        g.setAlign(p, 'evil');
      }
      return;
    case 'raiders':
      if (p.gold > 0) {
        s.spaces['m10'].gold += p.gold;
        g.log(`劫掠者抢走了 ${p.name} 的 ${p.gold} 金币，藏到了绿洲`, { kind: 'loss', seat: p.seat });
        p.gold = 0;
      }
      return;
  }
}

/** 抽到时就要换地方的牌：幽灵、隐士。返回 true 表示已放到别处 */
export function* relocate(g: Game, p: Player, c: CardInst): Gen<boolean> {
  if (REG.onDraw[c.id]) return yield* REG.onDraw[c.id](g, p, c);
  let to: string[] | null = null;
  if (c.id === 'ghost') to = ['o12', 'o0', 'o2', 'o6', 'm15', 'm12'];
  if (c.id === 'hermit') to = ['i7', 'i0', 'm4', 'm10', 'o8', 'o22'];
  if (!to) return false;
  const r = g.d6();
  const dest = to[r - 1];
  g.log(`${cardName(c.id)}（掷骰 ${r}）出现在${spaceName(dest)}`, { kind: 'roll', dice: [r], card: c.id, space: dest });
  if (dest === p.space) return false;
  g.s.spaces[dest].cards.push(c);
  return true;
}

/** 许愿：法术、金币、力量、智力、生命、命运各 1，或传送到本区域任意一格 */
export function* wish(g: Game, p: Player, who: string): Gen {
  const opts: Option[] = [
    { v: 'str', label: '获得 1 点力量', rate: 0.7 },
    { v: 'craft', label: '获得 1 点智力', rate: 0.65 },
    { v: 'life', label: '获得 1 条生命', rate: p.lives <= 2 ? 0.8 : 0.5 },
    { v: 'fate', label: '获得 1 点命运', rate: 0.3 },
    { v: 'gold', label: '获得 1 金币', rate: 0.3 },
  ];
  if (spellLimit(g.s, p) > p.spells.length) opts.push({ v: 'spell', label: '获得 1 个法术', rate: 0.5 });
  if (regionOf(p.space) !== 'inner') opts.push({ v: 'tp', label: '传送到本区域任意一格', rate: 0.1 });
  const v = yield* g.ask(p.seat, 'choice', `${who}：许一个愿望`, opts);
  if (v === 'str') g.gainStr(p, 1);
  else if (v === 'craft') yield* g.gainCraft(p, 1);
  else if (v === 'life') g.gainLife(p, 1);
  else if (v === 'fate') g.gainFate(p, 1);
  else if (v === 'gold') g.gainGold(p, 1);
  else if (v === 'spell') yield* g.gainSpell(p, 1);
  else {
    const ring = regionSpaces(p.space);
    const dest = yield* pickSpace(g, p, ring.filter((x) => x !== p.space), '传送到哪一格？');
    g.moveTo(p, dest, '被传送');
    throw new Moved(true);
  }
}

/** 拜访怪客 / 地点的统一时点（万圣夜） */
function* visitCard(g: Game, p: Player, c: CardInst, kind: 'stranger' | 'place'): Gen {
  for (const h of REG.hooks) if (h.visitCard && alive(p)) yield* h.visitCard(g, p, c, kind);
}

export function* resolveStranger(g: Game, p: Player, c: CardInst): Gen {
  yield* withEncountered(g, p, c, strangerBody(g, p, c));
}

function* strangerBody(g: Game, p: Player, c: CardInst): Gen {
  const s = g.s;
  g.log(`遇见怪客【${cardName(c.id)}】`, { kind: 'card', seat: p.seat, card: c.id });
  yield* visitCard(g, p, c, 'stranger');
  if (hasObj(p, 'lughs_cloak') && magicUsable(g.s, {}, p) && (yield* g.yesNo(p.seat, `【卢格的斗篷】：要不要避开【${cardName(c.id)}】？`, '避开', '照常遭遇', [0, 0.1], { resp: { src: 'lughs_cloak', stakes: 'blind' } }))) return;
  if (REG.stranger[c.id]) return yield* REG.stranger[c.id](g, p, c);
  const k = kindOf(c.id);
  if (k === 'fairy' || k === 'phantom') yield* druidShift(g, p, cardName(c.id), (a) => (a === (k === 'fairy' ? 'good' : 'evil') ? 0.5 : 0));
  if (k === 'mage' && p.spells.length < spellLimit(s, p)) yield* druidShift(g, p, cardName(c.id), (a) => (a === 'good' ? 0.4 : 0));
  switch (k) {
    case 'enchanter':
    case 'fairy':
    case 'phantom': {
      const ok = c.id === 'enchanter' ? craft(s, p) >= 4 : c.id === 'fairy' ? p.align === 'good' : p.align === 'evil';
      if (!ok) {
        g.log(`${cardName(c.id)}对 ${p.name} 不感兴趣`);
        return;
      }
      removeFrom(g, p, c);
      g.discard(c, p);
      yield* wish(g, p, cardName(c.id));
      return;
    }
    case 'healer':
      if (!g.heal(p, 2)) g.log(`${p.name} 不需要治疗`);
      return;
    case 'hermit':
      yield* hermitVisit(g, p, c);
      return;
    case 'mage':
      if (p.align === 'good' && p.spells.length < spellLimit(s, p)) yield* g.gainSpell(p, 1);
      else g.log(`法师没给 ${p.name} 法术`);
      return;
    case 'sorcerer':
      if (p.gold >= 1 && p.spells.length < spellLimit(s, p) && (yield* g.yesNo(p.seat, '术士：要不要花 1 金币买 1 个法术？', '买', '不买', [0.4, 0]))) {
        p.gold--;
        yield* g.gainSpell(p, 1);
      }
      return;
    case 'witch': {
      const [d] = yield* g.roll(p, 1, '女巫', { rate: (x) => [0, -1, -0.5, 0.6, 0.6, 0.5, 0.2][x[0]] });
      if (d === 1) g.toadify(p);
      else if (d === 2) yield* g.loseLife(p, 1, '女巫');
      else if (d === 3) g.gainStr(p, 1);
      else if (d === 4) yield* g.gainCraft(p, 1);
      else if (d === 5) yield* g.gainSpell(p, 1);
      else g.replenishFate(p);
      return;
    }
  }
}

/** 隐士：把护符送给第一个拜访他的角色 */
export function* hermitVisit(g: Game, p: Player, c: CardInst): Gen {
  const st = g.s.spaces[p.space];
  st.cards = st.cards.filter((x) => x !== c);
  g.discard(c, p);
  const t = g.takeTalisman();
  if (!t) {
    g.log(`隐士想送 ${p.name} 一张护符，可惜已经发完了`);
    return;
  }
  g.log(`隐士送给 ${p.name} 一张护符`);
  yield* g.give(p, t);
}

const POOLS: Record<string, string> = { fountain_of_wisdom: 'craft', magic_stream: 'str', pool_of_life: 'life' };

export function* resolvePlace(g: Game, p: Player, c: CardInst): Gen {
  yield* withEncountered(g, p, c, placeBody(g, p, c));
}

function* placeBody(g: Game, p: Player, c: CardInst): Gen {
  const s = g.s;
  g.log(`来到地点【${cardName(c.id)}】`, { kind: 'card', seat: p.seat, card: c.id });
  yield* visitCard(g, p, c, 'place');
  if (REG.place[c.id]) return yield* REG.place[c.id](g, p, c);
  if (POOLS[c.id]) {
    if (c.n === undefined) c.n = 4;
    const what = POOLS[c.id];
    if (what === 'str') g.gainStr(p, 1);
    else if (what === 'craft') yield* g.gainCraft(p, 1);
    else g.gainLife(p, 1);
    if (--c.n <= 0) {
      removeFrom(g, p, c);
      g.discard(c, p);
      g.log(`${cardName(c.id)}枯竭了`);
    }
    return;
  }
  switch (kindOf(c.id)) {
    case 'cave': {
      const dwarf = isChar(p, 'dwarf');
      const val = (x: number) => [0, -1, -0.2, -0.6, 0.5, 0.5, 0.8][Math.min(6, x)];
      const [d0] = yield* g.roll(p, 1, '洞穴', { rate: (x) => val(x[0] + (dwarf ? 1 : 0)) });
      let d = d0;
      if (dwarf && d < 6 && (yield* g.yesNo(p.seat, `洞穴：掷出 ${d}：矮人可以 +1，要不要加？`, `+1（${d + 1}）`, `保持 ${d}`, [val(d + 1), val(d)], { resp: { src: 'char:dwarf' } }))) d++;
      if (d === 1 || d === 2) {
        const r = yield* fightCreature(g, p, d === 1 ? { name: '洞穴里的龙', value: 7, psychic: false, dragon: true, art: 'dragon' } : { name: '洞穴里的哥布林', value: 2, psychic: false, art: 'cave_goblin|goblin' }, {});
        if (r === 'lose' || r === 'tie') throw new EndTurn();
      } else if (d === 3) {
        const rest = s.spaces[p.space].cards.some((x) => x !== c && CARD[x.id].type === 'place');
        yield* missTurn(g, p, rest);
      } else g.gainGold(p, d === 6 ? 3 : 2);
      return;
    }
    case 'magic_portal': {
      if (!(yield* g.yesNo(p.seat, '魔法传送门：要不要穿过去？（掷骰决定去哪）', '穿过', '不穿', [0.1, 0]))) return;
      const to = ['o8', 'o0', 'o12', 'm8', 'm12', 'i0'];
      const [r] = yield* g.roll(p, 1, '魔法传送门', {});
      g.moveTo(p, to[r - 1], '穿过传送门');
      if (to[r - 1] === 'i0') p.inner = { done: true };
      throw new Moved(true);
    }
    case 'market':
      if (isChar(p, 'thief')) yield* thiefFreebie(g, p);
      yield* shop(g, p, MARKET, '集市', false);
      return;
    case 'marsh':
      if (strength(s, p) < 5) {
        g.log(`${p.name} 力量不到 5，陷进了沼泽`);
        yield* missTurn(g, p, s.spaces[p.space].cards.some((x) => x !== c && CARD[x.id].type === 'place'));
      }
      return;
    case 'maze':
      if (isChar(p, 'dwarf')) return;
      if (craft(s, p) < 5) {
        g.log(`${p.name} 智力不到 5，在迷宫里迷了路`);
        yield* missTurn(g, p, s.spaces[p.space].cards.some((x) => x !== c && CARD[x.id].type === 'place'));
      }
      return;
    case 'shrine': {
      const [d] = yield* g.roll(p, 1, '神龛祈祷', { rate: (x) => [0, -0.3, 0.2, 0.3, 0.4, 0.4, 0][x[0]] });
      if (d === 2) g.gainFate(p, 1);
      else if (d === 3) g.gainGold(p, 1);
      else if (d === 4) yield* g.gainSpell(p, 1);
      else if (d === 5) g.gainLife(p, 1);
      else if (d === 6) {
        const ring = regionSpaces(p.space);
        const dest = yield* pickSpace(g, p, ring.filter((x) => x !== p.space), '神龛：要传送到哪一格？');
        g.moveTo(p, dest, '被传送');
        throw new Moved(true);
      } else g.log('祈祷没有得到回应');
      return;
    }
  }
}

export { lifeValue, hasFol, SPACE };
