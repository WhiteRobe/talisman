// 扩展包：血月（The Blood Moon）。白天 / 夜晚与月相事件、狼人人偶与狼化者、3 张结局、3 名角色和卡牌效果。
// 生物攻击按时间 ±1 在 combat.ts；狼化者夜里强制攻击在 encounter.ts。
import {
  BLOOD_MOON_FLIP_TO, BLOOD_MOON_LUNAR, CARD, CHARACTER, DAY, NIGHT, SPACE, SPACES, WEREWOLF_START, WEREWOLF_STR, isDeepRealmSpace,
} from '../../data';
import { EndTurn, GameOver, Moved, type Game, type Gen, canCastNow, castSpell, cardName, cardWorth, lifeStakes, spaceName } from '../game';
import {
  alive, craft, fateValue, hasFol, hasObj, isChar, isCursed, kindOf, lifeValue, magicUsable, regionOf, spaceAt, spellLimit, strength,
} from '../stats';
import type { CardInst, Option, Player } from '../types';
import { REG, register } from '../registry';
import { PSYCHIC_ATTACKERS, banned, characterBattle, enemyValue, fightCreature, foeRule, type Foe } from '../combat';
import { drawCards, itemValue, keepTrophy, pray, resolveCards, spaceEffect } from '../encounter';
import { missTurn, relocate } from '../effects';
import { destinations, pickSpace, regionSpaces } from '../turn';

const on = (g: Game) => g.s.options.packs.includes('blood_moon');
const night = (g: Game) => !!g.s.ext.night;
const lycan = (g: Game, p: Player) => !!g.s.ext[`lycan${p.seat}`];
const lunar = (g: Game) => (g.s.ext.lunar ??= []) as string[];
const lunarOn = (g: Game, id: string) => on(g) && lunar(g).includes(id);
const spacesOfKind = (kind: string) => SPACES.filter((s) => s.kind === kind).map((s) => s.id);
const removeAt = (g: Game, space: string, c: CardInst) => {
  g.s.spaces[space].cards = g.s.spaces[space].cards.filter((x) => x !== c);
};
const discardHere = (g: Game, p: Player, c: CardInst) => {
  removeAt(g, p.space, c);
  g.discard(c, p);
};
const dropCard = (g: Game, p: Player, o: CardInst) => {
  p.objects = p.objects.filter((x) => x !== o);
  p.followers = p.followers.filter((x) => x !== o);
  g.discard(o, p);
};
/** 卡面上白天 / 夜晚两段文字里，此刻适用哪段 */
const dn = (g: Game, id: string, side: 'day' | 'night') => (side === 'night' ? night(g) : !night(g)) && (CARD[id]?.text.includes(side === 'night' ? NIGHT : DAY) ?? false);
const lightbearers = (g: Game) => g.s.ending === 'end_lightbearers';
/** 不能主动丢下的牌（活人偶、缠身骚灵）：丢下后回合结束时回到身上 */
const STICKY = ['living_doll', 'haunting_poltergeist'];
/** AI 用：抽到这张牌有多好（敌人按打不打得过估计） */
function drawRate(g: Game, p: Player, id: string): number {
  const d = CARD[id];
  if (!d) return 0;
  if (d.type === 'enemy') return Math.max(-1, Math.min(0.5, ((d.sub === 'spirit' || d.str === undefined ? craft(g.s, p) : strength(g.s, p, { battle: true })) - (d.str ?? d.craft ?? 0)) / 4));
  if (d.type === 'object' || d.type === 'magic' || d.type === 'follower') return 0.5;
  return d.type === 'event' ? -0.1 : 0.2;
}
/** 座位顺序上的下一名存活角色 */
function nextLiving(g: Game, p: Player): Player {
  const n = g.s.players.length;
  for (let i = 1; i < n; i++) {
    const q = g.s.players[(p.seat + i) % n];
    if (alive(q)) return q;
  }
  return p;
}

// ---------- 时间 ----------

/** 翻转时间牌（to 指定一面，已是该面则不翻）；翻面时弃掉在场的月相事件 */
function flip(g: Game, to?: 'day' | 'night') {
  const now = night(g) ? 'night' : 'day';
  const target = to ?? (now === 'day' ? 'night' : 'day');
  if (target === now) return;
  g.s.ext.night = target === 'night';
  const gone = lunar(g).splice(0);
  for (const id of gone) g.s.advDiscard.push(id);
  g.log(target === 'night' ? '🌙 夜幕降临' : '☀ 黎明到来', { kind: 'warn' });
  if (gone.length) g.log(`月相事件结束：${gone.map((id) => `【${cardName(id)}】`).join('、')}`);
  // 持光者：每次夜幕降临，结局牌上的命运少 1 点
  if (target === 'night' && g.s.ending === 'end_lightbearers') {
    const left = ((g.s.ext.lightPool as number | undefined) ?? 0) - 1;
    g.s.ext.lightPool = left;
    g.log(`持光者：牌上的命运还剩 ${Math.max(0, left)} 点`, { kind: 'warn' });
    if (left <= 0) throw new GameOver(null, '持光者的命运耗尽，所有人都输了');
  }
  // 夜行猎手：白昼来临时离开（版图上的和缠上角色、成为随从的都弃掉）
  if (target === 'day') {
    for (const st of Object.values(g.s.spaces)) for (const c of st.cards.filter((x) => x.id === 'night_stalker')) {
      st.cards = st.cards.filter((x) => x !== c);
      g.discard(c);
    }
    for (const q of g.s.players) for (const c of q.followers.filter((x) => x.id === 'night_stalker')) {
      q.followers = q.followers.filter((x) => x !== c);
      g.discard(c, q);
      g.log(`白昼来临，夜行猎手离开了 ${q.name}`, { seat: q.seat });
    }
  }
}

// ---------- 狼人 / 狼化者 ----------

function* becomeLycan(g: Game, p: Player): Gen {
  if (lycan(g, p) || !alive(p)) return;
  if (p.toad > 0) {
    p.toad = 0;
    p.tStr = 0;
    p.tCraft = 0;
  }
  if (p.followers.some((f) => f.id === 'wolf_slayer')) {
    const ws = p.followers.find((f) => f.id === 'wolf_slayer')!;
    g.ditch(p, ws);
  }
  g.s.ext[`lycan${p.seat}`] = true;
  g.log(`${p.name} 变成了狼化者！`, { kind: 'warn', seat: p.seat });
}

