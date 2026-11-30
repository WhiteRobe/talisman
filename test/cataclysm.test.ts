import { describe, it, expect } from 'vitest';
import type { CardDef, CharacterDef } from '../src/data/types';
import {
  CATACLYSM_BRIDGE,
  CATACLYSM_CARDS,
  CATACLYSM_CHARACTERS,
  CATACLYSM_DEFAULT_ENDING,
  CATACLYSM_DENIZEN_HOME,
  CATACLYSM_DENIZEN_MOVES,
  CATACLYSM_DENIZEN_REVISIT,
  CATACLYSM_DENIZEN_SPACES,
  CATACLYSM_DENIZEN_TRAITS,
  CATACLYSM_ENDING_USES,
  CATACLYSM_FROM_BASE,
  CATACLYSM_HIDDEN_ONLY,
  CATACLYSM_KIND_BASE,
  CATACLYSM_PLACED_ON_DRAW,
  CATACLYSM_PLACES_TERRAIN,
  CATACLYSM_PORTAL,
  CATACLYSM_PURCHASE_SAME_AS,
  CATACLYSM_QUEST_TRIGGER,
  CATACLYSM_REMNANT_SPACES,
  CATACLYSM_REPRINTS,
  CATACLYSM_REVEALED_ONLY,
  CATACLYSM_SENTINEL,
  CATACLYSM_SHOP_PRICES,
  CATACLYSM_SPACES,
  CATACLYSM_STR_CRAFT,
  CATACLYSM_SUBTYPE,
  CATACLYSM_TALISMANS,
  CATACLYSM_TERRAIN,
  CATACLYSM_TRAIT_SPACE,
  CATACLYSM_TRINKETS,
  CULT_DENIZEN_SPACES,
  ETERNAL_CROWN_CHART,
  MUTANT_MUTATION_TABLE,
  MUTANT_START_BONUS,
  SCAVENGER_REMNANTS,
  TRINKET,
} from '../src/data/cataclysm';
import { SPACES, OUTER, MIDDLE, INNER, BRIDGE, PORTAL } from '../src/data/board';

// 其他所有数据文件（不经过 index.ts，它可能正被别的改动编辑）
const OTHER = import.meta.glob('../src/data/*.ts', { eager: true }) as Record<string, Record<string, unknown>>;

function collect<T extends { id: string }>(pred: (x: unknown) => boolean): T[] {
  const out: T[] = [];
  for (const [path, mod] of Object.entries(OTHER)) {
    if (/\/(index|cataclysm|types)\.ts$/.test(path)) continue;
    for (const v of Object.values(mod)) if (Array.isArray(v)) for (const x of v) if (pred(x)) out.push(x as T);
  }
  return out;
}
const isCard = (x: unknown) => !!x && typeof x === 'object' && 'deck' in x && 'copies' in x;
const isChar = (x: unknown) => !!x && typeof x === 'object' && 'life' in x && 'fate' in x && 'abilities' in x;

function copies(deck: string, f: (c: CardDef) => boolean = () => true): number {
  return CATACLYSM_CARDS.filter((c) => c.deck === deck && f(c)).reduce((n, c) => n + c.copies, 0);
}
const kinds = (deck: string) => CATACLYSM_CARDS.filter((c) => c.deck === deck).length;
const card = (id: string) => {
  const c = CATACLYSM_CARDS.find((x) => x.id === id);
  if (!c) throw new Error(`no card ${id}`);
  return c;
};
const CX = new Map(CATACLYSM_SPACES.map((s) => [s.id, s]));
const BASE = new Map(SPACES.filter((s) => s.pack === 'base').map((s) => [s.id, s]));
const cxEn = (id: string) => CX.get(id)!.en;

