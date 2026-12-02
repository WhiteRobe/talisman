// 棋子变身：蟾蜍、狼化者（血月）、变形（林地天命“变形”）。完全由状态驱动：
// 蟾蜍看 p.toad，狼化者看 ext.lycan<座位>，变形看 ext.xform<座位>。形态变化时冒一团烟，再换上对应的小图标和滤镜；恢复时同样冒烟、图标缩回。
// 画在棋子自己的 <g> 里（版图坐标、跟着棋子走），只在变化的那一下有短暂的 CSS 动画。
import { useEffect, useRef, useState } from 'preact/hooks';
import type { GameView, PlayerView } from '../../../engine/view';
import { prefs } from '../../store';
import { fxLevel } from '../../fxlevel';

export type Form = 'toad' | 'wolf' | 'xform' | null;

/** 角色当前的形态（蟾蜍优先：变成狼化者时引擎会先解除蟾蜍） */
export function formOf(p: PlayerView, view: GameView): Form {
  if (p.toad > 0) return 'toad';
  if (view.ext[`lycan${p.seat}`]) return 'wolf';
  if (view.ext[`xform${p.seat}`]) return 'xform';
  return null;
}

const PUFFS: [number, number, number][] = [[-38, -10, 30], [30, -22, 34], [0, -46, 28], [-20, 30, 26], [36, 22, 28], [0, 6, 40], [-50, -40, 20]];

export function TokenForm({ p, view }: { p: PlayerView; view: GameView }) {
  const form = formOf(p, view);
  const night = !!view.ext.night;
  const prev = useRef<Form | undefined>(undefined);
  const [puff, setPuff] = useState(0);
  useEffect(() => {
    const was = prev.current;
    prev.current = form;
    // 刚挂上（进局、换版图）不冒烟；设置里关掉“变身”时也不冒烟（形态的图标和滤镜照常显示）
    if (was === undefined || was === form || !prefs.value.speed || !fxLevel('morph')) return;
    setPuff((n) => n + 1);
    const t = setTimeout(() => setPuff(0), 1100 * prefs.value.speed);
    return () => clearTimeout(t);
  }, [form]);
  const xf = view.ext[`xform${p.seat}`] as { left?: number } | undefined;
  return (
    <g class="vf-form" pointer-events="none">
      {form === 'wolf' && <>
        <circle r="57" class={`vf-tint vf-tint-wolf ${night ? 'night' : ''}`} />
        {night && <g class="vf-eyes"><ellipse cx="-18" cy="-8" rx="7" ry="4" /><ellipse cx="18" cy="-8" rx="7" ry="4" /></g>}
      </>}
      {form === 'xform' && <circle r="57" class="vf-tint vf-tint-xform" />}
      {form && form !== 'toad' && (
        <g key={form} class="vf-badge" transform="translate(46,-46)">
          <g class="vf-pop">
            <circle r="26" class={`vf-badge-bg vf-badge-${form}`} />
            <text y="11" class="vf-badge-ic">{form === 'wolf' ? '🐺' : '🌀'}</text>
            {form === 'xform' && xf?.left !== undefined && <text x="20" y="26" class="vf-badge-n">{xf.left}</text>}
          </g>
        </g>
      )}
      {form === 'toad' && <circle r="57" class="vf-tint vf-tint-toad" />}
      {puff > 0 && (
        <g key={puff} class="vf-puff" style={{ opacity: 0.35 + 0.65 * fxLevel('morph') }}>
          {PUFFS.map(([x, y, r], i) => <circle cx={x} cy={y} r={r} style={{ animationDelay: `${i * 40}ms` }} />)}
        </g>
      )}
    </g>
  );
}
