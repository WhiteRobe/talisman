// 版图大图先低清后高清：大图（2510×1700 的扫描图、1600×1425 的风景，每张 300–700 KB）下载解码完之前先铺一张 1/4 尺寸的低清预览
// （<id>.s.webp，约 20 KB，scripts/art-manifest.ts 生成，清单 ART_LOW），大图好了再换上。没有低清图的照常直接画大图。
// 换图时两张叠着画一小会儿再撤掉低清图：SVG <image> 换 href 的那一帧可能是空的，叠着就不会闪。
import type { SVGAttributes } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { ART_LOW } from '../art-manifest';

/** 已经下载并解码好的大图（之后再画直接用大图） */
const ready = new Set<string>();
const loading = new Map<string, Promise<void>>();

/** 低清预览的地址；没有就 null */
export const lowOf = (href: string): string | null => (ART_LOW.has(href) ? href.replace(/\.webp$/, '.s.webp') : null);

/** 下载并解码一张图（同一张只取一次；失败也算完成，交给 <image> 自己处理） */
export function loadFull(href: string): Promise<void> {
  if (ready.has(href)) return Promise.resolve();
  let p = loading.get(href);
  if (!p) {
    const img = new Image();
    img.decoding = 'async';
    img.src = href;
    p = img.decode().catch(() => {}).then(() => { ready.add(href); loading.delete(href); });
    loading.set(href, p);
  }
  return p;
}

/** 叠着画的时长（毫秒）：大图换上后低清图再留这么久 */
const OVERLAP_MS = 400;

/** 版图上的一张大图（SVG <image>），属性和 <image> 一样 */
export function LowFirst(props: SVGAttributes<SVGImageElement> & { href: string }) {
  const { href } = props;
  const low = typeof Image === 'undefined' ? null : lowOf(href);
  // 'low'：只画低清；'both'：大图刚好，两张叠着；'full'：只画大图。换了图（href 变了）就按新图重新算
  const init = () => (!low || ready.has(href) ? 'full' : 'low');
  const [st, setSt] = useState<{ href: string; phase: 'low' | 'both' | 'full' }>(() => ({ href, phase: init() }));
  const phase = st.href === href ? st.phase : init();
  useEffect(() => {
    if (init() === 'full') return;
    let live = true;
    let t = 0;
    void loadFull(href).then(() => {
      if (!live) return;
      setSt({ href, phase: 'both' });
      t = window.setTimeout(() => live && setSt({ href, phase: 'full' }), OVERLAP_MS);
    });
    return () => { live = false; clearTimeout(t); };
  }, [href]);
  if (phase === 'full' || !low) return <image {...props} />;
  if (phase === 'low') return <image {...props} href={low} />;
  return <><image {...props} href={low} /><image {...props} /></>;
}
