// 按需加载的页面 / 浮层：首屏只带首页，对局、图鉴、战绩、设置、手册等等到要用时再取（Vite 按动态 import 分块）。
import { h, type ComponentType, type VNode } from 'preact';
import { useEffect, useState } from 'preact/hooks';

/**
 * 分块加载失败：多半是新版本上线了、旧的分块文件已经不在（文件名带哈希）。刷新一次拿新的 index.html；
 * 一分钟内只刷一次，真断网时不会一直刷
 */
export function chunkFailed(e: unknown) {
  console.error(e);
  if (typeof location === 'undefined') return;
  const k = 'tl.chunk-reload';
  const last = +(sessionStorage.getItem(k) || 0);
  if (Date.now() - last > 60000) {
    sessionStorage.setItem(k, String(Date.now()));
    location.reload();
  }
}

export interface Lazy<P> {
  (props: P): VNode | null;
  /** 提前取（空闲时预取下一步可能用到的块）。quiet：后台预取，失败了不刷新页面，等真用到时再说 */
  preload: (quiet?: boolean) => Promise<unknown>;
  /** 已经取到了 */
  ready: () => boolean;
}

/** 包一个按需加载的组件：第一次渲染时开始取，取到之前显示 fallback */
export function lazy<P extends object>(load: () => Promise<ComponentType<P>>, fallback: () => VNode | null = () => null): Lazy<P> {
  let C: ComponentType<P> | undefined;
  let p: Promise<unknown> | undefined;
  const preload = (quiet = false) =>
    (p ??= load().then(
      (c) => { C = c; },
      (e) => { p = undefined; if (!quiet) chunkFailed(e); },
    ));
  const L = ((props: P) => {
    const [, set] = useState(0);
    useEffect(() => {
      if (C) return;
      let live = true;
      // 碰上失败的后台预取（安静失败、没刷新）：再正常取一次，失败就刷新
      void preload().then(() => (C ? live && set(1) : preload().then(() => live && C && set(1))));
      return () => { live = false; };
    }, []);
    return C ? h(C as ComponentType<object>, props) : fallback();
  }) as Lazy<P>;
  L.preload = preload;
  L.ready = () => !!C;
  return L;
}

/** 浏览器空闲时做（没有 requestIdleCallback 的 Safari 用定时器顶上） */
export function whenIdle(fn: () => void, timeout = 3000) {
  if (typeof window === 'undefined') return;
  const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (ric) ric(fn, { timeout });
  else setTimeout(fn, 1200);
}
