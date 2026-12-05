// 成就检测：看局面（GameView）、新日志和对局统计（tally），算出某个座位这次达成了什么。纯函数，不碰网络和存储。
// 单机和在线都能用：view 里的 tally、角色状态对所有座位公开；用到的日志都是公开日志。
import { CHARACTER } from '../../data/chars';
import { winnersOf, type LogEntry } from '../../engine/types';
import type { GameView } from '../../engine/view';
import { PACK_ENDINGS, charWinKey, isBaseChar, type AchProgress, type AchReport } from '../../shared/achievements';

/** 一个座位在这一局里的检测状态（只靠局面算不出来的部分；日志从头重放时能重新数出来） */
export interface SeatTrack {
  /** 当前这名角色被死神找上的次数（阵亡后清零） */
  reaper: number;
  /** 这局变过蟾蜍 */
  toaded: boolean;
  /** 这局当过的阵营 */
  aligns: Set<string>;
  /** 这局击败过的深渊国度统治者（鼠后 / 亡灵领主） */
  rulers: Set<string>;
}

export const blankTrack = (): SeatTrack => ({ reaper: 0, toaded: false, aligns: new Set(), rulers: new Set() });

const ENDING_PACK: Record<string, string> = Object.fromEntries(Object.entries(PACK_ENDINGS).flatMap(([pack, x]) => x.endings.map((e) => [e, pack])));

const isMine = (e: LogEntry, seat: number) => e.seat === seat;
const isDeath = (e: LogEntry) => e.kind === 'warn' && e.t.includes('阵亡了');
const isToad = (e: LogEntry) => e.kind === 'warn' && e.t.includes('变成了蟾蜍');
const isReaper = (e: LogEntry) => e.kind === 'warn' && e.t.startsWith('死神指着');
/** 多拿到一个回合（各扩展的说法：再来一个回合、连着行动 / 进行两个回合、连续行动三个回合、再行动一回合） */
const EXTRA_TURN = /再来一个回合|连着(行动|进行)|连续行动|再行动一回合/;
const ALIGN_LOG = /变成(善良|中立|邪恶)阵营$/;
const ALIGN_KEY: Record<string, string> = { 善良: 'good', 中立: 'neutral', 邪恶: 'evil' };
/** 日志里的扩展节点：文字片段 → 成就（都是带座位的公开日志） */
const LOG_MARKS: [RegExp, string][] = [
  [/^黑暗领主倒下了/, 'slay_dark_lord'],
  [/登上了龙之塔顶的谕令王冠/, 'dragon_tower'],
  [/变成了狼化者/, 'werewolf'],
  [/打开了潘多拉魔盒/, 'pandora'],
  [/被美杜莎石化/, 'petrified'],
  [/^冰雪女王失去 \d+ 条生命/, 'ice_queen_hit'],
  [/^恶魔领主失去 \d+ 条生命/, 'demon_lord_hit'],
];
/** 龙鳞：龙主的龙鳞记在 tokens 的 scale_<龙主> 上 */
const scalesOf = (tokens?: Record<string, number>) => Object.entries(tokens ?? {}).reduce((s, [k, n]) => s + (k.startsWith('scale_') ? n : 0), 0);

/**
 * 检测某个座位。entries 是这次新来的日志（按顺序）；gameKey 区分对局（o:存档 id / r:房间 id）。
 * 节点：战斗结束、获得护符、抵达王冠、阵亡、结局揭晓、对局结束——这些都会带来新日志，每批新日志都过一遍这里。
 */
