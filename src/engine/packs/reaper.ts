// 扩展包：收割者（The Reaper）。卡牌效果、敌人规则、法术、角色能力、死神棋子、术士任务卡。
import { CARD, CHARACTER, MIDDLE, OUTER, SPACES } from '../../data';
import { EndTurn, Moved, type Game, type Gen, canCastNow, castSpell, cardName, cardWorth, craftLoss, lossWorth, pickWorth, spaceName, strLoss } from '../game';
import { alive, craft, craftValue, fateValue, hasFol, hasObj, isChar, kindOf, lifeValue, magicUsable, protectedObj, regionOf, spellLimit, strength, timerSeat } from '../stats';
import type { CardInst, Option, Player } from '../types';
import { register, type AnyAt } from '../registry';
import { encounterCharacter, fightCreature, type Foe } from '../combat';
import { keepTrophy, pray, shop } from '../encounter';
import { missTurn } from '../effects';
import { pickSpace } from '../turn';
import { castFromMenu, spellUsable } from '../spells';

// 黑独角兽当随从时力量、智力各 +1（敌人牌本身没有加成）
CARD['black_unicorn'].mods = { str: 1, craft: 1 };

const ring = (space: string) => (space.startsWith('o') ? OUTER : space.startsWith('m') ? MIDDLE : null);
const clockwise = (space: string, n: number) => {
  const r = ring(space);
  if (!r) return space;
  return r[(r.indexOf(space) + n) % r.length];
};
const onBoardAdventure = (g: Game, filter: (id: string, space: string) => boolean) => {
  const out: { space: string; c: CardInst }[] = [];
  for (const sp of SPACES) if (g.s.spaces[sp.id]) for (const c of g.s.spaces[sp.id].cards) if (CARD[c.id]?.deck === 'adventure' && filter(c.id, sp.id)) out.push({ space: sp.id, c });
  return out;
};
const removeCard = (g: Game, space: string, c: CardInst) => {
  g.s.spaces[space].cards = g.s.spaces[space].cards.filter((x) => x !== c);
};
const sameRegion = (g: Game, p: Player) => g.living().filter((q) => regionOf(q.space) === regionOf(p.space));

/** 许愿：力量、智力、生命、金币、法术、命运各 1，或下次移动传送 */
function* gift(g: Game, p: Player, who: string, teleport = true): Gen {
  const opts: Option[] = [
    { v: 'str', label: '获得 1 点力量', rate: 0.7 },
    { v: 'craft', label: '获得 1 点智力', rate: 0.65 },
    { v: 'life', label: '获得 1 条生命', rate: p.lives <= 2 ? 0.8 : 0.5 },
    { v: 'gold', label: '获得 1 金币', rate: 0.3 },
    { v: 'fate', label: '获得 1 点命运', rate: 0.3 },
  ];
  if (spellLimit(g.s, p) > p.spells.length) opts.push({ v: 'spell', label: '获得 1 个法术', rate: 0.5 });
  if (teleport && regionOf(p.space) !== 'inner') opts.push({ v: 'tp', label: '下次移动时传送到本区域任意格', rate: 0.1 });
  const v = yield* g.ask(p.seat, 'choice', `${who}：选一项奖励`, opts);
  if (v === 'str') g.gainStr(p, 1);
  else if (v === 'craft') yield* g.gainCraft(p, 1);
  else if (v === 'life') g.gainLife(p, 1);
  else if (v === 'gold') g.gainGold(p, 1);
  else if (v === 'fate') g.gainFate(p, 1);
  else if (v === 'spell') yield* g.gainSpell(p, 1);
  else p.next = 'teleport';
}

