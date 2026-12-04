// 曲目总谱（纯数据 + 解析）：每首曲子的速度、调式、空间、配器，以及 A / B /（C）三个 8 小节乐段的和弦进行与旋律骨架。
// 引擎（engine.ts）按 theory.arrange 的编排一段段演奏，每一轮换变奏、换主奏乐器。
import { HOLD, MODES, REST, type Bars, type ModeName } from './theory';
import type { Track } from './types';

/** 混响空间：大厅（王冠、内域）/ 洞穴（地下城、深渊）/ 房间（城市、旅店）/ 野外 / 林间 / 虚空 */
export type SpaceKind = 'hall' | 'cave' | 'room' | 'open' | 'forest' | 'void';
/** 伴奏织体 */
export type Feel = 'jig' | 'ballad' | 'march' | 'dance' | 'still' | 'pulse';
/** 主奏乐器：竖笛 / 提琴 / 鲁特琴 / 号角 / 合唱 / 竖琴 / 风笛 / 肖姆管 */
export type Lead = 'flute' | 'fiddle' | 'lute' | 'horn' | 'choir' | 'harp' | 'pipes' | 'shawm';

export interface SectionDef {
  /** 8 个和弦（每小节一个）：罗马数字（相对主音），或相对主音的半音数组 */
  chords: number[][];
  melody: Bars;
}

export interface TrackDef {
  /** 中文名（试听台显示） */
  name: string;
  bpm: number;
  /** 主音（MIDI，低音区） */
  root: number;
  mode: ModeName;
  /** 旋律比主音高多少半音 */
  mel: number;
  /** 旋律音在后面的休止上最多延长几个八分音符 */
  sustain: number;
  space: SpaceKind;
  feel: Feel;
  leads: Lead[];
  bass: 'drone' | 'pedal' | 'walk' | 'none';
  pad?: 'choir' | 'strings' | 'organ';
  drums: 'none' | 'frame' | 'tabor' | 'war' | 'distant';
  sparkle?: 'bell' | 'drip' | 'chime' | 'harp';
  sections: { A: SectionDef; B: SectionDef; C?: SectionDef };
}

// ---------------------------------------------------------------------------
// 记谱解析
// ---------------------------------------------------------------------------

/** 旋律简谱：小节用 | 分开，每小节 8 个八分音符；数字 = 音阶级数，. = 休止，- = 延音 */
export function mel(s: string): Bars {
  return s.split('|').map((bar) => bar.trim().split(/\s+/).map((t) => (t === '.' ? REST : t === '-' ? HOLD : Number(t))));
}

const DEG: Record<string, number> = { I: 0, II: 2, III: 4, IV: 5, V: 7, VI: 9, VII: 11 };

/**
 * 罗马数字和弦 → 相对主音的半音数组。大写 = 大三和弦，小写 = 小三和弦；前缀 b / # 降升半音；
 * 后缀 ° 减三和弦、+ 增三和弦、7 加小七度（大写 maj7 写作 M7）、sus4 / sus2、5 只有根音和五度
 */
