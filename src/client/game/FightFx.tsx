import { useEffect, useRef, useState } from 'preact/hooks';
import type { FightInfo, FightSideInfo } from '../../engine/types';
import { cardArt, charArt, hideOnError } from '../art';
import { Die, scaleCss } from './fx/Dice';
import { emitFightHit } from './fx/core';
import { FIGHT_T, fightTimes } from './fx/timing';
import { rollUsed } from './explain';

/** 战斗动画的时间线（毫秒）：入场 → 冲撞 → 掷骰 → 亮出点数 → 分出胜负（有命运重掷时掷骰之后整体后移，见 fightTimes） */
export { FIGHT_T };

/** 被击杀的敌人碎成几块（clip-path 多边形 + 飞散方向） */
const SHARDS: [string, number, number, number][] = [
  ['0 0, 55% 0, 40% 45%, 0 30%', -70, -60, -40],
  ['55% 0, 100% 0, 100% 35%, 40% 45%', 70, -70, 35],
  ['0 30%, 40% 45%, 30% 75%, 0 70%', -90, 10, -25],
  ['40% 45%, 100% 35%, 100% 65%, 62% 70%', 90, 0, 30],
  ['0 70%, 30% 75%, 45% 100%, 0 100%', -60, 80, -50],
  ['30% 75%, 62% 70%, 70% 100%, 45% 100%', 10, 95, 20],
  ['62% 70%, 100% 65%, 100% 100%, 70% 100%', 70, 80, 45],
  ['40% 45%, 62% 70%, 30% 75%', 0, -20, 90],
];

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

function Fighter({ s, side, outcome, color, k, psychic, at, kill, pRef }: { s: FightSideInfo; side: 'l' | 'r'; outcome: 'win' | 'lose' | 'tie'; color?: string; k: number; psychic: boolean; at: number; kill?: boolean; pRef?: preact.Ref<HTMLDivElement> }) {
  const art = s.char ? charArt(s.char) : s.card ? cardArt(s.card) : null;
  return (
    <div class={`ff-side ff-${side} ff-${outcome} ${kill ? 'ff-kill' : ''}`} style={color ? { '--fc': color } as Record<string, string> : undefined}>
      <div class="ff-streak" />
      <div class="ff-portrait" ref={pRef}>
        <div class="ff-fallback">{s.name.slice(0, 1)}</div>
        {art && <img src={art} alt="" onError={hideOnError} />}
        <div class="ff-slash" />
        <div class="ff-redflash" />
      </div>
      {/* 击杀：立绘碎成几块、带着火星飞散 */}
      {kill && <div class="ff-shards">
        {SHARDS.map(([poly, dx, dy, r]) => (
          <div class="ff-shard" style={{ clipPath: `polygon(${poly})`, '--dx': `${dx}%`, '--dy': `${dy}%`, '--r': `${r}deg` } as Record<string, string>}>
            <div class="ff-fallback">{s.name.slice(0, 1)}</div>
            {art && <img src={art} alt="" onError={hideOnError} />}
          </div>
        ))}
        {Array.from({ length: 12 }, (_, i) => <i class="ff-ember" style={{ '--a': `${i * 30 + (i % 3) * 7}deg`, '--d': `${60 + (i * 37) % 70}px` } as Record<string, string>} />)}
      </div>}
      <div class="ff-name">{s.name}</div>
      <Count from={s.base} to={s.total} at={at} k={k} />
      <Calc s={s} psychic={psychic} />
    </div>
  );
}

/** 两边立绘从左右冲进来撞在一起，各自掷出 3D 骰子（命运重掷时原骰拍回再掷），点数滚动；
 *  败者震动泛红、掉的心飞向生命值，被击杀的敌人碎裂燃尽；平手双方弹开 */
/** k：时间倍率（动画“快”档为 0.5），所有 CSS 与 3D 骰子动画一起按倍率播放；pre：A 方被命运重掷掉的原攻击骰 */
export function FightFx({ f, text, colorA, colorB, k = 1, seatA = -1, seatB = -1, pre }: { f: FightInfo; text: string; colorA?: string; colorB?: string; k?: number; seatA?: number; seatB?: number; pre?: number[] }) {
  const root = useRef<HTMLDivElement>(null);
  const pa = useRef<HTMLDivElement>(null);
  const pb = useRef<HTMLDivElement>(null);
  const re = !!pre && pre.length === f.a.roll.length;
  const T = fightTimes(re);
  const outA = f.result;
  const outB = f.result === 'win' ? 'lose' : f.result === 'lose' ? 'win' : 'tie';
  useEffect(() => {
    scaleCss(root.current, k);
    // 分出胜负那一刻：输家（是角色时）掉的心从立绘飞向左侧角色卡的生命值
    const t = setTimeout(() => {
      if (outA === 'lose' && seatA >= 0 && pa.current) emitFightHit(seatA, pa.current.getBoundingClientRect());
      if (outB === 'lose' && seatB >= 0 && pb.current) emitFightHit(seatB, pb.current.getBoundingClientRect());
    }, (T.result + 150) * (k || 1));
    return () => clearTimeout(t);
  }, []);
  const dice = (roll: number[], x: number, dx: number, red: boolean, prev?: number[]) => roll.map((v, i) => (
    <Die key={`${x}-${i}`} value={v} prev={prev?.[i]} red={red} size={60} from={[x, 42]} to={[x + dx + i * dx * 0.55, 66 + (i % 2) * 5]} delay={FIGHT_T.dice + i * 90} />
  ));
  // 打赢了生物（不是角色）：敌人卡牌碎裂燃尽
  const kill = outB === 'lose' && !f.b.char && seatB < 0;
  return (
    <div class={`ff ${re ? 'ff-rr' : ''}`} ref={root} style={{ '--rr': `${T.rr}ms` } as Record<string, string>}>
      <div class="ff-title">{f.psychic ? '✦ 灵能战斗 ✦' : '⚔ 战斗 ⚔'}</div>
      <div class="ff-burst" />
      <div class="ff-sparks">{Array.from({ length: 10 }, (_, i) => <span style={{ '--a': `${i * 36}deg` } as Record<string, string>} />)}</div>
      <Fighter s={f.a} side="l" outcome={outA} color={colorA} k={k} psychic={f.psychic} at={T.total} pRef={pa} />
      <Fighter s={f.b} side="r" outcome={outB} color={colorB} k={k} psychic={f.psychic} at={T.total} pRef={pb} kill={kill} />
      <div class="tdice-layer">
        {dice(f.a.roll, 24, 9, false, re ? pre : undefined)}
        {dice(f.b.roll, 76, -9, true)}
      </div>
      <div class={`ff-result r-${f.result}`}>{text}</div>
    </div>
  );
}
