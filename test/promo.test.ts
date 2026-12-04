import { describe, it, expect } from 'vitest';
import type { CardDef } from '../src/data/types';
import {
  CROWN_OF_COMMAND_HIT_ON,
  INSTRUCTOR_PRICE,
  PROMO_CARDS,
  PROMO_ENDING_REQUIRES,
  PROMO_HIDDEN_ONLY,
  PROMO_REVEALED_ONLY,
  PROMO_VARIABLE_STAT,
} from '../src/data/promo';

const OTHER = import.meta.glob('../src/data/*.ts', { eager: true }) as Record<string, Record<string, unknown>>;
function collect<T>(pred: (x: unknown) => boolean): T[] {
  const out: T[] = [];
  for (const [path, mod] of Object.entries(OTHER)) {
    if (/\/(index|chars|promo|promo-chars|types)\.ts$/.test(path)) continue;
    for (const v of Object.values(mod)) if (Array.isArray(v)) for (const x of v) if (pred(x)) out.push(x as T);
  }
  return out;
}
const isCard = (x: unknown) => !!x && typeof x === 'object' && 'deck' in x && 'copies' in x;
const isChar = (x: unknown) => !!x && typeof x === 'object' && 'life' in x && 'fate' in x && 'abilities' in x;
const card = (id: string) => PROMO_CARDS.find((x) => x.id === id)!;

describe('promo cards', () => {
  it('2 adventure cards + 2 alternative endings', () => {
    expect(PROMO_CARDS.map((c) => [c.id, c.deck, c.type, c.en])).toEqual([
      ['instructor', 'adventure', 'stranger', 'Instructor'],
      ['doppelganger', 'adventure', 'enemy', 'Doppelganger'],
      ['end_crown_of_command', 'ending', 'event', 'Crown of Command'],
      ['end_danse_macabre', 'ending', 'event', 'Danse Macabre'],
    ]);
    for (const c of PROMO_CARDS) {
      expect([c.pack, c.copies], c.id).toEqual(['promo', 1]);
      expect(c.id.startsWith('end_'), c.id).toBe(c.deck === 'ending');
      expect(c.enc === undefined, c.id).toBe(c.deck === 'ending');
    }
    expect([card('instructor').enc, card('doppelganger').enc, card('doppelganger').sub, card('doppelganger').str]).toEqual([4, 2, 'monster', 0]);
    expect(card('instructor').text).toContain(`每支付 ${INSTRUCTOR_PRICE} 金币`);
    expect(card('end_crown_of_command').text).toContain('掷出 4、5 或 6');
    expect(CROWN_OF_COMMAND_HIT_ON).toEqual([4, 5, 6]);
    expect(Object.keys(PROMO_VARIABLE_STAT)).toEqual(['doppelganger']);
    expect([PROMO_REVEALED_ONLY, PROMO_HIDDEN_ONLY]).toEqual([[], []]);
    expect(PROMO_ENDING_REQUIRES.end_danse_macabre).toEqual(['reaper']);
  });

  it('doppelganger mirrors the Mimic / Nightmare wording', () => {
    const mimic = collect<CardDef>(isCard).find((c) => c.id === 'mimic')!;
    expect(card('doppelganger').text).toBe(mimic.text.replace(/拟形怪/g, '二重身'));
  });

  it('no id collisions with other data files', () => {
    const others = collect<CardDef>(isCard);
    const ids = new Set(others.map((c) => c.id));
    const chars = new Set(collect<{ id: string }>(isChar).map((c) => c.id));
    const en = new Set(others.map((c) => c.en));
    for (const c of PROMO_CARDS) {
      expect(ids.has(c.id), c.id).toBe(false);
      expect(chars.has(c.id), c.id).toBe(false);
      expect(en.has(c.en), c.en).toBe(false);
    }
  });
});
