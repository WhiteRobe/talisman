// 扩展包：冰霜之地（The Frostmarch）。三张替代结局、4 名角色和全部卡牌效果。任务判定见 encounter.ts。
import { CARD, MIDDLE, OUTER, RAFT_OPPOSITE, SPACES } from '../../data';
import { EndTurn, GameOver, Moved, type Game, type Gen, cardName, spaceName } from '../game';
import { alive, craft, craftValue, hasFol, hasObj, isChar, kindOf, lifeValue, regionOf, spellLimit, strength, timerSeat } from '../stats';
import type { CardInst, Option, Player } from '../types';
import { register } from '../registry';
import { fightCreature } from '../combat';
import { acceptQuest, keepTrophy, returnQuest, shop } from '../encounter';
import { missTurn } from '../effects';
import { pickSpace, regionSpaces } from '../turn';

const removeAt = (g: Game, space: string, c: CardInst) => {
  g.s.spaces[space].cards = g.s.spaces[space].cards.filter((x) => x !== c);
};
const ringOf = (space: string) => (space.startsWith('o') ? OUTER : space.startsWith('m') ? MIDDLE : null);
const clockwise = (space: string, n: number) => {
  const r = ringOf(space);
  return r ? r[(r.indexOf(space) + n + r.length) % r.length] : space;
};
/** 黑冰：角色这次移动的方向（1 顺时针，-1 逆时针）。只认本回合掷骰移动的起点，同一环才算 */
function iceDir(g: Game, p: Player): 1 | -1 {
  const r = ringOf(p.space);
  const from = g.s.ext.hopTurn === g.s.turn && g.s.active === p.seat ? (g.s.ext.hopFrom as string | undefined) : undefined;
  if (!r || !from || !r.includes(from) || from === p.space) return 1;
  const i = r.indexOf(p.space);
  return (r.indexOf(from) - i + r.length) % r.length <= r.length / 2 ? -1 : 1;
}
const allQuests = (p: Player) => [p.quest, ...(p.moreQuests ?? [])].filter(Boolean);
/** 弃掉角色的全部任务（放回任务牌堆重洗） */
function dropQuests(g: Game, p: Player, why: string) {
  for (const q of allQuests(p)) returnQuest(g, q!.id);
  if (allQuests(p).length) g.log(`${p.name} 的任务全部作废（${why}）`, { kind: 'loss', seat: p.seat });
  p.quest = null;
  p.moreQuests = [];
}
/** 从任务牌堆抽一张并接受 */
function* drawQuest(g: Game, p: Player): Gen {
  if (p.objects.some((o) => o.id === 'false_grail')) {
    g.log(`${p.name} 带着伪圣杯，不能接任务`, { seat: p.seat });
    return;
  }
  if (!g.s.quests.length) return;
  yield* acceptQuest(g, p, g.s.quests.pop()!, true);
}
/** 弃掉一件随机物品（丢在当前格） */
function ditchRandom(g: Game, p: Player, filter: (c: CardInst) => boolean, why: string) {
  const list = p.objects.filter(filter);
  if (!list.length) return;
  const o = list[g.rand(list.length)];
  g.ditch(p, o);
  g.log(`${p.name} 掉落了【${cardName(o.id)}】（${why}）`, { kind: 'loss', seat: p.seat });
}
/** 变成蟾蜍 n 回合 */
function toad(g: Game, p: Player, n: number) {
  g.toadify(p);
  p.toad = n;
}
/** 力量 / 技巧标记互换 */
function* swapStats(g: Game, p: Player, who: string): Gen {
  const opts: Option[] = [{ v: 'none', label: '不换', rate: 0 }];
  if (p.str) opts.push({ v: 'toCraft', label: `把 ${p.str} 点获得的力量全部换成技巧`, rate: -0.1 });
  if (p.craft) opts.push({ v: 'toStr', label: `把 ${p.craft} 点获得的技巧全部换成力量`, rate: 0.1 });
  const v = yield* g.ask(p.seat, 'choice', `${who}：要不要把获得的力量和技巧互换？`, opts);
  if (v === 'toCraft') {
    p.craft += p.str;
    p.str = 0;
  } else if (v === 'toStr') {
    p.str += p.craft;
    p.craft = 0;
    yield* g.fixSpells(p);
  }
}
/** 从购买牌堆免费挑一件（限定种类） */
function* freePurchase(g: Game, p: Player, subs: string[], who: string): Gen {
  const ids = Object.keys(g.s.purchase).filter((id) => g.s.purchase[id] > 0 && subs.includes(CARD[id].sub ?? ''));
  if (!ids.length) return;
  const v = yield* g.ask(p.seat, 'buy', `${who}：免费挑 1 件`, ids.map((id) => ({ v: id, label: cardName(id), rate: 0.5 })));
  const c = g.takePurchase(v);
  if (c) yield* g.give(p, c);
}
const iceQueenLives = (g: Game) => (g.s.ext.iceQueen as number | undefined) ?? 4;

