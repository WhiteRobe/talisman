import { describe, it, expect } from 'vitest';
import type { CardDef, CharacterDef, SpaceDef } from '../src/data/types';
import {
  HIGHLAND_CARDS,
  HIGHLAND_CHARACTERS,
  HIGHLAND_GEMS,
  HIGHLAND_RELICS,
  HIGHLAND_REVEALED_ONLY,
  HIGHLAND_TRINKETS,
} from '../src/data/highland';
import {
  EYRIE,
  HIGHLAND,
  HIGHLAND_ALWAYS_DRAW,
  HIGHLAND_ENTRANCE,
  HIGHLAND_GATE,
  HIGHLAND_NEXT,
  HIGHLAND_PREV,
  HIGHLAND_SPACES,
  LOST_CITY,
  MOUNTAIN_PASS,
  RIDGEWAY,
} from '../src/data/highland-board';
import { HIGHLAND_H, HIGHLAND_RECTS, HIGHLAND_W } from '../src/client/game/highland-layout';
import { SPACES } from '../src/data/board';

// 其他所有数据文件（不经过 index.ts，它可能正被别的改动编辑）
const OTHER = import.meta.glob('../src/data/*.ts', { eager: true }) as Record<string, Record<string, unknown>>;

function collect<T extends { id: string }>(pred: (x: unknown) => boolean): T[] {
  const out: T[] = [];
  for (const [path, mod] of Object.entries(OTHER)) {
    if (/\/(index|chars|highland|highland-chars|highland-board|types)\.ts$/.test(path)) continue;
    for (const v of Object.values(mod)) if (Array.isArray(v)) for (const x of v) if (pred(x)) out.push(x as T);
  }
  return out;
}
const isCard = (x: unknown) => !!x && typeof x === 'object' && 'deck' in x && 'copies' in x;
const isChar = (x: unknown) => !!x && typeof x === 'object' && 'life' in x && 'fate' in x && 'abilities' in x;
const isSpace = (x: unknown) => !!x && typeof x === 'object' && 'region' in x && 'kind' in x;

function copies(deck: string, f: (c: CardDef) => boolean = () => true): number {
  return HIGHLAND_CARDS.filter((c) => c.deck === deck && f(c)).reduce((n, c) => n + c.copies, 0);
}
const space = (id: string) => HIGHLAND_SPACES.find((s) => s.id === id)!;

