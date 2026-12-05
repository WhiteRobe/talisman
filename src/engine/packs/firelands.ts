// 扩展包：火焰之地（The Firelands）。焚毁与防火、火域标记、地形牌、伊夫利特、4 名角色、3 张结局和卡牌效果。
// 地形牌覆盖格子的结算在 stats.ts 的 spaceAt；哨兵 / 威能之门被覆盖时自由通过在 turn.ts。
// 为本包加的核心钩子（registry.ts）：adjustRoll（神灯、弯刀）、afterKill（战后移动）、saveLife（征召随从、忠诚维齐尔；与血月 / 圣池共用）、
// pickupMenu / pickupAction（征召）、mayCast / beforeCast（伊夫利特女术士）、spellTargeted（镇尼血裔）、counterSpell / afterCounter（焚咒术）、
// spaceOverride（与先驱者共用）/ beforePlace（游牧民），以及结局的 fateOverflow（英雄崛起）。
import {
  CARD, FIREPROOF, FIRELANDS_CONSCRIPT, FIRELANDS_IFRIT_ENEMIES, FIRELANDS_INVASION_TABLE, FIRELANDS_NO_TERRAIN_KINDS, FIRELANDS_TERRAIN_KIND, FIRELANDS_TERRAMORPH_TABLE,
  FIRELANDS_TOKENS, FIRELANDS_TRINKET_HOME, MIDDLE, OUTER, SPACE, SPACES,
} from '../../data';
import { EndTurn, GameOver, Moved, type Game, type Gen, canCastNow, castSpell, cardName, cardWorth, lifeStakes, pickWorth, spaceName, takeReflected } from '../game';
import {
  alive, canOwn, craft, craftValue, fateValue, hasAmulet, hasFol, hasObj, isChar, kindOf, lifeValue, magicUsable, protectedObj, regionOf, spaceAt, spellImmune, spellLimit, strength, topOmen,
} from '../stats';
import { ALIGN_ZH, type CardInst, type Option, type Player } from '../types';
import { REG, register } from '../registry';
import { banned, enemyValue, foeRule, type Foe } from '../combat';
import { drawCards, encounterPhase, fightGroup, itemValue, resolveCards, spaceEffect } from '../encounter';
import { missTurn, resolveEvent } from '../effects';
import { barriers, destinations, mustStop, pickSpace, regionSpaces, type Dest } from '../turn';
import { castFromMenu, nullifyEffect, randomEffect, spellMenu } from '../spells';
import { anyTimeWindow } from '../anytime';

const on = (g: Game) => g.s.options.packs.includes('firelands');
const spacesOfKind = (g: Game, kind: string) => SPACES.filter((s) => s.kind === kind && g.s.spaces[s.id]).map((s) => s.id);
const fire = (g: Game) => (g.s.ext.fire ??= {}) as Record<string, number>;
const terrainMap = (g: Game) => (g.s.ext.terrain ??= {}) as Record<string, string>;
const burnt = (g: Game) => (g.s.ext.burnt ??= []) as string[];
const spreading = (g: Game) => g.s.ending === 'end_spreading_flames' && g.s.endingRevealed;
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

// ---------- 焚毁 ----------

const isFireproof = (id: string) => !!CARD[id]?.text.startsWith(FIREPROOF);
/** 持有者的牌此刻是否全都防火（西摩格之羽、灭火术；寒冬之油只管物品） */
const ownerProof = (g: Game, p: Player | null, kind: 'object' | 'other') =>
  !!p && (hasObj(p, 'simurgh_feather') || g.s.ext[`extinguish${p.seat}`] !== undefined || (kind === 'object' && g.s.ext[`winterOil${p.seat}`] === g.s.turn));

/** 焚毁一张牌：移出游戏（凤凰重生可以洗回）；防火牌不受影响。返回是否焚毁 */
function burn(g: Game, c: CardInst, owner: Player | null = null): boolean {
  const kind = ['object', 'magic'].includes(CARD[c.id]?.type) ? 'object' : 'other';
  if (isFireproof(c.id) || ownerProof(g, owner, kind)) return false;
  const gone = (x: CardInst) => {
    burnt(g).push(x.id);
    for (const o of x.on ?? []) gone(o);
    // 通缉名单上的通缉令不是冒险牌，放回通缉令牌堆底（同 discard）
    if (x.id === 'wanted_list' && x.held) for (const id of x.held) (g.s.decks.wanted ??= []).unshift(id);
  };
  gone(c);
  if (CARD[c.id]?.type === 'enemy') bumpShapeshifter(g);
  g.log(`【${cardName(c.id)}】被焚毁了`, { kind: 'loss', card: c.id });
  return true;
}
/** 焚毁冒险牌堆顶 n 张（防火的放回牌堆顶） */
function burnTop(g: Game, n: number) {
  const deck = g.s.adventure;
  const top = deck.splice(Math.max(0, deck.length - n), n);
  const keep: string[] = [];
  for (const id of top) {
    if (isFireproof(id)) keep.push(id);
    else {
      burnt(g).push(id);
      if (CARD[id]?.type === 'enemy') bumpShapeshifter(g);
    }
  }
  deck.push(...keep);
  if (top.length > keep.length) g.log(`冒险牌堆顶的 ${top.length - keep.length} 张牌被焚毁了`, { kind: 'warn' });
}
/** 让角色焚毁自己的 1 张牌（物品 / 随从 / 法术），由他选择。fetch：可以弃生魂替身免掉（同一效果已经问过时传 false） */
function* burnOwn(g: Game, p: Player, what: ('object' | 'follower' | 'spell')[], prompt: string, fetch = true): Gen<boolean> {
  const burnable = () => [
    ...(what.includes('object') ? p.objects : []),
    ...(what.includes('follower') ? p.followers.filter((f) => f.id !== 'cursed_by_a_hag') : []),
    ...(what.includes('spell') ? p.spells : []),
  ].filter((c) => !isFireproof(c.id) && !ownerProof(g, p, ['object', 'magic'].includes(CARD[c.id]?.type) ? 'object' : 'other'));
  // 灭火术、寒冬之油（随时）：牌要被焚毁之前可以先用
  if (burnable().length) yield* fireWard(g, p, what.length === 1 && what[0] === 'object' ? 'object' : 'other');
  const list = [
    ...(what.includes('object') ? p.objects : []),
    ...(what.includes('follower') ? p.followers.filter((f) => f.id !== 'cursed_by_a_hag') : []),
    ...(what.includes('spell') ? p.spells : []),
  ].filter((c) => !isFireproof(c.id) && !ownerProof(g, p, ['object', 'magic'].includes(CARD[c.id]?.type) ? 'object' : 'other'));
  if (!list.length) return false;
  if (fetch && (yield* g.fetchSave(p, `焚毁 1 ${what.map((k) => (k === 'object' ? '件物品' : k === 'follower' ? '名随从' : '个法术')).join('或 1 ')}`, pickWorth(list)))) return false;
  const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(p.seat, 'drop', prompt, list.map((c) => ({ v: String(c.uid), label: cardName(c.id), rate: -itemValue(g, p, c) })));
  const c = list.find((x) => String(x.uid) === v)!;
  p.objects = p.objects.filter((x) => x !== c);
  p.followers = p.followers.filter((x) => x !== c);
  p.spells = p.spells.filter((x) => x !== c);
  burn(g, c, p);
  yield* g.fixObjects(p);
  yield* g.fixSpells(p);
  return true;
}
/** 灭火术、寒冬之油（随时）：q 的牌要被焚毁 / q 要因火域标记失去生命之前，给他一次机会先用 */
function* fireWard(g: Game, q: Player | null, what: 'object' | 'other' | 'life'): Gen {
  if (q && alive(q) && on(g)) yield* anyTimeWindow(g, [q], { at: 'fire', what });
}
function bumpShapeshifter(g: Game) {
  for (const st of Object.values(g.s.spaces)) for (const c of st.cards) if (c.id === 'ifrit_shapeshifter') c.n = (c.n ?? 0) + 1;
}

// ---------- 火域标记 ----------

const fireTotal = (g: Game) => Object.values(fire(g)).reduce((a, b) => a + b, 0);
/** 放 1 个火域标记；不能放就忽略 */
function placeFire(g: Game, sp: string): boolean {
  if (!g.s.spaces[sp] || ['inner', 'crown'].includes(SPACE[sp].region)) return false;
  const f = fire(g);
  if (!spreading(g) && ((f[sp] ?? 0) >= 1 || fireTotal(g) >= FIRELANDS_TOKENS)) return false;
  f[sp] = (f[sp] ?? 0) + 1;
  g.log(`🔥 ${spaceName(sp)}燃起了火域之火`, { kind: 'warn', space: sp });
  return true;
}
function removeFire(g: Game, sp: string, all = false) {
  const f = fire(g);
  if (!f[sp]) return;
  f[sp] = all ? 0 : f[sp] - 1;
  if (!f[sp]) delete f[sp];
}
/** 离某格最近、没有火域标记的格子（同区域环上） */
function nearestNoFire(g: Game, from: string): string[] {
  const ring = regionSpaces(from);
  if (!ring.length) return [];
  const i = ring.indexOf(from);
  for (let d = 0; d <= ring.length; d++) {
    const cand = [...new Set([ring[(i + d) % ring.length], ring[(i - d + ring.length) % ring.length]])].filter((x) => !fire(g)[x]);
    if (cand.length) return cand;
  }
  return [];
}

// ---------- 地形牌 ----------

/** 这一格能不能放地形牌（内域、城市的监狱 / 城镇广场不行） */
const terrainOk = (g: Game, sp: string) => !!g.s.spaces[sp] && !['inner', 'crown'].includes(SPACE[sp].region) && !FIRELANDS_NO_TERRAIN_KINDS.includes(SPACE[sp].kind);
/** 在某格放一张地形牌（种类 kinds 中任选），返回是否放下 */
function* placeTerrain(g: Game, p: Player, sp: string, kinds: string[]): Gen<boolean> {
  if (!terrainOk(g, sp)) return false;
  const kind = kinds.length === 1 ? kinds[0] : yield* g.ask(p.seat, 'choice', `把${spaceName(sp)}变成什么地形？`, kinds.map((k) => ({ v: k, label: SPACES.find((x) => x.kind === k)?.name ?? k })));
  const id = Object.keys(FIRELANDS_TERRAIN_KIND).find((t) => FIRELANDS_TERRAIN_KIND[t] === kind)!;
  const deck = (g.s.decks.terrain ??= []);
  const tm = terrainMap(g);
  let i = deck.lastIndexOf(id);
  if (i < 0) {
    // 牌堆里没有：从版图上挪一张过来
    const other = Object.keys(tm).find((x) => tm[x] === id && x !== sp);
    if (!other) return false;
    delete tm[other];
    deck.push(id);
    i = deck.length - 1;
  }
  deck.splice(i, 1);
  if (tm[sp]) deck.unshift(tm[sp]);
  tm[sp] = id;
  g.log(`${spaceName(sp)}变成了【${cardName(id)}】`, { kind: 'warn', space: sp });
  return true;
}
function removeTerrain(g: Game, sp: string) {
  const tm = terrainMap(g);
  if (!tm[sp]) return;
  (g.s.decks.terrain ??= []).unshift(tm[sp]);
  delete tm[sp];
  g.log(`${SPACE[sp].name}恢复了原貌`, { space: sp });
}
/** 某种原始格子（未被地形覆盖）的格子 */
const liveSpaceOfKind = (g: Game, kind: string) => spacesOfKind(g, kind).find((x) => !terrainMap(g)[x]);

/** “内域以外、没有角色的外域 / 中域格” */
const emptyOuterMiddle = (g: Game) => [...OUTER, ...MIDDLE].filter((x) => !g.living().some((q) => q.space === x));

