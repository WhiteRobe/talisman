// 卡顿时自动降档（src/client/autofx.ts）：持续慢才降、降完有冷却、关掉开关不降；fxLevel 的特效类乘上系数，动画类不动
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

// store.ts 在模块顶层读 localStorage、location 并监听 hashchange：先装上最小的浏览器替身，再动态导入
const mem = new Map<string, string>();
const ls = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
};
Object.assign(globalThis, { localStorage: ls, location: { hash: '' }, window: { addEventListener: () => {}, innerWidth: 1280, innerHeight: 720 } });

let A: typeof import('../src/client/autofx');
let F: typeof import('../src/client/fxlevel');
let S: typeof import('../src/client/store');
beforeAll(async () => {
  A = await import('../src/client/autofx');
  F = await import('../src/client/fxlevel');
  S = await import('../src/client/store');
});

/** 以 dt 毫秒的间隔连续报 n 帧，从 t0 开始；返回最后的时间 */
function frames(t0: number, n: number, dt: number) {
  let t = t0;
  for (let i = 0; i < n; i++) A.noteFrame((t += dt));
  return t;
}

describe('autofx', () => {
  beforeEach(() => {
    S.setPrefs({ autoFx: undefined });
    A.setAutoFxStep(0);
    A.resetAutoFxClock();
  });

  it('流畅时不降档', () => {
    frames(1000, 1000, 16.7);
    expect(A.autoFxStep.value).toBe(0);
  });

  it('持续 5 秒以上低帧率降一档，冷却期内不再降，之后再降到底', () => {
    let t = frames(1000, 200, 40);
    expect(A.autoFxStep.value).toBe(1);
    expect(mem.get('tl.autofx.v1')).toBe('1');
    t = frames(t, 150, 40); // 再 6 秒：还在 10 秒冷却里
    expect(A.autoFxStep.value).toBe(1);
    t = frames(t, 300, 40);
    expect(A.autoFxStep.value).toBe(2);
    frames(t, 500, 40);
    expect(A.autoFxStep.value).toBe(2);
  });

  it('循环停过（帧间隔很大）重新计时，零散的慢帧不算', () => {
    let t = 1000;
    for (let k = 0; k < 20; k++) t = frames(t + 1000, 30, 40);
    expect(A.autoFxStep.value).toBe(0);
  });

  it('关掉开关时不降，系数恒为 1', () => {
    S.setPrefs({ autoFx: false });
    frames(1000, 400, 50);
    expect(A.autoFxStep.value).toBe(0);
    A.setAutoFxStep(2);
    expect(A.autoFxScale()).toBe(1);
  });

  it('fxLevel：特效类乘系数，动画类不动', () => {
    const amb = F.fxLevel('ambient');
    const dice = F.fxLevel('dice');
    A.setAutoFxStep(1);
    expect(F.fxLevel('ambient')).toBeCloseTo(amb * 0.6);
    expect(F.fxLevel('dice')).toBe(dice);
    A.setAutoFxStep(0);
    expect(mem.has('tl.autofx.v1')).toBe(false);
  });
});
