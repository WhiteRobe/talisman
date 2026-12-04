// 成就奖励的 SVG 外观：棋子底座的包边（立牌底座、圆形棋子外圈）和它们用到的渐变 / 花纹。
// 先全用矢量画；位图（龙纹纹理）生成后放在 public/art/ui/textures/，有就自动换上（清单见 scripts/artgen/ui-assets.json）。
import { hasUi, uiArt } from '../ui-art';

/** 金属包边的配色：高光 → 本色 → 暗部 → 反光 */
const METALS: Record<string, [string, string, string, string]> = {
  brass: ['#fff0b0', '#c8962a', '#6a4610', '#e8c060'],
  silver: ['#ffffff', '#c4ccd8', '#5a6270', '#eef2f8'],
  gold: ['#fffbd0', '#ffcc30', '#9a6a04', '#ffe680'],
  dragon: ['#d8f0b0', '#4a8a3a', '#14361c', '#c8a040'],
  nether: ['#8a9a94', '#2a302e', '#08090a', '#4a5652'],
  bronze: ['#f0c890', '#9a6a3a', '#3a2410', '#5ab894'],
  jade: ['#e0ffe8', '#3aa868', '#0a4a26', '#a8f0c0'],
  obsidian: ['#7a6a74', '#1e1820', '#020102', '#a0201a'],
  frost: ['#ffffff', '#a8dcf4', '#2a6a98', '#e8f8ff'],
  rune: ['#c8d0cc', '#6a7470', '#22282a', '#5affd0'],
  // 商店专属
  marble: ['#ffffff', '#e4e2dc', '#8a8a92', '#f4f2ee'],
  sapphire: ['#d8e8ff', '#3a7ae8', '#061a52', '#9ac0ff'],
  rosegold: ['#fff0ea', '#e8a890', '#8a4a3a', '#ffd8c8'],
  pearl: ['#ffffff', '#efe8f0', '#a89ab8', '#ffe8f4'],
};

/** 符文石底座上的一圈符文 */
const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃ';
/** 霜花：六角小雪花（原点在中心） */
const flake = (x: number, y: number, s: number) => (
  <g transform={`translate(${x},${y}) scale(${s})`} stroke="#ffffff" stroke-width="1.3" stroke-linecap="round" opacity=".9">
    {[0, 60, 120].map((a) => <path d="M0 -5 V5 M-1.8 -3.4 L0 -1.8 L1.8 -3.4 M-1.8 3.4 L0 1.8 L1.8 3.4" transform={`rotate(${a})`} />)}
  </g>
);

