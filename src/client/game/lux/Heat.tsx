// 火焰之地（weather）：着火的格子上方热浪扭曲。
// 在版图 SVG 里、格子和棋子之下，把那一小块底图再画一遍，套一个只覆盖这块格子的位移滤镜（噪声缓慢变形），边缘羽化。
// 滤镜区域只有格子大小（filterUnits=userSpaceOnUse），不会让整张版图重算；强度 0 时整块不渲染。
import { LowFirst } from '../LowFirst';
import type { GameView } from '../../../engine/view';
import { lv } from './core';

type Rect = [number, number, number, number];
type Img = { href: string; w: number; h: number; transform: string; clip?: 'frame' | 'hole'; crop?: Rect };

export function LuxHeat({ view, rects, imgs, imgTransform }: { view: GameView; rects: Record<string, Rect>; imgs: Img[]; imgTransform: string }) {
  const k = lv('weather');
  const fire = (view.ext.fire as Record<string, number> | undefined) ?? {};
  const ids = Object.keys(fire).filter((id) => fire[id] && rects[id]).slice(0, 8);
  // 火域在主版图上：只重画主版图那张图
  const main = imgs.filter((im) => im.clip === 'frame');
  if (!k || !ids.length || !main.length) return null;
  return (
    <g class="lux-heat" pointer-events="none" aria-hidden="true">
      <defs>
        <radialGradient id="lux-heat-fade" cx="50%" cy="58%" r="55%">
          <stop offset="0.45" stop-color="#fff" />
          <stop offset="1" stop-color="#000" />
        </radialGradient>
      </defs>
      {ids.map((id, i) => {
        const r = rects[id];
        const w = r[2] - r[0], h = r[3] - r[1];
        const fid = `lux-heat-f-${id}`, mid = `lux-heat-m-${id}`;
        const lvl = Math.min(3, fire[id]);
        return (
          <g key={id}>
            <filter id={fid} filterUnits="userSpaceOnUse" x={r[0]} y={r[1]} width={w} height={h} color-interpolation-filters="sRGB">
              <feTurbulence type="fractalNoise" baseFrequency="0.011 0.045" numOctaves={2} seed={3 + i} result="n">
                <animate attributeName="baseFrequency" values="0.011 0.045;0.014 0.06;0.011 0.045" dur={`${2.6 + (i % 3) * 0.4}s`} repeatCount="indefinite" />
              </feTurbulence>
              <feDisplacementMap in="SourceGraphic" in2="n" scale={(7 + 3 * lvl) * k} xChannelSelector="R" yChannelSelector="G" />
            </filter>
            <mask id={mid} maskContentUnits="userSpaceOnUse">
              <rect x={r[0]} y={r[1]} width={w} height={h} fill="url(#lux-heat-fade)" />
            </mask>
            <g mask={`url(#${mid})`}>
              <g filter={`url(#${fid})`}>
                <g transform={imgTransform}>
                  {main.map((im) => <g transform={im.transform}><LowFirst href={im.href} width={im.w} height={im.h} clip-path="url(#frame)" /></g>)}
                </g>
              </g>
            </g>
          </g>
        );
      })}
    </g>
  );
}
