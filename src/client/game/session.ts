import type { Signal } from '@preact/signals';
import type { Choice, GameOptions, GameScript, LogEntry } from '../../engine/types';
import type { GameView } from '../../engine/view';

/** 对局会话：离线（本地引擎 + AI）或在线（WebSocket 连 GameDO） */
export interface GameSession {
  kind: 'offline' | 'online';
  view: Signal<GameView | null>;
  /** 完整日志（增量合并） */
  log: Signal<LogEntry[]>;
  /** 日志长度不超过这个数时只补齐、不播动画和音效（在线重连补发） */
  silent?: Signal<number>;
  /** meta.auto：自动应答（自动跳过 / 全部跳过 / 这类不再问），单机悔棋时跳过这些步 */
  choose(v: Choice, meta?: { auto?: boolean }): void;
  /** 单机：当前响应询问选“不发动”之后，紧接着还会弹出的响应询问（预演算出；在线没有） */
  ahead?: Signal<RespAhead | null>;
  /** 这条日志是不是 AI 行动引起的（超级快进时不播它的动画）；单机按 AI 提交记下，在线按座位判断 */
  aiDriven?(e: LogEntry): boolean;
  /** 是不是本机真人的座位（单机热座的每个真人、在线时自己的座位）：与你有关的结算停在结果帧上等你点（回放没有，不停） */
  mine?(seat: number): boolean;
  /** 在线限时：服务器给这个座位当前询问定的截止时刻（换算成本机时间，毫秒）；不限时 / 单机为 null 或没有 */
  deadline?(seat: number): number | null;
  /** 悔一步（只有单机有） */
  undo?(): void;
  /** AI 正在做的选择（单机）：先摆出选项，再亮出它选了哪个，然后才执行 */
  ai?: Signal<AiPeek | null>;
  /** 对局结束后：打开这局的回放（单机存档有） */
  replay?(): void;
  /** 对局结束后：用同样的座位和设置再开一局（单机有） */
  rematch?(): void;
  /** 对局结束后：金冠币结算（只有登录正式账号时调用；单机交给服务端回放后结算，在线取服务端已经算好的）。导入的存档、教学关没有 */
  settle?(): Promise<CoinSettle>;
  close(): void;
}

import type { GameDigest } from '../../shared/stats';
import type { CoinSettle } from '../../shared/coins';
import type { AiLevel } from '../../shared/ai-level';

export interface OfflineSave {
  id: string;
  seed: number;
  options: GameOptions;
  /** aiLevel：AI 座位的档位（旧存档没有，按冒险者） */
  seats: { name: string; ai: boolean; aiLevel?: AiLevel }[];
  history: { seat: number; v: Choice }[];
  /** 自动应答的步（history 下标），悔棋时一并退回 */
  auto?: number[];
  /** 开局时的引擎版本（旧存档没有，按 1 回放） */
  v?: number;
  createdAt: number;
  updatedAt: number;
  /** 从文件导入的存档：导入时间（这种存档不计成就） */
  imported?: number;
  /** 教学关：不写存档、不计成就和战绩 */
  tutorial?: boolean;
  /** 教学关的剧本（随 setup 传给引擎） */
  script?: GameScript;
  summary: {
    round: number; over: boolean; winner?: string | null; chars: (string | null)[];
    /** 共享胜利时全部胜者的名字（只有一名胜者时没有） */
    winners?: string[];
    /** 实际游玩时长（毫秒，挂机超过 2 分钟的空档不计；旧存档没有） */
    playMs?: number;
    /** 对局结束时写下的统计摘要（旧存档没有，战绩统计页重放补算） */
    digest?: GameDigest;
  };
}

export interface AiPeek {
  seat: number;
  prompt: string;
  options: { v: string; label: string; hint?: string }[];
  /** 选中的序号；还在“思考”时为 null */
  pick: number | null;
  spaces?: string[];
  card?: string;
}

/** 预演出来的后续响应询问 */
export interface RespAhead {
  /** 对应的 view.seq（过期就不显示） */
  seq: number;
  list: { src: string; name: string; prompt: string }[];
}
