// 扩展包：深渊国度（The Deep Realms）。城市与地下城之间的 6 格：鼠后巢穴、亡灵领主领域；桥牌堆、隧道牌堆、陷阱、两位统治者。
// 进入：掷骰移动时从城市北侧小巷 / 盗贼巷、地下城隧道 / 洞窟沿箭头走进国度（花 1 步，进入即停），见 turn.ts 的 deepRealmStep。
// 在国度里每回合先选“逃离”（照常掷骰，第 1 步逆箭头回到相邻的城市 / 地下城格）或“继续深入”（不掷骰）。
import {
  CARD, DEEP_REALMS_LOOT, DEEP_REALMS_PRESS_ON, DEEP_REALMS_RULERS,
  DEEP_REALMS_TUNNEL_STACK, OUTER, SPACE, TRAP, isRatEnemy,
} from '../../data';
import { EndTurn, Moved, type Game, type Gen, cardName, cardWorth, strLoss } from '../game';
import { alive, craft, hasFol, hasObj, isTalismanId, magicUsable, regionOf, strength } from '../stats';
import type { CardInst, Option, Player } from '../types';
import { REG, register } from '../registry';
import { fightCreature, type Foe } from '../combat';
import { encounterSpace, itemValue, resolveCards } from '../encounter';
import { resolveEvent } from '../effects';
import { pickSpace, rollMove } from '../turn';

const on = (g: Game) => g.s.options.packs.includes('deep_realms') && !!g.s.spaces.x1;
const DEEP = ['rat_lair', 'wraith_domain'];
const inDeep = (sp: string) => DEEP.includes(SPACE[sp]?.region);
const isTrap = (id: string) => !!CARD[id]?.text.startsWith(TRAP);
// 不能叫 tunnel${seat}：地下城的哥布林地道用了这个键（布尔值）
const stackKey = (p: Player) => `drTunnel${p.seat}`;
const tunnelStack = (g: Game, p: Player) => (g.s.ext[stackKey(p)] ??= []) as string[];
const removeAt = (g: Game, space: string, c: CardInst) => {
  g.s.spaces[space].cards = g.s.spaces[space].cards.filter((x) => x !== c);
};

/** 离开隧道：弃掉面前剩下的隧道牌 */
function dropStack(g: Game, p: Player) {
  const st = g.s.ext[stackKey(p)] as string[] | undefined;
  if (!st?.length) return;
  for (const id of st) g.discard(g.inst(id));
  g.s.ext[stackKey(p)] = [];
}
/** 陷阱匠 / 骨钥匙：抽到陷阱时付 1 金币弃掉，不结算 */
function* disarm(g: Game, p: Player, c: CardInst): Gen<boolean> {
  if (!isTrap(c.id) || p.gold < 1 || !(hasFol(p, 'trapsmith') || hasObj(p, 'skeleton_key'))) return false;
  if (!(yield* g.yesNo(p.seat, `要不要付 1 金币，拆除陷阱【${cardName(c.id)}】？`, '拆除', '不拆', [0.6, 0], { resp: { src: hasFol(p, 'trapsmith') ? 'trapsmith' : 'skeleton_key' } }))) return false;
  g.loseGold(p, 1);
  return true;
}