register({
  // ---------------- 替代结局 ----------------
  ending: {
    end_crown_and_sceptre: {
      id: 'end_crown_and_sceptre', pack: 'frostmarch', name: '王冠与权杖',
      text: '独占王冠的角色，在每名角色的回合开始时自动施放谕令术（必定成功）；王冠上还有别人时，改为攻击对方。一旦有人登上王冠，所有人都不能再治疗或获得生命。其他人全部阵亡时，王冠上的角色获胜。',
      noHealing: (g) => g.s.crownReached,
      *turnStart(g) {
        const on = g.living().filter((q) => q.space === 'crown');
        if (on.length !== 1) return;
        const k = on[0];
        if (k.toad > 0) return;
        g.log(`${k.name} 手握权杖：谕令术自动生效！`, { kind: 'warn', seat: k.seat });
        for (const q of g.others(k)) yield* g.loseLife(q, 1, '谕令术');
      },
      *crownTurn() {
        // 回合开始时已经自动施放过了
        return true;
      },
    },
    end_ice_queen: {
      id: 'end_ice_queen', pack: 'frostmarch', name: '冰雪女王',
      text: '王冠上的角色必须和冰雪女王（力量 12、技巧 12、4 条生命）战斗：每赢一次，她失去 1 条生命，你接着再打；输了就失去 1 条生命并掷 1 颗骰（1–2 失去 2 回合，3–4 失去一回合，5–6 逃回危难平原）。打掉她最后 1 条生命的角色获胜。王冠上没人时，她会回满生命。',
      deathIsFinal: true,
      *turnStart(g) {
        if (!g.living().some((q) => q.space === 'crown') && iceQueenLives(g) < 4) {
          g.s.ext.iceQueen = 4;
          g.log('王冠上空无一人，冰雪女王恢复了全部生命');
        }
      },
      *crownArrive(g, p) {
        yield* iceQueenBattle(g, p);
      },
      *crownTurn(g, p) {
        yield* iceQueenBattle(g, p);
        return true;
      },
    },
    end_warlock_quests: {
      id: 'end_warlock_quests', pack: 'frostmarch', name: '术士任务', revealedOnly: true,
      text: '每名角色开局获得 4 个随机任务；完成的任务留着计数，完成第 4 个才拿奖励。第一个带着至少 4 个已完成任务登上谕令王冠的角色获胜。',
      deathIsFinal: true,
      *setup(g) {
        for (let i = g.s.quests.length - 1; i > 0; i--) {
          const j = g.rand(i + 1);
          [g.s.quests[i], g.s.quests[j]] = [g.s.quests[j], g.s.quests[i]];
        }
        for (const p of g.s.players) for (let k = 0; k < 4 && g.s.quests.length; k++) yield* acceptQuest(g, p, g.s.quests.pop()!, true);
      },
      crownReady: (g, p) => (p.questsDone ?? 0) >= 4,
      *crownArrive(g, p) {
        if ((p.questsDone ?? 0) >= 4) throw new GameOver(p.seat, '带着 4 个完成的任务登上谕令王冠');
        g.log(`${p.name} 只完成了 ${p.questsDone ?? 0} 个任务，还不能称王`, { seat: p.seat });
      },
      *crownTurn(g, p) {
        if ((p.questsDone ?? 0) >= 4) throw new GameOver(p.seat, '带着 4 个完成的任务登上谕令王冠');
        g.log(`${p.name} 的任务还没完成，只能等待`, { seat: p.seat });
        return true;
      },
    },
  },

  // ---------------- 事件 ----------------
  event: {
    *divine_protection(g, p) {
      g.s.ext.divineProtection = { seat: p.seat, left: 3 };
      g.log('接下来两轮，被生物打败不会失去生命', { kind: 'warn' });
    },
    *fate_bound(g) {
      for (const q of g.living()) q.fate = 0;
      g.log('所有角色失去了全部命运', { kind: 'warn' });
    },
    *howl_of_the_wendigo(g) {
      g.s.ext.wendigo = true;
      g.log('温迪戈的嚎叫：停在有其他角色的格子时必须攻击他，赢的一方必须让对方失去 1 条生命', { kind: 'warn' });
    },
    *planeswalker(g, p, c) {
      if (yield* g.yesNo(p.seat, '旅界者：要不要传送到外域或中域任意一格？', '传送', '不用', [0.1, 0])) {
        const spaces = [...OUTER, ...MIDDLE].filter((x) => x !== p.space);
        const to = yield* pickSpace(g, p, spaces, '传送到哪一格？');
        yield* planeswalk(g, c);
        g.moveTo(p, to, '被旅界者传送');
        throw new Moved(true);
      }
      yield* planeswalk(g, c);
    },
    *ragnarok(g) {
      for (const sp of SPACES) if (g.s.spaces[sp.id]) for (const c of [...g.s.spaces[sp.id].cards]) if (['enemy', 'place', 'stranger'].includes(CARD[c.id]?.type ?? '')) {
        removeAt(g, sp.id, c);
        g.discard(c);
      }
      g.log('诸神黄昏：所有敌人、地点和陌生人都消失了', { kind: 'warn' });
    },
    *snowdrifts(g, p, c, rest) {
      void c;
      for (const q of g.living().filter((x) => regionOf(x.space) === regionOf(p.space))) {
        const [d] = yield* g.roll(q, 1, '雪堆', { rate: (x) => (x[0] > craft(g.s, q) ? -1 : 1) });
        if (d > craft(g.s, q)) {
          yield* g.loseLife(q, 1, '雪堆');
          if (alive(q)) yield* missTurn(g, q, rest);
        }
      }
    },
    *ymirs_glow(g, p) {
      const order = [...g.s.players.slice(p.seat), ...g.s.players.slice(0, p.seat)].filter(alive);
      for (const q of order) yield* g.fillSpells(q);
    },
  },

  // ---------------- 敌人 ----------------
  enemy: {
    pack_of_wolves_f: { extraDie: true },
    eastern_dragon: {
      forceStat: (g, p) => (strength(g.s, p) < craft(g.s, p) ? 'str' : 'craft'),
      *onDefeat(g, p) {
        ditchRandom(g, p, (o) => CARD[o.id].type === 'magic', '东方龙');
      },
    },
    basilisk: { deadlyDoubles: true },
    sky_screecher: { autoLoseIf: (g, p, roll) => roll < craftValue(p) },
    yeti: {
      *before(g, p) {
        const [d] = yield* g.roll(p, 1, '躲开雪人的巨石', { rate: (x) => (x[0] < craft(g.s, p) ? 1 : -1) });
        if (d >= craft(g.s, p)) yield* g.loseLife(p, 1, '雪人的巨石');
      },
    },
    cryomancer: { *onDefeat(g, p) { p.miss++; g.log(`${p.name} 被冻住，失去下一回合`, { seat: p.seat }); } },
    chill_wraith: { *onDefeat(g, p) { p.miss++; g.log(`${p.name} 被冻住，失去下一回合`, { seat: p.seat }); } },
    medusa: {
      *replaceLoss(g, p) {
        p.miss += 2;
        g.log(`${p.name} 被美杜莎石化，失去接下来 2 个回合`, { kind: 'warn', seat: p.seat });
        return true;
      },
    },
    lich: {
      *onDefeat(g, p, c) {
        c.n = (c.n ?? 0) + 1;
        g.log('巫妖吸取了生命（牌上多了 1 个生命标记）', { seat: p.seat });
      },
      winCheck: (g, p, c) => {
        if (!c.n) return true;
        c.n--;
        g.log('巫妖失去 1 个生命标记，还没有死');
        return false;
      },
    },
    shiver_nymph: {
      *before(g, p, c) {
        if (craft(g.s, p) <= 2) return;
        const to = clockwise(p.space, 1);
        removeAt(g, p.space, c);
        g.s.spaces[to].cards.push(c);
        g.log(`寒颤仙子逃到了${spaceName(to)}`, { card: c.id });
        return 'skip';
      },
    },
    trickster: {
      *onDefeat(g, p) {
        ditchRandom(g, p, () => true, '诡术师');
      },
      *onKill(g, p, c) {
        p.trophies.push(c);
        const qs = g.others(p).filter((q) => regionOf(q.space) === regionOf(p.space) && q.objects.length);
        if (!qs.length) return;
        const opts: Option[] = [{ v: 'none', label: '不拿', rate: 0 }];
        for (const q of qs) for (const o of q.objects) opts.push({ v: `${q.seat}:${o.uid}`, label: `拿走 ${q.name} 的【${cardName(o.id)}】`, rate: kindOf(o.id) === 'talisman' ? 1 : 0.4 });
        const v = yield* g.ask(p.seat, 'take', '诡术师倒下了：要不要拿走本区域某个角色的 1 件物品？', opts);
        if (v === 'none') return;
        const [seat, uid] = v.split(':');
        const q = g.p(Number(seat));
        yield* g.takeFrom(p, q, q.objects.find((x) => String(x.uid) === uid)!);
      },
    },
    glory_seeker: {
      *onDefeat(g, p) {
        dropQuests(g, p, '逐荣者');
      },
      *onKill(g, p, c) {
        yield* keepTrophy(g, p, c, false);
        if (!p.quest && g.s.quests.length && (yield* g.yesNo(p.seat, '击败了逐荣者：要不要接一个术士任务？', '接受', '不接', [0.3, 0]))) yield* drawQuest(g, p);
      },
    },
  },

  // ---------------- 陌生人 ----------------
  stranger: {
    *centaur(g, p, c) {
      removeAt(g, p.space, c);
      g.discard(c);
      const [d] = yield* g.roll(p, 1, '半人马', { rate: (x) => (x[0] <= 2 ? -1 : x[0] <= 4 ? 0 : 1) });
      if (d <= 2) yield* g.loseLife(p, 1, '半人马');
      else if (d >= 5) {
        g.s.ext[`centaur${p.seat}`] = true;
        g.log(`半人马愿意帮 ${p.name}：可以替你赶走 1 个将要遭遇的敌人`, { seat: p.seat });
      }
    },
    *dwarf_smith(g, p, c) {
      removeAt(g, p.space, c);
      g.discard(c);
      yield* freePurchase(g, p, ['weapon', 'armour'], '矮人铁匠');
    },
    *goblin_sapper(g, p, c) {
      if (p.gold < 1) return;
      const targets = SPACES.filter((sp) => g.s.spaces[sp.id]?.cards.some((x) => x !== c && CARD[x.id]?.deck === 'adventure')).map((sp) => sp.id);
      if (!targets.length || !(yield* g.yesNo(p.seat, '哥布林工兵：要不要付 1 金币，让他去炸掉某一格的 1 张冒险牌？', '付 1 金币', '不付', [0, 0]))) return;
      p.gold--;
      const to = yield* pickSpace(g, p, targets, '派工兵去哪一格？');
      const list = g.s.spaces[to].cards.filter((x) => x !== c && CARD[x.id]?.deck === 'adventure');
      const v = yield* g.ask(p.seat, 'target', '炸掉哪张牌？', list.map((x) => ({ v: String(x.uid), label: cardName(x.id) })));
      const hit = list.find((x) => String(x.uid) === v)!;
      removeAt(g, to, hit);
      g.discard(hit);
      removeAt(g, p.space, c);
      g.s.spaces[to].cards.push(c);
      g.log(`工兵炸掉了${spaceName(to)}的【${cardName(hit.id)}】`, { seat: p.seat });
    },
    *lore_master(g, p, c) {
      const before = p.spells.length;
      yield* g.fillSpells(p);
      if (p.spells.length - before >= 3) {
        removeAt(g, p.space, c);
        g.discard(c);
        g.log('学识大师去寻找新的学徒了');
      }
    },
    *pedlar(g, p, c) {
      yield* shop(g, p, [['p_sword', 1], ['p_water_bottle', 1], ['p_axe', 2], ['p_raft', 1], ['p_helmet', 1], ['p_mule', 2], ['p_shield', 2]], '货郎');
      if (p.gold >= 2 && p.spells.length < spellLimit(g.s, p) && (yield* g.yesNo(p.seat, '货郎：要不要花 2 金币买 1 个法术？', '买', '不买', [0.2, 0]))) {
        p.gold -= 2;
        yield* g.gainSpell(p, 1);
      }
      const d = g.d6();
      const to = clockwise(p.space, d);
      removeAt(g, p.space, c);
      g.s.spaces[to].cards.push(c);
      g.log(`货郎挑着担子走了 ${d} 格，到了${spaceName(to)}`, { dice: [d] });
    },
    *pegasus(g, p, c) {
      removeAt(g, p.space, c);
      g.discard(c);
      const ring = regionSpaces(p.space);
      if (!ring.length || !(yield* g.yesNo(p.seat, '飞马：要不要让它载你去本区域任意一格？', '骑上飞马', '不用', [0.1, 0]))) return;
      const to = yield* pickSpace(g, p, ring.filter((x) => x !== p.space), '飞马带你去哪一格？');
      g.moveTo(p, to, '骑飞马');
      throw new Moved(true);
    },
    *talismonger(g, p) {
      const [d] = yield* g.roll(p, 1, '护符商', { rate: (x) => [0, -1, -0.5, -0.5, 0.5, 0.5, 1][x[0]] });
      if (d === 1) toad(g, p, 1);
      else if (d === 2) {
        if (p.toad) p.tStr = 0;
        else p.str = 0;
        g.log(`${p.name} 失去了所有获得的力量`, { kind: 'loss', seat: p.seat });
      } else if (d === 3) {
        if (p.toad) p.tCraft = 0;
        else p.craft = 0;
        g.log(`${p.name} 失去了所有获得的技巧`, { kind: 'loss', seat: p.seat });
        yield* g.fixSpells(p);
      } else if (d === 4) g.gainStr(p, 1);
      else if (d === 5) yield* g.gainCraft(p, 1);
      else {
        const t = g.takeTalisman();
        if (t) yield* g.give(p, t);
      }
    },
  },

  // ---------------- 地点 ----------------
  place: {
    *altar(g, p, c) {
      const [d] = yield* g.roll(p, 1, '祭坛祈祷', { rate: (x) => [0, -0.8, 0, 0.3, 0.4, 0.4, 0.8][x[0]] });
      if (d === 1) {
        const rest = g.s.spaces[p.space].cards.some((x) => x !== c && CARD[x.id].type === 'place');
        yield* missTurn(g, p, rest);
      } else if (d === 3) g.gainFate(p, 1);
      else if (d === 4) g.gainLife(p, 1);
      else if (d === 5) yield* g.gainSpell(p, 1);
      else if (d === 6) {
        g.s.extraTurns++;
        g.log(`${p.name} 马上再来一个回合`, { kind: 'warn', seat: p.seat });
      } else g.log('祈祷没有得到回应');
    },
    *arcane_archive(g, p) {
      const opts: Option[] = [{ v: 'none', label: '不买也不卖', rate: 0 }];
      if (p.spells.length) opts.push({ v: 'sell', label: '卖法术（每个 1 金币）', rate: -0.4 });
      if (p.gold >= 1 && p.spells.length < spellLimit(g.s, p)) opts.push({ v: 'buy', label: '花 1 金币买 1 个法术', rate: 0.4 });
      const v = yield* g.ask(p.seat, 'choice', '奥秘书库：买还是卖法术？', opts);
      if (v === 'buy') {
        p.gold--;
        yield* g.gainSpell(p, 1);
      } else if (v === 'sell') {
        for (;;) {
          if (!p.spells.length) break;
          const pick = yield* g.ask(p.seat, 'choice', '卖掉哪个法术？', [{ v: 'done', label: '不卖了', rate: 0 }, ...p.spells.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: -0.3 }))]);
          if (pick === 'done') break;
          const sp = p.spells.find((x) => String(x.uid) === pick)!;
          p.spells = p.spells.filter((x) => x !== sp);
          g.discard(sp);
          g.gainGold(p, 1);
        }
      }
    },
    *ice_queens_palace(g, p) {
      const [d] = yield* g.roll(p, 1, '冰雪女王的宫殿', { rate: (x) => [0, -1, 0, 0, 0.4, 0.5, 0.2][x[0]] });
      if (d === 1) toad(g, p, 1);
      else if (d === 4) g.gainLife(p, 1);
      else if (d === 5) yield* g.gainSpell(p, 1);
      else if (d === 6) {
        const ring = regionSpaces(p.space);
        if (!ring.length) return;
        const to = yield* pickSpace(g, p, ring.filter((x) => x !== p.space), '传送到哪一格？');
        g.moveTo(p, to, '被传送');
        throw new Moved(true);
      } else g.log('宫殿里一片寂静');
    },
    *lake_of_visions(g, p, c) {
      if (!c.held) {
        c.held = [];
        for (let i = 0; i < 4 && g.s.quests.length; i++) c.held.push(g.s.quests.pop()!);
      }
      if (!c.held.length || p.quest || p.objects.some((o) => o.id === 'false_grail')) return;
      const v = yield* g.ask(p.seat, 'choice', '幻视之湖：要不要从湖里的任务中挑 1 个接下？', [{ v: 'none', label: '不接', rate: 0 }, ...c.held.map((q) => ({ v: q, label: CARD[q]?.name ?? q, rate: 0.3 }))]);
      if (v === 'none') return;
      c.held.splice(c.held.indexOf(v), 1);
      yield* acceptQuest(g, p, v);
      if (!c.held.length) {
        removeAt(g, p.space, c);
        g.discard(c);
        g.log('幻视之湖干涸了');
      }
    },
    *mystic_portal(g, p) {
      if (!(yield* g.yesNo(p.seat, '秘法传送门：要不要穿过去？（掷 1 颗骰加技巧，决定去哪）', '穿过', '不穿', [0.1, 0]))) return;
      const [d] = yield* g.roll(p, 1, '秘法传送门', {});
      const n = d + craft(g.s, p);
      const table: Record<number, string> = { 3: 'o8', 4: 'o12', 5: 'o0', 6: 'm15', 7: 'm12' };
      let to = n <= 2 ? p.space : table[n];
      if (n >= 8) to = yield* pickSpace(g, p, ['o8', 'o12', 'o0', 'm15', 'm12'], '传送到哪一格？');
      if (to === p.space) return;
      g.moveTo(p, to, '穿过传送门，来');
      throw new Moved(true);
    },
    *transmutor(g, p, c) {
      const [d] = yield* g.roll(p, 1, '嬗变炉', { rate: (x) => (x[0] <= 2 ? -1 : x[0] <= 4 ? 0 : 0.3) });
      if (d <= 2) toad(g, p, 1);
      else if (d <= 4) {
        removeAt(g, p.space, c);
        g.discard(c);
        g.log('嬗变炉爆炸了');
      } else yield* swapStats(g, p, '嬗变炉');
    },
  },

  // ---------------- 获得时 ----------------
  onGain: {
    *false_grail(g, p) {
      dropQuests(g, p, '伪圣杯');
    },
  },

  // ---------------- 法术 ----------------
  spell: {
    obliterate: {
      when: ['start', 'afterMove'],
      usable: (g, p) => SPACES.some((sp) => regionOf(sp.id) === regionOf(p.space) && g.s.spaces[sp.id]?.cards.some((c) => CARD[c.id]?.deck === 'adventure')),
      rate: -0.3,
      *cast(g, p) {
        for (const sp of SPACES) if (g.s.spaces[sp.id]) if (regionOf(sp.id) === regionOf(p.space)) for (const c of [...g.s.spaces[sp.id].cards]) if (CARD[c.id]?.deck === 'adventure') {
          removeAt(g, sp.id, c);
          g.discard(c);
        }
        g.log('湮灭：本区域所有冒险牌都消失了', { kind: 'warn' });
      },
    },
    brainwave: { when: ['start'], rate: 0.1, *cast(g, p) { p.boostCraft = (p.boostCraft ?? 0) + craft(g.s, p); g.log(`${p.name} 本回合技巧翻倍`, { seat: p.seat }); } },
    energise: { when: ['start'], rate: 0.1, *cast(g, p) { p.potion += strength(g.s, p); g.log(`${p.name} 本回合力量翻倍`, { seat: p.seat }); } },
    black_ice: {
      when: ['start', 'afterMove'],
      usable: (g, p) => !!ringOf(p.space),
      rate: -0.4,
      *cast(g, p, c) {
        const spaces = [...OUTER, ...MIDDLE].filter((x) => !g.living().some((q) => q.space === x));
        const v = yield* g.ask(p.seat, 'target', '黑冰铺在哪一格？（到你下回合开始前，落在这里的角色会滑到下一格）', spaces.map((x) => ({ v: x, label: spaceName(x) })), { spaces });
        g.s.ext.blackIce = { space: v, owner: p.seat };
        void c;
        g.log(`${spaceName(v)}结了一层黑冰`, { kind: 'warn', space: v });
      },
    },
    // ---- 他人回合开始时 ----
    path_of_destiny: {
      when: ['other'],
      usable: (g, p, t) => !!t && 'quest' in t && !t.quest && g.s.quests.length > 0,
      rate: -0.2,
      *castOn(g, p, t) {
        yield* drawQuest(g, t);
      },
    },
    syphon_strength: {
      when: ['other'],
      usable: (g, p, t) => !!t && 'str' in t && t.str > 0,
      rate: 0.3,
      *castOn(g, p, t) {
        g.loseStr(t, 1);
        g.gainStr(p, 1);
      },
    },
    time_steal: {
      when: ['other'],
      rate: 0.2,
      *castOn(g, p, t) {
        g.s.ext.bonusTurn = p.seat;
        g.log(`${p.name} 偷走了 ${t.name} 的回合`, { kind: 'warn', seat: p.seat });
        return true;
      },
    },
    vortex: {
      when: ['other'],
      usable: (g, p, t) => !!t && 'space' in t && regionOf(t.space) === regionOf(p.space) && !!ringOf(t.space),
      rate: 0,
      *castOn(g, p, t) {
        g.s.ext.vortex = t.seat;
      },
    },
    // ---- 战斗前 ----
    bolster: { when: ['battle'], rate: 0.4, *battle(g, p) { const d = g.d6(); g.log(`鼓舞：+${d}`, { kind: 'roll', dice: [d], seat: p.seat }); return { extra: d }; } },
    marked_for_glory: { when: ['battle'], rate: 0.5, *battle() { return { extra: 6 }; } },
    toadify: {
      when: ['battle'],
      target: true,
      usable: (g, p, f) => !(f as { psychic?: boolean })?.psychic,
      rate: 0.2,
      *battle(g, p, c, foe) {
        const d = g.d6();
        g.log(`蟾蜍术：掷出 ${d}`, { kind: 'roll', dice: [d], seat: p.seat });
        if (d === 1) {
          toad(g, p, 1);
          g.log(`法术反噬，${p.name} 变成了蟾蜍`, { kind: 'warn', seat: p.seat });
          return { result: 'tie' };
        }
        if (d <= 3) return;
        if ('seat' in foe) {
          toad(g, foe, 1);
          return { result: 'tie' };
        }
        // 生物力量降为 1：等效于抵消它多出来的力量
        return { extra: Math.max(0, foe.value - 1) };
      },
    },
    metamorph: {
      when: ['battle'],
      usable: (g, p, f) => !!f && !('seat' in f) && f.cards?.length === 1,
      rate: 0.2,
      *battle(g, p, c, foe) {
        const e = (foe as { cards?: CardInst[] }).cards![0];
        const enc = CARD[e.id].enc;
        const pool: { space: string; c: CardInst }[] = [];
        for (const sp of SPACES) if (g.s.spaces[sp.id]) for (const x of g.s.spaces[sp.id].cards) if (x !== e && CARD[x.id]?.type === 'enemy' && CARD[x.id].enc === enc) pool.push({ space: sp.id, c: x });
        if (!pool.length) {
          g.log('没有可以替换的敌人');
          return;
        }
        const v = yield* g.ask(p.seat, 'target', '换成哪个敌人？', pool.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.space)}的【${cardName(x.c.id)}】`, rate: -((CARD[x.c.id].str ?? CARD[x.c.id].craft ?? 0)) / 10 })));
        const pick = pool.find((x) => String(x.c.uid) === v)!;
        removeAt(g, pick.space, pick.c);
        removeAt(g, p.space, e);
        g.discard(e);
        g.s.spaces[p.space].cards.push(pick.c);
        g.log(`【${cardName(e.id)}】变成了【${cardName(pick.c.id)}】`, { kind: 'warn', seat: p.seat });
        return { result: 'evade' };
      },
    },
  },

  // ---------------- 角色与物品钩子 ----------------
  hooks: [
    {
      *turnStart(g, p) {
        const dp = g.s.ext.divineProtection as { seat: number; left: number } | undefined;
        if (dp && timerSeat(g.s, dp.seat) === p.seat && --dp.left <= 0) delete g.s.ext.divineProtection;
        const bi = g.s.ext.blackIce as { owner: number } | undefined;
        if (bi && timerSeat(g.s, bi.owner) === p.seat) delete g.s.ext.blackIce;
        if (isChar(p, 'warlock') && p.spells.length < spellLimit(g.s, p)
          && (yield* g.yesNo(p.seat, '术士：要不要补满法术？', '补满', '不用', [1, 0], { resp: { src: 'char:warlock' } }))) yield* g.fillSpells(p);
      },
      *moveOverride(g, p) {
        if (g.s.ext.vortex !== p.seat) return null;
        delete g.s.ext.vortex;
        const [d] = yield* g.roll(p, 1, '漩涡', {});
        const to = ['', 'o8', 'o18', 'o12', 'm15', 'm12', 'm0'][d];
        g.moveTo(p, to, '被漩涡卷');
        return true;
      },
      *moveRoll(g, p, steps, first) {
        if (!first) return steps;
        if (steps === 6 && isChar(p, 'leprechaun') && ringOf(p.space) && (yield* g.yesNo(p.seat, '掷出 6：要不要用矮妖的能力传送到本区域任意一格？', '传送', '照常移动', [0.2, 0], { resp: { src: 'char:leprechaun' } }))) {
          const to = yield* pickSpace(g, p, ringOf(p.space)!.filter((x) => x !== p.space), '传送到哪一格？');
          g.moveTo(p, to, '传送');
          return 'land';
        }
        if (steps === 6 && hasObj(p, 'winged_boots') && ringOf(p.space)) {
          const opp = opposite(p.space);
          if (opp.length && (yield* g.yesNo(p.seat, '掷出 6：要不要穿着飞翼靴飞过风暴河？', '飞过去', '照常移动', [0.1, 0], { resp: { src: 'winged_boots' } }))) {
            const to = yield* pickSpace(g, p, opp, '飞到哪一格？');
            g.moveTo(p, to, '飞过风暴河，落');
            return 'land';
          }
        }
        // 幸运符：直接选点数
        const lc = p.objects.find((o) => o.id === 'lucky_charm');
        if (lc && (yield* g.yesNo(p.seat, `移动骰掷出 ${steps}。要不要弃掉幸运符，改成想要的点数？`, '用幸运符', '不用', [-0.2, 0], { resp: { src: 'lucky_charm', stakes: 'blind' } }))) {
          p.objects = p.objects.filter((o) => o !== lc);
          g.discard(lc);
          steps = Number(yield* g.ask(p.seat, 'choice', '走几格？', [1, 2, 3, 4, 5, 6].map((d) => ({ v: String(d), label: String(d) }))));
        }
        return steps;
      },
      *spaceVisit(g, p, kind) {
        if (kind === 'woods' && isChar(p, 'leprechaun') && (yield* g.yesNo(p.seat, '矮妖在树林里：要不要拿 3 金币？', '拿', '不拿', [1, 0], { resp: { src: 'char:leprechaun' } }))) g.gainGold(p, 3);
        if ((kind === 'woods' || kind === 'forest') && hasFol(p, 'herbalist') && p.lives < lifeValue(p)) g.heal(p, 1);
        if (kind === 'castle') {
          const fg = p.objects.find((o) => o.id === 'false_grail');
          if (fg) {
            p.objects = p.objects.filter((o) => o !== fg);
            g.discard(fg);
            g.log(`${p.name} 在城堡甩掉了伪圣杯`, { seat: p.seat });
          }
        }
        // 黑冰：沿这次移动的方向滑到下一格（不是本回合掷骰走过来的，比如被传送来的，按顺时针）
        const bi = g.s.ext.blackIce as { space: string } | undefined;
        if (bi && bi.space === p.space) {
          const to = clockwise(p.space, iceDir(g, p));
          g.moveTo(p, to, '在黑冰上滑');
          throw new Moved(true);
        }
        // 召唤号角：把本区域一个敌人引到这里
        const horn = p.objects.find((o) => o.id === 'horn_of_summoning');
        if (horn && SPACES_DRAW(p.space)) {
          const foes: { space: string; c: CardInst }[] = [];
          for (const sp of SPACES) if (g.s.spaces[sp.id]) if (sp.id !== p.space && regionOf(sp.id) === regionOf(p.space)) for (const c of g.s.spaces[sp.id].cards) if (CARD[c.id]?.type === 'enemy') foes.push({ space: sp.id, c });
          if (foes.length) {
            const v = yield* g.ask(p.seat, 'choice', '召唤号角：要不要把本区域的 1 个敌人引到这里？', [{ v: 'none', label: '不吹', rate: 0 }, ...foes.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.space)}的【${cardName(x.c.id)}】`, rate: (strength(g.s, p, { battle: true }) - (CARD[x.c.id].str ?? CARD[x.c.id].craft ?? 0)) / 6 }))], { resp: { def: 'none', src: 'horn_of_summoning' } });
            const f = foes.find((x) => String(x.c.uid) === v);
            if (f) {
              removeAt(g, f.space, f.c);
              g.s.spaces[p.space].cards.push(f.c);
            }
          }
        }
      },
      turnMenu(g, p) {
        const opts: Option[] = [];
        for (const o of p.objects) {
          if (o.id === 'treasure_chest') opts.push({ v: 'fm:' + o.uid, label: '打开宝箱', rate: 0.4 });
          if (o.id === 'treasure_map') opts.push({ v: 'fm:' + o.uid, label: '按藏宝图挖金币', rate: p.objects.some((x) => x.id === 'treasure_chest') ? -0.5 : 0.4 });
          if (o.id === 'book_of_wizardry' && p.spells.length < spellLimit(g.s, p)) opts.push({ v: 'fm:' + o.uid, label: '读巫术之书，补满法术', rate: 0.3 });
        }
        return opts;
      },
      *turnAction(g, p, v) {
        if (!v.startsWith('fm:')) return false;
        const o = p.objects.find((x) => String(x.uid) === v.slice(3));
        if (!o) return true;
        p.objects = p.objects.filter((x) => x !== o);
        g.discard(o);
        if (o.id === 'treasure_map') {
          const d = g.d6();
          g.log(`藏宝图：挖出 ${d} 金币`, { kind: 'roll', dice: [d], seat: p.seat });
          g.gainGold(p, d);
        } else if (o.id === 'book_of_wizardry') yield* g.fillSpells(p);
        else if (o.id === 'treasure_chest') {
          const map = p.objects.find((x) => x.id === 'treasure_map');
          const n = map ? 10 : 5;
          if (map) {
            p.objects = p.objects.filter((x) => x !== map);
            g.discard(map);
          }
          const cards: CardInst[] = [];
          for (let i = 0; i < n; i++) {
            const x = g.drawAdventure();
            if (x) {
              cards.push(x);
              g.discard(x);
            }
          }
          g.log(`宝箱里有：${cards.map((x) => '【' + cardName(x.id) + '】').join('、')}`, { seat: p.seat });
          const objs = cards.filter((x) => CARD[x.id].type === 'object' || CARD[x.id].type === 'magic');
          if (!objs.length) {
            g.gainGold(p, 3);
            return true;
          }
          const pick = yield* g.ask(p.seat, 'take', '从宝箱里拿 1 件物品', objs.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: CARD[x.id].type === 'magic' ? 0.6 : 0.3 })));
          const keep = objs.find((x) => String(x.uid) === pick)!;
          g.s.advDiscard.splice(g.s.advDiscard.lastIndexOf(keep.id), 1);
          yield* g.give(p, keep);
        }
        return true;
      },
    },
  ],
});

