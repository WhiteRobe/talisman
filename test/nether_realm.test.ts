import { describe, it, expect } from 'vitest';
import type { CardDef } from '../src/data/types';
import {
  NETHER_BREATH,
  NETHER_CARDS,
  NETHER_COMBAT_HOOKS,
  NETHER_DECK_NEEDS_ENDING,
  NETHER_ENDING_IDS,
  NETHER_ENDING_RULES,
  NETHER_FORMS,
  NETHER_HIDDEN_ONLY,
  NETHER_REPRINTS,
  NETHER_REVEALED_ONLY,
  NETHER_VARIABLE_STAT,
} from '../src/data/nether_realm';

// 其他所有数据文件（不经过 index.ts，它可能正被别的改动编辑）
const OTHER = import.meta.glob('../src/data/*.ts', { eager: true }) as Record<string, Record<string, unknown>>;
function collect<T>(pred: (x: unknown) => boolean): T[] {
  const out: T[] = [];
  for (const [path, mod] of Object.entries(OTHER)) {
    if (/\/(index|chars|nether_realm|nether_realm-chars|types)\.ts$/.test(path)) continue;
    for (const v of Object.values(mod)) if (Array.isArray(v)) for (const x of v) if (pred(x)) out.push(x as T);
  }
  return out;
}
const isCard = (x: unknown) => !!x && typeof x === 'object' && 'deck' in x && 'copies' in x;
const isChar = (x: unknown) => !!x && typeof x === 'object' && 'life' in x && 'fate' in x && 'abilities' in x;

const card = (id: string) => {
  const c = NETHER_CARDS.find((x) => x.id === id);
  if (!c) throw new Error(`no card ${id}`);
  return c;
};
const deck = NETHER_CARDS.filter((c) => c.deck === 'nether');
const n = (f: (c: CardDef) => boolean) => deck.filter(f).reduce((s, c) => s + c.copies, 0);