register({
  ending: {
    end_spreading_flames: {
      id: 'end_spreading_flames', pack: 'firelands', name: '烈焰蔓延', hiddenOnly: true,
      text: '翻开时所有人传送到外域或中域没人的格子，并在相邻格放火域标记；之后不能离开外域和中域。每人回合开始时在脚下放火，回合结束时脚下有几个火域标记就失去几条生命。最后存活的角色获胜。',
      *crownArrive(g, p) {
        g.s.ext.noInner = true;
        const n = g.s.players.length;
        for (let k = 1; k <= n; k++) {
          const q = g.p((p.seat + k) % n);
          if (!alive(q)) continue;
          const to = yield* pickSpace(g, q, emptyOuterMiddle(g), '烈焰蔓延：传送到哪里？');
          g.moveTo(q, to, '被烈焰赶');
          q.inner = null;
          const ring = regionSpaces(to);
          const i = ring.indexOf(to);
          placeFire(g, ring[(i + 1) % ring.length]);
          placeFire(g, ring[(i - 1 + ring.length) % ring.length]);
        }
        throw new EndTurn('烈焰蔓延');
      },
      *turnStart(g, p) {
        if (g.s.ext.noInner && alive(p)) placeFire(g, p.space);
      },
      *crownTurn() {
        return true;
      },
    },
    end_a_hero_rises: {
      id: 'end_a_hero_rises', pack: 'firelands', name: '英雄崛起', revealedOnly: true,
      text: '战斗或灵能战斗获胜得 1 点命运，落败失去 1 点命运；命运已满时，“恢复命运”改为获得 1 点命运。第一个带着 13 点以上命运登上谕令王冠的角色获胜。',
      crownReady: (g, p) => p.fate >= 13,
      fateOverflow: true,
      *crownArrive(g, p) {
        if (p.fate >= 13) throw new GameOver(p.seat, `带着 ${p.fate} 点命运登上了谕令王冠`);
        g.log(`${p.name} 的命运还不够（${p.fate}/13）`, { seat: p.seat });
      },
      *crownTurn(g, p) {
        if (p.fate >= 13) throw new GameOver(p.seat, `带着 ${p.fate} 点命运登上了谕令王冠`);
        return true;
      },
    },
    end_crown_of_flame: {
      id: 'end_crown_of_flame', pack: 'firelands', name: '烈焰王冠', hiddenOnly: true,
      text: '翻开它的人戴上烈焰王冠，内域的人都被传送出去，之后不能进入内域。戴着王冠的人进入有别人的格子时可以停下，把它交给那一格的人；他每回合开始失去 1 条生命，并焚毁 1 名随从、1 件物品、1 个法术；他被杀死时王冠交给左边的人。最后存活的角色获胜。',
      *crownArrive(g, p) {
        g.s.ext.noInner = true;
        g.s.ext.flameCrown = p.seat;
        for (const q of g.living()) if (['inner', 'crown'].includes(regionOf(q.space))) {
          const to = yield* pickSpace(g, q, emptyOuterMiddle(g), '烈焰王冠：传送到哪里？');
          g.moveTo(q, to, '被逐出内域，来');
          q.inner = null;
        }
        throw new EndTurn('烈焰王冠');
      },
      *turnStart(g, p) {
        if (g.s.ext.flameCrown !== p.seat || !alive(p)) return;
        g.log(`${p.name} 头顶的烈焰王冠在燃烧`, { kind: 'warn', seat: p.seat });
        // 生魂替身：随从、物品、法术各焚毁 1 张再失去 1 条生命，是同一个效果，问一次
        if (yield* g.fetchSave(p, '被烈焰王冠焚毁随从、物品、法术各 1 张并失去 1 条生命', 4)) return;
        yield* burnOwn(g, p, ['follower'], '烈焰王冠：焚毁哪名随从？', false);
        yield* burnOwn(g, p, ['object'], '烈焰王冠：焚毁哪件物品？', false);
        yield* burnOwn(g, p, ['spell'], '烈焰王冠：焚毁哪个法术？', false);
        yield* g.loseLife(p, 1, '烈焰王冠', { fetchAsked: true });
      },
      *crownTurn() {
        return true;
      },
      // AI：戴着王冠时，有别的角色的格子格外值得去（停下就能把王冠交出去）
      aiSpace: (g, p, space) => (g.s.ext.flameCrown === p.seat && g.others(p).some((q) => q.space === space) ? 1.5 : 0),
    },
  },

  event: {
    *rise_of_the_phoenix(g, p) {
      const v = yield* g.ask(p.seat, 'choice', '凤凰重生：选一项', [
        { v: 'life', label: '所有角色回满生命', rate: (lifeValue(p) - p.lives) / 3 },
        { v: 'fate', label: '所有角色回满命运', rate: (fateValue(p) - p.fate) / 4 },
        { v: 'burnt', label: '把所有焚毁的牌洗回牌堆', rate: 0 },
      ]);
      if (v === 'life') for (const q of g.living()) g.heal(q);
      else if (v === 'fate') for (const q of g.living()) g.replenishFate(q);
      else {
        const list = burnt(g).splice(0);
        for (const id of list) g.discard(g.inst(id));
        g.log(`${list.length} 张焚毁的牌回到了各自的弃牌堆`);
      }
    },
    *sandstorm(g, p) {
      yield* placeTerrain(g, p, p.space, ['desert']);
    },
    *emerging_volcano(g, p) {
      yield* placeTerrain(g, p, p.space, ['crags']);
      placeFire(g, p.space);
    },
    *flame_rift(g, p) {
      const st = g.s.spaces[p.space];
      for (const c of st.cards.filter((x) => !x.jailed && CARD[x.id]?.deck === 'adventure')) if (burn(g, c)) removeAt(g, p.space, c);
      burnTop(g, 3);
      placeFire(g, p.space);
    },
    *ifrit_invasion(g, p) {
      for (let i = 0; i < 10; i++) {
        const [d] = yield* g.roll(p, 1, '伊夫利特入侵', { fate: false });
        const sp = liveSpaceOfKind(g, FIRELANDS_INVASION_TABLE[d - 1]);
        if (!sp) continue;
        placeFire(g, sp);
        yield* placeTerrain(g, p, sp, ['ruins']);
        return;
      }
    },
    *magma_storm(g, p) {
      const region = regionOf(p.space);
      for (const [id, st] of Object.entries(g.s.spaces)) if (SPACE[id].region === region) for (const c of st.cards.filter((x) => !x.jailed)) if (burn(g, c)) removeAt(g, id, c);
      burnTop(g, 6);
    },
    *eruption(g) {
      const f = fire(g);
      if (!Object.keys(f).length) {
        for (const q of g.living()) placeFire(g, q.space);
        return;
      }
      for (const q of g.living()) if (f[q.space]) {
        if (yield* g.fetchSave(q, '失去 1 条生命并焚毁 1 张牌', 3)) continue;
        yield* g.loseLife(q, 1, '火山喷发', { fetchAsked: true });
        if (alive(q)) yield* burnOwn(g, q, ['object', 'follower', 'spell'], '火山喷发：焚毁你的哪张牌？', false);
      }
    },
    *ifrit_hoard(g, p) {
      // 先看牌、选好再从牌堆取出（不让牌悬空）
      const top = g.s.adventure.slice(-5);
      const objs = top.filter((id) => ['object', 'magic'].includes(CARD[id]?.type));
      const taken: string[] = [];
      for (const id of [...new Set(objs)]) {
        const n = objs.filter((x) => x === id).length;
        for (let k = 0; k < n; k++) if (yield* g.yesNo(p.seat, `伊夫利特宝库：要不要拿走【${cardName(id)}】？`, '拿', '不拿', [itemValue(g, p, { uid: 0, id }), 0])) taken.push(id);
      }
      g.s.adventure.splice(g.s.adventure.length - top.length, top.length);
      const rest = [...top];
      for (const id of taken) rest.splice(rest.indexOf(id), 1);
      for (const id of rest) if (!burn(g, g.inst(id))) g.s.advDiscard.push(id);
      // 先放到格上再逐件拿起（不让牌悬空）
      const st = g.s.spaces[p.space];
      const got = taken.map((id) => g.inst(id));
      st.cards.push(...got);
      for (const c of got) {
        st.cards = st.cards.filter((x) => x !== c);
        yield* g.give(p, c);
      }
      if (!objs.length) placeFire(g, p.space);
    },
    *mirage(g, p) {
      const n = g.s.players.length;
      let q = g.p((p.seat + 1) % n);
      for (let k = 2; !alive(q) && k <= n; k++) q = g.p((p.seat + k) % n);
      const ring = regionSpaces(p.space);
      if (!ring.length) return;
      // 由左边的角色掷骰（记进日志）
      const [d] = yield* g.roll(q, 1, `海市蜃楼：替 ${p.name} 掷`, { fate: false });
      const i = ring.indexOf(p.space);
      const opts = [...new Set([ring[(i + d) % ring.length], ring[(i - d + ring.length * 6) % ring.length]])];
      const to = yield* g.ask(q.seat, 'target', `海市蜃楼：把 ${p.name} 移动 ${d} 格到哪边？`, opts.map((x) => ({ v: x, label: spaceName(x) })), { spaces: opts });
      g.moveTo(p, to, '被海市蜃楼引到');
      throw new Moved(true);
    },
    *restoring_rains(g, p) {
      const region = regionOf(p.space);
      const spots = Object.keys(fire(g)).filter((x) => SPACE[x].region === region);
      if (spots.length) removeFire(g, yield* pickSpace(g, p, spots, '复苏之雨：熄灭哪一格的火？'));
      for (const q of g.living()) if (regionOf(q.space) === region) g.heal(q, 1);
    },
    *temple_in_flames(g, p) {
      const sp = liveSpaceOfKind(g, 'temple');
      if (!sp) return;
      placeFire(g, sp);
      yield* placeTerrain(g, p, sp, ['ruins']);
    },
    *city_in_flames(g, p) {
      const sp = liveSpaceOfKind(g, 'city');
      if (!sp) return;
      placeFire(g, sp);
      yield* placeTerrain(g, p, sp, ['ruins']);
    },
  },

  enemy: {
    ifrit_sultan: {
      *onKill(g, p, c) {
        const region = regionOf(p.space);
        for (const sp of Object.keys(fire(g))) if (SPACE[sp].region === region) removeFire(g, sp, true);
        g.log('苏丹倒下，本区域的火域之火全部熄灭', { kind: 'warn' });
        p.trophies.push(c);
      },
    },
    ifrit_raider: { value: (g, p) => 1 + Object.keys(fire(g)).filter((x) => SPACE[x].region === regionOf(p.space)).length },
    ifrit_shapeshifter: {
      *before(g, p, c) {
        if (!c.n) {
          g.log('伊夫利特变形者没有命运标记，遭遇不了', { seat: p.seat });
          return 'skip';
        }
      },
      value: () => 5,
    },
    ifrit_envoy: {
      *before(g, p, c) {
        const qs = g.others(p).filter((q) => regionOf(q.space) === regionOf(p.space) && !['inner', 'crown'].includes(regionOf(q.space)));
        if (!qs.length || p.gold < 1 || !(yield* g.yesNo(p.seat, '伊夫利特使者：要不要付 1 金币，把他送到同区域的另一名角色那里？', '付 1 金币', '战斗', [0.5, 0]))) return;
        g.loseGold(p, 1);
        const t = g.p(Number(yield* g.ask(p.seat, 'target', '送到谁那里？', qs.map((q) => ({ v: String(q.seat), label: q.name, rate: q.followers.length / 3 })))));
        removeAt(g, p.space, c);
        g.s.spaces[t.space].cards.push(c);
        const fol = t.followers.filter((f) => f.id !== 'cursed_by_a_hag');
        if (fol.length && !(yield* g.fetchSave(t, '弃掉 1 名随从', pickWorth(fol)))) {
          const v = fol.length === 1 ? String(fol[0].uid) : yield* g.ask(t.seat, 'drop', '伊夫利特使者：弃掉哪名随从？', fol.map((f) => ({ v: String(f.uid), label: cardName(f.id) })));
          yield* g.loseFollower(t, fol.find((f) => String(f.uid) === v)!, '伊夫利特使者');
          yield* g.fixObjects(t);
        }
        return 'skip';
      },
    },
    ifrit_invader: {
      *before(g, p) {
        placeFire(g, p.space);
        burnTop(g, 3);
      },
    },
    cultist_of_flame: {
      *onKill(g, p, c) {
        burnTop(g, fireTotal(g));
        p.trophies.push(c);
      },
    },
  },

  onDraw: {
    *old_man_of_the_sea(g, p, c) {
      // 先骑上来再问军阀要不要征召：询问期间牌不悬空
      p.followers.push(c);
      if (isChar(p, 'warlord') && (yield* g.yesNo(p.seat, '军阀：要不要把海老人征召为随从？（无视他的文字）', '征召', '照常收下', [0.8, -0.5], { resp: { src: 'char:warlord' } }))) {
        p.followers = p.followers.filter((x) => x !== c);
        conscript(g, p, c);
        return true;
      }
      g.log(`海老人骑到了 ${p.name} 的背上`, { kind: 'warn', seat: p.seat, card: c.id });
      return true;
    },
  },

  onGain: {
    *ifrit_gold(g, p, c) {
      dropCard(g, p, c);
      g.gainGold(p, 3);
    },
    *magic_lamp(g, p, c) {
      // 抽到神灯时放 3 点命运（传过来的神灯已经补满）
      if (c.n === undefined) c.n = 3;
    },
    *taleweaver(g, p, c) {
      // 从冒险牌堆底抽 3 张，面朝下放在说书人上（原来留在上面的牌弃掉）
      for (const x of c.on ?? []) g.discard(x);
      c.on = g.s.adventure.splice(0, Math.min(3, g.s.adventure.length)).map((id) => g.inst(id));
      if (c.on.length) g.log(`说书人讲的故事：${c.on.map((x) => `【${cardName(x.id)}】`).join('、')}`, { to: p.seat });
    },
  },

  stranger: {
    *nefarious_vizier(g, p, c) {
      if (p.align === 'good') yield* g.forceCraft(p, 1);
      else if (p.align === 'neutral') {
        if (yield* g.yesNo(p.seat, '奸邪维齐尔：变成邪恶，还是失去 1 点技巧？', '变成邪恶', '失去 1 点技巧', [0.2, 0])) {
          p.alignTurn = -1;
          g.setAlign(p, 'evil');
        } else yield* g.forceCraft(p, 1);
      } else {
        yield* g.gainCraft(p, 1);
        discardHere(g, p, c);
      }
    },
    *djinn_sultan(g, p, c) {
      discardHere(g, p, c);
      const enemies: { sp: string; e: CardInst }[] = [];
      for (const [id, st] of Object.entries(g.s.spaces)) for (const e of st.cards) if (CARD[e.id]?.type === 'enemy' && !e.jailed) enemies.push({ sp: id, e });
      // 第 6 个愿望：从另一名角色处拿走 1 件物品、1 名随从或随机 1 个法术
      const victims = g.others(p).filter((q) => q.objects.some((o) => !protectedObj(o)) || q.followers.some(takeableFol) || q.spells.length);
      const v = yield* g.ask(p.seat, 'choice', '镇尼苏丹：许什么愿？', [
        { v: 'gold', label: '获得 4 金币', rate: 0.4 },
        ...(enemies.length ? [{ v: 'kill', label: '杀死 1 个正面朝上的敌人，留作战利品', rate: 0.5 }] : []),
        { v: 'spells', label: '补满法术', rate: p.spells.length < spellLimit(g.s, p) ? 0.5 : -1 },
        { v: 'life', label: '回满生命', rate: (lifeValue(p) - p.lives) / 3 },
        { v: 'fate', label: '回满命运', rate: (fateValue(p) - p.fate) / 4 },
        ...(victims.length ? [{ v: 'take', label: '从别人那里拿走 1 件物品、1 名随从或随机 1 个法术', rate: 0.45 }] : []),
      ]);
      if (v === 'gold') g.gainGold(p, 4);
      else if (v === 'kill') {
        const w = enemies.length === 1 ? String(enemies[0].e.uid) : yield* g.ask(p.seat, 'target', '杀死哪个敌人？', enemies.map((x) => ({ v: String(x.e.uid), label: `${spaceName(x.sp)}的【${cardName(x.e.id)}】（${enemyValue(x.e)}）`, rate: enemyValue(x.e) / 8 })));
        const got = enemies.find((x) => String(x.e.uid) === w)!;
        removeAt(g, got.sp, got.e);
        p.trophies.push(got.e);
      } else if (v === 'spells') yield* g.fillSpells(p);
      else if (v === 'life') g.heal(p);
      else if (v === 'fate') g.replenishFate(p);
      else if (v === 'take') {
        const q = g.p(Number(victims.length === 1 ? victims[0].seat : yield* g.ask(p.seat, 'target', '从谁那里拿？', victims.map((x) => ({ v: String(x.seat), label: x.name, rate: (x.objects.length + x.followers.length) / 5 })))));
        const opts: Option[] = [
          ...q.objects.filter((o) => !protectedObj(o) && canOwn(p, o.id)).map((o) => ({ v: String(o.uid), label: `【${cardName(o.id)}】`, rate: kindOf(o.id) === 'talisman' ? 1 : itemValue(g, p, o) })),
          ...q.followers.filter((f) => takeableFol(f) && canOwn(p, f.id)).map((f) => ({ v: String(f.uid), label: `随从【${cardName(f.id)}】`, rate: itemValue(g, p, f) })),
          ...(q.spells.length ? [{ v: 'spell', label: '随机 1 个法术', rate: p.spells.length < spellLimit(g.s, p) ? 0.35 : -0.5 }] : []),
        ];
        if (!opts.length) return;
        const w = opts.length === 1 ? opts[0].v : yield* g.ask(p.seat, 'reward', `从 ${q.name} 那里拿走什么？`, opts);
        if (w === 'spell') {
          const sp = q.spells[g.rand(q.spells.length)];
          q.spells = q.spells.filter((x) => x !== sp);
          p.spells.push(sp);
          g.log(`${p.name} 从 ${q.name} 那里拿走了 1 个法术`, { seat: p.seat });
          yield* g.fixSpells(p);
          return;
        }
        yield* g.takeFrom(p, q, [...q.objects, ...q.followers].find((x) => String(x.uid) === w)!);
      }
    },
    *marid_sultana(g, p, c) {
      const spots = Object.keys(fire(g));
      if (!spots.length) return;
      const sp = yield* pickSpace(g, p, spots, '马里德女苏丹：把哪一格的火域标记移到她身上？');
      removeFire(g, sp);
      c.n = (c.n ?? 0) + 1;
      if (c.n >= 4) {
        g.log('马里德女苏丹回到水中休憩');
        discardHere(g, p, c);
      }
    },
    *questing_prince(g, p, c) {
      const mo = p.objects.filter((o) => CARD[o.id]?.type === 'magic' && kindOf(o.id) !== 'talisman');
      if (!mo.length) return;
      const v = yield* g.ask(p.seat, 'choice', '寻宝王子：要不要交出 1 件魔法物品，换 4 金币？', [{ v: 'none', label: '不换', rate: 0 }, ...mo.map((o) => ({ v: String(o.uid), label: `交出【${cardName(o.id)}】`, rate: 0.4 - itemValue(g, p, o) }))]);
      const o = mo.find((x) => String(x.uid) === v);
      if (!o) return;
      dropCard(g, p, o);
      g.gainGold(p, 4);
      discardHere(g, p, c);
      yield* g.fixSpells(p);
    },
    *harbinger_of_flame(g, p, c) {
      const fp = g.s.advDiscard.filter(isFireproof);
      g.s.advDiscard = g.s.advDiscard.filter((id) => !isFireproof(id));
      for (let i = fp.length - 1; i > 0; i--) {
        const j = g.rand(i + 1);
        [fp[i], fp[j]] = [fp[j], fp[i]];
      }
      g.s.adventure.push(...fp);
      discardHere(g, p, c);
    },
    *brass_horseman(g, p) {
      // 不能用 horseman${seat}：血月的无头骑士用这个键记追兵
      g.s.ext[`brassHorseman${p.seat}`] = true;
    },
  },

  place: {
    *sacrificial_altar(g, p) {
      const list = p.trophies.filter((t) => !isFireproof(t.id));
      if (!list.length) return;
      const v = yield* g.ask(p.seat, 'choice', '献祭祭坛：要不要焚毁 1 张战利品来祈祷？', [{ v: 'none', label: '不献祭', rate: 0 }, ...list.map((t) => ({ v: String(t.uid), label: `焚毁【${cardName(t.id)}】（最多 +${enemyValue(t)}）`, rate: enemyValue(t) / 8 }))]);
      const t = list.find((x) => String(x.uid) === v);
      if (!t) return;
      // 烧不掉（全身防火）就什么也不发生
      if (!burn(g, t, p)) return;
      p.trophies = p.trophies.filter((x) => x !== t);
      const [d] = yield* g.roll(p, 1, '献祭祈祷', {});
      // “至多”加上战利品的点数：每档结果各给一个选项（加到哪一档由你定）
      const tier = (x: number) => (x <= 3 ? 0 : x <= 5 ? 1 : x <= 7 ? 2 : x <= 9 ? 3 : x <= 11 ? 4 : 5);
      const TIER = ['无事发生', '获得 1 点命运或 1 条生命', '获得 1 点命运和 1 条生命', '获得 2 点命运和 2 条生命', '获得 3 点命运和 3 条生命', '获得 1 点力量和 1 点技巧'];
      const TRATE = [0, 0.3, 0.6, 1, 1.4, 1.2];
      const reach = new Map<number, number>();
      for (let x = d; x <= d + enemyValue(t); x++) if (!reach.has(tier(x))) reach.set(tier(x), x);
      const r = reach.size === 1 ? d + enemyValue(t) : Number(yield* g.ask(p.seat, 'choice', `献祭祈祷：掷出 ${d}，最多可以加 ${enemyValue(t)}，取哪一档？`, [...reach].map(([k, x]) => ({ v: String(x), label: `${x}：${TIER[k]}`, rate: TRATE[k] }))));
      if (r <= 3) return;
      if (r <= 5) {
        const life = yield* g.yesNo(p.seat, '献祭祈祷：获得 1 点命运，还是 1 条生命？', '1 条生命', '1 点命运', [p.lives < lifeValue(p) ? 0.5 : -0.5, p.fate < fateValue(p) ? 0.3 : 0.1]);
        if (life) g.gainLife(p, 1);
        else g.gainFate(p, 1);
      } else if (r <= 11) {
        const n = r <= 7 ? 1 : r <= 9 ? 2 : 3;
        g.gainFate(p, n);
        g.gainLife(p, n);
      } else {
        g.gainStr(p, 1);
        yield* g.gainCraft(p, 1);
      }
    },
    *city_of_the_ifrit(g, p) {
      yield* g.loseLife(p, 1, '伊夫利特之城');
      if (!alive(p)) return;
      const [d] = yield* g.roll(p, 1, '伊夫利特之城', { rate: (x) => [0, -0.5, -0.5, -0.5, 0.3, 0.6, 0.6][x[0]] });
      if (d === 1) yield* burnOwn(g, p, ['object'], '伊夫利特之城：焚毁哪件物品？');
      else if (d === 2) yield* burnOwn(g, p, ['follower'], '伊夫利特之城：焚毁哪名随从？');
      else if (d === 3) yield* burnOwn(g, p, ['spell'], '伊夫利特之城：焚毁哪个法术？');
      else if (d === 4) g.gainFate(p, 1);
      else if (d === 5) g.gainStr(p, 1);
      else yield* g.gainCraft(p, 1);
    },
    *grand_bazaar(g, p, c) {
      if (p.gold < 1 || !(yield* g.yesNo(p.seat, '大集市：要不要翻开冒险牌堆顶 5 张，花钱挑着遭遇？', '去逛逛', '不逛', [0.2, 0]))) return;
      // 先看牌、选好再从牌堆取出（不让牌悬空）
      const top = g.s.adventure.slice(-5);
      const st = g.s.spaces[p.space];
      const picked: string[] = [];
      const left = [...top];
      while (p.gold > 0 && left.length) {
        const v = yield* g.ask(p.seat, 'buy', `大集市：付 1 金币遭遇哪张？（还有 ${p.gold} 金币）`, [{ v: 'done', label: '够了', rate: 0 }, ...left.map((id, i) => ({ v: String(i), label: cardName(id), rate: ['object', 'magic', 'follower'].includes(CARD[id]?.type) ? 0.4 : CARD[id]?.type === 'enemy' ? -0.3 : 0 }))]);
        if (v === 'done') break;
        g.loseGold(p, 1);
        picked.push(left.splice(Number(v), 1)[0]);
      }
      g.s.adventure.splice(g.s.adventure.length - top.length, top.length);
      const chosen = picked.map((id) => g.inst(id));
      g.s.advDiscard.push(...left);
      if (!chosen.length) return;
      // 大集市本身留在格上（原文只弃掉剩下的翻开牌）；遭遇买下的牌时临时标成“不遭遇”（同隐秘小径标记），免得再次遭遇。
      // 牌一直留在格上，不悬空
      const was = c.hiddenBy;
      c.hiddenBy = -1;
      st.cards.push(...chosen);
      try {
        yield* resolveCards(g, p, { blocked: false });
      } finally {
        if (was === undefined) delete c.hiddenBy;
        else c.hiddenBy = was;
      }
    },
    *lava_pools(g, p) {
      const [d] = yield* g.roll(p, 1, '熔岩池', {});
      const obj = d > craft(g.s, p);
      const fol = d > strength(g.s, p);
      // 生魂替身：同一次掷骰的两项焚毁问一次
      if (obj && fol && (yield* g.fetchSave(p, '焚毁 1 件物品和 1 名随从', pickWorth(p.objects) + pickWorth(p.followers)))) return;
      if (obj) yield* burnOwn(g, p, ['object'], '熔岩池：焚毁哪件物品？', !fol);
      if (fol) yield* burnOwn(g, p, ['follower'], '熔岩池：焚毁哪名随从？', !obj);
    },
    *house_of_wisdom(g, p) {
      const opts: Option[] = [{ v: 'none', label: '不进去', rate: 0 }];
      if (p.spells.length < spellLimit(g.s, p)) opts.push({ v: 'spell', label: '失去下一回合，抽 1 个法术', rate: 0.2 });
      if (p.spells.length) opts.push({ v: 'craft', label: '失去下一回合，弃掉 1 个法术换 1 点技巧', rate: 0.3 });
      const v = yield* g.ask(p.seat, 'choice', '智慧宫：要不要进去？', opts);
      if (v === 'none') return;
      p.miss++;
      if (v === 'spell') yield* g.gainSpell(p, 1);
      else {
        const s = yield* pickOwnSpell(g, p, '智慧宫：弃掉哪个法术？');
        p.spells = p.spells.filter((x) => x !== s);
        g.discard(s);
        yield* g.gainCraft(p, 1);
      }
    },
  },

  // 地点牌以“遭遇编号 1”出现的：奇迹洞窟、荒原（按事件流程结算）
  ...{},

  spell: {
    crack_the_earth: {
      when: ['start'],
      rate: 0,
      *cast(g, p) {
        // 任意一格都可以（已有火域标记的格子放不下新标记，但格上的角色照样失去生命）
        const cands = regionSpaces(p.space);
        if (!cands.length) return;
        // AI：砸别人、别砸自己
        const rate = (x: string) => g.others(p).filter((q) => q.space === x && !spellImmune(g.s, q)).length * 0.5 - (p.space === x ? 1 : 0) + (fire(g)[x] ? 0 : 0.1);
        const sp = cands.length === 1 ? cands[0] : yield* g.ask(p.seat, 'target', '裂地术：选哪一格？', cands.map((x) => ({ v: x, label: spaceName(x), rate: rate(x) })), { spaces: cands });
        placeFire(g, sp);
        // 法术对其无效的角色（护身符、咒缚护符）不受影响
        for (const q of g.living().filter((x) => x.space === sp && (x === p || !spellImmune(g.s, x)))) yield* g.loseLife(q, 1, '裂地术');
      },
    },
    restore_the_world: {
      when: ['start'],
      usable: (g, p) => regionSpaces(p.space).some((x) => fire(g)[x] || terrainMap(g)[x]),
      rate: 0.1,
      *cast(g, p) {
        const sp = yield* pickSpace(g, p, regionSpaces(p.space).filter((x) => fire(g)[x] || terrainMap(g)[x]), '复原世界：选哪一格？');
        removeTerrain(g, sp);
        removeFire(g, sp, true);
      },
    },
    terramorph: {
      when: ['start'],
      rate: 0,
      *cast(g, p) {
        const sp = yield* pickSpace(g, p, regionSpaces(p.space), '地形变换：选哪一格？');
        const [d] = yield* g.roll(p, 1, '地形变换', { fate: false });
        yield* placeTerrain(g, p, sp, [FIRELANDS_TERRAMORPH_TABLE[d - 1]]);
      },
    },
    desolation: { when: ['start'], rate: -0.1, *cast(g, p) { yield* placeTerrain(g, p, yield* pickSpace(g, p, regionSpaces(p.space), '荒芜术：选哪一格？'), ['desert', 'ruins']); } },
    upheaval: { when: ['start'], rate: -0.1, *cast(g, p) { yield* placeTerrain(g, p, yield* pickSpace(g, p, regionSpaces(p.space), '地壳隆起：选哪一格？'), ['crags', 'hills']); } },
    verdant_growth: { when: ['start'], rate: -0.1, *cast(g, p) { yield* placeTerrain(g, p, yield* pickSpace(g, p, regionSpaces(p.space), '草木疯长：选哪一格？'), ['forest', 'woods']); } },
    // 随时施放（L33）：回合开始、移动后的菜单里，以及自己的牌要被焚毁、要因火域标记失去生命之前（别人回合里也行）
    extinguish: {
      when: ['start', 'afterMove'],
      rate: 0.2,
      rateNow: (g, p) => (fire(g)[p.space] ? 0.3 : -0.2),
      any: (g, p, a) => (a.at === 'fire' ? 0.8 : null),
      *cast(g, p) {
        g.s.ext[`extinguish${p.seat}`] = g.s.turn;
        g.log(`${p.name} 到下回合开始前都不怕火`, { seat: p.seat });
      },
    },
    evil_eye: {
      when: ['other'],
      // 只能对同一格的角色施放
      usable: (g, p, t) => !!t && 'seat' in t && t.space === p.space,
      rate: 0.1,
      *castOn(g, p, t) {
        // 生魂替身：失去全部命运和失去下一回合是同一个效果，一起免掉
        if (yield* g.fetchSave(t, '失去全部命运和下一回合', Math.max(1, t.fate))) return true;
        t.fate = 0;
        t.dark = 0;
        yield* missTurn(g, t, false);
        return true;
      },
    },
    curse_of_flame: {
      when: ['other'],
      rate: 0,
      *castOn(g, p, t) {
        // 直到他的回合结束：抽到的牌、获得的随从和物品都焚毁；结束移动时脚下放火（见 afterDraw / beforeGain / landOverride）
        g.s.ext.curseFlame = { seat: t.seat, turn: g.s.turn, fired: false };
        g.log(`${t.name} 被烈焰诅咒缠身：本回合抽到和得到的牌都会被焚毁`, { kind: 'warn', seat: t.seat });
      },
    },
    burning_curiosity: {
      when: ['start', 'other'],
      usable: (g) => g.s.adventure.length > 0,
      rate: -0.2,
      *cast(g, p) {
        yield* curiosity(g, p);
      },
      *castOn(g, p) {
        yield* curiosity(g, p);
      },
    },
    disguise: {
      when: ['start'],
      usable: (g, p) => !disguised(g, p),
      rate: -0.4,
      *cast(g, p) {
        disguise(g, p);
      },
    },
    spell_scorch: {
      // 另一种用法（抵消正在施放的法术）在反制窗口里（counterSpell / afterCounter）
      when: ['start', 'other'],
      usable: (g, p, t) => (t ? 'seat' in t && t.spells.length > 0 : g.others(p).some((q) => q.spells.length > 0 && !spellImmune(g.s, q))),
      rate: -0.1,
      *cast(g, p) {
        const list = g.others(p).filter((q) => q.spells.length > 0 && !spellImmune(g.s, q));
        if (!list.length) return;
        const t = list.length === 1 ? list[0] : g.p(Number(yield* g.ask(p.seat, 'target', '焚咒术：让谁随机焚毁 1 个法术？', list.map((q) => ({ v: String(q.seat), label: q.name, rate: q.spells.length / 3 })))));
        yield* scorchRandom(g, t);
      },
      *castOn(g, p, t) {
        yield* scorchRandom(g, t);
      },
    },
    suleimans_command: {
      when: ['start'],
      usable: (g, p) => commandTargets(g, p).length > 0,
      rate: 0.1,
      *cast(g, p) {
        const list = commandTargets(g, p);
        if (!list.length) return;
        const w = list.length === 1 ? String(list[0].e.uid) : yield* g.ask(p.seat, 'target', '苏莱曼之令：命令哪个灵体或元素？', list.map((x) => ({ v: String(x.e.uid), label: `${spaceName(x.sp)}的【${cardName(x.e.id)}】（${enemyValue(x.e)}）`, rate: enemyValue(x.e) / 8 + (x.sp === p.space ? 0.3 : 0) })), { spaces: [...new Set(list.map((x) => x.sp))] });
        const hit = list.find((x) => String(x.e.uid) === w)!;
        const spots = Object.keys(g.s.spaces).filter((x) => x !== hit.sp && !['inner', 'crown'].includes(SPACE[x].region));
        const how = yield* g.ask(p.seat, 'choice', `苏莱曼之令：怎么处置【${cardName(hit.e.id)}】？`, [
          { v: 'discard', label: '弃掉它', rate: 0.3 },
          { v: 'move', label: '把它移到另一格（内域除外）', rate: 0 },
        ]);
        removeAt(g, hit.sp, hit.e);
        if (how === 'discard') {
          g.discard(hit.e);
          g.log(`【${cardName(hit.e.id)}】被苏莱曼之令驱散了`, { seat: p.seat });
          return;
        }
        const to = yield* g.ask(p.seat, 'target', `把【${cardName(hit.e.id)}】移到哪一格？`, spots.map((x) => ({ v: x, label: spaceName(x), rate: g.others(p).some((q) => q.space === x) ? 0.2 : 0 })));
        g.s.spaces[to].cards.push(hit.e);
        g.log(`【${cardName(hit.e.id)}】被苏莱曼之令赶到了${spaceName(to)}`, { seat: p.seat, space: to });
      },
    },
  },

  hooks: [
    {
      *setup(g) {
        if (!on(g)) return;
        g.s.ext.fire = {};
        g.s.ext.terrain = {};
        g.s.ext.burnt = [];
      },
      *charStart(g, p) {
        // 游牧民：从外域任意一格开始
        if (isChar(p, 'nomad')) {
          const to = yield* pickSpace(g, p, OUTER, '游牧民：从外域哪一格出发？');
          p.space = to;
        }
      },
      *turnStart(g, p) {
        if (!on(g)) return;
        if (g.s.ext[`extinguish${p.seat}`] !== undefined && g.s.ext[`extinguish${p.seat}`] !== g.s.turn) delete g.s.ext[`extinguish${p.seat}`];
        // 伊夫利特苏丹在本区域：放火或焚毁 1 张牌
        const region = regionOf(p.space);
        if (Object.entries(g.s.spaces).some(([id, st]) => SPACE[id].region === region && st.cards.some((c) => c.id === 'ifrit_sultan'))) {
          const canFire = !fire(g)[p.space] && !['inner', 'crown'].includes(region) && (spreading(g) || fireTotal(g) < FIRELANDS_TOKENS);
          // 二者必选其一：没有能焚毁的牌就只能放火
          const canBurn = [...p.objects, ...p.followers.filter((f) => f.id !== 'cursed_by_a_hag'), ...p.spells].some((c) => !isFireproof(c.id) && !ownerProof(g, p, objKind(c)));
          if (canFire && !canBurn) placeFire(g, p.space);
          else if (!canFire || !(yield* g.yesNo(p.seat, '伊夫利特苏丹：在脚下放 1 个火域标记，还是焚毁你的 1 张牌？', '放火', '焚毁', [0.2, 0]))) yield* burnOwn(g, p, ['object', 'follower', 'spell'], '伊夫利特苏丹：焚毁你的哪张牌？');
          else placeFire(g, p.space);
        }
        // 伊夫利特女苏丹：抽冒险牌堆顶 1 张，不防火就焚毁
        if (Object.values(g.s.spaces).some((st) => st.cards.some((c) => c.id === 'ifrit_sultana'))) burnTop(g, 1);
        // 海老人：每回合压掉 1 点属性
        const old = p.followers.find((f) => f.id === 'old_man_of_the_sea');
        if (old) {
          // 失去 1 点力量还是 1 点技巧由持有者选（都没有标记时改为失去 1 条生命）
          const opts: Option[] = [];
          if (p.str > 0) opts.push({ v: 'str', label: '失去 1 点力量', rate: p.spells.length >= spellLimit(g.s, p) ? 0.1 : -0.1 });
          if (p.craft > 0) opts.push({ v: 'craft', label: '失去 1 点技巧', rate: p.spells.length >= spellLimit(g.s, p) ? -0.3 : 0 });
          // 生魂替身：海老人每回合的压迫算一次效果（没有标记时改为失去生命，在失去生命里问）
          const v = opts.length && (yield* g.fetchSave(p, '被海老人压掉 1 点力量或技巧', 2)) ? 'none'
            : opts.length > 1 ? yield* g.ask(p.seat, 'choice', '海老人压在你背上：失去 1 点力量还是 1 点技巧？（放在他身上）', opts) : opts[0]?.v;
          if (v === 'none') g.log('海老人这回合没压到你', { seat: p.seat });
          else if (v === 'str') {
            g.loseStr(p, 1);
            old.held = [...(old.held ?? []), 'str'];
          } else if (v === 'craft') {
            yield* g.loseCraft(p, 1);
            old.held = [...(old.held ?? []), 'craft'];
          } else yield* g.loseLife(p, 1, '海老人');
        }
        // 镇尼血裔：弃 1 个法术换 1 点命运
        // 获得命运可以超过命运值，所以命运满了也能换（AI 只在命运没满时换）
        if (isChar(p, 'jin_blooded') && p.spells.length && (yield* g.yesNo(p.seat, '镇尼血裔：要不要弃掉 1 个法术，换 1 点命运？', '换', '不换', [p.fate < fateValue(p) ? 0 : -0.3, 0], { resp: { src: 'char:jin_blooded' } }))) {
          const s = yield* pickOwnSpell(g, p, '镇尼血裔：弃掉哪个法术？');
          p.spells = p.spells.filter((x) => x !== s);
          g.discard(s);
          g.gainFate(p, 1);
        }
        if (p.objects.some((o) => o.id === 'wand_of_cinders') && magicUsable(g.s, {}, p) && p.spells.length && (yield* g.yesNo(p.seat, '余烬魔杖：要不要焚毁 1 个法术，再抽 1 个？', '换', '不换', [-0.1, 0], { resp: { src: 'wand_of_cinders' } }))) {
          const s = yield* pickOwnSpell(g, p, '余烬魔杖：焚毁哪个法术？');
          p.spells = p.spells.filter((x) => x !== s);
          if (!burn(g, s, p)) g.discard(s);
          yield* g.gainSpell(p, 1);
        }
        if (hasFol(p, 'devout_blacksmith')) yield* blacksmith(g, p);
        // 说书人：任意角色的回合开始时，持有者可以把 1 张牌放到冒险牌堆顶（这时刚接手的人要等下一回合）
        for (const q of g.living().filter((x) => x.followers.some((f) => f.id === 'taleweaver'))) yield* taleweave(g, q, p);
      },
      *turnEnd(g, p) {
        // 伪装术：回合结束恢复原来的阵营；烈焰宝珠、烈焰诅咒的标记清掉
        for (const q of g.s.players) {
          const d = g.s.ext[`disguise${q.seat}`] as { turn: number; align: Player['align'] } | undefined;
          if (!d) continue;
          delete g.s.ext[`disguise${q.seat}`];
          if (alive(q) && q.align !== d.align) {
            q.align = d.align;
            g.log(`${q.name} 卸下伪装，恢复了原来的阵营`, { seat: q.seat });
            for (const o of [...q.objects]) if (!canOwn(q, o.id)) g.ditch(q, o);
          }
        }
        delete g.s.ext.orbFlames;
        delete g.s.ext.curseFlame;
        delete g.s.ext.pvpWin;
        delete g.s.ext.pvpReward;
        if (!on(g) || !alive(p)) return;
        // 火域标记：在着火的格子结束回合要失去生命
        const n = fire(g)[p.space] ?? 0;
        // 灭火术（随时）：要因火域标记失去生命之前可以先施放
        if (n && !hasObj(p, 'ifrit_cloak') && g.s.ext[`extinguish${p.seat}`] === undefined) yield* fireWard(g, p, 'life');
        if (n && !hasObj(p, 'ifrit_cloak') && g.s.ext[`extinguish${p.seat}`] === undefined) yield* g.loseLife(p, spreading(g) ? n : 1, '火域之火');
        if (!alive(p)) return;
        // 皇家石匠：移除废墟，或付 1 金币放墓地 / 礼拜堂
        if (hasFol(p, 'royal_masons')) {
          const tm = terrainMap(g);
          const opts: Option[] = [{ v: 'no', label: '不必', rate: 0 }];
          if (tm[p.space] === 'terrain_ruins') opts.push({ v: 'clear', label: '清理这里的废墟', rate: 0.2 });
          if (p.gold >= 1 && terrainOk(g, p.space)) {
            opts.push({ v: 'chapel', label: '付 1 金币，在这里建礼拜堂', rate: p.align === 'good' ? 0.05 : -0.3 });
            opts.push({ v: 'graveyard', label: '付 1 金币，在这里建墓地', rate: p.align === 'evil' ? 0.05 : -0.3 });
          }
          const v = opts.length > 1 ? yield* g.ask(p.seat, 'choice', '皇家石匠：要不要在这里动工？', opts, { spaces: [p.space], resp: { def: 'no', src: 'royal_masons' } }) : 'no';
          if (v === 'clear') removeTerrain(g, p.space);
          else if (v === 'chapel' || v === 'graveyard') {
            g.loseGold(p, 1);
            yield* placeTerrain(g, p, p.space, [v]);
          }
        }
        // 镇尼血裔：花 1 点命运抽法术
        if (isChar(p, 'jin_blooded') && p.fate > 0 && p.spells.length < spellLimit(g.s, p) && (yield* g.yesNo(p.seat, '镇尼血裔：要不要花 1 点命运抽 1 个法术？', '抽', '不抽', [0.2, 0], { resp: { src: 'char:jin_blooded' } }))) {
          p.fate--;
          yield* g.gainSpell(p, 1);
        }
      },
      *moveOverride(g, p) {
        if (g.s.ext[`brassHorseman${p.seat}`]) {
          delete g.s.ext[`brassHorseman${p.seat}`];
          const spots = Object.entries(g.s.spaces).filter(([id, st]) => id !== p.space && st.cards.some((c) => CARD[c.id]?.type === 'place')).map(([id]) => id);
          if (spots.length && (yield* g.yesNo(p.seat, '黄铜骑士：要不要传送到有地点牌的格子？', '传送', '照常移动', [0.2, 0], { resp: { src: 'brass_horseman' } }))) {
            const to = yield* pickSpace(g, p, spots, '传送到哪一格？');
            g.moveTo(p, to, '跟着黄铜骑士来');
            return true;
          }
        }
        return null;
      },
      moveFilter(g, p, d) {
        // 烈焰蔓延：不能离开外域和中域（角落版图也不能进）
        if (g.s.ending !== 'end_spreading_flames' || !g.s.ext.noInner) return true;
        return ['outer', 'middle'].includes(SPACE[d.space]?.region ?? 'outer');
      },
      *moveRoll(g, p, steps) {
        // 燎原大火：掷完移动骰、移动之前施放
        const c = g.castable(p, 'conflagration');
        if (c && canCastNow(g, p)) yield* conflagration(g, p, c);
        return steps;
      },
      // 寒冬之油（随时，L33）：回合开始菜单里，以及物品要被焚毁之前（别人回合里也行）
      anyTime(g, p, a) {
        const o = p.objects.find((x) => x.id === 'winter_oil');
        if (!o || !on(g) || g.s.ext[`winterOil${p.seat}`] === g.s.turn) return [];
        const rate = a.at === 'start' ? -0.6 : a.at === 'fire' && a.what !== 'life' ? 0.8 : null;
        return rate === null ? [] : [{ v: `any:winter_oil:oil:${o.uid}`, label: '寒冬之油：本回合物品防火', rate, uses: 'object' }];
      },
      *anyTimeAction(g, p, v) {
        if (!v.startsWith('any:winter_oil:')) return false;
        const o = p.objects.find((x) => String(x.uid) === v.split(':')[3]);
        g.s.ext[`winterOil${p.seat}`] = g.s.turn;
        g.log(`${p.name} 抹上寒冬之油，本回合物品都不怕火`, { seat: p.seat });
        if (o) parkTrinket(g, p, o);
        return true;
      },
      turnMenu(g, p) {
        const opts: Option[] = [];
        if (!on(g)) return opts;
        for (const o of p.objects) {
          if (o.id === 'taweez_amulet' && fire(g)[p.space]) opts.push({ v: 'fl:taweez:' + o.uid, label: '弃掉塔维兹护身符，扑灭脚下的火', rate: 0.5 });
          if (o.id === 'dousing_rod' && fire(g)[p.space]) opts.push({ v: 'fl:rod:' + o.uid, label: '用探水杖扑灭脚下 1 个火域标记', rate: 0.5 });
          if (o.id === 'magic_shovel' && magicUsable(g.s, {}, p) && p.lives > 1 && terrainOk(g, p.space) && !['hills', 'fields', 'plains'].includes(spaceAt(g.s, p.space).kind)) opts.push({ v: 'fl:shovel:' + o.uid, label: '魔法铲：失去 1 条生命，把这里变成丘陵 / 田野 / 平原', rate: -0.6 });
          if (o.id === 'atlas_of_al_balkhi' && magicUsable(g.s, {}, p) && p.fate > 0 && regionSpaces(p.space).some((x) => fire(g)[x] || terrainMap(g)[x])) opts.push({ v: 'fl:atlas:' + o.uid, label: '巴尔希地图集：花 1 点命运挪动本区域的地形牌和 / 或火域标记', rate: 0 });
          // 魔法地图：代替掷骰，传送到另一个同名格
          if (o.id === 'enchanted_map' && magicUsable(g.s, {}, p) && !p.enslaved && !['inner', 'crown'].includes(regionOf(p.space)) && sameName(g, p.space).length) opts.push({ v: 'fl:map', label: `魔法地图：传送到另一个${spaceAt(g.s, p.space).name}`, rate: -0.1 });
          const bo = bottleOption(g, p, o);
          if (bo) opts.push(bo);
        }
        if (isChar(p, 'nomad') && p.fate > 0 && g.s.ext[`nomadStay${p.seat}`] !== g.s.round - 1) opts.push({ v: 'fl:stay', label: '游牧民：花 1 点命运，留在原地遭遇这一格', rate: -0.3 });
        // 伪装术：本回合可以随意改变阵营
        if (disguised(g, p)) for (const a of ['good', 'neutral', 'evil'] as const) if (a !== p.align) opts.push({ v: 'fl:dalign:' + a, label: `伪装成${ALIGN_ZH[a]}阵营`, rate: -0.5 });
        return opts;
      },
      *turnAction(g, p, v) {
        if (!v.startsWith('fl:')) return false;
        const [, act, x] = v.split(':');
        const o = p.objects.find((z) => String(z.uid) === x);
        switch (act) {
          case 'taweez':
            if (o) dropCard(g, p, o);
            removeFire(g, p.space, true);
            return true;
          case 'rod':
            removeFire(g, p.space);
            if (o) parkTrinket(g, p, o);
            return true;
          case 'shovel':
            yield* g.loseLife(p, 1, '魔法铲');
            yield* placeTerrain(g, p, p.space, ['hills', 'fields', 'plains']);
            return true;
          case 'atlas': {
            p.fate--;
            const tm = terrainMap(g);
            const from = yield* pickSpace(g, p, regionSpaces(p.space).filter((z) => fire(g)[z] || tm[z]), '巴尔希地图集：从哪一格挪？');
            const to = yield* pickSpace(g, p, regionSpaces(p.space).filter((z) => z !== from && g.s.spaces[z] && ((tm[from] && terrainOk(g, z)) || (fire(g)[from] && !fire(g)[z]))), '挪到哪一格？');
            // 地形牌和火域标记各可以挪 1 个（至少挪一样）
            const moveT = !!tm[from] && terrainOk(g, to) && (!fire(g)[from] || (yield* g.yesNo(p.seat, `要不要把【${cardName(tm[from])}】地形挪过去？`, '挪', '不挪', [0, 0.1])));
            if (moveT) {
              if (tm[to]) (g.s.decks.terrain ??= []).unshift(tm[to]);
              tm[to] = tm[from];
              delete tm[from];
              g.log(`${spaceName(to)}变成了【${cardName(tm[to])}】，${SPACE[from].name}恢复了原貌`, { space: to });
            }
            if (fire(g)[from] && (!moveT || (yield* g.yesNo(p.seat, '火域标记也挪过去吗？', '挪', '不挪', [0.1, 0])))) {
              removeFire(g, from);
              placeFire(g, to);
            }
            return true;
          }
          case 'map': {
            const to = yield* pickSpace(g, p, sameName(g, p.space), '魔法地图：传送到哪一格？');
            g.moveTo(p, to, '借魔法地图传送');
            return 'land';
          }
          case 'bottle':
            return yield* bottleCast(g, p, x);
          case 'dalign':
            disguiseAlign(g, p, x as Player['align']);
            return true;
          case 'stay':
            p.fate--;
            g.s.ext[`nomadStay${p.seat}`] = g.s.round;
            return 'land';
        }
        return true;
      },
      fightBonus(g, p, psychic, vs) {
        if (!on(g)) return 0;
        const foe = vs && !('seat' in vs) ? (vs as Foe) : null;
        let n = 0;
        // 伊夫利特埃米尔：其他伊夫利特攻击 +1（记为玩家 -1）；变形者按标记加成
        for (const c of foe?.cards ?? []) {
          if (/ifrit/.test(c.id) && c.id !== 'ifrit_emir' && Object.values(g.s.spaces).some((st) => st.cards.some((e) => e.id === 'ifrit_emir'))) n -= 1;
          if (c.id === 'ifrit_shapeshifter') n -= c.n ?? 0;
        }
        // 军阀：每名被征召的随从在战斗中 +1
        if (!psychic && !banned(foeRule(vs), 'follower')) n += p.followers.filter((f) => f.id === FIRELANDS_CONSCRIPT.id).length;
        return n;
      },
      *afterVictory(g, p, loser) {
        // 英雄崛起：战胜敌人得 1 点命运（战胜角色在 beforeReward 里给，不论选哪项奖励）
        if (!loser && g.s.ending === 'end_a_hero_rises') {
          g.log(`${p.name} 英名远扬`, { seat: p.seat });
          g.gainFate(p, 1);
        }
        // 炼狱之矛 / 火域之鞭：选择夺命（对方确实失去生命）时，对方还要焚毁 1 件物品 / 1 名随从
        const rw = g.s.ext.pvpReward as { w: number; l: number; psychic: boolean } | undefined;
        if (!loser || !rw || rw.w !== p.seat || rw.l !== loser.seat) return;
        delete g.s.ext.pvpReward;
        if (!rw.psychic && hasObj(p, 'inferno_spear') && magicUsable(g.s, {}, p) && alive(loser) && !loser.shell) yield* burnOwn(g, loser, ['object'], '炼狱之矛：焚毁你的哪件物品？');
        if (hasObj(p, 'firelands_scourge') && magicUsable(g.s, {}, p) && alive(loser) && !loser.shell) yield* burnOwn(g, loser, ['follower'], '火域之鞭：焚毁你的哪名随从？');
      },
      *fightResult(g, p, result, psychic, vs) {
        if (result === 'lose' && vs) {
          // 伊夫利特斗篷：输给伊夫利特就要弃掉
          const cloak = p.objects.find((o) => o.id === 'ifrit_cloak');
          if (cloak && !('seat' in vs) && vs.cards?.some((c) => IFRIT.has(c.id))) {
            dropCard(g, p, cloak);
            g.log(`${p.name} 的【伊夫利特斗篷】被伊夫利特夺走了`, { seat: p.seat });
          }
          // 烈火报复：落败时施放（即使会被杀死）
          const fr = g.castable(p, 'fiery_retribution');
          if (fr && canCastNow(g, p)) {
            const q = 'seat' in vs ? (vs as Player) : null;
            const rate = (p.lives <= 1 ? 0.6 : -0.6) + (q && q.lives <= 2 ? 0.6 : 0) + (!q && (vs as Foe).cards?.some((c) => !isFireproof(c.id)) && enemyValue((vs as Foe).cards![0]) >= 6 ? 0.2 : 0);
            if ((yield* g.yesNo(p.seat, `落败了：要不要施放【烈火报复】？（焚毁你自己的全部法术、物品和随从，同时${q ? '让击败你的角色失去 2 条生命，并焚毁他的几张牌' : '焚毁击败你的敌人'}）`, '施放', '不施放', [rate, 0], { resp: { src: 'fiery_retribution' } }))
              && (yield* castSpell(g, p, fr, false, q ?? undefined))) {
              // 被反射：效果落到施法者自己身上（自己再失去 2 条生命）
              if (q && takeReflected(g)) yield* g.loseLife(p, 2, '被反射的烈火报复');
              else yield* retribution(g, p, vs);
              if (q && !alive(q)) result = 'tie';
            }
          }
        }
        // 英雄崛起：落败失去 1 点命运（林地：先失去光明命运）
        if (g.s.ending === 'end_a_hero_rises' && result === 'lose' && p.fate > 0 && !(yield* g.fetchSave(p, '落败失去 1 点命运', 1))) {
          p.fate--;
          if (p.dark !== undefined) p.dark = Math.min(p.dark, p.fate);
          g.log(`${p.name} 落败蒙羞，失去 1 点命运`, { kind: 'loss', seat: p.seat });
        }
        return result;
      },
      *beforeReward(g, win, lose, psychic) {
        // 英雄崛起：战胜角色得 1 点命运（不论选哪项奖励）
        if (g.s.ending === 'end_a_hero_rises') {
          g.log(`${win.name} 英名远扬`, { seat: win.seat });
          g.gainFate(win, 1);
        }
        // 炼狱之矛 / 火域之鞭：记下这场的胜负双方，选择夺命后在 afterVictory 里结算
        g.s.ext.pvpReward = { w: win.seat, l: lose.seat, psychic };
        // 喀新风弯刀：攻击方在战斗中战胜角色，遭遇结束后可以移动 1 格（见 afterPvp）
        if (!psychic && win.seat === g.s.active && shamshirReady(g, win)) g.s.ext.pvpWin = win.seat;
        // 军阀：战斗中击败角色，额外把他的 1 名随从征召过来
        const fols = lose.followers.filter(takeableFol);
        if (!psychic && isChar(win, 'warlord') && fols.length) {
          const v = yield* g.ask(win.seat, 'choice', `军阀：要不要把 ${lose.name} 的 1 名随从征召过来？`, [{ v: 'no', label: '不必', rate: 0 }, ...fols.map((f) => ({ v: String(f.uid), label: `征召【${cardName(f.id)}】`, rate: 0.4 }))], { resp: { def: 'no', src: 'char:warlord' } });
          const f = fols.find((x) => String(x.uid) === v);
          // 这也是“拿走”：守财奴之握可以抵消
          if (f && !(yield* g.takeBlocked(win, lose, f))) {
            lose.followers = lose.followers.filter((x) => x !== f);
            conscript(g, win, f);
            yield* g.fixObjects(lose);
            yield* g.fixSpells(lose);
          }
        }
        return false;
      },
      // 烈焰王冠（L33）：戴冠者掷骰移动途经有别的角色的格子时可以停下（同寻宝人）……
      moreDests(g, p, steps) {
        if (g.s.ext.flameCrown !== p.seat || steps <= 1) return [];
        const out: Dest[] = [];
        for (let k = 1; k < steps; k++) {
          for (const d of destinations(p.space, k, false, barriers(g), g.s.options.packs, undefined, false, mustStop(g, p))) if (!d.portal && g.others(p).some((q) => q.space === d.space)) out.push(d);
        }
        return out;
      },
      // ……进入有别的角色的格子、结束移动时，可以把王冠交给该格的另一名角色（之后照常遭遇）
      *afterMove(g, p) {
        if (g.s.ext.flameCrown !== p.seat || !alive(p)) return;
        const here = g.others(p).filter((q) => q.space === p.space);
        if (!here.length) return;
        const v = yield* g.ask(p.seat, 'choice', '烈焰王冠：要不要把王冠交给这一格的另一名角色？', [
          { v: 'keep', label: '留着', rate: -1 },
          ...here.map((q) => ({ v: String(q.seat), label: `交给 ${q.name}`, rate: 1 + (q.lives <= 1 ? 0.2 : 0) })),
        ], { spaces: [p.space], resp: { def: 'keep', src: 'end_crown_of_flame' } });
        if (v === 'keep') return;
        const q = g.p(Number(v));
        g.s.ext.flameCrown = q.seat;
        g.log(`${p.name} 把烈焰王冠交给了 ${q.name}`, { kind: 'warn', seat: p.seat });
      },
      *afterPvp(g, a, b) {
        // 喀新风弯刀：战斗中战胜角色后移动 1 格并遭遇（遭遇角色之后回合本该结束，这里就地结算新格）
        if (g.s.ext.pvpWin === a.seat) {
          delete g.s.ext.pvpWin;
          try {
            if (yield* shamshirMove(g, a)) yield* encounterPhase(g, a);
          } catch (e) {
            if (!(e instanceof EndTurn)) throw e;
          }
        }
      },
      *onDeath(g, p) {
        // 烈焰王冠：戴冠者被杀，王冠交给左边的人
        if (g.s.ext.flameCrown === p.seat) {
          const n = g.s.players.length;
          for (let k = 1; k < n; k++) {
            const q = g.p((p.seat + k) % n);
            if (alive(q)) {
              g.s.ext.flameCrown = q.seat;
              break;
            }
          }
        }
        const old = p.followers.find((f) => f.id === 'old_man_of_the_sea');
        if (old) old.held = [];
        // 被征召的随从：原牌留在格上
        p.followers = p.followers.map((f) => (f.id === FIRELANDS_CONSCRIPT.id && f.on?.length ? f.on[0] : f));
      },
      *spaceVisit(g, p, kind) {
        if (!on(g)) return;
        // 伪装术：遭遇礼拜堂 / 墓地之前可以换个阵营
        if (disguised(g, p) && (kind === 'chapel' || kind === 'graveyard')) {
          const want = kind === 'chapel' ? 'good' : 'evil';
          const v = yield* g.ask(p.seat, 'choice', `伪装术：用什么阵营拜访${kind === 'chapel' ? '礼拜堂' : '墓地'}？`, (['good', 'neutral', 'evil'] as const).map((a) => ({ v: a, label: a === p.align ? `保持${ALIGN_ZH[a]}` : `伪装成${ALIGN_ZH[a]}`, rate: a === want ? 0.5 : a === 'neutral' ? 0.1 : -0.5 })), { resp: { def: p.align, src: 'disguise' } });
          if (v !== p.align) disguiseAlign(g, p, v as Player['align']);
        }
        // 烈焰宝珠：要抽牌时可以多抽 1 张；受缚伊夫利特：不抽牌时在这里问（要抽牌的话抽完再问）
        const sp = spaceAt(g.s, p.space);
        const draws = !!sp.draw && g.s.spaces[p.space].cards.length < sp.draw;
        if (draws) yield* orbAsk(g, p);
        else yield* boundIfrit(g, p);
        // 海老人：拜访酒馆时可以甩掉他，并拿回压在他身上的属性
        const old = p.followers.find((f) => f.id === 'old_man_of_the_sea');
        if (old && kind === 'tavern' && (yield* g.yesNo(p.seat, '要不要在酒馆甩掉海老人？', '甩掉', '留着', [1, -1], { resp: { src: 'old_man_of_the_sea' } }))) {
          for (const h of old.held ?? []) {
            if (h === 'str') g.gainStr(p, 1);
            else yield* g.gainCraft(p, 1);
          }
          old.held = [];
          yield* g.loseFollower(p, old, '甩掉海老人');
        }
        // 饰品停放处：付代价取回
        for (const [id, home] of Object.entries(FIRELANDS_TRINKET_HOME)) {
          if (kind !== home) continue;
          const st = g.s.spaces[p.space];
          const c = st.cards.find((x) => x.id === id && x.jailed);
          if (!c) continue;
          const cost = id === 'suleimans_seal' || id === 'seeds_of_paradise' ? 'fate' : 'gold';
          if ((cost === 'fate' ? p.fate : p.gold) < 1 || !(yield* g.yesNo(p.seat, `要不要取回【${cardName(id)}】？（付 1 ${cost === 'fate' ? '点命运' : '金币'}）`, '取回', '不要', [0.3, 0], { resp: { src: id } }))) continue;
          if (cost === 'fate') p.fate--;
          else g.loseGold(p, 1);
          st.cards = st.cards.filter((x) => x !== c);
          c.jailed = false;
          yield* g.give(p, c);
        }
      },
      *beforeFight(g, p, c) {
        const sub = CARD[c.id]?.sub;
        // 苏莱曼封印：自动击败灵体或元素
        const seal = p.objects.find((o) => o.id === 'suleimans_seal');
        if (seal && magicUsable(g.s, {}, p) && (sub === 'spirit' || sub === 'elemental') && (yield* g.yesNo(p.seat, `苏莱曼封印：要不要直接击败【${cardName(c.id)}】？`, '封印', '战斗', [0.6, 0], { resp: { src: 'suleimans_seal' } }))) {
          removeAt(g, p.space, c);
          p.trophies.push(c);
          parkTrinket(g, p, seal);
          return 'skip';
        }
        // 塔维兹护身符：元素不会主动攻击
        if (sub === 'elemental' && hasObj(p, 'taweez_amulet') && !(yield* g.yesNo(p.seat, `【${cardName(c.id)}】不会攻击你：要不要攻击它？`, '攻击', '不理它', [enemyValue(c) < strength(g.s, p, { battle: true }) ? 0.3 : -0.3, 0]))) return 'skip';
        // 黄铜瓶：把灵体或元素收进瓶里
        const bottle = p.objects.find((o) => o.id === 'brass_bottle' && !o.on?.length);
        if (bottle && magicUsable(g.s, {}, p) && (sub === 'spirit' || sub === 'elemental') && (yield* g.yesNo(p.seat, `黄铜瓶：要不要把【${cardName(c.id)}】收进瓶里？`, '收进去', '战斗', [0.4, 0], { resp: { src: 'brass_bottle' } }))) {
          removeAt(g, p.space, c);
          bottle.on = [c];
          return 'skip';
        }
      },
      fightMenu(g, p, psychic, vs, tags, ctx) {
        const opts: Option[] = [];
        if (!vs) return opts;
        // 伪装术：回避任何生物或角色（内域、不能回避的战斗除外；攻击方不需要回避）
        const foe = 'seat' in vs ? null : (vs as Foe);
        const canEvade = !['inner', 'crown'].includes(regionOf(p.space)) && !ctx?.noEvade && !foe?.inner && !foe?.rule?.noEvade && (!!foe || p.seat !== g.s.active);
        if (canEvade) {
          const mine = psychic ? craft(g.s, p, { psychic: true }) : strength(g.s, p, { battle: true });
          const theirs = foe ? foe.value : psychic ? craft(g.s, vs as Player, { psychic: true }) : strength(g.s, vs as Player, { battle: true });
          const rate = theirs > mine ? 0.6 : -0.3;
          if (disguised(g, p)) opts.push({ v: 'fl:disguise', label: '回避（伪装术）', rate });
          else if (g.castable(p, 'disguise') && canCastNow(g, p) && !ctx?.glade) opts.push({ v: 'fl:disguise', label: '施放【伪装术】回避', rate: rate - 0.2, uses: 'spell' });
        }
        // 黄铜瓶：法术弃牌堆顶是战斗法术时，弃掉瓶中的敌人来施放
        const bottle = p.objects.find((o) => o.id === 'brass_bottle' && o.on?.length);
        const top = g.s.spellDiscard[g.s.spellDiscard.length - 1];
        if (bottle && top && magicUsable(g.s, ctx, p) && !tags.includes('bottle') && bottleCanCast(g, p)) {
          const def = REG.spell[top];
          const ok = top === 'psionic_blast' ? !psychic : !!def?.battle && def.when.includes('battle') && (!def.usable || def.usable(g, p, vs)) && !(ctx?.noProxy && def.proxy);
          if (ok) opts.push({ v: 'fl:bottle', label: `黄铜瓶：弃掉瓶中的【${cardName(bottle.on![0].id)}】，施放【${cardName(top)}】`, rate: def?.rate ?? 0.2, uses: 'object' });
        }
        return opts;
      },
      evadeMenu(g, b, a) {
        // 伪装术：被偷窃、蛊惑等能力针对时也可以回避（谕令王冠上不行）
        if (!on(g) || ['inner', 'crown'].includes(regionOf(b.space))) return [];
        if (disguised(g, b)) return [{ v: 'fl:dodge', label: '回避（伪装术）', rate: 0.5 }];
        if (g.castable(b, 'disguise') && canCastNow(g, b)) return [{ v: 'fl:dodge', label: '施放【伪装术】回避', rate: 0.2 }];
        void a;
        return [];
      },
      *evadeAction(g, b, a, v) {
        if (v !== 'fl:dodge') return null;
        if (!disguised(g, b)) {
          if (!(yield* castSpell(g, b, g.castable(b, 'disguise')!))) return false;
          disguise(g, b);
        }
        return true;
      },
      *fightAction(g, p, v, psychic, vs, tags) {
        if (v === 'fl:disguise') {
          if (!disguised(g, p)) {
            const c = g.castable(p, 'disguise')!;
            if (!(yield* castSpell(g, p, c))) return {};
            disguise(g, p);
          }
          return { evade: true };
        }
        if (v === 'fl:bottle') {
          tags.push('bottle');
          const bottle = p.objects.find((o) => o.id === 'brass_bottle' && o.on?.length)!;
          const id = bottleRelease(g, p, bottle);
          const c = g.inst(id);
          p.castMax++;
          try {
            if (!(yield* castSpell(g, p, c))) return {};
            if (id === 'psionic_blast') return { extra: craftValue(p) };
            const r = yield* REG.spell[id].battle!(g, p, c, vs!, {});
            return { extra: r?.extra, result: r?.result, proxy: r?.proxy };
          } finally {
            burnCastSpell(g, id);
          }
        }
        void psychic;
        return null;
      },
      extraDraw(g, p) {
        return g.s.ext.orbFlames === p.seat ? 1 : 0;
      },
      *afterDraw(g, p, drawn) {
        if (!on(g)) return;
        const st = g.s.spaces[p.space];
        const here = () => drawn.filter((c) => st.cards.includes(c));
        // 烈焰宝珠：多抽了 1 张，要焚毁其中 1 张（若能）
        if (g.s.ext.orbFlames === p.seat) {
          delete g.s.ext.orbFlames;
          const list = here().filter((c) => !isFireproof(c.id));
          if (list.length) {
            const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(p.seat, 'choice', '烈焰宝珠：焚毁哪一张？', list.map((c) => ({ v: String(c.uid), label: `焚毁【${cardName(c.id)}】`, rate: threat(g, p, c) })));
            const c = list.find((x) => String(x.uid) === v)!;
            if (burn(g, c)) removeAt(g, p.space, c);
          }
        }
        // 伊夫利特酋长：抽到伊夫利特敌人，就在离酋长最近的无火格放火
        for (const c of here()) {
          if (!IFRIT.has(c.id)) continue;
          const sheikh = Object.entries(g.s.spaces).find(([, x]) => x.cards.some((e) => e.id === 'ifrit_sheikh' && !e.jailed))?.[0];
          if (!sheikh) break;
          const cands = nearestNoFire(g, sheikh).filter((x) => !['inner', 'crown'].includes(SPACE[x].region));
          if (cands.length) placeFire(g, yield* pickSpace(g, p, cands, '伊夫利特酋长：在哪一格放火域标记？'));
        }
        // 烈焰诅咒：抽到的牌全部焚毁
        if (cursed(g, p)) for (const c of here()) if (burn(g, c)) removeAt(g, p.space, c);
        // 受缚伊夫利特：抽完牌、遭遇之前
        yield* boundIfrit(g, p);
      },
      // 烈焰诅咒：卡牌效果抽到的牌、抽到的法术也都焚毁
      drewCard(g, p, c) {
        return on(g) && cursed(g, p) && burn(g, c, p);
      },
      *afterGainSpell(g, p, n, got) {
        if (!on(g) || !cursed(g, p)) return;
        for (const c of got) if (p.spells.includes(c) && burn(g, c, p)) p.spells = p.spells.filter((x) => x !== c);
      },
      *beforeGain(g, p, c) {
        // 烈焰诅咒：获得的随从和物品都焚毁
        if (cursed(g, p) && ['object', 'magic', 'follower'].includes(CARD[c.id]?.type) && burn(g, c, p)) return false;
        return true;
      },
      *landOverride(g, p) {
        if (!on(g) || g.s.active !== p.seat) return false;
        // 烈焰诅咒：结束移动时在脚下放火
        const cf = g.s.ext.curseFlame as { seat: number; turn: number; fired: boolean } | undefined;
        if (cf && cursed(g, p) && !cf.fired) {
          cf.fired = true;
          placeFire(g, p.space);
        }
        // 乐园之种：移动之后可以在脚下放 1 张树林地形（每回合问一次）
        const seeds = p.objects.find((o) => o.id === 'seeds_of_paradise');
        if (seeds && terrainOk(g, p.space) && g.s.ext[`seeds${p.seat}`] !== g.s.turn) {
          g.s.ext[`seeds${p.seat}`] = g.s.turn;
          const kind = spaceAt(g.s, p.space).kind;
          const bad = ['desert', 'crags', 'forest', 'chasm', 'black_knight'].includes(kind) || (p.align === 'good' && kind === 'graveyard') || (p.align === 'evil' && kind === 'chapel');
          if ((yield* g.yesNo(p.seat, `乐园之种：要不要把${spaceName(p.space)}变成树林？（之后种子回到森林）`, '播种', '不种', [bad ? 0.4 : -0.3, 0], { resp: { src: 'seeds_of_paradise' } })) && (yield* placeTerrain(g, p, p.space, ['woods']))) parkTrinket(g, p, seeds);
        }
        return false;
      },
      *adjustRoll(g, p, dice, why, rate, fight) {
        // 神灯：花灯上的 1 点命运，把 1 颗骰子改成任意点数（有估值的掷骰、移动骰才问）
        // 战斗中对手禁止用物品（克雷尔）时，神灯、弯刀都不能用
        const r = foeRule(fight?.vs);
        const lamp = banned(r, 'object') ? undefined : p.objects.find((o) => o.id === 'magic_lamp' && (o.n ?? 0) > 0);
        if (lamp && magicUsable(g.s, {}, p) && dice.length && (rate ? !isBest(dice, rate) : why === '移动')) {
          const opts: Option[] = [{ v: 'keep', label: '不用神灯', rate: rate ? rate(dice) : 0 }];
          const seen = new Set<number>();
          dice.forEach((d, i) => {
            if (seen.has(d)) return;
            seen.add(d);
            for (let f = 6; f >= 1; f--) if (f !== d) {
              const alt = dice.map((x, j) => (j === i ? f : x));
              opts.push({ v: `${i}:${f}`, label: dice.length > 1 ? `把 ${d} 改成 ${f}` : `改成 ${f}`, rate: rate ? rate(alt) - 0.15 : -0.1 });
            }
          });
          const v = yield* g.ask(p.seat, 'choice', `神灯（灯上还有 ${lamp.n} 点命运）：${why}掷出了 ${dice.join('、')}，要不要改一颗骰子？`, opts, { resp: { def: 'keep', src: 'magic_lamp', stakes: rate ? undefined : 'blind' } });
          if (v !== 'keep') {
            const [i, f] = v.split(':').map(Number);
            dice[i] = f;
            lamp.n = (lamp.n ?? 1) - 1;
            g.log(`${p.name} 向神灯许愿，把骰子改成了 ${f}`, { kind: 'roll', seat: p.seat, dice: [...dice] });
            if (lamp.n <= 0) yield* passLamp(g, p, lamp);
          }
        }
        // 弯刀：攻击骰掷出 6 时结果再 +2（总是有利，自动加上）
        if (fight && !fight.psychic && dice.includes(6) && scimitarInUse(g, p) && !banned(r, 'weapon')) {
          dice[dice.indexOf(6)] = 8;
          g.log(`弯刀：${p.name} 的攻击骰掷出 6，结果再 +2`, { seat: p.seat });
        }
      },
      *afterKill(g, p, killed, psychic) {
        // 战后移动只在自己的回合、内域以外、战斗（不是灵能战斗）中
        if (psychic || g.s.active !== p.seat || !alive(p) || ['inner', 'crown'].includes(regionOf(p.space))) return;
        // 苦行僧：杀死敌人并取作战利品后，移动等于其力量的格数
        const n = Math.max(0, ...killed.filter((c) => p.trophies.includes(c)).map((c) => CARD[c.id]?.str ?? 0));
        if (isChar(p, 'dervish') && n > 0) {
          const dests = walkDests(g, p, n);
          if (dests.length && (yield* g.yesNo(p.seat, `苦行僧：要不要乘胜移动 ${n} 格，遭遇落脚的格子？`, '移动', '留下', [0.2, 0], { resp: { src: 'char:dervish' } }))) {
            g.moveTo(p, yield* pickSpace(g, p, dests, `移动 ${n} 格，去哪一格？`), '乘胜来');
            throw new Moved(true);
          }
        }
        if (yield* shamshirMove(g, p)) throw new Moved(true);
      },
      *saveLife(g, p, why, opts) {
        // 战斗落败时对手禁止用随从（布卡）：征召随从、忠诚维齐尔都不能用
        if (banned(opts?.rule, 'follower')) return false;
        // 军阀：弃掉 1 名被征召的随从，防止这次失去生命（被征召的随从都一样，弃哪个都行）
        const cs = p.followers.filter((f) => f.id === FIRELANDS_CONSCRIPT.id);
        if (isChar(p, 'warlord') && cs.length && (yield* g.yesNo(p.seat, '军阀：要不要弃掉 1 名被征召的随从，保住这条生命？', '弃掉随从', '不用', [p.lives <= 2 ? 1 : 0.4, 0], { resp: { src: 'char:warlord', stakes: lifeStakes(p) } }))) {
          yield* g.loseFollower(p, cs[0], '军阀');
          g.log(`一名被征召的随从替 ${p.name} 挡下了伤害`, { seat: p.seat });
          return true;
        }
        // 忠诚维齐尔：即将失去最后 1 条生命时，可以改为失去 1 点技巧（技巧不会低于印刷值，没有技巧标记就不行）
        if (p.lives === 1 && p.craft > 0 && p.toad === 0 && hasFol(p, 'loyal_vizier') && (yield* g.yesNo(p.seat, '忠诚维齐尔：要不要改成失去 1 点技巧，保住最后 1 条生命？', '失去 1 点技巧', '不用', [1, 0], { resp: { src: 'loyal_vizier', stakes: 'high' } }))) {
          yield* g.loseCraft(p, 1);
          return true;
        }
        return false;
      },
      *forcedFollower(g, p, c) {
        // 军阀：遭遇必须收下的随从（老妖婆、骚灵……）时也可以征召，无视它的文字
        if (!on(g) || !isChar(p, 'warlord')) return false;
        const bad = ['cursed_by_a_hag', 'poltergeist'].includes(c.id);
        // 核心已把牌从格上拿起：询问期间先放回原格（标成被囚禁，不遭遇、不能拿），问完再拿起，免得牌悬空
        const st = g.s.spaces[p.space];
        const was = c.jailed;
        c.jailed = true;
        st.cards.push(c);
        const yes = yield* g.yesNo(p.seat, `军阀：要不要把【${cardName(c.id)}】征召为随从？（无视它的文字）`, '征召', '照常收下', [bad ? 0.9 : 0.3, 0], { card: c.id, resp: { src: 'char:warlord' } });
        st.cards = st.cards.filter((x) => x !== c);
        c.jailed = was;
        if (!yes) return false;
        conscript(g, p, c);
        return true;
      },
      pickupMenu(g, p, items) {
        // 军阀：遭遇随从时可以征召它（即使通常不能拿）
        if (!isChar(p, 'warlord')) return [];
        return items.filter((c) => CARD[c.id]?.type === 'follower' && takeableFol(c)).map((c) => ({ v: 'fl:conscript:' + c.uid, label: `征召【${cardName(c.id)}】（视作“战斗中力量 +1”）`, rate: canOwn(p, c.id) ? 0.3 : 0.5 }));
      },
      *pickupAction(g, p, v) {
        if (!v.startsWith('fl:conscript:')) return false;
        const st = g.s.spaces[p.space];
        const c = st.cards.find((x) => String(x.uid) === v.slice(13));
        if (!c) return true;
        st.cards = st.cards.filter((x) => x !== c);
        conscript(g, p, c);
        return true;
      },
      mayCast(g, p) {
        // 伊夫利特女术士：施法前要焚毁另一个法术，没有就不能施法
        return !sorceressNear(g, p) || p.spells.length >= 2;
      },
      *beforeCast(g, p, c) {
        if (!sorceressNear(g, p)) return;
        const others = p.spells.filter((x) => x !== c);
        if (others.length) {
          const v = others.length === 1 ? String(others[0].uid) : yield* g.ask(p.seat, 'drop', '伊夫利特女术士：施法前要先焚毁你的另 1 个法术，焚毁哪个？', others.map((x) => ({ v: String(x.uid), label: `焚毁【${cardName(x.id)}】` })));
          const o = others.find((x) => String(x.uid) === v)!;
          p.spells = p.spells.filter((x) => x !== o);
          if (!burn(g, o, p)) g.discard(o);
        }
        const top = g.s.spellDeck.pop();
        if (top) {
          burnt(g).push(top);
          g.log(`伊夫利特女术士焚毁了法术牌堆顶的【${cardName(top)}】`, { kind: 'loss', card: top });
        }
      },
      *spellTargeted(g, caster, target, id) {
        return yield* jinBind(g, caster, target, id);
      },
      counterSpell(g, q) {
        return g.castable(q, 'spell_scorch');
      },
      *afterCounter(g, caster, by, id) {
        // 焚咒术：被抵消的法术焚毁（不进弃牌堆）
        if (by.id === 'spell_scorch' && id) burnCastSpell(g, id);
      },
      *spaceOverride(g, p) {
        return yield* nomadDraw(g, p);
      },
      *beforePlace(g, p, c) {
        // 游牧民：可以忽略地点牌
        if (!isChar(p, 'nomad')) return false;
        const bad = ['lava_pools', 'city_of_the_ifrit'].includes(c.id);
        return yield* g.yesNo(p.seat, `游牧民：要不要忽略地点【${cardName(c.id)}】？`, '忽略', '遭遇', [bad ? 0.6 : -0.2, 0], { resp: { src: 'char:nomad' } });
      },
    },
  ],
});

