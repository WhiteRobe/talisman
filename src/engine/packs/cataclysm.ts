// 扩展包：大灾变（The Cataclysm）。整块替换主版图（stats.ts 的 spaceAt 换上 CATACLYSM_SPACES）、居民与居民格、遗物、
// 护符牌堆、新的术士任务（命运标记计数）、地形牌（定居点 / 前哨站 / 大道 / 修道院 / 尸骨场）、4 张结局、5 名角色和卡牌效果。
import {
  CARD, CATACLYSM_FROM_BASE, CHARACTER, CATACLYSM_DENIZEN_HOME, CATACLYSM_DENIZEN_REVISIT, CATACLYSM_DENIZEN_TRAITS, CATACLYSM_FALSE_TALISMAN, CATACLYSM_PLACED_ON_DRAW,
  CATACLYSM_QUEST_TOKENS, CATACLYSM_QUEST_TRIGGER, CATACLYSM_REMNANT_SPACES, CATACLYSM_SHOP_PRICES, CATACLYSM_TALISMANS, CATACLYSM_TRAIT_SPACE,
  CULT_CULTIST, CULT_DENIZEN_SPACES, ETERNAL_CROWN_CHART, LANDS_OF_WONDER_GOAL, MIDDLE, MUTANT_MUTATION_TABLE, MUTANT_START_BONUS, ONE_TALISMAN_BONUS,
  OUTER, SCAVENGER_REMNANTS, SPACE, SPACES, type DenizenTrait,
} from '../../data';
import { EndTurn, GameOver, Moved, type Game, type Gen, cardName, spaceName } from '../game';
import {
  alive, craft, fateValue, hasFol, hasObj, isChar, lifeValue, regionOf, spaceAt, spellLimit, strength,
} from '../stats';
import type { CardInst, Option, Player } from '../types';
import { register } from '../registry';
import { characterBattle, enemyValue, fightCreature, type Foe } from '../combat';
import { acceptQuest, drawCards, itemValue, resolveCards, shop } from '../encounter';
import { resolveEvent } from '../effects';
import { pickSpace, regionSpaces } from '../turn';
import { shuffle } from '../rng';

const on = (g: Game) => g.s.options.packs.includes('cataclysm');
const removeAt = (g: Game, space: string, c: CardInst) => {
  g.s.spaces[space].cards = g.s.spaces[space].cards.filter((x) => x !== c);
};
const discardHere = (g: Game, p: Player, c: CardInst) => {
  removeAt(g, p.space, c);
  g.discard(c);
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
function* gainStrOrCraft(g: Game, p: Player, n = 1): Gen {
  if (yield* g.yesNo(p.seat, `获得 ${n} 点力量还是技巧？`, '力量', '技巧', [strength(g.s, p) >= craft(g.s, p) ? 0.6 : 0.4, 0.5])) g.gainStr(p, n);
  else yield* g.gainCraft(p, n);
}
function* loseStrOrCraft(g: Game, p: Player): Gen<'str' | 'craft' | null> {
  if (p.str <= 0 && p.craft <= 0) return null;
  const v = p.str <= 0 ? 'craft' : p.craft <= 0 ? 'str' : (yield* g.yesNo(p.seat, '失去 1 点力量还是技巧？', '力量', '技巧', [strength(g.s, p) < craft(g.s, p) ? -0.6 : -0.4, -0.5])) ? 'str' : 'craft';
  if (v === 'str') g.loseStr(p, 1);
  else yield* g.loseCraft(p, 1);
  return v;
}
/** 弃掉 / 抛弃自己的 1 张牌（由自己选；random 随机） */
function* dropOne(g: Game, p: Player, from: ('object' | 'follower' | 'spell')[], why: string, ditch = false, random = false): Gen<boolean> {
  const list = [...(from.includes('object') ? p.objects : []), ...(from.includes('follower') ? p.followers : []), ...(from.includes('spell') ? p.spells : [])];
  if (!list.length) return false;
  const v = random || list.length === 1 ? String(list[g.rand(list.length)].uid) : yield* g.ask(p.seat, 'drop', why, list.map((c) => ({ v: String(c.uid), label: cardName(c.id), rate: -itemValue(g, p, c) })));
  const c = list.find((x) => String(x.uid) === v)!;
  if (ditch && !p.spells.includes(c)) g.ditch(p, c);
  else {
    p.objects = p.objects.filter((x) => x !== c);
    p.followers = p.followers.filter((x) => x !== c);
    p.spells = p.spells.filter((x) => x !== c);
    g.discard(c);
  }
  yield* g.fixObjects(p);
  yield* g.fixSpells(p);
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
  g.log(`${SPACE[sp].name}变成了${cardName(id)}`, { kind: 'warn', space: sp });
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
    g.log(`任务【${cardName(q.id)}】+1 命运标记（${q.visited.filter((x) => x === 'cxtok').length}/${CATACLYSM_QUEST_TOKENS}）`, { seat: p.seat });
  }
}
const questTokens = (p: Player) => p.quest?.visited?.filter((x) => x === 'cxtok').length ?? 0;

// ---------- 居民 ----------

