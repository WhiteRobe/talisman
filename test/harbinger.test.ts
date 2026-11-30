import { describe, it, expect } from 'vitest';
import type { CardDef, CharacterDef } from '../src/data/types';
import {
  ARMAGEDDON_CROWN_CHART,
  ASCENDANT_DIVINE_GIFTS,
  BEAST_CROWN_COST,
  CIVILIZATION_FALLS_SPACES,
  CURSED,
  END_OF_DAYS_BEAST,
  END_OF_DAYS_SET_ASIDE,
  END_OF_DAYS_SPACES,
  HARBINGER_CARDS,
  HARBINGER_CHARACTERS,
  HARBINGER_CHART,
  HARBINGER_CURSED,
  HARBINGER_ENDING_REQUIRES,
  HARBINGER_EVENT_TERRAIN,
  HARBINGER_HIDDEN_ONLY,
  HARBINGER_OMEN_SETS,
  HARBINGER_OMEN_SET_NAMES,
  HARBINGER_OMEN_STACK_SIZE,
  HARBINGER_REVEALED_ONLY,
  HARBINGER_SHEET_ID,
  HARBINGER_STAT_FROM,
  HARBINGER_STR_CRAFT,
  HARBINGER_SUBTYPE,
  HARBINGER_TERRAIN,
  HARBINGER_TERRAIN_KIND,
  RISE_OF_THE_DEAD_SPACE,
} from '../src/data/harbinger';
import { SPACES } from '../src/data/board';

// 其他所有数据文件（不经过 index.ts，它可能正被别的改动编辑）
const OTHER = import.meta.glob('../src/data/*.ts', { eager: true }) as Record<string, Record<string, unknown>>;

function collect<T extends { id: string }>(pred: (x: unknown) => boolean): T[] {
  const out: T[] = [];
  for (const [path, mod] of Object.entries(OTHER)) {
    if (/\/(index|harbinger|types)\.ts$/.test(path)) continue;
    for (const v of Object.values(mod)) if (Array.isArray(v)) for (const x of v) if (pred(x)) out.push(x as T);
  }
  return out;
}
const isCard = (x: unknown) => !!x && typeof x === 'object' && 'deck' in x && 'copies' in x;
const isChar = (x: unknown) => !!x && typeof x === 'object' && 'life' in x && 'fate' in x && 'abilities' in x;

function copies(deck: string, f: (c: CardDef) => boolean = () => true): number {
  return HARBINGER_CARDS.filter((c) => c.deck === deck && f(c)).reduce((n, c) => n + c.copies, 0);
}
const card = (id: string) => {
  const c = HARBINGER_CARDS.find((x) => x.id === id);
  if (!c) throw new Error(`no card ${id}`);
  return c;
};
const spaceEn = (id: string) => SPACES.find((s) => s.id === id)!.en;

