// 扩展包：地下城（The Dungeon）。地牢格子效果、黑暗领主、宝藏室出口。卡牌效果见文件后半部分。
import { CARD, DUNGEON, TREASURE_EXIT } from '../../data';
import { EndTurn, GameOver, Moved, type Game, type Gen, cardName, spaceName } from '../game';
import { alive, craft, lifeValue, strength } from '../stats';
import type { CardInst, Option, Player } from '../types';
import { register } from '../registry';
import { INNER as INNER_R, MIDDLE as MIDDLE_R, OUTER as OUTER_R, SPACE } from '../../data';
import { isChar as isChar2, kindOf as kindOf2, magicUsable, spellLimit, timerSeat } from '../stats';
import { fightCreature } from '../combat';
import { drawCards, keepTrophy, resolveCards } from '../encounter';

const inDungeon = (space: string) => space.startsWith('d');

/** 沿地牢路径移动 n 格（正数前进，负数后退；退出入口则回到废墟） */
export function dungeonStep(space: string, n: number): string {
  const i = DUNGEON.indexOf(space);
  const j = Math.min(DUNGEON.length - 1, i + n);
  return j < 0 ? 'o20' : DUNGEON[j];
}

/** 黑暗领主：力量 12、技巧 12，自选战斗或灵能战斗，不能回避、不能代打 */
function* lordOfDarkness(g: Game, p: Player): Gen {
  const st = strength(g.s, p, { battle: true });
  const cr = craft(g.s, p, { psychic: true });
  const psychic = (yield* g.ask(p.seat, 'choice', '宝藏室：与黑暗领主战斗（力量 12、技巧 12）', [
    { v: 'str', label: `战斗（你的力量 ${st}）`, rate: (st - 12) / 6 },
    { v: 'craft', label: `灵能战斗（你的技巧 ${cr}）`, rate: (cr - 12) / 6 },
  ])) === 'craft';
  const r = yield* fightCreature(g, p, { name: '黑暗领主', value: 12, psychic, inner: true }, { noEvade: true, noProxy: true });
  if (!alive(p)) return;
  const lf = g.s.ext.lastFight as { me: number; foe: number } | undefined;
  // 独行矮人：宝藏室结果 +2
  const dwarf = p.followers.some((f) => f.id === 'lone_dwarf') ? 2 : 0;
  const diff = r === 'win' && lf ? Math.max(0, lf.me - lf.foe + dwarf) : 0;
  if (r === 'win') {
    g.log('黑暗领主倒下了……但黑暗永不消亡', { kind: 'warn', seat: p.seat });
    g.s.ext.lordSlain ??= p.seat;
    if (g.s.ending === 'winner_takes_all') throw new GameOver(p.seat, '第一个击败黑暗领主');
    if (g.s.treasures.length) {
      const id = yield* g.ask(p.seat, 'take', '选择一件宝藏', g.s.treasures.map((t) => ({ v: t, label: cardName(t), hint: CARD[t].text.slice(0, 40), rate: t === 'talisman_t' ? 0.9 : 0.5 })));
      g.s.treasures = g.s.treasures.filter((t) => t !== id);
      yield* g.give(p, g.inst(id));
    } else g.log('宝藏已经被拿光了');
  }
  const to = TREASURE_EXIT[Math.min(8, diff)];
  g.log(`攻击点数差 ${diff}：${p.name} 出现在${spaceName(to)}`, { seat: p.seat });
  g.moveTo(p, to, '离开地下城，来');
  if (to === 'i0' || to === 'crown') p.inner = { done: true };
  throw new Moved(true);
}

/** 地牢里离某格最近的敌人（沿路径的距离） */
function nearestEnemies(g: Game, from: string): { space: string; c: CardInst; dist: number }[] {
  const i = DUNGEON.indexOf(from);
  const all: { space: string; c: CardInst; dist: number }[] = [];
  DUNGEON.forEach((sp, j) => {
    if (sp === from) return;
    for (const c of g.s.spaces[sp].cards) if (CARD[c.id]?.type === 'enemy') all.push({ space: sp, c, dist: Math.abs(i - j) });
  });
  const min = Math.min(...all.map((x) => x.dist));
  return all.filter((x) => x.dist === min);
}

