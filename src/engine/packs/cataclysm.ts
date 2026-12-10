// 扩展包：大灾变（The Cataclysm）。整块替换主版图（stats.ts 的 spaceAt 换上 CATACLYSM_SPACES）、居民与居民格、遗物、
// 护符牌堆、新的术士任务（命运标记计数）、地形牌（定居点 / 前哨站 / 大道 / 修道院 / 尸骨场）、4 张结局、5 名角色和卡牌效果。
import {
  CARD, CATACLYSM_FROM_BASE, CHARACTER, CATACLYSM_DENIZEN_HOME, CATACLYSM_DENIZEN_REVISIT, CATACLYSM_DENIZEN_TRAITS, CATACLYSM_FALSE_TALISMAN, CATACLYSM_PLACED_ON_DRAW,
  CATACLYSM_QUEST_TOKENS, CATACLYSM_QUEST_TRIGGER, CATACLYSM_REMNANT_SPACES, CATACLYSM_SHOP_PRICES, CATACLYSM_TALISMANS, CATACLYSM_TRAIT_SPACE,
  CULT_CULTIST, CULT_DENIZEN_SPACES, DUNGEON, HIGHLAND, WOODLAND, ETERNAL_CROWN_CHART, LANDS_OF_WONDER_GOAL, MIDDLE, MUTANT_MUTATION_TABLE, MUTANT_START_BONUS, ONE_TALISMAN_BONUS,
  OUTER, SCAVENGER_REMNANTS, SPACE, SPACES, type DenizenTrait,
} from '../../data';
import { EndTurn, GameOver, Moved, type AdvDeck, type Game, type Gen, canCastNow, cardName, cardWorth, castSpell, craftLoss, lifeStakes, lossWorth, pickWorth, spaceName, strLoss, takeReflected } from '../game';
import {
  alive, canOwn, craft, fateValue, hasFol, hasObj, isChar, kindOf, lifeValue, magicUsable, protectedObj, regionOf, spaceAt, spellImmune, spellLimit, strength, weaponBonus,
  takeWord,
} from '../stats';
import type { CardInst, Option, Player, Respond } from '../types';
import { REG, register } from '../registry';
import { banned, characterBattle, enemyValue, fightCreature, type Foe } from '../combat';
import { acceptQuest, drawCards, itemValue, resolveCards, shop } from '../encounter';
import { arrangeTop as arrangeDeckTop, resolveEvent } from '../effects';
import { pickSpace, regionSpaces } from '../turn';
import { shuffle } from '../rng';

const on = (g: Game) => g.s.options.packs.includes('cataclysm');
const removeAt = (g: Game, space: string, c: CardInst) => {
  g.s.spaces[space].cards = g.s.spaces[space].cards.filter((x) => x !== c);
};
const discardHere = (g: Game, p: Player, c: CardInst) => {
  removeAt(g, p.space, c);
  g.discard(c, p);
};
const fromSeat = (g: Game, p: Player) => {
  const n = g.s.players.length;
  return Array.from({ length: n }, (_, k) => g.p((p.seat + k) % n)).filter(alive);
};
const terrainMap = (g: Game) => (g.s.ext.terrain ??= {}) as Record<string, string>;
const isDenizen = (c: CardInst) => CARD[c.id]?.type === 'denizen';
const cultOn = (g: Game) => !!g.s.ext.cult;

/** 给角色一张牌（先放到格上再拿，不让牌悬空） */
function* giveCard(g: Game, p: Player, c: CardInst): Gen {
  g.s.spaces[p.space].cards.push(c);
  removeAt(g, p.space, c);
  yield* g.give(p, c);
}
/** 掷 1 颗骰查表（可花命运重掷）；rate[1..6] 估计好坏 */
function* d6(g: Game, p: Player, why: string, rate: number[], plus = 0): Gen<number> {
  const [d] = yield* g.roll(p, 1, why, { rate: (x) => rate[Math.min(6, x[0] + plus)] ?? 0 });
  return Math.min(6, d + plus);
}
/** 让角色在几名角色里选一个（AI 按 rate） */
function* pickPlayer(g: Game, p: Player, list: Player[], why: string, rate: (q: Player) => number): Gen<Player> {
  if (list.length === 1) return list[0];
  return g.p(Number(yield* g.ask(p.seat, 'target', why, list.map((q) => ({ v: String(q.seat), label: q === p ? '自己' : q.name, rate: rate(q) })))));
}
/** 依阵营结算的居民：直接得到好处，还是改为掷骰祈祷（返回 true 表示祈祷） */
function* orPray(g: Game, p: Player, who: string, direct: string, rate: number): Gen<boolean> {
  return !(yield* g.yesNo(p.seat, `${who}：${direct}，还是掷 1 颗骰祈祷？`, direct, '祈祷', [rate, 0.2]));
}
function* gainStrOrCraft(g: Game, p: Player, n = 1): Gen {
  if (yield* g.yesNo(p.seat, `获得 ${n} 点力量还是智力？`, '力量', '智力', [strength(g.s, p) >= craft(g.s, p) ? 0.6 : 0.4, 0.5])) g.gainStr(p, n);
  else yield* g.gainCraft(p, n);
}
function* loseStrOrCraft(g: Game, p: Player): Gen<'str' | 'craft' | null> {
  if (p.str <= 0 && p.craft <= 0) return null;
  if (yield* g.fetchSave(p, '失去 1 点力量或智力', Math.max(strLoss(g, p), craftLoss(p)) * 2)) return null;
  const v = p.str <= 0 ? 'craft' : p.craft <= 0 ? 'str' : (yield* g.yesNo(p.seat, '失去 1 点力量还是智力？', '力量', '智力', [strength(g.s, p) < craft(g.s, p) ? -0.6 : -0.4, -0.5])) ? 'str' : 'craft';
  if (v === 'str') g.loseStr(p, 1);
  else yield* g.loseCraft(p, 1);
  return v;
}
/**
 * 弃掉 / 抛弃自己的 1 张牌（由自己选；random 随机）。
 * 被要求弃掉时（不是抛弃、不是 voluntary 的自愿献出）可以弃生魂替身免掉：自己挑的先问，随机的抽中后再问
 */
function* dropOne(g: Game, p: Player, from: ('object' | 'follower' | 'spell')[], why: string, ditch = false, random = false, voluntary = false): Gen<boolean> {
  const list = [...(from.includes('object') ? p.objects : []), ...(from.includes('follower') ? p.followers : []), ...(from.includes('spell') ? p.spells : [])];
  if (!list.length) return false;
  const pick = random || list.length === 1;
  const fetchOk = !ditch && !voluntary;
  const what = `弃掉 1 ${from.map((k) => (k === 'object' ? '件物品' : k === 'follower' ? '名随从' : '个法术')).join('或 1 ')}`;
  if (fetchOk && !pick && (yield* g.fetchSave(p, what, pickWorth(list)))) return true;
  const v = pick ? String(list[g.rand(list.length)].uid) : yield* g.ask(p.seat, 'drop', why, list.map((c) => ({ v: String(c.uid), label: cardName(c.id), rate: -itemValue(g, p, c) })));
  const c = list.find((x) => String(x.uid) === v)!;
  if (fetchOk && pick && (yield* g.fetchSave(p, `弃掉【${cardName(c.id)}】`, cardWorth(c)))) return true;
  // 背囊：须失去另一件物品时，可以弃掉背囊来取消
  if (p.objects.includes(c) && (yield* haversackSaves(g, p, c))) return true;
  if (ditch && !p.spells.includes(c)) g.ditch(p, c);
  else yield* g.discardOwn(p, c, why);
  yield* g.fixObjects(p);
  yield* g.fixSpells(p);
  return true;
}
/** 背囊：要失去 c 时，可以改为弃掉背囊（返回 true 表示保住了 c） */
function* haversackSaves(g: Game, p: Player, c: CardInst): Gen<boolean> {
  const bag = p.objects.find((o) => o.id === 'p_haversack' && o !== c);
  if (!bag || !(yield* g.yesNo(p.seat, `要不要弃掉【背囊】，保住【${cardName(c.id)}】？`, '弃掉背囊', '不用', [itemValue(g, p, c) - 0.35, 0], { resp: { src: 'p_haversack' } }))) return false;
  p.objects = p.objects.filter((o) => o !== bag);
  g.discard(bag);
  g.log(`${p.name} 弃掉【背囊】，保住了【${cardName(c.id)}】`, { seat: p.seat });
  yield* g.fixObjects(p);
  return true;
}
/** 按价格从购买牌堆买东西 */
function* buyFrom(g: Game, p: Player, prices: Record<string, number>, who: string): Gen {
  yield* shop(g, p, Object.entries(prices).filter(([id]) => (g.s.purchase[id] ?? 0) > 0), who);
}
/** 从购买牌堆免费拿 1 张（filter 过滤种类） */
function* takePurchase(g: Game, p: Player, why: string, filter: (id: string) => boolean = () => true): Gen {
  const ids = Object.keys(g.s.purchase).filter((id) => g.s.purchase[id] > 0 && filter(id));
  if (!ids.length) return;
  const v = ids.length === 1 ? ids[0] : yield* g.ask(p.seat, 'buy', why, ids.map((id) => ({ v: id, label: cardName(id), rate: itemValue(g, p, { uid: 0, id }) })));
  const c = g.takePurchase(v);
  if (c) yield* giveCard(g, p, c);
}
const isWeapon = (id: string) => CARD[id]?.sub === 'weapon';
const isArmour = (id: string) => CARD[id]?.sub === 'armour';
/** 把某格放上一张地形牌（指定 id；牌堆里没有就从别处挪） */
function placeTerrain(g: Game, sp: string, id: string): boolean {
  if (!g.s.spaces[sp] || !['outer', 'middle'].includes(SPACE[sp]?.region)) return false;
  const deck = (g.s.decks.terrain ??= []);
  const tm = terrainMap(g);
  const i = deck.lastIndexOf(id);
  if (i >= 0) deck.splice(i, 1);
  else {
    const other = Object.keys(tm).find((x) => tm[x] === id && x !== sp);
    if (!other) return false;
    delete tm[other];
  }
  if (tm[sp]) deck.unshift(tm[sp]);
  tm[sp] = id;
  // 放地形牌会弃掉那一格的居民
  for (const c of g.s.spaces[sp].cards.filter(isDenizen)) {
    removeAt(g, sp, c);
    g.discard(c);
  }
  g.log(`${SPACE[sp].name}变成了【${cardName(id)}】`, { kind: 'warn', space: sp });
  return true;
}
function* chooseTerrain(g: Game, p: Player, sp: string, ids: string[], why: string): Gen {
  const v = ids.length === 1 ? ids[0] : yield* g.ask(p.seat, 'choice', why, ids.map((id) => ({ v: id, label: cardName(id), rate: id === 'terrain_settlement' ? 0.2 : 0 })));
  placeTerrain(g, sp, v);
}

// ---------- 术士任务（命运标记） ----------

function questToken(g: Game, p: Player, kind: string) {
  for (const q of [p.quest, ...(p.moreQuests ?? [])]) {
    if (!q || CATACLYSM_QUEST_TRIGGER[q.id] !== kind) continue;
    (q.visited ??= []).push('cxtok');
    g.log(`任务【${cardName(q.id)}】获得 1 个命运标记（${q.visited.filter((x) => x === 'cxtok').length}/${CATACLYSM_QUEST_TOKENS}）`, { seat: p.seat });
  }
}
const questTokens = (p: Player) => p.quest?.visited?.filter((x) => x === 'cxtok').length ?? 0;

// ---------- 居民 ----------

function drawDenizen(g: Game): CardInst | null {
  if (g.s.ext.denizensGone) return null;
  return g.drawAdventure('denizen');
}
/**
 * 私人请柬（X12）：你抽居民牌时（居民格、聚会所的 4 名、不期而遇……），可以弃掉其中 1 张你选的，改抽 1 张新的（新抽的必须留下）。
 * pile 是这些居民所在的那一摞牌（格子上或聚会所上），drawn 是这次抽到的
 */
function* inviteSwap(g: Game, p: Player, pile: CardInst[], drawn: CardInst[]): Gen<CardInst[]> {
  const inv = p.objects.find((o) => o.id === 'personal_invitation');
  if (!inv || !drawn.length) return drawn;
  const v = yield* g.ask(p.seat, 'choice', drawn.length === 1 ? `私人请柬：要不要换掉【${cardName(drawn[0].id)}】，重抽一张？` : '私人请柬：要不要换掉其中一名居民，重抽一张？', [
    { v: 'no', label: '不换', rate: 0 },
    ...drawn.map((x) => ({ v: String(x.uid), label: `换掉【${cardName(x.id)}】`, rate: -(DENIZEN_RATE[x.id] ?? 0) - 0.1 })),
  ], { resp: { def: 'no', src: 'personal_invitation' } });
  const old = drawn.find((x) => String(x.uid) === v);
  if (!old) return drawn;
  const r = drawDenizen(g);
  pile.splice(pile.indexOf(old), 1);
  g.discard(old);
  if (r) pile.push(r);
  g.log(`${p.name} 用私人请柬换掉了【${cardName(old.id)}】${r ? `，来了【${cardName(r.id)}】` : ''}`, { seat: p.seat });
  return drawn.map((x) => (x === old ? r : x)).filter((x): x is CardInst => !!x);
}
/** 居民格：抽 1 张居民加到格上，再拜访格上的 1 名居民 */
function* denizenSpace(g: Game, p: Player, trait: DenizenTrait | null): Gen {
  const st = g.s.spaces[p.space];
  if (cultOn(g)) return yield* resolveCards(g, p, { blocked: false });
  const c = drawDenizen(g);
  if (c) {
    st.cards.push(c);
    g.log(`${spaceName(p.space)}来了一位【${cardName(c.id)}】`, { kind: 'card', seat: p.seat, card: c.id, space: p.space });
    yield* inviteSwap(g, p, st.cards, [c]);
  }
  yield* resolveCards(g, p, { blocked: false });
  if (!alive(p)) return;
  const here = st.cards.filter(isDenizen);
  if (!here.length) return;
  const v = here.length === 1 ? String(here[0].uid) : yield* g.ask(p.seat, 'choice', '拜访哪一位居民？', here.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: DENIZEN_RATE[x.id] ?? 0 })), { spaces: [p.space] });
  yield* visitDenizen(g, p, here.find((x) => String(x.uid) === v)!, trait);
}
/** 拜访一名居民；之后按特质决定去留（keep：卡牌另有安排，只有居民自己说“弃掉此牌”时才弃掉，比如不期而遇） */
function* visitDenizen(g: Game, p: Player, c: CardInst, trait: DenizenTrait | null, keep = false): Gen {
  questToken(g, p, 'stranger_or_denizen');
  g.s.focus = c.id;
  g.log(`${p.name} 拜访【${cardName(c.id)}】`, { kind: 'card', seat: p.seat, card: c.id });
  // 废料：拜访居民时弃掉换 1 金币
  const salv = p.objects.find((o) => o.id === 'salvage');
  if (salv && (yield* g.yesNo(p.seat, '要不要弃掉【废料】，换 1 金币？', '换', '不换', [0.3, 0], { resp: { src: 'salvage' } }))) {
    p.objects = p.objects.filter((o) => o !== salv);
    g.discard(salv);
    g.gainGold(p, 1);
  }
  let r = DENIZEN[c.id] ? yield* DENIZEN[c.id](g, p, c) : undefined;
  if (r !== 'gone' && alive(p) && CATACLYSM_DENIZEN_REVISIT.includes(c.id) && p.gold >= 1 && p.seat === g.s.active
    && (yield* g.yesNo(p.seat, `要不要付 1 金币，再拜访【${cardName(c.id)}】一次？`, '再拜访', '不了', [0, 0.1]))) {
    g.loseGold(p, 1);
    r = yield* DENIZEN[c.id](g, p, c);
  }
  g.s.focus = undefined;
  const sp = Object.keys(g.s.spaces).find((x) => g.s.spaces[x].cards.includes(c));
  if (!sp) return;
  const traits = CATACLYSM_DENIZEN_TRAITS[c.id] ?? [];
  if (r !== 'discard' && (keep || traits.includes('any') || (trait && traits.includes(trait)))) return;
  removeAt(g, sp, c);
  const home = CATACLYSM_DENIZEN_HOME[c.id];
  if (home === 'deck') {
    const d = (g.s.decks.denizen ??= []);
    d.splice(g.rand(d.length + 1), 0, c.id);
  } else if (home && g.s.spaces[home]) g.s.spaces[home].cards.push(c);
  else g.discard(c);
}
/** 某格作为居民格的特质（城市、酒馆……；定居点等没有对应特质的为 null） */
function traitAt(g: Game, sp: string): DenizenTrait | null {
  const k = spaceAt(g.s, sp).kind;
  return (Object.keys(CATACLYSM_TRAIT_SPACE) as Exclude<DenizenTrait, 'any'>[]).find((t) => k === `cx_${t}`) ?? null;
}
/** 下一次移动改为直接去这些格子之一（船夫、镇长、老巫师） */
const setNextMove = (g: Game, p: Player, to: string[], why: string, carry?: string) => {
  g.s.ext[`cxNext${p.seat}`] = { to, why, carry };
};

