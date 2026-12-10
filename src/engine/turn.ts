// 一个回合：回合开始 → 移动 → 遭遇 → 回合结束。
import {
  BRIDGE, CARD, CITY_ENTRANCE, CITY_GATE, CITY_JAIL, CITY_NEXT, CITY_SHOP_STREET, CITY_SHOPS, CITY_STREET_SHOPS, CITY_STREETS, DUNGEON, DUNGEON_GATE,
  EYRIE, HIGHLAND, HIGHLAND_GATE, HIGHLAND_GEMS, MEETING_WITH_DESTINY, WOODLAND, WOODLAND_GATE, INNER_PATHS, MIDDLE, OUTER, PLAIN, PORTAL, RAFT_OPPOSITE, SPACE, TREASURE_CHAMBER, VALLEY,
} from '../data';
import { DEEP_REALMS_ENTRANCES, deepRealmExit, isDeepRealmSpace } from '../data';
import { EndTurn, type Game, type Gen, afterFateReroll, canCastNow, castSpell, cardName, charName, counterWindow, fateRerollGate, spaceName } from './game';
import {
  alive, darkFate, craft, hasAmulet, hasFol, hasObj, hasTalisman, isChar, isCursed, kindOf, regionOf, spaceAt, strength, timerSeat, trophyPoints,
} from './stats';
import type { Option, Player } from './types';
import { encounterPhase, itemValue, markVisit, questCheck } from './encounter';
import { fightCreature } from './combat';
import { spellMenu, castFromMenu, immobilityWindow } from './spells';
import { REG } from './registry';
import { anyTimeDo, anyTimeMenu, anyTimeWindow } from './anytime';

export function* turn(g: Game, p: Player): Gen {
  const s = g.s;
  // 上一回合中途结束（战败、阵亡）时留下的“正在结算的牌”清掉，免得界面和日志来源指错牌
  s.focus = undefined;
  for (const q of s.players) q.cast = 0;
  // 牌上载着的法术（法术石、远古之名）也算回合开始时持有的法术
  p.castMax = p.spells.length + REG.hooks.reduce((a, h) => a + (h.heldSpells?.(g, p).length ?? 0), 0);
  p.potion = 0;
  p.boostCraft = 0;
  p.shell = false;
  p.ditched = [];
  if (s.destroyMagic !== null && timerSeat(s, s.destroyMagic) === p.seat) {
    s.destroyMagic = null;
    g.log('毁灭魔法的效果结束了');
  }
  if (s.blizzard && timerSeat(s, s.blizzard.seat) === p.seat && --s.blizzard.left <= 0) {
    s.blizzard = null;
    g.log('暴风雪停了');
  }
  for (const [id, st] of Object.entries(s.spaces)) {
    for (const c of [...st.cards]) {
      if (c.id === 'barrier' && c.owner !== undefined && timerSeat(s, c.owner) === p.seat) {
        st.cards = st.cards.filter((x) => x !== c);
        g.discard(c);
        g.log(`${spaceName(id)}的屏障消失了`);
      }
      if (c.id === 'hex' && c.owner !== undefined && timerSeat(s, c.owner) === p.seat && --c.n! <= 0) {
        st.cards = st.cards.filter((x) => x !== c);
        g.discard(c);
        g.log(`${spaceName(id)}上的妖咒消散了`);
      }
    }
  }
  const endTs = REG.ending[s.ending]?.turnStart;
  if (endTs) {
    try {
      yield* endTs(g, p);
    } catch (e) {
      if (!(e instanceof EndTurn)) throw e;
      return;
    }
  }
  if (p.char === null) {
    g.log(`—— ${p.name} 的回合 ——`, { kind: 'turn', seat: p.seat });
    yield* g.respawn(p);
    return;
  }
  g.log(`—— ${p.name}（${charName(p)}）的回合 ——`, { kind: 'turn', seat: p.seat });
  try {
    let skip = p.miss > 0;
    // 沙漏：可以取消失去回合
    for (const h of REG.hooks) if (skip && h.skipTurn && (yield* h.skipTurn(g, p))) {
      p.miss = 0;
      skip = false;
    }
    if (skip) {
      p.miss--;
      g.log(`${p.name} 失去这一回合`, { seat: p.seat });
    } else if (yield* immobilityWindow(g, p)) {
      g.log(`${p.name} 本回合什么也不能做`, { seat: p.seat });
    } else {
      // 别人回合开始：其他角色可以用“随时”类的牌（毁灭之杖、小漩涡、占星师的牌……）
      yield* anyTimeWindow(g, g.others(p), { at: 'other', active: p });
      for (const h of REG.hooks) if (h.turnStart) yield* h.turnStart(g, p);
      yield* questCheck(g, p);
      // 回合开始时就带着的木筏：只能用在这一回合的移动阶段，之后放回（本回合用斧头刚造的留到下回合）
      const rafts = p.objects.filter((o) => kindOf(o.id) === 'raft');
      const landed = yield* startAndMove(g, p);
      for (const o of rafts) if (p.objects.includes(o)) {
        p.objects = p.objects.filter((x) => x !== o);
        g.discard(o, p);
      }
      if (landed) {
        yield* questCheck(g, p);
        yield* afterMoveSpells(g, p);
        for (const h of REG.hooks) if (h.afterMove) yield* h.afterMove(g, p);
        yield* encounterPhase(g, p);
      }
    }
  } catch (e) {
    if (!(e instanceof EndTurn)) throw e;
  }
  if (alive(p)) yield* endOfTurn(g, p);
  // 兜底：任何人因为失去骡子、袋子之类超出携带上限，回合结束时补丢
  for (const q of g.living()) yield* g.fixObjects(q);
  if (p.slow) p.slow--;
  REG.ending[s.ending]?.check?.(g);
  try {
    for (const h of REG.hooks) if (h.turnEnd) yield* h.turnEnd(g, p);
  } catch (e) {
    if (!(e instanceof EndTurn)) throw e;
  }
  p.rolledOne = false;
}