/** 饰品用过之后停放到指定格（神殿 / 森林 / 城市 / 村庄），付代价可以取回；那一格不在版图上就弃掉 */
function parkTrinket(g: Game, p: Player, o: CardInst) {
  p.objects = p.objects.filter((x) => x !== o);
  const home = liveSpaceOfKind(g, FIRELANDS_TRINKET_HOME[o.id]);
  if (!home) return void g.discard(o);
  o.jailed = true;
  g.s.spaces[home].cards.push(o);
  g.log(`【${cardName(o.id)}】回到了${spaceName(home)}`, { card: o.id });
}

// ---------- 小工具 ----------

/** 让角色从自己的法术里挑 1 个（弃掉 / 焚毁用）；AI 挑估值最低的 */
function* pickOwnSpell(g: Game, p: Player, prompt: string): Gen<CardInst> {
  if (p.spells.length === 1) return p.spells[0];
  const v = yield* g.ask(p.seat, 'drop', prompt, p.spells.map((c) => ({ v: String(c.uid), label: cardName(c.id), rate: -(REG.spell[c.id]?.rate ?? 0) })));
  return p.spells.find((c) => String(c.uid) === v) ?? p.spells[0];
}

/** 名字中带“伊夫利特”的敌人（酋长、斗篷判断用） */
const IFRIT = new Set(FIRELANDS_IFRIT_ENEMIES);
/** 能被拿走 / 焚毁的普通随从（复活、魅惑、被征召的随从和老妖婆、骚灵除外） */
const takeableFol = (f: CardInst) => !f.raised && !f.charmed && f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist';
/** 焚毁时按物品还是其他牌判断防火（寒冬之油只管物品） */
const objKind = (c: CardInst) => (['object', 'magic'].includes(CARD[c.id]?.type) ? 'object' : 'other');
/** 左边（下一个座位）的在场角色 */
function leftOf(g: Game, p: Player): Player | null {
  const n = g.s.players.length;
  for (let k = 1; k < n; k++) {
    const q = g.p((p.seat + k) % n);
    if (alive(q)) return q;
  }
  return null;
}
/** AI 用：这张牌有多想焚毁（越大越想） */
function threat(g: Game, p: Player, c: CardInst): number {
  const d = CARD[c.id];
  if (!d) return 0;
  if (d.type === 'enemy') return (enemyValue(c) - (d.sub === 'spirit' ? craft(g.s, p) : strength(g.s, p, { battle: true }))) / 4 + 0.2;
  if (['object', 'magic', 'follower'].includes(d.type)) return -0.5;
  return d.type === 'event' ? 0.1 : -0.1;
}
/** 另一个与某格同名的格子（魔法地图；地形牌覆盖后按地形的名字算） */
const sameName = (g: Game, sp: string) => Object.keys(g.s.spaces).filter((x) => x !== sp && !['inner', 'crown'].includes(SPACE[x].region) && spaceAt(g.s, x).name === spaceAt(g.s, sp).name);
/** 内域以外、按骰子正常走 n 格能到的格子（战后移动：不经哨兵桥、不开威能之门） */
function walkDests(g: Game, p: Player, n: number): string[] {
  return destinations(p.space, n, false, barriers(g), g.s.options.packs, undefined, false, mustStop(g, p))
    .filter((d) => d.via === 'walk' && !d.portal && REG.hooks.every((h) => h.moveFilter?.(g, p, d) ?? true))
    .map((d) => d.space);
}
/** AI 用：所在格还有东西可拿时，别急着走 */
const lootHere = (g: Game, p: Player) => g.s.spaces[p.space].gold > 0 || g.s.spaces[p.space].cards.some((c) => !c.jailed && ['object', 'magic', 'follower'].includes(CARD[c.id]?.type));

