import { useLayoutEffect, useRef, useState } from 'preact/hooks';

/** 大图整体按屏幕缩放：手机横屏只有三四百像素高，整张卡（连同立绘条、立牌）缩到能完整看到为止，不放大 */
export function useFit<T extends HTMLElement>(deps: unknown[]) {
  const ref = useRef<T>(null);
  const [z, setZ] = useState(1);
  // 当前缩放（量出来的尺寸要除掉它才是原始尺寸）；放在 ref 里，依赖变化重跑时不会丢
  const zr = useRef(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const w = r.width / zr.current, h = r.height / zr.current;
      const n = Math.min(1, (innerWidth * 0.96) / w, (innerHeight * 0.94) / h);
      if (Math.abs(n - zr.current) > 0.01) { zr.current = n; setZ(n); }
    };
    fit();
    // 卡面插画、立牌图片加载完高度会变
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    addEventListener('resize', fit);
    return () => { ro.disconnect(); removeEventListener('resize', fit); };
  }, deps);
  return [ref, z < 1 ? { zoom: z } : undefined] as const;
}
