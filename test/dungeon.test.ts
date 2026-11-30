import { describe, it, expect } from 'vitest';
import type { DeckId } from '../src/data/types';
import { CARDS, CARD, CHARACTERS, PACKS, SPACE } from '../src/data';
import { BASE_CARDS } from '../src/data/cards';
import { REAPER_CARDS } from '../src/data/reaper';
import { DUNGEON_CARDS, DUNGEON_CHARACTERS } from '../src/data/dungeon';

function copies(deck: DeckId): number {
  return DUNGEON_CARDS.filter((c) => c.deck === deck).reduce((n, c) => n + c.copies, 0);
}

describe('dungeon expansion', () => {
  it('deck sizes', () => {
    expect(copies('dungeon')).toBe(128);
    expect(copies('treasure')).toBe(10);
    expect(DUNGEON_CARDS.filter((c) => c.deck === 'treasure')).toHaveLength(10);
    expect(copies('spell')).toBe(20);
    expect(DUNGEON_CARDS.filter((c) => c.deck === 'spell')).toHaveLength(12);
    const adv = DUNGEON_CARDS.filter((c) => c.deck === 'adventure');
    expect(adv.reduce((n, c) => n + c.copies, 0)).toBe(10);
    expect(adv.every((c) => c.needsBoard === 'dungeon')).toBe(true);
    expect(DUNGEON_CHARACTERS).toHaveLength(5);
    expect(PACKS.some((p) => p.id === 'dungeon')).toBe(true);
  });

  it('dungeon deck type counts', () => {
    const dk = DUNGEON_CARDS.filter((c) => c.deck === 'dungeon');
    const n = (f: (c: (typeof dk)[number]) => boolean) => dk.filter(f).reduce((s, c) => s + c.copies, 0);
    expect(n((c) => c.type === 'event')).toBe(7);
    expect(n((c) => c.type === 'enemy')).toBe(80);
    expect(n((c) => c.type === 'stranger')).toBe(5);
    expect(n((c) => c.type === 'follower')).toBe(6);
    expect(n((c) => c.type === 'object' || c.type === 'magic')).toBe(25);
    expect(n((c) => c.type === 'place')).toBe(5);
    expect(n((c) => c.sub === 'construct')).toBe(7);
    expect(n((c) => c.sub === 'cultist')).toBe(8);
  });

  it('all cards tagged dungeon, spells have timing, enemies have stats', () => {
    for (const c of DUNGEON_CARDS) {
      expect(c.pack).toBe('dungeon');
      if (c.deck === 'spell') expect(c.when).toBeTruthy();
      else expect(c.enc).toBeGreaterThan(0);
      if (c.type === 'enemy') expect(c.str !== undefined || c.craft !== undefined).toBe(true);
    }
  });

  it('no id collisions with base / reaper content, all card ids unique', () => {
    const others = new Set([...BASE_CARDS, ...REAPER_CARDS].map((c) => c.id));
    for (const c of DUNGEON_CARDS) expect(others.has(c.id), c.id).toBe(false);
    const ids = CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => CARD[id])).toBe(true);
    const chars = CHARACTERS.map((c) => c.id);
    expect(new Set(chars).size).toBe(chars.length);
  });

  it('cards reconstructed earlier now follow the Polish R4 text', () => {
    for (const c of DUNGEON_CARDS) expect(c.text, c.id).not.toContain('复刻推断');
    expect(CARD.colossal_ogre.str).toBe(8);
    expect(CARD.soulbinder.craft).toBe(2);
    expect(CARD.blight_haunt.craft).toBe(5);
    expect(CARD.rune_dancer.craft).toBe(6);
    expect(CARD.vampire_bats.craft).toBe(2);
    expect(CARD.spirit_of_vengeance.craft).toBe(3);
    expect(CARD.black_elf.enc).toBe(3);
    expect(CARD.oaths_of_vengeance.en).toBe('Oaths of Vengeance');
    expect(CARD.shield_of_faith.sub).toBe('armour');
    expect(CARD.crystal_of_power.mods).toEqual({ psychic: 2 });
    expect(CARD.book_of_diablerie.mods).toEqual({ forbid: 'good', craft: 2 });
  });

  it('character starts and items exist', () => {
    for (const ch of DUNGEON_CHARACTERS) {
      expect(SPACE[ch.start]).toBeDefined();
      for (const it of ch.items ?? []) expect(CARD[it]).toBeDefined();
    }
  });
});
