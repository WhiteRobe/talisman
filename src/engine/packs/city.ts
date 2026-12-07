// 扩展包：城市（The City）。城市格子、商店、监狱、通缉令、三张替代结局、6 名角色和全部卡牌效果。
// 移动图（单向街道、商店支路、城门进出）见 turn.ts 的 destinations。
import {
  CARD, CITY_ENTRANCE, CITY_JAIL, CITY_NEXT, CITY_PREV, CITY_PRICES, CITY_SHOP_STREET, CITY_SHOPS, CITY_STREETS, DUNGEON, MIDDLE, OUTER, SPACE,
} from '../../data';
import { EndTurn, GameOver, Moved, type Game, type Gen, cardName, cardWorth, spaceName } from '../game';
import {
  alive, canOwn, craft, fateValue, hasFol, hasObj, isChar, kindOf, lifeValue, magicUsable, noArmourChar, protectedObj, regionOf, spellLimit, strength,
} from '../stats';
import type { Alignment, CardInst, Option, Player } from '../types';
import { ALIGN_ZH } from '../types';
import { register, REG } from '../registry';
import { banned, characterBattle, enemyValue, foeRule, type Foe } from '../combat';
import { acceptQuest, drawCards, fightGroup, itemValue, keepTrophy, pickup, resolveCards, spaceEffect, type EncCtx } from '../encounter';
import { missTurn, resolveEvent, resolvePlace, resolveStranger } from '../effects';
import { barriers, destinations, mustStop, pickSpace, regionSpaces, type Dest } from '../turn';
import { nullifyEffect, randomEffect } from '../spells';
import { shuffle } from '../rng';
import { noteAdd } from '../tally';

// =====================================================================
// 通用
// =====================================================================

const inCity = (sp: string) => SPACE[sp]?.region === 'city';
const cityOn = (g: Game) => g.s.options.packs.includes('city');
/** 城门上公开的通缉令（牌 id） */
const posters = (g: Game) => (g.s.ext.posters ??= []) as string[];
/** “接下来 2 轮”类效果：记到第几轮为止 */
const active = (g: Game, key: string) => ((g.s.ext[key] as number | undefined) ?? 0) > g.s.round;
const startTimed = (g: Game, key: string) => {
  g.s.ext[key] = g.s.round + 2;
};
const removeAt = (g: Game, space: string, c: CardInst) => {
  g.s.spaces[space].cards = g.s.spaces[space].cards.filter((x) => x !== c);
};
/** 从格上移走并弃掉这张牌 */
const discardHere = (g: Game, p: Player, c: CardInst) => {
  removeAt(g, p.space, c);
  g.discard(c, p);
};
const dropObj = (g: Game, p: Player, o: CardInst) => {
  p.objects = p.objects.filter((x) => x !== o);
  p.followers = p.followers.filter((x) => x !== o);
  g.discard(o, p);
};
const isPet = (c: CardInst) => CARD[c.id]?.deck === 'pet';
const REGION_ZH: Record<string, string> = { city: '城里', outer: '外域', middle: '中域', inner: '内域', dungeon: '地下城', highland: '高地', woodland: '林地' };
const regionName = (sp: string) => REGION_ZH[regionOf(sp)] ?? '这一区域';
const uniq = (a: string[]) => [...new Set(a)];

/** 顺时针（沿箭头）走 1 格 */
function next1(sp: string): string {
  if (CITY_NEXT[sp]) return CITY_NEXT[sp];
  if (CITY_SHOP_STREET[sp]) return CITY_SHOP_STREET[sp];
  if (sp.startsWith('o')) return OUTER[(OUTER.indexOf(sp) + 1) % OUTER.length];
  if (/^m\d/.test(sp)) return MIDDLE[(MIDDLE.indexOf(sp) + 1) % MIDDLE.length];
  const i = DUNGEON.indexOf(sp);
  if (i >= 0) return DUNGEON[Math.min(DUNGEON.length - 1, i + 1)];
  return sp;
}
/** 逆时针（逆着箭头）走 1 格 */
function prev1(sp: string): string {
  if (CITY_PREV[sp]) return CITY_PREV[sp];
  if (CITY_SHOP_STREET[sp]) return CITY_SHOP_STREET[sp];
  if (sp.startsWith('o')) return OUTER[(OUTER.indexOf(sp) + OUTER.length - 1) % OUTER.length];
  if (/^m\d/.test(sp)) return MIDDLE[(MIDDLE.indexOf(sp) + MIDDLE.length - 1) % MIDDLE.length];
  const i = DUNGEON.indexOf(sp);
  if (i >= 0) return DUNGEON[Math.max(0, i - 1)];
  return sp;
}
const cw = (sp: string, n: number) => {
  for (let i = 0; i < n; i++) sp = next1(sp);
  return sp;
};

/** 作弊秤：遭遇牌或格子、总价 2 以上时少付 1 */
function scales(p: Player, x: number): number {
  return x >= 2 && hasObj(p, 'crooked_scales') ? x - 1 : x;
}
/** 商店价格：折扣日少 1（至少 1），再算作弊秤 */
function price(g: Game, p: Player, base: number): number {
  return scales(p, active(g, 'discountDay') ? Math.max(1, base - 1) : base);
}

const SHOP_NAME: Record<string, string> = { armoury: '军械库', emporium: '魔法商行', stables: '马厩', pet: '宠物', potion: '药水', wanted: '通缉令', purchase: '购买牌' };
/** 任选购买的商店牌堆（其余抽牌堆顶） */
const CHOOSE_DECKS = ['armoury', 'emporium', 'stables', 'purchase'];

/** 从任意商店牌堆拿 1 张（免费或按价）：任选类的挑一张，药水 / 宠物 / 通缉令拿牌堆顶 */
function* takeFromAnyShop(g: Game, p: Player, why: string, pay: boolean): Gen<CardInst | null> {
  const opts: Option[] = [];
  for (const deck of ['armoury', 'emporium', 'stables']) for (const id of uniq(g.s.decks[deck] ?? [])) {
    const pr = price(g, p, CITY_PRICES[id] ?? 1);
    if (!pay || p.gold >= pr) opts.push({ v: `${deck}:${id}`, label: `${SHOP_NAME[deck]}：${cardName(id)}${pay ? `（${pr} 金币）` : ''}`, rate: itemValue(g, p, { uid: 0, id }) - (pay ? pr * 0.15 : 0) });
  }
  for (const id of Object.keys(g.s.purchase).filter((x) => g.s.purchase[x] > 0)) {
    if (!pay) opts.push({ v: `purchase:${id}`, label: `购买牌：${cardName(id)}`, rate: itemValue(g, p, { uid: 0, id }) });
  }
  for (const deck of ['potion', 'pet', 'wanted']) if (g.s.decks[deck]?.length) {
    const pr = deck === 'pet' ? 2 + p.followers.filter(isPet).length : 1;
    if (!pay || p.gold >= price(g, p, pr)) opts.push({ v: `${deck}:`, label: `${SHOP_NAME[deck]}牌堆顶${pay ? `（${price(g, p, pr)} 金币）` : ''}`, rate: deck === 'wanted' ? 0.1 : 0.4 });
  }
  if (!opts.length) return null;
  if (pay) opts.push({ v: 'none', label: '不买', rate: 0 });
  const v = yield* g.ask(p.seat, 'buy', why, opts);
  if (v === 'none') return null;
  const [deck, id] = v.split(':');
  if (pay) {
    g.loseGold(p, price(g, p, id ? (CITY_PRICES[id] ?? 1) : deck === 'pet' ? 2 + p.followers.filter(isPet).length : 1));
    noteAdd(g.s, p, 'bought');
  }
  return deck === 'purchase' ? g.takePurchase(id) : g.takeShop(deck, id || undefined);
}

/** 飞贼行窃：骰点 + 价格 ≤ 智力则免费拿走，否则失去下一回合并弃掉该物品 */
function* burgle(g: Game, p: Player, id: string, cost: number, take: () => CardInst | null): Gen {
  const cr = craft(g.s, p);
  const [d] = yield* g.roll(p, 1, `行窃【${cardName(id)}】（价格 ${cost}）`, { rate: (x) => (x[0] + cost <= cr ? 1 : -1) });
  const c = take();
  if (!c) return;
  if (d + cost <= cr) {
    g.log(`${p.name} 神不知鬼不觉地偷走了【${cardName(id)}】`, { kind: 'gain', seat: p.seat });
    yield* g.give(p, c);
  } else {
    g.log(`${p.name} 行窃失手，失去下一回合`, { kind: 'loss', seat: p.seat });
    g.discard(c);
    p.miss++;
    throw new EndTurn('行窃失手');
  }
}

/** 任选购买（军械库、魔法商行、马厩）：可买多件 */
function* buyAny(g: Game, p: Player, deck: string): Gen {
  let burgled = false;
  for (;;) {
    const opts: Option[] = [];
    for (const id of uniq(g.s.decks[deck] ?? [])) {
      const pr = price(g, p, CITY_PRICES[id] ?? 1);
      if (p.gold >= pr && canOwn(p, id)) opts.push({ v: 'buy:' + id, label: `买【${cardName(id)}】（${pr} 金币）`, rate: itemValue(g, p, { uid: 0, id }) - pr * 0.12 });
      if (isChar(p, 'cat_burglar') && !burgled) opts.push({ v: 'steal:' + id, label: `行窃【${cardName(id)}】（骰 + ${CITY_PRICES[id] ?? 1} ≤ 智力 ${craft(g.s, p)}）`, rate: (craft(g.s, p) - (CITY_PRICES[id] ?? 1) - 3.5) / 3 });
    }
    // 断剑 / 破甲：在军械库补钱换新
    if (deck === 'armoury') {
      const bs = p.objects.find((o) => kindOf(o.id) === 'broken_sword');
      if (bs && p.gold >= 1 && g.s.decks.armoury?.includes('greatsword')) opts.push({ v: 'fix:' + bs.uid, label: '付 1 金币，用断剑换一把巨剑', rate: 0.5 });
      const ba = p.objects.find((o) => kindOf(o.id) === 'broken_armour');
      if (ba && p.gold >= 2 && g.s.decks.armoury?.includes('full_plate')) opts.push({ v: 'fix:' + ba.uid, label: '付 2 金币，用破甲换一套全身板甲', rate: 0.5 });
    }
    if (!opts.length) {
      g.log(`${SHOP_NAME[deck]}：${p.name} 什么也买不起`, { seat: p.seat });
      return;
    }
    opts.push({ v: 'done', label: '不买了', rate: 0 });
    const v = yield* g.ask(p.seat, 'buy', SHOP_NAME[deck], opts);
    if (v === 'done') return;
    const [act, x] = v.split(':');
    if (act === 'steal') {
      burgled = true;
      yield* burgle(g, p, x, CITY_PRICES[x] ?? 1, () => g.takeShop(deck, x));
      continue;
    }
    if (act === 'fix') {
      const o = p.objects.find((y) => String(y.uid) === x)!;
      const to = kindOf(o.id) === 'broken_sword' ? 'greatsword' : 'full_plate';
      g.loseGold(p, kindOf(o.id) === 'broken_sword' ? 1 : 2);
      dropObj(g, p, o);
      const c = g.takeShop('armoury', to);
      if (c) yield* g.give(p, c);
      continue;
    }
    g.loseGold(p, price(g, p, CITY_PRICES[x] ?? 1));
    noteAdd(g.s, p, 'bought');
    const c = g.takeShop(deck, x);
    if (c) yield* g.give(p, c);
  }
}

/** 从牌堆顶拿 n 张 */
function* takeTop(g: Game, p: Player, deck: string, n: number): Gen {
  for (let i = 0; i < n; i++) {
    const c = g.takeShop(deck);
    if (!c) {
      g.log(`${SHOP_NAME[deck]}已经卖完了`);
      return;
    }
    yield* g.give(p, c);
  }
}

/** 选 0..max 金币 */
function* pickGold(g: Game, p: Player, max: number, prompt: string, rate: (n: number) => number): Gen<number> {
  const top = Math.min(max, p.gold);
  if (top <= 0) return 0;
  const n = Number(yield* g.ask(p.seat, 'choice', prompt, Array.from({ length: top + 1 }, (_, k) => ({ v: String(k), label: k ? `${k} 金币` : '不付', rate: rate(k) }))));
  g.loseGold(p, n);
  return n;
}

/** 投入监狱：当前角色的回合立即结束。狱卒可以抵消 */
export function* toJail(g: Game, p: Player, why: string): Gen {
  if (!alive(p)) return;
  const jailer = p.followers.find((f) => kindOf(f.id) === 'jailer');
  if (jailer && (yield* g.yesNo(p.seat, `${why}：你要被关进监狱了。要不要弃掉狱卒，免去牢狱之灾？`, '弃掉狱卒', '去坐牢', [0.8, 0], { resp: { src: 'jailer' } }))) {
    g.log(`狱卒帮 ${p.name} 打通了关节`, { seat: p.seat });
    yield* g.loseFollower(p, jailer, '狱卒');
    return;
  }
  g.moveTo(p, CITY_JAIL, `${why}，被押`);
  p.next = null;
  if (p.seat === g.s.active) throw new EndTurn('入狱');
}

/** 大神殿 / 异端祭司的祈祷表：n 颗骰之和 */
function* templePrayer(g: Game, p: Player, n: number): Gen {
  ditchDemagogue(g, p);
  const val = (sum: number) => (sum <= 3 ? -1 : sum <= 6 ? -0.2 : sum <= 9 ? 0.1 : sum <= 12 ? 0.6 : 1);
  const dice = yield* g.roll(p, n, '大神殿祈祷', { rate: (d) => val(d.reduce((a, b) => a + b, 0)) });
  const sum = dice.reduce((a, b) => a + b, 0);
  if (sum <= 3) {
    g.log(`神明震怒：${p.name} 失去全部金币`, { kind: 'loss', seat: p.seat });
    g.loseGold(p, p.gold);
  } else if (sum <= 6) {
    const temple = SPACE.m12 ? 'm12' : p.space;
    g.moveTo(p, temple, '被神力带');
    throw new Moved(true);
  } else if (sum <= 9) {
    if (p.quest) g.log(`${p.name} 已经有任务在身，神谕没有新的指示`, { seat: p.seat });
    else yield* acceptQuest(g, p, 'q_fm_roll');
  } else if (sum <= 12) {
    const v = yield* g.ask(p.seat, 'choice', '获得 1 点力量还是智力？', [{ v: 'str', label: '力量', rate: 0.5 }, { v: 'craft', label: '智力', rate: 0.5 }]);
    if (v === 'str') g.gainStr(p, 1);
    else yield* g.gainCraft(p, 1);
  } else if (sum <= 15) {
    g.gainStr(p, 1);
    yield* g.gainCraft(p, 1);
  } else {
    const t = g.takeTalisman();
    if (t) yield* g.give(p, t);
  }
}

