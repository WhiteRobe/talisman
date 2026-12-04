import { describe, it, expect } from 'vitest';
import type { CardDef, CharacterDef } from '../src/data/types';
import {
  FIREPROOF,
  FIRELANDS_CARDS,
  FIRELANDS_CHARACTERS,
  FIRELANDS_ENDING_REQUIRES,
  FIRELANDS_ENDING_USES_TOKENS,
  FIRELANDS_FIREPROOF,
  FIRELANDS_HIDDEN_ONLY,
  FIRELANDS_IFRIT_ENEMIES,
  FIRELANDS_INVASION_TABLE,
  FIRELANDS_NOBLE_IFRIT,
  FIRELANDS_PLACES_TERRAIN,
  FIRELANDS_REVEALED_ONLY,
  FIRELANDS_START_ANY,
  FIRELANDS_TERRAIN_KIND,
  FIRELANDS_TERRAMORPH_TABLE,
  FIRELANDS_TOKENS,
  FIRELANDS_TRINKETS,
  FIRELANDS_TRINKET_HOME,
} from '../src/data/firelands';
import { SPACES } from '../src/data/board';
import { CITY_SPACES } from '../src/data/city-board';

// 其他所有数据文件（不经过 index.ts，它可能正被别的改动编辑）
const OTHER = import.meta.glob('../src/data/*.ts', { eager: true }) as Record<string, Record<string, unknown>>;

function collect<T extends { id: string }>(pred: (x: unknown) => boolean): T[] {
  const out: T[] = [];
  for (const [path, mod] of Object.entries(OTHER)) {
    if (/\/(index|chars|firelands|firelands-chars|types)\.ts$/.test(path)) continue;
    for (const v of Object.values(mod)) if (Array.isArray(v)) for (const x of v) if (pred(x)) out.push(x as T);
  }
  return out;
}
const isCard = (x: unknown) => !!x && typeof x === 'object' && 'deck' in x && 'copies' in x;
const isChar = (x: unknown) => !!x && typeof x === 'object' && 'life' in x && 'fate' in x && 'abilities' in x;

function copies(deck: string, f: (c: CardDef) => boolean = () => true): number {
  return FIRELANDS_CARDS.filter((c) => c.deck === deck && f(c)).reduce((n, c) => n + c.copies, 0);
}
const card = (id: string) => FIRELANDS_CARDS.find((c) => c.id === id)!;

