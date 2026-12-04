import type { Choice, GameOptions } from '../engine/types';
import type { GameView } from '../engine/view';
import type { SeatLook } from './rewards';
import type { AiLevel } from './ai-level';

export interface Me {
  id: string;
  name: string;
  guest: boolean;
  /** 本地部署的调试账号（能用调试模式） */
  admin?: boolean;
}

export interface RoomConfig {
  options: GameOptions;
  /** 座位数 2–6 */
  seats: number;
  /** 空座位开局时由 AI 补上 */
  fillAi: boolean;
  /** 新放上的 AI（补位、房主放 AI）的默认档位；旧房间没有，按冒险者 */
  aiLevel?: AiLevel;
  /** 主决策超时（秒），超时由 AI 代选；0 = 不限时。旧房间没有，按默认值 */
  turnTimeout?: number;
  /** 可选响应类询问（是否发动 / 重掷 / 施放）超时（秒），超时选默认的不发动；0 = 不限时 */
  reactTimeout?: number;
}

export interface Seat {
  userId?: string;
  name: string;
  ai?: boolean;
  /** AI 座位的档位 */
  aiLevel?: AiLevel;
  online?: boolean;
  /** 掉线超时，由 AI 代打 */
  proxy?: boolean;
  /** 这位玩家的外观（成就奖励：称号、边框、底座、立绘、头像、头像框、名字颜色；入座 / 连上时服务端从账号读出来，全是默认时没有） */
  look?: SeatLook;
}

export interface RoomInfo {
  id: string;
  code: string;
  name: string;
  host: string;
  hostId: string;
  status: 'waiting' | 'playing' | 'ended';
  config: RoomConfig;
  seats: (Seat | null)[];
  /** 在房间里但没有座位的人（观战） */
  spectators?: string[];
}

/** 当前在等谁：所有人都能看到，附带倒计时 */
export interface TurnWait {
  seat: number;
  /** 超时时刻（服务器时间，毫秒）；null = 不限时 / AI 马上就选 */
  deadline: number | null;
  /** 可选的响应类询问（超时选默认的不发动） */
  react: boolean;
  /** 由 AI 决定（AI 座位或掉线托管） */
  ai: boolean;
}

export interface RoomSummary {
  id: string;
  code: string;
  name: string;
  host: string;
  status: RoomInfo['status'];
  humans: number;
  seats: number;
  updatedAt: number;
  /** 房主的外观（头像、头像框、名字颜色……；房主连上房间后才有） */
  hostLook?: SeatLook;
}

/** 客户端 → 对局 DO */
export type ClientMsg =
  /** 连上 / 重连后打招呼；带上已收到的日志位置（view.logEnd）和步数，服务器只补发缺的部分 */
  | { type: 'hello'; log?: number; seq?: number }
  | { type: 'choose'; seq: number; v: Choice }
  | { type: 'start' }
  | { type: 'config'; config: RoomConfig }
  | { type: 'sit'; seat: number }
  | { type: 'leave' }
  | { type: 'kick'; seat: number }
  /** 房主给等待中的 AI 座位换档位 */
  | { type: 'aiLevel'; seat: number; level: AiLevel }
  | { type: 'chat'; text: string };

/** 对局 DO → 客户端 */
export type ServerMsg =
  | { type: 'room'; room: RoomInfo; you: number | null; host: boolean }
  /** logEnd：服务器端原始日志的长度，重连时原样带回；catchup：补发（重连 / 首次进入），界面不播动画 */
  | { type: 'view'; view: GameView; logReset: boolean; logEnd?: number; catchup?: boolean }
  /** 当前在等谁；now 是服务器时间，客户端据此校正倒计时 */
  | { type: 'turn'; waits: TurnWait[]; now: number }
  /** 房间提示（掉线托管、超时代选……） */
  | { type: 'notice'; text: string }
  | { type: 'chat'; from: string; text: string; at: number }
  | { type: 'error'; msg: string };

export type LobbyMsg = { type: 'rooms'; rooms: RoomSummary[] } | { type: 'upsert'; room: RoomSummary } | { type: 'remove'; id: string };