/** 角色失去一名随从或 1 条生命（自选） */
function* followerOrLife(g: Game, p: Player, why: string): Gen {
  const fols = p.followers.filter((f) => f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist' && f.id !== 'jester');
  if (!fols.length) {
    yield* g.loseLife(p, 1, why);
    return;
  }
  if (yield* g.fetchSave(p, `失去 1 名随从或 1 条生命（${why}）`, Math.min(2, pickWorth(fols)))) return;
  const v = yield* g.ask(p.seat, 'drop', `${why}：失去 1 名随从或 1 条生命`, [
    { v: 'life', label: '失去 1 条生命', rate: p.lives > 2 ? 0.2 : -1 },
    ...fols.map((f) => ({ v: String(f.uid), label: `失去【${cardName(f.id)}】`, rate: 0 })),
  ]);
  if (v === 'life') yield* g.loseLife(p, 1, why, { fetchAsked: true });
  else {
    const f = fols.find((x) => String(x.uid) === v)!;
    g.log(`${p.name} 失去了【${cardName(f.id)}】`, { seat: p.seat });
    yield* g.loseFollower(p, f, why);
    yield* g.fixObjects(p);
    yield* g.fixSpells(p);
  }
}

/** 把一件物品吹到顺时针若干格之外 */
function blow(g: Game, p: Player, o: CardInst, n: number) {
  const to = clockwise(p.space, n);
  p.objects = p.objects.filter((x) => x !== o);
  g.s.spaces[to].cards.push(o);
  g.log(`【${cardName(o.id)}】被吹到了${spaceName(to)}`, { seat: p.seat, card: o.id });
}

/** 酒馆掷骰表（嘉年华共用；6 改为渡河） */
function* tavernTable(g: Game, p: Player, who: string): Gen {
  const [d] = yield* g.roll(p, 1, who, { rate: (x) => [0, -0.8, -0.3, -0.3, 0.3, 0.3, 0.2][x[0]] });
  if (d === 1) {
    g.log(`${p.name} 喝醉了，失去下一回合`);
    p.miss++;
  } else if (d === 2) {
    const r = yield* fightCreature(g, p, { name: '农夫', value: 3, psychic: false, art: 'dz_farmer' }, {});
    if (r === 'lose' || r === 'tie') throw new EndTurn();
  } else if (d === 3) g.loseGold(p, 1);
  else if (d === 4) g.gainGold(p, 1);
  else if (d === 5) {
    p.next = 'teleport';
    g.log(`一位巫师答应下回合把 ${p.name} 传送到本区域任意一格`);
  } else {
    p.ferry = true;
    g.log(`${p.name} 下回合可以像乘木筏一样渡过风暴河`);
  }
}

/** 会移动的牌：顺时针掷骰移动 */
function wander(g: Game, from: string, c: CardInst): string {
  const d = g.d6();
  const to = clockwise(from, d);
  removeCard(g, from, c);
  g.s.spaces[to].cards.push(c);
  g.log(`【${cardName(c.id)}】移动了 ${d} 格，到了${spaceName(to)}`, { kind: 'roll', dice: [d], card: c.id, space: to });
  return to;
}

// =====================================================================
// 死神棋子
// =====================================================================

/** 死神的移动：和角色一样走，可在哨兵桥或神殿—酒馆之间渡河，不穿过威能之门 */
function reaperDests(start: string, steps: number): string[] {
  if (!ring(start)) return [];
  const found = new Set<string>();
  const cross: Record<string, string> = { o4: 'm3', m3: 'o4', o18: 'm12', m12: 'o18' };
  const at = (space: string, left: number, dirs: number[], crossed: boolean) => {
    if (left === 0) {
      found.add(space);
      return;
    }
    if (!crossed && cross[space]) at(cross[space], left - 1, [1, -1], true);
    for (const d of dirs) at(clockwise(space, d < 0 ? ring(space)!.length - 1 : 1), left - 1, [d], crossed);
  };
  at(start, steps, [1, -1], false);
  found.delete(start);
  return [...found];
}

const REAPER_TABLE_ZH = ['', '“时辰到了。”失去全部生命', '“我是来找那位的。”随机失去 1 名随从（没有随从就失去 1 条生命）', '“和我掷骰吧！”各掷 2 颗骰，死神点数大就失去 1 条生命', '“下盘棋？”失去下一回合', '“弄错了！”死神转去找你选的另一名角色', '“我对你另有安排。”获得一项奖励'];

export function* reaperVisit(g: Game, q: Player, depth = 0): Gen {
  g.log(`死神指着 ${q.name}：“就是你！”`, { kind: 'warn', seat: q.seat, space: g.s.reaper! });
  // 死亡之舞（促销结局）：死神表掷骰 -1（最低 1）
  const minus = g.s.ending === 'end_danse_macabre' ? 1 : 0;
  const [d0] = yield* g.roll(q, 1, '死神', { rate: (x) => [0, -1, -0.5, -0.3, -0.4, 0.2, 0.8][Math.max(1, x[0] - minus)] });
  const d = Math.max(1, d0 - minus);
  if (minus) g.log(`死亡之舞：点数 -1，变成 ${d}`, { seat: q.seat });
  g.log(REAPER_TABLE_ZH[d], { seat: q.seat });
  switch (d) {
    case 1:
      yield* g.loseLife(q, q.lives, '死神');
      return;
    case 2: {
      const fols = q.followers;
      if (!fols.length) {
        yield* g.loseLife(q, 1, '死神');
        return;
      }
      const f = fols[g.rand(fols.length)];
      if (yield* g.fetchSave(q, `被死神带走【${cardName(f.id)}】`, cardWorth(f))) return;
      g.log(`死神带走了 ${q.name} 的【${cardName(f.id)}】`, { seat: q.seat });
      yield* g.loseFollower(q, f, '死神');
      yield* g.fixObjects(q);
      yield* g.fixSpells(q);
      return;
    }
    case 3: {
      const mine = yield* g.roll(q, 2, '和死神比点数', { rate: (x) => (x[0] + x[1] - 7) / 5 });
      const his = [g.d6(), g.d6()];
      g.log(`死神掷出 ${his.join('、')}`, { kind: 'roll', dice: his });
      if (his[0] + his[1] > mine[0] + mine[1]) yield* g.loseLife(q, 1, '死神');
      return;
    }
    case 4:
      q.miss++;
      return;
    case 5: {
      const others = g.others(q).filter((x) => regionOf(x.space) === 'outer' || regionOf(x.space) === 'middle');
      if (!others.length || depth > 3) return;
      const v = yield* g.ask(q.seat, 'target', '把死神引向谁？', others.map((x) => ({ v: String(x.seat), label: x.name, rate: strength(g.s, x) / 10 })));
      const t = g.p(Number(v));
      g.s.reaper = t.space;
      yield* reaperVisit(g, t, depth + 1);
      return;
    }
    case 6:
      yield* gift(g, q, '死神的恩赐');
  }
}

function* moveReaper(g: Game, p: Player): Gen {
  const s = g.s;
  if (!s.reaper) return;
  const [d] = yield* g.roll(p, 1, '移动死神', { fate: false });
  const dests = reaperDests(s.reaper, d);
  if (!dests.length) return;
  const pick = yield* g.ask(p.seat, 'move', `你掷出了 1，要把死神移动 ${d} 格。移到哪一格？`, dests.map((x) => {
    const victims = g.others(p).filter((q) => q.space === x).map((q) => q.name);
    return { v: x, label: spaceName(x), hint: victims.length ? '那里有 ' + victims.join('、') : undefined, rate: victims.length ? 0.6 : 0 };
  }), { spaces: dests });
  s.reaper = pick;
  g.log(`死神移动到了${spaceName(pick)}`, { kind: 'move', space: pick });
  const here = g.living().filter((q) => q.space === pick);
  if (!here.length) return;
  const v = here.length === 1 ? String(here[0].seat) : yield* g.ask(p.seat, 'target', '死神要找谁？', here.map((q) => ({ v: String(q.seat), label: q === p ? '自己' : q.name, rate: q === p ? -1 : 0.5 })));
  yield* reaperVisit(g, g.p(Number(v)));
}

// =====================================================================
// 注册
// =====================================================================

const POOL_FATE = 'pool_of_fortune';
const CLOAK = 'cloak';

register({
  // ---------------- 事件 ----------------
  event: {
    *astral_conjunction(g, p) {
      const order = [...g.s.players.slice(p.seat), ...g.s.players.slice(0, p.seat)].filter(alive);
      for (const q of order) if (q.spells.length < spellLimit(g.s, q)) yield* g.gainSpell(q, 1);
    },
    *the_boatman(g, p) {
      if (p.gold < 1 || !(yield* g.yesNo(p.seat, '船夫：要不要付 1 金币，下回合送你渡过风暴河？', '付 1 金币', '不付', [0.1, 0]))) return;
      p.gold--;
      p.ferry = true;
    },
    *closed_shop(g) {
      for (const { space, c } of onBoardAdventure(g, (id) => CARD[id].type === 'place')) {
        removeCard(g, space, c);
        g.discard(c);
      }
      g.log('版图上所有的地点都关门了');
    },
    *curfew(g) {
      for (const { space, c } of onBoardAdventure(g, (id) => CARD[id].type === 'stranger')) {
        removeCard(g, space, c);
        g.discard(c);
      }
      g.log('版图上所有的怪客都离开了');
    },
    *earthquake(g, p) {
      const region = regionOf(p.space);
      for (const { space, c } of onBoardAdventure(g, (_, sp) => regionOf(sp) === region)) {
        const d = g.d6();
        if (d <= 3) {
          removeCard(g, space, c);
          g.discard(c);
          g.log(`${spaceName(space)}的【${cardName(c.id)}】被地震吞没（${d}）`, { dice: [d] });
        }
      }
    },
    *fools_gold(g, p) {
      g.loseGold(p, p.gold);
    },
    *the_gathering(g, p) {
      const region = regionOf(p.space);
      for (const { space, c } of onBoardAdventure(g, (id, sp) => CARD[id].sub === 'spirit' && regionOf(sp) === region && sp !== p.space)) {
        removeCard(g, space, c);
        g.s.spaces[p.space].cards.push(c);
        g.log(`【${cardName(c.id)}】从${spaceName(space)}聚到了这里`);
      }
    },
    *horse_thief(g, p) {
      const mounts = p.followers.filter((f) => ['horse_and_cart', 'mule', 'riding_horse', 'warhorse'].includes(kindOf(f.id)));
      if (yield* g.fetchSave(p, `被偷马贼牵走 ${mounts.length} 匹坐骑`, lossWorth(mounts))) return;
      for (const f of [...p.followers]) if (['horse_and_cart', 'mule', 'riding_horse', 'warhorse'].includes(kindOf(f.id))) {
        g.log(`偷马贼牵走了 ${p.name} 的【${cardName(f.id)}】`, { seat: p.seat });
        yield* g.loseFollower(p, f, '偷马贼');
      }
      yield* g.fixObjects(p);
    },
    *patrol(g, p) {
      const start = CHAR_START(p);
      if (start === p.space) return;
      g.moveTo(p, start, '被巡逻队押送');
      throw new Moved(true);
    },
    *prophesy(g, p) {
      g.s.ext.prophesy = { seat: p.seat, left: 2 };
      g.log('接下来两轮，抽牌的格子都要多抽 1 张', { kind: 'warn' });
    },
    *werewolf(g, p) {
      if (!p.followers.length) return;
      // 每名随从各掷 1 颗骰，点数最高的是狼人；最高点数相同的重掷
      let pool = [...p.followers];
      while (pool.length > 1) {
        const rolls = pool.map(() => g.d6());
        const top = Math.max(...rolls);
        pool = pool.filter((_, i) => rolls[i] === top);
      }
      const best: CardInst | null = pool[0];
      g.log(`【${cardName(best!.id)}】原来是狼人！`, { kind: 'warn', seat: p.seat });
      // 生魂替身：失去这名随从（和随后的战斗）整个免掉
      if (yield* g.fetchSave(p, `失去【${cardName(best!.id)}】并和狼人战斗`, cardWorth(best!))) return;
      yield* g.loseFollower(p, best!, '狼人');
      yield* g.fixObjects(p);
      const r = yield* fightCreature(g, p, { name: '狼人', value: 3, psychic: false, art: 'werewolf' }, {});
      if (r === 'lose' || r === 'tie') throw new EndTurn();
    },
    *whirlwind(g, p) {
      if (!ring(p.space)) return;
      for (const o of [...p.objects]) {
        const d = g.d6();
        if (d <= 3) blow(g, p, o, g.d6());
      }
      yield* g.fixSpells(p);
    },
  },

  // ---------------- 怪客 ----------------
  stranger: {
    *demigod(g, p, c) {
      g.s.spaces[p.space].cards = g.s.spaces[p.space].cards.filter((x) => x !== c);
      g.discard(c);
      if (p.spells.length >= spellLimit(g.s, p) || p.toad) {
        g.log(`${p.name} 现在不能再获得法术`);
        return;
      }
      const pool = [...new Set([...g.s.spellDeck, ...g.s.spellDiscard])];
      if (!pool.length) return;
      const v = yield* g.ask(p.seat, 'choice', '半神：从法术牌堆里挑 1 个法术', pool.map((id) => ({ v: id, label: cardName(id) })));
      const all = [...g.s.spellDeck, ...g.s.spellDiscard];
      all.splice(all.indexOf(v), 1);
      g.s.spellDeck = all;
      g.s.spellDiscard = [];
      for (let i = g.s.spellDeck.length - 1; i > 0; i--) {
        const j = g.rand(i + 1);
        [g.s.spellDeck[i], g.s.spellDeck[j]] = [g.s.spellDeck[j], g.s.spellDeck[i]];
      }
      p.spells.push(g.inst(v));
      g.log(`${p.name} 获得了法术`, { kind: 'gain', seat: p.seat });
      g.log(`你获得了法术【${cardName(v)}】`, { to: p.seat });
    },
    *dryad(g, p, c) {
      const cr = craft(g.s, p);
      const dice = yield* g.roll(p, 2, '树精', { rate: (d) => (d[0] + d[1] <= cr ? 1 : -1) });
      if (dice[0] + dice[1] <= cr) {
        g.s.spaces[p.space].cards = g.s.spaces[p.space].cards.filter((x) => x !== c);
        g.discard(c);
        yield* g.gainCraft(p, 1);
      } else {
        g.moveTo(p, 'o22', '被树精引');
        throw new Moved(true);
      }
    },
    *leper(g, p, c) {
      const [d] = yield* g.roll(p, 1, '麻风病人', { rate: (x) => (x[0] <= 2 ? -1 : 0.5) });
      if (d <= 2) yield* followerOrLife(g, p, '麻风病人');
      const to = wander(g, p.space, c);
      for (const q of g.living().filter((x) => x.space === to && x !== p)) {
        const [e] = yield* g.roll(q, 1, '麻风病人', { rate: (x) => (x[0] <= 2 ? -1 : 0.5) });
        if (e <= 2) yield* followerOrLife(g, q, '麻风病人');
      }
    },
    *magician(g, p, c) {
      g.s.spaces[p.space].cards = g.s.spaces[p.space].cards.filter((x) => x !== c);
      g.discard(c);
      // 任意点或全部：获得的力量换成智力，或反过来（印刷值和物品、随从的加成不能换）
      const opts: Option[] = [{ v: 'none', label: '不换', rate: 0 }];
      for (let k = 1; k <= p.str; k++) opts.push({ v: `toCraft:${k}`, label: `把 ${k} 点获得的力量换成智力`, rate: (craftValue(p) > (p.char ? 3 : 0) ? 0.2 : -0.2) - (k - 1) * 0.01 });
      for (let k = 1; k <= p.craft; k++) opts.push({ v: `toStr:${k}`, label: `把 ${k} 点获得的智力换成力量`, rate: 0.1 - (k - 1) * 0.01 });
      const v = yield* g.ask(p.seat, 'choice', '魔术师：要不要把获得的力量和智力互换？', opts);
      const [how, n] = v.split(':');
      const k = Number(n) || 0;
      if (how === 'toCraft') {
        p.craft += k;
        p.str -= k;
      } else if (how === 'toStr') {
        p.str += k;
        p.craft -= k;
        yield* g.fixSpells(p);
      }
    },
    *outlaw(g, p, c) {
      g.s.spaces[p.space].cards = g.s.spaces[p.space].cards.filter((x) => x !== c);
      g.discard(c);
      if (p.gold) g.loseGold(p, 1);
      else g.gainGold(p, 1);
    },
    *pathfinder(g, p) {
      p.next = 'teleport';
      g.log(`探路者答应下回合带 ${p.name} 去本区域任意一格`);
    },
  },

  // ---------------- 地点 ----------------
  place: {
    *academy(g, p) {
      const max = Math.floor(p.gold / 3);
      if (!max) return;
      const opts: Option[] = [{ v: '0', label: '不学', rate: 0 }];
      for (let k = 1; k <= max; k++) opts.push({ v: `${k}`, label: `付 ${k * 3} 金币学 ${k} 点（失去 ${k} 回合）`, rate: 0.3 - k * 0.15 });
      const k = Number(yield* g.ask(p.seat, 'buy', '学院：每花 3 金币学 1 点力量或智力，每学 1 点失去一回合', opts));
      for (let i = 0; i < k; i++) {
        p.gold -= 3;
        const v = yield* g.ask(p.seat, 'choice', '学哪一项？', [{ v: 'str', label: '力量', rate: 0.5 }, { v: 'craft', label: '智力', rate: 0.5 }]);
        if (v === 'str') g.gainStr(p, 1);
        else yield* g.gainCraft(p, 1);
        p.miss++;
      }
    },
    *arena(g, p, c) {
      const foes = sameRegion(g, p).filter((q) => q !== p && q.space !== 'crown');
      if (!foes.length) return;
      const opts: Option[] = [{ v: 'no', label: '不召唤', rate: 0 }, ...foes.map((q) => ({ v: String(q.seat), label: `召唤 ${q.name} 来决斗`, rate: (strength(g.s, p, { battle: true }) - strength(g.s, q, { battle: true })) / 4 }))];
      const v = yield* g.ask(p.seat, 'choice', '竞技场：要不要召唤本区域的 1 名角色来决斗？', opts);
      if (v === 'no') return;
      const q = g.p(Number(v));
      g.s.spaces[p.space].cards = g.s.spaces[p.space].cards.filter((x) => x !== c);
      g.discard(c);
      g.moveTo(q, p.space, '被召唤');
      // 如同遭遇他一般攻击：战斗，或在允许时灵能战斗
      yield* encounterCharacter(g, p, q, true);
      throw new EndTurn();
    },
    *carnival(g, p, c) {
      yield* tavernTable(g, p, '嘉年华');
      wander(g, p.space, c);
    },
    *idol(g, p) {
      yield* pray(g, p, 'temple');
    },
    *[POOL_FATE](g, p, c) {
      if (c.n === undefined) c.n = 4;
      g.gainFate(p, 1);
      if (--c.n <= 0) {
        g.s.spaces[p.space].cards = g.s.spaces[p.space].cards.filter((x) => x !== c);
        g.discard(c);
      }
    },
    *tomb(g, p) {
      const [d] = yield* g.roll(p, 1, '古墓', { rate: (x) => [0, -1, -0.4, 0, 0, 0.5, 1][x[0]] });
      if (d <= 3) {
        const foe = [{ name: '恶魔', value: 10, art: 'demon' }, { name: '尸妖', value: 4, art: 'wight' }, { name: '暗影', value: 2, art: 'shadow' }][d - 1];
        const r = yield* fightCreature(g, p, { ...foe, psychic: true, spirit: true }, {});
        if (r === 'lose' || r === 'tie') throw new EndTurn();
      } else if (d === 5) g.gainGold(p, 3);
      else if (d === 6) {
        const t = g.takeTalisman();
        if (t) yield* g.give(p, t);
      } else g.log('古墓是空的');
    },
    *wheel_of_fate(g, p) {
      const [d] = yield* g.roll(p, 1, '命运之轮', { rate: (x) => [0, -1, -0.3, -0.3, 0.3, 0.3, 0.6][x[0]] });
      if (d <= 3 && (yield* g.fetchSave(p, d === 1 ? '失去全部命运' : '失去 1 点命运', d === 1 ? p.fate : Math.min(1, p.fate)))) return;
      if (d === 1) p.fate = 0;
      else if (d <= 3) p.fate = Math.max(0, p.fate - 1);
      else if (d <= 5) g.gainFate(p, 1);
      else g.replenishFate(p);
      if (d <= 3) g.log(`${p.name} 失去了命运`, { kind: 'loss', seat: p.seat });
    },
  },

  // ---------------- 抽到时 ----------------
  onDraw: {
    *cerberus(g, p, c) {
      if (p.space === 'm0') return false;
      g.s.spaces['m0'].cards.push(c);
      g.log('刻耳柏洛斯守住了威能之门', { kind: 'warn', space: 'm0', card: c.id });
      return true;
    },
  },

  // ---------------- 获得时 ----------------
  onGain: {
    *genie(g, p, c) {
      c.held = [];
      for (let i = 0; i < 3; i++) {
        const sp = g.drawSpellCard();
        if (sp) c.held.push(sp.id);
      }
      g.log(`灯神带着 ${c.held.length} 个法术`, { seat: p.seat });
      g.log(`灯神的法术：${c.held.map((x) => '【' + cardName(x) + '】').join('、')}`, { to: p.seat });
    },
  },

  // ---------------- 敌人规则 ----------------
  enemy: {
    pack_of_wolves: { extraDie: true },
    cave_troll: { regen: 2 },
    hydra: { regen: 2 },
    goblin_trapsmith: { hinder: true },
    stone_golem: { magicWeaponsOnly: true },
    cerberus: { noEvade: true },
    miser_dragon: {
      *onKill(g, p, c) {
        const d = g.d6();
        g.log(`守财龙的宝藏：${d} 金币`, { kind: 'roll', dice: [d] });
        g.gainGold(p, d);
        yield* keepTrophy(g, p, c, false);
      },
    },
    lord_of_the_pit: {
      *onKill(g, p, c) {
        yield* keepTrophy(g, p, c, false);
        if (yield* g.yesNo(p.seat, '杀死了深渊领主：要不要传送到危难平原？', '传送', '留下', [0.3, 0])) {
          g.moveTo(p, 'i0', '传送');
          p.inner = { done: true };
          throw new Moved(true);
        }
      },
    },
    ekor: {
      *before(g, p, c) {
        if (strength(g.s, p) <= 2) return;
        const to = clockwise(p.space, 1);
        removeCard(g, p.space, c);
        g.s.spaces[to].cards.push(c);
        g.log(`胆小的埃科尔逃到了${spaceName(to)}`, { card: c.id });
        return 'skip';
      },
    },
    trapper: {
      // 掷骰点数高于智力：必须战斗，且不能掷攻击骰；不高于智力：可以回避（选择战斗就照常掷骰）
      noRollIf: (g, p) => g.s.ext.trapped === p.seat,
      *before(g, p) {
        const cr = craft(g.s, p);
        const d = yield* g.roll(p, 2, '躲开捕猎者', { rate: (x) => (x[0] + x[1] <= cr ? 1 : -1) });
        if (d[0] + d[1] <= cr) {
          delete g.s.ext.trapped;
          if (yield* g.yesNo(p.seat, '可以回避捕猎者。要回避吗？', '回避', '照常战斗', [0.5, 0])) {
            g.log(`${p.name} 躲开了捕猎者`, { seat: p.seat });
            return 'skip';
          }
          return;
        }
        g.s.ext.trapped = p.seat;
        g.log(`${p.name} 被捕猎者的陷阱困住，不能掷攻击骰`, { seat: p.seat });
      },
    },
    storm_caller: {
      *before(g, p) {
        if (p.objects.some((o) => CARD[o.id].sub === 'armour')) yield* g.loseLife(p, 1, '唤雷者的雷电');
      },
    },
    black_unicorn: {
      *onKill(g, p, c) {
        p.trophies.push(c);
        if (yield* g.yesNo(p.seat, '击败了黑独角兽：收为随从（力量、智力各 +1），还是留作战利品？', '收为随从', '留作战利品', [0.6, 0.1])) {
          p.trophies = p.trophies.filter((x) => x !== c);
          p.followers.push(c);
          g.log(`黑独角兽成了 ${p.name} 的随从`, { seat: p.seat });
        }
      },
    },
    crone: {
      *replaceLoss(g, p) {
        g.toadify(p);
        p.toad = 1;
        return true;
      },
    },
    crypt_keeper: {
      *onKill(g, p, c) {
        p.trophies.push(c);
        const cards: CardInst[] = [];
        for (let i = 0; i < 5; i++) {
          const x = g.drawAdventure();
          if (x) {
            cards.push(x);
            g.discard(x);
          }
        }
        g.log(`墓中翻出：${cards.map((x) => '【' + cardName(x.id) + '】').join('、')}`, { seat: p.seat });
        const objs = cards.filter((x) => CARD[x.id].type === 'object' || CARD[x.id].type === 'magic');
        let keep: CardInst | undefined;
        if (objs.length) {
          const v = yield* g.ask(p.seat, 'take', '守墓人的宝藏：拿一件物品', objs.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: CARD[x.id].type === 'magic' ? 0.6 : 0.3 })));
          keep = objs.find((x) => String(x.uid) === v);
        }
        if (keep) {
          g.s.advDiscard.splice(g.s.advDiscard.lastIndexOf(keep.id), 1);
          yield* g.give(p, keep);
        }
      },
    },
    haunt: {
      *afterFight(g, p, c) {
        g.s.spaces[p.space].cards = g.s.spaces[p.space].cards.filter((x) => x !== c);
        p.followers.push(c);
        g.log(`缠魂附在了 ${p.name} 身上`, { kind: 'warn', seat: p.seat });
      },
    },
    mummy: {
      *onDefeat(g, p) {
        yield* g.loseLife(p, 1, '木乃伊的伤口感染');
      },
    },
    nightmare: {
      value: (g, p) => craft(g.s, p, { psychic: true, vsSpirit: true }),
      *onKill(g, p, c) {
        g.discard(c);
        yield* g.gainCraft(p, 1);
      },
    },
    succubus: {
      *onDefeat(g, p, c) {
        if (yield* g.fetchSave(p, '被魅魔吸走 1 点智力', craftLoss(p) * 2)) return;
        if (p.craft > 0) yield* g.loseCraft(p, 1);
        c.n = (c.n ?? 0) + 1;
        g.log(`魅魔吸走了 ${p.name} 的智力，变得更强了`, { seat: p.seat });
      },
    },
  },

  // ---------------- 法术 ----------------
  spell: {
    // 随时对自己施放（R10）：回合开始、移动后的菜单里，以及战斗前（补满命运好重掷 / 拿钱雇雇佣兵）
    blessed: {
      when: ['start', 'afterMove'],
      usable: (g, p) => p.fate < fateValue(p),
      rate: 0.3,
      any: (g, p, a) => (a.at === 'battle' ? (p.fate === 0 ? 0.3 : -0.2) : null),
      *cast(g, p) { g.replenishFate(p); },
    },
    enrich: {
      when: ['start', 'afterMove'],
      rate: 0.4,
      any: (g, p, a) => (a.at === 'battle' ? (!a.psychic && hasFol(p, 'mercenary') && p.gold === 0 && p.mercTurn !== g.s.turn ? 0.3 : -0.3) : null),
      *cast(g, p) { const d = g.d6(); g.log(`致富：掷出 ${d}`, { kind: 'roll', dice: [d], seat: p.seat }); g.gainGold(p, d); },
    },
    enchant_blade: {
      when: ['start'],
      usable: (g, p) => p.objects.some((o) => CARD[o.id].sub === 'weapon' && !o.enchanted),
      rate: 0.3,
      *cast(g, p) {
        const ws = p.objects.filter((o) => CARD[o.id].sub === 'weapon' && !o.enchanted);
        const v = ws.length === 1 ? String(ws[0].uid) : yield* g.ask(p.seat, 'target', '附魔哪件武器？', ws.map((o) => ({ v: String(o.uid), label: cardName(o.id) })));
        const w = ws.find((o) => String(o.uid) === v)!;
        w.enchanted = true;
        g.log(`【${cardName(w.id)}】被附魔了`, { seat: p.seat });
      },
    },
    water_walking: { when: ['start'], usable: (g, p) => !!ring(p.space), rate: 0.1, *cast(g, p) { p.ferry = true; } },
    transference: {
      when: ['start'],
      usable: (g, p) => regionOf(p.space) !== 'inner' && sameRegion(g, p).some((q) => q !== p),
      rate: -0.2,
      *cast(g, p) {
        const qs = sameRegion(g, p).filter((q) => q !== p);
        const v = yield* g.ask(p.seat, 'target', '和谁交换位置？', qs.map((q) => ({ v: String(q.seat), label: `${q.name}（${spaceName(q.space)}）` })));
        const q = g.p(Number(v));
        const a = p.space;
        g.moveTo(p, q.space, '换位');
        g.moveTo(q, a, '换位');
        return 'land';
      },
    },
    barrier: {
      when: ['start', 'afterMove'],
      usable: (g, p) => !!ring(p.space),
      rate: -0.4,
      *cast(g, p, c) {
        const spaces = ring(p.space)!.filter((x) => !g.living().some((q) => q.space === x && q !== p) && x !== p.space);
        const v = yield* g.ask(p.seat, 'target', '屏障放在哪一格？（到你下回合开始前，谁都不能进入或穿过）', spaces.map((x) => ({ v: x, label: spaceName(x) })), { spaces });
        g.s.spaces[v].cards.push({ ...c, owner: p.seat });
        g.log(`${spaceName(v)}升起了屏障`, { kind: 'warn', space: v });
      },
    },
    displacement: {
      when: ['start', 'afterMove'],
      usable: (g) => onBoardAdventure(g, () => true).length > 0,
      rate: -0.3,
      *cast(g, p) {
        const list = onBoardAdventure(g, (_, sp) => !!ring(sp));
        if (!list.length) return;
        const v = yield* g.ask(p.seat, 'target', '挪移哪张牌？', list.map(({ space, c }) => ({ v: String(c.uid), label: `${spaceName(space)}的【${cardName(c.id)}】`, rate: CARD[c.id].type === 'enemy' && space === p.space ? 0.8 : 0 })));
        const hit = list.find((x) => String(x.c.uid) === v)!;
        const spaces = ring(hit.space)!.filter((x) => !g.living().some((q) => q.space === x));
        const to = yield* g.ask(p.seat, 'target', '挪到哪一格？', spaces.map((x) => ({ v: x, label: spaceName(x) })), { spaces });
        removeCard(g, hit.space, hit.c);
        g.s.spaces[to].cards.push(hit.c);
        g.log(`【${cardName(hit.c.id)}】被挪到了${spaceName(to)}`);
      },
    },
    // ---- 他人回合开始时 ----
    sleep: { when: ['other'], rate: 0.1, *castOn(g, p, t) { g.log(`${t.name} 睡着了，本回合结束`, { kind: 'warn', seat: t.seat }); return true; } },
    slow_motion: { when: ['other'], rate: -0.1, *castOn(g, p, t) { t.slow = 2; g.log(`${t.name} 接下来两回合每回合只能走 1 格`, { seat: t.seat }); } },
    misdirection: { when: ['other'], usable: (g, p, t) => !!t && 'space' in t && !!ring(t.space), rate: 0, *castOn(g, p, t) { g.s.ext.misdirect = { target: t.seat, by: p.seat }; } },
    shatter: {
      when: ['other'],
      usable: (g, p, t) => !!t && 'objects' in t && t.objects.some((o) => !protectedObj(o)),
      rate: 0,
      *castOn(g, p, t) {
        const v = yield* g.ask(p.seat, 'target', `粉碎 ${t.name} 的哪件物品？`, t.objects.filter((o) => !protectedObj(o)).map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: kindOf(o.id) === 'talisman' ? 1 : 0.3 })));
        const o = t.objects.find((x) => String(x.uid) === v)!;
        if (yield* g.fetchSave(t, `【${cardName(o.id)}】被粉碎`, cardWorth(o))) return;
        t.objects = t.objects.filter((x) => x !== o);
        g.discard(o);
        g.log(`${t.name} 的【${cardName(o.id)}】被粉碎了`, { kind: 'loss', seat: t.seat });
        yield* g.fixSpells(t);
      },
    },
    transmute: {
      when: ['other'],
      usable: (g, p, t) => !!t && 'objects' in t && t.objects.some((o) => (CARD[o.id].sub === 'weapon' || CARD[o.id].sub === 'armour') && CARD[o.id].type !== 'magic'),
      rate: 0,
      *castOn(g, p, t) {
        const hit = t.objects.filter((o) => (CARD[o.id].sub === 'weapon' || CARD[o.id].sub === 'armour') && CARD[o.id].type !== 'magic');
        if (yield* g.fetchSave(t, `${hit.length} 件武器和盔甲变成木头`, lossWorth(hit))) return;
        for (const o of [...t.objects]) if ((CARD[o.id].sub === 'weapon' || CARD[o.id].sub === 'armour') && CARD[o.id].type !== 'magic') {
          t.objects = t.objects.filter((x) => x !== o);
          g.discard(o);
          g.log(`${t.name} 的【${cardName(o.id)}】变成了木头`, { kind: 'loss', seat: t.seat });
        }
      },
    },
    gust_of_wind: {
      when: ['other'],
      usable: (g, p, t) => !!t && 'objects' in t && t.objects.length > 0 && !!ring(t.space),
      rate: -0.1,
      *castOn(g, p, t) {
        for (const o of [...t.objects]) if (g.d6() <= 2) blow(g, t, o, 6);
      },
    },
    // ---- 战斗前 ----
    bladesharp: { when: ['battle'], usable: (g, p) => p.objects.some((o) => CARD[o.id].sub === 'weapon'), rate: 0.3, *battle() { return { extra: 2 }; } },
    fireball: {
      when: ['battle'],
      target: true,
      rate: 0.4,
      *battle(g, p, c, foe) {
        const d = g.d6();
        const total = d + craft(g.s, p);
        if ('seat' in foe) {
          const st = strength(g.s, foe, { battle: true });
          g.log(`火球：${d} + ${craft(g.s, p)} = ${total}，对上 ${foe.name} 的力量 ${st}`, { kind: 'roll', dice: [d], seat: p.seat });
          if (total > st) yield* g.loseLife(foe, 1, '火球');
          return;
        }
        g.log(`火球：${d} + ${craft(g.s, p)} = ${total}，对上${foe.name}的 ${foe.value}`, { kind: 'roll', dice: [d], seat: p.seat });
        if (!foe.psychic && total > foe.value) {
          g.log(`${foe.name}被火球烧死了`, { seat: p.seat });
          return { result: 'win' };
        }
      },
    },
    dominate: {
      when: ['battle'],
      usable: (g, p, foe) => !!foe && !('seat' in foe) && foe.cards?.length === 1 && !foe.psychic,
      rate: 0.3,
      *battle(g, p, c, foe) {
        const e = (foe as { cards?: CardInst[] }).cards![0];
        removeCard(g, p.space, e);
        e.raised = true;
        p.followers.push(e);
        g.log(`【${cardName(e.id)}】被支配，成了 ${p.name} 的随从（下一场战斗时帮忙）`, { seat: p.seat });
        return { result: 'evade' };
      },
    },
    summon_bear: { when: ['battle'], proxy: true, usable: (g, p, f) => !!f && !('seat' in f && false) && !(f as { psychic?: boolean }).psychic, rate: 0.1, *battle() { return { proxy: 3 }; } },
    summon_serpent: { when: ['battle'], proxy: true, usable: (g, p, f) => !(f as { psychic?: boolean })?.psychic, rate: 0.15, *battle() { return { proxy: 4 }; } },
    summon_phoenix: { when: ['battle'], proxy: true, usable: (g, p, f) => !(f as { psychic?: boolean })?.psychic, rate: 0.25, *battle() { return { proxy: 5 }; } },
    summon_stormcrow: { when: ['battle'], proxy: true, usable: (g, p, f) => !!(f as { psychic?: boolean })?.psychic, rate: 0.15, *battle() { return { proxy: 3 }; } },
  },

  // ---------------- 角色与物品钩子 ----------------
  hooks: [
    {
      *turnStart(g, p) {
        const pr = g.s.ext.prophesy as { seat: number; left: number } | undefined;
        if (pr && timerSeat(g.s, pr.seat) === p.seat && --pr.left <= 0) {
          delete g.s.ext.prophesy;
          g.log('预言应验了，抽牌恢复正常');
        }
        if (isChar(p, 'sage') && !p.spells.length && spellLimit(g.s, p) > 0) yield* g.gainSpell(p, 1);
        // 暗影斗篷到自己下回合开始时失效
        if (g.s.ext[CLOAK + p.seat]) delete g.s.ext[CLOAK + p.seat];
      },
      // 暗影斗篷：施放后直到你的下回合开始，都可以回避任何生物或角色
      *afterCast(g, p, c) {
        if (c.id === 'cloak_of_shadows') g.s.ext[CLOAK + p.seat] = true;
      },
      evadeMenu(g, b) {
        return g.s.ext[CLOAK + b.seat] && b.space !== 'crown' ? [{ v: 'rp:cloak', label: '回避（暗影斗篷仍有效）', rate: 0.4 }] : [];
      },
      *evadeAction(g, b, a, v) {
        return v === 'rp:cloak' ? true : null;
      },
      fightMenu(g, p, psychic, vs, tags, ctx) {
        const opts: Option[] = [];
        const foe = vs && !('seat' in vs) ? (vs as Foe) : null;
        if (!foe || foe.inner || regionOf(p.space) === 'inner') return opts;
        const evadable = !ctx?.noEvade && !foe.rule?.noEvade;
        if (evadable && g.s.ext[CLOAK + p.seat]) opts.push({ v: 'rp:cloak', label: '回避（暗影斗篷仍有效）', rate: 0.3 });
        // 支配之杖：奴役一个遭遇的敌人，不与它战斗
        const e = foe.cards?.length === 1 ? foe.cards[0] : null;
        if (!psychic && e && CARD[e.id]?.type === 'enemy' && CARD[e.id].str && hasObj(p, 'staff_of_mastery') && magicUsable(g.s, ctx, p)) {
          opts.push({ v: 'rp:mastery', label: `用【支配之杖】奴役${cardName(e.id)}（之后一场战斗 +${CARD[e.id].str}）`, rate: 0.35, uses: 'object' });
        }
        return opts;
      },
      *fightAction(g, p, v, psychic, vs) {
        if (v === 'rp:cloak') return { evade: true };
        if (v !== 'rp:mastery') return null;
        const e = (vs as Foe).cards![0];
        const staff = p.objects.find((o) => o.id === 'staff_of_mastery')!;
        removeCard(g, p.space, e);
        e.raised = true;
        p.followers.push(e);
        // 支配之杖与被奴役的敌人在那一场战斗后一同化为尘土：杖在奴役时就弃掉（被奴役的敌人用后离去）
        p.objects = p.objects.filter((o) => o !== staff);
        g.discard(staff, p);
        g.log(`${p.name} 用支配之杖奴役了【${cardName(e.id)}】，支配之杖化为尘土`, { seat: p.seat });
        return { evade: true };
      },
      *turnEnd(g, p) {
        if (g.s.reaper && p.rolledOne && alive(p)) yield* moveReaper(g, p);
      },
      extraDraw(g, p) {
        return (g.s.ext.prophesy ? 1 : 0) + (hasFol(p, 'fiend_slayer') ? 1 : 0);
      },
      *spaceVisit(g, p, kind) {
        for (const f of [...p.followers]) {
          // 缠魂：拜访礼拜堂或墓地时必须弃掉；弄臣：拜访城堡或酒馆时可以弃掉
          if (f.id === 'haunt' && (kind === 'chapel' || kind === 'graveyard')) {
            g.log(`${p.name} 摆脱了【${cardName(f.id)}】`, { seat: p.seat });
            yield* g.loseFollower(p, f, `甩掉${cardName(f.id)}`);
            continue;
          }
          const drop = f.id === 'jester' && (kind === 'castle' || kind === 'tavern');
          if (drop && (yield* g.yesNo(p.seat, `要不要在这里甩掉【${cardName(f.id)}】？`, '甩掉', '留着', [1, -1], { resp: { src: f.id } }))) yield* g.loseFollower(p, f, `甩掉${cardName(f.id)}`);
        }
        const statue = p.objects.find((o) => o.id === 'golden_statue');
        if (statue && (kind === 'city' || kind === 'castle')) {
          const price = kind === 'city' ? 2 : 4;
          if (yield* g.yesNo(p.seat, `要不要卖掉【金像】，换 ${price} 金币？`, '卖掉', '留着', [kind === 'castle' ? 0.8 : 0.2, 0], { resp: { src: 'golden_statue' } })) {
            p.objects = p.objects.filter((o) => o !== statue);
            g.discard(statue);
            g.gainGold(p, price);
          }
        }
      },
      *moveRoll(g, p, steps, first) {
        if (first && isChar(p, 'sage') && (yield* g.yesNo(p.seat, `移动骰掷出 ${steps}。要不要用贤者的能力免费重掷一次？（必须接受新结果）`, '重掷', `就用 ${steps}`, [steps <= 2 ? 0.3 : -0.3, 0], { resp: { src: 'char:sage' } }))) {
          steps = g.d6();
          g.log(`${p.name} 重掷移动骰：${steps}`, { kind: 'roll', dice: [steps], seat: p.seat });
        }
        if (first && hasFol(p, 'riding_horse') && (yield* g.yesNo(p.seat, `坐骑：要不要再掷 1 颗骰，加到 ${steps} 上？`, '再掷 1 颗', '不用', [0.2, 0], { resp: { src: 'riding_horse' } }))) {
          const d = g.d6();
          steps += d;
          g.log(`坐骑：再掷出 ${d}，一共走 ${steps} 格`, { kind: 'roll', dice: [d], seat: p.seat });
        }
        const sp = g.castable(p, 'speed');
        if (first && sp && canCastNow(g, p) && (yield* g.yesNo(p.seat, `要不要施放【疾速】，再掷 1 颗骰加到 ${steps} 上？`, '施放', '不用', [-0.2, 0], { resp: { src: 'speed', stakes: 'blind' } })) && (yield* castSpell(g, p, sp))) {
          const d = g.d6();
          steps += d;
          g.log(`疾速：再掷出 ${d}，一共走 ${steps} 格`, { kind: 'roll', dice: [d], seat: p.seat });
        }
        if (steps === 6 && hasObj(p, 'flying_carpet') && ring(p.space) && (yield* g.yesNo(p.seat, '掷出 6：要不要乘飞毯传送到本区域任意一格？', '乘飞毯', '照常移动', [0.2, 0], { resp: { src: 'flying_carpet' } }))) {
          const dest = yield* pickSpace(g, p, ring(p.space)!.filter((x) => x !== p.space), '飞毯带你去哪一格？');
          g.moveTo(p, dest, '乘飞毯');
          return 'land';
        }
        return steps;
      },
      // “随时”可用的牌（R10）：三种药剂、毁灭之杖、德鲁伊法杖、圣约瑟芬
      anyTime: anyReaper,
      anyTimeAction: useReaper,
      turnMenu(g, p) {
        const opts: Option[] = [];
        for (const o of p.objects) {
          if (kindOf(o.id) === 'casket') opts.push({ v: 'use:' + o.uid, label: '打开宝匣', rate: 0.2 });
          if (o.id === 'concealed_pouch' && p.objects.some((x) => x.id !== 'concealed_pouch')) opts.push({ v: 'pouch', label: p.objects.some((x) => x.pouched) ? '更换暗袋里的物品' : '把一件物品藏进暗袋', rate: p.objects.some((x) => x.pouched) ? -1 : 0.1 });
          if (o.id === 'hearth_rune' && p.char && ring(p.space)) opts.push({ v: 'use:' + o.uid, label: '用【归乡符文】传送回起始格', rate: -0.3 });
        }
        for (const f of p.followers) {
          if (f.id === 'colossus' && g.s.spaces[p.space].cards.some((c) => CARD[c.id]?.type === 'place')) opts.push({ v: 'use:' + f.uid, label: '让【巨像】碾碎这里的地点', rate: -0.5 });
          if (f.id === 'genie' && f.held?.length) for (const id of new Set(f.held)) if (REG_START.has(id) && spellUsable(g, p, id)) opts.push({ v: `genie:${f.uid}:${id}`, label: `让灯神施放【${cardName(id)}】`, rate: 0 });
        }
        return opts;
      },
      *turnAction(g, p, v) {
        if (v.startsWith('genie:')) {
          const [, uid, id] = v.split(':');
          const f = p.followers.find((x) => String(x.uid) === uid)!;
          f.held!.splice(f.held!.indexOf(id), 1);
          if (!f.held!.length) {
            g.log('灯神完成了最后的法术，回到了灯里', { seat: p.seat });
            yield* g.loseFollower(p, f, '灯神');
          }
          const c = g.inst(id);
          p.spells.push(c);
          return (yield* castFromMenu(g, p, String(c.uid), 'start')) ?? true;
        }
        if (v === 'pouch') {
          const list = p.objects.filter((o) => o.id !== 'concealed_pouch');
          const pick = yield* g.ask(p.seat, 'choice', '藏哪件物品？（不占携带上限，也不会被抢走）', [{ v: 'none', label: '不藏', rate: 0 }, ...list.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: kindOf(o.id) === 'talisman' ? 1 : 0.3 }))]);
          for (const o of p.objects) o.pouched = String(o.uid) === pick;
          return true;
        }
        if (!v.startsWith('use:')) return false;
        const uid = v.slice(4);
        const o = [...p.objects, ...p.followers].find((x) => String(x.uid) === uid);
        if (!o) return true;
        const drop = () => {
          p.objects = p.objects.filter((x) => x !== o);
          p.followers = p.followers.filter((x) => x !== o);
          g.discard(o, p);
        };
        switch (kindOf(o.id)) {
          case 'casket': {
            drop();
            const [d] = yield* g.roll(p, 1, '宝匣', { rate: (x) => [0, -0.7, -0.7, -0.4, 0.4, 0.4, 1][x[0]] });
            if (d <= 2) yield* g.loseLife(p, 1, '毒针');
            else if (d === 3) {
              p.miss++;
              g.log(`毒气陷阱：${p.name} 失去下一回合`, { seat: p.seat });
            } else if (d === 4) g.gainGold(p, 2);
            else if (d === 5) yield* g.gainSpell(p, 1);
            else {
              const t = g.takeTalisman();
              if (t) yield* g.give(p, t);
            }
            return true;
          }
          case 'hearth_rune': {
            const home = CHAR_START(p);
            p.objects = p.objects.filter((x) => x !== o);
            g.s.spaces[p.space].cards.push(o);
            p.ditched.push(o.uid);
            g.moveTo(p, home, '用归乡符文回');
            return 'land';
          }
          case 'colossus':
            for (const c of [...g.s.spaces[p.space].cards]) if (CARD[c.id]?.type === 'place') {
              removeCard(g, p.space, c);
              g.discard(c);
              g.log(`巨像碾碎了【${cardName(c.id)}】`, { seat: p.seat });
            }
            return true;
        }
        return true;
      },
      *afterVictory(g, p, loser) {
        if (!isChar(p, 'dark_cultist')) return;
        const bonus = loser?.align === 'good' ? 1 : 0;
        const [d0] = yield* g.roll(p, 1, '黑暗之力的馈赠', { rate: (x) => (x[0] + bonus) / 6 });
        const d = Math.min(6, d0 + bonus);
        if (d === 1) g.gainFate(p, 1);
        else if (d === 2) g.gainGold(p, 1);
        else if (d === 3) g.gainLife(p, 1);
        else if (d === 4) g.gainStr(p, 1);
        else if (d === 5) yield* g.gainCraft(p, 1);
        else yield* g.gainSpell(p, 1);
      },
    },
  ],
});

