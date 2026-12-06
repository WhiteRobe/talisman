import { describe, it, expect } from 'vitest';
import type { CardDef, CharacterDef, SpaceDef } from '../src/data/types';
import {
  DARKBOUND,
  LIGHTBOUND,
  WOODLAND_CARDS,
  WOODLAND_CHARACTERS,
  WOODLAND_DESTINY_SIDE,
  WOODLAND_ENDING_REQUIRES,
  WOODLAND_FATEBOUND,
  WOODLAND_HIDDEN_ONLY,
  WOODLAND_REVEALED_ONLY,
  WOODLAND_TRINKETS,
} from '../src/data/woodland';
import {
  BLASTED_HEATH,
  CROSSROADS,
  FAERIE_RING,
  MABS_LAIR,
  MEETING_WITH_DESTINY,
  MYSTIC_GLEN,
  SWAMPLAND,
  WITCH_TREE,
  WOODLAND,
  WOODLAND_ALWAYS_DRAW,
  WOODLAND_ENTRANCE,
  WOODLAND_GATE,
  WOODLAND_NEXT,
  WOODLAND_PREV,
  WOODLAND_SPACES,
} from '../src/data/woodland-board';
import { WOODLAND_H, WOODLAND_RECTS, WOODLAND_W } from '../src/client/game/woodland-layout';
import { SPACES } from '../src/data/board';

// 其他所有数据文件（不经过 index.ts，它可能正被别的改动编辑）
const OTHER = import.meta.glob('../src/data/*.ts', { eager: true }) as Record<string, Record<string, unknown>>;

function collect<T extends { id: string }>(pred: (x: unknown) => boolean): T[] {
  const out: T[] = [];
  for (const [path, mod] of Object.entries(OTHER)) {
    if (/\/(index|chars|woodland|woodland-chars|woodland-board|types)\.ts$/.test(path)) continue;
    for (const v of Object.values(mod)) if (Array.isArray(v)) for (const x of v) if (pred(x)) out.push(x as T);
  }
  return out;
}
const isCard = (x: unknown) => !!x && typeof x === 'object' && 'deck' in x && 'copies' in x;
const isChar = (x: unknown) => !!x && typeof x === 'object' && 'life' in x && 'fate' in x && 'abilities' in x;
const isSpace = (x: unknown) => !!x && typeof x === 'object' && 'region' in x && 'kind' in x;

function copies(deck: string, f: (c: CardDef) => boolean = () => true): number {
  return WOODLAND_CARDS.filter((c) => c.deck === deck && f(c)).reduce((n, c) => n + c.copies, 0);
}
const card = (id: string) => WOODLAND_CARDS.find((c) => c.id === id)!;
const space = (id: string) => WOODLAND_SPACES.find((s) => s.id === id)!;