describe('harbinger expansion', () => {
  it('official R4 component counts', () => {
    expect(copies('harbinger')).toBe(75);
    expect(HARBINGER_CARDS.filter((c) => c.deck === 'harbinger')).toHaveLength(64);
    expect(copies('spell')).toBe(10);
    expect(HARBINGER_CARDS.filter((c) => c.deck === 'spell')).toHaveLength(5);
    // 32 张预兆 + 先驱者卡
    expect(copies('omen', (c) => c.id !== HARBINGER_SHEET_ID)).toBe(32);
    expect(card(HARBINGER_SHEET_ID).deck).toBe('omen');
    expect(copies('terrain')).toBe(10);
    expect(copies('ending')).toBe(2);
    expect(copies('adventure')).toBe(0);
    expect(HARBINGER_CHARACTERS).toHaveLength(3);
    const decks = ['harbinger', 'spell', 'omen', 'terrain', 'ending'];
    expect(HARBINGER_CARDS.every((c) => decks.includes(c.deck))).toBe(true);
  });

  it('harbinger deck type counts (Galakta list)', () => {
    const n = (t: string) => copies('harbinger', (c) => c.type === t);
    expect([n('event'), n('enemy'), n('stranger'), n('object'), n('magic'), n('follower'), n('place')]).toEqual([21, 33, 3, 1, 8, 4, 5]);
    expect(copies('harbinger', (c) => c.type === 'enemy' && c.enc === 1)).toBe(5);
    expect(copies('harbinger', (c) => c.type === 'enemy' && c.enc === 2)).toBe(14);
    expect(copies('harbinger', (c) => c.type === 'enemy' && c.enc === 3)).toBe(14);
    const multi = Object.fromEntries(HARBINGER_CARDS.filter((c) => c.copies > 1).map((c) => [c.id, c.copies]));
    expect(multi).toEqual({
      revelations: 2, gates_of_hell: 2, chaos_rift: 2, stars_align: 2,
      skeleton: 3, swarm_of_flies: 2, scavenging_beasts: 2, doomsday_prophet: 3, vengeful_ghosts: 2,
      augury: 2, dark_binding: 2, dispellation: 2, sacred_offering: 2, terra_shift: 2,
    });
    // 七个征兆：弃掉顶部预兆和此牌
    const signs = HARBINGER_CARDS.filter((c) => /^The \w+ Sign$/.test(c.en));
    expect(signs).toHaveLength(7);
    for (const s of signs) expect(s.text.endsWith('然后弃掉顶部预兆和此牌。'), s.id).toBe(true);
  });

  it('enemy subtypes, strength/craft enemies', () => {
    const enemies = HARBINGER_CARDS.filter((c) => c.type === 'enemy');
    for (const e of enemies) {
      // 每个敌人要么有已有的子类型，要么记在 HARBINGER_SUBTYPE
      expect(!!e.sub !== !!HARBINGER_SUBTYPE[e.id], e.id).toBe(true);
      if (e.enc === 2) expect([e.str !== undefined, e.craft === undefined], e.id).toEqual([true, true]);
      if (e.enc === 3) expect([e.craft !== undefined, e.str === undefined], e.id).toEqual([true, true]);
    }
    const sub = (s: string) => enemies.filter((e) => (e.sub ?? HARBINGER_SUBTYPE[e.id]) === s).reduce((n, e) => n + e.copies, 0);
    expect([sub('demon'), sub('undead'), sub('spirit'), sub('animal'), sub('cultist'), sub('monster'), sub('elemental')]).toEqual([14, 6, 3, 4, 4, 1, 1]);
    expect(Object.keys(HARBINGER_SUBTYPE).every((id) => card(id).type === 'enemy')).toBe(true);
    expect(HARBINGER_STR_CRAFT.sort()).toEqual(['horseman_of_death', 'horseman_of_disease', 'horseman_of_famine', 'horseman_of_war', 'the_beast']);
    for (const id of HARBINGER_STR_CRAFT) {
      const c = card(id);
      expect([c.enc, c.str, c.craft], id).toEqual([1, id === 'the_beast' ? 18 : 9, id === 'the_beast' ? 18 : 9]);
    }
    expect(card('the_beast').text).toContain(`支付 ${BEAST_CROWN_COST} 条生命`);
  });

  it('cursed keyword, weapons, follower bonuses', () => {
    expect(HARBINGER_CURSED).toHaveLength(13);
    for (const id of HARBINGER_CURSED) {
      expect(['object', 'magic', 'follower'], id).toContain(card(id).type);
      expect(card(id).text.split(CURSED)).toHaveLength(2);
    }
    // 先驱者牌里的物品、魔法物品、随从全部受诅咒
    const items = HARBINGER_CARDS.filter((c) => ['object', 'magic', 'follower'].includes(c.type)).map((c) => c.id);
    expect(items.sort()).toEqual([...HARBINGER_CURSED].sort());
    expect(card('flail_of_blood').sub).toBe('weapon');
    expect(card('armour_of_humility').sub).toBe('armour');
    expect(card('white_maiden').mods).toEqual({ craft: 2 });
    expect(card('black_squire').mods).toEqual({ str: 2 });
  });

  it('id conventions and encounter numbers', () => {
    for (const c of HARBINGER_CARDS) {
      expect(c.pack).toBe('harbinger');
      expect(c.id).toMatch(/^[a-z0-9_]+$/);
      expect(c.text.length, c.id).toBeGreaterThan(0);
      expect(c.name.length, c.id).toBeGreaterThan(0);
      if (c.deck === 'ending') expect(c.id.startsWith('end_')).toBe(true);
      else expect(c.id.startsWith('end_'), c.id).toBe(false);
      if (c.deck === 'spell') expect(c.when, c.id).toBeTruthy();
      else expect(c.when, c.id).toBeUndefined();
      if (c.deck === 'harbinger') expect(c.enc, c.id).toBeGreaterThan(0);
      else expect(c.enc, c.id).toBeUndefined();
      if (c.deck === 'omen' && c.id !== HARBINGER_SHEET_ID) expect(c.id.startsWith('omen_'), c.id).toBe(true);
      if (c.deck === 'terrain') expect([c.id.startsWith('terrain_'), c.type], c.id).toEqual([true, 'place']);
      if (c.type === 'enemy') expect(c.str !== undefined || c.craft !== undefined, c.id).toBe(true);
      expect(c.price).toBeUndefined();
      expect(c.needsBoard).toBeUndefined();
      // kindOf 会把 _r/_d/_t/_c/_h/_w/_s/_b 结尾当作重印；只有 Ruins 用 '_v'
      expect(/_(r|d|t|c|h|w|s|b|adv)$/.test(c.id), c.id).toBe(false);
    }
    const typeEnc: Record<string, number> = { event: 1, stranger: 4, object: 5, magic: 5, follower: 5, place: 6 };
    for (const c of HARBINGER_CARDS.filter((x) => x.deck === 'harbinger' && x.type !== 'enemy')) expect(c.enc, c.id).toBe(typeEnc[c.type]);
    expect(HARBINGER_CARDS.filter((c) => c.id.endsWith('_v')).map((c) => c.id)).toEqual(['terrain_ruins_v']);
  });

  it('omen sets: 4 × (prophecy + 7 omens), stack order', () => {
    const sets = Object.values(HARBINGER_OMEN_SETS);
    expect(sets).toHaveLength(4);
    expect(Object.keys(HARBINGER_OMEN_SET_NAMES).sort()).toEqual(Object.keys(HARBINGER_OMEN_SETS).sort());
    const all = sets.flat();
    expect(new Set(all).size).toBe(32);
    expect(all.sort()).toEqual(HARBINGER_CARDS.filter((c) => c.deck === 'omen' && c.id !== HARBINGER_SHEET_ID).map((c) => c.id).sort());
    for (const [k, ids] of Object.entries(HARBINGER_OMEN_SETS)) {
      expect(ids).toHaveLength(HARBINGER_OMEN_STACK_SIZE);
      expect(ids[0], k).toMatch(/^omen_prophecy_/);
      expect(card(ids[0]).name.startsWith('预言：'), k).toBe(true);
      for (const id of ids.slice(1)) expect(id.startsWith('omen_prophecy_'), id).toBe(false);
    }
    const en = (k: keyof typeof HARBINGER_OMEN_SETS) => HARBINGER_OMEN_SETS[k].map((id) => card(id).en);
    expect(en('rise_of_the_dead')).toEqual(['The Rise of the Dead', 'Restless Dead', 'Burial Mounds', 'Open Graves', 'Spiteful Ghosts', 'The Dead Rise', 'Spreading Death', 'Undead Hordes']);
    expect(en('stars_align')).toEqual(['The Stars Align', 'The Conjunction', 'Mysterious Knowledge', 'Power Overwhelming', 'Arcane Feedback', 'Burnt Away', 'Fleeting Magic', 'A World Without Magic']);
    expect(en('shattered_world')).toEqual(['The Shattered World', 'Tear in the World', 'Cracks Appear', 'The Earth Quakes', 'Broken Worlds', 'Civilization Falls', 'Growing Chaos', 'Shards of the Old World']);
    expect(en('armageddon')).toEqual(['Armageddon', 'Doom', 'Plague', 'War', 'Famine', 'Death', 'Destruction', 'Armageddon']);
    // 末日审判套前 6 张预兆都针对“与先驱者在同一区域”的角色
    for (const id of HARBINGER_OMEN_SETS.armageddon.slice(1, 7)) expect(card(id).text, id).toContain('与先驱者在同一区域');
  });

  it('harbinger chart and sheet', () => {
    expect(HARBINGER_CHART).toHaveLength(6);
    expect(HARBINGER_CHART[0]).toContain('顶部预兆');
    expect(HARBINGER_CHART[1]).toContain('3 张先驱者牌');
    const sheet = card(HARBINGER_SHEET_ID);
    for (const line of HARBINGER_CHART) expect(sheet.text).toContain(line.replace(/。$/, ''));
    for (const id of ['stars_align', 'black_astrolabe']) expect(card(id).text, id).toContain('先驱者表');
    // 会动预兆牌堆的牌
    const omenTouch = HARBINGER_CARDS.filter((c) => c.deck === 'harbinger' && /预兆/.test(c.text)).map((c) => c.id).sort();
    expect(omenTouch).toEqual([
      'altar_of_desire', 'altar_of_envy', 'altar_of_greed', 'altar_of_wrath', 'ancient_calendar', 'angelic_messenger', 'black_astrolabe',
      'crossroads_devil', 'doomsday_prophet', 'fifth_sign', 'first_sign', 'fourth_sign', 'heretic_angel', 'possessed_cultist', 'second_sign',
      'seventh_sign', 'sixth_sign', 'stones_of_time', 'the_apocrypha', 'third_sign',
    ]);
  });

  it('terrain cards and placement helpers', () => {
    expect(HARBINGER_TERRAIN).toHaveLength(10);
    expect(HARBINGER_TERRAIN.map((id) => card(id).en).sort()).toEqual(['Barrens', 'Bog', 'Chasm', 'Crater', 'Floodland', 'Hellpits', 'Necropolis', 'Rift', 'Ruins', 'Runes']);
    for (const [ev, t] of Object.entries(HARBINGER_EVENT_TERRAIN)) {
      expect(card(ev).type, ev).toBe('event');
      expect(card(t).deck, t).toBe('terrain');
      expect(card(ev).text, ev).toContain(`“${card(t).name}”`);
    }
    expect(spaceEn(RISE_OF_THE_DEAD_SPACE)).toBe('Graveyard');
    expect(CIVILIZATION_FALLS_SPACES.map(spaceEn)).toEqual(['Tavern', 'Village', 'Graveyard', 'Chapel', 'City', 'Temple', 'Castle']);
    // 与主版图同名格子的名字、文字一致
    for (const [id, kind] of Object.entries(HARBINGER_TERRAIN_KIND)) {
      if (kind === 'bog') continue; // 林地版图
      const sp = SPACES.find((s) => s.kind === kind)!;
      expect([card(id).name, card(id).en, card(id).text], id).toEqual([sp.name, sp.en, sp.text]);
    }
  });

  it('alternative endings', () => {
    for (const id of [...HARBINGER_REVEALED_ONLY, ...HARBINGER_HIDDEN_ONLY, ...Object.keys(HARBINGER_ENDING_REQUIRES)]) expect(card(id).deck).toBe('ending');
    expect(HARBINGER_REVEALED_ONLY).toEqual(['end_of_days']);
    expect(HARBINGER_HIDDEN_ONLY).toEqual([]);
    expect(HARBINGER_ENDING_REQUIRES).toEqual({ end_armageddon_crown: ['harbinger'], end_of_days: ['harbinger'] });
    expect(ARMAGEDDON_CROWN_CHART).toHaveLength(6);
    expect(END_OF_DAYS_SET_ASIDE).toHaveLength(9);
    expect(END_OF_DAYS_SET_ASIDE[0]).toBe(END_OF_DAYS_BEAST);
    for (const id of END_OF_DAYS_SET_ASIDE) {
      expect(card(id).deck).toBe('harbinger');
      expect(card('end_of_days').text, id).toContain(card(id).name);
    }
    // 除末日之兽外 8 张，正好放 8 格
    expect(END_OF_DAYS_SPACES.map(spaceEn)).toEqual(['City', 'Village', 'Graveyard', 'Chapel', "Warlock's Cave", 'Temple', 'Castle', 'Portal of Power']);
    expect(END_OF_DAYS_SPACES).toHaveLength(END_OF_DAYS_SET_ASIDE.length - 1);
  });

  it('no id collisions with other data files; no unmarked reprints', () => {
    const others = collect<CardDef>(isCard);
    const otherCards = new Set(others.map((c) => c.id));
    const otherChars = new Set(collect<CharacterDef>(isChar).map((c) => c.id));
    expect(otherCards.size).toBeGreaterThan(100);
    const ids = HARBINGER_CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(otherCards.has(id), id).toBe(false);
      expect(otherChars.has(id), id).toBe(false);
    }
    for (const ch of HARBINGER_CHARACTERS) {
      expect(otherChars.has(ch.id), ch.id).toBe(false);
      expect(otherCards.has(ch.id), ch.id).toBe(false);
      expect(ids.includes(ch.id), ch.id).toBe(false);
    }
    // 英文同名的已有牌效果都不同（不是重印）
    const byEn = new Map<string, CardDef[]>();
    for (const c of others) byEn.set(c.en, [...(byEn.get(c.en) ?? []), c]);
    for (const c of HARBINGER_CARDS.filter((x) => !x.id.endsWith('_v'))) for (const o of byEn.get(c.en) ?? []) expect(o.text, `${c.id} vs ${o.id}`).not.toBe(c.text);
    // '_v' 重印：若原牌已收录（火焰之地 terrain_ruins），名字 / 文字一致
    const src = others.find((o) => o.id === 'terrain_ruins');
    if (src) expect([src.en, src.name, src.text, src.deck]).toEqual(['Ruins', card('terrain_ruins_v').name, card('terrain_ruins_v').text, 'terrain']);
  });

  it('characters', () => {
    const main = new Map(SPACES.map((s) => [s.id, s]));
    const start: Record<string, [string, string, number, number, number, number, number]> = {
      'Ascendant Divine': ['Temple', 'neutral', 3, 3, 4, 3, 4],
      Celestial: ['Chapel', 'good', 4, 4, 4, 4, 5],
      Possessed: ['Graveyard', 'evil', 5, 2, 5, 2, 4],
    };
    for (const ch of HARBINGER_CHARACTERS) {
      const [sp, align, s, c, l, f, n] = start[ch.en];
      expect(ch.pack).toBe('harbinger');
      expect(main.get(ch.start)!.en).toBe(sp);
      expect([ch.align, ch.str, ch.craft, ch.life, ch.fate, ch.spells], ch.id).toEqual([align, s, c, l, f, 0]);
      expect(ch.abilities, ch.id).toHaveLength(n);
    }
    // “*”属性：开局值等于对应资源
    for (const [id, m] of Object.entries(HARBINGER_STAT_FROM)) {
      const ch = HARBINGER_CHARACTERS.find((x) => x.id === id)!;
      if (m.str) expect(ch.str).toBe(ch[m.str]);
      if (m.craft) expect(ch.craft).toBe(ch[m.craft]);
    }
    expect(HARBINGER_CHARACTERS[0].abilities[0]).toContain(`${ASCENDANT_DIVINE_GIFTS} 张`);
  });
});