export function* endOfTurn(g: Game, p: Player): Gen {
  const s = g.s;
  // 战利品兑换
  for (const kind of ['str', 'craft'] as const) {
    const cards = p.trophies.filter((c) => (kind === 'str' ? CARD[c.id].str : CARD[c.id].craft));
    const val = (c: typeof cards[number]) => trophyPoints(s, p, c, kind);
    let total = cards.reduce((a, c) => a + val(c), 0);
    // 私人日志、智慧之途：所需点数 -1
    const need = Math.max(1, s.options.trophy - (hasObj(p, 'personal_journal') ? 1 : 0) - (p.path === 'path_of_wisdom' ? 1 : 0));
    while (total >= need) {
      const ok = yield* g.yesNo(p.seat, `${kind === 'str' ? '力量' : '智力'}战利品攒够了 ${total} 点，要不要换 1 点${kind === 'str' ? '力量' : '智力'}？`, '换', '先不换', [0.8, 0]);
      if (!ok) break;
      const pick = minimalSubset(cards.filter((c) => p.trophies.includes(c)).map((c) => ({ c, v: val(c) })), need);
      for (const { c } of pick) {
        p.trophies = p.trophies.filter((x) => x !== c);
        g.discard(c, p);
      }
      // 古橡：可以改为放 1 个生长标记（至多 5 个）
      const grown = (p.tokens?.growthRed ?? 0) + (p.tokens?.growthBlue ?? 0);
      if (isChar(p, 'ancient_oak') && grown < 5 && (yield* g.yesNo(p.seat, '古橡：要不要改放 1 个生长标记？（生命 +1，再按朝向让力量或智力 +1）', '长出新枝', `获得 1 点${kind === 'str' ? '力量' : '智力'}`, [0.6, 0.3]))) {
        p.tokens ??= {};
        const side = kind === 'str' ? 'growthRed' : 'growthBlue';
        p.tokens[side] = (p.tokens[side] ?? 0) + 1;
        g.log(`${p.name} 长出了新的枝叶`, { kind: 'gain', seat: p.seat });
      } else if (kind === 'str') g.gainStr(p, 1);
      else yield* g.gainCraft(p, 1);
      total = p.trophies.filter((c) => (kind === 'str' ? CARD[c.id].str : CARD[c.id].craft)).reduce((a, c) => a + val(c), 0);
    }
  }
  // 回合结束时可以施放毁灭魔法
  const dm = g.castable(p, 'destroy_magic');
  if (dm && canCastNow(g, p) && s.destroyMagic === null) {
    const ok = yield* g.yesNo(p.seat, '回合结束：要不要施放【破魔术】？（到你下回合开始前，谁都不能施法，也不能用魔法物品）', '施放', '不施放', [-0.3, 0], { resp: { src: 'destroy_magic' } });
    if (ok && (yield* castSpell(g, p, dm))) s.destroyMagic = p.seat;
  }
  // 回合结束时可以用的牌（魔法护壳）
  yield* anyTimeWindow(g, [p], { at: 'endTurn' });
  // 蟾蜍倒数
  if (p.toad > 0 && --p.toad === 0) {
    p.tStr = 0;
    p.tCraft = 0;
    g.log(`${p.name} 恢复了原形`, { seat: p.seat });
  }
}

/** 选出总和 ≥ need 且浪费最少的一组 */
function minimalSubset<T extends { v: number }>(items: T[], need: number): T[] {
  let best: T[] = items;
  let bestSum = Infinity;
  const n = Math.min(items.length, 14);
  for (let mask = 1; mask < 1 << n; mask++) {
    let sum = 0;
    const pick: T[] = [];
    for (let i = 0; i < n; i++) if (mask & (1 << i)) {
      sum += items[i].v;
      pick.push(items[i]);
    }
    if (sum >= need && sum < bestSum) {
      bestSum = sum;
      best = pick;
    }
  }
  return best;
}

// =====================================================================
// 回合开始菜单与移动
// =====================================================================

/** 每回合只能走 1 格：蟾蜍、骚灵、暴风雪 */
export function oneStep(g: Game, p: Player) {
  return p.toad > 0 || hasFol(p, 'poltergeist') || g.s.blizzard !== null || !!p.slow || REG.hooks.some((h) => h.oneStep?.(g, p));
}

