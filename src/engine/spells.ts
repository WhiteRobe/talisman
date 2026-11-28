// 法术：回合开始 / 移动后可施放的法术菜单、定身窗口。
// 战斗中的法术（心灵冲击、隐身、定身生物）在 combat.ts，守护和反制在 game.ts。
import { CARD, SPACES } from '../data';
import { type Game, type Gen, canCastNow, castSpell, cardName, spaceName } from './game';
import { alive, craft, hasAmulet, lifeValue, strength } from './stats';
import type { CardInst, Option, Player } from './types';
import { sellObjects } from './turn';
import { REG } from './registry';

type Timing = 'start' | 'afterMove';

const START = ['acquisition', 'alchemy', 'destroy_magic', 'destruction', 'divination', 'hex', 'mesmerism', 'temporal_warp', 'healing', 'nullify', 'random'];
const AFTER = ['destruction', 'healing'];

const takeableFollower = (f: CardInst) => !f.raised && !f.charmed && f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist';

/** 可作为法术目标的其他角色（护身符免疫） */
const targets = (g: Game, p: Player, filter: (q: Player) => boolean) => g.others(p).filter((q) => !hasAmulet(g.s, q) && filter(q));

function faceUpAdventure(g: Game): { space: string; c: CardInst }[] {
  const out: { space: string; c: CardInst }[] = [];
  for (const sp of SPACES) for (const c of g.s.spaces[sp.id].cards) if (CARD[c.id]?.deck === 'adventure') out.push({ space: sp.id, c });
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
    case 'healing': return g.living().some((q) => q.lives < lifeValue(q) && (q === p || !hasAmulet(s, q)));
    case 'nullify': return targets(g, p, (q) => q.spells.length > 0).length > 0;
    case 'random': return true;
  }
  return false;
}

const RATE: Record<string, number> = { acquisition: 0.2, alchemy: -0.3, destroy_magic: -0.4, destruction: -0.2, divination: -0.3, hex: -0.1, mesmerism: 0.2, temporal_warp: 0.3, healing: 0.1, nullify: -0.1, random: -0.3 };

