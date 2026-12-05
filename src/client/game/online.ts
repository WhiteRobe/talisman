import { api } from '../api';
import { signal, type Signal } from '@preact/signals';
import type { Choice, LogEntry } from '../../engine/types';
import type { GameView } from '../../engine/view';
import type { ClientMsg, RoomInfo, ServerMsg, TurnWait } from '../../shared/protocol';
import { Conn, type ConnStatus } from '../net';
import { toast } from '../store';
import type { GameSession } from './session';
import { sessionTracker } from '../achievements/store';
import { seatLooks } from '../cosmetics/store';
import { cleanLook } from '../../shared/rewards';

export interface OnlineRoom extends GameSession {
  room: ReturnType<typeof signal<RoomInfo | null>>;
  you: ReturnType<typeof signal<number | null>>;
  host: ReturnType<typeof signal<boolean>>;
  status: ReturnType<typeof signal<ConnStatus>>;
  /** 断线时手动重连 */
  reconnect: () => void;
  chat: ReturnType<typeof signal<{ from: string; text: string; at: number }[]>>;
  /** 当前在等谁（含倒计时） */
  turn: Signal<TurnWait[]>;
  /** 服务器时间 - 本机时间（毫秒），倒计时校正用 */
  clockSkew: Signal<number>;
  /** 最近的房间提示（掉线托管等） */
  notices: Signal<{ text: string; at: number }[]>;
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
  const turn = signal<TurnWait[]>([]);
  const clockSkew = signal(0);
  const notices = signal<{ text: string; at: number }[]>([]);
  const silent = signal(0);
  /** 服务器端原始日志位置：重连时带回去，只补发缺的部分 */
  let logEnd: number | undefined;
  // 成就：只替自己的座位检测、上报（观战不算）
  const ach = sessionTracker(`r:${roomId}`);

  const onMsg = (m: ServerMsg) => {
    if (m.type === 'room') {
      // 座位变了（入座 / 起身）看到的私密日志不同，下次重连要整份重发
      if (you.value !== m.you) logEnd = undefined;
      room.value = m.room;
      you.value = m.you;
      host.value = m.host;
      // 各座位的外观（成就奖励）：服务端在入座 / 连上时从各自账号读出来，随座位信息发给所有人；自己的座位用本机最新的装备
      seatLooks.value = { mine: m.you !== null ? [m.you] : [], looks: m.room.seats.map((x) => cleanLook(x?.look)) };
    } else if (m.type === 'view') {
      const next = m.logReset ? m.view.log : [...log.value, ...m.view.log];
      // 首次进入 / 重连补发的日志：只补齐，不播动画
      if (m.catchup) silent.value = next.length;
      log.value = next;
      view.value = { ...m.view, log: next };
      logEnd = m.logEnd;
      if (you.value !== null) ach.feed(view.value, next, [you.value]);
    } else if (m.type === 'turn') {
      turn.value = m.waits;
      clockSkew.value = m.now - Date.now();
    } else if (m.type === 'notice') {
      notices.value = [...notices.value.slice(-5), { text: m.text, at: Date.now() }];
      toast(m.text);
    } else if (m.type === 'chat') {
      chat.value = [...chat.value.slice(-50), m];
      toast(`${m.from}：${m.text}`);
    } else if (m.type === 'error') {
      toast(m.msg);
    }
  };

  const conn = new Conn<ServerMsg, ClientMsg>(`/ws/game/${roomId}`, onMsg, (s) => (status.value = s), () => ({ type: 'hello', log: logEnd, seq: view.value?.seq }));

  return {
    kind: 'online',
    view,
    log,
    silent,
    room,
    you,
    host,
    status,
    reconnect: () => conn.reconnect(),
    chat,
    turn,
    clockSkew,
    notices,
    // 超级快进只影响本地播放：AI 座位、掉线托管的座位的日志不播动画
    aiDriven: (e: LogEntry) => e.seat !== undefined && !!(room.value?.seats[e.seat]?.ai || room.value?.seats[e.seat]?.proxy),
    // 只算自己入座的座位（观战时没有）
    mine: (seat: number) => you.value === seat,
    deadline: (seat: number) => {
      const w = turn.value.find((x) => x.seat === seat);
      return w?.deadline ? w.deadline - clockSkew.value : null;
    },
    // 金冠币：房间结束时服务端已经结算，写库稍有延迟，取不到就隔一会再取几次
    settle: async () => {
      for (let i = 0; ; i++) {
        try {
          return await api.settleOnline(roomId);
        } catch (e) {
          if (i >= 5 || !String((e as Error).message).includes('还没结算')) throw e;
          await new Promise((r) => setTimeout(r, 1200 + i * 600));
        }
      }
    },
    send: (m) => conn.send(m),
    choose: (v: Choice) => conn.send({ type: 'choose', seq: view.value?.seq ?? 0, v }),
    close: () => {
      conn.close();
      seatLooks.value = { mine: [], looks: [] };
    },
  };
}
