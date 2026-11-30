import { describe, it, expect } from 'vitest';
import type { CardDef, SpaceDef } from '../src/data/types';
import {
  DEEP_REALMS,
  DEEP_REALMS_BONUS,
  DEEP_REALMS_BRIDGE_SPACES,
  DEEP_REALMS_CARDS,
  DEEP_REALMS_COUNTS_AS_TALISMAN,
  DEEP_REALMS_ENTRANCES,
  DEEP_REALMS_GRID,
  DEEP_REALMS_LINKS,
  DEEP_REALMS_LOOT,
  DEEP_REALMS_PRESS_ON,
  DEEP_REALMS_REPRINTS,
  DEEP_REALMS_RULERS,
  DEEP_REALMS_RULER_TEXT,
  DEEP_REALMS_SPACES,
  DEEP_REALMS_SPAN,
  DEEP_REALMS_SUBTYPE,
  DEEP_REALMS_TRAPS,
  DEEP_REALMS_TRAP_IGNORE,
  DEEP_REALMS_TUNNEL_SPACES,
  DEEP_REALMS_VARIABLE,
  DEEP_REALMS_VARIANTS,
  TRAP,
  isRatEnemy,
} from '../src/data/deep_realms';
import { CITY_NEXT, CITY_SPACES, DUNGEON, DUNGEON_SPACES, SPACES } from '../src/data/board';

const OTHER = import.meta.glob('../src/data/*.ts', { eager: true }) as Record<string, Record<string, unknown>>;
function collect<T>(pred: (x: unknown) => boolean): T[] {
  const out: T[] = [];
  for (const [path, mod] of Object.entries(OTHER)) {
    if (/\/(index|deep_realms|types)\.ts$/.test(path)) continue;
    for (const v of Object.values(mod)) if (Array.isArray(v)) for (const x of v) if (pred(x)) out.push(x as T);
  }
  return out;
}
const isCard = (x: unknown) => !!x && typeof x === 'object' && 'deck' in x && 'copies' in x;
const isChar = (x: unknown) => !!x && typeof x === 'object' && 'life' in x && 'fate' in x && 'abilities' in x;
const isSpace = (x: unknown) => !!x && typeof x === 'object' && 'region' in x && 'gx' in x && 'kind' in x;

const card = (id: string) => {
  const c = DEEP_REALMS_CARDS.find((x) => x.id === id);
  if (!c) throw new Error(`no card ${id}`);
  return c;
};
const sp = (id: string) => DEEP_REALMS_SPACES.find((s) => s.id === id)!;
function copies(deck: string, f: (c: CardDef) => boolean = () => true) {
  return DEEP_REALMS_CARDS.filter((c) => c.deck === deck && f(c)).reduce((n, c) => n + c.copies, 0);
}

