// 扩展包：冥界（The Nether Realm）与促销卡。冥界牌堆、三张冥界结局（潘多拉魔盒、试炼长廊、狩猎）、冥界牌效果；
// 促销：教官、二重身、谕令王冠 / 死亡之舞两张结局。
import { CARD, NETHER_FORMS, PLAIN, SPACE } from '../../data';
import { EndTurn, GameOver, Moved, type Game, type Gen, cardName, cardWorth, lossWorth } from '../game';
import { alive, craft, hasObj, isChar, regionOf, strength } from '../stats';
import type { CardInst, Player } from '../types';
import { register } from '../registry';
import { type Foe } from '../combat';
import { itemValue, resolveCards } from '../encounter';
import { reaperVisit } from './reaper';

const on = (g: Game) => g.s.options.packs.includes('nether_realm');
const removeAt = (g: Game, space: string, c: CardInst) => {
  g.s.spaces[space].cards = g.s.spaces[space].cards.filter((x) => x !== c);
};
const isNether = (id: string) => CARD[id]?.deck === 'nether';
const huntKills = (p: Player) => p.tokens?.nether ?? 0;
/** 喷吐免疫：火焰巫师、龙盔、龙鳞衫（与龙扩展同一判定，裁定 G5） */
const breathImmune = (p: Player) => isChar(p, 'fire_wizard') || hasObj(p, 'dragon_helm') || hasObj(p, 'dragonscale_shirt');
/** 所有角色的命运总数 */
const allFate = (g: Game) => g.living().reduce((a, q) => a + q.fate, 0);

/** 把一张牌放到某角色所在格，让他立即遭遇（潘多拉魔盒、试炼长廊） */
function* encounterFor(g: Game, q: Player, c: CardInst): Gen<boolean> {
  g.s.spaces[q.space].cards.push(c);
  g.log(`${q.name} 遭遇冥界牌【${cardName(c.id)}】`, { kind: 'card', seat: q.seat, card: c.id, space: q.space });
  try {
    yield* resolveCards(g, q, { blocked: false, noEvade: regionOf(q.space) === 'inner' });
  } catch (e) {
    if (e instanceof EndTurn || e instanceof Moved) return false;
    throw e;
  }
  return !g.s.spaces[q.space].cards.includes(c) || CARD[c.id]?.type !== 'enemy';
}

