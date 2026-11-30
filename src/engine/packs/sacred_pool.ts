// 扩展包：圣池（The Sacred Pool）。任务奖励（可选规则）、马厩牌、阵营类卡牌、4 名角色、3 张结局和卡牌效果。
import { CARD, CHARACTER, SACRED_POOL_ALIGNMENT_STR, SACRED_POOL_LIVERY_PRICES, SPACE, SPACES } from '../../data';
import { EndTurn, GameOver, Moved, type Game, type Gen, cardName, spaceName } from '../game';
import {
  alive, craft, darkFate, fateValue, hasFol, isChar, kindOf, lifeValue, lightFate, regionOf, spellLimit, spendLight, strength,
} from '../stats';
import type { Alignment, CardInst, Option, Player } from '../types';
import { ALIGN_ZH } from '../types';
import { REG, register } from '../registry';
import { encounterCharacter, enemyValue, fightCreature, type Foe } from '../combat';
import { acceptQuest, itemValue, keepTrophy, pray, spaceEffect } from '../encounter';
import { missTurn } from '../effects';
import { pickSpace, regionSpaces } from '../turn';
import { castFromMenu } from '../spells';

const on = (g: Game) => g.s.options.packs.includes('sacred_pool');
const rewardsOn = (g: Game) => on(g) && g.s.options.variants.includes('rewards');
const spacesOfKind = (kind: string) => SPACES.filter((s) => s.kind === kind).map((s) => s.id);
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

// ---------- 任务奖励 ----------

/** 拿 1 张任务奖励：立即结算的当场生效，保留型放进奖励区 */
function* gainReward(g: Game, p: Player, id?: string): Gen {
  const deck = (g.s.decks.reward ??= []);
  const rid = id ?? deck.pop();
  if (!rid) return void g.log('任务奖励已经发完了');
  g.log(`${p.name} 获得任务奖励【${cardName(rid)}】`, { kind: 'gain', seat: p.seat, card: rid });
  switch (rid) {
    case 'qr_a_familiar_prize': {
      const ids = Object.keys(g.s.purchase).filter((x) => g.s.purchase[x] > 0);
      if (ids.length) {
        const v = yield* g.ask(p.seat, 'take', '熟悉的奖赏：免费拿 1 张购买牌', ids.map((x) => ({ v: x, label: cardName(x), rate: itemValue(g, p, { uid: 0, id: x }) })));
        const it = g.takePurchase(v);
        if (it) yield* g.give(p, it);
      }
      return;
    }
    case 'qr_a_favour_owed':
      return yield* drawUntil(g, p, 'follower');
    case 'qr_dream_prize':
      return yield* drawUntil(g, p, 'magic');
    case 'qr_lightning_trap':
      g.s.extraTurns += 2;
      g.log(`${p.name} 将连续进行三个回合`, { kind: 'warn', seat: p.seat });
      return;
    case 'qr_pastoral_tune':
      yield* takeStable(g, p, null, '牧歌：免费拿 1 张马厩牌');
      return;
    case 'qr_rite_of_passage':
      g.gainLife(p, 1);
      g.gainFate(p, 1);
      g.gainGold(p, 1);
      yield* g.gainSpell(p, 1);
      return;
    case 'qr_the_magic_door': {
      const spaces = Object.keys(g.s.spaces).filter((x) => !['inner', 'crown'].includes(regionOf(x)) && x !== 'c30');
      const to = yield* pickSpace(g, p, spaces, '魔法之门：传送到');
      g.moveTo(p, to, '穿过魔法之门');
      return;
    }
    case 'qr_the_whispers': {
      const t = g.p(Number(yield* g.ask(p.seat, 'target', '低语：改变谁的阵营？', g.living().map((q) => ({ v: String(q.seat), label: `${q.name}（${ALIGN_ZH[q.align]}）` })))));
      const a = (yield* g.ask(p.seat, 'choice', `把 ${t.name} 改为`, (['good', 'neutral', 'evil'] as Alignment[]).filter((x) => x !== t.align).map((x) => ({ v: x, label: ALIGN_ZH[x] })))) as Alignment;
      t.alignTurn = -1;
      g.setAlign(t, a);
      return;
    }
    case 'qr_vast_wealth':
      g.gainGold(p, 3);
      return;
    case 'qr_vengeance_hex': {
      const qs = g.others(p);
      if (!qs.length) return;
      const t = g.p(Number(yield* g.ask(p.seat, 'target', '复仇咒：选择一名角色', qs.map((q) => ({ v: String(q.seat), label: q.name, rate: 0.5 })))));
      const [d] = yield* g.roll(p, 1, '复仇咒', { rate: (x) => (x[0] === 1 ? -1 : 1) });
      g.toadify(d === 1 ? p : t);
      return;
    }
    case 'qr_luck_of_the_dead':
      // 简化：直接获得 4 点命运
      g.gainFate(p, 4);
      return;
    case 'qr_ancient_names': {
      const held: string[] = [];
      for (let i = 0; i < 4; i++) {
        const s = g.drawSpellCard();
        if (s) held.push(s.id);
      }
      g.s.ext[`names${p.seat}`] = held;
      (p.rewards ??= []).push(rid);
      return;
    }
  }
  (p.rewards ??= []).push(rid);
  yield* g.fixSpells(p);
}

