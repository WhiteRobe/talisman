import { useEffect, useRef, useState } from 'preact/hooks';
import type { FightInfo, FightSideInfo } from '../../engine/types';
import { cardArt, charArt, hideOnError } from '../art';
import { Cube } from './Dice3D';
import { rollUsed } from './explain';

/** 战斗动画的时间线（毫秒）：入场 → 冲撞 → 掷骰 → 亮出点数 → 分出胜负 */
export const FIGHT_T = { clash: 450, dice: 700, total: 1650, result: 2000, end: 3200 };

/** 点数从攻击基础值滚到总点数 */
function Count({ from, to, at, k }: { from: number; to: number; at: number; k: number }) {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    const ts: ReturnType<typeof setTimeout>[] = [];
    const steps = Math.max(1, Math.min(8, Math.abs(to - from)));
    for (let i = 0; i <= steps; i++) ts.push(setTimeout(() => setN(Math.round(from + ((to - from) * i) / steps)), (at + i * 40) * k));
    return () => ts.forEach(clearTimeout);
  }, []);
  return <div class={`ff-total ${n === to ? 'done' : ''}`}>{n ?? ''}</div>;
}

/** 攻击点数的组成：基础值的每一项来源 + 攻击骰（减值）+ 骰后加成；旧存档没有明细时只显示基础值 */
function Calc({ s, psychic }: { s: FightSideInfo; psychic: boolean }) {
  const r = rollUsed(s);
  const parts = s.parts?.length ? s.parts : [{ src: psychic ? '技巧' : '力量', n: s.base }];
  const rest = s.total - s.base - r - (s.post ?? []).reduce((a, x) => a + x.n, 0);
  return (
    <div class="ff-calc">
      {parts.map((x, i) => <span class={`ff-part ${x.n < 0 ? 'neg' : ''}`}>{i > 0 || x.n < 0 ? (x.n < 0 ? '−' : '+') : ''}<b>{Math.abs(x.n)}</b>{x.src}</span>)}
      {s.roll.length > 0 && !!s.roll[0] && <span class="ff-part ff-roll">+<b>{r}</b>🎲{s.pen?.length ? `（${s.pen.map((x) => `${x.src}−${x.n}`).join('、')}）` : s.roll.length > 1 ? `（${s.roll.join('、')} 取高）` : ''}</span>}
      {(s.post ?? []).map((x) => <span class="ff-part">+<b>{x.n}</b>{x.src}</span>)}
      {rest > 0 && <span class="ff-part">最低 {s.total}</span>}
    </div>
  );
}

function Fighter({ s, side, outcome, color, k, psychic }: { s: FightSideInfo; side: 'l' | 'r'; outcome: 'win' | 'lose' | 'tie'; color?: string; k: number; psychic: boolean }) {
  const art = s.char ? charArt(s.char) : s.card ? cardArt(s.card) : null;
  return (
    <div class={`ff-side ff-${side} ff-${outcome}`} style={color ? { '--fc': color } as Record<string, string> : undefined}>
      <div class="ff-portrait">
        <div class="ff-fallback">{s.name.slice(0, 1)}</div>
        {art && <img src={art} alt="" onError={hideOnError} />}
        <div class="ff-slash" />
      </div>
      <div class="ff-name">{s.name}</div>
      <Count from={s.base} to={s.total} at={FIGHT_T.total} k={k} />
      <Calc s={s} psychic={psychic} />
    </div>
  );
}

/** 两边立绘从左右冲进来撞在一起，各自掷出 3D 骰子，点数滚动，败者被斩、胜者发光 */
/** k：时间倍率（动画“快”档为 0.5），所有 CSS 与 3D 骰子动画一起按倍率播放 */
export function FightFx({ f, text, colorA, colorB, k = 1 }: { f: FightInfo; text: string; colorA?: string; colorB?: string; k?: number }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (k !== 1) root.current?.getAnimations({ subtree: true }).forEach((a) => (a.playbackRate = 1 / k));
  }, []);
  const outA = f.result;
  const outB = f.result === 'win' ? 'lose' : f.result === 'lose' ? 'win' : 'tie';
  const dice = (roll: number[], x: number, dx: number, red: boolean) => roll.map((v, i) => (
    <Cube key={`${x}-${i}`} value={v} red={red} from={[x, 42]} to={[x + dx + i * dx * 0.55, 66 + (i % 2) * 5]} delay={FIGHT_T.dice + i * 90} />
  ));
  return (
    <div class="ff" ref={root}>
      <div class="ff-title">{f.psychic ? '✦ 灵能战斗 ✦' : '⚔ 战斗 ⚔'}</div>
      <div class="ff-burst" />
      <div class="ff-sparks">{Array.from({ length: 10 }, (_, i) => <span style={{ '--a': `${i * 36}deg` } as Record<string, string>} />)}</div>
      <Fighter s={f.a} side="l" outcome={outA} color={colorA} k={k} psychic={f.psychic} />
      <Fighter s={f.b} side="r" outcome={outB} color={colorB} k={k} psychic={f.psychic} />
      <div class="d3-layer">
        {dice(f.a.roll, 24, 9, false)}
        {dice(f.b.roll, 76, -9, true)}
      </div>
      <div class={`ff-result r-${f.result}`}>{text}</div>
    </div>
  );
}
