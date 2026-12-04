import { describe, it, expect } from 'vitest';
import type { CardDef, CharacterDef } from '../src/data/types';
import {
  BLOOD_MOON_CARDS,
  BLOOD_MOON_CHARACTERS,
  BLOOD_MOON_DAY_NIGHT,
  BLOOD_MOON_ENDING_REQUIRES,
  BLOOD_MOON_FLIP_TO,
  BLOOD_MOON_HIDDEN_ONLY,
  BLOOD_MOON_LUNAR,
  BLOOD_MOON_LYCANTHROPE_ID,
  BLOOD_MOON_REVEALED_ONLY,
  DAY,
  LUNAR,
  NIGHT,
  WEREWOLF_CHART,
  WEREWOLF_START,
  WEREWOLF_STR,
} from '../src/data/blood_moon';
import { SPACES } from '../src/data/board';

// 其他所有数据文件（不经过 index.ts，它可能正被别的改动编辑）
const OTHER = import.meta.glob('../src/data/*.ts', { eager: true }) as Record<string, Record<string, unknown>>;

function collect<T extends { id: string }>(pred: (x: unknown) => boolean): T[] {
  const out: T[] = [];
  for (const [path, mod] of Object.entries(OTHER)) {
    if (/\/(index|chars|blood_moon|blood_moon-chars|types)\.ts$/.test(path)) continue;
    for (const v of Object.values(mod)) if (Array.isArray(v)) for (const x of v) if (pred(x)) out.push(x as T);
  }
  return out;
}
const isCard = (x: unknown) => !!x && typeof x === 'object' && 'deck' in x && 'copies' in x;
const isChar = (x: unknown) => !!x && typeof x === 'object' && 'life' in x && 'fate' in x && 'abilities' in x;

function copies(deck: string, f: (c: CardDef) => boolean = () => true): number {
  return BLOOD_MOON_CARDS.filter((c) => c.deck === deck && f(c)).reduce((n, c) => n + c.copies, 0);
}
const card = (id: string) => BLOOD_MOON_CARDS.find((c) => c.id === id)!;