/** 返回 true 表示落在某格、需要遭遇 */
function* startAndMove(g: Game, p: Player): Gen<boolean> {
  const s = g.s;
  for (const h of REG.hooks) if (h.moveOverride) {
    const r = yield* h.moveOverride(g, p);
    if (r !== null) return r;
  }
  for (;;) {
    const region = regionOf(p.space);
    const opts: Option[] = [];
    const alone = region === 'crown' && !g.others(p).some((q) => q.space === 'crown');
    if (region === 'crown') {
      const end = REG.ending[s.ending];
      // 条件未满足的结局：可以退回危难平原（本复刻的规则补充，避免卡死）
      const notReady = !!end?.crownReady && !end.crownReady(g, p);
      if (notReady) opts.push({ v: 'leavecrown', label: '走下王冠，退回危难平原', hint: `还不满足【${end!.name}】的获胜条件`, rate: 0.7 });
      // 条件未满足时“完成结局”只是原地空等，AI 应该先走下王冠
      if ((alone || end?.crownShared) && end?.crownTurn) opts.push({ v: 'command', label: `完成结局：${end.name}`, hint: end.text, rate: notReady ? 0.2 : 1 });
      else if (alone) opts.push({ v: 'command', label: '施放谕令术', hint: hasObj(p, 'amulet') ? '要先丢下护身符才能施法' : '掷 4–6：其他所有角色各失去 1 条生命', rate: 1 });
      else opts.push({ v: 'crownfight', label: '遭遇王冠上的其他角色', rate: 1 });
    } else if (p.enslaved) {
      opts.push({ v: 'roll', label: '掷骰挣脱奴役', hint: '掷出 4–6 才能脱身并移动', rate: 0.5 });
    } else if (region === 'inner') {
      opts.push({ v: 'inner', label: '移动', hint: '内域每回合走 1 格', rate: 0.5 });
    } else {
      const one = oneStep(g, p);
      opts.push({ v: 'roll', label: one ? '移动 1 格' : '掷骰移动', rate: 0.5 });
      if (p.objects.some((o) => kindOf(o.id) === 'raft') && RAFT_OPPOSITE[p.space]) opts.push({ v: 'raft', label: '乘木筏渡河', hint: '到正对面的格子', rate: 0.4 });
      if (p.next === 'teleport') opts.push({ v: 'tavern', label: '传送', hint: '到本区域任意其他格（巫师 / 探路者）', rate: 0.45 });
      if (p.ferry && RAFT_OPPOSITE[p.space]) opts.push({ v: 'raft', label: '渡过风暴河', hint: '到正对面的格子', rate: 0.4 });
      if (p.next === 'ferry') opts.push({ v: 'ferry', label: '乘船夫的船去神殿', rate: 0.4 });
      if (!one) {
        const tp = g.castable(p, 'teleport');
        if (tp && canCastNow(g, p)) opts.push({ v: 'teleport', label: '施放【传送术】', hint: '代替掷骰，传送到本区域任意其他格', rate: 0.3 });
        if (isChar(p, 'elf') && SPACE[p.space].kind === 'woods' && regionSpaces(p.space).some((x) => x !== p.space && SPACE[x].kind === 'woods')) opts.push({ v: 'elfwoods', label: '穿行到本区域另一片树林', rate: 0.2 });
      }
      const kind = SPACE[p.space].kind;
      if ((kind === 'woods' || kind === 'forest') && hasObj(p, 'axe') && s.purchase['p_raft'] > 0 && !p.objects.some((o) => kindOf(o.id) === 'raft')) {
        opts.push({ v: 'buildraft', label: '用斧头造木筏', hint: '本回合不移动，下回合可渡河', rate: 0.1 });
      }
    }
    opts.push(...spellMenu(g, p, 'start'));
    opts.push(...anyTimeMenu(g, p, { at: 'start' }));
    opts.push(...extraMenu(g, p));
    for (const h of REG.hooks) if (h.turnMenu) opts.push(...h.turnMenu(g, p));
    const v = yield* g.ask(p.seat, 'turnMenu', '你的回合', opts, { spaces: [p.space] });
    if (v.startsWith('cast:')) {
      const r = yield* castFromMenu(g, p, v.slice(5), 'start');
      if (r === 'land') return true;
      if (r === 'end') return false;
      continue;
    }
    if (v.startsWith('any:')) {
      const r = yield* anyTimeDo(g, p, v, { at: 'start' });
      if (r === 'land') return true;
      if (r === 'end') return false;
      continue;
    }
    let hooked: boolean | 'land' | 'end' = false;
    for (const h of REG.hooks) if (!hooked && h.turnAction) hooked = yield* h.turnAction(g, p, v);
    if (hooked === 'land') return true;
    if (hooked === 'end') return false;
    if (hooked) continue;
    if (yield* doExtra(g, p, v)) continue;
    switch (v) {
      case 'command': {
        const end = REG.ending[s.ending];
        if (end?.crownTurn && (yield* end.crownTurn(g, p))) return false;
        yield* commandSpell(g, p);
        return false;
      }
      case 'crownfight':
        return true;
      case 'leavecrown':
        g.moveTo(p, VALLEY, '走下王冠，来');
        p.back = true;
        return false;
      case 'inner':
        return yield* innerMove(g, p);
      case 'roll':
        return yield* rollMove(g, p);
      case 'raft': {
        p.ferry = false;
        const dest = yield* pickSpace(g, p, RAFT_OPPOSITE[p.space], '渡河到哪一格？');
        yield* crossRiver(g, p);
        g.moveTo(p, dest, '乘木筏渡河');
        yield* afterCross(g, p);
        return true;
      }
      case 'tavern': {
        p.next = null;
        const dest = yield* pickSpace(g, p, regionSpaces(p.space).filter((x) => x !== p.space), '传送到哪一格？');
        g.moveTo(p, dest, '传送');
        return true;
      }
      case 'ferry':
        p.next = null;
        yield* crossRiver(g, p);
        g.moveTo(p, 'm12', '乘船夫的船');
        yield* afterCross(g, p);
        return true;
      case 'teleport': {
        const c = g.castable(p, 'teleport')!;
        if (!(yield* castSpell(g, p, c))) continue;
        const dest = yield* pickSpace(g, p, regionSpaces(p.space).filter((x) => x !== p.space), '传送到哪一格？');
        g.moveTo(p, dest, '传送');
        return true;
      }
      case 'elfwoods': {
        const dest = yield* pickSpace(g, p, regionSpaces(p.space).filter((x) => x !== p.space && SPACE[x].kind === 'woods'), '穿行到哪一格？');
        g.moveTo(p, dest, '穿过密林');
        return true;
      }
      case 'buildraft': {
        const raft = g.takePurchase('p_raft');
        if (raft) {
          p.objects.push(raft);
          g.log(`${p.name} 用斧头造了一只木筏`, { seat: p.seat, card: 'p_raft' });
          yield* g.fixObjects(p);
        }
        return false;
      }
    }
  }
}

