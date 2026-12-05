// 逐张测试的分组：特殊牌堆（不走通用遭遇 / 施放 / 使用流程的牌）按组列出，各扩展的测试文件用 group('键') 取来逐张测试；
// 覆盖率检查（test/coverage.test.ts）据此核对：每张牌都落在某个被测试文件引用的组里、通用测试里，或有写明 id 的测试名。
import { CARDS, HARBINGER_OMEN_SETS } from '../../src/data';

const ids = (f: (c: (typeof CARDS)[number]) => boolean) => CARDS.filter(f).map((c) => c.id);

export const GROUPS: Record<string, string[]> = {
  'reaper.quests': ids((c) => c.pack === 'reaper' && c.deck === 'quest'),
  'frostmarch.quests': ids((c) => c.pack === 'frostmarch' && c.deck === 'quest'),
  'cataclysm.quests': ids((c) => c.pack === 'cataclysm' && c.deck === 'quest'),
  'woodland.paths': ids((c) => c.deck === 'path'),
  'woodland.destinies': ids((c) => c.deck === 'destiny'),
  'sacred_pool.rewards': ids((c) => c.deck === 'reward'),
  'blood_moon.lunar': ids((c) => c.pack === 'blood_moon' && c.text.startsWith('【月相事件】')),
  'firelands.terrain': ids((c) => c.pack === 'firelands' && c.deck === 'terrain'),
  'harbinger.terrain': ids((c) => c.pack === 'harbinger' && c.deck === 'terrain'),
  'cataclysm.terrain': ids((c) => c.pack === 'cataclysm' && c.deck === 'terrain'),
  'harbinger.omens': Object.values(HARBINGER_OMEN_SETS).flat(),
  'cataclysm.remnants': ids((c) => c.deck === 'remnant'),
  'cataclysm.denizens': ids((c) => c.deck === 'denizen'),
  'dragon.lords': ids((c) => c.deck === 'draconic'),
  'city.posters': ids((c) => c.deck === 'wanted' && !['wanted_good', 'wanted_neutral', 'wanted_evil', 'wanted_list'].includes(c.id)),
};

/** 取一组牌 id（测试文件用；覆盖率检查按 group('键') 的引用认这一组被测过） */
export function group(key: string): string[] {
  const list = GROUPS[key];
  if (!list) throw new Error(`没有这个分组：${key}`);
  return list;
}