/** 底座要用的渐变、花纹、发光滤镜：放进版图（或预览）SVG 的 <defs> 里，同一页面多份也没关系（内容一样） */
export function CosDefs() {
  const tex = hasUi('textures', 'base_dragon');
  return (
    <>
      {Object.entries(METALS).map(([k, [hi, mid, lo, rim]]) => (
        <>
          <linearGradient id={`cos-${k}-h`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stop-color={lo} /><stop offset=".22" stop-color={mid} /><stop offset=".42" stop-color={hi} /><stop offset=".6" stop-color={mid} /><stop offset=".86" stop-color={lo} /><stop offset="1" stop-color={rim} />
          </linearGradient>
          <linearGradient id={`cos-${k}-d`} x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stop-color={hi} /><stop offset=".3" stop-color={mid} /><stop offset=".55" stop-color={lo} /><stop offset=".78" stop-color={rim} /><stop offset="1" stop-color={mid} />
          </linearGradient>
        </>
      ))}
      {/* 龙鳞：一排排半圆鳞片（有位图纹理时用位图） */}
      <pattern id="cos-scales" width="14" height="10" patternUnits="userSpaceOnUse">
        {tex ? <image href={uiArt('textures', 'base_dragon')} width="56" height="40" preserveAspectRatio="xMidYMid slice" /> : <>
          <rect width="14" height="10" fill="#14361c" />
          <path d="M0 10 a7 7 0 0 1 14 0 Z M-7 5 a7 7 0 0 1 14 0 Z M7 5 a7 7 0 0 1 14 0 Z" fill="#3a7a3a" stroke="#c8a040" stroke-width=".9" />
          <path d="M3 9 a4 4 0 0 1 8 0" fill="none" stroke="#a8e08a" stroke-width=".8" opacity=".6" />
        </>}
      </pattern>
      <filter id="cos-glow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="4" result="b" />
        <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
      </filter>
      <radialGradient id="cos-flame" cx="50%" cy="85%" r="70%">
        <stop offset="0" stop-color="#eaffd8" /><stop offset=".35" stop-color="#6aff9a" /><stop offset=".75" stop-color="#1a9a5a" stop-opacity=".8" /><stop offset="1" stop-color="#0a3a2a" stop-opacity="0" />
      </radialGradient>
    </>
  );
}

/** 冥火的一簇火苗（原点在火苗底部） */
const flame = (x: number, y: number, s: number, i: number) => (
  <path class="cos-flame" style={{ animationDelay: `${(i * 0.17) % 1}s` } as Record<string, string>} transform={`translate(${x},${y}) scale(${s})`}
    d="M0 0 C-7 -4 -6 -12 -2 -18 C-1 -12 3 -12 1 -22 C8 -14 9 -5 0 0 Z" fill="url(#cos-flame)" />
);

/** 立牌底座的包边：画在原来的底座（座位色）上面；木质（默认）不画 */
export function StandeeRim({ kind }: { kind?: string }) {
  if (!kind || kind === 'wood' || !METALS[kind]) return null;
  // 侧面一圈：底座前半圈的侧壁
  const side = 'M-54 46 v12 a54 15 0 0 0 108 0 v-12 a54 15 0 0 1 -108 0 Z';
  return (
    <g class={`cos-rim cos-rim-${kind}`} pointer-events="none">
      <path d={side} fill={kind === 'dragon' ? 'url(#cos-scales)' : `url(#cos-${kind}-h)`} stroke="#1b130c" stroke-width="2.5" />
      {kind === 'dragon' && <path d={side} fill="url(#cos-dragon-h)" opacity=".35" />}
      <ellipse cx="0" cy="46" rx="54" ry="15" fill="none" stroke={`url(#cos-${kind}-d)`} stroke-width="5" />
      <ellipse cx="0" cy="46" rx="49" ry="12.5" fill="none" stroke="#1b130c" stroke-width="1.2" opacity=".55" />
      {kind === 'dragon' && [-34, 0, 34].map((x) => <path d={`M${x} ${x ? 55 : 57} l4 4 l-4 4 l-4 -4 Z`} fill="#ffd860" stroke="#3a2008" stroke-width="1" />)}
      {kind === 'nether' && <>
        <ellipse cx="0" cy="46" rx="54" ry="15" fill="none" stroke="#6aff9a" stroke-width="2.5" filter="url(#cos-glow)" class="cos-nether-glow" />
        {[-46, -28, -9, 11, 30, 47].map((x, i) => flame(x, 48 + Math.sqrt(Math.max(0, 1 - (x / 54) ** 2)) * 13, 0.9 + (i % 2) * 0.25, i))}
      </>}
      {(kind === 'gold' || kind === 'silver' || kind === 'jade' || kind === 'frost' || kind === 'rosegold' || kind === 'pearl' || kind === 'sapphire') && <path d="M-40 52 a54 15 0 0 0 30 9" fill="none" stroke="#fff" stroke-width="2" opacity=".7" stroke-linecap="round" />}
      {kind === 'obsidian' && <path class="cos-nether-glow" d="M-44 52 l8 5 l-3 4 M-6 58 l5 3 l4 -2 l3 4 M26 56 l6 4 l-4 3" fill="none" stroke="#ff5a2a" stroke-width="1.6" filter="url(#cos-glow)" />}
      {kind === 'sapphire' && [-30, 0, 30].map((x) => <path d={`M${x} ${x ? 55 : 57} l4 4 l-4 4 l-4 -4 Z`} fill="#9ac0ff" stroke="#061a52" stroke-width="1" />)}
      {kind === 'pearl' && [-44, -30, -15, 0, 15, 30, 44].map((x) => <circle cx={x} cy={46 + Math.sqrt(Math.max(0, 1 - (x / 54) ** 2)) * 15 + 6} r="2.6" fill="#fffaf4" stroke="#a89ab8" stroke-width=".7" />)}
      {kind === 'frost' && [-38, -10, 18, 42].map((x, i) => flake(x, 55 + (i % 2) * 3, 0.9))}
      {kind === 'rune' && <text class="cos-nether-glow" x="0" y="61" text-anchor="middle" font-size="9" fill="#5affd0" filter="url(#cos-glow)" letter-spacing="3">{RUNES.slice(0, 8)}</text>}
    </g>
  );
}

/** 圆形棋子的外圈（r=66 的座位色圆盘外面再包一圈）；木质（默认）不画 */
export function DiscRim({ kind }: { kind?: string }) {
  if (!kind || kind === 'wood' || !METALS[kind]) return null;
  return (
    <g class={`cos-rim cos-rim-${kind}`} pointer-events="none">
      <circle r="66" fill="none" stroke={kind === 'dragon' ? 'url(#cos-scales)' : `url(#cos-${kind}-d)`} stroke-width="10" />
      <circle r="71.5" fill="none" stroke="#1b130c" stroke-width="2" />
      <circle r="60.5" fill="none" stroke="#1b130c" stroke-width="1.5" opacity=".7" />
      {kind === 'dragon' && <circle r="66" fill="none" stroke="#c8a040" stroke-width="1.4" stroke-dasharray="3 9" />}
      {(kind === 'gold' || kind === 'silver' || kind === 'brass' || kind === 'jade' || kind === 'frost' || kind === 'rosegold' || kind === 'pearl' || kind === 'sapphire' || kind === 'marble') && <path d="M-50 -38 A62 62 0 0 1 -12 -64" fill="none" stroke="#fff" stroke-width="3" opacity=".75" stroke-linecap="round" />}
      {kind === 'obsidian' && <circle class="cos-nether-glow" r="66" fill="none" stroke="#ff5a2a" stroke-width="1.6" stroke-dasharray="6 22 3 30" filter="url(#cos-glow)" />}
      {kind === 'sapphire' && [0, 1, 2, 3].map((i) => { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; return <path d="M0 -6 L5 0 L0 6 L-5 0 Z" transform={`translate(${(Math.cos(a) * 66).toFixed(1)} ${(Math.sin(a) * 66).toFixed(1)})`} fill="#9ac0ff" stroke="#061a52" stroke-width="1.2" />; })}
      {kind === 'pearl' && Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return <circle cx={Math.cos(a) * 66} cy={Math.sin(a) * 66} r="3.2" fill="#fffaf4" stroke="#a89ab8" stroke-width=".8" />; })}
      {kind === 'frost' && Array.from({ length: 6 }, (_, i) => flake(Math.cos((i / 6) * Math.PI * 2) * 66, Math.sin((i / 6) * Math.PI * 2) * 66, 1.1))}
      {kind === 'rune' && RUNES.split('').map((ch, i) => {
        const a = (i / RUNES.length) * Math.PI * 2;
        const x = Math.cos(a) * 66, y = Math.sin(a) * 66;
        return <text class="cos-nether-glow" x={x} y={y + 3.5} text-anchor="middle" font-size="10" fill="#5affd0" transform={`rotate(${(a * 180) / Math.PI + 90} ${x} ${y})`}>{ch}</text>;
      })}
      {kind === 'nether' && <>
        <circle r="67" fill="none" stroke="#6aff9a" stroke-width="3" filter="url(#cos-glow)" class="cos-nether-glow" />
        {Array.from({ length: 10 }, (_, i) => {
          const a = Math.PI + (i / 9) * Math.PI;
          return flame(Math.cos(a) * 68, Math.sin(a) * 68 + 4, 0.8 + (i % 3) * 0.2, i);
        })}
      </>}
    </g>
  );
}
