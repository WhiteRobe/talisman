import { describe, it, expect } from 'vitest';
import type { CardDef, CharacterDef } from '../src/data/types';
import {
  SACRED_POOL_ALIGNMENT_STR,
  SACRED_POOL_CARDS,
  SACRED_POOL_CHARACTERS,
  SACRED_POOL_ENDING_REQUIRES,
  SACRED_POOL_HIDDEN_ONLY,
  SACRED_POOL_LIVERY_PRICES,
  SACRED_POOL_REVEALED_ONLY,
  SACRED_POOL_REWARD_KEPT,
} from '../src/data/sacred_pool';
import { SPACES } from '../src/data/board';

// 其他所有数据文件（不经过 index.ts，它可能正被别的改动编辑）
const OTHER = import.meta.glob('../src/data/*.ts', { eager: true }) as Record<string, Record<string, unknown>>;

function collect<T extends { id: string }>(pred: (x: unknown) => boolean): T[] {
  const out: T[] = [];
  for (const [path, mod] of Object.entries(OTHER)) {
    if (/\/(index|chars|sacred_pool|sacred_pool-chars|types)\.ts$/.test(path)) continue;
    for (const v of Object.values(mod)) if (Array.isArray(v)) for (const x of v) if (pred(x)) out.push(x as T);
  }
  return out;
}
const isCard = (x: unknown) => !!x && typeof x === 'object' && 'deck' in x && 'copies' in x;
const isChar = (x: unknown) => !!x && typeof x === 'object' && 'life' in x && 'fate' in x && 'abilities' in x;

function copies(deck: string, f: (c: CardDef) => boolean = () => true): number {
  return SACRED_POOL_CARDS.filter((c) => c.deck === deck && f(c)).reduce((n, c) => n + c.copies, 0);
}
const kinds = (deck: string) => SACRED_POOL_CARDS.filter((c) => c.deck === deck).length;
const card = (id: string) => SACRED_POOL_CARDS.find((c) => c.id === id)!;