// ---------- 法术 ----------

/** 灼热好奇：看冒险牌堆顶 5 张，焚毁 3 张，其余按任意顺序放回 */
function* curiosity(g: Game, p: Player): Gen {
  const deck = g.s.adventure;
  // 从牌堆顶往下；先选好再动牌堆（不让牌悬空）
  const top = deck.slice(-5).reverse();
  if (!top.length) return;
  g.log(`灼热好奇：冒险牌堆顶的 ${top.length} 张是 ${top.map((x) => `【${cardName(x)}】`).join('、')}`, { to: p.seat });
  const left = top.map((id, i) => ({ id, i }));
  const rate = (id: string) => (CARD[id]?.type === 'enemy' ? 0.3 : ['object', 'magic', 'follower'].includes(CARD[id]?.type) ? -0.3 : 0);
  const gone: string[] = [];
  for (let k = 0; k < 3; k++) {
    const can = left.filter((x) => !isFireproof(x.id));
    if (!can.length) break;
    const v = can.length === 1 ? String(can[0].i) : yield* g.ask(p.seat, 'choice', `灼热好奇：焚毁哪一张？（第 ${k + 1} 张，共 3 张）`, can.map((x) => ({ v: String(x.i), label: `焚毁【${cardName(x.id)}】`, rate: rate(x.id) })));
    const hit = left.find((x) => String(x.i) === v)!;
    left.splice(left.indexOf(hit), 1);
    gone.push(hit.id);
  }
  // 其余按任意顺序放回牌堆顶（order[0] 在最上面）
  const order: string[] = [];
  while (left.length > 1) {
    const v = yield* g.ask(p.seat, 'choice', `灼热好奇：哪张放在${order.length ? `第 ${order.length + 1} 张` : '最上面'}？`, left.map((x) => ({ v: String(x.i), label: `【${cardName(x.id)}】`, rate: -rate(x.id) })));
    const x = left.find((y) => String(y.i) === v)!;
    left.splice(left.indexOf(x), 1);
    order.push(x.id);
  }
  order.push(...left.map((x) => x.id));
  deck.splice(deck.length - top.length, top.length);
  deck.push(...order.reverse());
  for (const id of gone) {
    burnt(g).push(id);
    if (CARD[id]?.type === 'enemy') bumpShapeshifter(g);
  }
  if (gone.length) g.log(`冒险牌堆顶的 ${gone.length} 张牌被焚毁了`, { kind: 'warn' });
}

