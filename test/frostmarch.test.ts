import { describe, it, expect } from 'vitest';
import type { DeckId } from '../src/data/types';
import { CARDS, CARD, CHARACTERS, PACKS, SPACE } from '../src/data';
import { BASE_CARDS } from '../src/data/cards';
import { REAPER_CARDS } from '../src/data/reaper';
import { DUNGEON_CARDS } from '../src/data/dungeon';
import { FROSTMARCH_CARDS, FROSTMARCH_CHARACTERS, FROSTMARCH_REVEALED_ONLY } from '../src/data/frostmarch';

function copies(deck: string): number {
  return FROSTMARCH_CARDS.filter((c) => c.deck === (deck as DeckId)).reduce((n, c) => n + c.copies, 0);
}

describe('frostmarch expansion', () => {
  it('official component counts', () => {
    expect(copies('adventure')).toBe(84);
    expect(copies('spell')).toBe(20);
    expect(copies('quest')).toBe(24);
    expect(FROSTMARCH_CARDS.filter((c) => c.deck === 'quest')).toHaveLength(24);
    expect(copies('ending')).toBe(3);
    expect(FROSTMARCH_CHARACTERS).toHaveLength(4);
    expect(FROSTMARCH_CARDS.every((c) => ['adventure', 'spell', 'quest', 'ending'].includes(c.deck))).toBe(true);
    expect(PACKS.some((p) => p.id === 'frostmarch')).toBe(true);
  });

  it('adventure type counts', () => {
    const adv = FROSTMARCH_CARDS.filter((c) => c.deck === 'adventure');
    const n = (t: string) => adv.filter((c) => c.type === t).reduce((s, c) => s + c.copies, 0);
    expect(n('event')).toBe(7);
    expect(n('enemy')).toBe(28);
    expect(n('stranger')).toBe(8);
    expect(n('object')).toBe(19);
    expect(n('magic')).toBe(9);
    expect(n('follower')).toBe(5);
    expect(n('place')).toBe(8);
  });

  it('id conventions, timing, stats', () => {
    for (const c of FROSTMARCH_CARDS) {
      expect(c.pack).toBe('frostmarch');
      expect(c.id).toMatch(/^[a-z0-9_]+$/);
      if (c.deck === 'spell') expect(c.when).toBeTruthy();
      if (c.deck === 'adventure') expect(c.enc).toBeGreaterThan(0);
      if (c.deck === 'quest') expect(c.id.startsWith('q_fm_')).toBe(true);
      if ((c.deck as string) === 'ending') expect(c.id.startsWith('end_')).toBe(true);
      if (c.type === 'enemy') expect(c.str !== undefined || c.craft !== undefined).toBe(true);
      if (c.either) expect(c.str !== undefined && c.craft !== undefined).toBe(true);
    }
    for (const id of FROSTMARCH_REVEALED_ONLY) expect(CARD[id]).toBeDefined();
  });

  it('reprints match the original stats', () => {
    for (const [f, orig] of [['bag_of_gold_f', 'bag_of_gold'], ['two_bags_of_gold_f', 'two_bags_of_gold'], ['pack_of_wolves_f', 'pack_of_wolves']]) {
      expect(CARD[f].str).toBe(CARD[orig].str);
      expect(CARD[f].type).toBe(CARD[orig].type);
      expect(CARD[f].mods).toEqual(CARD[orig].mods);
    }
  });

  it('no id collisions; all ids unique', () => {
    const others = new Set([...BASE_CARDS, ...REAPER_CARDS, ...DUNGEON_CARDS].map((c) => c.id));
    for (const c of FROSTMARCH_CARDS) expect(others.has(c.id), c.id).toBe(false);
    const ids = CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    const chars = CHARACTERS.map((c) => c.id);
    expect(new Set(chars).size).toBe(chars.length);
  });

  it('character starts exist', () => {
    for (const ch of FROSTMARCH_CHARACTERS) expect(SPACE[ch.start], ch.id).toBeDefined();
  });
});
