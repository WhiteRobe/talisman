// 扩展包：地下城（The Dungeon）。地牢格子效果、黑暗领主、宝藏室出口。卡牌效果见文件后半部分。
import { CARD, CHARACTER, DUNGEON, TREASURE_EXIT } from '../../data';
import { EndTurn, GameOver, Moved, type Game, type Gen, canCastNow, castSpell, cardName, cardWorth, lossWorth, pickWorth, spaceName } from '../game';
import { alive, craft, fateValue, lifeValue, regionOf, strength } from '../stats';
import type { CardInst, Option, Player } from '../types';
import { register } from '../registry';
import { INNER as INNER_R, MIDDLE as MIDDLE_R, OUTER as OUTER_R, SPACE } from '../../data';
import { isChar as isChar2, kindOf as kindOf2, magicUsable, spellLimit, timerSeat } from '../stats';
import { type Foe, fightCreature } from '../combat';
import { drawCards, keepTrophy, resolveCards } from '../encounter';
import { arrangeTop, cardAppeal } from '../effects';

const inDungeon = (space: string) => space.startsWith('d');

/** 沿地牢路径移动 n 格（正数前进，负数后退；退出入口则回到废墟） */
export function dungeonStep(space: string, n: number): string {
  const i = DUNGEON.indexOf(space);
  const j = Math.min(DUNGEON.length - 1, i + n);
  return j < 0 ? 'o20' : DUNGEON[j];
}