/** 隧道格：遭遇面前那叠隧道牌最上面的一张；用完后遭遇格上所有的牌 */
function* tunnelTurn(g: Game, p: Player): Gen {
  const stack = tunnelStack(g, p);
  const id = stack.pop();
  if (!id) return yield* resolveCards(g, p, { blocked: false });
  const c = g.inst(id);
  g.log(`${p.name} 翻开隧道牌【${cardName(id)}】`, { kind: 'card', seat: p.seat, card: id, space: p.space });
  if (yield* disarm(g, p, c)) g.discard(c);
  else if (CARD[id]?.type === 'event') yield* trapEvent(g, p, c);
  else {
    g.s.spaces[p.space].cards.push(c);
    // 那叠隧道牌还没用完时，不能遭遇此格上的冒险牌：先把它们挪开，只结算隧道牌（用完时 withoutAdventure 不挪，一起结算）
    yield* withoutAdventure(g, p, () => resolveCards(g, p, { blocked: false }));
    return;
  }
  // 遭遇并移除最后一张隧道牌后，回合结束前遭遇此格上的所有牌
  if (!tunnelStack(g, p).length && alive(p) && (p.space === 'x2' || p.space === 'x5') && g.s.spaces[p.space].cards.length) {
    yield* resolveCards(g, p, { blocked: false });
  }
}
/**
 * 隧道叠里还有牌时：此格上的非隧道牌这次不遭遇、也不能拿。牌留在格上（询问期间不悬空），
 * 只临时打上“不遭遇”（hiddenBy，同斥候的隐秘小径）和“不能拿”（ditched）标记，结算完撤掉。
 */
function* withoutAdventure(g: Game, p: Player, body: () => Gen): Gen {
  const st = g.s.spaces[p.space];
  const keep = tunnelStack(g, p).length ? st.cards.filter((x) => CARD[x.id]?.deck !== 'tunnel') : [];
  const hid = keep.filter((x) => x.hiddenBy === undefined);
  const dit = keep.filter((x) => !p.ditched.includes(x.uid)).map((x) => x.uid);
  for (const x of hid) x.hiddenBy = -1;
  p.ditched.push(...dit);
  try {
    yield* body();
  } finally {
    for (const x of hid) if (x.hiddenBy === -1) delete x.hiddenBy;
    p.ditched = p.ditched.filter((u) => !dit.includes(u));
  }
}
/** 隧道里的事件 / 陷阱 */
function* trapEvent(g: Game, p: Player, c: CardInst): Gen {
  switch (c.id) {
    case 'sphinx_of_khayu': {
      const dice = yield* g.roll(p, 2, '斯芬克斯之谜', { rate: (x) => (x[0] + x[1] <= craft(g.s, p) ? 1 : -1) });
      if (dice[0] + dice[1] <= craft(g.s, p)) return void g.discard(c);
      g.log('没解开谜语，斯芬克斯仍挡在路上', { seat: p.seat });
      tunnelStack(g, p).push(c.id);
      return;
    }
    case 'turings_enigma':
      for (let i = 0; i < 10 && alive(p); i++) {
        const d = yield* g.roll(p, 3, '图灵之谜', { rate: (x) => (new Set(x).size === 3 ? 1 : -1) });
        const n = new Set(d).size;
        if (n === 3) break;
        if (n === 1) {
          yield* g.loseLife(p, p.lives, '图灵之谜');
          break;
        }
        yield* g.loseLife(p, 1, '图灵之谜');
      }
      g.discard(c);
      return;
    case 'portcullis': {
      const deck = (g.s.decks.tunnel ??= []);
      const two = deck.splice(Math.max(0, deck.length - 2), 2);
      tunnelStack(g, p).unshift(...two);
      g.discard(c);
      return;
    }
    case 'sliding_walls_tunnel': {
      const dice = yield* g.roll(p, 2, '移墙', { rate: (x) => (x[0] + x[1] <= strength(g.s, p) ? 1 : -1) });
      if (dice[0] + dice[1] > strength(g.s, p)) yield* g.loseLife(p, 1, '移墙');
      g.discard(c);
      return;
    }
  }
  g.s.spaces[p.space].cards.push(c);
  yield* withoutAdventure(g, p, () => resolveEvent(g, p, c, false));
}