const TABLE_RATE = [0, -0.6, -0.3, 0, 0.4, 0.4, 0.8];
type DFx = (g: Game, p: Player, c: CardInst) => Gen<'discard' | 'gone' | void>;
const DENIZEN_RATE: Record<string, number> = { dz_doctor: 0.3, dz_master_healer: 0.3, dz_blacksmith: 0.3, dz_shopkeeper: 0.2, dz_black_knight: -0.4, dz_beggar: 0 };
const DENIZEN: Record<string, DFx> = {
  *dz_alchemist(g, p) {
    for (;;) {
      const list = p.objects;
      if (!list.length) return;
      const v = yield* g.ask(p.seat, 'drop', '炼金术士：把哪件物品换成 1 金币？', [{ v: 'done', label: '不换了', rate: 0 }, ...list.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: 0.15 - itemValue(g, p, o) }))]);
      const o = list.find((x) => String(x.uid) === v);
      if (!o) return;
      p.objects = p.objects.filter((x) => x !== o);
      g.discard(o);
      g.gainGold(p, 1);
      yield* g.fixSpells(p);
    }
  },
  *dz_auctioneer(g, p) {
    // 所有角色同时秘密出价（出的金币都花掉），出价最高的每名角色各从购买牌堆挑 1 张
    const who = fromSeat(g, p);
    const rich = who.filter((q) => q.gold > 0);
    const ans = yield* g.askAll(rich.map((q) => ({
      seat: q.seat, tag: 'buy' as const, prompt: '拍卖师：秘密出价（出的金币都会花掉；出价最高的人各从购买牌堆挑 1 张）',
      options: Array.from({ length: q.gold + 1 }, (_, k) => ({ v: String(k), label: k ? `出 ${k} 金币` : '不出价', rate: k ? 0.35 - 0.12 * (k - 1) : 0 })),
    })));
    const bid = (q: Player) => (rich.includes(q) ? Number(ans[rich.indexOf(q)]) : 0);
    g.log(`拍卖出价：${who.map((q) => `${q.name} ${bid(q)}`).join('、')}`, { kind: 'card', card: 'dz_auctioneer' });
    const top = Math.max(0, ...who.map(bid));
    if (top <= 0) {
      yield* takePurchase(g, p, '拍卖师：没人出价，你免费挑一件');
      return 'discard';
    }
    for (const q of who) if (bid(q)) g.loseGold(q, bid(q));
    for (const q of who) if (bid(q) === top) yield* takePurchase(g, q, '拍卖：你出价最高，挑一件');
  },
  *dz_bard(g, p) {
    const d = yield* d6(g, p, '吟游诗人', [0, -0.5, -0.1, 0, 0.3, 0.3, 1]);
    if (d === 1) yield* dropOne(g, p, ['follower'], '吟游诗人', true, true);
    else if (d === 2) {
      const ring = regionSpaces(p.space);
      if (ring.length) {
        const i = ring.indexOf(p.space);
        g.moveTo(p, yield* pickSpace(g, p, [ring[(i + 1) % ring.length], ring[(i - 1 + ring.length) % ring.length]], '往哪边走 1 格？'), '被难听的音乐赶');
      }
    } else if (d <= 5 && d >= 4) {
      for (const q of fromSeat(g, p)) if (!q.quest && (yield* g.yesNo(q.seat, '吟游诗人的鼓舞：要不要接 1 张术士任务？', '接受', '不了', [0.4, 0], { resp: { src: 'dz_bard' } }))) yield* drawQuest(g, q);
    } else if (d === 6) {
      // 从护符牌堆挑 1 张自选的护符
      const deck = g.s.decks.ctalisman;
      if (deck?.length) {
        const ids = [...new Set(deck)];
        const id = ids.length === 1 ? ids[0] : yield* g.ask(p.seat, 'take', '吟游诗人是一位半神：挑一张护符', ids.map((x) => ({ v: x, label: cardName(x), rate: x === CATACLYSM_FALSE_TALISMAN ? -1 : 0.5 })));
        deck.splice(deck.lastIndexOf(id), 1);
        yield* giveCard(g, p, g.inst(id));
      } else {
        const t = g.takeTalisman(p);
        if (t) yield* giveCard(g, p, t);
      }
      return 'discard';
    }
  },
  *dz_barmaid(g, p) {
    const d = yield* d6(g, p, '女侍', [0, -0.6, -0.2, 0, 0.4, 0.4, 0.7]);
    if (d === 1) p.miss++;
    else if (d === 2) g.loseGold(p, 1);
    else if (d === 4 || d === 5) g.gainLife(p, 1);
    else if (d === 6) yield* gainStrOrCraft(g, p);
  },
  *dz_master_builder(g, p) {
    while (p.gold >= 2 && (yield* g.yesNo(p.seat, '建筑大师：要不要付 2 金币，在本区域放 1 张地形牌？', '建造', '不建', [-0.2, 0]))) {
      g.loseGold(p, 2);
      const sp = yield* pickSpace(g, p, regionSpaces(p.space).filter((x) => g.s.spaces[x]), '建在哪一格？');
      yield* chooseTerrain(g, p, sp, ['terrain_settlement', 'terrain_outpost', 'terrain_monastery', 'terrain_highway'], '建什么？');
    }
  },
  *dz_mayor(g, p) {
    const d = yield* d6(g, p, '镇长', [0, -0.6, 0, 0, 0.3, 0.2, 0.2]);
    if (d === 1) p.miss++;
    else if (d === 4 && p.trophies.length) {
      const v = yield* g.ask(p.seat, 'drop', '镇长的悬赏：要不要弃掉 1 张战利品，换等值的金币？', [{ v: 'no', label: '不换', rate: 0 }, ...p.trophies.map((t) => ({ v: String(t.uid), label: `${cardName(t.id)}（${enemyValue(t)}）`, rate: enemyValue(t) / 10 }))]);
      const t = p.trophies.find((x) => String(x.uid) === v);
      if (t) {
        p.trophies = p.trophies.filter((x) => x !== t);
        g.discard(t);
        g.gainGold(p, enemyValue(t));
      }
    } else if (d === 5 && p.gold >= 1) {
      const others = g.others(p);
      if (others.length && (yield* g.yesNo(p.seat, '镇长：要不要付 1 金币，把一名对手送回起始格？', '付钱', '不付', [0.2, 0]))) {
        g.loseGold(p, 1);
        const q = yield* pickPlayer(g, p, others, '送谁回去？', (x) => (strength(g.s, x) + craft(g.s, x)) / 20);
        const ch = q.char ? SPACES.find((x) => x.id === (CHARACTER_START(g, q))) : null;
        if (ch) g.moveTo(q, ch.id, '被卫兵押送回');
      }
    } else if (d === 6) setNextMove(g, p, ['m1'], '前往城堡觐见');
  },
  *dz_black_knight(g, p) {
    if (p.gold >= 1 && (yield* g.yesNo(p.seat, '黑骑士：付 1 金币，让一名角色失去 1 条生命？（不付的话，你自己失去 1 条）', '付钱', '不付', [0.5, -0.2]))) {
      g.loseGold(p, 1);
      const list = g.others(p);
      if (list.length) yield* g.loseLife(yield* pickPlayer(g, p, list, '让谁失去 1 条生命？', (x) => (10 - x.lives) / 10), 1, '黑骑士');
    } else yield* g.loseLife(p, 1, '黑骑士');
  },
  *dz_enchantress(g, p) {
    const d = yield* d6(g, p, '女魔法师', [0, -1, -0.5, -0.5, 0.5, 0.6, 0.5]);
    if (d === 1) toadOrLife(g, p);
    else if (d === 2) yield* g.forceStr(p, 1);
    else if (d === 3) yield* g.forceCraft(p, 1);
    else if (d === 4) yield* g.gainCraft(p, 1);
    else if (d === 5) g.gainStr(p, 1);
    else yield* g.gainSpell(p, 1);
  },
  *dz_doctor(g, p) {
    for (let i = 0; i < 2 && p.gold >= 1 && p.lives < lifeValue(p); i++) {
      if (!(yield* g.yesNo(p.seat, '医生：要不要付 1 金币，恢复 1 条生命？', '治疗', '不用', [0.5, 0]))) break;
      g.loseGold(p, 1);
      g.heal(p, 1);
    }
  },
  *dz_farmer(g, p) {
    const d = yield* d6(g, p, '农夫', [0, -0.8, -0.3, 0, 0.2, 0.2, 0.5]);
    if (d === 1) {
      const fields = SPACES.filter((x) => spaceAt(g.s, x.id).kind === 'fields' && g.s.spaces[x.id]).map((x) => x.id);
      if (fields.length) g.moveTo(p, yield* pickSpace(g, p, fields, '去哪处田野帮忙？'), '去农场帮忙，来');
      p.miss += 2;
    } else if (d === 2) {
      const r = yield* fightCreature(g, p, { name: '农夫', value: 3, psychic: false, art: 'dz_farmer' }, {});
      if (r === 'lose') throw new EndTurn('农夫');
    } else if ((d === 4 || d === 5) && p.gold >= 1 && p.lives < lifeValue(p) && (yield* g.yesNo(p.seat, '要不要花 1 金币买农产品，恢复 1 条生命？', '买', '不买', [0.4, 0]))) {
      g.loseGold(p, 1);
      g.heal(p, 1);
    } else if (d === 6) {
      const m = g.takePurchase('p_mule');
      if (m) yield* giveCard(g, p, m);
      return 'discard';
    }
  },
  *dz_gravedigger(g, p) {
    if (p.align === 'evil') {
      const top = [...g.s.advDiscard].reverse().find((id) => CARD[id]?.type === 'enemy');
      if (top && p.gold >= 1 && (yield* g.yesNo(p.seat, `要不要付 1 金币，把弃牌堆的【${cardName(top)}】买来当战利品？`, '买', '不买', [enemyValue({ uid: 0, id: top }) / 8, 0]))) {
        g.loseGold(p, 1);
        g.s.advDiscard.splice(g.s.advDiscard.lastIndexOf(top), 1);
        p.trophies.push(g.inst(top));
      }
    } else if (p.align === 'neutral') {
      // 弃掉任意张战利品，每张 1 金币
      while (p.trophies.length) {
        const t = yield* pickTrophy(g, p, '掘墓人：要不要弃 1 张战利品，换 1 金币？', true);
        if (!t) break;
        g.gainGold(p, 1);
      }
    } else if (p.trophies.length) yield* pickTrophy(g, p, '掘墓人：弃掉哪张战利品？');
  },
  *dz_inquisitor(g, p) {
    if (p.align === 'good') {
      if (!(yield* orPray(g, p, '审判官', '恢复 1 条生命', p.lives < lifeValue(p) - 1 ? 0.6 : 0))) return void g.heal(p, 1);
      const d = yield* d6(g, p, '审判官的祈祷', [0, -0.5, 0, 0, 0, 0.5, 0.5]);
      if (d === 1) yield* g.loseLife(p, 1, '审判官');
      else if (d >= 5) {
        const ev = g.living().filter((q) => q.align === 'evil' && q !== p);
        if (ev.length) yield* g.loseLife(yield* pickPlayer(g, p, ev, '审判官：让哪名邪恶角色失去 1 条生命？', (q) => (10 - q.lives) / 10), 1, '审判官');
      }
    } else if (p.align === 'neutral') {
      if (!(yield* g.yesNo(p.seat, '审判官：改信善良，还是失去 1 条生命？', '变为善良', '失去生命', [0, -0.3]))) yield* g.loseLife(p, 1, '审判官');
      else g.setAlign(p, 'good');
    } else yield* g.loseLife(p, 2, '审判官');
  },
  *dz_captain_of_the_guard(g, p) {
    const d = yield* d6(g, p, '卫队长', [0, -0.6, -0.4, 0, 0.3, 0.3, 0]);
    if (d === 1) p.miss++;
    else if (d === 2) g.moveTo(p, CHARACTER_START(g, p), '被护送回');
    else if (d === 4 || d === 5) {
      const region = regionOf(p.space);
      for (const [sp, st] of Object.entries(g.s.spaces)) if (SPACE[sp].region === region) for (const e of st.cards.filter((x) => !x.jailed && CARD[x.id]?.type === 'enemy')) {
        removeAt(g, sp, e);
        g.discard(e);
      }
    } else if (d === 6) {
      for (const q of fromSeat(g, p)) {
        if (q.gold >= 1 && (yield* g.yesNo(q.seat, '宵禁：付 1 金币，不然就回起始格', '付钱', '回去', [0.3, -0.3]))) g.loseGold(q, 1);
        else g.moveTo(q, CHARACTER_START(g, q), '因宵禁被赶回');
      }
    }
  },
  *dz_faerie_caravan(g, p) {
    const order = fromSeat(g, p);
    const n = g.s.players.length;
    const right = (q: Player) => {
      for (let k = 1; k < n; k++) {
        const r = g.p((q.seat - k + n * 2) % n);
        if (alive(r)) return r;
      }
      return q;
    };
    for (const q of order) {
      const r = right(q);
      if (r === q) continue;
      const list = [...q.objects, ...q.followers, ...q.spells];
      if (list.length) {
        const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(q.seat, 'drop', `妖精商队：交给 ${r.name} 什么？`, list.map((c) => ({ v: String(c.uid), label: cardName(c.id), rate: -itemValue(g, q, c) })));
        const c = list.find((x) => String(x.uid) === v)!;
        q.objects = q.objects.filter((x) => x !== c);
        q.followers = q.followers.filter((x) => x !== c);
        if (q.spells.includes(c)) {
          q.spells = q.spells.filter((x) => x !== c);
          r.spells.push(c);
          yield* g.fixSpells(r);
        } else yield* giveCard(g, r, c);
        yield* g.fixObjects(q);
        yield* g.fixSpells(q);
      }
      // 交 1 条生命、1 点命运或 1 金币（由自己选）
      const pay: Option[] = [];
      if (q.gold >= 1) pay.push({ v: 'gold', label: '1 金币', rate: 0.3 });
      if (q.fate >= 1) pay.push({ v: 'fate', label: '1 点命运', rate: 0.1 });
      if (q.lives >= 1) pay.push({ v: 'life', label: '1 条生命', rate: q.lives > 2 ? -0.3 : -1 });
      const w = pay.length <= 1 ? pay[0]?.v : yield* g.ask(q.seat, 'choice', `妖精商队：交给 ${r.name} 什么？`, pay);
      if (w === 'gold') {
        g.loseGold(q, 1);
        g.gainGold(r, 1);
      } else if (w === 'fate') {
        q.fate--;
        g.gainFate(r, 1);
      } else if (w === 'life') {
        yield* g.loseLife(q, 1, '妖精商队');
        g.gainLife(r, 1);
      }
    }
    return 'discard';
  },
  *dz_gambler(g, p, c) {
    const d = yield* d6(g, p, '赌徒', [0, -0.6, -0.2, 0, 0.3, 0.3, 1]);
    if (d === 1 && p.objects.length) {
      const v = p.objects.length === 1 ? String(p.objects[0].uid) : yield* g.ask(p.seat, 'drop', '赌注超过了本钱：把哪件物品押在赌徒那里？', p.objects.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemValue(g, p, o) })));
      const o = p.objects.find((x) => String(x.uid) === v)!;
      if (yield* haversackSaves(g, p, o)) return;
      p.objects = p.objects.filter((x) => x !== o);
      (c.on ??= []).push(o);
      yield* g.fixSpells(p);
    } else if (d === 2) g.loseGold(p, 1);
    else if (d === 4 || d === 5) g.gainGold(p, 1);
    else if (d === 6) {
      g.gainGold(p, 3);
      for (const o of [...(c.on ?? [])]) {
        c.on = c.on!.filter((x) => x !== o);
        yield* giveCard(g, p, o);
      }
      return 'discard';
    }
  },
  *dz_blacksmith(g, p) {
    yield* buyFrom(g, p, CATACLYSM_SHOP_PRICES.dz_blacksmith, '铁匠');
  },
  *dz_royal_emissary(g, p) {
    const d = yield* d6(g, p, '王室女使', [0, -0.5, -0.3, 0, 0.4, 0.4, 0.5]);
    if (d === 1) {
      const r = yield* fightCreature(g, p, { name: '贴身卫兵', value: 5, psychic: false, art: 'royal_guard|city_watch' }, {});
      if (r === 'lose') throw new EndTurn('卫兵');
    } else if (d === 2) {
      // 献礼：失去 1 金币或 1 回合（由自己选）
      if (p.gold >= 1 && (yield* g.yesNo(p.seat, '王室女使要求献礼：失去 1 金币，还是失去 1 回合？', '1 金币', '1 回合', [-0.1, -0.5]))) g.loseGold(p, 1);
      else p.miss++;
    } else if (d === 4 || d === 5) {
      if (p.spells.length < spellLimit(g.s, p) && (yield* g.yesNo(p.seat, '获得 1 金币还是 1 个法术？', '法术', '金币', [0.5, 0.4]))) yield* g.gainSpell(p, 1);
      else g.gainGold(p, 1);
    } else if (d === 6) {
      // 从居民牌堆挑 1 名居民放到此格并拜访；拜访他时掷骰 +2
      const deck = (g.s.decks.denizen ??= []);
      if (!deck.length || g.s.ext.denizensGone) return;
      const ids = [...new Set(deck)];
      const id = yield* g.ask(p.seat, 'choice', '王室女使邀你入宫：从居民牌堆挑一位居民拜访', ids.map((x) => ({ v: x, label: cardName(x), rate: DENIZEN_RATE[x] ?? 0 })));
      deck.splice(deck.lastIndexOf(id), 1);
      const r = g.inst(id);
      g.s.spaces[p.space].cards.push(r);
      g.s.ext[`emissary${p.seat}`] = true;
      try {
        // 拜访后照常按特质决定去留：特质与这一格相符就留下
        yield* visitDenizen(g, p, r, traitAt(g, p.space));
      } finally {
        delete g.s.ext[`emissary${p.seat}`];
      }
    }
  },
  *dz_gold_lender(g, p) {
    const d = yield* d6(g, p, '放贷人', [0, -0.6, -0.4, 0, 0.3, 0.3, 0.8]);
    if (d === 1) {
      if (p.gold > 0 && (p.lives <= 1 || (yield* g.yesNo(p.seat, '放贷人：交出全部金币，还是失去 1 条生命？', '交钱', '失去生命', [-p.gold / 6, -0.4])))) g.loseGold(p, p.gold);
      else yield* g.loseLife(p, 1, '放贷人');
    } else if (d === 2) p.miss++;
    else if (d === 4 || d === 5) g.gainGold(p, 1);
    else if (d === 6) g.gainGold(p, 3);
  },
  *dz_village_mystic(g, p) {
    const d = yield* d6(g, p, '神秘人', [0, -0.3, 0, 0, 0.1, 0.5, 0.5]);
    if (d === 1) g.setAlign(p, 'evil');
    else if (d === 4) g.setAlign(p, 'good');
    else if (d === 5) yield* g.gainCraft(p, 1);
    else if (d === 6) yield* g.gainSpell(p, 1);
  },
  *dz_dark_being(g, p) {
    if (p.align === 'evil') {
      if (!(yield* orPray(g, p, '黑暗存在', '把命运补满', p.fate < fateValue(p) - 1 ? 0.6 : 0))) return void g.replenishFate(p);
      const d = yield* d6(g, p, '黑暗存在的祈祷', [0, -0.3, 0, 0, 0.3, 0.3, 0.6]);
      if (d === 1) {
        for (const q of g.living()) if (q.fate > 0 && !(yield* g.fetchSave(q, '失去 1 点命运', 1))) q.fate--;
      } else if (d === 4 || d === 5) g.gainFate(p, 1);
      else if (d === 6) for (const q of g.others(p)) if (q.fate > 0 && !(yield* g.fetchSave(q, '失去 1 点命运', 1))) {
        q.fate--;
        g.gainFate(p, 1);
      }
    } else if (p.align === 'neutral') {
      const t = g.others(p).filter((q) => q.fate > 0);
      if (t.length) {
        const q = yield* pickPlayer(g, p, t, '黑暗存在：让谁失去 1 点命运？', (x) => x.fate / 5);
        if (yield* g.fetchSave(q, '失去 1 点命运', 1)) return;
        q.fate--;
        g.log(`${q.name} 失去 1 点命运`, { kind: 'loss', seat: q.seat });
      }
    } else for (const q of g.living()) if (q.align === 'good' && !(yield* g.fetchSave(q, '失去全部命运', q.fate))) {
      q.fate = 0;
      q.dark = 0;
    }
  },
  *dz_sage(g, p) {
    if (p.gold < 1 || !(yield* g.yesNo(p.seat, '贤者：要不要付 1 金币，改变一名角色的阵营？', '付钱', '不付', [-0.2, 0]))) return;
    g.loseGold(p, 1);
    const q = yield* pickPlayer(g, p, g.living(), '改变谁的阵营？', (x) => (x === p ? 0.2 : 0));
    const a = (yield* g.ask(p.seat, 'choice', '改成哪个阵营？', [{ v: 'good', label: '善良' }, { v: 'neutral', label: '中立' }, { v: 'evil', label: '邪恶' }])) as Player['align'];
    g.setAlign(q, a);
  },
  *dz_gravetender(g, p) {
    if (p.align === 'evil') {
      if (!(yield* orPray(g, p, '守墓人', '把命运补满', p.fate < fateValue(p) - 1 ? 0.6 : 0))) return void g.replenishFate(p);
      const d = yield* d6(g, p, '守墓人的祈祷', [0, 0, 0, 0, 0, 0.4, 0.5]);
      if (d === 5) g.gainFate(p, 1);
      else if (d === 6) yield* g.gainSpell(p, 1);
    } else if (p.align === 'neutral') {
      while (p.gold >= 1 && p.fate < fateValue(p) && (yield* g.yesNo(p.seat, '要不要付 1 金币，补 1 点命运？', '补', '不补', [0.3, 0]))) {
        g.loseGold(p, 1);
        g.replenishFate(p, 1);
      }
    } else yield* g.loseLife(p, 1, '守墓人');
  },
  *dz_enlightened_monk(g, p) {
    if (p.align === 'good') {
      if (!(yield* orPray(g, p, '开悟僧侣', '把生命恢复满', p.lives < lifeValue(p) - 1 ? 0.6 : 0))) return void g.heal(p);
      const d = yield* d6(g, p, '开悟僧侣的祈祷', [0, -0.5, 0, 0, 0.4, 0.4, 0.6]);
      if (d === 1) yield* g.forceCraft(p, 1);
      else if (d === 4 || d === 5) yield* g.gainSpell(p, 1);
      else if (d === 6) yield* g.gainCraft(p, 1);
    } else if (p.align === 'neutral') g.heal(p, 1);
    else yield* g.forceCraft(p, 1);
  },
  *dz_wanderer(g, p) {
    const d = yield* d6(g, p, '流浪者', [0, -0.4, -0.2, 0, 0.2, 0.2, 0.5]);
    if (d === 1) {
      for (const q of g.living()) if (q.fate > 0 && !(yield* g.fetchSave(q, '失去 1 点命运', 1))) q.fate--;
    } else if (d === 2) p.slow = Math.max(p.slow ?? 0, 2);
    else if ((d === 4 || d === 5) && p.gold >= 1 && (g.s.purchase.p_map ?? 0) > 0 && (yield* g.yesNo(p.seat, '要不要花 1 金币买一张地图？', '买', '不买', [0.2, 0]))) {
      g.loseGold(p, 1);
      const m = g.takePurchase('p_map');
      if (m) yield* giveCard(g, p, m);
    } else if (d === 6) {
      for (const id of ['p_haversack', 'p_water_bottle']) {
        const it = g.takePurchase(id);
        if (it) yield* giveCard(g, p, it);
      }
    }
  },
  *dz_boatman(g, p, c) {
    const d = yield* d6(g, p, '船夫', [0, -0.6, -0.3, 0, 0.3, 0.3, 0.3]);
    if (d === 1) {
      // 失去 1 条生命，或杀死 1 名随从（由自己选）
      const kill = p.followers.length > 0 && (yield* g.yesNo(p.seat, '船夫原来是死神：杀死 1 名随从，还是失去 1 条生命？', '杀死随从', '失去生命', [p.lives <= 2 ? 0.3 : -0.2, p.lives <= 2 ? -1 : -0.3]));
      if (!kill || !(yield* dropOne(g, p, ['follower'], '杀死哪名随从？'))) yield* g.loseLife(p, 1, '船夫');
      return 'discard';
    }
    if (d === 2) p.miss++;
    else if (d === 4 || d === 5) setNextMove(g, p, ['o0', 'o18', 'o12'], '乘船夫的船', c.id);
    else if (d === 6) setNextMove(g, p, ['o6', 'o2', 'm1'], '乘船夫的船', c.id);
  },
  *dz_cult_leader(g, p) {
    if (p.align === 'evil') {
      if (!(yield* orPray(g, p, '教团首领', '恢复 1 点命运', p.fate < fateValue(p) ? 0.3 : -0.2))) return void g.replenishFate(p, 1);
      const plus = p.followers.length && (yield* g.yesNo(p.seat, '要不要弃 1 名随从，让祈祷点数 +2？', '弃', '不弃', [-0.1, 0])) ? 2 : 0;
      if (plus) yield* dropOne(g, p, ['follower'], '献出哪名随从？', false, false, true);
      const [d0] = yield* g.roll(p, 1, '教团首领的祈祷', {});
      const d = d0 + plus;
      if (d === 1) yield* g.loseLife(p, 1, '教团首领');
      else if (d === 4 || d === 5) g.gainFate(p, 1);
      else if (d === 6) yield* g.gainSpell(p, 1);
      else if (d >= 7) {
        yield* g.loseLife(p, 1, '教团首领');
        if (alive(p)) yield* gainStrOrCraft(g, p);
      }
    } else if (p.align === 'neutral') {
      if (!(p.followers.length && (yield* g.yesNo(p.seat, '弃 1 名随从，还是变为邪恶？', '弃随从', '变邪恶', [-0.2, -0.1])) && (yield* dropOne(g, p, ['follower'], '弃哪名随从？')))) g.setAlign(p, 'evil');
    } else if (p.followers.length && (yield* g.yesNo(p.seat, '弃掉全部随从，还是变为邪恶？', '弃随从', '变邪恶', [-0.4, -0.2]))) {
      if (yield* g.fetchSave(p, '弃掉全部随从', lossWorth(p.followers))) return;
      for (const f of [...p.followers]) yield* g.loseFollower(p, f, '教团首领');
      yield* g.fixObjects(p);
    } else g.setAlign(p, 'evil');
  },
  *dz_shopkeeper(g, p) {
    yield* buyFrom(g, p, CATACLYSM_SHOP_PRICES.dz_shopkeeper, '店主');
  },
  *dz_old_wizard(g, p) {
    const d = yield* d6(g, p, '老巫师', [0, -1, -0.4, 0, 0.3, 0.3, 0.4]);
    if (d === 1) toadOrLife(g, p);
    else if (d === 2) {
      // 弃掉 1 个法术或 1 件魔法物品（由自己选）
      const list = [...p.spells, ...p.objects.filter((o) => CARD[o.id]?.type === 'magic')];
      if (list.length && !(yield* g.fetchSave(p, '弃掉 1 个法术或 1 件魔法物品', pickWorth(list)))) {
        const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(p.seat, 'drop', '老巫师：弃掉哪个法术或魔法物品？', list.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: p.spells.includes(x) ? -0.3 : -itemValue(g, p, x) })));
        const x = list.find((y) => String(y.uid) === v)!;
        if (!(p.objects.includes(x) && (yield* haversackSaves(g, p, x)))) {
          p.spells = p.spells.filter((y) => y !== x);
          p.objects = p.objects.filter((y) => y !== x);
          g.discard(x);
          yield* g.fixSpells(p);
        }
      }
    }
    else if (d === 4 || d === 5) {
      const ring = regionSpaces(p.space);
      if (ring.length) setNextMove(g, p, ring.filter((x) => x !== p.space), '被老巫师传送');
    } else if (d === 6) yield* takePurchase(g, p, '老巫师：拿 1 个卷轴或 1 本私人日志', (id) => id === 'p_scroll' || id === 'p_personal_journal');
  },
  *dz_chapelwarden(g, p) {
    if (p.align === 'good') {
      if (!(yield* orPray(g, p, '礼拜堂守护者', '把生命恢复满', p.lives < lifeValue(p) - 1 ? 0.6 : 0))) return void g.heal(p);
      const d = yield* d6(g, p, '礼拜堂守护者的祈祷', [0, 0.3, 0.3, 0.3, 0.3, 0.3, 0.5]);
      if (d <= 5) g.gainLife(p, 1);
      else yield* g.gainSpell(p, 1);
    } else if (p.align === 'neutral') {
      while (p.gold >= 1 && p.lives < lifeValue(p) && (yield* g.yesNo(p.seat, '要不要付 1 金币，恢复 1 条生命？', '治疗', '不用', [0.4, 0]))) {
        g.loseGold(p, 1);
        g.heal(p, 1);
      }
    } else yield* g.loseLife(p, 1, '礼拜堂守护者');
  },
  *dz_swindler(g, p) {
    const d = yield* d6(g, p, '骗子', [0, -0.5, -0.5, 0, 0, 0.5, 0.9]);
    if (d <= 2) yield* dropOne(g, p, ['object', 'follower'], '骗子', false, true);
    else if (d === 5) yield* takePurchase(g, p, '比骗子更狡猾：挑一件');
    else if (d === 6) {
      const t = g.takeTalisman();
      if (t) yield* giveCard(g, p, t);
      return 'discard';
    }
  },
  *dz_apprentice_healer(g, p) {
    const d = yield* d6(g, p, '见习治疗师', [0, -0.5, 0, 0.3, 0.3, 0.3, 0.3]);
    if (d === 1) yield* g.loseLife(p, 1, '见习治疗师');
    else if (d >= 3 && d <= 5) g.heal(p, 1);
    else if (d === 6) {
      const k = g.takePurchase('p_healers_kit');
      if (k) yield* giveCard(g, p, k);
      return 'discard';
    }
  },
  *dz_wagoner(g, p, c) {
    if (p.gold >= 1 && (yield* g.yesNo(p.seat, '车夫：要不要付 1 金币？下回合掷 3 颗骰，最多走点数之和那么多格', '搭车', '不搭', [0.1, 0]))) {
      g.loseGold(p, 1);
      g.s.ext[`wagon${p.seat}`] = true;
      // 载过你之后，车夫去城市、酒馆、村庄、墓地、礼拜堂或城堡（由你选）
      const list = (['city', 'tavern', 'village', 'graveyard', 'chapel', 'castle'] as const).map((t) => CATACLYSM_TRAIT_SPACE[t]).filter((x) => g.s.spaces[x]);
      const to = yield* pickSpace(g, p, list, '车夫接下来去哪里？');
      removeAt(g, p.space, c);
      g.s.spaces[to].cards.push(c);
      return 'gone';
    }
  },
  *dz_fortune_teller(g, p) {
    const d = yield* d6(g, p, '算命师', [0, -0.6, -0.3, 0, 0.3, 0.3, 0.6]);
    if (d === 1) {
      if (!(yield* g.fetchSave(p, '失去全部命运', p.fate))) {
        p.fate = 0;
        p.dark = 0;
      }
    } else if (d === 2) g.s.ext[`cursedRolls${p.seat}`] = 'next';
    else if (d === 4 || d === 5) yield* arrangeTop(g, p, 4);
    else if (d === 6) g.gainFate(p, 2);
  },
  *dz_master_healer(g, p) {
    while (p.gold >= 1 && p.lives < lifeValue(p) && (yield* g.yesNo(p.seat, '治疗大师：要不要付 1 金币，恢复 1 条生命？', '治疗', '不用', [0.5, 0]))) {
      g.loseGold(p, 1);
      g.heal(p, 1);
    }
    yield* buyFrom(g, p, CATACLYSM_SHOP_PRICES.dz_master_healer, '治疗大师');
  },
  *dz_itinerant_priest(g, p) {
    if (p.align === 'good') g.heal(p, 1);
    else if (p.align === 'evil') g.replenishFate(p, 1);
    else {
      // 中立：可以变为善良或邪恶阵营
      const v = yield* g.ask(p.seat, 'choice', '游方祭司：要不要改变阵营？', [
        { v: 'no', label: '保持中立', rate: 0.1 },
        { v: 'good', label: '变为善良', rate: 0 },
        { v: 'evil', label: '变为邪恶', rate: 0 },
      ], { resp: { def: 'no', src: 'dz_itinerant_priest' } });
      if (v === 'good' || v === 'evil') g.setAlign(p, v);
    }
  },
  *dz_corrupt_chaplain(g, p) {
    if (p.align === 'evil') return void g.heal(p, 1);
    const hurt = p.lives < lifeValue(p);
    if (p.align === 'good') {
      // 善良：付 1 金币恢复 1 条生命，或掷 1 颗骰祈祷（1 变为邪恶；2–4 不予理睬；5–6 恢复 1 条生命）
      const opts: Option[] = [{ v: 'no', label: '都不要', rate: 0 }];
      if (p.gold >= 1 && hurt) opts.push({ v: 'pay', label: '付 1 金币，恢复 1 条生命', rate: 0.4 });
      opts.push({ v: 'pray', label: '掷 1 颗骰祈祷', rate: hurt ? 0.05 : -0.2 });
      const v = yield* g.ask(p.seat, 'choice', '堕落牧师：付 1 金币治疗，还是祈祷？', opts, { resp: { def: 'no', src: 'dz_corrupt_chaplain' } });
      if (v === 'pay') {
        g.loseGold(p, 1);
        g.heal(p, 1);
      } else if (v === 'pray') {
        const d = yield* d6(g, p, '堕落牧师的祈祷', [0, -0.8, 0, 0, 0, 0.4, 0.4]);
        if (d === 1) g.setAlign(p, 'evil');
        else if (d >= 5) g.heal(p, 1);
      }
      return;
    }
    if (p.gold >= 1 && hurt && (yield* g.yesNo(p.seat, '要不要付 1 金币，恢复 1 条生命？', '治疗', '不用', [0.4, 0]))) {
      g.loseGold(p, 1);
      g.heal(p, 1);
    }
  },
  *dz_famous_brawler(g, p) {
    if (p.gold < 1 || !(yield* g.yesNo(p.seat, '要不要付 1 金币，请知名斗士指点几招？', '请教', '不用', [strength(g.s, p) >= 5 ? 0.4 : -0.2, 0]))) return;
    g.loseGold(p, 1);
    const [d] = yield* g.roll(p, 1, '与斗士切磋', { rate: (x) => (x[0] + strength(g.s, p) >= 9 ? 1 : -0.3) });
    const r = d + strength(g.s, p);
    if (r <= 5) yield* g.loseLife(p, 1, '知名斗士');
    else if (r <= 8) g.gainFate(p, 1);
    else if (r <= 12) g.gainStr(p, 1);
    else {
      // 其他每名角色交给你 1 件物品或 1 名随从
      for (const q of g.others(p)) {
        const list = [...q.objects, ...q.followers].filter((x) => !protectedObj(x) && !x.raised && !x.charmed && x.id !== 'cursed_by_a_hag' && x.id !== 'poltergeist');
        if (!list.length) continue;
        const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(q.seat, 'drop', `交给新冠军 ${p.name} 1 件物品或 1 名随从，选哪个？`, list.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: -itemValue(g, q, x) })));
        const x = list.find((y) => String(y.uid) === v)!;
        q.objects = q.objects.filter((y) => y !== x);
        q.followers = q.followers.filter((y) => y !== x);
        yield* giveCard(g, p, x);
        yield* g.fixObjects(q);
        yield* g.fixSpells(q);
      }
      return 'discard';
    }
  },
  *dz_monster_hunter(g, p) {
    const region = regionOf(p.space);
    const list: { sp: string; c: CardInst }[] = [];
    for (const [sp, st] of Object.entries(g.s.spaces)) if (SPACE[sp].region === region) for (const e of st.cards) if (!e.jailed && CARD[e.id]?.type === 'enemy') list.push({ sp, c: e });
    if (p.gold < 2 || !list.length) return;
    const v = yield* g.ask(p.seat, 'choice', '怪物猎人：要不要付 2 金币，买 1 张敌人当战利品？', [{ v: 'no', label: '不买', rate: 0 }, ...list.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.sp)}的【${cardName(x.c.id)}】`, rate: enemyValue(x.c) / 8 - 0.2 }))]);
    const pick = list.find((x) => String(x.c.uid) === v);
    if (!pick) return;
    g.loseGold(p, 2);
    removeAt(g, pick.sp, pick.c);
    p.trophies.push(pick.c);
  },
  *dz_temple_priest(g, p) {
    yield* templeTable(g, p);
  },
  *dz_beggar(g, p) {
    if (p.gold > 0) g.loseGold(p, 1);
    else g.gainGold(p, 1);
  },
};
/** 选 1 张自己的战利品弃掉（optional：可以不弃，返回 null） */
function* pickTrophy(g: Game, p: Player, why: string, optional = false): Gen<CardInst | null> {
  if (!p.trophies.length) return null;
  const opts: Option[] = p.trophies.map((t) => ({ v: String(t.uid), label: `${cardName(t.id)}（${enemyValue(t)}）`, rate: optional ? 0.15 - enemyValue(t) / 10 : -enemyValue(t) / 10 }));
  if (optional) opts.unshift({ v: 'no', label: '不弃', rate: 0 });
  const v = !optional && opts.length === 1 ? opts[0].v : yield* g.ask(p.seat, 'drop', why, opts);
  const t = p.trophies.find((x) => String(x.uid) === v);
  if (!t) return null;
  p.trophies = p.trophies.filter((x) => x !== t);
  g.discard(t);
  return t;
}
/** 查看冒险牌堆顶 n 张，按任意顺序放回（算命师）。排好之前牌留在牌堆里，不在询问期间悬空 */
function* arrangeTop(g: Game, p: Player, n: number): Gen {
  yield* arrangeDeckTop(g, p, g.s.adventure, n, '算命师', (id) => topRate(g, p, id));
}
/** AI：这张牌放在自己马上要抽的位置有多好 */
function topRate(g: Game, p: Player, id: string): number {
  const d = CARD[id];
  if (!d) return 0;
  if (d.type === 'object' || d.type === 'magic') return 0.5;
  if (d.type === 'follower') return 0.4;
  if (d.type === 'enemy') return (strength(g.s, p, { battle: true }) - enemyValue({ uid: 0, id })) / 10;
  return d.type === 'stranger' ? 0.1 : 0;
}
/** 变成蟾蜍 3 回合（变异者可以改为失去 1 条生命：对所有变蟾蜍的效果都生效，统一在 g.toadify 里处理） */
function toadOrLife(g: Game, p: Player) {
  g.toadify(p);
}
/** 角色的起始格（换算到大灾变版图） */
const CHARACTER_START = (g: Game, p: Player): string => {
  const st = p.char ? CHARACTER[p.char]?.start : undefined;
  return (st && (CATACLYSM_FROM_BASE[st] ?? st)) || 'o0';
};

/** 大灾变的神殿表（神殿祭司同） */
function* templeTable(g: Game, p: Player): Gen {
  const rate = (s: number) => [0, 0, -1, -0.6, -0.4, -0.4, 0.2, 0.3, 0.5, 0.5, 0.6, 0.5, 0.6][s];
  const dice = yield* g.roll(p, 2, '神殿祈祷', { rate: (x) => rate(x[0] + x[1]) });
  const s = dice[0] + dice[1];
  if (s === 2) yield* g.loseLife(p, 2, '神殿');
  else if (s === 3) yield* g.loseLife(p, 1, '神殿');
  else if (s === 4) yield* dropOne(g, p, ['follower'], '失去 1 名随从');
  else if (s === 5) yield* dropOne(g, p, ['object'], '失去 1 件物品');
  else if (s === 6) g.replenishFate(p, 1);
  else if (s === 7) g.heal(p, 1);
  else if (s === 8) yield* g.gainCraft(p, 1);
  else if (s === 9) g.gainStr(p, 1);
  else if (s === 10) yield* g.gainSpell(p, 1);
  else if (s === 11) g.gainFate(p, 2);
  else g.gainLife(p, 2);
}
/** 抽 1 张大灾变术士任务 */
function* drawQuest(g: Game, p: Player): Gen {
  const list = g.s.quests.filter((q) => q.startsWith('q_cx_'));
  if (!list.length) return;
  const id = list[g.rand(list.length)];
  g.s.quests = g.s.quests.filter((q) => q !== id);
  if (p.quest) {
    g.s.quests.push(p.quest.id);
    p.quest = null;
  }
  yield* acceptQuest(g, p, id);
}
/** 敌人“抽到时放到某格”：把它和角色交出的东西放过去 */
function* placeOnDraw(g: Game, p: Player, c: CardInst, what: 'object' | 'follower' | 'any_follower' | 'all_objects' | 'all_followers'): Gen<boolean> {
  const to = CATACLYSM_PLACED_ON_DRAW[c.id];
  if (!to || !g.s.spaces[to]) return false;
  const moved = to !== p.space;
  // 先把牌放到格上再询问（不让牌悬空）；留在原格的话，交还给抽牌流程前再拿下来
  g.s.spaces[to].cards.push(c);
  const st = g.s.spaces[to];
  const who = what.startsWith('all') ? g.living() : [p];
  // 荒木林奴隶贩子：把你的 1 名随从，或任意区域中 1 张正面朝上的怪客，放到森林（由你选）
  if (what === 'any_follower') {
    const strangers: { sp: string; c: CardInst }[] = [];
    for (const [sp, x] of Object.entries(g.s.spaces)) if (sp !== to) for (const y of x.cards) if (!y.jailed && CARD[y.id]?.type === 'stranger') strangers.push({ sp, c: y });
    const opts: Option[] = [
      ...p.followers.map((f) => ({ v: 'f' + f.uid, label: `你的随从【${cardName(f.id)}】`, rate: -0.2 - itemValue(g, p, f) })),
      ...strangers.map((x) => ({ v: 's' + x.c.uid, label: `${spaceName(x.sp)}的怪客【${cardName(x.c.id)}】`, rate: 0 })),
    ];
    if (opts.length) {
      const v = opts.length === 1 ? opts[0].v : yield* g.ask(p.seat, 'drop', `荒木林奴隶贩子：把什么送到${spaceName(to)}？`, opts);
      const f = p.followers.find((x) => 'f' + x.uid === v);
      const sx = strangers.find((x) => 's' + x.c.uid === v);
      if (f) {
        p.followers = p.followers.filter((y) => y !== f);
        st.cards.push(f);
        yield* g.fixObjects(p);
      } else if (sx) {
        removeAt(g, sx.sp, sx.c);
        st.cards.push(sx.c);
      }
    }
  } else for (const q of who) {
    const list = what.includes('object') ? q.objects : q.followers;
    if (!list.length) continue;
    const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(q.seat, 'drop', `把 1 ${what.includes('object') ? '件物品' : '名随从'}送到${spaceName(to)}`, list.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: -itemValue(g, q, x) })));
    const x = list.find((y) => String(y.uid) === v)!;
    q.objects = q.objects.filter((y) => y !== x);
    q.followers = q.followers.filter((y) => y !== x);
    st.cards.push(x);
    yield* g.fixObjects(q);
    yield* g.fixSpells(q);
  }
  g.log(`【${cardName(c.id)}】去了${spaceName(to)}`, { kind: 'warn', space: to });
  if (!moved) removeAt(g, to, c);
  return moved;
}
/** 掷骰表：place 卡的 2 颗骰表 */
function* roll2(g: Game, p: Player, why: string, good: number): Gen<number> {
  const d = yield* g.roll(p, 2, why, { rate: (x) => (x[0] + x[1] >= good ? 0.5 : -0.3) });
  return d[0] + d[1];
}

// ---------- 结局：诅咒教团 ----------

/** 邪教徒朝危难平原走 1 格：外域走向哨兵，过桥到中域，走向威能之门，再进危难平原 */
function cultStep(sp: string): string {
  if (sp === 'o4') return 'm3';
  if (sp === 'm0') return 'i0';
  const ring = SPACE[sp]?.region === 'outer' ? OUTER : SPACE[sp]?.region === 'middle' ? MIDDLE : null;
  if (!ring) return sp;
  const target = ring === OUTER ? 'o4' : 'm0';
  const i = ring.indexOf(sp);
  const t = ring.indexOf(target);
  const fwd = (t - i + ring.length) % ring.length;
  return fwd <= ring.length / 2 ? ring[(i + 1) % ring.length] : ring[(i - 1 + ring.length) % ring.length];
}
const cultDist = (sp: string) => {
  let n = 0;
  for (let cur = sp; cur !== 'i0' && n < 40; cur = cultStep(cur)) n++;
  return n;
};
/** 两格之间大致要走几步（外域 / 中域之间经哨兵桥） */
function cultTravel(a: string, b: string): number {
  const ring = (x: string) => (SPACE[x]?.region === 'outer' ? OUTER : SPACE[x]?.region === 'middle' ? MIDDLE : null);
  const d = (r: string[], x: string, y: string) => {
    const k = Math.abs(r.indexOf(x) - r.indexOf(y));
    return Math.min(k, r.length - k);
  };
  const ra = ring(a);
  const rb = ring(b);
  if (!ra || !rb) return 99;
  if (ra === rb) return d(ra, a, b);
  return ra === OUTER ? d(OUTER, a, 'o4') + 1 + d(MIDDLE, 'm3', b) : d(MIDDLE, a, 'm3') + 1 + d(OUTER, 'o4', b);
}
/** AI 用：该去拦哪个邪教徒所在的格子（路程 + 它离危难平原的距离最小的） */
function cultTarget(g: Game, p: Player): string | null {
  let best: string | null = null;
  let score = Infinity;
  for (const x of cultists(g)) {
    const v = cultTravel(p.space, x.sp) + cultDist(x.sp);
    if (v < score) {
      score = v;
      best = x.sp;
    }
  }
  return best;
}
function cultists(g: Game): { sp: string; c: CardInst }[] {
  const out: { sp: string; c: CardInst }[] = [];
  for (const [sp, st] of Object.entries(g.s.spaces)) for (const c of st.cards) if (isDenizen(c)) out.push({ sp, c });
  return out;
}

/** 唯一护符现在在哪（只在唯一护符结局、护符牌堆空了时有意义）：none 表示拿不到（taker 自己拿着、藏在暗袋里、已经出局） */
function oneTalismanAt(g: Game, taker: Player): { card: CardInst; from?: Player; space?: string; none?: boolean; take: () => void } | null {
  const id = g.s.ext.oneTalisman as string | undefined;
  if (g.s.ending !== 'end_one_talisman' || !id) return null;
  const nothing = { card: { uid: 0, id }, none: true, take: () => {} };
  for (const q of g.s.players) {
    const c = q.objects.find((o) => o.id === id);
    if (!c) continue;
    // 自己拿着就没什么可拿的；暗袋里的东西不能被拿走（“不能”优先）
    if (q === taker || protectedObj(c)) return nothing;
    return { card: c, from: q, take: () => { q.objects = q.objects.filter((o) => o !== c); } };
  }
  for (const [sp, st] of Object.entries(g.s.spaces)) {
    const c = st.cards.find((o) => o.id === id && !o.jailed);
    if (c) return { card: c, space: sp, take: () => { st.cards = st.cards.filter((o) => o !== c); } };
  }
  return nothing;
}

/** 奇迹之地：遭遇后可以收走的牌（力量类：敌人、物品、地点；智力类：事件、怪客、随从） */
const WONDER_STR = ['enemy', 'object', 'magic', 'place'];
const WONDER_CRAFT = ['event', 'stranger', 'follower'];
/** 找到刚遭遇过的牌现在在哪，返回把它拿出来的函数（已经不在角色、格子或刚进的弃牌堆里就返回 null） */
function wonderLocate(g: Game, p: Player, c: CardInst, mark: number): (() => void) | null {
  for (const k of ['objects', 'followers', 'trophies'] as const) if (p[k].includes(c)) return () => { p[k] = p[k].filter((x) => x !== c); };
  for (const st of Object.values(g.s.spaces)) if (st.cards.includes(c)) return () => { st.cards = st.cards.filter((x) => x !== c); };
  const pile = g.discardPile(c.id);
  const i = pile ? pile.lastIndexOf(c.id) : -1;
  if (pile && i >= mark) return () => { pile.splice(i, 1); };
  return null;
}
/** 奇迹之地：每回合各一次（力量类、智力类），遭遇后掷 2 颗骰不超过力量 / 智力，就把那张牌面朝下收进游戏区 */
function* wonderTake(g: Game, p: Player, cards: CardInst[], marks: number[]): Gen {
  for (const [kind, types] of [['str', WONDER_STR], ['craft', WONDER_CRAFT]] as const) {
    const key = `wonder${kind === 'str' ? 'S' : 'C'}${p.seat}`;
    if (g.s.ext[key] === g.s.turn || !alive(p)) continue;
    const list = cards.map((c, k) => ({ c, take: wonderLocate(g, p, c, marks[k] ?? 0) })).filter((x) => x.take && types.includes(CARD[x.c.id]?.type as string));
    if (!list.length) continue;
    const need = kind === 'str' ? strength(g.s, p) : craft(g.s, p);
    // 2 颗骰之和 ≤ need 的概率
    const prob = Math.max(0, Math.min(36, [0, 0, 1, 3, 6, 10, 15, 21, 26, 30, 33, 35, 36][Math.min(12, Math.max(0, need))])) / 36;
    // 失败没有损失（照常保留 / 弃掉）；成功时手里的物品、随从要交出来，所以按它的价值打折
    const loss = (c: CardInst) => (p.objects.includes(c) || p.followers.includes(c) ? Math.max(0, itemValue(g, p, c)) : 0);
    const v = yield* g.ask(p.seat, 'choice', `奇迹之地：要不要掷 2 颗骰（不超过${kind === 'str' ? `力量 ${need}` : `智力 ${need}`}）把刚遭遇的一张牌面朝下收起来？（每回合一次）`, [
      { v: 'no', label: '不收', rate: 0 },
      ...list.map(({ c }) => ({ v: String(c.uid), label: `收【${cardName(c.id)}】`, rate: prob * (1 - loss(c)) - 0.1 })),
    ], { resp: { def: 'no', src: 'end_lands_of_wonder' } });
    const hit = list.find((x) => String(x.c.uid) === v);
    if (!hit) continue;
    g.s.ext[key] = g.s.turn;
    const d = yield* g.roll(p, 2, '奇迹之地', { rate: (x) => (x[0] + x[1] <= need ? 1 : -1) });
    if (d[0] + d[1] > need) {
      g.log(`${p.name} 没能收起【${cardName(hit.c.id)}】`, { seat: p.seat });
      continue;
    }
    // 牌面朝下放在角色的游戏区（不再回到牌堆），只记张数
    hit.take!();
    yield* g.fixObjects(p);
    yield* g.fixSpells(p);
    p.tokens ??= {};
    p.tokens.wonder = (p.tokens.wonder ?? 0) + 1;
    g.log(`${p.name} 收起了【${cardName(hit.c.id)}】（奇迹 ${p.tokens.wonder}）`, { kind: 'gain', seat: p.seat });
  }
}

/** 闪现：向任意方向传送 1 格（外域 / 中域沿环形，角落版图沿路线前后） */
function blinkDests(space: string): string[] {
  const ring = regionSpaces(space);
  const i = ring.indexOf(space);
  if (i < 0 || ring.length < 2) return [];
  return [...new Set([ring[(i + 1) % ring.length], ring[(i - 1 + ring.length) % ring.length]])].filter((x) => x !== space);
}
/** AI 用：格上的冒险牌对 t 有多不利（正数＝打不过的敌人，负数＝等着他拿的东西） */
function spotThreat(g: Game, t: Player, sp: string): number {
  let n = 0;
  for (const c of g.s.spaces[sp]?.cards ?? []) {
    const d = CARD[c.id];
    if (!d || c.jailed) continue;
    if (d.type === 'enemy') n += enemyValue(c) - (d.str ? strength(g.s, t, { battle: true }) : craft(g.s, t, { psychic: true }));
    else if (['object', 'magic', 'follower'].includes(d.type)) n -= 2;
  }
  return n;
}
/** 闪现 t：由施法者选落点（对自己施放挑好格，对别人挑坏格） */
function* blink(g: Game, caster: Player, t: Player): Gen {
  const list = blinkDests(t.space);
  if (!list.length) return;
  const self = caster === t;
  const to = list.length === 1 ? list[0] : yield* g.ask(caster.seat, 'choice', `闪现：把${self ? '你' : ` ${t.name} `}传送到哪一格？`,
    list.map((x) => ({ v: x, label: spaceName(x), rate: ((self ? -1 : 1) * spotThreat(g, t, x)) / 8 })), { spaces: list });
  g.moveTo(t, to, '闪现');
}
const CONSTRUCT_TERRAIN = ['terrain_settlement', 'terrain_outpost', 'terrain_highway', 'terrain_monastery', 'terrain_bonefield'];
/** 奥术营造只能放在外域 / 中域（地形牌的通例） */
const constructOk = (g: Game, sp: string) => !!g.s.spaces[sp] && ['outer', 'middle'].includes(SPACE[sp]?.region);
/** AI 用：某种地形对停在上面的角色有多好 */
function terrainGood(t: Player, id: string): number {
  if (id === 'terrain_monastery') return t.align === 'good' ? 0.5 : t.align === 'evil' ? -0.8 : 0.1;
  if (id === 'terrain_bonefield') return t.align === 'evil' ? 0.5 : t.align === 'good' ? -0.8 : 0.15;
  return id === 'terrain_settlement' ? 0.2 : id === 'terrain_outpost' ? 0.1 : 0;
}
/** 奥术营造：在 t 刚结束移动的格子放一张地形牌（对自己挑好的，对别人挑坏的） */
function* construct(g: Game, caster: Player, t: Player): Gen {
  if (!constructOk(g, t.space)) return;
  const self = caster === t;
  const v = yield* g.ask(caster.seat, 'choice', `奥术营造：在${spaceName(t.space)}放什么地形？`, CONSTRUCT_TERRAIN.map((id) => ({ v: id, label: cardName(id), rate: (self ? 1 : -1) * terrainGood(t, id) })), { spaces: [t.space] });
  placeTerrain(g, t.space, v);
}
/** 别人刚结束移动：持有闪现 / 奥术营造的其他角色可以对他（他的格子）施放 */
function* afterOtherMove(g: Game, p: Player): Gen {
  for (let guard = 0; guard < 8 && alive(p); guard++) {
    const asks: { seat: number; tag: 'spell'; prompt: string; options: Option[]; resp: Respond }[] = [];
    const holders: Player[] = [];
    for (const q of g.others(p)) {
      if (!canCastNow(g, q)) continue;
      const opts: Option[] = [];
      // 诅咒教团苏醒后大家是一伙的，AI 不互相使绊子
      const coop = cultOn(g);
      if (g.castable(q, 'blink_spell') && !spellImmune(g.s, p) && blinkDests(p.space).length) {
        const here = spotThreat(g, p, p.space);
        const worst = Math.max(...blinkDests(p.space).map((x) => spotThreat(g, p, x)));
        const gain = worst - here;
        opts.push({ v: 'blink', label: '对他施放【闪现】', rate: coop ? -1 : gain >= 3 ? 0.1 + gain / 10 : -0.6 });
      }
      if (g.castable(q, 'arcane_construction') && regionOf(q.space) === regionOf(p.space) && constructOk(g, p.space)) {
        const worst = Math.min(...CONSTRUCT_TERRAIN.map((id) => terrainGood(p, id)));
        opts.push({ v: 'construct', label: `对${spaceName(p.space)}施放【奥术营造】`, rate: coop ? -1 : worst <= -0.5 ? 0.15 : -0.6 });
      }
      if (!opts.length) continue;
      holders.push(q);
      asks.push({ seat: q.seat, tag: 'spell', prompt: `${p.name} 移动到了${spaceName(p.space)}，要施放法术吗？`, options: [{ v: 'no', label: '不施放', rate: 0 }, ...opts], resp: { def: 'no', src: opts[0].v === 'blink' ? 'blink_spell' : 'arcane_construction' } });
    }
    if (!asks.length) return;
    const ans = yield* g.askAll(asks);
    const i = ans.findIndex((a) => a !== 'no');
    if (i < 0) return;
    const q = holders[i];
    if (ans[i] === 'blink') {
      const c = g.castable(q, 'blink_spell')!;
      if (!(yield* castSpell(g, q, c, false, p))) continue;
      // 被反射：施法者自己被传送（不在自己的回合，不遭遇）
      yield* blink(g, q, takeReflected(g) ? q : p);
    } else {
      const c = g.castable(q, 'arcane_construction')!;
      if (!(yield* castSpell(g, q, c))) continue;
      yield* construct(g, q, p);
    }
  }
}

// ======================================================================

register({
  ending: {
    end_eternal_crown: {
      id: 'end_eternal_crown', pack: 'cataclysm', name: '永恒王冠',
      text: '独自在谕令王冠上的角色每回合开始施放谕令术：1 自己失去 1 条生命；2 所有角色失去 1 条生命；3–5 其他所有角色失去 1 条生命；6 其他角色中生命最少的被杀死。王冠上有别人时必须遭遇他。',
      *crownTurn(g, p) {
        const [d] = yield* g.roll(p, 1, '永恒王冠', { rate: (x) => [0, -1, -0.3, 0.6, 0.6, 0.6, 1][x[0]] });
        g.log(`永恒王冠 ${d}：${ETERNAL_CROWN_CHART[d - 1]}`, { kind: 'warn', seat: p.seat });
        if (d === 1) yield* g.loseLife(p, 1, '永恒王冠');
        else if (d === 2) for (const q of g.living()) yield* g.loseLife(q, 1, '永恒王冠');
        else if (d <= 5) for (const q of g.others(p)) yield* g.loseLife(q, 1, '永恒王冠');
        else {
          const others = g.others(p);
          const low = Math.min(...others.map((q) => q.lives));
          for (const q of others.filter((x) => x.lives === low)) yield* g.loseLife(q, q.lives, '永恒王冠');
        }
        return true;
      },
    },
    end_cult_of_the_damned: {
      id: 'end_cult_of_the_damned', pack: 'cataclysm', name: '诅咒教团', hiddenOnly: true, crownShared: true,
      text: '★ 翻开时在城市、酒馆、森林、村庄、墓地、礼拜堂各放 1 名居民，此后居民都是力量 4 的邪教徒，居民牌堆移出游戏。每名角色回合开始把与人数相同的邪教徒朝危难平原各移 1 格；有邪教徒到达危难平原，所有人都输；版图上没有邪教徒了，所有人都赢。',
      *crownArrive(g, p) {
        if (g.s.ext.cult) return;
        g.s.ext.cult = true;
        // 先清掉版图上原有的居民，再各放 1 名
        for (const x of cultists(g)) {
          removeAt(g, x.sp, x.c);
          g.discard(x.c);
        }
        for (const sp of CULT_DENIZEN_SPACES) {
          const c = g.drawAdventure('denizen');
          if (c && g.s.spaces[sp]) g.s.spaces[sp].cards.push(c);
        }
        g.s.ext.denizensGone = true;
        g.log('诅咒教团苏醒了：居民们化作邪教徒，向危难平原进发', { kind: 'warn' });
        // AI：落到最紧迫的邪教徒上游 3 格左右，下回合好拦截
        const hot = cultTarget(g, p);
        const list = [...OUTER, ...MIDDLE];
        const to = yield* g.ask(p.seat, 'choice', '诅咒教团：传送到内域以外哪一格？', list.map((x) => ({ v: x, label: spaceName(x), rate: hot ? -Math.abs(cultTravel(x, hot) - 3.5) : 0 })), { spaces: list });
        g.moveTo(p, to, '传送');
        p.inner = null;
        throw new EndTurn('诅咒教团');
      },
      *turnStart(g, p) {
        if (!g.s.ext.cult || !alive(p)) return;
        const list = cultists(g);
        if (!list.length) throw new GameOver(p.seat, '邪教徒全部被消灭，所有角色共同获胜', g.s.players.filter((q) => !q.out).map((q) => q.seat));
        const n = Math.min(list.length, g.s.players.filter((q) => !q.out).length);
        // 先移离危难平原最远的
        list.sort((a, b) => cultDist(b.sp) - cultDist(a.sp));
        for (const x of list.slice(0, n)) {
          const to = cultStep(x.sp);
          removeAt(g, x.sp, x.c);
          g.s.spaces[to].cards.push(x.c);
          if (to === 'i0') throw new GameOver(null, '邪教徒到达了危难平原，所有角色都输了');
        }
      },
      *crownTurn() {
        return true;
      },
      // AI：教团苏醒后一起去拦邪教徒（离危难平原越近、离自己越近的越优先）
      aiGoal(g, p) {
        if (!g.s.ext.cult) return null;
        const t = cultTarget(g, p);
        if (!t) return null;
        const r = (x: string) => SPACE[x]?.region;
        // 不在同一环：先去哨兵桥（外域 → 中域走哨兵格；中域 → 外域走桥的中域一侧）
        if (r(t) === r(p.space)) return t;
        if (r(p.space) === 'outer' && r(t) === 'middle') return 'o4';
        if (r(p.space) === 'middle' && r(t) === 'outer') return 'm3';
        return null;
      },
      // 教团苏醒后登上王冠不会赢：让 AI 离开内域（沿用“结局条件未满足”的走法）
      crownReady: (g) => !g.s.ext.cult,
      aiSpace(g, p, sp) {
        if (!g.s.ext.cult) return 0;
        // 困在角落版图里的：往出口走，能回到外域 / 中域就回去
        const ring = (x: string) => ['outer', 'middle'].includes(SPACE[x]?.region);
        if (!ring(p.space)) {
          if (ring(sp)) return 2;
          const path = [DUNGEON, HIGHLAND, WOODLAND].find((x) => x.includes(sp));
          if (path) return -path.indexOf(sp) * 0.15;
        }
        const n = g.s.spaces[sp]?.cards.filter(isDenizen).length ?? 0;
        if (!n) return 0;
        // 邪教徒力量 4：打得过就一定要落上去；离危难平原越近越急
        const diff = strength(g.s, p, { battle: true }) - CULT_CULTIST.str;
        return (diff >= 0 ? 3 : diff >= -2 ? 1.5 : 0.3) + Math.max(0, 6 - cultDist(sp)) * 0.3;
      },
    },
    end_lands_of_wonder: {
      id: 'end_lands_of_wonder', pack: 'cataclysm', name: '奇迹之地', revealedOnly: true,
      text: '★ 抽牌格多抽 1 张；每回合一次，可以掷 2 颗骰（不超过力量 / 智力）把遭遇的一张牌面朝下收进自己的游戏区。第一个带着 12 张以上到达谕令王冠的角色获胜。',
      crownReady: (g, p) => (p.tokens?.wonder ?? 0) >= LANDS_OF_WONDER_GOAL,
      *crownArrive(g, p) {
        if ((p.tokens?.wonder ?? 0) >= LANDS_OF_WONDER_GOAL) throw new GameOver(p.seat, `带着 ${p.tokens!.wonder} 张奇迹抵达谕令王冠`);
      },
      *crownTurn(g, p) {
        if ((p.tokens?.wonder ?? 0) >= LANDS_OF_WONDER_GOAL) throw new GameOver(p.seat, `带着 ${p.tokens!.wonder} 张奇迹抵达谕令王冠`);
        return true;
      },
    },
    end_one_talisman: {
      id: 'end_one_talisman', pack: 'cataclysm', name: '唯一护符', revealedOnly: true,
      text: '只有一张护符（唯一护符），持有者力量、智力各 +2；获得护符时改为拿走唯一护符（从别人手里也要拿过来）。第一个持有唯一护符到达谕令王冠的角色获胜。',
      crownReady: (g, p) => p.objects.some((o) => o.id === g.s.ext.oneTalisman),
      *setup(g) {
        const deck = (g.s.decks.ctalisman ??= [...CATACLYSM_TALISMANS]);
        const real = deck.filter((x) => x !== CATACLYSM_FALSE_TALISMAN);
        const one = real[g.rand(real.length)] ?? 'talisman_of_power';
        g.s.ext.oneTalisman = one;
        g.s.decks.ctalisman = [one];
        g.log(`唯一护符是【${cardName(one)}】`, { kind: 'warn' });
      },
      *crownArrive(g, p) {
        if (p.objects.some((o) => o.id === g.s.ext.oneTalisman)) throw new GameOver(p.seat, '带着唯一护符抵达谕令王冠');
      },
      *crownTurn(g, p) {
        if (p.objects.some((o) => o.id === g.s.ext.oneTalisman)) throw new GameOver(p.seat, '带着唯一护符抵达谕令王冠');
        return true;
      },
    },
  },

  space: {
    *cx_village(g, p) { yield* denizenSpace(g, p, 'village'); },
    *cx_city(g, p) { yield* denizenSpace(g, p, 'city'); },
    *cx_tavern(g, p) { yield* denizenSpace(g, p, 'tavern'); },
    *cx_castle(g, p) {
      if (isChar(p, 'black_knight') && p.lives < lifeValue(p) && (yield* g.yesNo(p.seat, '黑骑士：要不要在城堡休整，恢复全部生命？（不再遭遇这一格）', '休整', '遭遇', [0.6, 0], { resp: { src: 'char:black_knight' } }))) return void g.heal(p);
      yield* denizenSpace(g, p, 'castle');
    },
    *cx_graveyard(g, p) {
      if (p.align === 'good') yield* g.loseLife(p, 1, '墓地');
      if (alive(p)) yield* denizenSpace(g, p, 'graveyard');
    },
    *cx_chapel(g, p) {
      if (p.align === 'evil') yield* g.loseLife(p, 1, '礼拜堂');
      if (alive(p)) yield* denizenSpace(g, p, 'chapel');
    },
    *terrain_settlement(g, p) { yield* denizenSpace(g, p, null); },
    *terrain_outpost(g, p) {
      yield* drawCards(g, p, 2);
      yield* resolveCards(g, p, { blocked: false, runes: true });
    },
    *terrain_highway(g, p) {
      yield* drawCards(g, p, 1);
      yield* resolveCards(g, p, { blocked: false });
    },
    *terrain_monastery(g, p) {
      if (p.align === 'good') g.gainFate(p, 1);
      else if (p.align === 'evil') yield* g.loseLife(p, 1, '修道院');
      else if (p.gold >= 1 && (yield* g.yesNo(p.seat, '修道院：要不要付 1 金币，获得 1 点命运？', '付', '不付', [0.2, 0]))) {
        g.loseGold(p, 1);
        g.gainFate(p, 1);
      }
    },
    *terrain_bonefield(g, p) {
      if (p.align === 'evil') g.gainLife(p, 1);
      else if (p.align === 'good') yield* g.loseLife(p, 1, '尸骨场');
      else if (p.gold >= 1 && (yield* g.yesNo(p.seat, '尸骨场：要不要付 1 金币，获得 1 条生命？', '付', '不付', [0.3, 0]))) {
        g.loseGold(p, 1);
        g.gainLife(p, 1);
      }
    },
    *cx_crags(g, p) {
      if (isChar(p, 'barbarian') && (yield* g.yesNo(p.seat, '野蛮人在峭壁：不掷骰，改为恢复 1 条生命或 1 点命运？', '休整', '掷骰', [0.5, 0], { resp: { src: 'char:barbarian' } }))) {
        const life = p.lives < lifeValue(p) && (p.fate >= fateValue(p) || (yield* g.yesNo(p.seat, '恢复生命还是命运？', '1 条生命', '1 点命运', [0.5, 0.3])));
        if (life) g.heal(p, 1);
        else g.replenishFate(p, 1);
        return;
      }
      const d = yield* d6(g, p, '峭壁', [0, -0.5, -0.5, 0.2, 0.2, 0, 0], hasFol(p, 'deadlands_survivor') ? 1 : 0);
      if (d <= 2) {
        if (!p.objects.length || !(yield* g.yesNo(p.seat, '迷路了：弃掉 1 件物品，还是失去下一回合？', '弃物品', '失去回合', [-0.3, -0.4]))) p.miss++;
        else yield* dropOne(g, p, ['object'], '弃掉哪件物品？');
      } else if (d >= 5) {
        const r = yield* fightCreature(g, p, { name: '食腐者', value: 6, psychic: true, art: 'carrion_eater' }, {});
        if (r === 'win') g.gainStr(p, 1);
        else if (r === 'lose') throw new EndTurn('食腐者');
      }
    },
    *cx_forest(g, p) {
      const d = yield* d6(g, p, '森林', [0, -0.5, -0.5, 0.2, 0.2, 0, 0], hasFol(p, 'deadlands_survivor') ? 1 : 0);
      if (d <= 2) {
        if (!p.followers.length || !(yield* g.yesNo(p.seat, '迷路了：弃掉 1 名随从，还是失去下一回合？', '弃随从', '失去回合', [-0.3, -0.4]))) p.miss++;
        else yield* dropOne(g, p, ['follower'], '弃掉哪名随从？');
      } else if (d >= 5) {
        const r = yield* fightCreature(g, p, { name: '荒木林狂信徒', value: 6, psychic: false, art: 'blightwood_zealot' }, {});
        if (r === 'win') yield* g.gainCraft(p, 1);
        else if (r === 'lose') throw new EndTurn('荒木林狂信徒');
      }
      // 森林里留着的牌照常遭遇
      yield* resolveCards(g, p, { blocked: false });
    },
    *cx_chasm(g, p) {
      yield* dropOne(g, p, ['object', 'follower'], '深渊：弃掉 1 件物品或 1 名随从');
    },
    *cx_warlock(g, p) {
      if (p.quest && !p.quest.id.startsWith('q_cx_')) return;
      if (p.quest && !(yield* g.yesNo(p.seat, `要不要弃掉现在的任务【${cardName(p.quest.id)}】，改抽一张新的？`, '换', '不换', [questTokens(p) ? -0.5 : 0, 0]))) return;
      if (!p.quest && !(yield* g.yesNo(p.seat, '术士洞穴：要不要抽 1 张术士任务？（完成后获得护符）', '接受', '不接', [p.objects.some((o) => CARD[o.id]?.deck === 'talisman') ? -0.3 : 0.6, 0]))) return;
      yield* drawQuest(g, p);
    },
    *cx_temple(g, p) {
      yield* templeTable(g, p);
    },
    // ---- 内域 ----
    *cx_plain_of_peril(g, p) {
      const st = p.inner ?? (p.inner = { done: true });
      st.done = true;
      const others = g.others(p).filter((q) => q.space === p.space);
      if (!others.length || p.seat !== g.s.active) return;
      const q = others.length === 1 ? others[0] : g.p(Number(yield* g.ask(p.seat, 'target', '危难平原：你必须攻击一名角色，选谁？', others.map((x) => ({ v: String(x.seat), label: x.name, rate: (strength(g.s, p) - strength(g.s, x)) / 5 })))));
      // 胜者必须夺走对方 1 条生命作为奖励（不能改拿金币或物品，见 beforeReward）
      const howl = !!g.s.ext.wendigo;
      g.s.ext.cxPeril = true;
      try {
        yield* characterBattle(g, p, q, false);
      } finally {
        delete g.s.ext.cxPeril;
        // 没走到领奖（平手、回避、金像代替奖励……）时收回借用的开关
        if (!howl) delete g.s.ext.wendigo;
      }
    },
    *cx_frozen_spire(g, p) {
      const st = p.inner ?? (p.inner = { done: false });
      if (yield* g.yesNo(p.seat, '冰霜尖塔：掷 1 颗骰，失去等量的生命；还是留下来，下回合再来？', '掷骰', '留下', [p.lives >= 5 ? 0.5 : p.lives === 4 ? 0.1 : -0.5, 0])) {
        st.done = true;
        const [d] = yield* g.roll(p, 1, '刺骨严寒', { rate: (x) => -x[0] / 6 });
        yield* g.loseLife(p, d, '冰霜尖塔');
      }
    },
    *cx_pits(g, p) {
      const st = p.inner ?? (p.inner = { done: false });
      const r = yield* fightCreature(g, p, { name: '雪兽', value: strength(g.s, p, { battle: true }), psychic: false, inner: true, rule: { noEvade: true }, art: 'snow_beast' }, { noEvade: true });
      if (r === 'win') st.done = true;
      else throw new EndTurn('雪兽');
    },
    *cx_mutants_den(g, p) {
      const st = p.inner ?? (p.inner = { done: false });
      const v = g.d6() + g.d6() + g.d6();
      g.log(`变异者的力量：${v}`, { seat: p.seat });
      const r = yield* fightCreature(g, p, { name: '变异者', value: v, psychic: false, inner: true, rule: { noEvade: true }, art: 'mutant_beast|mutant' }, { noEvade: true });
      if (r === 'win') st.done = true;
      else throw new EndTurn('变异者');
    },
    *cx_lich(g, p) {
      const st = p.inner ?? (p.inner = { done: false });
      st.done = true;
      const [d] = yield* g.roll(p, 1, '巫妖', { rate: (x) => -x[0] / 6 });
      let n = d;
      while (n > 0 && p.followers.length && (yield* g.yesNo(p.seat, `要不要弃 1 名随从，少失去 1 条生命？（还要失去 ${n} 条）`, '弃随从', '不弃', [n >= p.lives ? 1 : 0.1, 0]))) {
        yield* dropOne(g, p, ['follower'], '弃哪名随从？', false, false, true);
        n--;
      }
      if (n) yield* g.loseLife(p, n, '巫妖');
    },
    *cx_crown() {},
  },

  event: {
    *apocalypse_storm(g) {
      const regions = new Set(g.living().map((q) => regionOf(q.space)).filter((r) => !['inner', 'crown'].includes(r)));
      for (const [sp, st] of Object.entries(g.s.spaces)) {
        if (!regions.has(SPACE[sp].region)) continue;
        for (const c of st.cards.filter((x) => !x.jailed && ['adventure', 'remnant', 'denizen'].includes(CARD[x.id]?.deck))) {
          removeAt(g, sp, c);
          g.discard(c);
        }
        const tm = terrainMap(g);
        if (tm[sp]) {
          (g.s.decks.terrain ??= []).unshift(tm[sp]);
          delete tm[sp];
        }
      }
      g.log('天启风暴扫过了大地', { kind: 'warn' });
    },
    *chance_meeting(g, p) {
      const c0 = drawDenizen(g);
      if (!c0) return;
      g.s.spaces[p.space].cards.push(c0);
      const [c] = yield* inviteSwap(g, p, g.s.spaces[p.space].cards, [c0]);
      if (!c) return;
      // 拜访后按卡面把这名居民移到某个居民格（不按特质弃掉）；居民自己说“弃掉此牌”的照常弃掉
      yield* visitDenizen(g, p, c, null, true);
      if (!g.s.spaces[p.space].cards.includes(c)) return;
      // 先选去处再挪牌：询问期间牌留在原格，不悬空
      const from = p.space;
      const to = yield* pickSpace(g, p, ['o18', 'o0', 'o2', 'o6', 'o12', 'm1'].filter((x) => g.s.spaces[x]), `把【${cardName(c.id)}】送到哪里？`);
      if (!g.s.spaces[from].cards.includes(c)) return;
      removeAt(g, from, c);
      g.s.spaces[to].cards.push(c);
    },
    *dead_magic(g) {
      g.s.ext.deadMagic = g.s.round + 3;
      g.log('魔法凋零：接下来 3 轮不能施放法术，也不能用魔法物品', { kind: 'warn' });
    },
    *divine_blessings(g, p) {
      yield* gainStrOrCraft(g, p);
      const others = g.others(p);
      if (!others.length) return;
      const q = others.length === 1 ? others[0] : g.p(Number(yield* g.ask(p.seat, 'target', '神圣赐福：让谁获得 1 点力量和 1 点智力？', others.map((x) => ({ v: String(x.seat), label: x.name, rate: -(strength(g.s, x) + craft(g.s, x)) / 20 })))));
      g.gainStr(q, 1);
      yield* g.gainCraft(q, 1);
    },
    *market_day_cataclysm(g, p) {
      for (const q of fromSeat(g, p)) yield* buyFrom(g, q, CATACLYSM_SHOP_PRICES.market_day_cataclysm, '集市日');
    },
    *rebirth(g) {
      for (const q of g.living()) {
        g.heal(q);
        g.replenishFate(q);
      }
    },
    *rebuilding(g, p) {
      for (const q of fromSeat(g, p)) {
        if (q.gold < 1 || !['outer', 'middle'].includes(regionOf(q.space))) continue;
        if (!(yield* g.yesNo(q.seat, '重建：要不要付 1 金币，在你这一格放 1 张地形牌？', '建', '不建', [-0.2, 0], { resp: { src: 'rebuilding' } }))) continue;
        g.loseGold(q, 1);
        yield* chooseTerrain(g, q, q.space, ['terrain_settlement', 'terrain_monastery', 'terrain_bonefield', 'terrain_outpost', 'terrain_highway'], '放什么地形？');
      }
    },
    // 拾荒（X12）：任选一个冒险类牌堆（冒险 / 地下城 / 城市 / 高地 / 林地），弃掉顶上 5 张，再拿走那个弃牌堆最上面的 1 件物品
    *scavenging(g, p) {
      const decks = advDecks(g);
      const deck = decks.length === 1 ? decks[0] : (yield* g.ask(p.seat, 'choice', '拾荒：弃掉哪个牌堆顶的 5 张牌？', decks.map((d) => {
        const { discard } = g.piles(d);
        // AI：弃牌堆里已经有物品的牌堆至少保底能拿到东西
        return { v: d, label: ADV_DECK_NAME[d], rate: discard.some((x) => ['object', 'magic'].includes(CARD[x]?.type)) ? 0.3 : 0.1 };
      }))) as AdvDeck;
      const { draw, discard } = g.piles(deck);
      const top = draw.splice(Math.max(0, draw.length - 5), 5);
      discard.push(...top);
      g.log(`${ADV_DECK_NAME[deck]}牌堆顶的 ${top.length} 张牌被弃掉了`, { seat: p.seat });
      const id = [...discard].reverse().find((x) => ['object', 'magic'].includes(CARD[x]?.type));
      if (!id) return;
      discard.splice(discard.lastIndexOf(id), 1);
      yield* giveCard(g, p, g.inst(id));
    },
    // ---- 遗物事件 ----
    *ancient_vault(g, p) {
      const top = g.s.adventure.slice(-10);
      const objs = top.filter((id) => ['object', 'magic'].includes(CARD[id]?.type));
      g.s.adventure.splice(g.s.adventure.length - top.length, top.length);
      const rest = [...top];
      for (const id of objs) rest.splice(rest.indexOf(id), 1);
      g.s.advDiscard.push(...rest);
      if (!objs.length) return void g.gainGold(p, 3);
      const got = objs.map((id) => g.inst(id));
      g.s.spaces[p.space].cards.push(...got);
      for (const c of got) {
        removeAt(g, p.space, c);
        yield* g.give(p, c);
      }
    },
    *hidden_power(g, p) {
      yield* gainStrOrCraft(g, p, 2);
    },
    *lost_knowledge(g, p) {
      const d = yield* d6(g, p, '失落的知识', [0, -0.6, -0.4, 0.3, 0.3, 0.6, 0.6]);
      if (d === 1) yield* g.forceCraft(p, 1);
      else if (d === 2) p.miss++;
      else if (d <= 4) yield* g.gainSpell(p, 1);
      else yield* g.gainCraft(p, 1);
    },
  },

  onDraw: {
    *ancient_lich(g, p, c) {
      g.s.spaces[p.space].cards.push(c);
      for (const q of g.living()) {
        const n = q.spells.length;
        // 生魂替身：弃法术和随之而来的惩罚是同一个效果，问一次
        if (n && (yield* g.fetchSave(q, `弃掉全部 ${n} 个法术${n === 1 ? '并失去 1 条生命' : n === 2 ? '并失去 1 点智力' : '并变成蟾蜍或失去生命'}`, n + 2))) continue;
        for (const s of q.spells) g.discard(s);
        q.spells = [];
        if (n === 1) yield* g.loseLife(q, 1, '远古巫妖', { fetchAsked: true });
        else if (n === 2) yield* g.loseCraft(q, 1);
        else if (n >= 3) toadOrLife(g, q);
      }
      removeAt(g, p.space, c);
      return false;
    },
    *ashfield_looters(g, p, c) { return yield* placeOnDraw(g, p, c, 'object'); },
    *queen_of_ashes(g, p, c) { return yield* placeOnDraw(g, p, c, 'all_objects'); },
    *blightwood_rabble(g, p, c) { return yield* placeOnDraw(g, p, c, 'all_followers'); },
    *blightwood_slaver(g, p, c) { return yield* placeOnDraw(g, p, c, 'any_follower'); },
    *rusthill_marauders(g, p, c) {
      g.s.spaces[p.space].cards.push(c);
      const list: { sp: string; c: CardInst }[] = [];
      for (const [sp, st] of Object.entries(g.s.spaces)) for (const x of st.cards) if (!x.jailed && CARD[x.id]?.type === 'place' && CARD[x.id]?.deck !== 'terrain') list.push({ sp, c: x });
      if (!list.length) {
        removeAt(g, p.space, c);
        return false;
      }
      const v = list.length === 1 ? String(list[0].c.uid) : yield* g.ask(p.seat, 'target', '锈丘劫掠者：毁掉哪个地点？', list.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.sp)}的【${cardName(x.c.id)}】` })));
      const pick = list.find((x) => String(x.c.uid) === v)!;
      removeAt(g, pick.sp, pick.c);
      g.discard(pick.c);
      removeAt(g, p.space, c);
      return false;
    },
    *undying_horde(g, p) {
      // 没有询问，不会悬空
      for (const q of g.living()) {
        const t = q.trophies.filter((x) => CARD[x.id]?.str !== undefined);
        if (!t.length) continue;
        q.trophies = q.trophies.filter((x) => !t.includes(x));
        g.s.spaces[p.space].cards.push(...t);
      }
      return false;
    },
    *havenville(g, p, c) {
      placeTerrain(g, p.space, 'terrain_settlement');
      const ids = g.s.advDiscard.filter((id) => CARD[id]?.type === 'follower');
      g.s.advDiscard = g.s.advDiscard.filter((id) => CARD[id]?.type !== 'follower');
      c.on = ids.map((id) => g.inst(id));
      return false;
    },
    *trashtown(g, p, c) {
      placeTerrain(g, p.space, 'terrain_settlement');
      const ids = g.s.advDiscard.filter((id) => ['object', 'magic'].includes(CARD[id]?.type));
      g.s.advDiscard = g.s.advDiscard.filter((id) => !['object', 'magic'].includes(CARD[id]?.type));
      c.on = ids.map((id) => g.inst(id));
      return false;
    },
    *meeting_place(g, p, c) {
      c.on = [];
      for (let i = 0; i < 4; i++) {
        const d = drawDenizen(g);
        if (d) c.on.push(d);
      }
      yield* inviteSwap(g, p, c.on, [...c.on]);
      return false;
    },
  },

  enemy: {
    abomination_wraith: { *before(g, p, c) { c.n = g.d6() + g.d6(); }, *onKill(g, p, c) { g.discard(c); yield* g.gainCraft(p, 2); } },
    blightwood_terror: { *before(g, p, c) { c.n = g.d6() + g.d6(); }, *onKill(g, p, c) { g.discard(c); g.gainStr(p, 2); } },
    aeon_demon: {
      *onKill(g, p, c) {
        p.trophies.push(c);
        const ev = [...new Set(g.s.advDiscard.filter((id) => CARD[id]?.type === 'event'))];
        if (!ev.length) return;
        const v = yield* g.ask(p.seat, 'choice', '永劫恶魔：要从弃牌堆选一张事件来遭遇吗？', [{ v: 'no', label: '不遭遇', rate: 0 }, ...ev.map((id) => ({ v: id, label: cardName(id), rate: 0 }))]);
        if (v === 'no') return;
        g.s.advDiscard.splice(g.s.advDiscard.lastIndexOf(v), 1);
        const e = g.inst(v);
        g.s.spaces[p.space].cards.push(e);
        yield* resolveEvent(g, p, e, true);
      },
    },
    queen_of_ashes: {
      value: (g, p) => 5 + g.s.spaces[p.space].cards.filter((x) => ['object', 'magic'].includes(CARD[x.id]?.type)).length,
      *onDefeat(g, p) { yield* dropOne(g, p, ['object'], '灰烬女王：抛弃 1 件物品', true); },
    },
    blightwood_rabble: {
      value: (g, p) => 5 + g.s.spaces[p.space].cards.filter((x) => CARD[x.id]?.type === 'follower').length,
      *onDefeat(g, p) { yield* dropOne(g, p, ['follower'], '荒木林暴民：抛弃 1 名随从', true); },
    },
    ironscale_dragon: {
      winCheck(g) {
        const d = g.d6();
        g.log(`铁鳞龙掷骰：${d}`, { kind: 'roll', dice: [d] });
        if (d >= 4) return false;
        g.s.ext.ironscaleArmour = true;
        return true;
      },
      *onKill(g, p, c) {
        p.trophies.push(c);
        if (g.s.ext.ironscaleArmour) {
          delete g.s.ext.ironscaleArmour;
          yield* takePurchase(g, p, '铁鳞龙：拿 1 件盔甲', isArmour);
        }
      },
    },
    junk_golem: {
      value: (g) => Math.max(1, g.living().reduce((a, q) => a + q.objects.length, 0)),
      *onKill(g, p, c) {
        g.discard(c);
        const list: { q: Player; o: CardInst }[] = [];
        for (const q of g.others(p)) for (const o of q.objects) if (!protectedObj(o)) list.push({ q, o });
        if (!list.length) return;
        const v = yield* g.ask(p.seat, 'take', '废料魔像：从别人那里拿走 1 件物品', list.map((x) => ({ v: String(x.o.uid), label: `${x.q.name} 的【${cardName(x.o.id)}】`, rate: itemValue(g, p, x.o) })));
        const pick = list.find((x) => String(x.o.uid) === v)!;
        yield* g.takeFrom(p, pick.q, pick.o);
      },
    },
    mongrel_sprite: {
      *before(g, p) {
        if (p.gold < 1 || !(yield* g.yesNo(p.seat, '杂种精灵：要不要付 1 金币回避它，并获得 1 点命运？', '付钱', '战斗', [0.3, 0]))) return;
        g.loseGold(p, 1);
        g.gainFate(p, 1);
        return 'skip';
      },
    },
    void_demon: {
      forceStat: (g, p) => (strength(g.s, p) < craft(g.s, p) ? 'str' : 'craft'),
      *onDefeat(g, p, c) {
        const v = yield* loseStrOrCraft(g, p);
        if (v) c.held = [...(c.held ?? []), v];
      },
      // 击败后可以拿走牌上的全部标记，而不是把它留作战利品（X12：原文是“可以”）
      *onKill(g, p, c) {
        const held = c.held ?? [];
        const ns = held.filter((h) => h === 'str').length;
        const nc = held.length - ns;
        const take = held.length > 0 && (yield* g.ask(p.seat, 'choice', `击败了虚空恶魔：拿走牌上的 ${held.length} 个标记，还是把它留作战利品？`, [
          { v: 'tokens', label: `拿走标记（${[ns ? `力量 +${ns}` : '', nc ? `智力 +${nc}` : ''].filter(Boolean).join('、')}）`, rate: held.length * 0.5 },
          { v: 'trophy', label: '留作战利品', rate: 0.3 },
        ])) === 'tokens';
        c.held = undefined;
        if (!take) return void p.trophies.push(c);
        g.discard(c);
        for (const h of held) {
          if (h === 'str') g.gainStr(p, 1);
          else yield* g.gainCraft(p, 1);
        }
      },
    },
    // 食腐兽群（遗物重印）：击败后必须弃掉你的 1 张战利品（卡面是“你的 1 张战利品”，可以是它自己）
    scavenging_beasts_k: {
      *onKill(g, p, c) {
        p.trophies.push(c);
        yield* pickTrophy(g, p, '食腐兽群：弃掉你的 1 张战利品');
      },
    },
    demon_of_decay: { *before(g, p) { yield* dropOne(g, p, ['object'], '腐朽恶魔：弃掉 1 件物品'); } },
    ravenous_wraith: { *before(g, p) { yield* dropOne(g, p, ['follower'], '饕餮怨灵：弃掉 1 名随从'); } },
  },

  stranger: {
    // 星界幽魂（X12）：从任意弃牌堆（冒险、地下城、城市、高地、林地、先驱者……）选 1 张怪客放到此格
    *astral_spirit(g, p, c) {
      yield* recallFromDiscards(g, p, c, 'stranger', '星界幽魂：要从弃牌堆唤回哪位怪客？');
    },
    *brakwater_traders(g, p, c) {
      yield* buyFrom(g, p, CATACLYSM_SHOP_PRICES.brakwater_traders, '咸水镇商队');
      moveCardClockwise(g, p.space, c, 4);
    },
    *fugitive_demon(g, p) {
      const opts: Option[] = [{ v: 'no', label: '不交易', rate: 0 }];
      if (p.fate >= 1 && p.lives < lifeValue(p)) opts.push({ v: 'life', label: '弃 1 点命运换 1 条生命', rate: p.lives <= 2 ? 0.5 : 0.1 });
      if (p.lives > 2) opts.push({ v: 'fate', label: '失去 1 条生命换 1 点命运', rate: -0.1 });
      const v = yield* g.ask(p.seat, 'choice', '逃亡恶魔：要不要交易？', opts);
      if (v === 'life') {
        p.fate--;
        g.gainLife(p, 1);
      } else if (v === 'fate') {
        yield* g.loseLife(p, 1, '逃亡恶魔');
        g.gainFate(p, 1);
      }
    },
    *junk_dealer(g, p, c) {
      if (p.objects.length && (yield* g.yesNo(p.seat, '废品商人：要不要随机弃掉 1 件物品，换购买牌堆里任选的 1 件？', '换', '不换', [0.1, 0]))) {
        yield* dropOne(g, p, ['object'], '废品商人', false, true, true);
        yield* takePurchase(g, p, '挑一件');
      }
      moveCardClockwise(g, p.space, c, 4);
    },
    *order_of_josephine(g, p) {
      // 可以恢复至多 2 条生命；若这样做，另选一名角色获得 1 条生命
      if (p.lives >= lifeValue(p) || !(yield* g.yesNo(p.seat, '圣约瑟芬修会：要不要恢复最多 2 条生命？（另一名角色会获得 1 条生命）', '恢复', '不必', [(lifeValue(p) - p.lives) / 3 - 0.1, 0]))) return;
      g.heal(p, 2);
      const others = g.others(p);
      if (others.length) g.gainLife(yield* pickPlayer(g, p, others, '让谁获得 1 条生命？', (q) => -(strength(g.s, q) + craft(g.s, q)) / 20), 1);
    },
  },

  place: {
    *ashfield_hideout(g, p, c) {
      const [d] = yield* g.roll(p, 1, '灰烬原藏身处', {});
      if (d > strength(g.s, p)) {
        g.gainStr(p, 1);
        yield* dropOne(g, p, ['object'], '弃掉 1 件物品');
      } else {
        g.gainGold(p, 2);
        discardHere(g, p, c);
      }
    },
    *blightwood_shrine(g, p, c) {
      const [d] = yield* g.roll(p, 1, '荒木林神龛', {});
      if (d > craft(g.s, p)) {
        yield* g.gainCraft(p, 1);
        yield* dropOne(g, p, ['follower'], '弃掉 1 名随从');
      } else {
        yield* g.gainSpell(p, 1);
        discardHere(g, p, c);
      }
    },
    // 星界裂隙（X12）：从任意弃牌堆选 1 张地点加到此格
    *astral_rift(g, p, c) {
      yield* recallFromDiscards(g, p, c, 'place', '星界裂隙：要从弃牌堆唤回哪个地点？');
    },
    // 符文门（遗物重印）：下一回合可以不正常移动，改为传送到另一张正面朝上的符文门或任意符文格；用过一次就弃掉
    *rune_gate_k(g, p, c) {
      g.s.ext[`cxRune${p.seat}`] = { turn: g.s.turn, uid: c.uid };
      g.log(`${p.name} 下回合可以传送到另一扇符文门或任意符文格`, { seat: p.seat });
    },
    *havenville(g, p, c) { yield* takeFromCard(g, p, c, '天佑镇：带走 1 名随从'); },
    *trashtown(g, p, c) { yield* takeFromCard(g, p, c, '垃圾镇：拿走 1 件物品'); },
    *meeting_place(g, p, c) {
      const list = c.on ?? [];
      if (!list.length) return discardHere(g, p, c);
      const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(p.seat, 'choice', '聚会所：拜访哪位居民？', list.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: DENIZEN_RATE[x.id] ?? 0 })));
      const d = list.find((x) => String(x.uid) === v)!;
      questToken(g, p, 'stranger_or_denizen');
      const r = DENIZEN[d.id] ? yield* DENIZEN[d.id](g, p, d) : undefined;
      if (r === 'discard') {
        c.on = c.on?.filter((x) => x !== d);
        g.discard(d);
      }
      if (!c.on?.length && g.s.spaces[p.space].cards.includes(c)) discardHere(g, p, c);
    },
    // ---- 遗物地点 ----
    *haunted_castle(g, p, c) {
      const s = yield* roll2(g, p, '闹鬼城堡', 6);
      if (s <= 3) {
        yield* dropOne(g, p, ['object', 'follower'], '恶灵！弃掉 1 件物品或 1 名随从');
        discardHere(g, p, c);
      } else if (s <= 5) p.miss++;
      else if (s <= 8) yield* takePurchase(g, p, '军械库：拿 1 件武器', isWeapon);
      else if (s === 9) g.gainStr(p, 1);
      else if (s <= 11) g.gainGold(p, 4);
      else {
        g.gainStr(p, 2);
        const t = g.takeTalisman();
        if (t) yield* giveCard(g, p, t);
        discardHere(g, p, c);
      }
    },
    *broken_spire(g, p, c) {
      const s = yield* roll2(g, p, '倾颓法塔', 6);
      if (s <= 3) {
        toadOrLife(g, p);
        discardHere(g, p, c);
      } else if (s <= 5) p.miss++;
      else if (s <= 7) yield* g.gainSpell(p, 1);
      else if (s <= 9) yield* g.gainCraft(p, 1);
      else if (s <= 11) yield* g.gainSpell(p, 2);
      else {
        yield* g.gainCraft(p, 2);
        yield* g.gainSpell(p, 1);
        discardHere(g, p, c);
      }
    },
    *ruined_city(g, p, c) {
      const s = yield* roll2(g, p, '废墟之城', 8);
      if (s <= 3) {
        yield* g.loseLife(p, 2, '废墟之城');
        if (g.s.spaces[p.space].cards.includes(c)) discardHere(g, p, c);
      } else if (s <= 7) return;
      else if (s <= 9) g.gainGold(p, 2);
      else {
        yield* takePurchase(g, p, '古董店：挑一件');
        discardHere(g, p, c);
      }
    },
    *toxic_spring(g, p, c) {
      // 牌上 2 个力量标记、2 个智力标记（held 记剩下的）
      const left = (c.held ??= ['str', 'str', 'craft', 'craft']);
      if (!left.length || p.lives <= 1 || !(yield* g.yesNo(p.seat, `毒泉：要不要失去 1 条生命，拿 1 个力量或智力标记？（还剩力量 ${left.filter((x) => x === 'str').length}、智力 ${left.filter((x) => x === 'craft').length}）`, '喝', '不喝', [p.lives >= 4 ? 0.4 : -0.3, 0]))) return;
      yield* g.loseLife(p, 1, '毒泉');
      if (!alive(p)) return;
      const both = left.includes('str') && left.includes('craft');
      const kind = !both ? left[0] : (yield* g.yesNo(p.seat, '拿力量还是智力标记？', '力量', '智力', [strength(g.s, p) >= craft(g.s, p) ? 0.6 : 0.4, 0.5])) ? 'str' : 'craft';
      left.splice(left.indexOf(kind), 1);
      if (kind === 'str') g.gainStr(p, 1);
      else yield* g.gainCraft(p, 1);
      if (!left.length) discardHere(g, p, c);
    },
  },

  onGain: {
    *treasure_chest_cataclysm(g, p, c) {
      p.objects = p.objects.filter((o) => o !== c);
      g.discard(c);
      const val = [0, -0.6, -0.6, 0.3, 0.3, 0.8, 0.8];
      let d = yield* d6(g, p, '打开宝箱', val);
      // 持有藏宝图：可以把点数 +1、+2 或 +3
      if (d < 6 && p.objects.some((o) => o.id === 'treasure_map_cataclysm')) {
        const plus = Number(yield* g.ask(p.seat, 'choice', `宝箱掷出 ${d}：要用藏宝图加几点？`, [0, 1, 2, 3].map((k) => ({ v: String(k), label: k ? `+${k}（${Math.min(6, d + k)}）` : `保持 ${d}`, rate: val[Math.min(6, d + k)] - k * 0.01 })), { resp: { def: '0', src: 'treasure_map_cataclysm' } }));
        d = Math.min(6, d + plus);
      }
      if (d <= 2) yield* g.loseLife(p, 1, '宝箱陷阱');
      else if (d <= 4) g.gainGold(p, 2);
      else {
        // 远古遗物：拿走弃牌堆最上面的 1 件物品，或获得 1 张护符
        const top = [...g.s.advDiscard].reverse().find((x) => ['object', 'magic'].includes(CARD[x]?.type));
        const tal = g.talismanLeft(p);
        const opts: Option[] = [];
        if (top) opts.push({ v: 'item', label: `拿走弃牌堆的【${cardName(top)}】`, rate: itemValue(g, p, { uid: 0, id: top }) });
        if (tal) opts.push({ v: 'talisman', label: '获得 1 张护符', rate: p.objects.some((o) => CARD[o.id]?.deck === 'talisman') ? 0.1 : 0.9 });
        const v = opts.length > 1 ? yield* g.ask(p.seat, 'take', '远古遗物！选一样拿走', opts) : opts[0]?.v;
        if (v === 'item' && top) {
          g.s.advDiscard.splice(g.s.advDiscard.lastIndexOf(top), 1);
          yield* giveCard(g, p, g.inst(top));
        } else if (v === 'talisman') {
          const t = g.takeTalisman();
          if (t) yield* giveCard(g, p, t);
        }
      }
    },
    *false_talisman() {},
  },

  spell: {
    astral_journey: {
      when: ['start'],
      rate: 0.2,
      *cast(g, p) {
        g.gainStr(p, 1);
        yield* g.gainCraft(p, 1);
        return 'end';
      },
    },
    mutation: {
      when: ['start', 'battle'],
      rate: -0.2,
      *cast(g, p) {
        // 力量还是智力 +5（由自己选）
        if (yield* g.yesNo(p.seat, '变异术：本回合力量 +5，还是智力 +5？', '力量 +5', '智力 +5', [strength(g.s, p) >= craft(g.s, p) ? 0.6 : 0.4, 0.5])) p.potion += 5;
        else p.boostCraft = (p.boostCraft ?? 0) + 5;
      },
      *battle() {
        return { extra: 5 };
      },
    },
    // 对自己施放走移动后的法术菜单；别人移动后对他施放见 afterMove 钩子
    blink_spell: {
      when: ['afterMove'],
      rate: -0.3,
      usable: (g, p) => blinkDests(p.space).length > 0,
      *cast(g, p) {
        yield* blink(g, p, p);
        return 'land';
      },
    },
    arcane_construction: {
      when: ['afterMove'],
      rate: -0.3,
      usable: (g, p) => constructOk(g, p.space),
      *cast(g, p) {
        yield* construct(g, p, p);
      },
    },
    curse_of_rust: {
      when: ['afterMove'],
      rate: 0,
      usable: (g, p) => g.others(p).some((q) => q.space === p.space && q.objects.length && !spellImmune(g.s, q)),
      *cast(g, p) {
        const list = g.others(p).filter((q) => q.space === p.space && q.objects.length && !spellImmune(g.s, q));
        if (!list.length) return;
        const q = yield* pickPlayer(g, p, list, '锈蚀诅咒：对谁施放？', (x) => x.objects.length / 5);
        let asked = false;
        let saved = false;
        for (const o of [...q.objects]) {
          const d = g.d6();
          if (d > 3 || saved) continue;
          // 生魂替身：第一件要锈坏、值得保的物品出现时问一次，免掉整个锈蚀诅咒
          if (!asked && cardWorth(o) > 0) {
            asked = true;
            saved = yield* g.fetchSave(q, '物品被锈蚀诅咒锈坏', cardWorth(o));
            if (saved) continue;
          }
          q.objects = q.objects.filter((x) => x !== o);
          g.discard(o);
          g.log(`${q.name} 的【${cardName(o.id)}】锈坏了`, { kind: 'loss', seat: q.seat });
        }
        yield* g.fixSpells(q);
      },
    },
  },

  quest: Object.fromEntries(Object.keys(CATACLYSM_QUEST_TRIGGER).map((id) => [id, { check: (g: Game, p: Player) => [p.quest, ...(p.moreQuests ?? [])].some((q) => q?.id === id && (q.visited?.filter((x) => x === 'cxtok').length ?? 0) >= CATACLYSM_QUEST_TOKENS) }])),

  hooks: [
    {
      *setup(g) {
        if (!on(g)) return;
        const s = g.s;
        shuffle(s, (s.decks.denizen ??= []));
        shuffle(s, (s.decks.remnant ??= []));
        // 护符改为护符牌堆（大灾变 6 张）
        s.decks.ctalisman = [...CATACLYSM_TALISMANS];
        s.talismans = 0;
        // 遗物：面朝下放在遗物符号上
        const rem: Record<string, string[]> = {};
        for (const [sp, n] of Object.entries(CATACLYSM_REMNANT_SPACES)) for (let i = 0; i < n && s.decks.remnant.length; i++) (rem[sp] ??= []).push(s.decks.remnant.pop()!);
        s.ext.remnants = rem;
        // 默认结局：永恒王冠
        if (s.ending === 'command' && !s.ext.dragonOverlay) {
          s.ending = 'end_eternal_crown';
          s.endingRevealed = true;
          g.log('大灾变版图：谕令王冠上的结局是【永恒王冠】', { kind: 'warn' });
        }
      },
      *charStart(g, p) {
        if (isChar(p, 'mutant')) {
          const [d] = yield* g.roll(p, 1, '变异者的起始加成', { fate: false });
          const b = MUTANT_START_BONUS[d - 1];
          if (b.str) g.gainStr(p, b.str);
          if (b.craft) yield* g.gainCraft(p, b.craft);
          if (b.life) g.gainLife(p, b.life);
          if (b.fate) g.gainFate(p, b.fate);
          if (b.spells) yield* g.gainSpell(p, b.spells);
        }
        if (isChar(p, 'scavenger')) {
          const d = (g.s.decks.remnant ??= []);
          g.s.advDiscard.push(...d.splice(Math.max(0, d.length - SCAVENGER_REMNANTS), SCAVENGER_REMNANTS));
        }
      },
      *afterMove(g, p) {
        if (on(g)) yield* afterOtherMove(g, p);
      },
      *landOverride(g, p) {
        if (!on(g)) return false;
        // 翻开遗物
        const rem = g.s.ext.remnants as Record<string, string[]> | undefined;
        const ids = rem?.[p.space];
        if (ids?.length) {
          delete rem![p.space];
          for (const id of ids) {
            const c = g.inst(id);
            g.s.spaces[p.space].cards.push(c);
            g.log(`${spaceName(p.space)}的遗物翻开了：【${cardName(id)}】`, { kind: 'card', card: id, space: p.space });
          }
        }
        // 停在有其他角色的格子：黑骑士的威吓、奥术后裔偷法术（每回合每格一次）
        if (g.s.active !== p.seat) return false;
        const mark = `${g.s.turn}:${p.space}`;
        if (g.s.ext[`landed${p.seat}`] === mark) return false;
        g.s.ext[`landed${p.seat}`] = mark;
        yield* intimidate(g, p);
        if (alive(p)) yield* scionSteal(g, p);
        return false;
      },
      *spaceVisit(g, p, kind) {
        if (!on(g)) return;
        if (kind === 'cx_desert') {
          // 与基础版沙漠相同的免伤物品（魔法物品要能用）、死地幸存者，以及扩展的 desertSafe（圣水）
          const magic = magicUsable(g.s, {}, p);
          const safe = hasObj(p, 'water_bottle') || hasFol(p, 'camel') || hasFol(p, 'deadlands_survivor')
            || (magic && (hasObj(p, 'magic_tankard') || hasObj(p, 'holy_grail') || hasObj(p, 'brew_stein'))) || REG.hooks.some((h) => h.desertSafe?.(g, p));
          if (safe) g.log(`${p.name} 带着水，沙漠伤不到他`, { seat: p.seat });
          else yield* g.loseLife(p, 1, '沙漠');
        }
        if (kind === 'cx_oasis') g.heal(p, 1);
        // 破损武器 / 盔甲：在城市、村庄、城堡付 1 金币换新的
        if (['cx_city', 'cx_village', 'cx_castle'].includes(kind)) for (const o of p.objects.filter((x) => x.id === 'broken_weapon' || x.id === 'broken_armour_remnant')) {
          if (p.gold < 1 || !(yield* g.yesNo(p.seat, `要不要付 1 金币，把【${cardName(o.id)}】修好？`, '修', '不修', [0.4, 0], { resp: { src: o.id } }))) continue;
          g.loseGold(p, 1);
          p.objects = p.objects.filter((x) => x !== o);
          g.discard(o);
          yield* takePurchase(g, p, '挑一件', o.id === 'broken_weapon' ? isWeapon : isArmour);
        }
      },
      *afterDraw(g, p, drawn) {
        if (!on(g)) return;
        // 发掘宝藏：每抽到 1 件物品放 1 个标记（遭遇事件、拜访怪客 / 地点见 afterEncounter / visitCard）
        for (const c of drawn) {
          const t = CARD[c.id]?.type;
          if (t === 'object' || t === 'magic') questToken(g, p, 'draw_object');
        }
        const st0 = g.s.spaces[p.space];
        const items = drawn.filter((c) => st0.cards.includes(c) && ['object', 'magic'].includes(CARD[c.id]?.type));
        // 藏宝图：每抽到 1 件物品，在图上放 1 金币
        const map = p.objects.find((o) => o.id === 'treasure_map_cataclysm');
        if (map && items.length) {
          map.n = (map.n ?? 0) + items.length;
          g.log(`藏宝图上的金币：${map.n}`, { seat: p.seat });
        }
        // 残破圣物：任何角色从冒险牌堆抽到物品时，可以弃掉圣物拿走那件物品
        if (g.deckFor(p) === 'adventure') for (const c of items) for (const q of g.living()) {
          const relic = q.objects.find((o) => o.id === 'broken_relic');
          if (!relic || !st0.cards.includes(c) || !canOwn(q, c.id)) continue;
          if (!(yield* g.yesNo(q.seat, `${q === p ? '你' : p.name} 抽到了【${cardName(c.id)}】：要不要弃掉【残破圣物】，把它拿走？`, '拿走', '不要', [itemValue(g, q, c) - 0.25, 0], { resp: { src: 'broken_relic' } }))) continue;
          q.objects = q.objects.filter((o) => o !== relic);
          g.discard(relic);
          removeAt(g, p.space, c);
          g.log(`${q.name} 用【残破圣物】换来了【${cardName(c.id)}】`, { seat: q.seat, card: c.id });
          yield* giveCard(g, q, c);
          break;
        }
      },
      // 唯一护符：护符牌堆空了还要拿护符时，从持有者手里或所在格上拿走
      seizeTalisman(g, taker) {
        const one = oneTalismanAt(g, taker);
        if (!one) return undefined;
        if (one.none) return null;
        one.take();
        g.log(one.from ? `唯一护符从 ${one.from.name} 手里被夺走了` : `唯一护符从${spaceName(one.space!)}被拿走了`, { kind: 'warn', seat: taker.seat });
        return one.card;
      },
      talismanReachable(g, taker) {
        const one = oneTalismanAt(g, taker);
        return !!one && !one.none;
      },
      // 唯一护符要被弃掉或移出游戏时，改为抛弃在持有者（或当前角色）所在格
      redirectDiscard(g, c) {
        if (g.s.ending !== 'end_one_talisman' || c.id !== g.s.ext.oneTalisman) return false;
        const holder = g.s.players.find((q) => q.objects.includes(c)) ?? (typeof g.s.ext.oneHolder === 'number' ? g.p(g.s.ext.oneHolder) : null) ?? g.cur;
        const sp = g.s.spaces[holder.space] ? holder.space : g.cur.space;
        if (!g.s.spaces[sp].cards.includes(c)) g.s.spaces[sp].cards.push(c);
        g.log(`唯一护符被抛弃在${spaceName(sp)}`, { kind: 'warn', space: sp });
        return true;
      },
      *afterGain(g, p, c) {
        if (g.s.ending === 'end_one_talisman' && c.id === g.s.ext.oneTalisman) g.s.ext.oneHolder = p.seat;
      },
      *afterEncounter(g, p, cards, marks) {
        // 见识奇观：每当你遭遇事件（抽到的、翻开的遗物、永劫恶魔唤回的……）
        if (on(g)) for (const c of cards) if (CARD[c.id]?.type === 'event') questToken(g, p, 'event');
        if (g.s.ending === 'end_lands_of_wonder') yield* wonderTake(g, p, cards, marks);
      },
      // 人民的捍卫者 / 周游世界：每当你拜访怪客 / 地点（不论牌是刚抽到的还是早就在格上的）
      *visitCard(g, p, c, kind) {
        if (on(g)) questToken(g, p, kind === 'stranger' ? 'stranger_or_denizen' : 'place');
      },
      // 危难平原：胜者必须夺走对方 1 条生命（借用“必须夺命”的通用开关，领奖时立刻用掉）
      *beforeReward(g) {
        if (g.s.ext.cxPeril) g.s.ext.wendigo = true;
        return false;
      },
      // 野蛮人：在灵能战斗中落败、刚要失去 1 条生命时，可以掷 1 颗骰，4–6 魔法抗性保护了他，不失去这条生命（仍然输掉这场灵能战斗）
      *saveLife(g, p, why, opts) {
        if (!isChar(p, 'barbarian') || !opts?.fight || !opts.psychic) return false;
        const [d] = yield* g.roll(p, 1, '魔法抗性', { rate: (x) => (x[0] >= 4 ? 1 : -1) });
        if (d < 4) return false;
        g.log(`${p.name} 的魔法抗性保护了他，没有失去生命`, { seat: p.seat });
        return true;
      },
      extraDraw(g) {
        return g.s.ending === 'end_lands_of_wonder' ? 1 : 0;
      },
      *beforeFight(g, p) {
        if (on(g)) questToken(g, p, 'attack_enemy');
      },
      asEnemy(g, c) {
        return cultOn(g) && CARD[c.id]?.type === 'denizen' ? CULT_CULTIST.str : null;
      },
      fightBonus(g, p, psychic, vs) {
        if (!on(g)) return 0;
        // 克雷尔：不能用任何物品（护符和磨刀石的加成也不算）
        if (vs && !('seat' in vs) && vs.rule?.noObjects) return 0;
        let n = 0;
        // 磨刀石：用武器战斗时 +1（启用林地时由林地包结算，避免重复）
        if (!psychic && !g.s.options.packs.includes('woodland') && hasObj(p, 'whetstone') && weaponBonus(g.s, p, { battle: true, noWeapons: !!(vs && !('seat' in vs) && vs.rule?.noWeapons) }) > 0) n += 1;
        // 前哨站（地形）：在这里与生物战斗时，你的攻击骰 +2（不是生物 +2）
        if (vs && !('seat' in vs) && spaceAt(g.s, p.space).kind === 'terrain_outpost') n += 2;
        // 力量 / 智慧 / 不朽 / 唯一护符的属性加成见 stats.ts 的 cxTalismanParts（卡面是属性 +N，不只是战斗加成）
        return n;
      },
      fightMenu(g, p, psychic, vs, tags) {
        const opts: Option[] = [];
        if (!psychic && hasObj(p, 'cataclysm_blade') && !tags.includes('cxblade')) opts.push({ v: 'cx:blade', label: '抛弃大灾变之刃：攻击 +5', rate: 0, uses: 'weapon' });
        return opts;
      },
      *fightAction(g, p, v, psychic, vs, tags) {
        if (v !== 'cx:blade') return null;
        tags.push('cxblade');
        const o = p.objects.find((x) => x.id === 'cataclysm_blade');
        if (o) g.ditch(p, o);
        return { extra: 5 };
      },
      *moveRoll(g, p, steps, first) {
        if (!on(g)) return steps;
        // 车夫：这次改掷 3 颗骰，可以走不超过点数之和的任意格
        if (first && g.s.ext[`wagon${p.seat}`]) {
          delete g.s.ext[`wagon${p.seat}`];
          const n = g.d6() + g.d6() + g.d6();
          g.s.ext[`wagonUp${p.seat}`] = g.s.turn;
          g.log(`${p.name} 坐上车夫的马车：至多移动 ${n} 格`, { seat: p.seat });
          return n;
        }
        // 蒸汽车：可以重掷移动骰（必须接受新的结果）
        if (first && hasObj(p, 'steam_wagon') && (yield* g.yesNo(p.seat, `蒸汽车：要不要重掷移动骰（现在是 ${steps}）？重掷后必须用新点数`, '重掷', '保留', [steps <= 2 ? 0.3 : -0.2, 0], { resp: { src: 'steam_wagon' } }))) {
          steps = g.d6();
          g.log(`${p.name} 发动蒸汽车重掷移动骰：${steps}`, { kind: 'roll', seat: p.seat, dice: [steps] });
        }
        // 拾荒者：掷出 1 可以拾荒
        if (first && steps === 1 && isChar(p, 'scavenger')) {
          const id = [...g.s.advDiscard].reverse().find((x) => ['object', 'magic'].includes(CARD[x]?.type));
          if (id && (yield* g.yesNo(p.seat, `拾荒：要不要拿走弃牌堆的【${cardName(id)}】？拿了就结束回合`, '拾荒', '照常移动', [0.5, 0], { resp: { src: 'char:scavenger' } }))) {
            g.s.advDiscard.splice(g.s.advDiscard.lastIndexOf(id), 1);
            yield* giveCard(g, p, g.inst(id));
            throw new EndTurn('拾荒');
          }
        }
        // 大道：移动骰 ±1
        if (first && spaceAt(g.s, p.space).kind === 'terrain_highway') {
          const v = yield* g.ask(p.seat, 'choice', `大道：移动骰 ${steps}，要调整吗？`, [{ v: '0', label: `保持 ${steps}` }, { v: '1', label: `+1（${steps + 1}）` }, ...(steps > 1 ? [{ v: '-1', label: `-1（${steps - 1}）` }] : [])], { resp: { def: '0', src: 'terrain_highway', stakes: 'blind' } });
          return steps + Number(v);
        }
        return steps;
      },
      *moveOverride(g, p) {
        const k = `cxNext${p.seat}`;
        const nx = g.s.ext[k] as { to: string[]; why: string; carry?: string } | undefined;
        if (!nx) return null;
        delete g.s.ext[k];
        const list = nx.to.filter((x) => g.s.spaces[x] && x !== p.space);
        if (!list.length) return null;
        const from = p.space;
        g.moveTo(p, yield* pickSpace(g, p, list, `${nx.why}：去哪里？`), nx.why);
        // 船夫跟着过去
        if (nx.carry) {
          const c = g.s.spaces[from].cards.find((x) => x.id === nx.carry);
          if (c) {
            removeAt(g, from, c);
            g.s.spaces[p.space].cards.push(c);
          }
        }
        return true;
      },
      moveUpTo(g, p) {
        return g.s.ext[`wagonUp${p.seat}`] === g.s.turn;
      },
      turnMenu(g, p) {
        const opts: Option[] = [];
        if (!on(g)) return opts;
        const map = p.objects.find((o) => o.id === 'treasure_map_cataclysm');
        if (map?.n) opts.push({ v: 'cx:map', label: `弃掉藏宝图，拿走图上的 ${map.n} 金币`, rate: map.n >= 3 ? 0.3 : -0.3 });
        if (isChar(p, 'mutant') && p.lives >= 2 && g.s.ext[`mutate${p.seat}`] !== g.s.turn) opts.push({ v: 'cx:mutate', label: '变异：失去 1 条生命，掷 2 颗骰查变异表', rate: p.lives >= 4 ? 0.2 : -0.5 });
        if (hasFol(p, 'barrowtown_hunter')) {
          const region = regionOf(p.space);
          if (Object.entries(g.s.spaces).some(([sp, st]) => sp !== p.space && SPACE[sp].region === region && st.cards.some((c) => CARD[c.id]?.type === 'enemy'))) opts.push({ v: 'cx:hunt', label: '坟丘镇猎人：去本区域有敌人的格子', rate: 0 });
        }
        const rune = g.s.ext[`cxRune${p.seat}`] as { turn: number } | undefined;
        if (rune && rune.turn !== g.s.turn && runeTargets(g, p).length) opts.push({ v: 'cx:rune', label: '穿过符文门传送', hint: '到另一扇符文门或任意符文格', rate: 0.1 });
        if (hasObj(p, 'mysterious_elixir')) opts.push({ v: 'cx:elixir', label: '喝下神秘药剂', rate: p.lives <= 2 ? 0.2 : -0.3 });
        if (hasObj(p, 'p_scroll') && p.spells.length < spellLimit(g.s, p)) opts.push({ v: 'cx:scroll', label: '弃掉卷轴，获得 1 个法术', rate: 0.2 });
        return opts;
      },
      *turnAction(g, p, v) {
        if (!v.startsWith('cx:')) return false;
        if (v === 'cx:mutate') {
          g.s.ext[`mutate${p.seat}`] = g.s.turn;
          yield* g.loseLife(p, 1, '变异');
          const d = g.d6() + g.d6();
          const t = MUTANT_MUTATION_TABLE[d - 2];
          g.log(`变异（${d}）：${t}`, { kind: 'warn', seat: p.seat });
          if (d === 2) {
            if (!(yield* g.fetchSave(p, '失去 1 点力量和 1 点智力', (strLoss(g, p) + craftLoss(p)) * 2))) {
              g.loseStr(p, 1);
              yield* g.loseCraft(p, 1);
            }
          } else if (d === 3) yield* loseStrOrCraft(g, p);
          else if (d === 4) yield* g.loseLife(p, 1, '变异');
          else if (d === 5) {
            if (p.fate > 0 && !(yield* g.fetchSave(p, '失去 1 点命运', 1))) p.fate--;
          } else if (d <= 7) {
            g.heal(p, 1);
            g.replenishFate(p, 1);
          } else if (d === 8) g.gainFate(p, 2);
          else if (d === 9) g.gainLife(p, 2);
          else if (d === 10) g.gainStr(p, 1);
          else if (d === 11) yield* g.gainCraft(p, 1);
          else {
            g.gainStr(p, 1);
            yield* g.gainCraft(p, 1);
          }
          return true;
        }
        if (v === 'cx:hunt') {
          const region = regionOf(p.space);
          const spots = Object.entries(g.s.spaces).filter(([sp, st]) => sp !== p.space && SPACE[sp].region === region && st.cards.some((c) => CARD[c.id]?.type === 'enemy')).map(([sp]) => sp);
          if (!spots.length) return true;
          g.moveTo(p, yield* pickSpace(g, p, spots, '去哪里狩猎？'), '追猎，来');
          return 'land';
        }
        if (v === 'cx:rune') {
          const rune = g.s.ext[`cxRune${p.seat}`] as { turn: number; uid: number };
          delete g.s.ext[`cxRune${p.seat}`];
          const spots = runeTargets(g, p);
          if (!spots.length) return true;
          // 用过的符文门消失，置入弃牌堆
          for (const [sp, st] of Object.entries(g.s.spaces)) {
            const gate = st.cards.find((x) => x.uid === rune.uid);
            if (gate) {
              removeAt(g, sp, gate);
              g.discard(gate, p);
            }
          }
          g.moveTo(p, yield* pickSpace(g, p, spots, '传送到哪一格？'), '穿过符文门，来');
          return 'land';
        }
        if (v === 'cx:elixir') {
          const o = p.objects.find((x) => x.id === 'mysterious_elixir')!;
          p.objects = p.objects.filter((x) => x !== o);
          g.discard(o);
          const d = yield* d6(g, p, '神秘药剂', [0, -0.6, -0.4, 0.3, 0.3, 0.6, 0.6]);
          if (d === 1) yield* g.forceStr(p, 1);
          else if (d === 2) yield* g.loseLife(p, 1, '神秘药剂');
          else if (d <= 4) g.gainLife(p, 1);
          else g.gainStr(p, 1);
          return true;
        }
        if (v === 'cx:map') {
          const o = p.objects.find((x) => x.id === 'treasure_map_cataclysm')!;
          const n = o.n ?? 0;
          p.objects = p.objects.filter((x) => x !== o);
          g.discard(o);
          g.gainGold(p, n);
          return true;
        }
        if (v === 'cx:scroll') {
          const o = p.objects.find((x) => x.id === 'p_scroll')!;
          p.objects = p.objects.filter((x) => x !== o);
          g.discard(o);
          yield* g.gainSpell(p, 1);
          return true;
        }
        return true;
      },
      *turnStart(g, p) {
        if (!on(g)) return;
        // 算命师 2：这一回合的所有掷骰 -1
        if (g.s.ext[`cursedRolls${p.seat}`] === 'next') g.s.ext[`cursedRolls${p.seat}`] = g.s.turn;
        // 时间宝珠：每轮一次，花宝珠上的 1 个命运标记连续进行两个回合；用完后重新放 3 个，交给左边的玩家
        const orb = p.objects.find((o) => o.id === 'orb_of_time');
        if (orb && magicUsable(g.s, {}, p) && g.s.active === p.seat && g.s.ext[`orbTime${p.seat}`] !== g.s.round
          && (yield* g.yesNo(p.seat, `时间宝珠：要不要花 1 个命运标记（还剩 ${orb.n ?? 3}），连着进行两个回合？`, '再来一回合', '不用', [0.6, 0], { resp: { src: 'orb_of_time' } }))) {
          g.s.ext[`orbTime${p.seat}`] = g.s.round;
          orb.n = (orb.n ?? 3) - 1;
          g.s.extraTurns++;
          g.log(`${p.name} 转动时间宝珠，连着进行两个回合`, { kind: 'warn', seat: p.seat });
          if (orb.n <= 0) {
            orb.n = 3;
            const n = g.s.players.length;
            const left = Array.from({ length: n - 1 }, (_, k) => g.p((p.seat + k + 1) % n)).find(alive);
            if (left) {
              p.objects = p.objects.filter((o) => o !== orb);
              g.log(`时间宝珠的命运标记用完了，交给了 ${left.name}`, { seat: p.seat });
              yield* giveCard(g, left, orb);
            }
          }
        }
        // 天佑镇征募官 / 腐鼻犬 / 垃圾镇窃贼：拿冒险弃牌堆顶的牌
        const top = g.s.advDiscard[g.s.advDiscard.length - 1];
        if (!top) return;
        const t = CARD[top]?.type;
        if (t === 'follower' && hasFol(p, 'havenville_recruiter') && g.others(p).length && p.followers.length > 1 && (yield* g.yesNo(p.seat, `征募官：要不要带走弃牌堆的【${cardName(top)}】？（要把 1 名随从交给别人）`, '带走', '不必', [0.2, 0], { resp: { src: 'havenville_recruiter' } }))) {
          g.s.advDiscard.pop();
          yield* giveCard(g, p, g.inst(top));
          // 把自己的 1 名随从交给另一名角色（都由自己选）
          const fols = p.followers.filter((x) => x.id !== 'havenville_recruiter' && x.id !== top);
          if (fols.length) {
            const v = fols.length === 1 ? String(fols[0].uid) : yield* g.ask(p.seat, 'drop', '交出哪名随从？', fols.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: -itemValue(g, p, x) })));
            const f = fols.find((x) => String(x.uid) === v)!;
            const q = yield* pickPlayer(g, p, g.others(p), `把【${cardName(f.id)}】交给谁？`, (x) => -(strength(g.s, x) + craft(g.s, x)) / 20);
            p.followers = p.followers.filter((x) => x !== f);
            yield* giveCard(g, q, f);
            yield* g.fixObjects(p);
          }
        } else if (t === 'enemy' && hasFol(p, 'rotsnout_dog') && p.trophies.length
          && (yield* g.yesNo(p.seat, `腐鼻犬：要不要把弃牌堆的【${cardName(top)}】叼来当战利品？（要弃掉你的 1 张战利品）`, '叼来', '不必', [enemyValue({ uid: 0, id: top }) > Math.min(...p.trophies.map(enemyValue)) ? 0.4 : -0.3, 0], { resp: { src: 'rotsnout_dog' } }))) {
          // 先把叼来的敌人放进战利品（询问期间不让牌悬空），再从原有的战利品里弃掉 1 张
          g.s.advDiscard.pop();
          const got = g.inst(top);
          const old = [...p.trophies];
          p.trophies.push(got);
          const v = old.length === 1 ? String(old[0].uid) : yield* g.ask(p.seat, 'drop', '腐鼻犬：弃掉哪张战利品？', old.map((t) => ({ v: String(t.uid), label: `${cardName(t.id)}（${enemyValue(t)}）`, rate: -enemyValue(t) / 10 })));
          const drop = old.find((t) => String(t.uid) === v);
          if (drop) {
            p.trophies = p.trophies.filter((t) => t !== drop);
            g.discard(drop);
          }
        } else if ((t === 'object' || t === 'magic') && hasFol(p, 'trashtown_thief') && p.objects.length && (yield* g.yesNo(p.seat, `垃圾镇窃贼：要不要拿走弃牌堆的【${cardName(top)}】？（要抛弃 1 件物品）`, '拿', '不必', [itemValue(g, p, { uid: 0, id: top }) - 0.3, 0], { resp: { src: 'trashtown_thief' } }))) {
          yield* dropOne(g, p, ['object'], '抛弃 1 件物品', true);
          if (g.s.advDiscard[g.s.advDiscard.length - 1] === top) {
            g.s.advDiscard.pop();
            yield* giveCard(g, p, g.inst(top));
          }
        }
      },
      *afterLoseLife(g, p, n) {
        // 守护护符：记下本回合在内域已经失去的生命
        if (!protectedHere(g, p)) return;
        const k = `prot${p.seat}`;
        const rec = g.s.ext[k] as { turn: number; lost: number } | undefined;
        g.s.ext[k] = { turn: g.s.turn, lost: (rec?.turn === g.s.turn ? rec.lost : 0) + n };
      },
      *beforeLoseLife(g, p, n, why, opts) {
        if (!on(g)) return n;
        // 战斗落败时对手禁止用物品 / 法术（克雷尔、波尔杜）：守护护符、医疗包、死亡契约都不能用
        const noObj = banned(opts?.rule, 'object');
        // 守护护符：在内域时每回合至多失去 1 条生命
        if (protectedHere(g, p) && !noObj) {
          const rec = g.s.ext[`prot${p.seat}`] as { turn: number; lost: number } | undefined;
          const left = Math.max(0, 1 - (rec?.turn === g.s.turn ? rec.lost : 0));
          if (n > left) {
            g.log(`守护护符：${p.name} 本回合${left ? '至多再失去 1 条生命' : '不会再失去生命'}`, { seat: p.seat });
            n = left;
          }
          if (!n) return 0;
        }
        // 医疗包：失去生命时可以掷 1 颗骰，6 防止这次失去的全部生命，1 弃掉医疗包
        const kit = noObj ? undefined : p.objects.find((o) => o.id === 'p_healers_kit');
        if (kit && (yield* g.yesNo(p.seat, `即将失去 ${n} 条生命（${why}）：要不要用【医疗包】掷骰？（6 全部挡掉，1 医疗包用坏）`, '掷', '不掷', [n >= 2 || p.lives <= n ? 0.6 : 0.1, 0], { resp: { src: 'p_healers_kit', stakes: lifeStakes(p, n) } }))) {
          const [d] = yield* g.roll(p, 1, '医疗包', { rate: (x) => (x[0] === 6 ? 1 : x[0] === 1 ? -0.5 : 0) });
          if (d === 6) {
            g.log(`医疗包：${p.name} 没有失去生命`, { seat: p.seat });
            return 0;
          }
          if (d === 1 && p.objects.includes(kit)) {
            p.objects = p.objects.filter((o) => o !== kit);
            g.discard(kit);
            g.log('医疗包用坏了', { seat: p.seat });
          }
        }
        // 死亡契约：让另一名角色代替你失去这么多生命，然后你失去 1 点力量和 1 点智力
        const pact = g.castable(p, 'death_pact');
        const victims = g.others(p).filter((q) => !spellImmune(g.s, q));
        if (pact && victims.length && canCastNow(g, p) && !banned(opts?.rule, 'spell')
          && (yield* g.yesNo(p.seat, `即将失去 ${n} 条生命（${why}）：要不要施放【死亡契约】，让别人替你承受？（之后你失去 1 点力量和 1 点智力）`, '施放', '不施放', [p.lives <= n ? 1 : n >= 2 ? 0.5 : -0.1, 0], { resp: { src: 'death_pact', stakes: lifeStakes(p, n) } }))
          && (yield* castSpell(g, p, pact))) {
          const q = yield* pickPlayer(g, p, victims, `死亡契约：让谁替你失去 ${n} 条生命？`, (x) => (x.lives <= n ? 0.5 : 0) + (strength(g.s, x) + craft(g.s, x)) / 40);
          g.log(`${q.name} 替 ${p.name} 失去生命（死亡契约）`, { kind: 'warn', seat: p.seat });
          yield* g.loseLife(q, n, `${p.name} 的死亡契约`);
          g.loseStr(p, 1);
          yield* g.loseCraft(p, 1);
          return 0;
        }
        return n;
      },
      // 守财奴之握：别人要拿走你的物品或随从时，抵消并反过来拿他 1 件；背囊：可以弃掉背囊保住物品
      *beforeTake(g, taker, victim, c) {
        if (!on(g) || !alive(victim)) return false;
        const sp = g.castable(victim, 'misers_grasp');
        if (sp && canCastNow(g, victim) && !spellImmune(g.s, taker)
          && (yield* g.yesNo(victim.seat, `${taker.name} 要拿走你的【${cardName(c.id)}】：要不要施放【守财奴之握】抵消，再反过来拿走他 1 件物品或随从？`, '施放', '不施放', [itemValue(g, victim, c) + 0.2, 0], { resp: { src: 'misers_grasp' } }))
          && (yield* castSpell(g, victim, sp, false, taker)) && !takeReflected(g)) {
          g.log(`守财奴之握：${taker.name} 没能拿走【${cardName(c.id)}】`, { kind: 'warn', seat: victim.seat });
          const list = [...taker.objects, ...taker.followers].filter((x) => !protectedObj(x) && !x.raised && !x.charmed && x.id !== 'cursed_by_a_hag' && x.id !== 'poltergeist' && canOwn(victim, x.id));
          if (list.length) {
            const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(victim.seat, 'take', `从 ${taker.name} 那里拿走什么？`, list.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: itemValue(g, victim, x) })));
            const x = list.find((y) => String(y.uid) === v)!;
            // 反过来拿也是“拿走”：对方同样可以用守财奴之握、背囊抵消
            yield* g.takeFrom(victim, taker, x);
          }
          return true;
        }
        return victim.objects.includes(c) && (yield* haversackSaves(g, victim, c));
      },
      // 回收：任意角色即将抽冒险牌（抽牌格或卡牌效果；地下城牌、城市牌等也算）时，从这个牌堆的弃牌堆拿 1 张放到牌堆顶
      *preDraw(g, p, deck) {
        // 私人牌摞（斯库尔德）不是牌堆，不提供
        if (!on(g) || deck.startsWith('own:')) return;
        const pile = g.piles(deck);
        if (!pile.discard.length) return;
        for (const q of g.living()) {
          const sp = g.castable(q, 'reclamation');
          if (!sp || !canCastNow(g, q) || (q !== p && spellImmune(g.s, p))) continue;
          const ids = [...new Set(pile.discard)];
          const v = yield* g.ask(q.seat, 'spell', `${q === p ? '你' : p.name} 要抽牌了：要不要施放【回收】，把弃牌堆里的一张牌放到牌堆顶？`, [
            { v: 'no', label: '不施放', rate: 0.1 },
            ...ids.map((id) => ({ v: id, label: cardName(id), rate: (q === p ? 1 : -1) * topRate(g, p, id) - 0.1 })),
          ], { resp: { def: 'no', src: 'reclamation' } });
          if (v === 'no' || !(yield* castSpell(g, q, sp, false, q === p ? undefined : p))) continue;
          takeReflected(g);
          // 施法期间牌堆可能被洗过，重新取一次
          const now = g.piles(deck);
          const i = now.discard.lastIndexOf(v);
          if (i < 0) continue;
          now.discard.splice(i, 1);
          now.draw.push(v);
          g.log(`${q.name} 用【回收】把【${cardName(v)}】放回了牌堆顶`, { kind: 'card', seat: q.seat, card: v });
          return;
        }
      },
      // 锈火铳：战斗中掷骰之后，可以弃掉 1 件物品（包括它自己）让攻击 +2
      *afterAttackRoll(g, p, mine, theirs, psychic, vs) {
        if (!on(g) || psychic || !hasObj(p, 'rusty_boomstick') || (!('seat' in vs) && vs.rule?.noObjects)) return 0;
        const turn = mine <= theirs && mine + 2 > theirs;
        if (!(yield* g.yesNo(p.seat, `你 ${mine}，对方 ${theirs}：要不要开【锈火铳】？（弃掉 1 件物品，攻击 +2）`, '开火', '不用', [turn ? 0.7 : mine + 2 === theirs ? 0.1 : -0.4, 0], { resp: { src: 'rusty_boomstick' } }))) return 0;
        const list = p.objects.filter((o) => !protectedObj(o) || o.id === 'rusty_boomstick');
        const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(p.seat, 'drop', '锈火铳：弃掉哪件物品？', list.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemValue(g, p, o) })));
        const o = list.find((x) => String(x.uid) === v)!;
        p.objects = p.objects.filter((x) => x !== o);
        g.discard(o);
        yield* g.fixSpells(p);
        g.log(`${p.name} 开了锈火铳（弃掉【${cardName(o.id)}】）`, { seat: p.seat });
        return 2;
      },
      // 咸水镇潜水者：渡过风暴河时可以掷 1 颗骰
      *afterCross(g, p) {
        const diver = p.followers.find((f) => f.id === 'brakwater_diver');
        if (!diver || !(yield* g.yesNo(p.seat, '咸水镇潜水者：要不要下河摸一摸？（掷 1 颗骰：1 潜水者离开；5–6 可以拿冒险弃牌堆最上面的 1 件物品）', '潜水', '不必', [0.3, 0], { resp: { src: 'brakwater_diver' } }))) return;
        const [d] = yield* g.roll(p, 1, '潜水', { rate: (x) => (x[0] === 1 ? -1 : x[0] >= 5 ? 1 : 0) });
        if (d === 1) {
          g.log('潜水者被河水卷走了', { kind: 'loss', seat: p.seat });
          yield* g.loseFollower(p, diver, '潜水者被河水卷走');
          yield* g.fixObjects(p);
        } else if (d >= 5) {
          const id = [...g.s.advDiscard].reverse().find((x) => ['object', 'magic'].includes(CARD[x]?.type));
          if (id && (yield* g.yesNo(p.seat, `潜水者捞到了【${cardName(id)}】，要不要拿走？`, '拿走', '不要', [itemValue(g, p, { uid: 0, id }), 0]))) {
            g.s.advDiscard.splice(g.s.advDiscard.lastIndexOf(id), 1);
            yield* giveCard(g, p, g.inst(id));
          }
        }
      },
      // 谴责护符：其他角色尝试打开威能之门时多掷 2 颗骰
      portalDice(g, p) {
        return on(g) && !p.shell && g.living().some((q) => q !== p && hasObj(q, 'talisman_of_censure') && magicUsable(g.s, {}, q)) ? 2 : 0;
      },
      // 尖刺盾：另一名角色在战斗中攻击你时，他失去 1 条生命
      *beforeBattle(g, a, b, psychic) {
        // 直面劲敌：每当你攻击另一名角色（战斗或灵能战斗；a 是发起攻击的一方）
        if (on(g)) questToken(g, a, 'attack_character');
        if (!on(g) || psychic || !hasObj(b, 'spiked_shield')) return;
        g.log(`${a.name} 撞上了 ${b.name} 的尖刺盾`, { seat: a.seat });
        yield* g.loseLife(a, 1, '尖刺盾');
      },
      // 奥术后裔：任何角色获得智力时，可以获得 1 个法术
      *afterGainCraft(g, q) {
        if (!on(g)) return;
        for (const s of g.living()) {
          if (!isChar(s, 'arcane_scion') || s.spells.length >= spellLimit(g.s, s)) continue;
          if (yield* g.yesNo(s.seat, `${s === q ? '你' : q.name} 获得了智力：奥术后裔要不要获得 1 个法术？`, '获得', '不必', [0.8, 0], { resp: { src: 'char:arcane_scion' } })) yield* g.gainSpell(s, 1);
        }
      },
      *adjustRoll(g, p, dice, why, rate) {
        if (!on(g)) return;
        // 算命师 2：这一回合所有掷骰 -1（最低 1）
        if (g.s.ext[`cursedRolls${p.seat}`] === g.s.turn && g.s.active === p.seat) {
          for (let i = 0; i < dice.length; i++) dice[i] = Math.max(1, dice[i] - 1);
          g.log(`算命师的诅咒：点数减 1（${dice.join('、')}）`, { seat: p.seat });
        }
        // 王室女使引荐的居民：拜访他时掷骰 +2
        if (g.s.ext[`emissary${p.seat}`]) {
          dice[0] += 2;
          g.log(`王室女使的引荐：点数加 2（${dice.join('、')}）`, { seat: p.seat });
        }
        yield* scionAdjust(g, p, dice, why, rate);
      },
      *beforeResolve(g, p) {
        if (on(g) && isChar(p, 'scavenger')) yield* scavengeFirst(g, p);
        return false;
      },
      *turnEnd(g, p) {
        // 符文门只管“下一回合”：那一回合结束还没用就作废
        const rune = g.s.ext[`cxRune${p.seat}`] as { turn: number } | undefined;
        if (rune && rune.turn !== g.s.turn && g.s.active === p.seat) delete g.s.ext[`cxRune${p.seat}`];
        // 拾荒者：回合结束时藏起 1 件物品
        if (on(g) && alive(p) && isChar(p, 'scavenger')) yield* scavengerHide(g, p);
      },
    },
  ],
});