export function spellMenu(g: Game, p: Player, timing: Timing): Option[] {
  if (!canCastNow(g, p)) return [];
  const ids = timing === 'start' ? START : AFTER;
  const seen = new Set<string>();
  const opts: Option[] = [];
  for (const c of p.spells) {
    const def = REG.spell[c.id];
    if (def) {
      if (!def.when.includes(timing) || seen.has(c.id) || (def.usable && !def.usable(g, p))) continue;
      seen.add(c.id);
      opts.push({ v: 'cast:' + c.uid, label: `施放【${cardName(c.id)}】`, rate: def.rate ?? -0.2 });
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
  const c = p.spells.find((x) => String(x.uid) === uid);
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
      target = yield* pickTarget(targets(g, p, (q) => q.gold > 0 || q.objects.length > 0), '夺取：选择目标', (q) => q.objects.length * 0.2 + q.gold * 0.1);
      break;
    case 'mesmerism':
      target = yield* pickTarget(targets(g, p, (q) => q.followers.some(takeableFollower)), '催眠：选择目标');
      break;
    case 'healing':
      target = yield* pickTarget(g.living().filter((q) => q.lives < lifeValue(q) && (q === p || !hasAmulet(s, q))), '治疗：选择目标', (q) => (q === p ? 1 : -1));
      break;
    case 'nullify':
      target = yield* pickTarget(targets(g, p, (q) => q.spells.length > 0), '无效化：选择目标', (q) => q.spells.length * 0.3);
      break;
    case 'random':
      target = yield* pickTarget([p, ...targets(g, p, () => true)], '随机：选择目标', (q) => (q === p ? -1 : 0.2 + (strength(s, q) + craft(s, q)) / 20));
      break;
  }
  let hexSpace: string | null = null;
  if (c.id === 'hex') {
    const spaces = SPACES.filter((sp) => (sp.region === 'outer' || sp.region === 'middle') && !g.living().some((q) => q.space === sp.id)).map((sp) => sp.id);
    hexSpace = yield* g.ask(p.seat, 'target', '妖咒：放在哪一格？（落在这里的角色失去 1 条生命，持续 3 轮）', spaces.map((x) => ({ v: x, label: spaceName(x) })), { spaces });
  }
  if (!(yield* castSpell(g, p, c, c.id === 'hex'))) {
    if (c.id === 'hex') g.discard(c);
    return;
  }
  switch (c.id) {
    case 'acquisition': {
      const q = target!;
      const opts: Option[] = [];
      if (q.gold > 0) opts.push({ v: 'gold', label: '1 金币', rate: 0.3 });
      for (const o of q.objects) opts.push({ v: String(o.uid), label: cardName(o.id), rate: 0.5 });
      const v = yield* g.ask(p.seat, 'reward', `从 ${q.name} 那里夺取`, opts);
      if (v === 'gold') {
        q.gold--;
        p.gold++;
        g.log(`${p.name} 夺取了 ${q.name} 1 金币`, { seat: p.seat });
      } else {
        const o = q.objects.find((x) => String(x.uid) === v)!;
        q.objects = q.objects.filter((x) => x !== o);
        yield* g.give(p, o);
        yield* g.fixSpells(q);

      }
      return;
    }
    case 'alchemy':
      yield* sellObjects(g, p, '炼金术', true);
      return;
    case 'destroy_magic':
      s.destroyMagic = p.seat;
      g.log('直到施法者下回合开始，任何人都不能施法或使用魔法物品', { kind: 'warn' });
      return;
    case 'destruction': {
      const list = faceUpAdventure(g);
      const v = yield* g.ask(p.seat, 'target', '毁灭：移除版图上一张正面朝上的冒险牌', list.map(({ space, c: x }) => ({ v: String(x.uid), label: `${spaceName(space)}的【${cardName(x.id)}】`, rate: CARD[x.id].type === 'enemy' && space === p.space ? 0.8 : 0 })), { spaces: [...new Set(list.map((x) => x.space))] });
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
      const v = yield* g.ask(p.seat, 'target', `从 ${q.name} 那里带走哪名随从？`, list.map((f) => ({ v: String(f.uid), label: cardName(f.id) })));
      const f = list.find((x) => String(x.uid) === v)!;
      q.followers = q.followers.filter((x) => x !== f);
      yield* g.give(p, f);
      yield* g.fixObjects(q);
      yield* g.fixSpells(q);
      return;
    }
    case 'temporal_warp':
      s.extraTurns += 2;
      g.log(`${p.name} 将连续进行三个回合`, { kind: 'warn', seat: p.seat });
      return;
    case 'healing':
      g.heal(target!);
      return;
    case 'nullify': {
      const q = target!;
      for (const x of q.spells) g.discard(x);
      q.spells = [];
      g.log(`${q.name} 的法术全部失效`, { kind: 'warn', seat: q.seat });
      return;
    }
    case 'random': {
      const q = target!;
      const d = g.d6();
      g.log(`${q.name} 掷骰决定随机效果：${d}`, { kind: 'roll', seat: q.seat, dice: [d] });
      if (d === 1) g.toadify(q);
      else if (d === 2) {
        if (q.toad) q.tStr = 0;
        else q.str = 0;
        g.log(`${q.name} 失去了所有获得的力量`, { kind: 'loss', seat: q.seat });
      } else if (d === 3) {
        if (q.toad) q.tCraft = 0;
        else q.craft = 0;
        g.log(`${q.name} 失去了所有获得的技巧`, { kind: 'loss', seat: q.seat });
        yield* g.fixSpells(q);
      } else if (d === 4) g.loseGold(q, q.gold);
      else if (d === 5) g.gainStr(q, 1);
      else g.gainLife(q, 1);
      return;
    }
  }
}

/** 他人回合开始时可以对其施放的法术：定身（基础版），以及扩展包登记了 other 时机的法术 */
function otherSpells(g: Game, q: Player, target: Player) {
  return q.spells.filter((c) => c.id === 'immobility' || (REG.spell[c.id]?.when.includes('other') && (!REG.spell[c.id].usable || REG.spell[c.id].usable!(g, q, target))));
}

/** 角色回合开始时，其他人可以对他施放法术（定身、沉睡、粉碎……）。返回 true 表示他本回合结束。 */
export function* immobilityWindow(g: Game, p: Player): Gen<boolean> {
  if (hasAmulet(g.s, p)) return false;
  const holders = g.others(p).filter((q) => canCastNow(g, q) && otherSpells(g, q, p).length > 0);
  if (!holders.length) return false;
  const lead = (q: Player) => (q.space === 'crown' ? 1 : q.space.startsWith('i') ? 0.5 : -0.4);
  const ans = yield* g.askAll(holders.map((q) => {
    const seen = new Set<string>();
    const opts: Option[] = [{ v: 'no', label: '不施放', rate: 0 }];
    for (const c of otherSpells(g, q, p)) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      opts.push({ v: String(c.uid), label: `对其施放【${cardName(c.id)}】`, rate: lead(p) + (REG.spell[c.id]?.rate ?? 0) });
    }
    return { seat: q.seat, tag: 'spell' as const, prompt: `${p.name} 的回合开始，要对其施放法术吗？`, options: opts };
  }));
  const i = ans.findIndex((a) => a !== 'no');
  if (i < 0) return false;
  const q = holders[i];
  const c = q.spells.find((x) => String(x.uid) === ans[i])!;
  if (!(yield* castSpell(g, q, c))) return false;
  if (c.id === 'immobility') {
    g.log(`${p.name} 被定身了`, { kind: 'warn', seat: p.seat });
    return true;
  }
  return !!(yield* REG.spell[c.id].castOn!(g, q, p, c));
}

export { alive };
