// 扩展包：圣池（The Sacred Pool）。任务奖励（可选规则）、马厩牌、阵营类卡牌、4 名角色、3 张结局和卡牌效果。
import { CARD, CHARACTER, SACRED_POOL_ALIGNMENT_STR, SACRED_POOL_LIVERY_PRICES, SPACE, SPACES } from '../../data';
import { EndTurn, GameOver, Moved, type Game, type Gen, canCastNow, cardName, cardWorth, castSpell, lifeStakes, spaceName, takeReflected } from '../game';
import {
  alive, charDef, craft, craftValue, darkFate, fateValue, hasFol, hasObj, isChar, kindOf, lifeValue, lightFate, magicUsable, regionOf, spaceAt, spellImmune, spellLimit, spendLight, strength,
  takeWord,
} from '../stats';
import type { Alignment, CardInst, Option, Player } from '../types';
import { ALIGN_ZH } from '../types';
import { REG, register } from '../registry';
import { banned, encounterCharacter, enemyValue, fightCreature, foeRule, type Foe } from '../combat';
import { acceptQuest, cardThreat, itemValue, keepTrophy, pray, spaceEffect } from '../encounter';
import { applyTempChange, missTurn, relocate } from '../effects';
import { pickSpace, regionSpaces } from '../turn';
import { nullifyEffect } from '../spells';

const on = (g: Game) => g.s.options.packs.includes('sacred_pool');
const rewardsOn = (g: Game) => on(g) && g.s.options.variants.includes('rewards');
const spacesOfKind = (kind: string) => SPACES.filter((s) => s.kind === kind).map((s) => s.id);
const removeAt = (g: Game, space: string, c: CardInst) => {
  g.s.spaces[space].cards = g.s.spaces[space].cards.filter((x) => x !== c);
};
const discardHere = (g: Game, p: Player, c: CardInst) => {
  removeAt(g, p.space, c);
  g.discard(c, p);
};
const dropCard = (g: Game, p: Player, o: CardInst) => {
  p.objects = p.objects.filter((x) => x !== o);
  p.followers = p.followers.filter((x) => x !== o);
  g.discard(o, p);
};

// ---------- 任务奖励 ----------

/** 拿 1 张任务奖励：立即结算的当场生效，保留型放进奖励区 */
function* gainReward(g: Game, p: Player, id?: string): Gen {
  const deck = (g.s.decks.reward ??= []);
  const rid = id ?? deck.pop();
  if (!rid) return void g.log('任务奖励已经发完了');
  g.log(`${p.name} 获得任务奖励【${cardName(rid)}】`, { kind: 'gain', seat: p.seat, card: rid });
  // 圣池结局：弃掉的奖励（含“立即弃掉”的）面朝下留着，阵亡也保留，所以计数就是这个座位拿到过的奖励总数
  if (g.s.ending === 'end_sacred_pool') g.s.ext[`poolGot${p.seat}`] = ((g.s.ext[`poolGot${p.seat}`] as number | undefined) ?? 0) + 1;
  switch (rid) {
    case 'qr_a_familiar_prize': {
      const ids = Object.keys(g.s.purchase).filter((x) => g.s.purchase[x] > 0);
      if (ids.length) {
        const v = yield* g.ask(p.seat, 'take', '熟悉的奖赏：免费拿哪张购买牌？', ids.map((x) => ({ v: x, label: cardName(x), rate: itemValue(g, p, { uid: 0, id: x }) })));
        const it = g.takePurchase(v);
        if (it) yield* g.give(p, it);
      }
      return;
    }
    case 'qr_a_favour_owed':
      return yield* drawUntil(g, p, 'follower');
    case 'qr_dream_prize':
      return yield* drawUntil(g, p, 'magic');
    case 'qr_lightning_trap':
      // 侠义骑士在别人的回合拿到：留到他自己的回合结束时再连续进行
      if (p.seat === g.s.active) g.s.extraTurns += 2;
      else g.s.ext[`lightning${p.seat}`] = 2;
      g.log(`${p.name} 接下来连续行动三个回合`, { kind: 'warn', seat: p.seat });
      return;
    case 'qr_pastoral_tune':
      yield* takeStable(g, p, null, '牧歌：免费拿哪张马厩牌？');
      return;
    case 'qr_rite_of_passage':
      g.gainLife(p, 1);
      g.gainFate(p, 1);
      g.gainGold(p, 1);
      if (p.spells.length < spellLimit(g.s, p)) yield* g.gainSpell(p, 1);
      return;
    case 'qr_the_magic_door': {
      const spaces = Object.keys(g.s.spaces).filter((x) => !['inner', 'crown'].includes(regionOf(x)) && x !== 'c30');
      const to = yield* pickSpace(g, p, spaces, '魔法之门：传送到哪一格？');
      g.moveTo(p, to, '穿过魔法之门，来');
      return;
    }
    case 'qr_the_whispers': {
      const t = g.p(Number(yield* g.ask(p.seat, 'target', '低语：改变谁的阵营？', g.living().map((q) => ({ v: String(q.seat), label: `${q.name}（${ALIGN_ZH[q.align]}）` })))));
      const a = (yield* g.ask(p.seat, 'choice', `把 ${t.name} 改成哪个阵营？`, (['good', 'neutral', 'evil'] as Alignment[]).filter((x) => x !== t.align).map((x) => ({ v: x, label: ALIGN_ZH[x] })))) as Alignment;
      t.alignTurn = -1;
      g.setAlign(t, a);
      return;
    }
    case 'qr_vast_wealth':
      g.gainGold(p, 3);
      return;
    case 'qr_vengeance_hex': {
      const qs = g.others(p);
      if (!qs.length) return;
      const t = g.p(Number(yield* g.ask(p.seat, 'target', '复仇咒：对谁施放？', qs.map((q) => ({ v: String(q.seat), label: q.name, rate: 0.5 })))));
      const [d] = yield* g.roll(p, 1, '复仇咒', { rate: (x) => (x[0] === 1 ? -1 : 1) });
      g.toadify(d === 1 ? p : t);
      return;
    }
    case 'qr_luck_of_the_dead':
      // 牌上放 4 点命运，支付命运时可以改从牌上弃掉（见 paySpareFate）
      g.s.ext[`lotd${p.seat}`] = 4;
      break;
    case 'qr_ancient_names': {
      // 四个法术放在奖励牌上（不占法术上限），视为由你施放，按各法术自己的时机施放（见 heldSpells）
      const held: CardInst[] = [];
      for (let i = 0; i < 4; i++) {
        const s = g.drawSpellCard();
        if (s) held.push(s);
      }
      g.s.ext[`names${p.seat}`] = held;
      g.log(`远古之名上是 ${held.map((x) => `【${cardName(x.id)}】`).join('、')}`, { to: p.seat });
      (p.rewards ??= []).push(rid);
      return;
    }
  }
  (p.rewards ??= []).push(rid);
  yield* g.fixSpells(p);
}

/** 弃掉一张任务奖励：移出游戏（圣池结局下面朝下留着计数，见 rewardCount） */
function dropReward(g: Game, p: Player, id: string) {
  p.rewards = (p.rewards ?? []).filter((x, i, a) => i !== a.indexOf(id));
}
/** 圣池结局的任务奖励数：拿到过的全部（弃掉的面朝下留着、阵亡也保留） */
const rewardCount = (g: Game, p: Player) => (g.s.ending === 'end_sacred_pool' ? ((g.s.ext[`poolGot${p.seat}`] as number | undefined) ?? 0) : (p.rewards?.length ?? 0));

/** 连续抽冒险牌直到翻出某类型，可以拿走它 */
function* drawUntil(g: Game, p: Player, type: string): Gen {
  for (let i = 0; i < 60; i++) {
    const c = g.drawAdventure('adventure');
    if (!c) return;
    if (CARD[c.id]?.type !== type) {
      g.discard(c);
      continue;
    }
    g.log(`${p.name} 翻出了【${cardName(c.id)}】`, { kind: 'card', card: c.id });
    // 可以拿走它（不拿就没有奖励）。询问期间它先摆在弃牌堆顶，拿走时再取出（不让牌悬空）
    g.s.advDiscard.push(c.id);
    const take = yield* g.yesNo(p.seat, `要不要${takeWord(c.id)}【${cardName(c.id)}】？（不要就没有奖励）`, takeWord(c.id), '不要', [itemValue(g, p, c), 0], { card: c.id });
    const i = g.s.advDiscard.lastIndexOf(c.id);
    if (i >= 0) g.s.advDiscard.splice(i, 1);
    if (take) yield* g.give(p, c);
    else g.discard(c);
    return;
  }
}

/** 失去 1 点命运（先失去光明命运） */
function loseOneFate(p: Player) {
  if (p.fate <= 0) return;
  if (lightFate(p) <= 0) p.dark = darkFate(p) - 1;
  p.fate--;
}

/** 牌放回其牌堆顶（停滞术截下的牌） */
function toDeckTop(g: Game, id: string) {
  const deck = CARD[id]?.deck;
  if (deck === 'adventure') g.s.adventure.push(id);
  else if (deck === 'dungeon') g.s.dungeonDeck.push(id);
  else if (deck) (g.s.decks[deck] ??= []).push(id);
}

/** 补抽 1 张冒险牌放到角色所在格（吉兆、停滞术、誓约神谕者） */
function* redraw(g: Game, p: Player, drawn: CardInst[]): Gen {
  const r = yield* g.drawCard(p);
  if (!r) return;
  g.log(`${p.name} 补抽到【${cardName(r.id)}】`, { kind: 'card', seat: p.seat, card: r.id, space: p.space });
  if (yield* relocate(g, p, r)) return;
  g.s.spaces[p.space].cards.push(r);
  drawn.push(r);
}

/** 弃掉刚抽到的一张牌 */
function dropDrawn(g: Game, p: Player, drawn: CardInst[], c: CardInst) {
  removeAt(g, p.space, c);
  drawn.splice(drawn.indexOf(c), 1);
  g.discard(c);
  g.log(`${p.name} 弃掉了【${cardName(c.id)}】`, { seat: p.seat, card: c.id });
}

/** 祈祷结果的好坏（AI 用）：礼拜堂 / 墓地 1 骰，神殿 2 骰，神裁术 1 骰六档 */
function prayVal(where: string, sum: number): number {
  if (where === 'vindication') return [0, -1, -0.6, -0.4, 0, 0.6, 0.4][Math.min(6, sum)];
  if (where !== 'temple') return sum >= 6 ? 0.8 : sum === 5 ? 0.5 : 0;
  return ({ 2: -1, 3: -0.7, 4: -0.4, 5: -0.8, 6: 0.5, 7: 0.5, 8: 0.5, 9: 0.5, 10: 0.7, 11: 0.6, 12: 0.8 } as Record<number, number>)[Math.min(12, sum)] ?? 0.8;
}

