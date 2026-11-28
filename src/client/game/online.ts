import { signal } from '@preact/signals';
import type { Choice, LogEntry } from '../../engine/types';
import type { GameView } from '../../engine/view';
import type { ClientMsg, RoomInfo, ServerMsg } from '../../shared/protocol';
import { Conn, type ConnStatus } from '../net';
import { toast } from '../store';
import type { GameSession } from './session';

export interface OnlineRoom extends GameSession {
  room: ReturnType<typeof signal<RoomInfo | null>>;
  you: ReturnType<typeof signal<number | null>>;
  host: ReturnType<typeof signal<boolean>>;
  status: ReturnType<typeof signal<ConnStatus>>;
  chat: ReturnType<typeof signal<{ from: string; text: string; at: number }[]>>;
  send(m: ClientMsg): void;
}

export function onlineSession(roomId: string): OnlineRoom {
  const view = signal<GameView | null>(null);
  const log = signal<LogEntry[]>([]);
  const room = signal<RoomInfo | null>(null);
  const you = signal<number | null>(null);
  const host = signal(false);
  const status = signal<ConnStatus>('connecting');
  const chat = signal<{ from: string; text: string; at: number }[]>([]);

  const onMsg = (m: ServerMsg) => {
    if (m.type === 'room') {
      room.value = m.room;
      you.value = m.you;
      host.value = m.host;
    } else if (m.type === 'view') {
      log.value = m.logReset ? m.view.log : [...log.value, ...m.view.log];
      view.value = { ...m.view, log: log.value };
    } else if (m.type === 'chat') {
      chat.value = [...chat.value.slice(-50), m];
      toast(`${m.from}：${m.text}`);
    } else if (m.type === 'error') {
      toast(m.msg);
    }
  };

  const conn = new Conn<ServerMsg, ClientMsg>(`/ws/game/${roomId}`, onMsg, (s) => (status.value = s), () => ({ type: 'hello' }));

  return {
    kind: 'online',
    view,
    log,
    room,
    you,
    host,
    status,
    chat,
    send: (m) => conn.send(m),
    choose: (v: Choice) => conn.send({ type: 'choose', seq: view.value?.seq ?? 0, v }),
    close: () => conn.close(),
  };
}
