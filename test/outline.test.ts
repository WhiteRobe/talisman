import { describe, expect, it } from 'vitest';
import { unionLoops, unionPath } from '../src/client/game/outline';
import { CITY_EXTRA, CITY_RECTS } from '../src/client/game/city-layout';

describe('拐角格并集轮廓', () => {
  it('单个矩形就是四个拐点', () => {
    expect(unionLoops([[0, 0, 100, 50]])).toEqual([[[0, 0], [100, 0], [100, 50], [0, 50]]]);
  });
  it('主矩形 + 贴边的附加区合成一圈（L 形六个拐点）', () => {
    const loops = unionLoops([CITY_RECTS.c1, ...CITY_EXTRA.c1]);
    expect(loops).toHaveLength(1);
    expect(loops[0]).toHaveLength(6);
  });
  it('路径只有一圈，往里收、倒圆角', () => {
    const d = unionPath([[0, 0, 100, 100], [100, 0, 140, 60]]);
    expect(d.match(/M/g)).toHaveLength(1);
    expect(d.startsWith('M')).toBe(true);
    expect(d).toContain('Q4,4');
  });
});
