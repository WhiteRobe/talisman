import { describe, it, expect } from 'vitest';
import type { CardDef, CharacterDef } from '../src/data/types';
import {
  DRACONIC_LORDS,
  DRACONIC_LORD_LIVES,
  DRAGON_BREATH,
  DRAGON_CARDS,
  DRAGON_CARD_LORD,
  DRAGON_CHARACTERS,
  DRAGON_CROWN_TEXT,
  DRAGON_CROWN_TOKENS,
  DRAGON_CULTIST_LORD,
  DRAGON_DECKS,
  DRAGON_ENDING_USES,
  DRAGON_HIDDEN_ONLY,
  DRAGON_KING_BOOST,
  DRAGON_KING_ENDING_STATS,
  DRAGON_ON_REVEAL,
  DRAGON_REALM_ALIAS,
  DRAGON_REALM_PATHS,
  DRAGON_REALM_SCALING,
  DRAGON_REALM_SPACES,
  DRAGON_REPRINTS,
  DRAGON_REVEALED_ONLY,
  DRAGON_SHARED,
  DRAGON_SLEEP_TOKENS,
  DRAGON_TOKENS,
  DRAGON_TOKEN_TOTAL,
  DRAGON_TOWER_SPACES,
  SCALES_TO_CROWN,
  SLEEP_PENALTY,
} from '../src/data/dragon';
import { INNER, INNER_PATHS, SPACES } from '../src/data/board';

// 其他所有数据文件（不经过 index.ts，它可能正被别的改动编辑）
const OTHER = import.meta.glob('../src/data/*.ts', { eager: true }) as Record<string, Record<string, unknown>>;

function collect<T extends { id: string }>(pred: (x: unknown) => boolean): T[] {
  const out: T[] = [];
  for (const [path, mod] of Object.entries(OTHER)) {
    if (/\/(index|chars|dragon|dragon-chars|types)\.ts$/.test(path)) continue;
    for (const v of Object.values(mod)) if (Array.isArray(v)) for (const x of v) if (pred(x)) out.push(x as T);
  }
  return out;
}
const isCard = (x: unknown) => !!x && typeof x === 'object' && 'deck' in x && 'copies' in x;
const isChar = (x: unknown) => !!x && typeof x === 'object' && 'life' in x && 'fate' in x && 'abilities' in x;

const LORD_DECKS = ['varthrax', 'cadorus', 'grilipus'] as const;
function copies(deck: string, f: (c: CardDef) => boolean = () => true): number {
  return DRAGON_CARDS.filter((c) => c.deck === deck && f(c)).reduce((n, c) => n + c.copies, 0);
}
const card = (id: string) => {
  const c = DRAGON_CARDS.find((x) => x.id === id);
  if (!c) throw new Error(`no card ${id}`);
  return c;
};
const main = new Map(SPACES.map((s) => [s.id, s]));