export function detectSeat(t: SeatTrack, view: GameView, seat: number, entries: LogEntry[], gameKey: string, now = Date.now()): AchReport {
  const unlocks = new Set<string>();
  const progress: AchProgress[] = [];
  const p = view.players[seat];
  if (!p) return { unlocks: [], progress: [] };
  const tl = view.tally?.[seat];

  // 日志里的节点：抵达王冠、变蟾蜍、死神、阵亡（按顺序过，同一批里先被找上、后阵亡要清零）
  let crownNow = false;
  for (const e of entries) {
    if (!isMine(e, seat)) continue;
    if (e.kind === 'move' && e.space === 'crown') crownNow = true;
    if (isToad(e)) t.toaded = true;
    if (isReaper(e)) t.reaper++;
    if (isDeath(e)) t.reaper = 0;
    if (EXTRA_TURN.test(e.t)) unlocks.add('extra_turn');
    const al = e.kind === 'warn' ? ALIGN_LOG.exec(e.t) : null;
    if (al) t.aligns.add(ALIGN_KEY[al[1]]);
    for (const [re, id] of LOG_MARKS) if (re.test(e.t)) unlocks.add(id);
    // 深渊国度：击败统治者后被传送（“击败鼠后后传送到了……”）
    if (e.kind === 'move') for (const r of ['鼠后', '亡灵领主']) if (e.t.includes(`击败${r}`)) t.rulers.add(r);
    // 鹰王之巢：赢下和鹰王的战斗
    if (e.kind === 'fight' && e.fight?.result === 'win' && e.fight.b.name === '鹰王') unlocks.add('slay_eagle_king');
  }
  if (p.space === 'crown' && !p.out) crownNow = true;
  if (crownNow) {
    unlocks.add('first_crown');
    // 失去的生命、阵亡次数只会变多：现在还是 0，登上王冠那一刻也是 0（旧存档的统计没有 hurt 这一项，不算）
    if (tl && tl.hurt === 0 && tl.deaths === 0) unlocks.add('no_hurt_crown');
    if (tl && tl.turns > 0 && tl.turns <= 15) unlocks.add('quick_crown');
  }
  if (t.rulers.size) unlocks.add('deep_ruler');
  if (t.rulers.size >= 2) unlocks.add('deep_both');
  // 当过的阵营：现在的、用过的角色原本的、日志里换过的
  if (p.char) t.aligns.add(p.align);
  for (const c of p.used ?? []) if (CHARACTER[c]) t.aligns.add(CHARACTER[c].align);
  if (t.aligns.size >= 3) unlocks.add('align_3');
  if (p.toad > 0) t.toaded = true;
  if (t.reaper >= 3 && p.char) unlocks.add('reaper_3');

  // 对局统计：战斗、护符、属性、阵亡次数、走过的区域
  if (tl) {
    if (tl.wins >= 1) unlocks.add('first_fight');
    if (tl.talismans >= 1) unlocks.add('first_talisman');
    if (tl.talismans >= 3) unlocks.add('talisman_3');
    if ((tl.upset?.gap ?? 0) >= 5) unlocks.add('upset_5');
    if (tl.bestStreak >= 5) unlocks.add('streak_5');
    if (tl.bestStreak >= 10) unlocks.add('streak_10');
    if (tl.clutch >= 1) unlocks.add('clutch');
    if (tl.pvpWins >= 1) unlocks.add('pvp_win');
    if (tl.maxStr >= 12) unlocks.add('str_12');
    if (tl.maxCraft >= 12) unlocks.add('craft_12');
    if (tl.deaths >= 3) unlocks.add('die_3');
    if (tl.regions.length >= 5) unlocks.add('regions_5');
    if (tl.kills > 0) progress.push({ counter: 'kills', event: `${gameKey}:${seat}`, amount: tl.kills });
    // 第二批：灵能战斗、法术、命运、商店、属性、金币、回合
    const psy = tl.psyWins ?? 0, casts = tl.casts ?? 0, quests = tl.quests ?? 0;
    if (tl.pvpWins >= 3) unlocks.add('pvp_3');
    if ((tl.best?.total ?? 0) >= 20) unlocks.add('big_hit_20');
    if (psy >= 5) unlocks.add('psy_win_5');
    if (casts >= 1) unlocks.add('first_spell');
    if (casts >= 10) unlocks.add('casts_10');
    if (tl.fateSpent >= 10) unlocks.add('fate_10');
    if ((tl.bought ?? 0) >= 1) unlocks.add('first_buy');
    if ((tl.bought ?? 0) >= 5) unlocks.add('shop_5');
    if (quests >= 1) unlocks.add('first_quest');
    if (tl.maxStr >= 10 && tl.maxCraft >= 10) unlocks.add('str_craft_10');
    if ((tl.maxGold ?? 0) >= 15) unlocks.add('gold_15');
    if (tl.turns >= 60) unlocks.add('long_game');
    const ev = `${gameKey}:${seat}`;
    if (casts > 0) progress.push({ counter: 'casts', event: ev, amount: casts });
    if (psy > 0) progress.push({ counter: 'psywins', event: ev, amount: psy });
    if (tl.pvpWins > 0) progress.push({ counter: 'pvp', event: ev, amount: tl.pvpWins });
    if (quests > 0) progress.push({ counter: 'quests', event: ev, amount: quests });
    if (tl.talismans > 0) progress.push({ counter: 'talismans', event: ev, amount: tl.talismans });
  }

  // 手上的东西
  if (p.objects.length >= 10) unlocks.add('objects_10');
  if (p.followers.length >= 5) unlocks.add('followers_5');
  if (p.gold >= 15) unlocks.add('gold_15');
  // 别人的法术在局面里只给数量（spellCount）
  if ((p.spellCount ?? p.spells?.length ?? 0) >= 4) unlocks.add('spells_4');
  if ((p.destinies?.length ?? 0) >= 3) unlocks.add('destiny_3');
  if (scalesOf(p.tokens) >= 3) unlocks.add('scales_3');
  if ((p.tokens?.nether ?? 0) >= 4) unlocks.add('nether_hunt');
  if (p.objects.some((o) => o.id === 'magic_lamp')) unlocks.add('magic_lamp');
  const one = view.ext?.oneTalisman;
  if (typeof one === 'string' && p.objects.some((o) => o.id === one)) unlocks.add('one_talisman');
  if (Number(view.ext?.[`bounty${seat}`] ?? 0) >= 3) unlocks.add('bounty_3');

  // 玩过的角色（包括这局里阵亡前用过的）
  for (const c of new Set([...(p.used ?? []), ...(p.char ? [p.char] : [])])) {
    if (!CHARACTER[c]) continue;
    progress.push({ counter: 'chars', event: c, amount: 1 });
    if (isBaseChar(c)) progress.push({ counter: 'chars_base', event: c, amount: 1 });
  }

  // 对局结束：局数、胜场、按角色阵营 / 结局 / 这局经历的成就
  if (view.phase === 'over') {
    progress.push({ counter: 'games', event: gameKey, amount: 1 });
    // 共享胜利（屠龙者并列、审判日同阵营……）：每名胜者都算赢
    if (winnersOf(view).includes(seat)) {
      progress.push({ counter: 'wins', event: gameKey, amount: 1 });
      const ending = view.ending;
      if (ending && ending !== 'hidden') progress.push({ counter: 'endings', event: ending, amount: 1 });
      const def = p.char ? CHARACTER[p.char] : undefined;
      if (def) unlocks.add(`win_${def.align}`);
      // 按角色的胜场（角色替换立绘的解锁条件）
      if (def) progress.push({ counter: charWinKey(def.id), event: gameKey, amount: 1 });
      // 集章：赢过的角色
      if (def) progress.push({ counter: 'wonchars', event: def.id, amount: 1 });
      if (def && isBaseChar(def.id)) progress.push({ counter: 'wonchars_base', event: def.id, amount: 1 });
      if (tl && tl.wins >= 3 && (tl.psyWins ?? 0) === tl.wins) unlocks.add('psy_only_win');
      if (tl && tl.fateSpent === 0) unlocks.add('fate_free_win');
      if (p.gold === 0) unlocks.add('poor_win');
      if (p.objects.length <= 1 && p.followers.length === 0) unlocks.add('light_win');
      if ((tl?.deaths ?? 0) >= 1) unlocks.add('comeback');
      if (t.toaded) unlocks.add('toad_win');
      if (ending === 'end_dragon_king' || ending === 'dragon_overlay' || (view.winReason ?? '').includes('击败了龙王')) unlocks.add('dragon_king');
      const pack = ENDING_PACK[ending];
      if (pack) unlocks.add(`end_${pack}`);
    }
  }
  return { unlocks: [...unlocks].map((id) => ({ id, at: now })), progress };
}