/** 守护护符是否在保护他（在内域、持有护符、魔法可用） */
const protectedHere = (g: Game, p: Player) => hasObj(p, 'talisman_of_protection') && magicUsable(g.s, {}, p) && ['inner', 'crown'].includes(regionOf(p.space));

/** 黑骑士：停在有其他角色的格子、或别人停在黑骑士的格子时，可以威吓（付 1 金币或失去 1 条生命） */
function* intimidate(g: Game, p: Player): Gen {
  const here = g.others(p).filter((q) => q.space === p.space);
  const pairs: [Player, Player][] = [];
  if (isChar(p, 'black_knight')) for (const q of here) pairs.push([p, q]);
  for (const q of here) if (isChar(q, 'black_knight')) pairs.push([q, p]);
  for (const [k, v] of pairs) {
    if (!alive(k) || !alive(v)) continue;
    if (!(yield* g.yesNo(k.seat, `黑骑士：要不要威吓 ${v.name}？（他要么付你 1 金币，要么失去 1 条生命）`, '威吓', '不必', [0.6, 0], { resp: { src: 'char:black_knight' } }))) continue;
    g.log(`${k.name} 威吓 ${v.name}`, { kind: 'warn', seat: k.seat });
    if (v.gold >= 1 && (v.lives <= 1 || (yield* g.yesNo(v.seat, `${k.name} 威吓你：付他 1 金币，还是失去 1 条生命？`, '付 1 金币', '失去生命', [0.3, -0.6])))) {
      v.gold--;
      k.gold++;
      g.log(`${v.name} 付给 ${k.name} 1 金币`, { seat: v.seat });
    } else yield* g.loseLife(v, 1, '黑骑士的威吓');
  }
}