/** 统治者格：与鼠后 / 亡灵领主交战 */
function* rulerFight(g: Game, p: Player): Gen {
  const r = DEEP_REALMS_RULERS.find((x) => x.space === p.space)!;
  const st = g.s.spaces[p.space];
  const loot = st.cards.filter((c) => (r.perCard === 'object' ? ['object', 'magic'].includes(CARD[c.id]?.type) : CARD[c.id]?.deck === 'treasure'));
  const foe: Foe = { name: r.name, value: r.base + loot.length, psychic: r.stat === 'craft', inner: true, rule: { noEvade: true }, art: r.id };
  // 不能回避；随从、法术、物品都不能代替角色作战
  const res = yield* fightCreature(g, p, foe, { noEvade: true, noProxy: true });
  if (res === 'win') {
    if (loot.length) {
      const v = loot.length === 1 ? String(loot[0].uid) : yield* g.ask(p.seat, 'take', `击败了${r.name}：拿走哪件宝物？`, loot.map((c) => ({ v: String(c.uid), label: cardName(c.id), rate: itemValue(g, p, c) })));
      const c = loot.find((x) => String(x.uid) === v)!;
      removeAt(g, p.space, c);
      yield* g.give(p, c);
    }
    dropStack(g, p);
    const to = yield* pickSpace(g, p, OUTER, '传送到外域哪一格？');
    g.moveTo(p, to, `击败${r.name}后传送`);
    throw new Moved(true);
  }
  if (res === 'lose' && alive(p)) {
    if (r.id === 'rat_queen' && p.objects.length) g.ditch(p, p.objects[g.rand(p.objects.length)]);
    if (r.id === 'wraith_lord') {
      yield* g.forceCraft(p, 1);
      if (g.s.treasures.length) {
        const id = g.s.treasures.splice(g.rand(g.s.treasures.length), 1)[0];
        st.cards.push(g.inst(id));
      }
    }
  }
  if (alive(p) && g.s.spaces[r.sendTo]) g.moveTo(p, r.sendTo, '被赶回');
  throw new EndTurn(r.name);
}

/** 恐惧号角的结果好坏（AI 用） */
const hornRate = (s: number) => (s === 2 ? -1 : s <= 5 ? -0.5 : s <= 11 ? 0.5 : 1);

