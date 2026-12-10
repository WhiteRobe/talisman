// 扩展包：林地（The Woodland）。光明 / 黑暗命运的命运之缚、路途与天命、林地格子、5 名角色、3 张结局和全部卡牌效果。
// 单线路径的移动见 turn.ts 的 PATH_BOARDS；光明 / 黑暗命运的核心规则在 game.ts / combat.ts / stats.ts。
import {
  CARD, CROSSROADS, DARKBOUND, DUNGEON, DUNGEON_GATE, FAERIE_RING, HIGHLAND, HIGHLAND_GATE, LIGHTBOUND, MEETING_WITH_DESTINY, MIDDLE, MYSTIC_GLEN, OUTER, PLAIN, PORTAL, QUEEN_MAB, RAFT_OPPOSITE,
  SPACE, SPACES, SWAMPLAND, WOODLAND, WOODLAND_GATE, CHARACTER, CHARACTERS,
} from '../../data';
import {
  EndTurn, GameOver, Moved, type AdvDeck, type Game, type Gen, canCastNow, cardName, castSpell, fateRerollGate, lifeStakes, lossWorth, pickWorth, spaceName, takeReflected,
} from '../game';
import {
  alive, bound, canOwn, craft, darkFate, destiniesOf, fateValue, hasFol, hasObj, hasTalisman, isChar, isCursed, kindOf, lifeValue, lightFate, magicUsable,
  protectedObj, regionOf, spellImmune, spellLimit, spendDark, spendLight, strength, weaponBonus, weaponPicks,
} from '../stats';
import type { CardInst, Option, Player } from '../types';
import { REG, register } from '../registry';
import { banned, enemyValue, fightCreature, foeRule, type Foe } from '../combat';
import { drawCards, itemValue, keepTrophy, resolveCards } from '../encounter';
import { missTurn, relocate } from '../effects';
import { afterCross, barriers, crossRiver, destinations, mustStop, pickSpace, regionSpaces, type Dest } from '../turn';
import { castFromMenu } from '../spells';

type Side = 'light' | 'dark';
const on = (g: Game) => g.s.options.packs.includes('woodland');
const inWoodland = (sp: string) => SPACE[sp]?.region === 'woodland';
const spacesOfKind = (kind: string) => SPACES.filter((s) => s.kind === kind).map((s) => s.id);
const FOREST = WOODLAND_GATE;
const ZH: Record<Side, string> = { light: '光明', dark: '黑暗' };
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

/** 逆时针（单线版图里 = 逆箭头）走 1 格；走出地下城 / 高地 / 林地入口就回到主版图接着逆时针走。内域、城市等原地不动 */
function ccwStep(sp: string): string {
  for (const [path, gate] of [[WOODLAND, FOREST], [HIGHLAND, HIGHLAND_GATE], [DUNGEON, DUNGEON_GATE]] as [string[], string][]) {
    const i = path.indexOf(sp);
    if (i >= 0) return i === 0 ? gate : path[i - 1];
  }
  const ring = sp.startsWith('o') ? OUTER : /^m\d/.test(sp) ? MIDDLE : null;
  return ring ? ring[(ring.indexOf(sp) - 1 + ring.length) % ring.length] : sp;
}
const ccw = (sp: string, n: number) => {
  for (let i = 0; i < n; i++) sp = ccwStep(sp);
  return sp;
};
/** 幸运币：持有者的回合里，其他角色不能花费黑暗命运 */
const darkBlocked = (g: Game, q: Player) => g.s.active !== q.seat && !!g.s.players[g.s.active] && hasObj(g.s.players[g.s.active], 'lucky_coin');

// ---------- 命运之缚 ----------

/**
 * 遭遇卡牌时适用哪一段命运之缚效果：光明之缚 → ☀，黑暗之缚 → ☾，无缚 → 都不适用，无命运 → 卡面靠后的那一段
 */
function fbSide(p: Player, id: string): Side | null {
  const b = bound(p);
  if (b === 'light' || b === 'dark') return b;
  if (b === 'unbound') return null;
  const t = CARD[id]?.text ?? '';
  const li = t.indexOf(LIGHTBOUND);
  const di = t.indexOf(DARKBOUND);
  if (li < 0 && di < 0) return null;
  return li > di ? 'light' : 'dark';
}
/** 自己的物品 / 随从 / 法术的命运之缚效果：只有光明 / 黑暗之缚才能用 */
function ownSide(p: Player): Side | null {
  const b = bound(p);
  return b === 'light' || b === 'dark' ? b : null;
}
/** 失去全部某一种命运 */
function loseAll(g: Game, p: Player, side: Side) {
  const d = darkFate(p);
  if (side === 'dark') {
    p.fate -= d;
    p.dark = 0;
  } else {
    p.fate = d;
    p.dark = d;
  }
  g.log(`${p.name} 失去了全部${ZH[side]}命运`, { kind: 'loss', seat: p.seat });
}
/** 失去 1 点某一种命运（没有就不失去） */
function loseOne(g: Game, p: Player, side: Side) {
  if (side === 'dark' ? darkFate(p) <= 0 : lightFate(p) <= 0) return;
  if (side === 'dark') p.dark = darkFate(p) - 1;
  else p.dark = darkFate(p);
  p.fate--;
  g.log(`${p.name} 失去 1 点${ZH[side]}命运`, { kind: 'loss', seat: p.seat });
}
/** 被要求失去全部某一种命运（生魂替身可以忽略）。also：同一效果里一起免掉的其他损失的说法和估值 */
function* forceAll(g: Game, p: Player, side: Side, also = '', alsoWorth = 0): Gen<boolean> {
  const n = side === 'dark' ? darkFate(p) : lightFate(p);
  if (yield* g.fetchSave(p, `失去全部${ZH[side]}命运${also}`, n + alsoWorth)) return true;
  loseAll(g, p, side);
  return false;
}
/** 被要求失去 1 点某一种命运（生魂替身可以忽略） */
function* forceOne(g: Game, p: Player, side: Side): Gen {
  if (yield* g.fetchSave(p, `失去 1 点${ZH[side]}命运`, (side === 'dark' ? darkFate(p) : lightFate(p)) > 0 ? 1 : 0)) return;
  loseOne(g, p, side);
}
/** 花费 1 点某一种命运（调用前确认够）。天选者没有这一种时花另一种 */
function spend(p: Player, side: Side) {
  if (side === 'dark' ? darkFate(p) > 0 : lightFate(p) <= 0) p.dark = darkFate(p) - 1;
  else p.dark = darkFate(p);
  p.fate--;
}
/** 翻面全部命运 */
function flipAll(p: Player) {
  p.dark = p.fate - darkFate(p);
}

// ---------- 路途 / 天命 ----------

const faceUpPaths = (g: Game) => (g.s.ext.paths ??= []) as string[];
function refillPaths(g: Game) {
  const list = faceUpPaths(g);
  while (list.length < 3 && g.s.decks.path?.length) list.push(g.s.decks.path.pop()!);
}
/** 进入林地：从 3 张明牌中选 1 张路途 */
function* takePath(g: Game, p: Player): Gen {
  if (p.path || !alive(p)) return;
  refillPaths(g);
  const list = faceUpPaths(g);
  if (!list.length) return;
  const v = yield* g.ask(p.seat, 'choice', '进入林地：走哪条路途？', list.map((id) => ({ v: id, label: cardName(id), hint: CARD[id].text, rate: pathRate(id) })));
  list.splice(list.indexOf(v), 1);
  refillPaths(g);
  yield* setPath(g, p, v);
}
function* setPath(g: Game, p: Player, id: string): Gen {
  p.path = id;
  g.log(`${p.name} 踏上了【${cardName(id)}】`, { kind: 'card', seat: p.seat, card: id });
  // 宿命之途：抽 1 张天命放在路途上
  if (id === 'wyrd_path') {
    const d = g.s.decks.destiny?.pop();
    if (d) {
      p.pathDestiny = d;
      g.log(`宿命之途上放着天命【${cardName(d)}】`, { seat: p.seat, card: d });
    }
  }
  yield* g.fixObjects(p);
}
function dropPath(g: Game, p: Player, why: string) {
  if (!p.path) return;
  g.log(`${p.name} 的【${cardName(p.path)}】结束了（${why}）`, { seat: p.seat });
  g.discard(g.inst(p.path));
  p.path = undefined;
  const wd = p.pathDestiny;
  if (wd) {
    p.pathDestiny = undefined;
    g.discard(g.inst(wd));
  }
}
const pathRate = (id: string) => (['warriors_path', 'mages_path', 'clear_path', 'path_of_glory', 'path_of_folly', 'path_of_greed'].includes(id) ? 0.6 : ['ill_fated_path', 'vile_path', 'dangerous_path', 'path_of_burdens', 'runebound_path', 'path_of_the_determined'].includes(id) ? 0.1 : 0.4);
/** 拥有某张天命（含利亚法尔之石、宿命之途上的：destiniesOf 已经算进去） */
const hasDestiny = (_g: Game, p: Player, id: string) => destiniesOf(p).includes(id);

function* gainDestiny(g: Game, p: Player): Gen {
  const id = g.s.decks.destiny?.pop();
  if (!id) return void g.log('天命牌已经发完了');
  (p.destinies ??= []).push(id);
  g.log(`${p.name} 获得天命【${cardName(id)}】`, { kind: 'gain', seat: p.seat, card: id });
}
function* loseDestiny(g: Game, p: Player, chooser = p): Gen {
  const list = p.destinies ?? [];
  if (!list.length) return;
  const v = list.length === 1 ? list[0] : yield* g.ask(chooser.seat, 'drop', `${p.name} 失去哪张天命？`, list.map((id) => ({ v: id, label: cardName(id), rate: chooser === p ? -0.5 : 0.5 })));
  p.destinies = list.filter((x, i) => i !== list.indexOf(v));
  g.discard(g.inst(v));
  g.log(`${p.name} 失去天命【${cardName(v)}】`, { kind: 'loss', seat: p.seat });
}

/** 妖精王族的形象：借用他们怪客牌的插画 */
const ROYAL_ART: Record<string, string> = { 奥伯龙: 'oberon', 奥伯龙王: 'oberon', 提泰妮娅: 'titania', 提泰妮娅女王: 'titania', 玛布女王: 'queen_mab' };

/** 与妖精王族交战（不能回避，不受法术影响） */
function* royalFight(g: Game, p: Player, name: string, value: number, psychic: boolean | 'choose'): Gen<boolean> {
  let ps = psychic === true;
  if (psychic === 'choose') {
    const st = strength(g.s, p, { battle: true });
    const cr = craft(g.s, p, { psychic: true });
    ps = (yield* g.ask(p.seat, 'choice', `和${name}交战：用力量还是智力？（数值 ${value}）`, [
      { v: 'str', label: `战斗（你的力量 ${st}）`, rate: (st - value) / 6 },
      { v: 'craft', label: `灵能战斗（你的智力 ${cr}）`, rate: (cr - value) / 6 },
    ])) === 'craft';
  }
  const r = yield* fightCreature(g, p, { name, value, psychic: ps, inner: true, art: ROYAL_ART[name] }, { noEvade: true, noProxy: true });
  return r === 'win';
}

/** 天命之约：结算路途的天命效果，然后移到森林 */
function* meetDestiny(g: Game, p: Player): Gen {
  // 四季之战：结局牌上有命运时改为挑战奥伯龙或提泰妮娅
  const ws = g.s.ext.seasons as { light: number; dark: number } | undefined;
  if (g.s.ending === 'end_war_of_seasons' && ws && ws.light + ws.dark > 0) {
    const ob = 10 + ws.dark;
    const ti = 10 + ws.light;
    const v = yield* g.ask(p.seat, 'choice', '四季之战：挑战奥伯龙还是提泰妮娅？', [
      { v: 'ob', label: `在战斗中挑战奥伯龙（力量 ${ob}）`, rate: (strength(g.s, p, { battle: true }) - ob) / 6 },
      { v: 'ti', label: `在灵能战斗中挑战提泰妮娅（智力 ${ti}）`, rate: (craft(g.s, p, { psychic: true }) - ti) / 6 },
    ]);
    const win = v === 'ob' ? yield* royalFight(g, p, '奥伯龙', ob, false) : yield* royalFight(g, p, '提泰妮娅', ti, true);
    if (win) throw new GameOver(p.seat, `在四季之战中击败了${v === 'ob' ? '奥伯龙' : '提泰妮娅'}`);
    if (!alive(p)) return;
    if (!(yield* g.fetchSave(p, '失去全部命运', p.fate))) {
      p.fate = 0;
      p.dark = 0;
    }
    dropPath(g, p, '天命之约');
    g.moveTo(p, FOREST, '败退回');
    throw new EndTurn('四季之战落败');
  }
  const id = p.path;
  if (!id) {
    g.log(`${p.name} 没有路途，天命之约什么也没发生`, { seat: p.seat });
  } else {
    g.log(`${p.name} 直面【${cardName(id)}】的天命`, { kind: 'card', seat: p.seat, card: id });
    // 漫游癖：第一次结算时把路途面朝下留着
    if (g.s.ending === 'end_wanderlust') wanderlustKeep(g, p);
    const to = yield* pathDestiny(g, p, id);
    if (p.path === id) dropPath(g, p, '天命之约');
    if (to && alive(p)) {
      g.moveTo(p, to, '被天命指引');
      throw new Moved(true);
    }
  }
  if (alive(p) && p.space === MEETING_WITH_DESTINY) {
    g.log(`${p.name} 走出了林地`, { seat: p.seat });
    g.moveTo(p, FOREST, '走出林地，来');
  }
}

