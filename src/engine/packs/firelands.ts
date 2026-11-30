// 扩展包：火焰之地（The Firelands）。焚毁与防火、火域标记、地形牌、伊夫利特、4 名角色、3 张结局和卡牌效果。
// 地形牌覆盖格子的结算在 stats.ts 的 spaceAt；哨兵 / 威能之门被覆盖时自由通过在 turn.ts。
import {
  CARD, FIREPROOF, FIRELANDS_INVASION_TABLE, FIRELANDS_NO_TERRAIN_KINDS, FIRELANDS_TERRAIN_KIND, FIRELANDS_TERRAMORPH_TABLE, FIRELANDS_TOKENS,
  FIRELANDS_TRINKET_HOME, MIDDLE, OUTER, SPACE, SPACES,
} from '../../data';
import { EndTurn, GameOver, Moved, type Game, type Gen, cardName, spaceName } from '../game';
import {
  alive, craft, fateValue, hasFol, hasObj, isChar, kindOf, lifeValue, regionOf, spaceAt, spellLimit, strength,
} from '../stats';
import type { CardInst, Option, Player } from '../types';
import { register } from '../registry';
import { enemyValue, type Foe } from '../combat';
import { drawCards, itemValue, resolveCards, spaceEffect } from '../encounter';
import { missTurn } from '../effects';
import { pickSpace, regionSpaces } from '../turn';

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
  g.discard(c);
};
const dropCard = (g: Game, p: Player, o: CardInst) => {
  p.objects = p.objects.filter((x) => x !== o);
  p.followers = p.followers.filter((x) => x !== o);
  g.discard(o);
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
  burnt(g).push(c.id);
  for (const o of c.on ?? []) burnt(g).push(o.id);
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
  if (top.length > keep.length) g.log(`冒险牌堆顶的 ${top.length - keep.length} 张牌被焚毁`, { kind: 'warn' });
}
/** 让角色焚毁自己的 1 张牌（物品 / 随从 / 法术），由他选择 */
function* burnOwn(g: Game, p: Player, what: ('object' | 'follower' | 'spell')[], prompt: string): Gen<boolean> {
  const list = [
    ...(what.includes('object') ? p.objects : []),
    ...(what.includes('follower') ? p.followers.filter((f) => f.id !== 'cursed_by_a_hag') : []),
    ...(what.includes('spell') ? p.spells : []),
  ].filter((c) => !isFireproof(c.id) && !ownerProof(g, p, ['object', 'magic'].includes(CARD[c.id]?.type) ? 'object' : 'other'));
  if (!list.length) return false;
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

/** 在某格放一张地形牌（种类 kinds 中任选），返回是否放下 */
function* placeTerrain(g: Game, p: Player, sp: string, kinds: string[]): Gen<boolean> {
  if (!g.s.spaces[sp] || ['inner', 'crown'].includes(SPACE[sp].region) || FIRELANDS_NO_TERRAIN_KINDS.includes(SPACE[sp].kind)) return false;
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
  g.log(`${spaceName(sp)}变成了${cardName(id)}`, { kind: 'warn', space: sp });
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
      text: '翻开时所有人传送到外域或中域无人的格子，并在相邻格放火域标记；此后不能离开外域和中域，每人回合开始在脚下放火，回合结束按脚下火域标记数失去生命。最后存活的角色获胜。',
      *crownArrive(g, p) {
        g.s.ext.noInner = true;
        const n = g.s.players.length;
        for (let k = 1; k <= n; k++) {
          const q = g.p((p.seat + k) % n);
          if (!alive(q)) continue;
          const to = yield* pickSpace(g, q, emptyOuterMiddle(g), '烈焰蔓延：传送到哪里？');
          g.moveTo(q, to, '被烈焰驱赶到');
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
      text: '战斗或灵能战斗获胜得 1 点命运，落败失 1 点命运；命运已满时“恢复命运”改为获得 1 点。第一个带着 13 点以上命运登上谕令王冠的角色获胜。',
      crownReady: (g, p) => p.fate >= 13,
      *crownArrive(g, p) {
        if (p.fate >= 13) throw new GameOver(p.seat, `带着 ${p.fate} 点命运登上谕令王冠`);
        g.log(`${p.name} 的命运还不够（${p.fate}/13）`, { seat: p.seat });
      },
      *crownTurn(g, p) {
        if (p.fate >= 13) throw new GameOver(p.seat, `带着 ${p.fate} 点命运登上谕令王冠`);
        return true;
      },
    },
    end_crown_of_flame: {
      id: 'end_crown_of_flame', pack: 'firelands', name: '烈焰王冠', hiddenOnly: true,
      text: '翻开者戴上烈焰王冠，内域的人都被传送出去，此后不能进入内域。戴着王冠的人可以在遇到别人时把它传过去；他每回合开始失去 1 条生命并焚毁 1 名随从、1 件物品、1 个法术；被杀时王冠交给左边的人。最后存活的角色获胜。',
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
        yield* burnOwn(g, p, ['follower'], '烈焰王冠：焚毁 1 名随从');
        yield* burnOwn(g, p, ['object'], '烈焰王冠：焚毁 1 件物品');
        yield* burnOwn(g, p, ['spell'], '烈焰王冠：焚毁 1 个法术');
        yield* g.loseLife(p, 1, '烈焰王冠');
      },
      *crownTurn() {
        return true;
      },
    },
  },

  event: {
    *rise_of_the_phoenix(g, p) {
      const v = yield* g.ask(p.seat, 'choice', '凤凰重生：任选其一', [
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
        yield* g.loseLife(q, 1, '火山喷发');
        if (alive(q)) yield* burnOwn(g, q, ['object', 'follower', 'spell'], '火山喷发：焚毁你的 1 张牌');
      }
    },
    *ifrit_hoard(g, p) {
      // 先看牌、选好再从牌堆取出（不让牌悬空）
      const top = g.s.adventure.slice(-5);
      const objs = top.filter((id) => ['object', 'magic'].includes(CARD[id]?.type));
      const taken: string[] = [];
      for (const id of [...new Set(objs)]) {
        const n = objs.filter((x) => x === id).length;
        for (let k = 0; k < n; k++) if (yield* g.yesNo(p.seat, `伊夫利特宝库：拿走【${cardName(id)}】？`, '拿', '不拿', [itemValue(g, p, { uid: 0, id }), 0])) taken.push(id);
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
      const d = g.d6();
      const ring = regionSpaces(p.space);
      if (!ring.length) return;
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
          g.log('伊夫利特变形者没有命运标记，无法遭遇', { seat: p.seat });
          return 'skip';
        }
      },
      value: () => 5,
    },
    ifrit_envoy: {
      *before(g, p, c) {
        const qs = g.others(p).filter((q) => regionOf(q.space) === regionOf(p.space) && !['inner', 'crown'].includes(regionOf(q.space)));
        if (!qs.length || p.gold < 1 || !(yield* g.yesNo(p.seat, '伊夫利特使者：付 1 金币把他送到同区域的另一名角色那里？', '付钱', '战斗', [0.5, 0]))) return;
        g.loseGold(p, 1);
        const t = g.p(Number(yield* g.ask(p.seat, 'target', '送到谁那里？', qs.map((q) => ({ v: String(q.seat), label: q.name, rate: q.followers.length / 3 })))));
        removeAt(g, p.space, c);
        g.s.spaces[t.space].cards.push(c);
        const fol = t.followers.filter((f) => f.id !== 'cursed_by_a_hag');
        if (fol.length) {
          const v = fol.length === 1 ? String(fol[0].uid) : yield* g.ask(t.seat, 'drop', '伊夫利特使者：弃掉 1 名随从', fol.map((f) => ({ v: String(f.uid), label: cardName(f.id) })));
          dropCard(g, t, fol.find((f) => String(f.uid) === v)!);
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
      p.followers.push(c);
      g.log('海老人骑到了你的背上', { kind: 'warn', seat: p.seat, card: c.id });
      return true;
    },
  },

  onGain: {
    *ifrit_gold(g, p, c) {
      dropCard(g, p, c);
      g.gainGold(p, 3);
    },
  },

  stranger: {
    *nefarious_vizier(g, p, c) {
      if (p.align === 'good') yield* g.loseCraft(p, 1);
      else if (p.align === 'neutral') {
        if (yield* g.yesNo(p.seat, '奸邪维齐尔：变为邪恶，还是失去 1 点技巧？', '变为邪恶', '失去技巧', [0.2, 0])) {
          p.alignTurn = -1;
          g.setAlign(p, 'evil');
        } else yield* g.loseCraft(p, 1);
      } else {
        yield* g.gainCraft(p, 1);
        discardHere(g, p, c);
      }
    },
    *djinn_sultan(g, p, c) {
      discardHere(g, p, c);
      const enemies: { sp: string; e: CardInst }[] = [];
      for (const [id, st] of Object.entries(g.s.spaces)) for (const e of st.cards) if (CARD[e.id]?.type === 'enemy' && !e.jailed) enemies.push({ sp: id, e });
      const v = yield* g.ask(p.seat, 'choice', '镇尼苏丹：许一个愿', [
        { v: 'gold', label: '获得 4 金币', rate: 0.4 },
        ...(enemies.length ? [{ v: 'kill', label: '杀死 1 个正面朝上的敌人作为战利品', rate: 0.5 }] : []),
        { v: 'spells', label: '补满法术', rate: p.spells.length < spellLimit(g.s, p) ? 0.5 : -1 },
        { v: 'life', label: '回满生命', rate: (lifeValue(p) - p.lives) / 3 },
        { v: 'fate', label: '回满命运', rate: (fateValue(p) - p.fate) / 4 },
      ]);
      if (v === 'gold') g.gainGold(p, 4);
      else if (v === 'kill') {
        const pick = enemies.length === 1 ? enemies[0] : enemies.find((x) => String(x.e.uid) === '') ?? enemies[0];
        const w = yield* g.ask(p.seat, 'target', '杀死哪个敌人？', enemies.map((x) => ({ v: String(x.e.uid), label: `${spaceName(x.sp)}的${cardName(x.e.id)}（${enemyValue(x.e)}）`, rate: enemyValue(x.e) / 8 })));
        const got = enemies.find((x) => String(x.e.uid) === w) ?? pick;
        removeAt(g, got.sp, got.e);
        p.trophies.push(got.e);
      } else if (v === 'spells') yield* g.fillSpells(p);
      else if (v === 'life') g.heal(p);
      else g.replenishFate(p);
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
      const v = yield* g.ask(p.seat, 'choice', '寻宝王子：弃掉 1 件魔法物品换 4 金币？', [{ v: 'none', label: '不换', rate: 0 }, ...mo.map((o) => ({ v: String(o.uid), label: `交出【${cardName(o.id)}】`, rate: 0.4 - itemValue(g, p, o) }))]);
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
      g.s.ext[`horseman${p.seat}`] = 'brass';
    },
  },

  place: {
    *sacrificial_altar(g, p) {
      const list = p.trophies.filter((t) => !isFireproof(t.id));
      if (!list.length) return;
      const v = yield* g.ask(p.seat, 'choice', '献祭祭坛：焚毁 1 张战利品来祈祷？', [{ v: 'none', label: '不献祭', rate: 0 }, ...list.map((t) => ({ v: String(t.uid), label: `焚毁${cardName(t.id)}（+至多 ${enemyValue(t)}）`, rate: enemyValue(t) / 8 }))]);
      const t = list.find((x) => String(x.uid) === v);
      if (!t) return;
      // 烧不掉（全身防火）就什么也不发生
      if (!burn(g, t, p)) return;
      p.trophies = p.trophies.filter((x) => x !== t);
      const [d] = yield* g.roll(p, 1, '献祭祈祷', {});
      const r = d + enemyValue(t);
      if (r <= 3) return;
      if (r <= 5) {
        if (p.lives < lifeValue(p)) g.gainLife(p, 1);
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
      if (d === 1) yield* burnOwn(g, p, ['object'], '焚毁你的 1 件物品');
      else if (d === 2) yield* burnOwn(g, p, ['follower'], '焚毁你的 1 名随从');
      else if (d === 3) yield* burnOwn(g, p, ['spell'], '焚毁你的 1 个法术');
      else if (d === 4) g.gainFate(p, 1);
      else if (d === 5) g.gainStr(p, 1);
      else yield* g.gainCraft(p, 1);
    },
    *grand_bazaar(g, p, c) {
      if (p.gold < 1 || !(yield* g.yesNo(p.seat, '大集市：翻开冒险牌堆顶 5 张，花钱挑着遭遇？', '去逛逛', '不必', [0.2, 0]))) return;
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
      discardHere(g, p, c);
      st.cards.push(...chosen);
      if (chosen.length) yield* resolveCards(g, p, { blocked: false });
    },
    *lava_pools(g, p) {
      const [d] = yield* g.roll(p, 1, '熔岩池', {});
      if (d > craft(g.s, p)) yield* burnOwn(g, p, ['object'], '熔岩池：焚毁 1 件物品');
      if (d > strength(g.s, p)) yield* burnOwn(g, p, ['follower'], '熔岩池：焚毁 1 名随从');
    },
    *house_of_wisdom(g, p) {
      const opts: Option[] = [{ v: 'none', label: '不进去', rate: 0 }];
      if (p.spells.length < spellLimit(g.s, p)) opts.push({ v: 'spell', label: '失去下一回合，抽 1 个法术', rate: 0.2 });
      if (p.spells.length) opts.push({ v: 'craft', label: '失去下一回合，弃 1 个法术换 1 点技巧', rate: 0.3 });
      const v = yield* g.ask(p.seat, 'choice', '智慧宫', opts);
      if (v === 'none') return;
      p.miss++;
      if (v === 'spell') yield* g.gainSpell(p, 1);
      else {
        const s = p.spells[p.spells.length - 1];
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
        const sp = yield* pickSpace(g, p, regionSpaces(p.space).filter((x) => !fire(g)[x]), '裂地术：在哪一格放火？');
        placeFire(g, sp);
        for (const q of g.living().filter((x) => x.space === sp)) yield* g.loseLife(q, 1, '裂地术');
      },
    },
    restore_the_world: {
      when: ['start'],
      usable: (g, p) => regionSpaces(p.space).some((x) => fire(g)[x] || terrainMap(g)[x]),
      rate: 0.1,
      *cast(g, p) {
        const sp = yield* pickSpace(g, p, regionSpaces(p.space).filter((x) => fire(g)[x] || terrainMap(g)[x]), '复原世界：选择一格');
        removeTerrain(g, sp);
        removeFire(g, sp, true);
      },
    },
    terramorph: {
      when: ['start'],
      rate: 0,
      *cast(g, p) {
        const sp = yield* pickSpace(g, p, regionSpaces(p.space), '地形变换：选择一格');
        const [d] = yield* g.roll(p, 1, '地形变换', { fate: false });
        yield* placeTerrain(g, p, sp, [FIRELANDS_TERRAMORPH_TABLE[d - 1]]);
      },
    },
    desolation: { when: ['start'], rate: -0.1, *cast(g, p) { yield* placeTerrain(g, p, yield* pickSpace(g, p, regionSpaces(p.space), '荒芜术：选择一格'), ['desert', 'ruins']); } },
    upheaval: { when: ['start'], rate: -0.1, *cast(g, p) { yield* placeTerrain(g, p, yield* pickSpace(g, p, regionSpaces(p.space), '地壳隆起：选择一格'), ['crags', 'hills']); } },
    verdant_growth: { when: ['start'], rate: -0.1, *cast(g, p) { yield* placeTerrain(g, p, yield* pickSpace(g, p, regionSpaces(p.space), '草木疯长：选择一格'), ['forest', 'woods']); } },
    extinguish: {
      when: ['start'],
      rate: 0.2,
      *cast(g, p) {
        g.s.ext[`extinguish${p.seat}`] = g.s.turn;
        g.log(`${p.name} 直到下回合开始都不怕火`, { seat: p.seat });
      },
    },
    evil_eye: {
      when: ['other'],
      rate: 0.1,
      *castOn(g, p, t) {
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
        placeFire(g, t.space);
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
          const canFire = !fire(g)[p.space] && !['inner', 'crown'].includes(region);
          if (!canFire || !(yield* g.yesNo(p.seat, '伊夫利特苏丹：在脚下放 1 个火域标记，还是焚毁 1 张牌？', '放火', '焚毁', [0.2, 0]))) yield* burnOwn(g, p, ['object', 'follower', 'spell'], '伊夫利特苏丹：焚毁你的 1 张牌');
          else placeFire(g, p.space);
        }
        // 伊夫利特女苏丹：抽冒险牌堆顶 1 张，不防火就焚毁
        if (Object.values(g.s.spaces).some((st) => st.cards.some((c) => c.id === 'ifrit_sultana'))) burnTop(g, 1);
        // 海老人：每回合压掉 1 点属性
        const old = p.followers.find((f) => f.id === 'old_man_of_the_sea');
        if (old) {
          if (p.str > 0) {
            g.loseStr(p, 1);
            old.held = [...(old.held ?? []), 'str'];
          } else if (p.craft > 0) {
            yield* g.loseCraft(p, 1);
            old.held = [...(old.held ?? []), 'craft'];
          } else yield* g.loseLife(p, 1, '海老人');
        }
        // 镇尼血裔：弃 1 个法术换 1 点命运
        if (isChar(p, 'jin_blooded') && p.spells.length && p.fate < fateValue(p) && (yield* g.yesNo(p.seat, '镇尼血裔：弃 1 个法术换 1 点命运？', '换', '不换', [0, 0]))) {
          const s = p.spells[0];
          p.spells = p.spells.slice(1);
          g.discard(s);
          g.gainFate(p, 1);
        }
        if (p.objects.some((o) => o.id === 'wand_of_cinders') && p.spells.length && (yield* g.yesNo(p.seat, '余烬魔杖：焚毁 1 个法术，再抽 1 个？', '换', '不换', [-0.1, 0]))) {
          const s = p.spells[0];
          p.spells = p.spells.slice(1);
          if (!burn(g, s, p)) g.discard(s);
          yield* g.gainSpell(p, 1);
        }
      },
      *turnEnd(g, p) {
        if (!on(g) || !alive(p)) return;
        // 火域标记：在着火的格子结束回合要失去生命
        const n = fire(g)[p.space] ?? 0;
        if (n && !hasObj(p, 'ifrit_cloak') && g.s.ext[`extinguish${p.seat}`] === undefined) yield* g.loseLife(p, spreading(g) ? n : 1, '火域之火');
        if (!alive(p)) return;
        // 皇家石匠：移除废墟，或付 1 金币放墓地 / 礼拜堂
        if (hasFol(p, 'royal_masons')) {
          const tm = terrainMap(g);
          if (tm[p.space] === 'terrain_ruins' && (yield* g.yesNo(p.seat, '皇家石匠：清理这里的废墟？', '清理', '不必', [0.2, 0]))) removeTerrain(g, p.space);
        }
        // 镇尼血裔：花 1 点命运抽法术
        if (isChar(p, 'jin_blooded') && p.fate > 0 && p.spells.length < spellLimit(g.s, p) && (yield* g.yesNo(p.seat, '镇尼血裔：花 1 点命运抽 1 个法术？', '抽', '不抽', [0.2, 0]))) {
          p.fate--;
          yield* g.gainSpell(p, 1);
        }
      },
      *moveOverride(g, p) {
        if (g.s.ext[`horseman${p.seat}`] === 'brass') {
          delete g.s.ext[`horseman${p.seat}`];
          const spots = Object.entries(g.s.spaces).filter(([id, st]) => id !== p.space && st.cards.some((c) => CARD[c.id]?.type === 'place')).map(([id]) => id);
          if (spots.length && (yield* g.yesNo(p.seat, '黄铜骑士：传送到有地点牌的格子？', '传送', '照常移动', [0.2, 0]))) {
            const to = yield* pickSpace(g, p, spots, '传送到');
            g.moveTo(p, to, '随黄铜骑士来');
            return true;
          }
        }
        return null;
      },
      turnMenu(g, p) {
        const opts: Option[] = [];
        if (!on(g)) return opts;
        for (const o of p.objects) {
          if (o.id === 'taweez_amulet' && fire(g)[p.space]) opts.push({ v: 'fl:taweez:' + o.uid, label: '弃掉塔维兹护身符，扑灭脚下的火', rate: 0.5 });
          if (o.id === 'dousing_rod' && fire(g)[p.space]) opts.push({ v: 'fl:rod:' + o.uid, label: '用探水杖扑灭脚下 1 个火域标记', rate: 0.5 });
          if (o.id === 'magic_shovel' && p.lives > 1 && !terrainMap(g)[p.space]) opts.push({ v: 'fl:shovel:' + o.uid, label: '魔法铲：失去 1 条生命，把这里变成丘陵 / 田野 / 平原', rate: -0.6 });
          if (o.id === 'atlas_of_al_balkhi' && p.fate > 0 && regionSpaces(p.space).some((x) => fire(g)[x])) opts.push({ v: 'fl:atlas:' + o.uid, label: '巴尔希地图集：花 1 点命运挪动本区域的火域标记', rate: 0 });
          if (o.id === 'winter_oil') opts.push({ v: 'fl:oil:' + o.uid, label: '寒冬之油：本回合物品防火', rate: -0.6 });
        }
        if (isChar(p, 'nomad') && p.fate > 0 && g.s.ext[`nomadStay${p.seat}`] !== g.s.round - 1) opts.push({ v: 'fl:stay', label: '游牧民：花 1 点命运，留在原地遭遇这一格', rate: -0.3 });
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
            const from = yield* pickSpace(g, p, regionSpaces(p.space).filter((z) => fire(g)[z]), '挪走哪一格的火？');
            const to = yield* pickSpace(g, p, regionSpaces(p.space).filter((z) => !fire(g)[z] && z !== from), '挪到哪一格？');
            removeFire(g, from);
            placeFire(g, to);
            return true;
          }
          case 'oil':
            g.s.ext[`winterOil${p.seat}`] = g.s.turn;
            if (o) parkTrinket(g, p, o);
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
        return n;
      },
      *afterVictory(g, p, loser) {
        // 英雄崛起：获胜得 1 点命运
        if (g.s.ending === 'end_a_hero_rises') g.s.ext.heroWin = p.seat;
        if (g.s.ending === 'end_a_hero_rises') {
          p.fate++;
          g.log(`${p.name} 的英名远扬：+1 命运`, { seat: p.seat });
        }
        void loser;
      },
      *fightResult(g, p, result) {
        if (g.s.ending === 'end_a_hero_rises' && result === 'lose' && p.fate > 0) p.fate--;
        return result;
      },
      *beforeReward(g, win, lose, psychic) {
        // 炼狱之矛 / 火域之鞭：夺命时对方还要焚毁物品 / 随从
        if (!psychic && hasObj(win, 'inferno_spear')) g.s.ext.spear = lose.seat;
        if (hasObj(win, 'firelands_scourge')) g.s.ext.scourge = lose.seat;
        return false;
      },
      *afterPvp(g, a, b) {
        if (g.s.ext.spear === b.seat) {
          delete g.s.ext.spear;
          yield* burnOwn(g, b, ['object'], '炼狱之矛：焚毁你的 1 件物品');
        }
        if (g.s.ext.scourge === b.seat) {
          delete g.s.ext.scourge;
          yield* burnOwn(g, b, ['follower'], '火域之鞭：焚毁你的 1 名随从');
        }
        // 烈焰王冠：戴冠者遇到别人时可以把王冠传过去
        if (g.s.ext.flameCrown === a.seat && alive(b) && (yield* g.yesNo(a.seat, `把烈焰王冠塞给 ${b.name}？`, '传过去', '留着', [1, -1]))) g.s.ext.flameCrown = b.seat;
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
      },
      *spaceVisit(g, p, kind) {
        if (!on(g)) return;
        // 海老人：拜访酒馆时可以甩掉他，并拿回压在他身上的属性
        const old = p.followers.find((f) => f.id === 'old_man_of_the_sea');
        if (old && kind === 'tavern' && (yield* g.yesNo(p.seat, '在酒馆甩掉海老人？', '甩掉', '留着', [1, -1]))) {
          for (const h of old.held ?? []) {
            if (h === 'str') g.gainStr(p, 1);
            else yield* g.gainCraft(p, 1);
          }
          old.held = [];
          dropCard(g, p, old);
        }
        // 饰品停放处：付代价取回
        for (const [id, home] of Object.entries(FIRELANDS_TRINKET_HOME)) {
          if (kind !== home) continue;
          const st = g.s.spaces[p.space];
          const c = st.cards.find((x) => x.id === id && x.jailed);
          if (!c) continue;
          const cost = id === 'suleimans_seal' || id === 'seeds_of_paradise' ? 'fate' : 'gold';
          if ((cost === 'fate' ? p.fate : p.gold) < 1 || !(yield* g.yesNo(p.seat, `取回【${cardName(id)}】？（付 1 ${cost === 'fate' ? '命运' : '金币'}）`, '取回', '不要', [0.3, 0]))) continue;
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
        if (seal && (sub === 'spirit' || sub === 'elemental') && (yield* g.yesNo(p.seat, `苏莱曼封印：直接击败${cardName(c.id)}？`, '封印', '战斗', [0.6, 0]))) {
          removeAt(g, p.space, c);
          p.trophies.push(c);
          parkTrinket(g, p, seal);
          return 'skip';
        }
        // 塔维兹护身符：元素不会主动攻击
        if (sub === 'elemental' && hasObj(p, 'taweez_amulet') && !(yield* g.yesNo(p.seat, `${cardName(c.id)}不会攻击你：要攻击它吗？`, '攻击', '不理它', [enemyValue(c) < strength(g.s, p, { battle: true }) ? 0.3 : -0.3, 0]))) return 'skip';
        // 黄铜瓶：把灵体或元素收进瓶里
        const bottle = p.objects.find((o) => o.id === 'brass_bottle' && !o.on?.length);
        if (bottle && (sub === 'spirit' || sub === 'elemental') && (yield* g.yesNo(p.seat, `黄铜瓶：把${cardName(c.id)}收进瓶里？`, '收进去', '战斗', [0.4, 0]))) {
          removeAt(g, p.space, c);
          bottle.on = [c];
          return 'skip';
        }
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

// 奇迹洞窟 / 荒原：遭遇编号 1 的地点，按事件流程结算
register({
  event: {
    *caves_of_wonder(g, p) {
      for (let i = 0; i < 3; i++) {
        const c = g.drawAdventure(g.deckFor(p));
        if (c) g.s.spaces[p.space].cards.push(c);
      }
    },
    *wasteland(g, p) {
      const ring = regionSpaces(p.space);
      const i = ring.indexOf(p.space);
      const near = ring.length ? [p.space, ring[(i + 1) % ring.length], ring[(i - 1 + ring.length) % ring.length]] : [p.space];
      for (const sp of near) {
        const st = g.s.spaces[sp];
        for (const c of st.cards.filter((x) => !x.jailed && CARD[x.id]?.deck === 'adventure')) {
          st.cards = st.cards.filter((x) => x !== c);
          g.discard(c);
        }
      }
    },
  },
});

void drawCards;
void spaceEffect;
void spaceAt;
