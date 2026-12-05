// 扩展包：先驱者（The Harbinger）。先驱者人偶与先驱者表、预兆牌堆、先驱者牌堆、诅咒、地形牌、3 名角色、2 张结局和卡牌效果。
// 地形牌覆盖格子的结算在 stats.ts 的 spaceAt（与版图格不同名的地形以地形牌 id 作格子种类，效果登记在 REG.space）。
import {
  ARMAGEDDON_CROWN_CHART, ASCENDANT_DIVINE_GIFTS, BEAST_CROWN_COST, CARD, CIVILIZATION_FALLS_SPACES, END_OF_DAYS_BEAST, END_OF_DAYS_SET_ASIDE,
  END_OF_DAYS_SPACES, HARBINGER_CHART, HARBINGER_EVENT_TERRAIN, HARBINGER_OMEN_SET_NAMES, HARBINGER_OMEN_SETS, PLAIN,
  RISE_OF_THE_DEAD_SPACE, SPACE, type OmenSet,
} from '../../data';
import { EndTurn, GameOver, Moved, type AdvDeck, type Game, type Gen, canCastNow, cardName, cardWorth, castSpell, craftLoss, lifeStakes, lossWorth, pickWorth, spaceName, strLoss, takeReflected } from '../game';
import {
  alive, craft, fateValue, hasFol, hasObj, hasTalisman, isChar, isCursed, isUndeadOrSpirit, kindOf, lifeValue, regionOf, spaceAt, spellImmune, spellLimit, strength, topOmen,
} from '../stats';
import type { CardInst, Option, Player } from '../types';
import { REG, register } from '../registry';
import { banned, enemyValue, characterBattle, fightCreature, foeRule, type Foe } from '../combat';
import { drawCards, encounterSpace, itemValue, resolveCards } from '../encounter';
import { arrangeTop, cardAppeal, missTurn, resolveEvent } from '../effects';
import { pickSpace, regionSpaces, type Dest } from '../turn';
import { castFromMenu, spellMenu } from '../spells';
import { shuffle } from '../rng';

const on = (g: Game) => g.s.options.packs.includes('harbinger');
const omens = (g: Game) => (g.s.ext.omens ??= []) as string[];
const omenDiscard = (g: Game) => (g.s.ext.omenDiscard ??= []) as string[];
const terrainMap = (g: Game) => (g.s.ext.terrain ??= {}) as Record<string, string>;
/** 先驱者人偶所在格；null 表示在先驱者卡上 */
const hbSpace = (g: Game) => (g.s.ext.harbinger as string | null | undefined) ?? null;
const ADV_FAMILY = ['adventure', 'dungeon', 'city', 'highland', 'woodland', 'harbinger'];
/** 黑色星盘：无视预兆牌的效果 */
const ignoresOmens = (p: Player) => hasObj(p, 'black_astrolabe');
const omenOf = (g: Game, p?: Player) => (on(g) ? topOmen(g.s, p) : null);
const outerOrMiddle = (sp: string) => ['outer', 'middle'].includes(SPACE[sp]?.region);
/** 从 p 开始顺时针的在场角色 */
const fromSeat = (g: Game, p: Player) => {
  const n = g.s.players.length;
  return Array.from({ length: n }, (_, k) => g.p((p.seat + k) % n)).filter(alive);
};
const removeAt = (g: Game, space: string, c: CardInst) => {
  g.s.spaces[space].cards = g.s.spaces[space].cards.filter((x) => x !== c);
};
const discardHere = (g: Game, p: Player, c: CardInst) => {
  removeAt(g, p.space, c);
  g.discard(c, p);
};

// ---------- 角色的损失 ----------

function* killFollower(g: Game, q: Player, why: string, random = false): Gen {
  const list = q.followers;
  if (!list.length) return;
  const pick = random || list.length === 1;
  // 生魂替身：自己挑的先问（按最不值钱的那名估值），随机的抽中之后再问
  if (!pick && (yield* g.fetchSave(q, `被${why}杀死 1 名随从`, pickWorth(list)))) return;
  const v = pick ? String(list[g.rand(list.length)].uid) : yield* g.ask(q.seat, 'drop', `${why}：失去哪名随从？`, list.map((f) => ({ v: String(f.uid), label: cardName(f.id), rate: -itemValue(g, q, f) })));
  const f = list.find((x) => String(x.uid) === v)!;
  if (pick && (yield* g.fetchSave(q, `被${why}杀死【${cardName(f.id)}】`, cardWorth(f)))) return;
  // 卡面都是“杀死”：牧师、女武神可以救下
  if (!(yield* g.killFollower(q, f, why))) g.log(`${q.name} 失去了随从【${cardName(f.id)}】（${why}）`, { kind: 'loss', seat: q.seat });
  yield* g.fixObjects(q);
  yield* g.fixSpells(q);
}
function* discardObject(g: Game, q: Player, why: string, random = false, followersToo = false): Gen {
  const list = [...q.objects, ...(followersToo ? q.followers : [])];
  if (!list.length) return;
  const pick = random || list.length === 1;
  if (!pick && (yield* g.fetchSave(q, `弃掉 1 ${followersToo ? '件物品或 1 名随从' : '件物品'}（${why}）`, pickWorth(list)))) return;
  const v = pick ? String(list[g.rand(list.length)].uid) : yield* g.ask(q.seat, 'drop', `${why}：弃掉 1 ${followersToo ? '件物品或 1 名随从' : '件物品'}，选哪个？`, list.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemValue(g, q, o) })));
  const o = list.find((x) => String(x.uid) === v)!;
  if (pick && (yield* g.fetchSave(q, `弃掉【${cardName(o.id)}】（${why}）`, cardWorth(o)))) return;
  g.log(`${q.name} 弃掉了【${cardName(o.id)}】（${why}）`, { kind: 'loss', seat: q.seat });
  yield* g.discardOwn(q, o, why);
  yield* g.fixObjects(q);
  yield* g.fixSpells(q);
}
function* loseStrOrCraft(g: Game, q: Player, why: string): Gen {
  const s = q.toad > 0 ? q.tStr : q.str;
  const c = q.toad > 0 ? q.tCraft : q.craft;
  if (s <= 0 && c <= 0) return void g.log(`${q.name} 没有可失去的力量或技巧（${why}）`, { seat: q.seat });
  if (yield* g.fetchSave(q, `失去 1 点力量或技巧（${why}）`, Math.max(strLoss(g, q), craftLoss(q)) * 2)) return;
  const v = s <= 0 ? 'craft' : c <= 0 ? 'str' : yield* g.ask(q.seat, 'choice', `${why}：失去 1 点力量还是技巧？`, [
    { v: 'str', label: '失去 1 点力量', rate: strength(g.s, q) < craft(g.s, q) ? -0.6 : -0.4 },
    { v: 'craft', label: '失去 1 点技巧', rate: craft(g.s, q) < strength(g.s, q) ? -0.6 : -0.4 },
  ]);
  if (v === 'str') g.loseStr(q, 1);
  else yield* g.loseCraft(q, 1);
}
function* gainStrOrCraft(g: Game, q: Player, why: string): Gen {
  const v = yield* g.ask(q.seat, 'choice', `${why}：获得 1 点力量还是技巧？`, [
    { v: 'str', label: '获得 1 点力量', rate: strength(g.s, q) >= craft(g.s, q) ? 0.6 : 0.4 },
    { v: 'craft', label: '获得 1 点技巧', rate: craft(g.s, q) > strength(g.s, q) ? 0.6 : 0.4 },
  ]);
  if (v === 'str') g.gainStr(q, 1);
  else yield* g.gainCraft(q, 1);
}
function* pickOther(g: Game, p: Player, prompt: string, filter: (q: Player) => boolean, rate: (q: Player) => number): Gen<Player | null> {
  const list = g.others(p).filter(filter);
  if (!list.length) return null;
  const v = list.length === 1 ? String(list[0].seat) : yield* g.ask(p.seat, 'target', prompt, list.map((q) => ({ v: String(q.seat), label: q.name, rate: rate(q) })));
  return g.p(Number(v));
}
/** 所有角色各掷 1 颗骰，返回点数最低的角色 */
function* lowestRollers(g: Game, p: Player, why: string): Gen<Player[]> {
  const rolls: [Player, number][] = [];
  for (const q of fromSeat(g, p)) {
    const [d] = yield* g.roll(q, 1, why, { rate: (x) => x[0] / 6 });
    rolls.push([q, d]);
  }
  const min = Math.min(...rolls.map((r) => r[1]));
  return rolls.filter((r) => r[1] === min).map((r) => r[0]);
}

/** 掷骰最低者事件：由抽到事件的角色选其中一名点数最低的角色，把地形牌放到他所在的格子（AI 尽量不放在自己脚下） */
function* lowestSpace(g: Game, p: Player, low: Player[], terrain: string): Gen<string> {
  const spots = [...new Set(low.map((q) => q.space))];
  const ok = spots.filter((x) => terrainOk(g, x));
  const list = ok.length ? ok : spots;
  if (list.length === 1) return list[0];
  return yield* g.ask(p.seat, 'target', `把地形牌【${cardName(terrain)}】放到哪名点数最低的角色所在的格子？`, list.map((x) => ({
    v: x, label: `${spaceName(x)}（${low.filter((q) => q.space === x).map((q) => q.name).join('、')}）`, rate: x === p.space ? -0.3 : 0,
  })), { spaces: list });
}

// ---------- 地形牌 ----------

const terrainOk = (g: Game, sp: string) => !!g.s.spaces[sp] && outerOrMiddle(sp);
/** 在某格放 1 张地形牌：id 指定那一张（不在牌堆里就从版图上挪过来），不指定就随机抽 1 张 */
function placeTerrain(g: Game, sp: string, id?: string): boolean {
  if (!terrainOk(g, sp)) return false;
  const deck = (g.s.decks.terrain ??= []);
  const tm = terrainMap(g);
  let pick: string | undefined;
  if (id) {
    const i = deck.lastIndexOf(id);
    if (i >= 0) pick = deck.splice(i, 1)[0];
    else {
      const other = Object.keys(tm).find((x) => tm[x] === id && x !== sp);
      if (!other) return false;
      delete tm[other];
      pick = id;
    }
  } else {
    if (!deck.length) return false;
    pick = deck.splice(g.rand(deck.length), 1)[0];
  }
  if (tm[sp]) deck.unshift(tm[sp]);
  tm[sp] = pick;
  g.log(`${SPACE[sp].name}变成了【${cardName(pick)}】`, { kind: 'warn', space: sp });
  return true;
}
/** 离某格最近、没有地形牌的格子（同区域环上） */
function nearestNoTerrain(g: Game, from: string): string[] {
  const ring = regionSpaces(from).filter((x) => terrainOk(g, x));
  if (!ring.length) return [];
  const all = regionSpaces(from);
  const i = all.indexOf(from);
  for (let d = 1; d <= all.length; d++) {
    const cand = [...new Set([all[(i + d) % all.length], all[(i - d + all.length) % all.length]])].filter((x) => terrainOk(g, x) && !terrainMap(g)[x]);
    if (cand.length) return cand;
  }
  return [];
}

// ---------- 先驱者牌 ----------

/** 抽 n 张先驱者牌加到某格；抽到的事件立即结算 */
function* drawHarbingerTo(g: Game, p: Player, n: number, resolveEvents: boolean): Gen {
  for (let i = 0; i < n; i++) {
    const c = yield* g.drawCard(p, 'harbinger', i === 0);
    if (!c) return;
    g.s.spaces[p.space].cards.push(c);
    g.log(`${p.name} 抽到先驱者牌【${cardName(c.id)}】`, { kind: 'card', seat: p.seat, card: c.id, space: p.space });
    if (resolveEvents && CARD[c.id].type === 'event' && alive(p)) yield* resolveEvent(g, p, c, true);
  }
}