describe('cataclysm expansion', () => {
  it('official R4 component counts', () => {
    expect([copies('adventure'), kinds('adventure')]).toEqual([47, 41]);
    expect([copies('remnant'), kinds('remnant')]).toEqual([25, 23]);
    expect([copies('denizen'), kinds('denizen')]).toEqual([40, 40]);
    expect([copies('spell'), kinds('spell')]).toEqual([10, 8]);
    expect([copies('purchase'), kinds('purchase')]).toEqual([24, 12]);
    expect(CATACLYSM_CARDS.filter((c) => c.deck === 'purchase').every((c) => c.copies === 2)).toBe(true);
    expect([copies('talisman'), kinds('talisman')]).toEqual([6, 6]);
    expect([copies('quest'), kinds('quest')]).toEqual([6, 6]);
    expect([copies('terrain'), kinds('terrain')]).toEqual([10, 5]);
    expect(copies('ending')).toBe(4);
    expect(CATACLYSM_CHARACTERS).toHaveLength(5);
    const decks = ['adventure', 'remnant', 'denizen', 'spell', 'purchase', 'talisman', 'quest', 'terrain', 'ending'];
    expect(CATACLYSM_CARDS.every((c) => decks.includes(c.deck))).toBe(true);
  });

  it('adventure / remnant type counts', () => {
    const n = (deck: string, t: string) => copies(deck, (c) => c.type === t);
    const types = ['event', 'enemy', 'stranger', 'object', 'magic', 'follower', 'place'];
    expect(types.map((t) => n('adventure', t))).toEqual([11, 17, 5, 2, 0, 6, 6]);
    expect(types.map((t) => n('remnant', t))).toEqual([3, 4, 0, 9, 4, 0, 5]);
    const multi = Object.fromEntries(CATACLYSM_CARDS.filter((c) => c.copies > 1 && ['adventure', 'remnant'].includes(c.deck)).map((c) => [c.id, c.copies]));
    expect(multi).toEqual({ chance_meeting: 2, dead_magic: 2, scavenging: 2, ashfield_looters: 2, blightwood_slaver: 2, rusthill_marauders: 2, salvage: 3 });
    // 遗物牌（波兰语 wiki “Talia Pozostałości”）
    expect(CATACLYSM_CARDS.filter((c) => c.deck === 'remnant').map((c) => c.en).sort()).toEqual([
      'Ageless Talisman', 'Ancient Vault', 'Broken Armour', 'Broken Spire', 'Broken Weapon', 'Cataclysm Blade', 'Demon of Decay', 'Giant Fly',
      'Haunted Castle', 'Hidden Power', 'Lost Knowledge', 'Mysterious Elixir', 'Orb of Time', 'Ravenous Wraith', 'Ruined City', 'Rune Gate',
      'Rusty Boomstick', 'Salvage', 'Scavenging Beasts', 'Steam Wagon', 'Toxic Spring', 'Treasure Chest', 'Treasure Map',
    ]);
  });

  it('enemies: subtypes, encounter numbers, strength/craft', () => {
    const enemies = CATACLYSM_CARDS.filter((c) => c.type === 'enemy');
    for (const e of enemies) {
      expect(!!e.sub !== !!CATACLYSM_SUBTYPE[e.id], e.id).toBe(true);
      if (e.enc === 2) expect([e.str !== undefined, e.craft === undefined], e.id).toEqual([true, true]);
      if (e.enc === 3) expect([e.craft !== undefined, e.str === undefined], e.id).toEqual([true, true]);
    }
    const sub = (s: string) => enemies.filter((e) => (e.sub ?? CATACLYSM_SUBTYPE[e.id]) === s).reduce((n, e) => n + e.copies, 0);
    expect(['demon', 'undead', 'outlaw', 'cultist', 'spirit', 'animal', 'monster', 'construct', 'fae', 'dragon'].map(sub)).toEqual([3, 2, 5, 3, 2, 2, 1, 1, 1, 1]);
    expect(Object.keys(CATACLYSM_SUBTYPE).every((id) => card(id).type === 'enemy')).toBe(true);
    expect(CATACLYSM_STR_CRAFT).toEqual(['void_demon']);
    expect([card('void_demon').enc, card('void_demon').str, card('void_demon').craft]).toEqual([1, 5, 5]);
    for (const [id, sp] of Object.entries(CATACLYSM_PLACED_ON_DRAW)) expect(card(id).text, id).toContain(`放到${cxEn(sp) === 'Oasis' ? '绿洲' : '森林'}`);
  });

  it('id conventions and encounter numbers', () => {
    const typeEnc: Record<string, number> = { event: 1, stranger: 4, object: 5, magic: 5, follower: 5, place: 6 };
    for (const c of CATACLYSM_CARDS) {
      expect(c.pack).toBe('cataclysm');
      expect(c.id).toMatch(/^[a-z0-9_]+$/);
      expect(c.text.length, c.id).toBeGreaterThan(0);
      expect(c.name.length, c.id).toBeGreaterThan(0);
      expect(c.id.startsWith('end_'), c.id).toBe(c.deck === 'ending');
      expect(c.id.startsWith('dz_'), c.id).toBe(c.deck === 'denizen');
      expect(c.type === 'denizen', c.id).toBe(c.deck === 'denizen');
      expect(c.id.startsWith('p_'), c.id).toBe(c.deck === 'purchase');
      expect(c.id.startsWith('q_cx_'), c.id).toBe(c.deck === 'quest');
      expect(c.id.startsWith('terrain_'), c.id).toBe(c.deck === 'terrain');
      if (c.deck === 'terrain') expect(c.type, c.id).toBe('place');
      if (c.deck === 'spell') expect(c.when, c.id).toBeTruthy();
      else expect(c.when, c.id).toBeUndefined();
      if (['adventure', 'remnant'].includes(c.deck) && c.type !== 'enemy') expect(c.enc, c.id).toBe(typeEnc[c.type]);
      if (['purchase', 'talisman'].includes(c.deck)) expect(c.enc, c.id).toBe(5);
      if (['denizen', 'quest', 'terrain', 'ending', 'spell'].includes(c.deck)) expect(c.enc, c.id).toBeUndefined();
      if (c.type === 'enemy') expect(c.str !== undefined || c.craft !== undefined, c.id).toBe(true);
      expect(c.price).toBeUndefined();
      expect(c.needsBoard).toBeUndefined();
      // kindOf 会把这些后缀当作重印（含冥界 / 深渊国度 / 促销卡的 n、e、u）；本扩展只用新后缀 '_k'
      expect(/_(r|d|t|c|h|w|s|b|x|v|g|n|e|u|adv)$/.test(c.id), c.id).toBe(false);
    }
    expect(CATACLYSM_CARDS.filter((c) => c.id.endsWith('_k')).map((c) => c.id).sort()).toEqual(Object.keys(CATACLYSM_REPRINTS).sort());
  });

  it('trinkets, talismans, purchase deck', () => {
    expect(CATACLYSM_TRINKETS.sort()).toEqual([
      'broken_relic', 'mysterious_elixir', 'orb_of_time', 'p_haversack', 'p_healers_kit', 'p_personal_journal', 'p_scroll', 'p_whetstone',
      'personal_invitation', 'salvage', 'treasure_map_cataclysm',
    ]);
    for (const id of CATACLYSM_TRINKETS) expect(['object', 'magic'], id).toContain(card(id).type);
    expect(CATACLYSM_TALISMANS.map((id) => card(id).en).sort()).toEqual([
      'False Talisman', 'Spellbound Talisman', 'Talisman of Censure', 'Talisman of Power', 'Talisman of Protection', 'Talisman of Wisdom',
    ]);
    // 5 张“传说中的护符”都印着进入烈焰谷的通用句；伪护符没有
    for (const id of CATACLYSM_TALISMANS) expect(card(id).text.startsWith('只有持有传说中的护符'), id).toBe(id !== 'false_talisman');
    expect(card('ageless_talisman').deck).toBe('remnant');
    expect(card('p_greatsword').mods).toEqual({ battle: 2 });
    expect([card('p_greatsword').sub, card('p_spiked_shield').sub, card('cataclysm_blade').sub]).toEqual(['weapon', 'armour', 'weapon']);
    expect(card('p_haversack').mods).toEqual({ capacity: 1 });
    expect(card('p_psychic_crystal').mods).toEqual({ psychic: 1 });
  });

  it('reprints and purchase cards match the already-collected cards', () => {
    const other = new Map(collect<CardDef>(isCard).map((c) => [c.id, c]));
    for (const [id, src] of Object.entries(CATACLYSM_REPRINTS)) {
      const o = other.get(src);
      if (!o) continue; // 原牌所在扩展未收录
      const c = card(id);
      expect([c.name, c.en, c.type, c.sub, c.str, c.craft], id).toEqual([o.name, o.en, o.type, o.sub, o.str, o.craft]);
    }
    expect(card('rune_gate_k').text).toBe(other.get('rune_gate')!.text);
    for (const [id, src] of Object.entries(CATACLYSM_PURCHASE_SAME_AS)) {
      const o = other.get(src);
      expect(o, src).toBeDefined();
      const c = card(id);
      expect(id).toBe(`p_${src}`);
      expect([c.name, c.en, c.type, c.sub, c.mods], id).toEqual([o!.name, o!.en, o!.type, o!.sub, o!.mods]);
      // 城市商店牌多一句售价
      expect(o!.text.endsWith(c.text), id).toBe(true);
    }
    // 商店价目表里的商品都在购买牌堆（基础版 + 大灾变）
    const allCards = new Map([...collect<CardDef>(isCard), ...CATACLYSM_CARDS].map((c) => [c.id, c]));
    const purchase = new Set([...allCards.values()].filter((c) => c.deck === 'purchase').map((c) => c.id));
    for (const [shop, list] of Object.entries(CATACLYSM_SHOP_PRICES)) {
      card(shop);
      for (const id of Object.keys(list)) expect(purchase.has(id), `${shop}: ${id}`).toBe(true);
      for (const [id, g] of Object.entries(list)) expect(card(shop).text, `${shop}: ${id}`).toContain(`${allCards.get(id)!.name} ${g} 金币`);
    }
    expect(Object.keys(CATACLYSM_SHOP_PRICES.dz_blacksmith)).toHaveLength(10);
    expect(Object.keys(CATACLYSM_SHOP_PRICES.dz_shopkeeper)).toHaveLength(12);
    expect(Object.keys(CATACLYSM_SHOP_PRICES.brakwater_traders)).toHaveLength(8);
    expect(Object.keys(CATACLYSM_SHOP_PRICES.market_day_cataclysm)).toHaveLength(7);
  });

  it('denizens: traits, homes', () => {
    const den = CATACLYSM_CARDS.filter((c) => c.deck === 'denizen');
    expect(Object.keys(CATACLYSM_DENIZEN_TRAITS).sort()).toEqual(den.map((c) => c.id).sort());
    const count = (t: string) => Object.values(CATACLYSM_DENIZEN_TRAITS).filter((x) => x.includes(t as never)).length;
    expect(['city', 'tavern', 'village', 'graveyard', 'chapel', 'castle', 'any'].map(count)).toEqual([23, 10, 14, 8, 9, 7, 3]);
    expect(Object.entries(CATACLYSM_DENIZEN_TRAITS).filter(([, t]) => t.length === 0).map(([id]) => id).sort()).toEqual(['dz_faerie_caravan', 'dz_wanderer']);
    for (const c of den) expect(c.text.startsWith('特质：'), c.id).toBe(true);
    // 特质对应的格子：名字相同，且都是抽居民的格子
    const nameEn: Record<string, string> = { city: 'City', tavern: 'Tavern', village: 'Village', graveyard: 'Graveyard', chapel: 'Chapel', castle: 'Castle' };
    for (const [t, sp] of Object.entries(CATACLYSM_TRAIT_SPACE)) {
      expect(cxEn(sp), t).toBe(nameEn[t]);
      expect(CATACLYSM_DENIZEN_SPACES).toContain(sp);
    }
    expect([...CATACLYSM_DENIZEN_SPACES].sort()).toEqual(Object.values(CATACLYSM_TRAIT_SPACE).sort());
    for (const sp of CATACLYSM_DENIZEN_SPACES) expect(CX.get(sp)!.text, sp).toContain('抽 1 张居民牌');
    for (const [id, home] of Object.entries(CATACLYSM_DENIZEN_HOME)) {
      expect(card(id).deck).toBe('denizen');
      if (home === 'deck') expect(card(id).text).toContain('洗回居民牌堆');
      else expect(card(id).text, id).toContain(`改为把${card(id).name}移到${CX.get(home)!.name}`);
    }
    for (const id of CATACLYSM_DENIZEN_REVISIT) expect(card(id).text, id).toContain('支付 1 金币再拜访');
    for (const sps of Object.values(CATACLYSM_DENIZEN_MOVES)) for (const sp of sps) expect(CATACLYSM_DENIZEN_SPACES).toContain(sp);
    expect(card('terrain_settlement').text).toContain('抽 1 张居民牌');
    expect(CULT_DENIZEN_SPACES.map(cxEn)).toEqual(['City', 'Tavern', 'Forest', 'Village', 'Graveyard', 'Chapel']);
  });

  it('cataclysm board: geometry, ordering, kinds', () => {
    expect(CATACLYSM_SPACES).toHaveLength(49);
    expect(CATACLYSM_SPACES.map((s) => s.id)).toEqual([...OUTER, ...MIDDLE, ...INNER, 'crown']);
    for (const s of CATACLYSM_SPACES) {
      const b = BASE.get(s.id)!;
      expect([s.pack, s.region, s.gx, s.gy], s.id).toEqual(['cataclysm', b.region, b.gx, b.gy]);
      // 沿用基础 kind 的格子：名字、文字、抽牌数完全相同；新 kind 一律以 cx_ 开头
      if (!s.kind.startsWith('cx_')) {
        const k = SPACES.find((x) => x.pack === 'base' && x.kind === s.kind)!;
        expect([s.name, s.en, s.text, s.draw], s.id).toEqual([k.name, k.en, k.text, k.draw]);
      }
    }
    const en = (ids: string[]) => ids.map(cxEn);
    // 外域与基础版图逐格同名（城镇格、森林、峭壁、哨兵的文字变了）
    expect(en(OUTER)).toEqual(OUTER.map((id) => BASE.get(id)!.en));
    expect(en(MIDDLE)).toEqual([
      'Portal of Power', 'Castle', 'Hidden Valley', 'Woods', 'Cursed Glade', 'Runes', 'Chasm', 'Runes',
      "Warlock's Cave", 'Desert', 'Oasis', 'Desert', 'Temple', 'Desert', 'Runes', 'Hills',
    ]);
    expect(en([...INNER, 'crown'])).toEqual([
      'Plain of Peril', 'Mines', 'Frozen Spire', 'Pits', 'Valley of Fire', "Mutant's Den", 'Lich', 'Crypt', 'Crown of Command',
    ]);
    // 四角
    expect(en(['o0', 'o6', 'o12', 'o18', 'm0', 'm4', 'm8', 'm12'])).toEqual(['Village', 'Chapel', 'City', 'Tavern', 'Portal of Power', 'Cursed Glade', "Warlock's Cave", 'Temple']);
    const tally = (region: string) => {
      const t: Record<string, number> = {};
      for (const s of CATACLYSM_SPACES.filter((x) => x.region === region)) t[s.en] = (t[s.en] ?? 0) + 1;
      return t;
    };
    expect(tally('outer')).toMatchObject({ Fields: 6, Plains: 4, Woods: 3, Hills: 2, Ruins: 1 });
    expect(tally('middle')).toMatchObject({ Desert: 3, Runes: 3, Woods: 1, Hills: 1, 'Hidden Valley': 1 });
    expect(Object.values(tally('middle')).reduce((a, b) => a + b)).toBe(16);
    // 抽牌数
    const draw = (en: string) => CATACLYSM_SPACES.find((s) => s.en === en)!.draw;
    expect(['Desert', 'Runes', 'Cursed Glade', 'Oasis', 'Portal of Power', 'Sentinel', 'Hidden Valley', 'Ruins', 'Chasm'].map(draw)).toEqual([2, 2, 2, 1, 1, 1, 3, 2, undefined]);
    for (const s of CATACLYSM_SPACES.filter((x) => x.kind.startsWith('cx_'))) expect(CATACLYSM_KIND_BASE[s.kind] ?? s.kind, s.id).toBeTruthy();
    expect(CATACLYSM_KIND_BASE).toMatchObject({ cx_city: 'city', cx_temple: 'temple', cx_portal: 'portal', cx_sentinel: 'sentinel', cx_plain_of_peril: 'plain_of_peril', cx_crown: 'crown' });
    expect(CATACLYSM_KIND_BASE.cx_lich).toBeUndefined();
  });

  it('cataclysm board: bridge, portal, remnants, base mapping', () => {
    expect(CATACLYSM_BRIDGE).toEqual(BRIDGE);
    expect(CATACLYSM_PORTAL).toBe(PORTAL);
    expect([cxEn(CATACLYSM_BRIDGE.outer), cxEn(CATACLYSM_BRIDGE.middle)]).toEqual(['Sentinel', 'Woods']);
    expect(CX.get('o4')!.text).toContain(`力量 ${CATACLYSM_SENTINEL.str} 或技巧 ${CATACLYSM_SENTINEL.craft}`);
    expect(CX.get('m0')!.text).toContain('未完成的术士任务');
    // 遗物：废墟 2 张；放出去的总数要给拾荒者留 5 张
    expect(CATACLYSM_REMNANT_SPACES.o20).toBe(2);
    const placed = Object.values(CATACLYSM_REMNANT_SPACES).reduce((a, b) => a + b, 0);
    expect(placed).toBe(19);
    expect(placed).toBeLessThanOrEqual(copies('remnant') - SCAVENGER_REMNANTS);
    for (const id of Object.keys(CATACLYSM_REMNANT_SPACES)) expect(['outer', 'middle'], id).toContain(CX.get(id)!.region);
    // 基础版图格 → 大灾变同名格
    expect(CATACLYSM_FROM_BASE.m15).toBe('m1');
    expect(CATACLYSM_FROM_BASE.m1).toBeNull();
    expect(CATACLYSM_FROM_BASE.m3).toBe('m15');
    expect(CATACLYSM_FROM_BASE.m13).toBe('m3');
    expect(CATACLYSM_FROM_BASE.i6).toBeNull();
    for (const id of [...OUTER, 'm0', 'm8', 'm12', 'i0', 'i4', 'crown']) expect(CATACLYSM_FROM_BASE[id], id).toBe(id);
    for (const [b, cx] of Object.entries(CATACLYSM_FROM_BASE)) if (cx) expect(cxEn(cx), b).toBe(BASE.get(b)!.en);
  });

  it('quests, terrain, spells', () => {
    expect(Object.keys(CATACLYSM_QUEST_TRIGGER).sort()).toEqual(CATACLYSM_CARDS.filter((c) => c.deck === 'quest').map((c) => c.id).sort());
    for (const c of CATACLYSM_CARDS.filter((x) => x.deck === 'quest')) expect(c.text, c.id).toContain('2 个或更多命运标记');
    expect(CATACLYSM_TERRAIN.map((id) => [card(id).en, card(id).copies])).toEqual([['Settlement', 2], ['Outpost', 2], ['Highway', 4], ['Monastery', 1], ['Bonefield', 1]]);
    for (const [src, list] of Object.entries(CATACLYSM_PLACES_TERRAIN)) {
      for (const t of list) expect(card(src).text, `${src}: ${t}`).toContain(card(t).name);
    }
    expect(card('blink_spell').copies).toBe(2);
    expect(card('mutation').copies).toBe(2);
  });

  it('alternative endings', () => {
    expect(CATACLYSM_CARDS.filter((c) => c.deck === 'ending').map((c) => c.en).sort()).toEqual(['Cult of the Damned', 'Lands of Wonder', 'The Eternal Crown', 'The One Talisman']);
    expect(card(CATACLYSM_DEFAULT_ENDING).en).toBe('The Eternal Crown');
    expect(CATACLYSM_REVEALED_ONLY).toEqual(['end_lands_of_wonder', 'end_one_talisman']);
    expect(CATACLYSM_HIDDEN_ONLY).toEqual(['end_cult_of_the_damned']);
    expect(CATACLYSM_REVEALED_ONLY.includes(CATACLYSM_DEFAULT_ENDING) || CATACLYSM_HIDDEN_ONLY.includes(CATACLYSM_DEFAULT_ENDING)).toBe(false);
    for (const id of Object.keys(CATACLYSM_ENDING_USES)) expect(card(id).deck).toBe('ending');
    expect(ETERNAL_CROWN_CHART).toHaveLength(6);
    expect(card('end_eternal_crown').text).toContain('（3–5）其他所有角色失去 1 条生命');
    expect(CX.get('crown')!.text).toContain('永恒王冠');
  });

  it('no id collisions with other data files; same-named cards differ unless reprints', () => {
    const others = collect<CardDef>(isCard);
    const otherCards = new Set(others.map((c) => c.id));
    const otherChars = new Set(collect<CharacterDef>(isChar).map((c) => c.id));
    expect(otherCards.size).toBeGreaterThan(100);
    const ids = CATACLYSM_CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(otherCards.has(id), id).toBe(false);
      expect(otherChars.has(id), id).toBe(false);
    }
    for (const ch of CATACLYSM_CHARACTERS) {
      expect(otherChars.has(ch.id), ch.id).toBe(false);
      expect(otherCards.has(ch.id), ch.id).toBe(false);
      expect(ids.includes(ch.id), ch.id).toBe(false);
    }
    // 与已有牌英文同名但不是重印的牌：文字必须不同（先驱者 / 龙的测试也按英文名查重）
    const reprint = new Set([...Object.keys(CATACLYSM_REPRINTS), ...Object.keys(CATACLYSM_PURCHASE_SAME_AS)]);
    const byEn = new Map<string, CardDef[]>();
    for (const c of others) byEn.set(c.en, [...(byEn.get(c.en) ?? []), c]);
    for (const c of CATACLYSM_CARDS) for (const o of byEn.get(c.en) ?? []) {
      if (!reprint.has(c.id)) expect(o.text, `${c.id} vs ${o.id}`).not.toBe(c.text);
    }
    // 重印牌之间文字可以不同（引言 / 售价），但不能与先驱者原牌逐字相同（先驱者测试要求）
    expect(card('scavenging_beasts_k').text).not.toBe(others.find((o) => o.id === 'scavenging_beasts')?.text);
  });

  it('characters', () => {
    const start: Record<string, [string, string, number, number, number, number, number, number]> = {
      'Arcane Scion': ['City', 'neutral', 2, 4, 4, 2, 2, 4],
      Barbarian: ['Crags', 'neutral', 4, 1, 5, 2, 0, 4],
      'Black Knight': ['Castle', 'evil', 4, 2, 4, 2, 0, 3],
      Mutant: ['Forest', 'evil', 2, 2, 5, 3, 0, 3],
      Scavenger: ['Ruins', 'neutral', 3, 3, 4, 3, 0, 5],
    };
    expect(CATACLYSM_CHARACTERS.map((c) => c.en).sort()).toEqual(Object.keys(start).sort());
    for (const ch of CATACLYSM_CHARACTERS) {
      const [sp, align, s, c, l, f, spells, n] = start[ch.en];
      expect(ch.pack).toBe('cataclysm');
      expect(cxEn(ch.start), ch.id).toBe(sp);
      expect([ch.align, ch.str, ch.craft, ch.life, ch.fate, ch.spells], ch.id).toEqual([align, s, c, l, f, spells]);
      expect(ch.abilities, ch.id).toHaveLength(n);
      for (const it of ch.items ?? []) expect(card(it).deck, it).toBe('purchase');
    }
    expect(CATACLYSM_CHARACTERS.find((c) => c.id === 'barbarian')!.items).toEqual(['p_greatsword']);
    expect(CATACLYSM_CHARACTERS.find((c) => c.id === 'black_knight')!.items).toEqual(['p_spiked_shield']);
    expect(MUTANT_START_BONUS).toHaveLength(6);
    expect(MUTANT_MUTATION_TABLE).toHaveLength(11);
    expect(CATACLYSM_CHARACTERS.find((c) => c.id === 'scavenger')!.abilities[0]).toContain(`${SCAVENGER_REMNANTS} 张`);
    expect(TRINKET).toBe('【饰品】');
  });
});
