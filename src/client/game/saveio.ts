// 存档 / 回放的导入导出。文件是 JSON：{ format: 'talisman-save', version, engine, kind, saves: OfflineSave[] }。
// 回放也用同一种格式（一局已结束的存档），导入后在“继续冒险”和战绩页都能看回放。
// 校验、整理是纯函数（测试直接用）；下载、读文件才碰 DOM。
import { CHARACTER } from '../../data';
import { ENGINE_VERSION, Game, type HistoryEntry } from '../../engine/game';
import { DEFAULT_OPTIONS, type GameOptions, type GameSetup } from '../../engine/types';
import type { OfflineSave } from './session';

export const SAVE_FORMAT = 'talisman-save';
export const SAVE_FILE_VERSION = 1;

export type SaveFileKind = 'save' | 'all' | 'replay';

export interface SaveFile {
  format: typeof SAVE_FORMAT;
  version: number;
  /** 导出时的引擎版本 */
  engine: number;
  kind: SaveFileKind;
  exportedAt: number;
  saves: OfflineSave[];
}

export function buildSaveFile(saves: OfflineSave[], kind: SaveFileKind, now = Date.now()): SaveFile {
  // 导入标记不带出去：别人导入后由他那边重新标
  return { format: SAVE_FORMAT, version: SAVE_FILE_VERSION, engine: ENGINE_VERSION, kind, exportedAt: now, saves: saves.map(({ imported: _i, ...s }) => s) };
}

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** 文件名：圣符国度-存档-2026-12-03-巫师-战士.json（文件系统不认的字符换掉） */
export function saveFileName(kind: SaveFileKind, s?: OfflineSave, now = Date.now()): string {
  const label = kind === 'all' ? '全部存档' : kind === 'replay' ? '回放' : '存档';
  const who = s ? s.seats.map((x, i) => (s.summary.chars[i] ? CHARACTER[s.summary.chars[i]!]?.name : null) ?? x.name).slice(0, 4).join('-') : '';
  const name = ['圣符国度', label, ymd(s?.updatedAt ?? now), who].filter(Boolean).join('-');
  return name.replace(/[\\/:*?"<>|\s·]+/g, '_') + '.json';
}

// ---------------------------------------------------------------------------
// 校验
// ---------------------------------------------------------------------------

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);

/** 检查一份存档的结构，返回整理后的存档或错误原因 */
export function checkSave(raw: unknown): OfflineSave | string {
  if (!isObj(raw)) return '不是存档';
  const { id, seed, options, seats, history, v, auto, createdAt, updatedAt } = raw;
  if (!isInt(seed)) return '缺少随机种子';
  if (!isObj(options) || !Array.isArray(options.packs) || !options.packs.every((p) => typeof p === 'string')) return '对局设置不对';
  if (!Array.isArray(seats) || seats.length < 2 || seats.length > 6) return '座位数不对（应该是 2 到 6 人）';
  const cleanSeats: OfflineSave['seats'] = [];
  for (const x of seats) {
    if (!isObj(x) || typeof x.name !== 'string' || typeof x.ai !== 'boolean') return '座位信息不对';
    cleanSeats.push({ name: x.name.slice(0, 20), ai: x.ai, ...(x.ai && x.aiLevel === 'novice' ? { aiLevel: 'novice' as const } : {}) });
  }
  if (!Array.isArray(history)) return '缺少行动记录';
  const cleanHist: HistoryEntry[] = [];
  for (const h of history) {
    if (!isObj(h) || !isInt(h.seat) || h.seat < 0 || h.seat >= seats.length || typeof h.v !== 'string') return '行动记录不对';
    cleanHist.push({ seat: h.seat, v: h.v });
  }
  if (v !== undefined && (!isInt(v) || v < 1)) return '引擎版本号不对';
  const now = Date.now();
  return {
    id: typeof id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(id) ? id : '',
    seed,
    options: { ...DEFAULT_OPTIONS, ...(options as Partial<GameOptions>) },
    seats: cleanSeats,
    history: cleanHist,
    ...(Array.isArray(auto) ? { auto: auto.filter(isInt) } : {}),
    ...(v !== undefined ? { v } : {}),
    createdAt: isInt(createdAt) ? createdAt : now,
    updatedAt: isInt(updatedAt) ? updatedAt : now,
    summary: { round: 1, over: false, chars: [] },
  };
}

export interface ParsedFile {
  engine: number;
  kind: SaveFileKind;
  saves: OfflineSave[];
  /** 没通过检查的存档（第几份、原因） */
  bad: { index: number; why: string }[];
}

/** 解析文件内容：支持完整的导出文件，也接受单独一份存档 */
export function parseSaveFile(text: string): ParsedFile | string {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return '不是有效的 JSON 文件';
  }
  if (!isObj(raw)) return '文件内容不对';
  let list: unknown[];
  let engine = ENGINE_VERSION;
  let kind: SaveFileKind = 'save';
  if (raw.format !== undefined) {
    if (raw.format !== SAVE_FORMAT) return '这不是圣符国度的存档文件';
    if (!isInt(raw.version) || raw.version > SAVE_FILE_VERSION) return '存档文件版本太新，请先更新游戏';
    if (!Array.isArray(raw.saves)) return '文件里没有存档';
    list = raw.saves;
    if (isInt(raw.engine)) engine = raw.engine;
    if (raw.kind === 'all' || raw.kind === 'replay') kind = raw.kind;
  } else if ('seed' in raw && 'history' in raw) list = [raw];
  else return '这不是圣符国度的存档文件';
  if (!list.length) return '文件里没有存档';
  if (list.length > 200) return '一次最多导入 200 份存档';
  const saves: OfflineSave[] = [];
  const bad: ParsedFile['bad'] = [];
  list.forEach((x, i) => {
    const r = checkSave(x);
    if (typeof r === 'string') bad.push({ index: i + 1, why: r });
    else saves.push(r);
  });
  if (!saves.length) return `存档内容不对：${bad[0]?.why ?? '未知原因'}`;
  return { engine, kind, saves, bad };
}