/** 奥术后裔：停在有其他角色的格子时，秘密查看他们的法术，拿走 1 个法术或 1 件魔法物品 */
function* scionSteal(g: Game, p: Player): Gen {
  if (!isChar(p, 'arcane_scion')) return;
  const magicOf = (q: Player) => q.objects.filter((o) => CARD[o.id]?.type === 'magic' && !protectedObj(o) && canOwn(p, o.id));
  const others = g.others(p).filter((q) => q.space === p.space && (q.spells.length || magicOf(q).length));
  if (!others.length) return;
  const roomy = p.spells.length < spellLimit(g.s, p);
  const opts: Option[] = [{ v: 'no', label: '不拿', rate: 0 }];
  for (const q of others) {
    g.log(`你偷看了 ${q.name} 的法术：${q.spells.map((c) => `【${cardName(c.id)}】`).join('') || '没有'}`, { to: p.seat, seat: p.seat });
    for (const c of q.spells) opts.push({ v: `${q.seat}:${c.uid}`, label: `拿走 ${q.name} 的法术【${cardName(c.id)}】`, rate: roomy ? 0.5 : 0.05 });
    for (const o of magicOf(q)) opts.push({ v: `${q.seat}:${o.uid}`, label: `拿走 ${q.name} 的【${cardName(o.id)}】`, rate: itemValue(g, p, o) });
  }
  const v = yield* g.ask(p.seat, 'choice', '奥术后裔：要不要从同一格的角色那里拿走 1 个法术或 1 件魔法物品？', opts, { spaces: [p.space], resp: { def: 'no', src: 'char:arcane_scion' } });
  if (v === 'no') return;
  const [seat, uid] = v.split(':');
  const q = g.p(Number(seat));
  const sp = q.spells.find((c) => String(c.uid) === uid);
  if (sp) {
    q.spells = q.spells.filter((c) => c !== sp);
    p.spells.push(sp);
    g.log(`${p.name} 拿走了 ${q.name} 的 1 个法术`, { kind: 'card', seat: p.seat });
    yield* g.fixSpells(p);
    return;
  }
  const o = q.objects.find((c) => String(c.uid) === uid);
  if (!o) return;
  yield* g.takeFrom(p, q, o);
}

