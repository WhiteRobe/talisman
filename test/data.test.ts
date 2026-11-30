import { describe, it, expect } from 'vitest';
import type { DeckId } from '../src/data/types';
import { CARD, CHARACTER, SPACES as ALL_SPACES, SPACE, OUTER, MIDDLE, INNER, RAFT_OPPOSITE, INNER_PATHS, BRIDGE, PORTAL, PLAIN, VALLEY } from '../src/data';
const SPACES = ALL_SPACES.filter((s) => s.pack === 'base');
import { BASE_CARDS as CARDS, BASE_CHARACTERS as CHARACTERS } from '../src/data';

function copies(deck: DeckId): number {
  return CARDS.filter((c) => c.deck === deck).reduce((n, c) => n + c.copies, 0);
}

describe('cards', () => {
  it('deck sizes match the base game', () => {
    expect(copies('adventure')).toBe(104);
    expect(copies('spell')).toBe(24);
    expect(copies('purchase')).toBe(28);
    expect(copies('talisman')).toBe(4);
  });

  it('kind counts', () => {
    expect(CARDS.filter((c) => c.deck === 'adventure')).toHaveLength(81);
    expect(CARDS.filter((c) => c.deck === 'spell')).toHaveLength(17);
    expect(CARDS.filter((c) => c.deck === 'purchase')).toHaveLength(8);
  });

  it('ids are unique and map is complete', () => {
    const ids = CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => CARD[id])).toBe(true);
  });

  it('enemies have stats, spells have timing', () => {
    for (const c of CARDS) {
      if (c.type === 'enemy') {
        if (c.sub === 'spirit') expect(c.craft).toBeGreaterThan(0);
        else expect(c.str).toBeGreaterThan(0);
      }
      if (c.deck === 'spell') expect(c.when).toBeTruthy();
      else expect(c.enc).toBeGreaterThan(0);
    }
  });
});

describe('characters', () => {
  it('has 14 unique characters', () => {
    expect(CHARACTERS).toHaveLength(14);
    expect(CHARACTERS.every((c) => CHARACTER[c.id])).toBe(true);
  });

  it('every start space exists in the outer region', () => {
    for (const ch of CHARACTERS) {
      expect(SPACE[ch.start], ch.id).toBeDefined();
      expect(SPACE[ch.start].region).toBe('outer');
    }
  });
});

describe('board', () => {
  it('has 49 spaces with unique ids', () => {
    expect(SPACES).toHaveLength(49);
    const ids = SPACES.map((s) => s.id);
    expect(new Set(ids).size).toBe(49);
  });

  it('region sizes', () => {
    expect(OUTER).toHaveLength(24);
    expect(MIDDLE).toHaveLength(16);
    expect(INNER).toHaveLength(8);
    expect(SPACES.filter((s) => s.region === 'outer')).toHaveLength(24);
    expect(SPACES.filter((s) => s.region === 'middle')).toHaveLength(16);
    expect(SPACES.filter((s) => s.region === 'inner')).toHaveLength(8);
    expect(SPACES.filter((s) => s.region === 'crown')).toHaveLength(1);
  });

  it('grid coordinates are unique and within 7x7', () => {
    const keys = SPACES.map((s) => `${s.gx},${s.gy}`);
    expect(new Set(keys).size).toBe(49);
    for (const s of SPACES) {
      expect(s.gx).toBeGreaterThanOrEqual(0);
      expect(s.gx).toBeLessThanOrEqual(6);
      expect(s.gy).toBeGreaterThanOrEqual(0);
      expect(s.gy).toBeLessThanOrEqual(6);
    }
  });

  it('special spaces', () => {
    expect(SPACE[BRIDGE.outer].kind).toBe('sentinel');
    expect(SPACE[BRIDGE.middle].kind).toBe('hills');
    expect(SPACE[PORTAL].kind).toBe('portal');
    expect(SPACE[PLAIN].kind).toBe('plain_of_peril');
    expect(SPACE[VALLEY].kind).toBe('valley_of_fire');
    for (const p of INNER_PATHS) {
      expect(p[0]).toBe(PLAIN);
      expect(p[p.length - 1]).toBe(VALLEY);
    }
  });

  it('RAFT_OPPOSITE is symmetric and covers outer + middle', () => {
    for (const id of [...OUTER, ...MIDDLE]) {
      expect(RAFT_OPPOSITE[id]?.length, id).toBeGreaterThan(0);
    }
    for (const [from, tos] of Object.entries(RAFT_OPPOSITE)) {
      for (const to of tos) {
        expect(SPACE[to]).toBeDefined();
        expect(SPACE[to].region).not.toBe(SPACE[from].region);
        expect(RAFT_OPPOSITE[to], `${to} -> ${from}`).toContain(from);
      }
    }
  });
});
