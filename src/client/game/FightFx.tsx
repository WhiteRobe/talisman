import { useEffect, useRef, useState } from 'preact/hooks';
import type { FightInfo, FightSideInfo } from '../../engine/types';
import { artId, cardArt, charArt, hideOnError } from '../art';
import { figureArt, figureStandee, hasUi, uiArt, uiArtIf } from '../ui-art';
import { Die, scaleCss } from './fx/Dice';
import { emitFightHit, shakeBoard } from './fx/core';
import { FIGHT_STD, FIGHT_T, fightTimes } from './fx/timing';
import { rollUsed } from './explain';
import { fxLevel } from '../fxlevel';
import { isMySeat, lookOf, myEquip, seatCharArt } from '../cosmetics/store';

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
    // 设置 → 数值滚动：0 时到点直接亮出总点数，中间值时滚的步数少一些
    const lv = fxLevel('numbers');
    const steps = lv ? Math.max(1, Math.min(Math.round(8 * lv), Math.abs(to - from))) : 0;
    if (!steps) {
      ts.push(setTimeout(() => setN(to), at * k));
      return () => ts.forEach(clearTimeout);
    }
    for (let i = 0; i <= steps; i++) ts.push(setTimeout(() => setN(Math.round(from + ((to - from) * i) / steps)), (at + i * 40) * k));
    return () => ts.forEach(clearTimeout);
  }, []);
  return <div class={`ff-total ${n === to ? 'done' : ''}`}>{n ?? ''}</div>;
}

