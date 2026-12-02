// 扩展包：深渊国度（The Deep Realms）。城市与地下城之间的 6 格：鼠后巢穴、亡灵领主领域；桥牌堆、隧道牌堆、陷阱、两位统治者。
// 进入：站在入口格（城市 / 地下城与国度相邻的格子）时，回合开始可以选择进入（代替掷骰），进入即停下。
// 在国度里每回合先选“逃离”（回到入口格，照常掷骰移动）或“继续深入”。
import {
  CARD, DEEP_REALMS_ENTRANCES, DEEP_REALMS_LINKS, DEEP_REALMS_LOOT, DEEP_REALMS_PRESS_ON, DEEP_REALMS_RULERS,
  DEEP_REALMS_TUNNEL_STACK, OUTER, SPACE, TRAP, isRatEnemy,
} from '../../data';
import { EndTurn, Moved, type Game, type Gen, cardName, spaceName } from '../game';
import { alive, craft, hasFol, hasObj, magicUsable, regionOf, strength } from '../stats';
import type { CardInst, Option, Player } from '../types';
import { register } from '../registry';
import { fightCreature, type Foe } from '../combat';
import { encounterSpace, itemValue, resolveCards } from '../encounter';
import { resolveEvent } from '../effects';
import { pickSpace } from '../turn';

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
  if (!(yield* g.yesNo(p.seat, `付 1 金币拆除陷阱【${cardName(c.id)}】？`, '拆除', '不必', [0.6, 0]))) return false;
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
  if (yield* disarm(g, p, c)) return void g.discard(c);
  g.s.spaces[p.space].cards.push(c);
  if (CARD[id]?.type === 'event') {
    removeAt(g, p.space, c);
    yield* trapEvent(g, p, c);
    return;
  }
  yield* resolveCards(g, p, { blocked: false });
  // 最后一张也结算完：此格上的牌都要遭遇（resolveCards 已经结算了格上所有牌）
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
  yield* resolveEvent(g, p, c, false);
}

