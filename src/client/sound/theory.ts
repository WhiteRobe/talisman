// 乐理与编曲的纯函数：调式、音阶级数 → MIDI、顺阶和弦、旋律变奏、段落编排、小节线对齐。
// 不碰 Web Audio，单元测试直接测（test/audio-theory.test.ts）。

export const MODES = {
  ionian: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  /** 和声小调：升高的导音让终止更紧张 */
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  /** 弗里几亚属音阶（西班牙 / 中东色彩）：火焰之地 */
  phrygianDominant: [0, 1, 4, 5, 7, 8, 10],
  /** 全音阶：深渊里的悬浮感 */
  whole: [0, 2, 4, 6, 8, 10],
} as const;
export type ModeName = keyof typeof MODES;

/** 休止 */
export const REST = -99;
/** 延音：上一个音继续响 */
export const HOLD = -98;

export const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** 音阶第 deg 级（可为负、可跨八度）对应的 MIDI 音高 */
export function scaleNote(scale: readonly number[], root: number, deg: number): number {
  const n = scale.length;
  const o = Math.floor(deg / n);
  return root + scale[((deg % n) + n) % n] + 12 * o;
}

/** 顺阶和弦：以第 deg 级为根，按三度叠 size 个音（3 = 三和弦，4 = 七和弦）；sus 把三音换成四音（sus4）或二音（sus2） */
export function chordOf(scale: readonly number[], root: number, deg: number, size = 3, sus?: 2 | 4): number[] {
  const out: number[] = [];
  for (let k = 0; k < size; k++) {
    let d = deg + 2 * k;
    if (k === 1 && sus) d = deg + (sus === 4 ? 3 : 1);
    out.push(scaleNote(scale, root, d));
  }
  return out;
}

/** 把一串音放进 [lo, hi] 音域（按八度折叠），保持音级 */
export function fold(m: number, lo: number, hi: number): number {
  let x = m;
  while (x < lo) x += 12;
  while (x > hi) x -= 12;
  return x;
}

/** 声部进行：给定上一个和弦的排列，选一个最接近的转位（共同音不动，其余就近） */
export function voiceLead(prev: number[] | null, chord: number[], lo = 52, hi = 76): number[] {
  const pcs = chord.map((m) => ((m % 12) + 12) % 12);
  if (!prev?.length) return chord.map((m) => fold(m, lo, hi)).sort((a, b) => a - b);
  const out: number[] = [];
  const used = new Set<number>();
  for (const p of prev) {
    let best = 0, bestD = Infinity;
    for (let i = 0; i < pcs.length; i++) {
      if (used.has(i) && used.size < pcs.length) continue;
      for (const o of [-12, 0, 12]) {
        const cand = Math.floor(p / 12) * 12 + pcs[i] + o;
        const d = Math.abs(cand - p);
        if (d < bestD && cand >= lo - 2 && cand <= hi + 2) { bestD = d; best = cand; }
      }
    }
    const idx = pcs.indexOf(((best % 12) + 12) % 12);
    used.add(idx);
    out.push(best);
  }
  // 漏掉的和弦音补在中间
  pcs.forEach((pc, i) => { if (!used.has(i)) out.push(fold(pc + 60, lo, hi)); });
  return [...new Set(out)].sort((a, b) => a - b);
}

// ---------------------------------------------------------------------------
// 可复现的随机数（每轮编排一个种子，同一种子同样结果，便于测试）
// ---------------------------------------------------------------------------

export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
export const pick = <T>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length) % xs.length];

// ---------------------------------------------------------------------------
// 旋律变奏：手写的 8 小节骨架（音阶级数，8 个八分音符一小节）→ 每一轮不同的版本
// ---------------------------------------------------------------------------

export type Bars = number[][];
export type Variation = 'plain' | 'ornament' | 'sequence' | 'invert' | 'sparse' | 'answer';

const isNote = (n: number) => n !== REST && n !== HOLD;

/**
 * 变奏一段旋律（返回新数组，原样不改）：
 * ornament 在长音后加经过音 / 倚音；sequence 后半段整体上移一级（模进）；invert 以首音为轴倒影（只倒后四小节，免得面目全非）；
 * sparse 每小节只留强拍上的音（给别的乐器让位）；answer 前四小节低八度（问答）。最后一小节总是落回原样的主音，保证句尾有终止感
 */