/** 煽动家：祈祷就得抛弃他 */
function ditchDemagogue(g: Game, p: Player) {
  const dm = p.followers.find((f) => kindOf(f.id) === 'demagogue');
  if (!dm) return;
  g.ditch(p, dm);
  g.log(`${p.name} 要祈祷了，煽动家被留在了门外`, { seat: p.seat });
}

// ---------- 通缉令 ----------

const POSTER_SUB: Record<string, string> = {
  wanted_animal: 'animal', wanted_construct: 'construct', wanted_cultist: 'cultist', wanted_dragon: 'dragon',
  wanted_elemental: 'elemental', wanted_monster: 'monster', wanted_spirit: 'spirit',
};
const POSTER_ALIGN: Record<string, Alignment> = { wanted_good: 'good', wanted_neutral: 'neutral', wanted_evil: 'evil' };
const bountyTrophies = (p: Player, id: string) => p.trophies.filter((t) => CARD[t.id]?.sub === POSTER_SUB[id]);
const bountyValue = (p: Player, id: string) => bountyTrophies(p, id).reduce((a, t) => a + enemyValue(t), 0);
const bountyKey = (p: Player) => `bounty${p.seat}`;

/** 领过赏金的通缉令：弃掉（回到牌堆底），刺客公会结局下面朝下留着计数 */
function posterDone(g: Game, p: Player, c: CardInst) {
  if (g.s.ending === 'end_assassins_guild') {
    g.s.ext[bountyKey(p)] = ((g.s.ext[bountyKey(p)] as number | undefined) ?? 0) + 1;
    g.log(`${p.name} 把领过赏金的通缉令收好（共 ${g.s.ext[bountyKey(p)]} 张）`, { seat: p.seat });
  } else g.discard(c);
}

/** 领取敌人类通缉令：弃掉该类战利品，得等量金币 */
function* claimEnemyBounty(g: Game, p: Player, c: CardInst): Gen {
  const list = bountyTrophies(p, c.id);
  const sum = list.reduce((a, t) => a + enemyValue(t), 0);
  if (!sum) return;
  for (const t of list) {
    p.trophies = p.trophies.filter((x) => x !== t);
    g.discard(t);
  }
  g.log(`${p.name} 交出 ${list.map((t) => `【${cardName(t.id)}】`).join('、')}，领取【${cardName(c.id)}】的赏金`, { kind: 'gain', seat: p.seat });
  g.gainGold(p, sum + (hasFol(p, 'trophy_hunter') ? 1 : 0));
  posterDone(g, p, c);
}

// ---------- 宠物 / 药水 / 物品 ----------

/** 回合开始菜单里能用的城市物品 */
const USE_LABEL: Record<string, (g: Game, p: Player) => string | null> = {
  dragons_blood: () => '喝下龙血（失去 1 条生命，本回合力量翻倍）',
  elixir_of_vitality: () => '喝下活力药剂',
  healing_potion: (g, p) => (p.lives < lifeValue(p) ? '喝下治疗药水（恢复 1 条生命）' : null),
  renewal_potion: (g, p) => (p.spells.length ? '喝下更新药水（重抽法术）' : null),
  spellbound_potion: (g, p) => (p.spells.length < spellLimit(g.s, p) ? '喝下咒缚药水（获得 1 个法术）' : null),
  unstable_potion: () => '喝下不稳定药水',
  scroll: (g, p) => (p.spells.length < spellLimit(g.s, p) ? '展开卷轴（获得 1 个法术）' : null),
  brew_stein: (g, p) => (p.lives < lifeValue(p) ? '弃掉啤酒杯（恢复 1 条生命）' : null),
};
const USE_RATE: Record<string, number> = { healing_potion: 0.6, brew_stein: 0.5, spellbound_potion: 0.5, scroll: 0.5, elixir_of_vitality: 0.2, unstable_potion: 0.05, renewal_potion: -0.3, dragons_blood: -0.5 };

function* useItem(g: Game, p: Player, o: CardInst): Gen {
  dropObj(g, p, o);
  switch (kindOf(o.id)) {
    case 'dragons_blood':
      yield* g.loseLife(p, 1, '龙血');
      if (alive(p)) {
        p.potion += strength(g.s, p);
        g.log(`${p.name} 本回合力量翻倍（${strength(g.s, p)}）`, { kind: 'gain', seat: p.seat });
      }
      return;
    case 'elixir_of_vitality': {
      const [d] = yield* g.roll(p, 1, '活力药剂', { rate: (x) => (x[0] === 1 ? -1 : 1) });
      if (d === 1) yield* g.loseLife(p, 1, '药剂有毒');
      else g.gainLife(p, d === 6 ? 2 : 1);
      return;
    }
    case 'healing_potion':
    case 'brew_stein':
      g.heal(p, 1);
      return;
    case 'renewal_potion': {
      const n = p.spells.length;
      for (const c of p.spells) g.discard(c);
      p.spells = [];
      yield* g.gainSpell(p, n);
      return;
    }
    case 'spellbound_potion':
    case 'scroll':
      yield* g.gainSpell(p, 1);
      return;
    case 'unstable_potion': {
      const [d] = yield* g.roll(p, 1, '不稳定药水', { rate: (x) => [0, -1, -0.5, -0.5, 0.4, 0.6, 0.6][x[0]] });
      if (d === 1) {
        g.toadify(p);
        p.toad = 1;
      } else if (d === 2) yield* g.forceStr(p, 1);
      else if (d === 3) yield* g.forceCraft(p, 1);
      else if (d === 4) g.gainLife(p, 1);
      else if (d === 5) yield* g.gainCraft(p, 1);
      else g.gainStr(p, 1);
    }
  }
}

/** 击杀后二选一：先把牌放进战利品再问（不让牌悬空），选了别的再拿出来 */
function* killChoice(g: Game, p: Player, c: CardInst, prompt: string, yes: string, rate: number): Gen<boolean> {
  p.trophies.push(c);
  const r = yield* g.yesNo(p.seat, prompt, yes, '留作战利品', [rate, 0.2]);
  p.trophies = p.trophies.filter((x) => x !== c);
  return r;
}

// ---------- 结局 ----------

function* thievesGuild(g: Game, p: Player): Gen {
  const [d] = yield* g.roll(p, 1, '盗贼公会', { rate: (x) => x[0] / 6 });
  const what = d <= 2 ? 'gold' : 'obj';
  const n = d >= 5 ? 2 : 1;
  g.log(`盗贼公会：${p.name} 要从其他每名角色那里拿走${what === 'gold' ? ' 1 金币' : ` ${n} 件物品`}`, { kind: 'warn', seat: p.seat });
  for (const q of g.others(p)) {
    for (let k = 0; k < n; k++) {
      if (!alive(q)) break;
      if (what === 'gold') {
        if (q.gold > 0) {
          q.gold--;
          p.gold++;
          continue;
        }
      } else {
        const list = q.objects;
        if (list.length) {
          const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(q.seat, 'drop', `盗贼公会：交给 ${p.name} 哪件物品？`, list.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemValue(g, q, o) })));
          const o = list.find((x) => String(x.uid) === v)!;
          // 这是盗贼公会的“拿走”：守财奴之握、背囊可以抵消
          if (yield* g.takeBlocked(p, q, o)) continue;
          q.objects = q.objects.filter((x) => x !== o);
          p.objects.push(o);
          g.log(`${q.name} 交出了【${cardName(o.id)}】`, { seat: q.seat });
          continue;
        }
      }
      g.log(`${q.name} 交不出来，被盗贼公会处决了`, { kind: 'warn', seat: q.seat });
      yield* g.die(q, '盗贼公会');
    }
  }
}

// =====================================================================
// 注册
// =====================================================================

const LAW = {
  *before(g: Game, p: Player, c: CardInst): Gen<'skip' | void> {
    if (yield* g.yesNo(p.seat, `【${cardName(c.id)}】：要不要回避他们？（输了不失去生命，而是被关进监狱）`, '回避', '攻击', [strength(g.s, p, { battle: true }) + 1 < enemyValue(c) ? 0.6 : -0.2, 0], { card: c.id })) {
      g.log(`${p.name} 躲开了【${cardName(c.id)}】`, { seat: p.seat });
      return 'skip';
    }
  },
  *replaceLoss(g: Game, p: Player, c: CardInst): Gen<boolean> {
    yield* toJail(g, p, `被【${cardName(c.id)}】抓住`);
    return true;
  },
};

