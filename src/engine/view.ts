import type { Game } from './game';
import { isChar } from './stats';
import type { CardInst, Decision, GameState, LogEntry, Player } from './types';

export interface PlayerView extends Omit<Player, 'spells'> {
  /** 他人的法术只显示数量（女先知能看到所有人的法术） */
  spells: CardInst[];
  spellCount: number;
}

/** 某个座位（或观战者）能看到的局面：隐藏牌堆顺序和他人的法术 */
export interface GameView extends Omit<GameState, 'adventure' | 'spellDeck' | 'rng' | 'rngCount' | 'log' | 'players' | 'decks'> {
  /** 城市牌堆和商店牌堆的剩余张数；任选购买的商店（军械库、魔法商行、马厩）公开存货 */
  deckCounts: Record<string, number>;
  stock: Record<string, string[]>;
  me: number | null;
  players: PlayerView[];
  advCount: number;
  spellCount: number;
  log: LogEntry[];
  decision?: Decision;
  waitingFor: number[];
  seq: number;
  /** 贤者：能看到的冒险牌堆顶和法术牌堆顶 */
  peek?: { adventure?: string; spell?: string };
}

export function viewFor(g: Game, me: number | null, logFrom = 0): GameView {
  const s = g.s;
  const { adventure, spellDeck, decks, rng: _r, rngCount: _c, log, players, ...rest } = s;
  // 女先知、间谍能看到所有人的法术
  const seer = me !== null && (isChar(s.players[me], 'prophetess') || isChar(s.players[me], 'spy'));
  const view: GameView = {
    ...structuredClone(rest),
    me,
    players: players.map((p) => ({
      ...structuredClone(p),
      spells: p.seat === me || seer || s.phase === 'over' ? structuredClone(p.spells) : [],
      spellCount: p.spells.length,
    })),
    deckCounts: Object.fromEntries(Object.entries(decks ?? {}).map(([k, v]) => [k, v.length])),
    stock: Object.fromEntries(['armoury', 'emporium', 'stables'].filter((k) => decks?.[k]).map((k) => [k, [...decks[k]].sort()])),
    advCount: adventure.length,
    spellCount: spellDeck.length,
    log: log.slice(logFrom).filter((e) => e.to === undefined || e.to === me),
    waitingFor: g.waiting.filter((_, i) => g.answers[i] === undefined).map((d) => d.seat),
    seq: g.history.length,
  };
  // 街头智者给的暗置城市牌：只有自己看得到
  for (const k of Object.keys(view.ext)) if (k.startsWith('sage') && k !== `sage${me}`) view.ext[k] = '?';
  // 飞升神祇的神赐面朝下：别人只看得到张数
  for (const k of Object.keys(view.ext)) if (k.startsWith('gifts') && k !== `gifts${me}` && Array.isArray(view.ext[k])) view.ext[k] = (view.ext[k] as unknown[]).map(() => ({ uid: 0, id: '?' }));
  // 暗置的结局：揭晓前谁都看不到
  if (!s.endingRevealed && s.phase !== 'over') { view.ending = 'hidden'; if (view.ext.baseEnding) view.ext.baseEnding = 'hidden'; }
  if (me !== null && isChar(s.players[me], 'sage')) view.peek = { adventure: adventure[adventure.length - 1], spell: spellDeck[spellDeck.length - 1] };
  if (me !== null) {
    const d = g.pendingFor(me);
    if (d) view.decision = structuredClone(d);
  }
  return view;
}