export function vary(src: Bars, kind: Variation, r: () => number): Bars {
  const bars = src.map((b) => [...b]);
  const n = bars.length;
  if (kind === 'plain') return bars;
  if (kind === 'ornament') {
    for (const b of bars.slice(0, n - 1)) {
      for (let s = 0; s < b.length - 1; s++) {
        if (isNote(b[s]) && b[s + 1] === REST && r() < 0.45) {
          // 下一个实音在哪：朝它走一步
          let nx = s + 2;
          while (nx < b.length && !isNote(b[nx])) nx++;
          const target = nx < b.length ? b[nx] : b[s];
          b[s + 1] = target > b[s] ? b[s] + 1 : target < b[s] ? b[s] - 1 : b[s] + (r() < 0.5 ? 1 : -1);
          s++;
        }
      }
    }
  } else if (kind === 'sequence') {
    for (let i = n / 2; i < n - 1; i++) bars[i] = bars[i].map((x) => (isNote(x) ? x + 1 : x));
  } else if (kind === 'invert') {
    const axis = bars.flat().find(isNote) ?? 0;
    for (let i = n / 2; i < n - 1; i++) bars[i] = bars[i].map((x) => (isNote(x) ? Math.max(axis - 5, Math.min(axis + 7, 2 * axis - x)) : x));
  } else if (kind === 'sparse') {
    for (const b of bars) for (let s = 0; s < b.length; s++) if (s % 4 !== 0 && isNote(b[s])) b[s] = REST;
  } else if (kind === 'answer') {
    for (let i = 0; i < n / 2; i++) bars[i] = bars[i].map((x) => (isNote(x) ? x - 7 : x));
  }
  bars[n - 1] = [...src[n - 1]];
  return bars;
}

// ---------------------------------------------------------------------------
// 段落编排：一首曲子由若干 8 小节乐段组成（A 主题 / B 对比 / C 间奏），每一轮换配器、换变奏、换力度
// ---------------------------------------------------------------------------

export type Section = 'intro' | 'A' | 'B' | 'C';
export interface Phrase {
  section: Section;
  variation: Variation;
  /** 主奏乐器在这首曲子 leads 列表里的下标 */
  lead: number;
  /** 0–1：0.3 只有底子，1 全员 */
  density: number;
}

/**
 * 一轮编排：intro → A → A′ → B → A″ → C → B′（有 C 段的曲子），每轮重抽变奏和主奏乐器；
 * 相邻两段不用同一件主奏乐器，同一轮里 A 的三次变奏各不相同
 */
export function arrange(seed: number, opts: { leads: number; hasC: boolean; intro?: boolean }): Phrase[] {
  const r = rng(seed);
  const form: Section[] = opts.intro === false ? [] : ['intro'];
  form.push('A', 'A', 'B', 'A');
  if (opts.hasC) form.push('C', 'B');
  else form.push('B', 'A');
  const aVars: Variation[] = ['plain', 'ornament', pick(r, ['sequence', 'invert', 'answer'] as const)];
  const bVars: Variation[] = ['plain', pick(r, ['ornament', 'sequence'] as const)];
  let ai = 0, bi = 0, last = -1;
  return form.map((section) => {
    let lead = opts.leads > 1 ? Math.floor(r() * opts.leads) : 0;
    if (opts.leads > 1 && lead === last) lead = (lead + 1) % opts.leads;
    last = lead;
    if (section === 'intro') return { section, variation: 'sparse', lead, density: 0.5 };
    if (section === 'C') return { section, variation: 'plain', lead, density: 0.55 };
    if (section === 'A') {
      const v = aVars[ai % aVars.length];
      ai++;
      return { section, variation: v, lead, density: ai === 1 ? 0.7 : ai === 2 ? 0.85 : 1 };
    }
    const v = bVars[bi % bVars.length];
    bi++;
    return { section, variation: v, lead, density: bi === 1 ? 0.8 : 1 };
  });
}

/** t 之后（含 t）的下一个小节线时间；origin 是这首曲子第 0 拍的时间 */
export function nextBarLine(t: number, origin: number, barSec: number): number {
  if (barSec <= 0) return t;
  const k = Math.ceil((t - origin) / barSec - 1e-6);
  return origin + Math.max(0, k) * barSec;
}

/** 换曲的切入点：下一个小节线；离得太远（慢曲一小节好几秒）就退到下一拍 */
export function switchPoint(now: number, origin: number, barSec: number, beatSec: number, maxWait = 2.2): number {
  const bar = nextBarLine(now, origin, barSec);
  if (bar - now <= maxWait) return bar;
  return nextBarLine(now, origin, beatSec);
}

/** 轻微随机化：x 上下浮动 amt 的比例 */
export const jitter = (x: number, amt: number, r: () => number = Math.random) => x * (1 + (r() * 2 - 1) * amt);
