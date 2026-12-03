// 落点风险预览：移动选目的地时，“如果停在这里”会发生什么。只用公开信息（翻开在格子上的牌、版图标记、各人的属性和物品），
// 不碰牌堆和别人的法术。纯函数，按 (视图序号, 座位, 格子) 缓存。
import { CARD, SPACE } from '../../data';
import type { GameState, Player } from '../../engine/types';
import type { GameView } from '../../engine/view';
import { fightOdds, foesAt, type FightOdds } from '../../engine/odds';
import { alive, canEvadeIn, craft, hasFol, hasObj, isChar, isTalismanId, magicUsable, mayNotRoll, spaceAt, strength } from '../../engine/stats';
import { REG } from '../../engine/registry';
import { prefs } from '../store';

/** 设置 → 游戏性 → 落点风险预览（缺省开） */
export const landingOn = () => prefs.value.landing !== false;

export type Risk = 'safe' | 'warn' | 'danger';
export interface LandItem {
  icon: string;
  text: string;
  risk?: Risk;
  /** 好事（可以拿的东西、治疗） */
  good?: boolean;
  /** 相关卡牌（悬停看卡） */
  card?: string;
  /** 用在一句话总结里的短说法（缺省取 text 的头一句） */
  sum?: string;
}
export interface Landing {
  risk: Risk;
  summary: string;
  items: LandItem[];
  /** 总结整句照搬了这一条（列表里就不再重复） */
  lead?: number;
}

const RANK: Record<Risk, number> = { safe: 0, warn: 1, danger: 2 };
const worst = (a: Risk, b: Risk): Risk => (RANK[a] >= RANK[b] ? a : b);
export const RISK_ZH: Record<Risk, string> = { safe: '安全', warn: '有风险', danger: '危险' };

/** 百分数：0.4166 → “42%”；极小但不为 0 的显示“<1%” */
export const pct = (x: number) => (x > 0 && x < 0.005 ? '<1%' : x > 0.995 && x < 1 ? '>99%' : `${Math.round(x * 100)}%`);

/** 一场战斗的风险：输了失去 1 条生命并结束回合 */
export function fightRisk(o: FightOdds | null, lives: number): Risk {
  if (!o) return 'warn';
  if (o.death >= 0.05 || o.lose >= 0.5 || (lives <= 1 && o.lose >= 0.15)) return 'danger';
  if (o.lose >= 0.12 || o.tie >= 0.3) return 'warn';
  return 'safe';
}

/** “胜 62% · 平 14% · 负 24%” */
export const oddsText = (o: { win: number; tie: number; lose: number; approx?: boolean }) => `${o.approx ? '约 ' : ''}胜 ${pct(o.win)} · 平 ${pct(o.tie)} · 负 ${pct(o.lose)}`;

/** n 颗骰之和的分布 */
function sumDist(n: number): number[] {
  let d = [1];
  for (let i = 0; i < n; i++) {
    const next = new Array(d.length + 6).fill(0);
    d.forEach((w, s) => { for (let f = 1; f <= 6; f++) next[s + f] += w / 6; });
    d = next;
  }
  return d;
}
const probLE = (n: number, k: number) => sumDist(n).reduce((a, w, s) => a + (s <= k ? w : 0), 0);

const cache = new Map<string, Landing>();

/**
 * seat 停在 space（opt 是移动选项：经哨兵桥过河、穿过威能之门）时的风险预览。
 * view 是这名玩家自己看到的视图（别人的法术看不到，牌堆顺序看不到）
 */
