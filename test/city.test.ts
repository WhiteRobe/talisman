import { describe, it, expect } from 'vitest';
import type { CardDef, CharacterDef, SpaceDef } from '../src/data/types';
import { CITY_CARDS, CITY_CHARACTERS, CITY_PRICES, CITY_REVEALED_ONLY, type CityCardDef } from '../src/data/city';
import {
  CITY,
  CITY_GATE,
  CITY_ENTRANCE,
  CITY_JAIL,
  CITY_NEXT,
  CITY_PREV,
  CITY_SHOP_DECK,
  CITY_SHOP_STREET,
  CITY_STREETS,
  CITY_WHARF,
} from '../src/data/city-board';
import { SPACES } from '../src/data/board';

// 其他所有数据文件（不经过 index.ts，它可能正被别的改动编辑）
const OTHER = import.meta.glob('../src/data/*.ts', { eager: true }) as Record<string, Record<string, unknown>>;

function collect<T extends { id: string }>(pred: (x: unknown) => boolean): T[] {
  const out: T[] = [];
  for (const [path, mod] of Object.entries(OTHER)) {
    if (/\/(index|chars|city|city-chars|city-board|types)\.ts$/.test(path)) continue;
    for (const v of Object.values(mod)) if (Array.isArray(v)) for (const x of v) if (pred(x)) out.push(x as T);
  }
  return out;
}
const isCard = (x: unknown) => !!x && typeof x === 'object' && 'deck' in x && 'copies' in x;
const isChar = (x: unknown) => !!x && typeof x === 'object' && 'life' in x && 'fate' in x && 'abilities' in x;
const isSpace = (x: unknown) => !!x && typeof x === 'object' && 'region' in x && 'kind' in x;

function copies(deck: string, f: (c: CardDef) => boolean = () => true): number {
  return CITY_CARDS.filter((c) => (c.deck as string) === deck && f(c)).reduce((n, c) => n + c.copies, 0);
}

