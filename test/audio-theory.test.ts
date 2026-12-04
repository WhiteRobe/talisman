import { describe, expect, it } from 'vitest';
import { HOLD, MODES, REST, arrange, chordOf, fold, mtof, nextBarLine, rng, scaleNote, switchPoint, vary, voiceLead, type Variation } from '../src/client/sound/theory';
import { TRACKS, TRACK_IDS, mel, prog, roman } from '../src/client/sound/tracks';
import { COMBAT_FADE, COMBAT_HOLD, COMBAT_MIN, engageCombat, idleLayers, intensity, layerMix, setMood } from '../src/client/sound/layers';

describe('音阶与和弦', () => {
  it('音阶级数 → MIDI，跨八度、负数都对', () => {
    const d = MODES.dorian;
    expect(scaleNote(d, 62, 0)).toBe(62);
    expect(scaleNote(d, 62, 2)).toBe(65);
    expect(scaleNote(d, 62, 7)).toBe(74);
    expect(scaleNote(d, 62, -1)).toBe(60);
    expect(scaleNote(d, 62, -8)).toBe(48);
    expect(scaleNote(MODES.whole, 52, 6)).toBe(64);
  });
  it('顺阶和弦：三和弦、七和弦、挂留', () => {
    expect(chordOf(MODES.ionian, 60, 0)).toEqual([60, 64, 67]);
    expect(chordOf(MODES.ionian, 60, 1)).toEqual([62, 65, 69]);
    expect(chordOf(MODES.ionian, 60, 4, 4)).toEqual([67, 71, 74, 77]);
    expect(chordOf(MODES.ionian, 60, 0, 3, 4)).toEqual([60, 65, 67]);
  });
  it('罗马数字和弦', () => {
    expect(roman('I')).toEqual([0, 4, 7]);
    expect(roman('i')).toEqual([0, 3, 7]);
    expect(roman('bVII')).toEqual([10, 14, 17]);
    expect(roman('iv')).toEqual([5, 8, 12]);
    expect(roman('V7')).toEqual([7, 11, 14, 17]);
    expect(roman('vii°')).toEqual([11, 14, 17]);
    expect(roman('Isus4')).toEqual([0, 5, 7]);
    expect(prog('i bVI V')).toHaveLength(3);
    expect(() => roman('X')).toThrow();
  });
  it('音域折叠与声部进行', () => {
    expect(fold(30, 40, 52)).toBe(42);
    expect(fold(70, 40, 52)).toBe(46);
    const a = voiceLead(null, [60, 64, 67]);
    expect(a).toEqual([60, 64, 67]);
    // C → F：共同音 C 不动，其余就近
    const b = voiceLead(a, [65, 69, 72]);
    expect(b).toContain(60);
    expect(b.every((m) => Math.abs(m - 64) <= 7)).toBe(true);
    expect(new Set(b.map((m) => m % 12))).toEqual(new Set([5, 9, 0]));
  });
  it('mtof', () => {
    expect(mtof(69)).toBeCloseTo(440);
    expect(mtof(81)).toBeCloseTo(880);
  });
});

describe('旋律变奏', () => {
  const src = mel('0 . 2 4 5 . 4 2 | 4 . . . 2 . 0 . | 5 . 7 . 8 7 5 4 | 5 . . . . . . . | 7 . 8 7 5 . 4 5 | 7 . . . 5 . 4 . | 2 . 4 5 4 . 2 1 | 0 - - . . . . .');
  const kinds: Variation[] = ['plain', 'ornament', 'sequence', 'invert', 'sparse', 'answer'];
  it('简谱解析：休止、延音', () => {
    expect(src).toHaveLength(8);
    expect(src[0]).toEqual([0, REST, 2, 4, 5, REST, 4, 2]);
    expect(src[7].slice(0, 3)).toEqual([0, HOLD, HOLD]);
  });
  it.each(kinds)('%s：小节数、每小节步数不变，句尾原样落回主音，不改原谱', (k) => {
    const before = JSON.stringify(src);
    const out = vary(src, k, rng(42));
    expect(out).toHaveLength(8);
    expect(out.every((b) => b.length === 8)).toBe(true);
    expect(out[7]).toEqual(src[7]);
    expect(JSON.stringify(src)).toBe(before);
    expect(out.flat().every((n) => Number.isInteger(n))).toBe(true);
  });
  it('sparse 只留强拍；sequence 后半段上移一级', () => {
    const sp = vary(src, 'sparse', rng(1));
    for (const b of sp) b.forEach((n, s) => s % 4 !== 0 && expect(n === REST || n === HOLD).toBe(true));
    const sq = vary(src, 'sequence', rng(1));
    expect(sq[4][0]).toBe(src[4][0] + 1);
    expect(sq[0]).toEqual(src[0]);
  });
  it('同一种子结果一样', () => {
    expect(vary(src, 'ornament', rng(7))).toEqual(vary(src, 'ornament', rng(7)));
  });
});