/** 灯神能施放的：回合开始时机的扩展法术和基础版法术 */
const REG_START = new Set(['acquisition', 'alchemy', 'destroy_magic', 'divination', 'hex', 'mesmerism', 'temporal_warp', 'healing', 'nullify', 'random', 'blessed', 'enrich', 'enchant_blade', 'water_walking', 'barrier', 'displacement']);

const CHAR_START = (p: Player) => (p.char ? CHARACTER[p.char].start : p.space);

const ELIXIRS = ['elixir_of_destiny', 'elixir_of_might', 'elixir_of_wisdom'];
/** 毁灭之杖能选的目标：有力量 / 智力标记的其他角色（魔法护壳里的角色不受魔法物品影响） */
const rodTargets = (g: Game, p: Player) => g.others(p).filter((q) => (q.str || q.craft) && !q.shell);
/** 领先程度：在王冠上、内域里的角色最值得削弱 */
const leadOf = (q: Player) => (q.space === 'crown' ? 1 : regionOf(q.space) === 'inner' ? 0.5 : -0.4);

/**
 * “随时”可用的收割者牌在各时点的选项。回合开始照旧都能用；战斗前喝力量 / 智慧药剂、用毁灭之杖削弱对手；
 * 别人回合开始时可以用毁灭之杖削弱他；即将失去最后 1 条生命时可以请圣约瑟芬先治疗
 */
