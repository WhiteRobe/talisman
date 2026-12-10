// 扩展包：高地（The Highland）。高地格子、鹰王与圣物、三张替代结局、6 名角色和全部卡牌效果。
// 单线路径的移动见 turn.ts 的 PATH_BOARDS；重印牌（_h）通过 kindOf 沿用原牌的效果。
import {
  CARD, EYRIE, HIGHLAND, HIGHLAND_ENTRANCE, HIGHLAND_GATE, HIGHLAND_GEMS, LOST_CITY, MIDDLE, MOUNTAIN_PASS, OUTER, RIDGEWAY, SPACE, SPACES,
} from '../../data';
import { EndTurn, GameOver, Moved, type Game, type Gen, canCastNow, cardName, cardWorth, castSpell, lossWorth, pickWorth, spaceName } from '../game';
import {
  alive, craft, fateValue, hasFol, hasObj, isChar, kindOf, lifeValue, magicUsable, protectedObj, regionOf, spaceAt, spellLimit, strength,
} from '../stats';
import type { CardInst, Option, Player } from '../types';
import { register } from '../registry';
import { banned, characterBattle, enemyValue, fightCreature, foeRule, PSYCHIC_ATTACKERS, type Foe } from '../combat';
import { drawCards, itemValue, keepTrophy, resolveCards } from '../encounter';
import { missTurn } from '../effects';
import { barriers, destinations, mustStop, pickSpace, regionSpaces, type Dest } from '../turn';

const inHighland = (sp: string) => SPACE[sp]?.region === 'highland';
const removeAt = (g: Game, space: string, c: CardInst) => {
  g.s.spaces[space].cards = g.s.spaces[space].cards.filter((x) => x !== c);
};

/** 高地 / 林地的符文门重印牌 */
const RUNE_GATES = ['rune_gate_h', 'rune_gate_h_adv', 'rune_gate_w'];
/** 符文门能传送到的格子：另一张正面朝上的符文门所在格，或任意符文格（同大灾变的符文门） */
function runeTargets(g: Game, p: Player): string[] {
  const own = (g.s.ext[`hwRune${p.seat}`] as { uid: number } | undefined)?.uid;
  return Object.entries(g.s.spaces).filter(([sp, st]) => sp !== p.space
    && (st.cards.some((c) => c.uid !== own && !c.jailed && kindOf(c.id) === 'rune_gate') || ['runes', 'cx_runes'].includes(spaceAt(g.s, sp).kind))).map(([sp]) => sp);
}
const discardHere = (g: Game, p: Player, c: CardInst) => {
  removeAt(g, p.space, c);
  g.discard(c, p);
};
const dropCard = (g: Game, p: Player, o: CardInst) => {
  p.objects = p.objects.filter((x) => x !== o);
  p.followers = p.followers.filter((x) => x !== o);
  g.discard(o, p);
};
const spacesOfKind = (kind: string) => SPACES.filter((s) => s.kind === kind).map((s) => s.id);
const OASIS = spacesOfKind('oasis')[0];
const CURSED_GLADE = spacesOfKind('cursed_glade')[0];
const GLACIER = HIGHLAND.find((x) => SPACE[x].kind === 'glacier')!;
const RUINED_MINE = HIGHLAND.find((x) => SPACE[x].kind === 'ruined_mine')!;
const WATERFALL = HIGHLAND.find((x) => SPACE[x].kind === 'waterfall')!;
const MOUNTS = ['horse_and_cart', 'mule', 'riding_horse', 'warhorse'];
/** 不值得留下的随从（女武神不复活它们） */
const NUISANCE = ['vagabond', 'deathstalker', 'false_prophet', 'jester', 'haunt', 'spirit_of_vengeance', 'cursed_by_a_hag', 'poltergeist'];
/** 对敌人施放的法术（鞭风者不受它们影响）；对自己、武器施放和召唤类的法术不算 */
const ON_FOE = ['freeze', 'immobility', 'destruction', 'resurrection', 'preservation', 'drain_life', 'toadify', 'metamorph', 'finger_of_death', 'weakness', 'soul_shatter', 'fireball', 'dominate', 'feeble_mind'];
/** 格上有物品（寻宝人） */
const hasObjects = (g: Game, sp: string) => g.s.spaces[sp]?.cards.some((c) => (CARD[c.id]?.type === 'object' || CARD[c.id]?.type === 'magic') && !c.jailed);

/** 顺时针（高地里 = 顺箭头）走 1 格；逆时针 = 逆箭头 */
function step1(sp: string, dir: 1 | -1): string {
  const i = HIGHLAND.indexOf(sp);
  if (i >= 0) {
    const j = i + dir;
    return j < 0 ? HIGHLAND_GATE : HIGHLAND[Math.min(HIGHLAND.length - 1, j)];
  }
  const ring = sp.startsWith('o') ? OUTER : /^m\d/.test(sp) ? MIDDLE : null;
  if (!ring) return sp;
  return ring[(ring.indexOf(sp) + dir + ring.length) % ring.length];
}
const walk = (sp: string, n: number, dir: 1 | -1) => {
  for (let i = 0; i < n; i++) sp = step1(sp, dir);
  return sp;
};

/** 被击败后被移到某格：立即结束回合，不遭遇 */
function* dumpTo(g: Game, p: Player, to: string, how: string): Gen {
  if (!alive(p)) return;
  g.moveTo(p, to, how);
  if (p.seat === g.s.active) throw new EndTurn(how);
}

/** 本区域里离某格最近的正面朝上的敌人（沿路径或环的步数） */
function nearestEnemies(g: Game, from: string): { sp: string; c: CardInst }[] {
  const region = SPACE[from].region;
  const list = region === 'highland' ? HIGHLAND : region === 'outer' ? OUTER : region === 'middle' ? MIDDLE : regionSpaces(from);
  const i = list.indexOf(from);
  const dist = (j: number) => (region === 'outer' || region === 'middle' ? Math.min(Math.abs(i - j), list.length - Math.abs(i - j)) : Math.abs(i - j));
  let best = Infinity;
  let out: { sp: string; c: CardInst }[] = [];
  list.forEach((sp, j) => {
    if (sp === from) return;
    for (const c of g.s.spaces[sp].cards) if (CARD[c.id]?.type === 'enemy' && !c.jailed) {
      const d = dist(j);
      if (d < best) {
        best = d;
        out = [];
      }
      if (d === best) out.push({ sp, c });
    }
  });
  return out;
}

/** 雪崩 / 滚石：逆时针移动 n 格，每到一格，格上的角色受影响、牌被弃掉 */
function* rollingHazard(g: Game, p: Player, n: number, name: string, hit: (q: Player) => Gen): Gen {
  let sp = p.space;
  for (let i = 0; i < n; i++) {
    const next = step1(sp, -1);
    // 没有环形路径的区域（内域、地下城、城市等）：无处可滚，到此为止（不会砸回自己这一格）
    if (next === sp) break;
    sp = next;
    const st = g.s.spaces[sp];
    for (const c of st.cards.filter((x) => !x.jailed)) {
      st.cards = st.cards.filter((x) => x !== c);
      g.discard(c);
    }
    for (const q of g.living().filter((x) => x.space === sp)) yield* hit(q);
  }
  if (sp !== p.space) g.log(`${name}一路冲到了${spaceName(sp)}`, { kind: 'warn', space: sp });
}

/** 鹰王：力量 8 / 智力 8，自选战斗方式，不能回避、不能代打 */
function* eagleKing(g: Game, p: Player): Gen {
  const st = strength(g.s, p, { battle: true });
  const cr = craft(g.s, p, { psychic: true });
  const psychic = (yield* g.ask(p.seat, 'choice', '鹰王之巢：和鹰王战斗（力量 8、智力 8）', [
    { v: 'str', label: `战斗（你的力量 ${st}）`, rate: (st - 8) / 6 },
    { v: 'craft', label: `灵能战斗（你的智力 ${cr}）`, rate: (cr - 8) / 6 },
  ])) === 'craft';
  const r = yield* fightCreature(g, p, { name: '鹰王', value: 8, psychic, inner: true, art: 'eagle_king' }, { noEvade: true, noProxy: true });
  if (!alive(p)) return;
  if (r !== 'win') {
    g.log(`${p.name} 被逐出了高地`, { seat: p.seat });
    yield* dumpTo(g, p, HIGHLAND_GATE, '被鹰王逐出，摔');
    return;
  }
  const relic = g.takeShop('relic');
  if (relic) yield* g.give(p, relic);
  else g.log('鹰王的圣物已经被拿光了');
  const to = yield* pickSpace(g, p, [...OUTER, ...MIDDLE], '击败了鹰王：飞到外域或中域的哪一格？');
  g.moveTo(p, to, '乘风');
  throw new Moved(true);
}

/** 失落之城的 2 骰表 */
function* lostCity(g: Game, p: Player): Gen {
  const val = (s: number) => (s <= 5 ? -0.8 : s === 6 ? -0.5 : 0.3 + (s - 7) * 0.12);
  const dice = yield* g.roll(p, 2, '失落之城', { rate: (d) => val(d[0] + d[1]) });
  const s = dice[0] + dice[1];
  if (s === 2) yield* g.forceCraft(p, 1);
  else if (s === 3) yield* g.forceStr(p, 1);
  else if (s === 4) yield* g.loseLife(p, 1, '失落之城');
  else if (s === 5) {
    const fol = p.followers.filter((f) => f.id !== 'cursed_by_a_hag');
    // 生魂替身：随从和生命二选一的效果整体免掉（没有别的随从时直接走失去生命，在那里问）
    if (fol.length && (yield* g.fetchSave(p, '失去 1 名随从或 1 条生命', Math.min(2, pickWorth(fol))))) return;
    const v = fol.length ? yield* g.ask(p.seat, 'choice', '失落之城：失去 1 名随从还是 1 条生命？', [{ v: 'life', label: '失去 1 条生命', rate: -0.5 }, ...fol.map((f) => ({ v: String(f.uid), label: `失去【${cardName(f.id)}】`, rate: -0.3 }))]) : 'life';
    if (v === 'life') yield* g.loseLife(p, 1, '失落之城');
    else yield* g.loseFollower(p, fol.find((f) => String(f.uid) === v)!, '失落之城');
  } else if (s === 6) {
    g.s.ext[`lost${p.seat}`] = true;
    g.log(`${p.name} 在失落之城迷了路`, { kind: 'warn', seat: p.seat });
  } else if (s === 7) g.gainGold(p, 1);
  else if (s === 8) g.gainGold(p, 3);
  else if (s === 9) {
    const t = g.takeTalisman();
    if (t) yield* g.give(p, t);
  } else if (s <= 11) {
    const sub = s === 10 ? 'armour' : 'weapon';
    const ids = Object.keys(g.s.purchase).filter((id) => g.s.purchase[id] > 0 && CARD[id].sub === sub);
    if (ids.length) {
      const v = yield* g.ask(p.seat, 'take', `失落之城：从购买牌堆挑 1 件${sub === 'armour' ? '盔甲' : '武器'}`, ids.map((id) => ({ v: id, label: cardName(id), rate: itemValue(g, p, { uid: 0, id }) })));
      const it = g.takePurchase(v);
      if (it) yield* g.give(p, it);
    }
  } else {
    const r = g.takeShop('relic');
    if (r) yield* g.give(p, r);
    else g.log('圣物已经被拿光了');
  }
}