register({
  ending: {
    end_pandoras_box: {
      id: 'end_pandoras_box', pack: 'nether_realm', name: '潘多拉魔盒',
      text: '第一个抵达谕令王冠的角色封住王冠，此后所有角色都不能恢复或获得生命；他拿（6 × 角色数）张冥界牌，每回合取 6 张逐张丢给其他角色遭遇。其他角色全死他获胜；牌用完时还有人活着，他被杀死，幸存者共享胜利。',
      noHealing: (g) => g.s.ext.pandora !== undefined,
      // 持盒者在牌叠用完之前就死了（比如被自己丢出的咒师波及）：按“牌叠用完、他被杀死”处理，幸存者共享胜利（裁定 N2）
      check(g) {
        const seat = g.s.ext.pandora as number | undefined;
        if (seat === undefined || alive(g.p(seat))) return;
        const left = g.living();
        if (left.length) throw new GameOver(left[0].seat, `潘多拉魔盒的持有者倒下了，幸存者 ${left.map((q) => q.name).join('、')} 共享胜利`, left.map((q) => q.seat));
      },
      *crownArrive(g, p) {
        if (g.s.ext.pandora !== undefined) return;
        g.s.ext.pandora = p.seat;
        const n = 6 * g.living().length;
        const stack: string[] = [];
        for (let i = 0; i < n; i++) {
          const c = g.drawAdventure('nether');
          if (c) stack.push(c.id);
        }
        g.s.ext.pandoraStack = stack;
        g.log(`${p.name} 打开了潘多拉魔盒，封住了谕令王冠（${stack.length} 张冥界牌）`, { kind: 'warn', seat: p.seat });
      },
      *crownTurn(g, p) {
        if (g.s.ext.pandora !== p.seat) return true;
        const stack = (g.s.ext.pandoraStack ??= []) as string[];
        if (!stack.length) {
          const left = g.others(p);
          if (left.length) {
            yield* g.loseLife(p, p.lives, '潘多拉魔盒反噬');
            throw new GameOver(left[0].seat, `潘多拉魔盒耗尽，幸存者 ${left.map((q) => q.name).join('、')} 共享胜利`, left.filter(alive).map((q) => q.seat));
          }
        }
        for (let i = 0; i < 6 && stack.length; i++) {
          const targets = g.others(p);
          if (!targets.length) break;
          const id = stack.pop()!;
          const c = g.inst(id);
          const t = targets.length === 1 ? targets[0] : g.p(Number(yield* g.ask(p.seat, 'target', `潘多拉魔盒：把【${cardName(id)}】丢给谁？`, targets.map((q) => ({ v: String(q.seat), label: q.name, rate: (10 - q.lives) / 10 })))));
          yield* encounterFor(g, t, c);
        }
        return true;
      },
    },
    end_the_gauntlet: {
      id: 'end_the_gauntlet', pack: 'nether_realm', name: '试炼长廊', revealedOnly: true,
      text: '内域每格 1 张、谕令王冠 2 张面朝下的冥界牌；进入内域的格子前先遭遇格上的冥界牌，失败就结束回合，下回合重来（也可以折返，折返时不管冥界牌）；成功后补 1 张。第一个闯过王冠上的牌并抵达谕令王冠的角色获胜。',
      *setup(g) {
        const gl: Record<string, string[]> = {};
        for (const sp of Object.keys(g.s.spaces)) if (SPACE[sp].region === 'inner' && SPACE[sp].pack === 'base') gl[sp] = [];
        gl.crown = [];
        for (const sp of Object.keys(gl)) for (let i = 0; i < (sp === 'crown' ? 2 : 1); i++) {
          const c = g.drawAdventure('nether');
          if (c) gl[sp].push(c.id);
        }
        g.s.ext.gauntlet = gl;
      },
      *crownArrive(g, p) {
        throw new GameOver(p.seat, '闯过了试炼长廊');
      },
      *crownTurn(g, p) {
        // 王冠上的牌还没闯过：再战
        const pend = g.s.ext[`gpend${p.seat}`] as number | undefined;
        const c = pend !== undefined ? g.s.spaces.crown.cards.find((x) => x.uid === pend) : undefined;
        if (c) {
          removeAt(g, 'crown', c);
          if (!(yield* encounterFor(g, p, c)) || !alive(p)) throw new EndTurn('试炼长廊');
          delete g.s.ext[`gpend${p.seat}`];
        }
        throw new GameOver(p.seat, '闯过了试炼长廊');
      },
    },
    end_the_hunt: {
      id: 'end_the_hunt', pack: 'nether_realm', name: '狩猎', revealedOnly: true, crownShared: true,
      text: '抽冒险牌时可以换掉 1 张改抽冥界牌；击败的冥界敌人记在自己名下（死亡也保留）。第一个击败 4 个以上冥界敌人并抵达谕令王冠的角色获胜。',
      crownReady: (g, p) => huntKills(p) >= 4,
      *crownArrive(g, p) {
        if (huntKills(p) >= 4) throw new GameOver(p.seat, `带着 ${huntKills(p)} 个冥界猎物抵达谕令王冠`);
        g.log(`${p.name} 的冥界猎物还不够（${huntKills(p)}/4）`, { seat: p.seat });
      },
      *crownTurn(g, p) {
        if (huntKills(p) >= 4) throw new GameOver(p.seat, `带着 ${huntKills(p)} 个冥界猎物抵达谕令王冠`);
        return true;
      },
    },
    // ---- 促销结局 ----
    end_crown_of_command: {
      id: 'end_crown_of_command', pack: 'promo', name: '谕令王冠',
      text: '独自在谕令王冠上的角色每回合开始施放一次谕令术：掷出 4–6，其他所有角色各失去 1 条生命。王冠上还有别人时必须遭遇他。',
      *crownTurn() {
        return false;
      },
    },
    end_danse_macabre: {
      id: 'end_danse_macabre', pack: 'promo', name: '死亡之舞', requires: ['reaper'],
      text: '★ 死神表掷骰 -1（最低 1）。独自在谕令王冠上的角色每回合派死神去拜访任意一名角色；王冠上还有别人时必须攻击他。',
      *crownTurn(g, p) {
        const t = g.others(p);
        if (!t.length) return true;
        const v = t.length === 1 ? String(t[0].seat) : yield* g.ask(p.seat, 'target', '死亡之舞：派死神去找谁？', t.map((q) => ({ v: String(q.seat), label: q.name, rate: (10 - q.lives) / 10 })));
        const q = g.p(Number(v));
        g.s.reaper = q.space;
        yield* reaperVisit(g, q);
        return true;
      },
    },
  },

  event: {
    *aerochanter(g, p) {
      // 生魂替身：弃法术和失去生命是同一个效果，抽到的人问一次（免掉的话自己也不失去生命）
      const saved = yield* g.fetchSave(p, `弃掉全部 ${p.spells.length} 个法术并失去 1 条生命`, p.spells.length + 2);
      if (!saved) {
        for (const c of p.spells) g.discard(c, p);
        p.spells = [];
      }
      for (const q of g.living().filter((x) => regionOf(x.space) === regionOf(p.space))) if (q !== p || !saved) yield* g.loseLife(q, 1, '风咒师', { fetchAsked: q === p });
    },
    *hydrochanter(g, p) {
      const saved = yield* g.fetchSave(p, `弃掉全部 ${p.followers.length} 名随从并失去 1 条生命`, lossWorth(p.followers) + 2);
      if (!saved) {
        for (const c of [...p.followers]) yield* g.loseFollower(p, c, '水咒师');
        yield* g.fixObjects(p);
      }
      for (const q of g.living().filter((x) => regionOf(x.space) === regionOf(p.space))) if (q !== p || !saved) yield* g.loseLife(q, 1, '水咒师', { fetchAsked: q === p });
    },
    *pyrochanter(g, p) {
      for (const c of p.objects) g.discard(c, p);
      p.objects = [];
      yield* g.fixSpells(p);
      for (const q of g.living().filter((x) => regionOf(x.space) === regionOf(p.space))) yield* g.loseLife(q, 1, '火咒师');
    },
    *necrochanter(g) {
      for (const q of g.living()) yield* g.loseLife(q, 1, '死咒师');
    },
    *goblin_baby(g, p) {
      for (const [sp, st] of Object.entries(g.s.spaces)) {
        if (sp === p.space || ['inner', 'crown'].includes(SPACE[sp].region)) continue;
        for (const c of st.cards.filter((x) => !x.jailed && CARD[x.id]?.sub === 'monster')) {
          removeAt(g, sp, c);
          g.s.spaces[p.space].cards.push(c);
        }
      }
      g.log('哥布林婴儿的哭声把所有怪物都引了过来', { kind: 'warn', space: p.space });
    },
  },

  enemy: {
    arcane_dragon: { *before(g, p) { if (p.spells.length && !breathImmune(p)) yield* g.loseLife(p, 1, '奥术龙的喷吐'); } },
    nether_wyrm: {
      *before(g, p) {
        if (breathImmune(p)) return;
        const [d] = yield* g.roll(p, 1, '冥界巨龙的喷吐', { rate: (x) => (x[0] <= p.fate ? -1 : 1) });
        if (d <= p.fate) yield* g.loseLife(p, 1, '冥界巨龙的喷吐');
      },
    },
    temple_drake: {
      *before(g, p) {
        if (!p.followers.length) return void (yield* g.loseLife(p, 1, '神庙幼龙'));
        const f = p.followers[g.rand(p.followers.length)];
        if (yield* g.fetchSave(p, `【${cardName(f.id)}】被献给神庙幼龙`, cardWorth(f))) return;
        g.log(`【${cardName(f.id)}】被献给了神庙幼龙`, { kind: 'loss', seat: p.seat });
        yield* g.loseFollower(p, f, '神庙幼龙');
        yield* g.fixObjects(p);
      },
    },
    wrathborn_wyvern: { bonusDie: (roll) => roll < 5 },
    glimmer: { noRoll: true },
    // 布卡：不能用随从；克雷尔：不能用物品；波尔杜：不能用法术
    boukha: { noFollowers: true },
    crail: { noObjects: true },
    poldhu: { noSpells: true },
    blink: { noRoll: true },
    // 雾巨人：同雾龙，战前掷的同一对骰子，角色用较低的、它用较高的
    mist_giant: { pairRoll: true },
    changeling: { *before(g, p, c) { yield* takeForm(g, c); } , *onKill(g, p, c) { g.discard(c); yield* g.gainCraft(p, 1); } },
    polymorph: { *before(g, p, c) { yield* takeForm(g, c); }, *onKill(g, p, c) { g.discard(c); g.gainStr(p, 1); } },
    nether_golem: {
      value: (g) => Math.max(1, allFate(g)),
      *onKill(g, p, c) {
        g.discard(c);
        g.replenishFate(p);
      },
    },
    // ---- 促销：二重身 ----
    doppelganger: {
      value: (g, p, psychic) => (psychic ? craft(g.s, p, { psychic: true }) : strength(g.s, p, { battle: true })),
      *onKill(g, p, c) {
        g.discard(c);
        g.gainStr(p, 1);
      },
    },
  },

  stranger: {
    // 促销：教官（留在格上）：每付 3 金币失去一回合，获得 1 点力量或技巧
    *instructor(g, p) {
      while (p.gold >= 3 && (yield* g.yesNo(p.seat, '教官：要不要付 3 金币、失去一回合，学 1 点力量或技巧？', '学', '不学', [0.5, 0], { resp: { src: 'instructor' } }))) {
        g.loseGold(p, 3);
        p.miss++;
        if (yield* g.yesNo(p.seat, '学力量还是技巧？', '力量', '技巧', [strength(g.s, p) >= craft(g.s, p) ? 0.6 : 0.4, 0.5])) g.gainStr(p, 1);
        else yield* g.gainCraft(p, 1);
      }
    },
  },

  onGain: {
    // 冥界祸灵：必须收下（遭遇编号 1 的随从，由事件流程强制收下）
  },

  hooks: [
    {
      fightBonus(g, p, psychic, vs) {
        if (!on(g)) return 0;
        const foe = vs && !('seat' in vs) ? (vs as Foe) : null;
        let n = 0;
        // 冥界祸灵：与你交战的敌人 +4
        if (p.followers.some((f) => f.id === 'nether_bane') && foe) n -= 4;
        for (const c of foe?.cards ?? []) if (c.id === 'atlas_ogre' || c.id === 'titan_wraith') n += p.fate;
        return n;
      },
      *fightResult(g, p, result, psychic, vs) {
        if (!on(g)) return result;
        const foe = vs && !('seat' in vs) ? (vs as Foe) : null;
        const lf = g.s.ext.lastFight as { myRoll?: number; foeRoll?: number } | undefined;
        // 冥界祸灵：上一场战斗没有真的失去生命（被盔甲挡下等）就作废
        if (g.s.ext.baneMove === p.seat) delete g.s.ext.baneMove;
        if (g.s.ext.stalkerKill === p.seat) delete g.s.ext.stalkerKill;
        // 冥界疫魔 / 冥界苦魂：攻击骰低于它的攻击骰就被杀死
        if (foe?.cards?.some((c) => c.id === 'nether_blight' || c.id === 'nether_torment') && lf?.myRoll !== undefined && lf.foeRoll !== undefined && lf.myRoll < lf.foeRoll) {
          g.log(`${p.name} 的攻击骰比${foe.name}低，被当场杀死`, { kind: 'warn', seat: p.seat });
          yield* g.loseLife(p, p.lives, foe.name);
          return 'lose';
        }
        // 冥界祸灵：失去生命后投奔左边的角色
        if (result === 'lose' && foe) {
          const bane = p.followers.find((f) => f.id === 'nether_bane');
          if (bane) g.s.ext.baneMove = p.seat;
        }
        // 死亡追猎者（冥界重印）：战斗或灵能战斗落败并失去生命就被杀死。圣池原牌按 id 'deathstalker' 由圣池包结算，这里只管 '_n'
        if (result === 'lose' && p.followers.some((f) => f.id === 'deathstalker_n')) g.s.ext.stalkerKill = p.seat;
        // 狩猎：击败的冥界敌人记在名下
        if (result === 'win' && g.s.ending === 'end_the_hunt' && foe?.cards) {
          const n = foe.cards.filter((c) => isNether(c.id) && CARD[c.id]?.type === 'enemy').length;
          if (n) {
            p.tokens ??= {};
            p.tokens.nether = (p.tokens.nether ?? 0) + n;
            g.log(`${p.name} 的冥界猎物：${p.tokens.nether}`, { kind: 'gain', seat: p.seat });
          }
        }
        return result;
      },
      *afterVictory(g, p) {
        // 死亡追猎者（冥界重印）：在战斗或灵能战斗中击败生物或角色后，可以弃掉它
        const ds = p.followers.find((f) => f.id === 'deathstalker_n');
        if (ds && (yield* g.yesNo(p.seat, '赢了：要不要甩掉死亡追猎者？', '甩掉', '留着', [1, -1], { resp: { src: 'deathstalker' } }))) yield* g.loseFollower(p, ds, '甩掉死亡追猎者');
      },
      *turnEnd(g) {
        delete g.s.ext.baneMove;
        delete g.s.ext.stalkerKill;
        delete g.s.ext.fightLoss;
      },
      // 记下这次失去生命是不是战斗落败造成的（盔甲等挡下时走不到这里，也就不会被冥界祸灵 / 死亡追猎者误判）
      *saveLife(g, p, why, opts) {
        if (opts?.fight) g.s.ext.fightLoss = p.seat;
        else if (g.s.ext.fightLoss === p.seat) delete g.s.ext.fightLoss;
        return false;
      },
      *afterLoseLife(g, p) {
        const fromFight = g.s.ext.fightLoss === p.seat;
        delete g.s.ext.fightLoss;
        if (!fromFight) return;
        if (g.s.ext.stalkerKill === p.seat) {
          delete g.s.ext.stalkerKill;
          if (alive(p) && p.followers.some((f) => f.id === 'deathstalker_n')) {
            g.log(`死亡追猎者扑向了 ${p.name}`, { kind: 'warn', seat: p.seat });
            yield* g.loseLife(p, p.lives, '死亡追猎者');
            return;
          }
        }
        if (g.s.ext.baneMove !== p.seat) return;
        delete g.s.ext.baneMove;
        const bane = p.followers.find((f) => f.id === 'nether_bane');
        if (!bane) return;
        const n = g.s.players.length;
        for (let k = 1; k < n; k++) {
          const q = g.p((p.seat + k) % n);
          if (!alive(q)) continue;
          p.followers = p.followers.filter((f) => f !== bane);
          q.followers.push(bane);
          g.log(`冥界祸灵离开 ${p.name}，缠上了 ${q.name}`, { kind: 'warn', seat: q.seat });
          return;
        }
      },
      *afterDraw(g, p, drawn) {
        // 狩猎：可以换掉 1 张改抽冥界牌
        if (g.s.ending !== 'end_the_hunt' || !drawn.length) return;
        const st = g.s.spaces[p.space];
        const list = drawn.filter((c) => st.cards.includes(c));
        if (!list.length) return;
        const strong = Math.max(strength(g.s, p, { battle: true }), craft(g.s, p, { psychic: true })) >= 8;
        const v = yield* g.ask(p.seat, 'choice', '狩猎：要不要换掉 1 张牌，改抽冥界牌？', [{ v: 'keep', label: '不换', rate: 0 }, ...list.map((c) => ({ v: String(c.uid), label: `换掉【${cardName(c.id)}】`, rate: strong && huntKills(p) < 4 ? 0.3 - itemValue(g, p, c) : -0.3 }))], { resp: { def: 'keep', src: 'end_the_hunt' } });
        const c = list.find((x) => String(x.uid) === v);
        if (!c) return;
        const r = yield* g.drawCard(p, 'nether');
        if (!r) return;
        removeAt(g, p.space, c);
        g.discard(c);
        st.cards.push(r);
        g.log(`${p.name} 改抽到冥界牌【${cardName(r.id)}】`, { kind: 'card', seat: p.seat, card: r.id, space: p.space });
      },
      *landOverride(g, p) {
        // 潘多拉魔盒：王冠已封，被抛到危难平原
        if (p.space === 'crown' && g.s.ext.pandora !== undefined && g.s.ext.pandora !== p.seat) {
          g.moveTo(p, PLAIN, '被魔盒的力量抛回');
          p.inner = { done: true };
          return false;
        }
        // 试炼长廊：先遭遇格上的冥界牌
        const gl = g.s.ext.gauntlet as Record<string, string[]> | undefined;
        if (!gl || p.back || !gl[p.space] || p.seat !== g.s.active) return false;
        const pend = g.s.ext[`gpend${p.seat}`] as number | undefined;
        let c = pend !== undefined ? g.s.spaces[p.space].cards.find((x) => x.uid === pend) : undefined;
        if (!c) {
          const id = gl[p.space].shift();
          if (!id) return false;
          c = g.inst(id);
        } else removeAt(g, p.space, c);
        const ok = yield* encounterFor(g, p, c);
        if (!ok || !alive(p)) {
          // 敌人还在格上：下回合再来
          if (g.s.spaces[p.space].cards.includes(c)) g.s.ext[`gpend${p.seat}`] = c.uid;
          throw new EndTurn('试炼长廊');
        }
        delete g.s.ext[`gpend${p.seat}`];
        const r = g.drawAdventure('nether');
        if (r) gl[p.space].push(r.id);
        // 王冠上的两张都要闯过
        if (p.space === 'crown' && gl.crown.length > (r ? 1 : 0)) return yield* gauntletCrown(g, p, gl);
        return false;
      },
      *innerMove(g, p) {
        // 试炼长廊：上回合没闯过的牌，再来一次或折返
        const pend = g.s.ext[`gpend${p.seat}`] as number | undefined;
        if (pend === undefined) return null;
        if (!g.s.spaces[p.space].cards.some((x) => x.uid === pend)) {
          delete g.s.ext[`gpend${p.seat}`];
          return null;
        }
        if (yield* g.yesNo(p.seat, '试炼长廊：再次挑战这张冥界牌，还是折返？', '再战', '折返', [0.4, 0.2])) return true;
        delete g.s.ext[`gpend${p.seat}`];
        p.back = true;
        return null;
      },
    },
  ],
});

/** 换生灵 / 变形怪：掷骰决定形态（数值记在 c.n，作为基础值 0 的加值） */
function* takeForm(g: Game, c: CardInst): Gen {
  const f = NETHER_FORMS[c.id];
  if (!f) return;
  const d = g.d6();
  c.n = f.values[d - 1];
  g.log(`【${cardName(c.id)}】化作${f.names[d - 1]}（${f.stat === 'str' ? '力量' : '技巧'} ${c.n}）`, { kind: 'roll', dice: [d] });
}

/** 试炼长廊：王冠上的第二张牌 */
function* gauntletCrown(g: Game, p: Player, gl: Record<string, string[]>): Gen<boolean> {
  const id = gl.crown.shift();
  if (!id) return false;
  const c = g.inst(id);
  const ok = yield* encounterFor(g, p, c);
  if (!ok || !alive(p)) {
    if (g.s.spaces[p.space].cards.includes(c)) g.s.ext[`gpend${p.seat}`] = c.uid;
    throw new EndTurn('试炼长廊');
  }
  return false;
}
