// 对局 → 声音：放哪首曲子、动态音乐的局势、战斗类型、日志 → 音效 / 短乐句
import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION } from '../src/engine/game';
import { viewFor } from '../src/engine/view';
import { DEFAULT_OPTIONS, type GameOptions, type LogEntry } from '../src/engine/types';
import { fightKind, moodFor, soundsFor, stingsFor, trackFor } from '../src/client/game/soundcues';
import type { GameView } from '../src/engine/view';

function view(opts: Partial<GameOptions> = {}): GameView {
  const g = new Game({ seed: 7, options: { ...DEFAULT_OPTIONS, ...opts }, seats: [{ name: '甲', ai: false }, { name: '乙', ai: true }], v: ENGINE_VERSION });
  const v = structuredClone(viewFor(g, 0));
  v.phase = 'play' as GameView['phase'];
  v.active = 0;
  for (const p of v.players) { p.char = 'warrior' as typeof p.char; p.out = false; p.lives = 4; }
  return v;
}
const at = (v: GameView, space: string) => { v.players[0].space = space; return v; };

describe('放哪首曲子', () => {
  it('按区域', () => {
    expect(trackFor(at(view(), 'o1'))).toBe('outer');
    expect(trackFor(at(view(), 'm1'))).toBe('middle');
    expect(trackFor(at(view(), 'i1'))).toBe('inner');
    expect(trackFor(at(view(), 'crown'))).toBe('crown');
    expect(trackFor(at(view(), 'd1'))).toBe('dungeon');
    expect(trackFor(at(view(), 'c1'))).toBe('city');
    expect(trackFor(at(view(), 'h1'))).toBe('highland');
    expect(trackFor(at(view(), 'w1'))).toBe('woodland');
    expect(trackFor(at(view(), 'x1'))).toBe('deep');
    expect(trackFor(at(view(), 'x5'))).toBe('wraith');
  });
  it('扩展：龙之国度、着火的格子、冰霜之地、大灾变、冰雪女王、血月之夜', () => {
    const d = at(view(), 'i2');
    d.ext.dragonOverlay = 'realm';
    expect(trackFor(d)).toBe('dragon');
    const f = at(view(), 'o3');
    f.ext.fire = { o3: 1 };
    expect(trackFor(f)).toBe('fire');
    expect(trackFor(at(view({ packs: ['base', 'frostmarch'] }), 'm2'))).toBe('frost');
    expect(trackFor(at(view({ packs: ['base', 'cataclysm'] }), 'o2'))).toBe('ruin');
    const q = at(view(), 'crown');
    q.ending = 'end_ice_queen';
    expect(trackFor(q)).toBe('frost');
    // 暗置的结局还没揭晓：视图里是 hidden，不会提前露馅
    q.ending = 'hidden';
    expect(trackFor(q)).toBe('crown');
    const n = at(view(), 'o1');
    n.ext.night = true;
    expect(trackFor(n)).toBe('night');
  });
  it('对局结束回到首页的曲子', () => {
    const v = view();
    v.phase = 'over' as GameView['phase'];
    expect(trackFor(v)).toBe('menu');
  });
});

describe('动态音乐的局势', () => {
  it('平时什么都没有；有人在王冠上就紧张；自己只剩 1 条生命有心跳', () => {
    const v = at(view(), 'o1');
    expect(moodFor(v)).toEqual({ tension: false, low: false });
    v.players[1].space = 'crown';
    expect(moodFor(v).tension).toBe(true);
    v.players[0].lives = 1;
    expect(moodFor(v).low).toBe(true);
    v.me = null;
    expect(moodFor(v).low).toBe(false);
  });
  it('先驱者：预兆牌剩 3 张以内算末日临近', () => {
    const v = at(view(), 'o1');
    v.ext.omenSet = 'a';
    v.ext.omens = ['x', 'y', 'z', 'w'];
    expect(moodFor(v).tension).toBe(false);
    v.ext.omens = ['x', 'y', 'z'];
    expect(moodFor(v).tension).toBe(true);
  });
});

const fight = (psychic: boolean, cards: string[] = []): LogEntry => ({
  t: '战斗', kind: 'fight', seat: 0,
  fight: { psychic, result: 'win', a: { name: '甲', base: 3, roll: [4], total: 7, parts: cards.map((card) => ({ src: card, n: 1, card })) }, b: { name: '乙', base: 2, roll: [1], total: 3 } },
});

describe('战斗类型与日志音效', () => {
  it('灵能 / 法术 / 武器 / 徒手', () => {
    expect(fightKind(fight(true))).toBe('psychic');
    expect(fightKind(fight(false))).toBe('brawl');
    expect(fightKind(fight(false, ['sword']))).toBe('blade');
  });
  it('金币带数量；同一批每种只响一次，最多 3 种；阵亡不在这里响', () => {
    const s = soundsFor([
      { t: '甲 获得 5 金币', kind: 'gain', seat: 0 },
      { t: '甲 获得 1 金币', kind: 'gain', seat: 0 },
      { t: '甲 阵亡了（被打死）', kind: 'warn', seat: 0 },
    ], 0);
    expect(s).toEqual([['coin', { n: 5 }]]);
    expect(soundsFor([fight(true), { t: 'x', kind: 'move' }, { t: '甲 失去 1 条生命', kind: 'loss' }, { t: '甲 获得 1 条生命', kind: 'gain' }], 0)).toHaveLength(3);
  });
  it('短乐句：胜负、自己的属性提升；醒目提示关着时关键事件也在这里', () => {
    const names = ['甲', '乙'];
    expect(stingsFor([{ t: '结束', kind: 'end', seat: 0 }], 0, true, names)).toBe('victory');
    expect(stingsFor([{ t: '结束', kind: 'end', seat: 1 }], 0, true, names)).toBe('defeat');
    expect(stingsFor([{ t: '甲 力量 +1', kind: 'gain', seat: 0 }], 0, true, names)).toBe('levelup');
    expect(stingsFor([{ t: '乙 力量 +1', kind: 'gain', seat: 1 }], 0, true, names)).toBe(null);
    const death: LogEntry = { t: '甲 阵亡了（被打死）', kind: 'warn', seat: 0 };
    expect(stingsFor([death], 0, true, names)).toBe(null);
    expect(stingsFor([death], 0, false, names)).toBe('death');
    expect(stingsFor([{ t: '甲 移动', kind: 'move', seat: 0, space: 'crown' }], 0, false, names)).toBe('crown');
  });
});
