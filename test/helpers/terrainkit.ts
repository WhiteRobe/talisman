// 地形牌（火焰之地 / 先驱者 / 大灾变）：把地形牌放到一格上，让角色遭遇这一格
import type { Game } from '../../src/engine/game';
import type { Player } from '../../src/engine/types';
import { encounterSpace } from '../../src/engine/encounter';
import { spaceAt } from '../../src/engine/stats';
import { census, drive, fixAi, table, type Driven } from './cardkit';

export interface TerrainRun {
  g: Game;
  p: Player;
  r: Driven<void>;
  before: Record<string, number>;
  after: Record<string, number>;
  was: { lives: number; gold: number; str: number; craft: number; miss: number };
  name: string;
}

export function terrainRun(id: string, packs: string[], opts: { space?: string; setup?: (g: Game, p: Player) => void; dice?: number[]; pick?: Parameters<typeof drive>[2] } = {}): TerrainRun {
  const g = table(packs);
  fixAi(g);
  const p = g.s.players[0];
  const sp = opts.space ?? 'o3';
  const deck = (g.s.decks.terrain ??= []);
  if (deck.includes(id)) deck.splice(deck.lastIndexOf(id), 1);
  const tm = (g.s.ext.terrain ??= {}) as Record<string, string>;
  if (tm[sp]) deck.unshift(tm[sp]);
  tm[sp] = id;
  p.space = sp;
  p.fate = 0;
  if (opts.dice) {
    const q = [...opts.dice];
    g.d6 = () => (q.length ? q.shift()! : 3);
  }
  opts.setup?.(g, p);
  const name = spaceAt(g.s, sp).name;
  const before = census(g.s);
  const was = { lives: p.lives, gold: p.gold, str: p.str, craft: p.craft, miss: p.miss };
  const r = drive(g, encounterSpace(g, p), opts.pick);
  return { g, p, r, before, after: census(g.s), was, name };
}
