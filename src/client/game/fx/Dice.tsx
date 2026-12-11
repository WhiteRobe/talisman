// 3D 骰子：CSS 立方体（圆角、填缝的内芯、各面明暗不同），抛出 → 落地弹两下 → 停在点数面；
// 命运重掷时原骰先落定，再被“拍回”掷骰人手里，重新滚一次
import { useEffect, useRef } from 'preact/hooks';
import { fxK } from './core';
import { fxLevel } from '../../fxlevel';
import { REROLL_MS } from './timing';
import { myEquip } from '../../cosmetics/store';

/** 每个点数朝向观察者时立方体要转到的角度（1 前、6 后、3 右、4 左、2 上、5 下） */
const FACE: Record<number, [number, number]> = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] };
/** 各面的点位（3×3 格子里的位置） */
const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const FACES: [number, string][] = [[1, 'front'], [6, 'back'], [3, 'right'], [4, 'left'], [2, 'top'], [5, 'bottom']];

/** 抛一次的时长（×1）；落地在 58% 处 */
export const THROW_MS = 1000;
const LAND = 0.58;

/** 让子树里的 CSS 动画（标签、闪光）跟着倍速走；WAAPI 动画自己乘了倍速，不动 */
export function scaleCss(root: Element | null, k: number) {
  if (!root || !k || k === 1) return;
  for (const a of root.getAnimations({ subtree: true })) if (typeof CSSAnimation !== 'undefined' && a instanceof CSSAnimation) a.playbackRate = 1 / k;
}

type V3 = [number, number];
const rot = (v: number, sx: number, sy: number, sz: number) => {
  const [fx, fy] = FACE[v] ?? [0, 0];
  return `rotateX(${fx - sx}deg) rotateY(${fy - sy}deg) rotateZ(${sz}deg)`;
};

/** 一次抛掷的关键帧：ox/oy 是起点相对落点的偏移（px），h 是最高点 */
function throwFrames(v: number, o: V3, h: number, spin: [number, number]) {
  const body = (x: number, y: number, z: number, sx = 1, sy = sx) => `translate3d(${o[0] * x}px, ${o[1] * x + z}px, 0) scale(${sx}, ${sy})`;
  const up = 'cubic-bezier(.2,.6,.4,1)', down = 'cubic-bezier(.6,0,.9,.5)';
  return {
    body: [
      { transform: body(1, 0, 0, 0.55), easing: up },
      { transform: body(0.5, 0, -h, 1.15), offset: 0.3, easing: down },
      { transform: body(0.1, 0, 0, 1.1, 0.88), offset: LAND, easing: up },
      { transform: body(0.04, 0, -h * 0.22), offset: 0.72, easing: down },
      { transform: body(0, 0, 0, 1.04, 0.95), offset: 0.84, easing: up },
      { transform: body(0, 0, -h * 0.05), offset: 0.92, easing: down },
      { transform: body(0, 0, 0) },
    ] as Keyframe[],
    shadow: [
      { transform: `translate(${o[0]}px, ${o[1]}px) scale(0.6)`, opacity: 0.25 },
      { transform: `translate(${o[0] * 0.5}px, ${o[1] * 0.5}px) scale(0.5)`, opacity: 0.15, offset: 0.3 },
      { transform: `translate(${o[0] * 0.1}px, ${o[1] * 0.1}px) scale(1.1)`, opacity: 0.6, offset: LAND },
      { transform: `translate(${o[0] * 0.04}px, ${o[1] * 0.04}px) scale(0.85)`, opacity: 0.4, offset: 0.72 },
      { transform: 'translate(0, 0) scale(1)', opacity: 0.6 },
    ] as Keyframe[],
    cube: [
      { transform: rot(v, spin[0], spin[1], -120) },
      { transform: rot(v, 80, -50, 12), offset: LAND },
      { transform: rot(v, 10, -8, 3), offset: 0.84 },
      { transform: rot(v, 0, 0, 0) },
    ] as Keyframe[],
  };
}

/**
 * 一颗骰子：from / to 是所在图层里的百分比坐标；delay（×1 毫秒）后从 from 抛出，落在 to。
 * prev：命运重掷前的点数（和 value 不同时，这颗骰先落成 prev，被拍回去再掷）
 */
/** k：时间倍率（缺省取当前倍速）；amp：抛起高度、翻滚圈数的幅度 0–1（缺省 1）；
 *  skin：骰子材质（成就奖励，缺省用自己装备的；骰子皮肤只影响自己看到的画面，红色的对手骰不换） */
