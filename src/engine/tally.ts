// 对局统计：随对局累计到 GameState.tally，只给对局总结看，不参与任何结算。
// 旧存档 / 旧状态没有 tally，读的时候一律按缺省处理。
import { SPACE } from '../data';
import { craft, strength } from './stats';
import type { FightSideInfo, GameState, Player, SeatTally } from './types';

export const blankTally = (): SeatTally => ({
  turns: 0, fights: 0, wins: 0, losses: 0, kills: 0, pvpWins: 0, deaths: 0, talismans: 0,
  maxStr: 0, maxCraft: 0, regions: [], fateSpent: 0, streak: 0, bestStreak: 0, clutch: 0,
  psyWins: 0, casts: 0, hurt: 0, maxGold: 0, bought: 0, quests: 0,
});

/** 取某座位的统计（没有就建一份） */
export function tallyOf(s: GameState, seat: number): SeatTally {
  s.tally ??= [];
  return (s.tally[seat] ??= blankTally());
}

/** 记下当前力量 / 智力的最高值 */
export function noteStats(s: GameState, p: Player) {
  if (!p.char) return;
  const t = tallyOf(s, p.seat);
  t.maxStr = Math.max(t.maxStr, strength(s, p));
  t.maxCraft = Math.max(t.maxCraft, craft(s, p));
}

/** 记下到过的区域 */
export function noteRegion(s: GameState, p: Player, space: string) {
  const r = SPACE[space]?.region;
  if (!r) return;
  const t = tallyOf(s, p.seat);
  if (!t.regions.includes(r)) t.regions.push(r);
}

/** 记一场战斗（me 是这名角色一方；psychic：灵能战斗） */
export function noteFight(s: GameState, p: Player, me: FightSideInfo, them: FightSideInfo, result: 'win' | 'lose' | 'tie', creature: boolean, psychic = false) {
  const t = tallyOf(s, p.seat);
  t.fights++;
  t.atk = (t.atk ?? 0) + me.total;
  if (result === 'win') {
    t.wins++;
    if (psychic) t.psyWins = (t.psyWins ?? 0) + 1;
    if (creature) t.kills++;
    else t.pvpWins++;
    t.streak++;
    t.bestStreak = Math.max(t.bestStreak, t.streak);
    if (p.lives === 1) t.clutch++;
    // 以弱胜强：对手的攻击基础值比自己高，靠骰子翻盘
    const gap = them.base - me.base;
    if (gap > 0) t.upsets = (t.upsets ?? 0) + 1;
    if (gap > 0 && gap > (t.upset?.gap ?? 0)) t.upset = { gap, vs: them.name, round: s.round, me: me.total, them: them.total };
  } else if (result === 'lose') {
    t.losses++;
    t.streak = 0;
  }
  if (me.total > (t.best?.total ?? -1)) t.best = { total: me.total, vs: them.name, them: them.total, round: s.round, result };
  noteStats(s, p);
}

/** 记一次阵亡和死因 */
export function noteDeath(s: GameState, p: Player, why: string) {
  const t = tallyOf(s, p.seat);
  t.deaths++;
  (t.causes ??= []).push(why);
}

/** 成就用的累计项：+n（旧状态没有这一项时从 0 开始） */
export function noteAdd(s: GameState, p: Player, k: 'casts' | 'hurt' | 'bought' | 'quests', n = 1) {
  const t = tallyOf(s, p.seat);
  t[k] = (t[k] ?? 0) + n;
}

/** 记下身上金币的最高值 */
export function noteGold(s: GameState, p: Player) {
  const t = tallyOf(s, p.seat);
  if (p.gold > (t.maxGold ?? 0)) t.maxGold = p.gold;
}