export function landingPreview(view: GameView, seat: number, space: string, opt?: { bridge?: boolean; portal?: boolean }): Landing | null {
  const me = view.players[seat];
  // 视图序号 + 自己的状态和这一格的牌：同一步里状态没变就直接用缓存
  const key = `${view.seq}|${view.log.length}|${seat}|${space}|${opt?.bridge ? 'b' : ''}${opt?.portal ? 'p' : ''}|${me ? `${me.lives}.${me.str}.${me.craft}.${me.space}.${me.objects.map((o) => o.id).join()}.${me.followers.map((o) => o.id).join()}` : ''}|${view.spaces[space]?.cards.map((c) => c.id).join() ?? ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  let r: Landing | null = null;
  try {
    r = compute(view, seat, space, opt);
  } catch {
    r = null;
  }
  if (r) {
    if (cache.size > 200) cache.clear();
    cache.set(key, r);
  }
  return r;
}

function compute(view: GameView, seat: number, space: string, opt?: { bridge?: boolean; portal?: boolean }): Landing | null {
  const s = view as unknown as GameState;
  const me0 = s.players[seat];
  if (!me0 || !alive(me0) || !SPACE[space]) return null;
  // 按停在那一格算（泥沼、地形、区域都看落点）
  const me: Player = { ...me0, space };
  const st = { ...s, players: s.players.map((q) => (q.seat === seat ? me : q)) } as GameState;
  const sp = spaceAt(st, space);
  const cards = (view.spaces[space]?.cards ?? []).filter((c) => CARD[c.id] && c.id !== 'hex');
  const items: LandItem[] = [];
  let risk: Risk = 'safe';
  const add = (it: LandItem) => {
    items.push(it);
    if (it.risk) risk = worst(risk, it.risk);
  };
  const lives = me.lives;

  // 过河：先要打赢哨兵
  if (opt?.bridge) {
    const cx = s.options.packs.includes('cataclysm');
    const psy = cx && craft(s, me0, { psychic: true }) > strength(s, me0, { battle: true });
    const o = fightOdds(s, seat, { name: '哨兵', value: cx ? 8 : 9, psychic: psy }, psy);
    const r = fightRisk(o, lives);
    add({ icon: '⚔', text: `过河先要打赢守桥的哨兵（${psy ? '技巧' : '力量'} ${cx ? 8 : 9}）：${o ? oddsText(o) : '算不出'}。没打赢就停在桥头，回合结束`, risk: r, sum: o ? `打哨兵胜率只有 ${pct(o.win)}` : '要先打赢哨兵' });
  }
  // 威能之门：掷骰开门
  if (opt?.portal) {
    const oneDie = isChar(me0, 'dwarf') || hasFol(me0, 'gnome');
    const key = hasObj(me0, 'skeleton_key');
    const more = REG.hooks.reduce((a, h) => {
      try {
        return a + (h.portalDice?.({ s, p: (i: number) => s.players[i], living: () => s.players.filter(alive), others: (p: Player) => s.players.filter((q) => q !== p && alive(q)) } as never, me0) ?? 0);
      } catch {
        return a;
      }
    }, 0);
    const plus = s.options.packs.includes('cataclysm') && me0.quest ? 2 : 0;
    const ps = probLE((key ? 1 : 2) + more, strength(s, me0) - plus);
    const pc = probLE((key || oneDie ? 1 : 2) + more, craft(s, me0) - plus);
    const best = Math.max(ps, pc);
    add({ icon: '🚪', text: `打开威能之门：用力量 ${pct(ps)}、用技巧 ${pct(pc)}。失败的话那项属性 −1，回合结束`, risk: best >= 0.6 ? 'safe' : best >= 0.3 ? 'warn' : 'danger', sum: `开门成功率最高 ${pct(best)}` });
    return finish(items, risk, me0);
  }

  // 妖咒：落在这一格就失去 1 条生命
  if (view.spaces[space]?.cards.some((c) => c.id === 'hex') && !(hasObj(me0, 'amulet') && magicUsable(s))) add({ icon: '☠', text: '妖咒：落在这里就失去 1 条生命', risk: lives <= 1 ? 'danger' : 'warn', sum: '妖咒会让你失去 1 条生命' });

  // 格上的敌人（翻开着的）
  const groups = foesAt(st, seat, space);
  const evade = canEvadeIn(me);
  for (const gr of groups) {
    const o = gr.odds;
    if (gr.passive) {
      add({ icon: '🕊', text: `${gr.foe.name}不会主动攻击你`, card: gr.foe.cards?.[0]?.id });
      continue;
    }
    const r = fightRisk(o, lives);
    const what = gr.foe.psychic ? '灵能战斗' : '战斗';
    const extra = [gr.either ? '可选力量或技巧（按较好的算）' : '', o?.death ? `被当场杀死 ${pct(o.death)}` : '', evade && !gr.foe.rule?.noEvade && SPACE[space].region !== 'inner' ? `可以回避（${evade}）` : ''].filter(Boolean).join('；');
    add({ icon: gr.foe.psychic ? '✦' : '⚔', text: `要和${gr.foe.name}${what}（你 ${o?.mine ?? '?'} 对 ${o?.theirs ?? gr.foe.value}）：${o ? oddsText(o) : '算不出'}${extra ? `。${extra}` : ''}。赢了能留作战利品`, risk: r, card: gr.foe.cards?.[0]?.id, sum: o ? `和${gr.foe.name}${what}，负 ${pct(o.lose)}${o.death ? `（当场被杀 ${pct(o.death)}）` : ''}` : `要和${gr.foe.name}${what}` });
  }
  const blocked = groups.some((x) => !x.passive);

  // 格子本身的效果
  spaceEffect(st, me, sp.kind, sp.draw ? '' : sp.text, add, lives);

  // 抽牌格：还要抽几张（抽到什么不知道）
  const vis = cards.filter((c) => c.hiddenBy === undefined);
  if (sp.draw && cards.length < sp.draw && SPACE[space].region !== 'inner') add({ icon: '🂠', text: `会再抽 ${sp.draw - cards.length} 张冒险牌（抽到什么没人知道）` });
  // 可以拿的东西
  const loot = vis.filter((c) => ['object', 'magic', 'follower'].includes(CARD[c.id].type));
  const tali = loot.filter((c) => isTalismanId(c.id));
  if (tali.length) add({ icon: '✪', text: `格上有护符可以拿${blocked ? '（先要打掉这里的敌人）' : ''}`, good: true, card: tali[0].id });
  const rest = loot.filter((c) => !isTalismanId(c.id));
  if (rest.length) add({ icon: '✚', text: `可以拿：${rest.slice(0, 4).map((c) => `【${CARD[c.id].name}】`).join('')}${rest.length > 4 ? ` 等 ${rest.length} 件` : ''}${blocked ? '（先要打掉这里的敌人）' : ''}`, good: true, card: rest[0].id });
  const gold = view.spaces[space]?.gold ?? 0;
  if (gold) add({ icon: '●', text: `格上有 ${gold} 金币可以拿`, good: true });
  for (const c of vis.filter((x) => CARD[x.id].type === 'stranger')) add({ icon: '☺', text: `陌生人【${CARD[c.id].name}】：停下就要和他打交道`, card: c.id });
  for (const c of vis.filter((x) => CARD[x.id].type === 'place')) add({ icon: '⌂', text: `地点【${CARD[c.id].name}】：可以去拜访`, card: c.id });

  // 其他角色
  const inner = SPACE[space].region === 'inner' && !['i0', 'i4', 'crown'].includes(space);
  for (const q of s.players.filter((x) => x.seat !== seat && alive(x) && x.space === space)) {
    if (inner) continue;
    const mine = fightOdds(s, seat, q.seat, false);
    const theirs = fightOdds({ ...st, active: q.seat } as GameState, q.seat, seat, false);
    const danger = theirs && theirs.win >= 0.5;
    add({ icon: '⚑', text: `${q.name} 在这里：你可以攻击他${mine ? `（${oddsText(mine)}）` : ''}${danger ? `；他下回合也可能来打你（他的胜率约 ${pct(theirs!.win)}）` : ''}`, risk: danger ? 'warn' : undefined, sum: `${q.name} 可能来打你` });
  }

  // 版图标记
  const ext = view.ext as Record<string, unknown>;
  const fire = (ext.fire as Record<string, number> | undefined)?.[space];
  if (fire) add({ icon: '🔥', text: '这一格着火了：回合结束时还站在这里要失去生命，不防火的牌可能被焚毁', risk: lives <= 1 ? 'danger' : 'warn', sum: '着火：回合结束时要失去生命' });
  const web = (ext.webs as Record<string, string> | undefined)?.[space];
  if (web === 'web' && !isChar(me0, 'spider_queen')) add({ icon: '🕸', text: '蛛网：进来就得停下', risk: 'warn' });
  if (ext.werewolf === space) add({ icon: '🐺', text: '狼人在这一格：可能被咬', risk: 'warn' });
  const scale = (ext.dscales as Record<string, string> | undefined)?.[space];
  if (scale) add({ icon: '◆', text: '这里有龙鳞：可以去碰它，抽那条龙的牌，打赢了收下龙鳞', risk: ext.dragonKing === scale ? 'warn' : undefined });
  if (view.reaper === space) add({ icon: '💀', text: '死神就在这一格', risk: 'warn' });
  if (ext.harbinger === space) add({ icon: '👁', text: '先驱者在这一格：停下要掷骰查先驱者表', risk: 'warn' });

  return finish(items, risk, me0);
}

/** 一句话总结 */
function finish(items: LandItem[], risk: Risk, me: Player): Landing {
  const bad = items.filter((x) => x.risk === risk && risk !== 'safe');
  const good = items.find((x) => x.good);
  const say = (x?: LandItem) => (x ? x.sum ?? short(x.text) : '');
  const more = bad.length > 1 ? `，另有 ${bad.length - 1} 项` : '';
  let summary: string;
  if (risk === 'danger') summary = `危险：${say(bad[0])}${more}${me.lives <= 1 ? '（你只剩 1 条生命）' : ''}`;
  else if (risk === 'warn') summary = `有风险：${say(bad[0])}${more}`;
  else summary = good ? `安全，${say(good)}` : items.length ? '安全：没有看得见的危险' : '安全：这一格没什么要处理的';
  const used = risk === 'safe' ? good : bad[0];
  const lead = used && !used.sum && short(used.text) === used.text && !more ? items.indexOf(used) : undefined;
  return { risk, summary, items, ...(lead !== undefined && lead >= 0 ? { lead } : {}) };
}

/** 取一条说明的头一句，压短 */
function short(t: string): string {
  const head = t.split(/[。；]/)[0];
  return head.length > 38 ? head.slice(0, 37) + '…' : head;
}

/** 格子本身的效果（非抽牌格；沙漠例外） */
function spaceEffect(s: GameState, me: Player, kind: string, text: string, add: (it: LandItem) => void, lives: number) {
  const mu = magicUsable(s);
  const life = (n: number) => (lives <= n ? 'danger' : 'warn') as Risk;
  switch (kind) {
    case 'desert': {
      const safe = hasObj(me, 'water_bottle') || hasFol(me, 'camel') || (mu && (hasObj(me, 'magic_tankard') || hasObj(me, 'holy_grail') || hasObj(me, 'brew_stein')));
      add(safe ? { icon: '☀', text: '沙漠：你带着水，不会失去生命', good: true } : { icon: '☀', text: '沙漠：会失去 1 条生命', risk: life(1), sum: '沙漠会让你失去 1 条生命' });
      return;
    }
    case 'crags':
    case 'forest': {
      if (mayNotRoll(me, kind)) {
        add({ icon: '⛰', text: `${kind === 'crags' ? '峭壁' : '森林'}：你可以不掷骰，安全通过` });
        return;
      }
      const foe = kind === 'crags' ? { name: '灵体', value: 4, psychic: true } : { name: '山贼', value: 4, psychic: false };
      const o = fightOdds(s, me.seat, foe, foe.psychic);
      add({ icon: '⛰', text: `${kind === 'crags' ? '峭壁' : '森林'}要掷 1 颗骰：1 要和${foe.name}（${foe.psychic ? '技巧' : '力量'} 4）${foe.psychic ? '灵能战斗' : '战斗'}${o ? `（${oddsText(o)}）` : ''}；2–3 迷路，失去下一回合（33%）；6 ${kind === 'crags' ? '力量' : '技巧'} +1`, risk: 'warn', sum: '掷骰：一半可能迷路或要打架' });
      return;
    }
    case 'chasm': {
      if (mayNotRoll(me, kind)) {
        add({ icon: '⛰', text: '深渊：你可以不掷骰，安全通过' });
        return;
      }
      add({ icon: '⛰', text: `深渊要掷骰：1–2 失去 1 条生命（33%）${me.followers.length ? `；每名随从也要掷，1–2 就跌下去（各 33%）` : ''}`, risk: life(1), sum: '掷骰：33% 失去 1 条生命' });
      return;
    }
    case 'tavern':
      add({ icon: '🍺', text: '酒馆要掷 1 颗骰：1 烂醉失去一回合，2 和农夫（力量 3）打架，3 输 1 金币；4–6 是好事', risk: 'warn', sum: '掷骰：一半是坏事（失去一回合、打架、输钱）' });
      return;
    case 'black_knight':
      add({ icon: '♞', text: me.gold > 0 ? '黑骑士：付 1 金币，或失去 1 条生命' : '黑骑士：你没有金币，要失去 1 条生命', risk: me.gold > 0 ? 'warn' : life(1), sum: me.gold > 0 ? '黑骑士：付 1 金币或失去 1 条生命' : '黑骑士：要失去 1 条生命' });
      return;
    case 'graveyard':
      if (me.align === 'evil') add({ icon: '✝', text: '墓地（邪恶）：可以免费把命运补满，或者祈祷', good: true });
      else if (me.align === 'good' && !(hasObj(me, 'cross') && mu) && !isChar(me, 'valkyrie')) add({ icon: '✝', text: '墓地：善良角色要失去 1 条生命', risk: life(1), sum: '善良角色在墓地要失去 1 条生命' });
      else add({ icon: '✝', text: '墓地：可以花金币恢复命运' });
      return;
    case 'chapel':
      if (me.align === 'good') add({ icon: '✝', text: '礼拜堂（善良）：可以免费把生命补满，或者祈祷', good: true });
      else if (me.align === 'evil' && !(hasObj(me, 'cross') && mu)) add({ icon: '✝', text: '礼拜堂：邪恶角色要失去 1 条生命', risk: life(1), sum: '邪恶角色在礼拜堂要失去 1 条生命' });
      else add({ icon: '✝', text: '礼拜堂：可以花金币恢复生命' });
      return;
    case 'village':
    case 'city':
      add({ icon: '⌂', text: kind === 'village' ? '村庄：铁匠、治疗师、神秘人，可以买装备、治伤' : '城市：可以买东西、治伤', good: true });
      return;
    case 'castle':
      add({ icon: '⌂', text: '城堡：可以花金币恢复生命', good: true });
      return;
    case 'temple':
      add({ icon: '⛩', text: '神殿要掷 2 颗骰祈祷：最坏是 2 点失去 2 条生命（3%）；失去生命 / 随从、被奴役合计约 28%；10 点得护符（8%）', risk: lives <= 2 ? 'danger' : 'warn', sum: '祈祷约 28% 是坏结果，最坏失去 2 条生命' });
      return;
    case 'warlock':
      add({ icon: '✧', text: '术士洞穴：可以接一个术士任务，完成后得护符', good: true });
      return;
    case 'runes':
    case 'cx_runes':
      add({ icon: 'ᚱ', text: '符文：在这里和生物战斗时，生物的攻击骰 +2（上面的胜率已经算进去了）' });
      return;
    case 'cursed_glade':
    case 'cx_cursed_glade':
      add({ icon: '☘', text: '诅咒林地：在这里物品加成不算，也不能用魔法物品和法术（胜率已经按这样算）' });
      return;
    case 'plain_of_peril':
    case 'valley_of_fire':
      add({ icon: '✓', text: '停下就算过了这一格，下回合继续往里走' });
      return;
    case 'crown':
      add({ icon: '♛', text: '谕令王冠：登上之后每回合可以施放谕令术' });
      return;
    case 'mines':
    case 'crypt': {
      const mines = kind === 'mines';
      const n = mines && (isChar(me, 'dwarf') || hasFol(me, 'gnome')) ? 2 : 3;
      const attr = (mines ? craft(s, me) : strength(s, me)) + (hasObj(me, mines ? 'map' : 'shovel') ? 2 : 0) - (hasObj(me, 'cursed_talisman') ? 3 : 0);
      const ok = probLE(n, attr);
      add({ icon: '⛏', text: `${mines ? '矿坑' : '地穴'}：掷 ${n} 颗骰减去${mines ? '技巧' : '力量'}，结果 ≤ 0 才能留下继续前进：成功率 ${pct(ok)}；否则会被送回中域甚至外域`, risk: ok >= 0.7 ? 'safe' : ok >= 0.35 ? 'warn' : 'danger', sum: `${mines ? '矿坑' : '地穴'}成功率 ${pct(ok)}` });
      return;
    }
    case 'vampire':
      add({ icon: '🦇', text: `吸血鬼：失去 1–3 条生命（各 1/3），可以弃随从抵消${me.followers.length ? `（你有 ${me.followers.length} 名）` : ''}`, risk: lives + me.followers.length <= 3 ? 'danger' : 'warn', sum: '吸血鬼要吸走 1–3 条生命' });
      return;
    case 'pits': {
      const o = fightOdds(s, me.seat, { name: '坑魔', value: 4, psychic: false, inner: true }, false);
      const w = o?.win ?? 0;
      let all = 0;
      for (let k = 1; k <= 6; k++) all += w ** k / 6;
      add({ icon: '⚔', text: `深坑：掷骰决定爬出几只坑魔（力量 4），要一只只打赢。打一只 ${o ? oddsText(o) : '?'}；这回合全打完约 ${pct(all)}`, risk: o && o.lose >= 0.3 ? 'danger' : 'warn', sum: `坑魔要一只只打赢，这回合打完约 ${pct(all)}` });
      return;
    }
    case 'werewolf': {
      let win = 0, lose = 0;
      const d2 = sumDist(2);
      d2.forEach((w, v) => {
        if (!w) return;
        const o = fightOdds(s, me.seat, { name: '狼人', value: v, psychic: false, inner: true }, false);
        win += w * (o?.win ?? 0);
        lose += w * (o?.lose ?? 0);
      });
      add({ icon: '🐺', text: `狼人：力量是 2 颗骰之和，要打赢才能前进。胜率约 ${pct(win)}，负 ${pct(lose)}`, risk: lose >= 0.4 || (lives <= 1 && lose >= 0.15) ? 'danger' : 'warn', sum: `狼人：胜率约 ${pct(win)}` });
      return;
    }
    case 'death':
      add({ icon: '💀', text: '死神：和他各掷 2 颗骰比大小，赢了（44%）才能前进；打平（11%）下回合再比；输了（44%）失去 1 条生命', risk: life(1), sum: '和死神比骰，44% 失去 1 条生命' });
      return;
    default: {
      // 扩展的格子：只按文字判断有没有明显的坏事
      if (!text) return;
      const head = text.split('\n')[0];
      if (/失去.*生命|战斗|被杀死|焚毁/.test(text)) add({ icon: '!', text: `看格子文字：${head.length > 40 ? head.slice(0, 39) + '…' : head}`, risk: 'warn' });
    }
  }
}