/** 与冰雪女王的连战 */
function* iceQueenBattle(g: Game, p: Player): Gen {
  for (;;) {
    const lives = iceQueenLives(g);
    const st = strength(g.s, p, { battle: true });
    const cr = craft(g.s, p, { psychic: true });
    const psychic = (yield* g.ask(p.seat, 'choice', `冰雪女王（还剩 ${lives} 条生命）：用力量还是技巧和她战斗？`, [
      { v: 'str', label: `战斗（你的力量 ${st}）`, rate: (st - 12) / 6 },
      { v: 'craft', label: `灵能战斗（你的技巧 ${cr}）`, rate: (cr - 12) / 6 },
    ])) === 'craft';
    const r = yield* fightCreature(g, p, { name: '冰雪女王', value: 12, psychic, inner: true }, { noEvade: true, noProxy: true });
    if (!alive(p)) return;
    if (r === 'win') {
      const left = lives - 1;
      g.s.ext.iceQueen = left;
      g.log(`冰雪女王失去 1 条生命（还剩 ${left} 条）`, { kind: 'warn', seat: p.seat });
      if (left <= 0) throw new GameOver(p.seat, '击败了冰雪女王');
      continue;
    }
    if (r === 'lose') {
      const [d] = yield* g.roll(p, 1, '败给冰雪女王', { rate: (x) => (x[0] <= 2 ? -1 : x[0] <= 4 ? -0.5 : 0.2) });
      if (d <= 2) p.miss += 2;
      else if (d <= 4) p.miss += 1;
      else {
        g.moveTo(p, 'i0', '逃回');
        p.inner = { done: true };
      }
    }
    throw new EndTurn('冰雪女王');
  }
}

/** 旅界者在版图上游荡：留在掷到的格子，下一个落在那里的人会再遇到它 */
function* planeswalk(g: Game, c: CardInst): Gen {
  const d = g.d6();
  const to = ['', '', 'm0', 'm6', 'o22', 'o8', 'o0'][d];
  if (!to) {
    g.log(`旅界者离开了（掷出 ${d}）`, { dice: [d] });
    return;
  }
  g.s.advDiscard.splice(g.s.advDiscard.lastIndexOf(c.id), 1);
  g.s.spaces[to].cards.push(c);
  g.log(`旅界者去了${spaceName(to)}（掷出 ${d}）`, { dice: [d], space: to });
}

const SPACES_DRAW = (id: string) => !!SPACES.find((s) => s.id === id)?.draw;
const opposite = (space: string) => RAFT_OPPOSITE[space] ?? [];
