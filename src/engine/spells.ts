// 法术：回合开始 / 移动后可施放的法术菜单、定身窗口。
// 战斗中的法术（心灵冲击、隐身、定身生物）在 combat.ts，守护和反制在 game.ts。
import { CARD, SPACES } from '../data';
import { type Game, type Gen, canCastNow, castSpell, cardName, spaceName, takeReflected } from './game';
import { alive, craft, spellImmune, lifeValue, protectedObj, strength } from './stats';
import type { CardInst, Option, Player } from './types';
import { sellObjects } from './turn';
import { REG } from './registry';

type Timing = 'start' | 'afterMove';

const START = ['acquisition', 'alchemy', 'destroy_magic', 'destruction', 'divination', 'hex', 'mesmerism', 'temporal_warp', 'healing', 'nullify', 'random'];
const AFTER = ['destruction', 'healing'];

const takeableFollower = (f: CardInst) => !f.raised && !f.charmed && f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist';

/** 可作为法术目标的其他角色（护身符免疫） */
const targets = (g: Game, p: Player, filter: (q: Player) => boolean) => g.others(p).filter((q) => !spellImmune(g.s, q) && filter(q));

function faceUpAdventure(g: Game): { space: string; c: CardInst }[] {
  const out: { space: string; c: CardInst }[] = [];
  // 鞭风者之类不能成为法术目标的牌不算
  for (const sp of SPACES) if (g.s.spaces[sp.id]) for (const c of g.s.spaces[sp.id].cards) if (CARD[c.id]?.deck === 'adventure' && !REG.hooks.some((h) => h.spellBlocked?.(g, 'destruction', c))) out.push({ space: sp.id, c });
  return out;
}

function usable(g: Game, p: Player, id: string): boolean {
  const s = g.s;
  switch (id) {
    case 'acquisition': return targets(g, p, (q) => q.gold > 0 || q.objects.length > 0).length > 0;
    case 'alchemy': return p.objects.length > 0;
    case 'destroy_magic': return s.destroyMagic === null;
    case 'destruction': return faceUpAdventure(g).length > 0;
    case 'divination': return s.adventure.length + s.advDiscard.length > 0;
    case 'hex': return true;
    case 'mesmerism': return targets(g, p, (q) => q.followers.some(takeableFollower)).length > 0;
    case 'temporal_warp': return true;
    case 'healing': return g.living().some((q) => q.lives < lifeValue(q) && (q === p || !spellImmune(s, q)));
    case 'nullify': return targets(g, p, (q) => q.spells.length > 0).length > 0;
    case 'random': return true;
  }
  return false;
}

/** 这个回合开始类法术此刻有没有可用的目标（扩展法术按注册的 usable）：灯神代施放时用 */
export function spellUsable(g: Game, p: Player, id: string): boolean {
  const def = REG.spell[id];
  if (def) return !def.usable || def.usable(g, p);
  return usable(g, p, id);
}

const RATE: Record<string, number> = { acquisition: 0.2, alchemy: -0.3, destroy_magic: -0.4, destruction: -0.2, divination: -0.3, hex: -0.1, mesmerism: 0.2, temporal_warp: 0.3, healing: 0.1, nullify: -0.1, random: -0.3 };

export function spellMenu(g: Game, p: Player, timing: Timing): Option[] {
  if (!canCastNow(g, p)) return [];
  const ids = timing === 'start' ? START : AFTER;
  const seen = new Set<string>();
  const opts: Option[] = [];
  for (const c of g.castables(p)) {
    const def = REG.spell[c.id];
    if (def) {
      if (!def.when.includes(timing) || seen.has(c.id) || (def.usable && !def.usable(g, p))) continue;
      seen.add(c.id);
      opts.push({ v: 'cast:' + c.uid, label: `施放【${cardName(c.id)}】`, rate: def.rateNow?.(g, p) ?? def.rate ?? -0.2 });
      continue;
    }
    if (!ids.includes(c.id) || seen.has(c.id) || !usable(g, p, c.id)) continue;
    seen.add(c.id);
    let rate = RATE[c.id] ?? -0.2;
    if (c.id === 'healing' && p.lives < lifeValue(p) - 1) rate = 0.6;
    opts.push({ v: 'cast:' + c.uid, label: `施放【${cardName(c.id)}】`, rate });
  }
  return opts;
}

