// 牌堆架与棋子摆放的纯逻辑（不依赖浏览器，测试里也能用）。
import type { GameView } from '../../engine/view';
import { CARD } from '../../data';
import { alive } from '../../engine/stats';

export interface Pile { key: string; name: string; count: number; decks: string[] }

/** 牌堆架上会出现的牌堆（data-deck 的取值），按显示顺序 */
export const PILE_KEYS = ['adventure', 'spell', 'talisman', 'purchase', 'quest', 'dungeon', 'city', 'highland', 'woodland', 'harbinger', 'nether', 'dragon', 'denizen'] as const;

const DECK_ALIAS = new Set<string>([...PILE_KEYS, 'varthrax', 'cadorus', 'grilipus', 'ctalisman']);
/** 牌 id（或牌堆 id）属于牌堆架上的哪一摞；不在架上的返回 null。牌堆 id 优先（有的牌和牌堆同名） */
export function pileOf(cardOrDeck: string): string | null {
  const deck: string = DECK_ALIAS.has(cardOrDeck) ? cardOrDeck : CARD[cardOrDeck]?.deck ?? cardOrDeck;
  if (deck === 'varthrax' || deck === 'cadorus' || deck === 'grilipus') return 'dragon';
  if (deck === 'ctalisman') return 'talisman';
  return (PILE_KEYS as readonly string[]).includes(deck) ? deck : null;
}

/** 牌堆架（右栏“局势”页）上某一摞的 DOM 元素（不在架上 / 局势页没打开时为 null） */
export const deckAnchor = (key: string): HTMLElement | null =>
  typeof document === 'undefined' ? null : document.querySelector<HTMLElement>(`.deck-shelf [data-deck="${pileOf(key) ?? key}"]`);

/** 当前对局里要显示的牌堆及剩余张数 */
export function piles(view: GameView): Pile[] {
  const packs = view.options.packs;
  const dc = view.deckCounts;
  const out: Pile[] = [
    { key: 'adventure', name: '冒险', count: view.advCount, decks: ['adventure'] },
    { key: 'spell', name: '法术', count: view.spellCount, decks: ['spell'] },
    { key: 'talisman', name: '护符', count: dc.ctalisman ?? view.talismans, decks: dc.ctalisman !== undefined ? ['ctalisman'] : ['talisman'] },
    { key: 'purchase', name: '购买', count: Object.values(view.purchase ?? {}).reduce((a, b) => a + b, 0), decks: ['purchase'] },
    { key: 'quest', name: '任务', count: view.quests?.length ?? 0, decks: ['quest'] },
  ];
  if (packs.includes('dungeon')) out.push({ key: 'dungeon', name: '地下城', count: view.dungeonDeck?.length ?? 0, decks: ['dungeon'] });
  for (const [k, name] of [['city', '城市'], ['highland', '高地'], ['woodland', '林地'], ['harbinger', '先驱者'], ['nether', '冥界']] as const) {
    if (dc[k] !== undefined || (packs as string[]).includes(k)) out.push({ key: k, name, count: dc[k] ?? 0, decks: [k] });
  }
  const dragons = (['varthrax', 'cadorus', 'grilipus'] as const).filter((k) => dc[k] !== undefined);
  if (dragons.length) out.push({ key: 'dragon', name: '龙', count: dragons.reduce((a, k) => a + dc[k], 0), decks: [...dragons] });
  if (dc.denizen !== undefined) out.push({ key: 'denizen', name: '居民', count: dc.denizen, decks: ['denizen'] });
  return out;
}

/** 同一格 n 个棋子里第 k 个的偏移与缩放。圆形：1 个居中、2 个并排、3–6 个两行；
 *  立牌：3 个以内一排，4–6 个前后两排（k 小的在后排，先画，被前排挡住一点） */
export function tokenSlot(n: number, k: number, standee: boolean): { sc: number; ox: number; oy: number } {
  if (!standee) {
    const sc = n <= 2 ? 1.15 : 0.85;
    const cols = n <= 2 ? n : Math.ceil(n / 2);
    const row = n <= 2 ? 0 : Math.floor(k / cols);
    const col = n <= 2 ? k : k % cols;
    return { sc, ox: (col - (cols - 1) / 2) * 150 * sc, oy: n <= 2 ? 0 : (row - 0.5) * 150 * sc };
  }
  if (n <= 3) {
    const sc = n === 1 ? 1.1 : n === 2 ? 1 : 0.86;
    return { sc, ox: (k - (n - 1) / 2) * 112 * sc, oy: 0 };
  }
  const sc = 0.72;
  const back = Math.ceil(n / 2);
  const row = k < back ? 0 : 1;
  const inRow = row === 0 ? back : n - back;
  const col = row === 0 ? k : k - back;
  // 后排往上、稍微错开半个身位，前排往下
  return { sc, ox: (col - (inRow - 1) / 2) * 112 * sc + (row === 0 ? -20 : 20), oy: row === 0 ? -50 : 42 };
}


/** 版图上游荡的人偶：死神（收割者）、狼人（血月）、先驱者（先驱者扩展） */
export type FigureId = 'reaper' | 'werewolf' | 'harbinger';
export const FIGURE_IDS: FigureId[] = ['reaper', 'werewolf', 'harbinger'];

/** 人偶现在在哪一格（不在版图上的不返回） */
export function figuresOf(view: GameView): { id: FigureId; space: string }[] {
  const at: Record<FigureId, unknown> = { reaper: view.reaper, werewolf: view.ext.werewolf, harbinger: view.ext.harbinger };
  return FIGURE_IDS.filter((id) => typeof at[id] === 'string' && at[id]).map((id) => ({ id, space: at[id] as string }));
}

/** 格子里的一枚棋子：角色（座位号）或人偶 */
export type Occupant = { seat: number; fig?: undefined } | { fig: FigureId; seat?: undefined };

/**
 * 每一格里站着的棋子，按摆放顺序：先角色（按座位号）再人偶。人偶和角色一起参与 tokenSlot 排位，
 * 排在最后：一排时站在角色旁边，两排时站在前排，谁也不挡谁。rects 里没有的格子（不在当前版图）跳过
 */
export function spaceOccupants(view: GameView, rects: Record<string, unknown>): Map<string, Occupant[]> {
  const by = new Map<string, Occupant[]>();
  const add = (space: string, o: Occupant) => {
    if (!rects[space]) return;
    const l = by.get(space) ?? [];
    l.push(o);
    by.set(space, l);
  };
  for (const p of [...view.players].sort((a, b) => a.seat - b.seat)) if (alive(p)) add(p.space, { seat: p.seat });
  for (const f of figuresOf(view)) add(f.space, { fig: f.id });
  return by;
}
