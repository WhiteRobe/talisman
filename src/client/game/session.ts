import type { Signal } from '@preact/signals';
import type { Choice, GameOptions, LogEntry } from '../../engine/types';
import type { GameView } from '../../engine/view';

/** 对局会话：离线（本地引擎 + AI）或在线（WebSocket 连 GameDO） */
export interface GameSession {
  kind: 'offline' | 'online';
  view: Signal<GameView | null>;
  /** 完整日志（增量合并） */
  log: Signal<LogEntry[]>;
  choose(v: Choice): void;
  /** 悔一步（只有单机有） */
  undo?(): void;
  close(): void;
}

export interface OfflineSave {
  id: string;
  seed: number;
  options: GameOptions;
  seats: { name: string; ai: boolean }[];
  history: { seat: number; v: Choice }[];
  /** 开局时的引擎版本（旧存档没有，按 1 回放） */
  v?: number;
  createdAt: number;
  updatedAt: number;
  summary: { round: number; over: boolean; winner?: string | null; chars: (string | null)[] };
}
