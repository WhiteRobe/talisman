// 教学关的完成标记（本地）。首页据此把入口改成“重玩教学关”；很轻，首页直接引用
const DONE_KEY = 'tl.tutorial.done.v1';

export function tutorialDone(): boolean {
  try {
    return localStorage.getItem(DONE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markTutorialDone() {
  try {
    localStorage.setItem(DONE_KEY, '1');
  } catch {
    // 存不下就算了：下次首页还会提示一遍
  }
}
