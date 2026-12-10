// 扩展包：龙（The Dragon）。龙标记池与龙鳞、三位龙主争夺龙王、龙牌堆、沉睡标记、喷吐、
// 内域覆盖板（龙之国度 / 龙之塔）与龙王对决、3 张替代结局、6 名角色和卡牌效果。
// 覆盖板格子在 stats.ts 的 spaceAt（龙之国度）和 board.ts 的 DRAGON_TOWER_SPACE_DEFS（龙之塔）。
import {
  BRIDGE, CARD, DRACONIC_LORDS, DRAGON_BREATH, DRAGON_CARD_LORD, DRAGON_CULTIST_LORD, DRAGON_HATCHLING_CRAFT, DRAGON_KING_ENDING_STATS,
  DRAGON_ON_REVEAL, DRAGON_SLEEP_TOKENS, DRAGON_TOKENS, DRAGON_TOWER_SPACES, PLAIN, PORTAL, SCALES_TO_CROWN, SLEEP_PENALTY, SPACE, SPACES,
  TOWER_BASE, TOWER_TOP,
  type LordId,
} from '../../data';
import { EndTurn, GameOver, Moved, type Game, type Gen, cardName, cardWorth, lifeStakes, pickWorth, spaceName } from '../game';
import {
  alive, craft, fateValue, hasFol, hasObj, isChar, kindOf, lifeValue, magicUsable, regionOf, spellLimit, strength,
} from '../stats';
import type { CardInst, Option, Player } from '../types';
import { REG, register, type EnemyRule } from '../registry';
import { banned, enemyValue, fightCreature, type Foe } from '../combat';
import { itemValue, keepTrophy, pray, resolveCards, type EncCtx } from '../encounter';
import { arrangeTop, cardAppeal, missTurn, resolveEvent, wish } from '../effects';
import { barriers, destinations, mustStop, pickSpace, regionSpaces, type Dest } from '../turn';
import { shuffle } from '../rng';

const LORDS: LordId[] = ['varthrax', 'cadorus', 'grilipus'];
const LORD = Object.fromEntries(DRACONIC_LORDS.map((l) => [l.id, l])) as Record<LordId, (typeof DRACONIC_LORDS)[number]>;
const on = (g: Game) => g.s.options.packs.includes('dragon');
/** 覆盖板：'realm' 龙之国度、'tower' 龙之塔、null 不用 */
const overlay = (g: Game) => (g.s.ext.dragonOverlay as 'realm' | 'tower' | null | undefined) ?? null;
const king = (g: Game) => (g.s.ext.dragonKing as LordId | undefined) ?? 'varthrax';
/** 可选规则（开局选项） */
const variant = (g: Game, v: 'dragonWrath' | 'dragonChallenge' | 'dragonSpawn') => on(g) && g.s.options.variants.includes(v);
/** 王冠挑战：龙之塔放在主版图旁，主版图内域照常；塔底 / 塔顶是塔上独立的格子 TOWER_BASE / TOWER_TOP（rulings G12） */
const challenge = (g: Game) => !!g.s.ext.dragonChallenge;
/** 龙之塔的塔底 / 塔顶：覆盖板模式下就是主版图的危难平原 / 谕令王冠 */
const towerBase = (g: Game) => (challenge(g) ? TOWER_BASE : PLAIN);
const towerTop = (g: Game) => (challenge(g) ? TOWER_TOP : 'crown');
const inTower = (g: Game, p: Player) => p.space === towerBase(g) || p.space === towerTop(g) || /^dt\d/.test(p.space);
const lordScales = (g: Game) => (g.s.ext.lordScales ??= { varthrax: 0, cadorus: 0, grilipus: 0 }) as Record<LordId, number>;
const lordLives = (g: Game) => (g.s.ext.lordLives ??= { varthrax: 5, cadorus: 5, grilipus: 5 }) as Record<LordId, number>;
/** 版图上的龙鳞：格子 → 龙主 */
const boardScales = (g: Game) => (g.s.ext.dscales ??= {}) as Record<string, LordId>;
const pool = (g: Game) => (g.s.ext.dpool ??= []) as string[];
const gone = (g: Game) => (g.s.ext.dgone ??= []) as string[];
/** 沉睡的敌人（牌 uid） */
const sleeping = (g: Game) => (g.s.ext.dsleep ??= []) as number[];
const scaleKey = (l: LordId) => `scale_${l}`;
const myScales = (p: Player, l: LordId) => p.tokens?.[scaleKey(l)] ?? 0;
const totalMine = (p: Player) => LORDS.reduce((a, l) => a + myScales(p, l), 0);
const totalLordScales = (g: Game) => LORDS.reduce((a, l) => a + lordScales(g)[l], 0);
const isDragon = (id: string) => CARD[id]?.sub === 'dragon';
const lordOfCard = (id: string): LordId | null => DRAGON_CARD_LORD[id] ?? (id.startsWith('lord_') ? (id.slice(5) as LordId) : null);
const outerish = (sp: string) => !['inner', 'crown'].includes(SPACE[sp]?.region);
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
function addScale(p: Player, l: LordId, n = 1) {
  p.tokens ??= {};
  p.tokens[scaleKey(l)] = (p.tokens[scaleKey(l)] ?? 0) + n;
}
function takeScale(g: Game, p: Player, l: LordId) {
  if (!myScales(p, l)) return false;
  p.tokens![scaleKey(l)]--;
  gone(g).push('scale:' + l);
  return true;
}
/** 所有区域中正面朝上的龙（内域除外） */
function dragonsOnBoard(g: Game, region?: string): { sp: string; c: CardInst }[] {
  const out: { sp: string; c: CardInst }[] = [];
  for (const [sp, st] of Object.entries(g.s.spaces)) {
    if (!outerish(sp) || (region && regionOf(sp) !== region)) continue;
    for (const c of st.cards) if (!c.jailed && isDragon(c.id)) out.push({ sp, c });
  }
  return out;
}
function enemiesOnBoard(g: Game): { sp: string; c: CardInst }[] {
  const out: { sp: string; c: CardInst }[] = [];
  for (const [sp, st] of Object.entries(g.s.spaces)) if (outerish(sp)) for (const c of st.cards) if (!c.jailed && CARD[c.id]?.type === 'enemy') out.push({ sp, c });
  return out;
}

// ---------- 龙标记池 ----------

function fillPool(g: Game) {
  const list: string[] = [];
  for (const l of LORDS) for (let i = 0; i < DRAGON_TOKENS.scales[l]; i++) list.push('scale:' + l);
  for (let i = 0; i < DRAGON_TOKENS.strike; i++) list.push('strike');
  for (let i = 0; i < DRAGON_TOKENS.rage; i++) list.push('rage');
  for (let i = 0; i < DRAGON_TOKENS.slumber; i++) list.push('slumber');
  g.s.ext.dpool = shuffle(g.s, list);
  g.s.ext.dgone = [];
}
function popToken(g: Game): string | null {
  if (!pool(g).length) {
    if (!gone(g).length) return null;
    g.s.ext.dpool = shuffle(g.s, gone(g).splice(0));
    g.log('龙标记抽完了，弃掉的标记重新洗回去');
  }
  return pool(g).pop() ?? null;
}
const TOKEN_ZH: Record<string, string> = { strike: '龙袭', rage: '龙怒', slumber: '龙眠' };
const tokenName = (t: string) => (t.startsWith('scale:') ? `${LORD[t.slice(6) as LordId].name}的龙鳞` : TOKEN_ZH[t]);