/** 在场的冒险类牌堆（先驱者表 3、启示） */
function advDecks(g: Game): { id: AdvDeck; name: string; list: string[] }[] {
  const s = g.s;
  const out: { id: AdvDeck; name: string; list: string[] }[] = [{ id: 'adventure', name: '冒险牌堆', list: s.adventure }];
  if (s.options.packs.includes('dungeon')) out.push({ id: 'dungeon', name: '地下城牌堆', list: s.dungeonDeck });
  for (const [k, name] of [['city', '城市牌堆'], ['highland', '高地牌堆'], ['woodland', '林地牌堆']] as const) if (s.options.packs.includes(k)) out.push({ id: k, name, list: (s.decks[k] ??= []) });
  return out;
}
/** 冒险类牌堆和先驱者牌堆的弃牌堆（洞开的坟墓） */
function advDiscards(g: Game): { key: string; name: string; list: string[] }[] {
  const s = g.s;
  const out = [{ key: 'adventure', name: '冒险弃牌堆', list: s.advDiscard }];
  if (s.options.packs.includes('dungeon')) out.push({ key: 'dungeon', name: '地下城弃牌堆', list: s.dungeonDiscard });
  if (s.options.packs.includes('city')) out.push({ key: 'city', name: '城市弃牌堆', list: s.cityDiscard });
  for (const [k, name] of [['highland', '高地弃牌堆'], ['woodland', '林地弃牌堆'], ['harbinger', '先驱者弃牌堆']] as const) if (s.decks[`${k}_discard`]) out.push({ key: k, name, list: s.decks[`${k}_discard`] });
  return out;
}
function takeHarbingerTop(g: Game): string | null {
  const c = g.drawAdventure('harbinger');
  if (!c) return null;
  return c.id;
}

// ---------- 预兆 ----------

/**
 * AI 用：主动弃掉顶部预兆（十字路口恶魔、祭坛）值不值。预兆弃光了所有人都输，扩展多、对局长时七道征兆迟早都会抽到，
 * 每主动弃一张都是在替末日倒计时，代价比眼前的好处大；握着伪经的人反而盼着末日（最后一张被弃掉时他获胜）。
 * ok：这件事本身的好处（伪经持有者照这个估）
 */
const omenDiscardRate = (g: Game, p: Player, ok: number) => (hasObj(p, 'the_apocrypha') ? Math.max(ok, 0.5) : -0.8);
/** AI 用：把预兆放回牌堆顶值不值（伪经持有者不想要） */
const omenRestoreRate = (g: Game, p: Player) => (hasObj(p, 'the_apocrypha') ? -0.5 : omens(g).length <= 5 ? 0.9 : 0.3);

/** 弃掉顶部预兆，结算下一张预兆，然后把先驱者移回先驱者卡 */
function* discardOmen(g: Game, why: string): Gen {
  const st = omens(g);
  if (!st.length) return;
  const id = st.shift()!;
  omenDiscard(g).unshift(id);
  g.log(`⚠ 预兆【${cardName(id)}】被弃掉了（${why}）。还剩 ${st.length} 张预兆`, { kind: 'warn', card: id });
  for (const q of g.living()) {
    if (hasObj(q, 'the_apocrypha')) {
      yield* g.loseLife(q, 1, '伪经');
      if (alive(q)) yield* loseStrOrCraft(g, q, '伪经');
    }
    if (hasObj(q, 'ancient_calendar') && alive(q)) {
      q.miss++;
      g.log(`${q.name} 失去下一回合（古历）`, { seat: q.seat });
    }
  }
  if (!st.length) {
    const apoc = g.living().find((q) => hasObj(q, 'the_apocrypha'));
    if (apoc) throw new GameOver(apoc.seat, '最后一张预兆被弃掉时，手里握着【伪经】');
    if (g.s.ending === 'end_armageddon_crown') {
      const crown = g.living().find((q) => q.space === 'crown');
      if (crown) throw new GameOver(crown.seat, '末日降临时站在谕令王冠上');
    }
    throw new GameOver(null, '最后一张预兆被弃掉，末日降临，所有人都输了');
  }
  yield* omenArrive(g, st[0]);
  if (hbSpace(g)) g.log('先驱者回到了先驱者卡上');
  g.s.ext.harbinger = null;
}
/** 从预兆弃牌堆选 1 张放回预兆牌堆顶（top：只能取弃牌堆顶那张） */
function* restoreOmen(g: Game, p: Player, top: boolean): Gen<boolean> {
  const dis = omenDiscard(g);
  if (!dis.length) return false;
  const id = top || dis.length === 1 ? dis[0] : yield* g.ask(p.seat, 'choice', '把哪一张预兆放回预兆牌堆顶？', dis.map((x, i) => ({ v: x, label: cardName(x), rate: i / 10 })));
  dis.splice(dis.indexOf(id), 1);
  omens(g).unshift(id);
  g.log(`预兆【${cardName(id)}】回到了预兆牌堆顶（还剩 ${omens(g).length} 张）`, { kind: 'gain', card: id });
  return true;
}
/** 新的顶部预兆的立即效果 */
function* omenArrive(g: Game, id: string): Gen {
  g.log(`新的预兆：【${cardName(id)}】`, { kind: 'warn', card: id });
  const who = () => g.living().filter((q) => !ignoresOmens(q));
  const hb = hbSpace(g);
  const inHbRegion = () => (hb ? who().filter((q) => regionOf(q.space) === regionOf(hb)) : []);
  const first = g.p(g.s.active);
  switch (id) {
    case 'omen_open_graves': {
      for (const d of advDecks(g)) {
        const top = d.list.splice(Math.max(0, d.list.length - 10), 10);
        for (const x of top) g.discard(g.inst(x));
      }
      g.log('每个冒险牌堆顶的 10 张牌被弃掉了', { kind: 'warn' });
      // “任意弃牌堆”：冒险类牌堆和先驱者牌堆的弃牌堆
      for (const q of fromSeat(g, first).filter((x) => !ignoresOmens(x))) {
        const piles = advDiscards(g);
        const opts: Option[] = [];
        for (const d of piles) for (const x of new Set(d.list.filter((y) => ['object', 'magic', 'follower'].includes(CARD[y]?.type)))) {
          opts.push({ v: `${d.key}|${x}`, label: piles.length > 1 ? `${cardName(x)}（${d.name}）` : cardName(x), rate: itemValue(g, q, { uid: 0, id: x }) });
        }
        if (!opts.length) break;
        const v = yield* g.ask(q.seat, 'take', '洞开的坟墓：从弃牌堆拿走 1 件物品或 1 名随从', [{ v: 'none', label: '不拿', rate: 0 }, ...opts], { resp: { def: 'none', src: 'omen_open_graves' } });
        if (v === 'none') continue;
        const [key, id] = v.split('|');
        const pile = piles.find((d) => d.key === key)!.list;
        pile.splice(pile.lastIndexOf(id), 1);
        const c = g.inst(id);
        g.s.spaces[q.space].cards.push(c);
        removeAt(g, q.space, c);
        yield* g.give(q, c);
      }
      return;
    }
    case 'omen_spreading_death':
      for (const q of who()) for (const f of q.followers.filter((x) => !isCursed(x.id) && x.id !== 'cursed_by_a_hag' && x.id !== 'poltergeist')) g.ditch(q, f);
      return;
    case 'omen_undead_hordes': {
      for (const [sp, st] of Object.entries(g.s.spaces)) for (const c of st.cards.filter((x) => !x.jailed && ['stranger', 'follower'].includes(CARD[x.id]?.type))) {
        removeAt(g, sp, c);
        g.discard(c);
      }
      const s = g.s;
      const piles: [string[], string[]][] = [[s.advDiscard, s.adventure], [s.dungeonDiscard, s.dungeonDeck], [s.cityDiscard, (s.decks.city ??= [])]];
      for (const k of ['highland', 'woodland', 'harbinger']) if (s.decks[k]) piles.push([(s.decks[`${k}_discard`] ??= []), s.decks[k]]);
      for (const [dis, deck] of piles) {
        const en = dis.filter((x) => CARD[x]?.type === 'enemy');
        if (!en.length) continue;
        const rest = dis.filter((x) => CARD[x]?.type !== 'enemy');
        dis.splice(0, dis.length, ...rest);
        deck.push(...shuffle(s, en));
      }
      g.log('亡灵大军：弃牌堆里的敌人全都回到了牌堆顶', { kind: 'warn' });
      return;
    }
    case 'omen_the_conjunction':
      for (const q of who()) if (q.spells.length < spellLimit(g.s, q)) yield* g.gainSpell(q, 1);
      return;
    case 'omen_mysterious_knowledge':
      for (const q of who()) yield* g.fillSpells(q);
      return;
    case 'omen_burnt_away':
      for (const q of who()) {
        const n = q.spells.length;
        // 生魂替身：弃法术和随之失去的生命是同一个效果，问一次
        if (n && (yield* g.fetchSave(q, `弃掉 ${n} 个法术并失去 ${n} 条生命`, n * 3))) continue;
        for (const c of q.spells) g.discard(c);
        q.spells = [];
        if (n) yield* g.loseLife(q, n, '焚尽', { fetchAsked: true });
      }
      return;
    case 'omen_fleeting_magic':
      for (const q of who()) {
        const mo0 = q.objects.filter((o) => CARD[o.id]?.type === 'magic');
        if (mo0.length > 1 && (yield* g.fetchSave(q, `弃掉 ${mo0.length - 1} 件魔法物品`, pickWorth(mo0, mo0.length - 1)))) continue;
        while (q.objects.filter((o) => CARD[o.id]?.type === 'magic').length > 1) {
          const mo = q.objects.filter((o) => CARD[o.id]?.type === 'magic');
          const v = yield* g.ask(q.seat, 'drop', '消逝的魔法：魔法物品只能留 1 件，弃掉哪一件？', mo.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemValue(g, q, o) })));
          const o = mo.find((x) => String(x.uid) === v)!;
          q.objects = q.objects.filter((x) => x !== o);
          g.discard(o);
          yield* g.fixSpells(q);
        }
      }
      return;
    case 'omen_world_without_magic':
      for (const q of who()) {
        const gone = [...q.spells, ...q.objects.filter((o) => CARD[o.id]?.type === 'magic')];
        if (yield* g.fetchSave(q, '弃掉全部法术和魔法物品', lossWorth(gone))) continue;
        for (const c of [...q.spells, ...q.objects.filter((o) => CARD[o.id]?.type === 'magic')]) g.discard(c);
        q.spells = [];
        q.objects = q.objects.filter((o) => CARD[o.id]?.type !== 'magic');
        yield* g.fixObjects(q);
      }
      g.log('魔法从世间消失了', { kind: 'warn' });
      return;
    case 'omen_tear_in_the_world':
      for (const q of who()) placeTerrain(g, q.space);
      return;
    case 'omen_the_earth_quakes': {
      const lost: Record<number, number> = {};
      for (const [sp, st] of Object.entries(g.s.spaces)) for (const c of st.cards.filter((x) => !x.jailed && ADV_FAMILY.includes(CARD[x.id]?.deck))) {
        removeAt(g, sp, c);
        g.discard(c);
        for (const q of who()) if (q.space === sp) lost[q.seat] = (lost[q.seat] ?? 0) + 1;
      }
      g.log('大地震动：所有正面朝上的冒险牌都被弃掉了', { kind: 'warn' });
      for (const [seat, n] of Object.entries(lost)) if (alive(g.p(Number(seat)))) yield* g.loseLife(g.p(Number(seat)), n, '大地震动');
      return;
    }
    case 'omen_civilization_falls':
      for (const sp of CIVILIZATION_FALLS_SPACES) placeTerrain(g, sp);
      return;
    case 'omen_doom':
      for (const q of inHbRegion()) if (q.fate > 0 && !(yield* g.fetchSave(q, '失去 1 点命运', 1))) {
        q.fate--;
        g.log(`${q.name} 失去 1 点命运（厄运）`, { kind: 'loss', seat: q.seat });
      }
      return;
    case 'omen_plague':
      for (const q of inHbRegion()) yield* g.loseLife(q, 1, '瘟疫');
      return;
    case 'omen_war': {
      if (!hb) return;
      const region = regionOf(hb);
      for (const [sp, st] of Object.entries(g.s.spaces)) {
        if (SPACE[sp].region !== region) continue;
        const face = st.cards.filter((x) => !x.jailed && ADV_FAMILY.includes(CARD[x.id]?.deck));
        for (const c of face) {
          removeAt(g, sp, c);
          g.discard(c);
          const r = g.drawAdventure('harbinger');
          if (r) st.cards.push(r);
        }
      }
      g.log('战争：先驱者所在区域的冒险牌被换成了先驱者牌', { kind: 'warn' });
      return;
    }
    case 'omen_famine':
      for (const q of inHbRegion()) yield* loseStrOrCraft(g, q, '饥荒');
      return;
    case 'omen_death':
      for (const q of inHbRegion()) yield* killFollower(g, q, '死亡', true);
      return;
    case 'omen_destruction':
      for (const q of inHbRegion()) yield* discardObject(g, q, '毁灭', true);
      return;
  }
}