/** 回合开始的其他行动：德鲁伊改阵营、炼金术士、丢弃物品 */
function extraMenu(g: Game, p: Player): Option[] {
  const opts: Option[] = [];
  if (isChar(p, 'druid') && p.alignTurn !== g.s.turn) {
    for (const a of ['good', 'neutral', 'evil'] as const) if (a !== p.align) opts.push({ v: 'align:' + a, label: `换成${a === 'good' ? '善良' : a === 'evil' ? '邪恶' : '中立'}阵营`, rate: -0.5 });
  }
  if (hasFol(p, 'alchemist') && p.objects.length) opts.push({ v: 'alchemist', label: '让炼金术士把物品换成金币', rate: -0.5 });
  if ([...p.objects, ...p.followers].some((f) => f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist' && !isCursed(f.id))) opts.push({ v: 'ditch', label: '丢下物品或随从', rate: -1 });
  return opts;
}

function* doExtra(g: Game, p: Player, v: string): Gen<boolean> {
  if (v.startsWith('align:')) {
    g.setAlign(p, v.slice(6) as Player['align']);
    return true;
  }
  if (v === 'alchemist') {
    yield* sellObjects(g, p, '炼金术士');
    return true;
  }
  if (v === 'ditch') {
    const items = [...p.objects, ...p.followers.filter((f) => f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist')].filter((c) => !isCursed(c.id));
    const pick = yield* g.ask(p.seat, 'drop', '丢下哪一件？（这回合不能再捡回来）', [
      ...items.map((c) => ({ v: String(c.uid), label: cardName(c.id) })),
      { v: 'cancel', label: '取消' },
    ]);
    const c = items.find((x) => String(x.uid) === pick);
    if (c) {
      g.ditch(p, c);
      if (kindOf(c.id) === 'mule') yield* g.fixObjects(p);
      yield* g.fixSpells(p);
    }
    return true;
  }
  return false;
}

/** 把任意件物品换成金币（炼金术士、城市的炼金师、炼金术法术） */
export function* sellObjects(g: Game, p: Player, who: string, atLeastOne = false): Gen<number> {
  let sold = 0;
  // 活人偶只能在城市的炼金术士（炼金师）那里卖掉（B14）
  const sellable = () => p.objects.filter((c) => who === '炼金师' || c.id !== 'living_doll');
  for (;;) {
    if (!sellable().length) break;
    // 城市的炼金术士按宝石标明的价格收购（高地宝石）
    const price = (c: { id: string }) => (who === '炼金师' ? HIGHLAND_GEMS[kindOf(c.id)] ?? 1 : 1);
    // 交金币的任务还差钱时，便宜的东西值得卖
    const short = (p.quest?.id === 'q_gold3' ? 3 : p.quest?.id === 'q_gold2' ? 2 : 0) > p.gold;
    const opts: Option[] = sellable().map((c) => ({ v: String(c.uid), label: `卖掉【${cardName(c.id)}】${price(c) > 1 ? `（${price(c)} 金币）` : ''}`, rate: kindOf(c.id) === 'talisman' ? -1 : HIGHLAND_GEMS[kindOf(c.id)] ? 0.5 : short ? 0.4 - itemValue(g, p, c) : -0.3 }));
    if (!atLeastOne || sold > 0) opts.push({ v: 'done', label: '不卖了', rate: 0 });
    const v = yield* g.ask(p.seat, 'choice', `${who}：每件物品卖 1 金币`, opts);
    if (v === 'done') break;
    const c = p.objects.find((x) => String(x.uid) === v)!;
    p.objects = p.objects.filter((x) => x !== c);
    // 卖掉活人偶：从此摆脱了它
    if (c.id === 'living_doll') c.owner = undefined;
    g.discard(c, p);
    g.gainGold(p, price(c));
    sold++;
  }
  yield* g.fixSpells(p);
  return sold;
}

export function* pickSpace(g: Game, p: Player, spaces: string[], prompt: string): Gen<string> {
  if (spaces.length === 1) return spaces[0];
  return yield* g.ask(p.seat, 'target', prompt, spaces.map((x) => ({ v: x, label: spaceName(x) })), { spaces });
}

/** 渡河之后的扩展效果（咸水镇潜水者） */
export function* afterCross(g: Game, p: Player): Gen {
  for (const h of REG.hooks) if (h.afterCross && alive(p)) yield* h.afterCross(g, p);
}

/** 渡过风暴河：甩掉骚灵 */
export function* crossRiver(g: Game, p: Player): Gen {
  for (const h of REG.hooks) if (h.beforeCross) yield* h.beforeCross(g, p);
  // 芭芭雅嘎的小屋：渡河时离开
  const hut = p.followers.find((f) => f.id === 'baba_yagas_hut');
  if (hut) {
    g.log('芭芭雅嘎的小屋跳不过风暴河，留在了对岸', { seat: p.seat });
    yield* g.loseFollower(p, hut, '芭芭雅嘎的小屋');
  }
  const pg = p.followers.find((f) => f.id === 'poltergeist');
  if (pg) {
    p.followers = p.followers.filter((f) => f !== pg);
    g.discard(pg);
    g.log(`${p.name} 渡过风暴河，甩掉了骚灵`, { seat: p.seat });
  }
  for (const h of REG.hooks) h.crossRiver?.(g, p);
}

// ---------- 外域 / 中域：掷骰移动 ----------

export interface Dest {
  v: string;
  space: string;
  via: 'walk' | 'out' | 'in';
  portal?: boolean;
}

const ringOf = (space: string) => (space.startsWith('o') ? OUTER : MIDDLE);
const step = (space: string, dir: number) => {
  const r = ringOf(space);
  return r[(r.indexOf(space) + dir + r.length) % r.length];
};

/** 同一区域的全部格子（传送类效果用；城市不含监狱） */
export function regionSpaces(space: string): string[] {
  if (SPACE[space]?.region === 'city') return space === CITY_JAIL ? [] : [...CITY_STREETS, ...CITY_SHOPS];
  if (space.startsWith('o')) return OUTER;
  if (space.startsWith('m')) return MIDDLE;
  if (/^d\d/.test(space)) return DUNGEON;
  if (/^h\d/.test(space)) return HIGHLAND;
  if (/^w\d/.test(space)) return WOODLAND;
  return [];
}

/** 列出掷出 steps 点后所有可停的格子（含过桥、尝试开威能之门） */
/** 单线路径的角落版图：地下城（从废墟进入）、高地（从峭壁进入）。走到终点必须停下 */
const PATH_BOARDS = [
  { pack: 'dungeon', path: DUNGEON, gate: DUNGEON_GATE, stop: TREASURE_CHAMBER },
  { pack: 'highland', path: HIGHLAND, gate: HIGHLAND_GATE, stop: EYRIE },
  { pack: 'woodland', path: WOODLAND, gate: WOODLAND_GATE, stop: MEETING_WITH_DESTINY },
];
const PATH_OF: Record<string, (typeof PATH_BOARDS)[number]> = Object.fromEntries(PATH_BOARDS.flatMap((b) => b.path.map((x) => [x, b])));

/**
 * 深渊国度接进移动图（rulings D1）：
 *   进入：走到城市北侧小巷 / 盗贼巷、地下城隧道 / 洞窟时，可以再花 1 步沿箭头走进相邻的国度格，进入即停（剩余步数作废）；
 *   逃离：在国度格开始移动时，第 1 步逆箭头回到相邻的城市 / 地下城格，再按那块版图的走法走完点数（本次移动不能再进国度）。
 *   国度里“继续深入”不掷骰，由 packs/deep_realms.ts 的 moveOverride 处理。
 * 返回 true 表示这一格已处理完（国度格本身不再往下走）。
 */
function deepRealmStep(space: string, start: string, left: number, blocked: Set<string>, add: (x: string) => void, escape: (link: string) => void): boolean {
  if (isDeepRealmSpace(space)) {
    if (space === start) escape(deepRealmExit(space));
    return true;
  }
  const x = DEEP_REALMS_ENTRANCES[space];
  if (x && left > 0 && !isDeepRealmSpace(start) && !blocked.has(x)) add(x);
  return false;
}

/**
 * boards：启用的角落版图（true 等同于只启用地下城，兼容旧调用）
 */
export function destinations(start: string, steps: number, canPortal: boolean, blocked: Set<string> = new Set(), boards: boolean | string[] = false, onlyDir?: 1 | -1, city = false, stops: Set<string> = new Set()): Dest[] {
  const on = (pack: string) => (Array.isArray(boards) ? boards.includes(pack) : boards && pack === 'dungeon');
  if (on('city')) city = true;
  const deep = on('deep_realms') && on('city') && on('dungeon');
  const found = new Map<string, Dest>();
  const add = (d: Dest) => {
    const prev = found.get(d.v);
    // 同一目的地优先不打哨兵的走法
    if (!prev || (prev.via === 'out' && d.via !== 'out')) found.set(d.v, d);
  };
  // dg：本次移动已经进出过地下城 / 高地（不能来回穿）；cg：已经进出过城市；noShop：刚离开的商店（本回合不能再进）
  const at = (space: string, left: number, dirs: number[], crossed: boolean, via: Dest['via'], dg = false, cg = false, noShop = '') => {
    // 屏障：不能进入或穿过
    if (space !== start && blocked.has(space)) return;
    // 宝藏室、鹰王之巢：走到就必须停下
    // 蛛网、织网蛛：进入就必须停下
    if (left === 0 || (space !== start && (PATH_OF[space]?.stop === space || stops.has(space)))) {
      add({ v: space, space, via });
      return;
    }
    if (deep && deepRealmStep(space, start, left, blocked, (x) => add({ v: x, space: x, via }), (link) => at(link, left - 1, dirs, crossed, via, dg, cg))) return;
    if (SPACE[space].region === 'city') {
      if (space === CITY_JAIL) return;
      // 在商店里开始：先花 1 步回到相邻街道
      if (CITY_SHOP_STREET[space]) {
        at(CITY_SHOP_STREET[space], left - 1, [1], crossed, via, dg, cg, space);
        return;
      }
      // 街道：可以花 1 步进入相邻商店（剩余步数作废），或顺箭头前进
      for (const shop of CITY_STREET_SHOPS[space] ?? []) if (shop !== noShop && !blocked.has(shop)) add({ v: shop, space: shop, via });
      at(CITY_NEXT[space], left - 1, [1], crossed, via, dg, cg, noShop);
      // 城门：出城到城市格，再自选方向
      if (space === CITY_ENTRANCE && !cg) at(CITY_GATE, left - 1, [1, -1], crossed, via, dg, true);
      return;
    }
    const pb = PATH_OF[space];
    if (pb) {
      // 地下城 / 高地：+1 顺箭头前进，-1 往回走；从入口再往回就回到主版图
      const i = pb.path.indexOf(space);
      for (const d of dirs) {
        if (i + d < 0) at(pb.gate, left - 1, [1, -1], crossed, via, true, cg);
        else if (i + d < pb.path.length) at(pb.path[i + d], left - 1, [d], crossed, via, dg, cg);
      }
      return;
    }
    if (!dg) for (const b of PATH_BOARDS) if (on(b.pack) && space === b.gate) at(b.path[0], left - 1, [1], crossed, via, true, cg);
    if (city && !cg && space === CITY_GATE) at(CITY_ENTRANCE, left - 1, [1], crossed, via, dg, true);
    if (space === PORTAL && canPortal) add({ v: 'portal', space: PORTAL, via, portal: true });
    if (!crossed && space === BRIDGE.outer) at(BRIDGE.middle, left - 1, [1, -1], true, 'out', dg, cg);
    if (!crossed && space === BRIDGE.middle) at(BRIDGE.outer, left - 1, [1, -1], true, 'in', dg, cg);
    for (const d of dirs) at(step(space, d), left - 1, [d], crossed, via, dg, cg);
  };
  at(start, steps, onlyDir ? [onlyDir] : [1, -1], false, 'walk');
  found.delete(start);
  return [...found.values()];
}

/** 掷骰移动（深渊国度的“逃离”也直接走这里）；返回 true 表示落在某格、需要遭遇 */
export function* rollMove(g: Game, p: Player): Gen<boolean> {
  // 这次掷骰移动的起点（跳跳、黑冰据此判断移动方向）
  g.s.ext.hopFrom = p.space;
  g.s.ext.hopTurn = g.s.turn;
  let steps = 1;
  let locked = false;
  if (!oneStep(g, p) || p.enslaved) {
    const [d] = yield* g.roll(p, 1, p.enslaved ? '挣脱奴役' : '移动', p.enslaved ? { rate: (x) => (x[0] >= 4 ? 1 : -1) } : { fate: false });
    // 厄运术定死的移动骰不能再花命运重掷
    if (g.lastRollForced) locked = true;
    steps = d;
    if (!p.enslaved) {
      for (const h of REG.hooks) if (h.moveRoll) {
        const r = yield* h.moveRoll(g, p, steps, true);
        if (r === 'land') return true;
        steps = r;
      }
      if (steps === 1) p.rolledOne = true;
    }
    if (isChar(p, 'troll') && d === 6 && !p.enslaved) {
      const regen = yield* g.yesNo(p.seat, '掷出 6：要不要再生？（治疗 1 条生命，然后结束回合）', '再生', '照常移动', [p.lives < 4 ? 0.6 : -0.5, 0.2], { resp: { src: 'char:troll' } });
      if (regen) {
        g.heal(p, 1);
        throw new EndTurn('再生');
      }
    }
    if (p.enslaved) {
      if (d < 4) {
        g.log(`${p.name} 仍被神殿奴役`, { seat: p.seat });
        throw new EndTurn('奴役');
      }
      p.enslaved = false;
      g.log(`${p.name} 挣脱了奴役`, { seat: p.seat });
      if (oneStep(g, p)) steps = 1;
    }
  }
  let rerolled = (steps === 1 && oneStep(g, p)) || locked;
  let dests: Dest[];
  let v: string;
  for (;;) {
    // 大灾变：带着术士任务也能开门（掷骰 +2）
    const cx = g.s.options.packs.includes('cataclysm');
    const portalOk = (cx || (!p.quest && !p.moreQuests?.length)) && !g.s.spaces[PORTAL].cards.some((c) => c.id === 'cerberus') && !g.s.ext.noInner && !(g.s.ending === 'end_demon_lord' && g.living().some((q) => q.space === 'crown'));
    // 驼背人、发条猫头鹰：可以走 1 到掷出的点数之间任意格
    const upTo = hasFol(p, 'hunchback') || hasObj(p, 'clockwork_owl') || REG.hooks.some((h) => h.moveUpTo?.(g, p));
    if (upTo) {
      const all = new Map<string, Dest>();
      for (let k = 1; k <= steps; k++) for (const d of destinations(p.space, k, portalOk, barriers(g), g.s.options.packs, undefined, false, mustStop(g, p))) if (!all.has(d.v)) all.set(d.v, d);
      dests = [...all.values()];
    } else dests = destinations(p.space, steps, portalOk, barriers(g), g.s.options.packs, undefined, false, mustStop(g, p));
    // 扩展：额外可停的格子（寻宝人）
    for (const h of REG.hooks) if (h.moreDests) for (const d of h.moreDests(g, p, steps)) if (!dests.some((x) => x.v === d.v)) dests.push(d);
    // 扩展：龙鳞挡住哨兵 / 威能之门
    dests = dests.filter((d) => REG.hooks.every((h) => h.moveFilter?.(g, p, d) ?? true));
    // 误导术：施法者决定往哪个方向走，目标在这个方向上选落点
    const mis = g.s.ext.misdirect as { target: number; by: number } | undefined;
    if (mis?.target === p.seat) {
      delete g.s.ext.misdirect;
      const sets = ([1, -1] as const).map((d) => ({ d, list: destinations(p.space, steps, portalOk, barriers(g), g.s.options.packs, d, false, mustStop(g, p)) })).filter((x) => x.list.length);
      if (sets.length > 1) {
        const inDg = !!PATH_OF[p.space];
        const v = yield* g.ask(mis.by, 'choice', `误导：让 ${p.name} 往哪个方向走？（${steps} 格）`, sets.map((x) => ({
          v: String(x.d),
          label: inDg ? (x.d > 0 ? '顺箭头前进' : '往回走') : x.d > 0 ? '顺时针' : '逆时针',
          hint: x.list.map((d) => (d.portal ? '威能之门' : spaceName(d.space))).join('、'),
        })), { spaces: sets.flatMap((x) => x.list.map((d) => d.space)) });
        dests = sets.find((x) => String(x.d) === v)!.list;
      }
      rerolled = true;
    }
    // 扩展：由别人决定方向和落点（黑暗束缚）
    let chosen: Dest | null = null;
    const reach = (k: number, d: 1 | -1) => destinations(p.space, k, portalOk, barriers(g), g.s.options.packs, d, false, mustStop(g, p)).filter((x) => REG.hooks.every((h) => h.moveFilter?.(g, p, x) ?? true));
    for (const h of REG.hooks) if (!chosen && h.moveChoice) chosen = yield* h.moveChoice(g, p, steps, reach);
    if (chosen) {
      dests = [chosen];
      v = chosen.v;
      break;
    }
    const opts: Option[] = dests.map((d) => ({
      v: d.v,
      label: d.portal ? '试着打开威能之门' : spaceName(d.space),
      hint: [d.via === 'out' ? '经哨兵桥过河（要先战胜哨兵）' : d.via === 'in' ? '经哨兵桥回到外域' : '', d.portal ? '' : spaceHint(g, p, d.space)].filter(Boolean).join(' · ') || undefined,
    }));
    if (!rerolled && g.fateToSpend(p) > 0) opts.push({ v: 'reroll', label: `花 1 点命运重掷（剩 ${g.fateToSpend(p)} 点）`, rate: -0.2 });
    if (!opts.length) {
      g.log(`${p.name} 被屏障挡住，无处可走`, { seat: p.seat });
      throw new EndTurn('无路可走');
    }
    v = yield* g.ask(p.seat, 'move', `移动 ${steps} 格：去哪一格？`, opts, { spaces: dests.map((d) => d.space) });
    if (v !== 'reroll') break;
    rerolled = true;
    g.payFate(p);
    const before = steps;
    if (yield* fateRerollGate(g, p, 'light', p)) continue;
    steps = yield* afterFateReroll(g, p, 'light', p, g.d6());
    g.log(`${p.name} 花 1 点命运重掷移动骰：${steps}`, { kind: 'roll', seat: p.seat, dice: [steps] });
    for (const h of REG.hooks) if (h.fateRerolled) yield* h.fateRerolled(g, p, before, steps);
    p.rolledOne = steps === 1;
    for (const h of REG.hooks) if (h.moveRoll) {
      const r = yield* h.moveRoll(g, p, steps, false);
      if (r === 'land') return true;
      steps = r;
    }
    if (isChar(p, 'troll') && steps === 6 && (yield* g.yesNo(p.seat, '掷出 6：要不要再生？（治疗 1 条生命，然后结束回合）', '再生', '照常移动', [p.lives < 4 ? 0.6 : -0.5, 0.2], { resp: { src: 'char:troll' } }))) {
      g.heal(p, 1);
      throw new EndTurn('再生');
    }
  }
  const dest = dests.find((d) => d.v === v)!;
  // 火焰之地：哨兵格盖了地形牌时可以自由过河
  if (dest.via === 'out' && (g.s.ext.terrain as Record<string, string> | undefined)?.[BRIDGE.outer]) {
    yield* crossRiver(g, p);
    yield* afterCross(g, p);
  } else if (dest.via === 'out') {
    g.moveTo(p, BRIDGE.outer, '走');
    // 大灾变的哨兵（X12）：力量 8 或智力 8，由角色选战斗还是灵能战斗
    let cxPsy = false;
    if (g.s.options.packs.includes('cataclysm')) {
      const st = strength(g.s, p, { battle: true });
      const cr = craft(g.s, p, { psychic: true });
      cxPsy = (yield* g.ask(p.seat, 'choice', '哨兵（力量 8 或智力 8）：和它战斗还是灵能战斗？', [
        { v: 'battle', label: `战斗（你的力量 ${st}）`, rate: (st - 8) / 4 },
        { v: 'psychic', label: `灵能战斗（你的智力 ${cr}）`, rate: (cr - 8) / 4 },
      ], { spaces: [BRIDGE.outer] })) === 'psychic';
    }
    const r = yield* fightCreature(g, p, { name: '哨兵', value: g.s.options.packs.includes('cataclysm') ? 8 : 9, psychic: cxPsy, art: 'sentinel' }, {});
    if (r === 'lose' || r === 'tie') {
      g.log(`${p.name} 没能通过哨兵，停在桥头`, { seat: p.seat });
      throw new EndTurn('哨兵');
    }
    if (r === 'win') markVisit(p, 'sentinel');
    yield* crossRiver(g, p);
    yield* afterCross(g, p);
  }
  if (dest.via === 'in') {
    yield* crossRiver(g, p);
    yield* afterCross(g, p);
  }
  if (dest.portal) {
    g.moveTo(p, PORTAL, '来');
    return yield* openPortal(g, p);
  }
  g.moveTo(p, dest.space, '移动');
  yield* hop(g, p);
  return true;
}

/** 跳跳：停在有牌或有角色的格子时，可以沿同一方向再走 1 格 */
function* hop(g: Game, p: Player): Gen {
  if (!hasFol(p, 'hopper')) return;
  const st = g.s.spaces[p.space];
  if (!st.cards.length && !g.others(p).some((q) => q.space === p.space)) return;
  const region = SPACE[p.space].region;
  let next: string | undefined;
  if (region === 'city') next = CITY_NEXT[p.space];
  else if (region === 'outer' || region === 'middle') {
    const from = g.s.ext.hopFrom as string | undefined;
    const r = ringOf(p.space);
    const i = r.indexOf(p.space);
    next = from && r.includes(from) && (r.indexOf(from) - i + r.length) % r.length <= r.length / 2 ? r[(i - 1 + r.length) % r.length] : r[(i + 1) % r.length];
  }
  if (!next || !(yield* g.yesNo(p.seat, `【跳跳】：要不要跳到下一格（${spaceName(next)}）？`, '跳过去', '留下', [-0.1, 0], { resp: { src: 'hopper', stakes: 'blind' } }))) return;
  g.moveTo(p, next, '跳跳带着你跳');
}

/**
 * 掷骰移动时进入就必须停下的格子（不按点数走完）。由扩展登记：
 * 别人的蛛网、织网蛛（林地）、乌木 / 象牙哨兵（圣池）、惊魂夜里有敌人的格子、火墙（血月）
 */
export function mustStop(g: Game, p: Player): Set<string> {
  const out = new Set<string>();
  for (const h of REG.hooks) if (h.mustStop) for (const sp of h.mustStop(g, p)) out.add(sp);
  return out;
}

/** 有屏障的格子 */
export function barriers(g: Game): Set<string> {
  const out = new Set<string>();
  for (const [id, st] of Object.entries(g.s.spaces)) if (st.cards.some((c) => c.id === 'barrier')) out.add(id);
  return out;
}

/** 目的地的简要说明：格子类型、格上的牌、在那里的角色 */
function spaceHint(g: Game, p: Player, id: string): string {
  const sp = SPACE[id];
  const st = g.s.spaces[id];
  const parts: string[] = [];
  if (isDeepRealmSpace(id) && !isDeepRealmSpace(p.space)) parts.push('进入深渊国度（进去就停下）');
  if (sp.draw) parts.push(st.cards.length >= sp.draw ? '不用抽牌' : `抽 ${sp.draw - st.cards.length} 张`);
  else parts.push(sp.text.split(/[。\n]/)[0].slice(0, 18));
  const named = st.cards.filter((c) => c.id !== 'hex').map((c) => cardName(c.id));
  if (named.length) parts.push('这里有：' + named.slice(0, 3).join('、') + (named.length > 3 ? '……' : ''));
  if (st.cards.some((c) => c.id === 'hex')) parts.push('妖咒！');
  if (st.gold) parts.push(`${st.gold} 金币`);
  const who = g.others(p).filter((q) => q.space === id).map((q) => q.name);
  if (who.length) parts.push('有 ' + who.join('、'));
  return parts.join(' · ');
}

export function* openPortal(g: Game, p: Player): Gen<boolean> {
  // 火焰之地：威能之门盖了地形牌时可以自由进入
  if ((g.s.ext.terrain as Record<string, string> | undefined)?.[PORTAL]) {
    g.moveTo(p, PLAIN, '穿过（已被地形覆盖的）威能之门');
    p.inner = { done: true };
    return true;
  }
  const st = strength(g.s, p);
  const cr = craft(g.s, p);
  const oneDie = isChar(p, 'dwarf') || hasFol(p, 'gnome');
  // 谴责护符（大灾变）：别人持有时多掷 2 颗
  const more = REG.hooks.reduce((a, h) => a + (h.portalDice?.(g, p) ?? 0), 0);
  // n 颗骰之和 ≤ attr 的概率
  const prob = (attr: number, n: number) => {
    let dist = [1];
    for (let i = 0; i < n; i++) {
      const next = new Array(dist.length + 6).fill(0);
      dist.forEach((w, s) => { for (let f = 1; f <= 6; f++) next[s + f] += w / 6; });
      dist = next;
    }
    return dist.reduce((a, w, s) => a + (s <= attr ? w : 0), 0);
  };
  const v = yield* g.ask(p.seat, 'choice', '威能之门：用力量破门，还是用智力撬锁？（掷出的点数之和不超过这项属性就成功，失败这项属性 −1）', [
    { v: 'str', label: `力量破门（${st}，${2 + more} 颗骰）`, rate: prob(st, 2 + more) },
    { v: 'craft', label: `智力撬锁（${cr}，${(oneDie ? 1 : 2) + more} 颗骰）`, rate: prob(cr, (oneDie ? 1 : 2) + more) },
  ], { spaces: [PORTAL] });
  const attr = v === 'str' ? st : cr;
  // 骨钥匙（深渊国度）：不论力量还是智力都只掷 1 颗
  const n = ((v === 'craft' && oneDie) || hasObj(p, 'skeleton_key') ? 1 : 2) + more;
  const dice = yield* g.roll(p, n, '威能之门', { rate: (d) => (d.reduce((a, b) => a + b, 0) <= attr ? 1 : -1) });
  // 大灾变：有未完成的术士任务时点数 +2
  const sum = dice.reduce((a, b) => a + b, 0) + (g.s.options.packs.includes('cataclysm') && p.quest ? 2 : 0);
  if (sum <= attr) {
    g.moveTo(p, PLAIN, '穿过威能之门');
    p.inner = { done: true };
    return true;
  }
  g.log(`${p.name} 没能打开威能之门`, { seat: p.seat });
  if (v === 'str') yield* g.forceStr(p, 1);
  else yield* g.forceCraft(p, 1);
  throw new EndTurn('威能之门');
}

// ---------- 内域 ----------

/** 内域里朝王冠方向的下一格 */
function forward(space: string): string[] {
  if (space === PLAIN) return [INNER_PATHS[0][1], INNER_PATHS[1][1]];
  if (space === VALLEY) return ['crown'];
  for (const path of INNER_PATHS) {
    const i = path.indexOf(space);
    if (i > 0) return [path[i + 1]];
  }
  return [];
}

function backward(space: string): string {
  if (space === VALLEY) return INNER_PATHS[0][3]; // 从烈焰谷回头：任一路线都可以，取顺时针一侧
  for (const path of INNER_PATHS) {
    const i = path.indexOf(space);
    if (i > 0) return path[i - 1];
  }
  return PLAIN;
}

// 龙之国度：龙巢、九头蛇龙、贪婪之龙也要完成才能前进
const INNER_TASK = new Set(['werewolf', 'pits', 'death', 'dr_hatchery', 'dr_hydra', 'dr_covetous', 'cx_frozen_spire', 'cx_pits', 'cx_mutants_den']);

function* innerMove(g: Game, p: Player): Gen<boolean> {
  for (const h of REG.hooks) if (h.innerMove) {
    const r = yield* h.innerMove(g, p);
    if (r !== null) return r;
  }
  const kind = spaceAt(g.s, p.space).kind;
  if (p.back) {
    const to = backward(p.space);
    g.moveTo(p, to, '往回走');
    if (to === PLAIN) {
      p.inner = { done: true };
      return true; // 到了危难平原就自由了，可以遭遇这里的角色
    }
    p.back = true;
    return false;
  }
  const opts: Option[] = [];
  const pending = p.inner && !p.inner.done && INNER_TASK.has(kind);
  // 结局条件还没满足：AI 不往王冠去，而是先出去攒够条件
  const end = REG.ending[g.s.ending];
  const ready = !end?.crownReady || end.crownReady(g, p);
  if (pending) {
    // 冰霜尖塔：生命不多时 AI 宁可回头
    opts.push({ v: 'stay', label: `再次挑战${spaceAt(g.s, p.space).name}`, rate: kind === 'cx_frozen_spire' && p.lives <= 3 ? -0.6 : 0.5 });
  } else {
    for (const to of forward(p.space)) {
      if (to === VALLEY && !hasTalisman(p)) continue;
      opts.push({ v: to, label: `前往${spaceName(to)}`, rate: ready ? 0.6 : -0.5 });
    }
    if (p.space === PLAIN) opts.push({ v: PORTAL, label: '离开内域，回到威能之门', rate: ready ? 0 : 0.8 });
  }
  if (p.space !== PLAIN) opts.push({ v: 'back', label: '回头（一路走回危难平原，忽略沿途格子）', rate: ready ? -0.3 : 0.5 });
  if (!opts.length) opts.push({ v: 'back', label: '回头', rate: 0 });
  const v = yield* g.ask(p.seat, 'move', '内域每回合只走 1 格：往哪走？', opts, { spaces: opts.map((o) => o.v).filter((x) => SPACE[x]) });
  if (v === 'stay') return true;
  if (v === 'back') {
    const to = backward(p.space);
    g.moveTo(p, to, '回头，走');
    if (to === PLAIN) {
      p.inner = { done: true };
      return true;
    }
    p.back = true;
    return false;
  }
  g.moveTo(p, v, '前进');
  if (v === PORTAL) return true;
  p.inner = { done: v === PLAIN || v === VALLEY || v === 'crown' };
  return true;
}

// ---------- 谕令王冠 ----------

function* commandSpell(g: Game, p: Player): Gen {
  const s = g.s;
  for (const a of p.objects.filter((o) => o.id === 'amulet')) g.ditch(p, a);
  if (p.toad > 0 || hasAmulet(s, p) || s.destroyMagic !== null) {
    g.log(`${p.name} 现在不能施放谕令术`, { seat: p.seat });
    return;
  }
  g.log(`${p.name} 施放谕令术！`, { kind: 'card', seat: p.seat });
  if (yield* counterWindow(g, p, '谕令术')) return;
  const [d] = yield* g.roll(p, 1, '谕令术', { rate: (x) => (x[0] >= 4 ? 1 : -1) });
  if (d <= 3) {
    g.log('谕令术没有生效');
    return;
  }
  for (const q of g.others(p)) {
    yield* g.loseLife(q, 1, '谕令术');
  }
}

/** 移动结束后可以施放的法术（毁灭术） */
function* afterMoveSpells(g: Game, p: Player): Gen {
  for (;;) {
    const opts = [...spellMenu(g, p, 'afterMove'), ...anyTimeMenu(g, p, { at: 'afterMove' })];
    if (!opts.length) return;
    const v = yield* g.ask(p.seat, 'turnMenu', `移动结束（${spaceName(p.space)}）`, [{ v: 'go', label: '开始遭遇', rate: 0.5 }, ...opts], { spaces: [p.space] });
    if (v === 'go') return;
    if (v.startsWith('any:')) yield* anyTimeDo(g, p, v, { at: 'afterMove' });
    else yield* castFromMenu(g, p, v.slice(5), 'afterMove');
  }
}

export { alive };