describe('city expansion', () => {
  it('official R4 component counts', () => {
    expect(copies('city')).toBe(82);
    expect(copies('armoury')).toBe(12);
    expect(copies('pet')).toBe(12);
    expect(copies('emporium')).toBe(16);
    expect(copies('potion')).toBe(16);
    expect(copies('stables')).toBe(8);
    expect(copies('wanted')).toBe(18);
    expect(copies('alignment')).toBe(4);
    expect(copies('ending')).toBe(3);
    expect(CITY_CHARACTERS).toHaveLength(6);
    const decks = ['city', 'armoury', 'pet', 'emporium', 'potion', 'stables', 'wanted', 'alignment', 'ending'];
    expect(CITY_CARDS.every((c) => decks.includes(c.deck as string))).toBe(true);
  });

  it('city deck type counts', () => {
    const n = (t: string) => copies('city', (c) => c.type === t);
    expect(n('event')).toBe(16);
    expect(n('enemy')).toBe(18);
    expect(n('stranger')).toBe(16);
    expect(n('follower')).toBe(10);
    expect(n('object')).toBe(5);
    expect(n('magic')).toBe(1);
    expect(n('place')).toBe(16);
  });

  it('id conventions, stats, prices', () => {
    for (const c of CITY_CARDS) {
      expect(c.pack).toBe('city');
      expect(c.id).toMatch(/^[a-z0-9_]+$/);
      expect(c.text.length).toBeGreaterThan(0);
      if ((c.deck as string) === 'ending') expect(c.id.startsWith('end_')).toBe(true);
      else if ((c.deck as string) !== 'alignment') expect(c.enc).toBeGreaterThan(0);
      if (c.type === 'enemy') expect(c.str !== undefined || c.craft !== undefined).toBe(true);
    }
    for (const id of CITY_REVEALED_ONLY) expect(CITY_CARDS.some((c) => c.id === id)).toBe(true);
    // 军械库 / 魔法商行 / 马厩的牌都有价格，1–6 金币
    for (const c of CITY_CARDS as CityCardDef[]) {
      if (['armoury', 'emporium', 'stables'].includes(c.deck as string)) {
        expect(c.price, c.id).toBeGreaterThanOrEqual(1);
        expect(c.price!).toBeLessThanOrEqual(6);
        expect(c.text.startsWith(`售价 ${c.price} 金币`)).toBe(true);
      }
    }
    expect(CITY_PRICES.full_plate).toBe(6);
    expect(CITY_PRICES.horse_and_cart_c).toBe(5);
  });

  it('no id collisions with other data files', () => {
    const otherCards = new Set(collect<CardDef>(isCard).map((c) => c.id));
    expect(otherCards.size).toBeGreaterThan(100);
    const ids = CITY_CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(otherCards.has(id), id).toBe(false);

    const otherChars = new Set(collect<CharacterDef>(isChar).map((c) => c.id));
    for (const ch of CITY_CHARACTERS) expect(otherChars.has(ch.id), ch.id).toBe(false);
    expect(new Set(CITY_CHARACTERS.map((c) => c.id)).size).toBe(6);

    const otherSpaces = new Set(collect<SpaceDef>(isSpace).filter((s) => s.pack !== 'city').map((s) => s.id));
    for (const s of CITY) expect(otherSpaces.has(s.id), s.id).toBe(false);
  });

  it('characters start on main-board spaces', () => {
    const main = new Set(SPACES.map((s) => s.id));
    for (const ch of CITY_CHARACTERS) {
      expect(ch.pack).toBe('city');
      expect(main.has(ch.start), ch.start).toBe(true);
    }
  });

  it('board: 30 spaces, 18-street one-way loop, shops attached to streets', () => {
    expect(CITY).toHaveLength(30);
    expect(CITY.map((s) => s.id)).toEqual(Array.from({ length: 30 }, (_, i) => `c${i + 1}`));
    expect(CITY.every((s) => (s.region as string) === 'city' && s.pack === 'city' && s.name && s.text)).toBe(true);
    expect(CITY_GATE).toBe('o12');
    expect(CITY_ENTRANCE).toBe('c1');
    expect(CITY.find((s) => s.id === CITY_ENTRANCE)!.kind).toBe('city_gate');
    expect(CITY.find((s) => s.id === CITY_JAIL)!.kind).toBe('jail');
    expect(CITY.find((s) => s.id === CITY_WHARF)!.kind).toBe('wharf');

    expect(CITY_STREETS).toHaveLength(18);
    let at = CITY_ENTRANCE;
    const seen = new Set<string>();
    for (let i = 0; i < 18; i++) {
      seen.add(at);
      expect(CITY_PREV[CITY_NEXT[at]]).toBe(at);
      at = CITY_NEXT[at];
    }
    expect(at).toBe(CITY_ENTRANCE);
    expect(seen.size).toBe(18);

    const shops = Object.keys(CITY_SHOP_STREET);
    expect(shops).toHaveLength(11);
    for (const [shop, street] of Object.entries(CITY_SHOP_STREET)) {
      expect(CITY_STREETS.includes(shop)).toBe(false);
      expect(CITY_STREETS.includes(street)).toBe(true);
      // 网格上相邻
      const a = CITY.find((s) => s.id === shop)!;
      const b = CITY.find((s) => s.id === street)!;
      expect(Math.abs(a.gx - b.gx) + Math.abs(a.gy - b.gy)).toBe(1);
    }
    for (let i = 0; i < 18; i++) {
      const a = CITY.find((s) => s.id === CITY_STREETS[i])!;
      const b = CITY.find((s) => s.id === CITY_NEXT[CITY_STREETS[i]])!;
      expect(Math.abs(a.gx - b.gx) + Math.abs(a.gy - b.gy)).toBe(1);
    }
    for (const deck of Object.values(CITY_SHOP_DECK)) expect(copies(deck)).toBeGreaterThan(0);
    // Tinkerer 示例（规则书第 7 页）：从贵族街掷 2 可到学院、药剂店或元素大道
    const id = (en: string) => CITY.find((s) => s.en === en)!.id;
    expect(CITY_NEXT[CITY_NEXT[id('Noble Street')]]).toBe(id('Elemental Avenue'));
    expect(CITY_SHOP_STREET[id('Academy')]).toBe(id('Noble Street'));
    expect(CITY_SHOP_STREET[id('Apothecary')]).toBe(CITY_NEXT[id('Noble Street')]);
    expect(CITY_PREV[id('Noble Street')]).toBe(id('Sanctuary Square'));
    // Tavern Maid 示例：演说者之角紧挨在城门之前；Bounty Hunter 示例：皇家巷是城门后第 2 格
    expect(CITY_NEXT[id("Speakers' Corner")]).toBe(CITY_ENTRANCE);
    expect(CITY_NEXT[CITY_NEXT[CITY_ENTRANCE]]).toBe(id('Royal Lane'));
  });
});