/**
 * 奥术后裔：掷骰后弃掉 1 个法术或 1 件魔法物品，把一颗骰 +1 或 -1（最低 1、最高 6）。
 * 有好坏估值的掷骰（含战斗攻击骰）只在能让结果变好时询问；移动骰没有估值，照样询问（AI 不用）
 */
function* scionAdjust(g: Game, p: Player, dice: number[], why: string, rate?: (dice: number[]) => number): Gen {
  const move = !rate && why === '移动';
  if (!isChar(p, 'arcane_scion') || (!rate && !move)) return;
  const cost = [...p.spells, ...p.objects.filter((o) => CARD[o.id]?.type === 'magic')];
  if (!cost.length) return;
  const cur = rate ? rate(dice) : 0;
  const opts: Option[] = [{ v: 'keep', label: `保持 ${dice.join('、')}`, rate: 0 }];
  const seen = new Set<string>();
  dice.forEach((d, i) => {
    for (const k of [1, -1]) {
      const nd = Math.min(6, Math.max(1, d + k));
      if (nd === d || seen.has(`${d}${k}`)) continue;
      seen.add(`${d}${k}`);
      const next = dice.map((x, j) => (j === i ? nd : x));
      const gain = rate ? rate(next) - cur : 0;
      if (move || gain > 0) opts.push({ v: `${i}:${k}`, label: `把 ${d} 改成 ${nd}`, rate: move ? -0.4 : gain - 0.35 });
    }
  });
  if (opts.length === 1) return;
  const v = yield* g.ask(p.seat, 'choice', `奥术后裔：${why}掷出 ${dice.join('、')}，要不要弃掉 1 个法术或魔法物品，把一颗骰调整 ±1？`, opts, { resp: { def: 'keep', src: 'char:arcane_scion', stakes: move ? 'blind' : undefined } });
  if (v === 'keep') return;
  const pay = cost.length === 1 ? String(cost[0].uid) : yield* g.ask(p.seat, 'drop', '弃掉哪一个？', cost.map((c) => ({ v: String(c.uid), label: cardName(c.id), rate: p.spells.includes(c) ? -0.3 : -itemValue(g, p, c) })));
  const c = cost.find((x) => String(x.uid) === pay)!;
  p.spells = p.spells.filter((x) => x !== c);
  p.objects = p.objects.filter((x) => x !== c);
  g.discard(c);
  const [i, k] = v.split(':').map(Number);
  dice[i] = Math.min(6, Math.max(1, dice[i] + k));
  g.log(`${p.name} 弃掉【${cardName(c.id)}】，点数改为 ${dice.join('、')}`, { kind: 'roll', seat: p.seat, dice: [...dice] });
  yield* g.fixSpells(p);
}