register({
  event: {
    *falling_slab(g, p) {
      if (p.followers.length) {
        const f = p.followers[g.rand(p.followers.length)];
        // 生魂替身：砸死随从和失去生命是同一个效果，问一次
        if (yield* g.fetchSave(p, `被坠石砸死【${cardName(f.id)}】并失去 1 条生命`, cardWorth(f) + 2)) return;
        yield* g.killFollower(p, f, '坠石');
        yield* g.fixObjects(p);
        yield* g.loseLife(p, 1, '坠石', { fetchAsked: true });
        return;
      }
      yield* g.loseLife(p, 1, '坠石');
    },
    *turncoat(g, p) {
      if (p.followers.length) g.ditch(p, p.followers[g.rand(p.followers.length)]);
      if (p.objects.length) g.ditch(p, p.objects[g.rand(p.objects.length)]);
      yield* g.fixObjects(p);
      yield* g.fixSpells(p);
    },
    *geminax(g, p) {
      const d = yield* g.roll(p, 2, '双子魔', { rate: (x) => (x[0] === x[1] ? 1 : (x[0] + x[1]) % 2 === 0 ? 0.5 : -1) });
      if (d[0] === d[1]) {
        if (yield* g.yesNo(p.seat, '击败了双子魔：获得力量还是智力？', '力量', '智力', [0.5, 0.5])) g.gainStr(p, 1);
        else yield* g.gainCraft(p, 1);
      } else if ((d[0] + d[1]) % 2 === 1) {
        yield* g.loseLife(p, 1, '双子魔');
        p.miss++;
      }
    },
  },

  place: {
    *akbars_revenge(g, p) {
      if (p.objects.some((o) => isTalismanId(o.id))) return;
      yield* g.loseLife(p, 1, '阿克巴的复仇');
      g.s.ext[`mustFlee${p.seat}`] = true;
    },
  },

  enemy: {
    rat_pack: { *before(g, p, c) { c.n = g.d6() + g.d6(); g.log(`鼠群的力量：${c.n}`); }, *onKill(g, p, c) { g.discard(c); g.gainStr(p, 1); } },
    will_o_the_wisps: { *before(g, p, c) { c.n = g.d6() + g.d6(); g.log(`鬼火的智力：${c.n}`); }, *onKill(g, p, c) { g.discard(c); yield* g.gainCraft(p, 1); } },
    plague_rat: { *onDefeat(g, p) { yield* g.loseLife(p, 1, '瘟疫鼠的伤口化脓'); } },
    void_minotaur: {
      *onDefeat(g, p, c) {
        if (yield* g.fetchSave(p, '失去 1 点力量', strLoss(g, p) * 2)) return;
        g.loseStr(p, 1);
        c.n = (c.n ?? 0) + 1;
      },
    },
    harbinger_wraith: {
      *before(g, p) {
        if (yield* g.fetchSave(p, '失去全部命运和法术', p.fate + p.spells.length)) return;
        p.fate = 0;
        p.dark = 0;
        for (const s of p.spells) g.discard(s);
        p.spells = [];
        g.log(`${p.name} 失去了全部命运和法术（先驱亡灵）`, { kind: 'loss', seat: p.seat });
      },
    },
    rage_demon: { bonusDie: () => true },
    // 龙亡灵：不能使用盔甲或武器、施放法术或花费命运
    dragon_wraith: { noFate: true, noSpells: true, noWeapons: true, noArmour: true },
    zombie_knight: {
      *onKill(g, p, c) {
        if (yield* g.yesNo(p.seat, '把僵尸骑士收为随从（一场战斗中加上他的力量），还是留作战利品？', '收为随从', '留作战利品', [0.4, 0.3])) {
          c.raised = true;
          p.followers.push(c);
        } else p.trophies.push(c);
      },
    },
  },

  hooks: [
    {
      *setup(g) {
        if (!on(g)) return;
        for (const d of ['bridge', 'tunnel']) {
          const deck = (g.s.decks[d] ??= []);
          for (let i = deck.length - 1; i > 0; i--) {
            const j = g.rand(i + 1);
            [deck[i], deck[j]] = [deck[j], deck[i]];
          }
        }
        // 统治者格上的宝物：王座厅 3 张宝藏，鼠巢军械库 / 魔法商行各 2 张
        for (const [sp, list] of Object.entries(DEEP_REALMS_LOOT)) for (const { deck, n } of list) for (let i = 0; i < n; i++) {
          let c: CardInst | null = null;
          if (deck === 'treasure') {
            if (g.s.treasures.length) c = g.inst(g.s.treasures.splice(g.rand(g.s.treasures.length), 1)[0]);
          } else c = g.takeShop(deck);
          if (c) g.s.spaces[sp].cards.push(c);
        }
      },
      drawDeck(g, p) {
        if (!on(g)) return null;
        return p.space === 'x1' || p.space === 'x4' ? 'bridge' : null;
      },
      drawBase(g, p) {
        // 桥格：即使已有牌也抽 2 张
        return on(g) && (p.space === 'x1' || p.space === 'x4') ? 2 : null;
      },
      *afterDraw(g, p, drawn) {
        if (!on(g)) return;
        for (const c of drawn) if (g.s.spaces[p.space].cards.includes(c) && (yield* disarm(g, p, c))) {
          removeAt(g, p.space, c);
          g.discard(c);
        }
      },
      *moveOverride(g, p) {
        if (!on(g) || !inDeep(p.space)) return null;
        const must = !!g.s.ext[`mustFlee${p.seat}`];
        delete g.s.ext[`mustFlee${p.seat}`];
        const ahead = DEEP_REALMS_PRESS_ON[p.space];
        const press = !must && ahead && (yield* g.yesNo(p.seat, '深渊国度：继续深入，还是逃离？', '继续深入', '逃离', [p.lives >= 3 ? 0.5 : -0.3, 0.2]));
        if (press) {
          // 隧道格：那叠隧道牌还没翻完就原地再翻
          if ((p.space === 'x2' || p.space === 'x5') && tunnelStack(g, p).length) return true;
          dropStack(g, p);
          g.moveTo(p, ahead, '继续深入，来');
          return true;
        }
        // 逃离：照常掷骰，第 1 步逆箭头回到相邻的城市 / 地下城格（destinations 里处理），然后按那块版图走完点数
        dropStack(g, p);
        g.log(`${p.name} 决定逃离深渊国度`, { seat: p.seat });
        return yield* rollMove(g, p);
      },
      *landOverride(g, p) {
        if (!on(g) || !inDeep(p.space)) return false;
        // 国度里不遭遇其他角色，只按格子行动
        if (p.space === 'x3' || p.space === 'x6') {
          yield* rulerFight(g, p);
          return true;
        }
        if (p.space === 'x2' || p.space === 'x5') {
          const stack = tunnelStack(g, p);
          if (!stack.length && !g.s.ext[`tunnelDone${p.seat}`]) {
            const deck = (g.s.decks.tunnel ??= []);
            stack.push(...deck.splice(Math.max(0, deck.length - DEEP_REALMS_TUNNEL_STACK), DEEP_REALMS_TUNNEL_STACK));
            g.s.ext[`tunnelDone${p.seat}`] = p.space;
          }
          yield* tunnelTurn(g, p);
          return true;
        }
        yield* encounterSpace(g, p);
        return true;
      },
      fightBonus(g, p, psychic, vs) {
        if (!on(g)) return 0;
        const foe = vs && !('seat' in vs) ? (vs as Foe) : null;
        let n = 0;
        for (const c of foe?.cards ?? []) {
          if (regionOf(p.space) === 'rat_lair' && !psychic && CARD[c.id] && isRatEnemy(CARD[c.id])) n -= 1;
          if (regionOf(p.space) === 'wraith_domain' && psychic && CARD[c.id]?.sub === 'spirit') n -= 1;
        }
        return n;
      },
      *turnEnd(g, p) {
        // 万古之书：每轮一次，在谕令王冠上可以连续进行 2 个回合
        if (alive(p) && p.space === 'crown' && g.s.active === p.seat && hasObj(p, 'tome_of_ages') && magicUsable(g.s, {}, p) && g.s.ext[`tome${p.seat}`] !== g.s.round
          && (yield* g.yesNo(p.seat, '万古之书：要不要紧接着再来一个回合？', '再来一回合', '不用', [0.8, 0], { resp: { src: 'tome_of_ages' } }))) {
          g.s.ext[`tome${p.seat}`] = g.s.round;
          g.s.extraTurns++;
          g.log(`${p.name} 翻开万古之书，连着进行两个回合`, { kind: 'warn', seat: p.seat });
        }
        if (!on(g)) return;
        // 桥格：回合结束把格上的牌洗回桥牌堆
        for (const sp of ['x1', 'x4']) for (const c of [...(g.s.spaces[sp]?.cards ?? [])]) {
          removeAt(g, sp, c);
          g.discard(c);
        }
        if (!inDeep(p.space)) {
          dropStack(g, p);
          delete g.s.ext[`tunnelDone${p.seat}`];
        }
      },
      *onDeath(g, p) {
        dropStack(g, p);
      },
      // 冥河护符：持有者在谕令王冠上时，其他角色不能恢复或获得生命
      noHealing(g, p) {
        return !p.shell && g.living().some((q) => q !== p && q.space === 'crown' && hasObj(q, 'stygian_talisman') && magicUsable(g.s, {}, q));
      },
      // 恐惧号角：遭遇另一名角色或被另一名角色遭遇时，可以掷 2 颗骰吹响
      *beforePvp(g, a, b) {
        for (const q of [a, b]) {
          const o = q === a ? b : a;
          if (!alive(q) || !alive(o) || o.shell || !hasObj(q, 'horn_of_dread') || !magicUsable(g.s, {}, q)) continue;
          if (!(yield* g.yesNo(q.seat, `恐惧号角：要不要吹响号角？（2 你被杀死；3–5 你失去 1 条生命；6–11 ${o.name} 失去 1 条生命；12 ${o.name} 被杀死）`, '吹响', '不吹', [q.lives >= 3 ? 0.4 : 0, 0], { resp: { src: 'horn_of_dread' } }))) continue;
          const d = yield* g.roll(q, 2, '恐惧号角', { rate: (x) => hornRate(x[0] + x[1]) });
          const s = d[0] + d[1];
          if (s === 2) yield* g.loseLife(q, q.lives, '恐惧号角反噬');
          else if (s <= 5) yield* g.loseLife(q, 1, '恐惧号角反噬');
          else if (s <= 11) yield* g.loseLife(o, 1, '恐惧号角');
          else yield* g.loseLife(o, o.lives, '恐惧号角');
        }
      },
      // 扫把星：花命运重掷又掷出相同的点数，你被杀死
      *fateRerolled(g, p, before, after) {
        if (before !== after || !hasFol(p, 'jinx') || !alive(p)) return;
        g.log(`扫把星：${p.name} 重掷又掷出了 ${after}`, { kind: 'warn', seat: p.seat });
        yield* g.loseLife(p, p.lives, '扫把星');
      },
      // 扫把星：拜访占卜师时可以弃掉她
      *spaceVisit(g, p, kind) {
        const jinx = p.followers.find((f) => f.id === 'jinx');
        if (kind !== 'soothsayer' || !jinx || !(yield* g.yesNo(p.seat, '占卜师：要不要弃掉【扫把星】？', '弃掉', '留着', [1, -1], { resp: { src: 'jinx' } }))) return;
        g.log(`${p.name} 送走了扫把星`, { seat: p.seat });
        yield* g.loseFollower(p, jinx, '占卜师');
      },
      // 箱子（桥牌重印）：地下城的箱子按 id 'chest' 结算，这里给 '_e' 补上同样的“打开箱子”
      turnMenu(g, p) {
        const opts: Option[] = [];
        for (const o of p.objects) if (o.id === 'chest_e') opts.push({ v: 'dr:chest:' + o.uid, label: '打开箱子', hint: `掷骰不超过智力 ${craft(g.s, p)} 就得 3 金币，否则失去 1 条生命`, rate: (Math.min(6, craft(g.s, p)) - 3.5) / 3 });
        return opts;
      },
      *turnAction(g, p, v) {
        if (!v.startsWith('dr:chest:')) return false;
        const o = p.objects.find((x) => String(x.uid) === v.slice(9));
        if (!o) return true;
        p.objects = p.objects.filter((x) => x !== o);
        g.discard(o, p);
        const cr = craft(g.s, p);
        const [d] = yield* g.roll(p, 1, '打开箱子', { rate: (x) => (x[0] <= cr ? 1 : -1) });
        if (d <= cr) g.gainGold(p, 3);
        else yield* g.loseLife(p, 1, '箱子里的毒针');
        return true;
      },
      *skipTurn(g, p) {
        // 万古之书：花 1 点命运取消失去回合（魔法物品，毁灭魔法期间不能用）
        if (!hasObj(p, 'tome_of_ages') || !magicUsable(g.s, {}, p) || g.fateToSpend(p) < 1) return false;
        if (!(yield* g.yesNo(p.seat, '万古之书：要不要花 1 点命运，保住这一回合？', '花命运', '不用', [0.5, 0], { resp: { src: 'tome_of_ages' } }))) return false;
        g.payFate(p);
        return true;
      },
    },
  ],
});

// 同名同文、只换了子类型的桥牌（吸血蝠群、爬行软泥）沿用地下城原牌的效果（id 不同，index.ts 的重印别名接不上）
for (const [id, src] of [['vampire_bats_bridge', 'vampire_bats'], ['crawling_slime_bridge', 'crawling_slime']] as const) {
  if (!REG.enemy[id] && REG.enemy[src]) REG.enemy[id] = REG.enemy[src];
}