export function roman(tok: string): number[] {
  const m = /^([b#]?)([ivIV]+)(°|\+)?(M7|7|sus4|sus2|5)?$/.exec(tok);
  if (!m) throw new Error(`和弦写法不对：${tok}`);
  const [, acc, num, q, ext] = m;
  const up = num.toUpperCase();
  if (!(up in DEG)) throw new Error(`和弦写法不对：${tok}`);
  const r = DEG[up] + (acc === 'b' ? -1 : acc === '#' ? 1 : 0);
  const minor = num !== up;
  let third = minor || q === '°' ? 3 : 4;
  let fifth = q === '°' ? 6 : q === '+' ? 8 : 7;
  if (ext === 'sus4') third = 5;
  if (ext === 'sus2') third = 2;
  const out = ext === '5' ? [r, r + fifth] : [r, r + third, r + fifth];
  if (ext === '7') out.push(r + 10);
  if (ext === 'M7') out.push(r + 11);
  return out;
}

export const prog = (s: string) => s.trim().split(/\s+/).map(roman);

// ---------------------------------------------------------------------------
// 总谱
// ---------------------------------------------------------------------------

export const TRACKS: Record<Track, TrackDef> = {
  // 首页：D 多利亚，旅店里的鲁特琴叙事曲
  menu: {
    name: '首页 · 旅店叙事曲', bpm: 76, root: 50, mode: 'dorian', mel: 24, sustain: 2, space: 'room', feel: 'ballad',
    leads: ['flute', 'fiddle', 'lute'], bass: 'drone', pad: 'strings', drums: 'none', sparkle: 'harp',
    sections: {
      A: {
        chords: prog('i bVII i v bVI bVII iv V'),
        melody: mel('4 . 3 2 3 . 4 5 | 4 . . . 2 . 0 . | 2 . 3 4 5 . 4 3 | 2 . . . . . . . | 7 . 6 5 4 . 5 6 | 7 . . . 5 . 4 . | 3 . 2 1 2 . 4 3 | 0 . . . . . . .'),
      },
      B: {
        chords: prog('bIII bVII i i bVI bIII iv V'),
        melody: mel('6 . 4 . 2 . 4 6 | 6 - - . 3 . . . | 4 . 2 . 4 . 7 6 | 4 - - . . . . . | 2 . 3 . 2 . 0 . | 4 - - . 6 . . . | 3 . 4 . 3 . 2 0 | 1 - - . . . . .'),
      },
      C: {
        chords: prog('i iv i bVII i iv bVI V'),
        melody: mel('0 . . . . . . . | 3 . . . 2 . . . | 4 . . . . . . . | 6 . . . 3 . . . | 4 . . . 2 . . . | 3 . . . 0 . . . | 2 . . . 0 . . . | 1 - - - . . . .'),
      },
    },
  },
  // 外域：G 混合利底亚，田园风的快步舞曲（3+3+2）
  outer: {
    name: '外域 · 田园快步舞', bpm: 112, root: 43, mode: 'mixolydian', mel: 24, sustain: 1, space: 'open', feel: 'jig',
    leads: ['flute', 'fiddle', 'pipes'], bass: 'drone', drums: 'frame',
    sections: {
      A: {
        chords: prog('I bVII I V I IV bVII I'),
        melody: mel('0 2 4 2 5 4 2 . | 1 2 3 . 4 . 2 . | 4 5 7 5 4 2 4 . | 2 . 1 . 0 . . . | 4 4 5 7 8 7 5 . | 4 . 5 4 2 . 1 . | 0 2 4 5 4 2 1 . | 0 . . . . . . .'),
      },
      B: {
        chords: prog('IV IV I I bVII bVII IV V'),
        melody: mel('3 . 5 . 7 . 5 3 | 5 4 3 . 2 . 3 . | 4 . 2 . 0 . 2 4 | 4 . 5 4 2 . . . | 6 . 5 . 3 . 1 . | 3 4 6 . 5 . 3 . | 5 . 3 . 2 3 5 . | 4 - - . 1 . . .'),
      },
      C: {
        chords: prog('vi IV I V vi IV I V'),
        melody: mel('5 . . . 4 . . . | 3 . . . . . . . | 4 . . . 2 . . . | 1 . . . . . . . | 5 . . . 4 . . . | 3 . . . 5 . . . | 4 . . . 2 . 0 . | 1 - - - . . . .'),
      },
    },
  },
  // 中域：E 多利亚，神秘的竖琴、远处的合唱
  middle: {
    name: '中域 · 迷雾竖琴', bpm: 84, root: 40, mode: 'dorian', mel: 24, sustain: 3, space: 'open', feel: 'ballad',
    leads: ['flute', 'harp', 'choir'], bass: 'drone', pad: 'choir', drums: 'distant',
    sections: {
      A: {
        chords: prog('i bVII bVI bVII i iv bIII V'),
        melody: mel('4 . . 3 4 . 1 . | 0 . . . . . . . | 4 . 5 . 6 . 4 . | 3 . . . . . . . | 7 . . 6 5 . 4 . | 3 . 1 . 0 . . . | 1 . 3 . 4 . 1 . | 0 . . . . . . .'),
      },
      B: {
        chords: prog('IV i IV i bIII bVII IV V'),
        melody: mel('5 . 4 . 3 . . . | 4 . . . 2 . 0 . | 3 . 5 . 7 . 5 . | 4 - - . . . . . | 6 . 4 . 2 . 4 . | 3 . 1 . . . . . | 5 . 3 . 1 . 3 . | 4 - - . 1 . . .'),
      },
    },
  },
  // 内域：C 弗里几亚，阴沉的合唱与定音鼓
  inner: {
    name: '内域 · 阴影合唱', bpm: 66, root: 36, mode: 'phrygian', mel: 24, sustain: 4, space: 'hall', feel: 'still',
    leads: ['choir', 'horn', 'fiddle'], bass: 'pedal', pad: 'choir', drums: 'war', sparkle: 'bell',
    sections: {
      A: {
        chords: prog('i bII i bvii i bII bIII i'),
        melody: mel('0 . . . 1 . . . | 0 . . . . . . . | 3 . . . 1 . . . | 0 . . . -1 . . . | 4 . . . 3 . 1 . | 0 . . . . . . . | 1 . . . 3 . 1 . | 0 . . . . . . .'),
      },
      B: {
        chords: prog('bVI bVI bII bII iv iv bII i'),
        melody: mel('5 . . . 7 . . . | 6 . . . 5 . . . | 5 . . . 3 . . . | 1 - - - . . . . | 3 . . . 5 . . . | 7 . . . 6 . 5 . | 3 . . . 1 . . . | 0 - - - . . . .'),
      },
    },
  },
  // 王冠争夺：A 小调，急促的战鼓与号角
  crown: {
    name: '谕令王冠 · 最后的争夺', bpm: 126, root: 45, mode: 'aeolian', mel: 24, sustain: 2, space: 'hall', feel: 'march',
    leads: ['horn', 'fiddle', 'choir'], bass: 'walk', pad: 'choir', drums: 'war',
    sections: {
      A: {
        chords: prog('i bVI bVII v i iv v i'),
        melody: mel('0 . 3 . 4 3 1 . | 0 . . . -1 . 0 . | 4 . 5 . 7 5 4 . | 3 . . . 1 . . . | 7 . 8 7 5 . 4 . | 3 . 4 3 1 . 0 . | -1 . 0 . 1 . 3 . | 0 . . . . . . .'),
      },
      B: {
        chords: prog('iv iv i i bVI bVII V V'),
        melody: mel('3 . 5 . 7 . 5 3 | 5 . 3 . 2 . 3 . | 4 . 2 . 0 . 2 4 | 7 - - . 4 . . . | 5 . 7 . 9 . 7 5 | 8 . 6 . 3 . 1 . | 4 . 1 . 4 . 5 4 | 4 - - - . . . .'),
      },
      C: {
        chords: prog('i i bVI bVII i i bVI bVII'),
        melody: mel('0 . 0 . 1 . 2 . | 4 - - . . . . . | 5 . 4 . 2 . 0 . | 1 - - . . . . . | 0 . 0 . 1 . 2 . | 4 - - . 7 . . . | 5 . 7 . 5 . 2 . | 6 - - . . . . .'),
      },
    },
  },
  // 地下城：A 弗里几亚，空洞的低音与滴水声
  dungeon: {
    name: '地下城 · 滴水回廊', bpm: 60, root: 45, mode: 'phrygian', mel: 12, sustain: 3, space: 'cave', feel: 'still',
    leads: ['flute', 'fiddle'], bass: 'drone', drums: 'distant', sparkle: 'drip',
    sections: {
      A: {
        chords: prog('i bII i bvii i bII bVI i'),
        melody: mel('0 . . . . . 1 . | 0 . . . . . . . | -1 . . . 0 . . . | -3 . . . . . . . | 3 . . 1 0 . . . | 1 . . . . . . . | 0 . 1 . 3 . 1 . | 0 . . . . . . .'),
      },
      B: {
        chords: prog('iv iv bII bII bVI bvii i i'),
        melody: mel('3 . . . 5 . . . | 4 . 3 . . . . . | 1 . . . 3 . . . | 5 - - - . . . . | 5 . . . 7 . . . | 6 . 5 . 3 . . . | 1 . . . 0 . . . | 0 - - - . . . .'),
      },
    },
  },
  // 城市：F 混合利底亚，热闹的集市
  city: {
    name: '城市 · 集市日', bpm: 124, root: 41, mode: 'mixolydian', mel: 36, sustain: 1, space: 'room', feel: 'dance',
    leads: ['flute', 'fiddle', 'shawm'], bass: 'walk', drums: 'tabor',
    sections: {
      A: {
        chords: prog('I IV I V I bVII IV V'),
        melody: mel('4 4 5 4 2 . 0 . | 1 2 4 . 2 . . . | 4 5 7 7 5 4 5 . | 4 . 2 . . . . . | 7 7 8 7 5 4 2 . | 4 5 4 2 1 . . . | 0 1 2 4 5 4 2 1 | 0 . . . . . . .'),
      },
      B: {
        chords: prog('vi vi IV IV I I V V'),
        melody: mel('5 . 7 . 5 4 2 . | 0 2 4 5 4 . 2 . | 3 3 5 3 0 . 3 . | 5 4 3 2 3 . . . | 4 . 2 . 4 5 7 . | 7 8 7 5 4 . . . | 4 5 4 1 2 . 4 . | 1 - - . . . . .'),
      },
      C: {
        chords: prog('I bVII IV I I bVII IV V'),
        melody: mel('0 . . 2 4 . . . | 6 . . 4 3 . . . | 3 . . 5 7 . . . | 7 . 4 . 2 . . . | 0 . . 2 4 . . . | 6 . . 4 3 . . . | 3 . 2 . 3 . 5 . | 4 - - . . . . .'),
      },
    },
  },
  // 高地：D 混合利底亚，风笛的五度持续音与里尔舞曲
  highland: {
    name: '高地 · 风笛与石楠', bpm: 104, root: 38, mode: 'mixolydian', mel: 36, sustain: 1, space: 'open', feel: 'jig',
    leads: ['pipes', 'fiddle', 'flute'], bass: 'drone', drums: 'frame',
    sections: {
      A: {
        chords: prog('I bVII I IV I bVII IV I'),
        melody: mel('0 . 2 4 5 . 4 2 | 4 . . . 2 . 0 . | 5 . 7 . 8 7 5 4 | 5 . . . . . . . | 7 . 8 7 5 . 4 5 | 7 . . . 5 . 4 . | 2 . 4 5 4 . 2 1 | 0 . . . . . . .'),
      },
      B: {
        chords: prog('bVII bVII IV IV I I bVII I'),
        melody: mel('6 . 7 6 3 . 1 . | 3 . 6 . 3 . 1 . | 3 . 5 . 7 . 5 3 | 5 . . . 3 . 0 . | 2 . 4 . 7 . 4 2 | 4 . 2 . 0 . . . | 6 . 3 . 1 . 3 . | 0 - - . . . . .'),
      },
    },
  },
  // 林地：E 利底亚，精灵般的竖琴、合唱与长笛
  woodland: {
    name: '林地 · 精灵之歌', bpm: 88, root: 40, mode: 'lydian', mel: 24, sustain: 2, space: 'forest', feel: 'ballad',
    leads: ['flute', 'choir', 'harp'], bass: 'pedal', pad: 'choir', drums: 'none', sparkle: 'chime',
    sections: {
      A: {
        chords: prog('I II I IV I II V I'),
        melody: mel('2 . 4 . 6 . 7 . | 6 . . . 4 . . . | 2 . 4 . 7 . 9 . | 7 . . . . . . . | 9 . 7 . 6 . 4 . | 6 . . . 2 . . . | 4 . 6 . 4 . 2 . | 0 . . . . . . .'),
      },
      B: {
        chords: prog('vi vi II II iii iii II V'),
        melody: mel('5 . 4 . 2 . 4 . | 5 - - . 7 . . . | 8 . 5 . 3 . 5 . | 1 - - . . . . . | 6 . 4 . 2 . 4 . | 6 - - . 4 . . . | 5 . 3 . 1 . 3 . | 4 - - . . . . .'),
      },
      C: {
        chords: prog('I II I II vi II V I'),
        melody: mel('7 . . . . . . . | 8 . . . 5 . . . | 4 . . . . . . . | 5 . . . 3 . . . | 5 . . . 4 . . . | 3 . . . 1 . . . | 6 . . . 4 . . . | 7 - - - . . . .'),
      },
    },
  },
  // 鼠后巢穴（深渊国度）：全音阶的悬浮感，几乎没有节拍
  deep: {
    name: '深渊国度 · 无底之井', bpm: 50, root: 40, mode: 'whole', mel: 12, sustain: 4, space: 'void', feel: 'still',
    leads: ['flute', 'choir'], bass: 'drone', pad: 'strings', drums: 'none', sparkle: 'bell',
    sections: {
      A: {
        chords: [[0, 6, 10], [2, 6, 12], [0, 4, 10], [-2, 4, 8], [0, 6, 10], [2, 8, 12], [-4, 2, 6], [0, 6, 10]],
        melody: mel('0 . . . . . . . | 1 . . . . . . . | . . 3 . . . . . | 2 . . . . . . . | 5 . . . 4 . . . | 3 . . . . . . . | 1 . . . 0 . . . | -1 . . . . . . .'),
      },
      B: {
        chords: [[4, 8, 14], [6, 10, 16], [4, 8, 14], [2, 6, 12], [0, 6, 10], [-2, 4, 8], [2, 6, 12], [0, 6, 10]],
        melody: mel('4 . . . . . . . | 3 . . . . . . . | . . 5 . . . . . | 6 - - - . . . . | 5 . . . 3 . . . | 2 . . . . . . . | 1 . . . . . . . | 0 - - - . . . .'),
      },
    },
  },
  // 血月之夜：A 自然小调的摇篮曲
  night: {
    name: '血月 · 夜曲', bpm: 64, root: 45, mode: 'aeolian', mel: 24, sustain: 3, space: 'open', feel: 'ballad',
    leads: ['flute', 'fiddle'], bass: 'pedal', pad: 'strings', drums: 'none',
    sections: {
      A: {
        chords: prog('i bVI bVII v i iv v i'),
        melody: mel('4 . . 3 2 . . . | 0 . . . . . . . | 2 . 3 . 4 . . . | 2 . . . . . . . | 5 . . 4 3 . . . | 2 . . . 0 . . . | 1 . 2 . 0 . . . | -1 . . . . . . .'),
      },
      B: {
        chords: prog('bVI bVI bIII bIII iv iv V V'),
        melody: mel('5 . . . 4 . 2 . | 0 - - . . . . . | 4 . . . 2 . 1 . | 2 - - . . . . . | 3 . . . 5 . 7 . | 5 - - . 3 . . . | 4 . . . 1 . . . | 4 - - . . . . .'),
      },
    },
  },
  // 龙之国度 / 龙之塔：D 和声小调，沉重的号角、合唱与战鼓
  dragon: {
    name: '龙之国度 · 龙王的巢穴', bpm: 72, root: 38, mode: 'harmonic', mel: 24, sustain: 3, space: 'hall', feel: 'march',
    leads: ['horn', 'choir', 'fiddle'], bass: 'pedal', pad: 'choir', drums: 'war', sparkle: 'bell',
    sections: {
      A: {
        chords: prog('i i bVI V i iv V i'),
        melody: mel('0 . . 2 4 . . . | 7 - - . 4 . . . | 5 . . 4 2 . . . | 6 - - . 4 . . . | 7 . . 9 11 . . . | 10 - - . 8 . 7 . | 6 . . . 4 . 6 . | 7 - - - . . . .'),
      },
      B: {
        chords: prog('bVI bVI iv iv bVI bVI V V'),
        melody: mel('5 . 4 . 2 . 0 . | 2 - - . 5 . . . | 3 . 5 . 7 . 5 . | 3 - - . . . . . | 5 . 7 . 9 . 7 . | 5 - - . 2 . . . | 1 . 4 . 6 . 4 . | 6 - - - . . . .'),
      },
      C: {
        chords: prog('i i i i bVI bVI V V'),
        melody: mel('0 . 0 . . . 0 . | 1 . 2 . . . . . | 0 . 0 . . . 0 . | -1 - - . . . . . | 2 . 2 . . . 2 . | 0 - - . . . . . | 1 . 1 . . . 1 . | -1 - - - . . . .'),
      },
    },
  },
  // 火焰之地：E 弗里几亚属音阶，灼热的肖姆管与手鼓
  fire: {
    name: '火焰之地 · 灼沙', bpm: 116, root: 40, mode: 'phrygianDominant', mel: 24, sustain: 1, space: 'open', feel: 'dance',
    leads: ['shawm', 'fiddle', 'flute'], bass: 'drone', drums: 'tabor',
    sections: {
      A: {
        chords: prog('I I bII bII iv iv bII I'),
        melody: mel('0 1 2 . 1 0 . . | 4 . 2 . 1 . 0 . | 3 . 5 . 3 1 . . | 1 2 3 . 1 . . . | 5 . 3 . 0 . 3 5 | 7 . 5 . 3 . . . | 5 . 3 . 1 . 2 . | 0 - - . . . . .'),
      },
      B: {
        chords: prog('bvii bvii bII bII iv iv bII I'),
        melody: mel('6 . 7 . 8 . 7 6 | 3 . 1 . 3 . . . | 5 . 3 . 5 6 5 3 | 1 - - . . . . . | 3 . 5 . 7 . 5 3 | 0 . 3 . 5 . . . | 3 2 1 . 3 2 1 . | 0 - - . . . . .'),
      },
    },
  },
  // 冰霜之地：B 自然小调，冰晶般的钟片与长音
  frost: {
    name: '冰霜之地 · 冰雪女王', bpm: 70, root: 47, mode: 'aeolian', mel: 24, sustain: 3, space: 'hall', feel: 'still',
    leads: ['flute', 'choir', 'harp'], bass: 'pedal', pad: 'strings', drums: 'none', sparkle: 'chime',
    sections: {
      A: {
        chords: prog('i bVI bIII bVII i bVI iv v'),
        melody: mel('4 . . . 2 . . . | 5 - - . 2 . . . | 4 . . . 6 . . . | 8 - - . 6 . . . | 7 . . . 4 . . . | 5 . . . 2 . 0 . | 3 . . . 5 . . . | 4 - - - . . . .'),
      },
      B: {
        chords: prog('iv iv i i bVI bVI v v'),
        melody: mel('7 . . . 5 . 3 . | 5 - - . . . . . | 4 . . . 2 . 0 . | 2 - - . . . . . | 2 . . . 5 . 7 . | 7 - - . 5 . . . | 6 . . . 4 . 1 . | 4 - - - . . . .'),
      },
    },
  },
  // 亡灵领域（深渊国度）：升 F 和声小调的颂唱与丧钟
  wraith: {
    name: '亡灵领域 · 王座厅的颂唱', bpm: 56, root: 42, mode: 'harmonic', mel: 12, sustain: 4, space: 'cave', feel: 'still',
    leads: ['choir', 'fiddle'], bass: 'drone', pad: 'choir', drums: 'distant', sparkle: 'bell',
    sections: {
      A: {
        chords: prog('i i iv iv bVI bVI V V'),
        melody: mel('0 . 1 . 2 . 1 . | 0 - - - . . . . | 3 . 2 . 3 . 5 . | 3 - - - . . . . | 5 . . . 2 . . . | 0 - - - . . . . | 4 . . . 1 . . . | -1 - - - . . . .'),
      },
      B: {
        chords: prog('bVI bVI iv iv i i V V'),
        melody: mel('5 . 7 . 5 . 2 . | 5 - - - . . . . | 3 . 5 . 7 . 5 . | 7 - - - . . . . | 7 . 4 . 2 . 0 . | 2 - - - . . . . | 1 . . . 4 . . . | -1 - - - . . . .'),
      },
    },
  },
  // 大灾变：G 多利亚，废墟上不停歇的弦乐固定音型
  ruin: {
    name: '大灾变 · 废墟', bpm: 92, root: 43, mode: 'dorian', mel: 24, sustain: 2, space: 'open', feel: 'pulse',
    leads: ['fiddle', 'horn', 'flute'], bass: 'pedal', pad: 'strings', drums: 'distant',
    sections: {
      A: {
        chords: prog('i i bVII bVII IV IV i i'),
        melody: mel('4 . . 2 . 0 . . | 2 . 1 . 0 . . . | 6 . . 5 . 3 . . | 1 - - . . . . . | 5 . . 4 . 3 . . | 7 . 5 . 3 . . . | 4 . 2 . 1 . 2 . | 0 - - . . . . .'),
      },
      B: {
        chords: prog('bIII bIII bVII bVII IV IV v v'),
        melody: mel('6 . 4 . 2 . 4 . | 6 - - . 4 . . . | 3 . 1 . 3 . 6 . | 8 - - . 6 . . . | 7 . 5 . 3 . 5 . | 7 - - . . . . . | 8 . 6 . 4 . 1 . | 4 - - - . . . .'),
      },
    },
  },
};

export const TRACK_IDS = Object.keys(TRACKS) as Track[];

/** 第 bar 小节（乐段内 0–7）的和弦，绝对 MIDI（根音在 root 所在八度） */
export function chordAt(def: TrackDef, sec: SectionDef, bar: number): number[] {
  return sec.chords[bar % sec.chords.length].map((x) => def.root + x);
}

/** 调式音阶 */
export const scaleOf = (def: TrackDef) => MODES[def.mode];
