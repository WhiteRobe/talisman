// 成就检测：看局面（GameView）、新日志和对局统计（tally），算出某个座位这次达成了什么。纯函数，不碰网络和存储。
// 单机和在线都能用：view 里的 tally、角色状态对所有座位公开；用到的日志都是公开日志。
import { CHARACTER } from '../../data/chars';
import type { LogEntry } from '../../engine/types';
import type { GameView } from '../../engine/view';
import { PACK_ENDINGS, charWinKey, isBaseChar, type AchProgress, type AchReport } from '../../shared/achievements';

/** 一个座位在这一局里的检测状态（只靠局面算不出来的部分） */
export interface SeatTrack {
  /** 当前这名角色被死神找上的次数（阵亡后清零） */
  reaper: number;
  /** 这局变过蟾蜍 */
  toaded: boolean;
}

export const blankTrack = (): SeatTrack => ({ reaper: 0, toaded: false });

const ENDING_PACK: Record<string, string> = Object.fromEntries(Object.entries(PACK_ENDINGS).flatMap(([pack, x]) => x.endings.map((e) => [e, pack])));

const isMine = (e: LogEntry, seat: number) => e.seat === seat;
const isDeath = (e: LogEntry) => e.kind === 'warn' && e.t.includes('阵亡了');
const isToad = (e: LogEntry) => e.kind === 'warn' && e.t.includes('变成了蟾蜍');
const isReaper = (e: LogEntry) => e.kind === 'warn' && e.t.startsWith('死神指着');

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
  for (const e of entries) {
    if (!isMine(e, seat)) continue;
    if (e.kind === 'move' && e.space === 'crown') unlocks.add('first_crown');
    if (isToad(e)) t.toaded = true;
    if (isReaper(e)) t.reaper++;
    if (isDeath(e)) t.reaper = 0;
  }
  if (p.space === 'crown' && !p.out) unlocks.add('first_crown');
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
  }

  // 手上的东西
  if (p.objects.length >= 10) unlocks.add('objects_10');
  if (p.followers.length >= 5) unlocks.add('followers_5');

  // 玩过的角色（包括这局里阵亡前用过的）
  for (const c of new Set([...(p.used ?? []), ...(p.char ? [p.char] : [])])) {
    if (!CHARACTER[c]) continue;
    progress.push({ counter: 'chars', event: c, amount: 1 });
    if (isBaseChar(c)) progress.push({ counter: 'chars_base', event: c, amount: 1 });
  }

  // 对局结束：局数、胜场、按角色阵营 / 结局 / 这局经历的成就
  if (view.phase === 'over') {
    progress.push({ counter: 'games', event: gameKey, amount: 1 });
    if (view.winner === seat) {
      progress.push({ counter: 'wins', event: gameKey, amount: 1 });
      const ending = view.ending;
      if (ending && ending !== 'hidden') progress.push({ counter: 'endings', event: ending, amount: 1 });
      const def = p.char ? CHARACTER[p.char] : undefined;
      if (def) unlocks.add(`win_${def.align}`);
      // 按角色的胜场（角色替换立绘的解锁条件）
      if (def) progress.push({ counter: charWinKey(def.id), event: gameKey, amount: 1 });
      if ((tl?.deaths ?? 0) >= 1) unlocks.add('comeback');
      if (t.toaded) unlocks.add('toad_win');
      if (ending === 'end_dragon_king' || ending === 'dragon_overlay' || (view.winReason ?? '').includes('击败了龙王')) unlocks.add('dragon_king');
      const pack = ENDING_PACK[ending];
      if (pack) unlocks.add(`end_${pack}`);
    }
  }
  return { unlocks: [...unlocks].map((id) => ({ id, at: now })), progress };
}
