// 本机存档的读写（localStorage）。不带引擎：首页列存档只要这些，进对局才加载引擎（offline.ts）。
import type { OfflineSave } from './session';

const KEY = 'tl.saves.v1';

export function listSaves(): OfflineSave[] {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, OfflineSave>;
    return Object.values(all).sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function getSave(id: string): OfflineSave | undefined {
  return listSaves().find((s) => s.id === id);
}

export function putSave(s: OfflineSave) {
  const all = Object.fromEntries(listSaves().map((x) => [x.id, x]));
  all[s.id] = s;
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // 存储满了：删掉最旧的已结束存档再试
    const old = listSaves().filter((x) => x.summary.over).pop();
    if (old) {
      delete all[old.id];
      localStorage.setItem(KEY, JSON.stringify(all));
    }
  }
}

export function deleteSave(id: string) {
  const all = Object.fromEntries(listSaves().map((x) => [x.id, x]));
  delete all[id];
  localStorage.setItem(KEY, JSON.stringify(all));
}