/** 黑暗领主：力量 12、智力 12，自选战斗或灵能战斗，不能回避、不能代打 */
function* lordOfDarkness(g: Game, p: Player): Gen {
  const st = strength(g.s, p, { battle: true });
  const cr = craft(g.s, p, { psychic: true });
  const psychic = (yield* g.ask(p.seat, 'choice', '宝藏室：和黑暗领主战斗（力量 12、智力 12）', [
    { v: 'str', label: `战斗（你的力量 ${st}）`, rate: (st - 12) / 6 },
    { v: 'craft', label: `灵能战斗（你的智力 ${cr}）`, rate: (cr - 12) / 6 },
  ])) === 'craft';
  // 上一场战斗的点数不能带进来（不经攻击就分出结果时按 0 查表）
  delete g.s.ext.lastFight;
  const r = yield* fightCreature(g, p, { name: '黑暗领主', value: 12, psychic, inner: true, art: 'lord_of_darkness' }, { noEvade: true, noProxy: true });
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
      const id = yield* g.ask(p.seat, 'take', '挑 1 件宝藏', g.s.treasures.map((t) => ({ v: t, label: cardName(t), hint: CARD[t].text.slice(0, 40), rate: t === 'talisman_t' ? 0.9 : 0.5 })));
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

/** 怪物坑：掷骰决定补足到几张 */
function* monsterPitDraw(g: Game, p: Player): Gen {
  const [d] = yield* g.roll(p, 1, '怪物坑', { rate: (x) => (4 - x[0]) / 4 });
  let n = [0, 1, 2, 2, 3, 3, 0][d];
  if (d === 6) n = Number(yield* g.ask(p.seat, 'choice', '怪物坑：抽几张？', [1, 2, 3].map((k) => ({ v: String(k), label: `${k} 张`, rate: (2 - k) / 2 }))));
  yield* drawCards(g, p, n);
}

/** 召唤法阵：把地牢里最近的敌人挪到这一格；没有敌人就抽 1 张 */
function* summonEnemy(g: Game, p: Player): Gen {
  const near = nearestEnemies(g, p.space);
  if (!near.length) {
    yield* drawCards(g, p, 1);
    return;
  }
  let pick = near[0];
  if (near.length > 1) {
    const v = yield* g.ask(p.seat, 'target', '召唤哪个敌人？', near.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.space)}的【${cardName(x.c.id)}】`, rate: -enemyValueOf(x.c) / 10 || 0 })));
    pick = near.find((x) => String(x.c.uid) === v)!;
  }
  g.s.spaces[pick.space].cards = g.s.spaces[pick.space].cards.filter((x) => x !== pick.c);
  g.s.spaces[p.space].cards.push(pick.c);
  g.log(`【${cardName(pick.c.id)}】被召唤到了这里`, { kind: 'warn', card: pick.c.id });
}
const enemyValueOf = (c: CardInst) => CARD[c.id]?.str ?? CARD[c.id]?.craft ?? 0;

/** 格子文字已在 spaceVisit 里先结算过（怪物坑、召唤法阵）：消耗标记 */
function preSpace(g: Game, p: Player): boolean {
  const k = `dgPre${p.seat}`;
  if (g.s.ext[k] !== p.space) return false;
  delete g.s.ext[k];
  return true;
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
      if (d <= 2) g.log(`${p.name} 读得津津有味，没有别的收获`);
      else if (d <= 4) {
        g.log(`${p.name} 发现了密道，马上再来一个回合`, { kind: 'warn', seat: p.seat });
        g.s.extraTurns++;
        throw new EndTurn('密道');
      } else yield* g.gainSpell(p, 1);
    },
    *guard_room(g, p) {
      if (p.gold >= 2 && (yield* g.yesNo(p.seat, '守卫室：要不要付 2 金币贿赂守卫？不付就要和守卫（力量 5）战斗', '付 2 金币', '开打', [strength(g.s, p, { battle: true }) >= 7 ? -0.2 : 0.3, 0]))) {
        g.loseGold(p, 2);
        return;
      }
      const r = yield* fightCreature(g, p, { name: '守卫', value: 5, psychic: false, art: 'dungeon_guard|night_guard' }, {});
      if (r === 'lose' || r === 'tie') throw new EndTurn();
    },
    *cell(g, p, kind) {
      void kind;
      const st = g.s.spaces[p.space];
      const mine = p.followers.filter((f) => f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist');
      let left: CardInst | null = null;
      if (mine.length) {
        const v = mine.length === 1 ? String(mine[0].uid) : yield* g.ask(p.seat, 'drop', '牢房：留下哪名随从？', mine.map((f) => ({ v: String(f.uid), label: cardName(f.id), rate: 0 })));
        left = mine.find((f) => String(f.uid) === v)!;
        p.followers = p.followers.filter((f) => f !== left);
        // 后来才成为随从的敌人（复活、魅惑、黑独角兽……）不能关进牢房，直接弃掉
        if (left.raised || left.charmed || CARD[left.id].type !== 'follower') g.discard(left);
        else {
          left.jailed = true;
          st.cards.push(left);
        }
        g.log(`${p.name} 把【${cardName(left.id)}】留在了牢房`, { seat: p.seat });
        yield* g.fixObjects(p);
        yield* g.fixSpells(p);
      }
      const jailed = st.cards.filter((c) => c.jailed && c !== left);
      if (jailed.length) {
        const v = yield* g.ask(p.seat, 'take', '牢房里还关着随从，要不要带走 1 名？', [
          { v: 'none', label: '不带', rate: 0 },
          ...jailed.map((c) => ({ v: String(c.uid), label: `带走【${cardName(c.id)}】`, rate: 0.5 })),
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
      if (!(yield* g.yesNo(p.seat, '厨房：要不要掷骰吃点东西？', '吃', '不吃', [p.lives < lifeValue(p) ? 0.3 : -0.2, 0]))) return;
      const [d] = yield* g.roll(p, 1, '厨房', { rate: (x) => [0, -1, 0, 0, 0.5, 0.5, 0.8][x[0]] });
      if (d === 1) yield* g.loseLife(p, 1, '中毒');
      else if (d <= 3) g.log(`${p.name} 吃了一顿，没什么效果`);
      else g.heal(p, d === 6 ? 2 : 1);
    },
    *torture_chamber(g, p) {
      const opts: Option[] = [];
      if (p.gold >= 1) opts.push({ v: 'gold', label: '付 1 金币', rate: 0.2 });
      opts.push({ v: 'str', label: '失去 1 点力量', rate: p.str ? -0.4 : 0.1 });
      opts.push({ v: 'craft', label: '失去 1 点智力', rate: p.craft ? -0.4 : 0.1 });
      const v = yield* g.ask(p.seat, 'choice', '刑讯室：付 1 金币，或失去 1 点力量或智力', opts);
      if (v === 'gold') g.loseGold(p, 1);
      else if (v === 'str') yield* g.forceStr(p, 1);
      else yield* g.forceCraft(p, 1);
    },
    *hall_of_darkness(g, p) {
      p.next = 'darkness';
      g.log(`黑暗吞没了 ${p.name}：下回合只能在黑暗中摸索前进`, { seat: p.seat });
    },
    // 怪物坑、召唤法阵：先按格子文字抽牌 / 召唤（在 spaceVisit 里、遭遇格上的牌之前做完），再一起遭遇
    *monster_pit(g, p) {
      if (preSpace(g, p)) return;
      yield* monsterPitDraw(g, p);
      yield* resolveCards(g, p, { blocked: false });
    },
    *summoning_circle(g, p) {
      if (preSpace(g, p)) return;
      yield* summonEnemy(g, p);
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

/** 标题含“哥布林”或“大地精”（Goblin / Hobgoblin）的牌 */
const isGoblin = (id: string) => /goblin/i.test(CARD[id]?.en ?? id);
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
  if (yield* g.fetchSave(p, `失去【${cardName(f.id)}】（${why}）`, cardWorth(f))) return;
  g.log(`${p.name} 失去了【${cardName(f.id)}】（${why}）`, { kind: 'loss', seat: p.seat });
  yield* g.loseFollower(p, f, why);
  yield* g.fixObjects(p);
  yield* g.fixSpells(p);
}
/** 掷骰后在地牢中前进 / 后退 */
function* dungeonMove(g: Game, p: Player, n: number, how: string): Gen {
  if (!n) return;
  // 地牢外（黑暗住民期间抽到）：前进 = 顺时针、后退 = 逆时针
  const to = stepAround(p.space, n);
  if (to === p.space) return;
  g.moveTo(p, to, how);
  throw new Moved(true);
}
/** 从购买牌堆免费拿一件指定种类的物品 */
function* freePurchase(g: Game, p: Player, ids: string[], who: string): Gen {
  const avail = ids.filter((id) => g.s.purchase[id] > 0);
  if (!avail.length) return;
  const v = yield* g.ask(p.seat, 'buy', `${who}：免费挑 1 件`, avail.map((id) => ({ v: id, label: cardName(id), rate: 0.5 })));
  const c = g.takePurchase(v);
  if (c) yield* g.give(p, c);
}

/** 某种格子在当前棋盘上的 id（只取第一格） */
const spaceOfKind = (g: Game, kind: string) => Object.keys(g.s.spaces).find((id) => SPACE[id]?.kind === kind);
/** 顺着箭头 / 顺时针前进 n 格（地下城沿路径，其余按所在区域一圈） */
function stepAround(space: string, n: number): string {
  if (inDungeon(space)) return dungeonStep(space, n);
  const ring = [OUTER_R, MIDDLE_R, INNER_R].find((r) => r.includes(space));
  return ring ? ring[(((ring.indexOf(space) + n) % ring.length) + ring.length) % ring.length] : space;
}

/** 屠哥布林者：对哥布林 / 大地精时武器加成改为 +3（与其他武器一起按最优挑选） */
function goblinSlayerBonus(g: Game, p: Player, psychic: boolean, vs: Foe | Player | undefined): number {
  if (psychic || !vs || 'seat' in vs || !vs.cards?.some((c) => isGoblin(c.id))) return 0;
  if (vs.rule?.noObjects || vs.rule?.noWeapons || !magicUsable(g.s, {}, p)) return 0;
  if (isChar2(p, 'monk') || isChar2(p, 'priest') || isChar2(p, 'ancient_oak')) return 0;
  const gs = p.objects.find((o) => o.id === 'goblin_slayer');
  if (!gs) return 0;
  const val = (o: CardInst) => (CARD[o.id].mods?.battle ?? 0) + (o.enchanted ? 1 : 0);
  const others = p.objects.filter((o) => o !== gs && CARD[o.id]?.sub === 'weapon' && (CARD[o.id].type !== 'magic' || magicUsable(g.s, {}, p))).map(val).filter((n) => n > 0);
  const k = isChar2(p, 'warrior') || isChar2(p, 'dervish') ? 2 : 1;
  const top = (list: number[]) => [...list].sort((a, b) => b - a).slice(0, k).reduce((a, b) => a + b, 0);
  return top([val(gs) + 2, ...others]) - top([val(gs), ...others]);
}
/** 本场战斗用上的武器（自动挑加成最高的；战士两件；饮魂剑掷骰时总会用上） */
function usedWeapons(g: Game, p: Player): CardInst[] {
  if (isChar2(p, 'monk') || isChar2(p, 'priest')) return [];
  const ok = (o: CardInst) => CARD[o.id]?.sub === 'weapon' && (CARD[o.id].type !== 'magic' || magicUsable(g.s, {}, p));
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
  if (yield* g.fetchSave(p, `${ws.length} 件武器被酸液熔化`, lossWorth(ws))) return;
  for (const o of ws) {
    p.objects = p.objects.filter((x) => x !== o);
    g.discard(o);
    g.log(`【${cardName(o.id)}】在酸性黏液中熔化了`, { kind: 'loss', seat: p.seat });
  }
  yield* g.fixSpells(p);
}
/** 喝下狂怒 / 盛怒药剂（瓶子已经弃掉）：1–2 有毒失去 1 条生命，3–6 本回合力量 / 智力 +3 */
function* drinkRage(g: Game, p: Player, o: CardInst): Gen {
  const [d] = yield* g.roll(p, 1, cardName(o.id), { rate: (x) => (x[0] <= 2 ? -1 : 1) });
  if (d <= 2) yield* g.loseLife(p, 1, '药剂有毒');
  else if (kindOf2(o.id) === 'elixir_of_rage') {
    p.potion += 3;
    g.log(`${p.name} 本回合力量 +3`, { seat: p.seat });
  } else {
    p.boostCraft = (p.boostCraft ?? 0) + 3;
    g.log(`${p.name} 本回合智力 +3`, { seat: p.seat });
  }
}
/** 法术指环：封存的法术跟着指环走；指环里的法术没了，指环也就没了 */
function syncRings(g: Game, p: Player) {
  for (const sp of p.spells.filter((x) => x.ring !== undefined && !p.objects.some((o) => o.uid === x.ring))) {
    p.spells = p.spells.filter((x) => x !== sp);
  }
  for (const r of p.objects.filter((o) => o.id === 'spell_ring' && o.held?.length && !p.spells.some((x) => x.ring === o.uid))) {
    p.objects = p.objects.filter((o) => o !== r);
    g.discard(r);
    g.log('法术指环里的法术用完了，指环也消失了', { seat: p.seat });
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
      // 地牢里的每个角色都要掷骰；当前角色掷出 3–4 时等所有人掷完再结束回合
      let end = false;
      for (const q of g.living().filter((x) => inDungeon(x.space))) {
        const [d] = yield* g.roll(q, 1, '塌方', { rate: (x) => (x[0] <= 2 ? -1 : x[0] <= 4 ? -0.5 : 0.5) });
        if (d <= 2) yield* g.loseLife(q, 1, '塌方');
        else if (d <= 4) {
          q.miss++;
          g.log(`${q.name} 被困在碎石里，会失去下一回合`, { seat: q.seat });
          if (q.seat === g.s.active) end = true;
        }
      }
      if (end) throw new EndTurn('塌方');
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
      g.log(`大火烧毁了本区域所有的${type === 'place' ? '地点' : type === 'stranger' ? '怪客' : '敌人'}`, { kind: 'warn' });
    },
    *green_mist(g, p) {
      const hit = p.objects.filter((o) => CARD[o.id].sub === 'weapon' || CARD[o.id].sub === 'armour');
      if (yield* g.fetchSave(p, `${hit.length} 件武器和盔甲被绿雾腐蚀`, lossWorth(hit))) return;
      for (const o of [...p.objects]) if (CARD[o.id].sub === 'weapon' || CARD[o.id].sub === 'armour') {
        p.objects = p.objects.filter((x) => x !== o);
        g.discard(o);
        g.log(`【${cardName(o.id)}】被绿雾腐蚀了`, { kind: 'loss', seat: p.seat });
      }
    },
    *lone_dwarf(g, p, c) {
      const [d] = yield* g.roll(p, 1, '独行矮人', { rate: (x) => [0, -0.8, -0.3, -0.3, 0.3, 0.3, 0.8][x[0]] });
      if (d === 1) {
        const r = yield* fightCreature(g, p, { name: '独行矮人', value: 4, psychic: false, art: 'lone_dwarf' }, {});
        if (r === 'lose' || r === 'tie') throw new EndTurn();
      } else if (d === 2) yield* dungeonMove(g, p, -2, '后退 2 格，来');
      else if (d === 3) g.loseGold(p, 1);
      else if (d === 4) g.gainGold(p, 1);
      else if (d === 5) yield* dungeonMove(g, p, 2, '前进 2 格，来');
      else {
        // 事件牌已经弃掉，从弃牌堆收回当随从
        g.s.dungeonDiscard.splice(g.s.dungeonDiscard.lastIndexOf(c.id), 1);
        p.followers.push(c);
        g.log(`独行矮人成了 ${p.name} 的随从（在宝藏室掷骰 +2）`, { seat: p.seat });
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
      g.log('接下来两轮，抽冒险牌都改抽地下城牌', { kind: 'warn' });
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
        g.log(`地牢看守扣下了 ${p.name} 的【${cardName(f.id)}】`, { seat: p.seat });
      }
      yield* g.fixObjects(p);
      yield* g.fixSpells(p);
      for (;;) {
        const caught = st.cards.filter((x) => x.jailed);
        if (!caught.length || p.gold < 1) break;
        const v = yield* g.ask(p.seat, 'buy', '地牢看守：每名随从花 1 金币赎回，赎哪个？', [{ v: 'done', label: '不赎了', rate: 0 }, ...caught.map((f) => ({ v: String(f.uid), label: `赎回【${cardName(f.id)}】`, rate: 0.4 }))]);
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
      // 按原文：抽地下城牌堆顶 5 张，按任意顺序放回牌堆顶（逐张从上往下决定）
      yield* arrangeTop(g, p, g.s.dungeonDeck, 5, '神谕者（地下城牌堆）', cardAppeal);
    },
    *sister_of_fate(g, p) {
      g.replenishFate(p, 2);
    },
  },
  place: {
    *passageway(g, p) {
      if (!(yield* g.yesNo(p.seat, '通道：要不要穿过去？（掷骰决定出口）', '穿过', '不穿', [0.1, 0]))) return;
      const [d] = yield* g.roll(p, 1, '通道', {});
      let to = ['', '', 'o8', 'o22', 'o20', 'm15', 'm8'][d];
      if (d === 1) {
        const tunnels = DUNGEON.filter((x, i) => [2, 7, 11, 14, 19, 24].includes(i));
        to = yield* g.ask(p.seat, 'target', '出现在哪条隧道？', tunnels.map((x) => ({ v: x, label: `${spaceName(x)}（第 ${DUNGEON.indexOf(x) + 1} 格）` })), { spaces: tunnels });
      }
      g.moveTo(p, to, '穿过通道，来');
      throw new Moved(true);
    },
    *secret_passage(g, p) {
      if (!(yield* g.yesNo(p.seat, '密道：要不要穿过去？（掷骰决定出口）', '穿过', '不穿', [0.2, 0]))) return;
      const [d] = yield* g.roll(p, 1, '密道', {});
      const to = ['', 'd1', 'd7', 'd4', 'd11', 'd17', 'd29'][d];
      g.moveTo(p, to, '穿过密道，来');
      throw new Moved(true);
    },
    *rune_gate(g, p) {
      g.s.ext[`runegate${p.seat}`] = true;
      g.log(`${p.name} 下回合可以传送到另一扇符文门或任意符文格`, { seat: p.seat });
    },
    *rune_gate_d(g, p) {
      g.s.ext[`runegate${p.seat}`] = true;
      g.log(`${p.name} 下回合可以传送到另一扇符文门或任意符文格`, { seat: p.seat });
    },
    *dungeon_door(g, p) {
      g.s.ext[`door${p.seat}`] = true;
      g.log(`${p.name} 下回合可以改为走到地牢入口`, { seat: p.seat });
    },
    *snake_pit(g, p) {
      const st = strength(g.s, p);
      const [d] = yield* g.roll(p, 1, '蛇坑', { rate: (x) => (x[0] <= st ? 1 : -1) });
      if (d > st) {
        const fol = p.followers.filter((f) => f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist');
        if (fol.length && (yield* g.yesNo(p.seat, '掉进蛇坑：失去 1 名随从，还是 1 条生命？', '失去随从', '失去生命', [p.lives <= 2 ? 0.8 : 0, 0.1]))) {
          if (yield* g.fetchSave(p, '失去 1 名随从', pickWorth(fol))) return;
          const v = fol.length === 1 ? String(fol[0].uid) : yield* g.ask(p.seat, 'drop', '失去哪名随从？', fol.map((f) => ({ v: String(f.uid), label: cardName(f.id) })));
          yield* g.loseFollower(p, fol.find((x) => String(x.uid) === v)!, '蛇坑');
          yield* g.fixObjects(p);
        } else yield* g.loseLife(p, 1, '蛇坑');
      }
    },
    *tinker_forge(g, p) {
      g.gainGold(p, 3);
      if (craft(g.s, p) < 5) {
        g.log(`${p.name} 智力不到 5，要在熔炉边耽误一回合`, { seat: p.seat });
        p.miss++;
      }
    },
  },
  onDraw: {
    *blight_haunt(g, p, c) {
      const d = g.d6();
      const to = [p.space, p.space, spaceOfKind(g, 'ruins'), spaceOfKind(g, 'dungeon_entrance'), spaceOfKind(g, 'cell'), spaceOfKind(g, 'monster_pit'), spaceOfKind(g, 'cursed_glade')][d] ?? p.space;
      g.log(`疫病怨灵（掷出 ${d}）出现在${spaceName(to)}`, { kind: 'roll', dice: [d], card: c.id });
      if (to === p.space) return false;
      g.s.spaces[to].cards.push(c);
      return true;
    },
  },
  onGain: {
    *miner(g, p, c) {
      if (p.gold >= 1 && (yield* g.yesNo(p.seat, '要不要付给矿工 1 金币，让他替你多背 4 件物品？', '付 1 金币', '不付', [0.4, 0]))) {
        p.gold--;
        return;
      }
      g.log('矿工离开了', { seat: p.seat });
      yield* g.loseFollower(p, c, '矿工离开');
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
        if (yield* g.yesNo(p.seat, '战争巨像（力量 10）：要不要回避它？', '回避', '战斗', [st < 9 ? 0.8 : 0, st >= 9 ? 0.3 : 0])) {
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
        g.log(`${p.name} 下回合可以改为移到地下城的任意一个隧道格`, { seat: p.seat });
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
      // 要用属于魔法物品的武器击败它（魔法物品不能用时不算；武僧、牧师不用武器）
      winCheck: (g, p) => !isChar2(p, 'monk') && !isChar2(p, 'priest')
        && ((magicUsable(g.s, {}, p) && p.objects.some((o) => CARD[o.id].type === 'magic' && CARD[o.id].sub === 'weapon')) || p.objects.some((o) => o.enchanted)),
    },
    goblin_ambusher: {
      *onDefeat(g, p) {
        g.moveTo(p, 'd1', '掉进陷坑，落');
      },
    },
    burrow_worm: {
      *onDefeat(g, p) {
        g.moveTo(p, 'd1', '掉进虫洞，落');
      },
    },
    goblin_king: { value: (g) => 5 + enemiesOnBoard(g, (id) => isGoblin(id) && id !== 'goblin_king') },
    goblin_sniper: {
      *before(g, p) {
        const [d] = yield* g.roll(p, 1, '躲避狙击', { rate: (x) => (x[0] <= craft(g.s, p) ? 1 : -1) });
        g.s.ext.sniped = d > craft(g.s, p);
        if (g.s.ext.sniped) g.log(`${p.name} 被狙击手压制，不能掷攻击骰`, { seat: p.seat });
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
        g.log(`复仇之魂缠上了 ${p.name}`, { kind: 'warn', seat: p.seat });
      },
    },
    tomb_warden: {
      *onKill(g, p, c) {
        g.discard(c);
        g.gainGold(p, 3);
        const t = g.talismanLeft() ? g.takeTalisman() : null;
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
        g.log(`捣蛋小鬼把 ${p.name} 的【${cardName(o.id)}】传送到了${spaceName(to)}（掷出 ${d}）`, { kind: 'loss', seat: p.seat, dice: [d] });
        syncRings(g, p);
        yield* g.fixSpells(p);
      },
    },
    gate_keeper: {
      *onKill(g, p, c) {
        yield* keepTrophy(g, p, c, true);
        const kinds = ['oasis', 'temple', 'village', 'warlock', 'city', 'ruins'];
        const dests = kinds.map((k) => Object.keys(g.s.spaces).find((id) => /^[om]\d/.test(id) && SPACE[id]?.kind === k)).filter((x): x is string => !!x);
        const v = yield* g.ask(p.seat, 'target', '杀死了守门者：要不要马上移到别处？', [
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
    temporal_vortex: { when: ['start'], rate: 0.3, *cast(g, p) { g.s.extraTurns += 1; g.log(`${p.name} 将连着行动两个回合`, { kind: 'warn', seat: p.seat }); } },
    // 在你的回合开始或结束时对自己施放（D13）：到你的下一回合开始前，法术和魔法物品对你无效，你也不能施法、不能用魔法物品
    magic_shell: {
      when: ['start'],
      rate: -0.5,
      // 领先的人（王冠上、内域里）才值得把自己罩起来，挡掉别人的定身、毁灭之杖之类
      rateNow: (g, p) => (['inner', 'crown'].includes(regionOf(p.space)) ? 0.1 : -0.5),
      any: (g, p, a) => (a.at === 'endTurn' ? (['inner', 'crown'].includes(regionOf(p.space)) ? 0.3 : -0.5) : null),
      *cast(g, p) { p.shell = true; g.log(`${p.name} 被魔法护壳包裹：到下回合开始前，法术和魔法物品对他无效，他也不能施法、不能用魔法物品`, { seat: p.seat }); },
    },
    magic_portal_spell: {
      when: ['start'],
      rate: 0.1,
      *cast(g, p) {
        const [d] = yield* g.roll(p, 1, '魔法传送门', {});
        const to = ['', 'o8', 'o0', 'o12', 'm15', 'm12', 'm8'][d];
        if (yield* g.yesNo(p.seat, `传送门通往${spaceName(to)}，要不要过去？（代替本回合的移动）`, '过去', '不去', [0.2, 0])) {
          g.moveTo(p, to, '穿过传送门，来');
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
          g.log(`风暴卷走了【${cardName(c.id)}】`);
        }
      },
    },
    finger_of_death: {
      when: ['battle'],
      target: true,
      // 原文是“即将与之战斗”：灵能战斗不能用
      usable: (g, p, f) => !(f as { psychic?: boolean })?.psychic,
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
    // 角色的力量不能因此低于印刷的力量值
    weakness: {
      when: ['battle'],
      target: true,
      usable: (g, p, f) => !(f as { psychic?: boolean })?.psychic && !(f && 'seat' in f && strength(g.s, f) <= (CHARACTER[f.char ?? '']?.str ?? 0)),
      rate: 0.3,
      *battle(g, p, c, foe) {
        if ('seat' in foe) return { extra: Math.max(0, Math.min(3, strength(g.s, foe) - (CHARACTER[foe.char ?? '']?.str ?? 0))) };
        return { extra: 3 };
      },
    },
  },
  hooks: [
    {
      *moveRoll(g, p, steps, first) {
        const magic = magicUsable(g.s, {}, p);
        // 羽衣：花命运重掷移动骰后可以补回 1 点命运
        if (!first && magic && p.objects.some((o) => o.id === 'cloak_of_feathers') && p.fate < fateValue(p)) {
          g.log(`【羽衣】：${p.name} 可以补回 1 点命运`, { seat: p.seat });
          g.replenishFate(p, 1);
        }
        // 灌铅骰已经直接选了点数：不再掷第二颗
        const weighted = g.s.ext[`weighted${p.seat}`] === g.s.turn;
        delete g.s.ext[`weighted${p.seat}`];
        // 亚马逊：掷两颗选一颗；火把在地牢里同理
        if (first && !weighted && (isChar2(p, 'amazon') || (inDungeon(p.space) && p.objects.some((o) => o.id === 'torch')))) {
          const d2 = g.d6();
          g.log(`再掷 1 颗：${d2}`, { kind: 'roll', dice: [d2], seat: p.seat });
          if (d2 !== steps) steps = Number(yield* g.ask(p.seat, 'choice', '用哪个点数移动？', [{ v: String(steps), label: `${steps} 格` }, { v: String(d2), label: `${d2} 格` }]));
        }
        // 迅捷护符：每次移动骰掷出 1 都可以重掷（含花命运重掷出的 1）
        if (steps === 1 && !weighted && magic && p.objects.some((o) => o.id === 'amulet_of_speed') && (yield* g.yesNo(p.seat, '迅捷护符：掷出了 1，要不要重掷？', '重掷', '不用', [0.5, 0], { resp: { src: 'amulet_of_speed' } }))) {
          steps = g.d6();
          g.log(`迅捷护符：重掷 ${steps}`, { kind: 'roll', dice: [steps], seat: p.seat });
        }
        const amu = p.objects.find((o) => o.id === 'amulet_of_speed');
        if (steps === 6 && amu && !weighted && magic && (yield* g.yesNo(p.seat, '迅捷护符：掷出了 6，要不要弃掉护符，传送到本区域任意一格？', '传送', '照常移动', [0, 0.1], { resp: { src: 'amulet_of_speed', stakes: 'blind' } }))) {
          p.objects = p.objects.filter((o) => o !== amu);
          g.discard(amu);
          const ring = sameRegion(g, p);
          const v = yield* g.ask(p.seat, 'target', '传送到哪一格？', ring.map((x) => ({ v: x, label: spaceName(x) })), { spaces: ring });
          g.moveTo(p, v, '传送');
          return 'land';
        }
        return steps;
      },
      // 狂怒 / 盛怒药剂（随时）：战斗前喝下，本回合力量 / 智力 +3 正好用上
      anyTime(g, p, a) {
        if (a.at !== 'battle' || !magicUsable(g.s, {}, p)) return [];
        const want = a.psychic ? 'elixir_of_wrath' : 'elixir_of_rage';
        const o = p.objects.find((x) => kindOf2(x.id) === want);
        return o ? [{ v: `any:${o.id}:rage:${o.uid}`, label: `喝下【${cardName(o.id)}】（${a.psychic ? '智力' : '力量'} +3）`, rate: 0.3, uses: 'object' }] : [];
      },
      *anyTimeAction(g, p, v) {
        const [, , act, x] = v.split(':');
        if (act !== 'rage') return false;
        const o = p.objects.find((y) => String(y.uid) === x);
        if (!o) return true;
        p.objects = p.objects.filter((y) => y !== o);
        g.discard(o, p);
        yield* drinkRage(g, p, o);
        return true;
      },
      turnMenu(g, p) {
        const opts: Option[] = [];
        if (g.s.ext[`door${p.seat}`]) opts.push({ v: 'dg:door', label: '穿过地牢之门，走到地牢入口', rate: 0.1 });
        if (g.s.ext[`runegate${p.seat}`]) opts.push({ v: 'dg:rune', label: '穿过符文门传送', hint: '到另一扇符文门或任意符文格', rate: 0.1 });
        if (g.s.ext[`tunnel${p.seat}`]) opts.push({ v: 'dg:tunnel', label: '走哥布林的地道，移到任意一个隧道格', rate: 0 });
        const magic = magicUsable(g.s, {}, p);
        for (const o of p.objects) {
          if (o.id === 'chest') opts.push({ v: 'dg:use:' + o.uid, label: '打开箱子', hint: `掷骰不超过智力 ${craft(g.s, p)} 就得 3 金币，否则失去 1 条生命`, rate: (Math.min(6, craft(g.s, p)) - 3.5) / 3 });
          if (o.id === 'blood_stone' && magic && p.lives >= 2 && g.s.ext[`bstone${p.seat}`] !== g.s.turn) opts.push({ v: 'dg:use:' + o.uid, label: '用血石：失去 1 条生命，掷骰看结果', rate: -0.3 });
          if ((kindOf2(o.id) === 'elixir_of_rage' || kindOf2(o.id) === 'elixir_of_wrath') && magic) opts.push({ v: 'dg:use:' + o.uid, label: `喝下【${cardName(o.id)}】`, rate: -0.3 });
          if (o.id === 'cloak_of_feathers' && magic) opts.push({ v: 'dg:use:' + o.uid, label: '弃掉【羽衣】，传送到本区域任意一格（代替移动）', rate: -0.3 });
          if (o.id === 'book_of_diablerie' && magic && p.followers.length && p.spells.length < spellLimitOf(g, p) && g.s.ext[`diab${p.seat}`] !== g.s.turn) opts.push({ v: 'dg:use:' + o.uid, label: '用魔道之书：弃掉 1 名随从，换 1 个法术', rate: -0.2 });
          if (o.id === 'totem_staff' && magic && p.trophies.length && p.lives < lifeValue(p) && g.s.ext[`totem${p.seat}`] !== g.s.turn) opts.push({ v: 'dg:use:' + o.uid, label: '用图腾杖：弃掉 1 张战利品，治疗 2 条生命', rate: 0.3 });
          if (o.id === 'gold_seeker' && magic && SPACE_KIND(p.space) === 'ruins') opts.push({ v: 'dg:use:' + o.uid, label: '弃掉【寻金器】，换 3 金币', rate: 0.2 });
        }
        return opts;
      },
      *turnAction(g, p, v) {
        // 龙扩展的回合菜单也用 dg: 前缀（dg:hunt、dg:luck……）：只认自己的选项，别的交给后面的钩子
        if (v !== 'dg:door' && v !== 'dg:tunnel' && v !== 'dg:rune' && !v.startsWith('dg:use:')) return false;
        if (v === 'dg:door') {
          delete g.s.ext[`door${p.seat}`];
          g.moveTo(p, 'd1', '穿过地牢之门，来');
          return 'land';
        }
        if (v === 'dg:tunnel') {
          delete g.s.ext[`tunnel${p.seat}`];
          const tunnels = Object.keys(g.s.spaces).filter((id) => SPACE_KIND(id) === 'tunnel' && id !== p.space);
          if (!tunnels.length) return true;
          const to = yield* g.ask(p.seat, 'target', '移到哪个隧道格？', tunnels.map((x) => ({ v: x, label: spaceName(x) })), { spaces: tunnels });
          g.moveTo(p, to, '钻进地道，来');
          return 'land';
        }
        if (v === 'dg:rune') {
          delete g.s.ext[`runegate${p.seat}`];
          const targets = Object.entries(g.s.spaces).filter(([id, st]) => id !== p.space && (st.cards.some((c) => kindOf2(c.id) === 'rune_gate') || SPACE_KIND(id) === 'runes')).map(([id]) => id);
          if (!targets.length) return true;
          const to = yield* g.ask(p.seat, 'target', '传送到哪一格？', targets.map((x) => ({ v: x, label: spaceName(x) })), { spaces: targets });
          g.moveTo(p, to, '穿过符文门，来');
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
          yield* drinkRage(g, p, o);
        } else if (o.id === 'cloak_of_feathers') {
          const ring = sameRegion(g, p);
          if (!ring.length) return true;
          drop();
          const to = yield* g.ask(p.seat, 'target', '传送到哪一格？', ring.map((x) => ({ v: x, label: spaceName(x) })), { spaces: ring });
          g.moveTo(p, to, '乘羽衣飞');
          return 'land';
        } else if (o.id === 'book_of_diablerie') {
          g.s.ext[`diab${p.seat}`] = g.s.turn;
          const fol = p.followers;
          const pickF = yield* g.ask(p.seat, 'drop', '弃掉哪名随从？', fol.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: CARD[x.id]?.mods ? -0.5 : 0 })));
          yield* g.loseFollower(p, fol.find((x) => String(x.uid) === pickF)!, '魔道之书');
          yield* g.fixObjects(p);
          yield* g.gainSpell(p, 1);
        } else if (o.id === 'totem_staff') {
          g.s.ext[`totem${p.seat}`] = g.s.turn;
          const tv = (c: CardInst) => CARD[c.id]?.str ?? CARD[c.id]?.craft ?? 0;
          const pick = p.trophies.length === 1 ? String(p.trophies[0].uid) : yield* g.ask(p.seat, 'drop', '图腾杖：弃掉哪张战利品？', p.trophies.map((x) => ({ v: String(x.uid), label: `${cardName(x.id)}（${tv(x)}）`, rate: -tv(x) / 10 || 0 })));
          const t = p.trophies.find((x) => String(x.uid) === pick)!;
          p.trophies = p.trophies.filter((x) => x !== t);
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
        if (p.objects.some((o) => o.id === 'book_of_lore') && magicUsable(g.s, {}, p) && p.spells.length < spellLimitOf(g, p)) yield* g.gainSpell(p, 1);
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
          g.log('驼背人留在了地牢里', { seat: p.seat });
          yield* g.loseFollower(p, f, '驼背人留在地牢');
        }
        // 剑客：停在田野时可以多抽 1 张（两张都要遭遇）
        delete g.s.ext[`swash${p.seat}`];
        if (kind === 'fields' && isChar2(p, 'swashbuckler')
          && (yield* g.yesNo(p.seat, '剑客：要不要在田野多抽 1 张冒险牌？（抽到的都要遭遇）', '多抽 1 张', '照常', [p.lives >= 3 ? 0.2 : -0.3, 0], { resp: { src: 'char:swashbuckler' } }))) g.s.ext[`swash${p.seat}`] = true;
        // 怪物坑、召唤法阵：先抽牌 / 召唤敌人，再和格上原有的牌一起按遭遇编号结算
        if (inDungeon(p.space) && (kind === 'monster_pit' || kind === 'summoning_circle')) {
          if (kind === 'monster_pit') yield* monsterPitDraw(g, p);
          else yield* summonEnemy(g, p);
          g.s.ext[`dgPre${p.seat}`] = p.space;
        }
      },
      extraDraw(g, p) {
        if (!g.s.ext[`swash${p.seat}`]) return 0;
        delete g.s.ext[`swash${p.seat}`];
        return 1;
      },
      // 灌铅骰：在掷移动骰之前决定，直接选点数
      *beforeRoll(g, p, n, why) {
        if (why !== '移动' || p.seat !== g.s.active) return;
        const wd = p.objects.find((o) => o.id === 'weighted_dice');
        if (!wd || !(yield* g.yesNo(p.seat, '要掷移动骰了：要不要用【灌铅骰】，直接选点数？（用后弃掉）', '用灌铅骰', '照常掷骰', [-0.3, 0], { resp: { src: 'weighted_dice', stakes: 'blind' } }))) return;
        p.objects = p.objects.filter((o) => o !== wd);
        g.discard(wd, p);
        g.s.ext[`weighted${p.seat}`] = g.s.turn;
        return Number(yield* g.ask(p.seat, 'choice', '【灌铅骰】：移动骰要几点？', [1, 2, 3, 4, 5, 6].map((d) => ({ v: String(d), label: `${d} 点`, rate: d === 4 ? 0.1 : 0 }))));
      },
      // 灌铅骰：攻击骰直接取 6；屠哥布林者
      fightMenu(g, p, psychic, vs, tags) {
        const opts: Option[] = [];
        if (vs && !tags.includes('weighted') && p.objects.some((o) => o.id === 'weighted_dice')) opts.push({ v: 'dg:weighted', label: '用【灌铅骰】：攻击骰直接取 6（用后弃掉）', rate: 0.1, uses: 'object' });
        return opts;
      },
      *fightAction(g, p, v, psychic, vs, tags) {
        if (v !== 'dg:weighted') return null;
        tags.push('weighted');
        const wd = p.objects.find((o) => o.id === 'weighted_dice');
        if (!wd) return null;
        p.objects = p.objects.filter((o) => o !== wd);
        g.discard(wd, p);
        g.log(`${p.name} 用灌铅骰把攻击骰定为 6`, { seat: p.seat });
        return { fixedRoll: 6 };
      },
      fightBonus(g, p, psychic, vs) {
        return goblinSlayerBonus(g, p, psychic, vs);
      },
      // 复原：也能防止自己的随从被杀死
      *followerKilled(g, p, f) {
        const sp = g.castable(p, 'restoration');
        if (!sp || !canCastNow(g, p) || !p.followers.includes(f) || f.raised || f.charmed || f.id === 'cursed_by_a_hag' || f.id === 'poltergeist') return false;
        const worth = !!CARD[f.id]?.mods || ['maiden', 'unicorn', 'prince', 'princess', 'mule', 'gnome', 'guide'].includes(kindOf2(f.id));
        if (!(yield* g.yesNo(p.seat, `${cardName(f.id)}就要被杀死了，要不要施放【复原】保住它？`, '施放', '不施放', [worth ? 0.4 : -0.2, 0], { resp: { src: 'restoration' } }))) return false;
        if (!(yield* castSpell(g, p, sp))) return false;
        g.log(`【复原】保住了${cardName(f.id)}`, { seat: p.seat });
        return true;
      },
      // 时间漩涡：要失去回合时可以施放，抵消这次损失
      *skipTurn(g, p) {
        const sp = g.castable(p, 'temporal_vortex');
        if (!sp || !canCastNow(g, p)) return false;
        if (!(yield* g.yesNo(p.seat, '你要失去这一回合了：要不要施放【时间漩涡】抵消这次损失？', '施放', '失去回合', [0.6, 0], { resp: { src: 'temporal_vortex' } }))) return false;
        if (!(yield* castSpell(g, p, sp))) return false;
        g.log('【时间漩涡】：失去的回合被抵消了', { seat: p.seat });
        return true;
      },
      // 亚马逊：和角色战斗落败或打平时也可以重打一次（和生物的战斗在核心里处理）
      *refight(g, p, result, psychic, vs) {
        if (psychic || !isChar2(p, 'amazon') || !('seat' in vs)) return false;
        return yield* g.yesNo(p.seat, `${result === 'lose' ? '输了' : '打平了'}：亚马逊可以不算这次，再打一次（第二次的结果必须接受）`, '重打', '接受', [0.6, 0], { resp: { src: 'char:amazon' } });
      },
    },
  ],
});

function* trapDoor(g: Game, p: Player): Gen {
  const doors = Object.entries(g.s.spaces).filter(([, st]) => st.cards.some((c) => c.id === 'dungeon_door')).map(([id]) => id);
  const opts = ['d1', ...doors.filter((x) => x !== p.space)];
  const to = opts.length === 1 ? 'd1' : yield* g.ask(p.seat, 'target', '活板门：落到哪一格？', opts.map((x) => ({ v: x, label: spaceName(x) })), { spaces: opts });
  g.moveTo(p, to, '掉进活板门，落');
  throw new Moved(true);
}

const SPACE_KIND = (id: string) => SPACE[id]?.kind;
/** 同一区域里的其他格子（迅捷护符、羽衣） */
const sameRegion = (g: Game, p: Player) => Object.keys(g.s.spaces).filter((id) => id !== p.space && SPACE[id] && SPACE[id].region === SPACE[p.space]?.region);
const spellLimitOf = (g: Game, p: Player) => spellLimit(g.s, p);