describe('nether realm', () => {
  it('official component counts: 36 Nether cards + 3 endings', () => {
    expect(n(() => true)).toBe(36);
    expect(deck).toHaveLength(36);
    expect(deck.every((c) => c.copies === 1)).toBe(true);
    expect(NETHER_CARDS.filter((c) => c.deck === 'ending')).toHaveLength(3);
    expect(NETHER_CARDS.every((c) => c.deck === 'nether' || c.deck === 'ending')).toBe(true);
    // 事件 6、随从 2、敌人 28（龙 8、灵体 8、怪物 8、构装体 3、邪教徒 1）
    expect([n((c) => c.type === 'event'), n((c) => c.type === 'follower'), n((c) => c.type === 'enemy')]).toEqual([6, 2, 28]);
    expect(['dragon', 'spirit', 'monster', 'construct', 'cultist'].map((s) => n((c) => c.sub === s))).toEqual([8, 8, 8, 3, 1]);
  });

  it('id conventions, encounter numbers and stats', () => {
    for (const c of NETHER_CARDS) {
      expect(c.id).toMatch(/^[a-z0-9_]+$/);
      expect(c.pack).toBe('nether_realm');
      expect(c.text.length, c.id).toBeGreaterThan(0);
      expect(c.name.length, c.id).toBeGreaterThan(0);
      expect(c.id.startsWith('end_'), c.id).toBe(c.deck === 'ending');
      if (c.deck === 'ending') {
        expect(c.enc, c.id).toBeUndefined();
        continue;
      }
      if (c.type === 'enemy') {
        expect(c.enc, c.id).toBe(c.str !== undefined ? 2 : 3);
        expect((c.str === undefined) !== (c.craft === undefined), c.id).toBe(true);
      } else expect(c.enc, c.id).toBe(1);
      // 本扩展重印后缀只用 '_n'；其他扩展的后缀都不能出现
      expect(/_(r|d|t|c|h|w|s|b|x|v|g|k|e|u|adv)$/.test(c.id), c.id).toBe(false);
    }
    expect([card('atlas_ogre').str, card('titan_wraith').craft, card('boukha').craft, card('poldhu').str]).toEqual([12, 13, 8, 9]);
    expect(NETHER_BREATH.sort()).toEqual(['arcane_dragon', 'nether_wyrm', 'storm_dragon_n']);
    for (const [id, f] of Object.entries(NETHER_FORMS)) {
      expect(f.values).toHaveLength(6);
      for (const v of new Set(f.values)) expect(card(id).text, id).toContain(`${f.stat === 'str' ? '力量' : '技巧'} ${v}）`);
    }
    for (const id of [...Object.keys(NETHER_VARIABLE_STAT), ...Object.keys(NETHER_COMBAT_HOOKS)]) expect(card(id).type, id).toBe('enemy');
  });

  it('alternative endings', () => {
    const endings = NETHER_CARDS.filter((c) => c.deck === 'ending');
    expect(endings.map((c) => c.en).sort()).toEqual(["Pandora's Box", 'The Gauntlet', 'The Hunt']);
    expect(NETHER_ENDING_IDS.sort()).toEqual(endings.map((c) => c.id).sort());
    expect(Object.keys(NETHER_ENDING_RULES).sort()).toEqual(NETHER_ENDING_IDS.sort());
    expect(NETHER_REVEALED_ONLY.sort()).toEqual(['end_the_gauntlet', 'end_the_hunt']);
    expect(NETHER_HIDDEN_ONLY).toEqual([]);
    expect(NETHER_DECK_NEEDS_ENDING).toBe(true);
    for (const c of endings) expect(c.text.startsWith('使用此替代结局时，必须使用冥界牌堆。'), c.id).toBe(true);
    const r = NETHER_ENDING_RULES;
    expect(card('end_pandoras_box').text).toContain(`拿 ${r.end_pandoras_box.cardsPerCharacter} 张牌`);
    expect(card('end_pandoras_box').text).toContain(`拿 ${r.end_pandoras_box.perTurn} 张`);
    expect(card('end_the_gauntlet').text).toContain(`放 ${r.end_the_gauntlet.crown} 张面朝下的冥界牌`);
    expect(card('end_the_hunt').text).toContain(`${r.end_the_hunt.defeatedToWin} 个或更多`);
    // 星标：标准结局（潘多拉魔盒）没有；明置的两张有
    expect(card('end_pandoras_box').text.includes('★')).toBe(false);
    for (const id of NETHER_REVEALED_ONLY) expect(card(id).text.includes('★'), id).toBe(true);
  });

  it('no id collisions with other data files; reprints match their originals', () => {
    const others = collect<CardDef>(isCard);
    const otherCards = new Map(others.map((c) => [c.id, c]));
    const otherChars = new Set(collect<{ id: string }>(isChar).map((c) => c.id));
    expect(otherCards.size).toBeGreaterThan(100);
    const ids = NETHER_CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(otherCards.has(id), id).toBe(false);
      expect(otherChars.has(id), id).toBe(false);
    }
    // 重印：13 张，中文名、英文名、类型、数值、遭遇编号、文字与原牌一致
    expect(Object.keys(NETHER_REPRINTS).sort()).toEqual(ids.filter((id) => id.endsWith('_n')).sort());
    expect(Object.keys(NETHER_REPRINTS)).toHaveLength(13);
    for (const [id, src] of Object.entries(NETHER_REPRINTS)) {
      const o = otherCards.get(src);
      expect(o, src).toBeDefined();
      const c = card(id);
      expect([c.name, c.en, c.type, c.sub, c.str, c.craft, c.enc, c.text, c.copies, c.deck], id)
        .toEqual([o!.name, o!.en, o!.type, o!.sub, o!.str, o!.craft, o!.enc, o!.text, 1, 'nether']);
    }
    // 其余英文同名的已有牌都不是本扩展的牌（没有漏标的重印）
    // 只比较同类型的牌（大灾变的法术 Blink 与冥界的敌人 Blink 同名不同物）
    const byEn = new Set(others.filter((o) => !/_(e|u)$/.test(o.id)).map((o) => `${o.type}:${o.en}`));
    expect(NETHER_CARDS.filter((x) => !x.id.endsWith('_n') && byEn.has(`${x.type}:${x.en}`)).map((x) => x.id)).toEqual([]);
  });
});