export function* castFromMenu(g: Game, p: Player, uid: string, timing: Timing): Gen<'land' | 'end' | void> {
  void timing;
  const c = g.castables(p).find((x) => String(x.uid) === uid);
  if (!c) return;
  const def = REG.spell[c.id];
  if (def?.cast) {
    // 屏障之类留在版图上的法术自己处理去向
    const keep = c.id === 'barrier';
    if (!(yield* castSpell(g, p, c, keep))) {
      if (keep) g.discard(c);
      return;
    }
    return yield* def.cast(g, p, c);
  }
  const s = g.s;
  // 先选目标再施放（被反制则目标不受影响）
  let target: Player | null = null;
  const pickTarget = function* (list: Player[], prompt: string, rate?: (q: Player) => number): Gen<Player> {
    const v = list.length === 1 ? String(list[0].seat) : yield* g.ask(p.seat, 'target', prompt, list.map((q) => ({ v: String(q.seat), label: q === p ? '自己' : q.name, rate: rate?.(q) })));
    return g.p(Number(v));
  };
  switch (c.id) {
    case 'acquisition':
      target = yield* pickTarget(targets(g, p, (q) => q.gold > 0 || q.objects.length > 0), '夺取：对谁施放？', (q) => q.objects.length * 0.2 + q.gold * 0.1);
      break;
    case 'mesmerism':
      target = yield* pickTarget(targets(g, p, (q) => q.followers.some(takeableFollower)), '催眠：对谁施放？');
      break;
    case 'healing':
      target = yield* pickTarget(g.living().filter((q) => q.lives < lifeValue(q) && (q === p || !spellImmune(s, q))), '治疗：对谁施放？', (q) => (q === p ? 1 : -1));
      break;
    case 'nullify':
      target = yield* pickTarget(targets(g, p, (q) => q.spells.length > 0), '无效化：对谁施放？', (q) => q.spells.length * 0.3);
      break;
    case 'random':
      target = yield* pickTarget([p, ...targets(g, p, () => true)], '随机：对谁施放？', (q) => (q === p ? -1 : 0.2 + (strength(s, q) + craft(s, q)) / 20));
      break;
  }
  let hexSpace: string | null = null;
  if (c.id === 'hex') {
    const spaces = SPACES.filter((sp) => (sp.region === 'outer' || sp.region === 'middle') && !g.living().some((q) => q.space === sp.id)).map((sp) => sp.id);
    hexSpace = yield* g.ask(p.seat, 'target', '妖咒：放在哪一格？（停在这里的角色失去 1 条生命，持续 3 轮）', spaces.map((x) => ({ v: x, label: spaceName(x) })), { spaces });
  }
  if (!(yield* castSpell(g, p, c, c.id === 'hex', target ?? undefined))) {
    if (c.id === 'hex') g.discard(c);
    return;
  }
  // 被反射：效果落到施法者自己身上（夺取 / 催眠变成目标从施法者身上拿）
  let caster = p;
  if (target && takeReflected(g)) {
    if (c.id === 'acquisition' || c.id === 'mesmerism') [caster, target] = [target, p];
    else target = p;
  }
  p = caster;
  switch (c.id) {
    case 'acquisition': {
      const q = target!;
      const opts: Option[] = [];
      if (q.gold > 0) opts.push({ v: 'gold', label: '1 金币', rate: 0.3 });
      for (const o of q.objects.filter((x) => !protectedObj(x))) opts.push({ v: String(o.uid), label: cardName(o.id), rate: 0.5 });
      // 被反射后变成从施法者身上拿、或者对方只剩拿不走的东西：什么也夺不到
      if (!opts.length) {
        g.log(`${q.name} 身上没有能夺取的东西`, { seat: p.seat });
        return;
      }
      const v = yield* g.ask(p.seat, 'reward', `从 ${q.name} 那里夺取什么？`, opts);
      if (v === 'gold') {
        q.gold--;
        p.gold++;
        g.log(`${p.name} 夺取了 ${q.name} 1 金币`, { seat: p.seat });
      } else {
        yield* g.takeFrom(p, q, q.objects.find((x) => String(x.uid) === v)!, '夺取');
      }
      return;
    }
    case 'alchemy':
      yield* sellObjects(g, p, '炼金术', true);
      return;
    case 'destroy_magic':
      s.destroyMagic = p.seat;
      g.log('到施法者下回合开始前，谁都不能施法，也不能用魔法物品', { kind: 'warn' });
      return;
    case 'destruction': {
      const list = faceUpAdventure(g);
      const v = yield* g.ask(p.seat, 'target', '毁灭：移除版图上 1 张正面朝上的冒险牌', list.map(({ space, c: x }) => ({ v: String(x.uid), label: `${spaceName(space)}的【${cardName(x.id)}】`, rate: CARD[x.id].type === 'enemy' && space === p.space ? 0.8 : 0 })), { spaces: [...new Set(list.map((x) => x.space))] });
      const hit = list.find((x) => String(x.c.uid) === v)!;
      s.spaces[hit.space].cards = s.spaces[hit.space].cards.filter((x) => x !== hit.c);
      g.discard(hit.c);
      g.log(`${spaceName(hit.space)}的【${cardName(hit.c.id)}】被毁灭了`, { seat: p.seat });
      return;
    }
    case 'divination': {
      const top = s.adventure.slice(-5).reverse();
      g.log(`占卜：冒险牌堆顶的 ${top.length} 张是 ${top.map((x) => '【' + cardName(x) + '】').join('、')}`, { to: p.seat });
      return;
    }
    case 'hex':
      s.spaces[hexSpace!].cards.push({ ...c, owner: p.seat, n: 3 });
      g.log(`${spaceName(hexSpace!)}被下了妖咒`, { kind: 'warn', space: hexSpace! });
      return;
    case 'mesmerism': {
      const q = target!;
      const list = q.followers.filter(takeableFollower);
      if (!list.length) {
        g.log(`${q.name} 没有能带走的随从`, { seat: p.seat });
        return;
      }
      const v = yield* g.ask(p.seat, 'target', `从 ${q.name} 那里带走哪名随从？`, list.map((f) => ({ v: String(f.uid), label: cardName(f.id) })));
      yield* g.takeFrom(p, q, list.find((x) => String(x.uid) === v)!, '带走');
      return;
    }
    case 'temporal_warp':
      s.extraTurns += 2;
      g.log(`${p.name} 接下来连续行动 3 个回合`, { kind: 'warn', seat: p.seat });
      return;
    case 'healing':
      g.heal(target!);
      return;
    case 'nullify':
      yield* nullifyEffect(g, target!);
      yield* hydraWindow(g, c.id, target!, (t) => nullifyEffect(g, t));
      return;
    case 'random':
      yield* randomEffect(g, target!);
      yield* hydraWindow(g, c.id, target!, (t) => randomEffect(g, t));
      return;
  }
}

