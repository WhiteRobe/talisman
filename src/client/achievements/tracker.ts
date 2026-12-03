// 会话层的成就钩子：单机 / 在线会话每次发布新局面时喂进来，检测真人座位、去重后交给 store 记录和上报。
import type { LogEntry } from '../../engine/types';
import type { GameView } from '../../engine/view';
import type { AchReport } from '../../shared/achievements';
import { blankTrack, detectSeat, type SeatTrack } from './detect';

export interface AchTracker {
  /** seats：这台设备替谁上报（单机的真人座位；在线只有自己的座位） */
  feed(view: GameView, log: LogEntry[], seats: number[]): void;
}

/**
 * sink：收到去重后的检测结果（默认交给 store；测试里可以换掉）。
 * enabled：这会儿要不要检测（只有登录正式账号时才检测；没登录时什么都不做，登录后从头补一遍这局的日志）
 */
export function achTracker(gameKey: string, sink: (r: AchReport) => void, enabled: () => boolean = () => true): AchTracker {
  const tracks = new Map<number, SeatTrack>();
  let at = 0;
  // 这一局已经交出去的：一次性成就只交一次，计数只在变大时交
  const sentU = new Set<string>();
  const sentP = new Map<string, number>();
  return {
    feed(view, log, seats) {
      if (!enabled()) return;
      if (view.phase === 'setup' && !view.players.some((p) => p.char)) return;
      // 日志变短（在线整份重发、单机悔棋）：从头重新数一遍死神、蟾蜍
      if (log.length < at) {
        at = 0;
        tracks.clear();
      }
      const entries = log.slice(at);
      at = log.length;
      const out: AchReport = { unlocks: [], progress: [] };
      for (const seat of seats) {
        let t = tracks.get(seat);
        if (!t) tracks.set(seat, (t = blankTrack()));
        const r = detectSeat(t, view, seat, entries, gameKey);
        for (const u of r.unlocks) {
          if (sentU.has(u.id)) continue;
          sentU.add(u.id);
          out.unlocks.push(u);
        }
        for (const p of r.progress) {
          const k = `${p.counter}|${p.event}`;
          if ((sentP.get(k) ?? 0) >= p.amount) continue;
          sentP.set(k, p.amount);
          out.progress.push(p);
        }
      }
      if (out.unlocks.length || out.progress.length) sink(out);
    },
  };
}
