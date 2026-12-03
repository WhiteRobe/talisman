// 单机存档的统计摘要：新存档结束时就写进了 summary.digest；旧存档要用引擎重放补算，
// 算好的摘要缓存在 localStorage（tl.stats.v1），按存档 id + 步数对得上才用，存档删了顺手清掉。
import { Game } from '../../engine/game';
import { DIGEST_VERSION, digestGame, type GameDigest } from '../../shared/stats';
import type { OfflineSave } from '../game/session';
import { offlineSeat } from './aggregate';

const KEY = 'tl.stats.v1';

interface CacheFile {
  v: number;
  /** 存档 id → 摘要（n：算的时候存档的步数） */
  d: Record<string, { n: number; g: GameDigest }>;
}

function load(): CacheFile {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) || 'null') as CacheFile | null;
    if (c && c.v === DIGEST_VERSION && c.d && typeof c.d === 'object') return c;
  } catch {
    /* 坏了就重来 */
  }
  return { v: DIGEST_VERSION, d: {} };
}

function store(c: CacheFile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    // 存储满了：缓存不要也罢，下次再算
  }
}

/** 需要统计的存档：打完的、自己的（导入的不算）、有真人座位的 */
export const countable = (s: OfflineSave) => s.summary.over && !s.imported && offlineSeat(s) >= 0;

/** 已经有的摘要（存档自带或缓存里的）；没有的不在结果里，等着补算 */
export function knownDigests(saves: OfflineSave[]): Map<string, GameDigest> {
  const c = load();
  const out = new Map<string, GameDigest>();
  const keep: CacheFile['d'] = {};
  for (const s of saves) {
    const own = s.summary.digest;
    if (own && own.v === DIGEST_VERSION) {
      out.set(s.id, own);
      continue;
    }
    const hit = c.d[s.id];
    if (hit && hit.n === s.history.length) {
      out.set(s.id, hit.g);
      keep[s.id] = hit;
    }
  }
  // 清掉已删存档（和已自带摘要的存档）的缓存
  if (Object.keys(keep).length !== Object.keys(c.d).length) store({ v: DIGEST_VERSION, d: keep });
  return out;
}

/** 重放一局算摘要（旧版本引擎录下的存档回放到对不上的那一步为止，用那时的局面） */
export function replayDigest(s: OfflineSave): GameDigest | null {
  try {
    const { game } = Game.replayPartial({ seed: s.seed, options: s.options, seats: s.seats, v: s.v ?? 1 }, s.history);
    return digestGame(game.s);
  } catch (e) {
    console.warn('统计重放失败', s.id, e);
    return null;
  }
}

/**
 * 逐个补算缺摘要的存档：每算一局让出主线程，算完一局回调一次（界面显示进度、刷新统计）。
 * 返回取消函数（离开页面时调用）。
 */
export function fillDigests(saves: OfflineSave[], onOne: (id: string, g: GameDigest | null, left: number) => void): () => void {
  let stop = false;
  const todo = [...saves];
  let t: ReturnType<typeof setTimeout>;
  const next = () => {
    if (stop) return;
    const s = todo.shift();
    if (!s) return;
    const g = replayDigest(s);
    if (g) {
      const c = load();
      c.d[s.id] = { n: s.history.length, g };
      store(c);
    }
    onOne(s.id, g, todo.length);
    t = setTimeout(next, 0);
  };
  t = setTimeout(next, 0);
  return () => {
    stop = true;
    clearTimeout(t);
  };
}