// ---------- 先驱者人偶 ----------

function moveHarbinger(g: Game, sp: string) {
  if (hbSpace(g) === sp) return;
  g.s.ext.harbinger = sp;
  g.log(`👁 先驱者来到了${spaceName(sp)}`, { kind: 'warn', space: sp });
}
/** 先驱者表；landed：停在先驱者所在格时（2 号结果要遭遇这一格） */
function* harbingerChart(g: Game, p: Player, minus = 0, landed = false): Gen {
  const rate = [0, -0.6, 0, -0.1, 0.3, 0.5, 0.3];
  const [d0] = yield* g.roll(p, 1, '先驱者表', { rate: (x) => rate[Math.max(1, x[0] - minus)] });
  const d = Math.max(1, d0 - minus);
  if (minus) g.log(`黑色星盘：点数减 ${minus}，变成 ${d}`, { seat: p.seat });
  g.log(`先驱者表 ${d}：${HARBINGER_CHART[d - 1]}`, { kind: 'warn', seat: p.seat });
  switch (d) {
    case 1:
      yield* discardOmen(g, '先驱者表');
      return;
    case 2:
      yield* drawHarbingerTo(g, p, 3, !landed);
      if (landed) yield* encounterSpace(g, p);
      return;
    case 3:
      for (const deck of advDecks(g)) {
        const id = takeHarbingerTop(g);
        if (id) deck.list.push(id);
      }
      return;
    case 4:
      for (const q of g.living()) g.gainFate(q, 1);
      return;
    case 5:
      g.s.extraTurns++;
      g.log(`${p.name} 这回合结束后，还能再来一个回合`, { kind: 'gain', seat: p.seat });
      return;
    default:
      yield* restoreOmen(g, p, false);
  }
}

// ---------- 飞升神祇的神赐 ----------

const giftsKey = (p: Player) => `gifts${p.seat}`;
const gifts = (g: Game, p: Player) => (g.s.ext[giftsKey(p)] ??= []) as CardInst[];
function addGift(g: Game, p: Player) {
  const c = g.drawSpellCard();
  if (!c) return;
  gifts(g, p).push(c);
  g.log(`${p.name} 获得了 1 份神赐`, { kind: 'gain', seat: p.seat });
}
/** 获得力量 / 技巧之后补神赐（按力量 + 技巧标记的增量结算） */
function syncAscendant(g: Game) {
  for (const q of g.living()) {
    if (!isChar(q, 'ascendant_divine')) continue;
    const k = `adSC${q.seat}`;
    const now = q.str + q.craft;
    const before = (g.s.ext[k] as number | undefined) ?? now;
    for (let i = before; i < now; i++) if (gifts(g, q).length <= 4) addGift(g, q);
    g.s.ext[k] = now;
  }
}

// ---------- 末日（结局）：与末日之兽交战 ----------

function* fightBeast(g: Game, p: Player): Gen {
  const st = g.s.spaces.crown;
  const beast = st.cards.find((c) => c.id === END_OF_DAYS_BEAST);
  if (!beast) return;
  const d = CARD[beast.id];
  const ps = (yield* g.ask(p.seat, 'choice', '末日之兽：用力量还是技巧和它战斗？', [
    { v: 'str', label: `比力量（你 ${strength(g.s, p, { battle: true })}，它 ${d.str}）`, rate: strength(g.s, p, { battle: true }) / 20 },
    { v: 'craft', label: `比技巧（你 ${craft(g.s, p, { psychic: true })}，它 ${d.craft}）`, rate: craft(g.s, p, { psychic: true }) / 20 },
  ], { card: beast.id })) === 'craft';
  const foe: Foe = { name: d.name, value: ps ? d.craft! : d.str!, psychic: ps, cards: [beast], rule: {} };
  const r = yield* fightCreature(g, p, foe, { blocked: false, noEvade: true } as never);
  if (r === 'win') {
    removeAt(g, 'crown', beast);
    p.trophies.push(beast);
    throw new GameOver(p.seat, '杀死了末日之兽');
  }
}

// ======================================================================