describe('blood moon expansion', () => {
  it('official R4 component counts', () => {
    expect(copies('adventure')).toBe(111);
    expect(BLOOD_MOON_CARDS.filter((c) => c.deck === 'adventure')).toHaveLength(97);
    expect(copies('spell')).toBe(10);
    expect(BLOOD_MOON_CARDS.filter((c) => c.deck === 'spell')).toHaveLength(9);
    expect(copies('time')).toBe(1);
    expect(card(BLOOD_MOON_LYCANTHROPE_ID).copies).toBe(6);
    expect(card(BLOOD_MOON_LYCANTHROPE_ID).deck).toBe('lycanthrope');
    // 狼人规则卡与狼化牌同放在 'lycanthrope'
    expect(card('werewolf_npc').deck).toBe('lycanthrope');
    expect(copies('lycanthrope')).toBe(7);
    expect(copies('ending')).toBe(3);
    expect(BLOOD_MOON_CHARACTERS).toHaveLength(3);
    const decks = ['adventure', 'spell', 'time', 'lycanthrope', 'ending'];
    expect(BLOOD_MOON_CARDS.every((c) => decks.includes(c.deck))).toBe(true);
  });

  it('adventure deck type counts', () => {
    const n = (t: string) => copies('adventure', (c) => c.type === t);
    expect(n('event')).toBe(18);
    expect(n('enemy')).toBe(36);
    expect(n('stranger')).toBe(12);
    expect(n('object')).toBe(9);
    expect(n('magic')).toBe(12);
    expect(n('follower')).toBe(12);
    expect(n('place')).toBe(12);
    // 敌人子类型（FFG 论坛清单）
    const s = (sub: string) => copies('adventure', (c) => c.type === 'enemy' && c.sub === sub);
    expect([s('animal'), s('construct'), s('cultist'), s('dragon'), s('elemental'), s('monster'), s('spirit')]).toEqual([4, 3, 4, 4, 3, 8, 10]);
    expect(copies('adventure', (c) => c.type === 'enemy' && c.enc === 2)).toBe(18);
    expect(copies('adventure', (c) => c.type === 'enemy' && c.enc === 3)).toBe(18);
    // 多张的牌
    const multi = Object.fromEntries(BLOOD_MOON_CARDS.filter((c) => c.copies > 1).map((c) => [c.id, c.copies]));
    expect(multi).toEqual({
      direwolf: 3, harvest_horror: 3, crawling_hand: 2, wolfen: 2, lunar_witch: 2, duskwood_wraith: 2, sepulchre_spectre: 2,
      tricks_and_treats: 2, wolfsbane: 2, wooden_stake: 2, keeper_of_the_vigil: 2, treasure_trove: 2, curse_of_the_werewolf: 2,
      lycanthrope: 6,
    });
  });

  it('id conventions, stats, helpers', () => {
    for (const c of BLOOD_MOON_CARDS) {
      expect(c.pack).toBe('blood_moon');
      expect(c.id).toMatch(/^[a-z0-9_]+$/);
      expect(c.text.length, c.id).toBeGreaterThan(0);
      expect(c.name.length, c.id).toBeGreaterThan(0);
      if (c.deck === 'ending') expect(c.id.startsWith('end_')).toBe(true);
      else if (c.deck === 'spell') expect(c.when, c.id).toBeTruthy();
      else if (c.deck === 'adventure') expect(c.enc, c.id).toBeGreaterThan(0);
      else expect(c.enc, c.id).toBeUndefined();
      if (c.type === 'enemy') expect(c.str !== undefined || c.craft !== undefined, c.id).toBe(true);
      expect(c.price).toBeUndefined();
      expect(c.needsBoard).toBeUndefined();
    }
    // 地点但遭遇编号 1
    for (const id of ['boneyard', 'haunted_hamlet', 'twilight_forest', 'wall_of_fire']) expect(card(id).enc, id).toBe(1);
    // 武器 / 盔甲关键字
    const weapons = BLOOD_MOON_CARDS.filter((c) => c.sub === 'weapon').map((c) => c.id).sort();
    expect(weapons).toEqual(['doomsword', 'hammer_of_light', 'shadow_dagger', 'syphoning_sceptre', 'wooden_stake']);
    expect(card('sun_shield').sub).toBe('armour');
    expect(card('doomsword').mods).toEqual({ battle: 3 });
    expect(card('holy_water').mods?.forbid).toBe('evil');
    expect(card('champion_of_light').mods?.forbid).toBe('evil');
    expect(card('disciple_of_darkness').mods?.forbid).toBe('good');
    // 结局
    const ww = card('end_blood_moon_werewolf');
    expect([ww.str, ww.craft, ww.either]).toEqual([12, 12, true]);
    for (const id of [...BLOOD_MOON_REVEALED_ONLY, ...BLOOD_MOON_HIDDEN_ONLY, ...Object.keys(BLOOD_MOON_ENDING_REQUIRES)]) expect(card(id).deck).toBe('ending');
    expect(BLOOD_MOON_HIDDEN_ONLY.sort()).toEqual(['end_blood_moon_werewolf', 'end_horrible_black_void']);
    expect(BLOOD_MOON_ENDING_REQUIRES.end_horrible_black_void).toBeUndefined();
  });

  it('lunar events and Time Card flips', () => {
    expect(BLOOD_MOON_LUNAR).toHaveLength(16);
    for (const id of BLOOD_MOON_LUNAR) {
      const c = card(id);
      expect([c.deck, c.type, c.enc, c.copies]).toEqual(['adventure', 'event', 1, 1]);
      expect(BLOOD_MOON_FLIP_TO[id], id).toBeTruthy();
      // 翻到白天的月相事件在夜幕降临时弃掉，反之亦然
      expect(c.text.endsWith(BLOOD_MOON_FLIP_TO[id] === 'day' ? '夜幕降临时弃掉此牌。' : '白昼来临时弃掉此牌。'), id).toBe(true);
    }
    const sides = BLOOD_MOON_LUNAR.map((id) => BLOOD_MOON_FLIP_TO[id]);
    expect(sides.filter((x) => x === 'day')).toHaveLength(8);
    expect(sides.filter((x) => x === 'night')).toHaveLength(8);
    // 非事件的翻面牌
    expect(Object.keys(BLOOD_MOON_FLIP_TO).filter((id) => !BLOOD_MOON_LUNAR.includes(id)).sort()).toEqual([
      'eventide_invoker', 'herald_of_the_dawn', 'keeper_of_the_vigil', 'torchbearer',
    ]);
    expect(BLOOD_MOON_FLIP_TO.eventide_invoker).toBe('night');
    expect(BLOOD_MOON_FLIP_TO.herald_of_the_dawn).toBe('day');
    expect(card('growing_suspicions').text.startsWith(LUNAR)).toBe(false);
  });

  it('day / night text: at most one of each prefix, after the common text, in card order', () => {
    expect(BLOOD_MOON_DAY_NIGHT).toHaveLength(29);
    for (const id of BLOOD_MOON_DAY_NIGHT) {
      const t = card(id).text;
      expect(t.split(DAY).length - 1, id).toBeLessThanOrEqual(1);
      expect(t.split(NIGHT).length - 1, id).toBeLessThanOrEqual(1);
      // 前缀之后不再出现普通文字：从第一个前缀开始，文字只由 ☼ / ☾ 段组成
      const first = Math.min(...[t.indexOf(DAY), t.indexOf(NIGHT)].filter((i) => i >= 0));
      expect(t.slice(first), id).toMatch(/^((☼白天：|☾夜晚：)[^☼☾]+)+$/);
    }
    const both = ['burial_rites', 'champion_of_light', 'disciple_of_darkness', 'fallen_adventurer', 'night_carriage', 'sacred_ground', 'twilight_forest', 'wolf_slayer', 'haunted_hamlet', 'gypsy_caravan', 'city_of_the_shadows', 'time_card'];
    for (const id of both) {
      expect(card(id).text, id).toContain(DAY);
      expect(card(id).text, id).toContain(NIGHT);
    }
    // 卡面顺序：夜晚在前的几张
    const nightFirst = (id: string) => card(id).text.indexOf(NIGHT) < card(id).text.indexOf(DAY);
    for (const id of ['disciple_of_darkness', 'fallen_adventurer']) expect(nightFirst(id), id).toBe(true);
    for (const id of ['burial_rites', 'champion_of_light', 'night_carriage', 'sacred_ground', 'twilight_forest', 'wolf_slayer', 'time_card']) expect(nightFirst(id), id).toBe(false);
    // 只有夜晚 / 只有白天
    for (const id of ['lunar_witch', 'lurking_horror', 'night_gaunt_blood_moon', 'duskwood_wraith', 'night_stalker', 'nightshroud', 'witchs_broom', 'shadow_dagger', 'feral_hunger', 'dawn_bringer', 'lycanthrope', 'werewolf_npc']) {
      expect(card(id).text, id).toContain(NIGHT);
      expect(card(id).text, id).not.toContain(DAY);
    }
    for (const id of ['umbral_drake', 'hammer_of_light', 'sun_shield', 'benediction', 'exorcise']) {
      expect(card(id).text, id).toContain(DAY);
      expect(card(id).text, id).not.toContain(NIGHT);
    }
  });

  it('werewolf chart and lycanthropes', () => {
    expect(WEREWOLF_CHART).toHaveLength(6);
    expect(WEREWOLF_CHART[0]).toContain('狼化者');
    expect(WEREWOLF_CHART[3]).toContain(String(WEREWOLF_STR));
    expect(WEREWOLF_STR).toBe(8);
    expect(SPACES.find((s) => s.id === WEREWOLF_START)!.en).toBe('Forest');
    for (const line of WEREWOLF_CHART) expect(card('werewolf_npc').text).toContain(line.replace(/。$/, ''));
    // 提到狼人表 / 狼化者的牌
    const chart = BLOOD_MOON_CARDS.filter((c) => c.text.includes('狼人表')).map((c) => c.id).sort();
    for (const id of ['midnight_howl', 'wolfen', 'city_of_the_shadows', 'wolfwood', 'wolfsbane', 'curse_of_the_werewolf', 'end_blood_moon_werewolf']) expect(chart, id).toContain(id);
    for (const id of ['direwolf', 'growing_suspicions', 'peasant_mob', 'wolf_slayer', 'curse_of_the_werewolf']) expect(card(id).text, id).toContain('狼化者');
  });

  it('reprints keep the original text; same-name cards with different effects get their own id', () => {
    const other = new Map(collect<CardDef>(isCard).map((c) => [c.id, c]));
    const reprints = BLOOD_MOON_CARDS.filter((c) => c.id.endsWith('_b'));
    expect(reprints.map((c) => c.id).sort()).toEqual(['cauldron_crone_b', 'mummy_b', 'vampire_bats_b']);
    for (const r of reprints) {
      const src = other.get(r.id.slice(0, -2))!;
      expect(src, r.id).toBeTruthy();
      expect(r.en).toBe(src.en);
      expect(r.text).toBe(src.text);
      expect(r.copies).toBe(1);
      expect(r.deck).toBe('adventure');
    }
    expect(other.get('night_gaunt')!.en).toBe(card('night_gaunt_blood_moon').en);
    expect(other.get('vampire_prince')!.en).toBe(card('vampire_prince_blood_moon').en);
    expect(card('night_gaunt_blood_moon').text).not.toBe(other.get('night_gaunt')!.text);
  });

  it('no id collisions with other data files', () => {
    const otherCards = new Set(collect<CardDef>(isCard).map((c) => c.id));
    const otherChars = new Set(collect<CharacterDef>(isChar).map((c) => c.id));
    expect(otherCards.size).toBeGreaterThan(100);
    const ids = BLOOD_MOON_CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(otherCards.has(id), id).toBe(false);
      expect(otherChars.has(id), id).toBe(false);
    }
    for (const ch of BLOOD_MOON_CHARACTERS) {
      expect(otherChars.has(ch.id), ch.id).toBe(false);
      expect(otherCards.has(ch.id), ch.id).toBe(false);
      expect(ids.includes(ch.id), ch.id).toBe(false);
    }
  });

  it('characters start on main-board spaces', () => {
    const main = new Map(SPACES.map((s) => [s.id, s]));
    const start: Record<string, [string, string, number, number, number, number]> = {
      Doomsayer: ['City', 'neutral', 3, 4, 4, 3],
      'Grave Robber': ['Graveyard', 'evil', 2, 4, 4, 3],
      'Vampire Hunter': ['Chapel', 'good', 3, 3, 4, 2],
    };
    for (const ch of BLOOD_MOON_CHARACTERS) {
      const [sp, align, s, c, l, f] = start[ch.en];
      expect(ch.pack).toBe('blood_moon');
      expect(main.get(ch.start)!.en).toBe(sp);
      expect([ch.align, ch.str, ch.craft, ch.life, ch.fate]).toEqual([align, s, c, l, f]);
      expect(ch.abilities).toHaveLength(3);
    }
  });
});