register({
  ending: {
    end_assassins_guild: {
      id: 'end_assassins_guild', pack: 'city', name: '刺客公会', revealedOnly: true,
      text: '回合开始时，没有通缉令的角色可以抽 1 张通缉令；领过赏金的通缉令面朝下留着（阵亡时最多保留 3 张）。第一个带着至少 4 张领过赏金的通缉令登上谕令王冠的角色获胜。',
      *turnStart(g, p) {
        if (!alive(p) || p.objects.some((o) => CARD[o.id]?.deck === 'wanted') || !g.s.decks.wanted?.length) return;
        if (yield* g.yesNo(p.seat, '刺客公会：你没有通缉令，要不要抽 1 张？', '抽', '不抽', [0.8, 0])) yield* takeTop(g, p, 'wanted', 1);
      },
      crownReady: (g, p) => ((g.s.ext[bountyKey(p)] as number | undefined) ?? 0) >= 4,
      *crownArrive(g, p) {
        const n = (g.s.ext[bountyKey(p)] as number | undefined) ?? 0;
        if (n >= 4) throw new GameOver(p.seat, `带着 ${n} 张通缉令登上谕令王冠`);
        g.log(`${p.name} 只有 ${n} 张领过赏金的通缉令，还不能称王`, { seat: p.seat });
      },
      *crownTurn(g, p) {
        const n = (g.s.ext[bountyKey(p)] as number | undefined) ?? 0;
        if (n >= 4) throw new GameOver(p.seat, `带着 ${n} 张通缉令登上谕令王冠`);
        g.log(`${p.name} 的通缉令还不够（${n}/4），只能等待`, { seat: p.seat });
        return true;
      },
    },
    end_merchants_guild: {
      id: 'end_merchants_guild', pack: 'city', name: '商人公会', revealedOnly: true,
      text: '回合开始时，身无分文的角色可以获得 1 金币。第一个带着至少 20 金币登上谕令王冠的角色获胜。',
      *turnStart(g, p) {
        if (alive(p) && p.gold === 0) {
          g.gainGold(p, 1);
          g.log('商人公会接济了 1 金币', { seat: p.seat });
        }
      },
      crownReady: (g, p) => p.gold >= 20,
      *crownArrive(g, p) {
        if (p.gold >= 20) throw new GameOver(p.seat, `带着 ${p.gold} 金币登上谕令王冠`);
        g.log(`${p.name} 只有 ${p.gold} 金币，还不能称王`, { seat: p.seat });
      },
      *crownTurn(g, p) {
        if (p.gold >= 20) throw new GameOver(p.seat, `带着 ${p.gold} 金币登上谕令王冠`);
        g.log(`${p.name} 的金币还不够（${p.gold}/20），只能等待`, { seat: p.seat });
        return true;
      },
    },
    end_thieves_guild: {
      id: 'end_thieves_guild', pack: 'city', name: '盗贼公会', crownShared: true,
      text: '王冠上的角色每回合为盗贼公会掷 1 颗骰：1–2 从其他每名角色那里各拿 1 金币；3–4 各拿 1 件物品；5–6 各拿 2 件物品。交不出来的角色被杀死。王冠上的角色之间不互相遭遇，可以携带任意件物品。其他人全部阵亡时获胜；如果剩下的角色都在王冠上，物品和金币总数最多的获胜。',
      *crownTurn(g, p) {
        yield* thievesGuild(g, p);
        return true;
      },
      check(g) {
        const left = g.living();
        if (left.length > 1 && left.every((q) => q.space === 'crown')) {
          const score = (q: Player) => q.objects.length + q.gold;
          const best = [...left].sort((a, b) => score(b) - score(a))[0];
          throw new GameOver(best.seat, `所有人都在王冠上，物品和金币最多（${score(best)}）`);
        }
      },
    },
  },

  space: {
    *city_gate(g, p) {
      const list = posters(g);
      const opts: Option[] = [];
      const pr = price(g, p, 1);
      for (const id of uniq(list)) {
        if (p.gold >= pr) opts.push({ v: 'buy:' + id, label: `买下【${cardName(id)}】（${pr} 金币）`, rate: POSTER_SUB[id] ? (bountyValue(p, id) > 1 ? 0.6 : 0.15) : 0.15 });
        if (POSTER_SUB[id] && bountyValue(p, id) > 0) opts.push({ v: 'claim:' + id, label: `领取【${cardName(id)}】的赏金（${bountyValue(p, id)} 金币）`, rate: 0.8 });
      }
      if (!opts.length) return;
      opts.push({ v: 'done', label: '离开通缉榜', rate: 0 });
      let mode = '';
      for (;;) {
        const now = opts.filter((o) => o.v === 'done' || ((!mode || o.v.startsWith(mode)) && posters(g).includes(o.v.split(':')[1]) && (!o.v.startsWith('buy') || p.gold >= price(g, p, 1)) && (!o.v.startsWith('claim') || bountyValue(p, o.v.split(':')[1]) > 0)));
        if (now.length <= 1) return;
        const v = yield* g.ask(p.seat, 'buy', '通缉榜：买下通缉令，或领取榜上通缉令的赏金（二选一）', now);
        if (v === 'done') return;
        const [act, id] = v.split(':');
        mode = act;
        list.splice(list.indexOf(id), 1);
        const c = g.inst(id);
        if (act === 'buy') {
          g.loseGold(p, price(g, p, 1));
          noteAdd(g.s, p, 'bought');
          yield* g.give(p, c);
        } else yield* claimEnemyBounty(g, p, c);
      }
    },
    *town_square(g, p) {
      const st = g.s.spaces[p.space];
      const cands: { sp: string; c: CardInst }[] = [];
      for (const sp of [...CITY_STREETS, ...CITY_SHOPS]) if (sp !== p.space) for (const c of g.s.spaces[sp].cards) if (!c.jailed) cands.push({ sp, c });
      if (!cands.length) yield* drawCards(g, p, 1);
      else {
        const v = yield* g.ask(p.seat, 'target', '市镇广场：把城市里的 1 张牌移到这里', cands.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.sp)}的【${cardName(x.c.id)}】`, rate: CARD[x.c.id].type === 'enemy' ? -0.3 : 0.3 })), { spaces: uniq(cands.map((x) => x.sp)) });
        const pick = cands.find((x) => String(x.c.uid) === v)!;
        removeAt(g, pick.sp, pick.c);
        st.cards.push(pick.c);
        g.log(`【${cardName(pick.c.id)}】被移到了市镇广场`, { card: pick.c.id });
      }
      yield* resolveCards(g, p, { blocked: false });
    },
    *soothsayer(g, p) {
      const need = Math.max(0, fateValue(p) - p.fate);
      const n = yield* pickGold(g, p, need, '占卜师：每付 1 金币恢复 1 点命运，付多少？', (k) => k * 0.2 - 0.1);
      if (n) g.replenishFate(p, n);
    },
    *armoury(g, p) {
      yield* buyAny(g, p, 'armoury');
    },
    *magic_emporium(g, p) {
      yield* buyAny(g, p, 'emporium');
    },
    *stables(g, p) {
      yield* buyAny(g, p, 'stables');
    },
    *menagerie(g, p) {
      const cost = price(g, p, 2 + p.followers.filter(isPet).length);
      if (!g.s.decks.pet?.length) return void g.log('珍兽馆里已经没有宠物了');
      if (isChar(p, 'cat_burglar') && (yield* g.yesNo(p.seat, `珍兽馆：要不要偷一只宠物？（骰 + ${cost} ≤ 智力 ${craft(g.s, p)}）`, '行窃', '不偷', [(craft(g.s, p) - cost - 3.5) / 3, 0]))) {
        yield* burgle(g, p, 'pet', cost, () => g.takeShop('pet'));
        return;
      }
      if (p.gold < cost) return void g.log(`珍兽馆：买一只宠物要 ${cost} 金币，${p.name} 的钱不够`, { seat: p.seat });
      if (!(yield* g.yesNo(p.seat, `珍兽馆：要不要花 ${cost} 金币买一只宠物？`, '买', '不买', [0.5 - cost * 0.08, 0]))) return;
      g.loseGold(p, cost);
      noteAdd(g.s, p, 'bought');
      yield* takeTop(g, p, 'pet', 1);
    },
    *apothecary(g, p) {
      const n = yield* pickGold(g, p, 3, '药剂店：每付 1 金币抽 1 张药水，付多少？', (k) => (k ? 0.35 - k * 0.05 : 0));
      if (!n) return;
      // 作弊秤：付 2 以上退 1
      if (n >= 2 && hasObj(p, 'crooked_scales')) g.gainGold(p, 1);
      yield* takeTop(g, p, 'potion', n);
    },
    *wharf(g, p) {
      if (p.gold < 1) return void g.log(`码头：坐船要 1 金币，${p.name} 的钱不够`, { seat: p.seat });
      if (!(yield* g.yesNo(p.seat, '码头：要不要付 1 金币坐船？下回合改为去外域或中域任意一格', '坐船', '不坐', [0.4, 0]))) return;
      g.loseGold(p, 1);
      p.next = 'wharf';
      g.log(`船夫答应下回合送 ${p.name} 出城`, { seat: p.seat });
    },
    *rogues_guild(g, p) {
      const opts: Option[] = [{ v: 'chaplain', label: p.align === 'neutral' ? '无赖牧师：变为善良或邪恶' : '无赖牧师：变为中立', rate: -0.2 }];
      if (p.align === 'neutral') opts.push({ v: 'master', label: '公会会长（掷骰：5 得 1 金币，6 得 2 金币）', rate: 0.3 });
      const v = yield* g.ask(p.seat, 'choice', '无赖公会：拜访谁？', opts);
      if (v === 'chaplain') {
        if (p.align !== 'neutral') g.setAlign(p, 'neutral');
        else g.setAlign(p, (yield* g.ask(p.seat, 'choice', '变为哪个阵营？', [{ v: 'good', label: '善良', rate: 0.1 }, { v: 'evil', label: '邪恶', rate: 0.1 }])) as Alignment);
        return;
      }
      const [d] = yield* g.roll(p, 1, '公会会长', { rate: (x) => (x[0] >= 5 ? 1 : -0.2) });
      if (d >= 5) g.gainGold(p, d - 4);
      else g.log(`公会会长没理 ${p.name}`);
    },
    *sorcerer(g, p) {
      const room = spellLimit(g.s, p) - p.spells.length;
      const opts: Option[] = [{ v: 'none', label: '不买也不卖', rate: 0 }];
      if (p.spells.length) opts.push({ v: 'sell', label: '卖法术（每个 1 金币）', rate: -0.3 });
      if (room > 0 && p.gold >= price(g, p, 2)) opts.push({ v: 'buy', label: `买法术（每个 ${price(g, p, 2)} 金币）`, rate: 0.5 });
      const v = yield* g.ask(p.seat, 'choice', '术士：买还是卖法术？', opts);
      if (v === 'sell') {
        for (;;) {
          if (!p.spells.length) return;
          const pick = yield* g.ask(p.seat, 'choice', '卖掉哪个法术？', [{ v: 'done', label: '不卖了', rate: 0 }, ...p.spells.map((c) => ({ v: String(c.uid), label: `卖掉【${cardName(c.id)}】`, rate: -0.3 }))]);
          if (pick === 'done') return;
          const c = p.spells.find((x) => String(x.uid) === pick)!;
          p.spells = p.spells.filter((x) => x !== c);
          g.discard(c);
          g.gainGold(p, 1);
        }
      }
      if (v === 'buy') {
        while (p.spells.length < spellLimit(g.s, p) && p.gold >= price(g, p, 2)) {
          if (!(yield* g.yesNo(p.seat, `要不要花 ${price(g, p, 2)} 金币买 1 个法术？`, '买', '不买了', [0.4, 0]))) return;
          g.loseGold(p, price(g, p, 2));
          noteAdd(g.s, p, 'bought');
          yield* g.gainSpell(p, 1);
        }
      }
    },
    *academy(g, p) {
      const total = p.trophies.reduce((a, t) => a + enemyValue(t), 0);
      if (total < 7) return void g.log(`学院：${p.name} 的战利品不到 7 点（只有 ${total} 点）`, { seat: p.seat });
      const v = yield* g.ask(p.seat, 'choice', '学院：弃掉 7 点战利品，获得 1 点力量或智力', [
        { v: 'none', label: '不训练', rate: 0 },
        { v: 'str', label: '力量 +1', rate: 0.6 },
        { v: 'craft', label: '智力 +1', rate: 0.6 },
      ]);
      if (v === 'none') return;
      // 挑一组总和 ≥ 7、浪费最少的战利品
      const sorted = [...p.trophies].sort((a, b) => enemyValue(b) - enemyValue(a));
      let sum = 0;
      const pay: CardInst[] = [];
      for (const t of sorted) {
        if (sum >= 7) break;
        if (sum + enemyValue(t) > 7 && sorted.some((x) => !pay.includes(x) && x !== t && sum + enemyValue(x) >= 7 && enemyValue(x) < enemyValue(t))) continue;
        pay.push(t);
        sum += enemyValue(t);
      }
      for (const t of pay) {
        p.trophies = p.trophies.filter((x) => x !== t);
        g.discard(t);
      }
      if (v === 'str') g.gainStr(p, 1);
      else yield* g.gainCraft(p, 1);
    },
    *high_temple(g, p) {
      const n = yield* pickGold(g, p, 3, '大神殿：每付 1 金币掷 1 颗骰祈祷，付多少？（1–3 失去全部金币……16–18 获得护符）', (k) => [0, -0.2, 0.3, 0.4][k]);
      if (n) yield* templePrayer(g, p, n);
    },
    *jail() {
      // 只能被投入，不会走进来
    },
  },

  enemy: {
    city_watch: LAW,
    night_guard: LAW,
    bravo: {
      *onDefeat(g, p) {
        g.loseGold(p, 1);
      },
      *onKill(g, p, c) {
        g.gainGold(p, 1);
        yield* keepTrophy(g, p, c, false);
      },
    },
    clockwork_cabinet: {
      *onKill(g, p, c) {
        if (yield* killChoice(g, p, c, '把发条柜收为随从（多带 4 件物品），还是留作战利品？', '收为随从', 0.4)) {
          p.followers.push(c);
          g.log(`${p.name} 收下了【发条柜】`, { seat: p.seat, card: c.id });
        } else yield* keepTrophy(g, p, c, false);
      },
    },
    clockwork_dragon: {
      *onKill(g, p, c) {
        if (g.talismanLeft(p) && (yield* killChoice(g, p, c, '击毁了发条龙：要不要拿 1 张护符代替战利品？', '拿护符', p.objects.some((o) => kindOf(o.id) === 'talisman') ? 0 : 0.9))) {
          g.discard(c);
          const t = g.takeTalisman();
          if (t) yield* g.give(p, t);
        } else yield* keepTrophy(g, p, c, false);
      },
    },
    feral_pet: {
      *onKill(g, p, c) {
        if (g.s.decks.pet?.length && (yield* killChoice(g, p, c, '驯服野宠：要不要弃掉它，免费换 1 只宠物？', '要宠物', 0.5))) {
          g.discard(c);
          yield* takeTop(g, p, 'pet', 1);
        } else yield* keepTrophy(g, p, c, false);
      },
    },
    sneakthief: {
      *onKill(g, p, c) {
        const qs = g.others(p).filter((q) => q.objects.some((o) => !protectedObj(o)));
        if (qs.length && (yield* killChoice(g, p, c, '潜行贼：要不要弃掉他，从另一名角色那里拿 1 件物品？', '拿物品', 0.5))) {
          g.discard(c);
          const opts = qs.flatMap((q) => q.objects.filter((o) => !protectedObj(o)).map((o) => ({ v: `${q.seat}:${o.uid}`, label: `${q.name} 的【${cardName(o.id)}】`, rate: itemValue(g, p, o) })));
          const [seat, uid] = (yield* g.ask(p.seat, 'take', '拿走哪件？', opts)).split(':');
          const q = g.p(Number(seat));
          yield* g.takeFrom(p, q, q.objects.find((x) => String(x.uid) === uid)!);
        } else yield* keepTrophy(g, p, c, true);
      },
    },
    heretic_priest: {
      *onDefeat(g, p) {
        yield* templePrayer(g, p, 1);
      },
    },
    air_elemental: {
      *onDefeat(g, p) {
        const d = g.d6();
        const to = cw(p.space, d);
        g.log(`狂风把 ${p.name} 吹走了 ${d} 格`, { kind: 'roll', dice: [d], seat: p.seat });
        g.moveTo(p, to, '被吹');
        throw new EndTurn('被风吹走');
      },
    },
    water_elemental: {
      *onDefeat(g, p) {
        const list = p.followers.filter((f) => !f.raised && !f.charmed && f.id !== 'cursed_by_a_hag');
        if (!list.length) return;
        const f = list[g.rand(list.length)];
        const d = g.d6();
        const to = cw(p.space, d);
        p.followers = p.followers.filter((x) => x !== f);
        g.s.spaces[to].cards.push(f);
        g.log(`【${cardName(f.id)}】被洪水冲到了${spaceName(to)}`, { kind: 'loss', seat: p.seat, dice: [d] });
        yield* g.fixObjects(p);
      },
    },
  },

  onDraw: {
    *fire_elemental(g, p, c) {
      const st = g.s.spaces[p.space];
      for (const x of st.cards.filter((y) => y !== c && !y.jailed)) {
        removeAt(g, p.space, x);
        g.discard(x);
        g.log(`烈焰吞没了【${cardName(x.id)}】`, { card: x.id });
      }
      return false;
    },
    *gremlin(g, p, c) {
      g.log(`${p.name} 被小精怪缠上了`, { kind: 'warn', seat: p.seat, card: c.id });
      p.followers.push(c);
      return true;
    },
  },

  // ---------------- 事件 ----------------
  event: {
    *charity(g, p) {
      const ls = g.living();
      const max = Math.max(...ls.map((q) => q.gold));
      const min = Math.min(...ls.map((q) => q.gold));
      if (max === min) return void g.log('大家的金币一样多，用不着施舍');
      const pickOne = function* (list: Player[], why: string, rate: (q: Player) => number) {
        if (list.length === 1) return list[0];
        return g.p(Number(yield* g.ask(p.seat, 'target', why, list.map((q) => ({ v: String(q.seat), label: q.name, rate: rate(q) })))));
      };
      const rich = yield* pickOne(ls.filter((q) => q.gold === max), '谁来施舍？', (q) => (q === p ? -1 : 0.2));
      const poor = yield* pickOne(ls.filter((q) => q.gold === min), '施舍给谁？', (q) => (q === p ? 1 : 0));
      rich.gold--;
      poor.gold++;
      g.log(`${rich.name} 施舍给 ${poor.name} 1 金币`, { seat: rich.seat });
    },
    *city_patrol(g, p) {
      // 本区域：通常在城里；流动集市把城市牌洗进冒险牌堆后也可能在外域 / 中域抽到
      for (const sp of regionSpaces(p.space)) {
        const st = g.s.spaces[sp];
        if (!st) continue;
        for (const c of st.cards.filter((x) => !x.jailed)) {
          st.cards = st.cards.filter((x) => x !== c);
          g.discard(c);
        }
      }
      g.log('城市巡逻队清扫了这一区域：所有正面朝上的牌都被弃掉了', { kind: 'warn' });
    },
    *corrupt_sheriff(g, p) {
      const bribe = yield* pickGold(g, p, 3, '贪腐警长：付多少金币贿赂他？（每 1 金币掷骰 +1）', (k) => k * 0.15);
      const [d] = yield* g.roll(p, 1, '贪腐警长', { rate: (x) => (x[0] + bribe <= 2 ? -1 : x[0] + bribe >= 5 ? 0.5 : 0) });
      const r = d + bribe;
      if (r <= 2) yield* toJail(g, p, '被警长抓了');
      else if (r <= 4) g.log(`警长放过了 ${p.name}`);
      else {
        const qs = g.living().filter((q) => q.space !== CITY_JAIL && q.space !== 'crown');
        const v = yield* g.ask(p.seat, 'target', '警长听你的：把谁关进监狱？', qs.map((q) => ({ v: String(q.seat), label: q === p ? '自己' : q.name, rate: q === p ? -1 : 0.5 })));
        yield* toJail(g, g.p(Number(v)), '被警长抓了');
      }
    },
    *crowded_streets(g) {
      startTimed(g, 'crowded');
      g.log('接下来两轮，街道格都补满 3 张牌', { kind: 'warn' });
    },
    *discount_day(g) {
      startTimed(g, 'discountDay');
      g.log('接下来两轮，在商店买东西都少付 1 金币（最少付 1 金币）', { kind: 'warn' });
    },
    *drunken_revelry(g) {
      const lowest = rollOff(g, g.living(), 'low');
      g.log(`${lowest.name} 喝得最醉`, { kind: 'warn', seat: lowest.seat });
      yield* toJail(g, lowest, '酒后闹事');
    },
    *festival(g, p) {
      startTimed(g, 'festival');
      g.s.ext.festivalRegion = regionOf(p.space);
      g.log(`节日庆典：接下来两轮，${regionName(p.space)}的角色每回合只能走 1 格`, { kind: 'warn' });
    },
    *free_samples(g, p) {
      yield* takeTop(g, p, 'potion', 3);
    },
    *grumpy_wizard(g, p) {
      const seats = g.s.players.length;
      let nx = g.p((p.seat + 1) % seats);
      for (let k = 2; !alive(nx) && k <= seats; k++) nx = g.p((p.seat + k) % seats);
      for (let i = 0; i < 40; i++) {
        const c = g.drawSpellCard();
        if (!c) return;
        g.log(`暴躁巫师翻出【${cardName(c.id)}】`, { kind: 'card', card: c.id });
        g.discard(c);
        const def = REG.spell[c.id];
        if (kindOf(c.id) === 'random') return yield* randomEffect(g, p);
        if (kindOf(c.id) === 'nullify') return yield* nullifyEffect(g, p);
        if (kindOf(c.id) === 'healing') return void g.heal(p);
        if (kindOf(c.id) === 'immobility') {
          g.log(`${p.name} 被定住了`, { kind: 'warn', seat: p.seat });
          throw new EndTurn('定身');
        }
        // 对你起不了作用的法术（如你没有能粉碎的物品时的粉碎术）不算“可以对角色施放”，继续翻
        if (def?.castOn && (!def.usable || def.usable(g, nx, p))) {
          if ((yield* def.castOn(g, nx, p, c)) && p.seat === g.s.active) throw new EndTurn(cardName(c.id));
          return;
        }
      }
    },
    *lost(g, p, c, rest) {
      void c;
      p.next = 'teleport';
      g.log(`${p.name} 问到了路，下次移动可以传送到城里任意一格`, { seat: p.seat });
      yield* missTurn(g, p, rest);
    },
    *lottery(g) {
      const top = rollOff(g, g.living(), 'high');
      const d = (g.s.ext.lastRollOff as number) ?? 1;
      g.log(`${top.name} 中了彩票`, { kind: 'gain', seat: top.seat });
      g.gainGold(top, d);
    },
    *loyal_companion(g, p) {
      yield* takeTop(g, p, 'pet', 1);
    },
    *taxation(g, p) {
      const [d] = yield* g.roll(p, 1, '征税', {});
      const a: Alignment = d <= 2 ? 'good' : d <= 4 ? 'neutral' : 'evil';
      g.log(`向所有${ALIGN_ZH[a]}角色征收 2 金币`, { kind: 'warn' });
      const list = g.living().filter((q) => q.align === a);
      // 当前角色最后处理：入狱会结束回合
      list.sort((x, y) => (x === p ? 1 : 0) - (y === p ? 1 : 0));
      for (const q of list) {
        // 付不起就入狱（原文没有要求先交出剩下的金币）
        if (q.gold >= 2) g.loseGold(q, 2);
        else yield* toJail(g, q, '交不起税');
      }
    },
    *trading_day(g, p) {
      const n = g.s.players.length;
      for (let k = 0; k < n; k++) {
        const q = g.p((p.seat + k) % n);
        if (!alive(q) || regionOf(q.space) !== regionOf(p.space) || q.space === CITY_JAIL) continue;
        const c = yield* takeFromAnyShop(g, q, '交易日：要不要从任意商店牌堆买 1 张？', true);
        if (c) yield* g.give(q, c);
      }
    },
    *travelling_bazaar(g) {
      const all: string[] = [];
      for (const sp of CITY_STREETS) {
        const st = g.s.spaces[sp];
        for (const c of st.cards.filter((x) => !x.jailed)) {
          st.cards = st.cards.filter((x) => x !== c);
          // 牌上放着的东西归还原处
          for (const o of c.on ?? []) g.discard(o);
          if (kindOf(c.id) === 'wanted_list' && c.held) for (const id of c.held) (g.s.decks.wanted ??= []).unshift(id);
          all.push(c.id);
        }
      }
      shuffle(g.s, all);
      g.s.adventure.push(...all);
      g.log(`流动集市带走了街上的 ${all.length} 张牌，它们被放到了冒险牌堆顶`, { kind: 'warn' });
    },
  },

  // ---------------- 怪客 ----------------
  stranger: {
    *assassin_c(g, p, c) {
      const qs = g.others(p).filter((q) => q.space !== 'crown');
      if (!qs.length) return;
      const n = yield* pickGold(g, p, 3, '刺客：付多少金币？（每付 1 金币，目标失去 1 条生命）', (k) => k * 0.1);
      if (!n) return;
      const t = g.p(Number(yield* g.ask(p.seat, 'target', '刺杀谁？', qs.map((q) => ({ v: String(q.seat), label: `${q.name}（${q.lives} 条生命）`, rate: (n - q.lives + 1) / 3 })))));
      discardHere(g, p, c);
      yield* g.loseLife(t, n, '刺客');
    },
    *barterer(g, p, c) {
      const mine = p.objects.filter((o) => !protectedObj(o));
      const stock = uniq([...(g.s.decks.armoury ?? []), ...(g.s.decks.emporium ?? [])]);
      if (!mine.length || !stock.length) return;
      const give = yield* g.ask(p.seat, 'choice', '以物易物：要不要交出 1 件物品，换军械库或魔法商行的 1 件？', [{ v: 'none', label: '不换', rate: 0 }, ...mine.map((o) => ({ v: String(o.uid), label: `交出【${cardName(o.id)}】`, rate: 0.3 - itemValue(g, p, o) }))]);
      if (give === 'none') return;
      const want = yield* g.ask(p.seat, 'take', '换哪件？', stock.map((id) => ({ v: id, label: cardName(id), rate: itemValue(g, p, { uid: 0, id }) })));
      dropObj(g, p, mine.find((o) => String(o.uid) === give)!);
      discardHere(g, p, c);
      const deck = g.s.decks.armoury?.includes(want) ? 'armoury' : 'emporium';
      const it = g.takeShop(deck, want);
      if (it) yield* g.give(p, it);
    },
    *beggar_king(g, p, c) {
      const n = yield* pickGold(g, p, 3, '乞丐王：施舍多少金币？（每 1 金币掷骰 +1）', (k) => [0, 0.2, 0.3, 0.2][k]);
      const [d] = yield* g.roll(p, 1, '乞丐王', { rate: (x) => (x[0] + n <= 2 ? -1 : x[0] + n >= 5 ? 1 : 0) });
      const r = d + n;
      if (r <= 2) {
        g.log(`乞丐王诅咒 ${p.name} 太吝啬`, { kind: 'warn', seat: p.seat });
        g.toadify(p);
        p.toad = 1;
        throw new EndTurn('变成蟾蜍');
      }
      if (r <= 4) return void g.log(`乞丐王感谢 ${p.name} 的慷慨`);
      discardHere(g, p, c);
      for (const q of g.others(p)) {
        const list = q.objects.filter((o) => !protectedObj(o));
        if (!list.length) continue;
        const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(q.seat, 'drop', `乞丐王：交给 ${p.name} 哪件物品？`, list.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemValue(g, q, o) })));
        const o = list.find((x) => String(x.uid) === v)!;
        q.objects = q.objects.filter((x) => x !== o);
        yield* g.give(p, o);
        yield* g.fixSpells(q);
      }
    },
    *cutpurse(g, p, c) {
      const cr = craft(g.s, p);
      const [d] = yield* g.roll(p, 1, '扒手', { rate: (x) => (x[0] < cr ? 1 : -1) });
      if (d >= cr) {
        g.log(`${p.name} 的钱包被扒了`, { seat: p.seat });
        g.loseGold(p, 1);
      } else {
        g.gainGold(p, cr - d);
        discardHere(g, p, c);
      }
    },
    *dung_sweeper(g, p, c) {
      if (!(yield* g.yesNo(p.seat, '清粪工：要不要接这份活？（获得 3 金币，但失去下一回合）', '接活', '不干', [0.3, 0]))) return;
      discardHere(g, p, c);
      g.gainGold(p, 3);
      p.miss++;
      g.log(`${p.name} 下回合要去掏粪`, { seat: p.seat });
    },
    *grifter(g, p, c) {
      const [d] = yield* g.roll(p, 1, '骗子', { rate: (x) => (x[0] >= 5 ? 1 : -0.5) });
      if (d <= 2) {
        const list = p.objects.filter((o) => !protectedObj(o));
        if (!list.length) return void g.log('骗子什么也没骗到');
        const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(p.seat, 'drop', '骗子：被骗走哪件物品？', list.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemValue(g, p, o) })));
        const o = list.find((x) => String(x.uid) === v)!;
        p.objects = p.objects.filter((x) => x !== o);
        (c.on ??= []).push(o);
        g.log(`【${cardName(o.id)}】被骗子骗走了`, { kind: 'loss', seat: p.seat });
        yield* g.fixSpells(p);
      } else if (d <= 4) {
        if (p.gold > 0) {
          p.gold--;
          c.n = (c.n ?? 0) + 1;
          g.log(`${p.name} 被骗子骗走 1 金币`, { kind: 'loss', seat: p.seat });
        }
      } else {
        g.log(`${p.name} 识破了骗子，拿回了他手里的一切`, { kind: 'gain', seat: p.seat });
        if (c.n) g.gainGold(p, c.n);
        c.n = 0;
        // 物品逐件从骗子牌上取回（牌先留在格上，免得物品悬空）
        while (c.on?.length) yield* g.give(p, c.on.shift()!);
        removeAt(g, p.space, c);
        g.discard(c);
      }
    },
    *madcap(g, p) {
      const [d] = yield* g.roll(p, 1, '疯子', {});
      const a: Alignment = d <= 2 ? 'evil' : d <= 4 ? 'neutral' : 'good';
      if (a === p.align) {
        g.log(`${p.name} 本来就是${ALIGN_ZH[a]}阵营：这回合结束后再来一个回合`, { kind: 'warn', seat: p.seat });
        g.s.extraTurns++;
      } else {
        p.alignTurn = -1;
        g.setAlign(p, a);
      }
    },
    *philosopher_c(g, p, c) {
      if (p.gold < 1 || !(yield* g.yesNo(p.seat, '哲学家：要不要付 1 金币、失去一回合，换 1 点智力？', '求教', '算了', [0.4, 0]))) return;
      discardHere(g, p, c);
      g.loseGold(p, 1);
      yield* g.gainCraft(p, 1);
      p.miss++;
    },
    *weapon_master(g, p, c) {
      if (p.gold < 1 || !(yield* g.yesNo(p.seat, '武器大师：要不要付 1 金币、失去一回合，换 1 点力量？', '拜师', '算了', [0.4, 0]))) return;
      discardHere(g, p, c);
      g.loseGold(p, 1);
      g.gainStr(p, 1);
      p.miss++;
    },
    *pied_piper(g, p, c) {
      const dice = [g.d6(), g.d6()];
      const n = dice[0] + dice[1];
      let sp = p.space;
      const herd: CardInst[] = [];
      removeAt(g, p.space, c);
      for (let i = 0; i < n; i++) {
        sp = next1(sp);
        const st = g.s.spaces[sp];
        for (const e of st.cards.filter((x) => CARD[x.id]?.type === 'enemy')) {
          st.cards = st.cards.filter((x) => x !== e);
          herd.push(e);
        }
      }
      g.s.spaces[sp].cards.push(c, ...herd);
      g.log(`花衣魔笛手走了 ${n} 格到${spaceName(sp)}${herd.length ? `，带走了${herd.map((x) => `【${cardName(x.id)}】`).join('、')}` : ''}`, { kind: 'roll', dice, space: sp });
    },
    *racketeer(g, p, c) {
      const cr = craft(g.s, p);
      const [d] = yield* g.roll(p, 1, '敲诈者', { rate: (x) => (x[0] < cr ? 1 : -1) });
      if (d >= cr) {
        const list = p.objects.filter((o) => !protectedObj(o));
        if (!list.length) return;
        const v = yield* g.ask(p.seat, 'drop', '敲诈者：弃掉哪件物品？', list.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemValue(g, p, o) })));
        dropObj(g, p, list.find((o) => String(o.uid) === v)!);
        yield* g.fixSpells(p);
      } else {
        discardHere(g, p, c);
        const it = yield* takeFromAnyShop(g, p, '敲诈者：从任意商店牌堆免费拿 1 张', false);
        if (it) yield* g.give(p, it);
      }
    },
    *shady_dealer(g, p, c) {
      g.loseGold(p, 1);
      for (;;) {
        const [d] = yield* g.roll(p, 1, '可疑商贩', { rate: (x) => (x[0] >= 4 ? 1 : -0.3) });
        if (d >= 4) {
          discardHere(g, p, c);
          const t = g.takeTalisman();
          if (t) yield* g.give(p, t);
          else g.log('护符已经发完了');
          return;
        }
        if (p.gold < 1 || !(yield* g.yesNo(p.seat, '可疑商贩：要不要再付 1 金币重掷？', '再来', '算了', [0.2, 0]))) return;
        g.loseGold(p, 1);
      }
    },
    *spendthrift(g, p, c) {
      if (c.n === undefined) {
        const dice = [g.d6(), g.d6()];
        c.n = dice[0] + dice[1];
        g.log(`挥金者掏出了 ${c.n} 金币`, { kind: 'roll', dice });
      }
      const k = Math.min(2, c.n);
      c.n -= k;
      g.gainGold(p, k);
      if (c.n <= 0) {
        g.log('挥金者的钱被拿光了');
        discardHere(g, p, c);
      }
    },
    *street_sage(g, p) {
      if (g.s.ext[`sage${p.seat}`]) return void g.log(`${p.name} 手里已经有一张街头智者给的牌了`, { seat: p.seat });
      // 先看牌堆顶 3 张再选（牌不离开牌堆，选完才取出）
      const deck = g.s.decks.city ?? [];
      if (deck.length < 3 && g.s.cityDiscard.length) {
        g.s.decks.city = [...shuffle(g.s, g.s.cityDiscard), ...deck];
        g.s.cityDiscard = [];
      }
      const top = (g.s.decks.city ?? []).slice(-3);
      if (!top.length) return;
      const v = Number(yield* g.ask(p.seat, 'choice', '街头智者：留下哪张城市牌？（面朝下，之后可以放回牌堆顶；其余弃掉）', top.map((id, i) => ({ v: String(i), label: cardName(id), rate: CARD[id].type === 'enemy' ? -0.2 : 0.3 }))));
      const d = g.s.decks.city!;
      d.splice(d.length - top.length, top.length);
      top.forEach((id, i) => {
        if (i === v) g.s.ext[`sage${p.seat}`] = id;
        else g.s.cityDiscard.push(id);
      });
      g.log(`${p.name} 收下了一张暗置的城市牌`, { seat: p.seat });
    },
    *temporal_mage(g, p, c) {
      if (p.gold < 3 || !(yield* g.yesNo(p.seat, '时间法师：要不要付 3 金币，连着行动三个回合？', '付 3 金币', '算了', [0.6, 0]))) return;
      discardHere(g, p, c);
      g.loseGold(p, 3);
      g.s.extraTurns += 2;
      g.log(`${p.name} 将连着行动三个回合`, { kind: 'warn', seat: p.seat });
    },
  },

  // ---------------- 地点 ----------------
  place: {
    *assassins_conclave(g, p, c) {
      if (p.gold < 1) return;
      const all: { sp: string; e: CardInst }[] = [];
      for (const [sp, st] of Object.entries(g.s.spaces)) for (const e of st.cards) if (CARD[e.id]?.type === 'enemy' && !e.jailed) all.push({ sp, e });
      if (!all.length) return;
      const v = yield* g.ask(p.seat, 'choice', '刺客集会所：要不要付 1 金币，把任意一个敌人收作战利品？', [{ v: 'none', label: '不用', rate: 0 }, ...all.map((x) => ({ v: String(x.e.uid), label: `${spaceName(x.sp)}的【${cardName(x.e.id)}】（${enemyValue(x.e)}）`, rate: enemyValue(x.e) / 8 }))]);
      const pick = all.find((x) => String(x.e.uid) === v);
      if (!pick) return;
      g.loseGold(p, 1);
      discardHere(g, p, c);
      removeAt(g, pick.sp, pick.e);
      p.trophies.push(pick.e);
      g.log(`${p.name} 买下了【${cardName(pick.e.id)}】的人头`, { kind: 'gain', seat: p.seat });
    },
    *black_market(g, p, c) {
      if (p.gold < 1 || !(yield* g.yesNo(p.seat, '黑市：要不要付 1 金币，从任意商店牌堆拿 1 张？（掷出 1–3 会被没收，还要坐牢）', '买', '不买', [0.2, 0]))) return;
      g.loseGold(p, 1);
      discardHere(g, p, c);
      const it = yield* takeFromAnyShop(g, p, '黑市：挑 1 张', false);
      if (!it) return;
      yield* g.give(p, it);
      const [d] = yield* g.roll(p, 1, '黑市', { rate: (x) => (x[0] >= 4 ? 1 : -1) });
      if (d <= 3) {
        // 生魂替身：没收和坐牢是同一个效果，身上的东西被没收时问一次
        if ((p.objects.includes(it) || p.followers.includes(it)) && (yield* g.fetchSave(p, `【${cardName(it.id)}】被没收并坐牢`, cardWorth(it) + 1))) return;
        // 没收：从身上或格上拿走
        if (p.objects.includes(it) || p.followers.includes(it)) yield* g.discardOwn(p, it, '黑市没收');
        else if (g.s.spaces[p.space].cards.includes(it)) discardHere(g, p, it);
        yield* toJail(g, p, '黑市交易被抓');
      }
    },
    *cutbacks(g, p, c) {
      let n = 0;
      for (;;) {
        const list = p.followers.filter((f) => !f.raised && !f.charmed && f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist');
        if (!list.length) break;
        const v = yield* g.ask(p.seat, 'choice', '裁员：辞退随从，每名换 1 金币。辞退谁？', [{ v: 'done', label: '不裁了', rate: 0 }, ...list.map((f) => ({ v: String(f.uid), label: `辞退【${cardName(f.id)}】`, rate: -0.4 }))]);
        if (v === 'done') break;
        yield* g.loseFollower(p, list.find((f) => String(f.uid) === v)!, '裁员');
        g.gainGold(p, 1);
        n++;
      }
      if (n) {
        discardHere(g, p, c);
        yield* g.fixObjects(p);
        yield* g.fixSpells(p);
      }
    },
    *den_of_thieves(g, p, c) {
      if (p.gold < 1) return;
      const opts = g.others(p).flatMap((q) => q.objects.filter((o) => !protectedObj(o)).map((o) => ({ v: `${q.seat}:${o.uid}`, label: `${q.name} 的【${cardName(o.id)}】`, rate: itemValue(g, p, o) - 0.2 })));
      if (!opts.length) return;
      const v = yield* g.ask(p.seat, 'take', '贼窝：要不要付 1 金币，偷另一名角色的 1 件物品？', [{ v: 'none', label: '不偷', rate: 0 }, ...opts]);
      if (v === 'none') return;
      g.loseGold(p, 1);
      discardHere(g, p, c);
      const [seat, uid] = v.split(':');
      const q = g.p(Number(seat));
      yield* g.takeFrom(p, q, q.objects.find((x) => String(x.uid) === uid)!);
    },
    *gambling_hall(g, p, c) {
      if (p.gold < 1 || !(yield* g.yesNo(p.seat, '赌场：要不要付 1 金币赌一把？', '赌', '不赌', [p.gold <= 2 ? 0.2 : -0.1, 0]))) return;
      g.loseGold(p, 1);
      const [d] = yield* g.roll(p, 1, '赌场', { rate: (x) => [0, -1, -0.6, -0.2, 0.2, 0.6, 1][x[0]] });
      if (d === 1) g.loseGold(p, p.gold);
      else if (d === 2) g.loseGold(p, 3);
      else if (d === 3) g.loseGold(p, 1);
      else if (d === 4) g.gainGold(p, 1);
      else if (d === 5) g.gainGold(p, 3);
      else {
        g.gainGold(p, 6);
        discardHere(g, p, c);
      }
    },
    *merchants_quarter(g, p, c) {
      const ids = Object.keys(g.s.purchase).filter((id) => g.s.purchase[id] > 0 && canOwn(p, id));
      const pr = price(g, p, 1);
      if (!ids.length || p.gold < pr) return;
      if (isChar(p, 'cat_burglar') && (yield* g.yesNo(p.seat, `商人区：要不要偷一件购买牌？（骰 + 1 ≤ 智力 ${craft(g.s, p)}）`, '行窃', '照常购买', [(craft(g.s, p) - 4.5) / 3, 0]))) {
        const id = yield* g.ask(p.seat, 'take', '偷哪件？', ids.map((x) => ({ v: x, label: cardName(x), rate: itemValue(g, p, { uid: 0, id: x }) })));
        discardHere(g, p, c);
        yield* burgle(g, p, id, 1, () => g.takePurchase(id));
        return;
      }
      const v = yield* g.ask(p.seat, 'buy', `商人区：花 ${pr} 金币买一件购买牌，买哪件？`, [{ v: 'none', label: '不买', rate: 0 }, ...ids.map((x) => ({ v: x, label: cardName(x), rate: itemValue(g, p, { uid: 0, id: x }) - 0.15 }))]);
      if (v === 'none') return;
      g.loseGold(p, pr);
      noteAdd(g.s, p, 'bought');
      discardHere(g, p, c);
      const it = g.takePurchase(v);
      if (it) yield* g.give(p, it);
    },
    *pantheon(g, p, c) {
      const opts: Option[] = [{ v: 'none', label: '不改', rate: 0 }];
      for (const a of ['good', 'neutral', 'evil'] as const) if (a !== p.align) opts.push({ v: a, label: `改为${ALIGN_ZH[a]}`, rate: -0.3 });
      const v = yield* g.ask(p.seat, 'choice', '万神殿：要不要改变阵营？', opts);
      if (v === 'none') return;
      p.alignTurn = -1;
      if (!g.setAlign(p, v as Alignment)) return;
      const chosen = new Set(c.held ?? []);
      chosen.add(v);
      c.held = [...chosen];
      if (chosen.size >= 3) {
        g.log('三种阵营都有人选过了，万神殿倒塌了');
        discardHere(g, p, c);
      }
    },
    *pawnshop(g, p, c) {
      for (;;) {
        const opts: Option[] = [{ v: 'done', label: '离开当铺', rate: 0 }];
        for (const o of p.objects.filter((x) => !protectedObj(x))) opts.push({ v: 'sell:' + o.uid, label: `当掉【${cardName(o.id)}】换 1 金币`, rate: kindOf(o.id) === 'talisman' ? -1 : -0.4 });
        if (p.gold >= scales(p, 2)) for (const o of c.on ?? []) if (canOwn(p, o.id)) opts.push({ v: 'buy:' + o.uid, label: `花 ${scales(p, 2)} 金币赎买【${cardName(o.id)}】`, rate: itemValue(g, p, o) - 0.3 });
        const v = yield* g.ask(p.seat, 'buy', '当铺：当掉物品（每件 1 金币），或买下柜台上的物品（每件 2 金币）', opts);
        if (v === 'done') return;
        const [act, uid] = v.split(':');
        if (act === 'sell') {
          const o = p.objects.find((x) => String(x.uid) === uid)!;
          p.objects = p.objects.filter((x) => x !== o);
          (c.on ??= []).push(o);
          g.gainGold(p, 1);
          yield* g.fixSpells(p);
        } else {
          const o = c.on!.find((x) => String(x.uid) === uid)!;
          c.on = c.on!.filter((x) => x !== o);
          g.loseGold(p, scales(p, 2));
          yield* g.give(p, o);
        }
      }
    },
    *rune_gate_c(g, p) {
      g.s.ext[`runegate${p.seat}`] = true;
      g.log(`${p.name} 下回合可以传送到另一扇符文门或任意符文格`, { seat: p.seat });
    },
    *shortcut(g, p, c) {
      if (!(yield* g.yesNo(p.seat, '捷径：要不要马上移到任意一家商店？', '走捷径', '不走', [0.3, 0]))) return;
      const to = yield* pickSpace(g, p, CITY_SHOPS, '去哪家商店？');
      discardHere(g, p, c);
      g.moveTo(p, to, '抄近路');
      throw new Moved(true);
    },
    *six_fates_inn(g, p) {
      const opts: Option[] = [{ v: 'tavern', label: '像在酒馆一样掷骰', rate: 0.1 }, { v: 'none', label: '离开', rate: 0 }];
      if (p.gold >= 1 && g.s.purchase.p_water_bottle > 0) opts.push({ v: 'water', label: '花 1 金币买一个水壶', rate: hasObj(p, 'water_bottle') ? -0.5 : 0.1 });
      const v = yield* g.ask(p.seat, 'choice', '六命旅店：做点什么？', opts);
      if (v === 'tavern') yield* spaceEffect(g, p, 'tavern');
      else if (v === 'water') {
        const it = g.takePurchase('p_water_bottle');
        if (it) {
          g.loseGold(p, 1);
          yield* g.give(p, it);
        }
      }
    },
    *wanted_list(g, p, c) {
      if (!c.held) {
        c.held = [];
        for (let i = 0; i < 4; i++) {
          const x = g.takeShop('wanted');
          if (x) c.held.push(x.id);
        }
      }
      if (!c.held.length) return void discardHere(g, p, c);
      const v = yield* g.ask(p.seat, 'take', '通缉名单：要不要拿 1 张通缉令？', [{ v: 'none', label: '不拿', rate: 0 }, ...uniq(c.held).map((id) => ({ v: id, label: cardName(id), rate: POSTER_SUB[id] && bountyValue(p, id) ? 0.6 : 0.2 }))]);
      if (v === 'none') return;
      c.held.splice(c.held.indexOf(v), 1);
      if (!c.held.length) discardHere(g, p, c);
      yield* g.give(p, g.inst(v));
    },
    *wishing_well(g, p, c) {
      if (p.gold < 1 || !(yield* g.yesNo(p.seat, `许愿井：要不要付 1 金币许个愿？（掷骰 + 命运 ${p.fate}）`, '许愿', '算了', [0.3, 0]))) return;
      g.loseGold(p, 1);
      const [d] = yield* g.roll(p, 1, '许愿井', { rate: (x) => (x[0] + p.fate >= 7 ? 1 : x[0] + p.fate >= 4 ? 0.4 : -0.4) });
      const r = d + p.fate;
      if (r <= 3) g.log('井里没有回音');
      else if (r <= 6) g.gainFate(p, 1);
      else {
        discardHere(g, p, c);
        const it = yield* takeFromAnyShop(g, p, '许愿井：从任意商店牌堆免费拿 1 张', false);
        if (it) yield* g.give(p, it);
      }
    },
    *wizards_chess(g, p, c) {
      // 任意区域：王冠上的不能召（王冠上的角色不能移动），监狱里的不能召（不能用效果离开监狱）
      const qs = g.others(p).filter((q) => q.space !== 'crown' && q.space !== CITY_JAIL && !!SPACE[q.space]);
      if (!qs.length) return;
      const v = yield* g.ask(p.seat, 'target', '巫师棋：要不要召来一名角色下一盘？（灵能战斗，赢的人智力 +1）', [{ v: 'none', label: '不下', rate: 0 }, ...qs.map((q) => ({ v: String(q.seat), label: `${q.name}（智力 ${craft(g.s, q)}）`, rate: (craft(g.s, p) - craft(g.s, q)) / 4 }))]);
      if (v === 'none') return;
      const q = g.p(Number(v));
      discardHere(g, p, c);
      g.moveTo(q, p.space, '被召');
      g.s.ext.chess = true;
      try {
        yield* characterBattle(g, p, q, true);
      } finally {
        delete g.s.ext.chess;
      }
    },
  },

  // ---------------- 钩子 ----------------
  hooks: [
    {
      *beforeResolve(g, p, ctx) {
        return cityOn(g) && isChar(p, 'cat_burglar') ? yield* burglarOrder(g, p, ctx) : false;
      },
      *setup(g) {
        if (!cityOn(g)) return;
        for (const d of ['city', 'pet', 'potion', 'wanted']) if (g.s.decks[d]) shuffle(g.s, g.s.decks[d]);
        const list = posters(g);
        while (list.length < 3 && g.s.decks.wanted?.length) list.push(g.s.decks.wanted.pop()!);
      },
      *charStart(g, p) {
        if (isChar(p, 'tavern_maid')) yield* takeTop(g, p, 'potion', 5);
        if (isChar(p, 'tinkerer')) for (let i = 0; i < 3; i++) {
          const ids = Object.keys(g.s.purchase).filter((id) => g.s.purchase[id] > 0 && CARD[id].type !== 'follower');
          if (!ids.length) break;
          const v = yield* g.ask(p.seat, 'take', `工匠：从购买牌堆挑 1 件物品（${i + 1}/3）`, ids.map((id) => ({ v: id, label: cardName(id), rate: itemValue(g, p, { uid: 0, id }) })));
          const it = g.takePurchase(v);
          if (it) yield* g.give(p, it);
        }
        if (isChar(p, 'elementalist')) {
          const v = yield* g.ask(p.seat, 'choice', '元素使：把 +4 加在力量还是智力上？（每回合可以换一次）', [{ v: 'str', label: '力量 +4', rate: 0.5 }, { v: 'craft', label: '智力 +4', rate: 0.4 }]);
          g.s.ext[`elem${p.seat}`] = v;
        }
        if (isChar(p, 'spy')) {
          const spots = uniq(g.others(p).map((q) => q.space).filter((x) => x !== 'crown' && x !== CITY_JAIL && regionOf(x) !== 'inner'));
          if (spots.length) {
            const to = yield* pickSpace(g, p, spots, '间谍：从哪名角色所在的格子出发？');
            p.space = to;
            g.log(`${p.name} 悄悄潜入了${spaceName(to)}`, { kind: 'move', seat: p.seat, space: to });
          }
        }
      },
      *onDeath(g, p) {
        const k = bountyKey(p);
        if (((g.s.ext[k] as number | undefined) ?? 0) > 3) g.s.ext[k] = 3;
      },
      *skipTurn(g, p) {
        const hg = p.objects.find((o) => kindOf(o.id) === 'hourglass');
        if (!hg || !(yield* g.yesNo(p.seat, '你要失去这一回合了。要不要弃掉沙漏，取消这次损失？', '弃掉沙漏', '失去回合', [0.7, 0], { resp: { src: 'hourglass' } }))) return false;
        dropObj(g, p, hg);
        g.log('沙漏倒转，时间重新开始流动', { seat: p.seat });
        return true;
      },
      *moveOverride(g, p) {
        if (p.space === CITY_JAIL) {
          const bribe = yield* pickGold(g, p, 4, '监狱：越狱前要不要贿赂狱卒？（每付 1 金币掷骰 +1，掷到 5 或以上就越狱成功）', (k) => [0, 0.3, 0.35, 0.3, 0.2][k]);
          const [d] = yield* g.roll(p, 1, '越狱', { rate: (x) => (x[0] + bribe >= 5 ? 1 : x[0] + bribe <= 2 ? -1 : -0.3) });
          const r = d + bribe;
          if (r <= 2) {
            g.log(`${p.name} 越狱时被抓了个正着`, { kind: 'warn', seat: p.seat });
            yield* g.loseLife(p, 1, '越狱被抓');
            return false;
          }
          if (r <= 4) {
            g.log(`${p.name} 越狱失败`, { seat: p.seat });
            return false;
          }
          g.moveTo(p, CITY_ENTRANCE, '越狱成功，溜');
          return null;
        }
        if (p.next === 'wharf') {
          p.next = null;
          const to = yield* pickSpace(g, p, [...OUTER, ...MIDDLE], '坐船去哪一格？');
          g.moveTo(p, to, '坐船');
          return true;
        }
        return null;
      },
      *turnStart(g, p) {
        delete g.s.ext[`shadow${p.seat}`];
        if (hasObj(p, 'everfull_purse') && p.gold === 0) {
          g.gainGold(p, 1);
          g.log(`${p.name} 的永满钱袋里又多了 1 金币`, { seat: p.seat });
        }
        if (hasFol(p, 'lucky') && p.fate < fateValue(p)) g.replenishFate(p, 1);
        if (hasFol(p, 'physician') && p.gold >= 1 && p.lives < lifeValue(p) && (yield* g.yesNo(p.seat, '医师：要不要付 1 金币治疗 1 条生命？', '治疗', '不用', [0.6, 0], { resp: { src: 'physician' } }))) {
          g.loseGold(p, 1);
          g.heal(p, 1);
        }
        if (hasObj(p, 'spellbook') && magicUsable(g.s, {}, p) && p.spells.length < spellLimit(g.s, p)) yield* g.gainSpell(p, 1);
        if (hasFol(p, 'glitter') && !p.spells.length) yield* g.gainSpell(p, 1);
      },
      *turnEnd(g, p) {
        if (!cityOn(g)) return;
        // 市镇广场：回合结束时清空
        for (const sp of CITY_STREETS) if (SPACE[sp].kind === 'town_square') {
          const st = g.s.spaces[sp];
          for (const c of st.cards.filter((x) => !x.jailed)) {
            st.cards = st.cards.filter((x) => x !== c);
            g.discard(c);
          }
        }
        // 城门：补满 3 张通缉令
        const list = posters(g);
        while (list.length < 3 && g.s.decks.wanted?.length) list.push(g.s.decks.wanted.pop()!);
        // 沙漏：回合结束时弃掉，立即再进行一个回合
        const hg = p.objects.find((o) => kindOf(o.id) === 'hourglass');
        if (hg && alive(p) && g.s.active === p.seat && (yield* g.yesNo(p.seat, '要不要弃掉沙漏，马上再来一个回合？', '再来一回合', '留着', [0.2, 0], { resp: { src: 'hourglass' } }))) {
          dropObj(g, p, hg);
          g.s.extraTurns++;
        }
      },
      // 治疗药水（随时，C13）：即将失去最后 1 条生命时可以先喝，恢复 1 条生命（回合开始菜单里照旧能喝）
      anyTime(g, p, a) {
        if (a.at !== 'lethal' || p.lives >= lifeValue(p) || !magicUsable(g.s, {}, p)) return [];
        const o = p.objects.find((x) => kindOf(x.id) === 'healing_potion');
        return o ? [{ v: `any:${o.id}:heal:${o.uid}`, label: '喝下治疗药水（恢复 1 条生命）', rate: 1, uses: 'object' }] : [];
      },
      *anyTimeAction(g, p, v) {
        const [, src, act, x] = v.split(':');
        if (act !== 'heal' || kindOf(src) !== 'healing_potion') return false;
        const o = p.objects.find((y) => String(y.uid) === x);
        if (o) yield* useItem(g, p, o);
        return true;
      },
      // 治疗药水：也可以弃掉它防止 1 名随从被杀死
      *followerKilled(g, p, f) {
        const o = p.objects.find((x) => kindOf(x.id) === 'healing_potion');
        if (!o || !magicUsable(g.s, {}, p) || !p.followers.includes(f) || f.raised || f.charmed || f.id === 'cursed_by_a_hag' || f.id === 'poltergeist') return false;
        const worth = !!CARD[f.id]?.mods || ['maiden', 'unicorn', 'prince', 'princess', 'mule', 'gnome', 'guide'].includes(kindOf(f.id));
        if (!(yield* g.yesNo(p.seat, `${cardName(f.id)}就要被杀死了，要不要弃掉【治疗药水】保住它？`, '弃掉药水', '不用', [worth ? 0.5 : -0.2, 0], { resp: { src: o.id } }))) return false;
        dropObj(g, p, o);
        g.log(`${p.name} 弃掉【治疗药水】，保住了${cardName(f.id)}`, { seat: p.seat });
        return true;
      },
      turnMenu(g, p) {
        const opts: Option[] = [];
        if (!cityOn(g) && !p.objects.length && !p.followers.length) return opts;
        for (const o of p.objects) {
          const f = USE_LABEL[kindOf(o.id)];
          const label = f?.(g, p);
          if (label && (magicUsable(g.s, {}, p) || CARD[o.id].type !== 'magic')) opts.push({ v: 'ct:use:' + o.uid, label, rate: USE_RATE[kindOf(o.id)] ?? 0 });
          if (POSTER_SUB[o.id] && bountyValue(p, o.id) > 0) opts.push({ v: 'ct:bounty:' + o.uid, label: `领取【${cardName(o.id)}】的赏金（${bountyValue(p, o.id)} 金币）`, rate: 0.7 });
          if (kindOf(o.id) === 'flight_potion' && magicUsable(g.s, {}, p) && regionSpaces(p.space).length) opts.push({ v: 'ct:flight:' + o.uid, label: '喝下飞行药水，飞到本区域任意一格（代替移动）', rate: 0.1 });
          if (isChar(p, 'tinkerer')) opts.push({ v: 'ct:auto:' + o.uid, label: `把【${cardName(o.id)}】改造成自动随从（不占携带上限）`, rate: -0.5 });
        }
        if (isChar(p, 'elementalist') && g.s.ext[`elemTurn${p.seat}`] !== g.s.turn) {
          const now = g.s.ext[`elem${p.seat}`];
          opts.push({ v: 'ct:elem', label: `元素使：把 +4 换到${now === 'str' ? '智力' : '力量'}上`, rate: -0.4 });
        }
        if (isChar(p, 'spy')) {
          if (g.s.ext[`spyPeek${p.seat}`] !== g.s.turn) opts.push({ v: 'ct:peek', label: '偷看一个牌堆顶上的牌', rate: -0.6 });
          const region = regionOf(p.space);
          if (['outer', 'middle', 'city', 'dungeon'].includes(region) && g.others(p).some((q) => regionOf(q.space) === region && q.space !== p.space && q.space !== CITY_JAIL)) opts.push({ v: 'ct:shadow', label: '尾随同一区域的一名角色（传送到他那一格）', rate: 0.1 });
        }
        if (hasFol(p, 'terrance') && ['outer', 'middle', 'city', 'dungeon'].includes(regionOf(p.space)) && p.space !== CITY_JAIL) opts.push({ v: 'ct:terrance', label: '泰伦斯：只走 1 格（代替掷骰）', rate: 0 });
        if (hasFol(p, 'demagogue')) for (const a of ['good', 'neutral', 'evil'] as const) if (a !== p.align) opts.push({ v: 'ct:align:' + a, label: `用煽动家改为${ALIGN_ZH[a]}`, rate: -0.6 });
        if (g.s.ext[`sage${p.seat}`]) opts.push({ v: 'ct:sage', label: `把暗置的【${cardName(g.s.ext[`sage${p.seat}`] as string)}】放回城市牌堆顶`, rate: -0.4 });
        return opts;
      },
      *turnAction(g, p, v) {
        if (!v.startsWith('ct:')) return false;
        const [, act, x] = v.split(':');
        const o = [...p.objects, ...p.followers].find((y) => String(y.uid) === x);
        switch (act) {
          case 'use':
            if (o) yield* useItem(g, p, o);
            return true;
          case 'bounty':
            if (o) {
              p.objects = p.objects.filter((y) => y !== o);
              yield* claimEnemyBounty(g, p, o);
            }
            return true;
          case 'flight': {
            if (!o) return true;
            dropObj(g, p, o);
            const to = yield* pickSpace(g, p, regionSpaces(p.space).filter((s) => s !== p.space), '飞到哪一格？');
            g.moveTo(p, to, '飞');
            return 'land';
          }
          case 'auto':
            if (o) {
              p.objects = p.objects.filter((y) => y !== o);
              o.auto = true;
              p.followers.push(o);
              g.log(`${p.name} 把【${cardName(o.id)}】改造成了自动随从`, { seat: p.seat });
            }
            return true;
          case 'elem': {
            g.s.ext[`elem${p.seat}`] = g.s.ext[`elem${p.seat}`] === 'str' ? 'craft' : 'str';
            g.s.ext[`elemTurn${p.seat}`] = g.s.turn;
            yield* g.fixSpells(p);
            return true;
          }
          case 'peek': {
            g.s.ext[`spyPeek${p.seat}`] = g.s.turn;
            const decks: Option[] = [{ v: 'adventure', label: '冒险牌堆' }, { v: 'spell', label: '法术牌堆' }];
            for (const d of ['city', 'potion', 'pet', 'wanted']) if (g.s.decks[d]?.length) decks.push({ v: d, label: d === 'city' ? '城市牌堆' : `${SHOP_NAME[d]}牌堆` });
            if (g.s.dungeonDeck.length) decks.push({ v: 'dungeon', label: '地下城牌堆' });
            const d = yield* g.ask(p.seat, 'choice', '偷看哪个牌堆？', decks.map((y) => ({ ...y, rate: y.v === 'adventure' ? 0.5 : 0 })));
            const list = d === 'adventure' ? g.s.adventure : d === 'spell' ? g.s.spellDeck : d === 'dungeon' ? g.s.dungeonDeck : g.s.decks[d] ?? [];
            const top = list[list.length - 1];
            g.log(top ? `（只有你看得到）牌堆顶是【${cardName(top)}】` : '牌堆是空的', { seat: p.seat, to: p.seat, card: top });
            return true;
          }
          case 'shadow': {
            const region = regionOf(p.space);
            const qs = g.others(p).filter((q) => regionOf(q.space) === region && q.space !== p.space && q.space !== CITY_JAIL);
            const t = g.p(Number(yield* g.ask(p.seat, 'target', '尾随谁？', qs.map((q) => ({ v: String(q.seat), label: `${q.name}（${spaceName(q.space)}）` })))));
            g.s.ext[`shadow${p.seat}`] = t.seat;
            g.moveTo(p, t.space, `尾随 ${t.name}`);
            return 'land';
          }
          case 'terrance': {
            const ds = destinations(p.space, 1, false, new Set(), g.s.options.packs).map((d) => d.space);
            if (!ds.length) return true;
            const to = yield* pickSpace(g, p, uniq(ds), '泰伦斯：走到哪一格？');
            g.moveTo(p, to, '慢慢走');
            return 'land';
          }
          case 'align':
            p.alignTurn = -1;
            g.setAlign(p, x as Alignment);
            return true;
          case 'sage': {
            const id = g.s.ext[`sage${p.seat}`] as string;
            delete g.s.ext[`sage${p.seat}`];
            (g.s.decks.city ??= []).push(id);
            g.log(`${p.name} 把一张牌放回了城市牌堆顶`, { seat: p.seat });
            return true;
          }
        }
        return true;
      },
      // 酒馆女侍：移入有角色的格子，可以在那里结束移动（再给他们倒酒）
      moreDests(g, p, steps) {
        if (!isChar(p, 'tavern_maid') || steps <= 1) return [];
        const out: Dest[] = [];
        for (let k = 1; k < steps; k++) {
          for (const d of destinations(p.space, k, false, barriers(g), g.s.options.packs, undefined, false, mustStop(g, p))) if (!d.portal && g.others(p).some((q) => q.space === d.space)) out.push(d);
        }
        return out;
      },
      *moveRoll(g, p, steps, first) {
        if (first && inCity(p.space) && hasFol(p, 'urchin') && (yield* g.yesNo(p.seat, `街头顽童：要不要再掷 1 颗骰，加到 ${steps} 上？`, '再掷 1 颗', '不用', [0.2, 0], { resp: { src: 'urchin', stakes: 'blind' } }))) {
          const d = g.d6();
          g.log(`街头顽童带路：再掷出 ${d}`, { kind: 'roll', dice: [d], seat: p.seat });
          return steps + d;
        }
        return steps;
      },
      fightMenu(g, p, psychic, vs, tags) {
        const opts: Option[] = [];
        if (!psychic) {
          if (hasObj(p, 'bow') && !tags.includes('bow')) opts.push({ v: 'ct:bow', label: `拉弓（掷 1 颗骰加到攻击点数上，之后付 1 金币或弃掉弓）`, rate: 0.4, uses: 'weapon' });
          if (hasObj(p, 'flail') && !tags.includes('flail')) opts.push({ v: 'ct:flail', label: '挥舞连枷（攻击骰改为掷 2 颗相加；掷出对子，对手就不掷骰）', rate: 0.4, uses: 'weapon' });
          const ss = p.followers.find((f) => kindOf(f.id) === 'sellsword');
          if (ss && p.gold >= 1 && !tags.includes('sellsword')) opts.push({ v: 'ct:sellsword', label: '付 1 金币让佣兵剑客替你战斗（力量 3；输了他会死，你的回合结束）', rate: -0.1, uses: 'follower' });
          const db = p.objects.find((o) => kindOf(o.id) === 'dragons_blood');
          if (db && magicUsable(g.s, {}, p) && p.lives > 1) opts.push({ v: 'ct:dblood', label: `喝下龙血（失去 1 条生命，力量翻倍）`, rate: 0, uses: 'object' });
        }
        const foe = vs && !('seat' in vs) ? (vs as Foe) : null;
        if (foe && !foe.inner && magicUsable(g.s, {}, p) && p.objects.some((o) => kindOf(o.id) === 'invisibility_potion')) opts.push({ v: 'ct:invis', label: '喝下隐身药水回避', rate: 0, uses: 'object' });
        if (foe && foe.cards?.length === 1 && hasFol(p, 'stinker') && g.s.ext[`stinker${p.seat}`] !== g.s.turn && !foe.inner) opts.push({ v: 'ct:stinker', label: `让臭臭把${foe.name}熏到隔壁格`, rate: 0.3, uses: 'follower' });
        return opts;
      },
      *fightAction(g, p, v, psychic, vs, tags) {
        if (!v.startsWith('ct:')) return null;
        switch (v) {
          case 'ct:bow': {
            tags.push('bow');
            const d = g.d6();
            g.log(`弓箭：+${d}`, { kind: 'roll', dice: [d], seat: p.seat });
            const bow = p.objects.find((o) => kindOf(o.id) === 'bow')!;
            if (p.gold >= 1 && (yield* g.yesNo(p.seat, '弓：付 1 金币买箭，还是弃掉这把弓？', '付 1 金币', '弃掉弓', [0.4, 0]))) g.loseGold(p, 1);
            else dropObj(g, p, bow);
            return { extra: d };
          }
          case 'ct:flail':
            tags.push('flail');
            return { extra: 0 };
          case 'ct:sellsword': {
            tags.push('sellsword');
            g.loseGold(p, 1);
            g.log('佣兵剑客拔剑上前', { seat: p.seat });
            return { proxy: 3, proxyCard: p.followers.find((f) => kindOf(f.id) === 'sellsword') };
          }
          case 'ct:dblood': {
            const o = p.objects.find((x) => kindOf(x.id) === 'dragons_blood')!;
            yield* useItem(g, p, o);
            return { extra: 0 };
          }
          case 'ct:invis': {
            dropObj(g, p, p.objects.find((o) => kindOf(o.id) === 'invisibility_potion')!);
            return { evade: true };
          }
          case 'ct:stinker': {
            const c = (vs as Foe).cards![0];
            g.s.ext[`stinker${p.seat}`] = g.s.turn;
            const a = next1(p.space);
            const b = prev1(p.space);
            const to = a === b ? a : yield* g.ask(p.seat, 'target', `把【${cardName(c.id)}】熏到哪一格？`, [a, b].map((x) => ({ v: x, label: spaceName(x) })), { spaces: [a, b] });
            removeAt(g, p.space, c);
            g.s.spaces[to].cards.push(c);
            g.log(`【${cardName(c.id)}】被臭臭熏到了${spaceName(to)}`, { seat: p.seat });
            return { evade: true };
          }
        }
        return null;
      },
      fightBonus(g, p, psychic, vs) {
        if (!vs || !hasFol(p, 'trophy_hunter') || banned(foeRule(vs), 'follower')) return 0;
        if ('seat' in vs) return p.objects.some((o) => POSTER_ALIGN[o.id] === (vs as Player).align) ? 1 : 0;
        const foe = vs as Foe;
        return foe.cards?.some((c) => p.objects.some((o) => POSTER_SUB[o.id] && POSTER_SUB[o.id] === CARD[c.id].sub)) ? 1 : 0;
      },
      *fightResult(g, p, result, psychic, vs) {
        if (result === 'tie' && isChar(p, 'bounty_hunter')) {
          g.log('赏金猎人不接受平手：改判为获胜', { seat: p.seat });
          return 'win';
        }
        // 全身板甲是盔甲：对手禁止用盔甲 / 物品时（龙亡灵、克雷尔）、只能用魔法盔甲时（黑龙）不能用
        const plate = p.objects.find((o) => kindOf(o.id) === 'full_plate');
        if (result === 'lose' && !psychic && plate && !noArmourChar(p) && !banned(foeRule(vs), 'armour') && REG.hooks.every((h) => h.armourOk?.(g, p, plate) ?? true)) {
          const [d] = yield* g.roll(p, 1, '全身板甲', { rate: (x) => (x[0] >= 4 ? 1 : -1) });
          if (d >= 4) {
            g.log('全身板甲顶住了，这次算平手', { seat: p.seat });
            return 'tie';
          }
        }
        return result;
      },
      *afterVictory(g, p, loser) {
        if (!loser && isChar(p, 'bounty_hunter')) g.gainGold(p, 1);
        const vial = p.objects.find((o) => kindOf(o.id) === 'vial_of_poison');
        if (loser && alive(loser) && !loser.shell && vial && magicUsable(g.s, {}, p) && (yield* g.yesNo(p.seat, `毒药瓶：要不要让 ${loser.name} 再失去 1 条生命？`, '下毒', '留着', [0.6, 0], { resp: { src: 'vial_of_poison' } }))) {
          dropObj(g, p, vial);
          yield* g.loseLife(loser, 1, '毒药');
        }
      },
      *beforeReward(g, win, lose) {
        if (g.s.ext.chess) {
          g.log(`${win.name} 赢下了这盘巫师棋`, { kind: 'warn', seat: win.seat });
          yield* g.gainCraft(win, 1);
          return true;
        }
        if (isChar(win, 'bounty_hunter') && lose.align !== win.align) g.gainGold(win, 1);
        const poster = win.objects.find((o) => POSTER_ALIGN[o.id] === lose.align);
        if (poster && (yield* g.yesNo(win.seat, `要不要领取【${cardName(poster.id)}】的赏金？（掷 1 颗骰，得到等量金币）`, '领赏', '留着', [0.8, 0], { resp: { src: poster.id } }))) {
          const [d] = yield* g.roll(win, 1, '赏金', { rate: (x) => x[0] / 6 });
          win.objects = win.objects.filter((o) => o !== poster);
          g.gainGold(win, d + (hasFol(win, 'trophy_hunter') ? 1 : 0));
          posterDone(g, win, poster);
        }
        if (hasFol(win, 'jailer') && lose.align !== win.align && lose.space !== 'crown' && cityOn(g)
          && (yield* g.yesNo(win.seat, `狱卒：要不要把 ${lose.name} 关进监狱？（代替通常的奖励）`, '关进监狱', '领通常奖励', [0.3, 0.2], { resp: { src: 'jailer' } }))) {
          yield* toJail(g, lose, `被 ${win.name} 的狱卒押走`);
          return true;
        }
        return false;
      },
      pvpMenu(g, a, b) {
        const opts: Option[] = [];
        if (hasFol(a, 'haggler') && a.objects.some((o) => !protectedObj(o)) && b.objects.some((o) => !protectedObj(o))) opts.push({ v: 'ct:haggle', label: `让讨价还价者和 ${b.name} 交换一件物品`, rate: 0.2 });
        if (hasFol(a, 'panhandler') && (b.gold > 0 || b.objects.length)) opts.push({ v: 'ct:panhandle', label: `派乞讨者向 ${b.name} 讨要（之后他会跟着对方）`, rate: 0.3 });
        if (isChar(a, 'bounty_hunter') && b.trophies.length) opts.push({ v: 'ct:trophy', label: `拿走 ${b.name} 的 1 张战利品`, rate: 0.35 });
        if (isChar(a, 'tavern_maid')) opts.push({ v: 'ct:drink', label: '给这里的人倒杯酒（每人付你 1 金币，然后掷骰）', rate: 0.4 });
        return opts;
      },
      *pvpAction(g, a, b, v) {
        switch (v) {
          case 'ct:haggle': {
            const mine = yield* g.ask(a.seat, 'target', '拿出你的哪件物品？', a.objects.filter((x) => !protectedObj(x)).map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemValue(g, a, o) })));
            const theirs = yield* g.ask(a.seat, 'target', `换 ${b.name} 的哪件物品？`, b.objects.filter((x) => !protectedObj(x)).map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: itemValue(g, a, o) })));
            const x = a.objects.find((o) => String(o.uid) === mine)!;
            const y = b.objects.find((o) => String(o.uid) === theirs)!;
            a.objects = a.objects.filter((o) => o !== x);
            b.objects = b.objects.filter((o) => o !== y);
            b.objects.push(x);
            g.log(`${a.name} 用【${cardName(x.id)}】换走了 ${b.name} 的【${cardName(y.id)}】`, { seat: a.seat });
            yield* g.give(a, y);
            for (const o of [...b.objects]) if (!canOwn(b, o.id)) g.ditch(b, o);
            yield* g.fixSpells(b);
            return true;
          }
          case 'ct:panhandle': {
            const ph = a.followers.find((f) => kindOf(f.id) === 'panhandler')!;
            const opts: Option[] = [];
            if (b.gold > 0) opts.push({ v: 'gold', label: '给 1 金币', rate: 0.3 });
            for (const o of b.objects.filter((x) => !protectedObj(x))) opts.push({ v: String(o.uid), label: `给【${cardName(o.id)}】`, rate: -itemValue(g, b, o) });
            if (opts.length) {
              const pick = yield* g.ask(b.seat, 'choice', `乞讨者向你讨要：给 ${a.name} 1 金币还是 1 件物品？`, opts);
              if (pick === 'gold') {
                b.gold--;
                a.gold++;
              } else {
                const o = b.objects.find((x) => String(x.uid) === pick)!;
                b.objects = b.objects.filter((x) => x !== o);
                yield* g.give(a, o);
                yield* g.fixSpells(b);
              }
            }
            a.followers = a.followers.filter((f) => f !== ph);
            g.log(`乞讨者转而跟上了 ${b.name}`, { seat: a.seat });
            yield* g.give(b, ph);
            return true;
          }
          case 'ct:trophy': {
            const t = yield* g.ask(a.seat, 'take', `拿走 ${b.name} 的哪张战利品？`, b.trophies.map((x) => ({ v: String(x.uid), label: `【${cardName(x.id)}】（${enemyValue(x)}）`, rate: enemyValue(x) / 6 })));
            const c = b.trophies.find((x) => String(x.uid) === t)!;
            b.trophies = b.trophies.filter((x) => x !== c);
            a.trophies.push(c);
            g.log(`${a.name} 拿走了 ${b.name} 的战利品【${cardName(c.id)}】`, { seat: a.seat });
            return true;
          }
          case 'ct:drink': {
            // 有 2 名或以上角色时，由酒馆女侍决定先给谁倒
            let left = g.others(a).filter((x) => x.space === a.space);
            while (left.length) {
              const q = left.length === 1 ? left[0] : g.p(Number(yield* g.ask(a.seat, 'target', '先给谁倒酒？', left.map((x) => ({ v: String(x.seat), label: x.name, rate: x.gold > 0 ? 0.2 : 0 })))));
              left = left.filter((x) => x !== q);
              yield* pourDrink(g, a, q);
            }
            return true;
          }
        }
        return false;
      },
      *afterPvp(g, a, b) {
        if (!hasFol(a, 'wart') || !alive(b)) return;
        const d = g.d6();
        g.log(`疣疣冲 ${b.name} 呱了一声：掷出 ${d}`, { kind: 'roll', dice: [d], seat: b.seat });
        if (d === 1 && b.toad === 0) {
          g.toadify(b);
          b.toad = 1;
        }
      },
      *beforeGain(g, p, c) {
        const gr = p.followers.find((f) => kindOf(f.id) === 'gremlin');
        const t = CARD[c.id]?.type;
        if (!gr || kindOf(c.id) === 'gremlin' || (t !== 'object' && t !== 'magic')) return true;
        // 掷骰和询问期间先把物品放在身上，免得牌悬空
        p.objects.push(c);
        const [d] = yield* g.roll(p, 1, `小精怪捣乱（【${cardName(c.id)}】）`, { rate: (x) => (x[0] >= 5 ? 1 : x[0] >= 3 ? -0.3 : -1) });
        if (d >= 5 && (yield* g.yesNo(p.seat, '小精怪终于老实了：要不要甩掉它？', '甩掉', '留着', [1, -1], { resp: { src: 'gremlin' } }))) yield* g.loseFollower(p, gr, '甩掉小精怪');
        p.objects = p.objects.filter((x) => x !== c);
        if (d <= 2) {
          g.discard(c);
          g.log(`小精怪弄坏了【${cardName(c.id)}】`, { kind: 'loss', seat: p.seat });
          yield* g.loseLife(p, 1, '小精怪');
          return false;
        }
        if (d <= 4) {
          g.s.spaces[p.space].cards.push(c);
          p.ditched.push(c.uid);
          g.log(`小精怪把【${cardName(c.id)}】扔在了地上`, { seat: p.seat });
          return false;
        }
        return true;
      },
      drawBase(g, p) {
        if (SPACE[p.space]?.kind !== 'street') return null;
        const have = g.s.spaces[p.space].cards.length;
        if (active(g, 'crowded')) return Math.max(0, 3 - have);
        return have >= 3 ? 0 : 1;
      },
      oneStep(g, p) {
        return active(g, 'festival') && regionOf(p.space) === ((g.s.ext.festivalRegion as string | undefined) ?? 'city');
      },
      extraDraw(g, p) {
        return hasFol(p, 'whiskers') ? 1 : 0;
      },
      *beforePray(g, p) {
        // 煽动家：真正祈祷（礼拜堂 / 墓地 / 神殿 / 祈祷类法术）时才抛弃，路过不祈祷的不算
        ditchDemagogue(g, p);
      },
      *spaceVisit(g, p) {
        const sp = SPACE[p.space];
        if (!sp.draw) return;
        const deck = g.deckFor(p);
        // 菲兹：把同区域的 1 张正面朝上的牌移到这里
        if (hasFol(p, 'fez') && g.s.ext[`fez${p.seat}`] !== g.s.turn) {
          const region = sp.region;
          const cands: { sp: string; c: CardInst }[] = [];
          for (const [id, st] of Object.entries(g.s.spaces)) if (id !== p.space && SPACE[id].region === region) for (const c of st.cards) if (CARD[c.id]?.deck === deck && !c.jailed) cands.push({ sp: id, c });
          if (cands.length) {
            const v = yield* g.ask(p.seat, 'choice', '菲兹：要不要把同一区域的 1 张牌叼到这里？', [{ v: 'none', label: '不用', rate: 0 }, ...cands.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.sp)}的【${cardName(x.c.id)}】`, rate: CARD[x.c.id].type === 'enemy' ? -0.5 : 0.3 }))], { resp: { def: 'none', src: 'fez' } });
            const pick = cands.find((x) => String(x.c.uid) === v);
            if (pick) {
              g.s.ext[`fez${p.seat}`] = g.s.turn;
              removeAt(g, pick.sp, pick.c);
              g.s.spaces[p.space].cards.push(pick.c);
            }
          }
        }
        // 踏踏：弃掉这一格上的 1 张牌
        if (hasFol(p, 'stompy')) {
          const list = g.s.spaces[p.space].cards.filter((c) => CARD[c.id]?.deck === deck && !c.jailed);
          if (list.length) {
            const v = yield* g.ask(p.seat, 'choice', '踏踏：要不要踩掉这里的 1 张牌？', [{ v: 'none', label: '不用', rate: 0 }, ...list.map((c) => ({ v: String(c.uid), label: `踩掉【${cardName(c.id)}】`, rate: CARD[c.id].type === 'enemy' ? 0.5 : -0.3 }))], { resp: { def: 'none', src: 'stompy' } });
            const c = list.find((x) => String(x.uid) === v);
            if (c) discardHere(g, p, c);
          }
        }
      },
      *beforeFight(g, p, c) {
        const sub = CARD[c.id]?.sub;
        if (sub === 'elemental' && isChar(p, 'elementalist')) {
          removeAt(g, p.space, c);
          g.log(`${p.name} 驾驭了【${cardName(c.id)}】，把它留作战利品`, { kind: 'gain', seat: p.seat });
          yield* keepTrophy(g, p, c, false);
          return 'skip';
        }
        if (sub === 'construct' && isChar(p, 'tinkerer') && (yield* g.yesNo(p.seat, `工匠：要不要把【${cardName(c.id)}】改造成自动随从，不攻击它？（不能用它的能力）`, '收编', '攻击', [0.5, 0]))) {
          removeAt(g, p.space, c);
          c.auto = true;
          p.followers.push(c);
          g.log(`${p.name} 收编了【${cardName(c.id)}】`, { seat: p.seat });
          return 'skip';
        }
      },
      *afterDraw(g, p) {
        if (!isChar(p, 'tinkerer')) return;
        const autos = p.followers.filter((f) => f.auto);
        const st = g.s.spaces[p.space];
        const here = st.cards.filter((c) => !c.jailed && [g.deckFor(p) as string].includes(CARD[c.id]?.deck));
        if (!autos.length || !here.length) return;
        const v = yield* g.ask(p.seat, 'choice', `工匠：要不要弃掉一名自动随从，把这里的 ${here.length} 张牌全部换掉？`, [{ v: 'none', label: '不换', rate: 0 }, ...autos.map((f) => ({ v: String(f.uid), label: `弃掉【${cardName(f.id)}】换牌`, rate: here.some((c) => CARD[c.id].type === 'enemy') ? 0.2 : -0.5 }))], { resp: { def: 'none', src: 'char:tinkerer' } });
        const f = autos.find((x) => String(x.uid) === v);
        if (!f) return;
        yield* g.loseFollower(p, f, '工匠换牌');
        for (const c of here) discardHere(g, p, c);
        for (let i = 0; i < here.length; i++) {
          const c = yield* g.drawCard(p);
          if (!c) break;
          st.cards.push(c);
          g.log(`${p.name} 换抽到【${cardName(c.id)}】`, { kind: 'card', seat: p.seat, card: c.id });
        }
      },
    },
  ],
});