function anyReaper(g: Game, p: Player, a: AnyAt): Option[] {
  const out: Option[] = [];
  const magic = magicUsable(g.s) && !p.shell;
  for (const o of p.objects) {
    const k = kindOf(o.id);
    if (magic && ELIXIRS.includes(k)) {
      const fits = a.at === 'battle' && (k === 'elixir_of_might' ? !a.psychic : k === 'elixir_of_wisdom' && a.psychic);
      const rate = a.at === 'start' ? 0.25 : fits ? 0.35 : a.at === 'afterMove' || a.at === 'battle' ? -0.2 : null;
      if (rate !== null) out.push({ v: `any:${o.id}:drink:${o.uid}`, label: `喝下【${cardName(o.id)}】`, rate, uses: 'object' });
    }
    if (magic && o.id === 'rod_of_ruin' && rodTargets(g, p).length) {
      let rate: number | null = null;
      if (a.at === 'start') rate = 0.1;
      else if (a.at === 'battle' && a.vs && 'seat' in a.vs) rate = rodTargets(g, p).includes(a.vs) ? 0.4 : null;
      else if (a.at === 'other') rate = rodTargets(g, p).includes(a.active) ? leadOf(a.active) - 0.1 : null;
      if (rate !== null) out.push({ v: `any:rod_of_ruin:rod:${o.uid}`, label: '使用【毁灭之杖】', rate, uses: 'object' });
    }
    if (magic && o.id === 'druid_staff' && a.at === 'start' && p.alignTurn !== g.s.turn) {
      for (const al of ['good', 'neutral', 'evil'] as const) if (al !== p.align) out.push({ v: `any:druid_staff:align:${al}`, label: `用【德鲁伊法杖】改为${al === 'good' ? '善良' : al === 'evil' ? '邪恶' : '中立'}`, rate: -0.5, uses: 'object' });
    }
  }
  for (const f of p.followers) {
    if (f.id !== 'st_josephine' || p.lives >= lifeValue(p)) continue;
    const rate = a.at === 'start' ? (p.lives <= 2 ? 0.8 : -0.2) : a.at === 'lethal' ? 1 : a.at === 'afterMove' ? -0.2 : null;
    if (rate !== null) out.push({ v: `any:st_josephine:heal:${f.uid}`, label: '请【圣约瑟芬】治疗', rate, uses: 'follower' });
  }
  return out;
}

