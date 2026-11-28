import type { Choice, GameOptions } from '../engine/types';
import type { GameView } from '../engine/view';

export interface Me {
  id: string;
  name: string;
  guest: boolean;
}

export interface RoomConfig {
  options: GameOptions;
  /** 座位数 2–6 */
  seats: number;
  /** 空座位开局时由 AI 补上 */
  fillAi: boolean;
}

export interface Seat {
  userId?: string;
  name: string;
  ai?: boolean;
  online?: boolean;
  /** 掉线超时，由 AI 代打 */
  proxy?: boolean;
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
}

/** 客户端 → 对局 DO */
export type ClientMsg =
  | { type: 'hello' }
  | { type: 'choose'; seq: number; v: Choice }
  | { type: 'start' }
  | { type: 'config'; config: RoomConfig }
  | { type: 'sit'; seat: number }
  | { type: 'leave' }
  | { type: 'kick'; seat: number }
  | { type: 'chat'; text: string };

/** 对局 DO → 客户端 */
export type ServerMsg =
  | { type: 'room'; room: RoomInfo; you: number | null; host: boolean }
  | { type: 'view'; view: GameView; logReset: boolean }
  | { type: 'chat'; from: string; text: string; at: number }
  | { type: 'error'; msg: string };

export type LobbyMsg = { type: 'rooms'; rooms: RoomSummary[] } | { type: 'upsert'; room: RoomSummary } | { type: 'remove'; id: string };
