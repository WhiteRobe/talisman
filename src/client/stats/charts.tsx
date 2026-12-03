// 战绩统计的小图表：纯 SVG 手画，不引图表库。悬停看数值用 SVG <title>（浏览器原生提示）。
// 配色：深色底上的 6 色分类色（顺序固定，已过色盲区分校验），第 7 类起并进“其他”。
import type { ComponentChildren } from 'preact';

/** 分类色（按顺序取，不循环） */
export const CAT_COLORS = ['#b8862a', '#3b8fd9', '#d9483b', '#a36cc9', '#3fae5a', '#b0703a'];
/** “其他”的颜色 */
export const OTHER_COLOR = '#6a5a44';
const WIN = '#e8b830';
const LOSE = '#6a4a30';

const polar = (cx: number, cy: number, r: number, a: number) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];

/** 圆环上的一段弧（从 a0 到 a1，弧度，0 在正上方顺时针） */
function arc(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

/** 胜率圆环：中间写百分比 */
export function RateRing({ rate, size = 96, label = '胜率', sub }: { rate: number; size?: number; label?: string; sub?: string }) {
  const r = size / 2 - 7;
  const c = size / 2;
  const a = Math.max(0, Math.min(1, rate)) * Math.PI * 2;
  return (
    <svg class="st-ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label} ${Math.round(rate * 100)}%`}>
      <title>{`${label} ${Math.round(rate * 100)}%${sub ? `（${sub}）` : ''}`}</title>
      <circle cx={c} cy={c} r={r} fill="none" stroke="#3a2817" stroke-width="10" />
      {a > 0.001 && (a >= Math.PI * 2 - 0.001
        ? <circle cx={c} cy={c} r={r} fill="none" stroke={WIN} stroke-width="10" />
        : <path d={arc(c, c, r, 0, a)} fill="none" stroke={WIN} stroke-width="10" stroke-linecap="round" />)}
      <text x={c} y={c + 2} text-anchor="middle" class="st-ring-num">{Math.round(rate * 100)}%</text>
      <text x={c} y={c + 18} text-anchor="middle" class="st-ring-label">{label}</text>
    </svg>
  );
}

/**
 * 最近几局的走势：每局一个方块（金色赢、暗色输），上面一条累计胜率的折线（0–100%）。
 * onPick：点方块进那一局的复盘
 */
export function Trend<T extends { won: boolean; label: string }>({ games, onPick }: { games: T[]; onPick?: (g: T) => void }) {
  const W = 300;
  const H = 86;
  const n = games.length;
  if (!n) return null;
  const step = W / 10;
  const box = Math.min(22, step - 6);
  const lineH = 44;
  let won = 0;
  const pts = games.map((g, i) => {
    if (g.won) won++;
    const x = i * step + step / 2;
    return [x, 4 + lineH * (1 - won / (i + 1)), won / (i + 1)] as const;
  });
  return (
    <svg class="st-trend" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`最近 ${n} 局：赢 ${won} 局`}>
      {/* 50% 参考线 */}
      <line x1="0" x2={W} y1={4 + lineH / 2} y2={4 + lineH / 2} class="st-grid" />
      <text x="0" y={4 + lineH / 2 - 3} class="st-axis">50%</text>
      {n > 1 && <polyline points={pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')} fill="none" stroke={WIN} stroke-width="2" stroke-linejoin="round" />}
      {pts.map(([x, y, rate], i) => (
        <circle cx={x} cy={y} r="4" fill="#1c130b" stroke={WIN} stroke-width="2"><title>{`前 ${i + 1} 局累计胜率 ${Math.round(rate * 100)}%`}</title></circle>
      ))}
      {games.map((g, i) => (
        <g class={onPick ? 'st-hit' : ''} onClick={() => onPick?.(g)}>
          <title>{g.label}</title>
          <rect x={i * step + (step - box) / 2} y={H - box - 2} width={box} height={box} rx="4" fill={g.won ? WIN : LOSE} stroke={g.won ? '#ffe08a' : '#8a6a48'} stroke-width="1" />
          <text x={i * step + step / 2} y={H - box / 2 + 2} text-anchor="middle" class={`st-wl${g.won ? ' w' : ''}`}>{g.won ? '胜' : '负'}</text>
        </g>
      ))}
    </svg>
  );
}

export interface BarRow {
  key: string;
  label: ComponentChildren;
  /** 条长对应的数值（0–max） */
  value: number;
  /** 条右边的文字 */
  text: ComponentChildren;
  /** 悬停说明 */
  tip: string;
  /** 条的颜色（缺省金色） */
  color?: string;
}

/** 横向条形图（HTML 布局 + SVG 条）：排行、各结局 / 扩展的胜率 */
export function Bars({ rows, max, onPick, active }: { rows: BarRow[]; max: number; onPick?: (key: string) => void; active?: string }) {
  return (
    <div class="st-bars">
      {rows.map((r) => (
        <button type="button" class={`st-bar${onPick ? '' : ' static'}${active === r.key ? ' on' : ''}`} title={r.tip} onClick={() => onPick?.(r.key)} disabled={!onPick}>
          <span class="st-bar-label">{r.label}</span>
          <svg class="st-bar-track" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
            <rect x="0" y="0" width="100" height="10" rx="2" fill="#1a120a" />
            {r.value > 0 && <rect x="0" y="0" width={Math.max(2, (100 * r.value) / (max || 1))} height="10" rx="2" fill={r.color ?? WIN} />}
          </svg>
          <span class="st-bar-text">{r.text}</span>
        </button>
      ))}
    </div>
  );
}

export interface Slice { key: string; label: string; n: number }

/** 超过 6 类时，第 6 类起并进“其他” */
export function foldSlices(list: Slice[], max = CAT_COLORS.length): (Slice & { color: string; keys: string[] })[] {
  const head = list.slice(0, list.length > max ? max - 1 : max).map((s, i) => ({ ...s, color: CAT_COLORS[i], keys: [s.key] }));
  const rest = list.slice(head.length);
  if (rest.length) head.push({ key: '__other', label: `其他 ${rest.length} 种`, n: rest.reduce((a, s) => a + s.n, 0), color: OTHER_COLOR, keys: rest.map((s) => s.key) });
  return head;
}

/** 环形图 + 图例：结局分布、死因分布。点扇区或图例下钻（“其他”不能点） */
export function Donut({ slices, center, onPick, active }: { slices: Slice[]; center: string; onPick?: (key: string) => void; active?: string }) {
  const parts = foldSlices(slices);
  const total = parts.reduce((a, s) => a + s.n, 0);
  const S = 140;
  const c = S / 2;
  const r = 52;
  const gap = parts.length > 1 ? 0.03 : 0;
  let a = 0;
  return (
    <div class="st-donut">
      <svg width={S} height={S} viewBox={`0 0 ${S} ${S}`} role="img" aria-label={center}>
        <circle cx={c} cy={c} r={r} fill="none" stroke="#3a2817" stroke-width="18" />
        {total > 0 && parts.map((p) => {
          const a0 = a;
          const a1 = a + (p.n / total) * Math.PI * 2;
          a = a1;
          const pick = onPick && p.key !== '__other' ? () => onPick(p.key) : undefined;
          const tip = `${p.label}：${p.n}（${Math.round((p.n / total) * 100)}%）`;
          return parts.length === 1
            ? <circle cx={c} cy={c} r={r} fill="none" stroke={p.color} stroke-width="18" class={pick ? 'st-hit' : ''} onClick={pick}><title>{tip}</title></circle>
            : <path d={arc(c, c, r, a0 + gap / 2, Math.max(a0 + gap / 2 + 0.01, a1 - gap / 2))} fill="none" stroke={p.color} stroke-width={active === p.key ? 24 : 18} class={pick ? 'st-hit' : ''} onClick={pick}><title>{tip}</title></path>;
        })}
        <text x={c} y={c + 2} text-anchor="middle" class="st-ring-num">{total}</text>
        <text x={c} y={c + 18} text-anchor="middle" class="st-ring-label">{center}</text>
      </svg>
      <ul class="st-legend">
        {parts.map((p) => (
          <li>
            <button type="button" class={active === p.key ? 'on' : ''} disabled={!onPick || p.key === '__other'} onClick={() => onPick?.(p.key)} title={p.keys.length > 1 ? '' : '点开看相关对局'}>
              <i style={{ background: p.color }} />
              <span>{p.label}</span>
              <b>{p.n}</b>
              <small>{total ? Math.round((p.n / total) * 100) : 0}%</small>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