function* useReaper(g: Game, p: Player, v: string, a: AnyAt): Gen<boolean> {
  const [, src, act, x] = v.split(':');
  if (!['elixir_of_destiny', 'elixir_of_might', 'elixir_of_wisdom', 'rod_of_ruin', 'druid_staff', 'st_josephine'].some((id) => kindOf(src) === id)) return false;
  if (act === 'align') {
    g.setAlign(p, x as Player['align']);
    return true;
  }
  const o = [...p.objects, ...p.followers].find((y) => String(y.uid) === x);
  if (!o) return true;
  const drop = () => {
    p.objects = p.objects.filter((y) => y !== o);
    p.followers = p.followers.filter((y) => y !== o);
    g.discard(o, p);
  };
  if (act === 'drink') {
    drop();
    const [d] = yield* g.roll(p, 1, cardName(o.id), { rate: (z) => (z[0] === 1 ? -1 : z[0] === 6 ? 1 : 0.5) });
    if (d === 1) yield* g.loseLife(p, 1, '药剂有毒');
    else {
      const n = d === 6 ? 2 : 1;
      if (kindOf(o.id) === 'elixir_of_destiny') g.gainFate(p, n);
      else if (kindOf(o.id) === 'elixir_of_might') g.gainStr(p, n);
      else yield* g.gainCraft(p, n);
    }
    return true;
  }
  if (act === 'rod') {
    const qs = rodTargets(g, p);
    if (!qs.length) return true;
    // 战斗前优先对手，别人回合开始时优先当前角色
    const focus = a.at === 'battle' && a.vs && 'seat' in a.vs ? a.vs : a.at === 'other' ? a.active : null;
    const t = g.p(Number(yield* g.ask(p.seat, 'target', '毁灭之杖：选一个目标', qs.map((q) => ({ v: String(q.seat), label: `${q.name}（获得的力量 ${q.str}、智力 ${q.craft}）`, rate: (q.str + q.craft) / 4 + (q === focus ? 1 : 0) })))));
    const psy = a.at === 'battle' ? a.psychic : t.craft > t.str;
    const how = yield* g.ask(p.seat, 'choice', `让 ${t.name} 失去什么？`, [
      { v: 'str', label: '2 点力量', rate: Math.min(t.str, 2) / 2 + (a.at === 'battle' && !psy ? 0.5 : 0) },
      { v: 'craft', label: '2 点智力', rate: Math.min(t.craft, 2) / 2 + (a.at === 'battle' && psy ? 0.5 : 0) },
      { v: 'both', label: '力量、智力各 1 点', rate: Math.min(t.str, 1) * 0.5 + Math.min(t.craft, 1) * 0.5 },
    ]);
    drop();
    const lossW = how === 'str' ? strLoss(g, t, 2) * 2 : how === 'craft' ? craftLoss(t, 2) * 2 : (strLoss(g, t) + craftLoss(t)) * 2;
    if (yield* g.fetchSave(t, how === 'str' ? '失去 2 点力量' : how === 'craft' ? '失去 2 点智力' : '失去 1 点力量和 1 点智力', lossW)) return true;
    if (how === 'str') g.loseStr(t, 2);
    else if (how === 'craft') yield* g.loseCraft(t, 2);
    else {
      g.loseStr(t, 1);
      yield* g.loseCraft(t, 1);
    }
    return true;
  }
  if (act === 'heal') {
    drop();
    g.heal(p);
    g.log('圣约瑟芬升天而去', { seat: p.seat });
    return true;
  }
  return true;
}
