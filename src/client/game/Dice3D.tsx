import { useEffect, useRef } from 'preact/hooks';
import { prefs } from '../store';

/** 每个点数朝向观察者时立方体要转到的角度（1 前、6 后、3 右、4 左、2 上、5 下） */
const FACE: Record<number, [number, number]> = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] };
/** 各面的点位（3×3 格子里的位置） */
const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const FACES: [number, string][] = [[1, 'front'], [6, 'back'], [3, 'right'], [4, 'left'], [2, 'top'], [5, 'bottom']];

export function Cube({ value, from, to, delay, red }: { value: number; from: [number, number]; to: [number, number]; delay: number; red?: boolean }) {
  const outer = useRef<HTMLDivElement>(null);
  const cube = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const o = outer.current;
    const c = cube.current;
    if (!o || !c) return;
    const [fx, fy] = FACE[value] ?? [0, 0];
    // 多转几圈再落到目标面
    const spinX = 360 * (2 + Math.floor(Math.random() * 2));
    const spinY = 360 * (2 + Math.floor(Math.random() * 2));
    // 倍速：动画时长按 prefs.speed 缩短
    const k = prefs.value.speed || 1;
    const opts = { duration: 950 * k, delay: delay * k, easing: 'cubic-bezier(.2,.7,.25,1)', fill: 'both' as FillMode };
    // 抛物线：先飞高再落下，落地后小弹一下
    const mid: [number, number] = [(from[0] + to[0]) / 2, Math.min(from[1], to[1]) - 18];
    o.animate([
      { left: `${from[0]}%`, top: `${from[1]}%`, transform: 'translate(-50%,-50%) scale(0.55)' },
      { left: `${mid[0]}%`, top: `${mid[1]}%`, transform: 'translate(-50%,-50%) scale(1.25)', offset: 0.45 },
      { left: `${to[0]}%`, top: `${to[1]}%`, transform: 'translate(-50%,-50%) scale(1)', offset: 0.8 },
      { left: `${to[0]}%`, top: `${to[1] - 2}%`, transform: 'translate(-50%,-50%) scale(1.04)', offset: 0.9 },
      { left: `${to[0]}%`, top: `${to[1]}%`, transform: 'translate(-50%,-50%) scale(1)' },
    ], opts);
    c.animate([
      { transform: `rotateX(${fx - spinX}deg) rotateY(${fy - spinY}deg) rotateZ(-40deg)` },
      { transform: `rotateX(${fx - 20}deg) rotateY(${fy + 25}deg) rotateZ(6deg)`, offset: 0.8 },
      { transform: `rotateX(${fx}deg) rotateY(${fy}deg) rotateZ(0deg)` },
    ], opts);
  }, []);
  return (
    <div class={`d3-wrap ${red ? 'd3-red' : ''}`} ref={outer}>
      <div class="d3-cube" ref={cube}>
        {FACES.map(([n, side]) => (
          <div class={`d3-face d3-${side}`}>
            {Array.from({ length: 9 }, (_, i) => <span class={PIPS[n].includes(i) ? 'pip' : ''} />)}
          </div>
        ))}
      </div>
    </div>
  );
}

/** 从 from（版图上的百分比坐标，通常是掷骰角色的棋子）抛出骰子，滚到版图中央停下 */
export function DiceThrow({ dice, from, color, label }: { dice: number[]; from: [number, number]; color: string; label: string }) {
  const n = dice.length;
  return (
    <div class="d3-layer">
      {dice.map((v, i) => (
        <Cube key={i} value={v} from={from} to={[50 + (i - (n - 1) / 2) * 11, 52 + (i % 2) * 4]} delay={i * 90} />
      ))}
      <div class="d3-label" style={{ color, animationDelay: `${700 + n * 90}ms` }}>{label}</div>
    </div>
  );
}