export function Die({ value, prev, from, to, delay, red, size = 58, k: kk, amp = 1, skin }: { value: number; prev?: number; from: V3; to: V3; delay: number; red?: boolean; size?: number | string; k?: number; amp?: number; skin?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const cube = useRef<HTMLDivElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const w = wrap.current, b = body.current, c = cube.current, s = shadow.current;
    const layer = w?.parentElement;
    if (!w || !b || !c || !s || !layer) return;
    const k = kk || fxK() || 1;
    const a = Math.max(0.15, Math.min(1, amp));
    const L = layer.getBoundingClientRect();
    // 幅度小时起点离落点近、抛得低、转得少
    const o: V3 = [((from[0] - to[0]) / 100) * L.width * (0.3 + 0.7 * a), ((from[1] - to[1]) / 100) * L.height * (0.3 + 0.7 * a)];
    const h = Math.max(90, Math.min(220, Math.hypot(o[0], o[1]) * 0.45)) * a;
    const turns = a < 0.5 ? 1 : 2;
    const spin = (): [number, number] => [360 * (turns + Math.floor(Math.random() * 2)), 360 * (1 + Math.floor(Math.random() * (a < 0.5 ? 1 : 2)))];
    const anims: Animation[] = [];
    const play = (v: number, at: number, first: boolean, dur = THROW_MS) => {
      const f = throwFrames(v, o, h, spin());
      const opt = { duration: dur * k, delay: at * k, fill: (first ? 'both' : 'forwards') as FillMode };
      anims.push(b.animate(f.body, opt), s.animate(f.shadow, opt), c.animate(f.cube, opt));
    };
    const re = prev !== undefined && prev !== value;
    if (!re) play(value, delay, true);
    else {
      // 原骰：落定 → 停一下 → 被拍回掷骰人手里（缩小、淡出一半）→ 重新抛出
      // 时间都挤在 REROLL_MS 里：快抛 620 → 拍回 300 → 第二次抛出（和不重掷时一样长）
      play(prev, delay, true, 620);
      const back = delay + 650;
      const opt = { duration: 300 * k, delay: back * k, fill: 'forwards' as FillMode, easing: 'cubic-bezier(.5,0,.8,.4)' };
      anims.push(b.animate([
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: 'translate3d(0,-10px,0) scale(1.12, 0.86)', offset: 0.18 },
        { transform: `translate3d(${o[0]}px, ${o[1]}px, 0) scale(0.45)` },
      ], opt), s.animate([{ opacity: 0.6 }, { opacity: 0 }], opt));
      play(value, delay + REROLL_MS, false);
    }
    return () => anims.forEach((a) => a.cancel());
  }, []);
  return (
    <div class={`tdie ${red ? 'red' : `skin-${skin ?? myEquip.value.dice}`}`} ref={wrap} style={{ left: `${to[0]}%`, top: `${to[1]}%`, '--ds': typeof size === 'number' ? `${size}px` : size } as Record<string, string>}>
      <div class="tdie-shadow" ref={shadow} />
      <div class="tdie-body" ref={body}>
        <div class="tdie-cube" ref={cube}>
          <i class="tdie-core x" /><i class="tdie-core y" /><i class="tdie-core z" />
          <DieFaces />
        </div>
      </div>
      {prev !== undefined && prev !== value && <div class="tdie-fate" style={{ animationDelay: `${delay + 560}ms` }}>★ 命运重掷</div>}
    </div>
  );
}

function DieFaces() {
  return (
    <>
      {FACES.map(([n, side]) => (
        <div class={`tdie-face f-${side}`}>
          {Array.from({ length: 9 }, (_, i) => <span class={PIPS[n].includes(i) ? 'pip' : ''} />)}
        </div>
      ))}
    </>
  );
}

/** 静止的一颗骰子（宝库里的样品）：斜着摆，看得到三个面 */
export function StaticDie({ skin, size = 46 }: { skin: string; size?: number }) {
  return (
    <div class={`tdie tdie-static skin-${skin}`} style={{ '--ds': `${size}px` } as Record<string, string>}>
      <div class="tdie-body">
        <div class="tdie-cube">
          <i class="tdie-core x" /><i class="tdie-core y" /><i class="tdie-core z" />
          <DieFaces />
        </div>
      </div>
    </div>
  );
}

/** 版图上的掷骰：从 from（掷骰角色的棋子）抛出，滚到版图中央停下；prev 是命运重掷前的点数 */
/** bowl：骰子丢进桌子中间的木碗里滚几圈停下（格子、卡牌的掷骰表；版图上方一眼就能看到） */
export function DiceRoll({ dice, prev, from, color, label, amp, skin, bowl }: { dice: number[]; prev?: number[]; from: V3; color: string; label: string; amp?: number; skin?: string; bowl?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => scaleCss(root.current, fxK()), []);
  const a = amp ?? fxLevel('dice');
  const n = dice.length;
  const re = !!prev && prev.length === n;
  return (
    <div class={`tdice-layer ${bowl ? 'in-bowl' : ''}`} ref={root} style={{ '--land': `${(re ? REROLL_MS : 0) + THROW_MS * LAND}ms` } as Record<string, string>}>
      {bowl && <div class="tdice-bowl" aria-hidden="true"><i class="tb-rim" /><i class="tb-well" /><i class="tb-shine" /></div>}
      {dice.map((v, i) => (
        <Die key={i} value={v} prev={re ? prev![i] : undefined} from={from} to={bowl ? [50 + (i - (n - 1) / 2) * 6, 48 + (i % 2) * 3] : [50 + (i - (n - 1) / 2) * 10, 50 + (i % 2) * 4]} delay={i * 90} amp={a} skin={skin} size={bowl ? 'calc(var(--bowl) * 0.23)' : undefined} />
      ))}
      <div class="tdice-label" style={{ color, animationDelay: `${(re ? REROLL_MS : 0) + THROW_MS * 0.86 + n * 90}ms` }}>{label}</div>
    </div>
  );
}