/** 九头蛇咒：刚作用于某角色的法术，持有者可以让它同样作用于其他角色 */
function* hydraWindow(g: Game, id: string, first: Player, apply: (t: Player) => Gen): Gen {
  const holders = g.living().filter((q) => g.castable(q, 'hydra_spell') && canCastNow(g, q));
  if (!holders.length) return;
  const ans = yield* g.askAll(holders.map((q) => ({ seat: q.seat, tag: 'spell' as const, prompt: `【${cardName(id)}】刚作用到 ${first.name} 身上，要不要施放【九头蛇咒】让它也作用到其他角色？`, options: [{ v: 'yes', label: '施放', rate: -0.1 }, { v: 'no', label: '不施放', rate: 0 }], resp: { def: 'no', src: 'hydra_spell' } })));
  const i = ans.indexOf('yes');
  if (i < 0) return;
  const h = holders[i];
  if (!(yield* castSpell(g, h, g.castable(h, 'hydra_spell')!))) return;
  const done = new Set<number>([first.seat]);
  for (;;) {
    const left = g.living().filter((q) => !done.has(q.seat) && !spellImmune(g.s, q));
    if (!left.length) break;
    const v = yield* g.ask(h.seat, 'target', `【九头蛇咒】：【${cardName(id)}】还要作用到谁？`, [{ v: 'done', label: '就这些', rate: 0 }, ...left.map((q) => ({ v: String(q.seat), label: q === h ? '自己' : q.name, rate: q === h ? -1 : 0.2 }))]);
    if (v === 'done') break;
    const t = g.p(Number(v));
    done.add(t.seat);
    yield* apply(t);
  }
}

export function* nullifyEffect(g: Game, q: Player): Gen {
  // 生魂替身：被要求弃掉全部法术
  if (yield* g.fetchSave(q, `弃掉全部 ${q.spells.length} 个法术`, q.spells.length)) return;
  for (const x of q.spells) g.discard(x);
  q.spells = [];
  g.log(`${q.name} 的法术全部失效`, { kind: 'warn', seat: q.seat });
}

export function* randomEffect(g: Game, q: Player): Gen {
  const d = g.d6();
  g.log(`${q.name} 掷骰决定随机效果：${d}`, { kind: 'roll', seat: q.seat, dice: [d] });
  if (d === 1) g.toadify(q);
  else if (d === 2) {
    if (yield* g.fetchSave(q, '失去所有获得的力量', (q.toad ? q.tStr : q.str) * 2)) return;
    if (q.toad) q.tStr = 0;
    else q.str = 0;
    g.log(`${q.name} 失去了所有获得的力量`, { kind: 'loss', seat: q.seat });
  } else if (d === 3) {
    if (yield* g.fetchSave(q, '失去所有获得的智力', (q.toad ? q.tCraft : q.craft) * 2)) return;
    if (q.toad) q.tCraft = 0;
    else q.craft = 0;
    g.log(`${q.name} 失去了所有获得的智力`, { kind: 'loss', seat: q.seat });
    yield* g.fixSpells(q);
  } else if (d === 4) g.loseGold(q, q.gold);
  else if (d === 5) g.gainStr(q, 1);
  else g.gainLife(q, 1);
}