register({
  ending: {
    winner_takes_all: {
      id: 'winner_takes_all', pack: 'dungeon', name: '赢家通吃',
      text: '第一个在宝藏室击败黑暗领主的角色立即获胜（谕令王冠照常可用）。',
    },
  },
  space: {
    *library(g, p) {
      const [d] = yield* g.roll(p, 1, '翻开古籍', { rate: (x) => [0, 0, 0, 0.8, 0.8, 0.6, 0.6][x[0]] });
      if (d <= 2) g.log('读得津津有味');
      else if (d <= 4) {
        g.log(`${p.name} 发现了密道，立即再进行一个回合`, { kind: 'warn', seat: p.seat });
        g.s.extraTurns++;
        throw new EndTurn('密道');
      } else yield* g.gainSpell(p, 1);
    },
    *guard_room(g, p) {
      if (p.gold >= 2 && (yield* g.yesNo(p.seat, '守卫室：付 2 金币贿赂守卫，否则与力量 5 的守卫战斗', '付 2 金币', '战斗', [strength(g.s, p, { battle: true }) >= 7 ? -0.2 : 0.3, 0]))) {
        g.loseGold(p, 2);
        return;
      }
      const r = yield* fightCreature(g, p, { name: '守卫', value: 5, psychic: false }, {});
      if (r === 'lose' || r === 'tie') throw new EndTurn();
    },
    *cell(g, p, kind) {
      void kind;
      const st = g.s.spaces[p.space];
      const mine = p.followers.filter((f) => f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist');
      let left: CardInst | null = null;
      if (mine.length) {
        const v = mine.length === 1 ? String(mine[0].uid) : yield* g.ask(p.seat, 'drop', '牢房：留下一名随从', mine.map((f) => ({ v: String(f.uid), label: cardName(f.id), rate: 0 })));
        left = mine.find((f) => String(f.uid) === v)!;
        p.followers = p.followers.filter((f) => f !== left);
        // 后来才成为随从的敌人（复活、魅惑、黑独角兽……）不能关进牢房，直接弃掉
        if (left.raised || left.charmed || CARD[left.id].type !== 'follower') g.discard(left);
        else {
          left.jailed = true;
          st.cards.push(left);
        }
        g.log(`${p.name} 把${cardName(left.id)}留在了牢房`, { seat: p.seat });
        yield* g.fixObjects(p);
        yield* g.fixSpells(p);
      }
      const jailed = st.cards.filter((c) => c.jailed && c !== left);
      if (jailed.length) {
        const v = yield* g.ask(p.seat, 'take', '牢房里还关着随从，可以带走一名', [
          { v: 'none', label: '不带', rate: 0 },
          ...jailed.map((c) => ({ v: String(c.uid), label: `带走${cardName(c.id)}`, rate: 0.5 })),
        ]);
        const c = jailed.find((x) => String(x.uid) === v);
        if (c) {
          st.cards = st.cards.filter((x) => x !== c);
          c.jailed = false;
          yield* g.give(p, c);
        }
      }
    },
    *kitchen(g, p) {
      if (!(yield* g.yesNo(p.seat, '厨房：要掷骰吃点东西吗？', '吃', '不吃', [p.lives < lifeValue(p) ? 0.3 : -0.2, 0]))) return;
      const [d] = yield* g.roll(p, 1, '厨房', { rate: (x) => [0, -1, 0, 0, 0.5, 0.5, 0.8][x[0]] });
      if (d === 1) yield* g.loseLife(p, 1, '中毒');
      else if (d <= 3) g.log('真香！');
      else g.heal(p, d === 6 ? 2 : 1);
    },
    *torture_chamber(g, p) {
      const opts: Option[] = [];
      if (p.gold >= 1) opts.push({ v: 'gold', label: '付 1 金币', rate: 0.2 });
      opts.push({ v: 'str', label: '失去 1 点力量', rate: p.str ? -0.4 : 0.1 });
      opts.push({ v: 'craft', label: '失去 1 点技巧', rate: p.craft ? -0.4 : 0.1 });
      const v = yield* g.ask(p.seat, 'choice', '刑讯室：付钱，或失去 1 点力量或技巧', opts);
      if (v === 'gold') g.loseGold(p, 1);
      else if (v === 'str') g.loseStr(p, 1);
      else yield* g.loseCraft(p, 1);
    },
    *hall_of_darkness(g, p) {
      p.next = 'darkness';
      g.log('黑暗吞没了你：下回合只能在黑暗中摸索前进', { seat: p.seat });
    },
    *monster_pit(g, p) {
      const [d] = yield* g.roll(p, 1, '怪物坑', { rate: (x) => (4 - x[0]) / 4 });
      let n = [0, 1, 2, 2, 3, 3, 0][d];
      if (d === 6) n = Number(yield* g.ask(p.seat, 'choice', '怪物坑：抽几张？', [1, 2, 3].map((k) => ({ v: String(k), label: `${k} 张`, rate: (2 - k) / 2 }))));
      yield* drawCards(g, p, n);
      yield* resolveCards(g, p, { blocked: false });
    },
    *summoning_circle(g, p) {
      const near = nearestEnemies(g, p.space);
      if (!near.length) {
        yield* drawCards(g, p, 1);
      } else {
        let pick = near[0];
        if (near.length > 1) {
          const v = yield* g.ask(p.seat, 'target', '召唤哪个敌人？', near.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.space)}的${cardName(x.c.id)}` })));
          pick = near.find((x) => String(x.c.uid) === v)!;
        }
        g.s.spaces[pick.space].cards = g.s.spaces[pick.space].cards.filter((x) => x !== pick.c);
        g.s.spaces[p.space].cards.push(pick.c);
        g.log(`${cardName(pick.c.id)}被召唤到了这里`, { kind: 'warn', card: pick.c.id });
      }
      yield* resolveCards(g, p, { blocked: false });
    },
    *treasure_chamber(g, p) {
      yield* lordOfDarkness(g, p);
    },
  },
  hooks: [
    {
      *moveOverride(g, p) {
        if (p.next !== 'darkness') return null;
        p.next = null;
        if (!inDungeon(p.space)) return null;
        const [d] = yield* g.roll(p, 1, '在黑暗中摸索', { rate: (x) => (x[0] - 3.5) / 3 });
        const n = [0, -3, -2, -1, 1, 2, 3][d];
        g.moveTo(p, dungeonStep(p.space, n), n > 0 ? `在黑暗中前进 ${n} 格，来` : `在黑暗中后退 ${-n} 格，来`);
        return true;
      },
      *turnStart(g, p) {
        const dd = g.s.ext.denizens as { seat: number; left: number } | undefined;
        if (dd && timerSeat(g.s, dd.seat) === p.seat && --dd.left <= 0) {
          delete g.s.ext.denizens;
          g.log('黑暗住民退回了地下');
        }
      },
    },
  ],
});



// =====================================================================
// 地下城的卡牌
// =====================================================================

const isGoblin = (id: string) => /goblin/.test(id);
const enemiesOnBoard = (g: Game, f: (id: string) => boolean) => {
  let n = 0;
  for (const st of Object.values(g.s.spaces)) for (const c of st.cards) if (CARD[c.id]?.type === 'enemy' && f(c.id)) n++;
  return n;
};
const removeAt = (g: Game, space: string, c: CardInst) => {
  g.s.spaces[space].cards = g.s.spaces[space].cards.filter((x) => x !== c);
};
/** 弃掉一名随机随从；没有则失去 1 条生命 */
function* loseRandomFollower(g: Game, p: Player, why: string): Gen {
  if (!p.followers.length) {
    yield* g.loseLife(p, 1, why);
    return;
  }
  const f = p.followers[g.rand(p.followers.length)];
  p.followers = p.followers.filter((x) => x !== f);
  g.discard(f);
  g.log(`你失去了${cardName(f.id)}（${why}）`, { kind: 'loss', seat: p.seat });
  yield* g.fixObjects(p);
  yield* g.fixSpells(p);
}
/** 掷骰后在地牢中前进 / 后退 */
function* dungeonMove(g: Game, p: Player, n: number, how: string): Gen {
  if (!inDungeon(p.space) || !n) return;
  g.moveTo(p, dungeonStep(p.space, n), how);
  throw new Moved(true);
}
/** 从购买牌堆免费拿一件指定种类的物品 */
function* freePurchase(g: Game, p: Player, ids: string[], who: string): Gen {
  const avail = ids.filter((id) => g.s.purchase[id] > 0);
  if (!avail.length) return;
  const v = yield* g.ask(p.seat, 'buy', `${who}：免费挑一件`, avail.map((id) => ({ v: id, label: cardName(id), rate: 0.5 })));
  const c = g.takePurchase(v);
  if (c) yield* g.give(p, c);
}

/** 某种格子在当前棋盘上的 id（只取第一格） */
const spaceOfKind = (g: Game, kind: string) => Object.keys(g.s.spaces).find((id) => SPACE[id]?.kind === kind);
/** 顺着箭头 / 顺时针前进 n 格（地下城沿路径，其余按所在区域一圈） */
function stepAround(space: string, n: number): string {
  if (inDungeon(space)) return dungeonStep(space, n);
  const ring = [OUTER_R, MIDDLE_R, INNER_R].find((r) => r.includes(space));
  return ring ? ring[(ring.indexOf(space) + n) % ring.length] : space;
}
/** 本场战斗用上的武器（自动挑加成最高的；战士两件；饮魂剑掷骰时总会用上） */
function usedWeapons(g: Game, p: Player): CardInst[] {
  if (isChar2(p, 'monk') || isChar2(p, 'priest')) return [];
  const ok = (o: CardInst) => CARD[o.id]?.sub === 'weapon' && (CARD[o.id].type !== 'magic' || magicUsable(g.s));
  const bonus = (o: CardInst) => (CARD[o.id].mods?.battle ?? 0) + (o.enchanted ? 1 : 0);
  const list = p.objects.filter((o) => ok(o) && bonus(o) > 0).sort((a, b) => bonus(b) - bonus(a)).slice(0, isChar2(p, 'warrior') ? 2 : 1);
  const sd = p.objects.find((o) => o.id === 'soul_drinker');
  if (sd && ok(sd) && !list.includes(sd)) list.push(sd);
  return list;
}
/** 爬行软泥：用过的武器熔化 */
function* meltWeapons(g: Game, p: Player): Gen {
  const ws = usedWeapons(g, p);
  if (!ws.length) return;
  for (const o of ws) {
    p.objects = p.objects.filter((x) => x !== o);
    g.discard(o);
    g.log(`【${cardName(o.id)}】在酸性黏液中熔化了`, { kind: 'loss', seat: p.seat });
  }
  yield* g.fixSpells(p);
}
/** 法术指环：封存的法术跟着指环走；指环里的法术没了，指环也就没了 */
function syncRings(g: Game, p: Player) {
  for (const sp of p.spells.filter((x) => x.ring !== undefined && !p.objects.some((o) => o.uid === x.ring))) {
    p.spells = p.spells.filter((x) => x !== sp);
  }
  for (const r of p.objects.filter((o) => o.id === 'spell_ring' && o.held?.length && !p.spells.some((x) => x.ring === o.uid))) {
    p.objects = p.objects.filter((o) => o !== r);
    g.discard(r);
    g.log('法术指环里的法术没有了，指环随之消失', { seat: p.seat });
  }
}
/** 下一回合可以代替移动的一次性机会（地牢之门、哥布林掘洞者）：只到下一回合为止 */
function expireNextTurn(g: Game, key: string) {
  if (g.s.ext[`${key}Turn`]) {
    delete g.s.ext[key];
    delete g.s.ext[`${key}Turn`];
  } else if (g.s.ext[key]) g.s.ext[`${key}Turn`] = true;
}

register({
  event: {
    *cave_in(g) {
      for (const q of g.living().filter((x) => inDungeon(x.space))) {
        const [d] = yield* g.roll(q, 1, '塌方', { rate: (x) => (x[0] <= 2 ? -1 : x[0] <= 4 ? -0.5 : 0.5) });
        if (d <= 2) yield* g.loseLife(q, 1, '塌方');
        else if (d <= 4) {
          if (q.seat === g.s.active) {
            q.miss++;
            throw new EndTurn('塌方');
          }
          q.miss++;
        }
      }
    },
    *fire(g, p) {
      const [d] = yield* g.roll(p, 1, '火灾', {});
      const type = d <= 2 ? 'place' : d <= 4 ? 'stranger' : 'enemy';
      const region = p.space.startsWith('d') ? 'd' : p.space[0];
      for (const [id, st] of Object.entries(g.s.spaces)) {
        if (!id.startsWith(region)) continue;
        for (const c of [...st.cards]) if (CARD[c.id]?.type === type) {
          removeAt(g, id, c);
          g.discard(c);
        }
      }
      g.log(`大火烧毁了本区域所有的${type === 'place' ? '地点' : type === 'stranger' ? '陌生人' : '敌人'}`, { kind: 'warn' });
    },
    *green_mist(g, p) {
      for (const o of [...p.objects]) if (CARD[o.id].sub === 'weapon' || CARD[o.id].sub === 'armour') {
        p.objects = p.objects.filter((x) => x !== o);
        g.discard(o);
        g.log(`【${cardName(o.id)}】被绿雾腐蚀了`, { kind: 'loss', seat: p.seat });
      }
    },
    *lone_dwarf(g, p, c) {
      const [d] = yield* g.roll(p, 1, '独行矮人', { rate: (x) => [0, -0.8, -0.3, -0.3, 0.3, 0.3, 0.8][x[0]] });
      if (d === 1) {
        const r = yield* fightCreature(g, p, { name: '独行矮人', value: 4, psychic: false }, {});
        if (r === 'lose' || r === 'tie') throw new EndTurn();
      } else if (d === 2) yield* dungeonMove(g, p, -2, '后退 2 格到');
      else if (d === 3) g.loseGold(p, 1);
      else if (d === 4) g.gainGold(p, 1);
      else if (d === 5) yield* dungeonMove(g, p, 2, '前进 2 格到');
      else {
        // 事件牌已经弃掉，从弃牌堆收回当随从
        g.s.dungeonDiscard.splice(g.s.dungeonDiscard.lastIndexOf(c.id), 1);
        p.followers.push(c);
        g.log('独行矮人加入了你（在宝藏室结果 +2）', { seat: p.seat });
      }
    },
    *magic_mirror(g, p) {
      yield* g.gainSpell(p, 1);
    },
    *sliding_walls(g, p) {
      const st = strength(g.s, p);
      const d = yield* g.roll(p, 2, '撑住移墙', { rate: (x) => (x[0] + x[1] <= st ? 1 : -1) });
      if (d[0] + d[1] > st) yield* g.loseLife(p, 1, '移墙');
    },
    *trap_door(g, p) {
      yield* trapDoor(g, p);
    },
    *trap_door_d(g, p) {
      yield* trapDoor(g, p);
    },
    *dark_denizens(g, p) {
      g.s.ext.denizens = { seat: p.seat, left: 3 };
      g.log('两轮之内，抽冒险牌都改抽地下城牌', { kind: 'warn' });
    },
  },
  stranger: {
    *armoursmith(g, p, c) {
      removeAt(g, p.space, c);
      g.discard(c);
      yield* freePurchase(g, p, ['p_helmet', 'p_shield', 'p_armour'], '甲匠');
    },
    *weaponsmith(g, p, c) {
      removeAt(g, p.space, c);
      g.discard(c);
      yield* freePurchase(g, p, ['p_sword', 'p_axe'], '武器匠');
    },
    *dungeon_keeper(g, p, c) {
      const st = g.s.spaces[p.space];
      for (const f of p.followers.filter((x) => x.id !== 'cursed_by_a_hag' && x.id !== 'poltergeist')) {
        p.followers = p.followers.filter((x) => x !== f);
        if (f.raised || f.charmed) g.discard(f);
        else {
          f.jailed = true;
          st.cards.push(f);
        }
        g.log(`地牢看守扣下了${cardName(f.id)}`, { seat: p.seat });
      }
      yield* g.fixObjects(p);
      yield* g.fixSpells(p);
      for (;;) {
        const caught = st.cards.filter((x) => x.jailed);
        if (!caught.length || p.gold < 1) break;
        const v = yield* g.ask(p.seat, 'buy', '地牢看守：每名随从 1 金币赎回', [{ v: 'done', label: '不赎了', rate: 0 }, ...caught.map((f) => ({ v: String(f.uid), label: `赎回${cardName(f.id)}`, rate: 0.4 }))]);
        if (v === 'done') break;
        const f = caught.find((x) => String(x.uid) === v)!;
        p.gold--;
        removeAt(g, p.space, f);
        f.jailed = false;
        yield* g.give(p, f);
      }
      if (!st.cards.some((x) => x.jailed)) {
        removeAt(g, p.space, c);
        g.discard(c);
      }
    },
    *oracle(g, p) {
      const top = g.s.dungeonDeck.slice(-5).reverse();
      if (!top.length) return;
      const v = yield* g.ask(p.seat, 'choice', '神谕者：选一张放到地下城牌堆顶（其余顺序不变）', top.map((id, i) => ({ v: String(i), label: cardName(id) })));
      const pick = top[Number(v)];
      const deck = g.s.dungeonDeck;
      deck.splice(deck.lastIndexOf(pick), 1);
      deck.push(pick);
      g.log(`你把【${cardName(pick)}】放在了地下城牌堆顶`, { to: p.seat });
    },
    *sister_of_fate(g, p) {
      g.replenishFate(p, 2);
    },
  },
  place: {
    *passageway(g, p) {
      if (!(yield* g.yesNo(p.seat, '通道：要穿过去吗？（掷骰决定出口）', '穿过', '不穿', [0.1, 0]))) return;
      const [d] = yield* g.roll(p, 1, '通道', {});
      let to = ['', '', 'o8', 'o22', 'o20', 'm15', 'm8'][d];
      if (d === 1) {
        const tunnels = DUNGEON.filter((x, i) => [2, 7, 11, 14, 19, 24].includes(i));
        to = yield* g.ask(p.seat, 'target', '出现在哪条隧道？', tunnels.map((x) => ({ v: x, label: `${spaceName(x)}（第 ${DUNGEON.indexOf(x) + 1} 格）` })), { spaces: tunnels });
      }
      g.moveTo(p, to, '穿过通道到');
      throw new Moved(true);
    },
    *secret_passage(g, p) {
      if (!(yield* g.yesNo(p.seat, '密道：要穿过去吗？（掷骰决定出口）', '穿过', '不穿', [0.2, 0]))) return;
      const [d] = yield* g.roll(p, 1, '密道', {});
      const to = ['', 'd1', 'd7', 'd4', 'd11', 'd17', 'd29'][d];
      g.moveTo(p, to, '穿过密道到');
      throw new Moved(true);
    },
    *rune_gate(g, p) {
      g.s.ext[`runegate${p.seat}`] = true;
      g.log('下回合可以传送到另一扇符文门或任意符文格', { seat: p.seat });
    },
    *rune_gate_d(g, p) {
      g.s.ext[`runegate${p.seat}`] = true;
      g.log('下回合可以传送到另一扇符文门或任意符文格', { seat: p.seat });
    },
    *dungeon_door(g, p) {
      g.s.ext[`door${p.seat}`] = true;
      g.log('下回合可以改为走到地牢入口', { seat: p.seat });
    },
    *snake_pit(g, p) {
      const st = strength(g.s, p);
      const [d] = yield* g.roll(p, 1, '蛇坑', { rate: (x) => (x[0] <= st ? 1 : -1) });
      if (d > st) {
        const fol = p.followers.filter((f) => f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist');
        if (fol.length && (yield* g.yesNo(p.seat, '掉进蛇坑：失去一名随从，还是 1 条生命？', '失去随从', '失去生命', [p.lives <= 2 ? 0.8 : 0, 0.1]))) {
          const v = fol.length === 1 ? String(fol[0].uid) : yield* g.ask(p.seat, 'drop', '失去哪名随从？', fol.map((f) => ({ v: String(f.uid), label: cardName(f.id) })));
          const f = fol.find((x) => String(x.uid) === v)!;
          p.followers = p.followers.filter((x) => x !== f);
          g.discard(f);
          yield* g.fixObjects(p);
        } else yield* g.loseLife(p, 1, '蛇坑');
      }
    },
    *tinker_forge(g, p) {
      g.gainGold(p, 3);
      if (craft(g.s, p) < 5) {
        g.log('技巧不足 5，要在熔炉边耽误一回合', { seat: p.seat });
        p.miss++;
      }
    },
  },
  onDraw: {
    *blight_haunt(g, p, c) {
      const d = g.d6();
      const to = [p.space, p.space, spaceOfKind(g, 'ruins'), spaceOfKind(g, 'dungeon_entrance'), spaceOfKind(g, 'cell'), spaceOfKind(g, 'monster_pit'), spaceOfKind(g, 'cursed_glade')][d] ?? p.space;
      g.log(`疫病怨灵（掷骰 ${d}）出现在${spaceName(to)}`, { kind: 'roll', dice: [d], card: c.id });
      if (to === p.space) return false;
      g.s.spaces[to].cards.push(c);
      return true;
    },
  },
  onGain: {
    *miner(g, p, c) {
      if (p.gold >= 1 && (yield* g.yesNo(p.seat, '付给矿工 1 金币，让他替你多背 4 件物品？', '付 1 金币', '不付', [0.4, 0]))) {
        p.gold--;
        return;
      }
      p.followers = p.followers.filter((x) => x !== c);
      g.discard(c);
      g.log('矿工离开了', { seat: p.seat });
    },
    *spell_ring(g, p, c) {
      // 指环里已封存法术就沿用，否则从法术牌堆抽 1 张封进去
      const sp = c.held?.length ? g.inst(c.held[0]) : g.drawSpellCard();
      if (!sp) return;
      c.held = [sp.id];
      sp.ring = c.uid;
      p.spells.push(sp);
      g.log(`法术指环里封存着一个法术`, { seat: p.seat });
      g.log(`法术指环里是【${cardName(sp.id)}】`, { to: p.seat });
    },
  },
  enemy: {
    battle_hulk: {
      *before(g, p) {
        const st = strength(g.s, p, { battle: true });
        if (yield* g.yesNo(p.seat, '战争巨像（力量 10）：要回避它吗？', '回避', '战斗', [st < 9 ? 0.8 : 0, st >= 9 ? 0.3 : 0])) {
          g.log(`${p.name} 回避了战争巨像`, { seat: p.seat });
          return 'skip';
        }
      },
    },
    bloodroot: {
      *onKill(g, p, c) {
        yield* keepTrophy(g, p, c, false);
        g.heal(p, 2);
      },
    },
    crawling_slime: {
      *afterFight(g, p) {
        yield* meltWeapons(g, p);
      },
      *onKill(g, p, c) {
        yield* meltWeapons(g, p);
        yield* keepTrophy(g, p, c, false);
      },
    },
    goblin_tunneler: {
      *onKill(g, p, c) {
        yield* keepTrophy(g, p, c, false);
        g.s.ext[`tunnel${p.seat}`] = true;
        delete g.s.ext[`tunnel${p.seat}Turn`];
        g.log('下回合可以改为移到地下城中的任意一个隧道格', { seat: p.seat });
      },
    },
    soulbinder: { noFate: true },
    vampire_bats: {
      winCheck: (g) => {
        const lf = g.s.ext.lastFight as { me: number; foe: number } | undefined;
        // 法术等直接决定的结果没有攻击点数，照常算获胜
        return !lf || (lf.me === 0 && lf.foe === 0) || lf.me - lf.foe >= 2;
      },
    },
    gate_smasher: {
      *afterFight(g, p) {
        const region = p.space[0];
        for (const [id, st] of Object.entries(g.s.spaces)) {
          if (!id.startsWith(region)) continue;
          for (const c of [...st.cards]) if ((CARD[c.id]?.deck === 'adventure' || CARD[c.id]?.deck === 'dungeon') && c.id !== 'gate_smasher' && g.d6() <= 2) {
            removeAt(g, id, c);
            g.discard(c);
            g.log(`破门者砸烂了${spaceName(id)}的【${cardName(c.id)}】`);
          }
        }
      },
    },
    living_statue: {
      winCheck: (g, p) => p.objects.some((o) => CARD[o.id].type === 'magic' && CARD[o.id].sub === 'weapon') || p.objects.some((o) => o.enchanted),
    },
    goblin_ambusher: {
      *onDefeat(g, p) {
        g.moveTo(p, 'd1', '掉进陷坑，落到');
      },
    },
    burrow_worm: {
      *onDefeat(g, p) {
        g.moveTo(p, 'd1', '掉进虫洞，落到');
      },
    },
    goblin_king: { value: (g) => 5 + enemiesOnBoard(g, (id) => isGoblin(id) && id !== 'goblin_king') },
    goblin_sniper: {
      *before(g, p) {
        const [d] = yield* g.roll(p, 1, '躲避狙击', { rate: (x) => (x[0] <= craft(g.s, p) ? 1 : -1) });
        g.s.ext.sniped = d > craft(g.s, p);
        if (g.s.ext.sniped) g.log('你被狙击手压制，不能掷攻击骰', { seat: p.seat });
      },
      noRollIf: (g) => {
        const v = !!g.s.ext.sniped;
        delete g.s.ext.sniped;
        return v;
      },
    },
    goblin_trapsmith_d: { hinder: true },
    cave_troll_d: { regen: 2 },
    miser_dragon_d: {
      *onKill(g, p, c) {
        const d = g.d6();
        g.log(`守财龙的宝藏：${d} 金币`, { kind: 'roll', dice: [d] });
        g.gainGold(p, d);
        p.trophies.push(c);
      },
    },
    crypt_keeper_d: {
      *onKill(g, p, c) {
        p.trophies.push(c);
        const cards: CardInst[] = [];
        for (let i = 0; i < 5; i++) {
          const x = g.drawAdventure('dungeon');
          if (x) {
            cards.push(x);
            g.discard(x);
          }
        }
        const objs = cards.filter((x) => CARD[x.id].type === 'object' || CARD[x.id].type === 'magic');
        g.log(`墓中翻出：${cards.map((x) => '【' + cardName(x.id) + '】').join('、')}`, { seat: p.seat });
        if (!objs.length) return;
        const v = yield* g.ask(p.seat, 'take', '守墓人的宝藏：拿一件物品', objs.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: CARD[x.id].type === 'magic' ? 0.6 : 0.3 })));
        const keep = objs.find((x) => String(x.uid) === v)!;
        g.s.dungeonDiscard.splice(g.s.dungeonDiscard.lastIndexOf(keep.id), 1);
        yield* g.give(p, keep);
      },
    },
    giant_beetle: {
      *onDefeat(g, p) {
        yield* loseRandomFollower(g, p, '巨甲虫');
      },
    },
    mimic: {
      value: (g, p) => strength(g.s, p, { battle: true }),
      *onKill(g, p, c) {
        g.discard(c);
        g.gainStr(p, 1);
      },
    },
    vassal_of_darkness: {
      value: (g, p) => (p.align === 'evil' ? 3 : p.align === 'neutral' ? 6 : 9),
      *onKill(g, p, c) {
        g.discard(c);
        yield* g.gainCraft(p, 1);
      },
    },
    spirit_of_vengeance: {
      *onDefeat(g, p, c) {
        removeAt(g, p.space, c);
        p.followers.push(c);
        g.log('复仇之魂缠上了你', { kind: 'warn', seat: p.seat });
      },
    },
    tomb_warden: {
      *onKill(g, p, c) {
        g.discard(c);
        g.gainGold(p, 3);
        const t = g.s.talismans > 0 ? g.takeTalisman() : null;
        if (t) yield* g.give(p, t);
        else g.log('护符已经发完了', { seat: p.seat });
      },
    },
    vampire_prince: {
      *onDefeat(g, p) {
        yield* loseRandomFollower(g, p, '吸血鬼亲王');
      },
    },
    rune_dancer: {
      *onKill(g, p, c) {
        yield* keepTrophy(g, p, c, true);
        const n = spellLimitOf(g, p) - p.spells.length;
        if (n > 0) yield* g.gainSpell(p, n);
      },
    },
    tinker_imp: {
      *before(g, p) {
        const mine = p.objects.filter((o) => !o.pouched);
        if (!mine.length) return;
        const o = mine[g.rand(mine.length)];
        const d = g.d6();
        const to = stepAround(p.space, d);
        p.objects = p.objects.filter((x) => x !== o);
        g.s.spaces[to].cards.push(o);
        g.log(`捣蛋小鬼把你的【${cardName(o.id)}】传送到了${spaceName(to)}（掷骰 ${d}）`, { kind: 'loss', seat: p.seat, dice: [d] });
        syncRings(g, p);
        yield* g.fixSpells(p);
      },
    },
    gate_keeper: {
      *onKill(g, p, c) {
        yield* keepTrophy(g, p, c, true);
        const kinds = ['oasis', 'temple', 'village', 'warlock', 'city', 'ruins'];
        const dests = kinds.map((k) => Object.keys(g.s.spaces).find((id) => /^[om]\d/.test(id) && SPACE[id]?.kind === k)).filter((x): x is string => !!x);
        const v = yield* g.ask(p.seat, 'target', '杀死了守门者：要立即移到哪里？', [
          { v: 'stay', label: '留在原地', rate: 0.1 },
          ...dests.map((x) => ({ v: x, label: spaceName(x), rate: SPACE[x].kind === 'temple' ? 0.2 : 0 })),
        ], { spaces: dests });
        if (v !== 'stay') {
          g.moveTo(p, v, '传送');
          throw new Moved(true);
        }
      },
    },
  },
  spell: {
    spell_craft: { when: ['start'], rate: 0.6, *cast(g, p) { yield* g.gainCraft(p, 1); } },
    spell_strength: { when: ['start'], rate: 0.6, *cast(g, p) { g.gainStr(p, 1); } },
    temporal_vortex: { when: ['start'], rate: 0.3, *cast(g, p) { g.s.extraTurns += 1; g.log(`${p.name} 将连续进行两个回合`, { kind: 'warn', seat: p.seat }); } },
    magic_shell: { when: ['start'], rate: -0.5, *cast(g, p) { p.shell = true; g.log(`${p.name} 被魔法护壳包裹`, { seat: p.seat }); } },
    magic_portal_spell: {
      when: ['start'],
      rate: 0.1,
      *cast(g, p) {
        const [d] = yield* g.roll(p, 1, '魔法传送门', {});
        const to = ['', 'o8', 'o0', 'o12', 'm15', 'm12', 'm8'][d];
        if (yield* g.yesNo(p.seat, `传送门通往${spaceName(to)}，要过去吗（代替本回合的移动）？`, '过去', '不去', [0.2, 0])) {
          g.moveTo(p, to, '穿过传送门到');
          return 'land';
        }
      },
    },
    summon_storm: {
      when: ['start', 'afterMove'],
      usable: (g, p) => Object.entries(g.s.spaces).some(([id, st]) => id[0] === p.space[0] && st.cards.some((c) => CARD[c.id]?.sub === 'animal' || CARD[c.id]?.sub === 'monster')),
      rate: 0.2,
      *cast(g, p) {
        const spaces = Object.entries(g.s.spaces).filter(([id, st]) => id[0] === p.space[0] && st.cards.some((c) => CARD[c.id]?.sub === 'animal' || CARD[c.id]?.sub === 'monster')).map(([id]) => id);
        const v = yield* g.ask(p.seat, 'target', '召唤风暴：吹散哪一格的动物和怪物？', spaces.map((x) => ({ v: x, label: spaceName(x), rate: x === p.space ? 0.8 : 0 })), { spaces });
        for (const c of [...g.s.spaces[v].cards]) if (CARD[c.id]?.sub === 'animal' || CARD[c.id]?.sub === 'monster') {
          removeAt(g, v, c);
          g.discard(c);
          g.log(`风暴卷走了${cardName(c.id)}`);
        }
      },
    },
    finger_of_death: {
      when: ['battle'],
      rate: 0.5,
      *battle(g, p, c, foe) {
        if ('seat' in foe) {
          yield* g.loseLife(foe, 2, '死亡之指');
          return { result: 'tie' };
        }
        g.log(`死亡之指杀死了${foe.name}`, { seat: p.seat });
        return { result: 'win' };
      },
    },
    weakness: { when: ['battle'], usable: (g, p, f) => !(f as { psychic?: boolean })?.psychic, rate: 0.3, *battle() { return { extra: 3 }; } },
  },
  hooks: [
    {
      *moveRoll(g, p, steps, first) {
        if (!first) return steps;
        // 灌铅骰：直接选点数
        const wd = p.objects.find((o) => o.id === 'weighted_dice');
        if (wd && (yield* g.yesNo(p.seat, `移动骰掷出 ${steps}：用灌铅骰改成想要的点数？`, '用灌铅骰', '不用', [-0.1, 0]))) {
          p.objects = p.objects.filter((o) => o !== wd);
          g.discard(wd);
          steps = Number(yield* g.ask(p.seat, 'choice', '选择移动点数', [1, 2, 3, 4, 5, 6].map((d) => ({ v: String(d), label: String(d) }))));
        }
        // 亚马逊：掷两颗选一颗；火把在地牢里同理
        if (isChar2(p, 'amazon') || (inDungeon(p.space) && p.objects.some((o) => o.id === 'torch'))) {
          const d2 = g.d6();
          g.log(`再掷一颗：${d2}`, { kind: 'roll', dice: [d2], seat: p.seat });
          if (d2 !== steps) steps = Number(yield* g.ask(p.seat, 'choice', '选一个点数移动', [{ v: String(steps), label: `${steps} 格` }, { v: String(d2), label: `${d2} 格` }]));
        }
        // 迅捷护符
        if (steps === 1 && p.objects.some((o) => o.id === 'amulet_of_speed') && (yield* g.yesNo(p.seat, '迅捷护符：掷出 1，要重掷吗？', '重掷', '不用', [0.5, 0]))) {
          steps = g.d6();
          g.log(`迅捷护符：重掷 ${steps}`, { kind: 'roll', dice: [steps], seat: p.seat });
        }
        const amu = p.objects.find((o) => o.id === 'amulet_of_speed');
        if (steps === 6 && amu && (yield* g.yesNo(p.seat, '迅捷护符：掷出 6，弃掉护符传送到本区域任意一格？', '传送', '照常移动', [0, 0.1]))) {
          p.objects = p.objects.filter((o) => o !== amu);
          g.discard(amu);
          const ring = p.space.startsWith('d') ? DUNGEON : p.space.startsWith('o') ? OUTER_R : MIDDLE_R;
          const v = yield* g.ask(p.seat, 'target', '传送到', ring.filter((x) => x !== p.space).map((x) => ({ v: x, label: spaceName(x) })), { spaces: ring });
          g.moveTo(p, v, '传送到');
          return 'land';
        }
        return steps;
      },
      turnMenu(g, p) {
        const opts: Option[] = [];
        if (g.s.ext[`door${p.seat}`]) opts.push({ v: 'dg:door', label: '穿过地牢之门，走到地牢入口', rate: 0.1 });
        if (g.s.ext[`runegate${p.seat}`]) opts.push({ v: 'dg:rune', label: '穿过符文门传送', hint: '到另一扇符文门或任意符文格', rate: 0.1 });
        if (g.s.ext[`tunnel${p.seat}`]) opts.push({ v: 'dg:tunnel', label: '走哥布林的地道，移到任意一个隧道格', rate: 0 });
        const magic = magicUsable(g.s);
        for (const o of p.objects) {
          if (o.id === 'chest') opts.push({ v: 'dg:use:' + o.uid, label: '打开箱子', hint: `掷骰不高于技巧 ${craft(g.s, p)} 得 3 金币，否则失去 1 条生命`, rate: (Math.min(6, craft(g.s, p)) - 3.5) / 3 });
          if (o.id === 'blood_stone' && magic && p.lives >= 2 && g.s.ext[`bstone${p.seat}`] !== g.s.turn) opts.push({ v: 'dg:use:' + o.uid, label: '血石：失去 1 条生命，掷骰看看会发生什么', rate: -0.3 });
          if (kindOf2(o.id) === 'elixir_of_rage' || kindOf2(o.id) === 'elixir_of_wrath') opts.push({ v: 'dg:use:' + o.uid, label: `喝下【${cardName(o.id)}】`, rate: -0.3 });
          if (o.id === 'cloak_of_feathers') opts.push({ v: 'dg:use:' + o.uid, label: '弃掉羽衣传送到本区域任意一格', rate: -0.3 });
          if (o.id === 'book_of_diablerie' && magic && p.followers.length && p.spells.length < spellLimitOf(g, p) && g.s.ext[`diab${p.seat}`] !== g.s.turn) opts.push({ v: 'dg:use:' + o.uid, label: '魔道之书：弃 1 名随从换 1 个法术', rate: -0.2 });
          if (o.id === 'totem_staff' && p.trophies.length && p.lives < lifeValue(p) && g.s.ext[`totem${p.seat}`] !== g.s.turn) opts.push({ v: 'dg:use:' + o.uid, label: '图腾杖：弃 1 张战利品治疗 2 条生命', rate: 0.3 });
          if (o.id === 'gold_seeker' && p.space === 'o20') opts.push({ v: 'dg:use:' + o.uid, label: '在废墟弃掉寻金器换 3 金币', rate: 0.2 });
        }
        return opts;
      },
      *turnAction(g, p, v) {
        if (!v.startsWith('dg:')) return false;
        if (v === 'dg:door') {
          delete g.s.ext[`door${p.seat}`];
          g.moveTo(p, 'd1', '穿过地牢之门到');
          return 'land';
        }
        if (v === 'dg:tunnel') {
          delete g.s.ext[`tunnel${p.seat}`];
          const tunnels = Object.keys(g.s.spaces).filter((id) => SPACE_KIND(id) === 'tunnel' && id !== p.space);
          if (!tunnels.length) return true;
          const to = yield* g.ask(p.seat, 'target', '移到哪个隧道格？', tunnels.map((x) => ({ v: x, label: spaceName(x) })), { spaces: tunnels });
          g.moveTo(p, to, '钻进地道，来到');
          return 'land';
        }
        if (v === 'dg:rune') {
          delete g.s.ext[`runegate${p.seat}`];
          const targets = Object.entries(g.s.spaces).filter(([id, st]) => id !== p.space && (st.cards.some((c) => kindOf2(c.id) === 'rune_gate') || SPACE_KIND(id) === 'runes')).map(([id]) => id);
          if (!targets.length) return true;
          const to = yield* g.ask(p.seat, 'target', '传送到', targets.map((x) => ({ v: x, label: spaceName(x) })), { spaces: targets });
          g.moveTo(p, to, '穿过符文门到');
          return 'land';
        }
        const uid = v.slice(7);
        const o = p.objects.find((x) => String(x.uid) === uid);
        if (!o) return true;
        const drop = () => {
          p.objects = p.objects.filter((x) => x !== o);
          g.discard(o);
        };
        if (o.id === 'chest') {
          drop();
          const cr = craft(g.s, p);
          const [d] = yield* g.roll(p, 1, '打开箱子', { rate: (x) => (x[0] <= cr ? 1 : -1) });
          if (d <= cr) g.gainGold(p, 3);
          else yield* g.loseLife(p, 1, '箱子里的毒针');
        } else if (o.id === 'blood_stone') {
          g.s.ext[`bstone${p.seat}`] = g.s.turn;
          p.lives--;
          g.log(`${p.name} 用血石献出 1 条生命`, { kind: 'loss', seat: p.seat });
          const [d] = yield* g.roll(p, 1, '血石', { rate: (x) => [0, -1, -1, 0.3, 0.5, 0.6, 0.6][x[0]] });
          if (d === 1) {
            drop();
            g.log('血石碎了', { seat: p.seat });
          } else if (d === 2) yield* g.loseLife(p, 1, '血石');
          else if (d === 3) g.heal(p, 1);
          else if (d === 4) g.gainFate(p, 1);
          else yield* g.gainSpell(p, 1);
        } else if (kindOf2(o.id) === 'elixir_of_rage' || kindOf2(o.id) === 'elixir_of_wrath') {
          drop();
          const [d] = yield* g.roll(p, 1, cardName(o.id), { rate: (x) => (x[0] <= 2 ? -1 : 1) });
          if (d <= 2) yield* g.loseLife(p, 1, '药剂有毒');
          else if (kindOf2(o.id) === 'elixir_of_rage') {
            p.potion += 3;
            g.log('本回合力量 +3', { seat: p.seat });
          } else {
            p.boostCraft = (p.boostCraft ?? 0) + 3;
            g.log('本回合技巧 +3', { seat: p.seat });
          }
        } else if (o.id === 'cloak_of_feathers') {
          const ring = p.space.startsWith('d') ? DUNGEON : p.space.startsWith('o') ? OUTER_R : p.space.startsWith('m') ? MIDDLE_R : [];
          if (!ring.length) return true;
          drop();
          const to = yield* g.ask(p.seat, 'target', '传送到', ring.filter((x) => x !== p.space).map((x) => ({ v: x, label: spaceName(x) })), { spaces: ring });
          g.moveTo(p, to, '乘羽衣飞到');
          return 'land';
        } else if (o.id === 'book_of_diablerie') {
          g.s.ext[`diab${p.seat}`] = g.s.turn;
          const fol = p.followers;
          const pickF = yield* g.ask(p.seat, 'drop', '弃掉哪名随从？', fol.map((x) => ({ v: String(x.uid), label: cardName(x.id) })));
          const f = fol.find((x) => String(x.uid) === pickF)!;
          p.followers = p.followers.filter((x) => x !== f);
          g.discard(f);
          yield* g.fixObjects(p);
          yield* g.gainSpell(p, 1);
        } else if (o.id === 'totem_staff') {
          g.s.ext[`totem${p.seat}`] = g.s.turn;
          const t = p.trophies[0];
          p.trophies = p.trophies.slice(1);
          g.discard(t);
          g.heal(p, 2);
        } else if (o.id === 'gold_seeker') {
          drop();
          g.gainGold(p, 3);
        }
        return true;
      },
      *turnStart(g, p) {
        // 学识之书：回合开始可以补 1 个法术
        if (p.objects.some((o) => o.id === 'book_of_lore') && p.spells.length < spellLimitOf(g, p)) yield* g.gainSpell(p, 1);
        // 地牢之门、哥布林掘洞者的机会只到下一回合
        expireNextTurn(g, `door${p.seat}`);
        expireNextTurn(g, `tunnel${p.seat}`);
        syncRings(g, p);
      },
      *onDeath(g, p) {
        // 指环里的法术留在指环上，不随角色的法术一起弃掉
        void g;
        p.spells = p.spells.filter((x) => x.ring === undefined);
      },
      *spaceVisit(g, p, kind) {
        // 驼背人：离开地牢时离开你
        if (!inDungeon(p.space)) for (const f of p.followers.filter((x) => x.id === 'hunchback')) {
          p.followers = p.followers.filter((x) => x !== f);
          g.discard(f);
          g.log('驼背人留在了地牢里', { seat: p.seat });
        }
        // 剑客：在田野可以多抽一张
        void kind;
      },
      extraDraw(g, p) {
        return isChar2(p, 'swashbuckler') && SPACE_KIND(p.space) === 'fields' ? 1 : 0;
      },
    },
  ],
});

function* trapDoor(g: Game, p: Player): Gen {
  const doors = Object.entries(g.s.spaces).filter(([, st]) => st.cards.some((c) => c.id === 'dungeon_door')).map(([id]) => id);
  const opts = ['d1', ...doors.filter((x) => x !== p.space)];
  const to = opts.length === 1 ? 'd1' : yield* g.ask(p.seat, 'target', '活板门：落到哪里？', opts.map((x) => ({ v: x, label: spaceName(x) })), { spaces: opts });
  g.moveTo(p, to, '掉进活板门，落到');
  throw new Moved(true);
}

const SPACE_KIND = (id: string) => SPACE[id]?.kind;
const spellLimitOf = (g: Game, p: Player) => spellLimit(g.s, p);