// ---------------------------------------------------------------------------
// 导入：重放算出概要，处理 id 冲突
// ---------------------------------------------------------------------------

export const setupOf = (s: OfflineSave): GameSetup => ({ seed: s.seed, options: s.options, seats: s.seats, v: s.v ?? 1 });

/** 按当前引擎重放，算出存档概要；对不上的步之后不再算（offlineSession 打开时会同样处理） */
export function summarize(s: OfflineSave): { save: OfflineSave; applied: number } {
  const { game: g, applied } = Game.replayPartial(setupOf(s), s.history);
  const st = g.s;
  return {
    save: { ...s, summary: { round: st.round, over: g.over, winner: st.winner != null ? st.players[st.winner].name : null, ...(st.winners ? { winners: st.winners.map((i) => st.players[i].name) } : {}), chars: st.players.map((p) => p.char) } },
    applied,
  };
}

export interface ImportItem {
  save: OfflineSave;
  /** 能重放到的步数 / 总步数 */
  applied: number;
  total: number;
  /** id 冲突，换了新 id */
  renamed: boolean;
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** 把解析好的存档整理成可以放进本机的样子（不写存储） */
export function prepareImport(p: ParsedFile, taken: Set<string>, now = Date.now()): { items: ImportItem[]; bad: ParsedFile['bad'] } {
  const items: ImportItem[] = [];
  const bad = [...p.bad];
  p.saves.forEach((s0, i) => {
    let r: { save: OfflineSave; applied: number };
    try {
      r = summarize(s0);
    } catch (e) {
      bad.push({ index: i + 1, why: `重放失败（${(e as Error).message.slice(0, 40)}）` });
      return;
    }
    let id = r.save.id;
    const renamed = !id || taken.has(id);
    while (!id || taken.has(id)) id = newId();
    taken.add(id);
    items.push({ save: { ...r.save, id, imported: now }, applied: r.applied, total: s0.history.length, renamed: renamed && !!s0.id });
  });
  return { items, bad };
}

/** 在线对局的回放数据 → 一份已结束的存档（导出回放用） */
export function replayToSave(setup: GameSetup, history: HistoryEntry[], id: string, finishedAt = Date.now()): OfflineSave {
  const base: OfflineSave = {
    id: id.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) || newId(),
    seed: setup.seed,
    options: setup.options,
    seats: setup.seats.map((x) => ({ name: x.name, ai: !!x.ai, ...(x.ai && x.aiLevel === 'novice' ? { aiLevel: 'novice' as const } : {}) })),
    history,
    v: setup.v,
    createdAt: finishedAt,
    updatedAt: finishedAt,
    summary: { round: 1, over: false, chars: [] },
  };
  return summarize(base).save;
}

/** 导入结果的中文说明（每份一行） */
export function describeImport(items: ImportItem[], fileEngine: number): string[] {
  const out: string[] = [];
  if (fileEngine !== ENGINE_VERSION) out.push(`文件来自另一个版本（引擎 v${fileEngine}，现在是 v${ENGINE_VERSION}），已经尽量恢复。`);
  for (const it of items) {
    const s = it.save;
    const who = s.seats.map((x, i) => (s.summary.chars[i] ? CHARACTER[s.summary.chars[i]!]?.name : null) ?? x.name).join('、');
    const head = `${who}：`;
    if (it.applied < it.total) out.push(`${head}只能重放到第 ${it.applied} / ${it.total} 步，可能从第 ${it.applied} 步开始接着玩。`);
    else out.push(`${head}${s.summary.over ? '已结束，可以看回放' : `第 ${s.summary.round} 轮，可以接着玩`}${it.renamed ? '（和本机存档重名，已另存一份）' : ''}。`);
  }
  return out;
}

// ---------------------------------------------------------------------------
// 浏览器：下载、读文件
// ---------------------------------------------------------------------------

export function downloadJson(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const readFiles = (files: File[]) => Promise.all(files.map(async (f) => ({ name: f.name, text: await f.text() })));
