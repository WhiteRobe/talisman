// 教学关的完成标记（本地），按章记录。首页据此把入口改成“重玩教学关”；很轻，首页直接引用
export type ChapterId = 'journey' | 'middle' | 'crown';
export const CHAPTER_IDS: ChapterId[] = ['journey', 'middle', 'crown'];

const key = (id: ChapterId) => `tl.tutorial.ch.${id}.v1`;
/** 旧版只有一关（现在的第一章）：走完过就算第一章完成 */
const OLD_KEY = 'tl.tutorial.done.v1';

function read(k: string): boolean {
  try {
    return localStorage.getItem(k) === '1';
  } catch {
    return false;
  }
}

/** 某一章走完过没有 */
export function chapterDone(id: ChapterId): boolean {
  return read(key(id)) || (id === 'journey' && read(OLD_KEY));
}

/** 走完过的章节 */
export function doneChapters(): ChapterId[] {
  return CHAPTER_IDS.filter(chapterDone);
}

/** 教学关算完成：三章都走完 */
export function tutorialDone(): boolean {
  return CHAPTER_IDS.every(chapterDone);
}

export function markChapterDone(id: ChapterId) {
  try {
    localStorage.setItem(key(id), '1');
  } catch {
    // 存不下就算了：下次章节页还会显示没完成
  }
}