describe('deep realms', () => {
  it('official component counts: 20 Bridge + 20 Tunnel cards, 6 spaces', () => {
    expect(copies('bridge')).toBe(20);
    expect(copies('tunnel')).toBe(20);
    expect(DEEP_REALMS_CARDS.every((c) => c.deck === 'bridge' || c.deck === 'tunnel')).toBe(true);
    const row = (d: string) => ['event', 'enemy', 'follower', 'object', 'magic', 'place', 'stranger'].map((t) => copies(d, (c) => c.type === t));
    expect(row('bridge')).toEqual([3, 10, 2, 2, 2, 1, 0]);
    expect(row('tunnel')).toEqual([5, 12, 0, 1, 2, 0, 0]);
    expect(Object.fromEntries(DEEP_REALMS_CARDS.filter((c) => c.copies > 1).map((c) => [c.id, c.copies]))).toEqual({ portcullis: 2 });
    // 巨鼠两个牌堆各 1 张（覆盖统计 21 / 19 的来源）
    expect(DEEP_REALMS_CARDS.filter((c) => c.en === 'Giant Rat').map((c) => [c.id, c.deck])).toEqual([['giant_rat_e', 'bridge'], ['giant_rat_u', 'tunnel']]);
    expect(DEEP_REALMS_SPACES).toHaveLength(6);
  });

  it('id conventions, encounter numbers, traps', () => {
    for (const c of DEEP_REALMS_CARDS) {
      expect(c.id).toMatch(/^[a-z0-9_]+$/);
      expect(c.pack).toBe('deep_realms');
      expect(c.text.length, c.id).toBeGreaterThan(0);
      expect(c.id.startsWith('end_')).toBe(false);
      if (c.type === 'enemy') {
        expect(c.enc, c.id).toBe(c.str !== undefined ? 2 : 3);
        expect((c.str === undefined) !== (c.craft === undefined), c.id).toBe(true);
      } else expect(c.enc, c.id).toBe(c.id === 'jinx' ? 1 : { event: 1, object: 5, magic: 5, follower: 5, place: 6 }[c.type as string]);
      // 重印后缀：桥 '_e'、隧道 '_u'；其他扩展的后缀都不能出现
      expect(/_(r|d|t|c|h|w|s|b|x|v|g|k|n|adv)$/.test(c.id), c.id).toBe(false);
      if (c.id.endsWith('_e')) expect(c.deck, c.id).toBe('bridge');
      if (c.id.endsWith('_u')) expect(c.deck, c.id).toBe('tunnel');
    }
    expect(DEEP_REALMS_TRAPS.sort()).toEqual(['akbars_revenge', 'falling_slab', 'portcullis', 'sliding_walls_tunnel', 'sphinx_of_khayu', 'turings_enigma']);
    expect(DEEP_REALMS_TRAPS.reduce((s, id) => s + card(id).copies, 0)).toBe(7);
    for (const id of Object.keys(DEEP_REALMS_TRAP_IGNORE)) expect(card(id).text).toContain('当你抽到陷阱时');
    for (const c of DEEP_REALMS_CARDS) expect(c.text.indexOf(TRAP), c.id).toBeLessThanOrEqual(0);
    for (const id of Object.keys(DEEP_REALMS_SUBTYPE)) expect([card(id).type, card(id).sub], id).toEqual(['enemy', undefined]);
    for (const [id, v] of Object.entries(DEEP_REALMS_VARIABLE)) {
      expect(card(id)[v.stat], id).toBe(0);
      expect(card(id).text, id).toContain(`掷 ${v.dice} 颗骰决定`);
    }
    expect(card(DEEP_REALMS_COUNTS_AS_TALISMAN[0]).type).toBe('magic');
  });

  it('spaces, realms and rulers', () => {
    expect(DEEP_REALMS_SPACES.map((s) => [s.id, s.en, s.region])).toEqual([
      ['x1', 'Rat Run', 'rat_lair'], ['x2', 'Old Sewers', 'rat_lair'], ['x3', "Rat's Nest", 'rat_lair'],
      ['x4', 'Skull Passage', 'wraith_domain'], ['x5', 'Catacombs', 'wraith_domain'], ['x6', 'Throne Room', 'wraith_domain'],
    ]);
    for (const [r, def] of Object.entries(DEEP_REALMS)) {
      expect(def.spaces.map((id) => sp(id).region)).toEqual([r, r, r]);
      expect(DEEP_REALMS_RULERS.find((x) => x.id === def.ruler)!.realm).toBe(r);
    }
    // 网格：4 × 2，不重叠（桥格占 2 列）
    const used = new Set<string>();
    for (const s of DEEP_REALMS_SPACES) {
      for (let i = 0; i < (DEEP_REALMS_SPAN[s.id] ?? 1); i++) {
        const k = `${s.gx + i},${s.gy}`;
        expect(used.has(k), s.id).toBe(false);
        used.add(k);
        expect(s.gx + i).toBeLessThan(DEEP_REALMS_GRID.cols);
        expect(s.gy).toBeLessThan(DEEP_REALMS_GRID.rows);
      }
    }
    expect(used.size).toBe(DEEP_REALMS_GRID.cols * DEEP_REALMS_GRID.rows);
    for (const id of DEEP_REALMS_BRIDGE_SPACES) expect([sp(id).draw, sp(id).text.startsWith('抽 2 张牌：从桥牌堆')], id).toEqual([2, true]);
    for (const id of DEEP_REALMS_TUNNEL_SPACES) expect(sp(id).text.startsWith('搜索隧道'), id).toBe(true);
    const [queen, lord] = DEEP_REALMS_RULERS;
    expect([queen.en, queen.space, queen.stat, queen.base, queen.perCard]).toEqual(['Rat Queen', 'x3', 'str', 3, 'object']);
    expect([lord.en, lord.space, lord.stat, lord.base, lord.perCard]).toEqual(['Wraith Lord', 'x6', 'craft', 4, 'treasure']);
    expect(sp('x3').text).toContain('力量为 3');
    expect(sp('x6').text).toContain('技巧为 4');
    // 平局 / 落败的去处：城市老鼠路、地下城黑暗大厅
    const city = new Map(CITY_SPACES.map((s) => [s.id, s]));
    const dungeon = new Map(DUNGEON_SPACES.map((s) => [s.id, s]));
    expect(city.get(queen.sendTo)!.en).toBe("Rat's Road");
    expect(dungeon.get(lord.sendTo)!.en).toBe('Hall of Darkness');
    expect(DEEP_REALMS_RULER_TEXT.rat_queen).toContain(city.get(queen.sendTo)!.name);
    expect(DEEP_REALMS_RULER_TEXT.wraith_lord).toContain(dungeon.get(lord.sendTo)!.name);
    expect(DEEP_REALMS_LOOT).toEqual({ x6: [{ deck: 'treasure', n: 3 }], x3: [{ deck: 'armoury', n: 2 }, { deck: 'emporium', n: 2 }] });
    expect(DEEP_REALMS_BONUS.rat_lair.match).toBe('rat');
    // 名字带 Rat 的敌人中文名都带“鼠”
    const all = [...DEEP_REALMS_CARDS, ...collect<CardDef>(isCard)];
    for (const c of all.filter((x) => x.type === 'enemy')) expect(isRatEnemy(c), c.id).toBe(/鼠/.test(c.name));
  });

  it('connections to the City and the Dungeon; movement', () => {
    const city = new Map(CITY_SPACES.map((s) => [s.id, s]));
    expect(Object.keys(DEEP_REALMS_LINKS).sort()).toEqual(['x1', 'x2', 'x4', 'x5']);
    expect([city.get(DEEP_REALMS_LINKS.x1)!.en, city.get(DEEP_REALMS_LINKS.x2)!.en]).toEqual(['North Side Alley', "Thieves' Alley"]);
    // 两格都是街道且相邻（盗贼巷 → 北侧小巷）
    expect(CITY_NEXT[DEEP_REALMS_LINKS.x2]).toBe(DEEP_REALMS_LINKS.x1);
    expect([DEEP_REALMS_LINKS.x4, DEEP_REALMS_LINKS.x5]).toEqual(['d8', 'd9']);
    expect(DUNGEON.indexOf('d9') - DUNGEON.indexOf('d8')).toBe(1);
    // 鼠后巢穴只连城市，亡灵领主领域只连地下城
    for (const [x, s] of Object.entries(DEEP_REALMS_LINKS)) {
      expect(sp(x).region === 'rat_lair' ? city.has(s) : DUNGEON.includes(s), x).toBe(true);
      expect(DEEP_REALMS_ENTRANCES[s]).toBe(x);
    }
    expect(DEEP_REALMS_PRESS_ON).toEqual({ x1: 'x4', x4: 'x1', x2: 'x3', x5: 'x6' });
    // 格子 id 与所有其他版图不冲突
    const otherSpaces = new Set([...SPACES.filter((s) => s.pack !== 'deep_realms').map((s) => s.id), ...collect<SpaceDef>(isSpace).filter((s) => s.pack !== 'deep_realms').map((s) => s.id)]);
    for (const s of DEEP_REALMS_SPACES) expect(otherSpaces.has(s.id), s.id).toBe(false);
  });

  it('no id collisions with other data files; reprints match their originals', () => {
    const others = collect<CardDef>(isCard);
    const otherCards = new Map(others.map((c) => [c.id, c]));
    const otherChars = new Set(collect<{ id: string }>(isChar).map((c) => c.id));
    const ids = DEEP_REALMS_CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(otherCards.has(id), id).toBe(false);
      expect(otherChars.has(id), id).toBe(false);
    }
    expect(Object.keys(DEEP_REALMS_REPRINTS)).toHaveLength(15);
    for (const [id, src] of Object.entries(DEEP_REALMS_REPRINTS)) {
      const o = otherCards.get(src);
      expect(o, src).toBeDefined();
      const c = card(id);
      expect([c.name, c.en, c.type, c.sub, c.str, c.craft, c.enc, c.text, c.copies], id).toEqual([o!.name, o!.en, o!.type, o!.sub, o!.str, o!.craft, o!.enc, o!.text, 1]);
    }
    // 同名同文但子类型 / 陷阱关键字不同
    for (const [id, src] of Object.entries(DEEP_REALMS_VARIANTS)) {
      const o = otherCards.get(src)!;
      expect([card(id).name, card(id).en], id).toEqual([o.name, o.en]);
      if (id === 'sliding_walls_tunnel') expect(card(id).text.startsWith(TRAP)).toBe(true);
      else expect([card(id).text, card(id).sub !== o.sub], id).toEqual([o.text, true]);
    }
    expect([card('vampire_bats_bridge').sub, card('crawling_slime_bridge').sub]).toEqual(['animal', 'elemental']);
    // 其余英文同名的已有牌：只有上面列出的变体（没有漏标的重印）
    const byEn = new Set(others.filter((o) => !/_n$/.test(o.id)).map((o) => o.en));
    const same = DEEP_REALMS_CARDS.filter((x) => !/_(e|u)$/.test(x.id) && byEn.has(x.en)).map((x) => x.id).sort();
    expect(same).toEqual(Object.keys(DEEP_REALMS_VARIANTS).sort());
  });
});