/** 酒馆女侍倒酒：对方付 1 金币，再掷骰 */
function* pourDrink(g: Game, a: Player, q: Player): Gen {
  for (let guard = 0; guard < 6; guard++) {
    if (q.gold > 0) {
      q.gold--;
      a.gold++;
    }
    const d = g.d6();
    g.log(`${q.name} 喝下酒馆女侍的酒：${d}`, { kind: 'roll', dice: [d], seat: q.seat });
    if (d === 1) {
      const list = q.objects.filter((o) => !protectedObj(o));
      if (!list.length) return;
      const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(q.seat, 'drop', `交给 ${a.name} 哪件物品？`, list.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemValue(g, q, o) })));
      const o = list.find((x) => String(x.uid) === v)!;
      q.objects = q.objects.filter((x) => x !== o);
      yield* g.give(a, o);
      yield* g.fixSpells(q);
      return;
    }
    if (d === 2) continue;
    if (d === 3) q.miss++;
    else if (d === 4) g.s.ext.misdirect = { target: q.seat, by: a.seat };
    else if (d === 5) g.gainLife(q, 1);
    else yield* takeTop(g, q, 'potion', 1);
    return;
  }
}

/** 所有人掷骰比大小（平局者重掷）；low=取最低。最终点数记在 ext.lastRollOff */
function rollOff(g: Game, list: Player[], mode: 'low' | 'high'): Player {
  let pool = list;
  for (let guard = 0; guard < 20; guard++) {
    const rolls = pool.map((q) => ({ q, d: g.d6() }));
    g.log(rolls.map((r) => `${r.q.name} ${r.d}`).join('，'), { kind: 'roll' });
    const best = mode === 'low' ? Math.min(...rolls.map((r) => r.d)) : Math.max(...rolls.map((r) => r.d));
    pool = rolls.filter((r) => r.d === best).map((r) => r.q);
    g.s.ext.lastRollOff = best;
    if (pool.length === 1) return pool[0];
  }
  return pool[0];
}