/** 路途牌的天命效果；返回要移到的格子（若有） */
function* pathDestiny(g: Game, p: Player, id: string): Gen<string | null> {
  const outerMiddle = [...OUTER, ...MIDDLE];
  switch (id) {
    case 'clear_path': {
      // 林地和内域以外的任意一格（含其他角落版图；城市监狱除外）
      const spaces = Object.keys(g.s.spaces).filter((x) => !['inner', 'crown', 'woodland'].includes(regionOf(x)) && x !== 'c30');
      return yield* pickSpace(g, p, spaces, '坦途：移到林地和内域以外的任意一格');
    }
    case 'dangerous_path':
      if (yield* royalFight(g, p, '玛布女王', 10, 'choose')) yield* gainDestiny(g, p);
      return alive(p) ? spacesOfKind('warlocks_cave')[0] ?? null : null;
    case 'ill_fated_path':
      if (p.fate >= fateValue(p)) yield* gainDestiny(g, p);
      return null;
    case 'mages_path':
      if (yield* royalFight(g, p, '玛布女王', craft(g.s, p) * 2, false)) yield* gainDestiny(g, p);
      return null;
    case 'warriors_path':
      if (yield* royalFight(g, p, '玛布女王', strength(g.s, p) * 2, true)) yield* gainDestiny(g, p);
      return null;
    case 'mystic_path':
      if (yield* royalFight(g, p, '玛布女王', 6, true)) {
        yield* g.gainSpell(p, 3);
        yield* g.fixSpells(p);
      }
      return null;
    case 'path_of_burdens': {
      const mo = p.objects.filter((o) => CARD[o.id]?.type === 'magic' && kindOf(o.id) !== 'talisman');
      if (mo.length) {
        const v = yield* g.ask(p.seat, 'choice', '重负之途：要不要弃掉 1 件魔法物品，换 1 张天命？', [{ v: 'no', label: '不换', rate: 0 }, ...mo.map((o) => ({ v: String(o.uid), label: `弃掉【${cardName(o.id)}】`, rate: 0.5 }))]);
        const o = mo.find((x) => String(x.uid) === v);
        if (o) {
          dropCard(g, p, o);
          yield* gainDestiny(g, p);
        }
      }
      return yield* pickSpace(g, p, OUTER, '重负之途：移到外域的任意一格');
    }
    case 'path_of_folly':
      yield* gainDestiny(g, p);
      return yield* pickSpace(g, p, outerMiddle, '愚行之途：移到外域或中域的任意一格');
    case 'path_of_fortune':
      if (p.gold >= 5 && (yield* g.yesNo(p.seat, '财运之途：要不要付 5 金币换 1 张天命？', '付 5 金币', '不换', [0.7, 0]))) {
        g.loseGold(p, 5);
        yield* gainDestiny(g, p);
      }
      return null;
    case 'path_of_glory':
      if (p.trophies.length >= 3 && (yield* g.yesNo(p.seat, '荣耀之途：要不要弃掉 3 张战利品，换 1 张天命？', '换', '不换', [0.6, 0]))) {
        const pick = [...p.trophies].sort((a, b) => enemyValue(a) - enemyValue(b)).slice(0, 3);
        for (const t of pick) {
          p.trophies = p.trophies.filter((x) => x !== t);
          g.discard(t);
        }
        yield* gainDestiny(g, p);
      }
      return null;
    case 'path_of_greed': {
      const qs = g.others(p).filter((q) => q.gold > 0 || q.objects.some((o) => !protectedObj(o)));
      if (qs.length) {
        const opts: Option[] = [];
        for (const q of qs) {
          if (q.gold > 0) opts.push({ v: `${q.seat}:gold`, label: `拿走 ${q.name} 的全部金币（${q.gold}）`, rate: q.gold / 6 });
          for (const o of q.objects.filter((x) => !protectedObj(x))) opts.push({ v: `${q.seat}:${o.uid}`, label: `拿走 ${q.name} 的【${cardName(o.id)}】`, rate: itemValue(g, p, o) });
        }
        const [seat, what] = (yield* g.ask(p.seat, 'take', '贪婪之途：从别人那里拿走什么？', opts)).split(':');
        const q = g.p(Number(seat));
        if (what === 'gold') {
          g.gainGold(p, q.gold);
          q.gold = 0;
        } else {
          yield* g.takeFrom(p, q, q.objects.find((x) => String(x.uid) === what)!);
        }
      }
      return spacesOfKind('city')[0] ?? null;
    }
    case 'path_of_respite':
      if (p.lives > 1) {
        p.lives = 1;
        g.log(`${p.name} 的生命只剩 1 条`, { kind: 'loss', seat: p.seat });
      }
      yield* gainDestiny(g, p);
      return spacesOfKind('tavern')[0] ?? null;
    case 'path_of_wisdom': {
      const v = yield* g.ask(p.seat, 'choice', '智慧之途：获得 1 点力量还是智力？', [{ v: 'str', label: '力量', rate: 0.5 }, { v: 'craft', label: '智力', rate: 0.5 }]);
      if (v === 'str') g.gainStr(p, 1);
      else yield* g.gainCraft(p, 1);
      return null;
    }
    case 'path_of_the_determined': {
      yield* gainDestiny(g, p);
      const t = g.takeTalisman();
      if (t) yield* g.give(p, t);
      return PORTAL;
    }
    case 'path_of_the_seelie':
      if (yield* royalFight(g, p, '奥伯龙王', 7 + lightFate(p), false)) yield* gainDestiny(g, p);
      return null;
    case 'path_of_the_unseelie':
      if (yield* royalFight(g, p, '提泰妮娅女王', 7 + darkFate(p), true)) yield* gainDestiny(g, p);
      return null;
    case 'runebound_path': {
      let n = 0;
      for (const q of g.living()) {
        if (yield* g.fetchSave(q, `弃掉全部 ${q.spells.length} 个法术`, q.spells.length)) continue;
        n += q.spells.length;
        for (const c of q.spells) g.discard(c);
        q.spells = [];
      }
      g.log(`所有角色的法术都被弃掉了（共 ${n} 个）`, { kind: 'warn' });
      if (n >= 3) yield* gainDestiny(g, p);
      return yield* pickSpace(g, p, spacesOfKind('runes'), '符文缚途：移到一处符文格');
    }
    case 'secret_path':
      return yield* pickSpace(g, p, spacesOfKind('woods').filter((x) => !inWoodland(x)), '隐秘之途：移到林地以外的一处树林');
    case 'vile_path':
      if (p.lives >= lifeValue(p)) yield* gainDestiny(g, p);
      return spacesOfKind('cursed_glade')[0] ?? null;
    case 'wyrd_path': {
      const wd = p.pathDestiny;
      if (wd && p.fate >= 4 && (yield* g.yesNo(p.seat, `宿命之途：要不要花 4 点命运，获得天命【${cardName(wd)}】？`, '花 4 点命运', '不换', [0.7, 0]))) {
        for (let i = 0; i < 4; i++) spend(p, lightFate(p) > 0 ? 'light' : 'dark');
        p.pathDestiny = undefined;
        (p.destinies ??= []).push(wd);
        g.log(`${p.name} 获得天命【${cardName(wd)}】`, { kind: 'gain', seat: p.seat });
      }
      return null;
    }
  }
  return null;
}

// ---------- 漫游癖结局 ----------

const wanderKey = (p: Player) => `wander${p.seat}`;
const WANDER_SPACES = ['treasure_chamber', 'eyrie', 'town_square', 'meeting_with_destiny'];
function wanderlustKeep(g: Game, p: Player) {
  if (!p.path) return;
  const k = `wanderDone${p.seat}:${SPACE[p.space].kind}`;
  if (g.s.ext[k]) return;
  g.s.ext[k] = true;
  g.s.ext[wanderKey(p)] = ((g.s.ext[wanderKey(p)] as number | undefined) ?? 0) + 1;
  g.log(`${p.name} 把【${cardName(p.path)}】面朝下收好（共 ${g.s.ext[wanderKey(p)]} 张）`, { kind: 'gain', seat: p.seat });
  p.path = undefined;
}

// ---------- 小工具 ----------

/** 在别人回合里替他选格子：他左边的角色把他传送到内域以外的任意一格 */
function* leftTeleport(g: Game, p: Player): Gen {
  const n = g.s.players.length;
  let q = g.p((p.seat + 1) % n);
  for (let k = 2; !alive(q) && k <= n; k++) q = g.p((p.seat + k) % n);
  const spaces = Object.keys(g.s.spaces).filter((x) => !['inner', 'crown'].includes(regionOf(x)) && x !== 'c30');
  const to = yield* g.ask(q.seat, 'target', `把 ${p.name} 传送到哪里？（内域以外）`, spaces.map((x) => ({ v: x, label: spaceName(x), rate: q === p ? 0 : SPACE[x].kind === 'desert' ? 0.5 : 0 })), { spaces });
  g.moveTo(p, to, `被 ${q.name} 传送`);
}
const fateSideChoice = function* (g: Game, chooser: Player, who: Player, prompt: string): Gen<Side> {
  return (yield* g.ask(chooser.seat, 'choice', prompt, [
    { v: 'light', label: '光明命运', rate: chooser === who ? 0.3 : 0 },
    { v: 'dark', label: '黑暗命运', rate: chooser === who ? 0.2 : 0.3 },
  ])) as Side;
};

// ---------- 天命的触发与花费、断线术 ----------

/** 拥有某张天命的存活角色（含利亚法尔之石、宿命之途上的） */
const holders = (g: Game, id: string) => g.living().filter((q) => hasDestiny(g, q, id));
/** 天命触发的“恢复 1 点命运”：命运已满就不恢复 */
const topUp = (g: Game, q: Player, side: Side) => {
  if (q.fate < fateValue(q)) g.replenishFate(q, 1, side);
};
/** 天选者的触发里又恢复了命运：不再引发天选者 */
let fatedBusy = false;

/** 断线术：spender 花了 1 点命运，别的角色可以施放断线术取消这点命运的效果。返回 true 表示取消 */
function* cutThread(g: Game, spender: Player): Gen<boolean> {
  if (!on(g) || spellImmune(g.s, spender)) return false;
  for (const q of g.others(spender)) {
    const c = g.castable(q, 'cut_the_thread');
    const s = ownSide(q);
    if (!c || !s || !canCastNow(g, q)) continue;
    // AI：黑暗面看对方命运多少，光明面看自己缺多少命运
    const rate = s === 'dark' ? 0.1 * spender.fate - 0.1 : 0.15 * (fateValue(q) - q.fate) - 0.1;
    const what = s === 'dark' ? `${spender.name} 失去全部命运` : '你恢复全部命运';
    if (!(yield* g.yesNo(q.seat, `${spender.name} 花了 1 点命运：要不要施放【断线术】取消它的效果？（${what}）`, '施放', '不理会', [rate, 0], { resp: { src: 'cut_the_thread' } }))) continue;
    if (!(yield* castSpell(g, q, c, false, spender))) continue;
    // 被反射：不取消，黑暗面的“失去全部命运”落到施法者身上
    const reflected = takeReflected(g);
    if (!reflected) g.log(`【断线术】：${spender.name} 这点命运的效果被取消了`, { kind: 'warn', seat: q.seat });
    if (s === 'light' && !reflected) g.replenishFate(q);
    else if (s === 'dark') {
      const t = reflected ? q : spender;
      if (!(yield* g.fetchSave(t, '失去全部命运', t.fate))) {
        t.fate = 0;
        t.dark = 0;
        g.log(`${t.name} 失去了全部命运`, { kind: 'loss', seat: t.seat });
      }
    }
    return !reflected;
  }
  return false;
}

/** 花 1 点命运发动一个效果：先付命运，断线术可以取消效果。返回 false 表示效果被取消（命运照样花掉） */
function* payFate(g: Game, p: Player, side: Side): Gen<boolean> {
  spend(p, side);
  return !(yield* cutThread(g, p));
}

/** 富有者：把光明命运当作金币花 —— 引擎里付金币的地方太多，改为付钱前先换成金币（这不算“获得金币”） */
function* wealthyPay(g: Game, p: Player, n: number): Gen {
  for (let i = 0; i < n && spendLight(p) > 0; i++) {
    if (!(yield* payFate(g, p, 'light'))) continue;
    p.gold++;
    g.log(`${p.name} 把 1 点光明命运当作 1 金币`, { seat: p.seat });
  }
}
/** 要花钱的格子：到这里时富有者可以先把光明命运换成金币 */
const SHOP_KINDS = ['city', 'village'];

/** AI 用：这张刚抽到的牌有多不想遭遇（越大越想弃掉） */
function threat(g: Game, p: Player, c: CardInst): number {
  const d = CARD[c.id];
  if (d.type === 'enemy') return (enemyValue(c) - (d.str === undefined ? craft(g.s, p) : strength(g.s, p, { battle: true }))) / 4;
  if (['object', 'magic', 'follower'].includes(d.type)) return -0.5;
  return -0.1;
}

// ---------- 变形 / 斯库尔德 ----------

const xformKey = (p: Player) => `xform${p.seat}`;
interface Xform { orig: string; align: Player['align']; left: number }
/** 变形结束：换回原来的角色卡 */
function* revert(g: Game, p: Player): Gen {
  const xf = g.s.ext[xformKey(p)] as Xform | undefined;
  if (!xf) return;
  delete g.s.ext[xformKey(p)];
  p.char = xf.orig;
  p.align = xf.align;
  g.log(`${p.name} 恢复了原形：${CHARACTER[xf.orig].name}`, { kind: 'warn', seat: p.seat });
  for (const o of [...p.objects]) if (!canOwn(p, o.id)) g.ditch(p, o);
  yield* g.fixObjects(p);
  yield* g.fixSpells(p);
}

/** 斯库尔德的私人牌摞：state.decks 的键；抽完前代替哪个牌堆记在 ext */
const skuldKey = (p: Player) => `skuld${p.seat}`;
const skuldFrom = (p: Player) => `skuldFrom${p.seat}`;
/** 正在算“不看私人牌摞时抽哪个牌堆” */
let skuldBusy = false;
function baseDeck(g: Game, p: Player): AdvDeck {
  skuldBusy = true;
  try {
    return g.deckFor(p);
  } finally {
    skuldBusy = false;
  }
}
/** 牌堆的数组（末尾是牌堆顶） */
function deckList(g: Game, d: AdvDeck): string[] {
  if (d === 'adventure') return g.s.adventure;
  if (d === 'dungeon') return g.s.dungeonDeck;
  return (g.s.decks[d] ??= []);
}
/** 私人牌摞放回原牌堆顶（原顺序） */
function returnSkuld(g: Game, p: Player) {
  const pile = g.s.decks[skuldKey(p)];
  const from = g.s.ext[skuldFrom(p)] as AdvDeck | undefined;
  if (pile?.length && from) deckList(g, from).push(...pile);
  delete g.s.decks[skuldKey(p)];
  delete g.s.ext[skuldFrom(p)];
}

// ---------- 延后处理的天命反应 ----------
// 失去 / 获得生命、抛弃随从都在同步代码里发生，不能当场提问：先记下来，回合结束时再问

interface DoomEntry { seat: number; n: number }
interface NobleEntry { seat: number; uid: number; space: string }
/** 高贵者能拿走的随从：真正的随从牌（不含复活 / 魅惑 / 奴役的敌人、自动随从，也不含老妖婆、骚灵这类缠身的牌） */
const nobleable = (f: CardInst) => CARD[f.id]?.type === 'follower' && !f.raised && !f.charmed && !f.bound && !f.auto && !['cursed_by_a_hag', 'poltergeist', 'haunting_poltergeist'].includes(f.id);
function* settleReactions(g: Game): Gen {
  // 丽安南：本回合因获得力量而欠下的生命
  const lq = (g.s.ext.leananQueue ?? []) as number[];
  delete g.s.ext.leananQueue;
  for (const seat of lq) {
    const t = g.p(seat);
    if (alive(t)) yield* g.loseLife(t, 1, '丽安南');
  }
  // 厄运者：让别人这次恢复 / 获得的生命 -1
  const dq = (g.s.ext.doomQueue ?? []) as DoomEntry[];
  delete g.s.ext.doomQueue;
  for (const e of dq) {
    const t = g.p(e.seat);
    if (!alive(t) || t.lives <= 1) continue;
    for (const q of holders(g, 'the_doomed')) {
      if (q === t || spendDark(q) <= 0 || darkBlocked(g, q)) continue;
      if (!(yield* g.yesNo(q.seat, `厄运者：${t.name} 本回合恢复 / 获得了 ${e.n} 条生命，要不要花 1 点黑暗命运让他少得 1 条？`, '花命运', '不理会', [t.lives <= 2 ? 0.5 : 0.2, 0], { resp: { src: 'the_doomed' } }))) continue;
      if (!(yield* payFate(g, q, 'dark'))) continue;
      t.lives--;
      g.log(`厄运者：${t.name} 少得了 1 条生命`, { kind: 'loss', seat: t.seat });
      break;
    }
  }
  // 高贵者：拿走别人抛弃的随从
  const nq = (g.s.ext.nobleQueue ?? []) as NobleEntry[];
  delete g.s.ext.nobleQueue;
  for (const e of nq) {
    const st = g.s.spaces[e.space];
    const c = st?.cards.find((x) => x.uid === e.uid);
    if (!c) continue;
    for (const q of holders(g, 'the_noble')) {
      if (q.seat === e.seat || spendLight(q) <= 0 || !canOwn(q, c.id) || hasFol(q, 'cursed_by_a_hag')) continue;
      if (!(yield* g.yesNo(q.seat, `高贵者：要不要花 1 点光明命运，拿走 ${g.p(e.seat).name} 抛弃的【${cardName(c.id)}】？`, '拿走', '不要', [0.4, 0], { resp: { src: 'the_noble' } }))) continue;
      if (!(yield* payFate(g, q, 'light'))) break;
      st.cards = st.cards.filter((x) => x !== c);
      yield* g.give(q, c);
      break;
    }
  }
}