/** 统治者格：与鼠后 / 亡灵领主交战 */
function* rulerFight(g: Game, p: Player): Gen {
  const r = DEEP_REALMS_RULERS.find((x) => x.space === p.space)!;
  const st = g.s.spaces[p.space];
  const loot = st.cards.filter((c) => (r.perCard === 'object' ? ['object', 'magic'].includes(CARD[c.id]?.type) : CARD[c.id]?.deck === 'treasure'));
  const foe: Foe = { name: r.name, value: r.base + loot.length, psychic: r.stat === 'craft', inner: true, rule: { noEvade: true } };
  const res = yield* fightCreature(g, p, foe, { noEvade: true });
  if (res === 'win') {
    if (loot.length) {
      const v = loot.length === 1 ? String(loot[0].uid) : yield* g.ask(p.seat, 'take', `击败${r.name}：拿走一件宝物`, loot.map((c) => ({ v: String(c.uid), label: cardName(c.id), rate: itemValue(g, p, c) })));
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
      yield* g.loseCraft(p, 1);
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
        p.followers = p.followers.filter((x) => x !== f);
        g.discard(f);
        yield* g.fixObjects(p);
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
        if (yield* g.yesNo(p.seat, '击败了双子魔：获得力量还是技巧？', '力量', '技巧', [0.5, 0.5])) g.gainStr(p, 1);
        else yield* g.gainCraft(p, 1);
      } else if ((d[0] + d[1]) % 2 === 1) {
        yield* g.loseLife(p, 1, '双子魔');
        p.miss++;
      }
    },
  },

  place: {
    *akbars_revenge(g, p) {
      if (p.objects.some((o) => /talisman/.test(o.id))) return;
      yield* g.loseLife(p, 1, '阿克巴的复仇');
      g.s.ext[`mustFlee${p.seat}`] = true;
    },
  },

  enemy: {
    rat_pack: { *before(g, p, c) { c.n = g.d6() + g.d6(); g.log(`鼠群的力量：${c.n}`); }, *onKill(g, p, c) { g.discard(c); g.gainStr(p, 1); } },
    will_o_the_wisps: { *before(g, p, c) { c.n = g.d6() + g.d6(); g.log(`鬼火的技巧：${c.n}`); }, *onKill(g, p, c) { g.discard(c); yield* g.gainCraft(p, 1); } },
    plague_rat: { *onDefeat(g, p) { yield* g.loseLife(p, 1, '瘟疫鼠的伤口化脓'); } },
    void_minotaur: { *onDefeat(g, p, c) { g.loseStr(p, 1); c.n = (c.n ?? 0) + 1; } },
    harbinger_wraith: {
      *before(g, p) {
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
        if (yield* g.yesNo(p.seat, '收僵尸骑士为随从（一场战斗中加上他的力量），还是留作战利品？', '随从', '战利品', [0.4, 0.3])) {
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
      turnMenu(g, p) {
        const opts: Option[] = [];
        if (!on(g)) return opts;
        const x = DEEP_REALMS_ENTRANCES[p.space];
        if (x) opts.push({ v: 'dr:enter', label: `进入深渊国度：${spaceName(x)}`, hint: '代替掷骰移动，进入即停下', rate: strength(g.s, p) + craft(g.s, p) >= 12 ? 0.55 : -0.3 });
        return opts;
      },
      *turnAction(g, p, v) {
        if (v !== 'dr:enter') return false;
        g.moveTo(p, DEEP_REALMS_ENTRANCES[p.space], '进入深渊国度');
        return 'land';
      },
      *moveOverride(g, p) {
        if (!on(g) || !inDeep(p.space)) return null;
        const must = !!g.s.ext[`mustFlee${p.seat}`];
        delete g.s.ext[`mustFlee${p.seat}`];
        const ahead = DEEP_REALMS_PRESS_ON[p.space];
        const back = DEEP_REALMS_LINKS[p.space] ?? DEEP_REALMS_LINKS[p.space === 'x3' ? 'x2' : p.space === 'x6' ? 'x5' : p.space];
        const press = !must && ahead && (yield* g.yesNo(p.seat, '深渊国度：继续深入，还是逃离？', '继续深入', '逃离', [p.lives >= 3 ? 0.5 : -0.3, 0.2]));
        if (press) {
          // 隧道格：那叠隧道牌还没翻完就原地再翻
          if ((p.space === 'x2' || p.space === 'x5') && tunnelStack(g, p).length) return true;
          dropStack(g, p);
          g.moveTo(p, ahead, '继续深入，来');
          return true;
        }
        dropStack(g, p);
        if (back && g.s.spaces[back]) g.moveTo(p, back, '逃离深渊国度，回');
        return null;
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
        if (alive(p) && p.space === 'crown' && g.s.active === p.seat && hasObj(p, 'tome_of_ages') && magicUsable(g.s) && g.s.ext[`tome${p.seat}`] !== g.s.round
          && (yield* g.yesNo(p.seat, '万古之书：紧接着再进行一个回合？', '再来一回合', '不用', [0.8, 0]))) {
          g.s.ext[`tome${p.seat}`] = g.s.round;
          g.s.extraTurns++;
          g.log(`${p.name} 翻开万古之书，将连续进行两个回合`, { kind: 'warn', seat: p.seat });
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
        return g.living().some((q) => q !== p && q.space === 'crown' && hasObj(q, 'stygian_talisman') && magicUsable(g.s));
      },
      // 恐惧号角：遭遇另一名角色或被另一名角色遭遇时，可以掷 2 颗骰吹响
      *beforePvp(g, a, b) {
        for (const q of [a, b]) {
          const o = q === a ? b : a;
          if (!alive(q) || !alive(o) || !hasObj(q, 'horn_of_dread') || !magicUsable(g.s)) continue;
          if (!(yield* g.yesNo(q.seat, `恐惧号角：吹响号角？（2 你被杀死；3–5 你失去 1 条生命；6–11 ${o.name} 失去 1 条生命；12 ${o.name} 被杀死）`, '吹响', '不吹', [q.lives >= 3 ? 0.4 : 0, 0]))) continue;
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
        if (kind !== 'soothsayer' || !jinx || !(yield* g.yesNo(p.seat, '占卜师：弃掉扫把星？', '弃掉', '留着', [1, -1]))) return;
        p.followers = p.followers.filter((f) => f !== jinx);
        g.discard(jinx);
        g.log(`${p.name} 送走了扫把星`, { seat: p.seat });
      },
      *skipTurn(g, p) {
        // 万古之书：花 1 点命运取消失去回合
        if (!hasObj(p, 'tome_of_ages') || p.fate < 1) return false;
        if (!(yield* g.yesNo(p.seat, '万古之书：花 1 点命运，不失去这一回合？', '花命运', '不用', [0.5, 0]))) return false;
        p.fate--;
        return true;
      },
    },
  ],
});