/** 在狼人表上掷骰（mover：移动狼人的玩家，用于第 5 项选人） */
function* werewolfChart(g: Game, q: Player, depth = 0): Gen {
  if (!alive(q) || depth > 4) return;
  const [d0] = yield* g.roll(q, 1, '狼人表', { rate: (x) => [0, -1, -0.8, -0.5, -0.4, 0, 1][Math.min(6, x[0])] });
  let d = d0 + (lycan(g, q) ? 1 : 0);
  if (d < 6 && q.objects.some((o) => o.id === 'wolfsbane')) {
    const add = Number(yield* g.ask(q.seat, 'choice', `狼毒草：狼人表掷出了 ${d}，要加几点？`, [0, 1, 2].map((k) => ({ v: String(k), label: `+${k}（${Math.min(6, d + k)}）`, rate: [0, -1, -0.8, -0.5, -0.4, 0, 1][Math.min(6, d + k)] })), { resp: { def: '0', src: 'wolfsbane' } }));
    d += add;
  }
  d = Math.min(6, d);
  g.log(`${q.name} 在狼人表上得到 ${d}`, { seat: q.seat });
  if (d === 1) return yield* becomeLycan(g, q);
  if (d === 2) {
    yield* g.loseLife(q, 1, '狼人');
    return yield* werewolfChart(g, q, depth + 1);
  }
  if (d === 3) {
    const fol = q.followers.filter((f) => f.id !== 'cursed_by_a_hag');
    if (fol.length) {
      const f = fol[g.rand(fol.length)];
      if (yield* g.fetchSave(q, `被狼人叼走【${cardName(f.id)}】`, cardWorth(f))) return;
      if (!(yield* g.killFollower(q, f, '狼人'))) g.log(`狼人叼走了 ${q.name} 的【${cardName(f.id)}】`, { kind: 'loss', seat: q.seat });
      // 叼走的可能是骡子之类加上限的随从
      yield* g.fixObjects(q);
    } else yield* g.loseLife(q, 1, '狼人');
    return;
  }
  if (d === 4) {
    yield* fightCreature(g, q, { name: '狼人', value: WEREWOLF_STR, psychic: false, art: 'werewolf_npc' }, { noEvade: true });
    return;
  }
  if (d === 5) {
    const qs = g.others(q).filter((x) => !['inner', 'crown'].includes(regionOf(x.space)));
    if (!qs.length) return;
    const t = g.p(Number(yield* g.ask(q.seat, 'target', '狼人转去找谁？', qs.map((x) => ({ v: String(x.seat), label: x.name, rate: 0.5 })))));
    g.s.ext.werewolf = t.space;
    g.log(`狼人扑向了 ${t.name}`, { kind: 'warn', space: t.space });
    return yield* werewolfChart(g, t, depth + 1);
  }
  // 版图上正面朝上的冒险牌（弃掉 1 张）：AI 只想弃掉挡路的敌人
  const board = Object.entries(g.s.spaces).flatMap(([sp, st]) => st.cards.filter((c) => CARD[c.id]?.deck === 'adventure' && !c.jailed).map((c) => ({ sp, c })));
  const threat = (x: { sp: string; c: CardInst }) => (CARD[x.c.id].type === 'enemy' ? -drawRate(g, q, x.c.id) + (regionOf(x.sp) === regionOf(q.space) ? 0.2 : 0) : -0.5);
  const v = yield* g.ask(q.seat, 'choice', '狼人表 6：选一项', [
    { v: 'life', label: '回满生命', rate: (lifeValue(q) - q.lives) / 3 },
    { v: 'fate', label: '回满命运', rate: (fateValue(q) - q.fate) / 4 },
    ...(board.length ? [{ v: 'discard', label: '弃掉版图上任意 1 张冒险牌', rate: Math.min(0.6, Math.max(...board.map(threat)) - 0.2) }] : []),
    { v: 'tp', label: '下一次移动时传送到本区域任意一格', rate: 0.2 },
  ]);
  if (v === 'life') g.heal(q);
  else if (v === 'fate') g.replenishFate(q);
  else if (v === 'discard') {
    const pick = yield* g.ask(q.seat, 'target', '弃掉版图上的哪张冒险牌？', board.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.sp)}的【${cardName(x.c.id)}】`, rate: threat(x) })), { spaces: [...new Set(board.map((x) => x.sp))] });
    const hit = board.find((x) => String(x.c.uid) === pick)!;
    removeAt(g, hit.sp, hit.c);
    g.discard(hit.c);
    g.log(`${spaceName(hit.sp)}的【${cardName(hit.c.id)}】被弃掉了`, { seat: q.seat });
  } else q.next = 'teleport';
}

/** 狼人人偶移动 d 格（mover 决定落点），落到有角色的格子就查狼人表 */
function* moveWerewolf(g: Game, mover: Player): Gen {
  const from = (g.s.ext.werewolf as string | undefined) ?? WEREWOLF_START;
  const [d] = yield* g.roll(mover, 1, '移动狼人', { fate: false });
  const stops = new Set<string>();
  if (night(g)) for (const q of g.living()) stops.add(q.space);
  const dests = destinations(from, d, false, new Set(), g.s.options.packs, undefined, false, stops).map((x) => x.space).filter((x) => SPACE[x] && !['inner', 'crown'].includes(SPACE[x].region) && !isDeepRealmSpace(x));
  if (!dests.length) return;
  let to = yield* g.ask(mover.seat, 'target', `狼人移动 ${d} 格：让它停在哪一格？`, [...new Set(dests)].map((x) => ({ v: x, label: spaceName(x), rate: g.others(mover).some((q) => q.space === x) ? 0.5 : g.living().some((q) => q.space === x) ? -1 : 0 })), { spaces: dests });
  // 走到扩展版图的终点：改放到内域以外任意一格
  if (['treasure_chamber', 'eyrie', 'meeting_with_destiny'].includes(SPACE[to]?.kind)) {
    const all = Object.keys(g.s.spaces).filter((x) => !['inner', 'crown'].includes(regionOf(x)));
    to = yield* pickSpace(g, mover, all, '狼人跳出了版图：把它放到哪里？');
  }
  g.s.ext.werewolf = to;
  g.log(`狼人潜行到了${spaceName(to)}`, { kind: 'warn', space: to });
  const here = g.living().filter((q) => q.space === to);
  if (!here.length) return;
  const t = here.length === 1 ? here[0] : g.p(Number(yield* g.ask(mover.seat, 'target', '狼人扑向谁？', here.map((q) => ({ v: String(q.seat), label: q.name, rate: q === mover ? -1 : 0.5 })))));
  yield* werewolfChart(g, t);
  for (const q of g.living()) yield* g.fixObjects(q);
}

/** 抽 n 张冒险牌放到一张牌上（收尸人、魅影） */
function* stockCard(g: Game, c: CardInst, type: string) {
  c.on = [];
  for (let i = 0; i < 8; i++) {
    const x = g.drawAdventure('adventure');
    if (!x) break;
    if (CARD[x.id]?.type === type) c.on.push(x);
    else g.discard(x);
  }
}

// ---------- 抽牌 ----------

/** 抽到一批冒险牌：遭遇之前翻转时间（每次抽牌只翻一次）；末日预言者的触发 */
function* revealed(g: Game, p: Player, batch: CardInst[]): Gen {
  // 抽到事件：翻到另一面；月相事件 / 部分牌翻到指定一面
  const fixed = batch.map((c) => BLOOD_MOON_FLIP_TO[c.id]).filter(Boolean);
  const lunarSide = batch.find((c) => BLOOD_MOON_LUNAR.includes(c.id));
  if (lunarSide) flip(g, BLOOD_MOON_FLIP_TO[lunarSide.id]);
  else if (batch.some((c) => CARD[c.id]?.type === 'event')) flip(g);
  for (const side of fixed) if (!lunarSide) flip(g, side);
  // 末日预言者：有人抽到敌人恢复命运、抽到事件得法术
  for (const q of g.living()) {
    if (!isChar(q, 'doomsayer')) continue;
    if (batch.some((c) => CARD[c.id]?.type === 'enemy') && q.fate < fateValue(q)) g.replenishFate(q, 1);
    if (batch.some((c) => CARD[c.id]?.type === 'event') && q.spells.length < spellLimit(g.s, q)) yield* g.gainSpell(q, 1);
  }
}

/** 额外抽 1 张冒险牌放到所在格（守夜人、调查、猎巫人、末日预言者）：照常结算“抽到时”的效果 */
function* drawExtra(g: Game, p: Player, why: string): Gen {
  const x = yield* g.drawCard(p);
  if (!x) return;
  g.log(`${why}：${p.name} 抽到【${cardName(x.id)}】`, { kind: 'card', seat: p.seat, card: x.id, space: p.space });
  if (!(yield* relocate(g, p, x))) g.s.spaces[p.space].cards.push(x);
  yield* revealed(g, p, [x]);
}

/** 活人偶：遭遇到它就必须拿走 */
function* forceDoll(g: Game, p: Player): Gen {
  const doll = g.s.spaces[p.space].cards.find((c) => c.id === 'living_doll' && !c.jailed && !p.ditched.includes(c.uid));
  if (!doll || !alive(p)) return;
  removeAt(g, p.space, doll);
  g.log(`${p.name} 必须拿走活人偶`, { kind: 'warn', seat: p.seat, card: doll.id });
  yield* g.give(p, doll);
}

/** 提灯精灵放在角色面前的牌：放回冒险牌堆顶（藏在 decks 里，别人只看得到张数） */
function returnLantern(g: Game, seat: number) {
  const k = `lantern${seat}`;
  const held = g.s.decks[k];
  // 本回合刚放下的不算（要等到那名角色的下一个回合）
  if (!held || g.s.ext[k] === g.s.turn) return;
  delete g.s.decks[k];
  delete g.s.ext[k];
  if (!held.length) return;
  g.s.adventure.push(...held);
  g.log(`${g.p(seat).name} 把面前那张冒险牌放回了牌堆顶`, { seat });
}

/** 鬼木魔杖：有灵体进了弃牌堆，持有者可以获得法术（弃牌时只记数，在这里询问） */
function* ghostwood(g: Game): Gen {
  for (const q of g.living()) {
    const k = `ghostwood${q.seat}`;
    let n = (g.s.ext[k] as number | undefined) ?? 0;
    delete g.s.ext[k];
    while (n-- > 0 && hasObj(q, 'ghostwood_wand') && magicUsable(g.s, {}, q) && q.spells.length < spellLimit(g.s, q)) {
      if (!(yield* g.yesNo(q.seat, '鬼木魔杖：有灵体进了弃牌堆，要不要获得 1 个法术？', '获得法术', '不要', [0.6, 0], { resp: { src: 'ghostwood_wand' } }))) break;
      yield* g.gainSpell(q, 1);
    }
  }
}

/** 夜里施放的野性饥渴：施法者的下一个回合开始（或被跳过）时失效 */
function endFeral(g: Game, p: Player) {
  const fh = g.s.ext.feral as { seat: number; turn: number } | undefined;
  if (fh && ((fh.seat === p.seat && g.s.turn > fh.turn) || !alive(g.p(fh.seat)))) {
    delete g.s.ext.feral;
    g.log('野性饥渴平息了');
  }
}

/** 持光者：相遇的两名角色自由交换金币、物品和随从（从对方拿要对方同意） */
function* exchange(g: Game, a: Player, b: Player): Gen {
  const movable = (c: CardInst) => !c.raised && !c.charmed && !c.bound && !c.jailed && !isCursed(c.id) && !STICKY.includes(c.id) && c.id !== 'cursed_by_a_hag' && c.id !== 'poltergeist';
  // 对整队的好处：拿到的人比交出的人更用得上
  const gain = (to: Player, from: Player, c: CardInst) => itemValue(g, to, c) - itemValue(g, from, c);
  const moved = new Set<number>();
  for (let i = 0; i < 12; i++) {
    const opts: Option[] = [{ v: 'done', label: '换完了', rate: 0 }];
    if (a.gold > 0) opts.push({ v: 'ga', label: `给 ${b.name} 1 金币`, rate: -0.3 });
    if (b.gold > 0) opts.push({ v: 'gb', label: `向 ${b.name} 要 1 金币`, rate: -0.3 });
    for (const c of [...a.objects, ...a.followers]) if (movable(c) && !moved.has(c.uid)) opts.push({ v: `a:${c.uid}`, label: `把【${cardName(c.id)}】交给 ${b.name}`, rate: gain(b, a, c) - 0.1 });
    for (const c of [...b.objects, ...b.followers]) if (movable(c) && !moved.has(c.uid)) opts.push({ v: `b:${c.uid}`, label: `向 ${b.name} 要【${cardName(c.id)}】`, rate: gain(a, b, c) - 0.1 });
    const v = yield* g.ask(a.seat, 'choice', `持光者：和 ${b.name} 交换什么？（金币、物品、随从）`, opts);
    if (v === 'done') return;
    const [from, to] = v === 'ga' || v.startsWith('a:') ? [a, b] : [b, a];
    if (v === 'ga' || v === 'gb') {
      if (from === b && !(yield* g.yesNo(b.seat, `${a.name} 想要你的 1 金币，给不给？`, '给', '不给', [0, 0.1]))) continue;
      from.gold--;
      to.gold++;
      g.log(`${from.name} 把 1 金币交给了 ${to.name}`, { seat: from.seat });
      continue;
    }
    const c = [...from.objects, ...from.followers].find((x) => String(x.uid) === v.slice(2))!;
    moved.add(c.uid);
    if (from === b && !(yield* g.yesNo(b.seat, `${a.name} 想要你的【${cardName(c.id)}】，给不给？`, '给', '不给', [gain(a, b, c), 0]))) continue;
    from.objects = from.objects.filter((x) => x !== c);
    from.followers = from.followers.filter((x) => x !== c);
    g.log(`${from.name} 把【${cardName(c.id)}】交给了 ${to.name}`, { seat: from.seat, card: c.id });
    yield* g.give(to, c);
    yield* g.fixSpells(from);
  }
}

/** 血月狼人结局：王冠上的连战（力量 / 智力 12，4 条命） */
function* crownWerewolf(g: Game, p: Player): Gen {
  if (lycan(g, p)) {
    // 狼化者：选一名角色远程攻击，打赢就杀死他
    const qs = g.others(p);
    if (!qs.length) return;
    const t = g.p(Number(yield* g.ask(p.seat, 'target', '血月狼人：攻击哪名角色？', qs.map((q) => ({ v: String(q.seat), label: `${q.name}（力量 ${strength(g.s, q, { battle: true })}）`, rate: -strength(g.s, q, { battle: true }) / 10 })))));
    g.s.ext.bloodKill = p.seat;
    try {
      yield* characterBattle(g, p, t, false);
    } finally {
      delete g.s.ext.bloodKill;
    }
    return;
  }
  let lives = (g.s.ext.bloodWolfLives as number | undefined) ?? 4;
  while (lives > 0 && alive(p)) {
    const st = strength(g.s, p, { battle: true });
    const cr = craft(g.s, p, { psychic: true });
    const psychic = (yield* g.ask(p.seat, 'choice', `血月狼人（力量 12、智力 12，还剩 ${lives} 条生命）：用力量还是智力打？`, [
      { v: 'str', label: `战斗（你的力量 ${st}）`, rate: st / 12 },
      { v: 'craft', label: `灵能战斗（你的智力 ${cr}）`, rate: cr / 12 },
    ])) === 'craft';
    const r = yield* fightCreature(g, p, { name: '血月狼人', value: 12, psychic, inner: true, art: 'blood_moon_werewolf|werewolf_npc' }, { noEvade: true, noProxy: true });
    if (!alive(p)) return;
    if (r !== 'win') {
      g.s.ext.bloodWolfLives = lives;
      yield* werewolfChart(g, p);
      throw new EndTurn('败给血月狼人');
    }
    lives--;
    g.s.ext.bloodWolfLives = lives;
  }
  if (lives <= 0) throw new GameOver(p.seat, '夺走了血月狼人的最后一条生命');
}

register({
  ending: {
    end_blood_moon_werewolf: {
      id: 'end_blood_moon_werewolf', pack: 'blood_moon', name: '血月狼人', hiddenOnly: true, requires: ['blood_moon'],
      text: '王冠上不是狼化者的角色要和血月狼人（力量 / 智力 12、4 条生命）连续战斗，夺走它最后一条生命的角色获胜；落败就结束回合，并查狼人表。王冠上的狼化者每回合可以攻击任意一名角色，打赢就杀死他；其他人都死了，他就获胜。',
      *crownArrive(g, p) {
        // 狼化者到达王冠时不战斗：从下一个回合开始，每回合开始时攻击 1 名角色
        if (lycan(g, p)) return void g.log(`${p.name} 以狼化者的身份登上了王冠，从下回合起每回合开始时要攻击 1 名角色`, { kind: 'warn', seat: p.seat });
        yield* crownWerewolf(g, p);
      },
      *crownTurn(g, p) {
        yield* crownWerewolf(g, p);
        return true;
      },
    },
    end_horrible_black_void: {
      id: 'end_horrible_black_void', pack: 'blood_moon', name: '恐怖黑洞', hiddenOnly: true,
      text: '第一个遭遇它的角色连同全部财物被吸进黑洞，输掉游戏；然后换上另一张暗置结局。',
      *crownArrive(g, p) {
        g.log(`${p.name} 被恐怖黑洞吞没了！`, { kind: 'warn', seat: p.seat });
        const pool = Object.values(REG.ending).filter((e) => e.id !== 'end_horrible_black_void' && g.s.options.packs.includes(e.pack) && !e.revealedOnly && (e.requires ?? []).every((x) => g.s.options.packs.includes(x)));
        g.s.ending = pool.length ? pool[g.rand(pool.length)].id : 'command';
        g.s.endingRevealed = false;
        g.s.crownReached = false;
        for (const o of p.objects) g.discard(o);
        for (const f of p.followers) g.discard(f);
        p.objects = [];
        p.followers = [];
        p.gold = 0;
        p.out = true;
        p.char = null;
        g.checkWin();
        throw new EndTurn('恐怖黑洞');
      },
    },
    end_lightbearers: {
      id: 'end_lightbearers', pack: 'blood_moon', name: '持光者', revealedOnly: true, requires: ['blood_moon'], noPvp: true,
      text: '合作模式：只能用善良角色，阵营始终是善良（要改变阵营时改为失去 1 条生命）。角色之间不能互相攻击，相遇时可以自由交换金币、物品和随从；同格的角色战斗时可以把力量或智力加在一起。开局每人放 2 点命运到这张牌上，每次夜幕降临弃掉 1 点，弃光了所有人都输；在这之前有人登上谕令王冠，所有人都获胜。',
      charFilter: (id) => CHARACTER[id]?.align === 'good',
      onAlign(g, p) {
        // 阵营不变，回合结束时失去 1 条生命
        g.s.ext[`lightHurt${p.seat}`] = ((g.s.ext[`lightHurt${p.seat}`] as number | undefined) ?? 0) + 1;
        g.log(`持光者：${p.name} 的阵营始终是善良，改为失去 1 条生命`, { kind: 'warn', seat: p.seat });
        return true;
      },
      *setup(g) {
        g.s.ext.lightPool = g.s.players.length * 2;
      },
      // AI：限时合作，整局都在和夜幕赛跑（全扩展时事件多，八次入夜大约四五十轮），从头到尾不再稳扎稳打、直奔王冠。
      // 实测（80 局）：只在牌上命运剩一半时才赶，无人获胜 44%；剩 6 点时赶 23%；一直赶 11%
      aiHurry: () => true,
      *crownArrive(g, p) {
        throw new GameOver(p.seat, '持光者：有人登上了谕令王冠，所有人一同获胜', g.s.players.filter((q) => !q.out).map((q) => q.seat));
      },
      *crownTurn() {
        return true;
      },
    },
  },

  // ---------------- 事件 ----------------
  event: {
    ...Object.fromEntries(BLOOD_MOON_LUNAR.map((id) => [id, function* (g: Game) {
      // 月相事件：留在时间牌旁，直到时间牌翻面
      const i = g.s.advDiscard.lastIndexOf(id);
      if (i >= 0) g.s.advDiscard.splice(i, 1);
      lunar(g).push(id);
      g.log(`月相事件【${cardName(id)}】生效，到时间翻面为止`, { kind: 'warn', card: id });
    }])),
    *growing_suspicions(g) {
      const n = g.living().filter((q) => lycan(g, q)).length;
      for (const q of g.living()) {
        const [d0] = yield* g.roll(q, 1, `疑心渐起（−${n}）`, {});
        const d = Math.max(1, d0 - n);
        if (d === 1) yield* g.loseLife(q, 2, '疑心渐起');
        else if (d <= 3) yield* g.loseLife(q, 1, '疑心渐起');
        else if (d <= 5) q.miss++;
      }
    },
    *restless_dead(g, p) {
      const all: CardInst[] = [];
      for (const q of g.living()) {
        all.push(...q.trophies.filter((t) => CARD[t.id]?.type === 'enemy'));
        q.trophies = q.trophies.filter((t) => CARD[t.id]?.type !== 'enemy');
      }
      for (let i = all.length - 1; i > 0; i--) {
        const j = g.rand(i + 1);
        [all[i], all[j]] = [all[j], all[i]];
      }
      let sp = p.space;
      const ring = regionSpaces(p.space);
      for (const c of all) {
        g.s.spaces[sp].cards.push(c);
        sp = ring.length ? ring[(ring.indexOf(sp) + 1) % ring.length] : sp;
      }
      if (all.length) g.log(`亡者不安：${all.length} 张战利品重新爬了起来`, { kind: 'warn' });
    },
  },

  // ---------------- 敌人 ----------------
  enemy: {
    direwolf: { *onDefeat(g, p) { yield* becomeLycan(g, p); } },
    wolfen: { *onDefeat(g, p) { yield* werewolfChart(g, p); } },
    flesh_golem: {
      value: (g, p) => Math.max(1, p.trophies.reduce((a, t) => a + enemyValue(t), 0)),
      *onKill(g, p, c) {
        g.discard(c);
        g.gainStr(p, 1);
      },
    },
    herald_of_the_dawn: {
      *before(g, p) {
        if (p.align === 'good' && (yield* g.yesNo(p.seat, '黎明使者放善良角色通行：要不要回避它？', '回避', '攻击', [0.6, 0]))) return 'skip';
      },
    },
    umbral_drake: {
      *before(g, p, c) {
        if (dn(g, c.id, 'day') && (yield* g.yesNo(p.seat, '白天：要不要回避暗影幼龙？', '回避', '攻击', [0.5, 0]))) return 'skip';
      },
    },
    lurking_horror: { noRollIf: (g) => night(g) },
    night_stalker: {
      *replaceLoss(g, p, c) {
        // 战斗中它已经离开了这一格（如午夜狼嚎的狼人表 6 把它弃掉）就不能再缠上你
        if (!night(g) || !g.s.spaces[p.space].cards.includes(c)) return false;
        removeAt(g, p.space, c);
        p.followers.push(c);
        g.log(`夜行猎手缠上了 ${p.name}：每回合开始失去 1 条生命`, { kind: 'warn', seat: p.seat });
        return true;
      },
    },
    balefire_dragon: {
      *before(g, p, c) {
        const cr = craft(g.s, p);
        const [d] = yield* g.roll(p, 1, '灾火之龙的吐息', { rate: (x) => (x[0] < cr ? 1 : -1) });
        if (d < cr) return;
        const region = regionOf(p.space);
        // 和它同编号、正一起战斗的敌人不烧（否则会一边进弃牌堆、一边被打败留作战利品）
        const fighting = (sp: string, y: CardInst) => sp === p.space && CARD[y.id]?.type === 'enemy' && CARD[y.id]?.enc === CARD[c.id]?.enc;
        for (const [id, st] of Object.entries(g.s.spaces)) if (SPACE[id].region === region) for (const x of st.cards.filter((y) => y !== c && !y.jailed && CARD[y.id]?.deck === 'adventure' && !fighting(id, y))) {
          st.cards = st.cards.filter((y) => y !== x);
          g.discard(x);
        }
        g.log('灾火烧毁了本区域的其他牌', { kind: 'warn' });
      },
    },
    crawling_hand: {
      *afterFight(g, p, c) {
        yield* drift(g, p, c, false);
      },
    },
    fire_giant: {
      *afterFight(g, p, c) {
        yield* drift(g, p, c, true);
      },
    },
    pit_fiend_shirker: {
      *before(g, p, c) {
        if (!(yield* g.yesNo(p.seat, '怠惰坑魔：要不要把它赶到本区域另一格，不攻击它？', '赶走', '攻击', [strength(g.s, p, { battle: true }) >= 7 ? -0.3 : 0.5, 0]))) return;
        const to = yield* pickSpace(g, p, regionSpaces(p.space).filter((x) => x !== p.space), '赶到哪一格？');
        removeAt(g, p.space, c);
        g.s.spaces[to].cards.push(c);
        return 'skip';
      },
    },
    eventide_invoker: {
      *onKill(g, p, c) {
        flip(g, 'day');
        yield* keepTrophy(g, p, c, true);
      },
    },
    lunar_witch: {
      *onKill(g, p, c) {
        yield* keepTrophy(g, p, c, true);
        if (dn(g, c.id, 'night')) yield* g.gainSpell(p, 1);
      },
    },
    crypt_wyvern: {
      *onDefeat(g, p) {
        const gy = spacesOfKind('graveyard')[0];
        if (gy && alive(p)) {
          g.moveTo(p, gy, '被墓穴飞龙丢');
          throw new EndTurn('墓穴飞龙');
        }
      },
    },
    duskwood_wraith: { value: (g) => 2 + (night(g) ? 1 : 0) },
    headless_horseman: {
      *onDefeat(g, p, c) {
        // 记下落败的回合：要等到下一回合移动结束时才追来
        g.s.ext[`horseman${p.seat}`] = { uid: c.uid, turn: g.s.turn };
      },
    },
    mummy_king: {
      *onKill(g, p, c) {
        yield* keepTrophy(g, p, c, true);
        const objs = [...new Set(g.s.advDiscard.filter((id) => ['object', 'magic'].includes(CARD[id]?.type)))];
        if (!objs.length) return;
        const v = yield* g.ask(p.seat, 'take', '木乃伊王的宝藏：从弃牌堆拿哪件物品？', objs.map((id) => ({ v: id, label: cardName(id), rate: itemValue(g, p, { uid: 0, id }) })));
        g.s.advDiscard.splice(g.s.advDiscard.lastIndexOf(v), 1);
        yield* g.give(p, g.inst(v));
      },
    },
    night_gaunt_blood_moon: {
      *onKill(g, p, c) {
        yield* keepTrophy(g, p, c, true);
        if (dn(g, c.id, 'night')) {
          flip(g, 'day');
          yield* g.gainCraft(p, 1);
        }
      },
    },
    vampire_prince_blood_moon: {
      *onDefeat(g, p) {
        const fol = p.followers.filter((f) => f.id !== 'cursed_by_a_hag');
        if (fol.length) {
          const f = fol[g.rand(fol.length)];
          if (!(yield* g.fetchSave(p, `被吸血鬼亲王杀死【${cardName(f.id)}】`, cardWorth(f)))) yield* g.killFollower(p, f, '吸血鬼亲王');
        } else yield* g.loseLife(p, 1, '吸血鬼亲王');
      },
    },
  },

  onDraw: {
    *fire_salamander(g, p, c) {
      const region = regionOf(p.space);
      for (const [id, st] of Object.entries(g.s.spaces)) if (SPACE[id].region === region) for (const x of st.cards.filter((y) => y !== c && !y.jailed && CARD[y.id]?.deck === 'adventure')) {
        st.cards = st.cards.filter((y) => y !== x);
        g.discard(x);
      }
      return false;
    },
    *scarecrow(g, p, c) {
      const fields = spacesOfKind('fields').filter((x) => g.s.spaces[x]);
      // 先放回原格（不让牌悬空），选好再移过去
      g.s.spaces[p.space].cards.push(c);
      const to = yield* pickSpace(g, p, fields, '稻草人：放到哪一处田野？');
      removeAt(g, p.space, c);
      g.s.spaces[to].cards.push(c);
      return true;
    },
    *sepulchre_spectre(g, p, c) {
      for (const [id, st] of Object.entries(g.s.spaces)) {
        if (id === p.space) continue;
        for (const x of st.cards.filter((y) => CARD[y.id]?.sub === 'spirit' && !y.jailed)) {
          st.cards = st.cards.filter((y) => y !== x);
          g.s.spaces[p.space].cards.push(x);
        }
      }
      void c;
      return false;
    },
    *corpse_collector(g, p, c) {
      yield* stockCard(g, c, 'enemy');
      return false;
    },
    *the_phantom(g, p, c) {
      yield* stockCard(g, c, 'follower');
      return false;
    },
    *black_cat(g, p, c) {
      p.followers.push(c);
      if (yield* g.fetchSave(p, '失去全部命运', p.fate)) return true;
      p.fate = 0;
      p.dark = 0;
      g.log(`黑猫跟上了 ${p.name}，他的命运全都溜走了`, { kind: 'warn', seat: p.seat });
      return true;
    },
  },

  // ---------------- 怪客 ----------------
  stranger: {
    *cairn_caretaker(g, p) {
      for (;;) {
        const list = p.trophies;
        if (!list.length) return;
        const v = yield* g.ask(p.seat, 'choice', '石冢守墓人：弃掉哪张战利品，换 1 点力量或智力？', [{ v: 'done', label: '不换了', rate: 0 }, ...list.map((t) => ({ v: String(t.uid), label: `弃掉【${cardName(t.id)}】（${enemyValue(t)}）`, rate: enemyValue(t) <= 3 ? 0.6 : 0.1 }))]);
        if (v === 'done') return;
        const t = list.find((x) => String(x.uid) === v)!;
        p.trophies = p.trophies.filter((x) => x !== t);
        g.discard(t);
        // 每张换 1 点力量或智力（自选）
        const s = yield* g.ask(p.seat, 'choice', '石冢守墓人：换 1 点力量还是 1 点智力？', [
          { v: 'str', label: '1 点力量', rate: strength(g.s, p) >= craft(g.s, p) ? 0.5 : 0.4 },
          { v: 'craft', label: '1 点智力', rate: craft(g.s, p) > strength(g.s, p) ? 0.5 : 0.4 },
        ]);
        if (s === 'str') g.gainStr(p, 1);
        else yield* g.gainCraft(p, 1);
      }
    },
    *corpse_collector(g, p, c) {
      yield* takeFromStock(g, p, c, '收尸人：拿哪张战利品？', true);
    },
    *the_phantom(g, p, c) {
      yield* takeFromStock(g, p, c, '魅影：带走哪名随从？', false);
    },
    *dawn_bringer(g, p, c) {
      g.gainFate(p, 2);
      for (const q of g.others(p)) if (regionOf(q.space) === regionOf(p.space)) g.gainFate(q, 1);
      if (dn(g, c.id, 'night')) {
        flip(g, 'day');
        discardHere(g, p, c);
      }
    },
    *deranged_alchemist(g, p, c) {
      const [d] = yield* g.roll(p, 1, '疯狂炼金术士', { rate: (x) => [0, -1, -0.5, -0.5, 0.5, 0.5, 0.3][x[0]] });
      if (d === 1) {
        g.toadify(p);
        throw new EndTurn('变成蟾蜍');
      } else if (d === 2) yield* g.forceCraft(p, 1);
      else if (d === 3) yield* g.forceStr(p, 1);
      else if (d === 4) g.gainStr(p, 1);
      else if (d === 5) yield* g.gainCraft(p, 1);
      else {
        discardHere(g, p, c);
        // 任意点数（最多全部）的力量换成智力，或反过来
        const v = yield* g.ask(p.seat, 'choice', '疯狂炼金术士：要不要转换属性？', [
          { v: 'none', label: '不换', rate: 0 },
          ...(p.str > 0 ? [{ v: 'toCraft', label: `把力量换成智力（最多 ${p.str} 点）`, rate: -0.1 }] : []),
          ...(p.craft > 0 ? [{ v: 'toStr', label: `把智力换成力量（最多 ${p.craft} 点）`, rate: 0.1 }] : []),
        ]);
        if (v === 'none') return;
        const max = v === 'toCraft' ? p.str : p.craft;
        const n = max === 1 ? 1 : Number(yield* g.ask(p.seat, 'choice', `换几点？（1–${max}）`, Array.from({ length: max }, (_, i) => ({ v: String(max - i), label: `${max - i} 点`, rate: i === 0 ? 0.1 : 0 }))));
        if (v === 'toCraft') {
          p.craft += n;
          p.str -= n;
        } else {
          p.str += n;
          p.craft -= n;
          yield* g.fixSpells(p);
        }
        g.log(`${p.name} 把 ${n} 点${v === 'toCraft' ? '力量换成了智力' : '智力换成了力量'}`, { seat: p.seat });
      }
    },
    *fallen_adventurer(g, p, c) {
      if (dn(g, c.id, 'night')) {
        const r = yield* fightCreature(g, p, { name: '复活的冒险者', value: 4, psychic: false, art: 'fallen_adventurer' }, {});
        if (r === 'win') discardHere(g, p, c);
        else if (r === 'lose' || r === 'tie') throw new EndTurn();
        return;
      }
      const ids = Object.keys(g.s.purchase).filter((x) => g.s.purchase[x] > 0);
      if (!ids.length) return;
      discardHere(g, p, c);
      const v = yield* g.ask(p.seat, 'take', '阵亡冒险者的遗物：从购买牌堆拿哪件？', ids.map((x) => ({ v: x, label: cardName(x), rate: itemValue(g, p, { uid: 0, id: x }) })));
      const it = g.takePurchase(v);
      if (it) yield* g.give(p, it);
    },
    *ghostwood_ent(g, p, c) {
      if (!p.trophies.length || p.spells.length >= spellLimit(g.s, p)) return;
      if (!(yield* g.yesNo(p.seat, '鬼木树人：要不要弃掉 1 张战利品，补满法术？', '弃掉', '不换', [0.5, 0]))) return;
      const t = [...p.trophies].sort((a, b) => enemyValue(a) - enemyValue(b))[0];
      p.trophies = p.trophies.filter((x) => x !== t);
      g.discard(t);
      discardHere(g, p, c);
      yield* g.fillSpells(p);
    },
    *mischievous_devil(g, p, c) {
      const [d] = yield* g.roll(p, 1, '捣蛋小恶魔', { rate: (x) => (x[0] >= 5 ? 1 : -0.5) });
      const mine = p.objects.filter((o) => kindOf(o.id) !== 'talisman');
      if (d <= 2 && mine.length && g.others(p).length) {
        const v = yield* g.ask(p.seat, 'drop', '交出哪件物品？', mine.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemValue(g, p, o) })));
        const t = g.p(Number(yield* g.ask(p.seat, 'target', '交给谁？', g.others(p).map((q) => ({ v: String(q.seat), label: q.name })))));
        const o = mine.find((x) => String(x.uid) === v)!;
        p.objects = p.objects.filter((x) => x !== o);
        yield* g.give(t, o);
        yield* g.fixSpells(p);
      } else if (d <= 4 && p.objects.length) {
        g.ditch(p, p.objects[g.rand(p.objects.length)]);
        yield* g.fixSpells(p);
      } else if (d >= 5) {
        const opts = g.others(p).flatMap((q) => q.objects.map((o) => ({ v: `${q.seat}:${o.uid}`, label: `${q.name} 的【${cardName(o.id)}】`, rate: itemValue(g, p, o) })));
        discardHere(g, p, c);
        if (!opts.length) return;
        const [seat, uid] = (yield* g.ask(p.seat, 'take', '捣蛋小恶魔：拿走谁的哪件物品？', opts)).split(':');
        const q = g.p(Number(seat));
        yield* g.takeFrom(p, q, q.objects.find((x) => String(x.uid) === uid)!);
      }
    },
    *night_carriage(g, p, c) {
      if (dn(g, c.id, 'night')) {
        discardHere(g, p, c);
        const to = yield* pickSpace(g, p, regionSpaces(p.space).filter((x) => x !== p.space), '夜行马车：去哪一格？');
        g.moveTo(p, to, '坐夜行马车');
        throw new Moved(true);
      }
      const d = g.d6();
      const ring = regionSpaces(p.space);
      if (!ring.length) return;
      const to = ring[(ring.indexOf(p.space) + d) % ring.length];
      removeAt(g, p.space, c);
      g.s.spaces[to].cards.push(c);
      g.log(`夜行马车驶向了${spaceName(to)}`, { dice: [d] });
    },
    *peasant_mob(g, p, c) {
      if (lycan(g, p)) {
        g.log(`暴民认出了狼化者 ${p.name}！`, { kind: 'warn', seat: p.seat });
        yield* g.loseLife(p, p.lives, '暴民');
        return;
      }
      const spots = Object.entries(g.s.spaces).filter(([id, st]) => id !== p.space && st.cards.some((x) => CARD[x.id]?.deck === 'adventure')).map(([id]) => id);
      if (!spots.length || !(yield* g.yesNo(p.seat, '暴民：要不要把他们带到一处有冒险牌的格子，清掉那里的牌？', '带走', '不带', [0.1, 0]))) return;
      const to = yield* pickSpace(g, p, spots, '带到哪一格？');
      const st = g.s.spaces[to];
      for (const x of st.cards.filter((y) => CARD[y.id]?.deck === 'adventure' && !y.jailed)) {
        st.cards = st.cards.filter((y) => y !== x);
        g.discard(x);
      }
      removeAt(g, p.space, c);
      st.cards.push(c);
    },
    *lantern_sprite(g, p) {
      // 偷看冒险牌堆顶，把它面朝下放在任意一名角色面前；该角色下回合开始时放回牌堆顶
      const top = g.s.adventure[g.s.adventure.length - 1];
      if (!top) return;
      g.log(`（只有你看得到）冒险牌堆顶是【${cardName(top)}】`, { seat: p.seat, to: p.seat, card: top });
      // AI：好牌放在自己面前（下回合回到堆顶，自己先抽到），坏牌塞给下一位（他回合开始时回到堆顶）
      const good = drawRate(g, p, top) > 0;
      const next = nextLiving(g, p);
      const t = g.p(Number(yield* g.ask(p.seat, 'target', `提灯精灵：把【${cardName(top)}】面朝下放在谁面前？（他下回合开始时放回冒险牌堆顶）`, g.living().map((q) => ({
        v: String(q.seat), label: q === p ? '自己' : q.name, rate: good ? (q === p ? 0.5 : 0) : q === next ? 0.5 : q === p ? 0.1 : 0.2,
      })))));
      g.s.adventure.pop();
      (g.s.decks[`lantern${t.seat}`] ??= []).push(top);
      g.s.ext[`lantern${t.seat}`] = g.s.turn;
      g.log(`${p.name} 把冒险牌堆顶的牌面朝下放在了${t === p ? '自己' : ` ${t.name} `}面前`, { seat: p.seat });
    },
  },

  // ---------------- 地点 ----------------
  place: {
    *boneyard(g, p) {
      const top = g.s.advDiscard[g.s.advDiscard.length - 1];
      if (top && CARD[top]?.type === 'enemy') {
        g.s.advDiscard.pop();
        g.s.spaces[p.space].cards.push(g.inst(top));
        g.log(`骸骨场里爬出了【${cardName(top)}】`, { kind: 'warn' });
      }
    },
    *city_of_the_shadows(g, p, c) {
      const n = dn(g, c.id, 'night') ? 2 : 1;
      const dice = yield* g.roll(p, n, '暗影之城', {});
      const r = dice.reduce((a, b) => a + b, 0);
      if (r <= 2) {
        const res = yield* fightCreature(g, p, { name: '吸血鬼亲王', value: 9, psychic: true, art: 'vampire_prince_blood_moon' }, {});
        if (res === 'lose' || res === 'tie') throw new EndTurn();
      } else if (r <= 5) yield* werewolfChart(g, p);
      else if (r <= 8) yield* g.gainSpell(p, 1);
      else if (r <= 11) yield* g.gainCraft(p, 1);
      else {
        discardHere(g, p, c);
        const t = g.takeTalisman();
        if (t) yield* g.give(p, t);
      }
    },
    *gypsy_caravan(g, p, c) {
      if (p.gold < 3 || !(yield* g.yesNo(p.seat, `吉普赛篷车：要不要付 3 金币，获得 1 点${night(g) ? '智力' : '力量'}？`, '付 3 金币', '不付', [0.5, 0]))) return;
      g.loseGold(p, 3);
      if (night(g)) yield* g.gainCraft(p, 1);
      else g.gainStr(p, 1);
      const d = g.d6();
      const ring = regionSpaces(p.space);
      if (!ring.length) return;
      const to = ring[(ring.indexOf(p.space) + d) % ring.length];
      removeAt(g, p.space, c);
      g.s.spaces[to].cards.push(c);
    },
    *haunted_hamlet(g, p, c) {
      // 每次来访只结算一次（夜里召来灵体后要再结算格上的牌，不能再触发自己）
      if (g.s.ext[`hamlet${p.seat}`] === g.s.turn) return;
      g.s.ext[`hamlet${p.seat}`] = g.s.turn;
      if (dn(g, c.id, 'day')) return yield* spaceEffect(g, p, 'village');
      const spirits: { sp: string; c: CardInst }[] = [];
      for (const [id, st] of Object.entries(g.s.spaces)) if (id !== p.space) for (const x of st.cards) if (CARD[x.id]?.sub === 'spirit' && !x.jailed) spirits.push({ sp: id, c: x });
      if (!spirits.length) return;
      const v = yield* g.ask(p.seat, 'target', '闹鬼村落：召来哪个灵体？', spirits.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.sp)}的【${cardName(x.c.id)}】`, rate: -enemyValue(x.c) / 6 })));
      const pick = spirits.find((x) => String(x.c.uid) === v)!;
      removeAt(g, pick.sp, pick.c);
      g.s.spaces[p.space].cards.push(pick.c);
      yield* resolveCards(g, p, { blocked: false });
    },
    *laboratory(g, p, c) {
      if (!p.trophies.length) return;
      const v = yield* g.ask(p.seat, 'choice', '实验室：要不要把 1 张战利品复活成随从？（能在一场战斗中助战一次）', [{ v: 'none', label: '不复活', rate: 0 }, ...p.trophies.map((t) => ({ v: String(t.uid), label: `复活【${cardName(t.id)}】（${enemyValue(t)}）`, rate: enemyValue(t) / 6 }))]);
      const t = p.trophies.find((x) => String(x.uid) === v);
      if (!t) return;
      p.trophies = p.trophies.filter((x) => x !== t);
      t.bound = CARD[t.id].str !== undefined ? 'str' : 'craft';
      p.followers.push(t);
      discardHere(g, p, c);
    },
    *raging_volcano(g, p, c) {
      const [d] = yield* g.roll(p, 1, '狂暴火山', {});
      if (d <= 2) return void (yield* g.loseLife(p, 1, '火山'));
      const region = regionOf(p.space);
      for (const [id, st] of Object.entries(g.s.spaces)) {
        if (d <= 4 && SPACE[id].region !== region) continue;
        for (const x of st.cards.filter((y) => (d >= 5 || y !== c) && CARD[y.id]?.deck === 'adventure' && !y.jailed)) {
          st.cards = st.cards.filter((y) => y !== x);
          g.discard(x);
        }
      }
      g.log(d <= 4 ? '熔岩吞没了本区域的其他冒险牌' : '火山喷发，本区域所有冒险牌都被烧毁了', { kind: 'warn' });
    },
    *sacred_ground(g, p) {
      yield* pray(g, p, night(g) ? 'graveyard' : 'chapel');
    },
    *treasure_trove(g, p, c) {
      if (c.n === undefined) {
        const dice = [g.d6(), g.d6()];
        c.n = dice[0] + dice[1];
      }
      const k = Math.min(2, c.n);
      c.n -= k;
      g.gainGold(p, k);
      if (c.n <= 0) discardHere(g, p, c);
    },
    *twilight_forest(g, p, c) {
      if (dn(g, c.id, 'day')) {
        flip(g, 'night');
        discardHere(g, p, c);
        return;
      }
      const d = g.d6();
      const cards: CardInst[] = [];
      for (let i = 0; i < d; i++) {
        const x = yield* g.drawCard(p, 'adventure');
        if (x) cards.push(x);
      }
      if (!cards.length) return;
      // 先都放在格上，选完再弃（不让牌悬空）
      g.s.spaces[p.space].cards.push(...cards);
      const v = yield* g.ask(p.seat, 'choice', '暮光森林：留下哪张牌在这一格？', cards.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: CARD[x.id].type === 'enemy' ? -0.5 : 0.3 })));
      for (const x of cards) if (String(x.uid) !== v) discardHere(g, p, x);
    },
    *wall_of_fire(g, p, c) {
      if (p.objects.some((o) => kindOf(o.id) === 'talisman')) {
        g.gainStr(p, 1);
        yield* g.gainCraft(p, 1);
        discardHere(g, p, c);
      } else yield* g.loseLife(p, 1, '火墙');
    },
    *wolfwood(g, p) {
      if (lycan(g, p)) {
        const qs = g.others(p).filter((q) => !['inner', 'crown'].includes(regionOf(q.space)));
        if (!qs.length) return;
        const t = g.p(Number(yield* g.ask(p.seat, 'target', '狼林：把狼人引到谁那里？', qs.map((q) => ({ v: String(q.seat), label: q.name, rate: 0.5 })))));
        g.s.ext.werewolf = t.space;
        yield* werewolfChart(g, t);
      } else {
        g.s.ext.werewolf = p.space;
        yield* werewolfChart(g, p);
      }
    },
  },

  // ---------------- 法术 ----------------
  spell: {
    // 在任意角色的回合开始时对其施放：自己的回合开始时对自己，别人的回合开始时对他（任何结局下都提供；
    // 帮对手只在持光者结局下划算，AI 据此决定）
    benediction: {
      when: ['start', 'other'],
      rate: 0.3,
      rateOn: (g) => (lightbearers(g) ? 0.3 : -0.6),
      *cast(g, p) {
        g.gainLife(p, night(g) ? 2 : 4);
      },
      *castOn(g, p, t) {
        g.gainLife(t, night(g) ? 2 : 4);
      },
    },
    burial_rites: {
      when: ['start'],
      rate: 0.1,
      *cast(g, p) {
        yield* pray(g, p, night(g) ? 'graveyard' : 'chapel');
      },
    },
    curse_of_the_werewolf: {
      when: ['other'],
      rate: 0.2,
      *castOn(g, p, t) {
        if (lycan(g, t)) yield* werewolfChart(g, t);
        else yield* becomeLycan(g, t);
      },
    },
    drain_life: {
      when: ['battle'],
      rate: 0.6,
      usable: (g, p, t) => !!t && !('seat' in t) && !(t as Foe).inner,
      *battle(g, p, c, foe) {
        // 弃掉敌人（不是杀死：不留作战利品）
        const f = foe as Foe;
        g.heal(p, f.value);
        if (f.cards?.length) ((g.s.ext.drained ??= []) as number[]).push(...f.cards.map((x) => x.uid));
        return { result: 'win' };
      },
    },
    exorcise: {
      when: ['afterMove'],
      rate: 0.2,
      usable: (g) => Object.values(g.s.spaces).some((st) => st.cards.some((c) => CARD[c.id]?.sub === 'spirit')),
      *cast(g, p) {
        const spirits: { sp: string; c: CardInst }[] = [];
        for (const [id, st] of Object.entries(g.s.spaces)) for (const x of st.cards) if (CARD[x.id]?.sub === 'spirit' && !x.jailed) spirits.push({ sp: id, c: x });
        if (!spirits.length) return;
        const v = yield* g.ask(p.seat, 'target', '驱魔术：驱散哪个灵体？', spirits.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.sp)}的【${cardName(x.c.id)}】` })));
        const pick = spirits.find((x) => String(x.c.uid) === v)!;
        removeAt(g, pick.sp, pick.c);
        if (!night(g)) p.trophies.push(pick.c);
        else g.discard(pick.c);
      },
    },
    // 随时施放：自己回合开始 / 移动后在菜单里；战斗前在战斗菜单里；别人回合开始时另有窗口（见钩子）
    solstice_ritual: {
      when: ['start', 'afterMove'],
      rate: -0.2,
      *cast(g) {
        flip(g);
      },
    },
    haunting_poltergeist: {
      when: ['other'],
      rate: 0.2,
      usable: (g, p, t) => !!t && 'seat' in t && t !== p && !hasFol(t, 'haunting_poltergeist'),
      *castOn(g, p, t, c) {
        // 法术牌本身成为随从：从法术弃牌堆取回（九头蛇咒复制时牌已被拿走，不再生效）
        const i = g.s.spellDiscard.lastIndexOf(c.id);
        if (i < 0) return;
        g.s.spellDiscard.splice(i, 1);
        t.followers.push(c);
        g.log(`${t.name} 被缠身骚灵缠上了，每回合只能走 1 格`, { kind: 'warn', seat: t.seat, card: c.id });
      },
    },
    // 野性饥渴（战斗前，任何角色对生物施放）、复活术（杀死敌人后）在钩子里询问，不进菜单
    feral_hunger: { when: [] },
    reanimate: { when: [] },
  },

  onGain: {
    *living_doll(g, p, c) {
      // 记下主人：在城市的炼金术士那里卖掉之前，人偶甩不掉（被偷不走、被别的效果弃掉也会回到他身上，B14）
      c.owner = p.seat;
      // 抛弃其他所有物品（受诅咒的物品丢不掉）
      for (const o of p.objects.filter((x) => x !== c && !isCursed(x.id))) g.ditch(p, o);
      yield* g.fixSpells(p);
    },
  },

  // ---------------- 钩子 ----------------
  hooks: [
    {
      // 活人偶（B14）：只有在城市的炼金术士那里卖掉才能摆脱——别人拿不走它
      *beforeTake(g, taker, victim, c) {
        if (c.id !== 'living_doll') return false;
        g.log(`活人偶死死缠着 ${victim.name}，拿不走`, { seat: victim.seat });
        return true;
      },
      // ……被别的效果弃掉时，它掉在主人脚下，回合结束时又回到他身上
      redirectDiscard(g, c) {
        if (c.id !== 'living_doll' || c.owner === undefined) return false;
        const q = g.s.players[c.owner];
        if (!q || !alive(q) || q.objects.includes(c) || Object.values(g.s.spaces).some((st) => st.cards.includes(c))) return false;
        q.objects.push(c);
        g.log(`活人偶甩不掉，又回到了 ${q.name} 身上`, { kind: 'warn', seat: q.seat, card: c.id });
        return true;
      },
      *setup(g) {
        if (!on(g)) return;
        g.s.ext.night = false;
        g.s.ext.werewolf = WEREWOLF_START;
      },
      // 暗夜之子：抽牌格多抽 1 张（同一次抽牌）
      extraDraw: (g) => (lunarOn(g, 'children_of_the_night') ? 1 : 0),
      *beforeDraw(g, p) {
        // 盗墓贼：先抽冒险弃牌堆顶的 1 张，其余照常从牌堆抽（每回合一次）
        if (!on(g) || !isChar(p, 'grave_robber') || g.s.ext[`robber${p.seat}`] === g.s.turn || g.deckFor(p) !== 'adventure') return [];
        const top = g.s.advDiscard[g.s.advDiscard.length - 1];
        if (!top || !(yield* g.yesNo(p.seat, `盗墓贼：要不要先抽冒险弃牌堆顶的【${cardName(top)}】？`, '抽它', '照常抽牌', [drawRate(g, p, top), 0.1], { resp: { src: 'char:grave_robber' } }))) return [];
        g.s.ext[`robber${p.seat}`] = g.s.turn;
        g.s.advDiscard.pop();
        return [g.inst(top)];
      },
      *afterDraw(g, p, drawn) {
        if (!on(g) || !drawn.length) return;
        yield* revealed(g, p, drawn);
        const st = g.s.spaces[p.space];
        // 守夜人：可以弃掉刚抽到的 1 张，另抽 1 张代替（必须遭遇），随后守夜人离开
        const keeper = p.followers.find((f) => f.id === 'keeper_of_the_vigil');
        const fresh = drawn.filter((c) => st.cards.includes(c));
        if (keeper && fresh.length) {
          const v = yield* g.ask(p.seat, 'choice', '守夜人：要不要弃掉 1 张刚抽到的牌，另抽 1 张代替？（新抽的必须遭遇，之后守夜人离开）', [
            { v: 'none', label: '不换', rate: 0 },
            ...fresh.map((c) => ({ v: String(c.uid), label: `换掉【${cardName(c.id)}】`, rate: -drawRate(g, p, c.id) - 0.25 })),
          ], { resp: { def: 'none', src: 'keeper_of_the_vigil' } });
          const c = fresh.find((x) => String(x.uid) === v);
          if (c) {
            discardHere(g, p, c);
            g.log(`守夜人守望完毕，离开了 ${p.name}`, { seat: p.seat });
            yield* g.loseFollower(p, keeper, '守夜人');
            yield* drawExtra(g, p, '守夜人');
          }
        }
        // 末日预言者：抽到不是敌人也不是事件的牌，可以多抽 1 张（每回合一次）
        if (isChar(p, 'doomsayer') && g.s.ext[`doom${p.seat}`] !== g.s.turn && drawn.some((c) => !['enemy', 'event'].includes(CARD[c.id]?.type ?? 'event'))
          && (yield* g.yesNo(p.seat, '末日预言者：要不要多抽 1 张冒险牌？', '多抽', '不必', [0.2, 0], { resp: { src: 'char:doomsayer' } }))) {
          g.s.ext[`doom${p.seat}`] = g.s.turn;
          yield* drawExtra(g, p, '末日预言者');
        }
        // 吸血鬼猎人：调查——弃 1 张不是敌人的牌，换 1 张（必须遭遇）
        if (isChar(p, 'vampire_hunter')) {
          const cands = st.cards.filter((c) => CARD[c.id]?.type !== 'enemy' && CARD[c.id]?.deck === 'adventure' && !c.jailed);
          if (cands.length) {
            const v = yield* g.ask(p.seat, 'choice', '吸血鬼猎人：调查——要不要换掉 1 张不是敌人的牌？', [{ v: 'none', label: '不换', rate: 0 }, ...cands.map((c) => ({ v: String(c.uid), label: `换掉【${cardName(c.id)}】`, rate: ['object', 'magic', 'follower'].includes(CARD[c.id].type) ? -0.5 : 0.1 }))], { resp: { def: 'none', src: 'char:vampire_hunter' } });
            const c = cands.find((x) => String(x.uid) === v);
            if (c) {
              discardHere(g, p, c);
              yield* drawExtra(g, p, '调查');
            }
          }
        }
        // 猎巫人：格上没有敌人时可以多抽 1 张
        if (hasFol(p, 'witch_finder') && !st.cards.some((c) => CARD[c.id]?.type === 'enemy') && (yield* g.yesNo(p.seat, '猎巫人：这一格没有敌人，要不要多抽 1 张冒险牌？', '多抽', '不必', [0.3, 0], { resp: { src: 'witch_finder' } }))) yield* drawExtra(g, p, '猎巫人');
        // 活人偶：抽到就必须拿走
        yield* forceDoll(g, p);
      },
      *turnStart(g, p) {
        if (!on(g)) return;
        // 留在版图上的活人偶（主人阵亡、变成蟾蜍时掉下的）不再缠着原来的主人，谁再拿起来就缠上谁
        for (const st of Object.values(g.s.spaces)) for (const c of st.cards) if (c.id === 'living_doll') c.owner = undefined;
        // 变成蟾蜍就不再是狼化者
        if (p.toad > 0 && lycan(g, p)) {
          delete g.s.ext[`lycan${p.seat}`];
          g.log(`${p.name} 变成蟾蜍，狼化诅咒解除了`, { seat: p.seat });
        }
        if (p.followers.some((f) => f.id === 'night_stalker')) yield* g.loseLife(p, 1, '夜行猎手');
        if (lunarOn(g, 'luminous_blessing') && (p.lives < lifeValue(p) || p.fate < fateValue(p))) {
          if (p.lives < lifeValue(p)) g.heal(p, 1);
          else g.replenishFate(p, 1);
        }
        if (lunarOn(g, 'witching_hour') && p.spells.length < spellLimit(g.s, p)) yield* g.fillSpells(p);
        // 提灯精灵放在面前的牌：回合开始时放回牌堆顶（不在了的角色面前的牌也放回去）
        returnLantern(g, p.seat);
        for (const q of g.s.players) if (!alive(q)) returnLantern(g, q.seat);
        endFeral(g, p);
        if (hasFol(p, 'fortune_teller')) {
          const top = g.s.adventure[g.s.adventure.length - 1];
          if (top) g.log(`（只有你看得到）冒险牌堆顶是【${cardName(top)}】`, { seat: p.seat, to: p.seat, card: top });
        }
        // 至日仪式可以随时施放：其他角色在这里也有机会（AI 只在自己战斗前用）
        const holders = g.others(p).filter((q) => canCastNow(g, q) && g.castable(q, 'solstice_ritual'));
        if (holders.length) {
          const ans = yield* g.askAll(holders.map((q) => ({
            seat: q.seat, tag: 'spell' as const, prompt: `${p.name} 的回合开始了：要不要施放【至日仪式】，把时间翻到${night(g) ? '白天' : '夜晚'}？`,
            options: [{ v: 'no', label: '不施放', rate: 0 }, { v: 'yes', label: '施放', rate: -0.5 }],
            resp: { def: 'no', src: 'solstice_ritual' },
          })));
          const i = ans.indexOf('yes');
          if (i >= 0 && (yield* castSpell(g, holders[i], g.castable(holders[i], 'solstice_ritual')!))) flip(g);
        }
        yield* ghostwood(g);
      },
      *turnEnd(g, p) {
        if (!on(g)) return;
        returnLantern(g, p.seat);
        endFeral(g, p);
        yield* ghostwood(g);
        delete g.s.ext.reanim;
        // 持光者：被迫改变阵营的角色失去生命
        for (const q of g.living()) {
          const k = `lightHurt${q.seat}`;
          const n = g.s.ext[k] as number | undefined;
          if (!n) continue;
          delete g.s.ext[k];
          yield* g.loseLife(q, n, '持光者');
        }
        // 活人偶、缠身骚灵不能主动丢下：回到丢下它的角色身上
        if (alive(p)) for (const [sp, st] of Object.entries(g.s.spaces)) for (const c of st.cards.filter((x) => STICKY.includes(x.id) && p.ditched.includes(x.uid))) {
          removeAt(g, sp, c);
          g.log(`【${cardName(c.id)}】又回到了 ${p.name} 身上`, { kind: 'warn', seat: p.seat, card: c.id });
          if (c.id === 'haunting_poltergeist') p.followers.push(c);
          else yield* g.give(p, c);
        }
        // 掷出 1 的玩家移动狼人
        if (p.rolledOne && alive(p)) yield* moveWerewolf(g, p);
        // 饥渴神器：回合结束弃掉所在格的冒险牌
        if (p.objects.some((o) => o.id === 'hungering_artefact')) {
          const st = g.s.spaces[p.space];
          for (const c of st.cards.filter((x) => CARD[x.id]?.deck === 'adventure' && !x.jailed)) {
            st.cards = st.cards.filter((x) => x !== c);
            g.discard(c);
          }
        }
      },
      // 无头骑士：落败者下一回合移动结束时（遭遇之前）它会追到他的格子
      // 吸血鬼猎人：拜访墓地时可以改为抽 1 张冒险牌，不结算格子文字
      *spaceOverride(g, p) {
        if (!on(g) || !isChar(p, 'vampire_hunter') || spaceAt(g.s, p.space).kind !== 'graveyard') return false;
        if (!(yield* g.yesNo(p.seat, '吸血鬼猎人：要不要在墓地改为抽 1 张冒险牌（不结算墓地的文字）？', '抽 1 张', '照常遭遇墓地', [p.align === 'good' ? 0.6 : -0.2, 0], { spaces: [p.space], resp: { src: 'char:vampire_hunter' } }))) return false;
        g.log(`${p.name} 在墓地搜寻线索，改为抽 1 张冒险牌`, { seat: p.seat });
        yield* drawCards(g, p, g.s.spaces[p.space].cards.length + 1);
        yield* resolveCards(g, p, { blocked: false });
        return true;
      },
      // 黑猫：在自己的回合掷出 1（任何掷骰）就可以甩掉它
      *rolled(g, p, dice) {
        if (!on(g) || g.s.active !== p.seat || !dice.includes(1)) return;
        const cat = p.followers.find((f) => f.id === 'black_cat');
        if (cat && (yield* g.yesNo(p.seat, '掷出了 1：要不要甩掉黑猫？', '甩掉', '留着', [1, -1], { resp: { src: 'black_cat' } }))) yield* g.loseFollower(p, cat, '甩掉黑猫');
      },
      // 黑猫：不能恢复或获得命运
      blockFate: (g, p) => on(g) && hasFol(p, 'black_cat'),
      *afterMove(g, p) {
        if (!on(g)) return;
        const hh = g.s.ext[`horseman${p.seat}`] as { uid: number; turn: number } | undefined;
        if (!hh || hh.turn >= g.s.turn) return;
        delete g.s.ext[`horseman${p.seat}`];
        for (const [sp, st] of Object.entries(g.s.spaces)) {
          const c = st.cards.find((x) => x.uid === hh.uid);
          if (!c || sp === p.space) continue;
          st.cards = st.cards.filter((x) => x !== c);
          g.s.spaces[p.space].cards.push(c);
          g.log(`无头骑士追上了 ${p.name}`, { kind: 'warn', seat: p.seat, card: c.id });
        }
      },
      *moveRoll(g, p, steps, first) {
        if (!on(g) || !first) return steps;
        if (lunarOn(g, 'moon_mist')) {
          const d2 = g.d6();
          g.log(`月雾：${p.name} 的另一颗骰是 ${d2}`, { kind: 'roll', dice: [d2], seat: p.seat });
          steps = Math.min(steps, d2);
        }
        if (steps > 1 && (lunarOn(g, 'guiding_light') || (night(g) && hasObj(p, 'witchs_broom')))) {
          steps = Number(yield* g.ask(p.seat, 'choice', `这次走几格？（最多 ${steps}）`, Array.from({ length: steps }, (_, i) => ({ v: String(steps - i), label: `${steps - i} 格` })), { resp: { def: String(steps), src: lunarOn(g, 'guiding_light') ? 'guiding_light' : 'witchs_broom', stakes: 'blind' } }));
        }
        return steps;
      },
      fightMenu(g, p, psychic, vs, tags) {
        const opts: Option[] = [];
        if (!on(g)) return opts;
        const foe = vs && !('seat' in vs) ? (vs as Foe) : null;
        if (foe && !foe.inner && (lunarOn(g, 'blinding_radiance') || (night(g) && hasObj(p, 'nightshroud')))) opts.push({ v: 'bm:evade', label: '回避它', rate: 0.1, uses: lunarOn(g, 'blinding_radiance') ? undefined : 'object' });
        if (foe && p.objects.some((o) => o.id === 'wooden_stake') && !tags.includes('stake')) opts.push({ v: 'bm:stake', label: '弃掉木桩，攻击骰视为 6', rate: 0.2, uses: 'object' });
        if (!night(g) && p.followers.some((f) => f.id === 'champion_of_light') && !tags.includes('champ')) opts.push({ v: 'bm:champ', label: '光明勇士：多掷 1 颗骰加到攻击上', rate: 0.5, uses: 'follower' });
        if (foe && psychic) {
          const book = p.objects.find((o) => o.id === 'book_of_the_dead');
          if (book?.on?.length && !tags.includes('book')) opts.push({ v: 'bm:book', label: `亡者之书：用上书里的 ${book.on.length} 个敌人（+${book.on.reduce((a, x) => a + enemyValue(x), 0)}）`, rate: 0.3, uses: 'object' });
        }
        // 持光者：同格的其他角色把力量值 / 智力值加进来
        const mates = lightbearers(g) && foe ? g.others(p).filter((q) => q.space === p.space) : [];
        if (mates.length && !tags.includes('light')) {
          const n = mates.reduce((a, q) => a + (psychic ? craft(g.s, q) : strength(g.s, q)), 0);
          opts.push({ v: 'bm:light', label: `持光者：${mates.map((q) => q.name).join('、')} 一起作战（+${n}）`, rate: 0.8 });
        }
        // 至日仪式（随时）：夜里与生物战斗前翻到白天最划算
        if (foe && canCastNow(g, p) && g.castable(p, 'solstice_ritual')) {
          const swing = 2 * Math.max(1, foe.cards?.length ?? 1) - (lycan(g, p) ? 2 : 0);
          opts.push({ v: 'bm:solstice', label: `施放【至日仪式】，把时间翻到${night(g) ? '白天' : '夜晚'}`, rate: night(g) ? swing / 5 : -0.5, uses: 'spell' });
        }
        return opts;
      },
      *fightAction(g, p, v, psychic, vs, tags) {
        switch (v) {
          case 'bm:evade':
            return { evade: true };
          case 'bm:stake': {
            tags.push('stake');
            const o = p.objects.find((x) => x.id === 'wooden_stake');
            if (o) dropCard(g, p, o);
            return { fixedRoll: 6 };
          }
          case 'bm:champ': {
            tags.push('champ');
            const d = g.d6();
            g.log(`光明勇士：${p.name} 攻击 +${d}`, { kind: 'roll', dice: [d], seat: p.seat });
            return { extra: d };
          }
          case 'bm:book': {
            tags.push('book');
            const book = p.objects.find((o) => o.id === 'book_of_the_dead')!;
            const n = (book.on ?? []).reduce((a, x) => a + enemyValue(x), 0);
            for (const x of book.on ?? []) g.discard(x);
            book.on = [];
            return { extra: n };
          }
          case 'bm:light': {
            tags.push('light');
            const mates = g.others(p).filter((q) => q.space === p.space);
            const n = mates.reduce((a, q) => a + (psychic ? craft(g.s, q) : strength(g.s, q)), 0);
            g.log(`${mates.map((q) => q.name).join('、')} 与 ${p.name} 并肩作战（+${n}）`, { seat: p.seat });
            return { extra: n };
          }
          case 'bm:solstice': {
            const c = g.castable(p, 'solstice_ritual')!;
            if (yield* castSpell(g, p, c)) flip(g);
            return {};
          }
        }
        return null;
      },
      fightBonus(g, p, psychic, vs) {
        if (!on(g)) return 0;
        let n = 0;
        const foe = vs && !('seat' in vs) ? (vs as Foe) : null;
        if (night(g) && lycan(g, p)) n += 2;
        if (foe && lunarOn(g, 'triumphant_daybreak')) n += 2;
        if (foe && isChar(p, 'vampire_hunter')) n += 1;
        // 光明之锤白天 +3、暗影匕首夜晚 +3（常驻 +1 已算）；对手禁止用武器 / 随从时不算
        const r = foeRule(vs);
        if (!psychic && !night(g) && hasObj(p, 'hammer_of_light') && !banned(r, 'weapon')) n += 2;
        if (psychic && night(g) && hasObj(p, 'shadow_dagger') && !banned(r, 'weapon')) n += 2;
        // 屠狼者的 +2 是常驻属性，算在 stats.ts 的力量 / 智力里
        return n;
      },
      *fightResult(g, p, result, psychic, vs) {
        if (!on(g)) return result;
        const foe = vs && !('seat' in vs) ? (vs as Foe) : null;
        // 末日之剑：攻击骰掷出 1 自动落败（记录在 lastFight 的是扣除减值后的点数）；角色对角色时双方都这样算平手
        const lf = g.s.ext.lastFight as { myRoll?: number; foeRoll?: number } | undefined;
        const doomed = (q: Player, roll?: number) => roll === 1 && hasObj(q, 'doomsword') && magicUsable(g.s, {}, q);
        if (!psychic && vs && doomed(p, lf?.myRoll)) {
          const both = !foe && doomed(vs as Player, lf?.foeRoll);
          if (both && result !== 'tie') {
            g.log('末日之剑：双方的攻击骰都掷出 1，算作平手', { kind: 'warn', seat: p.seat });
            result = 'tie';
          } else if (!both && result !== 'lose') {
            g.log(`末日之剑：${p.name} 的攻击骰掷出 1，自动落败`, { kind: 'warn', seat: p.seat });
            result = 'lose';
          }
        }
        if (result === 'lose' && foe && lunarOn(g, 'aegis_of_daylight')) return 'tie';
        if (result === 'lose' && hasObj(p, 'sun_shield')) {
          const [d0] = yield* g.roll(p, 1, '太阳盾', { rate: (x) => (x[0] >= 6 ? 1 : -1) });
          const d = !night(g) ? Math.min(6, d0 + 3) : d0;
          if (d >= 6) return 'tie';
        }
        if (result === 'lose' && foe && lunarOn(g, 'midnight_howl')) yield* werewolfChart(g, p);
        return result;
      },
      *afterVictory(g, p, loser, foe) {
        if (!on(g)) return;
        // 吸取生命弃掉的敌人不算被杀死
        const drained = (g.s.ext.drained as number[] | undefined) ?? [];
        if (!loser && foe?.cards?.length && foe.cards.every((c) => drained.includes(c.uid))) return;
        if (!loser && lunarOn(g, 'vampiric_thirst')) g.gainLife(p, 1);
        if (!loser && lunarOn(g, 'divine_retribution') && g.s.active === p.seat && g.s.ext[`retrib${p.seat}`] !== g.s.round) {
          g.s.ext[`retrib${p.seat}`] = g.s.round;
          g.s.extraTurns++;
        }
        const dead = (foe?.cards ?? []).filter((c) => CARD[c.id]?.type === 'enemy' && g.s.spaces[p.space].cards.includes(c));
        // 亡者之书：在灵能战斗中杀死的敌人可以放在书上，不作为战利品（随后由 takeKill 收走）
        const book = p.objects.find((o) => o.id === 'book_of_the_dead');
        if (!loser && book && foe?.psychic && dead.length) {
          for (const c of dead) {
            if (!(yield* g.yesNo(p.seat, `亡者之书：要不要把【${cardName(c.id)}】放在书上（不作为战利品，以后可以弃掉它为一场灵能战斗加上它的智力）？`, '放在书上', '留作战利品', [0.3, 0.1], { card: book.id, resp: { src: 'book_of_the_dead' } }))) continue;
            ((g.s.ext.bookPut ??= []) as number[]).push(c.uid);
          }
        }
        // 复活术：对刚杀死的敌人施放，它成为一次性助战的随从（敌人随后由 takeKill 收走）
        const sp = g.castable(p, 'reanimate');
        if (loser || !sp || !dead.length || !canCastNow(g, p)) return;
        const v = yield* g.ask(p.seat, 'spell', '要不要施放【复活术】，让刚杀死的敌人成为随从？（能在一场战斗中助战一次）', [
          { v: 'no', label: '不施放', rate: 0 },
          ...dead.map((c) => ({ v: String(c.uid), label: `复活【${cardName(c.id)}】（+${enemyValue(c)}）`, rate: (enemyValue(c) - 2) / 4 })),
        ], { resp: { def: 'no', src: 'reanimate' } });
        const c = dead.find((x) => String(x.uid) === v);
        if (!c || !(yield* castSpell(g, p, sp))) return;
        ((g.s.ext.reanim ??= []) as number[]).push(c.uid);
      },
      takeKill(g, p, c) {
        // 吸取生命：弃掉敌人，不留作战利品
        const drained = g.s.ext.drained as number[] | undefined;
        if (drained?.includes(c.uid)) {
          g.s.ext.drained = drained.filter((x) => x !== c.uid);
          if (!(g.s.ext.drained as number[]).length) delete g.s.ext.drained;
          g.discard(c, p);
          return true;
        }
        // 亡者之书：放在书上（复活术优先）
        const put = g.s.ext.bookPut as number[] | undefined;
        if (put?.includes(c.uid)) {
          g.s.ext.bookPut = put.filter((x) => x !== c.uid);
          if (!(g.s.ext.bookPut as number[]).length) delete g.s.ext.bookPut;
          const book = p.objects.find((o) => o.id === 'book_of_the_dead');
          if (book && !(g.s.ext.reanim as number[] | undefined)?.includes(c.uid)) {
            (book.on ??= []).push(c);
            g.log(`【${cardName(c.id)}】被收进了 ${p.name} 的亡者之书`, { seat: p.seat, card: c.id });
            return true;
          }
        }
        const list = g.s.ext.reanim as number[] | undefined;
        if (!list?.includes(c.uid)) return false;
        g.s.ext.reanim = list.filter((x) => x !== c.uid);
        c.bound = CARD[c.id].str !== undefined ? 'str' : 'craft';
        p.followers.push(c);
        g.log(`【${cardName(c.id)}】被复活，成了 ${p.name} 的随从`, { seat: p.seat, card: c.id });
        return true;
      },
      *beforeReward(g, win, lose) {
        if (!on(g)) return false;
        // 血月狼人结局：王冠上的狼化者打赢就杀死对方
        if (g.s.ext.bloodKill === win.seat) {
          yield* g.loseLife(lose, lose.lives, '血月狼人');
          return true;
        }
        // 狼化者夜里击败角色：对方查狼人表，代替通常奖励
        if (night(g) && lycan(g, win)) {
          yield* werewolfChart(g, lose);
          return true;
        }
        // 汲能权杖：拿走对方 1 点力量或智力
        if (win.objects.some((o) => o.id === 'syphoning_sceptre') && (lose.str > 0 || lose.craft > 0) && (yield* g.yesNo(win.seat, `汲能权杖：要不要拿走 ${lose.name} 的 1 点力量或智力？（代替获胜奖励）`, '汲取', '照常领奖', [0.6, 0.3], { resp: { src: 'syphoning_sceptre' } }))) {
          const which = lose.str > 0 && lose.craft > 0
            ? yield* g.ask(win.seat, 'choice', `汲能权杖：拿走 ${lose.name} 的哪一项？`, [{ v: 'str', label: '1 点力量', rate: 0.5 }, { v: 'craft', label: '1 点智力', rate: 0.4 }])
            : lose.str > 0 ? 'str' : 'craft';
          if (yield* g.fetchSave(lose, `被 ${win.name} 拿走 1 点${which === 'str' ? '力量' : '智力'}`, 2)) return true;
          if (which === 'str') {
            g.loseStr(lose, 1);
            g.gainStr(win, 1);
          } else {
            yield* g.loseCraft(lose, 1);
            yield* g.gainCraft(win, 1);
          }
          return true;
        }
        return false;
      },
      *spaceVisit(g, p, kind) {
        if (!on(g)) return;
        // 晨歌：移动后可以弃掉所在格的冒险牌
        if (lunarOn(g, 'morning_song')) {
          // 任意张自选的冒险牌（AI 只弃打不过的敌人和坏地点）
          const list = g.s.spaces[p.space].cards.filter((c) => CARD[c.id]?.deck === 'adventure' && !c.jailed);
          for (const c of list) {
            const bad = CARD[c.id].type === 'enemy' ? -drawRate(g, p, c.id) : -0.3;
            if (yield* g.yesNo(p.seat, `晨歌：要不要弃掉【${cardName(c.id)}】？`, '弃掉', '留着', [bad, 0], { resp: { src: 'morning_song' } })) discardHere(g, p, c);
          }
        }
        if (kind === 'graveyard' && isChar(p, 'grave_robber')) {
          // 盗墓贼：看冒险牌堆顶 8 张，拿走其中 1 件物品，其余弃掉
          const top = g.s.adventure.slice(-8);
          const objs = [...new Set(top.filter((id) => ['object', 'magic'].includes(CARD[id]?.type)))];
          const pick = objs.length ? yield* g.ask(p.seat, 'take', '盗墓贼：从 8 张冒险牌里拿哪件物品？', [{ v: 'none', label: '不拿', rate: 0 }, ...objs.map((id) => ({ v: id, label: cardName(id), rate: itemValue(g, p, { uid: 0, id }) }))], { resp: { def: 'none', src: 'char:grave_robber' } }) : 'none';
          g.s.adventure.splice(g.s.adventure.length - top.length, top.length);
          const rest = [...top];
          if (pick !== 'none') rest.splice(rest.indexOf(pick), 1);
          // 盗墓贼弃掉的冒险牌一律放到弃牌堆底
          g.s.advDiscard.unshift(...rest);
          if (pick !== 'none') yield* g.give(p, g.inst(pick));
        }
        if ((kind === 'chapel' || kind === 'graveyard') && p.followers.some((f) => f.id === 'lost_soul') && (yield* g.yesNo(p.seat, '迷失之魂：要不要让它安息，换 1 点力量 / 智力 / 生命 / 命运或 1 个法术？', '让它安息', '留着', [0.5, 0], { resp: { src: 'lost_soul' } }))) {
          yield* g.loseFollower(p, p.followers.find((f) => f.id === 'lost_soul')!, '迷失之魂安息');
          const v = yield* g.ask(p.seat, 'choice', '迷失之魂的谢礼：要哪一样？', [{ v: 'str', label: '1 点力量', rate: 0.6 }, { v: 'craft', label: '1 点智力', rate: 0.5 }, { v: 'life', label: '1 条生命', rate: 0.3 }, { v: 'fate', label: '1 点命运', rate: 0.2 }, { v: 'spell', label: '1 个法术', rate: 0.3 }]);
          if (v === 'str') g.gainStr(p, 1);
          else if (v === 'craft') yield* g.gainCraft(p, 1);
          else if (v === 'life') g.gainLife(p, 1);
          else if (v === 'fate') g.gainFate(p, 1);
          else yield* g.gainSpell(p, 1);
        }
        // 活人偶：格上躺着的人偶也必须拿走
        yield* forceDoll(g, p);
      },
      drawBase(g, p) {
        // 南瓜王之夜：田野格补足到 3 张
        if (lunarOn(g, 'night_of_the_pumpkin_king') && SPACE[p.space]?.kind === 'fields') return Math.max(0, 3 - g.s.spaces[p.space].cards.length);
        return null;
      },
      // ---- 移动 ----
      // 火墙：任何角色移动中进入就必须停下；惊魂夜：进入有敌人的格子就必须停下
      mustStop(g) {
        if (!on(g)) return [];
        const fright = lunarOn(g, 'fright_night');
        return Object.entries(g.s.spaces).filter(([, st]) => st.cards.some((c) => c.id === 'wall_of_fire' || (fright && CARD[c.id]?.type === 'enemy' && !c.jailed))).map(([id]) => id);
      },
      // 万圣夜：拜访怪客或地点时获得 2 金币（总是有利，直接拿）
      *visitCard(g, p) {
        if (!lunarOn(g, 'all_hallows_eve')) return;
        g.log(`万圣夜：${p.name} 拜访怪客 / 地点，获得 2 金币`, { seat: p.seat });
        g.gainGold(p, 2);
      },
      // 圣水：在沙漠中不会失去生命
      desertSafe: (g, p) => on(g) && hasObj(p, 'holy_water') && magicUsable(g.s, {}, p),
      // 圣水：弃掉它，弃掉即将与你进行灵能战斗的敌人
      *beforeEngage(g, p, fighters, psychic) {
        const hw = p.objects.find((o) => o.id === 'holy_water');
        if (!on(g) || !psychic || !hw || !magicUsable(g.s, {}, p)) return;
        const gap = fighters.reduce((a, c) => a + enemyValue(c), 0) - craft(g.s, p, { psychic: true });
        if (!(yield* g.yesNo(p.seat, `圣水：要不要弃掉它，把${fighters.map((c) => `【${cardName(c.id)}】`).join('、')}一起弃掉？（不用灵能战斗）`, '洒圣水', '照常战斗', [gap >= 0 ? 0.6 : gap >= -2 ? 0.1 : -0.4, 0], { card: 'holy_water', resp: { src: 'holy_water' } }))) return;
        dropCard(g, p, hw);
        for (const c of fighters) discardHere(g, p, c);
        g.log(`${p.name} 洒出圣水，${fighters.map((c) => `【${cardName(c.id)}】`).join('、')}消散了`, { seat: p.seat });
        return fighters;
      },
      // 盗墓贼：弃掉的冒险牌放到弃牌堆底
      discardBottom: (g, c, by) => on(g) && isChar(by, 'grave_robber'),
      // 缠身骚灵：每回合只能走 1 格；经由桥、木筏或渡船渡河时弃掉
      oneStep: (g, p) => hasFol(p, 'haunting_poltergeist'),
      crossRiver(g, p) {
        const pg = p.followers.find((f) => f.id === 'haunting_poltergeist');
        if (!pg) return;
        dropCard(g, p, pg);
        g.log(`${p.name} 渡过风暴河，甩掉了缠身骚灵`, { seat: p.seat });
      },
      *landOverride(g, p) {
        // 小红帽：完成移动后，把本区域离你最近的敌人移到你的格子（距离相同由你选）
        if (!on(g) || !hasFol(p, 'red_riding_hood') || g.s.active !== p.seat || g.s.ext[`hood${p.seat}`] === g.s.turn) return false;
        g.s.ext[`hood${p.seat}`] = g.s.turn;
        const ring = regionSpaces(p.space);
        const i = ring.indexOf(p.space);
        if (i < 0) return false;
        // 外域、中域是环形，其他区域按路线前后算
        const loop = /^[om]\d/.test(p.space);
        const dist = (x: string) => {
          const d = Math.abs(ring.indexOf(x) - i);
          return loop ? Math.min(d, ring.length - d) : d;
        };
        const foes = ring.flatMap((x) => (g.s.spaces[x]?.cards ?? []).filter((c) => CARD[c.id]?.type === 'enemy' && !c.jailed && c.hiddenBy === undefined).map((c) => ({ sp: x, c, d: dist(x) })));
        if (!foes.length) return false;
        const near = Math.min(...foes.map((x) => x.d));
        if (near === 0) return false;
        const list = foes.filter((x) => x.d === near);
        const v = list.length === 1 ? String(list[0].c.uid) : yield* g.ask(p.seat, 'target', '小红帽：把哪个敌人引过来？', list.map((x) => ({ v: String(x.c.uid), label: `${spaceName(x.sp)}的【${cardName(x.c.id)}】`, rate: drawRate(g, p, x.c.id) })), { spaces: list.map((x) => x.sp) });
        const pick = list.find((x) => String(x.c.uid) === v)!;
        removeAt(g, pick.sp, pick.c);
        g.s.spaces[p.space].cards.push(pick.c);
        g.log(`小红帽把${spaceName(pick.sp)}的【${cardName(pick.c.id)}】引到了 ${p.name} 这里`, { kind: 'warn', seat: p.seat, card: pick.c.id });
        return false;
      },
      // ---- 战斗 ----
      *fixCreatureRoll(g, p, foe) {
        if (!on(g) || foe.inner) return;
        // 夜里施放的野性饥渴：直到施法者下回合开始，所有生物的攻击骰都是 6
        endFeral(g, g.cur);
        if (g.s.ext.feral) return 6;
        // 野性饥渴：任何角色都可以在有人即将与生物战斗时施放（AI 对领先者、合作结局下不用）
        const holders = g.others(p).filter((q) => canCastNow(g, q) && g.castable(q, 'feral_hunger'));
        if (!holders.length) return;
        const lead = p.space === 'crown' || regionOf(p.space) === 'inner' ? 0.6 : -0.2;
        const ans = yield* g.askAll(holders.map((q) => ({
          seat: q.seat, tag: 'spell' as const, prompt: `${p.name} 要和${foe.name}战斗了：要不要施放【野性饥渴】，让它的攻击骰直接算 6？${night(g) ? '（夜晚：到你下回合开始前，所有生物都算 6）' : ''}`,
          options: [{ v: 'no', label: '不施放', rate: 0 }, { v: 'yes', label: '施放', rate: lightbearers(g) ? -1 : lead + (night(g) ? 0.1 : 0) }],
          resp: { def: 'no', src: 'feral_hunger' },
        })));
        const i = ans.indexOf('yes');
        if (i < 0) return;
        const q = holders[i];
        if (!(yield* castSpell(g, q, g.castable(q, 'feral_hunger')!))) return;
        if (night(g)) g.s.ext.feral = { seat: q.seat, turn: g.s.turn };
        g.log(`${foe.name}陷入野性饥渴，攻击骰直接算 6`, { kind: 'warn' });
        return 6;
      },
      *creatureReroll(g, p, foe, me, them, roll) {
        // 法老之冠：迫使生物重掷攻击骰（每回合一次）；已经赢了就不问
        if (me > them || !hasObj(p, 'pharaohs_crown') || !magicUsable(g.s, {}, p) || banned(foe.rule, 'object') || g.s.ext[`pharaoh${p.seat}`] === g.s.turn) return false;
        if (!(yield* g.yesNo(p.seat, `你 ${me} 对 ${foe.name} ${them}：要不要用法老之冠逼它重掷攻击骰？（它掷出了 ${roll}）`, '重掷', '不用', [(roll - 3.5) / 3 + 0.1, 0], { resp: { src: 'pharaohs_crown' } }))) return false;
        g.s.ext[`pharaoh${p.seat}`] = g.s.turn;
        return true;
      },
      *fightAgain(g, p, cards) {
        // 持火炬者：被生物击败、承受惩罚后可以立即再战（每回合一次）
        if (!hasFol(p, 'torchbearer') || g.s.ext[`torch${p.seat}`] === g.s.turn) return false;
        if (!(yield* g.yesNo(p.seat, `持火炬者：要不要马上再攻击一次${cards.map((c) => `【${cardName(c.id)}】`).join('、')}？`, '再战', '结束回合', [p.lives >= 3 ? 0.4 : p.lives === 2 ? 0 : -0.5, 0.1], { resp: { src: 'torchbearer' } }))) return false;
        g.s.ext[`torch${p.seat}`] = g.s.turn;
        return true;
      },
      *saveLife(g, p, why, opts) {
        // 自画像：翻开时放 4 条生命，失去生命时可以改弃画上的生命（战斗中对手禁止用物品时不行）
        const sp = p.objects.find((o) => o.id === 'self_portrait');
        if (!sp || !magicUsable(g.s, {}, p) || banned(opts?.rule, 'object')) return false;
        const left = sp.n ?? 4;
        if (!(yield* g.yesNo(p.seat, `要不要用自画像上的生命代替？（还剩 ${left} 条）`, '用自画像', '不用', [1, 0], { resp: { src: 'self_portrait', stakes: lifeStakes(p) } }))) return false;
        sp.n = left - 1;
        if (sp.n <= 0) {
          dropCard(g, p, sp);
          g.log('自画像上的生命用完了，画布碎裂', { seat: p.seat });
        }
        return true;
      },
      onDiscard(g, c) {
        // 鬼木魔杖：灵体进弃牌堆，持有者稍后可以获得法术
        if (!on(g) || CARD[c.id]?.type !== 'enemy' || CARD[c.id].sub !== 'spirit') return;
        for (const q of g.living()) if (hasObj(q, 'ghostwood_wand')) g.s.ext[`ghostwood${q.seat}`] = ((g.s.ext[`ghostwood${q.seat}`] as number | undefined) ?? 0) + 1;
      },
      *onDeath(g, p) {
        // 活人偶掉在格上，不再缠着他
        for (const o of p.objects) if (o.id === 'living_doll') o.owner = undefined;
        // 缠身骚灵是法术牌，回到法术弃牌堆
        const pg = p.followers.find((f) => f.id === 'haunting_poltergeist');
        if (pg) dropCard(g, p, pg);
      },
      *beforeGain(g, p, c) {
        if (!on(g)) return true;
        const st = g.s.spaces[p.space];
        const refuse = (why: string) => {
          st.cards.push(c);
          p.ditched.push(c.uid);
          g.log(why, { seat: p.seat, card: c.id });
          return false;
        };
        if (c.id === 'wolf_slayer' && lycan(g, p)) return refuse('狼化者不能拥有屠狼者');
        const t = CARD[c.id]?.type;
        if ((t === 'object' || t === 'magic') && c.id !== 'living_doll' && hasObj(p, 'living_doll')) return refuse(`活人偶不许 ${p.name} 拥有其他物品`);
        if (c.id === 'the_bride') {
          // 新娘：要弃掉 1 张战利品才会跟随你
          if (!p.trophies.length) return refuse('新娘要你先献上 1 张战利品');
          st.cards.push(c);
          const v = yield* g.ask(p.seat, 'choice', '新娘：要不要弃掉 1 张战利品，让她成为你的随从？', [
            { v: 'no', label: '算了', rate: 0 },
            ...p.trophies.map((x) => ({ v: String(x.uid), label: `弃掉【${cardName(x.id)}】（${enemyValue(x)}）`, rate: 0.25 - enemyValue(x) / 10 })),
          ]);
          st.cards = st.cards.filter((x) => x !== c);
          const tr = p.trophies.find((x) => String(x.uid) === v);
          if (!tr) return refuse('新娘没有跟你走');
          p.trophies = p.trophies.filter((x) => x !== tr);
          g.discard(tr);
        }
        return true;
      },
      // ---- 遭遇角色 ----
      // 夜幕斗篷：夜里可以回避角色（被攻击时）
      evadeMenu(g, b) {
        if (!on(g) || !night(g) || !hasObj(b, 'nightshroud')) return [];
        return [{ v: 'bm:shroud', label: '裹上夜幕斗篷回避', rate: 0.4 }];
      },
      *evadeAction(g, b, a, v) {
        if (v !== 'bm:shroud') return null;
        return true;
      },
      pvpMenu(g, a, b) {
        const opts: Option[] = [];
        if (!on(g)) return opts;
        // 新娘：攻击角色时可以改为灵能战斗
        const knightHold = isChar(a, 'knight') && b.align === 'good' && a.space !== 'crown';
        const psychicAlready = a.toad === 0 && (PSYCHIC_ATTACKERS.includes(a.char!) || (hasObj(a, 'crystal_sceptre') && magicUsable(g.s, {}, a)));
        if (hasFol(a, 'the_bride') && !knightHold && !psychicAlready) opts.push({ v: 'psychic', label: `对 ${b.name} 发动灵能攻击（新娘）`, rate: 0.3 });
        // 不给糖就捣蛋：拿走对方 1 件物品，把此牌交给他
        if (hasObj(a, 'tricks_and_treats') && b.objects.some((o) => !STICKY.includes(o.id) && !isCursed(o.id) && o.id !== 'concealed_pouch' && !o.pouched)) opts.push({ v: 'bm:treat', label: `不给糖就捣蛋：拿走 ${b.name} 1 件物品，把这张牌交给他`, rate: 0.6 });
        // 持光者：相遇时自由交换
        if (lightbearers(g)) opts.push({ v: 'bm:swap', label: `和 ${b.name} 交换金币、物品和随从`, rate: 0.2 });
        return opts;
      },
      *pvpAction(g, a, b, v) {
        if (v === 'bm:swap') {
          yield* exchange(g, a, b);
          return true;
        }
        if (v !== 'bm:treat') return false;
        const list = b.objects.filter((o) => !STICKY.includes(o.id) && !isCursed(o.id) && o.id !== 'concealed_pouch' && !o.pouched);
        const pick = yield* g.ask(a.seat, 'take', `从 ${b.name} 那里拿走哪件物品？`, list.map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: itemValue(g, a, o) })));
        const o = list.find((x) => String(x.uid) === pick)!;
        // 被抵消（守财奴之握、背囊）就不交出此牌
        if (!(yield* g.takeFrom(a, b, o))) return true;
        g.log(`${a.name} 留下了【不给糖就捣蛋】`, { seat: a.seat });
        const tt = a.objects.find((x) => x.id === 'tricks_and_treats');
        if (tt) {
          a.objects = a.objects.filter((x) => x !== tt);
          yield* g.give(b, tt);
        }
        return true;
      },
      // ---- 回合开始的其他行动、施法、祈祷 ----
      turnMenu(g, p) {
        const opts: Option[] = [];
        if (!on(g)) return opts;
        if (night(g) && hasFol(p, 'champion_of_light')) opts.push({ v: 'bm:dawn', label: '弃掉光明勇士，把时间翻到白天', rate: -0.3 });
        if (!night(g) && hasFol(p, 'disciple_of_darkness')) opts.push({ v: 'bm:dusk', label: '弃掉黑暗信徒，把时间翻到夜晚', rate: -0.3 });
        // 狼毒草：狼化者可以弃掉它来弃掉狼化牌（AI 在暴民还在场或狼化正坑着自己时才用）
        if (lycan(g, p) && hasObj(p, 'wolfsbane')) {
          const mob = Object.values(g.s.spaces).some((st) => st.cards.some((c) => c.id === 'peasant_mob'));
          opts.push({ v: 'bm:cure', label: '弃掉狼毒草，解除狼化', rate: mob || lightbearers(g) ? 0.5 : -0.1 });
        }
        return opts;
      },
      *turnAction(g, p, v) {
        if (v === 'bm:cure') {
          const o = p.objects.find((x) => x.id === 'wolfsbane');
          if (!o || !lycan(g, p)) return true;
          dropCard(g, p, o);
          delete g.s.ext[`lycan${p.seat}`];
          g.log(`${p.name} 服下狼毒草，狼化诅咒解除了`, { seat: p.seat });
          return true;
        }
        if (v !== 'bm:dawn' && v !== 'bm:dusk') return false;
        const f = p.followers.find((x) => x.id === (v === 'bm:dawn' ? 'champion_of_light' : 'disciple_of_darkness'));
        if (f) {
          yield* g.loseFollower(p, f, cardName(f.id));
          flip(g, v === 'bm:dawn' ? 'day' : 'night');
        }
        return true;
      },
      *afterCast(g, p) {
        // 黑暗信徒：夜里用掉最后一个法术就再得 1 个
        if (on(g) && night(g) && hasFol(p, 'disciple_of_darkness') && !p.spells.length && spellLimit(g.s, p) > 0) yield* g.gainSpell(p, 1);
      },
      *prayRoll(g, p, sum) {
        // 圣日（月相事件）、祈祷书：祈祷掷骰后可以加至多 3（两者都有就各加一次）
        const n = (lunarOn(g, 'holy_day') ? 3 : 0) + (hasObj(p, 'prayer_book') ? 3 : 0);
        if (!n) return sum;
        const temple = spaceAt(g.s, p.space).kind === 'temple';
        const val = (x: number) => (temple ? ({ 2: -1, 3: -0.7, 4: -0.4, 5: -0.8, 6: 0.5, 7: 0.5, 8: 0.5, 9: 0.5, 10: 0.7, 11: 0.6 } as Record<number, number>)[x] ?? 0.8 : x >= 5 ? 0.8 : 0);
        const k = Number(yield* g.ask(p.seat, 'choice', `祈祷结果是 ${sum}：要加几点？（0–${n}）`, Array.from({ length: n + 1 }, (_, k) => ({
          v: String(k), label: k ? `+${k}（${Math.min(12, sum + k)}）` : `保持 ${sum}`, rate: val(Math.min(12, sum + k)) - k * 0.01,
        })), { resp: { def: '0', src: hasObj(p, 'prayer_book') ? 'prayer_book' : 'holy_day' } }));
        if (k) g.log(`${p.name} 的祈祷结果 +${k}：${Math.min(12, sum + k)}`, { seat: p.seat });
        return Math.min(12, sum + k);
      },
    },
  ],
});

/** 爬行断手 / 火巨人：没被杀死就顺时针漂走（火巨人沿途烧毁一切） */
function* drift(g: Game, p: Player, c: CardInst, burn: boolean): Gen {
  const ring = regionSpaces(p.space);
  if (!ring.length || !g.s.spaces[p.space].cards.includes(c)) return;
  const d = g.d6();
  let sp = p.space;
  // 一格一格挪：途中失去生命时可能有人提问，牌要一直在版图上（不悬空）
  for (let i = 0; i < d; i++) {
    removeAt(g, sp, c);
    sp = ring[(ring.indexOf(sp) + 1) % ring.length];
    g.s.spaces[sp].cards.push(c);
    if (!burn) continue;
    const st = g.s.spaces[sp];
    for (const x of st.cards.filter((y) => y !== c && !y.jailed)) {
      st.cards = st.cards.filter((y) => y !== x);
      g.discard(x);
    }
    for (const q of g.living().filter((y) => y.space === sp)) yield* g.loseLife(q, 1, cardName(c.id));
  }
  g.log(`【${cardName(c.id)}】走到了${spaceName(sp)}`, { dice: [d] });
}

/** 收尸人 / 魅影：从牌上拿 1 张 */
function* takeFromStock(g: Game, p: Player, c: CardInst, prompt: string, trophy: boolean): Gen {
  const list = c.on ?? [];
  if (!list.length) return void discardHere(g, p, c);
  const v = yield* g.ask(p.seat, 'take', prompt, [{ v: 'none', label: '不拿', rate: 0 }, ...list.map((x) => ({ v: String(x.uid), label: cardName(x.id), rate: 0.4 }))]);
  const x = list.find((y) => String(y.uid) === v);
  if (!x) return;
  c.on = list.filter((y) => y !== x);
  if (trophy) p.trophies.push(x);
  else yield* g.give(p, x);
  if (!c.on.length) discardHere(g, p, c);
}

void drawCards;
void missTurn;