describe('段落编排', () => {
  it('有引子、A 出现三次且变奏各不相同、有 B；有 C 段的曲子带 C', () => {
    const a = arrange(123, { leads: 3, hasC: true });
    expect(a[0].section).toBe('intro');
    const as = a.filter((p) => p.section === 'A');
    expect(as).toHaveLength(3);
    expect(new Set(as.map((p) => p.variation)).size).toBe(3);
    expect(a.some((p) => p.section === 'B')).toBe(true);
    expect(a.some((p) => p.section === 'C')).toBe(true);
    expect(arrange(123, { leads: 3, hasC: false }).some((p) => p.section === 'C')).toBe(false);
    expect(arrange(123, { leads: 3, hasC: false, intro: false })[0].section).toBe('A');
  });
  it('相邻两段不用同一件主奏乐器；密度在 0–1', () => {
    for (let seed = 1; seed < 40; seed++) {
      const a = arrange(seed, { leads: 3, hasC: true });
      for (let i = 1; i < a.length; i++) expect(a[i].lead).not.toBe(a[i - 1].lead);
      expect(a.every((p) => p.lead >= 0 && p.lead < 3 && p.density > 0 && p.density <= 1)).toBe(true);
    }
    expect(arrange(5, { leads: 1, hasC: false }).every((p) => p.lead === 0)).toBe(true);
  });
  it('同一种子同样结果，不同种子会变', () => {
    expect(arrange(9, { leads: 3, hasC: true })).toEqual(arrange(9, { leads: 3, hasC: true }));
    const many = new Set(Array.from({ length: 20 }, (_, i) => JSON.stringify(arrange(i + 1, { leads: 3, hasC: true }))));
    expect(many.size).toBeGreaterThan(3);
  });
  it('小节线对齐：下一个小节线；太远时退到下一拍', () => {
    expect(nextBarLine(10, 0, 2)).toBe(10);
    expect(nextBarLine(10.1, 0, 2)).toBe(12);
    expect(nextBarLine(0.5, 1, 2)).toBe(1);
    expect(switchPoint(10.1, 0, 2, 0.5)).toBe(12);
    // 一小节 8 秒的慢曲：等不了那么久，切到下一拍
    expect(switchPoint(1.2, 0, 8, 1)).toBe(2);
  });
});

describe('总谱', () => {
  it.each(TRACK_IDS)('%s：每段 8 个和弦、8 小节 × 8 步的旋律，音高都在合理音域', (id) => {
    const d = TRACKS[id];
    expect(d.bpm).toBeGreaterThan(30);
    expect(d.leads.length).toBeGreaterThan(0);
    for (const sec of [d.sections.A, d.sections.B, d.sections.C].filter(Boolean)) {
      expect(sec!.chords).toHaveLength(8);
      expect(sec!.melody).toHaveLength(8);
      for (const b of sec!.melody) {
        expect(b).toHaveLength(8);
        for (const n of b) {
          expect(Number.isInteger(n)).toBe(true);
          if (n === REST || n === HOLD) continue;
          const m = scaleNote(MODES[d.mode], d.root + d.mel, n);
          expect(m).toBeGreaterThanOrEqual(45);
          expect(m).toBeLessThanOrEqual(96);
        }
      }
      for (const ch of sec!.chords) expect(ch.every((x) => Number.isFinite(x) && Math.abs(x) <= 24)).toBe(true);
      // 每段第一个音不是延音
      expect(sec!.melody[0][0]).not.toBe(HOLD);
    }
  });
  it('新增的扩展曲目都在', () => {
    for (const t of ['dragon', 'fire', 'frost', 'wraith', 'ruin'] as const) expect(TRACKS[t]).toBeDefined();
  });
});

describe('动态音乐分层', () => {
  it('平时只有主体', () => {
    const s = idleLayers();
    expect(layerMix(s, 0)).toEqual({ base: 1, combat: 0, tension: 0, heart: 0 });
    expect(intensity(layerMix(s, 0))).toBe(0);
  });
  it('战斗：动画期间满档，放完撑一会儿再淡出', () => {
    let s = engageCombat(idleLayers(), 10, 4);
    expect(s.combatUntil).toBe(10 + 4 + COMBAT_HOLD);
    expect(layerMix(s, 11).combat).toBe(1);
    expect(layerMix(s, 11).base).toBeLessThan(1);
    const mid = layerMix(s, s.combatUntil - COMBAT_FADE / 2).combat;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    expect(layerMix(s, s.combatUntil + 0.1).combat).toBe(0);
    // 连着打：续上，不会提前结束
    const until = s.combatUntil;
    s = engageCombat(s, 12, 4);
    expect(s.combatUntil).toBeGreaterThan(until);
    // 很短的一场（动画关掉）至少算 COMBAT_MIN
    expect(engageCombat(idleLayers(), 0, 0).combatUntil).toBe(COMBAT_MIN + COMBAT_HOLD);
    expect(intensity(layerMix(s, 13))).toBe(2);
  });
  it('紧张、心跳；关掉动态音乐时都不响', () => {
    let s = setMood(idleLayers(), { tension: true, low: true });
    const m = layerMix(s, 0);
    expect(m.tension).toBe(1);
    expect(m.heart).toBe(1);
    expect(intensity(m)).toBe(1);
    s = engageCombat(s, 0, 3);
    expect(intensity(layerMix(s, 1))).toBe(3);
    expect(layerMix(s, 1).base).toBeGreaterThanOrEqual(0.55);
    s = setMood(s, { enabled: false });
    expect(layerMix(s, 1)).toEqual({ base: 1, combat: 0, tension: 0, heart: 0 });
    // undefined 不覆盖
    expect(setMood(s, { tension: undefined }).tension).toBe(true);
  });
});