/** 拾荒者：物品都视为遭遇编号 1——格上有事件或敌人时，可以先拿物品再遭遇它们 */
function* scavengeFirst(g: Game, p: Player): Gen {
  const st = g.s.spaces[p.space];
  if (!st.cards.some((c) => c.hiddenBy === undefined && ['enemy', 'event'].includes(CARD[c.id]?.type))) return;
  for (;;) {
    const items = st.cards.filter((c) => c.hiddenBy === undefined && ['object', 'magic'].includes(CARD[c.id]?.type) && !p.ditched.includes(c.uid) && !c.jailed && canOwn(p, c.id));
    if (!items.length) return;
    const v = yield* g.ask(p.seat, 'take', '拾荒者：物品当作编号 1 先处理，先拿哪件？', [...items.map((c) => ({ v: String(c.uid), label: `${takeWord(c.id)}【${cardName(c.id)}】`, rate: itemValue(g, p, c) })), { v: 'done', label: '先不拿', rate: 0 }], { spaces: [p.space], resp: { def: 'done', src: 'char:scavenger' } });
    const c = items.find((x) => String(x.uid) === v);
    if (!c) return;
    removeAt(g, p.space, c);
    yield* g.give(p, c);
    if (!alive(p)) return;
  }
}

/** 拾荒者：回合结束时把 1 件物品藏到角色卡上（不能被抢走；同时只能藏 1 件） */
function* scavengerHide(g: Game, p: Player): Gen {
  const hidden = p.objects.find((o) => o.pouched && String(o.uid) === String(g.s.ext[`hid${p.seat}`]));
  const best = (hidden ? itemValue(g, p, hidden) : 0);
  // 哪件都可以藏（之前只列出比现在藏着的更值钱的，玩家想换成别的也换不了）；估值低的交给“有意义时询问”自动跳过
  const list = p.objects.filter((o) => !o.pouched);
  if (!list.length) return;
  const v = yield* g.ask(p.seat, 'choice', `拾荒者：要不要把一件物品藏到角色卡上？${hidden ? `（换下【${cardName(hidden.id)}】）` : ''}`, [
    { v: 'no', label: '不换', rate: 0 },
    ...list.map((o) => ({ v: String(o.uid), label: `藏起【${cardName(o.id)}】`, rate: itemValue(g, p, o) - best })),
  ], { resp: { def: 'no', src: 'char:scavenger' } });
  const o = list.find((x) => String(x.uid) === v);
  if (!o) return;
  if (hidden) hidden.pouched = false;
  o.pouched = true;
  g.s.ext[`hid${p.seat}`] = o.uid;
  g.log(`${p.name} 藏起了一件物品`, { seat: p.seat });
}