/** 伪装术：本回合有效（记下原来的阵营，回合结束时恢复） */
const disguised = (g: Game, p: Player) => (g.s.ext[`disguise${p.seat}`] as { turn: number } | undefined)?.turn === g.s.turn;
function disguise(g: Game, p: Player) {
  const k = `disguise${p.seat}`;
  const d = g.s.ext[k] as { turn: number; align: Player['align'] } | undefined;
  g.s.ext[k] = { turn: g.s.turn, align: d?.align ?? p.align };
  g.log(`${p.name} 换上了伪装：本回合可以回避任何生物或角色，也可以随意改变阵营`, { seat: p.seat });
}
/** 伪装期间改变阵营：不受“每回合一次”限制；阵营不允许的物品照样要丢下 */
function disguiseAlign(g: Game, p: Player, a: Player['align']) {
  if (p.align === a) return;
  p.align = a;
  g.log(`${p.name} 伪装成了${ALIGN_ZH[a]}阵营`, { kind: 'warn', seat: p.seat });
  for (const o of [...p.objects]) if (!canOwn(p, o.id)) g.ditch(p, o);
}

/** 焚咒术：迫使一名角色随机焚毁 1 个法术 */
function* scorchRandom(g: Game, t: Player, fetch = true): Gen {
  if (!t.spells.length) return;
  yield* fireWard(g, t, 'other');
  if (!t.spells.length) return;
  const s = t.spells[g.rand(t.spells.length)];
  if (fetch && (yield* g.fetchSave(t, `焚毁法术【${cardName(s.id)}】`, cardWorth(s)))) return;
  if (!burn(g, s, t)) return void g.log(`${t.name} 的法术不怕火`, { seat: t.seat });
  t.spells = t.spells.filter((x) => x !== s);
}
/** 刚施放完的法术从弃牌堆移到焚毁区（焚咒术抵消的法术、黄铜瓶放出的法术） */
function burnCastSpell(g: Game, id: string) {
  const i = g.s.spellDiscard.lastIndexOf(id);
  if (i < 0) return;
  g.s.spellDiscard.splice(i, 1);
  burnt(g).push(id);
  g.log(`【${cardName(id)}】被焚毁了`, { kind: 'loss', card: id });
}