function drawDenizen(g: Game): CardInst | null {
  if (g.s.ext.denizensGone) return null;
  return g.drawAdventure('denizen');
}
/** 居民格：抽 1 张居民加到格上，再拜访格上的 1 名居民 */
function* denizenSpace(g: Game, p: Player, trait: DenizenTrait | null): Gen {
  const st = g.s.spaces[p.space];
  if (cultOn(g)) return yield* resolveCards(g, p, { blocked: false });
  const c = drawDenizen(g);
  if (c) {
    st.cards.push(c);
    g.log(`${spaceName(p.space)}来了一位${cardName(c.id)}`, { kind: 'card', seat: p.seat, card: c.id, space: p.space });
    // 私人请柬：可以换掉
    if (p.objects.some((o) => o.id === 'personal_invitation') && (yield* g.yesNo(p.seat, `私人请柬：换掉【${cardName(c.id)}】，再抽一张？`, '换', '不换', [-0.1, 0]))) {
      removeAt(g, p.space, c);
      g.discard(c);
      const r = drawDenizen(g);
      if (r) st.cards.push(r);
    }
  }
  yield* resolveCards(g, p, { blocked: false });
  if (!alive(p)) return;
  const here = st.cards.filter(isDenizen);
  if (!here.length) return;
  const v = here.length === 1 ? String(here[0].uid) : yield* g.ask(p.seat, 'choice', '拜访哪一位居民？', here.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: DENIZEN_RATE[x.id] ?? 0 })), { spaces: [p.space] });
  yield* visitDenizen(g, p, here.find((x) => String(x.uid) === v)!, trait);
}
/** 拜访一名居民；之后按特质决定去留 */
function* visitDenizen(g: Game, p: Player, c: CardInst, trait: DenizenTrait | null): Gen {
  questToken(g, p, 'stranger_or_denizen');
  g.s.focus = c.id;
  g.log(`${p.name} 拜访${cardName(c.id)}`, { kind: 'card', seat: p.seat, card: c.id });
  // 废料：拜访居民时弃掉换 1 金币
  const salv = p.objects.find((o) => o.id === 'salvage');
  if (salv && (yield* g.yesNo(p.seat, '弃掉废料换 1 金币？', '换', '不换', [0.3, 0]))) {
    p.objects = p.objects.filter((o) => o !== salv);
    g.discard(salv);
    g.gainGold(p, 1);
  }
  let r = DENIZEN[c.id] ? yield* DENIZEN[c.id](g, p, c) : undefined;
  if (r !== 'gone' && alive(p) && CATACLYSM_DENIZEN_REVISIT.includes(c.id) && p.gold >= 1 && p.seat === g.s.active
    && (yield* g.yesNo(p.seat, `付 1 金币再拜访${cardName(c.id)}一次？`, '再来', '不了', [0, 0.1]))) {
    g.loseGold(p, 1);
    r = yield* DENIZEN[c.id](g, p, c);
  }
  g.s.focus = undefined;
  const sp = Object.keys(g.s.spaces).find((x) => g.s.spaces[x].cards.includes(c));
  if (!sp) return;
  const traits = CATACLYSM_DENIZEN_TRAITS[c.id] ?? [];
  if (r !== 'discard' && (traits.includes('any') || (trait && traits.includes(trait)))) return;
  removeAt(g, sp, c);
  const home = CATACLYSM_DENIZEN_HOME[c.id];
  if (home === 'deck') {
    const d = (g.s.decks.denizen ??= []);
    d.splice(g.rand(d.length + 1), 0, c.id);
  } else if (home && g.s.spaces[home]) g.s.spaces[home].cards.push(c);
  else g.discard(c);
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
  *dz_auctioneer(g, p, c) {
    // 简化：每名角色出价（AI 出 1 金币，若有），出价最高者从购买牌堆拿 1 张
    const bids = fromSeat(g, p).map((q) => ({ q, b: Math.min(q.gold, q === p ? 1 : g.rand(2)) }));
    const top = Math.max(...bids.map((x) => x.b));
    if (top <= 0) {
      yield* takePurchase(g, p, '拍卖师：免费挑一件');
      return 'discard';
    }
    for (const { q, b } of bids) {
      g.loseGold(q, b);
      if (b === top) yield* takePurchase(g, q, '拍卖：挑一件');
    }
    void c;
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
      for (const q of fromSeat(g, p)) if (!q.quest && (yield* g.yesNo(q.seat, '吟游诗人的鼓舞：接受 1 张术士任务？', '接受', '不了', [0.4, 0]))) yield* drawQuest(g, q);
    } else if (d === 6) {
      const t = g.takeTalisman();
      if (t) yield* giveCard(g, p, t);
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
    while (p.gold >= 2 && (yield* g.yesNo(p.seat, '建筑大师：付 2 金币在本区域放 1 张地形牌？', '建造', '不必', [-0.2, 0]))) {
      g.loseGold(p, 2);
      const sp = yield* pickSpace(g, p, regionSpaces(p.space).filter((x) => g.s.spaces[x]), '建在哪一格？');
      yield* chooseTerrain(g, p, sp, ['terrain_settlement', 'terrain_outpost', 'terrain_monastery', 'terrain_highway'], '建什么？');
    }
  },
  *dz_mayor(g, p) {
    const d = yield* d6(g, p, '镇长', [0, -0.6, 0, 0, 0.3, 0.2, 0.2]);
    if (d === 1) p.miss++;
    else if (d === 4 && p.trophies.length) {
      const v = yield* g.ask(p.seat, 'drop', '镇长的悬赏：弃掉 1 张战利品换等值金币？', [{ v: 'no', label: '不换', rate: 0 }, ...p.trophies.map((t) => ({ v: String(t.uid), label: `${cardName(t.id)}（${enemyValue(t)}）`, rate: enemyValue(t) / 10 }))]);
      const t = p.trophies.find((x) => String(x.uid) === v);
      if (t) {
        p.trophies = p.trophies.filter((x) => x !== t);
        g.discard(t);
        g.gainGold(p, enemyValue(t));
      }
    } else if (d === 5 && p.gold >= 1) {
      const others = g.others(p);
      if (others.length && (yield* g.yesNo(p.seat, '镇长：付 1 金币把一名对手送回起始格？', '付钱', '不必', [0.2, 0]))) {
        g.loseGold(p, 1);
        const q = g.p(Number(yield* g.ask(p.seat, 'target', '送谁回去？', others.map((x) => ({ v: String(x.seat), label: x.name, rate: (strength(g.s, x) + craft(g.s, x)) / 20 })))));
        const ch = q.char ? SPACES.find((x) => x.id === (CHARACTER_START(g, q))) : null;
        if (ch) g.moveTo(q, ch.id, '被卫兵押送回');
      }
    } else if (d === 6) setNextMove(g, p, ['m1'], '前往城堡觐见');
  },
  *dz_black_knight(g, p) {
    if (p.gold >= 1 && (yield* g.yesNo(p.seat, '黑骑士：付 1 金币，让一名角色失去 1 条生命？（不付则你自己失去 1 条）', '付钱', '不付', [0.5, -0.2]))) {
      g.loseGold(p, 1);
      const list = g.others(p);
      if (list.length) {
        const q = g.p(Number(yield* g.ask(p.seat, 'target', '让谁失去 1 条生命？', list.map((x) => ({ v: String(x.seat), label: x.name, rate: (10 - x.lives) / 10 })))));
        yield* g.loseLife(q, 1, '黑骑士');
      }
    } else yield* g.loseLife(p, 1, '黑骑士');
  },
  *dz_enchantress(g, p) {
    const d = yield* d6(g, p, '女魔法师', [0, -1, -0.5, -0.5, 0.5, 0.6, 0.5]);
    if (d === 1) toadOrLife(g, p);
    else if (d === 2) g.loseStr(p, 1);
    else if (d === 3) yield* g.loseCraft(p, 1);
    else if (d === 4) yield* g.gainCraft(p, 1);
    else if (d === 5) g.gainStr(p, 1);
    else yield* g.gainSpell(p, 1);
  },
  *dz_doctor(g, p) {
    for (let i = 0; i < 2 && p.gold >= 1 && p.lives < lifeValue(p); i++) {
      if (!(yield* g.yesNo(p.seat, '医生：付 1 金币恢复 1 条生命？', '治疗', '不必', [0.5, 0]))) break;
      g.loseGold(p, 1);
      g.heal(p, 1);
    }
  },
  *dz_farmer(g, p) {
    const d = yield* d6(g, p, '农夫', [0, -0.8, -0.3, 0, 0.2, 0.2, 0.5]);
    if (d === 1) {
      const fields = SPACES.filter((x) => spaceAt(g.s, x.id).kind === 'fields' && g.s.spaces[x.id]).map((x) => x.id);
      if (fields.length) g.moveTo(p, yield* pickSpace(g, p, fields, '去哪处田野帮忙？'), '去农场帮忙');
      p.miss += 2;
    } else if (d === 2) {
      const r = yield* fightCreature(g, p, { name: '农夫', value: 3, psychic: false }, {});
      if (r === 'lose') throw new EndTurn('农夫');
    } else if ((d === 4 || d === 5) && p.gold >= 1 && p.lives < lifeValue(p) && (yield* g.yesNo(p.seat, '花 1 金币买农产品，恢复 1 条生命？', '买', '不买', [0.4, 0]))) {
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
      if (top && p.gold >= 1 && (yield* g.yesNo(p.seat, `付 1 金币把弃牌堆的【${cardName(top)}】当战利品？`, '买', '不买', [enemyValue({ uid: 0, id: top }) / 8, 0]))) {
        g.loseGold(p, 1);
        g.s.advDiscard.splice(g.s.advDiscard.lastIndexOf(top), 1);
        p.trophies.push(g.inst(top));
      }
    } else if (p.align === 'neutral') {
      while (p.trophies.length && (yield* g.yesNo(p.seat, '掘墓人：弃 1 张战利品换 1 金币？', '换', '不换', [-0.1, 0]))) {
        const t = p.trophies.reduce((a, b) => (enemyValue(a) <= enemyValue(b) ? a : b));
        p.trophies = p.trophies.filter((x) => x !== t);
        g.discard(t);
        g.gainGold(p, 1);
      }
    } else if (p.trophies.length) {
      const t = p.trophies.reduce((a, b) => (enemyValue(a) <= enemyValue(b) ? a : b));
      p.trophies = p.trophies.filter((x) => x !== t);
      g.discard(t);
    }
  },
  *dz_inquisitor(g, p) {
    if (p.align === 'good') {
      if (p.lives < lifeValue(p) - 1) return void g.heal(p, 1);
      const d = yield* d6(g, p, '审判官的祈祷', [0, -0.5, 0, 0, 0, 0.5, 0.5]);
      if (d === 1) yield* g.loseLife(p, 1, '审判官');
      else if (d >= 5) {
        const ev = g.living().filter((q) => q.align === 'evil' && q !== p);
        if (ev.length) yield* g.loseLife(ev[0], 1, '审判官');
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
        if (q.gold >= 1 && (yield* g.yesNo(q.seat, '宵禁：付 1 金币，否则回到起始格', '付钱', '回去', [0.3, -0.3]))) g.loseGold(q, 1);
        else g.moveTo(q, CHARACTER_START(g, q), '因宵禁回到');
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
      if (q.gold >= 1) {
        g.loseGold(q, 1);
        g.gainGold(r, 1);
      } else if (q.fate >= 1) {
        q.fate--;
        g.gainFate(r, 1);
      } else if (q.lives > 1) {
        yield* g.loseLife(q, 1, '妖精商队');
        g.gainLife(r, 1);
      }
    }
    return 'discard';
  },
  *dz_gambler(g, p, c) {
    const d = yield* d6(g, p, '赌徒', [0, -0.6, -0.2, 0, 0.3, 0.3, 1]);
    if (d === 1 && p.objects.length) {
      const o = p.objects[g.rand(p.objects.length)];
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
      const r = yield* fightCreature(g, p, { name: '贴身卫兵', value: 5, psychic: false }, {});
      if (r === 'lose') throw new EndTurn('卫兵');
    } else if (d === 2) {
      if (p.gold >= 1) g.loseGold(p, 1);
      else p.miss++;
    } else if (d === 4 || d === 5) {
      if (p.spells.length < spellLimit(g.s, p) && (yield* g.yesNo(p.seat, '获得 1 金币还是 1 个法术？', '法术', '金币', [0.5, 0.4]))) yield* g.gainSpell(p, 1);
      else g.gainGold(p, 1);
    } else if (d === 6) {
      const r = drawDenizen(g);
      if (r) {
        g.s.spaces[p.space].cards.push(r);
        yield* visitDenizen(g, p, r, null);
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
      if (p.fate < fateValue(p) - 1) return void g.replenishFate(p);
      const d = yield* d6(g, p, '黑暗存在的祈祷', [0, -0.3, 0, 0, 0.3, 0.3, 0.6]);
      if (d === 1) {
        for (const q of g.living()) if (q.fate > 0) q.fate--;
      } else if (d === 4 || d === 5) g.gainFate(p, 1);
      else if (d === 6) for (const q of g.others(p)) if (q.fate > 0) {
        q.fate--;
        g.gainFate(p, 1);
      }
    } else if (p.align === 'neutral') {
      const t = g.others(p).filter((q) => q.fate > 0);
      if (t.length) t[0].fate--;
    } else for (const q of g.living()) if (q.align === 'good') {
      q.fate = 0;
      q.dark = 0;
    }
  },
  *dz_sage(g, p) {
    if (p.gold < 1 || !(yield* g.yesNo(p.seat, '贤者：付 1 金币改变一名角色的阵营？', '付钱', '不必', [-0.2, 0]))) return;
    g.loseGold(p, 1);
    const q = g.p(Number(yield* g.ask(p.seat, 'target', '改变谁的阵营？', g.living().map((x) => ({ v: String(x.seat), label: x === p ? '自己' : x.name, rate: x === p ? 0.2 : 0 })))));
    const a = (yield* g.ask(p.seat, 'choice', '改为什么阵营？', [{ v: 'good', label: '善良' }, { v: 'neutral', label: '中立' }, { v: 'evil', label: '邪恶' }])) as Player['align'];
    g.setAlign(q, a);
  },
  *dz_gravetender(g, p) {
    if (p.align === 'evil') {
      if (p.fate < fateValue(p) - 1) return void g.replenishFate(p);
      const d = yield* d6(g, p, '守墓人的祈祷', [0, 0, 0, 0, 0, 0.4, 0.5]);
      if (d === 5) g.gainFate(p, 1);
      else if (d === 6) yield* g.gainSpell(p, 1);
    } else if (p.align === 'neutral') {
      while (p.gold >= 1 && p.fate < fateValue(p) && (yield* g.yesNo(p.seat, '付 1 金币补 1 点命运？', '补', '不补', [0.3, 0]))) {
        g.loseGold(p, 1);
        g.replenishFate(p, 1);
      }
    } else yield* g.loseLife(p, 1, '守墓人');
  },
  *dz_enlightened_monk(g, p) {
    if (p.align === 'good') {
      if (p.lives < lifeValue(p) - 1) return void g.heal(p);
      const d = yield* d6(g, p, '开悟僧侣的祈祷', [0, -0.5, 0, 0, 0.4, 0.4, 0.6]);
      if (d === 1) yield* g.loseCraft(p, 1);
      else if (d === 4 || d === 5) yield* g.gainSpell(p, 1);
      else if (d === 6) yield* g.gainCraft(p, 1);
    } else if (p.align === 'neutral') g.heal(p, 1);
    else yield* g.loseCraft(p, 1);
  },
  *dz_wanderer(g, p) {
    const d = yield* d6(g, p, '流浪者', [0, -0.4, -0.2, 0, 0.2, 0.2, 0.5]);
    if (d === 1) {
      for (const q of g.living()) if (q.fate > 0) q.fate--;
    } else if (d === 2) p.slow = Math.max(p.slow ?? 0, 2);
    else if ((d === 4 || d === 5) && p.gold >= 1 && (g.s.purchase.p_map ?? 0) > 0 && (yield* g.yesNo(p.seat, '花 1 金币买一张地图？', '买', '不买', [0.2, 0]))) {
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
      if (!(yield* dropOne(g, p, ['follower'], '船夫是死神：杀死 1 名随从（否则失去 1 条生命）'))) yield* g.loseLife(p, 1, '船夫');
      return 'discard';
    }
    if (d === 2) p.miss++;
    else if (d === 4 || d === 5) setNextMove(g, p, ['o0', 'o18', 'o12'], '乘船夫的船', c.id);
    else if (d === 6) setNextMove(g, p, ['o6', 'o2', 'm1'], '乘船夫的船', c.id);
  },
  *dz_cult_leader(g, p) {
    if (p.align === 'evil') {
      if (p.fate < fateValue(p) - 1) return void g.replenishFate(p, 1);
      const plus = p.followers.length && (yield* g.yesNo(p.seat, '弃 1 名随从让祈祷 +2？', '弃', '不弃', [-0.1, 0])) ? 2 : 0;
      if (plus) yield* dropOne(g, p, ['follower'], '献出哪名随从？');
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
      for (const f of p.followers) g.discard(f);
      p.followers = [];
      yield* g.fixObjects(p);
    } else g.setAlign(p, 'evil');
  },
  *dz_shopkeeper(g, p) {
    yield* buyFrom(g, p, CATACLYSM_SHOP_PRICES.dz_shopkeeper, '店主');
  },
  *dz_old_wizard(g, p) {
    const d = yield* d6(g, p, '老巫师', [0, -1, -0.4, 0, 0.3, 0.3, 0.4]);
    if (d === 1) toadOrLife(g, p);
    else if (d === 2) yield* dropOne(g, p, ['spell'], '弃掉 1 个法术') || (yield* dropOne(g, p, ['object'], '弃掉 1 件魔法物品'));
    else if (d === 4 || d === 5) {
      const ring = regionSpaces(p.space);
      if (ring.length) setNextMove(g, p, ring.filter((x) => x !== p.space), '被老巫师传送');
    } else if (d === 6) {
      for (const id of ['p_scroll', 'p_personal_journal']) if ((g.s.purchase[id] ?? 0) > 0) {
        const it = g.takePurchase(id);
        if (it) yield* giveCard(g, p, it);
        break;
      }
    }
  },
  *dz_chapelwarden(g, p) {
    if (p.align === 'good') {
      if (p.lives < lifeValue(p) - 1) return void g.heal(p);
      const d = yield* d6(g, p, '礼拜堂守护者的祈祷', [0, 0.3, 0.3, 0.3, 0.3, 0.3, 0.5]);
      if (d <= 5) g.gainLife(p, 1);
      else yield* g.gainSpell(p, 1);
    } else if (p.align === 'neutral') {
      while (p.gold >= 1 && p.lives < lifeValue(p) && (yield* g.yesNo(p.seat, '付 1 金币恢复 1 条生命？', '治疗', '不必', [0.4, 0]))) {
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
    if (p.gold >= 1 && (yield* g.yesNo(p.seat, '车夫：付 1 金币，下回合掷 3 颗骰移动？', '搭车', '不搭', [0.1, 0]))) {
      g.loseGold(p, 1);
      g.s.ext[`wagon${p.seat}`] = true;
      const to = CATACLYSM_TRAIT_SPACE[(['city', 'tavern', 'village', 'graveyard', 'chapel', 'castle'] as const)[g.rand(6)]];
      removeAt(g, p.space, c);
      g.s.spaces[to].cards.push(c);
      return 'gone';
    }
  },
  *dz_fortune_teller(g, p) {
    const d = yield* d6(g, p, '算命师', [0, -0.6, -0.3, 0, 0.1, 0.1, 0.6]);
    if (d === 1) {
      p.fate = 0;
      p.dark = 0;
    } else if (d === 2) g.s.ext[`cursedRolls${p.seat}`] = g.s.turn;
    else if (d === 6) g.gainFate(p, 2);
  },
  *dz_master_healer(g, p) {
    while (p.gold >= 1 && p.lives < lifeValue(p) && (yield* g.yesNo(p.seat, '治疗大师：付 1 金币恢复 1 条生命？', '治疗', '不必', [0.5, 0]))) {
      g.loseGold(p, 1);
      g.heal(p, 1);
    }
    yield* buyFrom(g, p, CATACLYSM_SHOP_PRICES.dz_master_healer, '治疗大师');
  },
  *dz_itinerant_priest(g, p) {
    if (p.align === 'good') g.heal(p, 1);
    else if (p.align === 'evil') g.replenishFate(p, 1);
  },
  *dz_corrupt_chaplain(g, p) {
    if (p.align === 'evil') return void g.heal(p, 1);
    if (p.gold >= 1 && p.lives < lifeValue(p) && (yield* g.yesNo(p.seat, '付 1 金币恢复 1 条生命？', '治疗', '不必', [0.4, 0]))) {
      g.loseGold(p, 1);
      g.heal(p, 1);
    }
  },
  *dz_famous_brawler(g, p, c) {
    if (p.gold < 1 || !(yield* g.yesNo(p.seat, '付 1 金币请知名斗士指点几招？', '请教', '不必', [strength(g.s, p) >= 5 ? 0.4 : -0.2, 0]))) return;
    g.loseGold(p, 1);
    const [d] = yield* g.roll(p, 1, '与斗士切磋', { rate: (x) => (x[0] + strength(g.s, p) >= 9 ? 1 : -0.3) });
    const r = d + strength(g.s, p);
    if (r <= 5) yield* g.loseLife(p, 1, '知名斗士');
    else if (r <= 8) g.gainFate(p, 1);
    else if (r <= 12) g.gainStr(p, 1);
    else {
      for (const q of g.others(p)) yield* dropOne(g, q, ['object', 'follower'], `交给新冠军 ${p.name} 一件东西`);
      void c;
      return 'discard';
    }
  },
  *dz_monster_hunter(g, p) {
    const region = regionOf(p.space);
    const list: { sp: string; c: CardInst }[] = [];
    for (const [sp, st] of Object.entries(g.s.spaces)) if (SPACE[sp].region === region) for (const e of st.cards) if (!e.jailed && CARD[e.id]?.type === 'enemy') list.push({ sp, c: e });
    if (p.gold < 2 || !list.length) return;
    const v = yield* g.ask(p.seat, 'choice', '怪物猎人：付 2 金币买 1 张敌人当战利品？', [{ v: 'no', label: '不买', rate: 0 }, ...list.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.sp)}的${cardName(x.c.id)}`, rate: enemyValue(x.c) / 8 - 0.2 }))]);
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
/** 变异者：要变成蟾蜍时可以改为失去 1 条生命 */
function toadOrLife(g: Game, p: Player) {
  if (isChar(p, 'mutant') && p.lives > 1) {
    p.lives--;
    g.log(`${p.name} 用变异抵挡了变形，失去 1 条生命`, { kind: 'loss', seat: p.seat });
    return;
  }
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
  for (const q of who) {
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
  g.log(`${cardName(c.id)}去了${spaceName(to)}`, { kind: 'warn', space: to });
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
function cultists(g: Game): { sp: string; c: CardInst }[] {
  const out: { sp: string; c: CardInst }[] = [];
  for (const [sp, st] of Object.entries(g.s.spaces)) for (const c of st.cards) if (isDenizen(c)) out.push({ sp, c });
  return out;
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
      text: '★ 翻开时在城市、酒馆、森林、村庄、墓地、礼拜堂各放 1 名居民，此后居民都是力量 4 的邪教徒，居民牌堆移出游戏。每名角色回合开始把与人数相同的邪教徒朝危难平原各移 1 格；有邪教徒到达危难平原则所有人都输，版图上没有邪教徒则所有人都赢。',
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
        const to = yield* pickSpace(g, p, [...OUTER, ...MIDDLE], '诅咒教团：传送到内域以外哪一格？');
        g.moveTo(p, to, '传送');
        p.inner = null;
        throw new EndTurn('诅咒教团');
      },
      *turnStart(g, p) {
        if (!g.s.ext.cult || !alive(p)) return;
        const list = cultists(g);
        if (!list.length) throw new GameOver(p.seat, '邪教徒全部被消灭，所有角色共同获胜');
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
    },
    end_lands_of_wonder: {
      id: 'end_lands_of_wonder', pack: 'cataclysm', name: '奇迹之地', revealedOnly: true,
      text: '★ 抽牌格多抽 1 张；每回合一次，可以掷 2 颗骰（不超过力量 / 技巧）把遭遇的一张牌面朝下收进自己的游戏区。第一个带着 12 张以上到达谕令王冠的角色获胜。',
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
      text: '只有一张护符（唯一护符），持有者力量、技巧各 +2；获得护符时改为拿走唯一护符（从别人手里也要拿过来）。第一个持有唯一护符到达谕令王冠的角色获胜。',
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
        if (p.objects.some((o) => o.id === g.s.ext.oneTalisman)) throw new GameOver(p.seat, '持唯一护符抵达谕令王冠');
      },
      *crownTurn(g, p) {
        if (p.objects.some((o) => o.id === g.s.ext.oneTalisman)) throw new GameOver(p.seat, '持唯一护符抵达谕令王冠');
        return true;
      },
    },
  },

  space: {
    *cx_village(g, p) { yield* denizenSpace(g, p, 'village'); },
    *cx_city(g, p) { yield* denizenSpace(g, p, 'city'); },
    *cx_tavern(g, p) { yield* denizenSpace(g, p, 'tavern'); },
    *cx_castle(g, p) {
      if (isChar(p, 'black_knight') && p.lives < lifeValue(p) && (yield* g.yesNo(p.seat, '黑骑士：在城堡休整，恢复全部生命（代替遭遇）？', '休整', '遭遇', [0.6, 0]))) return void g.heal(p);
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
      else if (p.gold >= 1 && (yield* g.yesNo(p.seat, '修道院：付 1 金币获得 1 点命运？', '付', '不付', [0.2, 0]))) {
        g.loseGold(p, 1);
        g.gainFate(p, 1);
      }
    },
    *terrain_bonefield(g, p) {
      if (p.align === 'evil') g.gainLife(p, 1);
      else if (p.align === 'good') yield* g.loseLife(p, 1, '尸骨场');
      else if (p.gold >= 1 && (yield* g.yesNo(p.seat, '尸骨场：付 1 金币获得 1 条生命？', '付', '不付', [0.3, 0]))) {
        g.loseGold(p, 1);
        g.gainLife(p, 1);
      }
    },
    *cx_crags(g, p) {
      if (isChar(p, 'barbarian') && (yield* g.yesNo(p.seat, '野蛮人在峭壁：恢复 1 条生命或 1 点命运，代替掷骰？', '休整', '掷骰', [0.5, 0]))) {
        if (p.lives < lifeValue(p)) g.heal(p, 1);
        else g.replenishFate(p, 1);
        return;
      }
      const d = yield* d6(g, p, '峭壁', [0, -0.5, -0.5, 0.2, 0.2, 0, 0], hasFol(p, 'deadlands_survivor') ? 1 : 0);
      if (d <= 2) {
        if (!p.objects.length || !(yield* g.yesNo(p.seat, '迷路了：弃掉 1 件物品，还是失去下一回合？', '弃物品', '失去回合', [-0.3, -0.4]))) p.miss++;
        else yield* dropOne(g, p, ['object'], '弃掉哪件物品？');
      } else if (d >= 5) {
        const r = yield* fightCreature(g, p, { name: '食腐者', value: 6, psychic: true }, {});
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
        const r = yield* fightCreature(g, p, { name: '荒木林狂信徒', value: 6, psychic: false }, {});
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
      if (p.quest && !(yield* g.yesNo(p.seat, `弃掉现在的任务【${cardName(p.quest.id)}】，改抽一张新的？`, '换', '不换', [questTokens(p) ? -0.5 : 0, 0]))) return;
      if (!p.quest && !(yield* g.yesNo(p.seat, '术士洞穴：抽 1 张术士任务？（完成后获得护符）', '接受', '不接', [p.objects.some((o) => CARD[o.id]?.deck === 'talisman') ? -0.3 : 0.6, 0]))) return;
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
      const q = others.length === 1 ? others[0] : g.p(Number(yield* g.ask(p.seat, 'target', '危难平原：你必须攻击其中一名角色', others.map((x) => ({ v: String(x.seat), label: x.name, rate: (strength(g.s, p) - strength(g.s, x)) / 5 })))));
      yield* characterBattle(g, p, q, false);
    },
    *cx_frozen_spire(g, p) {
      const st = p.inner ?? (p.inner = { done: false });
      if (yield* g.yesNo(p.seat, '冰霜尖塔：掷 1 颗骰失去等量生命，还是留下来下回合再来？', '掷骰', '留下', [p.lives >= 5 ? 0.5 : p.lives === 4 ? 0.1 : -0.5, 0])) {
        st.done = true;
        const [d] = yield* g.roll(p, 1, '刺骨严寒', { rate: (x) => -x[0] / 6 });
        yield* g.loseLife(p, d, '冰霜尖塔');
      }
    },
    *cx_pits(g, p) {
      const st = p.inner ?? (p.inner = { done: false });
      const r = yield* fightCreature(g, p, { name: '雪兽', value: strength(g.s, p, { battle: true }), psychic: false, inner: true, rule: { noEvade: true } }, { noEvade: true });
      if (r === 'win') st.done = true;
      else throw new EndTurn('雪兽');
    },
    *cx_mutants_den(g, p) {
      const st = p.inner ?? (p.inner = { done: false });
      const v = g.d6() + g.d6() + g.d6();
      g.log(`变异者的力量：${v}`, { seat: p.seat });
      const r = yield* fightCreature(g, p, { name: '变异者', value: v, psychic: false, inner: true, rule: { noEvade: true } }, { noEvade: true });
      if (r === 'win') st.done = true;
      else throw new EndTurn('变异者');
    },
    *cx_lich(g, p) {
      const st = p.inner ?? (p.inner = { done: false });
      st.done = true;
      const [d] = yield* g.roll(p, 1, '巫妖', { rate: (x) => -x[0] / 6 });
      let n = d;
      while (n > 0 && p.followers.length && (yield* g.yesNo(p.seat, `弃 1 名随从少失去 1 条生命？（还要失去 ${n} 条）`, '弃随从', '不弃', [n >= p.lives ? 1 : 0.1, 0]))) {
        yield* dropOne(g, p, ['follower'], '弃哪名随从？');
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
      const c = drawDenizen(g);
      if (!c) return;
      g.s.spaces[p.space].cards.push(c);
      yield* visitDenizen(g, p, c, 'any');
      if (!g.s.spaces[p.space].cards.includes(c)) return;
      removeAt(g, p.space, c);
      const to = yield* pickSpace(g, p, ['o18', 'o0', 'o2', 'o6', 'o12', 'm1'].filter((x) => g.s.spaces[x]), `把${cardName(c.id)}送到哪里？`);
      g.s.spaces[to].cards.push(c);
    },
    *dead_magic(g) {
      g.s.ext.deadMagic = g.s.round + 3;
      g.log('魔法凋零：接下来 3 轮不能施法，也不能使用魔法物品', { kind: 'warn' });
    },
    *divine_blessings(g, p) {
      yield* gainStrOrCraft(g, p);
      const others = g.others(p);
      if (!others.length) return;
      const q = others.length === 1 ? others[0] : g.p(Number(yield* g.ask(p.seat, 'target', '神圣赐福：让谁获得 1 点力量和 1 点技巧？', others.map((x) => ({ v: String(x.seat), label: x.name, rate: -(strength(g.s, x) + craft(g.s, x)) / 20 })))));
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
        if (!(yield* g.yesNo(q.seat, '重建：付 1 金币在你所在格放 1 张地形牌？', '建', '不建', [-0.2, 0]))) continue;
        g.loseGold(q, 1);
        yield* chooseTerrain(g, q, q.space, ['terrain_settlement', 'terrain_monastery', 'terrain_bonefield', 'terrain_outpost', 'terrain_highway'], '放什么地形？');
      }
    },
    *scavenging(g, p) {
      const top = g.s.adventure.splice(Math.max(0, g.s.adventure.length - 5), 5);
      g.s.advDiscard.push(...top);
      const id = [...g.s.advDiscard].reverse().find((x) => ['object', 'magic'].includes(CARD[x]?.type));
      if (!id) return;
      g.s.advDiscard.splice(g.s.advDiscard.lastIndexOf(id), 1);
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
      if (d === 1) yield* g.loseCraft(p, 1);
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
        for (const s of q.spells) g.discard(s);
        q.spells = [];
        if (n === 1) yield* g.loseLife(q, 1, '远古巫妖');
        else if (n === 2) yield* g.loseCraft(q, 1);
        else if (n >= 3) toadOrLife(g, q);
      }
      removeAt(g, p.space, c);
      return false;
    },
    *ashfield_looters(g, p, c) { return yield* placeOnDraw(g, p, c, 'object'); },
    *queen_of_ashes(g, p, c) { return yield* placeOnDraw(g, p, c, 'all_objects'); },
    *blightwood_rabble(g, p, c) { return yield* placeOnDraw(g, p, c, 'all_followers'); },
    *blightwood_slaver(g, p, c) { return yield* placeOnDraw(g, p, c, 'follower'); },
    *rusthill_marauders(g, p, c) {
      g.s.spaces[p.space].cards.push(c);
      const list: { sp: string; c: CardInst }[] = [];
      for (const [sp, st] of Object.entries(g.s.spaces)) for (const x of st.cards) if (!x.jailed && CARD[x.id]?.type === 'place' && CARD[x.id]?.deck !== 'terrain') list.push({ sp, c: x });
      if (!list.length) {
        removeAt(g, p.space, c);
        return false;
      }
      const v = list.length === 1 ? String(list[0].c.uid) : yield* g.ask(p.seat, 'target', '锈丘劫掠者：毁掉哪个地点？', list.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.sp)}的${cardName(x.c.id)}` })));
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
        const v = yield* g.ask(p.seat, 'choice', '永劫恶魔：从弃牌堆选一张事件来遭遇？', [{ v: 'no', label: '不遭遇', rate: 0 }, ...ev.map((id) => ({ v: id, label: cardName(id), rate: 0 }))]);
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
        for (const q of g.others(p)) for (const o of q.objects) list.push({ q, o });
        if (!list.length) return;
        const v = yield* g.ask(p.seat, 'take', '废料魔像：从别人那里拿走 1 件物品', list.map((x) => ({ v: String(x.o.uid), label: `${x.q.name} 的${cardName(x.o.id)}`, rate: itemValue(g, p, x.o) })));
        const pick = list.find((x) => String(x.o.uid) === v)!;
        pick.q.objects = pick.q.objects.filter((x) => x !== pick.o);
        yield* giveCard(g, p, pick.o);
        yield* g.fixSpells(pick.q);
      },
    },
    mongrel_sprite: {
      *before(g, p) {
        if (p.gold < 1 || !(yield* g.yesNo(p.seat, '杂种精灵：付 1 金币回避它，并获得 1 点命运？', '付钱', '战斗', [0.3, 0]))) return;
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
      *onKill(g, p, c) {
        const held = c.held ?? [];
        c.held = undefined;
        if (!held.length) return void p.trophies.push(c);
        g.discard(c);
        for (const h of held) {
          if (h === 'str') g.gainStr(p, 1);
          else yield* g.gainCraft(p, 1);
        }
      },
    },
    demon_of_decay: { *before(g, p) { yield* dropOne(g, p, ['object'], '腐朽恶魔：弃掉 1 件物品'); } },
    ravenous_wraith: { *before(g, p) { yield* dropOne(g, p, ['follower'], '饕餮怨灵：弃掉 1 名随从'); } },
  },

  stranger: {
    *astral_spirit(g, p, c) {
      const ids = [...new Set(g.s.advDiscard.filter((id) => CARD[id]?.type === 'stranger'))];
      if (!ids.length) return;
      const v = yield* g.ask(p.seat, 'choice', '星界幽魂：从弃牌堆唤回一名陌生人？', [{ v: 'no', label: '不必', rate: 0 }, ...ids.map((id) => ({ v: id, label: cardName(id), rate: 0.1 }))]);
      if (v === 'no') return;
      g.s.advDiscard.splice(g.s.advDiscard.lastIndexOf(v), 1);
      g.s.spaces[p.space].cards.push(g.inst(v));
      discardHere(g, p, c);
    },
    *brakwater_traders(g, p, c) {
      yield* buyFrom(g, p, CATACLYSM_SHOP_PRICES.brakwater_traders, '咸水镇商队');
      moveCardClockwise(g, p.space, c, 4);
    },
    *fugitive_demon(g, p) {
      const opts: Option[] = [{ v: 'no', label: '不交易', rate: 0 }];
      if (p.fate >= 1 && p.lives < lifeValue(p)) opts.push({ v: 'life', label: '弃 1 点命运换 1 条生命', rate: p.lives <= 2 ? 0.5 : 0.1 });
      if (p.lives > 2) opts.push({ v: 'fate', label: '失去 1 条生命换 1 点命运', rate: -0.1 });
      const v = yield* g.ask(p.seat, 'choice', '逃亡恶魔', opts);
      if (v === 'life') {
        p.fate--;
        g.gainLife(p, 1);
      } else if (v === 'fate') {
        yield* g.loseLife(p, 1, '逃亡恶魔');
        g.gainFate(p, 1);
      }
    },
    *junk_dealer(g, p, c) {
      if (p.objects.length && (yield* g.yesNo(p.seat, '废品商人：随机弃掉 1 件物品，换购买牌堆里任选 1 件？', '换', '不换', [0.1, 0]))) {
        yield* dropOne(g, p, ['object'], '废品商人', false, true);
        yield* takePurchase(g, p, '挑一件');
      }
      moveCardClockwise(g, p.space, c, 4);
    },
    *order_of_josephine(g, p) {
      if (p.lives >= lifeValue(p)) return;
      g.heal(p, 2);
      const others = g.others(p);
      if (others.length) g.gainLife(others[0], 1);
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
    *astral_rift(g, p, c) {
      const ids = [...new Set(g.s.advDiscard.filter((id) => CARD[id]?.type === 'place'))];
      if (!ids.length) return;
      const v = yield* g.ask(p.seat, 'choice', '星界裂隙：从弃牌堆唤回一个地点？', [{ v: 'no', label: '不必', rate: 0 }, ...ids.map((id) => ({ v: id, label: cardName(id), rate: 0.1 }))]);
      if (v === 'no') return;
      g.s.advDiscard.splice(g.s.advDiscard.lastIndexOf(v), 1);
      g.s.spaces[p.space].cards.push(g.inst(v));
      discardHere(g, p, c);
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
      const left = c.n ?? 4;
      if (left <= 0 || p.lives <= 1 || !(yield* g.yesNo(p.seat, '毒泉：失去 1 条生命，获得 1 点力量或技巧？', '饮用', '不喝', [p.lives >= 4 ? 0.4 : -0.3, 0]))) return;
      yield* g.loseLife(p, 1, '毒泉');
      if (!alive(p)) return;
      yield* gainStrOrCraft(g, p);
      c.n = left - 1;
      if (c.n <= 0) discardHere(g, p, c);
    },
  },

  onGain: {
    *treasure_chest_cataclysm(g, p, c) {
      p.objects = p.objects.filter((o) => o !== c);
      g.discard(c);
      const d = yield* d6(g, p, '打开宝箱', [0, -0.6, -0.6, 0.3, 0.3, 0.8, 0.8]);
      if (d <= 2) yield* g.loseLife(p, 1, '宝箱陷阱');
      else if (d <= 4) g.gainGold(p, 2);
      else {
        const t = g.takeTalisman();
        if (t) yield* giveCard(g, p, t);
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
        if (strength(g.s, p) >= craft(g.s, p)) p.potion += 5;
        else p.boostCraft = (p.boostCraft ?? 0) + 5;
      },
      *battle() {
        return { extra: 5 };
      },
    },
    blink_spell: {
      when: ['afterMove'],
      rate: -0.3,
      *cast(g, p) {
        const ring = regionSpaces(p.space);
        if (!ring.length) return;
        const i = ring.indexOf(p.space);
        g.moveTo(p, yield* pickSpace(g, p, [ring[(i + 1) % ring.length], ring[(i - 1 + ring.length) % ring.length]], '闪现到'), '闪现');
        return 'land';
      },
    },
    arcane_construction: {
      when: ['afterMove'],
      rate: -0.3,
      *cast(g, p) {
        yield* chooseTerrain(g, p, p.space, ['terrain_settlement', 'terrain_outpost', 'terrain_highway', 'terrain_monastery', 'terrain_bonefield'], '奥术营造：放什么地形？');
      },
    },
    curse_of_rust: {
      when: ['afterMove'],
      rate: 0,
      usable: (g, p) => g.others(p).some((q) => q.space === p.space && q.objects.length),
      *cast(g, p) {
        const list = g.others(p).filter((q) => q.space === p.space && q.objects.length);
        if (!list.length) return;
        const q = list[0];
        for (const o of [...q.objects]) {
          const d = g.d6();
          if (d <= 3) {
            q.objects = q.objects.filter((x) => x !== o);
            g.discard(o);
            g.log(`${q.name} 的【${cardName(o.id)}】锈坏了`, { kind: 'loss', seat: q.seat });
          }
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
            if (id === 'toxic_spring') c.n = 4;
          }
        }
        return false;
      },
      *spaceVisit(g, p, kind) {
        if (!on(g)) return;
        if (kind === 'cx_desert') {
          const safe = hasObj(p, 'water_bottle') || hasFol(p, 'camel') || hasFol(p, 'deadlands_survivor') || hasObj(p, 'magic_tankard');
          if (!safe) yield* g.loseLife(p, 1, '沙漠');
        }
        if (kind === 'cx_oasis') g.heal(p, 1);
        // 破损武器 / 盔甲：在城市、村庄、城堡付 1 金币换新的
        if (['cx_city', 'cx_village', 'cx_castle'].includes(kind)) for (const o of p.objects.filter((x) => x.id === 'broken_weapon' || x.id === 'broken_armour_remnant')) {
          if (p.gold < 1 || !(yield* g.yesNo(p.seat, `付 1 金币把【${cardName(o.id)}】修好？`, '修', '不修', [0.4, 0]))) continue;
          g.loseGold(p, 1);
          p.objects = p.objects.filter((x) => x !== o);
          g.discard(o);
          yield* takePurchase(g, p, '挑一件', o.id === 'broken_weapon' ? isWeapon : isArmour);
        }
        questToken(g, p, '');
      },
      *afterDraw(g, p, drawn) {
        if (!on(g)) return;
        for (const c of drawn) {
          const t = CARD[c.id]?.type;
          if (t === 'event') questToken(g, p, 'event');
          if (t === 'stranger') questToken(g, p, 'stranger_or_denizen');
          if (t === 'place') questToken(g, p, 'place');
          if (t === 'object' || t === 'magic') questToken(g, p, 'draw_object');
        }
        // 奇迹之地：每回合一次，可以把刚抽到的 1 张牌面朝下收进游戏区
        if (g.s.ending === 'end_lands_of_wonder' && g.s.ext[`wonder${p.seat}`] !== g.s.turn) {
          const st = g.s.spaces[p.space];
          const list = drawn.filter((c) => st.cards.includes(c));
          if (!list.length) return;
          const v = yield* g.ask(p.seat, 'choice', '奇迹之地：掷 2 颗骰（不超过力量 / 技巧）把一张牌收进游戏区？', [{ v: 'no', label: '不收', rate: 0 }, ...list.map((c) => ({ v: String(c.uid), label: `收【${cardName(c.id)}】`, rate: 0.3 }))]);
          const c = list.find((x) => String(x.uid) === v);
          if (!c) return;
          g.s.ext[`wonder${p.seat}`] = g.s.turn;
          const useStr = ['enemy', 'object', 'magic', 'place'].includes(CARD[c.id]?.type);
          const need = useStr ? strength(g.s, p) : craft(g.s, p);
          const d = yield* g.roll(p, 2, '奇迹之地', { rate: (x) => (x[0] + x[1] <= need ? 1 : -1) });
          if (d[0] + d[1] <= need) {
            removeAt(g, p.space, c);
            g.discard(c);
            p.tokens ??= {};
            p.tokens.wonder = (p.tokens.wonder ?? 0) + 1;
            g.log(`${p.name} 收起了【${cardName(c.id)}】（奇迹 ${p.tokens.wonder}）`, { kind: 'gain', seat: p.seat });
          }
        }
      },
      extraDraw(g) {
        return g.s.ending === 'end_lands_of_wonder' ? 1 : 0;
      },
      *afterPvp(g, a) {
        if (on(g)) questToken(g, a, 'attack_character');
      },
      *beforeFight(g, p) {
        if (on(g)) questToken(g, p, 'attack_enemy');
      },
      asEnemy(g, c) {
        return cultOn(g) && CARD[c.id]?.type === 'denizen' ? CULT_CULTIST.str : null;
      },
      fightBonus(g, p, psychic, vs) {
        if (!on(g)) return 0;
        let n = 0;
        const r = regionOf(p.space);
        const midIn = r === 'middle' || r === 'inner' || r === 'crown';
        if (!psychic && midIn && hasObj(p, 'talisman_of_power')) n += 2;
        if (psychic && midIn && hasObj(p, 'talisman_of_wisdom')) n += 2;
        if (hasObj(p, 'ageless_talisman') && g.living().some((q) => q.space === 'crown')) n += 5;
        if (g.s.ext.oneTalisman && hasObj(p, g.s.ext.oneTalisman as string)) n += ONE_TALISMAN_BONUS;
        void vs;
        return n;
      },
      fightMenu(g, p, psychic, vs, tags) {
        const opts: Option[] = [];
        if (!psychic && hasObj(p, 'cataclysm_blade') && !tags.includes('cxblade')) opts.push({ v: 'cx:blade', label: '抛弃大灾变之刃：攻击 +5', rate: 0 });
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
        // 车夫：这次改掷 3 颗骰
        if (first && g.s.ext[`wagon${p.seat}`]) {
          delete g.s.ext[`wagon${p.seat}`];
          const n = g.d6() + g.d6() + g.d6();
          g.log(`${p.name} 坐上车夫的马车：移动 ${n} 格`, { seat: p.seat });
          return n;
        }
        // 拾荒者：掷出 1 可以拾荒
        if (first && steps === 1 && isChar(p, 'scavenger')) {
          const id = [...g.s.advDiscard].reverse().find((x) => ['object', 'magic'].includes(CARD[x]?.type));
          if (id && (yield* g.yesNo(p.seat, `拾荒：拿走弃牌堆的【${cardName(id)}】并结束回合？`, '拾荒', '照常移动', [0.5, 0]))) {
            g.s.advDiscard.splice(g.s.advDiscard.lastIndexOf(id), 1);
            yield* giveCard(g, p, g.inst(id));
            throw new EndTurn('拾荒');
          }
        }
        // 大道：移动骰 ±1
        if (first && spaceAt(g.s, p.space).kind === 'terrain_highway') {
          const v = yield* g.ask(p.seat, 'choice', `大道：移动骰 ${steps}，要调整吗？`, [{ v: '0', label: `保持 ${steps}` }, { v: '1', label: `+1（${steps + 1}）` }, ...(steps > 1 ? [{ v: '-1', label: `-1（${steps - 1}）` }] : [])]);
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
      turnMenu(g, p) {
        const opts: Option[] = [];
        if (!on(g)) return opts;
        if (isChar(p, 'mutant') && p.lives >= 2 && g.s.ext[`mutate${p.seat}`] !== g.s.turn) opts.push({ v: 'cx:mutate', label: '变异：失去 1 条生命，掷 2 颗骰查变异表', rate: p.lives >= 4 ? 0.2 : -0.5 });
        if (hasFol(p, 'barrowtown_hunter')) {
          const region = regionOf(p.space);
          if (Object.entries(g.s.spaces).some(([sp, st]) => sp !== p.space && SPACE[sp].region === region && st.cards.some((c) => CARD[c.id]?.type === 'enemy'))) opts.push({ v: 'cx:hunt', label: '坟丘镇猎人：去本区域有敌人的格子', rate: 0 });
        }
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
            g.loseStr(p, 1);
            yield* g.loseCraft(p, 1);
          } else if (d === 3) yield* loseStrOrCraft(g, p);
          else if (d === 4) yield* g.loseLife(p, 1, '变异');
          else if (d === 5) {
            if (p.fate > 0) p.fate--;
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
          g.moveTo(p, yield* pickSpace(g, p, spots, '去哪里狩猎？'), '追猎');
          return 'land';
        }
        if (v === 'cx:elixir') {
          const o = p.objects.find((x) => x.id === 'mysterious_elixir')!;
          p.objects = p.objects.filter((x) => x !== o);
          g.discard(o);
          const d = yield* d6(g, p, '神秘药剂', [0, -0.6, -0.4, 0.3, 0.3, 0.6, 0.6]);
          if (d === 1) g.loseStr(p, 1);
          else if (d === 2) yield* g.loseLife(p, 1, '神秘药剂');
          else if (d <= 4) g.gainLife(p, 1);
          else g.gainStr(p, 1);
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
        // 天佑镇征募官 / 腐鼻犬 / 垃圾镇窃贼：拿冒险弃牌堆顶的牌
        const top = g.s.advDiscard[g.s.advDiscard.length - 1];
        if (!top) return;
        const t = CARD[top]?.type;
        if (t === 'follower' && hasFol(p, 'havenville_recruiter') && g.others(p).length && p.followers.length > 1 && (yield* g.yesNo(p.seat, `征募官：带走弃牌堆的【${cardName(top)}】？（要把 1 名随从交给别人）`, '带走', '不必', [0.2, 0]))) {
          g.s.advDiscard.pop();
          yield* giveCard(g, p, g.inst(top));
          const f = p.followers.find((x) => x.id !== 'havenville_recruiter' && x.id !== top);
          const q = g.others(p)[0];
          if (f && q) {
            p.followers = p.followers.filter((x) => x !== f);
            q.followers.push(f);
            yield* g.fixObjects(p);
          }
        } else if (t === 'enemy' && hasFol(p, 'rotsnout_dog') && p.trophies.length && enemyValue({ uid: 0, id: top }) > Math.min(...p.trophies.map(enemyValue))
          && (yield* g.yesNo(p.seat, `腐鼻犬：把弃牌堆的【${cardName(top)}】叼来当战利品？`, '叼来', '不必', [0.4, 0]))) {
          g.s.advDiscard.pop();
          const low = p.trophies.reduce((a, b) => (enemyValue(a) <= enemyValue(b) ? a : b));
          p.trophies = p.trophies.filter((x) => x !== low);
          g.discard(low);
          p.trophies.push(g.inst(top));
        } else if ((t === 'object' || t === 'magic') && hasFol(p, 'trashtown_thief') && p.objects.length && (yield* g.yesNo(p.seat, `垃圾镇窃贼：拿走弃牌堆的【${cardName(top)}】？（要抛弃 1 件物品）`, '拿', '不必', [itemValue(g, p, { uid: 0, id: top }) - 0.3, 0]))) {
          yield* dropOne(g, p, ['object'], '抛弃 1 件物品', true);
          if (g.s.advDiscard[g.s.advDiscard.length - 1] === top) {
            g.s.advDiscard.pop();
            yield* giveCard(g, p, g.inst(top));
          }
        }
      },
      *afterLoseLife(g, p) {
        // 医疗包：掷出 6 防止这次失去的生命（这里改为事后恢复）
        const kit = p.objects.find((o) => o.id === 'p_healers_kit');
        if (!kit || !alive(p)) return;
        const d = g.d6();
        if (d === 6) {
          g.heal(p, 99);
          g.log('医疗包救了你一命', { seat: p.seat });
        } else if (d === 1) {
          p.objects = p.objects.filter((o) => o !== kit);
          g.discard(kit);
        }
      },
    },
  ],
});

/** 陌生人顺时针移动 n 格（咸水镇商队、废品商人） */
function moveCardClockwise(g: Game, from: string, c: CardInst, n: number) {
  const ring = regionSpaces(from);
  if (!ring.length || !g.s.spaces[from].cards.includes(c)) return;
  const to = ring[(ring.indexOf(from) + n) % ring.length];
  removeAt(g, from, c);
  g.s.spaces[to].cards.push(c);
  g.log(`${cardName(c.id)}去了${spaceName(to)}`, { space: to });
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