/** 符文门能传送到的格子：另一张正面朝上的符文门所在格，或任意符文格 */
function runeTargets(g: Game, p: Player): string[] {
  const own = (g.s.ext[`cxRune${p.seat}`] as { uid: number } | undefined)?.uid;
  return Object.entries(g.s.spaces).filter(([sp, st]) => sp !== p.space
    && (st.cards.some((c) => c.uid !== own && !c.jailed && kindOf(c.id) === 'rune_gate') || ['runes', 'cx_runes'].includes(spaceAt(g.s, sp).kind))).map(([sp]) => sp);
}
/** 怪客顺时针移动 n 格（咸水镇商队、废品商人） */
function moveCardClockwise(g: Game, from: string, c: CardInst, n: number) {
  const ring = regionSpaces(from);
  if (!ring.length || !g.s.spaces[from].cards.includes(c)) return;
  const to = ring[(ring.indexOf(from) + n) % ring.length];
  removeAt(g, from, c);
  g.s.spaces[to].cards.push(c);
  g.log(`【${cardName(c.id)}】去了${spaceName(to)}`, { space: to });
}
/** 天佑镇 / 垃圾镇：从牌上拿 1 张 */
function* takeFromCard(g: Game, p: Player, c: CardInst, why: string): Gen {
  const list = c.on ?? [];
  if (!list.length) return discardHere(g, p, c);
  const v = yield* g.ask(p.seat, 'take', why, [{ v: 'no', label: '不拿', rate: 0 }, ...list.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: itemValue(g, p, x) }))]);
  const x = list.find((y) => String(y.uid) === v);
  if (!x) return;
  c.on = list.filter((y) => y !== x);
  yield* giveCard(g, p, x);
  if (!c.on.length && g.s.spaces[p.space].cards.includes(c)) discardHere(g, p, c);
}