/**
 * 飞贼：格上有 2 张以上的牌时，可以按任意顺序遭遇（遭遇编号相同的敌人仍一起战斗）。
 * 每步从剩下的“单元”里挑一个：事件（编号 1）、一组敌人（编号 2 / 3）、怪客、拿取物品、地点；
 * 一开始就选“全部按遭遇编号结算”、或不到 2 个单元时交回通常流程（返回 false）；
 * 开始自选后每个单元只结算一次，全部结算完返回 true。
 */
function* burglarOrder(g: Game, p: Player, ctx: EncCtx): Gen<boolean> {
  const st = g.s.spaces[p.space];
  const vis = () => st.cards.filter((c) => c.hiddenBy === undefined);
  const type = (c: CardInst) => CARD[c.id]?.type;
  const enc = (c: CardInst) => CARD[c.id]?.enc ?? 0;
  // 王室敕令、蔓延的死亡这类插在编号之间的处理，照常按编号结算
  if (p.objects.some((o) => o.id === 'royal_decree') || vis().some((c) => REG.hooks.some((h) => (h.asEnemy?.(g, c) ?? null) !== null))) return false;
  // 每个单元只结算一次（回避的敌人、留在格上的牌不再遭遇）
  const done = new Set<string>();
  for (;;) {
    if (!alive(p)) return true;
    const units: { v: string; label: string; rate: number; run: () => Gen }[] = [];
    const enemies = vis().filter((x) => type(x) === 'enemy' && (enc(x) === 2 || enc(x) === 3));
    for (const c of vis().filter((x) => enc(x) === 1)) units.push({
      v: 'c' + c.uid, label: `遭遇【${cardName(c.id)}】`, rate: 0.1,
      run: function* () {
        g.s.focus = c.id;
        if (type(c) === 'enemy') yield* fightGroup(g, p, [c], CARD[c.id].sub === 'spirit' || CARD[c.id].sub === 'cultist', ctx);
        else yield* resolveEvent(g, p, c, st.cards.some((x) => x !== c));
      },
    });
    for (const n of [2, 3]) {
      const group = enemies.filter((x) => enc(x) === n);
      if (!group.length) continue;
      units.push({
        v: 'e' + n, label: `和${group.map((c) => `【${cardName(c.id)}】`).join(' + ')}战斗`, rate: 0,
        run: function* () {
          g.s.focus = group[0].id;
          // 同 resolveCards：只有智力值的敌人单独进行灵能战斗
          const mind = group.filter((x) => CARD[x.id].craft !== undefined && CARD[x.id].str === undefined && !CARD[x.id].either);
          const body = group.filter((x) => !mind.includes(x));
          if (n === 2) {
            if (body.length) yield* fightGroup(g, p, body, false, ctx);
            if (mind.length) yield* fightGroup(g, p, mind.filter((x) => st.cards.includes(x)), true, ctx);
          } else yield* fightGroup(g, p, group, true, ctx);
        },
      });
    }
    for (const c of vis().filter((x) => type(x) === 'stranger' && enc(x) !== 1)) units.push({
      v: 'c' + c.uid, label: `拜访【${cardName(c.id)}】`, rate: 0.15,
      run: function* () {
        g.s.focus = c.id;
        yield* resolveStranger(g, p, c);
      },
    });
    const goods = vis().some((c) => ['object', 'magic', 'follower'].includes(type(c)!) && enc(c) !== 1 && !p.ditched.includes(c.uid) && !c.jailed) || st.gold > 0;
    // 先拿东西再打敌人（照编号顺序，没击败敌人时是不能拿的）
    if (goods && !ctx.blocked) units.push({ v: 'take', label: '拿走这一格的物品、随从、金币', rate: enemies.length ? 0.6 : 0.2, run: function* () { yield* pickup(g, p); } });
    for (const c of vis().filter((x) => type(x) === 'place' && enc(x) !== 1)) units.push({
      v: 'c' + c.uid, label: `遭遇地点【${cardName(c.id)}】`, rate: -0.1,
      run: function* () {
        g.s.focus = c.id;
        yield* resolvePlace(g, p, c);
      },
    });
    const left = units.filter((u) => !done.has(u.v));
    if (!left.length) return true;
    // 一开始就不到 2 个单元：照常按编号结算
    if (left.length === 1 && !done.size) return false;
    const v = left.length === 1 ? left[0].v : yield* g.ask(p.seat, 'choice', '飞贼：先遭遇哪一个？（可以不按遭遇编号）', [...left.map((u) => ({ v: u.v, label: u.label, rate: u.rate })), ...(done.size ? [] : [{ v: 'rest', label: '全部按遭遇编号结算', rate: 0.05 }])], { spaces: [p.space] });
    if (v === 'rest') return false;
    done.add(v);
    yield* left.find((x) => x.v === v)!.run();
  }
}