register({
  ending: {
    end_wanderlust: {
      id: 'end_wanderlust', pack: 'woodland', name: '漫游癖', revealedOnly: true, requires: ['dungeon', 'highland', 'city', 'woodland'],
      text: '进入地下城、高地、城市或林地时抽 1 张路途；带着路途第一次遭遇宝藏室、鹰王之巢、市镇广场或天命之约时，把路途面朝下留着（阵亡也保留）。第一个带着 3 张以上面朝下路途登上谕令王冠的角色获胜。',
      crownReady: (g, p) => ((g.s.ext[wanderKey(p)] as number | undefined) ?? 0) >= 3,
      *crownArrive(g, p) {
        const n = (g.s.ext[wanderKey(p)] as number | undefined) ?? 0;
        if (n >= 3) throw new GameOver(p.seat, `带着 ${n} 张走过的路途登上了谕令王冠`);
        g.log(`${p.name} 走过的路途还不够（${n}/3）`, { seat: p.seat });
      },
      *crownTurn(g, p) {
        const n = (g.s.ext[wanderKey(p)] as number | undefined) ?? 0;
        if (n >= 3) throw new GameOver(p.seat, `带着 ${n} 张走过的路途登上了谕令王冠`);
        return true;
      },
    },
    end_war_of_seasons: {
      id: 'end_war_of_seasons', pack: 'woodland', name: '四季之战', requires: ['woodland'],
      // 四季之战开打后，王冠上什么也不会发生，要去天命之约挑战奥伯龙 / 提泰妮娅
      crownReady: (g) => !g.s.ext.seasons,
      text: '第一个登上王冠的角色在结局牌上放 1 点命运（光明或黑暗），所有人的命运都收到这张牌上，所有人都移到森林；他获得 1 点命运，再行动一回合。之后抵达天命之约的角色改为挑战奥伯龙（力量 10 + 牌上黑暗命运）或提泰妮娅（智力 10 + 牌上光明命运），第一个击败他们的角色获胜。',
      *crownArrive(g, p) {
        if (g.s.ext.seasons) return;
        const side = yield* fateSideChoice(g, p, p, '四季之战：在结局牌上放哪种命运？');
        const ws = { light: 0, dark: 0 };
        ws[side]++;
        for (const q of g.living()) {
          ws.dark += darkFate(q);
          ws.light += lightFate(q);
          q.fate = 0;
          q.dark = 0;
          dropPath(g, q, '四季之战');
          g.moveTo(q, FOREST, '被卷入四季之战，来');
          q.inner = null;
        }
        g.s.ext.seasons = ws;
        g.log(`四季之战开始了：牌上有 ${ws.light} 点光明命运、${ws.dark} 点黑暗命运`, { kind: 'warn' });
        g.gainFate(p, 1);
        g.s.extraTurns++;
        throw new EndTurn('四季之战');
      },
      *crownTurn() {
        return true;
      },
    },
    end_judged_by_fate: {
      id: 'end_judged_by_fate', pack: 'woodland', name: '命运审判', hiddenOnly: true,
      text: '揭晓时内域的角色都被传送到威能之门，此后不能再进入内域。每名角色在回合开始时掷 1 颗骰（每点命运 +1）：1–2 被杀死，3–4 失去 1 条生命，5–6 失去全部命运，7+ 失去 1 点命运。最后存活的角色获胜。',
      *crownArrive(g) {
        g.s.ext.noInner = true;
        for (const q of g.living()) if (['inner', 'crown'].includes(regionOf(q.space))) {
          g.moveTo(q, PORTAL, '被命运审判逐出，来');
          q.inner = null;
        }
        throw new EndTurn('命运审判');
      },
      *turnStart(g, p) {
        if (!g.s.ext.noInner || !alive(p)) return;
        const bonus = p.fate;
        const [d] = yield* g.roll(p, 1, `命运审判（+${bonus}）`, { rate: (x) => (x[0] + bonus >= 7 ? 1 : x[0] + bonus >= 5 ? -0.2 : -1), fate: false });
        const r = d + bonus;
        if (r <= 2) yield* g.loseLife(p, p.lives, '命运审判');
        else if (r <= 4) yield* g.loseLife(p, 1, '命运审判');
        else if (r <= 6) {
          if (yield* g.fetchSave(p, '失去全部命运', p.fate)) return;
          p.fate = 0;
          p.dark = 0;
          g.log(`${p.name} 失去了全部命运`, { kind: 'loss', seat: p.seat });
        } else yield* forceOne(g, p, lightFate(p) > 0 ? 'light' : 'dark');
      },
      *crownTurn() {
        return true;
      },
    },
  },

  space: {
    *faerie_ring(g, p) {
      g.replenishFate(p, 1);
      const [d] = yield* g.roll(p, 1, '妖精环', { rate: (x) => [0, -1, -0.6, -0.5, 0.4, 0.5, 0.6][x[0]] });
      if (d === 1) {
        if (yield* g.fetchSave(p, '失去全部命运', p.fate)) return;
        p.fate = 0;
        p.dark = 0;
        g.log(`${p.name} 受到诅咒，失去全部命运`, { kind: 'loss', seat: p.seat });
      } else if (d === 2) yield* missTurn(g, p, false);
      else if (d === 3) yield* g.loseLife(p, 1, '妖精环');
      else if (d === 4) g.heal(p, 1);
      else if (d === 5) g.gainFate(p, 1);
      else yield* g.gainSpell(p, 1);
    },
    *witch_tree(g, p) {
      const [d] = yield* g.roll(p, 1, '女巫树', {});
      const i = WOODLAND.indexOf(p.space);
      const j = d % 2 === 0 ? Math.min(WOODLAND.length - 1, i + d) : i - d;
      const to = j < 0 ? FOREST : WOODLAND[j];
      g.moveTo(p, to, d % 2 === 0 ? `被女巫树送向前 ${d} 格，来` : `被女巫树赶回 ${d} 格，来`);
      throw new Moved(true);
    },
    *crossroads(g, p) {
      const sum = strength(g.s, p) + craft(g.s, p);
      const dice = yield* g.roll(p, 2, '十字路口', { rate: (x) => (x[0] + x[1] < sum ? 1 : -0.5) });
      if (dice[0] + dice[1] < sum) {
        const to = yield* pickSpace(g, p, spacesOfKind('woods'), '十字路口：移到任意一处树林');
        g.moveTo(p, to, '穿过十字路口来');
        throw new Moved(true);
      }
      dropPath(g, p, '十字路口');
      const id = g.s.decks.path?.pop();
      if (id) yield* setPath(g, p, id);
    },
    *mystic_glen(g, p) {
      const dice = yield* g.roll(p, 2, '秘境幽谷', {});
      if (dice[0] === dice[1]) {
        const to = yield* pickSpace(g, p, [SWAMPLAND, FAERIE_RING], '秘境幽谷：掷出了对子，传送到哪里？');
        g.moveTo(p, to, '被幽谷传送');
        throw new Moved(true);
      }
      yield* drawCards(g, p, Math.abs(dice[0] - dice[1]));
      yield* resolveCards(g, p, { blocked: false });
    },
    *mabs_lair(g, p) {
      const n = destiniesOf(p).length;
      const st = strength(g.s, p, { battle: true });
      const cr = craft(g.s, p, { psychic: true });
      const psychic = (yield* g.ask(p.seat, 'choice', `玛布的巢穴：与玛布女王交战（力量 ${QUEEN_MAB.str}、智力 ${QUEEN_MAB.craft}；你每有 1 张天命她的攻击 +${QUEEN_MAB.perDestiny}）`, [
        { v: 'str', label: `战斗（你的力量 ${st}）`, rate: (st - QUEEN_MAB.str - n * 3) / 6 },
        { v: 'craft', label: `灵能战斗（你的智力 ${cr}）`, rate: (cr - QUEEN_MAB.craft - n * 3) / 6 },
      ])) === 'craft';
      const r = yield* fightCreature(g, p, { name: '玛布女王', value: (psychic ? QUEEN_MAB.craft : QUEEN_MAB.str) + n * QUEEN_MAB.perDestiny, psychic, inner: true, art: 'queen_mab' }, { noEvade: true, noProxy: true });
      if (r === 'win') yield* gainDestiny(g, p);
      else if (r === 'lose' || r === 'tie') throw new EndTurn();
    },
    *meeting_with_destiny(g, p) {
      yield* meetDestiny(g, p);
    },
  },

  enemy: {
    puca: {
      *before(g, p, c) {
        const s = fbSide(p, c.id);
        if (s === 'light') for (const q of g.living()) g.gainFate(q, 1);
        else if (s === 'dark') for (const q of g.living()) yield* forceOne(g, q, lightFate(q) > 0 ? 'light' : 'dark');
      },
    },
    breeze_sylph: {
      *before(g, p, c) {
        const s = fbSide(p, c.id);
        if (s === 'light') g.gainFate(p, 1, 'light');
        else if (s === 'dark') yield* forceOne(g, p, 'dark');
      },
    },
    storm_sylph: {
      *before(g, p, c) {
        const s = fbSide(p, c.id);
        if (s === 'dark') g.gainFate(p, 1, 'dark');
        else if (s === 'light') yield* forceOne(g, p, 'light');
      },
    },
    white_stag: {
      *before(g, p, c) {
        const s = fbSide(p, c.id);
        if (s === 'light') g.gainFate(p, 1, 'dark');
        else if (s === 'dark') g.gainFate(p, 1, 'light');
      },
    },
    boggart: {
      *before(g, p, c) {
        const s = fbSide(p, c.id);
        if (s === 'dark') g.loseGold(p, 1);
        else if (s === 'light') g.loseGold(p, p.gold);
      },
    },
    brownie: {
      *before(g, p, c) {
        const s = fbSide(p, c.id);
        if (s === 'light') g.gainGold(p, 1);
        else if (s === 'dark') g.loseGold(p, 1);
      },
    },
    vassal_of_mab: {
      *before(g, p, c) {
        const s = fbSide(p, c.id);
        if (s === 'light') yield* g.forceStr(p, 1);
        else if (s === 'dark') yield* g.forceCraft(p, 1);
      },
    },
    coblynau: { *before(g, p, c) { yield* digUp(g, p, c, { dark: ['object', 'magic', 'place'], light: ['enemy', 'stranger'] }); } },
    knocker: { *before(g, p, c) { yield* digUp(g, p, c, { light: ['object', 'magic', 'follower'], dark: ['enemy', 'place'] }); } },
    red_cap: {
      *onDefeat(g, p, c) {
        const s = fbSide(p, c.id);
        if (s === 'dark') yield* g.loseLife(p, 1, '红帽');
        else if (s === 'light') yield* g.loseLife(p, p.lives, '红帽');
      },
    },
    sidhe: {
      *onDefeat(g, p, c) {
        const s = fbSide(p, c.id);
        if (s === 'light') yield* g.loseLife(p, 1, '希德');
        else if (s === 'dark') yield* g.loseLife(p, p.lives, '希德');
      },
    },
    sluagh: {
      *onDefeat(g, p, c) {
        const s = fbSide(p, c.id);
        const fol = p.followers.filter((f) => f.id !== 'cursed_by_a_hag');
        if (!fol.length || !s) return;
        if (yield* g.fetchSave(p, s === 'dark' ? '被斯鲁亚带走 1 名随从' : '被斯鲁亚带走全部随从', s === 'dark' ? pickWorth(fol) : lossWorth(fol))) return;
        let kill = fol;
        if (s === 'dark' && fol.length > 1) {
          const v = yield* g.ask(p.seat, 'drop', '斯鲁亚：哪名随从被带走？', fol.map((f) => ({ v: String(f.uid), label: cardName(f.id), rate: -itemValue(g, p, f) })));
          kill = fol.filter((f) => String(f.uid) === v);
        }
        g.log(`斯鲁亚要带走 ${p.name} 的${kill.map((f) => `【${cardName(f.id)}】`).join('、')}`, { kind: 'loss', seat: p.seat });
        for (const f of kill) yield* g.killFollower(p, f, '斯鲁亚');
        yield* g.fixObjects(p);
      },
    },
    shaefoal: {
      *onDefeat(g, p) {
        // 逆时针 4 格：林地里逆箭头，走出入口后在外域接着逆时针走；在主版图等其他地方同样逆时针
        const to = ccw(p.space, 4);
        if (to !== p.space) {
          g.moveTo(p, to, '被妖驹撞退');
          throw new EndTurn('妖驹');
        }
      },
    },
    big_bad_wolf: {
      *onDefeat(g, p) {
        const fol = p.followers.filter((f) => f.id !== 'cursed_by_a_hag');
        if (!fol.length) return;
        const v = fol.length === 1 ? String(fol[0].uid) : yield* g.ask(p.seat, 'drop', '大坏狼：抛弃哪名随从？', fol.map((f) => ({ v: String(f.uid), label: cardName(f.id) })));
        g.ditch(p, fol.find((f) => String(f.uid) === v)!);
      },
    },
    earthbreaker: {
      *onDefeat(g, p) {
        const region = regionOf(p.space);
        const all: { sp: string; c: CardInst }[] = [];
        for (const [id, st] of Object.entries(g.s.spaces)) if (SPACE[id].region === region) for (const c of st.cards) if (['place', 'object', 'magic', 'stranger'].includes(CARD[c.id]?.type) && !c.jailed) all.push({ sp: id, c });
        if (!all.length) return;
        const v = yield* g.ask(p.seat, 'target', '裂地者：弃掉本区域哪张地点、物品或怪客？', all.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.sp)}的【${cardName(x.c.id)}】` })));
        const pick = all.find((x) => String(x.c.uid) === v)!;
        removeAt(g, pick.sp, pick.c);
        g.discard(pick.c);
      },
    },
    wyrd_dragon: {
      *onKill(g, p, c) {
        const s = fbSide(p, c.id);
        yield* keepTrophy(g, p, c, false);
        if (s === 'dark') g.gainFate(p, 1);
        else if (s === 'light') yield* g.gainSpell(p, 1);
      },
    },
    wyrdling: {
      *before(g, p, c) {
        const s = fbSide(p, c.id);
        if (bound(p) === 'unbound') {
          g.log(`宿命异种吞掉了 ${p.name} 的这一回合`, { kind: 'warn', seat: p.seat });
          throw new EndTurn('宿命异种');
        }
        if (s) yield* forceAll(g, p, s);
      },
      forceStat: (g, p) => (bound(p) === 'dark' || (bound(p) === 'fateless' && fbSide(p, 'wyrdling') === 'dark') ? 'craft' : 'str'),
    },
    fomorian: {
      *onKill(g, p, c) {
        const s = fbSide(p, c.id);
        if (s === 'dark') {
          g.gainStr(p, 1);
          g.s.spaces[p.space].cards.push(c);
        } else if (s === 'light') g.discard(c);
        else yield* keepTrophy(g, p, c, false);
      },
    },
    fae_witch: {
      extraDie: true,
      // 掷出对子：战斗结算完之后变成蟾蜍 3 回合（打输 / 打平回合本来就结束；打赢了先收战利品再结束回合）
      *afterDoubles(g, p, _c, result) {
        g.log('妖精女巫掷出了对子', { kind: 'warn', seat: p.seat });
        if (result === 'win') g.s.ext[`witchToad${p.seat}`] = true;
        else g.toadify(p);
      },
    },
    thieving_piskies: {
      *onKill(g, p, c) {
        const qs = g.living().filter((q) => q !== p);
        if (!qs.length) return void g.discard(c);
        // 先暂放在战利品里（不让牌悬空），选好再移过去
        p.trophies.push(c);
        const t = g.p(Number(yield* g.ask(p.seat, 'target', '偷窃小精灵：放到哪名角色那里？', qs.map((q) => ({ v: String(q.seat), label: `${q.name}（${spaceName(q.space)}）`, rate: q.objects.length / 4 })))));
        p.trophies = p.trophies.filter((x) => x !== c);
        g.s.spaces[t.space].cards.push(c);
        const list = t.objects.filter((o) => !protectedObj(o));
        if (list.length) {
          const v = list.length === 1 ? String(list[0].uid) : yield* g.ask(t.seat, 'drop', '偷窃小精灵：抛弃哪件物品？', list.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemValue(g, t, o) })));
          g.ditch(t, list.find((o) => String(o.uid) === v)!);
          yield* g.fixSpells(t);
        }
      },
    },
    scythian_unicorn: {
      *onKill(g, p, c) {
        g.heal(p, 1);
        yield* keepTrophy(g, p, c, true);
      },
    },
    servant_of_mab: {
      *onDefeat(g, p, c) {
        yield* loseDestiny(g, p);
        for (const q of g.others(p)) {
          const s = fbSide(q, c.id);
          if (s) yield* forceAll(g, q, s);
        }
      },
    },
    verdandi: {
      *onKill(g, p, c) {
        g.discard(c);
        yield* gainDestiny(g, p);
      },
    },
    woodland_drake: {
      value: (g, p) => 6 + (SPACE[p.space]?.kind === 'woods' ? 3 : 0),
    },
  },

  onDraw: {
    *baba_yagas_hut(g, p, c) {
      p.followers.push(c);
      g.log(`芭芭雅嘎的小屋长出鸡腿，跟上了 ${p.name}`, { kind: 'warn', seat: p.seat, card: c.id });
      return true;
    },
  },

  onGain: {
    *stone_of_lia_fal(g, p, c) {
      if (c.held?.length) return;
      const d = g.s.decks.destiny?.pop();
      if (d) {
        c.held = [d];
        g.log(`利亚法尔之石里蕴含着天命【${cardName(d)}】`, { seat: p.seat });
      }
    },
    *titanias_wand(g, p, c) {
      if (c.held?.length) return;
      const s = g.drawSpellCard();
      if (s) c.held = [s.id];
    },
  },

  // ---------------- 事件 ----------------
  event: {
    *faerie_feast(g) {
      for (const q of g.living()) {
        const b = bound(q);
        if (b === 'light') yield* g.gainSpell(q, 1);
        else if (b === 'dark') g.gainLife(q, 1);
        else if (b === 'unbound') g.gainFate(q, 1);
        else yield* g.loseLife(q, 1, '妖精盛宴');
      }
    },
    *faerie_market(g, p) {
      const n = g.s.players.length;
      const order = Array.from({ length: n }, (_, k) => g.p((p.seat + k) % n)).filter(alive);
      const right = (q: Player) => order[(order.indexOf(q) - 1 + order.length) % order.length];
      if (order.length < 2) return;
      for (const q of order) {
        const to = right(q);
        const opts: Option[] = [
          ...q.objects.filter((o) => !protectedObj(o)).map((o) => ({ v: 'o' + o.uid, label: `交出【${cardName(o.id)}】`, rate: -itemValue(g, q, o) })),
          ...q.followers.filter((f) => f.id !== 'cursed_by_a_hag').map((f) => ({ v: 'f' + f.uid, label: `交出【${cardName(f.id)}】`, rate: -0.4 })),
          ...q.spells.map((s) => ({ v: 's' + s.uid, label: `交出法术【${cardName(s.id)}】`, rate: -0.3 })),
        ];
        if (!opts.length) continue;
        const v = yield* g.ask(q.seat, 'drop', `妖精集市：交给 ${to.name} 什么？`, opts);
        const all = [...q.objects, ...q.followers, ...q.spells];
        const c = all.find((x) => String(x.uid) === v.slice(1))!;
        q.objects = q.objects.filter((x) => x !== c);
        q.followers = q.followers.filter((x) => x !== c);
        q.spells = q.spells.filter((x) => x !== c);
        if (v[0] === 's') {
          to.spells.push(c);
          yield* g.fixSpells(to);
        } else yield* g.give(to, c);
        yield* g.fixSpells(q);
        yield* g.fixObjects(q);
      }
      for (const q of order) {
        const to = right(q);
        const opts: Option[] = [];
        if (q.lives > 1) opts.push({ v: 'life', label: '1 条生命', rate: -0.6 });
        if (q.fate > 0) opts.push({ v: 'fate', label: '1 点命运', rate: -0.2 });
        if (q.gold > 0) opts.push({ v: 'gold', label: '1 金币', rate: -0.1 });
        if (!opts.length) continue;
        const v = yield* g.ask(q.seat, 'choice', `妖精集市：交给 ${to.name} 什么？`, opts);
        if (v === 'life') {
          q.lives--;
          to.lives++;
        } else if (v === 'fate') {
          const side: Side = lightFate(q) > 0 ? 'light' : 'dark';
          spend(q, side);
          to.dark = darkFate(to) + (side === 'dark' ? 1 : 0);
          to.fate++;
        } else {
          q.gold--;
          to.gold++;
        }
      }
    },
    *faerie_trod(g, p) {
      dropPath(g, p, '妖精小径');
      const id = g.s.decks.path?.pop();
      if (id) yield* setPath(g, p, id);
    },
    *greenman(g, p) {
      if (p.align === 'neutral') g.gainLife(p, 1);
      else yield* g.loseLife(p, 1, '绿人');
    },
    *mysterious_mist(g, p) {
      const region = regionOf(p.space);
      const from = p.space;
      for (const q of g.living().filter((x) => regionOf(x.space) === region)) {
        const [d] = yield* g.roll(q, 1, '神秘迷雾', { rate: (x) => [0, -1, -0.2, 0.5, 0.4, 0.5, 0.2][x[0]] });
        if (d === 1) g.toadify(q);
        else if (d === 2) g.moveTo(q, FOREST, '被迷雾送');
        else if (d === 3) g.gainLife(q, 1);
        else if (d === 4) g.replenishFate(q);
        else if (d === 5) yield* g.gainSpell(q, 1);
        else g.moveTo(q, MYSTIC_GLEN, '被迷雾送');
      }
      // 等本区域所有角色都掷完再结束回合
      if (p.toad > 0) throw new EndTurn('变成蟾蜍');
      if (p.space !== from) throw new EndTurn('迷雾');
    },
    *old_growth(g, p) {
      const st = g.s.spaces[p.space];
      for (let i = 0; i < 3; i++) {
        const c = yield* g.drawCard(p, 'woodland', i === 0);
        if (!c) break;
        st.cards.push(c);
        g.log(`古木新生：长出了【${cardName(c.id)}】`, { kind: 'card', card: c.id });
      }
    },
    *skuld(g, p) {
      // 在林地遭遇时作用于林地牌堆：查看当前要抽的牌堆顶 10 张，每有 1 点命运可以弃掉 1 张，剩下的成为私人牌摞
      returnSkuld(g, p);
      const from = baseDeck(g, p);
      const deck = deckList(g, from);
      const top = deck.splice(Math.max(0, deck.length - 10));
      if (!top.length) return;
      g.log(`${p.name} 看见了自己的未来（${top.length} 张牌）`, { seat: p.seat });
      g.log(`斯库尔德的幻象（从上到下）：${[...top].reverse().map(cardName).join('、')}`, { to: p.seat });
      // 先摆成私人牌摞再挑要弃的牌：询问期间牌不悬空（top 就是这摞牌本身）
      g.s.decks[skuldKey(p)] = top;
      g.s.ext[skuldFrom(p)] = from;
      let left = p.fate;
      while (left > 0 && top.length) {
        const v = yield* g.ask(p.seat, 'choice', `斯库尔德：弃掉哪张？（还可以弃 ${left} 张，从上到下排列）`, [
          { v: 'done', label: '就这样', rate: 0 },
          ...top.map((id, i) => ({ v: String(i), label: cardName(id), rate: threat(g, p, { uid: 0, id }) })).reverse(),
        ]);
        if (v === 'done') break;
        const id = top.splice(Number(v), 1)[0];
        g.discard(g.inst(id));
        g.log(`${p.name} 弃掉了幻象中的【${cardName(id)}】`, { seat: p.seat, card: id });
        left--;
      }
      if (!top.length) {
        delete g.s.decks[skuldKey(p)];
        delete g.s.ext[skuldFrom(p)];
        return;
      }
      g.log(`${p.name} 面前放着 ${top.length} 张命中注定的牌`, { seat: p.seat });
    },
    *tapestry_rewoven(g, p) {
      for (const q of g.living()) flipAll(q);
      g.log('所有角色的命运都被翻了面', { kind: 'warn' });
      // 龙的覆盖板定下了胜利条件，不换结局
      if (g.s.ending !== 'command' && !g.s.ext.dragonOverlay) {
        const pool = Object.values(REG_ENDINGS()).filter((e) => g.s.options.packs.includes(e.pack) && !e.revealedOnly && e.id !== g.s.ending && (e.requires ?? []).every((x) => g.s.options.packs.includes(x)));
        if (pool.length) {
          g.s.ending = pool[g.rand(pool.length)].id;
          g.s.endingRevealed = false;
          g.log('替代结局被换成了一张新的暗置结局', { kind: 'warn' });
          // 新结局的开局设置（持光者的命运池等）照常做一次
          const nd = REG_ENDINGS()[g.s.ending];
          // 偷偷查看新的暗置结局
          g.log(`你偷看了新的结局：【${nd.name}】`, { to: p.seat });
          if (nd.setup) yield* nd.setup(g);
        }
      }
    },
    *transformed(g, p) {
      // 从未使用的角色卡（和阵亡换角色的候选相同）里随机抽 1 张盖在角色卡上
      const used = new Set(g.s.players.flatMap((q) => [...q.used, ...(q.char ? [q.char] : [])]));
      const cf = REG.ending[g.s.ending]?.charFilter;
      const pool = CHARACTERS.filter((c) => g.s.options.packs.includes(c.pack) && !used.has(c.id) && (!cf || cf(c.id)));
      if (!pool.length || !p.char) return void g.log('没有未使用的角色卡，变形没有发生', { seat: p.seat });
      const id = pool[g.rand(pool.length)].id;
      // 已经变形时再变：换成新的角色卡，原形和倒数重新算
      const prev = g.s.ext[xformKey(p)] as Xform | undefined;
      g.s.ext[xformKey(p)] = { orig: prev?.orig ?? p.char, align: prev?.align ?? p.align, left: 3 } satisfies Xform;
      p.char = id;
      p.align = CHARACTER[id].align;
      g.log(`${p.name} 变成了${CHARACTER[id].name}（3 回合）`, { kind: 'warn', seat: p.seat });
      for (const o of [...p.objects]) if (!canOwn(p, o.id)) g.ditch(p, o);
      yield* g.fixObjects(p);
      yield* g.fixSpells(p);
    },
    *master_of_fate(g, p) {
      for (const q of g.living()) {
        const side = yield* fateSideChoice(g, p, q, `命运主宰：${q === p ? '你' : q.name}获得哪种命运？`);
        g.gainFate(q, 1, side);
      }
    },
    *faerie_host(g) {
      const d = g.s.decks.woodland ?? [];
      const top = d.splice(Math.max(0, d.length - 10), 10);
      g.s.adventure.push(...top);
      g.log(`妖精大军：${top.length} 张林地牌被放到了冒险牌堆顶`, { kind: 'warn' });
    },
    *faerie_glade(g, p) {
      const c = yield* g.drawCard(p, 'woodland');
      if (c) {
        g.s.spaces[p.space].cards.push(c);
        g.log(`妖精空地：出现了【${cardName(c.id)}】`, { kind: 'card', card: c.id });
      }
    },
  },

  // ---------------- 怪客 ----------------
  stranger: {
    *archdruid(g, p, c) {
      if (p.align !== 'neutral') return void g.log('大德鲁伊只理会中立的角色', { seat: p.seat });
      discardHere(g, p, c);
      const v = yield* g.ask(p.seat, 'choice', '大德鲁伊：许什么愿？', [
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
        g.moveTo(p, to, '被大德鲁伊传送');
        throw new Moved(true);
      }
    },
    *baba_yaga(g, p) {
      const bonus = p.fate;
      const [d] = yield* g.roll(p, 1, `芭芭雅嘎（+${bonus}）`, { rate: (x) => Math.min(1, (x[0] + bonus - 4) / 4) });
      const r = d + bonus;
      if (r <= 1) yield* g.loseLife(p, p.lives, '芭芭雅嘎');
      else if (r <= 3) {
        g.toadify(p);
        throw new EndTurn('变成蟾蜍');
      } else if (r === 4) {
        const fol = p.followers.filter((f) => f.id !== 'cursed_by_a_hag');
        if (fol.length && !(yield* g.fetchSave(p, '被芭芭雅嘎杀死 1 名随从', pickWorth(fol)))) {
          const v = fol.length === 1 ? String(fol[0].uid) : yield* g.ask(p.seat, 'drop', '芭芭雅嘎：哪名随从被杀死？', fol.map((f) => ({ v: String(f.uid), label: cardName(f.id), rate: -itemValue(g, p, f) })));
          yield* g.killFollower(p, fol.find((f) => String(f.uid) === v)!, '芭芭雅嘎');
          yield* g.fixObjects(p);
        }
      } else if (r === 5) {
        const list = p.objects.filter((o) => !protectedObj(o));
        if (list.length && !(yield* g.fetchSave(p, '弃掉 1 件物品', pickWorth(list)))) {
          const v = yield* g.ask(p.seat, 'drop', '芭芭雅嘎：弃掉哪件物品？', list.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemValue(g, p, o) })));
          dropCard(g, p, list.find((o) => String(o.uid) === v)!);
          yield* g.fixSpells(p);
        }
      } else if (r === 6) yield* g.loseLife(p, 1, '芭芭雅嘎');
      else if (r === 7) {
        if (p.spells.length && !(yield* g.fetchSave(p, '失去 1 个法术', 1))) {
          const v = p.spells.length === 1 ? String(p.spells[0].uid) : yield* g.ask(p.seat, 'drop', '芭芭雅嘎：失去哪个法术？', p.spells.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: 0 })));
          const s = p.spells.find((x) => String(x.uid) === v)!;
          p.spells = p.spells.filter((x) => x !== s);
          g.discard(s);
          g.log(`${p.name} 失去了法术【${cardName(s.id)}】`, { kind: 'loss', seat: p.seat });
        }
      } else yield* forceOne(g, p, lightFate(p) > 0 ? 'light' : 'dark');
    },
    *faerie_godmother(g, p, c) {
      // “然后前往弃牌堆”是普通文字：无缚时也离开
      const s = fbSide(p, c.id);
      discardHere(g, p, c);
      if (!s) return;
      if (s === 'light') {
        yield* g.gainCraft(p, 1);
        g.gainFate(p, 1, 'light');
      } else {
        g.gainStr(p, 1);
        g.gainFate(p, 1, 'dark');
      }
    },
    *oberon(g, p, c) {
      const s = fbSide(p, c.id);
      if (s === 'dark') {
        discardHere(g, p, c);
        g.gainStr(p, 1);
        const opts = g.others(p).flatMap((q) => [
          ...q.objects.filter((o) => !protectedObj(o)).map((o) => ({ v: `${q.seat}:${o.uid}`, label: `${q.name} 的【${cardName(o.id)}】`, rate: itemValue(g, p, o) })),
          ...q.followers.filter((f) => f.id !== 'cursed_by_a_hag' && !f.raised && !f.charmed).map((f) => ({ v: `${q.seat}:${f.uid}`, label: `${q.name} 的【${cardName(f.id)}】`, rate: 0.4 })),
        ]);
        if (opts.length) {
          const [seat, uid] = (yield* g.ask(p.seat, 'take', '奥伯龙：从别人那里拿走哪名随从或哪件物品？', opts)).split(':');
          const q = g.p(Number(seat));
          yield* g.takeFrom(p, q, [...q.objects, ...q.followers].find((y) => String(y.uid) === uid)!);
          yield* g.fixObjects(q);
        }
      } else if (s === 'light') {
        // 生魂替身：命运、生命、弃牌是同一个效果，问一次
        const list0 = [...p.objects.filter((o) => !protectedObj(o)), ...p.followers.filter((f) => f.id !== 'cursed_by_a_hag')];
        if (yield* forceAll(g, p, 'light', `、失去 ${Math.ceil(p.lives / 2)} 条生命${list0.length ? '并弃掉 1 件物品或随从' : ''}`, 2 + pickWorth(list0))) return;
        yield* g.loseLife(p, Math.ceil(p.lives / 2), '奥伯龙', { fetchAsked: true });
        if (!alive(p)) return;
        const list = [...p.objects.filter((o) => !protectedObj(o)), ...p.followers.filter((f) => f.id !== 'cursed_by_a_hag')];
        if (list.length) {
          const v = yield* g.ask(p.seat, 'drop', '奥伯龙：弃掉哪件物品或哪名随从？', list.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemValue(g, p, o) })));
          yield* g.discardOwn(p, list.find((o) => String(o.uid) === v)!, '奥伯龙');
          yield* g.fixSpells(p);
          yield* g.fixObjects(p);
        }
      }
    },
    *titania(g, p, c) {
      const s = fbSide(p, c.id);
      if (s === 'light') {
        discardHere(g, p, c);
        yield* g.gainCraft(p, 1);
        g.gainLife(p, 2);
        yield* g.fillSpells(p);
      } else if (s === 'dark') {
        if (yield* forceAll(g, p, 'dark', `、失去 ${Math.ceil(p.lives / 2)} 条生命并弃掉全部法术`, 2 + p.spells.length)) return;
        yield* g.loseLife(p, Math.ceil(p.lives / 2), '提泰妮娅', { fetchAsked: true });
        for (const x of p.spells) g.discard(x);
        p.spells = [];
      }
    },
    *puck(g, p, c) {
      const s = fbSide(p, c.id);
      discardHere(g, p, c);
      const b = bound(p);
      let t: Player = p;
      if (s && b !== 'unbound' && b !== 'fateless') {
        const qs = g.living().filter((q) => bound(q) === s);
        if (qs.length) t = qs.length === 1 ? qs[0] : g.p(Number(yield* g.ask(p.seat, 'target', `帕克：把哪名${ZH[s]}之缚的角色变成蟾蜍？`, qs.map((q) => ({ v: String(q.seat), label: q.name, rate: q === p ? -1 : 0.5 })))));
      }
      g.toadify(t);
      if (t === p) throw new EndTurn('变成蟾蜍');
    },
    *queen_mab(g, p, c) {
      discardHere(g, p, c);
      for (const d of p.destinies ?? []) g.discard(g.inst(d));
      p.destinies = [];
      yield* gainDestiny(g, p);
      const s = fbSide(p, 'queen_mab');
      if (s === 'dark') {
        const n = lightFate(p);
        if (yield* forceAll(g, p, 'dark', n ? `并失去 ${n} 条生命` : '', n * 2)) return;
        if (n) yield* g.loseLife(p, n, '玛布女王', { fetchAsked: true });
      } else if (s === 'light') {
        const n = darkFate(p);
        if (yield* forceAll(g, p, 'light', n ? `并失去 ${n} 条生命` : '', n * 2)) return;
        if (n) yield* g.loseLife(p, n, '玛布女王', { fetchAsked: true });
      }
    },
    *toad_king(g, p, c) {
      if (p.toad > 0) {
        p.toad = 0;
        p.tStr = 0;
        p.tCraft = 0;
        g.log(`${p.name} 恢复了原形`, { seat: p.seat });
        const v = yield* g.ask(p.seat, 'choice', '蟾蜍王：获得 1 点力量还是智力？', [{ v: 'str', label: '力量', rate: 0.5 }, { v: 'craft', label: '智力', rate: 0.5 }]);
        if (v === 'str') g.gainStr(p, 1);
        else yield* g.gainCraft(p, 1);
        return;
      }
      g.toadify(p);
      removeAt(g, p.space, c);
      const to = ccw(p.space, 3);
      g.s.spaces[to].cards.push(c);
      if (to !== p.space) g.log(`蟾蜍王跳到了${spaceName(to)}`, { space: to });
      throw new EndTurn('变成蟾蜍');
    },
    *urdr(g, p, c) {
      const s = fbSide(p, c.id);
      // “设为”：少了补到上限（照常受污秽之途 / 不祥之途限制），多了降到上限
      if (s === 'light') {
        if (p.lives < lifeValue(p)) g.heal(p);
        else if (p.lives > lifeValue(p)) {
          p.lives = lifeValue(p);
          g.log(`${p.name} 的生命被设为 ${p.lives} 条`, { kind: 'loss', seat: p.seat });
        }
      } else if (s === 'dark') {
        if (p.fate < fateValue(p)) g.replenishFate(p);
        else while (p.fate > fateValue(p)) loseOne(g, p, lightFate(p) > 0 ? 'light' : 'dark');
      }
      const home = p.char ? CHAR_START(p) : p.space;
      if (home !== p.space) {
        g.moveTo(p, home, '被乌尔德送回');
        throw new EndTurn('乌尔德');
      }
    },
    *wise_willow(g, p) {
      if (craft(g.s, p) < 5) return;
      const deck = g.deckFor(p) === 'adventure' ? g.s.adventure : g.s.decks[g.deckFor(p)] ?? [];
      const top = deck.slice(-3);
      if (top.length < 3 || !(yield* g.yesNo(p.seat, '智慧柳树：要不要看看牌堆顶的 3 张牌？', '查看', '不看', [0.3, 0], { resp: { src: 'wise_willow' } }))) return;
      const keep = yield* g.ask(p.seat, 'choice', '哪张放回牌堆顶？', top.map((id, i) => ({ v: String(i), label: cardName(id), rate: 0 })));
      const rest = top.filter((_, i) => String(i) !== keep);
      const bottom = yield* g.ask(p.seat, 'choice', '哪张放到牌堆底？（剩下那张马上遭遇）', rest.map((id, i) => ({ v: String(i), label: cardName(id), rate: CARD[id].type === 'enemy' ? 0.5 : -0.3 })));
      const enc = rest.filter((_, i) => String(i) !== bottom)[0];
      deck.splice(deck.length - 3, 3);
      deck.unshift(rest[Number(bottom)]);
      deck.push(top[Number(keep)]);
      const c = g.inst(enc);
      g.s.spaces[p.space].cards.push(c);
      g.log(`${p.name} 遭遇了柳树指出的【${cardName(enc)}】`, { kind: 'card', card: enc });
      yield* resolveCards(g, p, { blocked: false });
    },
  },

  // ---------------- 地点 ----------------
  place: {
    *faerie_mound(g, p) {
      const dis = g.s.decks.woodland_discard ?? [];
      const fae = [...new Set(dis.filter((id) => CARD[id]?.sub === 'fae'))];
      if (!fae.length) return;
      const v = yield* g.ask(p.seat, 'choice', '妖精丘：从林地弃牌堆里找出哪个妖精？', fae.map((id) => ({ v: id, label: cardName(id), rate: (CARD[id].str ?? CARD[id].craft ?? 0) / 10 })));
      const s = fbSide(p, 'faerie_mound');
      // 黑暗面先选好放到哪个牌堆，再把牌从弃牌堆拿出来（询问期间牌不悬空）
      const wl = s === 'dark' && (yield* g.yesNo(p.seat, `妖精丘：把【${cardName(v)}】放到哪个牌堆顶？`, '林地牌堆', '冒险牌堆', inWoodland(p.space) ? [-0.2, 0.2] : [0.2, -0.2]));
      dis.splice(dis.indexOf(v), 1);
      const c = g.inst(v);
      if (s === 'light') {
        p.trophies.push(c);
        g.log(`${p.name} 把【${cardName(v)}】收作战利品`, { seat: p.seat });
      } else if (s === 'dark') {
        // 放回冒险牌堆或林地牌堆顶，由你选（上面已问过）；AI 放到自己接下来要抽的那个牌堆之外
        (wl ? (g.s.decks.woodland ??= []) : g.s.adventure).push(v);
        g.log(`【${cardName(v)}】被放回了${wl ? '林地' : '冒险'}牌堆顶`);
      } else g.s.spaces[p.space].cards.push(c);
    },
    *mabs_gate(g, p) {
      const [d] = yield* g.roll(p, 1, '玛布之门', {});
      let r = d;
      if (p.fate > 0) {
        const add = Number(yield* g.ask(p.seat, 'choice', `玛布之门：掷出了 ${d}，要加上几点？（最多 ${p.fate}，等于你的命运数）`, Array.from({ length: p.fate + 1 }, (_, k) => ({ v: String(k), label: `+${k}（${d + k}）`, rate: d + k >= 11 ? 1 : d + k >= 9 ? -0.3 : d + k >= 7 ? 0 : -0.2 })), { resp: { def: '0', src: 'mabs_gate' } }));
        r += add;
      }
      const table: [number, string | null][] = [[2, spacesOfKind('chasm')[0]], [4, spacesOfKind('black_knight')[0]], [6, FOREST], [8, null], [10, spacesOfKind('mabs_lair')[0]], [99, spacesOfKind('valley_of_fire')[0] ?? PLAIN]];
      const to = table.find(([k]) => r <= k)![1];
      if (!to) return void g.log('玛布之门没有动静');
      g.moveTo(p, to, '被玛布之门传送');
      if (to === PLAIN || regionOf(to) === 'inner') p.inner = { done: true };
      throw new Moved(true);
    },
    *oberons_gate(g, p) {
      yield* royalGate(g, p, 'oberons_gate');
    },
    *titanias_gate(g, p) {
      yield* royalGate(g, p, 'titanias_gate');
    },
    *faerie_gate(g, p, c) {
      const s = fbSide(p, c.id);
      if (bound(p) === 'unbound') {
        g.moveTo(p, FAERIE_RING, '穿过妖精之门，来');
        throw new Moved(true);
      }
      if (s === 'light') {
        const to = yield* pickSpace(g, p, regionSpaces(p.space).filter((x) => x !== p.space), '妖精之门：传送到本区域哪一格？');
        g.moveTo(p, to, '穿过妖精之门，来');
        throw new Moved(true);
      }
      if (s === 'dark') {
        yield* leftTeleport(g, p);
        throw new Moved(true);
      }
    },
    *riddle_stone(g, p, c) {
      const n = Math.max(1, craft(g.s, p));
      const dice = Array.from({ length: n }, () => g.d6());
      g.log(`${p.name} 解谜语石，掷出：${dice.join('、')}`, { kind: 'roll', dice, seat: p.seat });
      const counts: Record<number, number> = {};
      for (const d of dice) counts[d] = (counts[d] ?? 0) + 1;
      const pairs = Object.values(counts).reduce((a, k) => a + Math.floor(k / 2), 0);
      if (pairs) {
        yield* g.gainSpell(p, pairs);
        discardHere(g, p, c);
      } else if (!(yield* g.fetchSave(p, `失去全部 ${p.spells.length} 个法术`, p.spells.length))) {
        for (const x of p.spells) g.discard(x);
        p.spells = [];
        g.log(`一个对子都没有：${p.name} 失去了全部法术`, { kind: 'loss', seat: p.seat });
      }
    },
    *tranquil_glade(g, p) {
      if (p.lives >= lifeValue(p)) return;
      if (yield* g.yesNo(p.seat, '宁静空地：要不要放弃下一回合，把生命回满？', '休息', '不必', [p.lives <= 2 ? 0.8 : 0.1, 0], { resp: { src: 'tranquil_glade' } })) {
        p.miss++;
        g.heal(p);
      }
    },
    *urdarbrunnr(g, p, c) {
      // 卡面顺序：先结算命运之缚效果，再问要不要花 5 点命运换天命
      const s = fbSide(p, c.id);
      if (s) {
        const other: Side = s === 'light' ? 'dark' : 'light';
        const qs = g.living().filter((q) => (other === 'dark' ? darkFate(q) : lightFate(q)) > 0);
        if (qs.length) {
          const t = g.p(Number(yield* g.ask(p.seat, 'target', `兀尔德之泉：让谁失去 1 点${ZH[other]}命运？`, qs.map((q) => ({ v: String(q.seat), label: q === p ? '你自己' : q.name, rate: q === p ? -0.5 : 0.5 })))));
          yield* forceOne(g, t, other);
        }
        g.gainFate(p, 1, s);
      }
      for (const side of ['light', 'dark'] as Side[]) {
        const have = side === 'light' ? spendLight(p) : spendDark(p);
        if (have >= 5 && (yield* g.yesNo(p.seat, `兀尔德之泉：要不要花 5 点${ZH[side]}命运，换 1 张天命？`, '换', '不必', [0.8, 0], { resp: { src: 'urdarbrunnr' } }))) {
          for (let i = 0; i < 5; i++) spend(p, side);
          yield* gainDestiny(g, p);
          break;
        }
      }
    },
  },

  // ---------------- 法术 ----------------
  spell: {
    rejuvenation: {
      when: ['start'],
      usable: (g, p) => p.lives < lifeValue(p) || p.fate < fateValue(p),
      rate: 0.5,
      *cast(g, p) {
        g.heal(p);
        g.replenishFate(p);
        // 然后可以弃掉任意件物品、随从或法术（甩掉受诅咒的物品、老妖婆之类）
        for (;;) {
          const list = [...p.objects.filter((o) => !protectedObj(o)), ...p.followers.filter((f) => f.id !== 'cursed_by_a_hag'), ...p.spells];
          if (!list.length) break;
          const v = yield* g.ask(p.seat, 'drop', '回春术：还要弃掉什么吗？', [
            { v: 'done', label: '不弃了', rate: 0 },
            ...list.map((o) => ({ v: String(o.uid), label: `弃掉【${cardName(o.id)}】`, rate: isCursed(o.id) ? 0.5 : -0.5 - (p.spells.includes(o) ? 0 : itemValue(g, p, o)) })),
          ], { resp: { def: 'done', src: 'rejuvenation' } });
          const o = list.find((x) => String(x.uid) === v);
          if (!o) break;
          if (p.spells.includes(o)) {
            p.spells = p.spells.filter((x) => x !== o);
            g.discard(o);
            g.log(`${p.name} 弃掉了法术【${cardName(o.id)}】`, { seat: p.seat });
          } else yield* g.discardOwn(p, o, '回春术');
          yield* g.fixObjects(p);
        }
      },
    },
    // 对任意角色在其回合开始时施放：自己回合开始时对自己（光明面抽天命），别人回合开始时对他（黑暗面弃天命）。
    // 光明面给别人送天命只会帮对手，不提供（rulings W21）
    forge_destiny: {
      when: ['start', 'other'],
      usable: (g, p, t) => (t && 'seat' in t
        ? ownSide(p) === 'dark' && spendDark(p) >= 2 && !darkBlocked(g, p) && !!(t as Player).destinies?.length
        : ownSide(p) === 'light' && spendLight(p) >= 2 && !!g.s.decks.destiny?.length),
      rate: 0,
      *cast(g, p) {
        if (ownSide(p) !== 'light' || spendLight(p) < 2) return;
        spend(p, 'light');
        spend(p, 'light');
        yield* gainDestiny(g, p);
      },
      *castOn(g, p, t) {
        // 被反射时引擎按 (原目标, 原施法者) 调用：由能付 2 点黑暗命运的一方付钱，另一方弃天命
        const payer = ownSide(p) === 'dark' && spendDark(p) >= 2 ? p : ownSide(t) === 'dark' && spendDark(t) >= 2 ? t : null;
        if (!payer) return;
        const victim = payer === p ? t : p;
        spend(payer, 'dark');
        spend(payer, 'dark');
        if (victim.destinies?.length) yield* loseDestiny(g, victim, payer);
      },
    },
  },

  // ---------------- 钩子 ----------------
  hooks: [
    {
      *setup(g) {
        if (!on(g)) return;
        for (const d of ['woodland', 'path', 'destiny']) {
          const list = g.s.decks[d];
          if (!list) continue;
          for (let i = list.length - 1; i > 0; i--) {
            const j = g.rand(i + 1);
            [list[i], list[j]] = [list[j], list[i]];
          }
        }
        if (g.s.ending !== 'end_wanderlust') refillPaths(g);
      },
      *charStart(g, p) {
        if (!on(g)) return;
        // 开局的命运：选择其中几点是黑暗命运
        if (p.fate > 0) {
          const n = Number(yield* g.ask(p.seat, 'choice', `你有 ${p.fate} 点命运：其中几点是黑暗命运？（其余为光明命运）`, Array.from({ length: p.fate + 1 }, (_, k) => ({ v: String(k), label: `${k} 点黑暗、${p.fate - k} 点光明`, rate: k === 0 ? 0.3 : k === p.fate ? 0.1 : 0 }))));
          p.dark = n;
        }
        p.tokens = {};
        if (isChar(p, 'ancient_oak')) {
          const v = yield* g.ask(p.seat, 'choice', '古橡：第一个生长标记朝哪一面？', [{ v: 'growthRed', label: '红面（力量 +1）', rate: 0.5 }, { v: 'growthBlue', label: '蓝面（智力 +1）', rate: 0.4 }]);
          p.tokens[v] = 1;
          p.lives++;
        }
        if (isChar(p, 'leywalker')) {
          p.tokens.portal = 3;
          g.s.ext[`portals${p.seat}`] = [];
        }
        if (isChar(p, 'scout')) p.tokens.hidden = 5;
        if (isChar(p, 'spider_queen')) p.tokens.spider = 6;
        if (isChar(p, 'totem_warrior')) p.tokens.totem = 0;
      },
      *onDeath(g, p) {
        dropPath(g, p, '阵亡');
        // 变形中阵亡：盖在上面的角色卡放回未使用的角色卡（p.char 随后清空，自然回到候选里）
        delete g.s.ext[xformKey(p)];
        // 斯库尔德的私人牌摞放回原牌堆顶
        returnSkuld(g, p);
        // 天命随玩家保留（新角色继承）；漫游癖的面朝下路途也保留
        if (isChar(p, 'spider_queen')) delete g.s.ext.webs;
      },
      *turnStart(g, p) {
        if (!on(g)) return;
        scoutReturn(g);
        // 离开区域后路途作废（漫游癖下所有角落版图都算）
        if (p.path && !inPathRegion(g, p.space)) {
          dropPath(g, p, '离开了区域');
          yield* g.fixObjects(p);
        }
        if (p.path === 'path_of_the_seelie' && p.fate < fateValue(p)) g.replenishFate(p, 1, 'light');
        if (p.path === 'path_of_the_unseelie' && p.fate < fateValue(p)) g.replenishFate(p, 1, 'dark');
        if (p.path === 'mystic_path' && !p.spells.length) yield* g.gainSpell(p, 1);
        if (hasObj(p, 'token_of_promise') && p.fate === 0) g.replenishFate(p, 1);
      },
      *afterMove(g, p) {
        // 蛛网：有角色在上面结束移动就翻成爬蛛（之前要等回合结束才翻，这一回合在格上的掷骰蛛后改不了）
        const webs0 = g.s.ext.webs as Record<string, string> | undefined;
        if (on(g) && webs0?.[p.space] === 'web') webs0[p.space] = 'crawler';
        // 奥伯龙之弓（黑暗面）：移动之后可以花 1 点黑暗命运，让所在格或 4 格以内的一名角色失去 1 条生命
        if (!on(g) || !hasObj(p, 'oberons_bow') || ownSide(p) !== 'dark' || spendDark(p) <= 0 || !magicUsable(g.s, {}, p)) return;
        const qs = bowTargets(g, p);
        if (!qs.length) return;
        const v = yield* g.ask(p.seat, 'target', '奥伯龙之弓：花 1 点黑暗命运射谁？', [
          { v: 'no', label: '不射', rate: 0 },
          ...qs.map((q) => ({ v: String(q.seat), label: `${q.name}（${spaceName(q.space)}）`, rate: bowRate(q) })),
        ], { resp: { def: 'no', src: 'oberons_bow' } });
        if (v === 'no') return;
        const t = g.p(Number(v));
        if (!(yield* payFate(g, p, 'dark'))) return;
        g.log(`${p.name} 用奥伯龙之弓射中了 ${t.name}`, { seat: p.seat });
        yield* g.loseLife(t, 1, '奥伯龙之弓');
      },
      *turnEnd(g, p) {
        if (!on(g)) return;
        yield* settleReactions(g);
        // 变形：3 回合后恢复原形（变形当回合也算 1 回合，同蟾蜍）
        const xf = g.s.ext[xformKey(p)] as Xform | undefined;
        if (xf && alive(p) && --xf.left <= 0) yield* revert(g, p);
        delete g.s.ext[`witchToad${p.seat}`];
        // 蛛网：有角色在上面结束移动就翻成爬蛛
        const webs = g.s.ext.webs as Record<string, string> | undefined;
        if (webs?.[p.space] === 'web') webs[p.space] = 'crawler';
        // 古橡：在树林或森林结束回合时恢复 1 条生命或 1 点命运（之前误放在回合开始）
        if (isChar(p, 'ancient_oak') && alive(p) && g.s.active === p.seat && ['woods', 'forest'].includes(SPACE[p.space].kind) && (p.lives < lifeValue(p) || p.fate < fateValue(p))) {
          const v = p.lives < lifeValue(p) && p.fate < fateValue(p) ? yield* g.ask(p.seat, 'choice', '古橡扎根林中：恢复哪一项？', [{ v: 'life', label: '1 条生命', rate: 0.6 }, { v: 'fate', label: '1 点命运', rate: 0.3 }]) : p.lives < lifeValue(p) ? 'life' : 'fate';
          if (v === 'life') g.heal(p, 1);
          else g.replenishFate(p, 1);
        }
        if (p.path && !inPathRegion(g, p.space)) {
          dropPath(g, p, '离开了区域');
          yield* g.fixObjects(p);
        }
      },
      *moveOverride(g, p) {
        // 沼泽地：下回合掷骰决定能否挣脱
        if (g.s.ext[`swamp${p.seat}`]) {
          delete g.s.ext[`swamp${p.seat}`];
          if (p.space === SWAMPLAND) {
            const [d] = yield* g.roll(p, 1, '沼泽地', { rate: (x) => (x[0] >= 4 ? 1 : -0.5) });
            if (d <= 3) {
              g.log(`${p.name} 陷在沼泽里，再遭遇一次这一格`, { seat: p.seat });
              return true;
            }
            const ds = destinations(p.space, 1, false, new Set(), g.s.options.packs).map((x) => x.space);
            const to = yield* pickSpace(g, p, [...new Set(ds)], '挣脱沼泽：移动 1 格');
            g.moveTo(p, to, '挣脱沼泽，来');
            return true;
          }
        }
        // 奥伯龙之门 / 提泰妮娅之门
        const gate = g.s.ext[`gate${p.seat}`] as string | undefined;
        if (gate) {
          delete g.s.ext[`gate${p.seat}`];
          const [kind, side] = gate.split(':');
          if (side === 'left') {
            yield* leftTeleport(g, p);
            return true;
          }
          const want = kind === 'oberons_gate' ? 'enemy' : 'object';
          const spaces = Object.entries(g.s.spaces).filter(([id, st]) => !['inner', 'crown'].includes(regionOf(id)) && id !== p.space && st.cards.some((c) => (want === 'enemy' ? CARD[c.id]?.type === 'enemy' : ['object', 'magic'].includes(CARD[c.id]?.type)))).map(([id]) => id);
          if (spaces.length && (yield* g.yesNo(p.seat, `${cardName(kind)}：要不要传送到一处有${want === 'enemy' ? '敌人' : '物品'}的格子？`, '传送', '照常移动', [0.2, 0], { resp: { src: kind } }))) {
            const to = yield* pickSpace(g, p, spaces, '传送到哪一格？');
            g.moveTo(p, to, '穿过妖精之门，来');
            return true;
          }
        }
        return null;
      },
      oneStep(g, p) {
        return p.path === 'path_of_the_determined';
      },
      *moveRoll(g, p, steps, first) {
        if (!on(g) && !hasFol(p, 'baba_yagas_hut')) return steps;
        const rolled = steps;
        // 流浪者：有人即将掷移动骰时，可以花 1 点黑暗命运替他选定点数（掷骰已经发生，改用选定的点数）
        let chosen = false;
        if (first && on(g) && !hasFol(p, 'baba_yagas_hut')) for (const q of holders(g, 'the_vagabond')) {
          if (spendDark(q) <= 0 || darkBlocked(g, q)) continue;
          // AI：只在拿着护符的对手身上用，定为 1
          const foe = q !== p && hasTalisman(p);
          const v = yield* g.ask(q.seat, 'choice', `流浪者：要不要花 1 点黑暗命运，替${q === p ? '自己' : ` ${p.name} `}定下移动点数？（掷出的是 ${steps}）`, [
            { v: 'no', label: '不用', rate: 0 },
            ...[1, 2, 3, 4, 5, 6].map((k) => ({ v: String(k), label: `定为 ${k}`, rate: foe && k === 1 ? 0.2 : -0.3 })),
          ], { resp: { def: 'no', src: 'the_vagabond', stakes: 'blind' } });
          if (v === 'no' || !(yield* payFate(g, q, 'dark'))) continue;
          steps = Number(v);
          chosen = true;
          g.log(`${q.name} 替 ${p.name} 把移动点数定为 ${steps}`, { kind: 'warn', seat: q.seat });
          break;
        }
        // 流浪者：有人掷出 1 时恢复 1 点黑暗命运（选定的点数不算掷出）
        if (first && steps === 1 && !chosen) for (const q of holders(g, 'the_vagabond')) topUp(g, q, 'dark');
        if (hasFol(p, 'baba_yagas_hut')) {
          g.log('芭芭雅嘎的小屋撒腿狂奔：移动 5 格', { seat: p.seat });
          return 5;
        }
        if (first && (p.path === 'clear_path' || (hasFol(p, 'kelpie') && ownSide(p) === 'dark')) && (yield* g.yesNo(p.seat, `要不要再掷 1 颗骰，加到 ${steps} 上？`, '再掷', '不用', [0.2, 0], { resp: { src: p.path === 'clear_path' ? 'clear_path' : 'kelpie', stakes: 'blind' } }))) {
          const d = g.d6();
          g.log(`${p.name} 再掷出 ${d}`, { kind: 'roll', dice: [d], seat: p.seat });
          steps += d;
        }
        if (first && isChar(p, 'scout') && (yield* g.yesNo(p.seat, `斥候：要不要把移动点数 ${steps} 加 1？`, '+1', '不用', [0, 0], { resp: { src: 'char:scout', stakes: 'blind' } }))) steps++;
        // 财运之途：看掷出的那颗移动骰（流浪者选定的点数不算掷出；斥候 +1、坦途加骰之前）
        if (first && p.path === 'path_of_fortune' && !chosen && rolled >= 4) g.gainGold(p, 1);
        return steps;
      },
      *spaceVisit(g, p, kind) {
        if (!on(g)) return;
        // 富有者：在要花钱的格子先把光明命运换成金币
        if (hasDestiny(g, p, 'the_wealthy') && spendLight(p) > 0 && (SHOP_KINDS.includes(kind) || regionOf(p.space) === 'city')) {
          const n = Number(yield* g.ask(p.seat, 'choice', '富有者：把几点光明命运当作金币用？', Array.from({ length: Math.min(3, spendLight(p)) + 1 }, (_, k) => ({ v: String(k), label: k ? `${k} 点（得 ${k} 金币）` : '不换', rate: -0.2 * k })), { resp: { def: '0', src: 'the_wealthy', stakes: 'blind' } }));
          yield* wealthyPay(g, p, n);
        }
        if (inWoodland(p.space) && !p.path && g.s.ending !== 'end_wanderlust') yield* takePath(g, p);
        if (g.s.ending === 'end_wanderlust' && inPathRegion(g, p.space) && !p.path) {
          const id = g.s.decks.path?.pop();
          if (id) yield* setPath(g, p, id);
        }
        if (g.s.ending === 'end_wanderlust' && WANDER_SPACES.includes(kind) && kind !== 'meeting_with_destiny') wanderlustKeep(g, p);
        if (kind === 'faerie_village') g.gainFate(p, 1);
        if (kind === 'swampland') g.s.ext[`swamp${p.seat}`] = true;
        // 地脉行者：停在符文格或自己的传送门上，获得 1 个法术
        if (isChar(p, 'leywalker') && (kind === 'runes' || ((g.s.ext[`portals${p.seat}`] as string[] | undefined) ?? []).includes(p.space))) yield* g.gainSpell(p, 1);
      },
      drawBase(g, p) {
        const k = SPACE[p.space]?.kind;
        return k === 'bog' || k === 'swampland' ? 1 : null;
      },
      turnMenu(g, p) {
        const opts: Option[] = [];
        if (!on(g)) return opts;
        if (p.path === 'path_of_respite' && p.lives < lifeValue(p)) opts.push({ v: 'wl:respite', label: '休憩之途：放弃本回合，恢复至多 2 条生命', rate: p.lives <= 2 ? 0.7 : -0.2 });
        if (hasDestiny(g, p, 'the_enlightened') && spendLight(p) > 0 && g.s.ext[`enl${p.seat}`] !== g.s.turn) opts.push({ v: 'wl:enlightened', label: '开悟者：花 1 点光明命运抽 1 个法术', rate: 0.2 });
        if (hasDestiny(g, p, 'the_wealthy') && spendLight(p) > 0) opts.push({ v: 'wl:wealthy', label: '富有者：把 1 点光明命运当作 1 金币', rate: -0.3 });
        if (hasDestiny(g, p, 'the_divisive') && spendDark(p) > 0 && g.s.ext[`div${p.seat}`] !== g.s.round && g.others(p).some((q) => q.followers.length)) opts.push({ v: 'wl:divisive', label: '离间者：花 1 点黑暗命运，迫使一名角色抛弃 1 名随从', rate: 0 });
        if (isChar(p, 'totem_warrior') && (p.tokens?.totem ?? 0) > 0) opts.push({ v: 'wl:totem', label: `弃掉 1 个图腾之灵（剩 ${p.tokens!.totem}）恢复生命 / 命运或获得法术`, rate: p.lives <= 2 ? 0.6 : -0.2 });
        if (isChar(p, 'ancient_oak') && ((p.tokens?.growthRed ?? 0) + (p.tokens?.growthBlue ?? 0)) > 0) opts.push({ v: 'wl:flip', label: `翻转生长标记（现在红 ${p.tokens?.growthRed ?? 0} / 蓝 ${p.tokens?.growthBlue ?? 0}）`, rate: -0.8 });
        if (isChar(p, 'leywalker') && ((g.s.ext[`portals${p.seat}`] as string[] | undefined) ?? []).some((x) => x !== p.space)) opts.push({ v: 'wl:portal', label: '穿过传送门（代替移动）', rate: 0.1 });
        if (isChar(p, 'spider_queen') && (p.tokens?.spider ?? 0) > 0 && g.s.ext[`webTurn${p.seat}`] !== g.s.turn) opts.push({ v: 'wl:web', label: `在有角色的格子放蛛网（剩 ${p.tokens!.spider}）`, rate: 0.2 });
        for (const o of p.objects) {
          const s = ownSide(p);
          if (o.id === 'faerie_wand' && s && (s === 'light' ? spendLight(p) : spendDark(p)) > 0 && magicUsable(g.s, {}, p)) opts.push({ v: 'wl:fwand', label: s === 'light' ? '妖精魔杖：花 1 点光明命运获得 1 个法术' : '妖精魔杖：花 1 点黑暗命运夺取别人的法术', rate: 0.1 });
          if (o.id === 'mask_of_the_moon' && s && g.s.ext[`mask${p.seat}`] !== g.s.turn) opts.push({ v: 'wl:mask', label: `月之面具：把 1 点${ZH[s]}命运翻面`, rate: -0.7 });
          if (o.id === 'scales_of_balance' && magicUsable(g.s, {}, p) && g.s.ext[`scales${p.seat}`] !== g.s.turn) opts.push({ v: 'wl:scales', label: '平衡天秤', rate: -0.4 });
          if (o.id === 'token_of_promise') opts.push({ v: 'wl:promise:' + o.uid, label: '弃掉承诺信物，获得 1 点命运', rate: -0.4 });
          if (o.id === 'lucky_coin') opts.push({ v: 'wl:coin:' + o.uid, label: '弃掉幸运币，获得 1 金币', rate: -0.6 });
          if (o.id === 'love_potion' && g.others(p).some((q) => q.space === p.space && q.followers.length)) opts.push({ v: 'wl:love:' + o.uid, label: '用爱情药水拐走同格角色的 1 名随从', rate: 0.3 });
          if (o.id === 'titanias_wand' && s === 'light' && spendLight(p) > 0 && o.held?.length && g.s.ext[`twand${p.seat}`] !== g.s.round) opts.push({ v: 'wl:twand:' + o.uid, label: `提泰妮娅的魔杖：花 1 点光明命运施放【${cardName(o.held[0])}】`, rate: 0 });
        }
        if (p.followers.some((f) => f.id === 'undine') && ownSide(p) === 'light' && RAFT_OPPOSITE[p.space]) opts.push({ v: 'wl:undine', label: '温蒂妮：渡过风暴河（代替移动）', rate: 0.2 });
        return opts;
      },
      *turnAction(g, p, v) {
        if (!v.startsWith('wl:')) return false;
        const [, act, x] = v.split(':');
        const o = p.objects.find((z) => String(z.uid) === x);
        switch (act) {
          case 'respite':
            g.heal(p, 2);
            return 'end';
          case 'wealthy':
            yield* wealthyPay(g, p, 1);
            return true;
          case 'enlightened':
            g.s.ext[`enl${p.seat}`] = g.s.turn;
            if (!(yield* payFate(g, p, 'light'))) return true;
            yield* g.gainSpell(p, 1);
            yield* g.fixSpells(p);
            return true;
          case 'divisive': {
            g.s.ext[`div${p.seat}`] = g.s.round;
            const opts = g.others(p).flatMap((q) => q.followers.filter((f) => f.id !== 'cursed_by_a_hag').map((f) => ({ v: `${q.seat}:${f.uid}`, label: `${q.name} 的【${cardName(f.id)}】`, rate: 0.4 })));
            if (!opts.length || !(yield* payFate(g, p, 'dark'))) return true;
            const [seat, uid] = (yield* g.ask(p.seat, 'target', '离间者：让谁抛弃哪名随从？', opts)).split(':');
            const q = g.p(Number(seat));
            g.ditch(q, q.followers.find((f) => String(f.uid) === uid)!);
            yield* g.fixObjects(q);
            return true;
          }
          case 'totem': {
            p.tokens!.totem--;
            const w = yield* g.ask(p.seat, 'choice', '图腾之灵：选一项', [{ v: 'life', label: '恢复 1 条生命', rate: 0.5 }, { v: 'fate', label: '恢复 1 点命运', rate: 0.2 }, { v: 'spell', label: '获得 1 个法术', rate: 0.3 }]);
            if (w === 'life') g.heal(p, 1);
            else if (w === 'fate') g.replenishFate(p, 1);
            else yield* g.gainSpell(p, 1);
            return true;
          }
          case 'flip': {
            const n = (p.tokens!.growthRed ?? 0) + (p.tokens!.growthBlue ?? 0);
            const red = Number(yield* g.ask(p.seat, 'choice', '古橡：几个红面（力量）朝上？其余为蓝面（智力）', Array.from({ length: n + 1 }, (_, k) => ({ v: String(k), label: `红 ${k} / 蓝 ${n - k}` }))));
            p.tokens!.growthRed = red;
            p.tokens!.growthBlue = n - red;
            yield* g.fixSpells(p);
            return true;
          }
          case 'portal': {
            const list = ((g.s.ext[`portals${p.seat}`] as string[] | undefined) ?? []).filter((z) => z !== p.space);
            const to = yield* pickSpace(g, p, [...new Set(list)], '穿过传送门，去哪一格？');
            const all = g.s.ext[`portals${p.seat}`] as string[];
            all.splice(all.indexOf(to), 1);
            p.tokens!.portal = (p.tokens!.portal ?? 0) + 1;
            g.moveTo(p, to, '穿过传送门，来');
            return 'land';
          }
          case 'web': {
            g.s.ext[`webTurn${p.seat}`] = g.s.turn;
            const spots = [...new Set(g.living().map((q) => q.space).filter((z) => !['inner', 'crown'].includes(regionOf(z))))];
            const to = yield* pickSpace(g, p, spots, '把蛛网放到哪一格？');
            const webs = (g.s.ext.webs ??= {}) as Record<string, string>;
            webs[to] = 'web';
            p.tokens!.spider--;
            g.log(`${spaceName(to)}被蛛网罩住了`, { kind: 'warn', space: to });
            return true;
          }
          case 'fwand': {
            const s = ownSide(p)!;
            spend(p, s);
            if (s === 'light') yield* g.gainSpell(p, 1);
            else {
              const qs = g.others(p).filter((q) => q.spells.length);
              if (qs.length) {
                const t = g.p(Number(yield* g.ask(p.seat, 'target', '妖精魔杖：查看谁的法术？', qs.map((q) => ({ v: String(q.seat), label: q.name })))));
                const sv = yield* g.ask(p.seat, 'take', '拿走哪个法术？', t.spells.map((c) => ({ v: String(c.uid), label: cardName(c.id) })));
                const c = t.spells.find((z) => String(z.uid) === sv)!;
                t.spells = t.spells.filter((z) => z !== c);
                p.spells.push(c);
                yield* g.fixSpells(p);
              }
            }
            return true;
          }
          case 'mask': {
            g.s.ext[`mask${p.seat}`] = g.s.turn;
            const s = ownSide(p)!;
            p.dark = darkFate(p) + (s === 'light' ? 1 : -1);
            g.log(`${p.name} 把 1 点${ZH[s]}命运翻了面`, { seat: p.seat });
            return true;
          }
          case 'scales': {
            g.s.ext[`scales${p.seat}`] = g.s.turn;
            const opts: Option[] = [{ v: 'none', label: '不用', rate: 0 }];
            if (!p.spells.length && spellLimit(g.s, p) > 0) opts.push({ v: 'spell', label: '获得 1 个法术', rate: 0.5 });
            if (p.str > 0) opts.push({ v: 'str2craft', label: '1 点力量换成 1 点智力', rate: -0.2 });
            if (p.craft > 0) opts.push({ v: 'craft2str', label: '1 点智力换成 1 点力量', rate: -0.2 });
            if (p.fate > 0 && p.lives < lifeValue(p)) opts.push({ v: 'fate2life', label: '1 点命运换成 1 条生命', rate: p.lives <= 2 ? 0.5 : -0.1 });
            if (p.lives > 1) opts.push({ v: 'life2fate', label: '1 条生命换成 1 点命运', rate: -0.5 });
            const w = yield* g.ask(p.seat, 'choice', '平衡天秤：换哪一项？', opts);
            if (w === 'spell') yield* g.gainSpell(p, 1);
            else if (w === 'str2craft') {
              g.loseStr(p, 1);
              yield* g.gainCraft(p, 1);
            } else if (w === 'craft2str') {
              yield* g.loseCraft(p, 1);
              g.gainStr(p, 1);
            } else if (w === 'fate2life') {
              spend(p, lightFate(p) > 0 ? 'light' : 'dark');
              g.gainLife(p, 1);
            } else if (w === 'life2fate') {
              p.lives--;
              g.gainFate(p, 1);
            }
            return true;
          }
          case 'promise':
            if (o) {
              dropCard(g, p, o);
              g.gainFate(p, 1);
            }
            return true;
          case 'coin':
            if (o) {
              dropCard(g, p, o);
              g.gainGold(p, 1);
            }
            return true;
          case 'love': {
            if (!o) return true;
            const qs = g.others(p).filter((q) => q.space === p.space && q.followers.length);
            const opts = qs.flatMap((q) => q.followers.filter((f) => f.id !== 'cursed_by_a_hag').map((f) => ({ v: `${q.seat}:${f.uid}`, label: `${q.name} 的【${cardName(f.id)}】`, rate: 0.4 })));
            if (!opts.length) return true;
            dropCard(g, p, o);
            const [seat, uid] = (yield* g.ask(p.seat, 'take', '爱情药水：拐走哪名随从？', opts)).split(':');
            const q = g.p(Number(seat));
            yield* g.takeFrom(p, q, q.followers.find((z) => String(z.uid) === uid)!, '拐走');
            return true;
          }
          case 'twand': {
            if (!o?.held?.length) return true;
            g.s.ext[`twand${p.seat}`] = g.s.round;
            spend(p, 'light');
            const c = g.inst(o.held[0]);
            p.spells.push(c);
            g.s.ext.keepSpell = c.uid;
            return (yield* castFromMenu(g, p, String(c.uid), 'start')) ?? true;
          }
          case 'undine': {
            const f = p.followers.find((z) => z.id === 'undine');
            if (f) yield* g.loseFollower(p, f, '温蒂妮');
            const to = yield* pickSpace(g, p, RAFT_OPPOSITE[p.space], '渡河到哪一格？');
            // 如同乘木筏：渡河的连带效果照常（甩掉骚灵、小屋离开、别人的温蒂妮可以拦下）
            yield* crossRiver(g, p);
            g.moveTo(p, to, '由温蒂妮护送渡河，来');
            yield* afterCross(g, p);
            return 'land';
          }
        }
        return true;
      },
      fightMenu(g, p, psychic, vs, tags) {
        const opts: Option[] = [];
        if (!on(g)) return opts;
        const foe = vs && !('seat' in vs) ? (vs as Foe) : null;
        if (hasDestiny(g, p, 'the_champion') && spendLight(p) > 0 && !tags.includes('champion')) opts.push({ v: 'wl:champion', label: '勇者：花 1 点光明命运，多掷 1 颗骰加到攻击上', rate: 0.3 });
        if (vs && 'seat' in vs && hasDestiny(g, p, 'the_dreaded') && spendDark(p) > 0 && !darkBlocked(g, p) && !tags.includes('dreaded')) opts.push({ v: 'wl:dreaded', label: `骇人者：花 1 点黑暗命运，让 ${(vs as Player).name} 先失去 1 条生命`, rate: 0.4 });
        if (!psychic && isChar(p, 'leywalker') && p.spells.length && !tags.includes('ley')) opts.push({ v: 'wl:ley', label: '弃掉 1 个法术，这场战斗用智力代替力量', rate: craft(g.s, p) > strength(g.s, p, { battle: true }) ? 0.5 : -0.5 });
        if (foe && !foe.inner && p.path === 'secret_path' && foe.value >= 5) opts.push({ v: 'wl:secret', label: '隐秘之途：回避它', rate: 0.2 });
        return opts;
      },
      *fightAction(g, p, v, psychic, vs, tags) {
        switch (v) {
          case 'wl:champion': {
            tags.push('champion');
            if (!(yield* payFate(g, p, 'light'))) return { extra: 0 };
            const d = g.d6();
            g.log(`${p.name} 的勇者天命：攻击 +${d}`, { kind: 'roll', dice: [d], seat: p.seat });
            return { extra: d };
          }
          case 'wl:dreaded':
            tags.push('dreaded');
            if (yield* payFate(g, p, 'dark')) yield* g.loseLife(vs as Player, 1, '骇人者');
            return { extra: 0 };
          case 'wl:ley': {
            tags.push('ley');
            const s = p.spells[p.spells.length - 1];
            p.spells = p.spells.filter((x) => x !== s);
            g.discard(s);
            return { extra: craft(g.s, p) - strength(g.s, p) };
          }
          case 'wl:secret':
            return { evade: true };
        }
        return null;
      },
      // 图腾战士：战斗或灵能战斗掷骰之后，可以弃掉 1 个图腾之灵让攻击点数 +1（之前放在掷骰前的准备里）
      *afterAttackRoll(g, p, mine, theirs) {
        if (!isChar(p, 'totem_warrior') || (p.tokens?.totem ?? 0) <= 0 || mine > theirs) return 0;
        const useful = mine + 1 >= theirs;
        if (!(yield* g.yesNo(p.seat, `你 ${mine} 对 ${theirs}：要不要弃掉 1 个图腾之灵，攻击 +1？（剩 ${p.tokens!.totem} 个）`, '弃掉 +1', '不用', [useful ? 0.6 : -0.3, 0], { resp: { src: 'char:totem_warrior', stakes: useful ? 'key' : 'none' } }))) return 0;
        p.tokens!.totem--;
        g.log(`${p.name} 唤来图腾之灵：攻击 +1`, { seat: p.seat });
        return 1;
      },
      fightBonus(g, p, psychic, vs) {
        if (!on(g) && !p.path) return 0;
        let n = 0;
        if (p.path === 'dangerous_path') n -= 2;
        // 对手禁止用物品 / 武器 / 随从时（克雷尔、龙亡灵、布卡）这些加成不算
        if (!psychic && hasObj(p, 'whetstone') && weaponBonus(g.s, p, { battle: true }) > 0 && !banned(foeRule(vs), 'weapon')) n += 1;
        if (!psychic && hasFol(p, 'kelpie') && ownSide(p) === 'light' && !banned(foeRule(vs), 'follower')) n += craft(g.s, p);
        const foe = vs && !('seat' in vs) ? (vs as Foe) : null;
        for (const c of foe?.cards ?? []) {
          const s = fbSide(p, c.id);
          if (c.id === 'rusalka' && !psychic) n += s === 'dark' ? 2 : s === 'light' ? -2 : 0;
          if (c.id === 'naiad' && psychic) n += s === 'light' ? 2 : s === 'dark' ? -2 : 0;
          if (c.id === 'verdandi' && psychic) n += p.fate - craft(g.s, p, { psychic: true });
        }
        return n;
      },
      *fightResult(g, p, result, psychic, vs) {
        if (result !== 'lose') return result;
        const lf = g.s.ext.lastFight as { me: number; foe: number } | undefined;
        // 精灵弓：只在战斗（不是灵能战斗）中、并且这场确实用上了它（古橡不能用武器，克雷尔等禁用物品 / 武器时也不算）
        const rule = foeRule(vs);
        const bowUsed = !psychic && hasObj(p, 'elven_bow') && weaponPicks(g.s, p, { battle: true, noObjects: rule?.noObjects, noWeapons: rule?.noWeapons }).some((w) => w.id === 'elven_bow');
        if (bowUsed && lf && lf.foe - lf.me <= 2) {
          g.log('精灵弓：差距不大，改为平手', { seat: p.seat });
          return 'tie';
        }
        if (hasDestiny(g, p, 'the_blessed') && spendLight(p) > 0 && g.s.ext[`blessed${p.seat}`] !== g.s.round && (yield* g.yesNo(p.seat, '蒙福者：要不要花 1 点光明命运，把这次落败改成平手？', '改成平手', '接受落败', [0.7, 0], { resp: { src: 'the_blessed', stakes: lifeStakes(p) } }))) {
          g.s.ext[`blessed${p.seat}`] = g.s.round;
          if (yield* payFate(g, p, 'light')) return 'tie';
        }
        return result;
      },
      *afterVictory(g, p, loser) {
        if (p.path === 'path_of_glory') {
          const v = p.lives < lifeValue(p) ? yield* g.ask(p.seat, 'choice', '荣耀之途：恢复哪一项？', [{ v: 'life', label: '1 条生命', rate: 0.6 }, { v: 'fate', label: '1 点命运', rate: 0.3 }]) : 'fate';
          if (v === 'life') g.heal(p, 1);
          else g.replenishFate(p, 1);
        }
        if (hasDestiny(g, p, 'the_dreaded') && p.fate < fateValue(p)) g.replenishFate(p, 1, 'dark');
        if (!loser && isChar(p, 'totem_warrior') && (p.tokens?.totem ?? 0) < 3) {
          p.tokens!.totem = (p.tokens!.totem ?? 0) + 1;
          g.log(`${p.name} 获得 1 个图腾之灵`, { seat: p.seat });
        }
        // 缚灵之书：刚杀死的妖精可以封进书里
        const book = p.objects.find((o) => o.id === 'book_of_binding');
        const last = p.trophies[p.trophies.length - 1];
        if (!loser && book && last && CARD[last.id]?.sub === 'fae' && (yield* g.yesNo(p.seat, `缚灵之书：要不要把【${cardName(last.id)}】封进书里？（放 1 点命运标记，获得 1 个法术；不封就留作战利品）`, '封印', '留作战利品', [0.5, 0], { resp: { src: 'book_of_binding' } }))) {
          p.trophies = p.trophies.filter((x) => x !== last);
          g.discard(last);
          const side = yield* fateSideChoice(g, p, p, '在书上放哪种命运？（黑暗：生命值、命运值 +1；光明：法术上限 +1）');
          (book.held ??= []).push(side);
          yield* g.gainSpell(p, 1);
        }
      },
      *afterDraw(g, p, drawn) {
        const st = g.s.spaces[p.space];
        // 抽牌之前就在格上的牌（斥候只能标记这次抽到的牌）
        const old = new Set(st.cards.filter((c) => !drawn.includes(c)).map((c) => c.uid));
        if (on(g)) {
          // 高贵者：有随从被抽出；智者：有事件被抽出 —— 恢复 1 点光明命运
          if (drawn.some((c) => CARD[c.id]?.type === 'follower')) for (const q of holders(g, 'the_noble')) topUp(g, q, 'light');
          if (drawn.some((c) => CARD[c.id]?.type === 'event')) for (const q of holders(g, 'the_wise')) topUp(g, q, 'light');
          // 智者：花 1 点光明命运，弃掉抽到的任意张，再抽等量的牌（必须遭遇）
          const here = drawn.filter((c) => st.cards.includes(c));
          if (hasDestiny(g, p, 'the_wise') && spendLight(p) > 0 && here.length) {
            const first = yield* g.ask(p.seat, 'choice', '智者：要不要花 1 点光明命运，弃掉抽到的牌，再抽同样多张？（新抽的必须遭遇）', [
              { v: 'no', label: '不用', rate: 0 },
              ...here.map((c) => ({ v: String(c.uid), label: `弃掉【${cardName(c.id)}】`, rate: threat(g, p, c) - 0.3 })),
            ], { resp: { def: 'no', src: 'the_wise' } });
            if (first !== 'no' && (yield* payFate(g, p, 'light'))) {
              const out = here.filter((c) => String(c.uid) === first);
              for (;;) {
                const rest = here.filter((c) => !out.includes(c));
                if (!rest.length) break;
                const v = yield* g.ask(p.seat, 'choice', '智者：再弃掉哪张？', [{ v: 'done', label: '就这些', rate: 0 }, ...rest.map((c) => ({ v: String(c.uid), label: `弃掉【${cardName(c.id)}】`, rate: threat(g, p, c) }))]);
                if (v === 'done') break;
                out.push(rest.find((c) => String(c.uid) === v)!);
              }
              for (const c of out) {
                st.cards = st.cards.filter((x) => x !== c);
                g.discard(c);
              }
              g.log(`${p.name} 弃掉了${out.map((c) => `【${cardName(c.id)}】`).join('')}`, { seat: p.seat });
              for (let i = 0; i < out.length; i++) {
                const r = yield* g.drawCard(p, g.deckFor(p), i === 0);
                if (!r) break;
                g.log(`${p.name} 改抽到【${cardName(r.id)}】`, { kind: 'card', seat: p.seat, card: r.id, space: p.space });
                if (!(yield* relocate(g, p, r))) st.cards.push(r);
              }
            }
          }
        }
        // 斥候：给抽到的敌人 / 怪客 / 地点放隐秘小径标记，再多抽 1 张
        scoutReturn(g);
        if (!isChar(p, 'scout') || (p.tokens?.hidden ?? 0) <= 0) return;
        const cands = st.cards.filter((c) => !old.has(c.uid) && c.hiddenBy === undefined && ['enemy', 'stranger', 'place'].includes(CARD[c.id]?.type));
        if (!cands.length) return;
        const v = yield* g.ask(p.seat, 'choice', '斥候：要不要在一张牌上放隐秘小径标记？（不遭遇它，再多抽 1 张）', [{ v: 'none', label: '不放', rate: 0 }, ...cands.map((c) => ({ v: String(c.uid), label: `标记【${cardName(c.id)}】`, rate: CARD[c.id].type === 'enemy' ? 0.5 : -0.2 }))], { resp: { def: 'none', src: 'char:scout' } });
        const c = cands.find((x) => String(x.uid) === v);
        if (!c) return;
        c.hiddenBy = p.seat;
        p.tokens!.hidden--;
        ((g.s.ext[`scoutHid${p.seat}`] ??= {}) as Record<string, string>)[String(c.uid)] = p.space;
        const extra = yield* g.drawCard(p);
        if (extra) {
          st.cards.push(extra);
          g.log(`${p.name} 多抽到【${cardName(extra.id)}】`, { kind: 'card', seat: p.seat, card: extra.id });
        }
      },
      *afterCast(g, p, cast) {
        // 开悟者：有角色成功施法；虚无者：另一名角色成功施法 —— 恢复 1 点命运
        if (on(g)) {
          for (const q of holders(g, 'the_enlightened')) topUp(g, q, 'light');
          for (const q of holders(g, 'the_void')) if (q !== p) topUp(g, q, 'dark');
        }
        // 地脉行者：有人在内域以外施法时，可以在他所在格放 1 个传送门
        for (const q of g.living()) {
          if (!isChar(q, 'leywalker') || (q.tokens?.portal ?? 0) <= 0 || ['inner', 'crown'].includes(regionOf(p.space))) continue;
          const list = (g.s.ext[`portals${q.seat}`] ??= []) as string[];
          if (list.includes(p.space)) continue;
          if (yield* g.yesNo(q.seat, `地脉行者：要不要在${spaceName(p.space)}放一个传送门？`, '放', '不放', [0.5, 0], { resp: { src: 'char:leywalker' } })) {
            list.push(p.space);
            q.tokens!.portal--;
          }
        }
        // 提泰妮娅的魔杖施放的法术不弃掉
        if (g.s.ext.keepSpell === cast.uid) {
          delete g.s.ext.keepSpell;
          const i = g.s.spellDiscard.lastIndexOf(cast.id);
          if (i >= 0) g.s.spellDiscard.splice(i, 1);
        }
      },
      *prayRoll(g, p, sum) {
        // 蒙福者：有角色祈祷时恢复 1 点光明命运
        if (on(g)) for (const q of holders(g, 'the_blessed')) topUp(g, q, 'light');
        return sum;
      },
      afterGainFate(g, p) {
        // 天选者：另一名角色恢复 / 获得命运时恢复 1 点光明命运
        if (!on(g) || fatedBusy) return;
        fatedBusy = true;
        try {
          for (const q of holders(g, 'the_fated')) if (q !== p) topUp(g, q, 'light');
        } finally {
          fatedBusy = false;
        }
      },
      afterGainGold(g) {
        // 富有者：有角色获得金币时获得 1 点光明命运（获得，不受命运值限制）
        if (on(g)) for (const q of holders(g, 'the_wealthy')) g.gainFate(q, 1, 'light');
      },
      afterGainLife(g, p, n) {
        if (!on(g)) return;
        // 不朽者：另一名角色恢复 / 获得生命时恢复 1 点黑暗命运
        for (const q of holders(g, 'the_immortal')) if (q !== p) topUp(g, q, 'dark');
        // 厄运者：先记下来，回合结束时问要不要让他少得 1 条
        if (holders(g, 'the_doomed').some((q) => q !== p)) ((g.s.ext.doomQueue ??= []) as DoomEntry[]).push({ seat: p.seat, n });
      },
      afterDitch(g, p, c) {
        // 高贵者：别人抛弃的随从，回合结束时问要不要拿走
        if (on(g) && CARD[c.id]?.type === 'follower' && holders(g, 'the_noble').some((q) => q !== p)) ((g.s.ext.nobleQueue ??= []) as NobleEntry[]).push({ seat: p.seat, uid: c.uid, space: p.space });
      },
      *followerDiscarded(g, p, f, why) {
        // 高贵者：别人弃掉的随从（不是被杀死的），可以当场花光明命运拿走
        if (!on(g) || !nobleable(f)) return false;
        const cands = holders(g, 'the_noble').filter((q) => q !== p && spendLight(q) > 0 && canOwn(q, f.id) && !hasFol(q, 'cursed_by_a_hag'));
        if (!cands.length) return false;
        // 核心已把随从从他身上拿下：询问期间先放回去，问完再拿走（不让牌悬空）
        p.followers.push(f);
        try {
          for (const q of cands) {
            if (!(yield* g.yesNo(q.seat, `高贵者：${p.name} 弃掉了【${cardName(f.id)}】（${why}），要不要花 1 点光明命运拿走它？`, '拿走', '不要', [itemValue(g, q, f) > 0.1 ? 0.4 : -0.2, 0], { resp: { src: 'the_noble' } }))) continue;
            if (!(yield* payFate(g, q, 'light'))) break;
            p.followers = p.followers.filter((x) => x !== f);
            g.log(`${q.name} 收留了 ${p.name} 弃掉的【${cardName(f.id)}】`, { seat: q.seat, card: f.id });
            yield* g.give(q, f);
            return true;
          }
          return false;
        } finally {
          p.followers = p.followers.filter((x) => x !== f);
        }
      },
      // 蛛后：进入有蛛网的格子时可以立即结束移动（别人是必须停下，见 mustStop）
      moreDests(g, p, steps) {
        const webs = (g.s.ext.webs ?? {}) as Record<string, string>;
        if (!isChar(p, 'spider_queen') || steps <= 1 || !Object.values(webs).includes('web')) return [];
        const out: Dest[] = [];
        for (let k = 1; k < steps; k++) {
          for (const d of destinations(p.space, k, false, barriers(g), g.s.options.packs, undefined, false, mustStop(g, p))) if (!d.portal && webs[d.space] === 'web') out.push(d);
        }
        return out;
      },
      mustStop(g, p) {
        // 别人的蛛网、织网蛛：进入就必须停下
        const out: string[] = [];
        const webs = (g.s.ext.webs ?? {}) as Record<string, string>;
        if (!isChar(p, 'spider_queen')) for (const [sp, side] of Object.entries(webs)) if (side === 'web') out.push(sp);
        for (const [id, st] of Object.entries(g.s.spaces)) if (st.cards.some((c) => c.id === 'webspinner_spider')) out.push(id);
        return out;
      },
      *afterGain(g, p, c) {
        // 离间者：获得随从时恢复 1 点黑暗命运
        if (on(g) && CARD[c.id]?.type === 'follower' && hasDestiny(g, p, 'the_divisive') && p.followers.includes(c)) topUp(g, p, 'dark');
      },
      *fateReroll(g, spender, side, owner) {
        if (!on(g)) return false;
        // 受诅者：另一名角色花黑暗命运迫使角色重掷时，恢复 1 点黑暗命运
        if (side === 'dark' && owner) for (const q of holders(g, 'the_cursed')) if (q !== spender) topUp(g, q, 'dark');
        // 受诅者：有角色花光明命运重掷时，可以花 1 点黑暗命运取消这次重掷（光明命运作废）
        if (side === 'light') for (const q of holders(g, 'the_cursed')) {
          if (q === spender || spendDark(q) <= 0 || darkBlocked(g, q)) continue;
          if (!(yield* g.yesNo(q.seat, `受诅者：${spender.name} 花光明命运重掷骰子，要不要花 1 点黑暗命运取消这次重掷？`, '取消重掷', '不理会', [0.3, 0], { resp: { src: 'the_cursed' } }))) continue;
          if (!(yield* payFate(g, q, 'dark'))) continue;
          g.log(`${q.name} 的厄运缠上了 ${spender.name}：这次重掷作废`, { kind: 'warn', seat: q.seat });
          return true;
        }
        // 断线术：取消这点命运的效果
        return yield* cutThread(g, spender);
      },
      *afterReroll(g, spender, side, owner, die, rate) {
        // 小精灵伙伴：☀ 自己花光明命运重掷，☾ 别人花黑暗命运迫使你重掷 —— 最终结果可以 +1
        // 结果最高按 6 计：很多卡牌的掷骰表只到 6
        if (!owner || !on(g) || die >= 6 || !hasFol(owner, 'piskie_companion')) return die;
        const s = ownSide(owner);
        if (!((s === 'light' && side === 'light' && spender === owner) || (s === 'dark' && side === 'dark' && spender !== owner))) return die;
        const r: [number, number] = rate ? [rate(die + 1), rate(die)] : [0.1, 0];
        if (!(yield* g.yesNo(owner.seat, `小精灵伙伴：重掷结果是 ${die}，要不要 +1？`, `+1（${die + 1}）`, `保持 ${die}`, r, { resp: { src: 'piskie_companion' } }))) return die;
        g.log(`小精灵伙伴把 ${owner.name} 的重掷结果改为 ${die + 1}`, { seat: owner.seat });
        return die + 1;
      },
      *adjustRoll(g, p, dice, why, rate) {
        // 蛛后：爬蛛格上的角色掷骰时，可以收回那枚爬蛛让点数 ±1（最低 1）
        const webs = g.s.ext.webs as Record<string, string> | undefined;
        if (!on(g) || !webs || webs[p.space] !== 'crawler' || !dice.length) return;
        const q = g.living().find((x) => isChar(x, 'spider_queen'));
        if (!q) return;
        // AI：对自己往好里改，对别人往坏里改；不知道好坏时不用
        const score = (d: number[]) => (rate ? (q === p ? rate(d) : -rate(d)) : 0);
        // 攻击骰可以加到 7；其余掷骰最高按 6 计（掷骰表只到 6）
        const top = why === '攻击骰' ? 99 : 6;
        const opts: Option[] = [{ v: 'no', label: '不用', rate: 0 }];
        const seen = new Set<number>();
        dice.forEach((d, i) => {
          if (seen.has(d)) return;
          seen.add(d);
          for (const k of [1, -1]) {
            const nd = Math.min(top, Math.max(1, d + k));
            if (nd === d) continue;
            const after = dice.map((x, j) => (j === i ? nd : x));
            opts.push({ v: `${i}:${k}`, label: `把 ${d} 改为 ${nd}`, rate: rate ? score(after) - score(dice) - 0.1 : -0.2 });
          }
        });
        const v = yield* g.ask(q.seat, 'choice', `蛛后：${q === p ? '你' : p.name}在爬蛛上掷骰（${why}：${dice.join('、')}），要不要收回爬蛛改点数？`, opts, { resp: { def: 'no', src: 'char:spider_queen', stakes: rate ? undefined : 'blind' } });
        if (v === 'no') return;
        const [i, k] = v.split(':').map(Number);
        dice[i] = Math.min(top, Math.max(1, dice[i] + k));
        delete webs[p.space];
        (q.tokens ??= {}).spider = (q.tokens.spider ?? 0) + 1;
        g.log(`爬蛛爬回蛛后身上：${p.name} 的${why}改为 ${dice.join('、')}`, { kind: 'warn', seat: q.seat, dice: [...dice] });
      },
      *foeRoll(g, p, foe, roll, mine, foeBase) {
        // 玛布的护身符：花光明命运重掷与自己交战的敌人的攻击骰，花黑暗命运重掷与别人交战的敌人的攻击骰
        if (!on(g) || !magicUsable(g.s)) return null;
        const total = Math.max(1, foeBase + roll);
        for (const q of g.living()) {
          // 与克雷尔交战的本人不能用物品
          if (!q.objects.some((o) => o.id === 'mabs_charm') || (q === p && banned(foe.rule, 'object'))) continue;
          const side: Side = q === p ? 'light' : 'dark';
          if ((side === 'light' ? spendLight(q) : spendDark(q)) <= 0 || (side === 'dark' && darkBlocked(g, q))) continue;
          // AI：自己没赢时重掷高点数；别人赢着时重掷低点数
          const rate = q === p ? (mine <= total ? (roll - 3.5) / 3 - 0.1 : -1) : (mine > total ? (3.5 - roll) / 3 - 0.1 : -1);
          if (!(yield* g.yesNo(q.seat, `玛布的护身符：${p.name} ${mine} 对 ${foe.name} ${total}（攻击骰 ${roll}），要不要花 1 点${ZH[side]}命运，让敌人重掷攻击骰？`, '重掷', '不用', [rate, 0], { resp: { src: 'mabs_charm' } }))) continue;
          spend(q, side);
          if (yield* fateRerollGate(g, q, side, null)) return null;
          const r = foe.rule?.extraDie || foe.rule?.deadlyDoubles ? Math.max(g.d6(), g.d6()) : g.d6();
          g.log(`${q.name} 用玛布的护身符让${foe.name}重掷攻击骰：${r}`, { kind: 'roll', dice: [r], seat: q.seat });
          return r;
        }
        return null;
      },
      *fightOver(g, p, result, psychic, dice) {
        if (!on(g)) return;
        // 勇者：有角色掷出 6 作为攻击骰时恢复 1 点光明命运
        if (dice.includes(6)) for (const q of holders(g, 'the_champion')) topUp(g, q, 'light');
        // 厄运者：另一名角色战败时恢复 1 点黑暗命运
        if (result === 'lose') for (const q of holders(g, 'the_doomed')) if (q !== p) topUp(g, q, 'dark');
      },
      *counter(g, caster, what, target) {
        // 虚无者：另一名角色施法时，花 1 点黑暗命运使它无效（谕令术除外）
        if (!on(g) || what === '谕令术') return false;
        for (const q of holders(g, 'the_void')) {
          if (q === caster || spendDark(q) <= 0 || darkBlocked(g, q)) continue;
          const prompt = `${caster.name} 施放了【${what}】${target ? `，目标是 ${target === q ? '你' : target.name}` : ''}：要不要花 1 点黑暗命运（虚无者）让它无效？`;
          if (!(yield* g.yesNo(q.seat, prompt, '使它无效', '不理会', [target === q ? 0.6 : -0.1, 0], { resp: { src: 'the_void' } }))) continue;
          if (!(yield* payFate(g, q, 'dark'))) continue;
          g.log(`${q.name} 化作魔法中的空洞：【${what}】无效`, { kind: 'card', seat: q.seat });
          return true;
        }
        return false;
      },
      *afterKill(g, p, killed) {
        // 妖精女巫掷出对子但被打赢了：收完战利品再变成蟾蜍，回合结束
        if (!g.s.ext[`witchToad${p.seat}`]) return;
        delete g.s.ext[`witchToad${p.seat}`];
        if (!killed.some((c) => c.id === 'fae_witch') || !alive(p)) return;
        g.toadify(p);
        if (p.toad > 0 && p.seat === g.s.active) throw new EndTurn('变成蟾蜍');
      },
      *beforeCross(g, p) {
        // 温蒂妮（黑暗面）：别人即将经由桥、木筏或渡船渡过风暴河时，弃掉温蒂妮让他的回合立即结束、不渡河
        if (!on(g) || !alive(p)) return;
        for (const q of g.others(p)) {
          const f = q.followers.find((x) => x.id === 'undine');
          if (!f || ownSide(q) !== 'dark') continue;
          // AI：拦下拿着护符往里走的对手
          const rate = hasTalisman(p) && regionOf(p.space) === 'outer' ? 0.5 : -0.3;
          if (!(yield* g.yesNo(q.seat, `${p.name} 要渡过风暴河了：要不要弃掉【温蒂妮】拦下他？（他的回合立即结束）`, '拦下', '不理会', [rate, 0], { resp: { src: 'undine' } }))) continue;
          yield* g.loseFollower(q, f, '温蒂妮');
          g.log(`温蒂妮掀起河水，${p.name} 没能渡河`, { kind: 'warn', seat: q.seat });
          throw new EndTurn('温蒂妮');
        }
      },
      drawDeck(g, p) {
        // 斯库尔德：本来要抽那个牌堆时，改从私人牌摞抽
        if (skuldBusy || !g.s.decks[skuldKey(p)]?.length) return null;
        const from = g.s.ext[skuldFrom(p)] as AdvDeck;
        return baseDeck(g, p) === from ? `own:${skuldKey(p)}:${from}` : null;
      },
    },
    // 丽安南：获得力量或智力时（单独一组钩子，不和上面的 adjustRoll 混在同一个对象里）
    {
      afterGainStr(g, p) {
        leanan(g, p);
      },
      *afterGainCraft(g, p) {
        leanan(g, p);
      },
    },
  ],
});

/** 漫游癖下所有角落版图都算“区域”；否则只有林地 */
function inPathRegion(g: Game, sp: string): boolean {
  const r = SPACE[sp]?.region;
  if (g.s.ending === 'end_wanderlust') return ['dungeon', 'highland', 'city', 'woodland'].includes(r);
  return r === 'woodland';
}

/** 奥伯龙之门 / 提泰妮娅之门：无缚传送到森林，否则下回合结算 */
function* royalGate(g: Game, p: Player, id: string): Gen {
  const s = fbSide(p, id);
  if (bound(p) === 'unbound') {
    g.moveTo(p, FOREST, '穿过妖精之门，来');
    throw new Moved(true);
  }
  if (!s) return;
  // 奥伯龙之门：黑暗 → 去有敌人的格，光明 → 左边的人替你选；提泰妮娅之门反过来
  const self = (id === 'oberons_gate' && s === 'dark') || (id === 'titanias_gate' && s === 'light');
  g.s.ext[`gate${p.seat}`] = `${id}:${self ? 'self' : 'left'}`;
  g.log(`【${cardName(id)}】会在 ${p.name} 的下一回合开启`, { seat: p.seat });
}

/**
 * 丽安南：获得力量或智力时获得 1 点命运并失去 1 条生命。命运当场获得；失去生命在当前回合结束时结算
 * （获得力量 / 智力常发生在同步代码或回合末的战利品兑换里，那里阵亡会打断流程，rulings W23）
 */
function leanan(g: Game, p: Player) {
  if (!on(g) || !hasFol(p, 'leanan')) return;
  g.gainFate(p, 1);
  ((g.s.ext.leananQueue ??= []) as number[]).push(p.seat);
}

/** 林地的“挖出一张冒险牌”（科布林瑙、敲矿精） */
function* digUp(g: Game, p: Player, c: CardInst, keep: { light: string[]; dark: string[] }): Gen {
  const x = yield* g.drawCard(p);
  if (!x) return;
  const s = fbSide(p, c.id);
  const t = CARD[x.id]?.type;
  g.log(`【${cardName(c.id)}】挖出了【${cardName(x.id)}】`, { kind: 'card', card: x.id });
  if (s && keep[s].includes(t)) g.s.spaces[p.space].cards.push(x);
  else g.discard(x);
}

/** AI 用：奥伯龙之弓射谁（领先的、在王冠附近的、快死的优先；黑暗命运本身也有用，所以底分偏低） */
function bowRate(q: Player): number {
  return 0.05 + (q.lives <= 1 ? 0.5 : 0) + (q.space === 'crown' ? 0.6 : q.space.startsWith('i') ? 0.3 : 0);
}

/** 奥伯龙之弓的目标：所在格或 4 格以内的角色 */
function bowTargets(g: Game, p: Player): Player[] {
  const near = new Set<string>([p.space]);
  for (let k = 1; k <= 4; k++) for (const d of destinations(p.space, k, false, new Set(), g.s.options.packs)) near.add(d.space);
  return g.others(p).filter((q) => near.has(q.space));
}

const CHAR_START = (p: Player) => (p.char ? CHARACTER[p.char].start : p.space);
const REG_ENDINGS = () => REG.ending;

export { inWoodland, fbSide };

/**
 * 斥候的隐秘小径标记：放了标记的牌离开那一格（被弃掉、被移走、被拿走），标记回到斥候的角色卡；
 * 斥候阵亡换了角色，他留下的标记全部撤掉（那些牌又能遭遇了）
 */
function scoutReturn(g: Game) {
  for (const q of g.s.players) {
    const key = `scoutHid${q.seat}`;
    const map = g.s.ext[key] as Record<string, string> | undefined;
    if (!map) continue;
    const gone = !isChar(q, 'scout');
    for (const [uid, sp] of Object.entries(map)) {
      if (!gone && g.s.spaces[sp]?.cards.some((c) => String(c.uid) === uid && c.hiddenBy === q.seat)) continue;
      delete map[uid];
      for (const st of Object.values(g.s.spaces)) for (const c of st.cards) if (String(c.uid) === uid && c.hiddenBy === q.seat) delete c.hiddenBy;
      for (const pl of g.s.players) for (const c of [...pl.objects, ...pl.followers, ...pl.trophies]) if (String(c.uid) === uid) delete c.hiddenBy;
      if (gone) continue;
      q.tokens = { ...q.tokens, hidden: (q.tokens?.hidden ?? 0) + 1 };
      g.log(`隐秘小径标记回到了 ${q.name} 的角色卡上`, { seat: q.seat });
    }
    if (gone) delete g.s.ext[key];
  }
}