register({
  ending: {
    end_armageddon_crown: {
      id: 'end_armageddon_crown', pack: 'harbinger', name: '末日王冠', requires: ['harbinger'],
      text: '独自在谕令王冠上的角色每回合开始时掷骰：1 放回 1 张预兆；2–3 所有角色失去 1 条生命；4–6 弃掉顶部预兆。有人在王冠上时，版图上的抽冒险牌都改抽先驱者牌。最后一张预兆被弃掉时，谕令王冠上的角色获胜；成为最后活着的角色也获胜。',
      *crownTurn(g, p) {
        const rate = [0, -0.5, 0.2, 0.2, 0.6, 0.6, 0.6];
        const [d] = yield* g.roll(p, 1, '末日王冠', { rate: (x) => rate[x[0]] });
        g.log(`末日王冠 ${d}：${ARMAGEDDON_CROWN_CHART[d - 1]}`, { kind: 'warn', seat: p.seat });
        if (d === 1) yield* restoreOmen(g, p, false);
        else if (d <= 3) for (const q of g.living()) yield* g.loseLife(q, 1, '末日王冠');
        else yield* discardOmen(g, '末日王冠');
        return true;
      },
    },
    end_of_days: {
      id: 'end_of_days', pack: 'harbinger', name: '末日', revealedOnly: true, requires: ['harbinger'],
      text: '末日之兽（力量 / 技巧 18）盘踞在谕令王冠上，四骑士与四使者散布在城市、村庄、墓地、礼拜堂、术士洞穴、神殿、城堡和威能之门。谕令王冠上的角色必须与末日之兽交战；被它击败时改为弃掉顶部预兆。杀死末日之兽的角色获胜。',
      crownReady: (g, p) => Math.max(strength(g.s, p, { battle: true }), craft(g.s, p, { psychic: true })) >= 14,
      *setup(g) {
        const deck = (g.s.decks.harbinger ??= []);
        const aside: string[] = [];
        for (const id of END_OF_DAYS_SET_ASIDE) {
          const i = deck.indexOf(id);
          if (i >= 0) aside.push(deck.splice(i, 1)[0]);
        }
        if (aside.includes(END_OF_DAYS_BEAST)) g.s.spaces.crown.cards.push(g.inst(END_OF_DAYS_BEAST));
        const rest = shuffle(g.s, aside.filter((x) => x !== END_OF_DAYS_BEAST));
        END_OF_DAYS_SPACES.forEach((sp, i) => {
          if (rest[i] && g.s.spaces[sp]) g.s.spaces[sp].cards.push(g.inst(rest[i]));
          else if (rest[i]) g.discard(g.inst(rest[i]));
        });
      },
      *crownArrive(g, p) {
        yield* fightBeast(g, p);
        throw new EndTurn('末日之兽');
      },
      *crownTurn(g, p) {
        yield* fightBeast(g, p);
        return true;
      },
      crownShared: true,
    },
  },

  event: {
    *revelations(g, p) {
      const deck = (g.s.decks.harbinger ??= []);
      const top = deck.slice(-4).reverse();
      if (!top.length) return;
      g.log(`先驱者牌堆顶：${top.map(cardName).join('、')}`, { to: p.seat });
      const ds = advDecks(g);
      const v = ds.length === 1 ? ds[0].id : yield* g.ask(p.seat, 'choice', '启示：把它们放到哪个冒险牌堆顶？', ds.map((d) => ({ v: d.id, label: d.name, rate: d.id === g.deckFor(p) ? -0.2 : 0 })));
      // “以任意顺序”：逐张决定从上往下的顺序（AI 把对自己有利的放上面）；定好之前牌留在先驱者牌堆里
      const left = [...top];
      const order: string[] = [];
      while (new Set(left).size > 1) {
        const ids = [...new Set(left)];
        const x = yield* g.ask(p.seat, 'choice', `启示：从上往下第 ${order.length + 1} 张放哪一张？`, ids.map((id) => ({ v: id, label: cardName(id), rate: cardAppeal(id) })));
        order.push(left.splice(left.indexOf(x), 1)[0]);
      }
      order.push(...left);
      deck.splice(deck.length - top.length, top.length);
      ds.find((d) => d.id === v)!.list.push(...order.reverse());
      g.log(`${p.name} 把 ${top.length} 张先驱者牌放到了${ds.find((d) => d.id === v)!.name}顶`, { seat: p.seat });
    },
    *gates_of_hell(g, p) {
      yield* drawHarbingerTo(g, p, 3, true);
    },
    *chaos_rift(g, p) {
      for (const q of yield* lowestRollers(g, p, '混沌裂隙')) placeTerrain(g, q.space);
    },
    *first_sign(g, p) {
      for (const q of g.living()) yield* killFollower(g, q, '第一征兆');
      yield* discardOmen(g, '第一征兆');
      void p;
    },
    *second_sign(g) {
      for (const q of g.living()) yield* discardObject(g, q, '第二征兆');
      yield* discardOmen(g, '第二征兆');
    },
    *third_sign(g) {
      for (const q of g.living()) yield* g.loseLife(q, 1, '第三征兆');
      yield* discardOmen(g, '第三征兆');
    },
    *fourth_sign(g) {
      for (const q of g.living()) {
        if (yield* g.fetchSave(q, `失去全部 ${q.spells.length} 个法术`, q.spells.length)) continue;
        for (const c of q.spells) g.discard(c);
        q.spells = [];
      }
      g.log('所有角色失去了全部法术', { kind: 'warn' });
      yield* discardOmen(g, '第四征兆');
    },
    *fifth_sign(g) {
      for (const q of g.living()) {
        if (yield* g.fetchSave(q, '失去全部命运', q.fate)) continue;
        q.fate = 0;
        q.dark = 0;
      }
      g.log('所有角色失去了全部命运', { kind: 'warn' });
      yield* discardOmen(g, '第五征兆');
    },
    *sixth_sign(g) {
      for (const q of g.living()) yield* loseStrOrCraft(g, q, '第六征兆');
      yield* discardOmen(g, '第六征兆');
    },
    *seventh_sign(g) {
      for (const q of g.living()) placeTerrain(g, q.space);
      yield* discardOmen(g, '第七征兆');
    },
    *rain_of_toads(g, p) {
      const low = yield* lowestRollers(g, p, '蟾蜍雨');
      for (const q of low) g.toadify(q);
      placeTerrain(g, yield* lowestSpace(g, p, low, HARBINGER_EVENT_TERRAIN.rain_of_toads), HARBINGER_EVENT_TERRAIN.rain_of_toads);
    },
    *plague_of_locusts(g, p) {
      const low = yield* lowestRollers(g, p, '蝗灾');
      for (const q of low) yield* discardObject(g, q, '蝗灾', false, true);
      placeTerrain(g, yield* lowestSpace(g, p, low, HARBINGER_EVENT_TERRAIN.plague_of_locusts), HARBINGER_EVENT_TERRAIN.plague_of_locusts);
    },
    *falling_stars(g, p) {
      const low = yield* lowestRollers(g, p, '星落');
      placeTerrain(g, yield* lowestSpace(g, p, low, HARBINGER_EVENT_TERRAIN.falling_stars), HARBINGER_EVENT_TERRAIN.falling_stars);
      for (const q of low) yield* g.loseLife(q, 1, '星落');
    },
    *rising_waters(g, p, _c, rest) {
      const low = yield* lowestRollers(g, p, '洪水滔天');
      placeTerrain(g, yield* lowestSpace(g, p, low, HARBINGER_EVENT_TERRAIN.rising_waters), HARBINGER_EVENT_TERRAIN.rising_waters);
      for (const q of low.filter((x) => x !== p)) yield* missTurn(g, q, rest);
      if (low.includes(p)) yield* missTurn(g, p, rest);
    },
    *hell_on_earth(g, p) {
      const low = yield* lowestRollers(g, p, '人间地狱');
      for (const q of low) g.setAlign(q, 'evil');
      placeTerrain(g, yield* lowestSpace(g, p, low, HARBINGER_EVENT_TERRAIN.hell_on_earth), HARBINGER_EVENT_TERRAIN.hell_on_earth);
    },
    *rise_of_the_dead(g, p) {
      placeTerrain(g, RISE_OF_THE_DEAD_SPACE, HARBINGER_EVENT_TERRAIN.rise_of_the_dead);
      for (const q of fromSeat(g, p)) {
        if (!q.trophies.length) continue;
        const v = q.trophies.length === 1 ? String(q.trophies[0].uid) : yield* g.ask(q.seat, 'drop', '亡者崛起：把 1 张战利品放到亡者之城', q.trophies.map((t) => ({ v: String(t.uid), label: `${cardName(t.id)}（${enemyValue(t)}）`, rate: -enemyValue(t) / 6 })));
        const t = q.trophies.find((x) => String(x.uid) === v)!;
        q.trophies = q.trophies.filter((x) => x !== t);
        g.s.spaces[RISE_OF_THE_DEAD_SPACE].cards.push(t);
      }
      g.log('死者从亡者之城爬了出来', { kind: 'warn', space: RISE_OF_THE_DEAD_SPACE });
    },
    *stars_align(g, p) {
      yield* harbingerChart(g, p);
    },
  },

  enemy: {
    the_beast: {
      // 末日：被末日之兽击败时，改为弃掉顶部预兆
      *replaceLoss(g) {
        if (g.s.ending !== 'end_of_days') return false;
        yield* discardOmen(g, '败给末日之兽');
        return true;
      },
    },
    horseman_of_war: {
      *afterFight(g, p) {
        for (const q of g.living().filter((x) => !hasTalisman(x) && x.trophies.length)) {
          const v = q.trophies.length === 1 ? String(q.trophies[0].uid) : yield* g.ask(q.seat, 'drop', '战争骑士：把 1 张战利品放到他所在的格子', q.trophies.map((t) => ({ v: String(t.uid), label: cardName(t.id), rate: -enemyValue(t) / 6 })));
          const t = q.trophies.find((x) => String(x.uid) === v)!;
          q.trophies = q.trophies.filter((x) => x !== t);
          g.s.spaces[p.space].cards.push(t);
        }
      },
    },
    horseman_of_disease: { *afterFight(g) { for (const q of g.living().filter((x) => !hasTalisman(x))) yield* loseStrOrCraft(g, q, '疫病骑士'); } },
    horseman_of_famine: { *afterFight(g) { for (const q of g.living().filter((x) => !hasTalisman(x))) yield* killFollower(g, q, '饥荒骑士'); } },
    horseman_of_death: { *afterFight(g) { for (const q of g.living().filter((x) => !hasTalisman(x))) yield* g.loseLife(q, 1, '死亡骑士'); } },
    skeleton_king: { value: (g, p) => 3 + p.trophies.reduce((a, t) => a + enemyValue(t), 0) },
    possessed_cultist: { value: (g) => 3 + omenDiscard(g).length },
    herald_of_war: { *afterRoll(g, p, dice) { return dice.some((d) => d >= 4) ? 2 : 0; } },
    herald_of_death: { *afterRoll(g, p, dice) { if (dice.some((d) => d <= 3)) yield* g.loseLife(p, 1, '死亡使者'); } },
    herald_of_disease: { *afterRoll(g, p, dice) { if (dice.some((d) => d <= 3)) yield* loseStrOrCraft(g, p, '疫病使者'); } },
    herald_of_famine: { *afterRoll(g, p, dice) { if (dice.some((d) => d >= 4)) yield* killFollower(g, p, '饥荒使者'); } },
    bone_giant: {
      winCheck(g) {
        const d = g.d6();
        g.log(`骸骨巨人掷骰：${d}`, { kind: 'roll', dice: [d] });
        return d < 4;
      },
    },
    scavenging_beasts: {
      *onKill(g, p, c) {
        const others = p.trophies.filter((x) => x !== c);
        p.trophies.push(c);
        if (others.length) {
          const v = others.length === 1 ? String(others[0].uid) : yield* g.ask(p.seat, 'drop', '食腐兽群：再弃掉 1 张别的战利品', others.map((t) => ({ v: String(t.uid), label: cardName(t.id), rate: -enemyValue(t) / 6 })));
          const t = others.find((x) => String(x.uid) === v)!;
          p.trophies = p.trophies.filter((x) => x !== t);
          g.discard(t);
        }
      },
    },
    nephilim: {
      *onKill(g, p, c) {
        p.trophies.push(c);
        const q = yield* pickOther(g, p, '拿非利人：让哪位角色获得 1 点力量和 1 点技巧？', () => true, (x) => -(strength(g.s, x) + craft(g.s, x)) / 20);
        if (q) {
          g.gainStr(q, 1);
          yield* g.gainCraft(q, 1);
        }
      },
    },
    demon_of_pride: {
      *onKill(g, p, c) {
        p.trophies.push(c);
        if (p.toad === 0 && p.craft > 0) {
          g.log(`${p.name} 的 ${p.craft} 点技巧变成了力量`, { kind: 'warn', seat: p.seat });
          p.str += p.craft;
          p.craft = 0;
          yield* g.fixSpells(p);
        }
      },
    },
    crypt_horror: {
      *onKill(g, p, c) {
        p.trophies.push(c);
        if (yield* g.fetchSave(p, '失去全部命运和法术', p.fate + p.spells.length)) return;
        p.fate = 0;
        p.dark = 0;
        for (const s of p.spells) g.discard(s);
        p.spells = [];
        g.log(`${p.name} 失去了全部命运和法术（墓穴恐魔）`, { kind: 'loss', seat: p.seat });
      },
    },
    essence_eater: {
      *onKill(g, p, c) {
        p.trophies.push(c);
        for (const q of g.others(p)) g.heal(q);
      },
    },
    insane_elemental: { *before(g, p) { placeTerrain(g, p.space); } },
    demon_of_gluttony: {
      *onKill(g, p, c) {
        p.trophies.push(c);
        // 杀死全部随从，每杀死 1 名获得 1 条生命（被牧师 / 女武神救下的不算）
        let n = 0;
        if (yield* g.fetchSave(p, '全部随从被吃掉', lossWorth(p.followers))) return;
        for (const f of [...p.followers]) if (!(yield* g.killFollower(p, f, '暴食恶魔'))) n++;
        if (n) {
          g.log(`${p.name} 的随从全被吃掉了`, { kind: 'loss', seat: p.seat });
          g.gainLife(p, n);
          yield* g.fixObjects(p);
          yield* g.fixSpells(p);
        }
      },
    },
    infernal_corruptor: {
      *onKill(g, p, c) {
        p.trophies.push(c);
        if (!p.followers.length) return;
        const q = yield* pickOther(g, p, '地狱腐化者：随机 1 名随从会投奔别人，交给谁？', () => true, () => 0);
        if (!q) return;
        const f = p.followers[g.rand(p.followers.length)];
        p.followers = p.followers.filter((x) => x !== f);
        g.log(`${p.name} 的【${cardName(f.id)}】投奔了 ${q.name}`, { seat: p.seat });
        g.s.spaces[q.space].cards.push(f);
        removeAt(g, q.space, f);
        yield* g.give(q, f);
        yield* g.fixObjects(p);
        yield* g.fixSpells(p);
      },
    },
    doomsday_prophet: {
      *onKill(g, p, c) {
        p.trophies.push(c);
        const d = g.d6();
        g.log(`末日先知临终的预言：${d}`, { kind: 'roll', dice: [d], seat: p.seat });
        if (d <= 2) yield* discardOmen(g, '末日先知');
      },
    },
    putrid_zombie: {
      *onKill(g, p, c) {
        p.trophies.push(c);
        if (p.followers.length && !(yield* g.fetchSave(p, '全部随从被赶走', lossWorth(p.followers)))) {
          g.log(`腐烂僵尸的恶臭赶走了 ${p.name} 的随从`, { kind: 'loss', seat: p.seat });
          for (const f of [...p.followers]) yield* g.loseFollower(p, f, '腐烂僵尸');
          yield* g.fixObjects(p);
          yield* g.fixSpells(p);
        }
      },
    },
  },

  stranger: {
    *crossroads_devil(g, p, c) {
      if (!omens(g).length || !(yield* g.yesNo(p.seat, '十字路口恶魔：要不要弃掉最上面那张预兆，换 2 个愿望？', '成交', '拒绝', [omenDiscardRate(g, p, 0.4), 0]))) return;
      discardHere(g, p, c);
      yield* discardOmen(g, '十字路口恶魔');
      let moved = false;
      // “从以下愿望中实现两个”：两个愿望不能相同
      const used = new Set<string>();
      for (let i = 0; i < 2; i++) {
        const all: Option[] = [
          { v: 'str', label: '获得 1 点力量', rate: 0.7 },
          { v: 'craft', label: '获得 1 点技巧', rate: 0.65 },
          { v: 'life', label: '获得 1 条生命', rate: p.lives <= 2 ? 0.8 : 0.5 },
          { v: 'fate', label: '获得 1 点命运', rate: 0.3 },
          { v: 'gold', label: '获得 1 金币', rate: 0.3 },
        ];
        if (p.spells.length < spellLimit(g.s, p)) all.push({ v: 'spell', label: '获得 1 个法术', rate: 0.5 });
        if (regionSpaces(p.space).length) all.push({ v: 'tp', label: '传送到本区域另一格', rate: 0 });
        const opts = all.filter((o) => !used.has(o.v));
        const v = yield* g.ask(p.seat, 'choice', `十字路口恶魔：第 ${i + 1} 个愿望`, opts);
        used.add(v);
        if (v === 'str') g.gainStr(p, 1);
        else if (v === 'craft') yield* g.gainCraft(p, 1);
        else if (v === 'life') g.gainLife(p, 1);
        else if (v === 'fate') g.gainFate(p, 1);
        else if (v === 'gold') g.gainGold(p, 1);
        else if (v === 'spell') yield* g.gainSpell(p, 1);
        else moved = true;
      }
      if (moved) {
        const to = yield* pickSpace(g, p, regionSpaces(p.space).filter((x) => x !== p.space), '传送到哪一格？');
        g.moveTo(p, to, '被恶魔传送');
        throw new Moved(true);
      }
    },
    *heretic_angel(g, p, c) {
      const rate = [0, -0.6, -0.4, p.align === 'evil' ? 0 : -0.2, p.align === 'good' ? 0 : -0.1, 0.6, 0.4];
      const [d] = yield* g.roll(p, 1, '异端天使', { rate: (x) => rate[x[0]] });
      if (d === 1) yield* discardOmen(g, '异端天使');
      else if (d === 2) {
        if (yield* g.fetchSave(p, '失去 1 条生命或 1 点命运', p.fate > 0 ? 1 : 2)) return;
        if (p.fate > 0 && (p.lives <= 2 || (yield* g.yesNo(p.seat, '异端天使：失去 1 条生命还是 1 点命运？', '失去命运', '失去生命', [0.2, 0])))) {
          p.fate--;
          g.log(`${p.name} 失去 1 点命运`, { kind: 'loss', seat: p.seat });
        } else yield* g.loseLife(p, 1, '异端天使', { fetchAsked: true });
      } else if (d === 3) g.setAlign(p, 'evil');
      else if (d === 4) g.setAlign(p, 'good');
      else if (d === 5) {
        g.gainLife(p, 1);
        g.gainFate(p, 1);
      } else if (yield* restoreOmen(g, p, true)) discardHere(g, p, c);
    },
    *angelic_messenger(g, p, c) {
      const v = omenDiscard(g).length
        ? yield* g.ask(p.seat, 'choice', '天使信使：选一项', [
          { v: 'heal', label: '恢复 2 条生命', rate: (lifeValue(p) - p.lives) / 4 },
          { v: 'omen', label: '把 1 张预兆放回预兆牌堆顶（天使随后离去）', rate: omenRestoreRate(g, p) },
        ])
        : 'heal';
      if (v === 'heal') g.heal(p, 2);
      else if (yield* restoreOmen(g, p, false)) discardHere(g, p, c);
    },
  },

  place: {
    *stones_of_time(g, p, c) {
      if (!omenDiscard(g).length || !(yield* g.yesNo(p.seat, '时光之石：要不要弃掉它，把最近弃掉的那张预兆放回预兆牌堆顶？', '放回', '不放', [omenRestoreRate(g, p), 0]))) return;
      discardHere(g, p, c);
      yield* restoreOmen(g, p, true);
      const dis = (g.s.decks.harbinger_discard ??= []);
      if (dis.length) {
        (g.s.decks.harbinger ??= []).push(...dis.splice(0));
        shuffle(g.s, g.s.decks.harbinger);
        g.log('先驱者弃牌堆洗回了先驱者牌堆');
      }
    },
    *altar_of_greed(g, p, c) {
      if (p.lives <= 1) return;
      const q = yield* pickOther(g, p, '贪婪祭坛：从谁那里拿？', (x) => x.gold > 0 || x.objects.length > 0, (x) => x.gold / 5 + x.objects.length / 5);
      if (!q || !(yield* g.yesNo(p.seat, `贪婪祭坛：要不要失去 1 条生命，拿走 ${q.name} 的 1 件物品或全部金币？（会弃掉最上面那张预兆）`, '献祭', '算了', [omenDiscardRate(g, p, 0.1), 0]))) return;
      yield* g.loseLife(p, 1, '贪婪祭坛');
      if (!alive(p)) return;
      // 受诅咒的物品照样可以被拿走（K4）
      const list = [...q.objects];
      const opts = [...(q.gold > 0 ? [{ v: 'gold', label: `全部 ${q.gold} 金币`, rate: q.gold / 5 }] : []), ...list.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: itemValue(g, p, o) }))];
      // 献祭的连锁效果（冥府之钥等）可能让对方已经阵亡、东西掉在了地上：献祭照样完成，只是拿不到东西
      const v = opts.length ? yield* g.ask(p.seat, 'take', '拿走什么？', opts) : null;
      if (v === null) g.log(`${q.name} 身上已经没有可拿的东西了`, { seat: p.seat });
      else if (v === 'gold') {
        g.gainGold(p, q.gold);
        g.loseGold(q, q.gold);
      } else {
        yield* g.takeFrom(p, q, list.find((x) => String(x.uid) === v)!);
      }
      discardHere(g, p, c);
      yield* discardOmen(g, '贪婪祭坛');
    },
    *altar_of_desire(g, p, c) {
      if (p.lives <= 1) return;
      const q = yield* pickOther(g, p, '欲望祭坛：从谁那里夺走随从？', (x) => x.followers.some((f) => f.id !== 'cursed_by_a_hag'), (x) => x.followers.length / 3);
      if (!q || !(yield* g.yesNo(p.seat, `欲望祭坛：要不要失去 1 条生命，夺走 ${q.name} 的 1 名随从？（会弃掉最上面那张预兆）`, '献祭', '算了', [omenDiscardRate(g, p, 0.1), 0]))) return;
      yield* g.loseLife(p, 1, '欲望祭坛');
      if (!alive(p)) return;
      // 受诅咒的随从照样可以被夺走（K4）；老妖婆不会跟别人走
      const list = q.followers.filter((f) => f.id !== 'cursed_by_a_hag');
      // 献祭的连锁效果（冥府之钥等）可能让对方已经阵亡、随从散落：献祭照样完成，只是夺不到随从
      if (!list.length) g.log(`${q.name} 身边已经没有可夺的随从了`, { seat: p.seat });
      else {
        const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(p.seat, 'take', '夺走哪名随从？', list.map((f) => ({ v: String(f.uid), label: cardName(f.id), rate: itemValue(g, p, f) })));
        yield* g.takeFrom(p, q, list.find((x) => String(x.uid) === v)!, '夺走');
      }
      discardHere(g, p, c);
      yield* discardOmen(g, '欲望祭坛');
    },
    *altar_of_wrath(g, p, c) {
      if (p.lives <= 1) return;
      const q = yield* pickOther(g, p, '愤怒祭坛：让谁失去 2 条生命？', () => true, (x) => (x.lives <= 2 ? 1 : 0.2));
      if (!q || !(yield* g.yesNo(p.seat, `愤怒祭坛：要不要失去 1 条生命，让 ${q.name} 失去 2 条生命？（会弃掉最上面那张预兆）`, '献祭', '算了', [omenDiscardRate(g, p, q.lives <= 2 ? 0.5 : -0.4), 0]))) return;
      yield* g.loseLife(p, 1, '愤怒祭坛');
      if (!alive(p)) return;
      discardHere(g, p, c);
      yield* g.loseLife(q, 2, '愤怒祭坛');
      yield* discardOmen(g, '愤怒祭坛');
    },
    *altar_of_envy(g, p, c) {
      if (p.lives <= 1) return;
      const q = yield* pickOther(g, p, '嫉妒祭坛：让谁失去 1 点力量或技巧？', (x) => x.str + x.craft > 0, (x) => (strength(g.s, x) + craft(g.s, x)) / 20);
      if (!q || !(yield* g.yesNo(p.seat, `嫉妒祭坛：要不要失去 1 条生命，夺走 ${q.name} 的 1 点力量或技巧？（会弃掉最上面那张预兆）`, '献祭', '算了', [omenDiscardRate(g, p, 0.3), 0]))) return;
      yield* g.loseLife(p, 1, '嫉妒祭坛');
      if (!alive(p)) return;
      yield* loseStrOrCraft(g, q, '嫉妒祭坛');
      yield* gainStrOrCraft(g, p, '嫉妒祭坛');
      discardHere(g, p, c);
      yield* discardOmen(g, '嫉妒祭坛');
    },
  },

  onGain: {
    *key_to_hades(g, p, c) {
      c.n = 2 * g.living().length;
      g.log(`冥府之钥：${p.name} 的生命值 +${c.n}`, { seat: p.seat });
    },
  },

  // 与版图格不同名的地形牌
  space: {
    *terrain_barrens(g, p) {
      yield* g.loseLife(p, 1, '不毛之地');
    },
    *terrain_crater(g, p) {
      const rate = [0, -0.6, -0.4, -0.4, 0.3, 0.3, 0.8];
      const [d] = yield* g.roll(p, 1, '陨坑', { rate: (x) => rate[x[0]] });
      if (d === 1) {
        p.miss++;
        g.log(`${p.name} 一无所获，失去下一回合`, { seat: p.seat });
      } else if (d <= 3) yield* g.loseLife(p, 1, '陨坑');
      else if (d <= 5) g.gainGold(p, 1);
      else yield* gainStrOrCraft(g, p, '陨坑');
    },
    *terrain_floodland(g, p) {
      g.s.ext.forceDraw = 1;
      yield* drawCards(g, p, 1);
      delete g.s.ext.forceDraw;
      yield* resolveCards(g, p, { blocked: false });
      if (!alive(p)) return;
      const list = [...p.objects, ...p.followers].filter((x) => !isCursed(x.id) && x.id !== 'cursed_by_a_hag' && x.id !== 'poltergeist');
      if (!list.length) return;
      const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(p.seat, 'drop', '泽国：抛弃 1 件物品或 1 名随从', list.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemValue(g, p, o) })));
      g.ditch(p, list.find((x) => String(x.uid) === v)!);
      yield* g.fixObjects(p);
      yield* g.fixSpells(p);
    },
    *terrain_hellpits(g, p) {
      yield* drawHarbingerTo(g, p, 2, true);
      yield* resolveCards(g, p, { blocked: false });
    },
    *terrain_necropolis(g, p) {
      const st = g.s.spaces[p.space];
      const k = 3 - st.cards.length;
      if (k > 0) {
        shuffle(g.s, g.s.advDiscard);
        for (let i = 0; i < k && g.s.advDiscard.length; i++) {
          const c = g.inst(g.s.advDiscard.pop()!);
          st.cards.push(c);
          g.log(`${p.name} 从弃牌堆抽到【${cardName(c.id)}】`, { kind: 'card', seat: p.seat, card: c.id, space: p.space });
        }
      }
      yield* resolveCards(g, p, { blocked: false });
    },
    *terrain_rift(g, p) {
      const list = regionSpaces(p.space).filter((x) => x !== p.space && terrainOk(g, x));
      if (!list.length) return;
      placeTerrain(g, yield* pickSpace(g, p, list, '裂隙：在哪一格放 1 张随机地形牌？'));
    },
  },

  spell: {
    augury: {
      // “在你的回合中随时”：回合开始或移动之后（遭遇之前）
      when: ['start', 'afterMove'],
      rate: -0.3,
      *cast(g, p) {
        // “任意一个牌堆”：冒险类牌堆、先驱者牌堆、法术牌堆，以及龙牌堆（启用龙扩展时）
        const ds: { id: string; name: string; list: string[] }[] = [...advDecks(g)];
        if (g.s.decks.harbinger) ds.push({ id: 'harbinger', name: '先驱者牌堆', list: g.s.decks.harbinger });
        ds.push({ id: 'spell', name: '法术牌堆', list: g.s.spellDeck });
        for (const [k, name] of [['varthrax', '瓦斯拉克斯牌堆'], ['cadorus', '卡多鲁斯牌堆'], ['grilipus', '格里利普斯牌堆']] as const) if (g.s.decks[k]) ds.push({ id: k, name, list: g.s.decks[k] });
        const live = ds.filter((d) => d.list.length > 1);
        if (!live.length) return;
        const v = live.length === 1 ? live[0].id : yield* g.ask(p.seat, 'choice', '预卜术：查看哪个牌堆？', live.map((d) => ({ v: d.id, label: d.name, rate: d.id === g.deckFor(p) ? 0.2 : 0 })));
        const d = live.find((x) => x.id === v)!;
        yield* arrangeTop(g, p, d.list, 4, `预卜术（${d.name}）`, (id) => (d.id === 'spell' ? 0 : cardAppeal(id)));
      },
    },
    dark_binding: {
      when: ['other'],
      rate: -0.2,
      // 目标要掷移动骰才有用：内域、谕令王冠不掷骰
      usable: (g, p, t) => !!t && 'seat' in t && !['inner', 'crown'].includes(regionOf((t as Player).space)) && !(t as Player).enslaved,
      *castOn(g, p, t) {
        g.s.ext[`bind${t.seat}`] = p.seat;
        g.log(`${p.name} 用黑暗束缚操纵了 ${t.name} 的移动`, { kind: 'warn', seat: p.seat });
      },
    },
    sacred_offering: {
      when: ['start'],
      rate: 0,
      usable: (g, p) => offerings(p).length > 0 && (p.lives < lifeValue(p) - 1 || p.fate < fateValue(p) - 1),
      *cast(g, p) {
        // 受诅咒的魔法物品 / 随从同样可以弃掉（K4），借机甩掉它们
        const list = offerings(p);
        if (!list.length) return;
        const v = yield* g.ask(p.seat, 'drop', '神圣献祭：献出哪一件？', list.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemValue(g, p, o) + (isCursed(o.id) ? 0.5 : 0) })));
        yield* g.discardOwn(p, list.find((x) => String(x.uid) === v)!, '神圣献祭');
        if (yield* g.yesNo(p.seat, '神圣献祭：恢复全部生命还是全部命运？', '生命', '命运', [(lifeValue(p) - p.lives) / 4, (fateValue(p) - p.fate) / 5])) g.heal(p);
        else g.replenishFate(p);
        yield* g.fixObjects(p);
        yield* g.fixSpells(p);
      },
    },
    // 对自己施放走移动后的法术菜单；对别人施放见 afterMove 钩子
    terra_shift: {
      when: ['afterMove'],
      rate: -0.4,
      usable: (g, p) => shiftSources(g, p).length > 0,
      *cast(g, p) {
        yield* terraShift(g, p, p);
      },
    },
  },

  hooks: [
    {
      *setup(g) {
        if (!on(g)) return;
        const s = g.s;
        shuffle(s, (s.decks.harbinger ??= []));
        s.ext.terrain ??= {};
        const sets = Object.keys(HARBINGER_OMEN_SETS) as OmenSet[];
        const set = sets[g.rand(sets.length)];
        s.ext.omenSet = set;
        s.ext.omens = [...HARBINGER_OMEN_SETS[set]];
        s.ext.omenDiscard = [];
        s.ext.harbinger = null;
        g.log(`预兆：【${HARBINGER_OMEN_SET_NAMES[set]}】——共 ${HARBINGER_OMEN_SETS[set].length} 张。预兆全部被弃掉时，末日降临`, { kind: 'warn' });
      },
      *charStart(g, p) {
        if (isChar(p, 'ascendant_divine')) {
          for (const c of gifts(g, p)) g.discard(c);
          g.s.ext[giftsKey(p)] = [];
          for (let i = 0; i < ASCENDANT_DIVINE_GIFTS; i++) addGift(g, p);
          g.s.ext[`adSC${p.seat}`] = p.str + p.craft;
        }
      },
      *onDeath(g, p) {
        const list = g.s.ext[giftsKey(p)] as CardInst[] | undefined;
        if (list?.length) {
          for (const c of list) g.discard(c);
          g.s.ext[giftsKey(p)] = [];
        }
      },
      drawDeck(g, p) {
        if (!on(g)) return null;
        if (omenOf(g, p) === 'omen_armageddon') return 'harbinger';
        if (g.s.ending === 'end_armageddon_crown' && g.living().some((q) => q.space === 'crown')) return 'harbinger';
        const hb = hbSpace(g);
        return hb && regionOf(hb) === regionOf(p.space) ? 'harbinger' : null;
      },
      drawBase(g, p) {
        if (g.s.ext.forceDraw !== undefined) return g.s.ext.forceDraw as number;
        // 地形牌泥沼：即使此格已有牌也要抽
        return on(g) && terrainMap(g)[p.space] && spaceAt(g.s, p.space).kind === 'bog' ? 1 : null;
      },
      *afterDraw(g, p, drawn) {
        if (!on(g)) return;
        const st = g.s.spaces[p.space];
        // 死者复起：每次抽冒险牌，额外从弃牌堆随机抽 1 张
        if (drawn.length && omenOf(g, p) === 'omen_the_dead_rise' && g.s.advDiscard.length) {
          const id = g.s.advDiscard.splice(g.rand(g.s.advDiscard.length), 1)[0];
          const c = g.inst(id);
          st.cards.push(c);
          g.log(`死者复起：${p.name} 从弃牌堆多抽到【${cardName(id)}】`, { kind: 'card', seat: p.seat, card: id, space: p.space });
        }
        const ev = drawn.some((c) => CARD[c.id]?.type === 'event' && CARD[c.id]?.enc === 1);
        if (!ev) return;
        // 黑色星盘：自己回合中第一次抽到事件，在先驱者表上掷骰（-1）；不限区域
        const astro = hasObj(p, 'black_astrolabe') && p.seat === g.s.active && g.s.ext[`astrolabe${p.seat}`] !== g.s.turn;
        if (['inner', 'crown'].includes(regionOf(p.space))) {
          if (astro) {
            g.s.ext[`astrolabe${p.seat}`] = g.s.turn;
            yield* harbingerChart(g, p, 1);
          }
          return;
        }
        // 抽到事件：先驱者来到这名角色所在的格子（古历：可以改放到任意一处有角色的格子）
        let to = p.space;
        if (hasObj(p, 'ancient_calendar')) {
          const spots = [...new Set(g.living().map((q) => q.space).filter(outerOrMiddle))];
          if (spots.length > 1) to = yield* g.ask(p.seat, 'target', '古历：把先驱者移到哪一格？', spots.map((x) => ({ v: x, label: spaceName(x), rate: g.living().some((q) => q.space === x && q !== p) ? 0.4 : x === p.space ? -0.5 : 0 })), { spaces: spots });
        }
        moveHarbinger(g, to);
        // 黑色星盘：自己回合中第一次抽到事件，在先驱者表上掷骰（-1）
        if (astro) {
          g.s.ext[`astrolabe${p.seat}`] = g.s.turn;
          yield* harbingerChart(g, p, 1);
        }
      },
      *landOverride(g, p) {
        if (!on(g)) return false;
        // 末日之兽在版图上：进入谕令王冠要支付 2 条生命
        if (p.space === 'crown' && !g.s.ext[`beastPaid${p.seat}`] && Object.values(g.s.spaces).some((st) => st.cards.some((c) => c.id === 'the_beast'))) {
          g.s.ext[`beastPaid${p.seat}`] = true;
          g.log('末日之兽盘踞在王冠上：进去要失去 2 条生命', { kind: 'warn', seat: p.seat });
          yield* g.loseLife(p, BEAST_CROWN_COST, '末日之兽');
          if (!alive(p)) return true;
        }
        // 停在先驱者所在格：遭遇先驱者
        if (hbSpace(g) === p.space && p.seat === g.s.active) {
          const spots = Object.keys(g.s.spaces).filter((x) => x !== p.space && outerOrMiddle(x));
          const to = yield* g.ask(p.seat, 'target', '你遭遇了先驱者：把他移到内域以外的哪一格？', spots.map((x) => ({ v: x, label: spaceName(x), rate: g.others(p).some((q) => q.space === x) ? 0.3 : 0 })), { spaces: spots });
          moveHarbinger(g, to);
          yield* harbingerChart(g, p, 0, true);
          return true;
        }
        // 破碎的世界：停在有地形牌的格子，在最近的没有地形牌的格子放 1 张
        if (omenOf(g, p) === 'omen_broken_worlds' && terrainMap(g)[p.space]) {
          const near = nearestNoTerrain(g, p.space);
          if (near.length) placeTerrain(g, near.length === 1 ? near[0] : yield* pickSpace(g, p, near, '破碎的世界：在哪一格放地形牌？'));
        }
        // 没有魔法的世界：内域中除危难平原和谕令王冠以外都是空白格
        if (omenOf(g, p) === 'omen_world_without_magic' && regionOf(p.space) === 'inner' && p.space !== PLAIN) {
          g.log(`${spaceName(p.space)}失去了魔力，什么也没有发生`, { seat: p.seat });
          // 空白格没有要完成的事（死神、深坑之类不再拦路），下回合可以继续走
          p.inner = { ...(p.inner ?? {}), done: true };
          return true;
        }
        return false;
      },
      asEnemy(g, c) {
        return on(g) && omenOf(g) === 'omen_spreading_death' ? 3 : null;
      },
      *moveRoll(g, p, steps, first) {
        if (!on(g) || !first || steps !== 1) return steps;
        // 懒惰恶魔（战利品）：移动骰掷出 1，回合立即结束
        if (p.trophies.some((t) => t.id === 'demon_of_sloth')) {
          g.log(`懒惰恶魔：${p.name} 懒得动弹，回合结束`, { seat: p.seat });
          throw new EndTurn('懒惰恶魔');
        }
        // 噬界之匣 / 裂痕显现：在原格放 1 张随机地形牌，留在原格遭遇它
        if ((hasObj(p, 'worldeater_box') || omenOf(g, p) === 'omen_cracks_appear') && terrainOk(g, p.space)) {
          placeTerrain(g, p.space);
          g.log(`${p.name} 脚下的大地变了模样，只能留在原地`, { kind: 'warn', seat: p.seat });
          return 'land';
        }
        return steps;
      },
      *moveChoice(g, p, steps, reach) {
        // 黑暗束缚：掷出移动骰后，由施法者决定方向，并可以让他在途中任意一格停下
        const k = `bind${p.seat}`;
        if (g.s.ext[k] === undefined) return null;
        const caster = g.p(g.s.ext[k] as number);
        delete g.s.ext[k];
        if (!alive(caster)) return null;
        const all = new Map<string, Dest & { dir: number }>();
        for (const dir of [1, -1] as const) for (let n = 1; n <= steps; n++) for (const d of reach(n, dir)) if (!all.has(d.v)) all.set(d.v, { ...d, dir });
        const list = [...all.values()];
        if (!list.length) return null;
        const onPath = !!SPACE[p.space] && !['outer', 'middle'].includes(SPACE[p.space].region);
        const v = list.length === 1 ? list[0].v : yield* g.ask(caster.seat, 'choice', `黑暗束缚：${p.name} 掷出 ${steps}，让他往哪个方向走、停在哪一格？`, list.map((d) => ({
          v: d.v,
          label: d.portal ? '尝试打开威能之门' : spaceName(d.space),
          hint: d.via === 'out' ? '经哨兵桥过河（要先战胜哨兵）' : onPath ? (d.dir > 0 ? '顺箭头' : '往回走') : d.dir > 0 ? '顺时针' : '逆时针',
          rate: bindRate(g, p, d),
        })), { spaces: list.map((d) => d.space) });
        g.log(`${caster.name} 用黑暗束缚决定了 ${p.name} 的落点`, { kind: 'warn', seat: caster.seat });
        return all.get(v)!;
      },
      *afterMove(g, p) {
        // 地貌转移：其他角色可以对刚完成移动的角色施放
        if (!on(g) || spellImmune(g.s, p) || !shiftSources(g, p).length) return;
        const holders = g.others(p).filter((q) => canCastNow(g, q) && g.castable(q, 'terra_shift'));
        if (!holders.length) return;
        const best = Math.max(...shiftSources(g, p).map((sp) => shiftThreat(g, p, sp)));
        const ans = yield* g.askAll(holders.map((q) => ({
          seat: q.seat, tag: 'spell' as const, prompt: `${p.name} 移动到了${spaceName(p.space)}，对他施放【地貌转移】？`,
          options: [{ v: 'no', label: '不施放', rate: 0 }, { v: 'yes', label: '施放【地貌转移】', rate: best > 0 ? 0.1 + best / 8 : -1 }],
          resp: { def: 'no', src: 'terra_shift' },
        })));
        const i = ans.indexOf('yes');
        if (i < 0) return;
        const q = holders[i];
        if (!(yield* castSpell(g, q, g.castable(q, 'terra_shift')!, false, p))) return;
        yield* terraShift(g, q, takeReflected(g) ? q : p);
      },
      *spaceOverride(g, p) {
        // 旧世界的碎片：主版图内域以外、没有地形牌的格子，文字换成“失去 1 条生命，然后抽 1 张牌（此格已有牌就不抽）”
        if (omenOf(g, p) !== 'omen_shards_of_the_old_world' || !outerOrMiddle(p.space) || terrainMap(g)[p.space]) return false;
        g.log(`${spaceName(p.space)}已经面目全非（旧世界的碎片）`, { seat: p.seat });
        yield* g.loseLife(p, 1, '旧世界的碎片');
        if (!alive(p)) return true;
        yield* drawCards(g, p, 1);
        yield* resolveCards(g, p, { blocked: false });
        return true;
      },
      fightBonus(g, p, psychic, vs) {
        if (!on(g)) return 0;
        const foe = vs && !('seat' in vs) ? (vs as Foe) : null;
        if (!foe?.cards?.length) return 0;
        const om = omenOf(g, p);
        let n = 0;
        for (const c of foe.cards) {
          // 蔓延的死亡：陌生人和随从视为“敌人－亡灵”
          const ud = isUndeadOrSpirit(c.id) || (om === 'omen_spreading_death' && ['stranger', 'follower', 'denizen'].includes(CARD[c.id]?.type));
          if (om === 'omen_undead_hordes') n -= 2;
          else if (ud && ['omen_restless_dead', 'omen_burial_mounds', 'omen_open_graves', 'omen_spiteful_ghosts', 'omen_the_dead_rise'].includes(om ?? '')) n -= 1;
          else if (ud && om === 'omen_spreading_death') n -= 2;
          // 骷髅（战利品）：灵体和亡灵攻击 +1
          if (ud || om === 'omen_undead_hordes') n -= p.trophies.filter((t) => t.id === 'skeleton').length;
        }
        return n;
      },
      attackDice(g, p, dice, psychic, vs) {
        if (psychic || !hasObj(p, 'flail_of_blood') || banned(foeRule(vs), 'weapon')) return false;
        const a = g.d6();
        const b = g.d6();
        dice.splice(0, dice.length, a + b);
        g.log(`鲜血连枷：${a}+${b}=${a + b}`, { kind: 'roll', dice: [a, b], seat: p.seat });
        return a === b;
      },
      *fightResult(g, p, result, psychic, vs) {
        if (!on(g)) return result;
        const foe = vs && !('seat' in vs) ? (vs as Foe) : null;
        // 坟冢：击败灵体或亡灵，从冒险牌堆顶 5 张里拿 1 件物品
        if (result === 'win' && foe?.cards?.some((c) => isUndeadOrSpirit(c.id)) && omenOf(g, p) === 'omen_burial_mounds') {
          const top = g.s.adventure.slice(-5);
          const objs = [...new Set(top.filter((id) => ['object', 'magic'].includes(CARD[id]?.type)))];
          let pick: string | null = null;
          if (objs.length) {
            const v = yield* g.ask(p.seat, 'take', '坟冢：从冒险牌堆顶 5 张中拿走 1 件物品', [{ v: 'none', label: '不拿', rate: 0 }, ...objs.map((id) => ({ v: id, label: cardName(id), rate: itemValue(g, p, { uid: 0, id }) }))], { resp: { def: 'none', src: 'omen_burial_mounds' } });
            if (v !== 'none') pick = v;
          }
          g.s.adventure.splice(g.s.adventure.length - top.length, top.length);
          if (pick) top.splice(top.indexOf(pick), 1);
          // 冒险牌堆里可能混着先驱者牌（先驱者表 3、启示），各回各的弃牌堆
          for (const id of top) g.discard(g.inst(id), p);
          if (pick) {
            const c = g.inst(pick);
            g.s.spaces[p.space].cards.push(c);
            removeAt(g, p.space, c);
            yield* g.give(p, c);
          }
        }
        // 谦卑之甲：每赢一场战斗，除非支付 1 点命运，否则失去 1 条生命
        if (result === 'win' && !psychic && hasObj(p, 'armour_of_humility')) {
          if (p.fate > 0 && (yield* g.yesNo(p.seat, '谦卑之甲：付 1 点命运，不然失去 1 条生命', '付命运', '失去生命', [p.lives <= 2 ? 1 : 0.2, 0], { resp: { src: 'armour_of_humility', stakes: lifeStakes(p) } }))) p.fate--;
          else yield* g.loseLife(p, 1, '谦卑之甲');
        }
        return result;
      },
      noTrophy(g, p, c) {
        // 怨毒的鬼魂：击败的灵体和亡灵必须弃掉
        return on(g) && omenOf(g, p) === 'omen_spiteful_ghosts' && isUndeadOrSpirit(c.id);
      },
      *afterVictory(g, p, loser, foe) {
        // 附身者：在战斗中（不是灵能战斗）击败敌人，可以恢复 1 条生命
        if (loser === null && isChar(p, 'possessed') && !foe?.psychic) g.heal(p, 1);
      },
      *beforeReward(g, win, lose) {
        if (!on(g)) return false;
        // 天界使者的灵能战斗：拿走落败者 1 点命运，代替通常的奖励
        if (g.s.ext.celestialDuel === win.seat) {
          delete g.s.ext.celestialDuel;
          if (lose.fate > 0 && !(yield* g.fetchSave(lose, `被 ${win.name} 拿走 1 点命运`, 1))) {
            lose.fate--;
            g.gainFate(win, 1);
            g.log(`${win.name} 拿走了 ${lose.name} 的 1 点命运`, { seat: win.seat });
          }
          return true;
        }
        delete g.s.ext.celestialDuel;
        const om = omenOf(g);
        const wOk = !ignoresOmens(win);
        const lOk = !ignoresOmens(lose);
        if (om === 'omen_doom' && wOk) g.replenishFate(win, 1);
        if (om === 'omen_plague' && wOk) g.heal(win, 1);
        if (om === 'omen_famine' && wOk) yield* gainStrOrCraft(g, win, '饥荒');
        if (om === 'omen_war' && lOk) yield* g.loseLife(lose, 1, '战争');
        if (om === 'omen_death' && lOk && alive(lose)) yield* killFollower(g, lose, '死亡');
        if (om === 'omen_destruction' && lOk && alive(lose)) yield* discardObject(g, lose, '毁灭');
        return !alive(lose);
      },
      pvpMenu(g, a, b) {
        if (!isChar(a, 'celestial') || b.align === 'good' || REG_noPvp(g)) return [];
        return [{ v: 'hb:celestial', label: `和 ${b.name} 灵能战斗（赢的人拿走对方 1 点命运）`, rate: b.fate > 0 && craft(g.s, a, { psychic: true }) > craft(g.s, b, { psychic: true }) ? 0.5 : 0 }];
      },
      *pvpAction(g, a, b, v) {
        if (v !== 'hb:celestial') return false;
        g.s.ext.celestialDuel = a.seat;
        yield* characterBattle(g, a, b, true);
        delete g.s.ext.celestialDuel;
        return true;
      },
      *beforeGain(g, p, c) {
        if (!on(g)) return true;
        // 先放回格上再询问（不让牌悬空），决定拿就再取走
        const st = g.s.spaces[p.space];
        st.cards.push(c);
        const ok = yield* gainCheck(g, p, c);
        if (ok) st.cards = st.cards.filter((x) => x !== c);
        else if (st.cards.includes(c)) p.ditched.push(c.uid);
        return ok;
      },
      *afterLoseLife(g, p, n) {
        // 冥府之钥：另一名角色失去生命，持有者失去 1 条
        if (!on(g) || g.s.ext.hadesBusy) return;
        for (const q of g.living()) if (q !== p && hasObj(q, 'key_to_hades')) {
          g.s.ext.hadesBusy = true;
          try {
            yield* g.loseLife(q, 1, '冥府之钥');
          } finally {
            delete g.s.ext.hadesBusy;
          }
        }
        void n;
      },
      afterGainLife(g, p, n, heal) {
        if (!on(g)) return;
        // 天界使者：获得生命 → 获得 1 点命运；恢复生命 → 恢复 1 点命运
        if (isChar(p, 'celestial')) {
          if (heal) g.replenishFate(p, 1);
          else g.gainFate(p, 1);
        }
        if (g.s.ext.hadesBusy) return;
        for (const q of g.living()) if (q !== p && hasObj(q, 'key_to_hades') && q.lives < lifeValue(q)) {
          g.s.ext.hadesBusy = true;
          q.lives++;
          g.log(`冥府之钥：${q.name} 恢复 1 条生命`, { kind: 'gain', seat: q.seat });
          delete g.s.ext.hadesBusy;
        }
        void n;
      },
      *afterCast(g, p) {
        // 神赐在其他效果中不算法术：施放神赐不触发预兆
        if (!on(g) || !alive(p) || g.s.ext.giftCasting === p.seat) return;
        const om = omenOf(g, p);
        // 奥术反噬：施放法术后失去 1 条生命或 1 点命运
        if (om === 'omen_arcane_feedback' && !(yield* g.fetchSave(p, '失去 1 点命运或 1 条生命（奥术反噬）', p.fate > 0 ? 1 : 2))) {
          const fate = p.fate > 0 && (yield* g.yesNo(p.seat, '奥术反噬：失去 1 点命运还是 1 条生命？', '失去命运', '失去生命', [p.lives <= 2 ? 1 : 0.3, 0], { resp: { src: 'omen_arcane_feedback', stakes: lifeStakes(p) } }));
          if (fate) {
            p.fate--;
            g.log(`${p.name} 失去 1 点命运（奥术反噬）`, { kind: 'loss', seat: p.seat });
          } else yield* g.loseLife(p, 1, '奥术反噬', { fetchAsked: true });
        }
        // 力量满溢：施放法术后立即获得 1 个法术（技巧允许时）
        if (om === 'omen_power_overwhelming' && alive(p) && p.spells.length < spellLimit(g.s, p)) yield* g.gainSpell(p, 1);
      },
      *prayRoll(g, p, sum) {
        let s = sum;
        if (isChar(p, 'celestial') && p.fate < fateValue(p) && (yield* g.yesNo(p.seat, `祈祷掷出 ${s}：天界使者可以不管结果，改为恢复 1 点命运`, '恢复命运', '保留结果', [0.3, s >= 5 ? 0.6 : 0], { resp: { src: 'char:celestial' } }))) {
          g.replenishFate(p, 1);
          return 'skip';
        }
        if (hasFol(p, 'anathema_priest')) {
          const add = Number(yield* g.ask(p.seat, 'choice', `祈祷掷出 ${s}：被逐教士可以再加 0–2 点`, [0, 1, 2].map((k) => ({ v: String(k), label: k ? `+${k}（${Math.min(12, s + k)}）` : `保持 ${s}`, rate: k ? 0.3 : 0 })), { resp: { def: '0', src: 'anathema_priest' } }));
          s = Math.min(12, s + add);
        }
        return s;
      },
      *spaceVisit(g, p, kind) {
        if (!on(g)) return;
        if (hasFol(p, 'anathema_priest')) {
          if (kind === 'chapel' && p.fate > 0) {
            p.fate--;
            g.log('被逐教士在礼拜堂里坐立不安：失去 1 点命运', { kind: 'loss', seat: p.seat });
          }
          if (kind === 'graveyard') yield* g.loseLife(p, 1, '被逐教士');
        }
      },
      *turnStart(g, p) {
        if (!on(g) && !isChar(p, 'ascendant_divine') && !isChar(p, 'celestial') && !isChar(p, 'possessed')) return;
        if (p.space !== 'crown') delete g.s.ext[`beastPaid${p.seat}`];
        syncAscendant(g);
        if (hasObj(p, 'forbidden_tome')) yield* g.fillSpells(p);
        if (hasFol(p, 'witch_cat') && p.fate < fateValue(p)) g.replenishFate(p, 1);
        // 附身者：蹂躏所在格的 1 张陌生人或地点，恢复 1 条生命
        if (isChar(p, 'possessed') && p.lives < lifeValue(p)) {
          const st = g.s.spaces[p.space];
          const list = st.cards.filter((c) => !c.jailed && ['stranger', 'place'].includes(CARD[c.id]?.type) && ADV_FAMILY.includes(CARD[c.id]?.deck));
          if (list.length) {
            const v = yield* g.ask(p.seat, 'choice', '附身者：要不要蹂躏这里的 1 张陌生人或地点，恢复 1 条生命？', [{ v: 'no', label: '不了', rate: 0 }, ...list.map((c) => ({ v: String(c.uid), label: `蹂躏【${cardName(c.id)}】`, rate: 0.4 }))], { resp: { def: 'no', src: 'char:possessed' } });
            const c = list.find((x) => String(x.uid) === v);
            if (c) {
              discardHere(g, p, c);
              g.heal(p, 1);
            }
          }
        }
      },
      *turnEnd(g, p) {
        // 黑暗束缚只管这一回合的移动（没有掷骰移动就作废）
        delete g.s.ext[`bind${p.seat}`];
        syncAscendant(g);
        // 天界使者 / 附身者被迫变向另一极阵营：失去 1 条生命
        for (const q of g.living()) {
          const k = `alignHurt${q.seat}`;
          const n = g.s.ext[k] as number | undefined;
          if (!n) continue;
          delete g.s.ext[k];
          yield* g.loseLife(q, n, '违背本性');
        }
        if (!on(g) || !alive(p)) return;
        // 混沌加剧：在有地形牌的格子结束回合，失去 1 条生命
        if (omenOf(g, p) === 'omen_growing_chaos' && terrainMap(g)[p.space]) yield* g.loseLife(p, 1, '混沌加剧');
      },
      turnMenu(g, p) {
        const opts: Option[] = [];
        if (!isChar(p, 'ascendant_divine')) return opts;
        const gl = gifts(g, p);
        if (!gl.length) return opts;
        if (g.s.ext[`giftCast${p.seat}`] !== g.s.round) {
          const extra = giftMenu(g, p);
          opts.push(...extra);
        }
        if (g.s.ext[`giftSwap${p.seat}`] !== g.s.turn && p.spells.length < spellLimit(g.s, p)) opts.push({ v: 'hb:swap', label: '弃掉 1 份神赐，抽 1 个法术', rate: 0.3 });
        return opts;
      },
      *turnAction(g, p, v) {
        if (!v.startsWith('hb:')) return false;
        if (v === 'hb:swap') {
          g.s.ext[`giftSwap${p.seat}`] = g.s.turn;
          const gl = gifts(g, p);
          const c = gl.shift();
          if (c) g.discard(c);
          yield* g.gainSpell(p, 1);
          return true;
        }
        if (v.startsWith('hb:gift:')) {
          const uid = v.slice(8);
          const gl = gifts(g, p);
          const c = gl.find((x) => String(x.uid) === uid);
          if (!c) return true;
          g.s.ext[`giftCast${p.seat}`] = g.s.round;
          gl.splice(gl.indexOf(c), 1);
          // 神赐不算法术：临时放进法术里施放，不占本回合的施法次数
          p.spells.push(c);
          p.castMax++;
          g.s.ext.giftCasting = p.seat;
          let r: 'land' | 'end' | void;
          try {
            r = yield* castFromMenu(g, p, uid, 'start');
          } finally {
            delete g.s.ext.giftCasting;
          }
          p.castMax--;
          if (p.spells.includes(c)) {
            p.spells = p.spells.filter((x) => x !== c);
            gl.push(c);
          } else p.cast = Math.max(0, p.cast - 1);
          if (r === 'land') return 'land';
          if (r === 'end') return 'end';
          return true;
        }
        return true;
      },
    },
  ],
});