/** 苏莱曼之令：本区域正面朝上的灵体或元素 */
function commandTargets(g: Game, p: Player): { sp: string; e: CardInst }[] {
  const region = regionOf(p.space);
  const out: { sp: string; e: CardInst }[] = [];
  for (const [sp, st] of Object.entries(g.s.spaces)) if (SPACE[sp].region === region) for (const e of st.cards) {
    if (!e.jailed && CARD[e.id]?.type === 'enemy' && (CARD[e.id].sub === 'spirit' || CARD[e.id].sub === 'elemental')) out.push({ sp, e });
  }
  return out;
}

/** 燎原大火：焚毁本区域 1 张正面朝上的冒险牌，或本区域另一名角色的 1 名随从 / 1 件物品 */
function* conflagration(g: Game, p: Player, c: CardInst): Gen {
  const region = regionOf(p.space);
  const opts: Option[] = [{ v: 'no', label: '不施放', rate: 0 }];
  const hits = new Map<string, { sp?: string; card: CardInst; owner?: Player }>();
  for (const [sp, st] of Object.entries(g.s.spaces)) if (SPACE[sp].region === region) for (const x of st.cards) {
    if (x.jailed || CARD[x.id]?.deck !== 'adventure' || isFireproof(x.id)) continue;
    hits.set(String(x.uid), { sp, card: x });
    opts.push({ v: String(x.uid), label: `焚毁${spaceName(sp)}的【${cardName(x.id)}】`, rate: CARD[x.id].type === 'enemy' ? 0.05 : -0.2 });
  }
  for (const q of g.others(p)) if (regionOf(q.space) === region && !spellImmune(g.s, q)) for (const x of [...q.objects, ...q.followers.filter(takeableFol)]) {
    if (isFireproof(x.id) || ownerProof(g, q, objKind(x))) continue;
    hits.set(String(x.uid), { card: x, owner: q });
    opts.push({ v: String(x.uid), label: `焚毁 ${q.name} 的【${cardName(x.id)}】`, rate: kindOf(x.id) === 'talisman' ? 0.8 : CARD[x.id].type === 'magic' ? 0.4 : 0.25 });
  }
  if (opts.length === 1) return;
  const t = hits.get(yield* g.ask(p.seat, 'spell', '掷完移动骰了：移动前要不要施放【燎原大火】？', opts, { resp: { def: 'no', src: 'conflagration' } }));
  if (!t || !(yield* castSpell(g, p, c, false, t.owner))) return;
  // 被反射：改为焚毁施法者自己的 1 件物品或 1 名随从
  if (t.owner && takeReflected(g)) return void (yield* burnOwn(g, p, ['object', 'follower'], '【燎原大火】被反射：焚毁你的哪件物品或哪名随从？'));
  if (t.sp) {
    if (g.s.spaces[t.sp].cards.includes(t.card) && burn(g, t.card)) removeAt(g, t.sp, t.card);
    return;
  }
  const q = t.owner!;
  yield* fireWard(g, q, ['object', 'magic'].includes(CARD[t.card.id]?.type) ? 'object' : 'other');
  if (!q.objects.includes(t.card) && !q.followers.includes(t.card)) return;
  if (ownerProof(g, q, ['object', 'magic'].includes(CARD[t.card.id]?.type) ? 'object' : 'other')) return void g.log(`${q.name} 的牌不怕火`, { seat: q.seat });
  if (yield* g.fetchSave(q, `被燎原大火焚毁【${cardName(t.card.id)}】`, cardWorth(t.card))) return;
  q.objects = q.objects.filter((x) => x !== t.card);
  q.followers = q.followers.filter((x) => x !== t.card);
  burn(g, t.card, q);
  yield* g.fixObjects(q);
  yield* g.fixSpells(q);
}