/** 攻击点数的组成：基础值的每一项来源 + 攻击骰（减值）+ 骰后加成；旧存档没有明细时只显示基础值 */
function Calc({ s, psychic }: { s: FightSideInfo; psychic: boolean }) {
  const r = rollUsed(s);
  const parts = s.parts?.length ? s.parts : [{ src: psychic ? '智力' : '力量', n: s.base }];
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

/** 手机竖屏：战斗画面窄，骰子缩小、落点上移，给下面的结果字条和“继续”留出位置 */
const PHONE = () => typeof matchMedia !== 'undefined' && matchMedia('(max-width: 760px)').matches;

/** 这一方的全身立牌：角色用这位玩家选的替换立绘对应的立牌（没画就用原版），敌人用 monsters/<插画 id>；都没有时不出立牌 */
function figOf(s: FightSideInfo, seat: number): string | null {
  if (s.char) {
    const v = seat >= 0 ? lookOf(seat).art?.[s.char] : undefined;
    const id = v && hasUi('standees', `${s.char}_${v}`) ? `${s.char}_${v}` : s.char;
    return hasUi('standees', id) ? uiArt('standees', id) : null;
  }
  const id = s.card ? artId(s.card) : '';
  if (id && hasUi('monsters', id)) return uiArt('monsters', id);
  // 不是冒险牌的对手（哨兵、坑魔、结局 Boss……）：专属形象的立牌，没画好时借同名敌人牌的；都没有就站兜底的暗影立牌
  return (!id && figureStandee(s.art)) || STANDEE_FALLBACK;
}

/** 兜底立牌：没画好、没加载出来的对手都站这一个（兜帽暗影） */
const STANDEE_FALLBACK = uiArtIf('monsters', 'unknown_foe');
/** 立牌图片加载失败：换成兜底立牌（再失败就藏起来，底座照样站在原位） */
const figError = (e: Event) => {
  const img = e.currentTarget as HTMLImageElement;
  if (STANDEE_FALLBACK && !img.src.endsWith(STANDEE_FALLBACK)) img.src = STANDEE_FALLBACK;
  else img.style.visibility = 'hidden';
};

/**
 * kfx / hfx：击杀、受击特效（成就奖励；只在你是攻击方或受击方时用你的装备，否则默认的碎裂、火花）。
 * seat：这一方是角色时的座位（立绘用这位玩家选的替换立绘）
 */
function Fighter({ s, side, outcome, color, k, psychic, at, kill, pRef, shards = true, kfx = 'shatter', hfx = 'sparks', seat = -1 }: { s: FightSideInfo; side: 'l' | 'r'; outcome: 'win' | 'lose' | 'tie'; color?: string; k: number; psychic: boolean; at: number; kill?: boolean; pRef?: preact.Ref<HTMLDivElement>; shards?: boolean; kfx?: string; hfx?: string; seat?: number }) {
  const art = s.char ? (seat >= 0 ? seatCharArt(seat, s.char) : charArt(s.char)) : s.card ? cardArt(s.card) : figureArt(s.art);
  const kx = kill && kfx !== 'shatter' ? kfx : '';
  const hx = outcome === 'lose' && !kill && hfx !== 'sparks' ? hfx : '';
  const fig = figOf(s, seat);
  return (
    <div class={`ff-side ff-${side} ff-${outcome} ${kill ? 'ff-kill' : ''} ${kx ? `kfx-${kx}` : ''} ${hx ? `hfx-${hx}` : ''}`} style={color ? { '--fc': color } as Record<string, string> : undefined}>
      <div class="ff-streak" />
      <div class="ff-portrait" ref={pRef}>
        <div class="ff-fallback">{s.name.slice(0, 1)}</div>
        {art && <img src={art} alt="" onError={hideOnError} />}
        <div class="ff-slash" />
        <div class="ff-redflash" />
        {kx === 'ash' && <div class="ff-burn" />}
        {kx === 'ice' && <div class="ff-freeze" />}
        {kx === 'gold' && <div class="ff-gilt" />}
        {hx === 'frost' && <div class="ff-frosthit" />}
      </div>
      {/* 受击特效：血雾 / 金光（默认的火花就是上面的红光） */}
      {hx === 'blood' && <div class="ff-blood">{Array.from({ length: 7 }, (_, i) => <i style={{ '--a': `${i * 51 + 10}deg`, '--d': `${30 + (i * 23) % 40}px` } as Record<string, string>} />)}</div>}
      {hx === 'gold' && <div class="ff-goldhit">{Array.from({ length: 10 }, (_, i) => <i style={{ '--a': `${i * 36}deg`, '--d': `${50 + (i * 29) % 50}px` } as Record<string, string>} />)}</div>}
      {/* 受击：霜冻（冰屑）/ 暗影（爪痕）/ 电光（电弧） */}
      {hx === 'frost' && <div class="ff-burst-fx ff-icechip">{Array.from({ length: 9 }, (_, i) => <i style={{ '--a': `${i * 40 + 8}deg`, '--d': `${40 + (i * 31) % 50}px` } as Record<string, string>} />)}</div>}
      {hx === 'shadow' && <div class="ff-burst-fx ff-claw"><i /><i /><i /></div>}
      {(hx === 'thunder' || kx === 'thunder') && <div class={`ff-burst-fx ff-zap ${kx === 'thunder' ? 'kill' : ''}`}>
        <svg viewBox="0 0 100 160" aria-hidden="true"><path d="M58 0 L30 70 L52 70 L36 160 L76 56 L52 56 L70 0 Z" /></svg>
      </div>}
      {/* 虚空吞噬：一个漩涡把敌人吸进去（不碎） */}
      {kx === 'void' && <div class="ff-void">
        <div class="ff-void-hole" />
        <div class="ff-void-body"><div class="ff-fallback">{s.name.slice(0, 1)}</div>{art && <img src={art} alt="" onError={hideOnError} />}</div>
      </div>}
      {/* 灵魂升天：不碎，魂魄化作光升起 */}
      {kx === 'soul' && <div class="ff-soul">
        <div class="ff-soul-beam" />
        <div class="ff-soul-ghost"><div class="ff-fallback">{s.name.slice(0, 1)}</div>{art && <img src={art} alt="" onError={hideOnError} />}</div>
      </div>}
      {/* 击杀：立绘碎成几块、带着火星飞散（焚成灰烬、冰冻碎裂换碎片和火星的样子） */}
      {kill && shards && kx !== 'soul' && kx !== 'void' && <div class="ff-shards">
        {SHARDS.map(([poly, dx, dy, r]) => (
          <div class="ff-shard" style={{ clipPath: `polygon(${poly})`, '--dx': `${dx}%`, '--dy': `${dy}%`, '--r': `${r}deg` } as Record<string, string>}>
            <div class="ff-fallback">{s.name.slice(0, 1)}</div>
            {art && <img src={art} alt="" onError={hideOnError} />}
          </div>
        ))}
        {Array.from({ length: 12 }, (_, i) => <i class="ff-ember" style={{ '--a': `${i * 30 + (i % 3) * 7}deg`, '--d': `${60 + (i * 37) % 70}px` } as Record<string, string>} />)}
      </div>}
      {/* 立牌站在头像前面靠中间：冲撞时扑上去，赢了跳一下，输了被击退，被击杀时向后倒下 */}
      {fig && <div class="ff-fig" aria-hidden="true"><img src={fig} alt="" onError={figError} /><i class="ff-fig-base" /></div>}
      <div class="ff-name">{s.name}</div>
      <Count from={s.base} to={s.total} at={at} k={k} />
      <Calc s={s} psychic={psychic} />
    </div>
  );
}

/** 两边立绘从左右冲进来撞在一起，各自掷出 3D 骰子（命运重掷时原骰拍回再掷），点数滚动；
 *  败者震动泛红、掉的心飞向生命值，被击杀的敌人碎裂燃尽；平手双方弹开 */
/**
 * k：时间倍率（动画“快”档为 0.5），所有 CSS 与 3D 骰子动画一起按倍率播放；pre：A 方被命运重掷掉的原攻击骰。
 * tier（设置 → 动画 → 战斗动画）：
 * - cinema 电影：完整演出（拖影、冲撞震屏、碎裂燃尽、受击时版图震动）；
 * - standard 标准：时间线缩短到 FIGHT_STD，入场不冲撞、火花减半、击杀只淡出不碎裂、受击抖得轻；
 * - simple 简洁：只亮出两边的点数和胜负（FightSimple）。
 * 时长与 fx/timing 的 fightTimes(reroll, tier) 一致（Board 的动画队列、单机 AI 的等待都按它算）
 */
/** kfx / hfx：指定击杀、受击特效（宝库里的示范用；缺省按座位判断要不要用你的装备） */
type FightProps = { f: FightInfo; text: string; colorA?: string; colorB?: string; k?: number; seatA?: number; seatB?: number; pre?: number[]; tier?: 'cinema' | 'standard' | 'simple'; kfx?: string; hfx?: string };
export function FightFx(p: FightProps) {
  return p.tier === 'simple' ? <FightSimple f={p.f} text={p.text} colorA={p.colorA} colorB={p.colorB} k={p.k ?? 1} /> : <FightFull {...p} />;
}

function FightFull({ f, text, colorA, colorB, k = 1, seatA = -1, seatB = -1, pre, tier = 'cinema', kfx: kArg, hfx: hArg }: FightProps) {
  const root = useRef<HTMLDivElement>(null);
  const pa = useRef<HTMLDivElement>(null);
  const pb = useRef<HTMLDivElement>(null);
  const re = !!pre && pre.length === f.a.roll.length;
  const std = tier === 'standard';
  // 标准档：整条时间线（CSS、骰子、点数滚动）按 FIGHT_STD 加速；里面仍按电影档的 ×1 时间排，再整体乘倍率
  const kk = (k || 1) * (std ? FIGHT_STD : 1);
  const T = fightTimes(re);
  const outA = f.result;
  const outB = f.result === 'win' ? 'lose' : f.result === 'lose' ? 'win' : 'tie';
  // 战斗焦点（暗角 / 虚化）的强度
  const focus = fxLevel('focus');
  // 击杀 / 受击特效：你是攻击方或受击方时用你的装备
  const mine = isMySeat(seatA) || isMySeat(seatB);
  const kfx = kArg ?? (mine ? myEquip.value.kill : 'shatter');
  const hfx = hArg ?? (mine ? myEquip.value.hit : 'sparks');
  useEffect(() => {
    scaleCss(root.current, kk);
    const ts: ReturnType<typeof setTimeout>[] = [];
    // 冲撞的一下：版图轻震（只有电影档）
    if (!std) ts.push(setTimeout(() => shakeBoard(0.35), T.clash * kk));
    // 分出胜负那一刻：输家（是角色时）掉的心从立绘飞向左侧角色卡的生命值；有人输了版图震一下
    ts.push(setTimeout(() => {
      if (outA === 'lose' && seatA >= 0 && pa.current) emitFightHit(seatA, pa.current.getBoundingClientRect());
      if (outB === 'lose' && seatB >= 0 && pb.current) emitFightHit(seatB, pb.current.getBoundingClientRect());
    }, (T.result + 150) * kk));
    if (f.result !== 'tie') ts.push(setTimeout(() => shakeBoard(std ? 0.3 : 0.7), T.result * kk));
    return () => ts.forEach(clearTimeout);
  }, []);
  // 骰子皮肤：自己的骰子穿自己的皮肤；你是受击方时你那边不再是红骰，攻击方换回默认象牙骰
  const meB = isMySeat(seatB);
  const dice = (roll: number[], x: number, dx: number, red: boolean, prev?: number[], skin?: string) => roll.map((v, i) => (
    <Die key={`${x}-${i}`} value={v} prev={prev?.[i]} red={red} skin={skin} size={PHONE() ? 40 : 60} from={[x, 42]} to={[x + dx + i * dx * 0.55, (PHONE() ? 55 : 66) + (i % 2) * 5]} delay={FIGHT_T.dice + i * 90} k={kk} amp={std ? 0.7 : 1} />
  ));
  // 打赢了生物（不是角色）：敌人卡牌碎裂燃尽（标准档只淡出）
  const kill = outB === 'lose' && !f.b.char && seatB < 0;
  const sparks = std ? 5 : 10;
  return (
    <div class={`ff ff-focus ${std ? 'ff-std' : 'ff-cine'} ${re ? 'ff-rr' : ''}`} ref={root}
      style={{ '--rr': `${T.rr}ms`, '--ff-focus': String(focus), '--ff-blur': `${(std ? 1.2 : 2.5) * focus}px` } as Record<string, string>}>
      <div class="ff-title">{f.psychic ? '✦ 灵能战斗 ✦' : '⚔ 战斗 ⚔'}</div>
      <div class="ff-burst" />
      <div class="ff-sparks">{Array.from({ length: sparks }, (_, i) => <span style={{ '--a': `${(i * 360) / sparks}deg` } as Record<string, string>} />)}</div>
      <Fighter s={f.a} side="l" outcome={outA} color={colorA} k={kk} psychic={f.psychic} at={T.total} pRef={pa} kfx={kfx} hfx={hfx} seat={seatA} />
      <Fighter s={f.b} side="r" outcome={outB} color={colorB} k={kk} psychic={f.psychic} at={T.total} pRef={pb} kill={kill} shards={!std} kfx={kfx} hfx={hfx} seat={seatB} />
      <div class="tdice-layer">
        {dice(f.a.roll, 24, 9, false, re ? pre : undefined, meB ? 'ivory' : undefined)}
        {dice(f.b.roll, 76, -9, !meB)}
      </div>
      <div class={`ff-result r-${f.result}`}>{text}</div>
    </div>
  );
}

/** 简洁档：不演出，只把两边的攻击点数并排亮出来、标出胜负（时长见 FIGHT_SIMPLE） */
function FightSimple({ f, text, colorA, colorB, k }: { f: FightInfo; text: string; colorA?: string; colorB?: string; k: number }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => scaleCss(root.current, k || 1), []);
  const T = fightTimes(false, 'simple');
  const outB = f.result === 'win' ? 'lose' : f.result === 'lose' ? 'win' : 'tie';
  const side = (s: FightSideInfo, out: string, color?: string) => (
    <div class={`ffs-side ffs-${out}`} style={color ? { '--fc': color } as Record<string, string> : undefined}>
      <div class="ffs-name">{s.name}</div>
      <Count from={s.base} to={s.total} at={T.total} k={k || 1} />
    </div>
  );
  return (
    <div class="ffs" ref={root}>
      <div class="ffs-box">
        <div class="ffs-title">{f.psychic ? '✦ 灵能战斗' : '⚔ 战斗'}</div>
        <div class="ffs-row">
          {side(f.a, f.result, colorA)}
          <div class="ffs-vs">{f.result === 'win' ? '>' : f.result === 'lose' ? '<' : '='}</div>
          {side(f.b, outB, colorB)}
        </div>
        <div class={`ffs-result r-${f.result}`}>{text}</div>
      </div>
    </div>
  );
}