// ---------- 法术的辅助 ----------

/** 神圣献祭可以弃掉的：魔法物品或随从（老妖婆、骚灵甩不掉） */
const offerings = (p: Player) => [...p.objects.filter((o) => CARD[o.id]?.type === 'magic'), ...p.followers.filter((f) => f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist')];

/** 地貌转移可以选的格子：目标所在区域里、有地形牌或冒险类牌的其他格 */
function shiftSources(g: Game, t: Player): string[] {
  return regionSpaces(t.space).filter((x) => x !== t.space && (terrainMap(g)[x] || g.s.spaces[x]?.cards.some((c) => !c.jailed && ADV_FAMILY.includes(CARD[c.id]?.deck))));
}
/** AI 用：把这一格的牌挪到 t 脚下对 t 有多不利（敌人比他强得越多越不利，物品算有利） */
function shiftThreat(g: Game, t: Player, sp: string): number {
  let n = 0;
  for (const c of g.s.spaces[sp]?.cards ?? []) {
    const d = CARD[c.id];
    if (!d || c.jailed || !ADV_FAMILY.includes(d.deck)) continue;
    if (d.type === 'enemy') n += enemyValue(c) - (d.str ? strength(g.s, t, { battle: true }) : craft(g.s, t, { psychic: true }));
    else if (['object', 'magic', 'follower'].includes(d.type)) n -= 2;
  }
  return n;
}
/** 地貌转移：由施法者选目标所在区域的一格，把那一格的地形牌和冒险牌移到目标脚下 */
function* terraShift(g: Game, caster: Player, t: Player): Gen {
  const list = shiftSources(g, t);
  if (!list.length) return;
  const self = caster === t;
  const from = list.length === 1 ? list[0] : yield* g.ask(caster.seat, 'choice', `地貌转移：把哪一格的地形牌和冒险牌移到${self ? '你' : ` ${t.name} `}所在的格子？`,
    list.map((x) => ({ v: x, label: spaceName(x), hint: g.s.spaces[x].cards.map((c) => cardName(c.id)).join('、') || undefined, rate: ((self ? -1 : 1) * shiftThreat(g, t, x)) / 8 })), { spaces: list });
  const tm = terrainMap(g);
  if (tm[from] && terrainOk(g, t.space)) {
    if (tm[t.space]) (g.s.decks.terrain ??= []).unshift(tm[t.space]);
    tm[t.space] = tm[from];
    delete tm[from];
  }
  const st = g.s.spaces[from];
  const move = st.cards.filter((c) => !c.jailed && ADV_FAMILY.includes(CARD[c.id]?.deck));
  st.cards = st.cards.filter((c) => !move.includes(c));
  g.s.spaces[t.space].cards.push(...move);
  g.log(`${spaceName(from)}的地形和牌被挪到了${spaceName(t.space)}`, { seat: caster.seat });
}
/** AI 用：黑暗束缚的施法者把目标放到哪里最好（先驱者、强敌、妖咒；别让他白拿东西或进内域） */
function bindRate(g: Game, t: Player, d: Dest): number {
  if (d.portal) return -0.6;
  let r = hbSpace(g) === d.space ? 0.5 : 0;
  if (d.via === 'out') r += 0.1;
  const st = g.s.spaces[d.space];
  if (st?.cards.some((c) => c.id === 'hex')) r += 0.4;
  if (st) r += shiftThreat(g, t, d.space) / 10;
  return r;
}

/** 获得物品 / 随从前的检查（牌此刻放在格上）：false 表示拿不了，留在格上 */
function* gainCheck(g: Game, p: Player, c: CardInst): Gen<boolean> {
  const t = CARD[c.id]?.type;
  const om = omenOf(g, p);
  if (t === 'magic' && (om === 'omen_world_without_magic' || (om === 'omen_fleeting_magic' && p.objects.some((o) => CARD[o.id]?.type === 'magic')))) {
    g.log(`${p.name} 拿不了魔法物品【${cardName(c.id)}】（${cardName(om!)}）`, { seat: p.seat });
    return false;
  }
  if (t === 'follower') {
    if (p.trophies.some((x) => x.id === 'putrid_zombie')) {
      g.log(`腐烂僵尸的恶臭让随从不肯跟着 ${p.name}`, { seat: p.seat });
      return false;
    }
    if (c.id !== 'white_maiden' && hasFol(p, 'white_maiden')) {
      yield* g.loseLife(p, 1, '白衣少女');
      if (!alive(p)) return false;
    }
  }
  if ((t === 'object' || t === 'magic') && hasFol(p, 'black_squire')) {
    if (p.fate > 0 && (yield* g.yesNo(p.seat, `黑衣侍从：付 1 点命运才能拿【${cardName(c.id)}】，付不付？`, '付命运', '不要了', [itemValue(g, p, c) - 0.3, 0]))) {
      p.fate--;
      return true;
    }
    return false;
  }
  if (c.id === 'key_to_hades') c.n = 2 * g.living().length;
  return true;
}

/** 神赐：能在回合开始施放的那些 */
function giftMenu(g: Game, p: Player): Option[] {
  const gl = gifts(g, p);
  p.spells.push(...gl);
  p.castMax += 1;
  const opts = spellMenu(g, p, 'start').filter((o) => gl.some((c) => 'cast:' + c.uid === o.v));
  p.castMax -= 1;
  p.spells = p.spells.filter((c) => !gl.includes(c));
  return opts.map((o) => ({ ...o, v: 'hb:gift:' + String(o.v).slice(5), label: `神赐：${o.label}` }));
}
const REG_noPvp = (g: Game) => !!REG.ending[g.s.ending]?.noPvp;
