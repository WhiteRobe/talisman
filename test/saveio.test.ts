import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION, Game } from '../src/engine/game';
import { DEFAULT_OPTIONS, type GameSetup } from '../src/engine/types';
import type { OfflineSave } from '../src/client/game/session';
import { buildSaveFile, checkSave, describeImport, parseSaveFile, prepareImport, replayToSave, saveFileName } from '../src/client/game/saveio';

const setup: GameSetup = { seed: 12345, options: { ...DEFAULT_OPTIONS }, seats: [{ name: '你', ai: false }, { name: 'AI·贝琳', ai: true }], v: ENGINE_VERSION };

/** 按第一个选项走几步，得到一段合法的行动记录 */
function playSome(n: number) {
  const g = new Game(setup);
  for (let i = 0; i < n && !g.over; i++) {
    const d = g.waiting.find((_, k) => g.answers[k] === undefined);
    if (!d) break;
    g.submit(d.seat, d.options[0].v);
  }
  return g.history.map((h) => ({ ...h }));
}

function save(o: Partial<OfflineSave> = {}): OfflineSave {
  return { id: 'abc123', seed: setup.seed, options: setup.options, seats: setup.seats.map((x) => ({ name: x.name, ai: !!x.ai })), history: playSome(12), v: ENGINE_VERSION, createdAt: 1, updatedAt: 1, summary: { round: 1, over: false, chars: [] }, ...o };
}

describe('存档文件', () => {
  it('导出再导入：内容不变，概要重新算', () => {
    const s = save({ imported: 5 });
    const file = buildSaveFile([s], 'save', 99);
    expect(file).toMatchObject({ format: 'talisman-save', version: 1, engine: ENGINE_VERSION, kind: 'save', exportedAt: 99 });
    // 导入标记不带出去
    expect(file.saves[0].imported).toBeUndefined();
    const p = parseSaveFile(JSON.stringify(file));
    if (typeof p === 'string') throw new Error(p);
    expect(p.saves[0].history).toEqual(s.history);
    const { items, bad } = prepareImport(p, new Set(), 777);
    expect(bad).toEqual([]);
    expect(items[0].applied).toBe(s.history.length);
    expect(items[0].save.id).toBe('abc123');
    expect(items[0].save.imported).toBe(777);
    expect(items[0].save.summary.chars.some(Boolean)).toBe(true);
  });

  it('id 冲突时换新 id', () => {
    const p = parseSaveFile(JSON.stringify(buildSaveFile([save(), save()], 'all')));
    if (typeof p === 'string') throw new Error(p);
    const { items } = prepareImport(p, new Set(['abc123']));
    expect(items.length).toBe(2);
    expect(items[0].save.id).not.toBe('abc123');
    expect(items[1].save.id).not.toBe(items[0].save.id);
    expect(items[0].renamed).toBe(true);
    expect(describeImport(items, ENGINE_VERSION)[0]).toContain('已另存一份');
  });

  it('格式校验：不是 JSON、别的文件、缺字段、座位数不对', () => {
    expect(parseSaveFile('{oops')).toBe('不是有效的 JSON 文件');
    expect(parseSaveFile('{"hello":1}')).toBe('这不是圣符国度的存档文件');
    expect(parseSaveFile(JSON.stringify({ format: 'other' }))).toBe('这不是圣符国度的存档文件');
    expect(parseSaveFile(JSON.stringify({ format: 'talisman-save', version: 9, saves: [] }))).toBe('存档文件版本太新，请先更新游戏');
    expect(parseSaveFile(JSON.stringify({ format: 'talisman-save', version: 1, saves: [] }))).toBe('文件里没有存档');
    expect(checkSave({ ...save(), seed: 'x' })).toBe('缺少随机种子');
    expect(checkSave({ ...save(), seats: [{ name: 'a', ai: false }] })).toBe('座位数不对（应该是 2 到 6 人）');
    expect(checkSave({ ...save(), history: [{ seat: 5, v: '1' }] })).toBe('行动记录不对');
    // 一份坏、一份好：好的照样导入，坏的报出来
    const p = parseSaveFile(JSON.stringify({ format: 'talisman-save', version: 1, engine: ENGINE_VERSION, saves: [{ seed: 1 }, save()] }));
    if (typeof p === 'string') throw new Error(p);
    expect(p.saves.length).toBe(1);
    expect(p.bad[0].index).toBe(1);
    // 单独一份存档（没有外层）也认
    const single = parseSaveFile(JSON.stringify(save()));
    expect(typeof single).not.toBe('string');
  });

  it('版本不同也能导入：重放到对不上的那一步，提示从那里接着玩', () => {
    const s = save();
    const broken = { ...s, history: [...s.history.slice(0, 5), { seat: 0, v: '不存在的选项' }, ...s.history.slice(5)] };
    const p = parseSaveFile(JSON.stringify({ ...buildSaveFile([broken], 'save'), engine: ENGINE_VERSION + 1 }));
    if (typeof p === 'string') throw new Error(p);
    const { items } = prepareImport(p, new Set());
    expect(items[0].applied).toBe(5);
    expect(items[0].total).toBe(13);
    const lines = describeImport(items, p.engine);
    expect(lines[0]).toContain('另一个版本');
    expect(lines[1]).toContain('可能从第 5 步开始接着玩');
  });

  it('在线对局的回放转成已结束的存档；文件名带日期和角色', () => {
    // 打完一整局太慢：用一段记录代替，只看结构
    const s = replayToSave(setup, playSome(8), 'room_1', new Date(2026, 11, 3).getTime());
    expect(s.id).toBe('room_1');
    expect(s.history.length).toBe(8);
    const name = saveFileName('replay', s);
    expect(name.startsWith('圣符国度-回放-2026-12-03-')).toBe(true);
    expect(name.endsWith('.json')).toBe(true);
    expect(name).not.toMatch(/[\\/:*?"<>|\s]/);
    expect(saveFileName('all', undefined, new Date(2026, 0, 2).getTime())).toBe('圣符国度-全部存档-2026-01-02.json');
  });
});