/** 冒险类牌堆（拾荒能选的）：冒险，加上启用的地下城 / 城市 / 高地 / 林地 */
const ADV_DECK_NAME: Record<string, string> = { adventure: '冒险', dungeon: '地下城', city: '城市', highland: '高地', woodland: '林地', harbinger: '先驱者', nether: '冥界', bridge: '桥', tunnel: '隧道' };
function advDecks(g: Game): AdvDeck[] {
  const packs = g.s.options.packs;
  return (['adventure', 'dungeon', 'city', 'highland', 'woodland'] as AdvDeck[]).filter((d) => d === 'adventure' || packs.includes(d));
}

/** 星界幽魂 / 星界裂隙：从任意一个弃牌堆挑 1 张怪客 / 地点放到此格，挑了就弃掉这张牌 */
function* recallFromDiscards(g: Game, p: Player, c: CardInst, type: 'stranger' | 'place', prompt: string): Gen {
  const decks: AdvDeck[] = ['adventure', 'dungeon', 'city', 'highland', 'woodland', 'harbinger', 'nether', 'bridge', 'tunnel'];
  const seen = new Set<string>();
  const opts: Option[] = [{ v: 'no', label: '不必', rate: 0 }];
  for (const d of decks) {
    if (d !== 'adventure' && d !== 'dungeon' && d !== 'city' && !g.s.decks[`${d}_discard`]?.length) continue;
    for (const id of g.piles(d).discard) {
      if (CARD[id]?.type !== type || seen.has(`${d}:${id}`) || id === c.id) continue;
      seen.add(`${d}:${id}`);
      opts.push({ v: `${d}:${id}`, label: d === 'adventure' ? cardName(id) : `${cardName(id)}（${ADV_DECK_NAME[d]}弃牌堆）`, rate: 0.1 });
    }
  }
  if (opts.length === 1) return;
  const v = yield* g.ask(p.seat, 'choice', prompt, opts);
  if (v === 'no') return;
  const [d, id] = v.split(':');
  const pile = g.piles(d as AdvDeck).discard;
  pile.splice(pile.lastIndexOf(id), 1);
  g.s.spaces[p.space].cards.push(g.inst(id));
  g.log(`【${cardName(id)}】从弃牌堆回到了${spaceName(p.space)}`, { seat: p.seat, card: id });
  discardHere(g, p, c);
}