/** 点数和拆成 n 颗骰（虔敬术直接选结果） */
const splitSum = (sum: number, n: number) => (n === 1 ? [sum] : [Math.min(6, sum - 1), sum - Math.min(6, sum - 1)]);

/** 即将祈祷：牧师恢复 1 点命运；持有虔敬术的角色可以让祈祷者直接选结果 */
function* beforePrayer(g: Game, p: Player, n: number, rate: (dice: number[]) => number): Gen<number[] | void> {
  if (isChar(p, 'cleric') && p.fate < fateValue(p) && g.replenishFate(p, 1)) g.log(`${p.name}（牧师）在祈祷前恢复了 1 点命运`, { seat: p.seat });
  const holders = g.living().filter((q) => !!g.castable(q, 'reverence') && canCastNow(g, q) && (q === p || !spellImmune(g.s, p)));
  if (!holders.length) return;
  const ans = yield* g.askAll(holders.map((q) => ({
    seat: q.seat,
    tag: 'spell' as const,
    prompt: `${q === p ? '你' : p.name} 要祈祷了：要不要施放【虔敬术】，让${q === p ? '你' : '他'}直接选结果？`,
    options: [{ v: 'no', label: '不施放', rate: 0 }, { v: 'yes', label: '施放', rate: q === p ? 0.8 : -0.5 }],
    resp: { def: 'no', src: 'reverence' },
  })));
  const i = ans.indexOf('yes');
  if (i < 0) return;
  const q = holders[i];
  if (!(yield* castSpell(g, q, g.castable(q, 'reverence')!, false, q === p ? undefined : p))) return;
  if (takeReflected(g)) return void g.log('【虔敬术】被反射了，没有效果');
  const sums = n === 1 ? [1, 2, 3, 4, 5, 6] : [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const v = Number(yield* g.ask(p.seat, 'choice', '虔敬术：祈祷结果选几？', sums.map((x) => ({ v: String(x), label: String(x), rate: rate(splitSum(x, n)) }))));
  g.log(`${p.name} 直接选了祈祷结果 ${v}`, { seat: p.seat });
  return splitSum(v, n);
}

/** 托钵僧：祈祷掷骰后，每付 1 金币点数 +1 */
function* mendicant(g: Game, p: Player, sum: number, where: string): Gen<number> {
  if (!hasFol(p, 'mendicant') || p.gold <= 0) return sum;
  const k = Math.min(p.gold, (where === 'temple' ? 12 : 6) - sum);
  if (k <= 0) return sum;
  const opts: Option[] = Array.from({ length: k + 1 }, (_, i) => ({ v: String(i), label: i ? `付 ${i} 金币（${sum + i}）` : `不付（${sum}）`, rate: prayVal(where, sum + i) - prayVal(where, sum) - i * 0.08 }));
  const v = Number(yield* g.ask(p.seat, 'buy', `托钵僧：祈祷结果是 ${sum}，每付 1 金币 +1，要付多少？`, opts, { resp: { def: '0', src: 'mendicant' } }));
  if (!v) return sum;
  g.loseGold(p, v);
  g.log(`托钵僧为 ${p.name} 祈福，结果 +${v}：${sum + v}`, { seat: p.seat });
  return sum + v;
}

/** 心智衰弱：直到回合结束智力 -3（角色不低于智力值） */
const feebleAmount = (g: Game, t: Player) => Math.min(3, Math.max(0, craft(g.s, t) - craftValue(t)));
function feeble(g: Game, t: Player) {
  const k = feebleAmount(g, t);
  if (k <= 0) return void g.log(`${t.name} 的智力已经不能再降低了`, { seat: t.seat });
  t.boostCraft = (t.boostCraft ?? 0) - k;
  const map = (g.s.ext.feeble ??= {}) as Record<number, number>;
  map[t.seat] = (map[t.seat] ?? 0) + k;
  g.log(`${t.name} 心智衰弱，本回合智力 -${k}`, { kind: 'warn', seat: t.seat });
}

/** 小漩涡：这一格能扫掉多少（别人的法术为正，自己的为负） */
function vortexScore(g: Game, p: Player, sp: string): number {
  let n = 0;
  for (const q of g.living()) if (q.space === sp && !spellImmune(g.s, q)) n += q === p ? -(q.spells.length - 1) : q.spells.length;
  for (const c of g.s.spaces[sp]?.cards ?? []) if (c.id === 'hex' || c.id === 'barrier') n += c.owner === p.seat ? -1 : 1;
  return n;
}
/** 魔导师能派去并肩作战的随从 */
const magusFollowers = (p: Player) => p.followers.filter((f) => !f.raised && !f.charmed);
/** 小漩涡能卷到东西的格子：有角色带着法术，或有妖咒 / 屏障 */
const vortexSpaces = (g: Game, p: Player) => Object.keys(g.s.spaces).filter((sp) => g.living().some((q) => q.space === sp && !spellImmune(g.s, q) && q.spells.length) || g.s.spaces[sp].cards.some((c) => c.id === 'hex' || c.id === 'barrier'));

/** 战斗结果的好坏（AI 用） */
const outcome = ([me, foe]: [number, number]) => (me > foe ? 1 : me === foe ? 0.2 : -0.6);

/** 先试着改骰子，看看攻击点数，再改回来 */
function trial(roll: { mine: number[]; score: () => [number, number] }, i: number, v: number): [number, number] {
  const old = roll.mine[i];
  roll.mine[i] = v;
  const r = roll.score();
  roll.mine[i] = old;
  return r;
}

/** 月之咒（改为 6）、荒野之赐（+1–3，至多到 6）：掷骰之后弃掉奖励改点数。gain 估计改成 v 的收益 */
function* diceRewards(g: Game, p: Player, dice: number[], gain: (i: number, v: number) => number, what: string): Gen {
  if (!dice.length || !dice[0]) return;
  const i = dice.indexOf(Math.min(...dice.filter((d) => d > 0)));
  if (p.rewards?.includes('qr_moon_charm') && dice[i] < 6 && gain(i, 6) > 0) {
    if (yield* g.yesNo(p.seat, `${what}：要不要弃掉【月之咒】，把 ${dice[i]} 改成 6？`, '改成 6', '不用', [gain(i, 6) - 0.3, 0], { resp: { src: 'qr_moon_charm' } })) {
      dropReward(g, p, 'qr_moon_charm');
      dice[i] = 6;
      g.log(`【月之咒】：${p.name} 的骰子改成了 6`, { seat: p.seat });
    }
  }
  const j = dice.indexOf(Math.min(...dice.filter((d) => d > 0)));
  const room = Math.min(3, 6 - dice[j]);
  if (p.rewards?.includes('qr_gift_of_the_wild') && room > 0 && gain(j, dice[j] + room) > 0) {
    const opts: Option[] = [{ v: '0', label: '不用', rate: 0 }];
    for (let k = 1; k <= room; k++) opts.push({ v: String(k), label: `+${k}（${dice[j] + k}）`, rate: gain(j, dice[j] + k) - 0.3 - k * 0.01 });
    const v = Number(yield* g.ask(p.seat, 'choice', `${what}：要不要弃掉【荒野之赐】，给 ${dice[j]} 加上最多 3？`, opts, { resp: { def: '0', src: 'qr_gift_of_the_wild' } }));
    if (v) {
      dropReward(g, p, 'qr_gift_of_the_wild');
      dice[j] += v;
      g.log(`【荒野之赐】：${p.name} 的骰子 +${v}`, { seat: p.seat });
    }
  }
}

/** 财富传闻（圣池版）：所在区域和牌上剩下的金币 */
interface Rumour { region: string; gold: number }

/** 侠义骑士的援助：本场战斗的敌人、加成、是否已经开打 */
interface KnightAid { knight: number; for: number; turn: number; uids: number[]; bonus: number; fought?: boolean }

/** 从马厩牌堆拿一张（kind 指定种类；null 任选），可选付钱 */
function* takeStable(g: Game, p: Player, kind: string | null, prompt: string, price?: (id: string) => number): Gen<boolean> {
  const deck = g.s.decks.stables ?? [];
  const ids = [...new Set(deck)].filter((id) => !kind || kindOf(id) === kind).filter((id) => !price || p.gold >= price(id));
  if (!ids.length) return false;
  const opts: Option[] = ids.map((id) => ({ v: id, label: `${cardName(id)}${price ? `（${price(id)} 金币）` : ''}`, rate: itemValue(g, p, { uid: 0, id }) - (price ? price(id) * 0.12 : 0) }));
  if (price) opts.push({ v: 'none', label: '不买', rate: 0 });
  const v = ids.length === 1 && !price ? ids[0] : yield* g.ask(p.seat, 'buy', prompt, opts);
  if (v === 'none') return false;
  if (price) g.loseGold(p, price(v));
  const c = g.takeShop('stables', v);
  if (c) yield* g.give(p, c);
  return !!c;
}

/** 律法使者 / 圣池版的许愿 */
function* wish(g: Game, p: Player, who: string): Gen {
  const v = yield* g.ask(p.seat, 'choice', `${who}：许什么愿？`, [
    { v: 'spell', label: '1 个法术', rate: p.spells.length < spellLimit(g.s, p) ? 0.5 : -1 },
    { v: 'str', label: '1 点力量', rate: 0.7 },
    { v: 'craft', label: '1 点智力', rate: 0.65 },
    { v: 'gold', label: '1 金币', rate: 0.1 },
    { v: 'life', label: '1 条生命', rate: 0.4 },
    { v: 'fate', label: '1 点命运', rate: 0.3 },
    { v: 'tp', label: '传送到本区域任意一格', rate: 0 },
  ]);
  if (v === 'spell') yield* g.gainSpell(p, 1);
  else if (v === 'str') g.gainStr(p, 1);
  else if (v === 'craft') yield* g.gainCraft(p, 1);
  else if (v === 'gold') g.gainGold(p, 1);
  else if (v === 'life') g.gainLife(p, 1);
  else if (v === 'fate') g.gainFate(p, 1);
  else {
    const to = yield* pickSpace(g, p, regionSpaces(p.space).filter((x) => x !== p.space), '传送到哪一格？');
    g.moveTo(p, to, `被${who}传送`);
    throw new Moved(true);
  }
}

/** 救赎者 / 叛离者 / 仪式大师：翻开时向某些阵营收取，交给第一个来访的另一阵营 */
const COLLECTORS: Record<string, { payers: Alignment[]; receiver: Alignment; what: 'fate' | 'gold' | 'life' }> = {
  redeemer: { payers: ['evil', 'neutral'], receiver: 'good', what: 'fate' },
  renegade: { payers: ['good', 'evil'], receiver: 'neutral', what: 'gold' },
  ritual_master: { payers: ['good', 'neutral'], receiver: 'evil', what: 'life' },
};
const WHAT_ZH = { fate: '点命运', gold: '金币', life: '条生命' };

/** 恶魔领主结局：王冠上的连战（智力 12、4 条命） */
function* demonLord(g: Game, p: Player): Gen {
  let lives = (g.s.ext.demonLives as number | undefined) ?? 4;
  while (lives > 0 && alive(p)) {
    const r = yield* fightCreature(g, p, { name: '恶魔领主', value: 12, psychic: true, inner: true, art: 'demon_lord' }, { noEvade: true, noProxy: true });
    if (!alive(p)) return;
    if (r !== 'win') {
      g.s.ext.demonLives = lives;
      throw new EndTurn('败给恶魔领主');
    }
    lives--;
    g.s.ext.demonLives = lives;
    g.log(`恶魔领主失去 1 条生命，还剩 ${lives} 条`, { kind: 'warn', seat: p.seat });
  }
  if (lives <= 0) throw new GameOver(p.seat, '夺走了恶魔领主的最后一条生命');
}

/** 审判日：所有人投命运，然后掷骰审判 */
function* judgementDay(g: Game, p: Player): Gen {
  if (g.s.ext.judged) return;
  g.s.ext.judged = true;
  let light = 0;
  let dark = 0;
  const n = g.s.players.length;
  for (let k = 0; k < n; k++) {
    const q = g.p((p.seat + k) % n);
    if (!alive(q)) continue;
    const v = yield* g.ask(q.seat, 'choice', `审判日：为 ${p.name} 投下光明还是黑暗？`, [
      { v: 'light', label: '光明（审判点数 +1）', rate: q === p || q.align === p.align ? 0.6 : -0.3 },
      { v: 'dark', label: '黑暗（审判点数 -1）', rate: q === p || q.align === p.align ? -0.3 : 0.6 },
    ]);
    if (v === 'light') light++;
    else dark++;
  }
  const [d] = yield* g.roll(p, 1, `审判日（+${light} −${dark}）`, { fate: false });
  const r = Math.max(1, d + light - dark);
  g.log(`审判结果：${r}`, { kind: 'warn' });
  if (r === 1) {
    g.log('没人被认定配得上胜利：审判日作废，改回照常使用谕令术', { kind: 'warn' });
    g.s.ending = 'command';
    return;
  }
  if (r <= 3) return void (yield* g.die(p, '审判日'));
  if (r <= 5) {
    const allies = g.living().filter((q) => q.align === p.align);
    throw new GameOver(p.seat, `审判日：${ALIGN_ZH[p.align]}阵营（${allies.map((q) => q.name).join('、')}）一同获胜`, allies.map((q) => q.seat));
  }
  throw new GameOver(p.seat, '审判日：被认定配得上胜利');
}

register({
  ending: {
    end_demon_lord: {
      id: 'end_demon_lord', pack: 'sacred_pool', name: '恶魔领主',
      text: '王冠上的角色必须用智力攻击恶魔领主（智力 12、4 条生命），每赢一次夺走他 1 条生命，然后接着打；落败或平手就结束回合，下回合继续。夺走他最后一条生命的角色获胜。王冠上没人时他回满生命；有人在王冠上时，其他人不能穿过威能之门。',
      *turnStart(g) {
        if (!g.living().some((q) => q.space === 'crown') && ((g.s.ext.demonLives as number | undefined) ?? 4) < 4) {
          g.s.ext.demonLives = 4;
          g.log('王冠上没人了，恶魔领主恢复了全部生命');
        }
      },
      *crownArrive(g, p) {
        yield* demonLord(g, p);
      },
      *crownTurn(g, p) {
        yield* demonLord(g, p);
        return true;
      },
    },
    end_judgement_day: {
      id: 'end_judgement_day', pack: 'sacred_pool', name: '审判日',
      text: '第一个登上王冠的角色接受审判：每名角色投光明（+1）或黑暗（−1），他再掷 1 颗骰：1 审判作废，改用谕令术；2–3 他被杀死；4–5 他和同阵营的角色一同获胜；6+ 他获胜。',
      *crownArrive(g, p) {
        yield* judgementDay(g, p);
      },
      *crownTurn(g, p) {
        if (g.s.ending !== 'end_judgement_day') return false;
        yield* judgementDay(g, p);
        return false;
      },
    },
    end_sacred_pool: {
      id: 'end_sacred_pool', pack: 'sacred_pool', name: '圣池', revealedOnly: true,
      text: '回合开始时没有术士任务的角色可以接 1 个；弃掉的任务奖励面朝下留着计数，阵亡也保留。第一个带着 4 张以上任务奖励登上谕令王冠的角色获胜。',
      crownReady: (g, p) => rewardCount(g, p) >= 4,
      *turnStart(g, p) {
        if (alive(p) && !p.quest && (yield* g.yesNo(p.seat, '圣池：要不要接 1 个术士任务？', '接受', '不接', [0.6, 0]))) yield* acceptQuest(g, p, 'q_fm_roll');
      },
      *crownArrive(g, p) {
        const n = rewardCount(g, p);
        if (n >= 4) throw new GameOver(p.seat, `带着 ${n} 张任务奖励登上谕令王冠`);
        g.log(`${p.name} 的任务奖励还不够（${n}/4）`, { seat: p.seat });
      },
      *crownTurn(g, p) {
        const n = rewardCount(g, p);
        if (n >= 4) throw new GameOver(p.seat, `带着 ${n} 张任务奖励登上谕令王冠`);
        return true;
      },
    },
  },

  event: {
    *angel_of_mercy(g, p) {
      g.heal(p);
    },
    *avatar_of_justice(g, p) {
      if (p.align === 'neutral') g.gainStr(p, 1);
      else {
        p.alignTurn = -1;
        g.setAlign(p, 'neutral');
      }
    },
    *discordant_dirge(g) {
      const foes = g.s.advDiscard.filter((id) => CARD[id]?.type === 'enemy');
      g.s.advDiscard = g.s.advDiscard.filter((id) => CARD[id]?.type !== 'enemy');
      for (let i = foes.length - 1; i > 0; i--) {
        const j = g.rand(i + 1);
        [foes[i], foes[j]] = [foes[j], foes[i]];
      }
      g.s.adventure.push(...foes);
      g.log(`不谐挽歌：${foes.length} 个敌人回到了冒险牌堆顶`, { kind: 'warn' });
    },
    *equinox(g, p, c, rest) {
      void c;
      for (const q of g.living()) if (q !== p && q.align !== 'neutral') yield* missTurn(g, q, false);
      if (p.align !== 'neutral') yield* missTurn(g, p, rest);
    },
    *glorious_hymn(g, p, c, rest) {
      void c;
      for (const q of g.living()) if (q !== p && q.align !== 'good') yield* missTurn(g, q, false);
      if (p.align !== 'good') yield* missTurn(g, p, rest);
    },
    *fallen_angel(g, p) {
      if (p.fate > 0) {
        if (yield* g.fetchSave(p, '失去全部命运', p.fate)) return;
        p.fate = 0;
        p.dark = 0;
        g.log(`${p.name} 失去了全部命运`, { kind: 'loss', seat: p.seat });
      } else yield* g.loseLife(p, 2, '堕落天使');
    },
    *fortunes_fool(g) {
      g.s.ext.foolUntil = g.s.round + 2;
      for (const q of g.s.players) q.noFate = true;
      g.log('命运弄人：两轮之内所有人都不能获得或花费命运', { kind: 'warn' });
    },
    *hate_monger(g, p) {
      const fol = p.followers.filter((f) => f.id !== 'cursed_by_a_hag');
      if (!fol.length) return;
      const f = fol[g.rand(fol.length)];
      // 生魂替身：这名随从反目（战斗后离开）整个免掉
      if (yield* g.fetchSave(p, `【${cardName(f.id)}】受煽动反目离开`, cardWorth(f))) return;
      g.log(`【${cardName(f.id)}】受到煽动，向 ${p.name} 发起攻击`, { kind: 'warn', seat: p.seat });
      yield* fightCreature(g, p, { name: cardName(f.id), value: 3, psychic: true, art: f.id }, { noEvade: true });
      if (p.followers.includes(f)) yield* g.loseFollower(p, f, '仇恨煽动者');
    },
    *portent(g) {
      for (const q of g.living()) if (!q.quest && (yield* g.yesNo(q.seat, '预兆：要不要接 1 个术士任务？', '接受', '不接', [0.4, 0]))) yield* acceptQuest(g, q, 'q_fm_roll');
    },
    *rumour_of_riches_pool(g, p) {
      const d = g.d6();
      // 两张财富传闻可以同时在场（各自的区域、各自的金币）
      ((g.s.ext.rumourPools ??= []) as Rumour[]).push({ region: regionOf(p.space), gold: d });
      g.log(`传闻说本区域藏着 ${d} 金币：移动掷出 1 的角色可以拿走 1 金币`, { kind: 'roll', dice: [d] });
    },
    *spiteful_imp(g, p) {
      const qs = g.others(p).filter((q) => !['inner', 'crown'].includes(regionOf(q.space)) && q.space !== 'c30');
      if (!qs.length) return;
      const t = g.p(Number(yield* g.ask(p.seat, 'target', '怀恨小鬼：传送到谁那里？（必须遭遇他）', qs.map((q) => ({ v: String(q.seat), label: `${q.name}（${spaceName(q.space)}）`, rate: (strength(g.s, p, { battle: true }) - strength(g.s, q, { battle: true })) / 4 })))));
      g.moveTo(p, t.space, '被小鬼传送');
      yield* encounterCharacter(g, p, t, true);
      throw new EndTurn();
    },
  },

  enemy: {
    firemane: {
      *onKill(g, p, c) {
        yield* keepTrophy(g, p, c, false);
        // 战利品被别的效果拿走（食尸鬼复活成随从等）就不能再换
        if (p.trophies.includes(c) && (g.s.decks.stables ?? []).some((id) => kindOf(id) === 'riding_horse') && (yield* g.yesNo(p.seat, '火鬃马：要不要交出这张战利品，改从马厩牌堆拿 1 匹坐骑？', '要坐骑', '留作战利品', [0.5, 0.2]))) {
          p.trophies = p.trophies.filter((x) => x !== c);
          g.discard(c);
          yield* takeStable(g, p, 'riding_horse', '拿哪匹？');
        }
      },
    },
    fel_steed: {
      *onKill(g, p, c) {
        yield* keepTrophy(g, p, c, true);
        // 战利品被别的效果拿走（食尸鬼复活成随从等）就不能再换
        if (p.trophies.includes(c) && (g.s.decks.stables ?? []).some((id) => kindOf(id) === 'warhorse') && (yield* g.yesNo(p.seat, '邪魔战驹：要不要交出这张战利品，改从马厩牌堆拿 1 匹战马？', '要战马', '留作战利品', [0.6, 0.2]))) {
          p.trophies = p.trophies.filter((x) => x !== c);
          g.discard(c);
          yield* takeStable(g, p, 'warhorse', '拿哪匹？');
        }
      },
    },
    infernal_legion: {
      noEvadeIf: (g, p) => p.align === 'good',
      *before(g, p) {
        if (p.align === 'evil' && (yield* g.yesNo(p.seat, '地狱军团放邪恶角色通行：要不要回避它？', '回避', '攻击', [0.8, 0]))) return 'skip';
      },
    },
    heavenly_host: {
      noEvadeIf: (g, p) => p.align === 'evil',
      *before(g, p) {
        if (p.align === 'good' && (yield* g.yesNo(p.seat, '天军放善良角色通行：要不要回避它？', '回避', '攻击', [0.8, 0]))) return 'skip';
      },
    },
    vindicator: {
      value: (g, p) => SACRED_POOL_ALIGNMENT_STR.vindicator[p.align],
      *onKill(g, p, c) {
        g.discard(c);
        g.gainStr(p, 1);
      },
    },
    wrathborn_knight: { bonusDie: (r) => r < 4 },
    wrathborn_warrior: { bonusDie: (r) => r < 2 },
    wrathborn_acolyte: { bonusDie: (r) => r < 2 },
    wrathborn_witch: { bonusDie: (r) => r < 4 },
    wretched: { noFate: true },
    shadowsoul: { noFate: true },
    dark_fey: {
      extraDie: true,
      // 掷出对子：无论胜负，战斗结束后变成蟾蜍 3 回合
      *afterDoubles(g, p) {
        if (p.toad) return;
        g.log(`黑暗妖精掷出了对子：${p.name} 变成了一只黏糊糊的小蟾蜍`, { kind: 'warn', seat: p.seat });
        g.toadify(p);
      },
    },
    swamp_siren: {
      *onDefeat(g, p) {
        g.s.ext[`siren${p.seat}`] = true;
      },
    },
    ebony_sentinel: { noEvade: true },
    ivory_sentinel: { noEvade: true },
  },

  onDraw: {
    *deathstalker(g, p, c) {
      p.followers.push(c);
      g.log(`${p.name} 被死亡追猎者盯上了`, { kind: 'warn', seat: p.seat, card: c.id });
      return true;
    },
    *false_prophet(g, p, c) {
      p.followers.push(c);
      g.log(`${p.name} 被伪先知缠上了`, { kind: 'warn', seat: p.seat, card: c.id });
      return true;
    },
    *redeemer(g, p, c) {
      yield* collect(g, c);
      return false;
    },
    *renegade(g, p, c) {
      yield* collect(g, c);
      return false;
    },
    *ritual_master(g, p, c) {
      yield* collect(g, c);
      return false;
    },
  },

  stranger: {
    *augur(g, p, c) {
      const cards: string[] = [];
      for (let i = 0; i < 6 && g.s.adventure.length; i++) cards.push(g.s.adventure.pop()!);
      const events = cards.filter((id) => CARD[id]?.type === 'event');
      for (const id of cards) if (CARD[id]?.type !== 'event') g.s.advDiscard.push(id);
      // 事件按玩家选的顺序面朝下放回牌堆顶：先选的在最上面。
      // 先原样放回牌堆顶，选完顺序再重排这几张（询问期间牌不悬空）
      g.s.adventure.push(...events);
      const order: string[] = [];
      const left = [...events];
      while (left.length > 1) {
        const v = yield* g.ask(p.seat, 'choice', `占卜师：第 ${order.length + 1} 张放哪张事件？（越先选越早被抽到）`, [...new Set(left)].map((id) => ({ v: id, label: cardName(id), hint: CARD[id].text })));
        order.push(...left.splice(left.indexOf(v), 1));
      }
      order.push(...left);
      g.s.adventure.splice(g.s.adventure.length - events.length, events.length, ...[...order].reverse());
      if (events.length) g.log(`占卜师排好的事件：${order.map((id) => '【' + cardName(id) + '】').join('、')}`, { to: p.seat });
      g.log(`占卜师：${events.length} 张事件被放回了冒险牌堆顶`, { seat: p.seat });
      if (!events.length) discardHere(g, p, c);
    },
    *grace_hearted(g, p) {
      const opts: Option[] = [];
      if (p.fate < fateValue(p)) opts.push({ v: 'fate', label: '恢复 1 点命运', rate: 0.3 });
      if (p.lives < lifeValue(p)) opts.push({ v: 'life', label: '恢复 1 条生命', rate: 0.6 });
      if (!opts.length) return;
      const v = opts.length === 1 ? opts[0].v : yield* g.ask(p.seat, 'choice', '仁心者：恢复哪一项？', opts);
      if (v === 'fate') g.replenishFate(p, 1);
      else g.heal(p, 1);
    },
    *lawbringer(g, p, c) {
      if (p.align !== 'neutral') return void g.log('律法使者只理会中立的角色', { seat: p.seat });
      discardHere(g, p, c);
      yield* wish(g, p, '律法使者');
    },
    *redeemer(g, p, c) {
      yield* payout(g, p, c);
    },
    *renegade(g, p, c) {
      yield* payout(g, p, c);
    },
    *ritual_master(g, p, c) {
      yield* payout(g, p, c);
    },
    *warlocks_apprentice(g, p, c) {
      if (!p.quest) {
        if (!(yield* g.yesNo(p.seat, '术士学徒：要不要接 1 个术士任务？', '接受', '不接', [0.5, 0]))) return;
        discardHere(g, p, c);
        yield* acceptQuest(g, p, 'q_fm_roll');
      } else {
        g.s.extraTurns++;
        g.log(`${p.name} 这回合结束后再行动一回合`, { kind: 'warn', seat: p.seat });
      }
    },
  },

  place: {
    *cathedral(g, p) {
      yield* visitKind(g, p, 'chapel');
      yield* spaceEffect(g, p, 'chapel');
    },
    *necropolis(g, p) {
      yield* visitKind(g, p, 'graveyard');
      yield* spaceEffect(g, p, 'graveyard');
    },
    // R4 原文：牌上各放 1 张善良、邪恶、中立阵营卡，每次拜访拿 1 张改成那个阵营，拿过的阵营不能再选
    *pantheon_s(g, p, c) {
      const taken = c.held ?? [];
      const left = (['good', 'neutral', 'evil'] as Alignment[]).filter((a) => !taken.includes(a) && a !== p.align);
      if (!left.length) return;
      const v = yield* g.ask(p.seat, 'choice', '万神殿：要不要拿 1 张阵营卡，改变阵营？', [{ v: 'none', label: '不改', rate: 0 }, ...left.map((a) => ({ v: a, label: `改为${ALIGN_ZH[a]}`, rate: -0.3 }))]);
      if (v === 'none') return;
      p.alignTurn = -1;
      if (!g.setAlign(p, v as Alignment)) return;
      c.held = [...taken, v];
      if (c.held.length >= 3) {
        g.log('三张阵营卡都被拿走了，万神殿倒塌了');
        discardHere(g, p, c);
      }
    },
    *glittering_gorge(g, p, c) {
      if (c.n === undefined) c.n = 4;
      c.n--;
      g.gainGold(p, 1);
      if (c.n <= 0) discardHere(g, p, c);
    },
    *livery_stable(g, p) {
      yield* takeStable(g, p, null, '马行：买哪一匹？', (id) => SACRED_POOL_LIVERY_PRICES[CARD[id].en] ?? 3);
    },
    *reliquary(g, p, c) {
      if (!c.held) {
        c.held = [];
        for (let i = 0; i < 4; i++) {
          const r = g.s.decks.reward?.pop();
          if (r) c.held.push(r);
        }
      }
      const tal = p.objects.find((o) => kindOf(o.id) === 'talisman');
      if (!tal || !c.held.length) return;
      const v = yield* g.ask(p.seat, 'choice', '遗物龛：要不要弃掉 1 张护符，换 1 张任务奖励？', [{ v: 'none', label: '不换', rate: 0.2 }, ...c.held.map((id) => ({ v: id, label: cardName(id), hint: CARD[id].text, rate: 0 }))]);
      if (v === 'none') return;
      c.held.splice(c.held.indexOf(v), 1);
      dropCard(g, p, tal);
      if (!c.held.length) discardHere(g, p, c);
      yield* gainReward(g, p, v);
    },
  },

  spell: {
    cheat_fate: {
      when: ['other'],
      usable: (g, p, t) => !!t && 'fate' in t && (t as Player).fate > 0,
      rate: 0.3,
      *castOn(g, p, t) {
        const n = t.fate;
        if (yield* g.fetchSave(t, `被 ${p.name} 夺走全部命运`, n)) return;
        t.fate = 0;
        t.dark = 0;
        g.gainFate(p, n);
      },
    },
    generosity: {
      when: ['other'],
      usable: (g, p, t) => !!t && 'gold' in t && (t as Player).gold > 0,
      rate: 0.4,
      *castOn(g, p, t) {
        g.gainGold(p, t.gold);
        t.gold = 0;
      },
    },
    life_tap: {
      when: ['other'],
      rate: 0.3,
      *castOn(g, p, t) {
        yield* g.loseLife(t, 1, '汲命术');
        g.gainLife(p, 1);
      },
    },
    invoke_favour: {
      when: ['other'],
      rate: 0,
      *castOn(g, p, t) {
        yield* pray(g, t, 'temple');
      },
    },
    vindication: {
      when: ['other'],
      rate: 0,
      *castOn(g, p, t) {
        // 神裁术也是祈祷：牧师、虔敬术、托钵僧等祈祷效果照样适用
        const rate = (x: number[]) => prayVal('vindication', x[0]);
        let chosen: number[] | undefined;
        for (const h of REG.hooks) if (h.beforePray) {
          const r = yield* h.beforePray(g, t, 'vindication', 1, rate);
          if (r && !chosen) chosen = r;
        }
        let [d] = chosen ?? (yield* g.roll(t, 1, '神裁术', { rate }));
        for (const h of REG.hooks) if (h.prayRoll) {
          const r = yield* h.prayRoll(g, t, d, 'vindication');
          if (r === 'skip') return;
          d = Math.min(6, r);
        }
        if (d === 1) yield* g.die(t, '神裁术');
        else if (d === 2) yield* g.loseLife(t, 2, '神裁术');
        else if (d === 3) {
          if (!(yield* g.fetchSave(t, '失去全部命运', t.fate))) {
            t.fate = 0;
            t.dark = 0;
          }
        } else if (d === 5) g.heal(t);
        else if (d === 6) g.replenishFate(t);
      },
    },
    feeble_mind: {
      when: ['battle', 'other'],
      rate: 0.3,
      usable: (g, p, t) => !!t && ('seat' in t ? !spellImmune(g.s, t as Player) && feebleAmount(g, t as Player) > 0 : (t as Foe).psychic && !(t as Foe).inner),
      *castOn(g, p, t) {
        feeble(g, t);
      },
      *battle(g, p, c, foe) {
        if ('seat' in foe) return void feeble(g, foe as Player);
        g.log(`${(foe as Foe).name} 心智衰弱，智力 -3`, { seat: p.seat });
        return { extra: 3 };
      },
    },
    // 随时对任意一格施放（S10）：回合开始菜单、战斗前、别人回合开始时都能施放；可以选任意一格（有东西可卷的格子）
    mini_vortex: {
      when: ['start'],
      rate: 0.2,
      usable: (g, p) => vortexSpaces(g, p).length > 0,
      rateNow: (g, p) => (vortexSpaces(g, p).some((sp) => vortexScore(g, p, sp) >= 2) ? 0.2 : -0.3),
      any: (g, p, a) => (a.at !== 'battle' && a.at !== 'other' ? null : vortexSpaces(g, p).some((sp) => vortexScore(g, p, sp) >= 2) ? 0.2 : -0.3),
      *cast(g, p) {
        const list = vortexSpaces(g, p);
        if (!list.length) return;
        const sp = list.length === 1 ? list[0] : yield* g.ask(p.seat, 'choice', '小漩涡：对哪一格施放？', list.map((x) => ({ v: x, label: spaceName(x), rate: vortexScore(g, p, x) / 3 })), { spaces: list });
        g.log(`小漩涡席卷了${spaceName(sp)}`, { kind: 'warn', space: sp });
        for (const q of g.living()) if (q.space === sp && !spellImmune(g.s, q) && q.spells.length) yield* nullifyEffect(g, q);
        const st = g.s.spaces[sp];
        for (const c of st.cards.filter((x) => x.id === 'hex' || x.id === 'barrier')) {
          st.cards = st.cards.filter((x) => x !== c);
          g.discard(c);
          g.log(`${spaceName(sp)}上的【${cardName(c.id)}】被卷走了`, { space: sp });
        }
      },
    },
    // 随时对任意角色施放（S10）：回合开始菜单、战斗前、别人回合开始时都能施放；阵营决定结果的遭遇之前也会问（见 druidShift）
    temporary_change: {
      when: ['start'],
      rate: -0.2,
      any: (g, p, a) => (a.at === 'battle' || a.at === 'other' ? -0.3 : null),
      *cast(g, p) {
        const list = g.living().filter((q) => q === p || !spellImmune(g.s, q));
        const t = g.p(Number(yield* g.ask(p.seat, 'target', '暂时转变：改变谁的阵营？', list.map((q) => ({ v: String(q.seat), label: `${q === p ? '自己' : q.name}（${ALIGN_ZH[q.align]}）` })))));
        const a = (yield* g.ask(p.seat, 'choice', `把 ${t.name} 暂时改成哪个阵营？`, (['good', 'neutral', 'evil'] as Alignment[]).filter((x) => x !== t.align).map((x) => ({ v: x, label: ALIGN_ZH[x] })))) as Alignment;
        applyTempChange(g, t, a);
      },
    },
  },

  hooks: [
    {
      *setup(g) {
        if (!on(g)) return;
        const list = g.s.decks.reward;
        if (list) for (let i = list.length - 1; i > 0; i--) {
          const j = g.rand(i + 1);
          [list[i], list[j]] = [list[j], list[i]];
        }
      },
      *charStart(g, p) {
        // 侠义骑士 / 恐怖骑士：开局从马厩牌堆拿坐骑 / 战马
        if (isChar(p, 'chivalric_knight')) yield* takeStable(g, p, 'riding_horse', '侠义骑士：开局的坐骑');
        if (isChar(p, 'dread_knight')) yield* takeStable(g, p, 'warhorse', '恐怖骑士：开局的战马');
      },
      *onDeath(g, p) {
        // 任务奖励随角色阵亡全部弃掉（圣池结局下面朝下留着：rewardCount 按拿到过的总数计）
        p.rewards = [];
        for (const c of (g.s.ext[`names${p.seat}`] as CardInst[] | undefined) ?? []) g.discard(c);
        delete g.s.ext[`names${p.seat}`];
        delete g.s.ext[`lotd${p.seat}`];
        delete g.s.ext[`lightning${p.seat}`];
        // 停滞术截下的牌放回牌堆顶
        for (const id of (g.s.ext[`stasis${p.seat}`] as string[] | undefined) ?? []) toDeckTop(g, id);
        delete g.s.ext[`stasis${p.seat}`];
      },
      *questReward(g, p) {
        // 誓约随从：完成任务时离开
        for (const f of [...p.followers]) if (f.id === 'oathsworn_guide' || f.id === 'oathsworn_oracle') yield* g.loseFollower(p, f, '完成任务');
        if (!rewardsOn(g) || !g.s.decks.reward?.length) return false;
        if (!(yield* g.yesNo(p.seat, '完成任务：拿护符，还是抽 1 张任务奖励？', '拿护符', '抽任务奖励', [p.objects.some((o) => kindOf(o.id) === 'talisman') ? -0.3 : 0.7, 0]))) {
          yield* gainReward(g, p);
          return true;
        }
        return false;
      },
      *turnStart(g, p) {
        // 命运弄人到期
        const fool = g.s.ext.foolUntil as number | undefined;
        if (fool !== undefined && g.s.round >= fool) {
          delete g.s.ext.foolUntil;
          for (const q of g.s.players) q.noFate = false;
          g.log('命运弄人的效果结束了');
        }
        // 暂时转变到期
        const tmp = g.s.ext[`tempAlign${p.seat}`] as { until: number; from: Alignment } | undefined;
        if (tmp && g.s.round >= tmp.until) {
          delete g.s.ext[`tempAlign${p.seat}`];
          p.alignTurn = -1;
          g.setAlign(p, tmp.from);
        }
        if (p.rewards?.includes('qr_prolific_pockets') && p.gold === 0) g.gainGold(p, 1);
        if (isChar(p, 'magus') && !p.spells.length) yield* g.gainSpell(p, 1);
        // 停滞术：回合开始把截下的牌放回其牌堆顶
        const held = g.s.ext[`stasis${p.seat}`] as string[] | undefined;
        if (held) {
          for (const id of held) toDeckTop(g, id);
          delete g.s.ext[`stasis${p.seat}`];
          g.log(`${p.name} 把【停滞术】截下的 ${held.length} 张牌放回了牌堆顶`, { seat: p.seat });
        }
      },
      *turnEnd(g, p) {
        // 心智衰弱到期
        const fm = g.s.ext.feeble as Record<number, number> | undefined;
        if (fm) {
          for (const [seat, k] of Object.entries(fm)) {
            const q = g.p(Number(seat));
            q.boostCraft = (q.boostCraft ?? 0) + k;
          }
          delete g.s.ext.feeble;
        }
        delete g.s.ext.knightAid;
        for (const k of Object.keys(g.s.ext)) if (k.startsWith('stalk')) delete g.s.ext[k];
        // 伪先知：本回合拜访过女魔法师，可以弃掉他
        if (g.s.ext[`prophet${p.seat}`]) {
          delete g.s.ext[`prophet${p.seat}`];
          const fp = p.followers.find((f) => f.id === 'false_prophet');
          if (fp && alive(p) && (yield* g.yesNo(p.seat, '拜访过女魔法师了：要不要甩掉伪先知？', '甩掉', '留着', [1, -1], { resp: { src: 'false_prophet' } }))) yield* g.loseFollower(p, fp, '甩掉伪先知');
        }
        // 侠义骑士在别人回合拿到的捕雷器：自己的回合结束后再连续进行两个回合
        const lt = g.s.ext[`lightning${p.seat}`] as number | undefined;
        if (lt) {
          delete g.s.ext[`lightning${p.seat}`];
          g.s.extraTurns += lt;
        }
      },
      // 死亡追猎者：战斗落败后真的失去了生命才被杀死；别的原因失去生命不算
      *beforeLoseLife(g, p, n, why, opts) {
        if (!opts?.fight) delete g.s.ext[`stalk${p.seat}`];
        return n;
      },
      *afterLoseLife(g, p) {
        if (!g.s.ext[`stalk${p.seat}`]) return;
        delete g.s.ext[`stalk${p.seat}`];
        if (!alive(p) || !p.followers.some((f) => f.id === 'deathstalker')) return; // 只管圣池原牌；冥界重印 deathstalker_n 由冥界包结算
        g.log(`死亡追猎者扑向了 ${p.name}`, { kind: 'warn', seat: p.seat });
        yield* g.die(p, '死亡追猎者');
      },
      // 牧师：每回合一次，弃 1 点命运防止失去生命
      *saveLife(g, p) {
        if (!isChar(p, 'cleric') || p.fate <= 0 || g.s.ext[`cleric${p.seat}`] === g.s.turn) return false;
        if (!(yield* g.yesNo(p.seat, '牧师：要不要弃掉 1 点命运，保住这条生命？（每回合一次）', '弃掉 1 点命运', '不用', [p.lives <= 2 ? 1 : 0.3, 0], { resp: { src: 'char:cleric', stakes: lifeStakes(p) } }))) return false;
        g.s.ext[`cleric${p.seat}`] = g.s.turn;
        loseOneFate(p);
        g.log(`${p.name} 弃掉 1 点命运，保住了生命`, { seat: p.seat });
        return true;
      },
      // 乌木哨兵拦善良 / 中立，象牙哨兵拦邪恶 / 中立：进入就必须停下
      mustStop(g, p) {
        const out: string[] = [];
        for (const [id, st] of Object.entries(g.s.spaces)) if (st.cards.some((c) => (c.id === 'ebony_sentinel' && p.align !== 'evil') || (c.id === 'ivory_sentinel' && p.align !== 'good'))) out.push(id);
        return out;
      },
      // 牧师：每回合一次，弃 1 点命运防止随从被杀死
      *followerKilled(g, p, f) {
        if (!isChar(p, 'cleric') || p.fate <= 0 || g.s.ext[`cleric${p.seat}`] === g.s.turn) return false;
        if (!(yield* g.yesNo(p.seat, `牧师：要不要弃掉 1 点命运，保住【${cardName(f.id)}】？（每回合一次）`, '弃掉 1 点命运', '不用', [itemValue(g, p, f) >= 0.3 ? 0.4 : -0.3, 0], { resp: { src: 'char:cleric' } }))) return false;
        g.s.ext[`cleric${p.seat}`] = g.s.turn;
        loseOneFate(p);
        g.log(`${p.name} 弃掉 1 点命运，保住了【${cardName(f.id)}】`, { seat: p.seat });
        return true;
      },
      // 亡者之运：牌上的命运可以代替支付
      spareFate(g, p) {
        return p.rewards?.includes('qr_luck_of_the_dead') ? (g.s.ext[`lotd${p.seat}`] as number | undefined) ?? 0 : 0;
      },
      paySpareFate(g, p) {
        const k = `lotd${p.seat}`;
        const left = (g.s.ext[k] as number | undefined) ?? 0;
        if (!p.rewards?.includes('qr_luck_of_the_dead') || left <= 0) return false;
        g.s.ext[k] = left - 1;
        g.log(`${p.name} 改从【亡者之运】上弃掉 1 点命运（还剩 ${left - 1}）`, { seat: p.seat });
        if (left - 1 <= 0) {
          delete g.s.ext[k];
          dropReward(g, p, 'qr_luck_of_the_dead');
          g.log('【亡者之运】用完了', { seat: p.seat });
        }
        return true;
      },
      // 侠义骑士：不能在战斗中攻击力量比自己低的角色（谕令王冠上除外）
      canAttack(g, a, b, psychic) {
        if (psychic || !isChar(a, 'chivalric_knight') || a.space === 'crown') return true;
        return strength(g.s, b) >= strength(g.s, a);
      },
      // 牧师恢复命运、虔敬术
      *beforePray(g, p, where, n, rate) {
        return yield* beforePrayer(g, p, n, rate);
      },
      // 托钵僧
      *prayRoll(g, p, sum, where) {
        return yield* mendicant(g, p, sum, where ?? 'chapel');
      },
      // 厄运术：别人即将掷骰时，让这颗骰直接为 1
      *beforeRoll(g, p, n, why, rate) {
        if (!on(g) || spellImmune(g.s, p)) return;
        const holders = g.others(p).filter((q) => !!g.castable(q, 'misfortune') && canCastNow(g, q));
        if (!holders.length) return;
        // AI：这颗骰掷出 1 比平均差多少
        let harm = -1;
        if (rate) {
          const rest = Array.from({ length: n - 1 }, () => 4);
          let avg = 0;
          for (let f = 1; f <= 6; f++) avg += rate([f, ...rest]) / 6;
          harm = avg - rate([1, ...rest]);
        }
        const ans = yield* g.askAll(holders.map((q) => ({
          seat: q.seat,
          tag: 'spell' as const,
          prompt: `${p.name} 要掷骰了（${why}）：要不要施放【厄运术】，让这颗骰直接变成 1？`,
          options: [{ v: 'no', label: '不施放', rate: 0 }, { v: 'yes', label: '施放', rate: harm - 0.5 }],
          resp: { def: 'no', src: 'misfortune' },
        })));
        const i = ans.indexOf('yes');
        if (i < 0) return;
        const q = holders[i];
        if (!(yield* castSpell(g, q, g.castable(q, 'misfortune')!, false, p))) return;
        if (takeReflected(g)) return void g.log('【厄运术】被反射了，没有效果');
        g.log(`厄运缠身：${p.name} 的骰子直接变成 1，不能重掷`, { kind: 'warn', seat: p.seat });
        return 1;
      },
      // 月之咒、荒野之赐（战斗以外的掷骰；只在能改善结果时询问）
      *rolled(g, p, dice, why, rate) {
        // 伪先知：拜访过（城市的）女魔法师之后可以弃掉他
        if (why.startsWith('女魔法师') && hasFol(p, 'false_prophet')) g.s.ext[`prophet${p.seat}`] = true;
        if (!rate || !p.rewards?.some((r) => r === 'qr_moon_charm' || r === 'qr_gift_of_the_wild')) return;
        const cur = rate(dice);
        yield* diceRewards(g, p, dice, (i, v) => rate(dice.map((x, j) => (j === i ? v : x))) - cur, why);
      },
      // 真理之剑、怒生魔杖、月之咒、荒野之赐（战斗中）
      *attackRolled(g, p, roll) {
        const top = () => Math.max(...roll.mine);
        // 对手禁止用物品 / 武器（克雷尔、龙亡灵）时，怒生魔杖、真理之剑都不能用
        const mu = magicUsable(g.s, {}, p) && !banned(foeRule(roll.vs), 'object');
        const sword = mu && !banned(foeRule(roll.vs), 'weapon');
        if (roll.psychic && mu && hasObj(p, 'wrathborn_wand') && top() < craftValue(p)) {
          const d = g.d6();
          g.log(`【怒生魔杖】：${p.name} 的攻击骰 ${top()} 低于智力，再掷 ${d} 加上`, { kind: 'roll', dice: [d], seat: p.seat });
          roll.mine[roll.mine.indexOf(top())] += d;
        }
        if (!roll.psychic && sword && hasObj(p, 'sword_of_truth') && roll.theirs.length && top() < Math.max(...roll.theirs)) {
          g.log(`【真理之剑】：${p.name} 的攻击骰 ${top()} 低于对手的 ${Math.max(...roll.theirs)}，改成 6`, { seat: p.seat });
          roll.mine[roll.mine.indexOf(top())] = 6;
        }
        if (!p.rewards?.some((r) => r === 'qr_moon_charm' || r === 'qr_gift_of_the_wild')) return;
        // 改的是较高那颗骰（战士两颗取高）
        const i = roll.mine.indexOf(top());
        const cur = outcome(roll.score());
        const one = [roll.mine[i]];
        yield* diceRewards(g, p, one, (_, v) => outcome(trial(roll, i, v)) - cur, '攻击骰');
        roll.mine[i] = one[0];
      },
      // 报复术：落败或打平后无视结果再打一次
      *refight(g, p, result) {
        const c = g.castable(p, 'retribution');
        if (!c || !canCastNow(g, p) || ['cursed_glade', 'cx_cursed_glade'].includes(spaceAt(g.s, p.space).kind)) return false;
        if (!(yield* g.yesNo(p.seat, `${result === 'lose' ? '落败了' : '打成平手'}：要不要施放【报复术】，不算这次，再打一次？（第二次的结果必须接受）`, '施放', '接受结果', [result === 'lose' ? 0.8 : 0.3, 0], { resp: { src: 'retribution' } }))) return false;
        return yield* castSpell(g, p, c);
      },
      *moveOverride(g, p) {
        if (g.s.ext[`siren${p.seat}`]) {
          delete g.s.ext[`siren${p.seat}`];
          g.log(`沼泽塞壬的歌声让 ${p.name} 走不了`, { seat: p.seat });
          return true;
        }
        return null;
      },
      *moveRoll(g, p, steps, first) {
        if (!on(g)) return steps;
        const pools = (g.s.ext.rumourPools as Rumour[] | undefined) ?? [];
        const rp = pools.find((r) => r.region === regionOf(p.space) && r.gold > 0);
        if (first && steps === 1 && rp) {
          rp.gold--;
          g.log(`${p.name} 移动掷出 1，从【财富传闻】拿走 1 金币（还剩 ${rp.gold}）`, { seat: p.seat });
          g.gainGold(p, 1);
          if (rp.gold <= 0) pools.splice(pools.indexOf(rp), 1);
          if (!pools.length) delete g.s.ext.rumourPools;
        }
        if (first && steps > 1 && p.objects.some((o) => o.id === 'gilded_compass') && (yield* g.yesNo(p.seat, `镀金罗盘：要不要把移动点数 ${steps} 减 1？`, '−1', '不用', [0, 0], { resp: { src: 'gilded_compass', stakes: 'blind' } }))) steps--;
        // 誓约向导：可以少走
        if (first && hasFol(p, 'oathsworn_guide') && steps > 1) {
          steps = Number(yield* g.ask(p.seat, 'choice', `誓约向导：这次走几格？（最多 ${steps}）`, Array.from({ length: steps }, (_, i) => ({ v: String(steps - i), label: `${steps - i} 格` })), { resp: { def: String(steps), src: 'oathsworn_guide', stakes: 'blind' } }));
        }
        return steps;
      },
      // 克拉文（S10）：遭遇要抽牌的格子时可以多抽 1 张
      *mayDrawMore(g, p) {
        if (!hasFol(p, 'kraven')) return 0;
        const ok = yield* g.yesNo(p.seat, '克拉文：要不要多抽 1 张？', '多抽 1 张', '不用', [p.lives >= 3 ? 0.2 : -0.1, 0], { resp: { src: 'kraven', stakes: 'blind' } });
        return ok ? 1 : 0;
      },
      // 远古之名：灵体载着的法术视为由你施放，按各法术自己的时机施放；最后一个施放后弃掉奖励
      heldSpells(g, p) {
        return (g.s.ext[`names${p.seat}`] as CardInst[] | undefined) ?? [];
      },
      useHeldSpell(g, p, c) {
        const held = g.s.ext[`names${p.seat}`] as CardInst[] | undefined;
        if (!held?.includes(c)) return false;
        held.splice(held.indexOf(c), 1);
        if (!held.length) {
          delete g.s.ext[`names${p.seat}`];
          dropReward(g, p, 'qr_ancient_names');
          g.log('远古之名上的法术都用完了', { seat: p.seat });
        }
        return true;
      },
      *spaceVisit(g, p, kind) {
        if (!on(g)) return;
        yield* visitKind(g, p, kind);
      },
      turnMenu(g, p) {
        const opts: Option[] = [];
        for (const r of p.rewards ?? []) {
          if (r === 'qr_book_of_magic' && p.spells.length < spellLimit(g.s, p)) opts.push({ v: 'sp:r:' + r, label: '弃掉魔法之书，补满法术', rate: 0.3 });
          if (r === 'qr_self_portrait' && p.lives < lifeValue(p)) opts.push({ v: 'sp:r:' + r, label: '弃掉自画像，回满生命', rate: p.lives <= 2 ? 0.8 : -0.2 });
          if (r === 'qr_weavers_mark' && p.fate < fateValue(p)) opts.push({ v: 'sp:r:' + r, label: '弃掉织命者印记，补满命运', rate: p.fate === 0 ? 0.3 : -0.3 });
        }
        for (const o of p.objects) if (o.id === 'treasure_chest_pool') opts.push({ v: 'sp:chest:' + o.uid, label: '打开宝箱', rate: 0.5 });
        for (const o of p.objects) if (o.id === 'treasure_map_pool' && SPACE[p.space].kind === 'ruins') opts.push({ v: 'sp:map:' + o.uid, label: '在废墟弃掉藏宝图换 2 金币', rate: 0.3 });
        return opts;
      },
      *turnAction(g, p, v) {
        if (!v.startsWith('sp:')) return false;
        const [, act, x] = v.split(':');
        if (act === 'r') {
          dropReward(g, p, x);
          if (x === 'qr_book_of_magic') yield* g.fillSpells(p);
          else if (x === 'qr_self_portrait') g.heal(p);
          else g.replenishFate(p);
          return true;
        }
        const o = p.objects.find((z) => String(z.uid) === x);
        if (!o) return true;
        if (act === 'map') {
          dropCard(g, p, o);
          g.gainGold(p, 2);
          return true;
        }
        dropCard(g, p, o);
        const map = p.objects.some((z) => z.id === 'treasure_map_pool');
        // 已经有护符时，第 2 张护符不如任选一件购买牌
        const val = [0, -1, -1, 0.3, 0.3, 0.6, p.objects.some((z) => kindOf(z.id) === 'talisman') ? 0.2 : 1];
        const [d0] = yield* g.roll(p, 1, '宝箱', { rate: (z) => val[map ? Math.min(6, z[0] + 3) : z[0]] });
        // 藏宝图（S10）：可以把点数至多 +3，加多少由自己定（5 是任选购买牌、6 是护符，不一定越大越好）
        const RESULT = ['', '陷阱', '陷阱', '2 金币', '2 金币', '任选 1 件购买牌', '1 张护符'];
        const room = map ? Math.min(3, 6 - d0) : 0;
        const d = room > 0 ? d0 + Number(yield* g.ask(p.seat, 'choice', `宝箱掷出 ${d0}：藏宝图让你至多 +3，加几点？`, Array.from({ length: room + 1 }, (_, k) => ({
          v: String(k), label: k ? `+${k}（${RESULT[d0 + k]}）` : `不加（${RESULT[d0]}）`, rate: val[d0 + k],
        })), { resp: { def: String(room), src: 'treasure_map_pool' } })) : d0;
        if (d <= 2) yield* g.loseLife(p, 1, '宝箱陷阱');
        else if (d <= 4) g.gainGold(p, 2);
        else if (d === 5) {
          const ids = Object.keys(g.s.purchase).filter((z) => g.s.purchase[z] > 0);
          if (ids.length) {
            const pick = yield* g.ask(p.seat, 'take', '宝箱：免费拿哪件购买牌？', ids.map((z) => ({ v: z, label: cardName(z), rate: itemValue(g, p, { uid: 0, id: z }) })));
            const it = g.takePurchase(pick);
            if (it) yield* g.give(p, it);
          }
        } else {
          const t = g.takeTalisman();
          if (t) yield* g.give(p, t);
        }
        return true;
      },
      // 邪眼：与敌人战斗、掷出攻击骰之后，弃掉它自动获胜（不论攻击点数）
      *afterAttackRoll(g, p, mine, theirs, psychic, vs) {
        if (psychic || !vs || 'seat' in vs || (vs as Foe).inner || mine > theirs) return 0;
        const eye = p.objects.find((o) => o.id === 'baleful_eye');
        if (!eye || !magicUsable(g.s, {}, p) || banned(foeRule(vs), 'object')) return 0;
        if (!(yield* g.yesNo(p.seat, `你 ${mine} 对 ${(vs as Foe).name} ${theirs}：要不要弃掉【邪眼】，自动赢得这场战斗？`, '弃掉邪眼', '不用', [mine < theirs ? 0.8 : 0.2, 0], { resp: { src: 'baleful_eye' } }))) return 0;
        dropCard(g, p, eye);
        g.log(`【邪眼】：${p.name} 自动赢得这场战斗`, { seat: p.seat });
        return theirs - mine + 1;
      },
      // 魔导师（S5 / S10）：灵能战斗中自选动用全部、部分或不动用随从，每名 +1（记在 magus<座位>，到回合结束）
      fightMenu(g, p, psychic, vs, tags) {
        if (!psychic || !isChar(p, 'magus') || tags.includes('magus')) return [];
        const fol = magusFollowers(p);
        if (!fol.length) return [];
        const opts: Option[] = [{ v: 'sp:magus:all', label: `让 ${fol.length} 名随从并肩作战（+${fol.length}）`, rate: 0.3, uses: 'follower' }];
        if (fol.length > 1) opts.push({ v: 'sp:magus:pick', label: '挑几名随从并肩作战', rate: 0, uses: 'follower' });
        return opts;
      },
      *fightAction(g, p, v, psychic, vs, tags) {
        if (!v.startsWith('sp:magus:')) return null;
        tags.push('magus');
        const fol = magusFollowers(p);
        let used = fol;
        if (v === 'sp:magus:pick') {
          used = [];
          for (;;) {
            const left = fol.filter((f) => !used.includes(f));
            if (!left.length) break;
            const x = yield* g.ask(p.seat, 'choice', `再派哪名随从并肩作战？（已派 ${used.length} 名）`, [{ v: 'done', label: '就这些', rate: 0 }, ...left.map((f) => ({ v: String(f.uid), label: cardName(f.id), rate: 0.2 - itemValue(g, p, f) * 0.1 }))]);
            if (x === 'done') break;
            used.push(left.find((f) => String(f.uid) === x)!);
          }
        }
        g.s.ext[`magus${p.seat}`] = { turn: g.s.turn, uids: used.map((f) => f.uid) };
        if (used.length) g.log(`${used.map((f) => cardName(f.id)).join('、')}与 ${p.name} 并肩作战（+${used.length}）`, { seat: p.seat });
        return { extra: used.length };
      },
      *beforeBattle(g, a, b) {
        // 新的一场交战：上一场派出的随从不算
        delete g.s.ext[`magus${a.seat}`];
        delete g.s.ext[`magus${b.seat}`];
      },
      fightBonus(g, p, psychic, vs) {
        let n = 0;
        // 侠义骑士的援助：把他的力量值加到攻击点数上
        const aid = g.s.ext.knightAid as KnightAid | undefined;
        if (!psychic && aid && aid.for === p.seat && aid.turn === g.s.turn && vs && !('seat' in vs) && (vs as Foe).cards?.some((c) => aid.uids.includes(c.uid)) && alive(g.p(aid.knight))) n += aid.bonus;
        // 不屈之盾：被别的角色攻击时，属性至少与对手相同
        if (vs && 'seat' in vs && p.objects.some((o) => o.id === 'shield_of_defiance') && g.s.active !== p.seat) {
          const q = vs as Player;
          const mine = psychic ? craft(g.s, p, { psychic: true }) : strength(g.s, p, { battle: true });
          const theirs = psychic ? craft(g.s, q, { psychic: true }) : strength(g.s, q, { battle: true });
          n += Math.max(0, theirs - mine);
        }
        return n;
      },
      *fightResult(g, p, result, psychic, vs) {
        // 侠义骑士的援助：记下援助的这一场已经打完（别的战斗就作废）
        delete g.s.ext[`stalk${p.seat}`];
        const aid = g.s.ext.knightAid as KnightAid | undefined;
        if (aid && aid.for === p.seat) {
          if (vs && !('seat' in vs) && (vs as Foe).cards?.some((c) => aid.uids.includes(c.uid))) aid.fought = true;
          else delete g.s.ext.knightAid;
        }
        if (result !== 'lose') return result;
        // 守护天使是随从：对手禁止用随从（布卡）时不能用
        const angel = banned(foeRule(vs), 'follower') ? undefined : p.followers.find((f) => f.id === 'guardian_angel');
        if (angel && (yield* g.yesNo(p.seat, '守护天使：要不要让她挡下这次落败？（改成平手，天使离开）', '让她挡', '接受落败', [0.8, 0], { resp: { src: 'guardian_angel' } }))) {
          yield* g.loseFollower(p, angel, '守护天使');
          return 'tie';
        }
        // 死亡追猎者：战败并因此失去生命就被杀死（见 afterLoseLife）
        if (p.followers.some((f) => f.id === 'deathstalker')) g.s.ext[`stalk${p.seat}`] = true;
        return result;
      },
      *afterVictory(g, p, loser) {
        // 侠义骑士援助击杀：骑士拿 1 张任务奖励，失去下一回合
        const aid = g.s.ext.knightAid as KnightAid | undefined;
        if (!loser && aid?.fought && aid.for === p.seat && aid.turn === g.s.turn) {
          delete g.s.ext.knightAid;
          const k = g.p(aid.knight);
          if (alive(k)) {
            g.log(`${k.name} 助战杀敌，获得 1 张任务奖励，但要失去下一回合`, { seat: k.seat });
            k.miss++;
            yield* gainReward(g, k);
          }
        }
        const ds = p.followers.find((f) => f.id === 'deathstalker');
        if (ds && (yield* g.yesNo(p.seat, '赢了：要不要甩掉死亡追猎者？', '甩掉', '留着', [1, -1], { resp: { src: 'deathstalker' } }))) yield* g.loseFollower(p, ds, '甩掉死亡追猎者');
        // 神术师：杀死敌人或击败对立阵营的角色时的馈赠
        for (const [id, foeAlign, gift] of [['dark_theurgist', 'good', 'life'], ['theurgist_of_light', 'evil', 'fate']] as const) {
          if (!hasFol(p, id) || (loser && loser.align !== foeAlign)) continue;
          const [d] = yield* g.roll(p, 1, cardName(id), {});
          if (d >= 5) {
            if (p.spells.length < spellLimit(g.s, p)) yield* g.gainSpell(p, 1);
          } else if (d >= 3) {
            if (gift === 'life') g.heal(p, 1);
            else g.replenishFate(p, 1);
          }
        }
        if (!loser && isChar(p, 'dread_knight') && p.spells.length < spellLimit(g.s, p)) yield* g.gainSpell(p, 1);
      },
      *beforeReward(g, win, lose, psychic) {
        // 魔导师在灵能战斗中落败：胜者还可以杀死 1 名这场并肩作战的随从
        const fought = g.s.ext[`magus${lose.seat}`] as { turn: number; uids: number[] } | undefined;
        const fol = fought?.turn === g.s.turn ? lose.followers.filter((f) => fought.uids.includes(f.uid)) : [];
        if (!psychic || !isChar(lose, 'magus') || !fol.length) return false;
        if (!(yield* g.yesNo(win.seat, `${lose.name} 的随从也参加了灵能战斗：要不要再杀死其中一名？`, '杀死', '不杀', [0.4, 0]))) return false;
        const v = yield* g.ask(win.seat, 'target', '杀死哪名随从？', fol.map((f) => ({ v: String(f.uid), label: cardName(f.id), rate: itemValue(g, lose, f) })));
        const f = fol.find((x) => String(x.uid) === v)!;
        if (!(yield* g.fetchSave(lose, `被 ${win.name} 杀死【${cardName(f.id)}】`, cardWorth(f))) && !(yield* g.killFollower(lose, f, `${win.name} 杀死`))) g.log(`${win.name} 杀死了 ${lose.name} 的【${cardName(f.id)}】`, { seat: win.seat });
        yield* g.fixObjects(lose);
        return false;
      },
      *afterPvp(g, a, b, why) {
        // 正义捍卫者：投奔遭遇他主人的角色（主人回避了就不走）
        const d = b.followers.find((f) => f.id === 'defender_of_justice');
        if (d && alive(a) && why !== '对方回避') {
          b.followers = b.followers.filter((f) => f !== d);
          yield* g.give(a, d);
          g.log(`正义捍卫者离开 ${b.name}，加入了 ${a.name}`, { seat: a.seat });
        }
      },
      *beforeFight(g, p, c) {
        // 侠义骑士：同区域的另一名角色与敌人战斗时，可以赶过去援助
        const d = CARD[c.id];
        if (on(g) && d?.str !== undefined && !['inner', 'crown'].includes(regionOf(p.space))) {
          const aid = g.s.ext.knightAid as KnightAid | undefined;
          if (aid && aid.for === p.seat && aid.turn === g.s.turn && !aid.fought) aid.uids.push(c.uid);
          else {
            // 同一回合拒绝过就不再问（同一组敌人会逐张经过这里）
            const knights = g.others(p).filter((k) => isChar(k, 'chivalric_knight') && regionOf(k.space) === regionOf(p.space) && g.s.ext[`knightNo${k.seat}`] !== g.s.turn);
            for (const k of knights) {
              const bonus = charDef(k)?.str ?? 0;
              const likely = strength(g.s, p, { battle: true }) + bonus >= enemyValue(c) + 1;
              if (!(yield* g.yesNo(k.seat, `${p.name} 要和【${cardName(c.id)}】战斗：要不要赶过去助战？（他攻击 +${bonus}；杀死敌人你得 1 张任务奖励，但失去下一回合）`, '援助', '不去', [likely ? 0.3 : -0.4, 0], { card: c.id, resp: { src: 'char:chivalric_knight' } }))) {
                g.s.ext[`knightNo${k.seat}`] = g.s.turn;
                continue;
              }
              if (k.space !== p.space) g.moveTo(k, p.space, '赶来助战，来');
              g.s.ext.knightAid = { knight: k.seat, for: p.seat, turn: g.s.turn, uids: [c.uid], bonus } satisfies KnightAid;
              break;
            }
          }
        }
        // 克拉文：遇到 6 以上的敌人就逃
        const kr = p.followers.find((f) => f.id === 'kraven');
        if (kr && enemyValue(c) >= 6) {
          g.log(`${p.name} 的克拉文吓得逃走了`, { seat: p.seat });
          yield* g.loseFollower(p, kr, '克拉文逃走');
        }
      },
      *afterDraw(g, p, drawn) {
        const st = g.s.spaces[p.space];
        const live = () => drawn.filter((c) => st.cards.includes(c));
        // 停滞术：任何持有者可以截下刚抽到的一张，让抽牌的角色补抽
        if (live().length) {
          const holders = g.living().filter((q) => !!g.castable(q, 'stasis') && canCastNow(g, q) && (q === p || !spellImmune(g.s, p)));
          const ans = holders.length ? yield* g.askAll(holders.map((q) => ({
            seat: q.seat,
            tag: 'spell' as const,
            prompt: `${q === p ? '你' : p.name} 抽到了 ${live().map((c) => '【' + cardName(c.id) + '】').join('、')}：要不要施放【停滞术】截下一张？`,
            options: [{ v: 'no', label: '不施放', rate: 0 }, ...live().map((c) => ({ v: String(c.uid), label: `截下【${cardName(c.id)}】`, rate: q === p ? cardThreat(g, p, c) - 0.2 : -cardThreat(g, p, c) - 0.4 }))],
            resp: { def: 'no', src: 'stasis' },
          }))) : [];
          const i = ans.findIndex((a) => a !== 'no');
          const c = i < 0 ? undefined : live().find((x) => String(x.uid) === ans[i]);
          const q = holders[i];
          if (c && (yield* castSpell(g, q, g.castable(q, 'stasis')!, false, q === p ? undefined : p))) {
            if (takeReflected(g)) g.log('【停滞术】被反射了，没有效果');
            else {
              removeAt(g, p.space, c);
              drawn.splice(drawn.indexOf(c), 1);
              ((g.s.ext[`stasis${q.seat}`] ??= []) as string[]).push(c.id);
              g.log(`${q.name} 用【停滞术】截下了【${cardName(c.id)}】`, { kind: 'card', seat: q.seat, card: c.id });
              yield* redraw(g, p, drawn);
            }
          }
        }
        // 吉兆：弃掉它多抽 1 张，再弃掉一张不想遭遇的
        if (p.rewards?.includes('qr_auspice') && live().length && alive(p)) {
          const worst = Math.max(...live().map((c) => cardThreat(g, p, c)));
          if (yield* g.yesNo(p.seat, '吉兆：要不要弃掉它，多抽 1 张冒险牌，再弃掉一张你不想遭遇的？', '使用吉兆', '不用', [worst > 0.3 ? 0.5 : -0.3, 0], { resp: { src: 'qr_auspice' } })) {
            dropReward(g, p, 'qr_auspice');
            yield* redraw(g, p, drawn);
            const list = live();
            if (list.length) {
              const v = yield* g.ask(p.seat, 'drop', '吉兆：弃掉哪张你不想遭遇的牌？', list.map((c) => ({ v: String(c.uid), label: `弃掉【${cardName(c.id)}】`, rate: cardThreat(g, p, c) })));
              dropDrawn(g, p, drawn, list.find((c) => String(c.uid) === v)!);
            }
          }
        }
        // 誓约神谕者：可以弃掉一张不想遭遇的，再抽 1 张替换（必须遭遇）
        if (hasFol(p, 'oathsworn_oracle') && live().length && alive(p)) {
          const v = yield* g.ask(p.seat, 'choice', '誓约神谕者：要不要弃掉一张不想遭遇的牌，再抽 1 张替换？（新抽的必须遭遇）', [{ v: 'keep', label: '都保留', rate: 0 }, ...live().map((c) => ({ v: String(c.uid), label: `弃掉【${cardName(c.id)}】`, rate: cardThreat(g, p, c) }))], { resp: { def: 'keep', src: 'oathsworn_oracle' } });
          const c = live().find((x) => String(x.uid) === v);
          if (c) {
            dropDrawn(g, p, drawn, c);
            yield* redraw(g, p, drawn);
          }
        }
        // 藏宝图：每抽到 1 件物品（含魔法物品）额外 +1 金币
        if (!p.objects.some((o) => o.id === 'treasure_map_pool')) return;
        const n = drawn.filter((c) => ['object', 'magic'].includes(CARD[c.id]?.type)).length;
        if (n) {
          g.log(`【藏宝图】：${p.name} 抽到 ${n} 件物品，额外获得 ${n} 金币`, { seat: p.seat });
          g.gainGold(p, n);
        }
      },
    },
  ],
});

/** 拜访礼拜堂 / 墓地 / 城堡时的圣池效果（大教堂、亡者之城“视为拜访”也算） */
function* visitKind(g: Game, p: Player, kind: string): Gen {
  if (kind === 'chapel' && p.objects.some((o) => o.id === 'holy_relic') && magicUsable(g.s, {}, p)) g.replenishFate(p);
  if (kind === 'graveyard' && p.objects.some((o) => o.id === 'profane_relic') && magicUsable(g.s, {}, p)) g.heal(p);
  // 骑士丢了坐骑 / 战马：在城堡 / 墓地免费补拿
  if (kind === 'castle' && isChar(p, 'chivalric_knight') && !hasFol(p, 'riding_horse')) yield* takeStable(g, p, 'riding_horse', '侠义骑士：补一匹坐骑');
  if (kind === 'graveyard' && isChar(p, 'dread_knight') && !hasFol(p, 'warhorse')) yield* takeStable(g, p, 'warhorse', '恐怖骑士：补一匹战马');
}

/** 救赎者等翻开时收取 */
function* collect(g: Game, c: CardInst): Gen {
  const rule = COLLECTORS[kindOf(c.id)];
  if (!rule) return;
  let n = 0;
  for (const q of g.living()) {
    if (!rule.payers.includes(q.align)) continue;
    if (rule.what === 'gold' && q.gold > 0) {
      q.gold--;
      n++;
    } else if (rule.what === 'fate' && q.fate > 0 && !(yield* g.fetchSave(q, `被【${cardName(c.id)}】收走 1 点命运`, 1))) {
      if (lightFate(q) > 0) q.dark = darkFate(q);
      else q.dark = darkFate(q) - 1;
      q.fate--;
      n++;
    } else if (rule.what === 'life' && q.lives > 1 && !(yield* g.fetchSave(q, `被【${cardName(c.id)}】收走 1 条生命`, 2))) {
      q.lives--;
      n++;
    }
  }
  c.n = n;
  g.log(`【${cardName(c.id)}】收走了 ${n} ${WHAT_ZH[rule.what]}`, { kind: 'warn', card: c.id });
}

function* payout(g: Game, p: Player, c: CardInst): Gen {
  const rule = COLLECTORS[kindOf(c.id)];
  if (!rule || p.align !== rule.receiver) return;
  const n = c.n ?? 0;
  discardHere(g, p, c);
  if (!n) return;
  if (rule.what === 'gold') g.gainGold(p, n);
  else if (rule.what === 'fate') g.gainFate(p, n);
  else g.gainLife(p, n);
}

void CHARACTER;
void spendLight;
void spacesOfKind;