/** “任何时候”都能施放的基础法术，在别人回合开始时可以用：无效化、随机（对当前角色）、治疗（对自己） */
const ANY_TIME = ['nullify', 'random', 'healing'];
function anyTimeOk(g: Game, q: Player, target: Player, id: string) {
  if (id === 'nullify') return target.spells.length > 0 && !spellImmune(g.s, target);
  if (id === 'random') return !spellImmune(g.s, target);
  if (id === 'healing') return q.lives < lifeValue(q);
  return false;
}

/** 他人回合开始时可以对其施放的法术：定身（基础版），以及扩展包登记了 other 时机的法术 */
function otherSpells(g: Game, q: Player, target: Player) {
  return g.castables(q).filter((c) => c.id === 'immobility' || (ANY_TIME.includes(c.id) && anyTimeOk(g, q, target, c.id))
    || (REG.spell[c.id]?.when.includes('other') && (!REG.spell[c.id].usable || REG.spell[c.id].usable!(g, q, target))));
}

/** 角色回合开始时，其他人可以对他施放法术（定身、沉睡、粉碎……）。返回 true 表示他本回合结束。 */
export function* immobilityWindow(g: Game, p: Player): Gen<boolean> {
  if (spellImmune(g.s, p)) return false;
  const holders = g.others(p).filter((q) => canCastNow(g, q) && otherSpells(g, q, p).length > 0);
  if (!holders.length) return false;
  const lead = (q: Player) => (q.space === 'crown' ? 1 : q.space.startsWith('i') ? 0.5 : -0.4);
  const ans = yield* g.askAll(holders.map((q) => {
    const seen = new Set<string>();
    const opts: Option[] = [{ v: 'no', label: '不施放', rate: 0 }];
    for (const c of otherSpells(g, q, p)) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      const self = c.id === 'healing';
      const on = REG.spell[c.id]?.rateOn;
      opts.push({ v: String(c.uid), label: self ? `对自己施放【${cardName(c.id)}】` : `对 ${p.name} 施放【${cardName(c.id)}】`, rate: self ? (q.lives <= 2 ? 0.6 : -0.2) : on ? on(g, q, p) : lead(p) + (REG.spell[c.id]?.rate ?? (c.id === 'random' ? -0.2 : -0.4)) });
    }
    return { seat: q.seat, tag: 'spell' as const, prompt: `${p.name} 的回合开始了，要不要施放法术？`, options: opts, resp: seen.size === 1 ? { def: 'no', src: [...seen][0] } : { def: 'no', src: 'rule:turn_start_spell', name: '他人回合开始施法' } };
  }));
  const i = ans.findIndex((a) => a !== 'no');
  if (i < 0) return false;
  const q = holders[i];
  const c = g.castables(q).find((x) => String(x.uid) === ans[i])!;
  if (c.id === 'healing') {
    if (yield* castSpell(g, q, c)) g.heal(q);
    return false;
  }
  if (!(yield* castSpell(g, q, c, false, p))) return false;
  if (c.id === 'nullify' || c.id === 'random') {
    const t = takeReflected(g) ? q : p;
    if (c.id === 'nullify') yield* nullifyEffect(g, t);
    else yield* randomEffect(g, t);
    yield* hydraWindow(g, c.id, t, c.id === 'nullify' ? (x) => nullifyEffect(g, x) : (x) => randomEffect(g, x));
    return false;
  }
  if (takeReflected(g)) {
    // 反射回施法者：施法者承受效果（让他失去下一回合代替“本回合什么都不能做”）
    if (c.id === 'immobility' || c.id === 'sleep') {
      q.miss++;
      g.log(`${q.name} 会失去下一回合`, { kind: 'warn', seat: q.seat });
    } else if (REG.spell[c.id]?.castOn) yield* REG.spell[c.id].castOn!(g, p, q, c);
    return false;
  }
  if (c.id === 'immobility') {
    g.log(`${p.name} 被定身了`, { kind: 'warn', seat: p.seat });
    yield* hydraWindow(g, c.id, p, function* (t) { t.miss++; g.log(`${t.name} 被定身，会失去下一回合`, { seat: t.seat }); });
    return true;
  }
  const ended = !!(yield* REG.spell[c.id].castOn!(g, q, p, c));
  // 九头蛇咒复制到其他角色：不在他们的回合开始，改为对他们立即生效（结束回合类改为失去下一回合）
  yield* hydraWindow(g, c.id, p, function* (t) {
    if (t === g.cur) return;
    const r = yield* REG.spell[c.id].castOn!(g, q, t, c);
    if (r) {
      t.miss++;
      g.log(`${t.name} 会失去下一回合`, { seat: t.seat });
    }
  });
  return ended;
}

export { alive };