/** 烈火报复：焚毁自己的全部法术、物品、随从，再焚毁击败你的敌人（或让击败你的角色失 2 命并焚毁 3 张牌） */
function* retribution(g: Game, p: Player, vs: Foe | Player): Gen {
  for (const c of [...p.spells, ...p.objects, ...p.followers]) {
    if (!burn(g, c, p)) continue;
    p.spells = p.spells.filter((x) => x !== c);
    p.objects = p.objects.filter((x) => x !== c);
    p.followers = p.followers.filter((x) => x !== c);
  }
  yield* g.fixSpells(p);
  if (!('seat' in vs)) {
    for (const c of vs.cards ?? []) if (g.s.spaces[p.space].cards.includes(c) && burn(g, c)) removeAt(g, p.space, c);
    return;
  }
  const q = vs as Player;
  yield* fireWard(g, q, 'other');
  // 生魂替身：焚毁物品、随从、法术和失去 2 条生命是同一个效果，问一次
  if (yield* g.fetchSave(q, '被烈火报复焚毁物品、随从、法术各 1 张并失去 2 条生命', 6)) return;
  // 由你选他的 1 件物品和 1 名随从，再随机 1 个法术
  const objs = q.objects.filter((o) => !isFireproof(o.id) && !ownerProof(g, q, 'object'));
  if (objs.length) {
    const v = objs.length === 1 ? String(objs[0].uid) : yield* g.ask(p.seat, 'target', `烈火报复：焚毁 ${q.name} 的哪件物品？`, objs.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: kindOf(o.id) === 'talisman' ? 1 : itemValue(g, q, o) })));
    const o = objs.find((x) => String(x.uid) === v)!;
    q.objects = q.objects.filter((x) => x !== o);
    burn(g, o, q);
  }
  const fols = q.followers.filter((f) => takeableFol(f) && !isFireproof(f.id) && !ownerProof(g, q, 'other'));
  if (fols.length) {
    const v = fols.length === 1 ? String(fols[0].uid) : yield* g.ask(p.seat, 'target', `烈火报复：焚毁 ${q.name} 的哪名随从？`, fols.map((f) => ({ v: String(f.uid), label: cardName(f.id), rate: itemValue(g, q, f) })));
    const f = fols.find((x) => String(x.uid) === v)!;
    q.followers = q.followers.filter((x) => x !== f);
    burn(g, f, q);
  }
  if (q.spells.length) yield* scorchRandom(g, q, false);
  yield* g.fixObjects(q);
  yield* g.fixSpells(q);
  yield* g.loseLife(q, 2, `${p.name} 的烈火报复`, { fetchAsked: true });
}

// ---------- 魔法物品 / 物品 ----------

/** 黄铜瓶：瓶里有敌人、法术弃牌堆顶是回合开始能施放的法术时，给出菜单项 */
function bottleOption(g: Game, p: Player, o: CardInst): Option | null {
  if (o.id !== 'brass_bottle' || !o.on?.length || !magicUsable(g.s, {}, p)) return null;
  const top = g.s.spellDiscard[g.s.spellDiscard.length - 1];
  if (!top) return null;
  // 借法术菜单判断这个法术此刻能不能施放（瓶子施法不占本回合的施法次数）
  p.spells.push({ uid: -1, id: top });
  p.castMax++;
  const opt = spellMenu(g, p, 'start').find((x) => x.v === 'cast:-1');
  p.spells.pop();
  p.castMax--;
  return opt ? { v: 'fl:bottle:' + o.uid, label: `黄铜瓶：弃掉瓶中的【${cardName(o.on[0].id)}】，施放【${cardName(top)}】`, rate: (opt.rate ?? 0) - 0.1 } : null;
}
/** 战斗中能否借黄铜瓶施法（不占施法次数，但蟾蜍、护身符、毁灭魔法照样不行） */
function bottleCanCast(g: Game, p: Player): boolean {
  p.spells.push({ uid: -1, id: 'psionic_blast' });
  p.castMax++;
  const ok = canCastNow(g, p);
  p.spells.pop();
  p.castMax--;
  return ok;
}
/** 弃掉瓶里的敌人，取出法术弃牌堆顶的法术 */
function bottleRelease(g: Game, p: Player, bottle: CardInst): string {
  const id = g.s.spellDiscard.pop()!;
  const e = bottle.on!.shift()!;
  bottle.on = undefined;
  g.discard(e);
  g.log(`${p.name} 放出了黄铜瓶里的【${cardName(e.id)}】，借它的力量施放【${cardName(id)}】`, { kind: 'card', seat: p.seat, card: id });
  return id;
}
function* bottleCast(g: Game, p: Player, uid: string): Gen<boolean | 'land' | 'end'> {
  const b = p.objects.find((o) => String(o.uid) === uid && o.on?.length);
  if (!b) return true;
  const id = bottleRelease(g, p, b);
  const c = g.inst(id);
  p.spells.push(c);
  p.castMax++;
  try {
    return (yield* castFromMenu(g, p, String(c.uid), 'start')) ?? true;
  } finally {
    p.spells = p.spells.filter((x) => x !== c);
    // 施放之后焚毁这个法术
    burnCastSpell(g, id);
  }
}

/** 骰子是否已经是最好的结果 */
const isBest = (dice: number[], rate: (d: number[]) => number) => dice.every((_, i) => [1, 2, 3, 4, 5, 6].every((f) => rate(dice.map((x, j) => (j === i ? f : x))) <= rate(dice)));
/** 神灯的命运用完：补 3 点，交给左边的角色 */
function* passLamp(g: Game, p: Player, lamp: CardInst): Gen {
  lamp.n = 3;
  p.objects = p.objects.filter((x) => x !== lamp);
  const q = leftOf(g, p);
  if (!q) return void g.discard(lamp);
  g.log(`神灯的命运用完了，灯神带着神灯去了 ${q.name} 那里`, { kind: 'warn', seat: p.seat, card: lamp.id });
  yield* g.give(q, lamp);
}
/** 弯刀是否是本场用上的武器（加成最高的一件；战士、苦行僧两件） */
function scimitarInUse(g: Game, p: Player): boolean {
  const sc = p.objects.filter((o) => o.id === 'scimitar');
  if (!sc.length || isChar(p, 'monk') || isChar(p, 'priest') || isChar(p, 'ancient_oak')) return false;
  const val = (o: CardInst) => (CARD[o.id]?.mods?.battle ?? 0) + (o.enchanted ? 1 : 0);
  const mine = Math.max(...sc.map(val));
  const better = p.objects.filter((o) => !sc.includes(o) && CARD[o.id]?.sub === 'weapon' && (CARD[o.id].type !== 'magic' || magicUsable(g.s, {}, p)) && val(o) > mine).length;
  return better < (isChar(p, 'warrior') || isChar(p, 'dervish') ? 2 : 1);
}
/** 喀新风弯刀：每回合一次，内域以外战斗获胜后可以移动 1 格 */
const shamshirReady = (g: Game, p: Player) => hasObj(p, 'shamshir_of_khamsin') && magicUsable(g.s, {}, p) && g.s.ext[`shamshir${p.seat}`] !== g.s.turn;
function* shamshirMove(g: Game, p: Player): Gen<boolean> {
  if (!shamshirReady(g, p) || !alive(p) || ['inner', 'crown'].includes(regionOf(p.space))) return false;
  const dests = walkDests(g, p, 1);
  if (!dests.length || !(yield* g.yesNo(p.seat, '喀新风弯刀：要不要乘胜移动 1 格，遭遇落脚的格子？', '移动', '留下', [lootHere(g, p) ? -0.3 : 0.1, 0], { resp: { src: 'shamshir_of_khamsin' } }))) return false;
  g.s.ext[`shamshir${p.seat}`] = g.s.turn;
  g.moveTo(p, yield* pickSpace(g, p, dests, '移动 1 格，去哪一格？'), '乘着喀新风来');
  return true;
}