describe('firelands expansion', () => {
  it('official R4 component counts', () => {
    expect(copies('adventure')).toBe(81);
    expect(FIRELANDS_CARDS.filter((c) => c.deck === 'adventure')).toHaveLength(64);
    expect(copies('spell')).toBe(19);
    expect(FIRELANDS_CARDS.filter((c) => c.deck === 'spell')).toHaveLength(15);
    expect(copies('terrain')).toBe(19);
    expect(FIRELANDS_CARDS.filter((c) => c.deck === 'terrain')).toHaveLength(10);
    expect(copies('ending')).toBe(3);
    expect(FIRELANDS_CHARACTERS).toHaveLength(4);
    expect(FIRELANDS_TOKENS).toBe(34);
    const decks = ['adventure', 'spell', 'terrain', 'ending'];
    expect(FIRELANDS_CARDS.every((c) => decks.includes(c.deck))).toBe(true);
  });

  it('adventure deck type counts (Galakta list order)', () => {
    const n = (t: string) => copies('adventure', (c) => c.type === t);
    expect(n('event')).toBe(21);
    expect(n('enemy')).toBe(15);
    expect(n('stranger')).toBe(7);
    expect(n('magic')).toBe(13);
    expect(n('object')).toBe(10);
    expect(n('follower')).toBe(8);
    expect(n('place')).toBe(7);
    const multi = Object.fromEntries(FIRELANDS_CARDS.filter((c) => c.copies > 1).map((c) => [c.id, c.copies]));
    expect(multi).toEqual({
      flame_rift: 5, ifrit_invasion: 3, ifrit_hoard: 2, mirage: 2, restoring_rains: 2,
      ifrit_invader: 4, ifrit_raider: 3, scimitar: 2, ifrit_gold: 2, camel: 2,
      crack_the_earth: 2, extinguish: 2, restore_the_world: 2, terramorph: 2,
      terrain_ruins: 3, terrain_desert: 3, terrain_woods: 2, terrain_crags: 2, terrain_forest: 2, terrain_hills: 2, terrain_fields: 2,
    });
  });

  it('id conventions, stats, encounter numbers', () => {
    for (const c of FIRELANDS_CARDS) {
      expect(c.pack).toBe('firelands');
      expect(c.id).toMatch(/^[a-z0-9_]+$/);
      expect(c.text.length, c.id).toBeGreaterThan(0);
      expect(c.name.length, c.id).toBeGreaterThan(0);
      expect(c.text, c.id).not.toMatch(/[A-Za-z]{3,}/); // 中文文字，不混英文
      if (c.deck === 'ending') expect(c.id.startsWith('end_')).toBe(true);
      else if (c.deck === 'spell') expect(c.when, c.id).toBeTruthy();
      else if (c.deck === 'adventure') expect(c.enc, c.id).toBeGreaterThan(0);
      else expect(c.enc, c.id).toBeUndefined();
      if (c.deck === 'terrain') expect(c.id.startsWith('terrain_'), c.id).toBe(true);
      if (c.type === 'enemy') expect(c.str !== undefined || c.craft !== undefined, c.id).toBe(true);
      expect(c.price).toBeUndefined();
      expect(c.needsBoard).toBeUndefined();
    }
    // 遭遇编号：伊夫利特敌人 1、邪教徒 2；遭遇编号 1 的随从 / 地点
    for (const id of FIRELANDS_IFRIT_ENEMIES) {
      const c = card(id);
      expect([c.enc, c.sub, c.either, c.str], id).toEqual([1, 'elemental', true, c.craft]);
    }
    expect(FIRELANDS_IFRIT_ENEMIES).toHaveLength(9);
    expect([card('cultist_of_flame').enc, card('cultist_of_flame').sub, card('cultist_of_flame').str, card('cultist_of_flame').either]).toEqual([2, 'cultist', 2, undefined]);
    expect(card('old_man_of_the_sea').enc).toBe(1);
    for (const id of ['caves_of_wonder', 'wasteland']) expect(card(id).enc, id).toBe(1);
    const stats = Object.fromEntries(FIRELANDS_IFRIT_ENEMIES.map((id) => [id, card(id).str]));
    expect(stats).toEqual({ ifrit_sultan: 8, ifrit_sultana: 8, ifrit_sheikh: 6, ifrit_emir: 7, ifrit_shapeshifter: 5, ifrit_sorceress: 4, ifrit_envoy: 4, ifrit_invader: 3, ifrit_raider: 1 });
    for (const id of FIRELANDS_NOBLE_IFRIT) expect(FIRELANDS_IFRIT_ENEMIES).toContain(id);
    // 武器 / mods
    const weapons = FIRELANDS_CARDS.filter((c) => c.sub === 'weapon').map((c) => c.id).sort();
    expect(weapons).toEqual(['inferno_spear', 'scimitar', 'shamshir_of_khamsin']);
    expect(card('inferno_spear').mods).toEqual({ battle: 2 });
    expect(card('scimitar').mods).toEqual({ battle: 1 });
    expect(card('camel').mods).toEqual({ capacity: 4 });
    expect(card('loyal_vizier').mods).toEqual({ craft: 1, forbid: 'evil' });
  });

  it('fireproof and trinket keywords', () => {
    expect(FIRELANDS_FIREPROOF.sort()).toEqual([
      'bound_ifrit', 'city_in_flames', 'city_of_the_ifrit', 'devout_blacksmith', 'emerging_volcano', 'eruption', 'eternal_talisman',
      'firelands_scourge', 'flame_rift', 'ifrit_emir', 'ifrit_envoy', 'ifrit_gold', 'ifrit_hoard', 'ifrit_invader', 'ifrit_invasion',
      'ifrit_raider', 'ifrit_shapeshifter', 'ifrit_sheikh', 'ifrit_sorceress', 'ifrit_sultan', 'ifrit_sultana', 'inferno_spear',
      'lava_pools', 'magma_storm', 'marid_sultana', 'rise_of_the_phoenix', 'simurgh_feather', 'temple_in_flames',
    ]);
    expect(copies('adventure', (c) => FIRELANDS_FIREPROOF.includes(c.id))).toBe(41);
    for (const c of FIRELANDS_CARDS) expect(c.text.split(FIREPROOF).length - 1, c.id).toBeLessThanOrEqual(1);
    expect(FIRELANDS_TRINKETS.sort()).toEqual(['dousing_rod', 'seeds_of_paradise', 'suleimans_seal', 'winter_oil']);
    expect(Object.keys(FIRELANDS_TRINKET_HOME).sort()).toEqual([...FIRELANDS_TRINKETS].sort());
    const kinds = new Set(SPACES.map((s) => s.kind));
    for (const k of Object.values(FIRELANDS_TRINKET_HOME)) expect(kinds.has(k), k).toBe(true);
    // 永恒护符 = 护符文字
    const other = new Map(collect<CardDef>(isCard).map((c) => [c.id, c]));
    expect(card('eternal_talisman').text).toBe(FIREPROOF + other.get('talisman_card')!.text);
  });

  it('terrain cards copy the text of the board space they turn a space into', () => {
    const byKind = new Map(SPACES.filter((s) => s.pack === 'base').map((s) => [s.kind, s]));
    for (const [id, kind] of Object.entries(FIRELANDS_TERRAIN_KIND)) {
      const c = card(id);
      const sp = byKind.get(kind)!;
      expect(sp, kind).toBeTruthy();
      expect(sp.region === 'outer' || sp.region === 'middle', kind).toBe(true);
      expect([c.deck, c.type, c.name, c.en, c.text]).toEqual(['terrain', 'place', sp.name, sp.en, sp.text]);
    }
    expect(Object.keys(FIRELANDS_TERRAIN_KIND).sort()).toEqual(FIRELANDS_CARDS.filter((c) => c.deck === 'terrain').map((c) => c.id).sort());
    // 放地形牌的牌只用存在的地形
    const terrainKinds = new Set(Object.values(FIRELANDS_TERRAIN_KIND));
    for (const [id, ks] of Object.entries(FIRELANDS_PLACES_TERRAIN)) {
      expect(card(id), id).toBeTruthy();
      for (const k of ks) expect(terrainKinds.has(k), `${id}:${k}`).toBe(true);
    }
    expect(FIRELANDS_TERRAMORPH_TABLE).toHaveLength(6);
    expect(FIRELANDS_INVASION_TABLE).toHaveLength(6);
    const allKinds = new Set([...SPACES, ...CITY_SPACES].map((s) => s.kind));
    for (const k of FIRELANDS_INVASION_TABLE) expect(allKinds.has(k), k).toBe(true);
    for (const k of ['jail', 'town_square']) expect(allKinds.has(k), k).toBe(true);
  });

  it('endings', () => {
    for (const id of [...FIRELANDS_REVEALED_ONLY, ...FIRELANDS_HIDDEN_ONLY, ...Object.keys(FIRELANDS_ENDING_REQUIRES), ...FIRELANDS_ENDING_USES_TOKENS]) expect(card(id).deck).toBe('ending');
    expect(FIRELANDS_REVEALED_ONLY).toEqual(['end_a_hero_rises']);
    expect(FIRELANDS_HIDDEN_ONLY.sort()).toEqual(['end_crown_of_flame', 'end_spreading_flames']);
    expect(card('end_a_hero_rises').text).toContain('13');
  });

  it('reprints keep the original text', () => {
    const other = new Map(collect<CardDef>(isCard).map((c) => [c.id, c]));
    const reprints = FIRELANDS_CARDS.filter((c) => c.id.endsWith('_x'));
    expect(reprints.map((c) => c.id).sort()).toEqual(['flying_carpet_x', 'leper_x']);
    for (const r of reprints) {
      const src = other.get(r.id.slice(0, -2))!;
      expect(src, r.id).toBeTruthy();
      expect([r.en, r.text, r.name, r.type, r.enc]).toEqual([src.en, src.text, src.name, src.type, src.enc]);
      expect(r.copies).toBe(1);
      expect(r.deck).toBe('adventure');
    }
  });

  it('no id collisions with other data files', () => {
    const otherCards = new Set(collect<CardDef>(isCard).map((c) => c.id));
    const otherChars = new Set(collect<CharacterDef>(isChar).map((c) => c.id));
    expect(otherCards.size).toBeGreaterThan(100);
    const ids = FIRELANDS_CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(otherCards.has(id), id).toBe(false);
      expect(otherChars.has(id), id).toBe(false);
    }
    for (const ch of FIRELANDS_CHARACTERS) {
      expect(otherChars.has(ch.id), ch.id).toBe(false);
      expect(otherCards.has(ch.id), ch.id).toBe(false);
      expect(ids.includes(ch.id), ch.id).toBe(false);
    }
  });

  it('characters', () => {
    const main = new Map(SPACES.map((s) => [s.id, s]));
    const start: Record<string, [string, string, number, number, number, number, number]> = {
      Warlord: ['Ruins', 'evil', 4, 3, 4, 2, 3],
      Dervish: ['Oasis', 'good', 3, 2, 4, 4, 4],
      'Jin Blooded': ['City', 'neutral', 2, 4, 4, 4, 4],
      Nomad: ['Village', 'neutral', 3, 3, 4, 3, 3],
    };
    for (const ch of FIRELANDS_CHARACTERS) {
      const [sp, align, s, c, l, f, n] = start[ch.en];
      expect(ch.pack).toBe('firelands');
      expect(main.get(ch.start)!.en).toBe(sp);
      expect([ch.align, ch.str, ch.craft, ch.life, ch.fate]).toEqual([align, s, c, l, f]);
      expect(ch.abilities, ch.id).toHaveLength(n);
    }
    expect(FIRELANDS_START_ANY).toEqual({ nomad: 'outer' });
    expect(main.get(FIRELANDS_CHARACTERS.find((c) => c.id === 'nomad')!.start)!.region).toBe('outer');
    const dervish = FIRELANDS_CHARACTERS.find((c) => c.id === 'dervish')!;
    const other = new Map(collect<CardDef>(isCard).map((c) => [c.id, c]));
    for (const it of dervish.items!) expect(other.get(it)!.deck).toBe('purchase');
    expect(FIRELANDS_CHARACTERS.find((c) => c.id === 'jin_blooded')!.spells).toBe(2);
  });
});