/** 三池（坚毅之池 / 知识之泉 / 生命之井）：2 个属性标记 + 2 个生命标记，每次来访喝一次 */
function* pool(g: Game, p: Player, c: CardInst, what: 'str' | 'craft' | 'fate'): Gen {
  const lifeKey = `poolLife${c.uid}`;
  if (c.n === undefined) {
    c.n = 2;
    g.s.ext[lifeKey] = 2;
  }
  const life = (g.s.ext[lifeKey] as number) ?? 0;
  const zh = what === 'str' ? '力量' : what === 'craft' ? '智力' : '命运';
  const opts: Option[] = [{ v: 'none', label: '不喝', rate: 0 }];
  if (c.n > 0) opts.push({ v: 'stat', label: `获得 1 点${zh}（还剩 ${c.n}）`, rate: what === 'fate' ? 0.4 : 0.8 });
  // 原文是“获得”生命（不是治疗），生命已满也可以喝
  if (life > 0) opts.push({ v: 'life', label: `获得 1 条生命（还剩 ${life}）`, rate: p.lives < lifeValue(p) ? 0.5 : 0.3 });
  const v = yield* g.ask(p.seat, 'choice', cardName(c.id), opts);
  if (v === 'stat') {
    c.n--;
    if (what === 'str') g.gainStr(p, 1);
    else if (what === 'craft') yield* g.gainCraft(p, 1);
    else g.gainFate(p, 1);
  } else if (v === 'life') {
    g.s.ext[lifeKey] = life - 1;
    g.gainLife(p, 1);
  }
  if (c.n <= 0 && ((g.s.ext[lifeKey] as number) ?? 0) <= 0) {
    delete g.s.ext[lifeKey];
    discardHere(g, p, c);
  }
}

/** 掷 1 骰的“1 蟾蜍 … 6 回满”类怪客 */
function* sixTable(g: Game, p: Player, name: string, fx: (d: number) => Gen): Gen {
  const [d] = yield* g.roll(p, 1, name, { rate: (x) => (x[0] - 3.5) / 3 });
  yield* fx(d);
}

/** 末日之手 / 大混战等：杀死一名角色 */
function* kill(g: Game, q: Player, why: string): Gen {
  if (alive(q)) yield* g.loseLife(q, q.lives, why);
}

