import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION } from '../src/engine/game';
import { DEFAULT_OPTIONS } from '../src/engine/types';
import { kindOf, spaceAt } from '../src/engine/stats';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));
const newGame = (variants: string[] = [], ending = 'command') => new Game({ seed: 7, options: { ...DEFAULT_OPTIONS, packs: ['base', 'dragon'], variants, ending }, seats: seats(3), v: ENGINE_VERSION });

describe('龙规则', () => {
  it('默认用龙之国度：胜利条件改为击败龙王，内域换成龙之国度的格子', () => {
    const g = newGame();
    expect(g.s.ext.dragonOverlay).toBe('realm');
    expect(g.s.ending).toBe('dragon_overlay');
    expect(spaceAt(g.s, 'i1').kind).toBe('dr_mines');
    expect(spaceAt(g.s, 'i0').kind).toBe('plain_of_peril');
    expect((g.s.ext.dpool as string[]).length).toBe(140);
    expect(g.s.decks.varthrax).toHaveLength(56);
  });
  it('龙之塔：塔上 14 格', () => {
    const g = newGame(['dragonTower']);
    expect(g.s.ext.dragonOverlay).toBe('tower');
    for (let i = 1; i <= 14; i++) expect(g.s.spaces[`dt${i}`]).toBeDefined();
  });
  it('不用覆盖板：结局照常，可用龙的替代结局', () => {
    expect(newGame(['dragonNoOverlay']).s.ending).toBe('command');
    expect(newGame(['dragonNoOverlay'], 'end_dragon_slayers').s.ending).toBe('end_dragon_slayers');
  });
  it('重印牌后缀 _g', () => {
    expect(kindOf('wyvern_g')).toBe('wyvern');
    expect(kindOf('dragon_sleep_g')).toBe('dragon_sleep');
  });
});