/** 抽 1 个龙标记并结算 */
function* drawToken(g: Game, p: Player): Gen {
  // 群龙领域：抽龙标记改为遭受龙怒
  if (g.s.ending === 'end_domain_of_dragons') return yield* dragonRage(g, p, king(g));
  const t = popToken(g);
  if (!t) return;
  g.log(`${p.name} 抽到龙标记：${tokenName(t)}`, { kind: 'warn', seat: p.seat });
  yield* resolveToken(g, p, t);
}
function* resolveToken(g: Game, p: Player, t: string): Gen {
  if (t.startsWith('scale:')) {
    const l = t.slice(6) as LordId;
    lordScales(g)[l]++;
    if (lordScales(g)[l] >= SCALES_TO_CROWN) yield* crownLord(g, p, l);
    return;
  }
  gone(g).push(t);
  if (t === 'strike') {
    yield* drawToken(g, p);
    yield* drawToken(g, p);
  } else if (t === 'rage') yield* dragonRage(g, p, king(g));
  else yield* slumber(g, p);
}
/** 龙主集满龙鳞：加冕为龙王（有人在王冠上时不换），并把 1 枚龙鳞放到角色所在格 */
function* crownLord(g: Game, p: Player, l: LordId) {
  const onCrown = g.living().some((q) => q.space === towerTop(g));
  if (!onCrown && king(g) !== l) {
    g.s.ext.dragonKing = l;
    g.log(`👑 ${LORD[l].name}成为了新的龙王！`, { kind: 'warn' });
  } else if (!onCrown) g.log(`👑 ${LORD[l].name}再次加冕为龙王`, { kind: 'warn' });
  const n = lordScales(g)[l];
  lordScales(g)[l] = 0;
  for (let i = 0; i < n - 1; i++) gone(g).push('scale:' + l);
  // 龙王之怒（可选规则）：已是龙王的龙主再次加冕，在放龙鳞之前结算
  if (king(g) === l && variant(g, 'dragonWrath')) {
    try {
      yield* kingsWrath(g, p, l);
    } catch (e) {
      gone(g).push('scale:' + l);
      throw e;
    }
  }
  if (!(yield* placeBoardScale(g, p, p.space, l))) gone(g).push('scale:' + l);
}
/** 龙王之怒：每个有龙王龙鳞的格子，格上所有角色遭受龙怒，然后弃掉格上所有的牌（龙鳞留下） */
function* kingsWrath(g: Game, p: Player, l: LordId): Gen {
  const spots = Object.keys(boardScales(g)).filter((sp) => boardScales(g)[sp] === l);
  if (!spots.length) return;
  g.log(`🔥 龙王之怒：${LORD[l].name}的怒火降临在有他龙鳞的 ${spots.length} 个格子上`, { kind: 'warn' });
  for (const sp of spots) {
    for (const q of fromSeat(g, p).filter((x) => x.space === sp)) yield* dragonRage(g, q, l);
    const st = g.s.spaces[sp];
    for (const c of st.cards.filter((x) => !x.jailed)) {
      removeAt(g, sp, c);
      g.discard(c);
    }
  }
}
/** 龙之孵化（可选规则）：开局每名角色翻龙标记直到出现龙鳞，掷骰放到起始格顺时针相应格数处；再来一枚放到逆时针方向 */
function* spawnScales(g: Game, p: Player): Gen {
  const aside = (g.s.ext.spawnAside ??= []) as string[];
  const ring = regionSpaces(p.space);
  if (outerish(p.space) && ring.includes(p.space)) {
    for (const dir of [1, -1]) {
      let t = popToken(g);
      while (t && !t.startsWith('scale:')) {
        aside.push(t);
        t = popToken(g);
      }
      if (!t) break;
      const l = t.slice(6) as LordId;
      const [d] = yield* g.roll(p, 1, `龙之孵化：${LORD[l].name}的龙鳞往${dir > 0 ? '顺' : '逆'}时针放几格`, { fate: false });
      const at = ring[(ring.indexOf(p.space) + dir * d + ring.length * 6) % ring.length];
      if (!(yield* placeBoardScale(g, p, at, l))) gone(g).push(t);
    }
  }
  // 最后一名角色放完后，翻开的其他标记洗回池中
  if (p.seat === g.s.players.length - 1) {
    pool(g).push(...aside.splice(0));
    shuffle(g.s, pool(g));
    delete g.s.ext.spawnAside;
  }
}
/** 把龙鳞放到某格（已有龙鳞就放到逆时针方向下一格没有龙鳞的格子）；整个区域都满了就遭受龙怒。返回是否放下 */
function* placeBoardScale(g: Game, p: Player, sp: string, l: LordId): Gen<boolean> {
  if (!outerish(sp)) return false;
  const bs = boardScales(g);
  const ring = regionSpaces(sp);
  let at: string | null = bs[sp] ? null : sp;
  if (!at && ring.length) {
    const i = ring.indexOf(sp);
    for (let d = 1; d < ring.length && !at; d++) {
      const x = ring[(i - d + ring.length * 2) % ring.length];
      if (!bs[x] && outerish(x)) at = x;
    }
  }
  if (!at) {
    yield* dragonRage(g, p, king(g));
    return false;
  }
  bs[at] = l;
  g.log(`${LORD[l].name}的龙鳞落在了${spaceName(at)}`, { kind: 'warn', space: at });
  return true;
}
/** 龙怒：瓦斯拉克斯弃随从、卡多鲁斯弃物品、格里利普斯弃法术，没有就失去 1 条生命；可弃 1 枚匹配的龙鳞抵消 */
export function* dragonRage(g: Game, p: Player, l: LordId): Gen {
  if (!alive(p)) return;
  if (isChar(p, 'dragon_priestess')) return void g.log(`${p.name} 不受龙怒影响`, { seat: p.seat });
  const L = LORD[l];
  g.log(`🔥 ${p.name} 遭受${L.name}的龙怒`, { kind: 'warn', seat: p.seat });
  if (myScales(p, l) && (yield* g.yesNo(p.seat, `要不要弃掉 1 枚${L.name}的龙鳞，抵消这次龙怒？`, '抵消', '承受', [0.5, 0], { resp: { src: 'rule:dragon_scale_rage', name: '弃龙鳞抵消龙怒', stakes: (L.rageDiscards === 'follower' ? p.followers : L.rageDiscards === 'object' ? p.objects : p.spells).length ? undefined : lifeStakes(p) } }))) {
    takeScale(g, p, l);
    return;
  }
  const list = L.rageDiscards === 'follower' ? p.followers : L.rageDiscards === 'object' ? p.objects : p.spells;
  if (!list.length) {
    yield* g.loseLife(p, 1, `${L.name}的龙怒`);
    return;
  }
  if (yield* g.fetchSave(p, `弃掉 1 ${L.rageDiscards === 'follower' ? '名随从' : L.rageDiscards === 'object' ? '件物品' : '个法术'}（${L.name}的龙怒）`, pickWorth(list))) return;
  const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(p.seat, 'drop', `${L.name}的龙怒：弃掉 1 ${L.rageDiscards === 'follower' ? '名随从' : L.rageDiscards === 'object' ? '件物品' : '个法术'}`, list.map((c) => ({ v: String(c.uid), label: cardName(c.id), rate: -itemValue(g, p, c) })));
  const c = list.find((x) => String(x.uid) === v)!;
  yield* g.discardOwn(p, c, `${L.name}的龙怒`);
  yield* g.fixObjects(p);
  yield* g.fixSpells(p);
}
/** 龙眠：在 1 条龙（没有龙就任意敌人）身上放沉睡标记 */
function* slumber(g: Game, p: Player) {
  if (sleeping(g).length >= DRAGON_SLEEP_TOKENS) return;
  let list = dragonsOnBoard(g).filter((x) => !sleeping(g).includes(x.c.uid));
  if (!list.length) list = enemiesOnBoard(g).filter((x) => !sleeping(g).includes(x.c.uid));
  if (!list.length) return;
  const v = list.length === 1 ? String(list[0].c.uid) : yield* g.ask(p.seat, 'target', '龙眠：让哪个敌人沉睡？', list.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.sp)}的【${cardName(x.c.id)}】`, rate: enemyValue(x.c) / 10 })), { spaces: list.map((x) => x.sp) });
  const pick = list.find((x) => String(x.c.uid) === v)!;
  sleeping(g).push(pick.c.uid);
  g.log(`${spaceName(pick.sp)}的【${cardName(pick.c.id)}】陷入了沉睡`, { space: pick.sp });
}

// ---------- 龙牌 ----------

function drawDragon(g: Game, l: LordId): CardInst | null {
  const c = g.drawAdventure(l);
  if (!c) return null;
  const rv = DRAGON_ON_REVEAL[c.id];
  if (rv?.sleep && kindOf(c.id) === 'slumbering_dragon') sleeping(g).push(c.uid);
  if (rv?.sleep && c.id === 'dream_singer') c.n = rv.sleep;
  if (rv?.gold) c.n = rv.gold;
  if (rv?.spells) {
    c.on = [];
    for (let i = 0; i < rv.spells; i++) {
      const s = g.drawSpellCard();
      if (s) c.on.push(s);
    }
  }
  return c;
}
/** 从龙王牌堆抽 n 张正面朝上放到某格（事件直接弃掉） */
function raid(g: Game, sp: string, n: number) {
  if (!g.s.spaces[sp]) return;
  for (let i = 0; i < n; i++) {
    const c = drawDragon(g, king(g));
    if (!c) return;
    if (CARD[c.id].type === 'event') g.discard(c);
    else g.s.spaces[sp].cards.push(c);
  }
  g.log(`龙王的爪牙袭击了${spaceName(sp)}`, { kind: 'warn', space: sp });
}
/** 把龙王牌堆顶 n 张放到冒险牌堆顶（不改变顺序） */
function stackOnAdventure(g: Game, n: number) {
  const d = (g.s.decks[king(g)] ??= []);
  const top = d.splice(Math.max(0, d.length - n), n);
  g.s.adventure.push(...top);
  g.log(`${LORD[king(g)].name}牌堆顶的 ${top.length} 张牌被放到了冒险牌堆顶`, { kind: 'warn' });
}
const spaceOfKind = (g: Game, kind: string) => SPACES.find((x) => x.kind === kind && x.pack === 'base' && g.s.spaces[x.id])?.id;

// ---------- 遭遇龙鳞 ----------

/** 遭遇格上的龙鳞：抽 1 张匹配的龙牌（火焰之地使者可任选牌堆），不结算格子文字 */
function* encounterScale(g: Game, p: Player, l: LordId): Gen {
  let deck = l;
  if (hasFol(p, 'firelands_envoy')) deck = (yield* g.ask(p.seat, 'choice', '火焰之地使者：从哪个龙牌堆抽？', LORDS.map((x) => ({ v: x, label: LORD[x].name, rate: x === l ? 0.1 : 0 })))) as LordId;
  const c = drawDragon(g, deck);
  const st = g.s.spaces[p.space];
  if (c) {
    st.cards.push(c);
    g.log(`${p.name} 遭遇龙鳞，抽到龙牌【${cardName(c.id)}】`, { kind: 'card', seat: p.seat, card: c.id, space: p.space });
    // 龙之学识：可以换掉不想遭遇的牌
    if (hasObj(p, 'dragon_lore') && magicUsable(g.s, {}, p) && (yield* g.yesNo(p.seat, `龙之学识：弃掉【${cardName(c.id)}】再抽一张？`, '换', '不换', [CARD[c.id].type === 'enemy' ? 0.2 : -0.3, 0], { resp: { src: 'dragon_lore' } }))) {
      discardHere(g, p, c);
      const r = drawDragon(g, deck);
      if (r) st.cards.push(r);
    }
  }
  yield* resolveCards(g, p, { blocked: false });
  yield* claimScale(g, p);
}
/** 杀死来自龙牌的敌人后，可以收取所在格的龙鳞（群龙领域：改为从龙标记池收取 1 枚与之匹配的龙鳞） */
function* claimScale(g: Game, p: Player) {
  if (g.s.ext.dkill !== p.seat) return;
  delete g.s.ext.dkill;
  const killed = (g.s.ext.dkillLords as LordId[] | undefined) ?? [];
  delete g.s.ext.dkillLords;
  if (!alive(p)) return;
  if (g.s.ending === 'end_domain_of_dragons') {
    for (const l of killed) {
      const key = 'scale:' + l;
      const src = pool(g).includes(key) ? pool(g) : gone(g).includes(key) ? gone(g) : null;
      if (!src) continue;
      src.splice(src.lastIndexOf(key), 1);
      addScale(p, l);
      g.log(`${p.name} 从龙标记池收取了 1 枚${LORD[l].name}的龙鳞`, { kind: 'gain', seat: p.seat });
    }
    return;
  }
  const l = boardScales(g)[p.space];
  if (!l) return;
  if (!(yield* g.yesNo(p.seat, `要不要收取这里${LORD[l].name}的龙鳞？`, '收取', '不要', [0.8, 0]))) return;
  delete boardScales(g)[p.space];
  addScale(p, l);
  g.log(`${p.name} 收取了${LORD[l].name}的龙鳞`, { kind: 'gain', seat: p.seat });
}
/** 群龙领域：抽到有力量的敌人 / 物品 / 有智力的敌人时，把对应龙牌堆的顶牌放到该角色所在区域的冒险牌堆顶 */
function domainDrew(g: Game, p: Player, c: CardInst) {
  if (g.s.ending !== 'end_domain_of_dragons') return;
  const d = CARD[c.id];
  if (!d) return;
  const ls: LordId[] = [];
  if (d.type === 'enemy' && d.str !== undefined) ls.push('varthrax');
  if (d.type === 'object' || d.type === 'magic') ls.push('cadorus');
  if (d.type === 'enemy' && d.craft !== undefined) ls.push('grilipus');
  for (const l of ls) {
    const top = g.drawAdventure(l);
    if (!top) continue;
    g.piles(g.deckFor(p)).draw.push(top.id);
    g.log(`群龙领域：${LORD[l].name}牌堆的顶牌被放到了冒险牌堆顶`, { kind: 'warn' });
  }
}

// ---------- 喷吐 ----------

const breathImmune = (p: Player) => isChar(p, 'fire_wizard') || hasObj(p, 'dragon_helm') || hasObj(p, 'dragonscale_shirt');
function* breathRoll(g: Game, p: Player, stat: 'str' | 'craft', name: string): Gen<number | null> {
  if (breathImmune(p)) {
    g.log(`${p.name} 不受${name}的喷吐影响`, { seat: p.seat });
    return null;
  }
  const v = stat === 'str' ? strength(g.s, p) : craft(g.s, p);
  const [d] = yield* g.roll(p, 1, `${name}的喷吐`, { rate: (x) => (x[0] >= v ? -1 : 1) });
  return d >= v ? d : null;
}
const breath = (stat: 'str' | 'craft', fx: (g: Game, p: Player, c: CardInst, d: number) => Gen): EnemyRule => ({
  *before(g, p, c) {
    const d = yield* breathRoll(g, p, stat, cardName(c.id));
    if (d !== null) yield* fx(g, p, c, d);
  },
});

// ---------- 与龙王对决 ----------

/** 与龙主交战一次：返回结果 */
function* fightLord(g: Game, p: Player, l: LordId, stats?: { str: number; craft: number }): Gen<'win' | 'lose' | 'tie' | 'evade'> {
  const L = LORD[l];
  const sv = stats ?? { str: L.str, craft: L.craft };
  const ps = (yield* g.ask(p.seat, 'choice', `与${L.name}对决：用力量还是智力？`, [
    { v: 'str', label: `比力量（你 ${strength(g.s, p, { battle: true }) + myScales(p, l)}，它 ${sv.str}）`, rate: (strength(g.s, p, { battle: true }) - sv.str) / 10 },
    { v: 'craft', label: `比智力（你 ${craft(g.s, p, { psychic: true }) + myScales(p, l)}，它 ${sv.craft}）`, rate: (craft(g.s, p, { psychic: true }) - sv.craft) / 10 },
  ])) === 'craft';
  const lc: CardInst = { uid: -1 - LORDS.indexOf(l), id: `lord_${l}` };
  const foe: Foe = { name: L.name, value: ps ? sv.craft : sv.str, psychic: ps, cards: [lc], inner: true, rule: { noEvade: true, noTrophy: true } };
  return yield* fightCreature(g, p, foe, { noEvade: true });
}
/** 龙王结局卡上的龙王：不是龙主，龙鳞不算匹配，也没有龙怒 */
function* fightEndingKing(g: Game, p: Player): Gen<'win' | 'lose' | 'tie' | 'evade'> {
  const K = DRAGON_KING_ENDING_STATS;
  const ps = (yield* g.ask(p.seat, 'choice', '与龙王对决：用力量还是智力？', [
    { v: 'str', label: `比力量（你 ${strength(g.s, p, { battle: true })}，它 ${K.str}）`, rate: (strength(g.s, p, { battle: true }) - K.str) / 10 },
    { v: 'craft', label: `比智力（你 ${craft(g.s, p, { psychic: true })}，它 ${K.craft}）`, rate: (craft(g.s, p, { psychic: true }) - K.craft) / 10 },
  ])) === 'craft';
  const foe: Foe = { name: '龙王', value: ps ? K.craft : K.str, psychic: ps, inner: true, rule: { noEvade: true, noTrophy: true }, art: `lord_${king(g)}|dragon_king` };
  return yield* fightCreature(g, p, foe, { noEvade: true });
}
const endKingLives = (g: Game) => (g.s.ext.endKingLives as number | undefined) ?? DRAGON_KING_ENDING_STATS.lives;
/** 龙王结局：龙王失去 1 条生命，没了就获胜 */
function hitEndingKing(g: Game, p: Player) {
  const n = endKingLives(g) - 1;
  g.s.ext.endKingLives = n;
  g.log(`龙王失去 1 条生命（还剩 ${n}）`, { kind: 'warn' });
  if (n <= 0) throw new GameOver(p.seat, '击败了龙王');
}
/** 龙之国度 / 龙之塔：在谕令王冠上与龙王对决，每胜一次移除 1 条生命并再战 */
function* confrontKing(g: Game, p: Player) {
  const l = king(g);
  const lives = lordLives(g);
  for (let guard = 0; guard < 20 && alive(p); guard++) {
    const r = yield* fightLord(g, p, l);
    if (r === 'win') {
      lives[l]--;
      g.log(`${LORD[l].name}失去 1 条生命（还剩 ${lives[l]}）`, { kind: 'warn' });
      if (lives[l] <= 0) throw new GameOver(p.seat, `击败了龙王${LORD[l].name}`);
      continue;
    }
    if (r === 'lose' && alive(p)) yield* dragonRage(g, p, l);
    throw new EndTurn('龙王');
  }
}
/** 王冠挑战：走到主版图的谕令王冠时被移到龙之塔底层（塔的危难平原），之后在塔里攀登 */
function toTowerBase(g: Game, p: Player) {
  g.moveTo(p, TOWER_BASE, '登上谕令王冠，被召唤');
  p.inner = { done: true };
  // 还没有人在塔顶与龙王对决过：主版图的王冠不算“抵达谕令王冠”
  if (!g.s.ext.kingFought) g.s.crownReached = false;
}
const kingReady = (g: Game, p: Player) => {
  const L = LORD[king(g)];
  return Math.max(strength(g.s, p, { battle: true }) - L.str, craft(g.s, p, { psychic: true }) - L.craft) + myScales(p, king(g)) >= -1;
};

// ---------- 龙之国度的格子 ----------

function* realmRoll3(g: Game, p: Player, stat: 'str' | 'craft', self: string, d45: string, d6: string) {
  const st = p.inner ?? (p.inner = { done: false });
  const attr = stat === 'str' ? strength(g.s, p) : craft(g.s, p);
  const plus = totalLordScales(g);
  const dice = yield* g.roll(p, 3, spaceName(p.space), { rate: (d) => {
    const r = d.reduce((a, b) => a + b, 0) + plus - attr;
    return r <= 0 ? 0.8 : r === 1 ? 0 : -0.6;
  } });
  const r = dice.reduce((a, b) => a + b, 0) + plus - attr;
  g.log(`结果 ${dice.reduce((a, b) => a + b, 0)} + ${plus} − ${attr} = ${r}`, { seat: p.seat });
  st.done = true;
  const to = r <= 0 ? self : r === 1 ? PLAIN : r <= 3 ? PORTAL : r <= 5 ? d45 : d6;
  if (to === self) return;
  g.moveTo(p, to, '被送');
  if (to === PLAIN) p.inner = { done: true };
  throw new Moved(true);
}

// ======================================================================

register({
  ending: {
    // 完整使用龙扩展（覆盖板）时的胜利条件：到谕令王冠击败龙王
    dragon_overlay: {
      id: 'dragon_overlay', pack: '__dragon_overlay', name: '龙王', crownShared: true,
      text: '在谕令王冠上和龙王对决：每击败他一次，就移除他 1 条生命并再打一次；移除他最后一条生命的角色获胜。落败还要遭受龙怒。',
      crownReady: kingReady,
      crownSoft: true,
      *crownArrive(g, p) {
        // 王冠挑战：主版图的谕令王冠只是通往龙之塔的入口；塔顶的对决在 landOverride / moveOverride 里
        if (challenge(g)) {
          toTowerBase(g, p);
          throw new Moved(false);
        }
        g.s.ext.kingFought = true;
        yield* confrontKing(g, p);
      },
      *crownTurn(g, p) {
        if (challenge(g)) {
          toTowerBase(g, p);
          return true;
        }
        yield* confrontKing(g, p);
        return true;
      },
    },
    end_dragon_king: {
      id: 'end_dragon_king', pack: 'dragon', name: '龙王', crownShared: true,
      text: '谕令王冠上的角色每回合为龙王（力量 12、智力 12、5 条生命）掷骰：1–2 弃掉护符（没有护符就被杀死）；3–4 所有角色依次攻击龙王；5–6 攻击龙王，每赢一次就再打一次。移除龙王最后一条生命的角色获胜；王冠上没人时龙王恢复生命。',
      *crownTurn(g, p) {
        const [d] = yield* g.roll(p, 1, '龙王', { rate: (x) => (x[0] <= 2 ? -1 : 0.5) });
        if (d <= 2) {
          const t = p.objects.find((o) => kindOf(o.id) === 'talisman');
          if (t) {
            if (!(yield* g.fetchSave(p, '弃掉护符', 3))) {
              p.objects = p.objects.filter((o) => o !== t);
              g.discard(t);
              g.log(`${p.name} 失去了护符`, { kind: 'loss', seat: p.seat });
            }
          } else yield* g.loseLife(p, p.lives, '龙王');
          return true;
        }
        if (d <= 4) {
          // 从自己开始顺时针，所有角色各攻击龙王一次（卡面没有龙怒）
          for (const q of fromSeat(g, p)) if ((yield* fightEndingKing(g, q)) === 'win') hitEndingKing(g, q);
          return true;
        }
        // 每击败一次再打一次；平局或落败回合结束（卡面没有龙怒）
        for (let guard = 0; guard < 20 && alive(p); guard++) {
          if ((yield* fightEndingKing(g, p)) !== 'win') throw new EndTurn('龙王');
          hitEndingKing(g, p);
        }
        return true;
      },
      turnStart: function* (g) {
        if (!g.living().some((q) => q.space === 'crown')) g.s.ext.endKingLives = DRAGON_KING_ENDING_STATS.lives;
      },
    },
    end_domain_of_dragons: {
      id: 'end_domain_of_dragons', pack: 'dragon', name: '群龙领域', revealedOnly: true, crownShared: true,
      text: '开局随机一位龙主成为本局的龙王。抽到有力量的敌人 / 物品 / 有智力的敌人时，分别把瓦斯拉克斯 / 卡多鲁斯 / 格里利普斯牌堆顶牌放到冒险牌堆顶；杀死龙牌敌人收取匹配龙鳞；抽龙标记改为遭受龙怒。谕令王冠上的角色必须和龙王对决，移除他最后一条生命的角色获胜。',
      crownReady: kingReady,
      crownSoft: true,
      *setup(g) {
        g.s.ext.dragonKing = LORDS[g.rand(3)];
        g.log(`本局的龙王是${LORD[king(g)].name}`, { kind: 'warn' });
      },
      *crownArrive(g, p) {
        yield* confrontKing(g, p);
      },
      *crownTurn(g, p) {
        yield* confrontKing(g, p);
        return true;
      },
    },
    end_dragon_slayers: {
      id: 'end_dragon_slayers', pack: 'dragon', name: '屠龙者', revealedOnly: true, crownShared: true,
      text: '三位龙主各有 5 枚龙鳞。谕令王冠上的角色每回合选一位龙主攻击，每赢一次拿走他 1 枚龙鳞，然后继续攻击或回到威能之门；落败失去生命、回合结束并遭受龙怒。三位龙主的龙鳞都被拿光后，龙鳞最多的角色获胜。',
      *setup(g) {
        g.s.ext.slayerScales = { varthrax: 5, cadorus: 5, grilipus: 5 };
      },
      crownSoft: true,
      crownReady: (g, p) => LORDS.some((l) => (g.s.ext.slayerScales as Record<LordId, number>)[l] > 0
        && Math.max(strength(g.s, p, { battle: true }) - LORD[l].str, craft(g.s, p, { psychic: true }) - LORD[l].craft) + myScales(p, l) >= -1),
      *crownArrive(g, p) {
        yield* slayerTurn(g, p);
      },
      *crownTurn(g, p) {
        yield* slayerTurn(g, p);
        return true;
      },
    },
  },

  event: {
    *dragon_sleep(g) {
      for (const x of dragonsOnBoard(g)) if (!sleeping(g).includes(x.c.uid) && sleeping(g).length < DRAGON_SLEEP_TOKENS) sleeping(g).push(x.c.uid);
      g.log('所有的龙都陷入了沉睡');
    },
    *deadly_rivals(g, p) {
      const list = dragonsOnBoard(g);
      if (list.length < 2) return;
      for (let k = 0; k < 2; k++) {
        const left = dragonsOnBoard(g);
        const v = yield* g.ask(p.seat, 'target', `死敌：选择第 ${k + 1} 条龙弃掉`, left.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.sp)}的【${cardName(x.c.id)}】`, rate: enemyValue(x.c) / 10 })), { spaces: left.map((x) => x.sp) });
        const pick = left.find((x) => String(x.c.uid) === v)!;
        removeAt(g, pick.sp, pick.c);
        g.discard(pick.c);
      }
    },
    *reign_of_fire(g, p) {
      const order = fromSeat(g, p);
      for (let guard = 0; guard < 60 && totalLordScales(g) > 0; guard++) {
        const q = order[guard % order.length];
        const ls = LORDS.filter((l) => lordScales(g)[l] > 0);
        const l = ls.length === 1 ? ls[0] : ((yield* g.ask(q.seat, 'choice', '烈焰统治：从哪位龙主身上拿龙鳞？', ls.map((x) => ({ v: x, label: `${LORD[x].name}（${lordScales(g)[x]}）`, rate: x === king(g) ? -0.2 : 0 })))) as LordId);
        lordScales(g)[l]--;
        if (!(yield* placeBoardScale(g, q, q.space, l))) gone(g).push('scale:' + l);
      }
    },
    *fire_storm(g, p) {
      const all = king(g) === 'varthrax';
      const region = regionOf(p.space);
      for (const [sp, st] of Object.entries(g.s.spaces)) {
        if (!outerish(sp) || (!all && regionOf(sp) !== region)) continue;
        for (const c of st.cards.filter((x) => !x.jailed)) {
          removeAt(g, sp, c);
          g.discard(c);
        }
      }
      g.log(all ? '火焰风暴席卷了所有区域' : '火焰风暴席卷了本区域', { kind: 'warn' });
    },
    *castle_raid(g) {
      raid(g, spaceOfKind(g, 'castle') ?? 'm15', 4);
    },
    *village_raid(g) {
      raid(g, spaceOfKind(g, 'village') ?? 'o0', 4);
    },
    *temple_raid(g) {
      raid(g, spaceOfKind(g, 'temple') ?? 'm12', 4);
    },
    *dragon_rage(g, p) {
      if (king(g) === 'cadorus') for (const q of fromSeat(g, p)) yield* dragonRage(g, q, king(g));
      else yield* dragonRage(g, p, king(g));
    },
    *fiery_onslaught(g) {
      stackOnAdventure(g, king(g) === 'cadorus' ? 10 : 5);
    },
    *dragon_dawn(g) {
      sleeping(g).splice(0);
      g.log('所有的龙都醒了', { kind: 'warn' });
    },
    *surprise_attack(g, p) {
      const [d] = yield* g.roll(p, 1, '突然袭击', { fate: false });
      const ring = regionSpaces(p.space);
      if (ring.length) {
        const i = ring.indexOf(p.space);
        g.moveTo(p, ring[(i - d + ring.length * 6) % ring.length], '被龙抓起，摔');
      }
      yield* g.loseLife(p, 1, '突然袭击');
      if (ring.length && alive(p)) throw new Moved(true);
    },
    *dragon_fury(g) {
      g.s.ext.dragonFury = g.s.round + 2;
      g.log('龙之狂暴：接下来 2 轮，每回合开始抽 2 个龙标记', { kind: 'warn' });
    },
    *dragon_decree(g, p) {
      const all = king(g) === 'grilipus';
      for (const sp of Object.keys(boardScales(g))) if (all || regionOf(sp) === regionOf(p.space)) raid(g, sp, 1);
    },
    // 遭遇编号 1 的地点：按事件流程进来，先放回格上（“留在这里直到游戏结束”）
    *dragonspine_pass(g, p, c) {
      unDiscard(g, p, c);
      const region = regionOf(p.space);
      const n = dragonsOnBoard(g, region).length;
      const [d] = yield* g.roll(p, 1, '龙脊隘口', { rate: (x) => (x[0] >= n ? 1 : -1) });
      if (d >= n) {
        const ring = regionSpaces(p.space).filter((x) => x !== p.space);
        if (ring.length && (yield* g.yesNo(p.seat, '龙脊隘口：要不要传送到本区域另一格？', '传送', '不传送', [0.1, 0]))) {
          g.moveTo(p, yield* pickSpace(g, p, ring, '传送到哪一格？'), '翻过龙脊隘口，来');
          throw new Moved(true);
        }
        return;
      }
      const list = dragonsOnBoard(g, region).filter((x) => x.sp !== p.space);
      if (!list.length) return;
      const v = yield* g.ask(p.seat, 'target', '龙脊隘口：把本区域哪条龙引到这里？', list.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.sp)}的【${cardName(x.c.id)}】`, rate: -enemyValue(x.c) / 10 })));
      const pick = list.find((x) => String(x.c.uid) === v)!;
      removeAt(g, pick.sp, pick.c);
      g.s.spaces[p.space].cards.push(pick.c);
    },
    *sacrificial_stone(g, p, c) {
      unDiscard(g, p, c);
      const r = yield* g.drawCard(p, 'adventure');
      if (!r) return;
      g.s.spaces[p.space].cards.push(r);
      g.log(`献祭石：抽到【${cardName(r.id)}】`, { kind: 'card', seat: p.seat, card: r.id });
      if (isDragon(r.id)) {
        g.log(`献祭石召来了龙，${p.name} 成了祭品`, { kind: 'warn', seat: p.seat });
        yield* g.loseLife(p, p.lives, '献祭石');
        return;
      }
      if (CARD[r.id].type === 'event') yield* resolveEvent(g, p, r, true);
    },
  },

  enemy: {
    // ---- 瓦斯拉克斯 ----
    exalted_dragon: {
      value: (g) => 7 + totalLordScales(g),
      *onKill(g, p, c) {
        p.trophies.push(c);
        for (const l of LORDS) if (lordScales(g)[l] > 0) {
          lordScales(g)[l]--;
          addScale(p, l);
        }
        g.log(`${p.name} 从每位龙主身上各收取了 1 枚龙鳞`, { kind: 'gain', seat: p.seat });
      },
    },
    red_dragon: {
      *replaceLoss(g, p, c) {
        if (!p.followers.length) return false;
        const v = p.followers.length === 1 ? String(p.followers[0].uid) : yield* g.ask(p.seat, 'drop', '红龙要叼走你 1 名随从，选哪个？', p.followers.map((f) => ({ v: String(f.uid), label: cardName(f.id), rate: -itemValue(g, p, f) })));
        const f = p.followers.find((x) => String(x.uid) === v)!;
        p.followers = p.followers.filter((x) => x !== f);
        (c.on ??= []).push(f);
        yield* g.fixObjects(p);
        return true;
      },
      *onKill(g, p, c) {
        p.trophies.push(c);
        yield* hoardBack(g, p, c);
      },
    },
    two_headed_dragon: { bonusDie: () => true },
    dragon_matriarch: { value: (g) => 7 + dragonsOnBoard(g).length - 1 },
    dragon_whelp: { *afterFight(g, p, c) { yield* flee(g, p, c); } },
    wyvern_fledgling: { *afterFight(g, p, c) { yield* flee(g, p, c); } },
    wyrmling: { *afterFight(g, p, c) { yield* flee(g, p, c); } },
    swordscale_dragon: {
      *onKill(g, p, c) {
        p.trophies.push(c);
        const s = g.takePurchase('p_sword');
        if (s) {
          g.s.spaces[p.space].cards.push(s);
          removeAt(g, p.space, s);
          yield* g.give(p, s);
        }
      },
    },
    ruby_dragon: { noEvade: true },
    topaz_dragon: { noEvade: true },
    emerald_dragon: { noEvade: true },
    ivory_dragon: { magicWeaponsOnly: true },
    volcanic_dragon: breath('craft', function* (g, p, c) {
      const st = g.s.spaces[p.space];
      // 正在交战的敌人不算（它们由这场战斗处理）
      for (const x of st.cards.filter((y) => y !== c && !y.jailed && CARD[y.id]?.type !== 'enemy')) {
        removeAt(g, p.space, x);
        g.discard(x);
      }
    }),
    // 龙蟾：攻击骰低于它的攻击骰，战斗结算后变成蟾蜍（标记在 fightResult 钩子里做）
    dragon_toad: {
      *replaceLoss(g, p) {
        if (g.s.ext.dtoad !== p.seat) return false;
        delete g.s.ext.dtoad;
        yield* g.loseLife(p, 1, '龙蟾', { armour: true, fight: true });
        if (alive(p)) g.toadify(p);
        return true;
      },
      *afterFight(g, p, c, result) {
        if (result !== 'tie' || g.s.ext.dtoad !== p.seat) return;
        delete g.s.ext.dtoad;
        if (alive(p)) g.toadify(p);
        void c;
      },
      *onKill(g, p, c) {
        yield* keepTrophy(g, p, c, false);
        if (g.s.ext.dtoad !== p.seat) return;
        delete g.s.ext.dtoad;
        g.toadify(p);
      },
    },
    // 黑龙：这场战斗只能用魔法盔甲（armourOk 钩子）
    black_dragon: {
      *before(g, p) {
        g.s.ext.blackDragon = p.seat;
      },
    },
    // 冥界幼龙：花命运重掷攻击骰掷得更低，角色被杀死
    nether_drake: {
      *afterReroll(g, p, before, after) {
        if (after >= before) return;
        g.log(`重掷出 ${after}，比原来的 ${before} 还低——冥界幼龙吞噬了 ${p.name}`, { kind: 'warn', seat: p.seat });
        yield* g.loseLife(p, p.lives, '冥界幼龙');
      },
    },
    inferno_dragon: {
      *before(g, p, c) {
        for (const q of g.living().filter((x) => x.space === p.space)) {
          const d = yield* breathRoll(g, q, 'craft', cardName(c.id));
          if (d !== null) yield* g.loseLife(q, 1, '炼狱龙的喷吐');
        }
      },
    },
    hydra_dragon: {
      winCheck(g) {
        const lf = g.s.ext.lastFight as { me: number; foe: number } | undefined;
        return !!lf && lf.me - lf.foe >= 3;
      },
    },
    storm_dragon: {
      *before(g, p, c) {
        if (breathImmune(p)) return;
        if (p.objects.some((o) => ['weapon', 'armour'].includes(CARD[o.id]?.sub ?? ''))) yield* g.loseLife(p, 1, `${cardName(c.id)}的喷吐`);
      },
    },
    fire_drake: breath('craft', function* (g, p) { yield* g.loseLife(p, 1, '火焰幼龙的喷吐'); }),
    // ---- 卡多鲁斯 ----
    dragons_lair: {
      *onKill(g, p, c) {
        p.trophies.push(c);
        const d = (g.s.decks.cadorus ??= []);
        const top = d.slice(-5);
        const objs = [...new Set(top.filter((id) => ['object', 'magic'].includes(CARD[id]?.type)))];
        let pick: string | null = null;
        if (objs.length) {
          const v = yield* g.ask(p.seat, 'take', '洗劫龙穴：拿走 1 件物品', [{ v: 'none', label: '不拿', rate: 0 }, ...objs.map((id) => ({ v: id, label: cardName(id), rate: itemValue(g, p, { uid: 0, id }) }))]);
          if (v !== 'none') pick = v;
        }
        d.splice(d.length - top.length, top.length);
        if (pick) top.splice(top.indexOf(pick), 1);
        (g.s.decks.cadorus_discard ??= []).push(...top);
        if (pick) {
          const o = g.inst(pick);
          g.s.spaces[p.space].cards.push(o);
          removeAt(g, p.space, o);
          yield* g.give(p, o);
        }
      },
    },
    desert_drake: {
      *onDefeat(g, p) {
        const list = SPACES.filter((x) => x.kind === 'desert' && g.s.spaces[x.id]).map((x) => x.id);
        if (list.length) g.moveTo(p, yield* pickSpace(g, p, list, '沙漠幼龙把你丢到哪个沙漠？'), '被沙漠幼龙丢');
      },
    },
    amber_dragon: breath('str', function* (g, p) { p.miss++; g.log(`${p.name} 失去下一回合`, { seat: p.seat }); }),
    frost_drake_dragon: breath('str', function* (g, p) { p.miss++; g.log(`${p.name} 失去下一回合`, { seat: p.seat }); }),
    vapour_dragon: breath('str', function* (g, p) { p.miss++; g.log(`${p.name} 失去下一回合`, { seat: p.seat }); }),
    gold_dragon: {
      *replaceLoss(g, p, c) {
        if (p.gold <= 0) return false;
        c.n = (c.n ?? 0) + 0;
        g.s.ext[`goldOn${c.uid}`] = ((g.s.ext[`goldOn${c.uid}`] as number | undefined) ?? 0) + p.gold;
        g.log(`金龙夺走了 ${p.name} 的 ${p.gold} 金币`, { kind: 'loss', seat: p.seat });
        p.gold = 0;
        return true;
      },
      *onKill(g, p, c) {
        p.trophies.push(c);
        const n = (g.s.ext[`goldOn${c.uid}`] as number | undefined) ?? 0;
        delete g.s.ext[`goldOn${c.uid}`];
        if (n) g.gainGold(p, n);
      },
    },
    covetous_dragon: {
      *replaceLoss(g, p, c) {
        if (!p.objects.length) return false;
        const v = p.objects.length === 1 ? String(p.objects[0].uid) : yield* g.ask(p.seat, 'drop', '贪婪之龙要夺走你 1 件物品，选哪件？', p.objects.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemValue(g, p, o) })));
        const o = p.objects.find((x) => String(x.uid) === v)!;
        p.objects = p.objects.filter((x) => x !== o);
        (c.on ??= []).push(o);
        yield* g.fixSpells(p);
        return true;
      },
      *onKill(g, p, c) {
        p.trophies.push(c);
        yield* hoardBack(g, p, c);
      },
    },
    gilded_dragon: {
      *before(g, p, c) {
        if ((yield* breathRoll(g, p, 'craft', cardName(c.id))) !== null) g.s.ext.autoLose = p.seat;
      },
      autoLoseIf: (g, p) => {
        if (g.s.ext.autoLose !== p.seat) return false;
        delete g.s.ext.autoLose;
        return true;
      },
    },
    ethereal_drake: { regen: 2 },
    ancient_dragon: { *onDefeat(g, p) { yield* dragonRage(g, p, king(g)); } },
    radiant_dragon: breath('craft', function* (g, p) {
      if (yield* g.fetchSave(p, '失去全部命运', p.fate)) return;
      p.fate = 0;
      p.dark = 0;
      g.log(`${p.name} 失去了全部命运`, { kind: 'loss', seat: p.seat });
    }),
    // ---- 格里利普斯 ----
    green_dragon: {
      *replaceLoss(g, p, c) {
        if (!p.spells.length) return false;
        (c.on ??= []).push(...p.spells);
        p.spells = [];
        g.log(`绿龙吞下了 ${p.name} 的全部法术`, { kind: 'loss', seat: p.seat });
        return true;
      },
      *onKill(g, p, c) {
        p.trophies.push(c);
        const list = c.on ?? [];
        c.on = undefined;
        for (const s of list) {
          if (p.spells.length < spellLimit(g.s, p)) p.spells.push(s);
          else g.discard(s);
        }
      },
    },
    shadow_dragon: breath('str', function* (g, p, c, d) { g.s.ext.shadowMinus = d; void c; }),
    dracolich: {
      *onDefeat(g, p, c) {
        c.held = [...(c.held ?? []), 'life'];
      },
      winCheck(g, p, c) {
        if (!c.held?.length) return true;
        c.held = c.held.slice(1);
        g.log('龙巫妖失去 1 个生命标记，没有被杀死');
        return false;
      },
    },
    vampiric_dragon: {
      *onDefeat(g, p) {
        if (p.followers.length) {
          const f = p.followers[g.rand(p.followers.length)];
          if (yield* g.fetchSave(p, `被吸血龙杀死【${cardName(f.id)}】`, cardWorth(f))) return;
          if (!(yield* g.killFollower(p, f, '吸血龙'))) g.log(`吸血龙杀死了 ${p.name} 的【${cardName(f.id)}】`, { kind: 'loss', seat: p.seat });
          yield* g.fixObjects(p);
        } else yield* g.loseLife(p, 1, '吸血龙');
      },
    },
    arboreal_dragon: { *onKill(g, p, c) { p.trophies.push(c); yield* g.fillSpells(p); } },
    // 雾龙：战前掷 2 颗骰，角色用较低的、龙用较高的
    mist_dragon: { pairRoll: true },
    spectral_dragon: breath('str', function* (g, p) {
      if (yield* g.fetchSave(p, `失去全部 ${p.spells.length} 个法术`, p.spells.length)) return;
      for (const s of p.spells) g.discard(s);
      p.spells = [];
      g.log(`${p.name} 的法术全被吹散了`, { kind: 'loss', seat: p.seat });
    }),
    venomous_dragon: {
      *before(g, p, c) {
        if ((yield* breathRoll(g, p, 'str', cardName(c.id))) !== null) g.s.ext.venom = p.seat;
      },
      *onDefeat(g, p) {
        if (g.s.ext.venom === p.seat) {
          delete g.s.ext.venom;
          yield* g.loseLife(p, 2, '毒龙的剧毒');
        }
      },
    },
    plague_dragon: breath('str', function* (g, p) { yield* g.forceStr(p, 1); }),
    carrion_drake: {
      *replaceLoss(g, p) {
        if (!p.trophies.length) return false;
        for (const t of p.trophies) g.discard(t);
        p.trophies = [];
        g.log(`食腐幼龙叼走了 ${p.name} 的全部战利品`, { kind: 'loss', seat: p.seat });
        return true;
      },
    },
    swamp_dragon: breath('str', function* (g, p) { p.slow = Math.max(p.slow ?? 0, 2); }),
    // ---- 邪教徒（卡多鲁斯：按较弱属性） ----
    cadorus_priestess: { forceStat: (g, p) => (strength(g.s, p) < craft(g.s, p) ? 'str' : 'craft') },
    cadorus_archpriest: { forceStat: (g, p) => (strength(g.s, p) < craft(g.s, p) ? 'str' : 'craft') },
    cadorus_acolyte: { forceStat: (g, p) => (strength(g.s, p) < craft(g.s, p) ? 'str' : 'craft') },
  },

  stranger: {
    *dream_singer(g, p, c) {
      if ((c.n ?? 0) <= 0) return discardHere(g, p, c);
      const list = enemiesOnBoard(g).filter((x) => !sleeping(g).includes(x.c.uid));
      if (!list.length) return;
      const v = yield* g.ask(p.seat, 'target', '梦歌者：让哪个敌人沉睡？', [{ v: 'none', label: '不用', rate: 0 }, ...list.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.sp)}的【${cardName(x.c.id)}】`, rate: x.sp === p.space ? 0.5 : 0.1 }))]);
      const pick = list.find((x) => String(x.c.uid) === v);
      if (!pick) return;
      sleeping(g).push(pick.c.uid);
      c.n = (c.n ?? 0) - 1;
      if (c.n <= 0) discardHere(g, p, c);
    },
    *dragon_speaker(g, p) {
      yield* arrangeTop(g, p, (g.s.decks[king(g)] ??= []), 5, `龙语者（${LORD[king(g)].name}牌堆）`, cardAppeal);
    },
    *martial_artist(g, p) {
      for (const l of LORDS) while (myScales(p, l) > 0 && (yield* g.yesNo(p.seat, `武术大师：要不要弃掉 1 枚${LORD[l].name}的龙鳞，换 1 点力量或智力？`, '换', '不换', [myScales(p, l) > 1 ? 0.3 : -0.2, 0]))) {
        takeScale(g, p, l);
        if (yield* g.yesNo(p.seat, '获得力量还是智力？', '力量', '智力', [strength(g.s, p) >= craft(g.s, p) ? 0.6 : 0.4, 0.5])) g.gainStr(p, 1);
        else yield* g.gainCraft(p, 1);
      }
    },
    *shrine_priest(g, p) {
      if (p.followers.length && (yield* g.yesNo(p.seat, '神龛祭司：杀死 1 名随从（变为邪恶），还是失去 1 条生命（变为善良）？', '杀死随从', '失去生命', [p.lives <= 2 ? 0.5 : -0.1, 0]))) {
        if (yield* g.fetchSave(p, '被杀死 1 名随从', pickWorth(p.followers))) return;
        const v = p.followers.length === 1 ? String(p.followers[0].uid) : yield* g.ask(p.seat, 'drop', '杀死哪名随从？', p.followers.map((f) => ({ v: String(f.uid), label: cardName(f.id), rate: -itemValue(g, p, f) })));
        const f = p.followers.find((x) => String(x.uid) === v)!;
        yield* g.killFollower(p, f, '神龛祭司');
        g.setAlign(p, 'evil');
        yield* g.fixObjects(p);
        return;
      }
      const had = p.followers.length > 0;
      yield* g.loseLife(p, 1, '神龛祭司');
      if (had && alive(p)) g.setAlign(p, 'good');
    },
    *dragonwing_flyer(g, p) {
      g.s.ext[`flyer${p.seat}`] = g.s.turn;
      g.log(`${p.name} 下回合可以乘龙翼飞行`, { seat: p.seat });
    },
    *dragonfire_warlock(g, p, c) {
      const ls = LORDS.filter((l) => myScales(p, l) > 0);
      if (!ls.length || !(yield* g.yesNo(p.seat, '龙火术士：要不要弃掉 1 枚龙鳞，换 1 张护符？', '换', '不换', [p.objects.some((o) => kindOf(o.id) === 'talisman') ? -0.2 : 0.9, 0]))) return;
      yield* spendMyScale(g, p, '龙火术士');
      const t = g.takeTalisman();
      discardHere(g, p, c);
      if (t) {
        g.s.spaces[p.space].cards.push(t);
        removeAt(g, p.space, t);
        yield* g.give(p, t);
      }
    },
    *dragon_spirits(g, p, c) {
      // 每次拜访限一次，二选一：从本区域收 1 枚龙鳞到牌上，或把牌上的 1 枚放到本区域一个没有龙鳞的格子
      const ring = regionSpaces(p.space).filter(outerish);
      const here = Object.keys(boardScales(g)).filter((x) => ring.includes(x));
      const held = (c.held ?? []) as LordId[];
      const free = ring.filter((x) => !boardScales(g)[x]);
      const opts: Option[] = [{ v: 'none', label: '不用', rate: 0 }];
      // AI：把龙王的龙鳞收走（少一处必须遭遇的格子）算好事
      if (here.length) opts.push({ v: 'take', label: '从本区域收 1 枚龙鳞到龙魂身上', rate: here.some((x) => boardScales(g)[x] === king(g)) ? 0.3 : 0.05 });
      if (held.length && free.length) opts.push({ v: 'put', label: '把龙魂身上的 1 枚龙鳞放到本区域', rate: -0.1 });
      if (opts.length === 1) return;
      const v = yield* g.ask(p.seat, 'choice', '龙魂：要做什么？', opts, { resp: { def: 'none', src: 'dragon_spirits' } });
      if (v === 'take') {
        const sp = yield* pickSpace(g, p, here, '龙魂：把本区域哪一格的龙鳞收进龙魂？');
        c.held = [...held, boardScales(g)[sp]];
        delete boardScales(g)[sp];
        g.log(`${spaceName(sp)}的龙鳞被龙魂收走了`, { space: sp });
        if (c.held.length >= 4) {
          for (const l of c.held) gone(g).push('scale:' + l);
          c.held = undefined;
          discardHere(g, p, c);
          g.log('龙魂消散了');
        }
      } else if (v === 'put') {
        const l = held.length === 1 ? held[0] : ((yield* g.ask(p.seat, 'choice', '龙魂：放哪位龙主的龙鳞？', [...new Set(held)].map((x) => ({ v: x, label: LORD[x].name, rate: x === king(g) ? -0.2 : 0 })))) as LordId);
        const sp = yield* pickSpace(g, p, free, `把${LORD[l].name}的龙鳞放到哪一格？`);
        held.splice(held.indexOf(l), 1);
        c.held = held.length ? held : undefined;
        boardScales(g)[sp] = l;
        g.log(`${LORD[l].name}的龙鳞落在了${spaceName(sp)}`, { kind: 'warn', space: sp });
      }
    },
    *faerie_dragon(g, p, c) {
      discardHere(g, p, c);
      yield* wish(g, p, '妖精龙');
    },
    *celestial_dragon(g, p, c) {
      if (yield* g.yesNo(p.seat, '天界龙：恢复生命还是补满命运？', '恢复生命', '补满命运', [(lifeValue(p) - p.lives) / 3, (fateValue(p) - p.fate) / 4])) g.heal(p);
      else g.replenishFate(p);
      discardHere(g, p, c);
    },
    *sprite_dragon(g, p, c) {
      const list = c.on ?? [];
      if (list.length && p.spells.length < spellLimit(g.s, p)) {
        const v = yield* g.ask(p.seat, 'take', '精怪龙：拿哪个法术？', [{ v: 'none', label: '不拿', rate: 0 }, ...list.map((s) => ({ v: String(s.uid), label: cardName(s.id), rate: 0.4 }))]);
        const s = list.find((x) => String(x.uid) === v);
        if (s) {
          c.on = list.filter((x) => x !== s);
          p.spells.push(s);
        }
      }
      if (!c.on?.length) discardHere(g, p, c);
    },
    *spell_caller(g, p) {
      const dis = g.s.spellDiscard;
      if (!dis.length || p.spells.length >= spellLimit(g.s, p)) return;
      const id = dis[dis.length - 1];
      if (!(yield* g.yesNo(p.seat, `唤法者：要不要拿走弃牌堆顶的【${cardName(id)}】？`, '拿', '不拿', [0.4, 0]))) return;
      dis.pop();
      // 拿到的这一轮不能施放（各施法时机按 g.castables 找法术，会跳过它）
      p.spells.push({ ...g.inst(id), noCast: g.s.round });
      g.log(`${p.name} 从唤法者那里拿到了【${cardName(id)}】（这一轮不能施放）`, { kind: 'card', seat: p.seat, card: id });
    },
    *st_george(g, p, c) {
      const spots = Object.entries(g.s.spaces).filter(([sp, st]) => outerish(sp) && st.cards.some((x) => DRAGON_CARD_LORD[x.id] && x !== c)).map(([sp]) => sp);
      if (!spots.length) return;
      const sp = yield* pickSpace(g, p, spots, '圣乔治：去哪一格屠龙？');
      removeAt(g, p.space, c);
      g.s.spaces[sp].cards.push(c);
      const list = g.s.spaces[sp].cards.filter((x) => DRAGON_CARD_LORD[x.id] && x !== c);
      const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(p.seat, 'target', '圣乔治：弃掉哪张龙牌？', list.map((x) => ({ v: String(x.uid), label: cardName(x.id) })));
      const t = list.find((x) => String(x.uid) === v)!;
      removeAt(g, sp, t);
      g.discard(t);
    },
  },

  place: {
    *great_portal(g, p) {
      const [d] = yield* g.roll(p, 1, '巨门', { rate: (x) => x[0] / 6 });
      const r = d + strength(g.s, p) + craft(g.s, p) + totalMine(p);
      g.log(`巨门：${d} + 力量 + 智力 + 龙鳞 = ${r}`, { seat: p.seat });
      yield* portalTable(g, p, r, function* () {
        yield* g.loseLife(p, 1, '巨门');
        p.miss++;
      }, function* () {
        p.miss++;
      });
    },
    *dragon_hatchery(g) {
      stackOnAdventure(g, king(g) === 'varthrax' ? 6 : 3);
    },
    *temple_of_varthrax(g, p) {
      if (!p.followers.length) return void (yield* g.loseLife(p, 1, '瓦斯拉克斯神庙'));
      if (yield* g.fetchSave(p, '弃掉 1 名随从作供品', pickWorth(p.followers))) return;
      const v = p.followers.length === 1 ? String(p.followers[0].uid) : yield* g.ask(p.seat, 'drop', '瓦斯拉克斯神庙：弃掉哪名随从作供品？', p.followers.map((f) => ({ v: String(f.uid), label: cardName(f.id), rate: -itemValue(g, p, f) })));
      const f = p.followers.find((x) => String(x.uid) === v)!;
      yield* g.loseFollower(p, f, '瓦斯拉克斯神庙');
      yield* g.fixObjects(p);
    },
    *shrine_of_cadorus(g, p) {
      if (p.gold <= 0) return void (yield* g.loseLife(p, 1, '卡多鲁斯神龛'));
      g.loseGold(p, p.gold);
    },
    *varthrax_war_council(g, p) {
      yield* conclave(g, p, 'follower');
    },
    *cadorus_conclave(g, p) {
      yield* conclave(g, p, 'object');
    },
    *grilipus_coven(g, p) {
      yield* conclave(g, p, 'spell');
    },
    *dragon_roost(g, p) {
      const t = popToken(g);
      if (!t) return;
      g.log(`龙栖地：抽到${tokenName(t)}`, { seat: p.seat });
      if (!t.startsWith('scale:')) return yield* resolveToken(g, p, t);
      const l = t.slice(6) as LordId;
      const free = regionSpaces(p.space).filter((x) => !boardScales(g)[x] && outerish(x));
      if (!free.length) return void gone(g).push(t);
      const sp = yield* pickSpace(g, p, free, `把${LORD[l].name}的龙鳞放到哪一格？`);
      boardScales(g)[sp] = l;
    },
    *treasure_hoard(g, p, c) {
      if ((c.n ?? 0) <= 0) return discardHere(g, p, c);
      const k = Math.min(2, c.n ?? 0);
      c.n = (c.n ?? 0) - k;
      g.gainGold(p, k);
      if (c.n <= 0) discardHere(g, p, c);
    },
    *dragonspire(g, p) {
      const [d] = yield* g.roll(p, 1, '龙之尖塔', { rate: (x) => x[0] / 6 });
      const region = regionOf(p.space);
      const r = d + Object.keys(boardScales(g)).filter((x) => regionOf(x) === region).length + totalMine(p);
      g.log(`龙之尖塔：${d} + 龙鳞 = ${r}`, { seat: p.seat });
      yield* portalTable(g, p, r, function* () {
        yield* dragonRage(g, p, king(g));
      }, function* () {
        yield* drawToken(g, p);
      });
    },
    *verdant_altar(g, p) {
      g.s.ext.verdant = p.seat;
      const wasSlave = p.enslaved;
      yield* pray(g, p, 'temple');
      delete g.s.ext.verdant;
      if (p.enslaved && !wasSlave) {
        p.enslaved = false;
        p.miss++;
        g.log(`${p.name} 没有被奴役，改为失去下一回合`, { seat: p.seat });
      }
    },
    *cave_of_bones(g, p) {
      const t = popToken(g);
      if (!t) return;
      g.log(`白骨洞穴：抽到${tokenName(t)}`, { seat: p.seat });
      if (t === 'scale:' + king(g) && (yield* g.yesNo(p.seat, '要不要收取这枚龙鳞？', '收取', '照常处理', [0.8, 0]))) {
        addScale(p, king(g));
        return;
      }
      yield* resolveToken(g, p, t);
    },
  },

  onGain: {},

  // 龙之国度的内域格子（stats.ts 的 spaceAt 换上的种类）
  space: {
    *dr_mines(g, p) {
      yield* realmRoll3(g, p, 'str', p.space, 'm12', 'o6');
    },
    *dr_crypt(g, p) {
      yield* realmRoll3(g, p, 'craft', p.space, 'm4', 'o2');
    },
    *dr_vampire(g, p) {
      const st = p.inner ?? (p.inner = { done: false });
      const [d] = yield* g.roll(p, 1, '吸血龙', { rate: (x) => -x[0] / 6 });
      const r = d + totalLordScales(g);
      let n = Math.min(6, Math.ceil(r / 2));
      g.log(`吸血龙：${d} + ${totalLordScales(g)} = ${r}，要吸走 ${n} 条生命`, { kind: 'warn', seat: p.seat });
      while (n > 0 && p.followers.length && (yield* g.yesNo(p.seat, `要不要杀死 1 名随从，少失去 1 条生命？（还要失去 ${n} 条）`, '杀死随从', '失去生命', [n >= p.lives ? 1 : 0.2, 0]))) {
        const v = p.followers.length === 1 ? String(p.followers[0].uid) : yield* g.ask(p.seat, 'drop', '杀死哪名随从？', p.followers.map((f) => ({ v: String(f.uid), label: cardName(f.id), rate: -itemValue(g, p, f) })));
        const f = p.followers.find((x) => String(x.uid) === v)!;
        yield* g.killFollower(p, f, '吸血龙');
        n--;
      }
      yield* g.fixObjects(p);
      st.done = true;
      if (n) yield* g.loseLife(p, n, '吸血龙');
    },
    *dr_hatchery(g, p) {
      const st = p.inner ?? (p.inner = { done: false });
      const [d] = yield* g.roll(p, 1, '龙巢', { rate: (x) => -x[0] / 6 });
      const val = DRAGON_HATCHLING_CRAFT + totalLordScales(g);
      for (let i = 0; i < d; i++) {
        g.log(`第 ${i + 1} / ${d} 只幼龙（智力 ${val}）`, { seat: p.seat });
        const r = yield* fightCreature(g, p, { name: '幼龙', value: val, psychic: true, inner: true, rule: { noEvade: true }, art: 'dragon_hatchling|dragon_whelp' }, { noEvade: true });
        if (r !== 'win') throw new EndTurn('龙巢');
      }
      st.done = true;
    },
    *dr_hydra(g, p) {
      const st = p.inner ?? (p.inner = { done: false });
      if (st.hydra === undefined) {
        const dice = yield* g.roll(p, 2, '九头蛇龙的力量', { rate: (x) => -(x[0] + x[1]) / 12 });
        st.hydra = dice[0] + dice[1] + totalLordScales(g);
      }
      const r = yield* fightCreature(g, p, { name: '九头蛇龙', value: st.hydra, psychic: false, inner: true, rule: { noEvade: true }, art: 'hydra_dragon' }, { noEvade: true });
      if (r !== 'win') throw new EndTurn('九头蛇龙');
      st.hydra = undefined;
      st.done = true;
    },
    *dr_covetous(g, p) {
      const st = p.inner ?? (p.inner = { done: false });
      const mine = yield* g.roll(p, 2, '贪婪之龙', { rate: (x) => (x[0] + x[1]) / 12 });
      const a = g.d6();
      const b = g.d6();
      g.log(`贪婪之龙掷出 ${a}、${b}`, { kind: 'roll', dice: [a, b] });
      if (mine[0] + mine[1] > a + b) {
        st.done = true;
        return;
      }
      if (p.gold > 0) g.loseGold(p, 1);
      else yield* g.loseLife(p, 1, '贪婪之龙');
    },
    *dr_crown() {},
  },

  hooks: [
    {
      *setup(g) {
        if (!on(g)) return;
        const s = g.s;
        for (const l of LORDS) shuffle(s, (s.decks[l] ??= []));
        fillPool(g);
        s.ext.lordScales = { varthrax: 0, cadorus: 0, grilipus: 0 };
        s.ext.lordLives = { varthrax: 5, cadorus: 5, grilipus: 5 };
        s.ext.dscales = {};
        s.ext.dsleep = [];
        s.ext.dragonKing = LORDS[g.rand(3)];
        const v = s.options.variants;
        // 王冠挑战：龙之塔放在主版图旁（主版图内域照常），优先于“不换内圈”
        s.ext.dragonChallenge = v.includes('dragonChallenge');
        s.ext.dragonOverlay = s.ext.dragonChallenge || v.includes('dragonTower') ? 'tower' : v.includes('dragonNoOverlay') ? null : 'realm';
        // 完整使用覆盖板时不能同时用替代结局：胜利条件改为与龙王对决
        if (s.ext.dragonOverlay) {
          // 记下原本抽到 / 指定的结局（战绩里显示“原结局 + 龙王覆盖”）；只是记录，不影响规则
          s.ext.baseEnding = s.ending;
          s.ending = 'dragon_overlay';
          s.endingRevealed = true;
          g.log(s.ext.dragonChallenge ? '王冠挑战：走到谕令王冠后进入龙之塔，在塔顶击败龙王的人获胜' : `覆盖板：${s.ext.dragonOverlay === 'tower' ? '龙之塔' : '龙之国度'}。在谕令王冠上击败龙王的人获胜`, { kind: 'warn' });
        }
        g.log(`当前的龙王是${LORD[king(g)].name}`, { kind: 'warn' });
      },
      *turnStart(g, p) {
        if (!on(g)) return;
        // 群龙领域、屠龙者只用龙主 / 龙牌 / 龙鳞，回合开始不抽龙标记
        if (g.s.ending !== 'end_dragon_slayers' && g.s.ending !== 'end_domain_of_dragons') {
          const n = (g.s.ext.dragonFury as number | undefined) !== undefined && g.s.round < (g.s.ext.dragonFury as number) ? 2 : 1;
          for (let i = 0; i < n && alive(p); i++) yield* drawToken(g, p);
        }
        if (!alive(p)) return;
        // 火焰巫师 / 秘法龙：回合开始获得 1 个法术
        if ((isChar(p, 'fire_wizard') || hasFol(p, 'mystic_dragon')) && p.spells.length < spellLimit(g.s, p)) yield* g.gainSpell(p, 1);
        if (hasFol(p, 'luck_dragon') && p.fate < fateValue(p)) g.replenishFate(p, 1);
        // 勇武战旗：没有随从就必须抛弃
        const banner = p.objects.find((o) => o.id === 'banner_of_valour');
        if (banner && !p.followers.length) g.ditch(p, banner);
      },
      *charStart(g, p) {
        if (g.s.phase === 'setup' && variant(g, 'dragonSpawn')) yield* spawnScales(g, p);
      },
      *turnEnd(g, p) {
        if (!on(g)) return;
        if (alive(p)) yield* claimScale(g, p);
        delete g.s.ext.dkill;
        delete g.s.ext.dkillLords;
        delete g.s.ext.blastFail;
        // 龙翼飞行者：只能在拜访后的下一回合用，过了就作废
        const fly = g.s.ext[`flyer${p.seat}`];
        if (fly !== undefined && fly !== g.s.turn) delete g.s.ext[`flyer${p.seat}`];
        delete g.s.ext.shadowMinus;
        delete g.s.ext.blackDragon;
        // 龙蟾：没在战斗里结算掉（例如被俘获）就在回合结束时变成蟾蜍
        if (g.s.ext.dtoad === p.seat) {
          delete g.s.ext.dtoad;
          if (alive(p)) g.toadify(p);
        }
        // 龙之塔：回合结束时弃掉塔上所有的牌
        if (overlay(g) === 'tower') for (const t of DRAGON_TOWER_SPACES) {
          const id = t.id === 'dt0' ? towerBase(g) : t.id;
          if (id === 'crown' || !g.s.spaces[id]) continue;
          for (const c of [...g.s.spaces[id].cards]) if (DRAGON_CARD_LORD[c.id]) {
            removeAt(g, id, c);
            g.discard(c);
          }
        }
      },
      *landOverride(g, p) {
        if (!on(g) || p.seat !== g.s.active) return false;
        // 王冠挑战：登上塔顶的谕令王冠才算真正抵达王冠，立即与龙王对决
        if (p.space === TOWER_TOP && challenge(g)) {
          g.s.crownReached = true;
          g.s.ext.kingFought = true;
          g.log(`${p.name} 登上了龙之塔顶的谕令王冠`, { kind: 'warn', seat: p.seat });
          yield* confrontKing(g, p);
          return true;
        }
        const l = boardScales(g)[p.space];
        if (!l || !outerish(p.space)) return false;
        const must = l === king(g);
        if (!must) {
          const v = yield* g.ask(p.seat, 'choice', `这里有${LORD[l].name}的龙鳞，遭遇哪个？`, [
            { v: 'scale', label: `遭遇龙鳞（抽 1 张${LORD[l].name}牌，不结算格子）`, rate: 0.2 + myScales(p, l) * 0.1 },
            { v: 'space', label: '照常遭遇这一格', rate: 0.3 },
          ], { spaces: [p.space] });
          if (v === 'space') return false;
        } else g.log(`${LORD[l].name}是龙王：${p.name} 必须遭遇这里的龙鳞`, { kind: 'warn', seat: p.seat });
        yield* encounterScale(g, p, l);
        return true;
      },
      moveFilter(g, p, d) {
        if (!on(g)) return true;
        const bs = boardScales(g);
        if (d.via === 'out' && bs[BRIDGE.outer] === king(g)) return false;
        if (d.portal && bs[PORTAL] === king(g)) return false;
        return true;
      },
      fightBonus(g, p, psychic, vs) {
        if (!on(g)) return 0;
        const foe = vs && !('seat' in vs) ? (vs as Foe) : null;
        if (!foe?.cards?.length) return 0;
        let n = 0;
        // 对手禁止用物品 / 随从时（克雷尔、布卡）这些加成不算
        const noObj = banned(foe.rule, 'object');
        const noFol = banned(foe.rule, 'follower');
        const per = hasObj(p, 'dragon_talon') && !noObj ? 2 : 1;
        for (const c of foe.cards) {
          const l = lordOfCard(c.id);
          if (l) n += (hasObj(p, 'dragon_amulet') && !noObj ? totalMine(p) : myScales(p, l)) * per;
          // 沉睡：力量和智力 -3（最低 1）
          if (sleeping(g).includes(c.uid)) n += Math.min(SLEEP_PENALTY, Math.max(0, enemyValue(c) - 1));
          // 邪教徒：对应龙主是龙王时攻击骰 +3
          if (DRAGON_CULTIST_LORD[c.id] && DRAGON_CULTIST_LORD[c.id] === king(g)) n -= 3;
          if (isDragon(c.id)) {
            if (isChar(p, 'dragon_rider')) n += 3;
            if (!psychic && hasFol(p, 'dragonet') && !noFol) n += craft(g.s, p);
            if (!psychic && hasObj(p, 'dragon_bane') && magicUsable(g.s, {}, p) && !banned(foe.rule, 'weapon')) n += strength(g.s, p);
          }
          if (kindOf(c.id) === 'woodland_drake' && SPACE[p.space]?.kind === 'woods') n -= 3;
        }
        if (g.s.ext.shadowMinus) n -= g.s.ext.shadowMinus as number;
        if (!psychic && hasObj(p, 'banner_of_valour') && magicUsable(g.s, {}, p) && !noObj && !noFol) n += p.followers.length;
        if (psychic && hasObj(p, 'exorcists_blade') && magicUsable(g.s, {}, p) && !banned(foe.rule, 'weapon')) n += Math.max(0, strength(g.s, p) - craft(g.s, p));
        if (!psychic && hasObj(p, 'psionic_wand') && magicUsable(g.s, {}, p) && !noObj) n += Math.max(0, craft(g.s, p) - strength(g.s, p));
        // 牛头人冲撞：自己回合的战斗加上移动骰
        const mino = g.s.ext.minoRoll as { seat: number; turn: number; n: number } | undefined;
        if (!psychic && isChar(p, 'minotaur') && p.seat === g.s.active && mino?.seat === p.seat && mino.turn === g.s.turn) n += mino.n;
        return n;
      },
      *fightResult(g, p, result, psychic, vs) {
        if (!on(g)) return result;
        const foe = vs && !('seat' in vs) ? (vs as Foe) : null;
        // 沉睡标记：遭遇后回到池中
        for (const c of foe?.cards ?? []) {
          const i = sleeping(g).indexOf(c.uid);
          if (i >= 0) sleeping(g).splice(i, 1);
        }
        delete g.s.ext.shadowMinus;
        // 龙蟾：比较双方的攻击骰（不是攻击点数）
        const lf = g.s.ext.lastFight as { myRoll?: number; foeRoll?: number } | undefined;
        if (foe?.cards?.some((c) => kindOf(c.id) === 'dragon_toad') && lf?.foeRoll && (lf.myRoll ?? 0) < lf.foeRoll) g.s.ext.dtoad = p.seat;
        // 龙鳞衫：落败时弃 1 枚龙鳞改为平局
        if (result === 'lose' && hasObj(p, 'dragonscale_shirt') && totalMine(p) && (yield* g.yesNo(p.seat, '龙鳞衫：要不要弃掉 1 枚龙鳞，把这次落败改成平局？', '弃龙鳞', '不用', [0.4, 0], { resp: { src: 'dragonscale_shirt', stakes: lifeStakes(p) } }))) {
          yield* spendMyScale(g, p, '龙鳞衫');
          result = 'tie';
        }
        if (result === 'win' && foe?.cards?.some((c) => DRAGON_CARD_LORD[c.id] && CARD[c.id]?.type === 'enemy')) {
          g.s.ext.dkill = p.seat;
          g.s.ext.dkillLords = foe.cards.filter((c) => DRAGON_CARD_LORD[c.id] && CARD[c.id]?.type === 'enemy').map((c) => DRAGON_CARD_LORD[c.id]);
        }
        if (result === 'win' && foe?.cards?.some((c) => isDragon(c.id))) {
          // 猎龙追踪者：自己回合击败龙，每轮一次多一个回合
          if (hasFol(p, 'dragon_stalkers') && p.seat === g.s.active && g.s.ext[`stalk${p.seat}`] !== g.s.round) {
            g.s.ext[`stalk${p.seat}`] = g.s.round;
            g.s.extraTurns++;
            g.log(`${p.name} 乘胜追击，还能再来一个回合`, { seat: p.seat });
          }
          // 驭龙者：俘获这条龙当随从（同时只能有 1 条）
          if (isChar(p, 'dragon_rider') && foe.cards.length === 1 && !p.followers.some((f) => isDragon(f.id))
            && (yield* g.yesNo(p.seat, `要不要俘获【${cardName(foe.cards[0].id)}】当坐骑？`, '俘获', '留作战利品', [0.6, 0.2], { resp: { src: 'char:dragon_rider' } }))) g.s.ext.capture = foe.cards[0].uid;
        }
        if (result === 'lose' && foe?.cards?.some((c) => isDragon(c.id))) {
          for (const o of p.objects.filter((x) => x.id === 'dragon_bane' || x.id === 'dragon_eggs')) g.ditch(p, o);
        }
        if (result === 'lose' && foe?.cards?.some((c) => CARD[c.id]?.sub === 'cultist')) for (const o of p.objects.filter((x) => x.id === 'dragon_lore')) g.ditch(p, o);
        return result;
      },
      // 屠龙勇士：是你的随从期间，你不能回避龙
      noEvade(g, p, foe) {
        return on(g) && !!foe.dragon && hasFol(p, 'wyrm_slayer');
      },
      // 求战者：掷骰移动途经有敌人的格子，可以在那里停下
      moreDests(g, p, steps) {
        if (!on(g) || !hasFol(p, 'battle_seeker') || steps <= 1) return [];
        const out: Dest[] = [];
        const hasEnemy = (sp: string) => g.s.spaces[sp]?.cards.some((c) => CARD[c.id]?.type === 'enemy' && !c.jailed);
        for (let k = 1; k < steps; k++) {
          for (const d of destinations(p.space, k, false, barriers(g), g.s.options.packs, undefined, false, mustStop(g, p))) if (!d.portal && hasEnemy(d.space)) out.push(d);
        }
        return out;
      },
      // 龙形挂饰：刚完成移动时，可以把同一区域的 1 枚龙鳞移到你的格子（每轮一次）
      *afterMove(g, p) {
        if (!on(g) || !hasObj(p, 'dragon_charm') || !magicUsable(g.s, {}, p) || !outerish(p.space) || boardScales(g)[p.space]) return;
        if (g.s.ext[`charmMove${p.seat}`] === g.s.round) return;
        const ring = regionSpaces(p.space);
        const list = Object.keys(boardScales(g)).filter((x) => x !== p.space && ring.includes(x));
        if (!list.length) return;
        // AI：够强时才把龙鳞拉过来（遭遇龙鳞要抽龙牌）
        const strong = strength(g.s, p) + craft(g.s, p) >= 14;
        const v = yield* g.ask(p.seat, 'choice', '龙形挂饰：要不要把本区域的 1 枚龙鳞移到你的格子？', [
          { v: 'none', label: '不用', rate: 0 },
          ...list.map((x) => ({ v: x, label: `${spaceName(x)}的${LORD[boardScales(g)[x]].name}龙鳞`, rate: strong ? 0.2 + myScales(p, boardScales(g)[x]) * 0.05 : -0.3 })),
        ], { spaces: list, resp: { def: 'none', src: 'dragon_charm' } });
        if (v === 'none' || !boardScales(g)[v]) return;
        g.s.ext[`charmMove${p.seat}`] = g.s.round;
        boardScales(g)[p.space] = boardScales(g)[v];
        delete boardScales(g)[v];
        g.log(`${p.name} 用【龙形挂饰】把${spaceName(v)}的龙鳞引到了脚下`, { seat: p.seat, space: p.space });
      },
      // 龙火颅骨：掷出攻击骰后可以弃掉它，自动赢下这场战斗 / 灵能战斗
      *afterAttackRoll(g, p, mine, theirs, psychic, vs) {
        if (!on(g) || !hasObj(p, 'dragonfire_skull') || !magicUsable(g.s, {}, p) || mine > theirs) return 0;
        if (!('seat' in vs) && banned(vs.rule, 'object')) return 0;
        if (!(yield* g.yesNo(p.seat, `你 ${mine}，对方 ${theirs}：要不要弃掉【龙火颅骨】直接获胜？`, '弃掉颅骨', '不用', [mine < theirs ? 0.5 : 0, 0], { resp: { src: 'dragonfire_skull', stakes: lifeStakes(p) } }))) return 0;
        const o = p.objects.find((x) => x.id === 'dragonfire_skull')!;
        p.objects = p.objects.filter((x) => x !== o);
        g.discard(o, p);
        g.log(`${p.name} 弃掉【龙火颅骨】，烈焰吞没了对手`, { kind: 'warn', seat: p.seat });
        return theirs - mine + 1;
      },
      *afterDraw(g, p, drawn) {
        if (!on(g)) return;
        for (const c of drawn) domainDrew(g, p, c);
      },
      drewCard(g, p, c) {
        if (on(g)) domainDrew(g, p, c);
        return false;
      },
      takeKill(g, p, c) {
        if (g.s.ext.capture !== c.uid) return false;
        delete g.s.ext.capture;
        c.charmed = true;
        p.followers.push(c);
        g.log(`${p.name} 俘获了【${cardName(c.id)}】`, { kind: 'gain', seat: p.seat, card: c.id });
        return true;
      },
      noTrophy(g, p, c) {
        // 火焰巫师的炎爆杀死的敌人不能作为战利品
        return g.s.ext.fireblast === p.seat && CARD[c.id]?.type === 'enemy';
      },
      attackDice(g, p, dice, psychic, vs) {
        // 被俘获的龙：掷 2 颗取高（对手禁止用随从时不行）
        if (p.followers.some((f) => isDragon(f.id) && f.charmed) && dice.length === 1 && !banned(vs && !('seat' in vs) ? vs.rule : undefined, 'follower')) {
          const d2 = g.d6();
          if (d2 > dice[0]) dice[0] = d2;
        }
        // 猎龙人致命一击
        if (!psychic && g.s.ext.deadly === p.seat) {
          delete g.s.ext.deadly;
          const a = g.d6();
          const b = g.d6();
          dice.splice(0, dice.length, a + b);
          g.log(`致命一击：${a}+${b}=${a + b}`, { kind: 'roll', dice: [a, b], seat: p.seat });
          return a === b;
        }
        return false;
      },
      fightMenu(g, p, psychic, vs, tags, ctx) {
        const opts: Option[] = [];
        const foe = vs && !('seat' in vs) ? (vs as Foe) : null;
        if (!psychic && isChar(p, 'dragon_hunter') && foe && !tags.includes('deadly')) opts.push({ v: 'dg:deadly', label: '致命一击（掷 2 颗骰相加，对子自动落败）', rate: 0.1 });
        if (!psychic && isChar(p, 'fire_wizard') && foe && !foe.inner && !tags.includes('blast')) opts.push({ v: 'dg:blast', label: `炎爆（掷骰 + 智力 ${craft(g.s, p)} 超过 ${foe.value} 就直接杀死它，否则这次不能掷攻击骰）`, rate: (craft(g.s, p) + 3.5 - foe.value) / 6 });
        // 龙形挂饰：弃 1 枚龙鳞，本回合内回避任何龙（弃过之后本回合再遇到龙直接回避）
        const ctxNoEvade = !!ctx?.noEvade;
        if (foe?.dragon && !foe.inner && !foe.rule?.noEvade && !ctxNoEvade && !hasFol(p, 'wyrm_slayer') && hasObj(p, 'dragon_charm') && magicUsable(g.s, {}, p) && regionOf(p.space) !== 'inner' && !tags.includes('charm')) {
          const paid = g.s.ext[`charmEvade${p.seat}`] === g.s.turn;
          if (paid || totalMine(p)) {
            const odds = (foe.value + 3.5 - (psychic ? craft(g.s, p, { psychic: true }) : strength(g.s, p, { battle: true })) - 3.5) / 6;
            opts.push({ v: 'dg:charm', label: paid ? '回避（龙形挂饰，本回合已弃过龙鳞）' : '龙形挂饰：弃 1 枚龙鳞，本回合内回避任何龙', rate: paid ? 0.3 + odds : odds - 0.3, uses: 'object' });
          }
        }
        // 炎爆也能对角色用：超过他的力量，他失去 1 条生命（这次战斗就此结束）
        if (!psychic && isChar(p, 'fire_wizard') && vs && 'seat' in vs && !tags.includes('blast')) {
          const sv = strength(g.s, vs);
          opts.push({ v: 'dg:blast', label: `炎爆（掷骰 + 智力 ${craft(g.s, p)} 超过 ${vs.name} 的力量 ${sv}，他失去 1 条生命；否则这次不能掷攻击骰）`, rate: (craft(g.s, p) + 3.5 - sv) / 6 - 0.1 });
        }
        return opts;
      },
      *fightAction(g, p, v, psychic, vs, tags) {
        if (v === 'dg:deadly') {
          tags.push('deadly');
          g.s.ext.deadly = p.seat;
          return {};
        }
        if (v === 'dg:charm') {
          tags.push('charm');
          if (g.s.ext[`charmEvade${p.seat}`] !== g.s.turn) {
            yield* spendMyScale(g, p, '龙形挂饰');
            g.s.ext[`charmEvade${p.seat}`] = g.s.turn;
          }
          g.log(`${p.name} 借【龙形挂饰】避开了龙`, { seat: p.seat });
          return { evade: true };
        }
        if (v === 'dg:blast') {
          tags.push('blast');
          const pvp = !!vs && 'seat' in vs;
          const target = pvp ? strength(g.s, vs as Player) : (vs as Foe).value;
          const [d] = yield* g.roll(p, 1, '炎爆', { rate: (x) => (x[0] + craft(g.s, p) > target ? 1 : -1) });
          if (d + craft(g.s, p) > target) {
            if (pvp) {
              const q = vs as Player;
              g.log(`炎爆击中了 ${q.name}`, { kind: 'warn', seat: p.seat });
              yield* g.loseLife(q, 1, '炎爆');
              return { result: 'tie' };
            }
            g.s.ext.fireblast = p.seat;
            g.log('炎爆烧死了对手', { kind: 'warn', seat: p.seat });
            return { result: 'win' };
          }
          // 炎爆无效：战斗照常结算，但这次不能掷攻击骰（攻击骰记 0，beforeRoll 钩子里处理）
          g.log('炎爆没起作用，这次战斗不能掷攻击骰', { seat: p.seat });
          g.s.ext.blastFail = p.seat;
          return {};
        }
        return null;
      },
      *beforeRoll(g, p, n, why) {
        // 炎爆无效：这次的攻击骰不能掷，记 0
        if (g.s.ext.blastFail !== p.seat || why !== '攻击骰' || n !== 1) return;
        delete g.s.ext.blastFail;
        return 0;
      },
      *beforeFight(g, p, c) {
        if (!on(g)) return;
        delete g.s.ext.fireblast;
        delete g.s.ext.blastFail;
        delete g.s.ext.blackDragon;
        delete g.s.ext.dtoad;
        // 宝藏窃贼：遭遇敌人得 2 金币（每回合一次）
        if (hasFol(p, 'hoard_thief') && g.s.ext[`hoard${p.seat}`] !== g.s.turn) {
          g.s.ext[`hoard${p.seat}`] = g.s.turn;
          g.gainGold(p, 2);
        }
        // 龙之女祭司：邪教徒收为随从；龙可以献祭代替攻击
        if (isChar(p, 'dragon_priestess') && CARD[c.id]?.sub === 'cultist' && (yield* g.yesNo(p.seat, `要不要把【${cardName(c.id)}】收为随从？`, '收为随从', '攻击', [0.5, 0], { resp: { src: 'char:dragon_priestess' } }))) {
          removeAt(g, p.space, c);
          c.charmed = true;
          p.followers.push(c);
          return 'skip';
        }
        if (isChar(p, 'dragon_priestess') && isDragon(c.id) && (p.followers.length || p.objects.length || p.spells.length)
          && (yield* g.yesNo(p.seat, `不攻击，改向【${cardName(c.id)}】献祭？（弃 1 张牌，然后在神殿祈祷）`, '献祭', '攻击', [enemyValue(c) > craft(g.s, p) + 2 ? 0.5 : -0.2, 0], { resp: { src: 'char:dragon_priestess' } }))) {
          const list = [...p.followers, ...p.objects, ...p.spells];
          const v = yield* g.ask(p.seat, 'drop', '献出哪一张？', list.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: -itemValue(g, p, x) })));
          const x = list.find((y) => String(y.uid) === v)!;
          yield* g.discardOwn(p, x, '向龙献祭');
          const was = p.enslaved;
          yield* pray(g, p, 'temple');
          if (p.enslaved && !was) {
            p.enslaved = false;
            p.miss++;
          }
          return 'skip';
        }
        // 飞龙法杖 / 支配王冠：奴役 1 条龙
        for (const id of ['wyvern_staff', 'crown_of_domination']) {
          const o = p.objects.find((x) => x.id === id && !x.on?.length);
          // 法杖代替“战斗”（有力量的龙），王冠代替“灵能战斗”（有智力的龙）
          const fits = id === 'wyvern_staff' ? CARD[c.id]?.str !== undefined : CARD[c.id]?.craft !== undefined;
          if (o && fits && isDragon(c.id) && magicUsable(g.s, {}, p) && (yield* g.yesNo(p.seat, `要不要用【${cardName(id)}】奴役【${cardName(c.id)}】？`, '奴役', '战斗', [0.5, 0], { resp: { src: id } }))) {
            removeAt(g, p.space, c);
            o.on = [c];
            return 'skip';
          }
        }
        // 恐惧魔杖：掷 2 颗骰 ≥ 敌人数值就把它赶到本区域别处
        const wand = p.objects.find((x) => x.id === 'wand_of_terror');
        const mine = CARD[c.id]?.str === undefined && CARD[c.id]?.craft !== undefined ? craft(g.s, p) : strength(g.s, p);
        if (wand && magicUsable(g.s, {}, p) && outerish(p.space) && enemyValue(c) > mine && (yield* g.yesNo(p.seat, `要不要用【恐惧魔杖】吓走【${cardName(c.id)}】？`, '吓走', '战斗', [0.4, 0], { resp: { src: 'wand_of_terror' } }))) {
          const dice = yield* g.roll(p, 2, '恐惧魔杖', { rate: (x) => (x[0] + x[1] >= enemyValue(c) ? 1 : -1) });
          if (dice[0] + dice[1] >= enemyValue(c)) {
            const ring = regionSpaces(p.space).filter((x) => x !== p.space);
            if (ring.length) {
              const to = yield* pickSpace(g, p, ring, `把【${cardName(c.id)}】赶到哪一格？`);
              removeAt(g, p.space, c);
              g.s.spaces[to].cards.push(c);
              return 'skip';
            }
          }
        }
      },
      *moveRoll(g, p, steps, first) {
        if (!on(g)) return steps;
        // 牛头人冲撞：记下本回合自己掷出的移动骰（没掷移动骰的回合不能冲撞）
        g.s.ext.minoRoll = { seat: p.seat, turn: g.s.turn, n: steps };
        // 被俘获的龙：移动骰可以加至多 3
        if (first && p.followers.some((f) => isDragon(f.id) && f.charmed)) {
          const add = Number(yield* g.ask(p.seat, 'choice', `驭龙飞行：移动骰 ${steps}，加多少？`, [0, 1, 2, 3].map((k) => ({ v: String(k), label: k ? `+${k}（${steps + k}）` : `保持 ${steps}`, rate: k === 0 ? 0.1 : 0 })), { resp: { def: '0', src: p.followers.find((f) => isDragon(f.id) && f.charmed)!.id, stakes: 'blind' } }));
          return steps + add;
        }
        return steps;
      },
      turnMenu(g, p) {
        const opts: Option[] = [];
        if (!on(g) || !outerish(p.space)) return opts;
        const region = regionOf(p.space);
        if (isChar(p, 'dragon_hunter') && dragonsOnBoard(g, region).some((x) => x.sp !== p.space)) opts.push({ v: 'dg:hunt', label: '猎龙：移动到本区域最近的龙那里', rate: 0.2 });
        if (g.s.ext[`flyer${p.seat}`] !== undefined && g.s.ext[`flyer${p.seat}`] !== g.s.turn) opts.push({ v: 'dg:flyer', label: '龙翼飞行：传送到有龙鳞或龙牌的格子', rate: 0.2 });
        if (hasFol(p, 'dragon_rider_follower') && totalMine(p) && regionSpaces(p.space).length) opts.push({ v: 'dg:ride', label: '驭龙骑手：弃 1 枚龙鳞，传送到本区域任意一格', rate: -0.1 });
        if (hasFol(p, 'woodland_elf')) opts.push({ v: 'dg:elf', label: '林地精灵：传送到任意区域的树林', rate: -0.2 });
        if (hasFol(p, 'luck_dragon') && p.fate < fateValue(p) - 1) opts.push({ v: 'dg:luck', label: '弃掉【幸运龙】，补满命运', rate: -0.2 });
        if (hasObj(p, 'hand_of_midas') && p.objects.length > 1) opts.push({ v: 'dg:midas', label: '迈达斯之手：把物品 / 随从变成金币', rate: -0.6 });
        if (hasObj(p, 'dragonskull_wand') && totalMine(p) && p.spells.length < spellLimit(g.s, p)) opts.push({ v: 'dg:skull', label: '龙颅魔杖：弃 1 枚龙鳞补满法术', rate: 0.1 });
        for (const o of p.objects) if ((o.id === 'wyvern_staff' || o.id === 'crown_of_domination') && o.on?.length) opts.push({ v: 'dg:slave:' + o.uid, label: `弃掉【${cardName(o.id)}】和被奴役的龙：本回合${o.id === 'wyvern_staff' ? '力量' : '智力'} +${enemyValue(o.on[0])}`, rate: -0.3 });
        return opts;
      },
      *turnAction(g, p, v) {
        if (!v.startsWith('dg:')) return false;
        const region = regionOf(p.space);
        if (v === 'dg:hunt') {
          const ring = regionSpaces(p.space);
          const i = ring.indexOf(p.space);
          const ds = new Set(dragonsOnBoard(g, region).map((x) => x.sp));
          for (let d = 1; d < ring.length; d++) {
            const cand = [...new Set([ring[(i + d) % ring.length], ring[(i - d + ring.length) % ring.length]])].filter((x) => ds.has(x));
            if (cand.length) {
              g.moveTo(p, cand.length === 1 ? cand[0] : yield* pickSpace(g, p, cand, '去哪条龙那里？'), '追踪龙迹来');
              return 'land';
            }
          }
          return true;
        }
        if (v === 'dg:flyer') {
          delete g.s.ext[`flyer${p.seat}`];
          const spots = Object.entries(g.s.spaces).filter(([sp, st]) => sp !== p.space && outerish(sp) && (boardScales(g)[sp] || st.cards.some((c) => DRAGON_CARD_LORD[c.id]))).map(([sp]) => sp);
          if (!spots.length) return true;
          g.moveTo(p, yield* pickSpace(g, p, spots, '飞到哪里？'), '乘龙翼飞');
          return 'land';
        }
        if (v === 'dg:ride') {
          yield* spendMyScale(g, p, '驭龙骑手');
          g.moveTo(p, yield* pickSpace(g, p, regionSpaces(p.space).filter((x) => x !== p.space), '传送到哪一格？'), '驭龙飞');
          return 'land';
        }
        if (v === 'dg:elf') {
          const woods = SPACES.filter((x) => x.kind === 'woods' && g.s.spaces[x.id] && x.id !== p.space).map((x) => x.id);
          if (!woods.length) return true;
          g.moveTo(p, yield* pickSpace(g, p, woods, '去哪片树林？'), '随林地精灵穿行');
          return 'land';
        }
        if (v === 'dg:luck') {
          const f = p.followers.find((x) => x.id === 'luck_dragon')!;
          yield* g.loseFollower(p, f, '幸运龙');
          g.replenishFate(p);
          return true;
        }
        if (v === 'dg:midas') {
          for (;;) {
            const list = [...p.objects.filter((o) => o.id !== 'hand_of_midas'), ...p.followers];
            if (!list.length) break;
            const pick = yield* g.ask(p.seat, 'drop', '迈达斯之手：把哪一张变成 1 金币？', [{ v: 'done', label: '够了', rate: 0 }, ...list.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: 0.2 - itemValue(g, p, o) }))]);
            const o = list.find((x) => String(x.uid) === pick);
            if (!o) break;
            yield* g.discardOwn(p, o, '迈达斯之手');
            g.gainGold(p, 1);
          }
          yield* g.fixObjects(p);
          yield* g.fixSpells(p);
          return true;
        }
        if (v === 'dg:skull') {
          yield* spendMyScale(g, p, '龙颅魔杖');
          yield* g.fillSpells(p);
          return true;
        }
        if (v.startsWith('dg:slave:')) {
          const o = p.objects.find((x) => String(x.uid) === v.slice(9));
          if (!o?.on?.length) return true;
          const d = o.on[0];
          o.on = undefined;
          if (o.id === 'wyvern_staff') p.potion += enemyValue(d);
          else p.boostCraft = (p.boostCraft ?? 0) + enemyValue(d);
          p.objects = p.objects.filter((x) => x !== o);
          g.discard(o);
          g.discard(d);
          return true;
        }
        return true;
      },
      *spaceVisit(g, p, kind) {
        if (!on(g)) return;
        // 魔法酒杯：拜访酒馆时恢复生命
        if (kind === 'tavern' && hasObj(p, 'magic_tankard') && magicUsable(g.s, {}, p)) g.heal(p);
        // 龙蛋：在术士洞穴换护符
        const eggs = p.objects.find((o) => o.id === 'dragon_eggs');
        if (eggs && kind === 'warlock' && (yield* g.yesNo(p.seat, '要不要在术士洞穴交出【龙蛋】，换 1 张护符？', '交换', '不换', [0.8, 0], { resp: { src: 'dragon_eggs' } }))) {
          p.objects = p.objects.filter((o) => o !== eggs);
          g.discard(eggs);
          const t = g.takeTalisman();
          if (t) {
            g.s.spaces[p.space].cards.push(t);
            removeAt(g, p.space, t);
            yield* g.give(p, t);
          }
        }
        const tears = p.objects.find((o) => o.id === 'dragon_tears');
        if (tears && kind === 'alchemist' && (yield* g.yesNo(p.seat, '要不要把【龙泪】卖给炼金术士，换 5 金币？', '卖', '不卖', [0.6, 0], { resp: { src: 'dragon_tears' } }))) {
          p.objects = p.objects.filter((o) => o !== tears);
          g.discard(tears);
          g.gainGold(p, 5);
        }
        // 戏法师：抽牌格还没有牌时，把同区域一张正面朝上的冒险牌变过来（每轮一次）
        const sp = SPACE[p.space];
        if (isChar(p, 'conjurer') && sp?.draw && !g.s.spaces[p.space].cards.length && g.s.ext[`conj${p.seat}`] !== g.s.round) {
          const list: { sp: string; c: CardInst }[] = [];
          for (const x of regionSpaces(p.space)) if (x !== p.space) for (const c of g.s.spaces[x]?.cards ?? []) if (!c.jailed && CARD[c.id]?.deck === 'adventure') list.push({ sp: x, c });
          if (list.length) {
            const v = yield* g.ask(p.seat, 'choice', '戏法：把同一区域的哪张冒险牌变到这里？', [{ v: 'none', label: '不用', rate: 0 }, ...list.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.sp)}的【${cardName(x.c.id)}】`, rate: ['object', 'magic', 'follower'].includes(CARD[x.c.id].type) ? 0.5 : -0.2 }))], { resp: { def: 'none', src: 'char:conjurer' } });
            const pick = list.find((x) => String(x.c.uid) === v);
            if (pick) {
              g.s.ext[`conj${p.seat}`] = g.s.round;
              removeAt(g, pick.sp, pick.c);
              g.s.spaces[p.space].cards.push(pick.c);
            }
          }
        }
      },
      *prayRoll(g, p, sum, where) {
        let s = sum;
        const val = (x: number) => prayValue(where, x);
        // 翠绿祭坛（格里利普斯是龙王）：可以把点数加 0–3
        if (g.s.ext.verdant === p.seat && king(g) === 'grilipus') {
          const add = Number(yield* g.ask(p.seat, 'choice', `祈祷掷出 ${s}：翠绿祭坛可以加 0–3，加多少？`, [0, 1, 2, 3].map((k) => ({ v: String(k), label: k ? `+${k}（${Math.min(12, s + k)}）` : `保持 ${s}`, rate: val(Math.min(12, s + k)) })), { resp: { def: '0', src: 'verdant_altar' } }));
          s = Math.min(12, s + add);
        }
        // 龙之女祭司：随从举行仪式，每名 +1
        if (isChar(p, 'dragon_priestess') && p.followers.length) {
          const add = Number(yield* g.ask(p.seat, 'choice', `祈祷掷出 ${s}：让几名随从参加仪式（每名 +1）？`, Array.from({ length: p.followers.length + 1 }, (_, k) => ({ v: String(k), label: k ? `+${k}（${Math.min(12, s + k)}）` : `保持 ${s}`, rate: val(Math.min(12, s + k)) - k * 0.001 })), { resp: { def: '0', src: 'char:dragon_priestess' } }));
          s = Math.min(12, s + add);
        }
        return s;
      },
      *innerMove(g, p) {
        if (overlay(g) !== 'tower' || !inTower(g, p)) return null;
        return yield* towerTurn(g, p);
      },
      *afterVictory() {},
      armourOk(g, p, c) {
        // 黑龙：战斗中只能用魔法盔甲
        return g.s.ext.blackDragon !== p.seat || CARD[c.id]?.type === 'magic';
      },
      *afterGainSpell(g, p, n) {
        // 翠绿女巫：每次抽法术可以多抽 1 张，然后弃掉 1 个不想要的法术
        if (!hasFol(p, 'verdant_witch') || p.toad > 0 || !alive(p) || !n) return;
        if (!(yield* g.yesNo(p.seat, '翠绿女巫：要不要多抽 1 个法术，再弃掉 1 个不想要的？', '多抽', '不用', [0.3, 0], { resp: { src: 'verdant_witch' } }))) return;
        const c = g.drawSpellCard();
        if (!c) return;
        p.spells.push(c);
        g.log(`你多抽到法术【${cardName(c.id)}】`, { to: p.seat, card: c.id });
        const v = yield* g.ask(p.seat, 'drop', '翠绿女巫：弃掉哪个法术？', p.spells.map((x) => ({ v: String(x.uid), label: cardName(x.id) })));
        const x = p.spells.find((y) => String(y.uid) === v)!;
        p.spells = p.spells.filter((y) => y !== x);
        g.discard(x);
        g.log(`${p.name} 弃掉了 1 个法术（翠绿女巫）`, { seat: p.seat });
      },
      proxyBonus(g, p, f, psychic) {
        // 勇武战旗：代替你战斗的随从力量 +3
        return !psychic && hasObj(p, 'banner_of_valour') && magicUsable(g.s, {}, p) ? 3 : 0;
      },
    },
  ],
});

// ---------- 小函数 ----------

/** 祈祷结果的好坏（AI 估值，与 encounter.ts 的 pray 一致）：神殿按 2 颗骰的表，礼拜堂 / 墓地 5 及以上有收获 */
function prayValue(where: string | undefined, sum: number): number {
  if (where && where !== 'temple') return sum >= 5 ? 0.8 : 0;
  return ({ 2: -1, 3: -0.7, 4: -0.4, 5: -0.8, 6: 0.5, 7: 0.5, 8: 0.5, 9: 0.5, 10: 0.7, 11: 0.6, 12: 0.8 } as Record<number, number>)[Math.min(12, sum)] ?? 0.8;
}
/** 被龙夺走后放在龙牌上的东西：杀死龙后可以拿回 */
/** 弃掉自己的 1 枚龙鳞（有几种龙主的龙鳞时由角色选；AI 先弃非龙王的、手里多的那种） */
function* spendMyScale(g: Game, p: Player, why: string): Gen {
  const ls = LORDS.filter((l) => myScales(p, l) > 0);
  if (!ls.length) return;
  const l = ls.length === 1 ? ls[0] : ((yield* g.ask(p.seat, 'choice', `${why}：弃掉哪位龙主的龙鳞？`, ls.map((x) => ({ v: x, label: `${LORD[x].name}（你有 ${myScales(p, x)} 枚）`, rate: (x === king(g) ? -0.3 : 0) + myScales(p, x) * 0.05 })))) as LordId);
  takeScale(g, p, l);
}
function* hoardBack(g: Game, p: Player, c: CardInst): Gen {
  for (const x of [...(c.on ?? [])]) {
    const take = yield* g.yesNo(p.seat, `要不要拿走龙身上的【${cardName(x.id)}】？`, '拿走', '不要', [itemValue(g, p, x), 0]);
    c.on = c.on?.filter((y) => y !== x);
    if (take) {
      g.s.spaces[p.space].cards.push(x);
      removeAt(g, p.space, x);
      yield* g.give(p, x);
    } else g.discard(x);
  }
}
/** 小型龙：攻击了却没杀死，就飞到另一条龙那里 */
function* flee(g: Game, p: Player, c: CardInst): Gen {
  if (!g.s.spaces[p.space].cards.includes(c)) return;
  const others = dragonsOnBoard(g).filter((x) => x.c !== c);
  if (!others.length) {
    removeAt(g, p.space, c);
    g.discard(c);
    g.log(`【${cardName(c.id)}】逃走了`);
    return;
  }
  const v = others.length === 1 ? String(others[0].c.uid) : yield* g.ask(p.seat, 'target', `【${cardName(c.id)}】飞到哪条龙那里？`, others.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.sp)}的【${cardName(x.c.id)}】` })));
  const to = others.find((x) => String(x.c.uid) === v)!;
  removeAt(g, p.space, c);
  g.s.spaces[to.sp].cards.push(c);
  g.log(`【${cardName(c.id)}】飞到了${spaceName(to.sp)}`);
}
/** 遭遇编号 1 的地点经事件流程已被弃掉：从弃牌堆拿回来放回格上 */
function unDiscard(g: Game, p: Player, c: CardInst) {
  const d = CARD[c.id].deck;
  const dis = g.s.decks[`${d}_discard`] ?? [];
  const i = dis.lastIndexOf(c.id);
  if (i >= 0) dis.splice(i, 1);
  if (!g.s.spaces[p.space].cards.includes(c)) g.s.spaces[p.space].cards.push(c);
}
/** 议会 / 秘会 / 集会：弃 1 张牌换任意龙主的 1 枚龙鳞，不弃就抽龙标记 */
function* conclave(g: Game, p: Player, what: 'follower' | 'object' | 'spell'): Gen {
  const list = what === 'follower' ? p.followers : what === 'object' ? p.objects : p.spells;
  const ls = LORDS.filter((l) => lordScales(g)[l] > 0);
  if (list.length && ls.length) {
    const v = yield* g.ask(p.seat, 'drop', '弃掉 1 张牌换 1 枚龙鳞？（不弃就要抽龙标记）', [{ v: 'none', label: '不弃', rate: 0 }, ...list.map((c) => ({ v: String(c.uid), label: `弃掉【${cardName(c.id)}】`, rate: 0.3 - itemValue(g, p, c) }))]);
    const c = list.find((x) => String(x.uid) === v);
    if (c) {
      yield* g.discardOwn(p, c, '换龙鳞');
      const l = ls.length === 1 ? ls[0] : ((yield* g.ask(p.seat, 'choice', '从哪位龙主身上收取龙鳞？', ls.map((x) => ({ v: x, label: `${LORD[x].name}（${lordScales(g)[x]}）`, rate: x === king(g) ? 0.2 : 0 })))) as LordId);
      lordScales(g)[l]--;
      addScale(p, l);
      yield* g.fixObjects(p);
      yield* g.fixSpells(p);
      return;
    }
  }
  yield* drawToken(g, p);
}
/** 巨门 / 龙之尖塔的掷骰表 */
function* portalTable(g: Game, p: Player, r: number, low: () => Gen, mid: () => Gen): Gen {
  if (r <= 7) return yield* low();
  if (r <= 14) return yield* mid();
  if (r <= 21) {
    g.moveTo(p, PLAIN, '被传送');
    p.inner = { done: true };
    throw new Moved(true);
  }
  g.moveTo(p, 'crown', '被传送');
  p.inner = { done: true };
  throw new Moved(true);
}
/** 屠龙者结局：选一位龙主攻击 */
function* slayerTurn(g: Game, p: Player): Gen {
  const left = g.s.ext.slayerScales as Record<LordId, number>;
  for (let guard = 0; guard < 20 && alive(p); guard++) {
    const ls = LORDS.filter((l) => left[l] > 0);
    if (!ls.length) break;
    const l = (yield* g.ask(p.seat, 'choice', '屠龙者：攻击哪位龙主？', [...ls.map((x) => ({ v: x, label: `${LORD[x].name}（力量 ${LORD[x].str} / 智力 ${LORD[x].craft}，还剩 ${left[x]} 枚龙鳞）`, rate: Math.max(strength(g.s, p) - LORD[x].str, craft(g.s, p) - LORD[x].craft) / 10 })), ...(guard ? [{ v: 'portal', label: '回到威能之门', rate: p.lives <= 2 ? 0.6 : -0.2 }] : [])])) as LordId | 'portal';
    if (l === 'portal') {
      g.moveTo(p, PORTAL, '离开王冠，回');
      p.inner = null;
      throw new EndTurn('屠龙者');
    }
    const r = yield* fightLord(g, p, l);
    if (r !== 'win') {
      if (r === 'lose' && alive(p)) yield* dragonRage(g, p, l);
      throw new EndTurn('屠龙者');
    }
    left[l]--;
    addScale(p, l);
    if (LORDS.every((x) => left[x] <= 0)) {
      const best = Math.max(...g.living().map(totalMine));
      // 并列最多时卡面是共享胜利：并列者都记为胜者（G21）
      const tied = g.living().filter((q) => totalMine(q) === best);
      const w = tied[0];
      throw new GameOver(w.seat, tied.length > 1 ? `三位龙主都被打败，${tied.map((q) => q.name).join('、')} 并列收集的龙鳞最多，共享胜利` : `三位龙主都被打败，${w.name} 收集的龙鳞最多`, tied.map((q) => q.seat));
    }
  }
}
/** 龙之塔：从龙王牌堆抽格子上写的张数并遭遇，再前进 1 格 + 杀敌数；在阶梯被击败则后退 1 格 */
function* towerTurn(g: Game, p: Player): Gen<boolean> {
  // 王冠挑战的塔顶：回合开始照常与龙王对决（覆盖板模式下塔顶就是谕令王冠，走结局的 crownTurn）
  if (p.space === TOWER_TOP) {
    yield* confrontKing(g, p);
    return false;
  }
  const idx = p.space === towerBase(g) ? 0 : Number(p.space.slice(2));
  const ts = DRAGON_TOWER_SPACES[idx];
  // 在危难平原可以离开内域
  if (idx === 0 && !(yield* g.yesNo(p.seat, challenge(g) ? '龙之塔：向上攀登，还是回到主版图的危难平原？' : '龙之塔：向上攀登，还是回到威能之门？', '攀登', '离开', [kingReady(g, p) ? 0.6 : -0.5, kingReady(g, p) ? 0 : 0.6]))) {
    if (challenge(g)) {
      g.moveTo(p, PLAIN, '离开龙之塔，回主版图，来');
      p.inner = { done: true };
      return false;
    }
    g.moveTo(p, PORTAL, '离开龙之塔，回');
    p.inner = null;
    return true;
  }
  const st = g.s.spaces[p.space];
  const drawn: CardInst[] = [];
  for (let i = 0; i < ts.draw; i++) {
    const c = drawDragon(g, king(g));
    if (c) {
      st.cards.push(c);
      drawn.push(c);
      g.log(`${p.name} 抽到龙牌【${cardName(c.id)}】`, { kind: 'card', seat: p.seat, card: c.id, space: p.space });
    }
  }
  // 龙之学识：可以弃掉 1 张不想遭遇的，再从同一牌堆抽 1 张（必须遭遇）
  if (drawn.length && hasObj(p, 'dragon_lore') && magicUsable(g.s, {}, p)) {
    const v = yield* g.ask(p.seat, 'drop', '龙之学识：弃掉 1 张不想遭遇的龙牌，再抽 1 张？', [{ v: 'keep', label: '都保留', rate: 0 }, ...drawn.map((c) => ({ v: String(c.uid), label: `弃掉【${cardName(c.id)}】`, rate: CARD[c.id].type === 'enemy' ? enemyValue(c) / 12 - 0.2 : -0.4 }))], { resp: { def: 'keep', src: 'dragon_lore' } });
    const c = drawn.find((x) => String(x.uid) === v);
    if (c) {
      discardHere(g, p, c);
      const r = drawDragon(g, king(g));
      if (r) st.cards.push(r);
    }
  }
  let kills = 0;
  let lost = false;
  const before = p.trophies.length + p.followers.length;
  try {
    const ctx: EncCtx = { blocked: false, noEvade: true };
    yield* resolveCards(g, p, ctx);
  } catch (e) {
    // 巨门把角色传送到了危难平原 / 谕令王冠：塔里这一步到此为止，按 Moved 决定要不要遭遇新格
    // （王冠挑战时指的是主版图内域的格子，规则书原文）
    if (e instanceof Moved) return e.encounter;
    if (!(e instanceof EndTurn) || !alive(p)) throw e;
    lost = true;
  }
  kills = Math.max(0, p.trophies.length + p.followers.length - before);
  if (lost && ts.stairway) {
    const back = idx <= 1 ? towerBase(g) : `dt${idx - 1}`;
    g.moveTo(p, back, '从阶梯上跌落，退');
    return false;
  }
  const to = idx + 1 + kills;
  const dest = to >= DRAGON_TOWER_SPACES.length - 1 ? towerTop(g) : `dt${to}`;
  g.moveTo(p, dest, '向上攀登，来');
  if (dest === towerTop(g)) {
    p.inner = { done: true };
    return true;
  }
  return false;
}

void missTurn;
void REG;