describe('sacred pool expansion', () => {
  it('official R4 component counts', () => {
    expect(copies('adventure')).toBe(72);
    expect(copies('spell')).toBe(16);
    expect(copies('reward')).toBe(24);
    expect(copies('stables')).toBe(12);
    expect(copies('alignment')).toBe(4);
    expect(copies('ending')).toBe(3);
    expect(SACRED_POOL_CHARACTERS).toHaveLength(4);
    // 种类数（[PL] 逐张清单）
    expect([kinds('adventure'), kinds('spell'), kinds('reward'), kinds('stables'), kinds('alignment')]).toEqual([62, 12, 24, 4, 1]);
    const decks = ['adventure', 'spell', 'reward', 'stables', 'alignment', 'ending'];
    expect(SACRED_POOL_CARDS.every((c) => decks.includes(c.deck))).toBe(true);
    expect(SACRED_POOL_CARDS.filter((c) => c.deck === 'reward').every((c) => c.copies === 1)).toBe(true);
    expect(SACRED_POOL_CARDS.filter((c) => c.deck === 'stables').every((c) => c.copies === 3)).toBe(true);
  });

  it('adventure deck type counts', () => {
    const n = (t: string) => copies('adventure', (c) => c.type === t);
    expect([n('event'), n('enemy'), n('stranger'), n('follower'), n('object'), n('magic'), n('place')]).toEqual([14, 16, 10, 10, 5, 7, 10]);
    const s = (sub: string) => copies('adventure', (c) => c.type === 'enemy' && c.sub === sub);
    expect([s('spirit'), s('cultist'), s('monster'), s('construct'), s('animal')]).toEqual([5, 5, 3, 2, 1]);
    // 力量敌人 7（遭遇编号 2）、技巧敌人 7（遭遇编号 3）、两个哨兵遭遇编号 1
    expect(copies('adventure', (c) => c.type === 'enemy' && c.enc === 2)).toBe(7);
    expect(copies('adventure', (c) => c.type === 'enemy' && c.enc === 3)).toBe(7);
    expect(SACRED_POOL_CARDS.filter((c) => c.type === 'enemy' && c.enc === 1).map((c) => c.id).sort()).toEqual(['ebony_sentinel', 'ivory_sentinel']);
    // 强制收为随从的两张遭遇编号 1
    expect([card('deathstalker').enc, card('false_prophet').enc]).toEqual([1, 1]);
    expect(card('livery_stable').copies).toBe(4);
  });

  it('id conventions, stats, helpers', () => {
    for (const c of SACRED_POOL_CARDS) {
      expect(c.pack).toBe('sacred_pool');
      expect(c.id).toMatch(/^[a-z0-9_]+$/);
      expect(c.text.length, c.id).toBeGreaterThan(0);
      expect(c.name.length, c.id).toBeGreaterThan(0);
      expect(c.needsBoard, c.id).toBeUndefined();
      // 马厩牌面没有价格（价格印在马行上）
      expect(c.price, c.id).toBeUndefined();
      if (c.deck === 'ending') expect(c.id.startsWith('end_')).toBe(true);
      else if (c.deck === 'spell') {
        expect(c.when, c.id).toBeTruthy();
        expect(c.text.startsWith(`${c.when}。`), c.id).toBe(true);
      } else if (c.deck === 'reward') {
        expect(c.id.startsWith('qr_')).toBe(true);
        expect(c.text, c.id).toMatch(/^(保留此牌|立即弃掉此牌)/);
      } else if (c.deck !== 'alignment') expect(c.enc, c.id).toBeGreaterThan(0);
      if (c.type === 'enemy') expect(c.str !== undefined || c.craft !== undefined, c.id).toBe(true);
      // 中文文字不夹英文
      expect(c.text, c.id).not.toMatch(/[A-Za-z]{3,}/);
    }
    expect(SACRED_POOL_REWARD_KEPT).toHaveLength(14);
    expect(SACRED_POOL_REWARD_KEPT).toContain('qr_might_of_giants');
    expect(card('qr_might_of_giants').mods).toEqual({ str: 1 });
    expect(card('qr_chant_of_wisdom').mods).toEqual({ craft: 1 });
    // 阵营限制
    for (const id of ['baleful_eye', 'profane_relic', 'wrathborn_wand', 'dark_theurgist']) expect(card(id).mods?.forbid, id).toBe('good');
    for (const id of ['holy_relic', 'sword_of_truth', 'guardian_angel', 'theurgist_of_light']) expect(card(id).mods?.forbid, id).toBe('evil');
    expect(card('staff_of_balance').mods).toEqual({ str: 1, craft: 1 });
    expect(SACRED_POOL_ALIGNMENT_STR.vindicator).toEqual({ good: 3, neutral: 6, evil: 9 });
    expect(card('vindicator').str).toBe(3);
    expect(card('end_demon_lord').craft).toBe(12);
    // 马行价格覆盖四种马厩牌
    const stableNames = SACRED_POOL_CARDS.filter((c) => c.deck === 'stables').map((c) => c.en).sort();
    expect(Object.keys(SACRED_POOL_LIVERY_PRICES).sort()).toEqual(stableNames);
    // 结局
    for (const id of [...SACRED_POOL_REVEALED_ONLY, ...SACRED_POOL_HIDDEN_ONLY, ...Object.keys(SACRED_POOL_ENDING_REQUIRES)]) expect(card(id).deck).toBe('ending');
    expect(SACRED_POOL_REVEALED_ONLY).toEqual(['end_sacred_pool']);
    expect(card('end_sacred_pool').text.startsWith('（明置专用）')).toBe(true);
  });

  it('reprints keep the original name and text', () => {
    const other = new Map(collect<CardDef>(isCard).map((c) => [c.id, c]));
    const reprints = SACRED_POOL_CARDS.filter((c) => c.id.endsWith('_s'));
    expect(reprints.map((c) => c.id).sort()).toEqual([
      'horse_and_cart_s', 'horse_thief_s', 'madcap_s', 'mule_s', 'neutral_alignment_s', 'pantheon_s', 'riding_horse_s', 'warhorse_s',
    ]);
    for (const r of reprints) {
      const src = other.get(r.id.slice(0, -2))!;
      expect(src, r.id).toBeTruthy();
      expect(r.en).toBe(src.en);
      expect(r.name).toBe(src.name);
      // 万神殿：城市数据是 5 版转述，这里用 R4 原文
      if (r.id !== 'pantheon_s') expect(r.text, r.id).toBe(src.text);
    }
    expect(card('mule_s').mods).toEqual({ capacity: 4 });
    expect(card('horse_and_cart_s').mods).toEqual({ capacity: 8 });
  });

  it('no id collisions with other data files', () => {
    const otherCards = new Set(collect<CardDef>(isCard).map((c) => c.id));
    const otherChars = new Set(collect<CharacterDef>(isChar).map((c) => c.id));
    expect(otherCards.size).toBeGreaterThan(100);
    const ids = SACRED_POOL_CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(otherCards.has(id), id).toBe(false);
      expect(otherChars.has(id), id).toBe(false);
    }
    for (const ch of SACRED_POOL_CHARACTERS) {
      expect(otherChars.has(ch.id), ch.id).toBe(false);
      expect(otherCards.has(ch.id), ch.id).toBe(false);
      expect(ids.includes(ch.id), ch.id).toBe(false);
    }
    expect(new Set(SACRED_POOL_CHARACTERS.map((c) => c.id)).size).toBe(4);
  });

  it('characters start on main-board spaces with valid starting gear', () => {
    const main = new Map(SPACES.map((s) => [s.id, s]));
    const start: Record<string, string> = { 'Chivalric Knight': 'Castle', Cleric: 'Chapel', 'Dread Knight': 'Graveyard', Magus: 'City' };
    const stats: Record<string, number[]> = {
      'Chivalric Knight': [3, 3, 4, 2], Cleric: [3, 4, 3, 3], 'Dread Knight': [2, 3, 4, 1], Magus: [2, 4, 4, 1],
    };
    const align: Record<string, string> = { 'Chivalric Knight': 'good', Cleric: 'good', 'Dread Knight': 'evil', Magus: 'evil' };
    for (const ch of SACRED_POOL_CHARACTERS) {
      expect(ch.pack).toBe('sacred_pool');
      expect(main.has(ch.start), ch.start).toBe(true);
      expect(main.get(ch.start)!.en).toBe(start[ch.en]);
      expect([ch.str, ch.craft, ch.life, ch.fate], ch.en).toEqual(stats[ch.en]);
      expect(ch.align).toBe(align[ch.en]);
      expect(ch.abilities.length).toBeGreaterThan(0);
      // 开局坐骑来自本扩展的马厩牌堆
      for (const it of ch.items ?? []) expect(card(it)?.deck, it).toBe('stables');
    }
    const by = (en: string) => SACRED_POOL_CHARACTERS.find((c) => c.en === en)!;
    expect(by('Chivalric Knight').items).toEqual(['riding_horse_s']);
    expect(by('Dread Knight').items).toEqual(['warhorse_s']);
    expect(by('Magus').spells).toBe(1);
    expect(by('Cleric').items).toBeUndefined();
  });
});
