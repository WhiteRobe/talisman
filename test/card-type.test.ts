// 每种牌的类型栏都有中文名（居民牌曾经显示成 undefined）
import { expect, it } from 'vitest';
import { CARD } from '../src/data';
import { SUB_ZH, TYPE_ZH, typeLine } from '../src/client/game/card-type';

it('所有牌的类型都有名字，类型栏不会出现 undefined', () => {
  const bad = Object.values(CARD).filter((d) => !TYPE_ZH[d.type] || (d.sub && !SUB_ZH[d.sub])).map((d) => `${d.id}:${d.type}${d.sub ? '/' + d.sub : ''}`);
  expect(bad).toEqual([]);
  expect(typeLine('dz_inquisitor')).toBe('居民');
});
