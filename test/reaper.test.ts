import { describe, it, expect } from 'vitest';
import type { DeckId } from '../src/data/types';
import { BASE_CARDS as CARDS } from '../src/data/cards';
import { BASE_CHARACTERS as CHARACTERS } from '../src/data/characters';
import { SPACE } from '../src/data/board';
import { REAPER_CARDS, REAPER_CHARACTERS, GRIM_REAPER_TABLE } from '../src/data/reaper';

function copies(deck: DeckId): number {
  return REAPER_CARDS.filter((c) => c.deck === deck).reduce((n, c) => n + c.copies, 0);
}

describe('reaper expansion', () => {
  it('deck sizes', () => {
    expect(copies('adventure')).toBe(90);
    expect(copies('spell')).toBe(26);
    expect(copies('quest')).toBe(12);
    expect(REAPER_CARDS.filter((c) => c.deck === 'quest')).toHaveLength(12);
    expect(REAPER_CHARACTERS).toHaveLength(4);
    expect(GRIM_REAPER_TABLE).toHaveLength(7);
  });

  it('all cards tagged reaper, spells have timing, enemies have stats', () => {
    for (const c of REAPER_CARDS) {
      expect(c.pack).toBe('reaper');
      if (c.deck === 'spell') expect(c.when).toBeTruthy();
      if (c.type === 'enemy') expect(c.str !== undefined || c.craft !== undefined).toBe(true);
      if (c.either) expect(c.str !== undefined && c.craft !== undefined).toBe(true);
    }
  });

  it('no id collisions with base content', () => {
    const ids = [...CARDS, ...REAPER_CARDS].map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    const chars = [...CHARACTERS, ...REAPER_CHARACTERS].map((c) => c.id);
    expect(new Set(chars).size).toBe(chars.length);
  });

  it('character starts and items exist', () => {
    const base = new Set(CARDS.map((c) => c.id));
    for (const ch of REAPER_CHARACTERS) {
      expect(SPACE[ch.start]).toBeDefined();
      for (const it of ch.items ?? []) expect(base.has(it)).toBe(true);
    }
  });
});
