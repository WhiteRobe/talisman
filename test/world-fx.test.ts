import { describe, expect, it } from 'vitest';
import { CARD } from '../src/data';
import { WORLD_FX } from '../src/client/game/vfx/world-kinds';

describe('世界事件全图特效', () => {
  it('登记的都是事件牌', () => {
    for (const id of Object.keys(WORLD_FX)) expect(CARD[id]?.type, id).toBe('event');
  });
  it('常见的天灾都有特效', () => {
    for (const id of ['storm', 'blizzard', 'sandstorm', 'fire_storm', 'earthquake', 'plague_of_locusts', 'rain_of_toads']) expect(WORLD_FX[id], id).toBeTruthy();
  });
});