describe('woodland expansion', () => {
  it('official R4 component counts', () => {
    expect(copies('woodland')).toBe(103);
    expect(copies('adventure')).toBe(10);
    expect(copies('path')).toBe(20);
    expect(copies('destiny')).toBe(14);
    expect(copies('spell')).toBe(5);
    expect(copies('ending')).toBe(3);
    expect(WOODLAND_CHARACTERS).toHaveLength(5);
    const decks = ['woodland', 'adventure', 'path', 'destiny', 'spell', 'ending'];
    expect(WOODLAND_CARDS.every((c) => decks.includes(c.deck))).toBe(true);
    // 路途 / 天命牌各 1 张
    expect(WOODLAND_CARDS.filter((c) => c.deck === 'path' || c.deck === 'destiny').every((c) => c.copies === 1)).toBe(true);
  });

  it('woodland deck type counts', () => {
    const n = (t: string) => copies('woodland', (c) => c.type === t);
    expect(n('event')).toBe(12);
    expect(n('enemy')).toBe(37);
    expect(n('stranger')).toBe(14);
    expect(n('follower')).toBe(8);
    expect(n('object')).toBe(7);
    expect(n('magic')).toBe(13);
    expect(n('place')).toBe(12);
    // 敌人子类型
    const s = (sub: string) => copies('woodland', (c) => c.type === 'enemy' && c.sub === sub);
    expect([s('animal'), s('dragon'), s('monster'), s('elemental'), s('fae'), s('spirit'), s('cultist'), s('norn')]).toEqual([10, 2, 2, 1, 19, 1, 1, 1]);
    // 力量敌人 19、智力敌人 18（宿命异种两者都有，按力量计）
    expect(copies('woodland', (c) => c.type === 'enemy' && c.enc === 2)).toBe(19);
    expect(copies('woodland', (c) => c.type === 'enemy' && c.enc === 3)).toBe(18);
  });

  it('adventure cards: Woodland restriction icon on all but Master of Fate', () => {
    const adv = WOODLAND_CARDS.filter((c) => c.deck === 'adventure');
    expect(adv.filter((c) => c.needsBoard === 'woodland').reduce((n, c) => n + c.copies, 0)).toBe(8);
    expect(card('master_of_fate').needsBoard).toBeUndefined();
    expect(WOODLAND_CARDS.filter((c) => c.deck !== 'adventure').every((c) => !c.needsBoard)).toBe(true);
    // 妖精小径：林地牌堆 2 张 + 冒险牌堆 2 张，同文字
    expect(card('faerie_trod').copies + card('faerie_trod_adv').copies).toBe(4);
    expect(card('faerie_trod_adv').text).toBe(card('faerie_trod').text);
  });

  it('id conventions, stats, helpers', () => {
    for (const c of WOODLAND_CARDS) {
      expect(c.pack).toBe('woodland');
      expect(c.id).toMatch(/^[a-z0-9_]+$/);
      expect(c.text.length, c.id).toBeGreaterThan(0);
      expect(c.name.length, c.id).toBeGreaterThan(0);
      if (c.deck === 'ending') expect(c.id.startsWith('end_')).toBe(true);
      else if (c.deck === 'spell') expect(c.when, c.id).toBeTruthy();
      else if (c.deck === 'path') expect(c.text, c.id).toMatch(/^旅途：[^\n]+\n天命：[^\n]+$/);
      else if (c.deck === 'destiny') expect(c.id.startsWith('the_')).toBe(true);
      else expect(c.enc, c.id).toBeGreaterThan(0);
      if (c.type === 'enemy') expect(c.str !== undefined || c.craft !== undefined, c.id).toBe(true);
      expect((c as CardDef & { price?: number }).price).toBeUndefined();
    }
    const wyrdling = card('wyrdling');
    expect([wyrdling.str, wyrdling.craft, wyrdling.either]).toEqual([6, 6, true]);
    // 天命牌：光明 7、黑暗 7，名字标注一致
    const sides = Object.values(WOODLAND_DESTINY_SIDE);
    expect(sides.filter((x) => x === 'light')).toHaveLength(7);
    expect(sides.filter((x) => x === 'dark')).toHaveLength(7);
    for (const [id, side] of Object.entries(WOODLAND_DESTINY_SIDE)) expect(card(id).name.endsWith(side === 'light' ? '（光明）' : '（黑暗）')).toBe(true);
    // 饰品 7 种
    expect(WOODLAND_TRINKETS.sort()).toEqual(['love_potion', 'lucky_coin', 'mabs_charm', 'mask_of_the_moon', 'personal_journal', 'token_of_promise', 'whetstone']);
    // 结局
    for (const id of [...WOODLAND_REVEALED_ONLY, ...WOODLAND_HIDDEN_ONLY, ...Object.keys(WOODLAND_ENDING_REQUIRES)]) expect(card(id).deck).toBe('ending');
    expect(WOODLAND_ENDING_REQUIRES.end_wanderlust.sort()).toEqual(['city', 'dungeon', 'highland', 'woodland']);
  });

  it('fatebound text: one lightbound and one darkbound effect, in card order', () => {
    // 40 种牌带命运之缚效果（波兰语 wiki 的图标）
    expect(WOODLAND_FATEBOUND).toHaveLength(40);
    for (const id of WOODLAND_FATEBOUND) {
      const t = card(id).text;
      expect(t.split(LIGHTBOUND).length - 1, id).toBe(1);
      expect(t.split(DARKBOUND).length - 1, id).toBe(1);
    }
    // 卡面顺序：黑暗在前的几张
    const darkFirst = (id: string) => card(id).text.indexOf(DARKBOUND) < card(id).text.indexOf(LIGHTBOUND);
    for (const id of ['boggart', 'oberon', 'faerie_wand', 'book_of_binding', 'oberons_gate', 'wyrdling', 'urdarbrunnr']) expect(darkFirst(id), id).toBe(true);
    for (const id of ['breeze_sylph', 'titania', 'faerie_gate', 'titanias_gate', 'cut_the_thread', 'forge_destiny', 'white_stag']) expect(darkFirst(id), id).toBe(false);
  });

  it('reprints keep the original text', () => {
    const other = new Map(collect<CardDef>(isCard).map((c) => [c.id, c]));
    const reprints = WOODLAND_CARDS.filter((c) => c.id.endsWith('_w'));
    expect(reprints.map((c) => c.id).sort()).toEqual([
      'bandit_w', 'black_unicorn_w', 'centaur_w', 'dryad_w', 'herbalist_w', 'leprechaun_stranger_w', 'lion_w', 'luck_fairy_w',
      'lucky_charm_w', 'pool_of_fortitude_w', 'pool_of_fortune_w', 'rune_gate_w', 'unicorn_w', 'well_of_life_w',
    ]);
    for (const r of reprints) {
      const src = other.get(r.id.slice(0, -2))!;
      expect(src, r.id).toBeTruthy();
      expect(r.en).toBe(src.en);
      // 黑独角兽林地版卡页写 “until defeated”（收割者版是 “until it is killed”）
      if (r.id === 'black_unicorn_w') expect(r.text).toBe(src.text.replace('直到被杀死', '直到被击败'));
      else expect(r.text).toBe(src.text);
    }
    expect(card('black_unicorn_w').sub).toBe('animal');
  });

  it('no id collisions with other data files', () => {
    const otherCards = new Set(collect<CardDef>(isCard).map((c) => c.id));
    const otherChars = new Set(collect<CharacterDef>(isChar).map((c) => c.id));
    expect(otherCards.size).toBeGreaterThan(100);
    const ids = WOODLAND_CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(otherCards.has(id), id).toBe(false);
      expect(otherChars.has(id), id).toBe(false);
    }
    for (const ch of WOODLAND_CHARACTERS) {
      expect(otherChars.has(ch.id), ch.id).toBe(false);
      expect(otherCards.has(ch.id), ch.id).toBe(false);
      expect(ids.includes(ch.id), ch.id).toBe(false);
    }
    expect(new Set(WOODLAND_CHARACTERS.map((c) => c.id)).size).toBe(5);

    const otherSpaces = new Set(collect<SpaceDef>(isSpace).filter((s) => s.pack !== 'woodland').map((s) => s.id));
    for (const s of WOODLAND_SPACES) expect(otherSpaces.has(s.id), s.id).toBe(false);
  });

  it('characters start on main-board spaces', () => {
    const main = new Map(SPACES.map((s) => [s.id, s]));
    const start: Record<string, string> = {
      'Ancient Oak': 'Forest', Leywalker: 'Portal of Power', Scout: 'Crags', 'Spider Queen': 'Cursed Glade', 'Totem Warrior': 'Forest',
    };
    for (const ch of WOODLAND_CHARACTERS) {
      expect(ch.pack).toBe('woodland');
      expect(main.has(ch.start), ch.start).toBe(true);
      expect(main.get(ch.start)!.en).toBe(start[ch.en]);
      expect(ch.abilities.length).toBeGreaterThan(0);
    }
    expect(WOODLAND_CHARACTERS.find((c) => c.en === 'Totem Warrior')!.items).toEqual(['p_axe']);
    // 每名角色都在能力里提到自己的标记
    const token: Record<string, string> = {
      'Ancient Oak': '生长标记', Leywalker: '传送门标记', Scout: '隐秘小径标记', 'Spider Queen': '蜘蛛标记', 'Totem Warrior': '图腾之灵标记',
    };
    for (const ch of WOODLAND_CHARACTERS) expect(ch.abilities.join(''), ch.en).toContain(token[ch.en]);
  });

  it('board: 29-space linear path from the Forest to the Meeting with Destiny', () => {
    expect(WOODLAND).toHaveLength(29);
    expect(WOODLAND_SPACES.map((s) => s.id)).toEqual(WOODLAND);
    expect(WOODLAND).toEqual(Array.from({ length: 29 }, (_, i) => `w${i + 1}`));
    expect(WOODLAND_SPACES.every((s) => s.region === 'woodland' && s.pack === 'woodland' && s.name && s.en && s.text)).toBe(true);
    expect(WOODLAND_GATE).toBe('o22');
    expect(SPACES.find((s) => s.id === WOODLAND_GATE)!.kind).toBe('forest');
    expect(WOODLAND[0]).toBe(WOODLAND_ENTRANCE);
    expect(WOODLAND[28]).toBe(MEETING_WITH_DESTINY);
    expect(space(WOODLAND_ENTRANCE).kind).toBe('woodland_entrance');
    expect(space(MEETING_WITH_DESTINY).kind).toBe('meeting_with_destiny');
    const named: [string, string][] = [
      [FAERIE_RING, 'faerie_ring'], [WITCH_TREE, 'witch_tree'], [CROSSROADS, 'crossroads'], [SWAMPLAND, 'swampland'],
      [BLASTED_HEATH, 'blasted_heath'], [MYSTIC_GLEN, 'mystic_glen'], [MABS_LAIR, 'mabs_lair'],
    ];
    for (const [id, kind] of named) expect(space(id).kind, id).toBe(kind);

    // 各种格子的数量（talismanwiki 格子页；泥沼按版图与波兰语 wiki）
    const count = (k: string) => WOODLAND_SPACES.filter((s) => s.kind === k).length;
    expect([count('glade'), count('woods'), count('thicket'), count('dense_forest'), count('faerie_village'), count('bog')]).toEqual([5, 4, 4, 3, 2, 2]);
    for (const k of ['woodland_entrance', 'faerie_ring', 'witch_tree', 'crossroads', 'swampland', 'blasted_heath', 'mystic_glen', 'mabs_lair', 'meeting_with_destiny'])
      expect(count(k), k).toBe(1);
    // 同类格子共用文字；抽牌格的 draw
    for (const s of WOODLAND_SPACES) expect(s.text).toBe(WOODLAND_SPACES.find((x) => x.kind === s.kind)!.text);
    const draw = (k: string) => WOODLAND_SPACES.find((s) => s.kind === k)!.draw;
    expect([draw('woodland_entrance'), draw('woods'), draw('glade'), draw('thicket'), draw('dense_forest'), draw('faerie_village'), draw('blasted_heath')]).toEqual([1, 1, 1, 2, 3, 1, 1]);
    expect(Object.keys(WOODLAND_ALWAYS_DRAW).sort()).toEqual(['bog', 'swampland']);
    // 主版图的树林与林地的树林是同一种格子
    expect(space('w2').text).toBe(SPACES.find((s) => s.kind === 'woods')!.text);

    // 前后链接
    for (let i = 0; i < 28; i++) {
      expect(WOODLAND_NEXT[WOODLAND[i]]).toBe(WOODLAND[i + 1]);
      expect(WOODLAND_PREV[WOODLAND[i + 1]]).toBe(WOODLAND[i]);
      const a = space(WOODLAND[i]);
      const b = space(WOODLAND[i + 1]);
      expect(Math.abs(a.gx - b.gx) + Math.abs(a.gy - b.gy), `${a.id}-${b.id}`).toBe(1);
    }
    expect(WOODLAND_NEXT[MEETING_WITH_DESTINY]).toBeUndefined();
    expect(WOODLAND_PREV[WOODLAND_ENTRANCE]).toBe(WOODLAND_GATE);
    expect(new Set(WOODLAND_SPACES.map((s) => `${s.gx},${s.gy}`)).size).toBe(29);
  });

  it('board matches the rulebook examples', () => {
    const at = (id: string, n: number) => WOODLAND[WOODLAND.indexOf(id) + n];
    const en = (id: string) => space(id).en;
    // 村庄（o0）逆时针掷 5：田野、森林、入口、树林、林间空地 → 林间空地是第 3 格
    const outer = SPACES.filter((s) => s.region === 'outer').map((s) => s.id);
    expect(outer[(outer.indexOf('o0') - 2 + outer.length) % outer.length]).toBe(WOODLAND_GATE);
    expect(en('w3')).toBe('Glade');
    // 从该林间空地顺箭头掷 4 停在女巫树
    expect(en(at('w3', 4))).toBe('Witch Tree');
    // 逆箭头掷 4：树林、入口、森林 → 第 4 步落在森林两侧的平原 / 田野
    expect(WOODLAND.indexOf('w3')).toBe(2);
    const gate = outer.indexOf(WOODLAND_GATE);
    expect([SPACES.find((s) => s.id === outer[gate - 1])!.en, SPACES.find((s) => s.id === outer[gate + 1])!.en].sort()).toEqual(['Fields', 'Plains']);
    // 不能从沼泽地直接走到妖精环：两格在路径上不相邻
    expect(Math.abs(WOODLAND.indexOf(SWAMPLAND) - WOODLAND.indexOf(FAERIE_RING))).toBeGreaterThan(1);
  });

  it('layout: every space has a rect inside the image', () => {
    expect([WOODLAND_W, WOODLAND_H]).toEqual([1550, 1365]);
    expect(Object.keys(WOODLAND_RECTS).sort()).toEqual([...WOODLAND].sort());
    for (const [id, [x0, y0, x1, y1]] of Object.entries(WOODLAND_RECTS)) {
      expect(x0, id).toBeGreaterThanOrEqual(0);
      expect(y0, id).toBeGreaterThanOrEqual(0);
      expect(x1, id).toBeLessThanOrEqual(WOODLAND_W);
      expect(y1, id).toBeLessThanOrEqual(WOODLAND_H);
      expect(x1 - x0, id).toBeGreaterThan(100);
      expect(y1 - y0, id).toBeGreaterThan(100);
    }
    // 格子中心互不落在别的格子里（拐角格的外接矩形可以有少量重叠）
    const center = (id: string) => {
      const [x0, y0, x1, y1] = WOODLAND_RECTS[id];
      return [(x0 + x1) / 2, (y0 + y1) / 2];
    };
    for (const a of WOODLAND) {
      const [cx, cy] = center(a);
      for (const b of WOODLAND) {
        if (a === b) continue;
        const [x0, y0, x1, y1] = WOODLAND_RECTS[b];
        expect(cx > x0 && cx < x1 && cy > y0 && cy < y1, `${a} centre in ${b}`).toBe(false);
      }
    }
  });
});
