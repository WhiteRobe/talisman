import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION, spaceName } from '../src/engine/game';
import { DEFAULT_OPTIONS } from '../src/engine/types';
import { hasTalisman, kindOf, spaceAt } from '../src/engine/stats';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));
const newGame = (ending = 'command') => new Game({ seed: 9, options: { ...DEFAULT_OPTIONS, packs: ['base', 'cataclysm'], ending }, seats: seats(3), v: ENGINE_VERSION });

describe('大灾变规则', () => {
  it('整块版图换成大灾变版图，默认结局是永恒王冠', () => {
    const g = newGame();
    expect(spaceAt(g.s, 'm1').kind).toBe('cx_castle');
    expect(spaceAt(g.s, 'm15').kind).toBe('hills');
    expect(spaceAt(g.s, 'o0').kind).toBe('cx_village');
    expect(spaceName('m1')).toBe('城堡');
    expect(g.s.ending).toBe('end_eternal_crown');
  });
  it('遗物面朝下放在格子上，护符改为护符牌堆', () => {
    const g = newGame();
    const rem = g.s.ext.remnants as Record<string, string[]>;
    expect(rem.o20).toHaveLength(2);
    expect(g.s.decks.ctalisman).toHaveLength(6);
    expect(g.s.talismans).toBe(0);
    const t = g.takeTalisman()!;
    expect(t.id).not.toBe('talisman_card');
  });
  it('伪护符不能用来进烈焰谷', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.objects = [{ uid: 1, id: 'false_talisman' }];
    expect(hasTalisman(p)).toBe(false);
    p.objects.push({ uid: 2, id: 'talisman_of_power' });
    expect(hasTalisman(p)).toBe(true);
  });
  it('重印后缀 _k', () => {
    expect(kindOf('rune_gate_k')).toBe('rune_gate');
  });
});