register({
  ending: {
    end_eagle_king: {
      id: 'end_eagle_king', pack: 'highland', name: '鹰王',
      text: '王冠上的角色必须和鹰王（力量 12、智力 12、4 条生命）战斗：每赢一次，鹰王失去 1 条生命，你接着再打；平手或输了，回合结束，你被移到峭壁。打掉鹰王最后 1 条生命的角色获胜。王冠上没人时，鹰王会回满生命。',
      *turnStart(g) {
        if (!g.living().some((q) => q.space === 'crown') && ((g.s.ext.eagleLives as number | undefined) ?? 4) < 4) {
          g.s.ext.eagleLives = 4;
          g.log('王冠上空无一人，鹰王恢复了全部生命');
        }
      },
      *crownArrive(g, p) {
        yield* crownEagle(g, p);
      },
      *crownTurn(g, p) {
        yield* crownEagle(g, p);
        return true;
      },
    },
    end_hand_of_doom: {
      id: 'end_hand_of_doom', pack: 'highland', name: '末日之手', crownShared: true,
      text: '王冠上的角色每回合为末日之手掷 1 颗骰：1 所有角色都被杀死（没有人获胜）；2–3 失去 1 条生命；4–5 选一名角色杀死；6 其他所有角色都被杀死，你获胜。王冠上的角色之间不互相遭遇。',
      *crownTurn(g, p) {
        const [d] = yield* g.roll(p, 1, '末日之手', { rate: (x) => [0, -1, -0.5, -0.5, 0.5, 0.5, 1][x[0]] });
        if (d === 1) {
          g.log('末日之手落下：所有人都死了', { kind: 'warn' });
          throw new GameOver(null, '末日之手毁灭了所有人');
        }
        if (d <= 3) yield* g.loseLife(p, 1, '末日之手');
        else if (d <= 5) {
          const qs = g.others(p);
          if (qs.length) {
            const t = g.p(Number(yield* g.ask(p.seat, 'target', '末日之手：选一名角色杀死', qs.map((q) => ({ v: String(q.seat), label: q.name, rate: q.space === 'crown' ? 1 : 0.5 })))));
            yield* kill(g, t, '末日之手');
          }
        } else {
          for (const q of g.others(p)) yield* kill(g, q, '末日之手');
          throw new GameOver(p.seat, '末日之手消灭了其他所有角色');
        }
        return true;
      },
    },
    end_battle_royale: {
      id: 'end_battle_royale', pack: 'highland', name: '大混战',
      text: '第一个角色登上王冠时：其他没有护符的角色全部出局，带着护符的被拉上王冠。从他开始轮流挑对手战斗，赢的人必须让输的人失去 1 条生命，然后再选一名对手接着打，直到只剩一个人。',
      *crownArrive(g, p) {
        yield* battleRoyale(g, p);
      },
      *crownTurn(g, p) {
        yield* battleRoyale(g, p);
        return true;
      },
    },
  },

  space: {
    *ridgeway(g, p) {
      const [d] = yield* g.roll(p, 1, '山脊道', { rate: (x) => [0, -0.6, -0.5, -0.5, 0.2, 0.2, 0.6][x[0]] });
      if (d === 1) {
        if (p.gold > 0 && (yield* g.yesNo(p.seat, `强盗要你交出全部金币（${p.gold}）。交出来，还是和强盗（力量 6）战斗？`, '交出金币', '开打', [strength(g.s, p, { battle: true }) >= 6 ? -0.3 : 0.2, 0]))) {
          g.loseGold(p, p.gold);
          return;
        }
        const r = yield* fightCreature(g, p, { name: '强盗', value: 6, psychic: false, art: 'bandit' }, {});
        if (r === 'lose' || r === 'tie') throw new EndTurn();
      } else if (d <= 3) yield* g.loseLife(p, 1, '落石');
      else if (d === 6) g.gainGold(p, 1);
    },
    *ruined_mine(g, p) {
      const [d] = yield* g.roll(p, 1, '废弃矿井', { rate: (x) => [0, -0.6, -0.5, -0.4, 0.3, 0.5, 0.7][x[0]] });
      if (d === 1 || d === 2) {
        const foe: Foe = d === 1 ? { name: '洞穴巨魔', value: 6, psychic: false, art: 'cave_troll' } : { name: '亡灵', value: 5, psychic: true, spirit: true, art: 'wraith' };
        const r = yield* fightCreature(g, p, foe, {});
        if (r === 'lose' || r === 'tie') throw new EndTurn();
      } else if (d === 3) yield* missTurn(g, p, false);
      else g.gainGold(p, d - 3);
    },
    *glacier(g, p) {
      const sum = strength(g.s, p) + craft(g.s, p);
      const dice = yield* g.roll(p, 2, '冰川', { rate: (d) => (d[0] + d[1] < sum ? 1 : -1) });
      if (dice[0] + dice[1] < sum) {
        const to = yield* pickSpace(g, p, spacesOfKind('hills'), '滑下冰川：移到哪一处丘陵？');
        g.moveTo(p, to, '滑下冰川');
        throw new Moved(true);
      }
      g.log(`${p.name} 困在冰川上，失去下一回合`, { seat: p.seat });
      p.miss++;
    },
    *waterfall(g, p) {
      const opts: Option[] = [];
      if (p.lives < lifeValue(p)) opts.push({ v: 'life', label: '恢复 1 条生命', rate: 0.6 });
      if (p.fate < fateValue(p)) opts.push({ v: 'fate', label: '恢复 1 点命运', rate: 0.4 });
      if (p.spells.length < spellLimit(g.s, p)) opts.push({ v: 'spell', label: '获得 1 个法术', rate: 0.5 });
      if (!opts.length) return;
      const v = yield* g.ask(p.seat, 'choice', '瀑布：选一项', opts);
      if (v === 'life') g.heal(p, 1);
      else if (v === 'fate') g.replenishFate(p, 1);
      else yield* g.gainSpell(p, 1);
    },
    *lost_city(g, p) {
      yield* lostCity(g, p);
    },
    *ice_bridge(g, p) {
      let fol = p.followers.filter((f) => f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist');
      while (fol.length) {
        const v = yield* g.ask(p.seat, 'drop', `冰桥：掷骰减去随从数（${p.followers.length}），结果 ≤ 0 就桥塌人亡。要不要先丢下随从？`, [{ v: 'go', label: '直接过桥', rate: p.followers.length >= 3 ? -0.5 : 0.2 }, ...fol.map((f) => ({ v: String(f.uid), label: `丢下【${cardName(f.id)}】`, rate: p.followers.length >= 3 ? 0.4 : -0.2 }))]);
        if (v === 'go') break;
        g.ditch(p, fol.find((f) => String(f.uid) === v)!);
        fol = p.followers.filter((f) => f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist');
      }
      const n = p.followers.length;
      const [d] = yield* g.roll(p, 1, `过冰桥（减 ${n}）`, { rate: (x) => (x[0] - n > 0 ? 1 : -1) });
      if (d - n <= 0) {
        g.log('冰桥塌了！', { kind: 'warn', seat: p.seat });
        yield* g.loseLife(p, p.lives, '冰桥坍塌');
      }
    },
    *eyrie(g, p) {
      yield* eagleKing(g, p);
    },
  },

  enemy: {
    carrion_crows: {
      *onDefeat(g, p) {
        if (!p.trophies.length) return;
        for (const t of p.trophies) g.discard(t);
        p.trophies = [];
        g.log(`腐鸦叼走了 ${p.name} 的全部战利品`, { kind: 'loss', seat: p.seat });
      },
    },
    roc: { *onDefeat(g, p) { yield* dumpTo(g, p, MOUNTAIN_PASS, '被大鹏丢'); } },
    harpy: { *onDefeat(g, p) { yield* dumpTo(g, p, HIGHLAND_GATE, '被鹰身女妖丢'); } },
    earth_elemental: { *onDefeat(g, p) { yield* dumpTo(g, p, HIGHLAND_ENTRANCE, '被土元素拖'); } },
    tuskgore: {
      *onDefeat(g, p) {
        const d = g.d6();
        g.log(`獠牙兽把 ${p.name} 撞退了 ${d} 格`, { kind: 'roll', dice: [d], seat: p.seat });
        yield* dumpTo(g, p, walk(p.space, d, -1), '被撞');
      },
    },
    amphiptere: {
      *before(g, p) {
        if (p.objects.some((o) => CARD[o.id]?.sub === 'armour')) yield* g.loseLife(p, 1, '翼蛇的吐息');
      },
    },
    mountain_dragon: {
      *before(g, p) {
        const cr = craft(g.s, p);
        const [d] = yield* g.roll(p, 1, '山岳巨龙的吐息', { rate: (x) => (x[0] < cr ? 1 : -1) });
        if (d >= cr) yield* g.loseLife(p, 1, '龙息');
      },
    },
    skyfall_sentry: {
      *before(g, p) {
        const cr = craft(g.s, p);
        const [d] = yield* g.roll(p, 1, '躲避巨石', { rate: (x) => (x[0] < cr ? 1 : -1) });
        if (d >= cr) yield* g.loseLife(p, 1, '巨石');
      },
    },
    // 寒颤仙子（高地重印）：智力高于 2 时顺时针逃走 1 格；在高地里顺时针 = 顺箭头（冰霜之地版只认外域 / 中域的环）
    shiver_nymph_h: {
      *before(g, p, c) {
        if (craft(g.s, p) <= 2) return;
        const to = step1(p.space, 1);
        if (to === p.space) return 'skip';
        removeAt(g, p.space, c);
        g.s.spaces[to].cards.push(c);
        g.log(`寒颤仙子逃到了${spaceName(to)}`, { card: c.id });
        return 'skip';
      },
    },
    falconer: { noEvade: true },
    felclaw: { forceStat: (g, p) => (craft(g.s, p) < strength(g.s, p) ? 'craft' : 'str') },
  },

  onGain: {
    *spellstone(g, p, c) {
      // 法术直接放在石头上（c.on），转手时跟着石头走；石头被弃掉时一起回到法术弃牌堆
      if (c.on?.length) return;
      c.on = [];
      for (let i = 0; i < 2; i++) {
        const s = g.drawSpellCard();
        if (s) c.on.push(s);
      }
      g.log(`法术石封存了 ${c.on.length} 个法术`, { seat: p.seat });
      g.log(`法术石上是 ${c.on.map((x) => `【${cardName(x.id)}】`).join('、')}`, { to: p.seat });
    },
    *luckstone(g, p, c) {
      // 第一次拿到时放 2 点命运；转手的幸运石带着剩下的命运（支付见 paySpareFate）
      if (c.n === undefined) c.n = 2;
      g.log(`幸运石上有 ${c.n} 点命运`, { seat: p.seat });
    },
  },

  onDraw: {
    *eagles_nest(g, p, c) {
      if (p.space === MOUNTAIN_PASS) return false;
      g.s.spaces[MOUNTAIN_PASS].cards.push(c);
      g.log('鹰巢出现在了山口', { card: c.id, space: MOUNTAIN_PASS });
      return true;
    },
    *hermit_highland(g, p, c) {
      const to = ['', CURSED_GLADE, RUINED_MINE, MOUNTAIN_PASS, GLACIER, HIGHLAND_GATE, WATERFALL][g.d6()];
      g.log(`隐士出现在${spaceName(to)}`, { card: c.id, space: to });
      if (to === p.space) return false;
      g.s.spaces[to].cards.push(c);
      return true;
    },
    *vagabond(g, p, c) {
      p.followers.push(c);
      g.log(`${p.name} 被流浪汉缠上了`, { kind: 'warn', seat: p.seat, card: c.id });
      return true;
    },
    *lodestone(g, p, c) {
      p.objects.push(c);
      g.log(`${p.name} 只能带上沉重的磁石`, { seat: p.seat, card: c.id });
      yield* g.fixObjects(p);
      return true;
    },
  },

  // ---------------- 事件 ----------------
  event: {
    *ambush(g, p) {
      const near = nearestEnemies(g, p.space);
      if (!near.length) {
        yield* drawCards(g, p, 1);
        return;
      }
      const pick = near.length === 1 ? near[0] : near.find((x) => String(x.c.uid) === 0 + '') ?? near.find((x) => true)!;
      const v = near.length === 1 ? String(pick.c.uid) : yield* g.ask(p.seat, 'target', '伏击：让哪个敌人扑过来？', near.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.sp)}的【${cardName(x.c.id)}】`, rate: -enemyValue(x.c) / 6 })));
      const got = near.find((x) => String(x.c.uid) === v)!;
      removeAt(g, got.sp, got.c);
      g.s.spaces[p.space].cards.push(got.c);
      g.log(`【${cardName(got.c.id)}】从${spaceName(got.sp)}扑了过来`, { kind: 'warn', card: got.c.id });
    },
    *avalanche(g, p, c, rest) {
      void c;
      const [d] = yield* g.roll(p, 1, '雪崩', { rate: (x) => (x[0] === 1 ? -1 : 0.5) });
      if (d === 1) return yield* missTurn(g, p, rest);
      yield* rollingHazard(g, p, 3, '雪崩', function* (q) {
        q.miss++;
        g.log(`${q.name} 被雪埋住，失去下一回合`, { seat: q.seat });
      });
    },
    *electrical_storm(g, p) {
      const region = regionOf(p.space);
      for (const q of g.living().filter((x) => regionOf(x.space) === region)) {
        if (q.objects.some((o) => CARD[o.id]?.sub === 'weapon' || CARD[o.id]?.sub === 'armour')) yield* g.loseLife(q, 1, '雷击');
      }
    },
    *eyrie_vanguard(g) {
      const d = g.s.decks.highland ?? [];
      const top = d.splice(Math.max(0, d.length - 3), 3);
      g.s.adventure.push(...top);
      g.log(`鹰巢先锋：${top.length} 张高地牌被放到了冒险牌堆顶`, { kind: 'warn' });
    },
    *hidden_chasm(g, p) {
      const mounts = p.followers.filter((f) => MOUNTS.includes(kindOf(f.id)));
      if (yield* g.fetchSave(p, `失去 ${mounts.length} 名坐骑随从`, lossWorth(mounts))) return;
      for (const f of [...p.followers]) if (MOUNTS.includes(kindOf(f.id))) {
        // 原文 “are killed”：按杀死随从结算（牧师、女武神可以阻止）
        if (!(yield* g.killFollower(p, f, '隐秘裂隙'))) g.log(`【${cardName(f.id)}】掉进了裂隙`, { kind: 'loss', seat: p.seat });
      }
      yield* g.fixObjects(p);
    },
    *highland_raiders(g, p) {
      const taken = p.followers.filter((f) => !f.raised && !f.charmed && f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist');
      for (const f of p.followers) if ((f.raised || f.charmed) && !taken.includes(f)) g.discard(f);
      p.followers = p.followers.filter((f) => f.id === 'cursed_by_a_hag' || f.id === 'poltergeist');
      for (const f of taken) {
        f.jailed = true;
        g.s.spaces[RIDGEWAY].cards.push(f);
      }
      if (taken.length) g.log(`${taken.map((f) => `【${cardName(f.id)}】`).join('、')}被掳到了山脊道`, { kind: 'loss', seat: p.seat });
      yield* g.fixObjects(p);
      yield* g.fixSpells(p);
    },
    *rumour_of_riches(g, p) {
      const [d] = yield* g.roll(p, 1, '财富传闻', {});
      const to = ['', RUINED_MINE, MOUNTAIN_PASS, LOST_CITY, OASIS, HIGHLAND_GATE, WATERFALL][d];
      g.s.spaces[to].gold += 3;
      g.log(`传说${spaceName(to)}藏着 3 金币`, { kind: 'warn', space: to });
    },
    *tumbling_boulder(g, p) {
      const [d] = yield* g.roll(p, 1, '滚石', { rate: (x) => (x[0] === 1 ? -1 : 0.5) });
      if (d === 1) return void (yield* g.loseLife(p, 1, '滚石'));
      yield* rollingHazard(g, p, 6, '滚石', function* (q) {
        yield* g.loseLife(q, 1, '滚石');
      });
    },
    *volcanic_eruption(g, p) {
      const region = regionOf(p.space);
      for (const [id, st] of Object.entries(g.s.spaces)) {
        if (SPACE[id].region !== region) continue;
        for (const c of st.cards.filter((x) => !x.jailed && ['adventure', 'highland', 'dungeon', 'city'].includes(CARD[x.id]?.deck))) {
          const d = g.d6();
          if (d <= 3) {
            st.cards = st.cards.filter((x) => x !== c);
            g.discard(c);
            g.log(`熔岩冲走了${spaceName(id)}的【${cardName(c.id)}】`, { dice: [d] });
          }
        }
      }
    },
    *landslide(g, p) {
      const trails = Object.entries(g.s.spaces).filter(([, st]) => st.cards.some((c) => c.id === 'mountain_trail')).map(([id]) => id);
      const to = yield* pickSpace(g, p, [HIGHLAND_ENTRANCE, ...trails.filter((x) => x !== p.space)], '山崩：移到高地入口，还是哪条山路？');
      g.moveTo(p, to, '随山崩滑');
      throw new Moved(true);
    },
    *magic_gateway(g, p) {
      const cr = craft(g.s, p);
      const dice = yield* g.roll(p, 2, '魔法门户', { rate: (d) => (d[0] + d[1] <= cr ? 0.5 : -0.2) });
      if (dice[0] + dice[1] <= cr) {
        if (!(yield* g.yesNo(p.seat, '要避开传送门，还是主动踏进去？（去失落之城）', '避开', '踏进去', [0.4, 0]))) {
          g.moveTo(p, LOST_CITY, '穿过魔法门户');
          throw new Moved(true);
        }
        return;
      }
      g.moveTo(p, LOST_CITY, '被魔法门户传送');
      throw new Moved(true);
    },
  },

  // ---------------- 怪客 ----------------
  stranger: {
    *astrologer(g, p) {
      if (g.s.ext[`astro${p.seat}`]) return void g.log(`${p.name} 面前已经有一张占星师给的牌了`, { seat: p.seat });
      const deck = g.deckFor(p);
      const cards: CardInst[] = [];
      for (let i = 0; i < 3; i++) {
        const x = yield* g.drawCard(p, deck, i === 0);
        if (x) cards.push(x);
      }
      if (!cards.length) return;
      // 先把三张都记在面前，选完再弃（不让牌悬空）
      g.s.ext[`astro${p.seat}`] = cards.map((x) => x.id);
      const v = yield* g.ask(p.seat, 'choice', '占星师：留下哪 1 张？（面朝下，之后可以放回牌堆顶）', cards.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: CARD[x.id].type === 'enemy' ? -0.2 : 0.3 })));
      for (const x of cards) {
        if (String(x.uid) === v) g.s.ext[`astro${p.seat}`] = x.id;
        else g.discard(x);
      }
    },
    *cauldron_crone(g, p) {
      yield* sixTable(g, p, '坩埚老妪', function* (d) {
        if (d === 1) {
          g.toadify(p);
          throw new EndTurn('变成蟾蜍');
        }
        if (d <= 3) yield* g.loseLife(p, 4 - d, '坩埚老妪');
        else if (d <= 5) g.heal(p, d - 3);
        else g.heal(p);
      });
    },
    *cyclops(g, p, c) {
      const [d] = yield* g.roll(p, 1, '独眼巨人', { rate: (x) => (x[0] >= 5 ? 1 : -0.5) });
      if (d <= 2) {
        const list = p.followers.filter((f) => f.id !== 'cursed_by_a_hag');
        if (list.length) {
          const f = list[g.rand(list.length)];
          if (yield* g.fetchSave(p, `被独眼巨人杀死【${cardName(f.id)}】`, cardWorth(f))) return;
          if (!(yield* g.killFollower(p, f, '独眼巨人'))) g.log(`独眼巨人杀死了【${cardName(f.id)}】`, { kind: 'loss', seat: p.seat });
          yield* g.fixObjects(p);
        }
      } else if (d <= 4) {
        const list = p.objects.filter((o) => !protectedObj(o));
        if (list.length) {
          const o = list[g.rand(list.length)];
          if (yield* g.fetchSave(p, `被独眼巨人砸烂【${cardName(o.id)}】`, cardWorth(o))) return;
          dropCard(g, p, o);
          g.log(`独眼巨人砸烂了【${cardName(o.id)}】`, { kind: 'loss', seat: p.seat });
          yield* g.fixSpells(p);
        }
      } else discardHere(g, p, c);
    },
    *guru(g, p, c) {
      if (p.spells.length >= spellLimit(g.s, p) || !g.s.spellDiscard.length) return;
      discardHere(g, p, c);
      const ids = [...new Set(g.s.spellDiscard)];
      const v = yield* g.ask(p.seat, 'take', '上师：从法术弃牌堆里挑 1 个法术', ids.map((id) => ({ v: id, label: cardName(id), rate: 0.5 })));
      g.s.spellDiscard.splice(g.s.spellDiscard.indexOf(v), 1);
      p.spells.push(g.inst(v));
      g.s.spellDeck.push(...g.s.spellDiscard);
      g.s.spellDiscard = [];
      for (let i = g.s.spellDeck.length - 1; i > 0; i--) {
        const j = g.rand(i + 1);
        [g.s.spellDeck[i], g.s.spellDeck[j]] = [g.s.spellDeck[j], g.s.spellDeck[i]];
      }
      g.log(`${p.name} 从上师那里学到了【${cardName(v)}】`, { seat: p.seat });
    },
    *hermit_highland(g, p, c) {
      discardHere(g, p, c);
      const t = g.takeTalisman();
      if (t) yield* g.give(p, t);
      else g.log('隐士手里的护符已经没有了');
    },
    *leprechaun_stranger(g, p) {
      yield* sixTable(g, p, '矮妖', function* (d) {
        if (d === 1) {
          g.toadify(p);
          throw new EndTurn('变成蟾蜍');
        }
        if (d === 2) g.loseGold(p, p.gold);
        else if (d === 3) g.loseGold(p, 1);
        else if (d <= 5) g.gainGold(p, d - 3);
        else g.gainGold(p, g.d6());
      });
    },
    *luck_fairy(g, p) {
      yield* sixTable(g, p, '幸运仙子', function* (d) {
        if (d === 1) {
          g.toadify(p);
          throw new EndTurn('变成蟾蜍');
        }
        if (d <= 3 && (yield* g.fetchSave(p, d === 2 ? '失去全部命运' : '失去 1 点命运', d === 2 ? p.fate : Math.min(1, p.fate)))) return;
        if (d === 2) p.fate = 0;
        else if (d === 3) p.fate = Math.max(0, p.fate - 1);
        else if (d <= 5) g.replenishFate(p, d - 3);
        else g.replenishFate(p);
      });
    },
    *prospector(g, p, c) {
      const gems = p.objects.filter((o) => HIGHLAND_GEMS[kindOf(o.id)]);
      if (!gems.length) return;
      let sold = 0;
      for (;;) {
        const left = p.objects.filter((o) => HIGHLAND_GEMS[kindOf(o.id)]);
        if (!left.length) break;
        const v = yield* g.ask(p.seat, 'choice', '探矿者：卖哪颗宝石？', [{ v: 'done', label: '不卖了', rate: 0 }, ...left.map((o) => ({ v: String(o.uid), label: `卖掉【${cardName(o.id)}】（${HIGHLAND_GEMS[kindOf(o.id)]} 金币）`, rate: 0.6 }))]);
        if (v === 'done') break;
        const o = left.find((x) => String(x.uid) === v)!;
        dropCard(g, p, o);
        g.gainGold(p, HIGHLAND_GEMS[kindOf(o.id)]);
        sold++;
      }
      if (sold) discardHere(g, p, c);
    },
    *sage_owl(g, p) {
      g.s.ext[`upTo${p.seat}`] = true;
      g.log(`${p.name} 下次移动可以少走，走 1 格到掷出的点数之间都行`, { seat: p.seat });
    },
    *spellweaver(g, p) {
      const cards: CardInst[] = [];
      for (let i = 0; i < 3; i++) {
        const x = g.drawSpellCard();
        if (x) cards.push(x);
      }
      if (!cards.length) return;
      // 先放进手里再选（不让牌悬空）
      p.spells.push(...cards);
      const room = p.spells.length - cards.length < spellLimit(g.s, p);
      const v = room ? yield* g.ask(p.seat, 'take', '织法者：留下哪个法术？', cards.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: 0.5 }))) : '';
      for (const x of cards) if (String(x.uid) !== v) {
        p.spells = p.spells.filter((y) => y !== x);
        g.discard(x);
      }
    },
    *tracker(g, p) {
      g.s.ext[`tracker${p.seat}`] = true;
      g.log(`${p.name} 下回合可以直接走到本区域任意一个敌人那里`, { seat: p.seat });
    },
  },

  // ---------------- 地点 ----------------
  place: {
    // 符文门（高地牌堆 / 冒险牌堆 / 林地牌堆的重印）：下一回合可以不正常移动，改为传送到另一张正面朝上的符文门或任意符文格；
    // 用过一次就弃掉。原牌 rune_gate 的效果在地下城包里（只记一个“可以传送”的标记），这里按卡面单独登记
    ...Object.fromEntries(RUNE_GATES.map((id) => [id, function* (g: Game, p: Player, c: CardInst) {
      g.s.ext[`hwRune${p.seat}`] = { turn: g.s.turn, uid: c.uid };
      g.log(`${p.name} 下回合可以传送到另一扇符文门或任意符文格`, { seat: p.seat });
    }])),
    *cave_highland(g, p, c) {
      const [d] = yield* g.roll(p, 1, '洞穴', { rate: (x) => [0, -0.8, -0.5, -0.4, 0.3, 0.5, 0.7][x[0]] });
      if (d === 1) {
        discardHere(g, p, c);
        yield* g.loseLife(p, 1, '塌方');
      } else if (d === 2) {
        const r = yield* fightCreature(g, p, { name: '洞穴巨魔', value: 6, psychic: false, art: 'cave_troll' }, {});
        if (r === 'lose' || r === 'tie') throw new EndTurn();
      } else if (d === 3) yield* missTurn(g, p, false);
      else g.gainGold(p, d - 3);
    },
    *eagles_nest(g, p, c) {
      const t = g.takeTalisman();
      if (!t) return;
      discardHere(g, p, c);
      yield* g.give(p, t);
    },
    *gong_of_war(g, p, c) {
      // 原文“任意区域”：内域、林地等也算；王冠上的角色和城市监狱里的不召（王冠不是区域，监狱里的人不能离开）
      const qs = g.others(p).filter((q) => regionOf(q.space) !== 'crown' && q.space !== 'c30');
      if (!qs.length) return;
      const v = yield* g.ask(p.seat, 'target', '战锣：要不要召来一名角色和你战斗？', [{ v: 'none', label: '不敲', rate: 0 }, ...qs.map((q) => ({ v: String(q.seat), label: `${q.name}（力量 ${strength(g.s, q, { battle: true })}）`, rate: (strength(g.s, p, { battle: true }) - strength(g.s, q, { battle: true })) / 4 }))]);
      if (v === 'none') return;
      const q = g.p(Number(v));
      discardHere(g, p, c);
      g.moveTo(q, p.space, '被战锣召');
      // “或在允许时灵能战斗”：与遭遇角色时可以发动灵能攻击的条件相同
      const psychic = (PSYCHIC_ATTACKERS.includes(p.char!) || (hasObj(p, 'crystal_sceptre') && magicUsable(g.s, {}, p))) && (yield* g.yesNo(p.seat, '要不要改用灵能战斗？', '灵能战斗', '普通战斗', [craft(g.s, p) > strength(g.s, p) ? 0.5 : -0.5, 0]));
      yield* characterBattle(g, p, q, psychic);
      throw new EndTurn();
    },
    *icy_path(g, p) {
      const [d] = yield* g.roll(p, 1, '冰封小径', { rate: (x) => [0, -0.6, -0.2, -0.2, 0.2, 0.2, 0.8][x[0]] });
      if (d === 1) yield* missTurn(g, p, false);
      else if (d <= 5) {
        g.moveTo(p, walk(p.space, 3, d <= 3 ? -1 : 1), '在冰上滑');
        throw new Moved(true);
      } else {
        g.s.extraTurns++;
        g.log(`${p.name} 这回合结束后再来一个回合`, { kind: 'warn', seat: p.seat });
      }
    },
    *narrow_path(g, p) {
      const [d] = yield* g.roll(p, 1, '狭窄小径', { rate: (x) => (x[0] >= 3 ? 1 : -1) });
      let asked = false;
      let saved = false;
      for (const f of [...p.followers]) {
        const x = g.d6();
        if (x > 2 || saved) continue;
        // 生魂替身：第一名要跌下去、值得保的随从出现时问一次，免掉整个小径对随从的效果
        if (!asked && cardWorth(f) > 0) {
          asked = true;
          if (yield* g.fetchSave(p, '在狭窄小径上失去随从', cardWorth(f))) {
            saved = true;
            continue;
          }
        }
        if (!(yield* g.killFollower(p, f, '狭窄小径'))) g.log(`【${cardName(f.id)}】跌下了小径（掷出 ${x}）`, { kind: 'loss', seat: p.seat });
      }
      yield* g.fixObjects(p);
      if (d <= 2) yield* g.loseLife(p, 1, '跌落');
    },
    *pool_of_fortitude(g, p, c) {
      yield* pool(g, p, c, 'str');
    },
    *stream_of_knowledge(g, p, c) {
      yield* pool(g, p, c, 'craft');
    },
    *well_of_life(g, p, c) {
      yield* pool(g, p, c, 'fate');
    },
    *rock_face(g, p) {
      const sum = strength(g.s, p) + craft(g.s, p);
      const dice = yield* g.roll(p, 2, '攀爬岩壁', { rate: (d) => (d[0] + d[1] < sum ? 1 : -1) });
      if (dice[0] + dice[1] < sum) return void g.log(`${p.name} 成功攀上了岩壁`, { seat: p.seat });
      const fol = p.followers.filter((f) => f.id !== 'cursed_by_a_hag');
      if (fol.length && (yield* g.fetchSave(p, '失去 1 条生命或弃掉 1 名随从', Math.min(2, pickWorth(fol))))) return;
      const v = fol.length ? yield* g.ask(p.seat, 'choice', '岩壁：失去 1 条生命，还是弃掉 1 名随从？', [{ v: 'life', label: '失去 1 条生命', rate: -0.5 }, ...fol.map((f) => ({ v: String(f.uid), label: `弃掉【${cardName(f.id)}】`, rate: -0.3 }))]) : 'life';
      if (v === 'life') yield* g.loseLife(p, 1, '岩壁');
      else {
        yield* g.loseFollower(p, fol.find((f) => String(f.uid) === v)!, '岩壁');
        yield* g.fixObjects(p);
      }
    },
    *sky_haven(g, p) {
      for (;;) {
        const opts: Option[] = [{ v: 'done', label: '离开', rate: 0 }];
        if (p.gold > 0 && p.lives < lifeValue(p)) opts.push({ v: 'life', label: '花 1 金币恢复 1 条生命', rate: 0.5 });
        if (p.gold > 0 && p.fate < fateValue(p)) opts.push({ v: 'fate', label: '花 1 金币恢复 1 点命运', rate: 0.2 });
        if (opts.length === 1) return;
        const v = yield* g.ask(p.seat, 'buy', '云端憩所：花金币休整', opts);
        if (v === 'done') return;
        g.loseGold(p, 1);
        if (v === 'life') g.heal(p, 1);
        else g.replenishFate(p, 1);
      }
    },
    *mountain_trail(g, p) {
      g.s.ext[`trail${p.seat}`] = true;
      g.log(`${p.name} 下回合可以改为直接走到高地入口`, { seat: p.seat });
    },
  },

  // ---------------- 法术 ----------------
  spell: {
    lightning_bolt: {
      when: ['other'],
      rate: 0.1,
      *castOn(g, p, t) {
        g.log(`${t.name} 被闪电击晕，本回合什么都不能做`, { kind: 'warn', seat: t.seat });
        return true;
      },
    },
    mind_steal: {
      when: ['start', 'other'],
      usable: (g, p, t) => (t && 'seat' in t ? (t as Player).spells.length > 0 : g.others(p).some((q) => q.spells.length)),
      rate: 0.3,
      *cast(g, p) {
        const qs = g.others(p).filter((q) => q.spells.length);
        if (!qs.length) return;
        const t = g.p(Number(yield* g.ask(p.seat, 'target', '窃心术：选一个目标', qs.map((q) => ({ v: String(q.seat), label: `${q.name}（${q.spells.length} 个法术）` })))));
        yield* stealSpell(g, p, t);
      },
      *castOn(g, p, t) {
        yield* stealSpell(g, p, t);
      },
    },
    soul_shatter: {
      when: ['battle'],
      target: true,
      // 原文“即将与之灵能战斗时”：对角色也只能在灵能战斗前施放
      psychicOnly: true,
      rate: 0.6,
      *battle(g, p, c, foe) {
        if ('seat' in foe) {
          yield* g.loseLife(foe as Player, 2, '碎魂术');
          return { result: 'tie' };
        }
        if (!(foe as Foe).psychic || (foe as Foe).inner) return;
        g.log(`${(foe as Foe).name}的灵魂被击碎了`, { kind: 'warn', seat: p.seat });
        return { result: 'win' };
      },
      usable: (g, p, t) => !!t && (('seat' in t) || ((t as Foe).psychic && !(t as Foe).inner)),
    },
    simulacrum: {
      when: ['battle'],
      rate: 0.3,
      *battle(g, p) {
        g.s.ext[`simulacrum${p.seat}`] = g.s.turn;
        return { extra: 0 };
      },
    },
    // 鹰眼术：掷完移动骰后才施放，见 moveRoll 钩子（不在回合开始的菜单里出现）
    eyes_of_the_hawk: {
      when: [],
      rate: 0.05,
    },
  },

  // ---------------- 钩子 ----------------
  hooks: [
    {
      *setup(g) {
        if (!g.s.options.packs.includes('highland')) return;
        for (const d of ['highland', 'relic']) {
          const list = g.s.decks[d];
          if (!list) continue;
          for (let i = list.length - 1; i > 0; i--) {
            const j = g.rand(i + 1);
            [list[i], list[j]] = [list[j], list[i]];
          }
        }
      },
      *moveOverride(g, p) {
        // 山口：下回合掷骰决定能否离开
        if (g.s.ext[`pass${p.seat}`]) {
          delete g.s.ext[`pass${p.seat}`];
          if (p.space === MOUNTAIN_PASS) {
            const [d] = yield* g.roll(p, 1, '山口', { rate: (x) => (x[0] >= 4 ? 1 : -0.5) });
            if (d <= 3) {
              g.log(`${p.name} 翻不过山口，要再遭遇这一格`, { seat: p.seat });
              return true;
            }
            if (d === 6) {
              g.moveTo(p, LOST_CITY, '翻过山口找到了');
              return true;
            }
          }
        }
        // 失落之城迷路：掷出 4–6 才能照常移动
        if (g.s.ext[`lost${p.seat}`]) {
          if (p.space !== LOST_CITY) delete g.s.ext[`lost${p.seat}`];
          else {
            const [d] = yield* g.roll(p, 1, '在失落之城找路', { rate: (x) => (x[0] >= 4 ? 1 : -1) });
            if (d < 4) {
              g.log(`${p.name} 仍然困在失落之城`, { seat: p.seat });
              return false;
            }
            delete g.s.ext[`lost${p.seat}`];
          }
        }
        return null;
      },
      *spaceVisit(g, p, kind) {
        if (kind === 'mountain_pass') g.s.ext[`pass${p.seat}`] = true;
      },
      drawBase(g, p) {
        // 绝壁 / 山口：不论已有几张都抽 1 张
        const k = SPACE[p.space]?.kind;
        return k === 'precipice' || k === 'mountain_pass' ? 1 : null;
      },
      // 占星师：任意角色的回合开始时（自己的回合开始菜单、别人回合开始的打断窗口），可以把面前的牌放回牌堆顶
      anyTime(g, p, a) {
        const id = g.s.ext[`astro${p.seat}`];
        if (typeof id !== 'string' || (a.at !== 'start' && a.at !== 'other')) return [];
        return [{ v: 'any:astrologer:top', label: `把占星师给的【${cardName(id)}】放回牌堆顶`, rate: -0.4 }];
      },
      *anyTimeAction(g, p, v) {
        if (v !== 'any:astrologer:top') return false;
        const id = g.s.ext[`astro${p.seat}`] as string;
        delete g.s.ext[`astro${p.seat}`];
        const deck = CARD[id].deck;
        if (deck === 'adventure') g.s.adventure.push(id);
        else if (deck === 'dungeon') g.s.dungeonDeck.push(id);
        else (g.s.decks[deck] ??= []).push(id);
        g.log(`${p.name} 把占星师给的牌放回了牌堆顶`, { seat: p.seat });
        return true;
      },
      // 恐翼（H10）：原文“可以掷 2 颗骰相加”——掷移动骰之前问要不要掷 2 颗（AI 一般都掷，想少走几步时不掷）
      *beforeRoll(g, p, n, why) {
        if (why !== '移动' || p.seat !== g.s.active || !hasFol(p, 'dreadwing') || g.s.ext[`weighted${p.seat}`] === g.s.turn) return;
        if (yield* g.yesNo(p.seat, '恐翼：这次掷 2 颗骰、按两颗之和移动吗？（掷出对子还可以改为传送）', '掷 2 颗', '只掷 1 颗', [0.2, 0], { resp: { src: 'dreadwing', def: 'yes', stakes: 'blind' } })) g.s.ext[`dreadwing${p.seat}`] = g.s.turn;
      },
      // 法术石：石头上的法术视为由持有者施放，按各法术自己的时机施放（魔法物品不能用时不能用）
      heldSpells(g, p) {
        return magicUsable(g.s, {}, p) ? p.objects.filter((o) => o.id === 'spellstone').flatMap((o) => o.on ?? []) : [];
      },
      useHeldSpell(g, p, c) {
        const o = p.objects.find((x) => x.id === 'spellstone' && x.on?.includes(c));
        if (!o) return false;
        o.on = o.on!.filter((x) => x !== c);
        if (!o.on.length) {
          dropCard(g, p, o);
          g.log('法术石碎裂了', { seat: p.seat });
        }
        return true;
      },
      // 高地人（H10）：停在丘陵时可以多抽 1 张（格上已有 1 张时也可以再抽 1 张），抽了就都要遭遇
      *mayDrawMore(g, p) {
        if (!isChar(p, 'highlander') || SPACE[p.space]?.kind !== 'hills') return 0;
        const ok = yield* g.yesNo(p.seat, '高地人：在丘陵要不要多抽 1 张？（两张都要遭遇）', '多抽 1 张', '不用', [p.lives >= 3 ? 0.2 : -0.1, 0], { resp: { src: 'char:highlander', stakes: 'blind' } });
        return ok ? 1 : 0;
      },
      *turnStart(g, p) {
        // 小仙子：始终至少有 2 个法术
        if (isChar(p, 'sprite') && p.spells.length < 2) yield* g.gainSpell(p, 2 - p.spells.length);
      },
      *turnEnd(g, p) {
        // 绝壁：回合结束时弃掉格上剩下的牌
        if (SPACE[p.space]?.kind === 'precipice') {
          const st = g.s.spaces[p.space];
          for (const c of st.cards.filter((x) => !x.jailed)) {
            st.cards = st.cards.filter((x) => x !== c);
            g.discard(c);
          }
        }
        delete g.s.ext[`charge${p.seat}`];
        // 符文门只管“下一回合”：那一回合结束还没用就作废
        const rune = g.s.ext[`hwRune${p.seat}`] as { turn: number } | undefined;
        if (rune && rune.turn !== g.s.turn && g.s.active === p.seat) delete g.s.ext[`hwRune${p.seat}`];
      },
      turnMenu(g, p) {
        const opts: Option[] = [];
        const rune = g.s.ext[`hwRune${p.seat}`] as { turn: number } | undefined;
        if (rune && rune.turn !== g.s.turn && runeTargets(g, p).length) opts.push({ v: 'hl:rune', label: '穿过符文门传送', hint: '到另一扇符文门或任意符文格', rate: 0.1 });
        if (g.s.ext[`tracker${p.seat}`] && nearestEnemiesAll(g, p).length) opts.push({ v: 'hl:tracker', label: '用追踪者：直接走到本区域的一个敌人那里', rate: 0.1 });
        if (g.s.ext[`trail${p.seat}`]) opts.push({ v: 'hl:trail', label: '沿山路走到高地入口', rate: 0.2 });
        for (const o of p.objects) {
          const k = kindOf(o.id);
          if (k === 'treasure_chest_highland') opts.push({ v: 'hl:chest:' + o.uid, label: '打开宝箱', rate: 0.6 });
          if (k === 'treasure_map_highland' && SPACE[p.space].kind === 'crags') opts.push({ v: 'hl:map:' + o.uid, label: '弃掉【藏宝图】，换 2 金币', rate: 0.3 });
          if (k === 'arnkell' && regionSpaces(p.space).length) opts.push({ v: 'hl:arnkell:' + o.uid, label: '弃掉【阿恩凯尔】，传送到本区域任意一格（先抛下所有随从）', rate: -0.2 });
        }
        if (hasFol(p, 'vagabond') && p.gold >= 2) opts.push({ v: 'hl:vagabond', label: '付 2 金币打发流浪汉', rate: 0.3 });
        if (hasFol(p, 'wildlander')) opts.push({ v: 'hl:wild', label: '用荒野行者：不移动，直接遭遇所在的格子', rate: -0.2 });
        if (isChar(p, 'alchemist_char')) {
          if (p.objects.some((o) => !protectedObj(o))) opts.push({ v: 'hl:alch', label: '炼金：把物品炼成金币（物品 1、魔法物品 3）', rate: -0.4 });
          if (p.gold > 0 && (p.lives < lifeValue(p) || p.fate < fateValue(p) || p.spells.length < spellLimit(g.s, p))) opts.push({ v: 'hl:potion', label: '炼药：用金币换生命、命运或法术', rate: p.lives <= 2 ? 0.6 : 0.1 });
        }
        if (isChar(p, 'vampiress') && p.lives < lifeValue(p) && p.followers.some((f) => f.id !== 'cursed_by_a_hag')) opts.push({ v: 'hl:drain', label: '吸取随从的生命力（每名恢复 1 条生命）', rate: p.lives <= 2 ? 0.5 : -0.2 });
        return opts;
      },
      *turnAction(g, p, v) {
        if (!v.startsWith('hl:')) return false;
        const [, act, x] = v.split(':');
        const o = p.objects.find((z) => String(z.uid) === x);
        switch (act) {
          case 'rune': {
            const rune = g.s.ext[`hwRune${p.seat}`] as { uid: number };
            const spots = runeTargets(g, p);
            delete g.s.ext[`hwRune${p.seat}`];
            if (!spots.length) return true;
            // 用过的符文门消失，置入弃牌堆
            for (const [sp, st] of Object.entries(g.s.spaces)) {
              const gate = st.cards.find((z) => z.uid === rune.uid);
              if (gate) {
                removeAt(g, sp, gate);
                g.discard(gate, p);
              }
            }
            g.moveTo(p, yield* pickSpace(g, p, spots, '传送到哪一格？'), '穿过符文门，来');
            return 'land';
          }
          case 'tracker': {
            delete g.s.ext[`tracker${p.seat}`];
            const list = nearestEnemiesAll(g, p);
            const to = yield* pickSpace(g, p, [...new Set(list)], '走到哪个敌人那里？');
            g.moveTo(p, to, '追踪敌人，来');
            return 'land';
          }
          case 'trail':
            delete g.s.ext[`trail${p.seat}`];
            g.moveTo(p, HIGHLAND_ENTRANCE, '沿山路走');
            return 'land';
          case 'chest': {
            if (!o) return true;
            dropCard(g, p, o);
            const [d] = yield* g.roll(p, 1, '宝箱', { rate: (z) => z[0] / 6 });
            let n = d;
            if (p.objects.some((z) => kindOf(z.id) === 'treasure_map_highland')) n += g.d6();
            g.gainGold(p, n);
            return true;
          }
          case 'map':
            if (o) {
              dropCard(g, p, o);
              g.gainGold(p, 2);
            }
            return true;
          case 'arnkell': {
            if (!o) return true;
            for (const f of [...p.followers]) if (f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist') g.ditch(p, f);
            dropCard(g, p, o);
            const to = yield* pickSpace(g, p, regionSpaces(p.space).filter((s) => s !== p.space), '阿恩凯尔：乘风到哪里？');
            g.moveTo(p, to, '乘风');
            return 'land';
          }
          case 'vagabond': {
            const f = p.followers.find((z) => z.id === 'vagabond');
            if (f) {
              g.loseGold(p, 2);
              yield* g.loseFollower(p, f, '流浪者');
            }
            return true;
          }
          case 'wild': {
            const f = p.followers.find((z) => z.id === 'wildlander');
            if (f) yield* g.loseFollower(p, f, '荒野向导');
            return 'land';
          }
          case 'alch': {
            for (;;) {
              // 活人偶只能在城市的炼金术士那里卖掉（B14）
              const list = p.objects.filter((z) => !protectedObj(z) && z.id !== 'living_doll');
              if (!list.length) break;
              const pick = yield* g.ask(p.seat, 'choice', '炼金：把哪件物品炼成金币？', [{ v: 'done', label: '不炼了', rate: 0 }, ...list.map((z) => ({ v: String(z.uid), label: `炼掉【${cardName(z.id)}】（${CARD[z.id].type === 'magic' ? 3 : 1} 金币）`, rate: kindOf(z.id) === 'talisman' ? -1 : -0.3 }))]);
              if (pick === 'done') break;
              const z = list.find((w) => String(w.uid) === pick)!;
              dropCard(g, p, z);
              g.gainGold(p, CARD[z.id].type === 'magic' ? 3 : 1);
            }
            yield* g.fixSpells(p);
            return true;
          }
          case 'potion': {
            for (;;) {
              const opts: Option[] = [{ v: 'done', label: '完成', rate: 0 }];
              if (p.gold <= 0) break;
              if (p.lives < lifeValue(p)) opts.push({ v: 'life', label: '花 1 金币恢复 1 条生命', rate: 0.5 });
              if (p.fate < fateValue(p)) opts.push({ v: 'fate', label: '花 1 金币恢复 1 点命运', rate: 0.2 });
              if (p.spells.length < spellLimit(g.s, p)) opts.push({ v: 'spell', label: '花 1 金币获得 1 个法术', rate: 0.4 });
              if (opts.length === 1) break;
              const pick = yield* g.ask(p.seat, 'choice', '炼药：用金币换什么？', opts);
              if (pick === 'done') break;
              g.loseGold(p, 1);
              if (pick === 'life') g.heal(p, 1);
              else if (pick === 'fate') g.replenishFate(p, 1);
              else yield* g.gainSpell(p, 1);
            }
            return true;
          }
          case 'drain': {
            for (;;) {
              const list = p.followers.filter((f) => f.id !== 'cursed_by_a_hag');
              if (!list.length || p.lives >= lifeValue(p)) break;
              const pick = yield* g.ask(p.seat, 'choice', '吸取哪名随从的生命力？', [{ v: 'done', label: '不吸了', rate: 0 }, ...list.map((f) => ({ v: String(f.uid), label: `吸干【${cardName(f.id)}】`, rate: p.lives <= 2 ? 0.5 : -0.3 }))]);
              if (pick === 'done') break;
              yield* g.loseFollower(p, list.find((f) => String(f.uid) === pick)!, '吸取生命力');
              g.heal(p, 1);
            }
            yield* g.fixObjects(p);
            return true;
          }
        }
        return true;
      },
      // 旅人：在峭壁选择掷骰时，可以把点数至多加 2
      *adjustRoll(g, p, dice, why, rate) {
        if (why !== '峭壁' || !hasFol(p, 'wayfarer') || dice.length !== 1 || dice[0] >= 6) return;
        const d = dice[0];
        const opts: Option[] = [0, 1, 2].filter((k) => d + k <= 6).map((k) => ({ v: String(k), label: k ? `+${k}（${d + k}）` : `保持 ${d}`, rate: (rate ? rate([d + k]) : 0) + k * 0.01 }));
        const k = Number(yield* g.ask(p.seat, 'choice', `峭壁掷出 ${d}：旅人可以帮你把点数至多加 2`, opts, { resp: { def: '0', src: 'wayfarer' } }));
        if (k > 0) {
          dice[0] = d + k;
          g.log(`旅人：点数加 ${k}（${dice[0]}）`, { seat: p.seat });
        }
      },
      *moveRoll(g, p, steps, first) {
        if (first && hasFol(p, 'trailblazer') && inHighland(p.space)) {
          const d2 = g.d6();
          g.log(`开路者：另一颗骰掷出 ${d2}`, { kind: 'roll', dice: [d2], seat: p.seat });
          if (d2 !== steps) steps = Number(yield* g.ask(p.seat, 'choice', '开路者：用哪个点数？', [steps, d2].map((n) => ({ v: String(n), label: `${n} 格` })), { resp: { def: String(steps), src: 'trailblazer', stakes: 'blind' } }));
        }
        // 恐翼：掷移动骰之前选了掷 2 颗（见 beforeRoll）才再掷 1 颗
        const wing = g.s.ext[`dreadwing${p.seat}`] === g.s.turn;
        if (first) delete g.s.ext[`dreadwing${p.seat}`];
        if (first && wing && hasFol(p, 'dreadwing')) {
          const d2 = g.d6();
          g.log(`恐翼：再掷出 ${d2}`, { kind: 'roll', dice: [d2], seat: p.seat });
          if (d2 === steps && regionSpaces(p.space).length && (yield* g.yesNo(p.seat, '恐翼：掷出了对子，要不要改为传送到本区域任意一格？', '传送', `走 ${steps + d2} 格`, [0.2, 0], { resp: { src: 'dreadwing' } }))) {
            const to = yield* pickSpace(g, p, regionSpaces(p.space).filter((s) => s !== p.space), '恐翼带你飞到哪一格？');
            g.moveTo(p, to, '乘恐翼飞');
            return 'land';
          }
          steps += d2;
        }
        // 流浪汉：移动骰掷出 1 回合结束（看掷出的点数，先于手杖 +1）
        if (steps === 1 && hasFol(p, 'vagabond')) {
          g.log(`流浪汉拖住了 ${p.name}，回合结束`, { seat: p.seat });
          throw new EndTurn('流浪汉');
        }
        // 手杖：原文没有上限，6 也可以加到 7
        if (first && hasObj(p, 'walking_stick') && (yield* g.yesNo(p.seat, `手杖：要不要把移动点数 ${steps} 加 1？`, '+1', '不用', [0.1, 0], { resp: { src: 'walking_stick' } }))) steps++;
        // AI 用：少走 k 格能停到有物品的格子
        const objAt = (k: number) => destinations(p.space, k, false, barriers(g), g.s.options.packs, undefined, false, mustStop(g, p)).some((d) => !d.portal && hasObjects(g, d.space));
        // 鹰眼术：原文是“掷完移动骰后对自己施放”
        const hawk = g.castable(p, 'eyes_of_the_hawk');
        if (hawk && steps > 1 && !g.s.ext[`upTo${p.seat}`] && canCastNow(g, p)) {
          const worth = Array.from({ length: steps - 1 }, (_, i) => i + 1).some(objAt);
          if ((yield* g.yesNo(p.seat, `掷出 ${steps}：要不要施放【鹰眼术】，改走 1–${steps} 格中的任意格数？`, '施放', '不用', [worth ? 0.3 : -0.2, 0], { resp: { src: 'eyes_of_the_hawk' } })) && (yield* castSpell(g, p, hawk))) g.s.ext[`upTo${p.seat}`] = true;
        }
        // 智慧猫头鹰 / 鹰眼术：可以少走
        if (g.s.ext[`upTo${p.seat}`]) {
          delete g.s.ext[`upTo${p.seat}`];
          const n = Number(yield* g.ask(p.seat, 'choice', `这次移动走几格？（最多 ${steps} 格）`, Array.from({ length: steps }, (_, i) => ({ v: String(steps - i), label: `${steps - i} 格`, rate: i === 0 ? 0.05 : objAt(steps - i) ? 0.3 : 0 }))));
          steps = n;
        }
        return steps;
      },
      fightMenu(g, p, psychic, vs, tags) {
        const opts: Option[] = [];
        const foe = vs && !('seat' in vs) ? (vs as Foe) : null;
        if (!psychic && isChar(p, 'highlander') && !tags.includes('charge')) opts.push({ v: 'hl:charge', label: '冲锋（攻击 +2，失去下一回合）', rate: 0 });
        if (!psychic && isChar(p, 'rogue') && foe && (foe.cards?.length ?? 0) > 1 && !tags.includes('rogue')) opts.push({ v: 'hl:rogue', label: '以寡敌众：掷 1 颗骰加到攻击点数上', rate: 0.6 });
        if (!psychic && hasObj(p, 'dragons_teeth') && !tags.includes('teeth')) opts.push({ v: 'hl:teeth', label: '弃掉【龙牙】，掷 1 颗骰加到攻击点数上', rate: 0.2, uses: 'object' });
        const giant = p.followers.find((f) => f.id === 'friendly_giant');
        if (giant && !tags.includes('giant') && !(foe?.inner)) opts.push({ v: 'hl:giant', label: `让友善巨人替你战斗（${psychic ? '智力 3' : '力量 6'}）`, rate: psychic ? -0.3 : 0.1, uses: 'follower' });
        return opts;
      },
      *fightAction(g, p, v, psychic, vs, tags) {
        switch (v) {
          case 'hl:charge':
            tags.push('charge');
            p.miss++;
            g.log(`${p.name} 发起冲锋！`, { seat: p.seat });
            return { extra: 2 };
          case 'hl:rogue': {
            tags.push('rogue');
            const d = g.d6();
            g.log(`无赖：+${d}`, { kind: 'roll', dice: [d], seat: p.seat });
            return { extra: d };
          }
          case 'hl:teeth': {
            tags.push('teeth');
            const o = p.objects.find((x) => x.id === 'dragons_teeth');
            if (o) dropCard(g, p, o);
            const d = g.d6();
            g.log(`龙牙：+${d}`, { kind: 'roll', dice: [d], seat: p.seat });
            return { extra: d };
          }
          case 'hl:giant': {
            tags.push('giant');
            const f = p.followers.find((x) => x.id === 'friendly_giant')!;
            return { proxy: psychic ? 3 : 6, proxyCard: f };
          }
        }
        return null;
      },
      fightBonus(g, p, psychic, vs) {
        let n = 0;
        if (!psychic && isChar(p, 'valkyrie')) n += 1;
        // 雷霆战锤：同时对付多个敌人时改为 +3（基础 +1 已计入）
        if (!psychic && hasObj(p, 'lightning_hammer') && vs && !('seat' in vs) && ((vs as Foe).cards?.length ?? 0) > 1 && !banned(foeRule(vs), 'weapon')) n += 2;
        return n;
      },
      *fightResult(g, p, result, psychic) {
        // 法术剑：用它在灵能战斗中获胜，随后让对方失去生命（杀死敌人）时得 1 个法术
        if (result === 'win' && psychic && hasObj(p, 'spellsword') && magicUsable(g.s, {}, p)) g.s.ext[`spellsword${p.seat}`] = g.s.turn;
        else delete g.s.ext[`spellsword${p.seat}`];
        // 幻身术只管施放后的这一场：结果出来就失效（赢了也不留到本回合下一场）
        if (g.s.ext[`simulacrum${p.seat}`] === g.s.turn) {
          delete g.s.ext[`simulacrum${p.seat}`];
          if (result === 'lose') {
            g.log(`幻身替 ${p.name} 挡下了这次失败，改为平手`, { seat: p.seat });
            return 'tie';
          }
        }
        // 寻宝人：战斗或灵能战斗落败就离开
        const th = result === 'lose' ? p.followers.find((f) => kindOf(f.id) === 'treasure_hunter') : undefined;
        if (th) {
          g.log(`寻宝人见 ${p.name} 输了，离开了`, { seat: p.seat });
          yield* g.loseFollower(p, th, '寻宝人离开');
        }
        return result;
      },
      *afterVictory(g, p, loser) {
        if (g.s.ext[`spellsword${p.seat}`] === g.s.turn) {
          delete g.s.ext[`spellsword${p.seat}`];
          if (p.spells.length < spellLimit(g.s, p)) {
            g.log('法术剑汲取了败者的力量', { seat: p.seat });
            yield* g.gainSpell(p, 1);
          }
        }
        if (loser && alive(loser) && !loser.shell && hasObj(p, 'ice_sceptre') && magicUsable(g.s, {}, p)) {
          loser.miss++;
          g.log(`${loser.name} 被冻住，失去下一回合`, { seat: loser.seat });
        }
      },
      pvpMenu(g, a, b) {
        const opts: Option[] = [];
        if (isChar(a, 'vampiress') && b.followers.some((f) => !f.raised && !f.charmed && f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist')) opts.push({ v: 'hl:takefol', label: `夺走 ${b.name} 的一名随从`, rate: 0.5 });
        return opts;
      },
      *pvpAction(g, a, b, v) {
        if (v !== 'hl:takefol') return false;
        const list = b.followers.filter((f) => !f.raised && !f.charmed && f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist');
        const pick = yield* g.ask(a.seat, 'target', '夺走哪名随从？', list.map((f) => ({ v: String(f.uid), label: cardName(f.id), rate: 0.5 })));
        yield* g.takeFrom(a, b, list.find((x) => String(x.uid) === pick)!, '夺走');
        return true;
      },
      *beforeFight(g, p, c) {
        const sub = CARD[c.id]?.sub;
        // 驯兽师驯服动物 / 龙之眼奴役龙：下一场战斗助战一次
        const tamer = sub === 'animal' ? p.followers.find((f) => f.id === 'beastmaster') : sub === 'dragon' ? p.objects.find((o) => o.id === 'dragons_eye') : undefined;
        if (tamer && (yield* g.yesNo(p.seat, `${sub === 'animal' ? '驯兽师：要不要驯服' : '龙之眼：要不要奴役'}【${cardName(c.id)}】，不攻击它？（下一场战斗 +${enemyValue(c)}）`, '收服', '攻击', [0.5, 0], { resp: { src: tamer.id } }))) {
          removeAt(g, p.space, c);
          c.bound = 'str';
          p.followers.push(c);
          yield* g.discardOwn(p, tamer, cardName(tamer.id));
          g.log(`${p.name} 收服了【${cardName(c.id)}】`, { seat: p.seat, card: c.id });
          return 'skip';
        }
      },
      *beforeResolve(g, p) {
        // 喜鹊：每当遭遇一个格子，格上的物品先于敌人拿取（遭遇编号视为 1）；不论这次有没有抽牌
        if (!hasFol(p, 'magpie')) return false;
        const st = g.s.spaces[p.space];
        const items = st.cards.filter((c) => (CARD[c.id]?.type === 'object' || CARD[c.id]?.type === 'magic') && !c.jailed && c.hiddenBy === undefined && !p.ditched.includes(c.uid));
        for (const c of items) {
          if (!(yield* g.yesNo(p.seat, `喜鹊：要不要先叼走【${cardName(c.id)}】？`, '拿', '不拿', [itemValue(g, p, c), 0], { resp: { src: 'magpie' } }))) continue;
          st.cards = st.cards.filter((x) => x !== c);
          yield* g.give(p, c);
        }
        return false;
      },
      *skipTurn(g, p) {
        const owl = p.followers.find((f) => f.id === 'horned_owl');
        if (!owl || !(yield* g.yesNo(p.seat, '你要失去回合了。要不要弃掉角鸮，取消这次损失？', '弃掉角鸮', '失去回合', [0.5, 0], { resp: { src: 'horned_owl' } }))) return false;
        yield* g.loseFollower(p, owl, '角鸮');
        return true;
      },
      *beforeReward(g, win, lose, psychic) {
        // 大混战：胜者必须让败者失去 1 条生命
        if (!g.s.ext.royale) return false;
        yield* g.loseLife(lose, 1, `败给 ${win.name}`, { armour: !psychic, fight: true, psychic });
        return true;
      },
      *onDeath(g, p) {
        delete g.s.ext[`lost${p.seat}`];
        delete g.s.ext[`pass${p.seat}`];
      },
      // 友善巨人：赢了要抛弃在所在格；打平就被杀死，回合立即结束
      *proxyResult(g, p, card, result) {
        if (kindOf(card.id) !== 'friendly_giant' || !p.followers.includes(card)) return;
        if (result === 'win') {
          g.log('友善巨人完成了任务', { seat: p.seat });
          g.ditch(p, card);
          return;
        }
        if (!(yield* g.killFollower(p, card, '友善巨人'))) g.log('友善巨人和对手打成平手，倒下了', { seat: p.seat });
        if (p.seat === g.s.active) throw new EndTurn('友善巨人倒下');
      },
      // 女武神：随从被杀死时可以让它复活（每名随从每回合一次）
      *followerKilled(g, p, f) {
        if (!isChar(p, 'valkyrie')) return false;
        const k = `valkyrie${p.seat}`;
        const used = g.s.ext[k] as { turn: number; uids: number[] } | undefined;
        if (used?.turn === g.s.turn && used.uids.includes(f.uid)) return false;
        if (!(yield* g.yesNo(p.seat, `女武神：要不要让【${cardName(f.id)}】复活，继续做你的随从？`, '复活', '让它离去', [NUISANCE.includes(kindOf(f.id)) ? -1 : 0.8, 0], { resp: { src: 'char:valkyrie' } }))) return false;
        g.s.ext[k] = { turn: g.s.turn, uids: [...(used?.turn === g.s.turn ? used.uids : []), f.uid] };
        g.log(`【${cardName(f.id)}】被女武神复活了`, { kind: 'gain', seat: p.seat, card: f.id });
        return true;
      },
      // 寻宝人：途经有物品的格子可以提前停下
      moreDests(g, p, steps) {
        if (!hasFol(p, 'treasure_hunter') || steps <= 1) return [];
        const out: Dest[] = [];
        for (let k = 1; k < steps; k++) {
          for (const d of destinations(p.space, k, false, barriers(g), g.s.options.packs, undefined, false, mustStop(g, p))) if (!d.portal && hasObjects(g, d.space)) out.push(d);
        }
        return out;
      },
      // 鞭风者：不能成为法术的目标
      spellBlocked(g, spell, t) {
        if (!ON_FOE.includes(kindOf(spell))) return false;
        const ids = 'uid' in t ? [t.id] : 'seat' in t ? [] : (t.cards ?? []).map((c) => c.id);
        return ids.some((id) => kindOf(id) === 'windlasher');
      },
      // 幸运石：牌上的命运可以代替支付
      spareFate(g, p) {
        if (!magicUsable(g.s, {}, p)) return 0;
        return p.objects.filter((o) => kindOf(o.id) === 'luckstone').reduce((a, o) => a + (o.n ?? 2), 0);
      },
      paySpareFate(g, p) {
        const o = magicUsable(g.s, {}, p) ? p.objects.find((x) => kindOf(x.id) === 'luckstone' && (x.n ?? 2) > 0) : undefined;
        if (!o) return false;
        o.n = (o.n ?? 2) - 1;
        g.log(`${p.name} 改从幸运石上弃掉 1 点命运（还剩 ${o.n}）`, { seat: p.seat });
        if (o.n <= 0) {
          dropCard(g, p, o);
          g.log('幸运石碎裂了', { seat: p.seat });
        }
        return true;
      },
    },
  ],
});

/** 本区域所有正面朝上敌人所在的格子（追踪者） */
function nearestEnemiesAll(g: Game, p: Player): string[] {
  const region = regionOf(p.space);
  return Object.entries(g.s.spaces).filter(([id, st]) => id !== p.space && SPACE[id].region === region && st.cards.some((c) => CARD[c.id]?.type === 'enemy' && !c.jailed)).map(([id]) => id);
}

function* stealSpell(g: Game, p: Player, t: Player): Gen {
  if (!t.spells.length) return;
  const v = yield* g.ask(p.seat, 'take', `窃心术：拿走 ${t.name} 的哪个法术？`, t.spells.map((c) => ({ v: String(c.uid), label: cardName(c.id), rate: 0.5 })));
  const c = t.spells.find((x) => String(x.uid) === v)!;
  t.spells = t.spells.filter((x) => x !== c);
  p.spells.push(c);
  g.log(`${p.name} 窃走了 ${t.name} 的一个法术`, { seat: p.seat });
  yield* g.fixSpells(p);
}

/** 鹰王结局：王冠上的连战 */
function* crownEagle(g: Game, p: Player): Gen {
  let lives = (g.s.ext.eagleLives as number | undefined) ?? 4;
  while (lives > 0 && alive(p)) {
    const st = strength(g.s, p, { battle: true });
    const cr = craft(g.s, p, { psychic: true });
    const psychic = (yield* g.ask(p.seat, 'choice', `鹰王（力量 12、智力 12，还剩 ${lives} 条生命）：用力量还是智力和它战斗？`, [
      { v: 'str', label: `战斗（你的力量 ${st}）`, rate: st / 12 },
      { v: 'craft', label: `灵能战斗（你的智力 ${cr}）`, rate: cr / 12 },
    ])) === 'craft';
    const r = yield* fightCreature(g, p, { name: '鹰王', value: 12, psychic, inner: true, art: 'eagle_king' }, { noEvade: true, noProxy: true });
    if (!alive(p)) return;
    if (r !== 'win') {
      g.s.ext.eagleLives = lives;
      g.moveTo(p, HIGHLAND_GATE, '被鹰王击退，跌落');
      throw new EndTurn('败给鹰王');
    }
    lives--;
    g.s.ext.eagleLives = lives;
    g.log(`鹰王失去 1 条生命，还剩 ${lives} 条`, { kind: 'warn', seat: p.seat });
  }
  if (lives <= 0) throw new GameOver(p.seat, '打掉了鹰王的最后 1 条生命');
}

/** 大混战：没有护符的出局，有护符的拉上王冠，然后车轮战到只剩一人 */
function* battleRoyale(g: Game, first: Player): Gen {
  if (!g.s.ext.royale) {
    g.s.ext.royale = true;
    for (const q of g.others(first)) {
      if (q.objects.some((o) => kindOf(o.id) === 'talisman')) g.moveTo(q, 'crown', '被拉上');
      else {
        q.out = true;
        g.log(`${q.name} 没有护符，出局`, { kind: 'warn', seat: q.seat });
      }
    }
    g.checkWin();
  }
  let atk: Player = first;
  let last: Player | null = null;
  for (let guard = 0; guard < 200; guard++) {
    const left: Player[] = g.living().filter((q) => q !== atk);
    if (!left.length) throw new GameOver(atk.seat, '大混战中最后一个站着的人');
    const pool: Player[] = left.length > 1 && last ? left.filter((q) => q !== last) : left;
    const t: Player = pool.length === 1 ? pool[0] : g.p(Number(yield* g.ask(atk.seat, 'target', '大混战：挑谁当对手？', pool.map((q) => ({ v: String(q.seat), label: `${q.name}（${q.lives} 条生命）`, rate: -strength(g.s, q, { battle: true }) / 10 })))));
    // 平局就再打一次，直到分出胜负（有人失去生命）
    // 结局原文：发起攻击的角色可以选择战斗或灵能战斗（被攻击方不能选）
    const edge = (craft(g.s, atk) - craft(g.s, t)) - (strength(g.s, atk, { battle: true }) - strength(g.s, t, { battle: true }));
    const psychic = (yield* g.yesNo(atk.seat, `大混战：和 ${t.name} 用哪种方式打？`, '灵能战斗', '战斗', [edge > 0 ? 0.5 : -0.2, 0])) === true;
    let loser: Player | null = null;
    for (let k = 0; k < 20 && !loser; k++) {
      const la = atk.lives;
      const lt = t.lives;
      yield* characterBattle(g, atk, t, psychic);
      if (!alive(t) || t.lives < lt) loser = t;
      else if (!alive(atk) || atk.lives < la) loser = atk;
    }
    if (!loser) loser = t;
    const winner: Player = loser === atk ? t : atk;
    last = loser;
    atk = winner;
  }
}

export { inHighland };