describe('highland expansion', () => {
  it('official R4 component counts', () => {
    expect(copies('highland')).toBe(142);
    expect(copies('adventure')).toBe(12);
    expect(copies('spell')).toBe(10);
    expect(copies('relic')).toBe(4);
    expect(copies('ending')).toBe(3);
    expect(HIGHLAND_CHARACTERS).toHaveLength(6);
    const decks = ['highland', 'adventure', 'spell', 'relic', 'ending'];
    expect(HIGHLAND_CARDS.every((c) => decks.includes(c.deck))).toBe(true);
  });

  it('highland deck type counts', () => {
    const n = (t: string) => copies('highland', (c) => c.type === t);
    expect(n('event')).toBe(12);
    expect(n('enemy')).toBe(50);
    expect(n('stranger')).toBe(12);
    expect(n('follower')).toBe(12);
    expect(n('object')).toBe(21);
    expect(n('magic')).toBe(23);
    expect(n('place')).toBe(12);
    // 敌人子类型
    const s = (sub: string) => copies('highland', (c) => c.type === 'enemy' && c.sub === sub);
    expect([s('animal'), s('dragon'), s('monster'), s('spirit'), s('cultist'), s('elemental')]).toEqual([10, 5, 14, 15, 2, 4]);
  });

  it('adventure cards: Highland restriction icon on all but Rune Gate', () => {
    const adv = HIGHLAND_CARDS.filter((c) => c.deck === 'adventure');
    expect(adv.filter((c) => c.needsBoard === 'highland').reduce((n, c) => n + c.copies, 0)).toBe(10);
    expect(adv.find((c) => c.en === 'Rune Gate')!.needsBoard).toBeUndefined();
    expect(HIGHLAND_CARDS.filter((c) => c.deck !== 'adventure').every((c) => !c.needsBoard)).toBe(true);
  });

  it('id conventions, stats, helpers', () => {
    for (const c of HIGHLAND_CARDS) {
      expect(c.pack).toBe('highland');
      expect(c.id).toMatch(/^[a-z0-9_]+$/);
      expect(c.text.length, c.id).toBeGreaterThan(0);
      expect(c.name.length, c.id).toBeGreaterThan(0);
      if (c.deck === 'ending') expect(c.id.startsWith('end_')).toBe(true);
      else if (c.deck === 'spell') expect(c.when, c.id).toBeTruthy();
      else expect(c.enc, c.id).toBeGreaterThan(0);
      if (c.type === 'enemy') expect(c.str !== undefined || c.craft !== undefined, c.id).toBe(true);
      expect((c as CardDef & { price?: number }).price).toBeUndefined();
    }
    for (const id of HIGHLAND_REVEALED_ONLY) expect(HIGHLAND_CARDS.some((c) => c.id === id)).toBe(true);
    expect(HIGHLAND_RELICS.sort()).toEqual(['arnkell', 'dreadwing', 'rage_talon', 'windlord_amulet']);
    for (const id of Object.keys(HIGHLAND_GEMS)) expect(HIGHLAND_CARDS.some((c) => c.id === id)).toBe(true);
    // 饰品：20 种（宝石 4 种 + 魔法饰品 + 6 瓶药水）；磁石不是饰品
    expect(HIGHLAND_TRINKETS).toHaveLength(20);
    expect(HIGHLAND_TRINKETS.includes('lodestone')).toBe(false);
    const felclaw = HIGHLAND_CARDS.find((c) => c.id === 'felclaw')!;
    expect([felclaw.str, felclaw.craft, felclaw.either]).toEqual([6, 6, true]);
  });

  it('reprints keep the original text', () => {
    const other = new Map(collect<CardDef>(isCard).map((c) => [c.id, c]));
    const reprints = HIGHLAND_CARDS.filter((c) => c.id.endsWith('_h'));
    expect(reprints.length).toBe(21);
    for (const r of reprints) {
      const src = other.get(r.id.slice(0, -2))!;
      expect(src, r.id).toBeTruthy();
      expect(r.en).toBe(src.en);
      if (r.id !== 'unstable_potion_h' && r.id !== 'shiver_nymph_h') expect(r.text).toBe(src.text);
    }
  });

  it('no id collisions with other data files', () => {
    const otherCards = new Set(collect<CardDef>(isCard).map((c) => c.id));
    const otherChars = new Set(collect<CharacterDef>(isChar).map((c) => c.id));
    expect(otherCards.size).toBeGreaterThan(100);
    const ids = HIGHLAND_CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(otherCards.has(id), id).toBe(false);
      expect(otherChars.has(id), id).toBe(false);
    }
    for (const ch of HIGHLAND_CHARACTERS) {
      expect(otherChars.has(ch.id), ch.id).toBe(false);
      expect(otherCards.has(ch.id), ch.id).toBe(false);
    }
    expect(new Set(HIGHLAND_CHARACTERS.map((c) => c.id)).size).toBe(6);

    const otherSpaces = new Set(collect<SpaceDef>(isSpace).filter((s) => s.pack !== 'highland').map((s) => s.id));
    for (const s of HIGHLAND_SPACES) expect(otherSpaces.has(s.id), s.id).toBe(false);
  });

  it('characters start on main-board spaces', () => {
    const main = new Map(SPACES.map((s) => [s.id, s]));
    const start: Record<string, string> = {
      Alchemist: 'City', Highlander: 'Crags', Rogue: 'Tavern', Sprite: 'Forest', Valkyrie: 'Ruins', Vampiress: 'Graveyard',
    };
    for (const ch of HIGHLAND_CHARACTERS) {
      expect(ch.pack).toBe('highland');
      expect(main.has(ch.start), ch.start).toBe(true);
      expect(main.get(ch.start)!.en).toBe(start[ch.en]);
      expect(ch.abilities.length).toBeGreaterThan(0);
    }
    expect(HIGHLAND_CHARACTERS.find((c) => c.en === 'Alchemist')!.gold).toBe(5);
    expect(HIGHLAND_CHARACTERS.find((c) => c.en === 'Sprite')!.spells).toBe(2);
  });

  it('board: 29-space linear path from the Crags to the Eyrie', () => {
    expect(HIGHLAND).toHaveLength(29);
    expect(HIGHLAND_SPACES.map((s) => s.id)).toEqual(HIGHLAND);
    expect(HIGHLAND).toEqual(Array.from({ length: 29 }, (_, i) => `h${i + 1}`));
    expect(HIGHLAND_SPACES.every((s) => s.region === 'highland' && s.pack === 'highland' && s.name && s.en && s.text)).toBe(true);
    expect(HIGHLAND_GATE).toBe('o8');
    expect(SPACES.find((s) => s.id === HIGHLAND_GATE)!.en).toBe('Crags');
    expect(HIGHLAND[0]).toBe(HIGHLAND_ENTRANCE);
    expect(HIGHLAND[28]).toBe(EYRIE);
    expect(space(HIGHLAND_ENTRANCE).kind).toBe('highland_entrance');
    expect(space(EYRIE).kind).toBe('eyrie');
    expect(space(LOST_CITY).kind).toBe('lost_city');
    expect(space(MOUNTAIN_PASS).kind).toBe('mountain_pass');
    expect(space(RIDGEWAY).kind).toBe('ridgeway');

    // 各种格子的数量（talismanwiki 格子页）
    const count = (k: string) => HIGHLAND_SPACES.filter((s) => s.kind === k).length;
    expect([count('hills'), count('cliff'), count('ravine'), count('canyon'), count('precipice')]).toEqual([5, 6, 4, 3, 2]);
    for (const k of ['highland_entrance', 'ridgeway', 'ruined_mine', 'glacier', 'mountain_pass', 'waterfall', 'lost_city', 'ice_bridge', 'eyrie'])
      expect(count(k), k).toBe(1);
    // 同类格子共用文字；抽牌格的 draw
    for (const s of HIGHLAND_SPACES) expect(s.text).toBe(HIGHLAND_SPACES.find((x) => x.kind === s.kind)!.text);
    const draw = (k: string) => HIGHLAND_SPACES.find((s) => s.kind === k)!.draw;
    expect([draw('highland_entrance'), draw('hills'), draw('cliff'), draw('ravine'), draw('canyon')]).toEqual([1, 1, 1, 2, 3]);
    expect(draw('precipice')).toBe(1); // 只作抽牌格标记，实际张数由引擎钩子决定
    expect(Object.keys(HIGHLAND_ALWAYS_DRAW).sort()).toEqual(['mountain_pass', 'precipice']);

    // 前后链接
    for (let i = 0; i < 28; i++) {
      expect(HIGHLAND_NEXT[HIGHLAND[i]]).toBe(HIGHLAND[i + 1]);
      expect(HIGHLAND_PREV[HIGHLAND[i + 1]]).toBe(HIGHLAND[i]);
      // 路径上相邻的两格在逻辑网格上相邻
      const a = space(HIGHLAND[i]);
      const b = space(HIGHLAND[i + 1]);
      expect(Math.abs(a.gx - b.gx) + Math.abs(a.gy - b.gy), `${a.id}-${b.id}`).toBe(1);
    }
    expect(HIGHLAND_NEXT[EYRIE]).toBeUndefined();
    expect(HIGHLAND_PREV[HIGHLAND_ENTRANCE]).toBe(HIGHLAND_GATE);
    // 网格坐标互不重复
    expect(new Set(HIGHLAND_SPACES.map((s) => `${s.gx},${s.gy}`)).size).toBe(29);
  });

  it('board matches the rulebook examples', () => {
    const at = (id: string, n: number) => HIGHLAND[HIGHLAND.indexOf(id) + n];
    const en = (id: string) => space(id).en;
    // 礼拜堂（o6）掷 5：田野、峭壁、入口、丘陵、悬崖 → 入口是第 1 格，悬崖是第 3 格
    expect([en('h1'), en('h2'), en('h3')]).toEqual(['Highland Entrance', 'Hills', 'Cliff']);
    // 从悬崖顺箭头掷 4 停在废弃矿井
    expect(en(at('h3', 4))).toBe('Ruined Mine');
    // 从冰桥掷 6：冰桥与鹰王之巢之间相隔 2 格
    expect(HIGHLAND.indexOf(EYRIE) - HIGHLAND.findIndex((id) => en(id) === 'Ice Bridge')).toBe(2);
    // 不能从山口直接走到山脊道：两格在路径上不相邻
    expect(Math.abs(HIGHLAND.indexOf(MOUNTAIN_PASS) - HIGHLAND.indexOf(RIDGEWAY))).toBeGreaterThan(1);
  });

  it('layout: every space has a rect inside the image', () => {
    expect([HIGHLAND_W, HIGHLAND_H]).toEqual([1540, 1355]);
    expect(Object.keys(HIGHLAND_RECTS).sort()).toEqual([...HIGHLAND].sort());
    for (const [id, [x0, y0, x1, y1]] of Object.entries(HIGHLAND_RECTS)) {
      expect(x0, id).toBeGreaterThanOrEqual(0);
      expect(y0, id).toBeGreaterThanOrEqual(0);
      expect(x1, id).toBeLessThanOrEqual(HIGHLAND_W);
      expect(y1, id).toBeLessThanOrEqual(HIGHLAND_H);
      expect(x1 - x0, id).toBeGreaterThan(100);
      expect(y1 - y0, id).toBeGreaterThan(100);
    }
    // 格子中心互不落在别的格子里（拐角格的外接矩形可以有少量重叠）
    const center = (id: string) => {
      const [x0, y0, x1, y1] = HIGHLAND_RECTS[id];
      return [(x0 + x1) / 2, (y0 + y1) / 2];
    };
    for (const a of HIGHLAND) {
      const [cx, cy] = center(a);
      for (const b of HIGHLAND) {
        if (a === b) continue;
        const [x0, y0, x1, y1] = HIGHLAND_RECTS[b];
        expect(cx > x0 && cx < x1 && cy > y0 && cy < y1, `${a} centre in ${b}`).toBe(false);
      }
    }
  });
});