/** 弃掉一张任务奖励：移出游戏（圣池结局下面朝下留着计数） */
function dropReward(g: Game, p: Player, id: string) {
  p.rewards = (p.rewards ?? []).filter((x, i, a) => i !== a.indexOf(id));
  if (g.s.ending === 'end_sacred_pool') g.s.ext[`poolDown${p.seat}`] = ((g.s.ext[`poolDown${p.seat}`] as number | undefined) ?? 0) + 1;
}
const rewardCount = (g: Game, p: Player) => (p.rewards?.length ?? 0) + ((g.s.ext[`poolDown${p.seat}`] as number | undefined) ?? 0);

/** 连续抽冒险牌直到翻出某类型，可以拿走它 */
function* drawUntil(g: Game, p: Player, type: string): Gen {
  for (let i = 0; i < 60; i++) {
    const c = g.drawAdventure('adventure');
    if (!c) return;
    if (CARD[c.id]?.type !== type) {
      g.discard(c);
      continue;
    }
    g.log(`翻出了【${cardName(c.id)}】`, { kind: 'card', card: c.id });
    yield* g.give(p, c);
    return;
  }
}

/** 从马厩牌堆拿一张（kind 指定种类；null 任选），可选付钱 */
function* takeStable(g: Game, p: Player, kind: string | null, prompt: string, price?: (id: string) => number): Gen<boolean> {
  const deck = g.s.decks.stables ?? [];
  const ids = [...new Set(deck)].filter((id) => !kind || kindOf(id) === kind).filter((id) => !price || p.gold >= price(id));
  if (!ids.length) return false;
  const opts: Option[] = ids.map((id) => ({ v: id, label: `${cardName(id)}${price ? `（${price(id)} 金币）` : ''}`, rate: itemValue(g, p, { uid: 0, id }) - (price ? price(id) * 0.12 : 0) }));
  if (price) opts.push({ v: 'none', label: '不买', rate: 0 });
  const v = ids.length === 1 && !price ? ids[0] : yield* g.ask(p.seat, 'buy', prompt, opts);
  if (v === 'none') return false;
  if (price) g.loseGold(p, price(v));
  const c = g.takeShop('stables', v);
  if (c) yield* g.give(p, c);
  return !!c;
}