/** 烈焰宝珠：抽牌格要抽牌时，可以多抽 1 张（抽完焚毁其中 1 张，见 afterDraw） */
function* orbAsk(g: Game, p: Player): Gen {
  if (!hasObj(p, 'orb_of_flames') || !magicUsable(g.s, {}, p) || g.s.ext.orbFlames === p.seat) return;
  if (yield* g.yesNo(p.seat, '烈焰宝珠：要不要多抽 1 张牌？（抽完要焚毁其中 1 张）', '多抽', '不抽', [0.1, 0], { resp: { src: 'orb_of_flames' } })) g.s.ext.orbFlames = p.seat;
}

// ---------- 随从 ----------

/** 受缚伊夫利特：遭遇之前焚毁所在格的 1 张冒险牌，然后它逃走（逆时针 6 格，留在那一格上） */
function* boundIfrit(g: Game, p: Player): Gen {
  const bi = p.followers.find((f) => f.id === 'bound_ifrit');
  if (!bi || g.s.active !== p.seat) return;
  const st = g.s.spaces[p.space];
  const list = st.cards.filter((c) => CARD[c.id]?.deck === 'adventure' && !c.jailed && c.hiddenBy === undefined && !isFireproof(c.id));
  if (!list.length) return;
  const v = yield* g.ask(p.seat, 'choice', '受缚伊夫利特：遭遇前要不要焚毁这里的 1 张冒险牌？（之后它会逃走）', [{ v: 'no', label: '不用', rate: 0 }, ...list.map((c) => ({ v: String(c.uid), label: `焚毁【${cardName(c.id)}】`, rate: threat(g, p, c) - 0.2 }))], { spaces: [p.space], resp: { def: 'no', src: 'bound_ifrit' } });
  const c = list.find((x) => String(x.uid) === v);
  if (!c) return;
  if (burn(g, c)) removeAt(g, p.space, c);
  p.followers = p.followers.filter((x) => x !== bi);
  const ring = p.space.startsWith('o') ? OUTER : /^m\d/.test(p.space) ? MIDDLE : null;
  if (ring) {
    const to = ring[(ring.indexOf(p.space) - 6 + ring.length * 2) % ring.length];
    g.s.spaces[to].cards.push(bi);
    g.log(`受缚伊夫利特逃到了${spaceName(to)}`, { seat: p.seat, space: to });
  } else {
    g.discard(bi);
    g.log('受缚伊夫利特逃走了', { seat: p.seat });
  }
  yield* g.fixObjects(p);
}

/** 虔诚铁匠：回合开始焚毁 1 件物品（魔法物品），从冒险弃牌堆换 1 件同类的 */
function* blacksmith(g: Game, p: Player): Gen {
  const pool = (type: string) => [...new Set(g.s.advDiscard.filter((id) => CARD[id]?.type === type))];
  const opts: Option[] = [{ v: 'no', label: '不用', rate: 0 }];
  for (const o of p.objects) {
    const t = CARD[o.id]?.type;
    if ((t !== 'object' && t !== 'magic') || isFireproof(o.id) || ownerProof(g, p, 'object')) continue;
    const list = pool(t);
    if (!list.length) continue;
    const best = Math.max(...list.map((id) => itemValue(g, p, { uid: 0, id })));
    opts.push({ v: String(o.uid), label: `焚毁【${cardName(o.id)}】，从弃牌堆拿 1 件${t === 'magic' ? '魔法物品' : '物品'}`, rate: best - itemValue(g, p, o) - 0.1 });
  }
  if (opts.length === 1) return;
  const v = yield* g.ask(p.seat, 'choice', '虔诚铁匠：要不要重铸一件物品？', opts, { resp: { def: 'no', src: 'devout_blacksmith' } });
  const o = p.objects.find((x) => String(x.uid) === v);
  if (!o) return;
  const list = pool(CARD[o.id].type);
  p.objects = p.objects.filter((x) => x !== o);
  burn(g, o, p);
  const id = list.length === 1 ? list[0] : yield* g.ask(p.seat, 'take', '虔诚铁匠：从弃牌堆拿哪一件？', list.map((x) => ({ v: x, label: cardName(x), rate: itemValue(g, p, { uid: 0, id: x }) })));
  g.s.advDiscard.splice(g.s.advDiscard.lastIndexOf(id), 1);
  yield* g.give(p, g.inst(id));
  yield* g.fixSpells(p);
}

/** 说书人：在 active 的回合开始，持有者 q 可以把说书人上的 1 张牌放到冒险牌堆顶；拿光了交给右边的角色 */
function* taleweave(g: Game, q: Player, active: Player): Gen {
  const tw = q.followers.find((f) => f.id === 'taleweaver' && f.on?.length);
  if (!tw || !alive(q)) return;
  const mine = q === active;
  const rate = (c: CardInst) => {
    const t = CARD[c.id]?.type;
    if (t === 'enemy') return mine ? -0.5 : 0.1;
    if (t === 'object' || t === 'magic' || t === 'follower') return mine ? 0.4 : -0.5;
    return -0.1;
  };
  const v = yield* g.ask(q.seat, 'choice', `说书人：${mine ? '你' : active.name}的回合开始了，要不要把 1 张故事放到冒险牌堆顶？`, [{ v: 'no', label: '不放', rate: 0 }, ...tw.on!.map((c, i) => ({ v: String(i), label: `把【${cardName(c.id)}】放到冒险牌堆顶`, rate: rate(c) }))], { resp: { def: 'no', src: 'taleweaver' } });
  if (v === 'no') return;
  const [c] = tw.on!.splice(Number(v), 1);
  g.s.adventure.push(c.id);
  g.log(`${q.name} 让说书人把一张牌放到了冒险牌堆顶`, { seat: q.seat });
  if (tw.on!.length) return;
  // 最后一张移走：说书人交给右边的角色（拿到时再抽 3 张）
  q.followers = q.followers.filter((x) => x !== tw);
  tw.on = undefined;
  const n = g.s.players.length;
  for (let k = 1; k < n; k++) {
    const r = g.p((q.seat - k + n) % n);
    if (!alive(r)) continue;
    g.log(`说书人去了 ${r.name} 那里`, { seat: r.seat, card: tw.id });
    yield* g.give(r, tw);
    return;
  }
  g.discard(tw);
}

// ---------- 角色 ----------

// 军阀的“被征召的随从”不在任何牌堆里，在这里登记卡面（名字、文字）
CARD[FIRELANDS_CONSCRIPT.id] ??= FIRELANDS_CONSCRIPT;
/**
 * 军阀征召随从：换成一张“被征召的随从”（原牌放在下面）。它没有原牌的任何文字，
 * 只在战斗中 +1（fightBonus）；标为 charmed：丢下、变蟾蜍时直接弃掉，别人也不能夺走。
 */
function conscript(g: Game, p: Player, orig: CardInst) {
  orig.jailed = false;
  p.followers.push({ ...g.inst(FIRELANDS_CONSCRIPT.id), charmed: true, on: [orig] });
  g.log(`${p.name} 征召了【${cardName(orig.id)}】`, { kind: 'gain', seat: p.seat, card: orig.id });
}

/** 镇尼血裔：别人对你施法时，获得 1 点命运，或花 2 点命运约束它（不生效，可以改投新目标） */
function* jinBind(g: Game, caster: Player, target: Player, id?: string): Gen<boolean> {
  // 灼热好奇只是借他的回合开始施放，不作用于他
  if (!isChar(target, 'jin_blooded') || !id || id === 'burning_curiosity') return false;
  const harmful = id !== 'healing';
  const opts: Option[] = [{ v: 'no', label: '不理会', rate: 0 }, { v: 'fate', label: '获得 1 点命运', rate: harmful ? 0.2 : 0.4 }];
  if (target.fate >= 2) opts.push({ v: 'bind', label: '花 2 点命运约束它（不生效，还能改投别人）', rate: harmful ? 0.6 : -0.5 });
  const v = yield* g.ask(target.seat, 'spell', `镇尼血裔：${caster.name} 对你施放了【${cardName(id)}】，怎么办？`, opts, { resp: { def: 'no', src: 'char:jin_blooded' } });
  if (v === 'fate') g.gainFate(target, 1);
  if (v !== 'bind') return false;
  target.fate -= 2;
  target.dark = Math.min(target.dark ?? 0, target.fate);
  g.log(`${target.name} 约束了【${cardName(id)}】`, { kind: 'card', seat: target.seat, card: id });
  yield* rebind(g, target, caster, id);
  return true;
}
/** 被约束的法术立即改投新目标（无视区域和时机）；能改投的是作用于角色的法术 */
function* rebind(g: Game, jin: Player, caster: Player, id: string): Gen {
  const def = REG.spell[id];
  if (!['nullify', 'random', 'immobility'].includes(id) && !def?.castOn) return void g.log(`被约束的【${cardName(id)}】没法改投，弃掉了`, { seat: jin.seat });
  const list = g.living().filter((q) => q !== jin && (q === caster || !spellImmune(g.s, q)) && (!def?.usable || def.usable(g, jin, q)));
  if (!list.length) return;
  const v = yield* g.ask(jin.seat, 'target', `把【${cardName(id)}】改投给谁？`, [{ v: 'none', label: '不用，弃掉它', rate: 0 }, ...list.map((q) => ({ v: String(q.seat), label: q === caster ? `${q.name}（施法者）` : q.name, rate: q === caster ? 0.5 : 0.3 }))]);
  if (v === 'none') return;
  const t = g.p(Number(v));
  g.log(`${jin.name} 把【${cardName(id)}】改投给了 ${t.name}`, { kind: 'card', seat: jin.seat, card: id });
  let ended: boolean | void = false;
  if (id === 'nullify') yield* nullifyEffect(g, t);
  else if (id === 'random') yield* randomEffect(g, t);
  else if (id === 'immobility') ended = true;
  else ended = yield* def.castOn!(g, jin, t, g.inst(id));
  if (!ended) return;
  // 结束回合类：对当前角色立即结束回合，对其他角色改为失去下一回合（同九头蛇咒）
  if (t.seat === g.s.active) throw new EndTurn('被约束的法术');
  t.miss++;
  g.log(`${t.name} 要失去下一回合`, { seat: t.seat });
}

/** 游牧民：内域以外的格子可以无视文字，改按“抽 1 张牌（此格已有牌则不抽）”遭遇 */
function* nomadDraw(g: Game, p: Player): Gen<boolean> {
  if (!isChar(p, 'nomad') || ['inner', 'crown'].includes(regionOf(p.space))) return false;
  const sp = spaceAt(g.s, p.space);
  // 先驱者的旧世界的碎片把格子文字换成了“失去 1 条生命再抽牌”：游牧民同样可以无视（本钩子先于先驱者注册）
  const shards = g.s.options.packs.includes('harbinger') && topOmen(g.s, p) === 'omen_shards_of_the_old_world';
  // 本来就印着“抽 1 张牌”的普通格子，结果一样，不用问
  if (!shards && sp.draw === 1 && sp.kind !== 'desert' && !REG.space[sp.kind]) return false;
  const kind = sp.kind;
  const bad = shards || ['desert', 'crags', 'forest', 'chasm', 'black_knight'].includes(kind) || (kind === 'chapel' && p.align === 'evil') || (kind === 'graveyard' && p.align === 'good');
  if (!(yield* g.yesNo(p.seat, `游牧民：要不要无视${sp.name}的文字，改成“抽 1 张牌（这一格已经有牌就不抽）”？`, '当作抽牌格', `照常遭遇${sp.name}`, [bad ? 0.6 : -0.2, 0], { spaces: [p.space], resp: { src: 'char:nomad' } }))) return false;
  g.log(`${p.name} 把${sp.name}当作抽牌格遭遇`, { seat: p.seat });
  if (!g.s.spaces[p.space].cards.length) yield* orbAsk(g, p);
  else yield* boundIfrit(g, p);
  yield* drawCards(g, p, 1);
  yield* resolveCards(g, p, { blocked: false });
  return true;
}

// ---------- 伊夫利特 ----------

/** 烈焰诅咒在本回合缠着 p */
function cursed(g: Game, p: Player) {
  const cf = g.s.ext.curseFlame as { seat: number; turn: number } | undefined;
  return !!cf && cf.seat === p.seat && cf.turn === g.s.turn;
}
/** 伊夫利特女术士在 p 所在区域 */
function sorceressNear(g: Game, p: Player) {
  if (!on(g) || !alive(p)) return false;
  const region = regionOf(p.space);
  return Object.entries(g.s.spaces).some(([id, st]) => SPACE[id].region === region && st.cards.some((c) => c.id === 'ifrit_sorceress' && !c.jailed));
}

// 奇迹洞窟 / 荒原：遭遇编号 1 的地点。按地点结算（引擎在遭遇编号 1 的步骤里调用），牌留在格上，每次遭遇都结算
register({
  place: {
    *caves_of_wonder(g, p, cave) {
      if (isChar(p, 'nomad') && (yield* g.yesNo(p.seat, '游牧民：要不要忽略地点【奇迹洞窟】？', '忽略', '遭遇', [-0.2, 0], { resp: { src: 'char:nomad' } }))) return;
      const home = p.space;
      const st = g.s.spaces[home];
      const got: CardInst[] = [];
      for (let i = 0; i < 3; i++) {
        const c = yield* g.drawCard(p, g.deckFor(p), i === 0);
        if (c) {
          st.cards.push(c);
          got.push(c);
        }
      }
      if (got.length) g.log(`奇迹洞窟里涌出了 ${got.map((c) => `【${cardName(c.id)}】`).join('、')}`, { seat: p.seat, space: p.space });
      // 新加入的牌照常遭遇：遭遇编号 1 的（事件、伊夫利特等）就地结算，其余的由本次遭遇的后续步骤结算
      for (const c of got) {
        if (!st.cards.includes(c) || !alive(p) || p.space !== home || CARD[c.id]?.enc !== 1 || c === cave) continue;
        if (CARD[c.id].type === 'enemy') yield* fightGroup(g, p, [c], CARD[c.id].sub === 'spirit' || CARD[c.id].sub === 'cultist', { blocked: false });
        else yield* resolveEvent(g, p, c, st.cards.some((x) => x !== c));
      }
    },
    *wasteland(g, p, waste) {
      if (isChar(p, 'nomad') && (yield* g.yesNo(p.seat, '游牧民：要不要忽略地点【荒原】？', '忽略', '遭遇', [-0.2, 0], { resp: { src: 'char:nomad' } }))) return;
      const ring = regionSpaces(p.space);
      const i = ring.indexOf(p.space);
      const near = ring.length ? [p.space, ring[(i + 1) % ring.length], ring[(i - 1 + ring.length) % ring.length]] : [p.space];
      for (const sp of near) {
        const st = g.s.spaces[sp];
        // “所有其他”正面朝上的冒险牌：荒原自己留下
        for (const c of st.cards.filter((x) => x !== waste && !x.jailed && CARD[x.id]?.deck === 'adventure')) {
          st.cards = st.cards.filter((x) => x !== c);
          g.discard(c);
        }
      }
    },
  },
});

void spaceEffect;
