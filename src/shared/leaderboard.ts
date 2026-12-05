// 排行榜：胜场、击败、成就点数、金冠币累计四张榜。只算正式账号；数据都来自账号上已有的记录（成就计数、成就解锁、钱包流水）。
import type { SeatLook } from './rewards';

export type BoardId = 'wins' | 'kills' | 'points' | 'coins';
export const BOARDS: { id: BoardId; icon: string; name: string; unit: string; hint: string }[] = [
  { id: 'wins', icon: '🏆', name: '胜场', unit: '胜', hint: '单机和在线赢下的局数（登录正式账号后打的）' },
  { id: 'kills', icon: '⚔️', name: '击败', unit: '个', hint: '累计击败的敌人' },
  { id: 'points', icon: '🎖', name: '成就点数', unit: '点', hint: '解锁的成就折算的点数' },
  { id: 'coins', icon: '🪙', name: '金冠币', unit: '枚', hint: '累计赚到的金冠币（对局结算 + 每日任务，买东西花掉的不扣）' },
];
export const BOARD_TOP = 50;

export interface BoardRow {
  rank: number;
  name: string;
  n: number;
  look?: SeatLook;
  me?: boolean;
}

export interface BoardData {
  board: BoardId;
  top: BoardRow[];
  /** 自己的名次（没上榜也给；没有记录时为 null） */
  mine: BoardRow | null;
  /** 有记录的账号数 */
  total: number;
}