/** 律法使者 / 圣池版的许愿 */
function* wish(g: Game, p: Player, who: string): Gen {
  const v = yield* g.ask(p.seat, 'choice', `${who}：许一个愿`, [
    { v: 'spell', label: '1 个法术', rate: p.spells.length < spellLimit(g.s, p) ? 0.5 : -1 },
    { v: 'str', label: '1 点力量', rate: 0.7 },
    { v: 'craft', label: '1 点技巧', rate: 0.65 },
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
    const to = yield* pickSpace(g, p, regionSpaces(p.space).filter((x) => x !== p.space), '传送到');
    g.moveTo(p, to, `被${who}传送`);
    throw new Moved(true);
  }
}

/** 救赎者 / 叛离者 / 仪式大师：翻开时向某些阵营收取，交给第一个来访的另一阵营 */
const COLLECTORS: Record<string, { payers: Alignment[]; receiver: Alignment; what: 'fate' | 'gold' | 'life' }> = {
  redeemer: { payers: ['evil', 'neutral'], receiver: 'good', what: 'fate' },
  renegade: { payers: ['good', 'evil'], receiver: 'neutral', what: 'gold' },
  ritual_master: { payers: ['good', 'neutral'], receiver: 'evil', what: 'life' },
};
const WHAT_ZH = { fate: '命运', gold: '金币', life: '生命' };

/** 恶魔领主结局：王冠上的连战（技巧 12、4 条命） */
function* demonLord(g: Game, p: Player): Gen {
  let lives = (g.s.ext.demonLives as number | undefined) ?? 4;
  while (lives > 0 && alive(p)) {
    const r = yield* fightCreature(g, p, { name: '恶魔领主', value: 12, psychic: true, inner: true }, { noEvade: true, noProxy: true });
    if (!alive(p)) return;
    if (r !== 'win') {
      g.s.ext.demonLives = lives;
      throw new EndTurn('败给恶魔领主');
    }
    lives--;
    g.s.ext.demonLives = lives;
    g.log(`恶魔领主失去 1 条命，还剩 ${lives} 条`, { kind: 'warn', seat: p.seat });
  }
  if (lives <= 0) throw new GameOver(p.seat, '夺走了恶魔领主的最后一条命');
}

/** 审判日：所有人投命运，然后掷骰审判 */
function* judgementDay(g: Game, p: Player): Gen {
  if (g.s.ext.judged) return;
  g.s.ext.judged = true;
  let light = 0;
  let dark = 0;
  const n = g.s.players.length;
  for (let k = 0; k < n; k++) {
    const q = g.p((p.seat + k) % n);
    if (!alive(q)) continue;
    const v = yield* g.ask(q.seat, 'choice', `审判日：为 ${p.name} 投下光明还是黑暗？`, [
      { v: 'light', label: '光明（审判点数 +1）', rate: q === p || q.align === p.align ? 0.6 : -0.3 },
      { v: 'dark', label: '黑暗（审判点数 -1）', rate: q === p || q.align === p.align ? -0.3 : 0.6 },
    ]);
    if (v === 'light') light++;
    else dark++;
  }
  const [d] = yield* g.roll(p, 1, `审判日（+${light} −${dark}）`, { fate: false });
  const r = Math.max(1, d + light - dark);
  g.log(`审判结果：${r}`, { kind: 'warn' });
  if (r === 1) {
    g.log('无人被认定配得上胜利：审判日作废，改为照常使用谕令术', { kind: 'warn' });
    g.s.ending = 'command';
    return;
  }
  if (r <= 3) return void (yield* g.loseLife(p, p.lives, '审判日'));
  if (r <= 5) {
    const allies = g.living().filter((q) => q.align === p.align).map((q) => q.name);
    throw new GameOver(p.seat, `审判日：${ALIGN_ZH[p.align]}阵营（${allies.join('、')}）一同获胜`);
  }
  throw new GameOver(p.seat, '审判日：被认定配得上胜利');
}

register({
  ending: {
    end_demon_lord: {
      id: 'end_demon_lord', pack: 'sacred_pool', name: '恶魔领主',
      text: '王冠上的角色必须用技巧攻击恶魔领主（技巧 12、4 条命），每胜一次夺他 1 条命并接着再战；落败或平手则回合结束，下回合继续。夺走最后一条命的角色获胜。王冠上没人时他回满；有人在王冠上时，其他人不能穿过威能之门。',
      *turnStart(g) {
        if (!g.living().some((q) => q.space === 'crown') && ((g.s.ext.demonLives as number | undefined) ?? 4) < 4) {
          g.s.ext.demonLives = 4;
          g.log('王冠上空无一人，恶魔领主恢复了全部生命');
        }
      },
      *crownArrive(g, p) {
        yield* demonLord(g, p);
      },
      *crownTurn(g, p) {
        yield* demonLord(g, p);
        return true;
      },
    },
    end_judgement_day: {
      id: 'end_judgement_day', pack: 'sacred_pool', name: '审判日',
      text: '第一个登上王冠的角色接受审判：每名角色投光明（+1）或黑暗（−1），他再掷 1 骰：1 审判作废，改用谕令术；2–3 他被杀死；4–5 他和同阵营的角色一同获胜；6+ 他获胜。',
      *crownArrive(g, p) {
        yield* judgementDay(g, p);
      },
      *crownTurn(g, p) {
        if (g.s.ending !== 'end_judgement_day') return false;
        yield* judgementDay(g, p);
        return false;
      },
    },
    end_sacred_pool: {
      id: 'end_sacred_pool', pack: 'sacred_pool', name: '圣池', revealedOnly: true,
      text: '回合开始时没有术士任务的角色可以接 1 个；弃掉的任务奖励面朝下留着计数，阵亡也保留。第一个带着 4 张以上任务奖励登上谕令王冠的角色获胜。',
      crownReady: (g, p) => rewardCount(g, p) >= 4,
      *turnStart(g, p) {
        if (alive(p) && !p.quest && (yield* g.yesNo(p.seat, '圣池：接受 1 个术士任务？', '接受', '不接', [0.6, 0]))) yield* acceptQuest(g, p, 'q_fm_roll');
      },
      *crownArrive(g, p) {
        const n = rewardCount(g, p);
        if (n >= 4) throw new GameOver(p.seat, `带着 ${n} 张任务奖励登上谕令王冠`);
        g.log(`${p.name} 的任务奖励还不够（${n}/4）`, { seat: p.seat });
      },
      *crownTurn(g, p) {
        const n = rewardCount(g, p);
        if (n >= 4) throw new GameOver(p.seat, `带着 ${n} 张任务奖励登上谕令王冠`);
        return true;
      },
    },
  },

  event: {
    *angel_of_mercy(g, p) {
      g.heal(p);
    },
    *avatar_of_justice(g, p) {
      if (p.align === 'neutral') g.gainStr(p, 1);
      else {
        p.alignTurn = -1;
        g.setAlign(p, 'neutral');
      }
    },
    *discordant_dirge(g) {
      const foes = g.s.advDiscard.filter((id) => CARD[id]?.type === 'enemy');
      g.s.advDiscard = g.s.advDiscard.filter((id) => CARD[id]?.type !== 'enemy');
      for (let i = foes.length - 1; i > 0; i--) {
        const j = g.rand(i + 1);
        [foes[i], foes[j]] = [foes[j], foes[i]];
      }
      g.s.adventure.push(...foes);
      g.log(`不谐挽歌：${foes.length} 个敌人回到了冒险牌堆顶`, { kind: 'warn' });
    },
    *equinox(g, p, c, rest) {
      void c;
      for (const q of g.living()) if (q !== p && q.align !== 'neutral') yield* missTurn(g, q, false);
      if (p.align !== 'neutral') yield* missTurn(g, p, rest);
    },
    *glorious_hymn(g, p, c, rest) {
      void c;
      for (const q of g.living()) if (q !== p && q.align !== 'good') yield* missTurn(g, q, false);
      if (p.align !== 'good') yield* missTurn(g, p, rest);
    },
    *fallen_angel(g, p) {
      if (p.fate > 0) {
        p.fate = 0;
        p.dark = 0;
        g.log(`${p.name} 失去了全部命运`, { kind: 'loss', seat: p.seat });
      } else yield* g.loseLife(p, 2, '堕落天使');
    },
    *fortunes_fool(g) {
      g.s.ext.foolUntil = g.s.round + 2;
      for (const q of g.s.players) q.noFate = true;
      g.log('命运弄人：两轮之内所有人都不能获得或花费命运', { kind: 'warn' });
    },
    *hate_monger(g, p) {
      const fol = p.followers.filter((f) => f.id !== 'cursed_by_a_hag');
      if (!fol.length) return;
      const f = fol[g.rand(fol.length)];
      g.log(`${cardName(f.id)}受到煽动，向你发起攻击`, { kind: 'warn', seat: p.seat });
      yield* fightCreature(g, p, { name: cardName(f.id), value: 3, psychic: true }, { noEvade: true });
      if (p.followers.includes(f)) dropCard(g, p, f);
    },
    *portent(g) {
      for (const q of g.living()) if (!q.quest && (yield* g.yesNo(q.seat, '预兆：接受 1 个术士任务？', '接受', '不接', [0.4, 0]))) yield* acceptQuest(g, q, 'q_fm_roll');
    },
    *rumour_of_riches_pool(g, p) {
      const d = g.d6();
      g.s.ext.rumourPool = { region: regionOf(p.space), gold: d };
      g.log(`传闻说本区域藏着 ${d} 金币：移动掷出 1 的角色可以拿走 1 金币`, { kind: 'roll', dice: [d] });
    },
    *spiteful_imp(g, p) {
      const qs = g.others(p).filter((q) => !['inner', 'crown'].includes(regionOf(q.space)) && q.space !== 'c30');
      if (!qs.length) return;
      const t = g.p(Number(yield* g.ask(p.seat, 'target', '怀恨小鬼：传送到谁那里（必须遭遇他）？', qs.map((q) => ({ v: String(q.seat), label: `${q.name}（${spaceName(q.space)}）`, rate: (strength(g.s, p, { battle: true }) - strength(g.s, q, { battle: true })) / 4 })))));
      g.moveTo(p, t.space, '被小鬼传送');
      yield* encounterCharacter(g, p, t, true);
      throw new EndTurn();
    },
  },

  enemy: {
    firemane: {
      *onKill(g, p, c) {
        yield* keepTrophy(g, p, c, false);
        if ((g.s.decks.stables ?? []).some((id) => kindOf(id) === 'riding_horse') && (yield* g.yesNo(p.seat, '火鬃马：改为从马厩牌堆拿 1 匹坐骑（交出这张战利品）？', '要坐骑', '留作战利品', [0.5, 0.2]))) {
          p.trophies = p.trophies.filter((x) => x !== c);
          g.discard(c);
          yield* takeStable(g, p, 'riding_horse', '拿哪匹？');
        }
      },
    },
    fel_steed: {
      *onKill(g, p, c) {
        yield* keepTrophy(g, p, c, true);
        if ((g.s.decks.stables ?? []).some((id) => kindOf(id) === 'warhorse') && (yield* g.yesNo(p.seat, '邪魔战驹：改为从马厩牌堆拿 1 匹战马（交出这张战利品）？', '要战马', '留作战利品', [0.6, 0.2]))) {
          p.trophies = p.trophies.filter((x) => x !== c);
          g.discard(c);
          yield* takeStable(g, p, 'warhorse', '拿哪匹？');
        }
      },
    },
    infernal_legion: {
      *before(g, p) {
        if (p.align === 'evil' && (yield* g.yesNo(p.seat, '地狱军团放邪恶角色通行：回避它？', '回避', '攻击', [0.8, 0]))) return 'skip';
      },
    },
    heavenly_host: {
      *before(g, p) {
        if (p.align === 'good' && (yield* g.yesNo(p.seat, '天军放善良角色通行：回避它？', '回避', '攻击', [0.8, 0]))) return 'skip';
      },
    },
    vindicator: {
      value: (g, p) => SACRED_POOL_ALIGNMENT_STR.vindicator[p.align],
      *onKill(g, p, c) {
        g.discard(c);
        g.gainStr(p, 1);
      },
    },
    wrathborn_knight: { bonusDie: (r) => r < 4 },
    wrathborn_warrior: { bonusDie: (r) => r < 2 },
    wrathborn_acolyte: { bonusDie: (r) => r < 2 },
    wrathborn_witch: { bonusDie: (r) => r < 4 },
    wretched: { noFate: true },
    shadowsoul: { noFate: true },
    dark_fey: { extraDie: true },
    swamp_siren: {
      *onDefeat(g, p) {
        g.s.ext[`siren${p.seat}`] = true;
      },
    },
    ebony_sentinel: { noEvade: true },
    ivory_sentinel: { noEvade: true },
  },

  onDraw: {
    *deathstalker(g, p, c) {
      p.followers.push(c);
      g.log(`${p.name} 被死亡追猎者盯上了`, { kind: 'warn', seat: p.seat, card: c.id });
      return true;
    },
    *false_prophet(g, p, c) {
      p.followers.push(c);
      g.log(`${p.name} 被伪先知缠上了`, { kind: 'warn', seat: p.seat, card: c.id });
      return true;
    },
    *redeemer(g, p, c) {
      collect(g, c);
      return false;
    },
    *renegade(g, p, c) {
      collect(g, c);
      return false;
    },
    *ritual_master(g, p, c) {
      collect(g, c);
      return false;
    },
  },

  stranger: {
    *augur(g, p, c) {
      const cards: string[] = [];
      for (let i = 0; i < 6 && g.s.adventure.length; i++) cards.push(g.s.adventure.pop()!);
      const events = cards.filter((id) => CARD[id]?.type === 'event');
      for (const id of cards) if (CARD[id]?.type !== 'event') g.s.advDiscard.push(id);
      // 事件按原顺序放回牌堆顶（简化：不让玩家重排）
      g.s.adventure.push(...events.reverse());
      g.log(`占卜师：${events.length} 张事件被放回了冒险牌堆顶`, { seat: p.seat });
      if (!events.length) discardHere(g, p, c);
    },
    *grace_hearted(g, p) {
      const opts: Option[] = [];
      if (p.fate < fateValue(p)) opts.push({ v: 'fate', label: '恢复 1 点命运', rate: 0.3 });
      if (p.lives < lifeValue(p)) opts.push({ v: 'life', label: '恢复 1 条生命', rate: 0.6 });
      if (!opts.length) return;
      const v = opts.length === 1 ? opts[0].v : yield* g.ask(p.seat, 'choice', '仁心者', opts);
      if (v === 'fate') g.replenishFate(p, 1);
      else g.heal(p, 1);
    },
    *lawbringer(g, p, c) {
      if (p.align !== 'neutral') return void g.log('律法使者只理会中立的角色', { seat: p.seat });
      discardHere(g, p, c);
      yield* wish(g, p, '律法使者');
    },
    *redeemer(g, p, c) {
      yield* payout(g, p, c);
    },
    *renegade(g, p, c) {
      yield* payout(g, p, c);
    },
    *ritual_master(g, p, c) {
      yield* payout(g, p, c);
    },
    *warlocks_apprentice(g, p, c) {
      if (!p.quest) {
        if (!(yield* g.yesNo(p.seat, '术士学徒：接受 1 个术士任务？', '接受', '不接', [0.5, 0]))) return;
        discardHere(g, p, c);
        yield* acceptQuest(g, p, 'q_fm_roll');
      } else {
        g.s.extraTurns++;
        g.log(`${p.name} 本回合后再进行一个回合`, { kind: 'warn', seat: p.seat });
      }
    },
  },

  place: {
    *cathedral(g, p) {
      yield* spaceEffect(g, p, 'chapel');
    },
    *necropolis(g, p) {
      yield* spaceEffect(g, p, 'graveyard');
    },
    *glittering_gorge(g, p, c) {
      if (c.n === undefined) c.n = 4;
      c.n--;
      g.gainGold(p, 1);
      if (c.n <= 0) discardHere(g, p, c);
    },
    *livery_stable(g, p) {
      yield* takeStable(g, p, null, '马行：买一匹', (id) => SACRED_POOL_LIVERY_PRICES[CARD[id].en] ?? 3);
    },
    *reliquary(g, p, c) {
      if (!c.held) {
        c.held = [];
        for (let i = 0; i < 4; i++) {
          const r = g.s.decks.reward?.pop();
          if (r) c.held.push(r);
        }
      }
      const tal = p.objects.find((o) => kindOf(o.id) === 'talisman');
      if (!tal || !c.held.length) return;
      const v = yield* g.ask(p.seat, 'choice', '遗物龛：弃掉 1 张护符，换 1 张任务奖励？', [{ v: 'none', label: '不换', rate: 0.2 }, ...c.held.map((id) => ({ v: id, label: cardName(id), hint: CARD[id].text, rate: 0 }))]);
      if (v === 'none') return;
      c.held.splice(c.held.indexOf(v), 1);
      dropCard(g, p, tal);
      if (!c.held.length) discardHere(g, p, c);
      yield* gainReward(g, p, v);
    },
  },

  spell: {
    cheat_fate: {
      when: ['other'],
      usable: (g, p, t) => !!t && 'fate' in t && (t as Player).fate > 0,
      rate: 0.3,
      *castOn(g, p, t) {
        const n = t.fate;
        t.fate = 0;
        t.dark = 0;
        g.gainFate(p, n);
      },
    },
    generosity: {
      when: ['other'],
      usable: (g, p, t) => !!t && 'gold' in t && (t as Player).gold > 0,
      rate: 0.4,
      *castOn(g, p, t) {
        g.gainGold(p, t.gold);
        t.gold = 0;
      },
    },
    life_tap: {
      when: ['other'],
      rate: 0.3,
      *castOn(g, p, t) {
        yield* g.loseLife(t, 1, '汲命术');
        g.gainLife(p, 1);
      },
    },
    invoke_favour: {
      when: ['other'],
      rate: 0,
      *castOn(g, p, t) {
        yield* pray(g, t, 'temple');
      },
    },
    vindication: {
      when: ['other'],
      rate: 0,
      *castOn(g, p, t) {
        const [d] = yield* g.roll(t, 1, '神裁术', { rate: (x) => [0, -1, -0.6, -0.4, 0, 0.6, 0.4][x[0]] });
        if (d === 1) yield* g.loseLife(t, t.lives, '神裁术');
        else if (d === 2) yield* g.loseLife(t, 2, '神裁术');
        else if (d === 3) {
          t.fate = 0;
          t.dark = 0;
        } else if (d === 5) g.heal(t);
        else if (d === 6) g.replenishFate(t);
      },
    },
    temporary_change: {
      when: ['start'],
      rate: -0.2,
      *cast(g, p) {
        const t = g.p(Number(yield* g.ask(p.seat, 'target', '暂时转变：改变谁的阵营？', g.living().map((q) => ({ v: String(q.seat), label: `${q.name}（${ALIGN_ZH[q.align]}）` })))));
        const a = (yield* g.ask(p.seat, 'choice', `把 ${t.name} 暂时改为`, (['good', 'neutral', 'evil'] as Alignment[]).filter((x) => x !== t.align).map((x) => ({ v: x, label: ALIGN_ZH[x] })))) as Alignment;
        const from = t.align;
        t.alignTurn = -1;
        if (g.setAlign(t, a)) g.s.ext[`tempAlign${t.seat}`] = { until: g.s.round + 2, from };
      },
    },
  },

  hooks: [
    {
      *setup(g) {
        if (!on(g)) return;
        const list = g.s.decks.reward;
        if (list) for (let i = list.length - 1; i > 0; i--) {
          const j = g.rand(i + 1);
          [list[i], list[j]] = [list[j], list[i]];
        }
      },
      *charStart(g, p) {
        // 侠义骑士 / 恐怖骑士：开局从马厩牌堆拿坐骑 / 战马
        if (isChar(p, 'chivalric_knight')) yield* takeStable(g, p, 'riding_horse', '侠义骑士：开局的坐骑');
        if (isChar(p, 'dread_knight')) yield* takeStable(g, p, 'warhorse', '恐怖骑士：开局的战马');
      },
      *onDeath(g, p) {
        // 任务奖励随角色阵亡全部弃掉（圣池结局下面朝下留着）
        if (g.s.ending === 'end_sacred_pool') g.s.ext[`poolDown${p.seat}`] = rewardCount(g, p);
        p.rewards = [];
        delete g.s.ext[`names${p.seat}`];
      },
      *questReward(g, p) {
        // 誓约随从：完成任务时离开
        for (const f of [...p.followers]) if (f.id === 'oathsworn_guide' || f.id === 'oathsworn_oracle') dropCard(g, p, f);
        if (!rewardsOn(g) || !g.s.decks.reward?.length) return false;
        if (!(yield* g.yesNo(p.seat, '完成任务：拿护符，还是抽 1 张任务奖励？', '护符', '任务奖励', [p.objects.some((o) => kindOf(o.id) === 'talisman') ? -0.3 : 0.7, 0]))) {
          yield* gainReward(g, p);
          return true;
        }
        return false;
      },
      *turnStart(g, p) {
        // 命运弄人到期
        const fool = g.s.ext.foolUntil as number | undefined;
        if (fool !== undefined && g.s.round >= fool) {
          delete g.s.ext.foolUntil;
          for (const q of g.s.players) q.noFate = false;
          g.log('命运弄人的效果结束了');
        }
        // 暂时转变到期
        const tmp = g.s.ext[`tempAlign${p.seat}`] as { until: number; from: Alignment } | undefined;
        if (tmp && g.s.round >= tmp.until) {
          delete g.s.ext[`tempAlign${p.seat}`];
          p.alignTurn = -1;
          g.setAlign(p, tmp.from);
        }
        if (p.rewards?.includes('qr_prolific_pockets') && p.gold === 0) g.gainGold(p, 1);
        if (isChar(p, 'magus') && !p.spells.length) yield* g.gainSpell(p, 1);
      },
      *moveOverride(g, p) {
        if (g.s.ext[`siren${p.seat}`]) {
          delete g.s.ext[`siren${p.seat}`];
          g.log('沼泽塞壬的歌声让你无法离开', { seat: p.seat });
          return true;
        }
        return null;
      },
      *moveRoll(g, p, steps, first) {
        if (!on(g)) return steps;
        const rp = g.s.ext.rumourPool as { region: string; gold: number } | undefined;
        if (first && steps === 1 && rp && rp.region === regionOf(p.space) && rp.gold > 0) {
          rp.gold--;
          g.gainGold(p, 1);
          if (rp.gold <= 0) delete g.s.ext.rumourPool;
        }
        if (first && steps > 1 && p.objects.some((o) => o.id === 'gilded_compass') && (yield* g.yesNo(p.seat, `镀金罗盘：移动点数 ${steps} −1？`, '−1', '不用', [0, 0]))) steps--;
        // 誓约向导：可以少走
        if (first && hasFol(p, 'oathsworn_guide') && steps > 1) {
          steps = Number(yield* g.ask(p.seat, 'choice', `誓约向导：这次走几格？（至多 ${steps}）`, Array.from({ length: steps }, (_, i) => ({ v: String(steps - i), label: `${steps - i} 格` }))));
        }
        return steps;
      },
      extraDraw(g, p) {
        return hasFol(p, 'kraven') ? 1 : 0;
      },
      *spaceVisit(g, p, kind) {
        if (!on(g)) return;
        if (kind === 'chapel' && p.objects.some((o) => o.id === 'holy_relic')) g.replenishFate(p);
        if (kind === 'graveyard' && p.objects.some((o) => o.id === 'profane_relic')) g.heal(p);
        // 骑士丢了坐骑 / 战马：在城堡 / 墓地免费补拿
        if (kind === 'castle' && isChar(p, 'chivalric_knight') && !hasFol(p, 'riding_horse')) yield* takeStable(g, p, 'riding_horse', '侠义骑士：补一匹坐骑');
        if (kind === 'graveyard' && isChar(p, 'dread_knight') && !hasFol(p, 'warhorse')) yield* takeStable(g, p, 'warhorse', '恐怖骑士：补一匹战马');
        // 伪先知：拜访城市（女魔法师）后可以甩掉
        const fp = p.followers.find((f) => f.id === 'false_prophet');
        if (fp && kind === 'city' && (yield* g.yesNo(p.seat, '甩掉伪先知？', '甩掉', '留着', [1, -1]))) dropCard(g, p, fp);
      },
      turnMenu(g, p) {
        const opts: Option[] = [];
        for (const r of p.rewards ?? []) {
          if (r === 'qr_book_of_magic' && p.spells.length < spellLimit(g.s, p)) opts.push({ v: 'sp:r:' + r, label: '弃掉魔法之书，补满法术', rate: 0.3 });
          if (r === 'qr_self_portrait' && p.lives < lifeValue(p)) opts.push({ v: 'sp:r:' + r, label: '弃掉自画像，回满生命', rate: p.lives <= 2 ? 0.8 : -0.2 });
          if (r === 'qr_weavers_mark' && p.fate < fateValue(p)) opts.push({ v: 'sp:r:' + r, label: '弃掉织命者印记，补满命运', rate: p.fate === 0 ? 0.3 : -0.3 });
        }
        for (const id of new Set((g.s.ext[`names${p.seat}`] as string[] | undefined) ?? [])) opts.push({ v: 'sp:name:' + id, label: `让灵体施放【${cardName(id)}】`, rate: 0 });
        for (const o of p.objects) if (o.id === 'treasure_chest_pool') opts.push({ v: 'sp:chest:' + o.uid, label: '打开宝箱', rate: 0.5 });
        for (const o of p.objects) if (o.id === 'treasure_map_pool' && SPACE[p.space].kind === 'ruins') opts.push({ v: 'sp:map:' + o.uid, label: '在废墟弃掉藏宝图换 2 金币', rate: 0.3 });
        return opts;
      },
      *turnAction(g, p, v) {
        if (!v.startsWith('sp:')) return false;
        const [, act, x] = v.split(':');
        if (act === 'r') {
          dropReward(g, p, x);
          if (x === 'qr_book_of_magic') yield* g.fillSpells(p);
          else if (x === 'qr_self_portrait') g.heal(p);
          else g.replenishFate(p);
          return true;
        }
        if (act === 'name') {
          const held = g.s.ext[`names${p.seat}`] as string[];
          held.splice(held.indexOf(x), 1);
          if (!held.length) {
            delete g.s.ext[`names${p.seat}`];
            dropReward(g, p, 'qr_ancient_names');
          }
          const c = g.inst(x);
          p.spells.push(c);
          return (yield* castFromMenu(g, p, String(c.uid), 'start')) ?? true;
        }
        const o = p.objects.find((z) => String(z.uid) === x);
        if (!o) return true;
        if (act === 'map') {
          dropCard(g, p, o);
          g.gainGold(p, 2);
          return true;
        }
        dropCard(g, p, o);
        const map = p.objects.some((z) => z.id === 'treasure_map_pool');
        const [d0] = yield* g.roll(p, 1, '宝箱', { rate: (z) => [0, -1, -1, 0.3, 0.3, 0.6, 1][z[0]] });
        const d = map ? Math.min(6, d0 + Math.max(0, Math.min(3, 6 - d0))) : d0;
        if (d <= 2) yield* g.loseLife(p, 1, '宝箱陷阱');
        else if (d <= 4) g.gainGold(p, 2);
        else if (d === 5) {
          const ids = Object.keys(g.s.purchase).filter((z) => g.s.purchase[z] > 0);
          if (ids.length) {
            const pick = yield* g.ask(p.seat, 'take', '宝箱：免费拿 1 件购买牌', ids.map((z) => ({ v: z, label: cardName(z), rate: itemValue(g, p, { uid: 0, id: z }) })));
            const it = g.takePurchase(pick);
            if (it) yield* g.give(p, it);
          }
        } else {
          const t = g.takeTalisman();
          if (t) yield* g.give(p, t);
        }
        return true;
      },
      fightMenu(g, p, psychic, vs) {
        const opts: Option[] = [];
        const foe = vs && !('seat' in vs) ? (vs as Foe) : null;
        if (foe && !psychic && !foe.inner && p.objects.some((o) => o.id === 'baleful_eye')) opts.push({ v: 'sp:eye', label: '弃掉邪眼，自动赢得这场战斗', rate: 0.2 });
        return opts;
      },
      *fightAction(g, p, v) {
        if (v !== 'sp:eye') return null;
        const o = p.objects.find((x) => x.id === 'baleful_eye');
        if (o) dropCard(g, p, o);
        return { result: 'win' };
      },
      fightBonus(g, p, psychic, vs) {
        let n = 0;
        // 魔导师：随从在灵能战斗中并肩作战
        if (psychic && isChar(p, 'magus')) n += p.followers.filter((f) => !f.raised && !f.charmed).length;
        // 不屈之盾：被别的角色攻击时，属性至少与对手相同
        if (vs && 'seat' in vs && p.objects.some((o) => o.id === 'shield_of_defiance') && g.s.active !== p.seat) {
          const q = vs as Player;
          const mine = psychic ? craft(g.s, p, { psychic: true }) : strength(g.s, p, { battle: true });
          const theirs = psychic ? craft(g.s, q, { psychic: true }) : strength(g.s, q, { battle: true });
          n += Math.max(0, theirs - mine);
        }
        return n;
      },
      *fightResult(g, p, result) {
        if (result !== 'lose') return result;
        const angel = p.followers.find((f) => f.id === 'guardian_angel');
        if (angel && (yield* g.yesNo(p.seat, '守护天使：让她挡下这次失败（改为平手，天使离去）？', '让她挡', '接受', [0.8, 0]))) {
          dropCard(g, p, angel);
          return 'tie';
        }
        // 死亡追猎者：战败就被杀死
        if (p.followers.some((f) => f.id === 'deathstalker')) {
          g.log('死亡追猎者扑了上来', { kind: 'warn', seat: p.seat });
          yield* g.loseLife(p, p.lives, '死亡追猎者');
        }
        return result;
      },
      *afterVictory(g, p, loser) {
        const ds = p.followers.find((f) => f.id === 'deathstalker');
        if (ds && (yield* g.yesNo(p.seat, '获胜了：甩掉死亡追猎者？', '甩掉', '留着', [1, -1]))) dropCard(g, p, ds);
        // 神术师：杀死敌人或击败对立阵营的角色时的馈赠
        for (const [id, foeAlign, gift] of [['dark_theurgist', 'good', 'life'], ['theurgist_of_light', 'evil', 'fate']] as const) {
          if (!hasFol(p, id) || (loser && loser.align !== foeAlign)) continue;
          const [d] = yield* g.roll(p, 1, cardName(id), {});
          if (d >= 5) yield* g.gainSpell(p, 1);
          else if (d >= 3) {
            if (gift === 'life') g.heal(p, 1);
            else g.replenishFate(p, 1);
          }
        }
        if (!loser && isChar(p, 'dread_knight') && p.spells.length < spellLimit(g.s, p)) yield* g.gainSpell(p, 1);
      },
      *afterPvp(g, a, b) {
        // 正义捍卫者：投奔遭遇他主人的角色
        const d = b.followers.find((f) => f.id === 'defender_of_justice');
        if (d && alive(a)) {
          b.followers = b.followers.filter((f) => f !== d);
          yield* g.give(a, d);
          g.log(`正义捍卫者离开 ${b.name}，加入了 ${a.name}`, { seat: a.seat });
        }
      },
      *beforeFight(g, p, c) {
        // 克拉文：遇到 6 以上的敌人就逃
        const kr = p.followers.find((f) => f.id === 'kraven');
        if (kr && enemyValue(c) >= 6) {
          dropCard(g, p, kr);
          g.log('克拉文吓得逃走了', { seat: p.seat });
        }
      },
      *afterDraw(g, p) {
        // 藏宝图：从冒险牌堆抽到物品时 +1 金币
        if (!p.objects.some((o) => o.id === 'treasure_map_pool')) return;
        const n = g.s.spaces[p.space].cards.filter((c) => ['object', 'magic'].includes(CARD[c.id]?.type) && !p.ditched.includes(c.uid)).length;
        if (n) g.gainGold(p, 1);
      },
    },
  ],
});

/** 救赎者等翻开时收取 */
function collect(g: Game, c: CardInst) {
  const rule = COLLECTORS[kindOf(c.id)];
  if (!rule) return;
  let n = 0;
  for (const q of g.living()) {
    if (!rule.payers.includes(q.align)) continue;
    if (rule.what === 'gold' && q.gold > 0) {
      q.gold--;
      n++;
    } else if (rule.what === 'fate' && q.fate > 0) {
      if (lightFate(q) > 0) q.dark = darkFate(q);
      else q.dark = darkFate(q) - 1;
      q.fate--;
      n++;
    } else if (rule.what === 'life' && q.lives > 1) {
      q.lives--;
      n++;
    }
  }
  c.n = n;
  g.log(`${cardName(c.id)}收走了 ${n} ${WHAT_ZH[rule.what]}`, { kind: 'warn', card: c.id });
}

function* payout(g: Game, p: Player, c: CardInst): Gen {
  const rule = COLLECTORS[kindOf(c.id)];
  if (!rule || p.align !== rule.receiver) return;
  const n = c.n ?? 0;
  discardHere(g, p, c);
  if (!n) return;
  if (rule.what === 'gold') g.gainGold(p, n);
  else if (rule.what === 'fate') g.gainFate(p, n);
  else g.gainLife(p, n);
}

void REG;
void CHARACTER;
void spendLight;
void spacesOfKind;