describe('dragon expansion', () => {
  it('official R4 component counts', () => {
    for (const d of LORD_DECKS) expect(copies(d), d).toBe(56);
    expect(LORD_DECKS.reduce((n, d) => n + copies(d), 0)).toBe(168);
    expect(copies('draconic')).toBe(3);
    expect(copies('ending')).toBe(3);
    expect(copies('adventure') + copies('spell')).toBe(0);
    expect(DRAGON_CHARACTERS).toHaveLength(6);
    const decks = [...LORD_DECKS, 'draconic', 'ending'];
    expect(DRAGON_CARDS.every((c) => decks.includes(c.deck))).toBe(true);
    // 龙标记 140 = 3 × 40 龙鳞 + 6 龙袭 + 6 龙怒 + 8 龙眠
    const t = DRAGON_TOKENS;
    expect(Object.values(t.scales)).toEqual([40, 40, 40]);
    expect(t.scales.varthrax + t.scales.cadorus + t.scales.grilipus + t.strike + t.rage + t.slumber).toBe(DRAGON_TOKEN_TOTAL);
    expect(DRAGON_TOKEN_TOTAL).toBe(140);
    expect([t.strike, t.rage, t.slumber]).toEqual([6, 6, 8]);
    expect(DRAGON_SLEEP_TOKENS).toBe(19);
    expect(DRAGON_CROWN_TOKENS).toBe(1);
    expect([SCALES_TO_CROWN, SLEEP_PENALTY, DRACONIC_LORD_LIVES]).toEqual([3, 3, 5]);
  });

  it('per-deck type counts (Galakta list)', () => {
    const row = (d: string) => {
      const n = (f: (c: CardDef) => boolean) => copies(d, f);
      return [
        n((c) => c.type === 'event'), n((c) => c.sub === 'dragon'), n((c) => c.sub === 'cultist'), n((c) => c.type === 'stranger'),
        n((c) => c.type === 'object'), n((c) => c.type === 'magic'), n((c) => c.type === 'follower'), n((c) => c.type === 'place'),
      ];
    };
    expect(row('varthrax')).toEqual([6, 22, 9, 3, 0, 7, 4, 5]);
    expect(row('cadorus')).toEqual([6, 19, 9, 5, 2, 7, 4, 4]);
    expect(row('grilipus')).toEqual([6, 21, 9, 4, 0, 6, 4, 6]);
    for (const d of LORD_DECKS) expect(DRAGON_CARDS.filter((c) => c.deck === d && c.type === 'enemy').every((c) => c.sub === 'dragon' || c.sub === 'cultist')).toBe(true);
    const multi = Object.fromEntries(DRAGON_CARDS.filter((c) => c.copies > 1).map((c) => [c.id, c.copies]));
    expect(multi).toEqual({
      castle_raid: 2, red_dragon: 2, dragon_whelp: 2, varthrax_zealot: 4, varthrax_warrior: 3, varthrax_warlord: 2,
      village_raid: 2, wyvern_fledgling: 2, gold_dragon: 2, copper_wyvern: 2, cadorus_priestess: 3, cadorus_archpriest: 2, cadorus_acolyte: 4,
      temple_raid: 2, green_dragon: 2, wyrmling: 2, grilipus_druid: 3, grilipus_druidess: 2, grilipus_shaman: 4,
    });
    // 两个牌堆都有的同名牌
    for (const [id, base] of Object.entries(DRAGON_SHARED)) {
      expect([card(id).en, card(id).name, card(id).text]).toEqual([card(base).en, card(base).name, card(base).text]);
      expect([card(base).deck, card(id).deck]).toEqual(['varthrax', 'grilipus']);
    }
  });

  it('enemy stats and encounter numbers', () => {
    for (const c of DRAGON_CARDS.filter((x) => LORD_DECKS.includes(x.deck as never))) {
      if (c.type === 'enemy') {
        if (c.either) expect([c.enc, c.str, c.str === c.craft], c.id).toEqual([1, c.str, true]);
        else if (c.enc === 2) expect([c.str !== undefined, c.craft], c.id).toEqual([true, undefined]);
        else expect([c.enc, c.craft !== undefined, c.str], c.id).toEqual([3, true, undefined]);
      } else {
        const typeEnc: Record<string, number> = { event: 1, stranger: 4, object: 5, magic: 5, follower: 5, place: 6 };
        // 龙脊隘口、献祭石：卡面印 1
        const want = ['dragonspine_pass', 'sacrificial_stone'].includes(c.id) ? 1 : typeEnc[c.type];
        expect(c.enc, c.id).toBe(want);
      }
    }
    // 瓦斯拉克斯邪教徒用力量（2），格里利普斯用智力（3），卡多鲁斯按较弱属性（1）
    expect(Object.keys(DRAGON_CULTIST_LORD)).toHaveLength(9);
    for (const [id, lord] of Object.entries(DRAGON_CULTIST_LORD)) {
      expect(card(id).enc, id).toBe({ varthrax: 2, cadorus: 1, grilipus: 3 }[lord]);
      expect(card(id).text, id).toContain(`若${DRACONIC_LORDS.find((l) => l.id === lord)!.name}是龙王，此邪教徒的攻击骰 +3。`);
    }
    const either = DRAGON_CARDS.filter((c) => c.either && c.deck !== 'draconic').map((c) => c.id).sort();
    expect(either).toEqual(['cadorus_acolyte', 'cadorus_archpriest', 'cadorus_priestess', 'eastern_dragon_g']);
    // 喷吐
    expect(DRAGON_BREATH.sort()).toEqual([
      'amber_dragon', 'amphiptere_g', 'fire_drake', 'frost_drake_dragon', 'gilded_dragon', 'inferno_dragon', 'mountain_dragon_g', 'plague_dragon',
      'radiant_dragon', 'shadow_dragon', 'spectral_dragon', 'storm_dragon', 'swamp_dragon', 'vapour_dragon', 'venomous_dragon', 'volcanic_dragon',
    ]);
    for (const id of DRAGON_BREATH) expect(card(id).sub, id).toBe('dragon');
    // 灵能战斗前喷吐的是智力龙
    for (const id of DRAGON_BREATH.filter((x) => card(x).text.includes('灵能战斗之前'))) expect(card(id).craft, id).toBeDefined();
    expect(card('gilded_dragon').text).toContain('灵能战斗之前'); // FAQ 勘误
    expect(Object.values(DRAGON_KING_BOOST).length).toBe(6);
    for (const [id, lord] of Object.entries(DRAGON_KING_BOOST)) expect(card(id).text, id).toContain(`若${DRACONIC_LORDS.find((l) => l.id === lord)!.name}是龙王`);
    for (const id of Object.keys(DRAGON_ON_REVEAL)) expect(card(id).text, id).toContain('翻开时');
  });

  it('items: weapons, armour, mods', () => {
    const sub = (s: string) => DRAGON_CARDS.filter((c) => c.sub === s).map((c) => c.id).sort();
    expect(sub('weapon')).toEqual(['dragon_bane', 'dragon_talon', 'exorcists_blade', 'holy_lance_g', 'psionic_wand']);
    expect(sub('armour')).toEqual(['dragon_helm', 'dragonscale_shirt']);
    expect(card('golden_gauntlet').mods).toEqual({ str: 2 });
    expect(card('dragon_helm').mods).toEqual({ battle: 1 });
    expect(card('wyrm_slayer').mods).toEqual({ battle: 2 });
    expect(card('holy_lance_g').mods).toEqual({ battle: 1, vsDragon: 2, forbid: 'evil' });
  });

  it('draconic lords', () => {
    expect(DRACONIC_LORDS.map((l) => [l.en, l.str, l.craft, l.lives, l.rageDiscards, l.deck])).toEqual([
      ['Varthrax', 14, 10, 5, 'follower', 'varthrax'],
      ['Cadorus', 12, 12, 5, 'object', 'cadorus'],
      ['Grilipus', 10, 14, 5, 'spell', 'grilipus'],
    ]);
    expect(DRAGON_DECKS).toEqual({ varthrax: 'varthrax', cadorus: 'cadorus', grilipus: 'grilipus' });
    for (const l of DRACONIC_LORDS) {
      const c = card(l.card);
      expect([c.deck, c.type, c.sub, c.str, c.craft, c.either, c.enc]).toEqual(['draconic', 'enemy', undefined, l.str, l.craft, true, undefined]);
      expect(c.text).toContain(`龙怒：${l.rage}`);
      expect(l.rage).toContain({ follower: '随从', object: '物品', spell: '法术' }[l.rageDiscards]);
    }
    for (const [id, lord] of Object.entries(DRAGON_CARD_LORD)) expect(card(id).deck).toBe(lord);
    expect(Object.keys(DRAGON_CARD_LORD)).toHaveLength(DRAGON_CARDS.filter((c) => LORD_DECKS.includes(c.deck as never)).length);
  });

  it('id conventions', () => {
    for (const c of DRAGON_CARDS) {
      expect(c.pack).toBe('dragon');
      expect(c.id).toMatch(/^[a-z0-9_]+$/);
      expect(c.text.length, c.id).toBeGreaterThan(0);
      expect(c.name.length, c.id).toBeGreaterThan(0);
      if (c.deck === 'ending') expect(c.id.startsWith('end_')).toBe(true);
      else expect(c.id.startsWith('end_'), c.id).toBe(false);
      if (c.deck === 'draconic') expect(c.id.startsWith('lord_'), c.id).toBe(true);
      if (LORD_DECKS.includes(c.deck as never)) expect(c.enc, c.id).toBeGreaterThan(0);
      else expect(c.enc, c.id).toBeUndefined();
      expect([c.when, c.price, c.needsBoard], c.id).toEqual([undefined, undefined, undefined]);
      // kindOf 会把 _r/_d/_t/_c/_h/_w/_s/_b/_x/_v 结尾当作其他扩展的重印；本扩展只用 '_g'
      expect(/_(r|d|t|c|h|w|s|b|x|v|adv)$/.test(c.id), c.id).toBe(false);
    }
    const g = DRAGON_CARDS.filter((c) => c.id.endsWith('_g')).map((c) => c.id).sort();
    expect(g).toEqual([...Object.keys(DRAGON_REPRINTS), ...Object.keys(DRAGON_SHARED)].sort());
  });

  it('alternative endings', () => {
    const endings = DRAGON_CARDS.filter((c) => c.deck === 'ending');
    expect(endings.map((c) => c.en).sort()).toEqual(['Domain of Dragons', 'Dragon King', 'Dragon Slayers']);
    for (const id of [...DRAGON_REVEALED_ONLY, ...DRAGON_HIDDEN_ONLY, ...Object.keys(DRAGON_ENDING_USES)]) expect(card(id).deck).toBe('ending');
    expect(DRAGON_REVEALED_ONLY.sort()).toEqual(['end_domain_of_dragons', 'end_dragon_slayers']);
    expect(DRAGON_HIDDEN_ONLY).toEqual([]);
    expect(Object.keys(DRAGON_ENDING_USES).sort()).toEqual(endings.map((c) => c.id).sort());
    expect(card('end_dragon_king').text).toContain(`力量 ${DRAGON_KING_ENDING_STATS.str}，智力 ${DRAGON_KING_ENDING_STATS.craft}，生命 ${DRAGON_KING_ENDING_STATS.lives}`);
    for (const l of DRACONIC_LORDS) expect(card('end_domain_of_dragons').text).toContain(`${l.name}牌堆`);
  });

  it('dragon realm overlay maps onto the base inner region', () => {
    expect(DRAGON_REALM_SPACES.map((s) => s.id)).toEqual([...INNER, 'crown']);
    expect(DRAGON_REALM_PATHS).toEqual(INNER_PATHS);
    for (const s of DRAGON_REALM_SPACES) {
      const b = main.get(s.id)!;
      expect([s.pack, s.region, s.gx, s.gy], s.id).toEqual(['dragon', b.region, b.gx, b.gy]);
    }
    expect(DRAGON_REALM_SPACES.map((s) => s.en)).toEqual([
      'Plain of Peril', 'Dragonstone Mines', 'Vampiric Dragon', 'Dragon Hatchery', 'Valley of Fire', 'Hydra Dragon', 'Covetous Dragon', 'Dragonbone Crypt', 'Crown of Command',
    ]);
    // 危难平原、烈焰谷与主版图同名同文
    for (const id of ['i0', 'i4']) {
      const s = DRAGON_REALM_SPACES.find((x) => x.id === id)!;
      const b = main.get(id)!;
      expect([s.kind, s.name, s.en, s.text]).toEqual([b.kind, b.name, b.en, b.text]);
    }
    for (const id of DRAGON_REALM_SCALING) expect(DRAGON_REALM_SPACES.find((x) => x.id === id)!.text, id).toContain('所有龙主卡上每有 1 枚龙鳞');
    const sp = (k: string) => DRAGON_REALM_SPACES.find((x) => x.kind === k)!;
    expect(sp('dr_mines').text).toContain('减去你的力量');
    expect(sp('dr_crypt').text).toContain('减去你的智力');
    expect(sp('dr_mines').text).toContain(`4–5）${main.get('m12')!.name}；6 及以上）${main.get('o6')!.name}`);
    expect(sp('dr_crypt').text).toContain(`4–5）${main.get('m4')!.name}；6 及以上）${main.get('o2')!.name}`);
    for (const [k, base] of Object.entries(DRAGON_REALM_ALIAS)) expect(main.get(INNER.find((id) => main.get(id)!.kind === base)!)!.id).toBe(DRAGON_REALM_SPACES.find((x) => x.kind === k)!.id);
    expect(sp('dr_crown').text).toBe(DRAGON_CROWN_TEXT);
  });

  it('dragon tower overlay: single spiral path', () => {
    const t = DRAGON_TOWER_SPACES;
    expect(t).toHaveLength(16);
    expect(t.map((s) => s.id)).toEqual([...Array.from({ length: 15 }, (_, i) => `dt${i}`), 'crown']);
    expect(t.map((s) => s.draw)).toEqual([1, 2, 1, 2, 1, 2, 3, 2, 3, 2, 3, 4, 3, 4, 3, 0]);
    expect(t.filter((s) => s.stairway).map((s) => s.id)).toEqual(['dt1', 'dt3', 'dt5', 'dt7', 'dt9', 'dt11', 'dt13']);
    expect([t[0].en, t[15].en, t[15].text]).toEqual(['Plain of Peril', 'Crown of Command', DRAGON_CROWN_TEXT]);
    for (const s of t.slice(0, 15)) {
      expect(s.text.startsWith(`抽 ${s.draw} 张牌。`), s.id).toBe(true);
      expect(s.text.includes('后退 1 格'), s.id).toBe(s.stairway);
    }
  });

  it('no id collisions with other data files; reprints match their originals', () => {
    const others = collect<CardDef>(isCard);
    const otherCards = new Map(others.map((c) => [c.id, c]));
    const otherChars = new Set(collect<CharacterDef>(isChar).map((c) => c.id));
    expect(otherCards.size).toBeGreaterThan(100);
    const ids = DRAGON_CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(otherCards.has(id), id).toBe(false);
      expect(otherChars.has(id), id).toBe(false);
    }
    for (const ch of DRAGON_CHARACTERS) {
      expect(otherChars.has(ch.id), ch.id).toBe(false);
      expect(otherCards.has(ch.id), ch.id).toBe(false);
      expect(ids.includes(ch.id), ch.id).toBe(false);
    }
    // 重印牌：中文名、英文名、类型、数值一致；文字一致（Miser Dragon 龙牌版没有引言，只比效果句）
    for (const [id, src] of Object.entries(DRAGON_REPRINTS)) {
      const o = otherCards.get(src);
      expect(o, src).toBeDefined();
      const c = card(id);
      expect([c.name, c.en, c.type, c.sub, c.str, c.craft, c.either, c.mods], id).toEqual([o!.name, o!.en, o!.type, o!.sub, o!.str, o!.craft, o!.either, o!.mods]);
      if (id === 'miser_dragon_g') expect(o!.text.endsWith(c.text.replace('若你杀死这条龙，', ''))).toBe(true);
      else expect(c.text, id).toBe(o!.text);
    }
    // 其余英文同名的已有牌效果都不同（不是重印）
    const byEn = new Map<string, CardDef[]>();
    // 之后收录的扩展把龙牌当原牌重印（如冥界 mist_dragon_n、深渊国度 dracolich_u），不算同名
    const laterReprint = (o: CardDef) => DRAGON_CARDS.some((x) => o.id === `${x.id}_n` || o.id === `${x.id}_u`);
    for (const c of others) if (!laterReprint(c)) byEn.set(c.en, [...(byEn.get(c.en) ?? []), c]);
    const same = DRAGON_CARDS.filter((x) => !x.id.endsWith('_g') && byEn.has(x.en)).map((x) => x.id);
    expect(same).toEqual(['frost_drake_dragon']);
    for (const id of same) for (const o of byEn.get(card(id).en)!) expect(o.text, `${id} vs ${o.id}`).not.toBe(card(id).text);
  });

  it('characters', () => {
    const start: Record<string, [string, string, number, number, number, number, number, number]> = {
      'Dragon Hunter': ['Ruins', 'neutral', 3, 3, 4, 2, 0, 3],
      'Fire Wizard': ['Sentinel', 'neutral', 2, 4, 4, 3, 0, 3],
      'Dragon Rider': ['Forest', 'good', 3, 4, 4, 3, 0, 2],
      Conjurer: ['City', 'good', 2, 4, 4, 1, 1, 3],
      'Dragon Priestess': ['Temple', 'evil', 2, 4, 4, 5, 2, 5],
      Minotaur: ['Crags', 'evil', 4, 2, 5, 2, 0, 2],
    };
    expect(DRAGON_CHARACTERS.map((c) => c.en).sort()).toEqual(Object.keys(start).sort());
    for (const ch of DRAGON_CHARACTERS) {
      const [sp, align, s, c, l, f, spells, n] = start[ch.en];
      expect(ch.pack).toBe('dragon');
      expect(main.get(ch.start)!.en).toBe(sp);
      expect([ch.align, ch.str, ch.craft, ch.life, ch.fate, ch.spells], ch.id).toEqual([align, s, c, l, f, spells]);
      expect(ch.abilities, ch.id).toHaveLength(n);
    }
    const hunter = DRAGON_CHARACTERS.find((c) => c.id === 'dragon_hunter')!;
    expect(hunter.items).toEqual(['p_axe']);
    const axe = collect<CardDef>(isCard).find((c) => c.id === 'p_axe');
    expect(axe?.en).toBe('Axe');
  });
});
