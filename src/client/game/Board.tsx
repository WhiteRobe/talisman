import { LookModal, lookOpen } from '../pages/Look';
import { cardHover, dropPin, pins, pushPin, type CardPin } from '../ui/pins';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { CARD, CHARACTER, DRACONIC_LORDS } from '../../data';
import { winnersOf, type LogEntry } from '../../engine/types';
import type { GameView } from '../../engine/view';
import { alive } from '../../engine/stats';
import { SEAT_COLORS } from '../art';
import { figureArt } from '../ui-art';
import { onTouchOutside, touchMode } from '../ui/touch';
import { useFit } from '../ui/fit';
import { go, prefs, setPrefs, toast } from '../store';
import { AUTO_SCALE, setOnAutoFx } from '../autofx';
import { prefetchGameArt } from './prefetch';
import { BoardMap, CORNERS, ROTATABLE, boardGeometry, boardOf, panoOf, type BoardId } from './BoardMap';
import { CardView, CharacterCard } from './CardView';
import { DeckShelf } from './DeckRail';
import { DIE, DecisionPanel, DecisionWheel, FIGURES, LogPanel, PlayerCard, PlayerMini, hoverCard, hoverCardProps } from './Panels';
import { camFit, camFollow, camFrom, camLockOf, useAnimatedCam, type Cam, type CamLock } from './camera';
import { FightFx } from './FightFx';
import { DiceRoll } from './fx/Dice';
import { CardDraw } from './fx/CardDraw';
import { TableFx } from './fx/TableFx';
import { fxBusy as fxQueueBusy, fxHold, setQueueBusy, turbo } from './fx/core';
import { CARD_MS, fightTimes, planFx, type Fx } from './fx/timing';
import { HOLD_DEADLINE_MS, holdMode, holdPoint, holdsFx, holdsHerald, type HoldMine } from './fx/hold';
import type { GameSession } from './session';
import { musicCombat, musicMood, setAmbience, setMusicTrack, sfx, stinger } from '../audio';
import { fightKind, moodFor, soundsFor, stingsFor, trackFor } from './soundcues';
import { audioPrefs, setAudioPrefs } from '../audio';
import { fightTier, fxLevel } from '../fxlevel';
import { SPEEDS, TIPS_KEY, nextSpeed, openSettings, setSpeed, speedHint, speedIdx, speedLabel, tipsEpoch } from '../settings/state';
import { REG } from '../../engine/registry';
import { ManualModal } from './Manual';
import { nextTip } from '../tutorial';
import { Summary } from './Summary';
import { heraldFor, type Herald } from './explain';
import { pushVfx } from './vfx/bus';
import { RespBar, SkipNote, answered, pendingAuto, useAutoResponder } from './respond';
import { Hand } from './Hand';
import { Icon } from '../icons';
import { WantedBoard } from './WantedBoard';
import { SpaceInfo } from './SpacePeek';
import { CharPick } from './CharPick';
import { LuxRoot, afterFinale } from './lux/LuxRoot';
import { useLinger } from './lux/paper';
import { Seg } from '../ui/controls';
import { useManualHandler } from '../ui/Terms';

/** 右栏改成抽屉的宽度范围：约 1100 宽以下（760 以下是手机竖排布局，右栏排在版图下面，不用抽屉） */
const DRAWER_MQ = '(max-width: 1100px)';
/** 触屏设备（没有鼠标悬停）：提示文案换成“点 / 长按”的说法 */
const TOUCH = typeof matchMedia !== 'undefined' && matchMedia('(hover: none)').matches;

/** 媒体查询当前是否命中，窗口尺寸变化时跟着更新 */
function useMedia(q: string): boolean {
  const [hit, setHit] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(q).matches);
  useEffect(() => {
    if (typeof matchMedia === 'undefined') return;
    const mq = matchMedia(q);
    const f = () => setHit(mq.matches);
    f();
    mq.addEventListener?.('change', f);
    return () => mq.removeEventListener?.('change', f);
  }, [q]);
  return hit;
}

/** 托盘还没出现过时预留的高度（一般的行动托盘差不多这么高） */
const TRAY_GUESS = 100;

/** 离开对局：去哪；label / note 是快捷菜单里那一行的文字，hint 是左上角 ← 的悬停提示；confirm 给了就先问一句（在线对局离开后由 AI 代打） */
export interface Leave { to: string; label: string; note?: string; hint: string; confirm?: string }
const LEAVE_OFFLINE: Leave = { to: '/', label: '回首页', note: '单机会自动存档', hint: '回到首页（单机对局会自动存档）' };

/**
 * extra：右栏顶部的附加内容；top：中间一栏顶部的状态条（在线对局的连接状态、倒计时）；leave：左上角 ← 和快捷菜单“离开”的行为；
 * tutorial：剧本教学关（引导卡由教学关自己画：不出按局面的提示、不自动应答、结束时不弹对局总结）
 */
export function Board({ session, extra, top, leave = LEAVE_OFFLINE, tutorial = false }: { session: GameSession; extra?: preact.ComponentChildren; top?: preact.ComponentChildren; leave?: Leave; tutorial?: boolean }) {
  const view = session.view.value;
  const log = session.log.value;
  const [hover, setHover] = useState<string | null>(null);
  const [mark, setMark] = useState<string | null>(null);
  const [peek, setPeek] = useState<{ card?: string; char?: string; space?: string } | null>(null);
  // 版图上悬停着某一格时按 X：摊开格子详情（移动选目的地时左键会直接走过去，右键也行）
  const hoverRef = useRef(hover);
  hoverRef.current = hover;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if ((e.key === 'x' || e.key === 'X') && !e.defaultPrevented && hoverRef.current) setPeek({ space: hoverRef.current });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const [fx, setFx] = useState<Fx | null>(null);
  // 动画队列停下 260ms 后才算“稳了”（中间有下一段动画就继续等）
  const [settled, setSettled] = useState(true);
  useEffect(() => {
    if (fx) { setSettled(false); return; }
    const t = setTimeout(() => setSettled(true), 260);
    return () => clearTimeout(t);
  }, [fx]);
  const [manual, setManual] = useState<string | null>(null);
  // 点术语：打开对局里的手册（已经打开着就由手册自己翻页）
  useManualHandler((id) => setManual(id));
  // 卡顿时自动降档的提示；局面到了以后，空闲时预取这一局要用的图（其余版图、卡背、图标）
  useEffect(() => {
    setOnAutoFx((n) => toast(`画面有点卡，特效已自动降到 ${Math.round(AUTO_SCALE[n] * 100)}%（设置 → 特效里可以关掉）`));
    return () => setOnAutoFx(null);
  }, []);
  const packsKey = view?.options.packs.join(',');
  useEffect(() => { if (view) prefetchGameArt(view); }, [packsKey]);
  // 新手引导：看过的提示记在本地，以后的对局不再重复
  const [tipsSeen, setTipsSeen] = useState(() => new Set<string>(JSON.parse(localStorage.getItem(TIPS_KEY) || '[]') as string[]));
  // 设置面板里“重置已看过的提示”：重新读一遍
  const epoch = tipsEpoch.value;
  useEffect(() => {
    if (epoch) setTipsSeen(new Set<string>(JSON.parse(localStorage.getItem(TIPS_KEY) || '[]') as string[]));
  }, [epoch]);
  const queue = useRef<Fx[]>([]);
  const seen = useRef(-1);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [sideTab, setSideTab] = useState<'log' | 'state' | 'players'>('log');
  // 窄屏：右栏改成从右边滑出的抽屉，平时只在右边缘留一个把手（显示新日志数）；抽屉盖在版图上，不改变版图尺寸，镜头不受影响
  const narrow = useMedia(DRAWER_MQ);
  // 手机（竖屏，或横着拿的矮屏）：放不下完整角色卡，角色条固定用紧凑样式，完整信息在日志抽屉的“角色”页
  const phone = useMedia('(max-width: 760px), (max-height: 500px)');
  const [drawer, setDrawer] = useState(false);
  // 抽屉合着时没看过的日志从哪一条开始（抽屉开着、宽屏时一直跟到最新）
  const [logMark, setLogMark] = useState(-1);
  useEffect(() => {
    if (drawer || !narrow || logMark < 0) setLogMark(log.length);
  }, [drawer, narrow, log.length]);
  // 切回宽屏时合上抽屉，免得下次变窄时自己弹出来
  useEffect(() => {
    if (!narrow) setDrawer(false);
  }, [narrow]);
  // 关键事件的醒目提示（获得护符、阵亡、变蟾蜍、登上王冠、结局揭晓）：排队一条条亮出
  const [herald, setHerald] = useState<(Herald & { id: number }) | null>(null);
  const heralds = useRef<(Herald & { id: number })[]>([]);
  const heraldTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const heraldSeq = useRef(0);
  const fxBusy = useRef(false);
  // 与你有关的结算停在结果帧上（fx/hold）：hold 是逻辑用的（计时器、按键里读，不等重绘），held 是画面用的（提示、藏托盘）
  // anims：停住时暂停的动画；p：停在哪、从哪接着播；herald：停住的是关键事件缎带
  const hold = useRef<{ anims: Animation[]; p?: ReturnType<typeof holdPoint>; herald?: boolean } | null>(null);
  const [held, setHeld] = useState<{ mode: HoldMine; herald?: boolean; id: number } | null>(null);
  const holdSeq = useRef(0);
  const dlWatch = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  // 继续之后淡出（战斗、掷骰）：这时再点一下直接跳到下一项
  const [leaving, setLeaving] = useState(false);
  // 对局总结：结束后稍等片刻再弹出（让最后的动画放完）；可以收起看棋盘，再点开
  const [sumOpen, setSumOpen] = useState(false);
  const [boardTab, setBoardTab] = useState<BoardId>('main');
  const [dockMin, setDockMin] = useState(false);
  // 版图区域的实际宽高比：镜头按它取景，版图铺满中间一栏
  const wrapRef = useRef<HTMLDivElement>(null);
  const [aspect, setAspect] = useState(1.5);
  // 底部行动托盘挡住的高度：镜头只用托盘上方的部分取景。
  // 只增不减（托盘时有时无、大小不一，跟着变镜头会上下晃），最多占版图区域的 30%
  const [trayH, setTrayH] = useState(TRAY_GUESS);
  const [wrapH, setWrapH] = useState(600);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => { const b = el.getBoundingClientRect(); if (b.width && b.height) { setAspect(b.width / b.height); setWrapH(b.height); } });
    ro.observe(el);
    return () => ro.disconnect();
  }, [!!view]);
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const measure = () => {
      let top = wrap.clientHeight;
      for (const t of wrap.querySelectorAll<HTMLElement>(':scope > .tray')) {
        // 只量托盘本身：上方的响应说明条是临时的，算进来会让预留一直偏大
        if (t.classList.contains('closed')) continue;
        top = Math.min(top, t.offsetTop);
      }
      const h = wrap.clientHeight - top;
      setTrayH((old) => (h > old + 2 ? h : old));
    };
    measure();
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    });
    for (const t of wrap.querySelectorAll(':scope > .tray')) ro.observe(t);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  });
  const inset = Math.min(0.3, trayH / Math.max(1, wrapH));
  // 响应类询问按设置自动应答（这一步不渲染托盘）
  const auto = useAutoResponder(session, view, tutorial);
  const ahead = session.ahead?.value ?? null;
  /** 玩家亲手选择：先记下（延续或结束“全部跳过”），再提交 */
  const pick = (v: string) => {
    const cur = session.view.value;
    if (cur?.decision) answered(cur, cur.decision);
    session.choose(v);
  };
  const dungeonOn = !!view?.options.packs.includes('dungeon');
  const cityOn = !!view?.options.packs.includes('city');
  const highlandOn = !!view?.options.packs.includes('highland');
  const woodlandOn = !!view?.options.packs.includes('woodland');
  const towerOn = view?.ext.dragonOverlay === 'tower';
  const deepOn = !!view?.options.packs.includes('deep_realms') && !!view?.spaces.x1;
  const anyBoard = dungeonOn || cityOn || highlandOn || woodlandOn || towerOn || deepOn;

  // 新日志 → 音效 + 动画队列（首次加载不播）
  useEffect(() => {
    if (seen.current < 0) {
      seen.current = log.length;
      return;
    }
    // 复盘往回跳时日志会变短：只重置位置，不播动画；在线重连补发的日志也不播
    if (log.length < seen.current || (session.silent && log.length <= session.silent.peek())) {
      seen.current = log.length;
      return;
    }
    const from = seen.current;
    const all = log.slice(from);
    seen.current = log.length;
    // 超级快进：AI 行动引起的日志只进日志，不播动画、特效、音效和醒目提示（终局除外）
    const skip = turbo() && session.aiDriven ? (e: LogEntry) => e.kind !== 'end' && session.aiDriven!(e) : undefined;
    const fresh = skip ? all.filter((e) => !skip(e)) : all;
    pushVfx(fresh);
    const names = view?.players.map((p) => p.name) ?? [];
    for (const [s, o] of soundsFor(fresh, view?.me ?? null)) sfx(s, o);
    const st = stingsFor(fresh, view?.me ?? null, fxLevel('herald') > 0, names);
    if (st) stinger(st);
    // 动态音乐：没有战斗动画（动画关着）时，有战斗日志就推一下战斗层
    if ((!prefs.value.speed || fightTier() === 'off') && fresh.some((e) => e.fight)) musicCombat(0);
    // 设置 → 动画 → 关键事件缎带：关掉时不排提示
    if (fxLevel('herald')) for (const e of fresh) {
      const h = heraldFor(e, names);
      if (h) heralds.current.push({ ...h, id: ++heraldSeq.current });
    }
    if (heralds.current.length > 4) heralds.current = heralds.current.slice(-4);
    // 动画关闭时直接亮出提示；否则等排进动画队列之后再判断（有动画就等它放完）
    if (!prefs.value.speed) {
      if (!herald && heralds.current.length) nextHerald();
      return;
    }
    // 掷骰 / 抽牌 / 战斗排队播放（时长与单机 AI 的等待 fxTime 同出 fx/timing）
    // 不丢、不合并、不压缩：积压时一项项按倍速播完（单机 AI 和自动应答都会等队列放完再走）
    queue.current.push(...planFx(log, from, skip));
    // 停在自己的关键事件缎带上时先不播，点掉缎带后接着放
    if (!fx && !hold.current) next();
    if (!herald && heralds.current.length) nextHerald();
  }, [log.length]);
  // 镜头跟着的座位：换人时上一位的动画（移动、掷骰、战斗、抽牌、关键事件缎带）还没放完，镜头先留在他身上，放完再转到下一位。
  // 放在日志效果之后：同一次提交里日志先排进动画队列（队列忙碌立刻为真），这里读到的就是放没放完
  const qBusy = fxQueueBusy.value || !!herald;
  const [camSeat, setCamSeat] = useState(view?.active ?? 0);
  useEffect(() => {
    if (view && view.active !== camSeat && !fxQueueBusy.peek() && !herald) setCamSeat(view.active);
  }, [view?.active, qBusy]);
  /** 镜头还停在上一位身上（他的动画没放完） */
  const camLag = !!view && view.phase === 'play' && camSeat !== view.active && !!view.players[camSeat];

  /** 这一刻能不能停住：有动画、不是回放（会话知道哪些是本机真人座位）；在线限时快到了不停 */
  const canHold = () => !!prefs.value.speed && !!session.mine && !nearDeadline();
  /** 在线限时：轮到你做选择、离截止不到 HOLD_DEADLINE_MS */
  const nearDeadline = () => {
    const me = session.view.peek()?.me;
    const dl = me !== null && me !== undefined ? session.deadline?.(me) : null;
    return !!dl && dl - Date.now() < HOLD_DEADLINE_MS;
  };
  const mineSeat = (s: number) => !!session.mine?.(s);
  /** 进入停住：暂停 anims，fxBusy 保持为真（AI、自动应答等着）；自动模式按秒数（不受倍速影响）继续 */
  const enterHold = (anims: Animation[], p?: ReturnType<typeof holdPoint>, herald = false) => {
    for (const a of anims) a.pause();
    hold.current = { anims, p, herald };
    fxHold.value = true;
    setQueueBusy(true);
    const mode = holdMode(prefs.value.holdMine);
    setHeld({ mode, herald, id: ++holdSeq.current });
    if (mode !== 'click') timer.current = setTimeout(resume, mode * 1000);
    // 在线限时：停着的时候轮到你、而截止快到了，自动继续（留时间做选择）
    clearInterval(dlWatch.current);
    if (session.deadline) dlWatch.current = setInterval(() => nearDeadline() && resume(), 500);
  };
  const leaveHold = () => {
    clearInterval(dlWatch.current);
    if (!hold.current) return;
    hold.current = null;
    fxHold.value = false;
    setHeld(null);
  };
  /** 继续：抽牌跳到飞走，战斗 / 掷骰淡出，然后推进队列；停住的是缎带就点掉它 */
  const resume = () => {
    const h = hold.current;
    if (!h) return;
    clearTimeout(timer.current);
    if (h.herald) {
      clearTimeout(heraldTimer.current);
      return nextHerald();
    }
    leaveHold();
    const p = h.p!;
    const sp = prefs.value.speed || 1;
    if (p.fade) setLeaving(true);
    else for (const a of h.anims) {
      // 抽牌的几段动画同一时长：跳到飞走那一刻接着播；其他（卡面自己的小动画）原地接着播
      const d = a.effect?.getComputedTiming().duration;
      if (typeof d === 'number' && Math.abs(d - CARD_MS * sp) < 2) a.currentTime = p.resume * sp;
      a.play();
    }
    timer.current = setTimeout(next, p.rest * sp);
  };
  /** 暂停的对象：动画覆盖层（战斗、掷骰）和抽牌图层里的这一张；循环动画（呼吸光）不停 */
  const fxAnims = (): Animation[] => {
    const roots = [wrapRef.current?.querySelector('.fx'), ...document.querySelectorAll('.tfx-layer > .tfx-draw-root')].filter(Boolean) as Element[];
    return roots.flatMap((r) => r.getAnimations({ subtree: true })).filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity);
  };

  const next = () => {
    clearTimeout(timer.current);
    leaveHold();
    setLeaving(false);
    const f = queue.current.shift() ?? null;
    // 队列放完、下一条缎带是你自己的：先亮出缎带停住，再放开忙碌（不然 AI 会在这一瞬间抢先走）
    if (!f && heralds.current[0] && prefs.value.speed && session.mine && holdsHerald(heralds.current[0], mineSeat) && !nearDeadline()) {
      setFx(null);
      fxBusy.current = false;
      return nextHerald();
    }
    setFx(f);
    fxBusy.current = !!f;
    setQueueBusy(!!f);
    if (!f) return;
    const sp = prefs.value.speed;
    if (f.kind === 'dice') sfx('dice', { n: f.e.dice?.length, sp });
    else if (f.kind === 'card') sfx('card', { sp });
    if (f.kind === 'fight') {
      const T = fightTimes(!!f.pre, f.tier);
      const kind = fightKind(f.e);
      const n = f.e.fight!.a.roll.length || 1;
      // 动态音乐：战斗层从入场一直推到分出胜负之后，打完回落
      musicCombat((T.end * sp) / 1000);
      setTimeout(() => sfx('impact', { kind }), T.clash * sp);
      setTimeout(() => sfx('dice', { n, sp }), T.dice * sp);
      if (f.pre) setTimeout(() => sfx('dice', { n, sp }), (T.dice + T.rr) * sp);
      setTimeout(() => sfx(f.e.fight!.result === 'win' ? 'win' : f.e.fight!.result === 'tie' ? 'tie' : 'hit'), T.result * sp);
    } else if (f.kind === 'dice' && f.prev) setTimeout(() => sfx('dice', { n: f.e.dice?.length, sp }), 1000 * sp);
    // 与你有关的结算：播到结果帧停住（fx/hold），其余照常播完自动消失
    const names = session.view.peek()?.players.map((p) => p.name) ?? [];
    if (canHold() && holdsFx(f, names, mineSeat)) {
      const p = holdPoint(f);
      timer.current = setTimeout(() => (canHold() ? enterHold(fxAnims(), p) : (timer.current = setTimeout(next, Math.max(0, f.ms - p.at) * sp))), p.at * sp);
    } else timer.current = setTimeout(next, f.ms * sp);
  };

  const nextHerald = () => {
    clearTimeout(heraldTimer.current);
    // 点掉停住的缎带：之后队列空着就放开忙碌，排着动画就接着放
    const wasHeld = !!hold.current?.herald;
    if (wasHeld) {
      clearTimeout(timer.current);
      leaveHold();
    }
    const release = () => {
      if (!wasHeld || fxBusy.current) return;
      if (queue.current.length) next();
      else setQueueBusy(false);
    };
    // 战斗 / 掷骰动画还在放：等它放完再亮出提示，免得叠在一起
    if (fxBusy.current && heralds.current.length) {
      setHerald(null);
      heraldTimer.current = setTimeout(nextHerald, 300);
      return;
    }
    const h = heralds.current.shift() ?? null;
    // 你自己的关键事件（获得护符、阵亡……）：和自己的结算一样停住；动画排着时先放动画
    if (h && !queue.current.length && canHold() && holdsHerald(h, mineSeat)) {
      setHerald(h);
      if (h.kind && h.kind !== 'npc') stinger(h.kind);
      enterHold([], undefined, true);
      // 入场放完、停在亮着的那一刻（缎带和黑边的 CSS 动画按倍速播，16%–85% 之间是静止的）
      const sp = prefs.value.speed || 1;
      heraldTimer.current = setTimeout(() => {
        if (!hold.current?.herald) return;
        const els = wrapRef.current?.querySelectorAll(':scope > .herald, :scope > .cine-bars') ?? [];
        const anims = [...els].flatMap((x) => x.getAnimations({ subtree: true })).filter((a) => a.effect?.getComputedTiming().iterations !== Infinity && !(a.effect as KeyframeEffect | null)?.target?.closest('.fx-hold'));
        for (const a of anims) a.pause();
        hold.current.anims = anims;
      }, 1000 * sp);
      return;
    }
    if (h && wasHeld && queue.current.length) {
      // 缎带后面排着动画：先放动画，这条缎带放回去等动画放完
      heralds.current.unshift(h);
      setHerald(null);
      return release();
    }
    setHerald(h);
    if (h?.kind && h.kind !== 'npc') stinger(h.kind);
    release();
    // 后面还排着别的提示时放快一点，免得拖
    if (h) heraldTimer.current = setTimeout(nextHerald, heralds.current.length ? 1800 : 2800);
  };

  useEffect(() => () => {
    clearTimeout(timer.current);
    clearTimeout(heraldTimer.current);
    clearInterval(dlWatch.current);
    hold.current = null;
    fxHold.value = false;
    setQueueBusy(false);
    setMusicTrack('menu');
    setAmbience(null);
    musicMood({ tension: false, low: false });
  }, []);

  const over = view?.phase === 'over';
  useEffect(() => {
    if (!over) return setSumOpen(false);
    // 结局过场（设置 → 特效 → 大场面过场）开着时多留一会儿，并等 lux 的结局过场放完再弹出总结
    let cancel: (() => void) | undefined;
    const t = setTimeout(() => (cancel = afterFinale(() => setSumOpen(true))), (fxLevel('cinematic') ? 1600 : 700) * (prefs.value.speed || 0.3));
    return () => { clearTimeout(t); cancel?.(); };
  }, [over]);

  const track = view ? trackFor(view) : 'menu';
  useEffect(() => {
    setMusicTrack(track);
    setAmbience(track);
  }, [track]);
  const mood = view ? moodFor(view) : { tension: false, low: false };
  useEffect(() => musicMood(mood), [mood.tension, mood.low]);

  const myTurn = !!view?.decision;
  // 轮到的角色在哪块版图、或要选的格子在哪块版图，就切到哪块
  const focusSpaces = camLag ? [view!.players[camSeat].space] : view?.decision?.spaces?.length ? view.decision.spaces : view ? [view.players[view.active]?.space] : [];
  const boards = new Set(focusSpaces.map((x) => panoOf(boardOf(x), view?.options.packs ?? [])));
  const want = boards.size === 1 ? [...boards][0] : null;
  useEffect(() => {
    if (anyBoard && want) setBoardTab(want);
  }, [want, camLag ? camSeat : view?.active, view?.decision?.prompt]);
  // 每来一个新选择，轮盘重新展开
  useEffect(() => setDockMin(false), [view?.decision?.prompt, view?.seq]);
  // 轮到你：自己的回合开始后第一次要你做决定时，播“轮到你”短乐句、屏幕四周泛起你的座位色光（窗口在后台时标签页标题闪烁）；
  // 别人回合里问到你（响应、被攻击……）只轻轻叮一声。同一回合里接下来的选择不再提示
  const turnSeen = useRef<string | null>(null);
  const [myTurnFx, setMyTurnFx] = useState(0);
  useEffect(() => {
    if (!view || view.phase !== 'play' || !view.decision || view.me === null || view.me === undefined) return;
    if (view.active === view.me) {
      const key = `${view.me}:${view.round}:${view.active}`;
      if (turnSeen.current === key) {
        if (view.decision.tag === 'turnMenu') sfx('turn');
        return;
      }
      turnSeen.current = key;
      stinger('yourturn');
      setMyTurnFx((n) => n + 1);
      flashTitle();
    } else {
      sfx('chime');
      flashTitle();
    }
  }, [view?.decision?.prompt, view?.seq]);

  // 快捷键：1–9 选择选项，空格选第一个，Esc 关闭弹窗 / 收起总结 / 收起托盘，L 开关日志，? 打开快捷键说明。
  // 停在与你有关的结算上时，空格 / 回车 / Esc 先是“继续”（hold 是 ref，计时器和按键里都读最新的）。
  // 监听只装一次，状态从 keys 里读：连按时下一次按键可能早于重绘（闭包里还是旧状态），所以处理完立刻把改动写回 keys
  const resumeRef = useRef(resume);
  resumeRef.current = resume;
  // 停住期间动画覆盖层不挡鼠标（版图照常滚轮缩放、拖动，悬停看卡）：在版图区域里点一下（没拖动）就是继续，
  // 这一下在捕获阶段拦下，不再落到格子上；镜头按钮、版图书签照常可点
  const fxHeld = !!held && !held.herald;
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!fxHeld || !wrap) return;
    let at: [number, number] | null = null;
    const down = (e: PointerEvent) => (at = [e.clientX, e.clientY]);
    const click = (e: MouseEvent) => {
      const t = e.target as Element;
      if (t.closest?.('.cam-bar, .bookmarks, .tray, .dock, .coach')) return;
      if (at && Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 6) return;
      e.stopPropagation();
      e.preventDefault();
      resumeRef.current();
    };
    wrap.addEventListener('pointerdown', down, true);
    wrap.addEventListener('click', click, true);
    return () => {
      wrap.removeEventListener('pointerdown', down, true);
      wrap.removeEventListener('click', click, true);
    };
  }, [fxHeld]);
  const keys = useRef<{ peek: typeof peek; manual: string | null; sumOpen: boolean; sideTab: typeof sideTab; picked: GameView | null; narrow: boolean; drawer: boolean }>({ peek, manual, sumOpen, sideTab, picked: null, narrow, drawer });
  Object.assign(keys.current, { peek, manual, sumOpen, sideTab, narrow, drawer });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (hold.current && (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')) {
        // 不让按键落到焦点所在的按钮上；按住不放的连发只算一次
        e.preventDefault();
        if (!e.repeat) resumeRef.current();
        return;
      }
      // 停住时托盘是藏着的：数字键不去选看不见的选项
      if (hold.current && /^[1-9]$/.test(e.key)) return;
      // 焦点在按钮上时空格是“按下这个按钮”，不再当成“选第一个选项”（否则一下按了两样）
      if (e.key === ' ' && tag === 'BUTTON') return;
      const k = keys.current;
      if (e.key === 'Escape') {
        if (k.peek || k.manual) {
          k.peek = k.manual = null;
          setPeek(null);
          setManual(null);
        } else if (k.drawer) {
          k.drawer = false;
          setDrawer(false);
        } else if (k.sumOpen) {
          k.sumOpen = false;
          setSumOpen(false);
        } else setDockMin(true);
        return;
      }
      if (e.key === 'l' || e.key === 'L') {
        // 窄屏：开 / 合抽屉（开着但在看局势时切回日志）
        if (k.narrow) {
          if (!k.drawer || k.sideTab !== 'log') {
            k.drawer = true;
            k.sideTab = 'log';
            setDrawer(true);
            setSideTab('log');
          } else {
            k.drawer = false;
            setDrawer(false);
          }
          return;
        }
        const closed = !!prefs.value.logClosed;
        if (closed || k.sideTab !== 'log') {
          k.sideTab = 'log';
          setSideTab('log');
          setPrefs({ logClosed: false });
        } else setPrefs({ logClosed: true });
        return;
      }
      if (e.key === '?' || e.key === 'h' || e.key === 'H') {
        k.manual = k.manual ? null : 'keys';
        setManual(k.manual);
        return;
      }
      const v = session.view.value;
      const d = v?.decision;
      if (!v || !d || k.peek || k.manual) return;
      const n = e.key === ' ' ? 1 : Number(e.key);
      if (!(n >= 1 && n <= d.options.length)) return;
      e.preventDefault();
      // 按住不放的连发、以及同一个局面已经用键盘答过（在线时服务器还没回新局面）都不再提交；
      // 正在等自动应答的询问不显示托盘，也不接受按键
      if (e.repeat || k.picked === v || pendingAuto(v)) return;
      k.picked = v;
      pick(d.options[n - 1].v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [session]);

  // 新手引导：当前这条；点掉后旧的那张留一会儿折起来（钩子要在提前返回之前调用）
  // 选角色的翻牌界面铺满屏幕，会盖住引导卡：这时先不出引导（选角色的建议写在翻牌界面里）；
  // 回放和观战（没有“我”）也不出，免得在看别人的局时把提示消耗掉
  const tip = !tutorial && view && view.me !== null && prefs.value.tutorial !== false && view.phase !== 'over' && view.decision?.tag !== 'pickChar' ? nextTip(view, tipsSeen) : null;
  const tipOut = useLinger(tip, 380, (t) => t.id);
  if (!view) return <div class="hero"><div class="empty-hint">加载中……</div></div>;
  const names = view.players.map((p) => p.name);
  const d = view.decision;

  // 操作面板贴在版图下沿（选角色那种大面板仍放在右栏）
  // 停在与你有关的结算上时不弹托盘（免得点击穿透到新选项上），点继续之后再出来
  // 动画播完、再停一小会儿才亮出操作面板：一串动画之间不会闪来闪去
  const docked = !!d && d.tag !== 'pickChar' && !auto && !held && settled;
  // 选角色：铺满屏幕的翻牌仪式（CharPick），不占右栏
  const picking = !!d && d.tag === 'pickChar' && !auto;
  // 右栏收起时只留一条竖边；要在右栏做选择时强制展开
  // 窄屏的抽屉里总是完整显示（开合由抽屉自己管）
  const sideClosed = !narrow && !!prefs.value.logClosed && !(d && !docked && !picking);
  const unread = narrow && !drawer && logMark >= 0 ? Math.max(0, log.length - logMark) : 0;
  // 抽屉滑入滑出的时长：受“纸张展开”控制，强度 0 或无动画时直接出现 / 消失，倍速下跟着缩短
  const drawerMs = fxLevel('paper') > 0 ? Math.round(280 * (prefs.value.speed || 1)) : 0;
  const compact = phone || prefs.value.compactPlayers !== false;
  const active = view.players[view.active];
  const tab: BoardId = anyBoard ? boardTab : 'main';
  const pano = CORNERS.some((b) => view.options.packs.includes(b));
  // 全景下点扩展版图的书签：仍画整张全景（拼好的位置、旋转都和全景一致），镜头框住这块版图
  const inPano = pano && tab !== 'main' && panoOf(tab, view.options.packs) === 'main';
  const shownBoard: BoardId = inPano ? 'main' : tab;
  const rot = ((prefs.value.rot?.[shownBoard] ?? 0) % 4 + 4) % 4;
  const setRot = (r: number) => setPrefs({ rot: { ...prefs.value.rot, [shownBoard]: ((r % 4) + 4) % 4 } });
  const geo = boardGeometry(shownBoard, rot, view.options.packs, !!view.ext.dragonChallenge);
  const frame = inPano ? boardFrame(geo, tab) : undefined;

  // 镜头对准正在操作的角色，连同他能选的格子
  const aiPeek = session.ai?.value ?? null;
  const camP = camLag ? view.players[camSeat] : active;
  const focus = (camLag ? [camP.space] : [...new Set([...(active && alive(active) ? [active.space] : []), ...(d?.spaces ?? []), ...(aiPeek?.spaces ?? [])])]).map((id) => geo.rects[id]).filter(Boolean);

  const onSpace = (id: string) => {
    if (d && (d.tag === 'move' || d.tag === 'target')) {
      const o = d.options.find((x) => x.v === id) ?? (id === 'm0' ? d.options.find((x) => x.v === 'portal') : undefined);
      if (o) return pick(o.v);
    }
    setPeek({ space: id });
  };

  const winner = view.winner != null ? view.players[view.winner] : null;
  // 共享胜利时列出全部胜者
  const winLabel = winnersOf(view).map((i) => view.players[i].name).join('、');
  const dismissTip = (id: string) => {
    const n = new Set(tipsSeen).add(id);
    localStorage.setItem(TIPS_KEY, JSON.stringify([...n]));
    setTipsSeen(n);
  };
  return (
    <div class={`game ${sideClosed ? 'side-closed' : ''} ${compact ? 'compact' : ''} ${narrow ? 'side-drawer' : ''} ${narrow && drawer ? 'drawer-open' : ''}`}>
      <aside class="g-left">
        <div class="g-left-head">
          <button class="back-btn" title={leave.hint} aria-label="离开对局" onClick={() => exit(leave)}>←</button>
          <span class="g-round">第 <b>{view.round}</b> 轮</span>
          {view.crownReached && <span class="flag bad" title="有人登上了王冠：现在死了就直接出局">👑</span>}
          <button class="pm-toggle" title="快捷键与日志说明（?）" aria-label="快捷键与日志说明" onClick={() => setManual('keys')}>?</button>
          {!phone && <button class="pm-toggle" title={compact ? '展开成完整角色卡' : '收成紧凑角色条，给版图更多空间'} aria-label={compact ? '展开角色卡' : '收起角色卡'} onClick={() => setPrefs({ compactPlayers: !compact })}>{compact ? '▦' : '▤'}</button>}
        </div>
        <div class="g-players">
          {view.players.map((p) => compact
            ? <PlayerMini key={p.seat} p={p} view={view} onCard={(id) => setPeek({ card: id })} onChar={(id) => setPeek({ char: id })} />
            : <PlayerCard key={p.seat} p={p} view={view} onCard={(id) => setPeek({ card: id })} onChar={(id) => setPeek({ char: id })} />)}
        </div>
        {/* 手牌放在左栏玩家列表下面：常驻可见，不挡版图 */}
        <Hand view={view} pick={pick} onCard={(id) => setPeek({ card: id })} />
      </aside>
      <main class="g-center">
        {top && <div class="g-top">{top}</div>}
        <div class="board-wrap" ref={wrapRef}>
          <nav class="bookmarks">
            {anyBoard && ([
              ['main', pano ? '全景' : '主版图', true],
              ['dungeon', '地下城', dungeonOn],
              ['city', '城市', cityOn],
              ['highland', '高地', highlandOn],
              ['woodland', '林地', woodlandOn],
              ['deep', '深渊', deepOn],
              ['tower', '龙之塔', towerOn],
            ] as [BoardId, string, boolean][]).filter((x) => x[2]).map(([b, name]) => {
              const n = b === 'main' ? 0 : view.players.filter((p) => alive(p) && (boardOf(p.space) === b || (b === 'tower' && p.space === 'i0' && !view.ext.dragonChallenge))).length;
              return (
                <button class={`bm bm-${b} ${boardTab === b ? 'on' : ''}`} title={b === 'main' ? '看整张拼好的版图' : `单独放大看${name}${n ? `（${n} 人在这里）` : ''}`} aria-pressed={boardTab === b} onClick={() => setBoardTab(b)}>
                  <i class="bm-ic" aria-hidden="true"><Icon name={BOARD_ICON[b]} /></i>
                  <span>{name}</span>
                  {n > 0 && <b class="bm-n" aria-label={`${n} 人`}>{n}</b>}
                </button>
              );
            })}
            {view.options.packs.includes('blood_moon') && (
              <div class={`bm-sky ${view.ext.night ? 'night' : 'day'}`} title={view.ext.night ? '夜晚：敌人的攻击点数 +1' : '白天：敌人的攻击点数 −1'}>
                <div class="sky-sun"><i /></div>
                <div class="sky-moon"><i /></div>
                <b>{view.ext.night ? '夜' : '昼'}</b>
              </div>
            )}
          </nav>
          {myTurnFx > 0 && fxLevel('turn') > 0 && view.me !== null && view.me !== undefined && (
            <div key={'mt' + myTurnFx} class="myturn-glow" aria-hidden="true" style={{ '--seat': SEAT_COLORS[view.me], '--k': String(fxLevel('turn')) } as Record<string, string>} />
          )}
          {active && view.phase === 'play' && (
            <div key={`${active.seat}-${myTurn}`} class={`turn-banner ${myTurn ? 'mine' : ''} ${fxLevel('turn') ? '' : 'still'}`}>
              {/* 别人回合里问到你（响应、被攻击时重掷……）：写清楚是谁的回合 */}
              <i class="tb-dot" style={{ background: SEAT_COLORS[active.seat], color: SEAT_COLORS[active.seat] }} />{myTurn && active.seat === view.me ? '轮到你了' : `${active.name}${active.char ? '（' + CHARACTER[active.char].name + '）' : ''} 的回合${myTurn ? ' · 等你回应' : ''}`}
            </div>
          )}
          {herald && big(herald) && <div key={'cine' + herald.id} class="cine-bars" style={{ '--cine': String(fxLevel('cinematic')) } as Record<string, string>}><i /><i /></div>}
          {herald && (
            <div key={herald.id} class={`herald h-${herald.tone} ${fxLevel('herald') < 0.5 ? 'h-lite' : ''} ${big(herald) ? 'h-big' : ''} ${held?.herald ? 'h-held' : ''}`} style={herald.seat !== undefined ? { '--seat': SEAT_COLORS[herald.seat] } as Record<string, string> : undefined} onClick={nextHerald} title={held?.herald ? HOLD_TITLE : '点击跳过'}>
              <i class={`hd-icon ${herald.npc ? 'hd-npc' : ''}`}>{herald.npc ? <img decoding="async" src={figureArt(herald.npc, true)!} alt="" /> : herald.icon}</i>
              <div class="hd-text"><b>{herald.title}</b>{herald.sub && <small>{herald.sub}</small>}</div>
              {held?.herald && <HoldMark key={held.id} mode={held.mode} session={session} />}
            </div>
          )}
          {/* 点“知道了”后旧的引导卡折起来，下一张（如果有）同时展开 */}
          {tipOut && (
            <div class="coach lux-out" key={'out' + tipOut.id} aria-hidden="true">
              <h3>{tipOut.title}</h3>
              <p>{tipOut.text}</p>
            </div>
          )}
          {tip && (
            <div class="coach" key={tip.id}>
              <h3>{tip.title}</h3>
              <p>{tip.phone && matchMedia('(max-width: 760px)').matches ? tip.phone : TOUCH && tip.touch ? tip.touch : tip.text}</p>
              {tip.list && <ul class="coach-list">{tip.list(view).map((x) => <li><b>{x.title}</b>：{x.text}</li>)}</ul>}
              <div class="coach-btns">
                <button class="btn primary" onClick={() => dismissTip(tip.id)}>知道了</button>
                {tip.manual && <button class="btn" onClick={() => setManual(tip.manual!)}>📖 详细</button>}
                <button class="off" title="之后可以在 ⚙ 设置 → 游戏性 里重新打开" onClick={() => setPrefs({ tutorial: false })}>关闭引导</button>
              </div>
            </div>
          )}
          <CamView geo={geo} focus={focus} frame={frame} aspect={aspect} inset={inset} camKey={`${tab}:${rot}`} turn={view.phase === 'play' ? (camLag ? camSeat : view.active) : -1} extra={<>
            {ROTATABLE.includes(shownBoard) && <button title="顺时针旋转版图 90°" aria-label="旋转版图" onClick={() => setRot(rot + 1)}>⟳</button>}
            {/* 城门通缉榜：挂在镜头按钮下面，不压版图格子 */}
            {view.options.packs.includes('city') && (shownBoard === 'city' || shownBoard === 'main') && <WantedBoard view={view} onCard={(id) => setPeek({ card: id })} />}
          </>}>
            {(cam, setLock) => <>
              <BoardMap view={view} onSpace={onSpace} onInspect={(id) => setPeek({ space: id })} hover={fx ? null : hover} setHover={setHover} tipMark={fx ? null : mark} mark={mark ?? (aiPeek && aiPeek.pick !== null ? aiPeek.options[aiPeek.pick]?.v ?? null : null)} board={shownBoard} rot={rot} onBoard={anyBoard ? setBoardTab : undefined} cam={cam} onUserCam={setLock} inset={inset} />
            {fx && <FxLayer fx={fx} names={names} held={held && !held.herald ? <HoldMark key={held.id} mode={held.mode} session={session} /> : null} leaving={leaving} onClick={() => (hold.current ? resume() : next())} from={(() => {
              // 骰子从掷骰角色的棋子位置抛出（不在当前版图上就从下沿中间抛）
              const p = fx.e.seat !== undefined ? view.players[fx.e.seat] : null;
              const r = p ? geo.rects[p.space] : undefined;
              if (!r) return [50, 92] as [number, number];
              const x = (((r[0] + r[2]) / 2 - cam.x) / cam.w) * 100, y = (((r[1] + r[3]) / 2 - cam.y) / cam.h) * 100;
              return x < 0 || x > 100 || y < 0 || y > 100 ? [50, 92] as [number, number] : [x, y] as [number, number];
            })()} />}
            </>}
          </CamView>
          {view.options.packs.includes('blood_moon') && fxLevel('night') > 0 && <SkyLayer night={!!view.ext.night} level={fxLevel('night')} />}
          <SkipNote onOpen={() => openSettings('play')} />
          {!d && aiPeek && aiPeek.options.length <= 24 && view.phase === 'play' && (
            <DecisionWheel key={'ai' + aiPeek.prompt + aiPeek.seat} view={view} choose={() => {}} open setOpen={() => {}} onCard={(id) => setPeek({ card: id })}
              peek={aiPeek} who={view.players[aiPeek.seat]?.name} color={SEAT_COLORS[aiPeek.seat]} />
          )}
          {docked && (d!.options.length <= 24
            ? <DecisionWheel key={d!.prompt + view.seq} view={view} choose={pick} onHoverOpt={setMark} hoverSpace={hover} open={!dockMin} noRec={tutorial} setOpen={(v) => setDockMin(!v)} onCard={(id) => setPeek({ card: id })}
              extra={d!.resp && <RespBar view={view} d={d!} ahead={session.kind === 'offline' ? ahead : undefined} choose={(v, m) => session.choose(v, m)} onCard={(id) => setPeek({ card: id })} />} />
            : <div class={`dock ${dockMin ? 'min' : ''}`}>
              <button class="dock-toggle" title={dockMin ? '展开操作面板' : '收起操作面板，看清版图'} onClick={() => setDockMin(!dockMin)}>{dockMin ? '▲ 展开' : '▼ 收起'}</button>
              {dockMin
                ? <div class="dock-mini" onClick={() => setDockMin(false)}>{d!.prompt}</div>
                : <DecisionPanel view={view} choose={pick} names={names} onHoverOpt={setMark} hoverSpace={hover} />}
            </div>)}
        </div>
      </main>
      {narrow && (
        <button type="button" class="drawer-handle" title="打开冒险日志 / 局势（L）" aria-label={unread ? `打开日志，${unread} 条新日志` : '打开日志'} aria-expanded={drawer} onClick={() => setDrawer(true)}>
          <span class="dh-grip" aria-hidden="true">⟨</span>
          <span class="dh-txt">日志</span>
          {unread > 0 && <i class="dh-n">{unread > 99 ? '99+' : unread}</i>}
        </button>
      )}
      {narrow && <div class="drawer-scrim" style={{ '--drawer-ms': `${drawerMs}ms` } as Record<string, string>} onClick={() => setDrawer(false)} />}
      <aside class="g-right" style={narrow ? { '--drawer-ms': `${drawerMs}ms` } as Record<string, string> : undefined} aria-hidden={narrow && !drawer ? 'true' : undefined}>
        {extra && <div class="g-extra">{extra}</div>}
        {/* 不再在右栏顶上放“等待 某某”：版图上方的回合横幅已经写了是谁的回合，这一块时有时无还会让日志上下跳 */}
        <div class="side-tabs">
          <button class={sideTab === 'log' ? 'on' : ''} title="冒险日志" onClick={() => { setSideTab('log'); if (!narrow) setPrefs({ logClosed: false }); }}>📜<span> 日志</span></button>
          <button class={sideTab === 'state' ? 'on' : ''} title="牌堆、昼夜、预兆、巨龙等全局状态" onClick={() => { setSideTab('state'); if (!narrow) setPrefs({ logClosed: false }); }}>🧭<span> 局势</span></button>
          <button class={`mobile-only ${sideTab === 'players' ? 'on' : ''}`} onClick={() => setSideTab('players')}>👥<span> 角色</span></button>
          {narrow
            ? <button class="side-fold" title="合上（Esc）" aria-label="合上抽屉" onClick={() => setDrawer(false)}>⟩</button>
            : <button class="side-fold" title={sideClosed ? '展开右栏' : '收起右栏，给版图更多空间'} aria-label={sideClosed ? '展开右栏' : '收起右栏'} onClick={() => setPrefs({ logClosed: !prefs.value.logClosed })}>{sideClosed ? '⟨' : '⟩'}</button>}
        </div>
        {!sideClosed && sideTab === 'log' && <LogPanel log={log} players={view.players} me={view.me} onCard={(id) => setPeek({ card: id })} />}
        {!sideClosed && sideTab === 'state' && <StatePanel view={view} onCard={(id) => setPeek({ card: id })} />}
        {!sideClosed && sideTab === 'players' && <div class="mobile-players show">
          {view.players.map((p) => <PlayerCard key={p.seat} p={p} view={view} onCard={(id) => setPeek({ card: id })} onChar={(id) => setPeek({ char: id })} />)}
        </div>}
      </aside>
      <TableFx session={session} view={view} />
      <LuxRoot session={session} view={view} fx={fx} noFinale={tutorial} />
      <Hud undo={session.undo && view.phase === 'play' ? () => session.undo!() : undefined} onManual={() => setManual('goal')} leave={leave} />
      <LookModal />
      {/* 对局总结放在卡牌预览、手册、悬停卡片之前，让它们能叠在总结上面 */}
      {view.phase === 'over' && sumOpen && !tutorial && (
        <Summary view={view} log={log} onClose={() => setSumOpen(false)} onHome={() => go('/')}
          onReplay={session.replay ? () => session.replay!() : undefined} onRematch={session.rematch ? () => session.rematch!() : undefined} settle={view.me != null ? session.settle : undefined} />
      )}
      {view.phase === 'over' && !sumOpen && !tutorial && (
        <button class="sum-reopen" onClick={() => setSumOpen(true)}>♛ {winner ? `${winLabel} ${winnersOf(view).length > 1 ? '共同获胜' : '获胜'}` : '对局结束'} · 查看总结</button>
      )}
      {peek && (
        <div class="modal" onClick={() => setPeek(null)}>
          <PeekCard>
            {peek.card && <CardView id={peek.card} size="lg" />}
            {peek.char && <CharacterCard id={peek.char} />}
            {peek.space && <div class="space-detail"><SpaceInfo id={peek.space} view={view} full onCard={(id) => setPeek({ card: id })} /></div>}
          </PeekCard>
        </div>
      )}
      {picking && <CharPick key={`${d!.seat}:${d!.options.map((o) => o.v).join()}`} view={view} d={d!} choose={pick} top={top} />}
      <HoverCard view={view} onCard={(id) => setPeek({ card: id })} onSpace={(id) => setPeek({ space: id })} />
      <PinnedHover view={view} onCard={(id) => setPeek({ card: id })} />
      {manual && <ManualModal packs={view.options.packs} start={manual} onClose={() => setManual(null)} />}
    </div>
  );
}

/** 大场面：阵亡、出局、结局揭晓（设置 → 特效 → 大场面过场开着时，缎带放大、版图上下压黑边） */
const big = (h: Herald) => fxLevel('cinematic') > 0 && (h.icon === '☠' || h.icon === '⚰' || h.icon === '📜');

/** 停住时的完整说明（画面上只放图标，说明放在悬停提示里） */
const HOLD_TITLE = '与你有关的结算：点击、空格、回车或 Esc 继续（⚙ 设置 → 游戏性 里可以改成自动消失）';

/**
 * 停住的标记：点击模式是一枚写着“点一下继续”的金签；自动模式是一条按秒数缩短的细线（不受倍速影响，用 WAAPI 免得被全局倍速改速）。
 * 在线限时：轮到你做选择时旁边亮出剩余秒数（不到 20 秒变红；不到 HOLD_DEADLINE_MS 时 Board 自动继续）
 */
function HoldMark({ mode, session }: { mode: HoldMine; session: GameSession }) {
  const bar = useRef<HTMLElement>(null);
  const [now, setNow] = useState(Date.now());
  // 停住时贴着正在看的东西放：抽到的牌正下方、木碗下方的结果条下面；找不到（战斗等）就留在底部正中
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const el = document.querySelector('.tfx-layer .tfx-draw') ?? document.querySelector('.fx .tdice-label') ?? document.querySelector('.fx .ff-result') ?? document.querySelector('.fx .tfx-draw');
      const r = el?.getBoundingClientRect();
      if (!r || !r.width) return setAt(null);
      setAt({ left: r.left + r.width / 2, top: Math.min(r.bottom + 14, window.innerHeight - 56) });
    };
    place();
    const t = setTimeout(place, 120);
    window.addEventListener('resize', place);
    return () => { clearTimeout(t); window.removeEventListener('resize', place); };
  }, []);
  useEffect(() => {
    if (mode === 'click' || !bar.current) return;
    const a = bar.current.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: mode * 1000, fill: 'forwards' });
    return () => a.cancel();
  }, []);
  const me = session.view.value?.me;
  const dl = me !== null && me !== undefined ? session.deadline?.(me) ?? null : null;
  useEffect(() => {
    if (!dl) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [!!dl]);
  const left = dl ? Math.max(0, Math.ceil((dl - now) / 1000)) : null;
  return (
    <div class={`fx-hold ${mode === 'click' ? 'click' : 'auto'} ${at ? 'anchored' : ''}`} title={HOLD_TITLE} aria-label="继续"
      style={at ? { left: `${at.left}px`, top: `${at.top}px` } : undefined}>
      {mode === 'click'
        ? <span class="fh-cta"><i class="fh-arrow" aria-hidden="true">▶</i>点一下继续<kbd>空格</kbd></span>
        : <i class="fh-bar" ref={bar} />}
      {left !== null && <span class={`fh-dl ${left < 20 ? 'low' : ''}`} title="限时：剩余秒数">⏱{left}</span>}
    </div>
  );
}

function FxLayer({ fx, names, onClick, from, held, leaving }: { fx: Fx; names: string[]; onClick: () => void; from: [number, number]; held?: preact.ComponentChildren; leaving?: boolean }) {
  const e = fx.e;
  const who = e.seat !== undefined ? names[e.seat] : '';
  const color = e.seat !== undefined ? SEAT_COLORS[e.seat] : '#fff';
  return (
    <div class={`fx ${held ? 'held' : ''} ${leaving ? 'fx-out' : ''}`} onClick={onClick} title={held ? HOLD_TITLE : undefined}>
      {held}
      {fx.kind === 'dice' && (
        <DiceRoll key={fx.e.t + String(fx.e.dice)} bowl dice={e.dice!} prev={fx.prev} from={from} color={color} label={`${who} ${e.t.replace(/^.*?(掷骰|重掷)/, '$1')}`} />
      )}
      {fx.kind === 'card' && <CardDraw key={e.t + e.card} e={e} color={color} />}
      {fx.kind === 'fight' && (() => {
        // 对决角色时，右边也用那名角色的座位颜色
        const seatA = names.indexOf(e.fight!.a.name);
        const seatB = names.indexOf(e.fight!.b.name);
        return <FightFx key={e.t + e.fight!.a.total + e.fight!.b.total} f={e.fight!} text={e.t} colorA={seatA >= 0 ? SEAT_COLORS[seatA] : color} colorB={seatB >= 0 ? SEAT_COLORS[seatB] : undefined} k={prefs.value.speed}
          seatA={seatA >= 0 ? seatA : e.seat ?? -1} seatB={seatB} pre={fx.pre} tier={fx.tier} />;
      })()}
    </div>
  );
}

/** 悬停预览的卡面（跟着鼠标，贴边时换到另一侧）；按 X 把当前这张钉住（PinnedHover） */
function HoverCard({ view, onCard, onSpace }: { view: GameView; onCard: (id: string) => void; onSpace: (id: string) => void }) {
  const cur = hoverCard.value;
  useEffect(() => {
    const offTouch = onTouchOutside(() => { hoverCard.value = null; });
    cardHover.active = () => !!hoverCard.value;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if ((e.key !== 'x' && e.key !== 'X') || e.defaultPrevented) return;
      const h = hoverCard.value;
      if (!h) return;
      e.preventDefault();
      // 版图格子：直接摊开格子详情（能点格上的牌），其余钉成新的一层
      if (h.space) onSpace(h.id);
      else pushPin({ kind: 'card', h });
      hoverCard.value = null;
    };
    window.addEventListener('keydown', onKey, true);
    return () => { offTouch(); cardHover.active = () => false; window.removeEventListener('keydown', onKey, true); };
  }, []);
  // 移开时淡出：最后一张多留一会儿（纸张展开强度 0 时直接消失）
  const gone = useLinger(cur, 190);
  const h = cur ?? gone;
  if (!h) return null;
  // 触屏：点牌 / 头像会直接打开大图，不再叠一张悬浮卡；说明、背包、格子改成贴底的说明卡（点牌照样能打开）
  const sheet = touchMode();
  if (sheet && !h.tip && !h.list && !h.space && !h.figure) return null;
  if (!cur) return <div class="hover-out">{hoverBody(h, view, sheet ? onCard : undefined, sheet)}</div>;
  return hoverBody(h, view, sheet ? onCard : undefined, sheet);
}

/** 钉住浮层的收起按钮：贴在浮层右上角（和 hoverBody 里各种浮层的摆放算法一致） */
function pinXAt(h: CardPin) {
  let left: number, top: number;
  if (h.list) {
    const lw = Math.min(4, Math.max(1, h.list.length)) * 104 + 24;
    left = Math.min(h.x + 16, window.innerWidth - lw - 8) + lw;
    top = Math.max(8, Math.min(h.y + 14, window.innerHeight - 260));
  } else if (h.tip) {
    left = Math.min(h.x + 16, window.innerWidth - 370) + 340;
    top = Math.max(8, Math.min(h.y + 14, window.innerHeight - 240));
  } else {
    const w = h.char ? 320 : 250;
    left = (h.x + 18 + w > window.innerWidth ? h.x - w - 14 : h.x + 18) + w;
    top = Math.max(8, Math.min(h.y - 60, window.innerHeight - (h.char ? 640 : 420)));
  }
  return { left: `${Math.min(left, window.innerWidth - 24)}px`, top: `${top}px` };
}

/** 钉住的悬浮：能把鼠标移上去，里面的牌照常悬停预览、点开看大图 */
function PinnedHover({ view, onCard }: { view: GameView; onCard: (id: string) => void }) {
  const list = pins.value;
  if (!list.some((p) => p.kind === 'card')) return null;
  return (
    <>
      {list.map((p, i) => p.kind === 'card' && (
        <div key={p.seq} class="hover-pin" style={{ '--pz': String(60 + i * 2) } as Record<string, string>} onClick={(e) => e.stopPropagation()}>
          {hoverBody(p.h, view, onCard)}
          <button type="button" class="hover-pin-x" title="收起（X 或 Esc）" style={pinXAt(p.h)} onClick={() => dropPin(p.seq)}>📌✕</button>
        </div>
      ))}
    </>
  );
}

function hoverBody(h: NonNullable<typeof hoverCard.value>, view: GameView, onCard?: (id: string) => void, sheet = false) {
  // 贴底说明卡：不按鼠标位置摆，样式见 .hc-sheet
  const at = (st: Record<string, string>) => (sheet ? undefined : st);
  const sh = sheet ? ' hc-sheet' : '';
  // 设置 → 画面 → 悬停卡牌放大：卡面按倍数放大，位置按放大后的尺寸贴边
  const z = Math.max(1, Math.min(1.8, prefs.value.hoverZoom ?? 1));
  const w = (h.char ? 320 : 250) * z;
  const hh = (h.char ? 640 : 420) * z;
  const flip = h.x + 18 + w > window.innerWidth;
  const left = flip ? h.x - w - 14 : h.x + 18;
  const top = Math.max(8, Math.min(h.y - 60, window.innerHeight - hh));
  if (h.list) {
    const lw = Math.min(4, Math.max(1, h.list.length)) * 104 + 24;
    return <div class={`hover-card hc-list${sh}`} style={at({ left: `${Math.min(h.x + 16, window.innerWidth - lw - 8)}px`, top: `${Math.max(8, Math.min(h.y + 14, window.innerHeight - 260))}px`, width: `${lw}px` })}>
      <b>{h.title}</b>
      {h.list.length ? <div class="hc-grid">{h.list.map((id) => onCard
        ? <span class="hc-pick" {...hoverCardProps(id)} onClick={() => { hoverCard.value = null; onCard(id); }}><CardView id={id} size="sm" /></span>
        : <CardView id={id} size="sm" />)}</div> : <p>空</p>}
      {!onCard && h.list.length > 0 && <small class="hc-pinhint desk-only">按 X 钉住</small>}
    </div>;
  }
  if (h.tip) {
    return <div class={`hover-card hc-tip${sh}`} style={at({ left: `${Math.min(h.x + 16, window.innerWidth - 370)}px`, top: `${Math.max(8, Math.min(h.y + 14, window.innerHeight - 240))}px` })}>{h.tip}</div>;
  }
  if (h.figure) {
    const f = FIGURES[h.id];
    return <div class={`hover-card hc-space${sh}`} style={at({ left: `${Math.min(left, window.innerWidth - 280)}px`, top: `${Math.max(8, Math.min(h.y - 20, window.innerHeight - 220))}px` })}><b>{f?.icon} {f?.name}</b><p>{f?.text}</p></div>;
  }
  if (h.space) {
    // 和版图悬停同一张格子信息卡
    const sl = h.x + 18 + 320 > window.innerWidth ? h.x - 334 : h.x + 18;
    return <div class={`hover-card hc-spk${sh}`} style={at({ left: `${Math.max(8, sl)}px`, top: `${Math.max(8, Math.min(h.y - 20, window.innerHeight - 340))}px` })}><SpaceInfo id={h.id} view={view} /></div>;
  }
  return <div class={`hover-card ${h.char ? 'hc-char' : ''}`} style={{ left: `${Math.max(4, left)}px`, top: `${top}px`, ...(z > 1 ? { scale: String(z), transformOrigin: 'left top' } : {}) }}>{h.char ? <CharacterCard id={h.id} /> : <CardView id={h.id} size="md" />}</div>;
}

/** 点开的大图（卡、角色、格子）：整体按屏幕缩到能完整看到（手机上角色卡比屏幕还高） */
function PeekCard({ children }: { children: preact.ComponentChildren }) {
  const [ref, style] = useFit<HTMLDivElement>([]);
  return <div class="modal-card" ref={ref} style={style} onClick={(e) => e.stopPropagation()}>{children}</div>;
}

/** 版图切换栏上每块版图的徽记 */
const BOARD_ICON: Record<BoardId, string> = { main: 'crown', dungeon: 'key', city: 'castle', highland: 'mountain', woodland: 'tree', deep: 'web', tower: 'dragon' };

type Geo = ReturnType<typeof boardGeometry>;
type Rect = [number, number, number, number];
/** 全景里某块扩展版图实际摆放后的外接矩形（含拐角格的附加区、深渊的国度卡；已经按旋转换算过） */
function boardFrame(geo: Geo, b: BoardId): Rect | undefined {
  const rs: Rect[] = [
    ...Object.entries(geo.rects).filter(([id]) => boardOf(id) === b).map(([, r]) => r),
    ...geo.extra.filter(([id]) => boardOf(id) === b).map(([, r]) => r),
    ...(b === 'deep' ? geo.cards?.map((c) => c.rect) ?? [] : []),
  ];
  if (!rs.length) return undefined;
  return [Math.min(...rs.map((r) => r[0])), Math.min(...rs.map((r) => r[1])), Math.max(...rs.map((r) => r[2])), Math.max(...rs.map((r) => r[3]))];
}
/** 版图镜头：跟随正在操作的角色，或锁定在玩家自己调好的位置（滚轮缩放、拖动平移） */
function CamView({ geo, focus, frame, aspect, inset, camKey, turn, extra, children }: {
  /** 回合标识：换人时镜头缓入缓出、轻轻推拉 */
  turn?: number;
  geo: Geo;
  /** 全景里单看一块扩展版图：跟随时整块框住；锁定时没调过就从整块开始 */
  frame?: Rect;
  aspect: number;
  /** 视口底部被行动托盘挡住的比例：全景、锁定、跟随都只用托盘上方的部分取景 */
  inset: number;
  focus: [number, number, number, number][];
  camKey: string;
  extra?: preact.ComponentChildren;
  children: (cam: Cam, setLock: (l: CamLock) => void) => preact.ComponentChildren;
}) {
  const userCam = useRef(false);
  const camMode = prefs.value.camMode ?? 'follow';
  // 拖动 / 滚轮 / 捏合时的镜头先放在这里（只重画版图这一块），停手后再写进设置：
  // 每一帧都写设置会让整个对局界面重渲染、还要同步写 localStorage，缩放时掉帧
  const [live, setLive] = useState<{ key: string; l: CamLock } | null>(null);
  const save = useRef<{ t: number; flush: () => void } | null>(null);
  useEffect(() => () => { if (save.current) { clearTimeout(save.current.t); save.current.flush(); } }, []);
  const lock = live && live.key === camKey ? live.l : prefs.value.cams?.[camKey];
  const target = camMode === 'lock' && lock
    ? camFrom(geo.w, geo.h, lock.z, lock.cx, lock.cy, aspect, inset)
    : frame
      ? camFit(geo.w, geo.h, frame, aspect, inset)
      : camMode === 'lock'
        ? camFrom(geo.w, geo.h, 1, geo.w / 2, geo.h / 2, aspect, inset)
        : camFollow(geo.w, geo.h, focus, aspect, inset);
  const instant = userCam.current;
  userCam.current = false;
  const cam = useAnimatedCam(target, instant, turn);
  const setLock = (l: CamLock, fromUser = true) => {
    userCam.current = fromUser;
    if (save.current) clearTimeout(save.current.t);
    save.current = null;
    if (!fromUser) {
      setLive(null);
      setPrefs({ camMode: 'lock', cams: { ...prefs.value.cams, [camKey]: l } });
      return;
    }
    setLive({ key: camKey, l });
    if (camMode !== 'lock') setPrefs({ camMode: 'lock' });
    const key = camKey;
    const flush = () => { save.current = null; setPrefs({ cams: { ...prefs.value.cams, [key]: l } }); };
    save.current = { t: window.setTimeout(flush, 300), flush };
  };
  const cur = (): CamLock => camLockOf(geo.w, geo.h, cam, inset);
  return (
    <>
      <div class="cam-bar">
        <button class={`cam-mode ${camMode}`} title={camMode === 'follow' ? '跟随：自动对准正在操作的角色。点一下锁定当前视角' : '锁定：视角固定，滚轮缩放、拖动平移。点一下改回跟随'}
          onClick={() => (camMode === 'follow' ? setLock(cur(), false) : setPrefs({ camMode: 'follow' }))}>
          {camMode === 'follow' ? '🎯 跟随' : '🔒 锁定'}
        </button>
        <button title="放大（也可以用滚轮）" aria-label="放大" onClick={() => setLock({ ...cur(), z: cur().z * 1.3 }, false)}>＋</button>
        <button title="缩小" aria-label="缩小" onClick={() => setLock({ ...cur(), z: cur().z / 1.3 }, false)}>－</button>
        <button title="看整张版图" aria-label="看整张版图" onClick={() => setLock({ z: 1, cx: geo.w / 2, cy: geo.h / 2 }, false)}>⤢</button>
        {extra}
      </div>
      {children(cam, setLock)}
    </>
  );
}

/** 右栏“局势”：牌堆剩余、昼夜、预兆、巨龙、结局等全局状态 */
function StatePanel({ view, onCard }: { view: GameView; onCard: (id: string) => void }) {
  const packs = view.options.packs;
  const om = (view.ext.omens as string[] | undefined) ?? [];
  const ls = (view.ext.lordScales as Record<string, number> | undefined) ?? {};
  const lives = (view.ext.lordLives as Record<string, number> | undefined) ?? {};
  const king = view.ext.dragonKing as string | undefined;
  const lunar = (view.ext.lunar as string[] | undefined) ?? [];
  return (
    <div class="state-panel">
      <section>
        <h4>第 {view.round} 轮 · 牌堆还剩</h4>
        <DeckShelf view={view} />
      </section>
      <section>
        <h4>结局</h4>
        <div class="st-row" title={REG.ending[view.ending]?.text}>
          {view.ending === 'command' ? '标准：站上王冠，把其他人耗死' : view.ending === 'hidden' ? '随机结局，到王冠才翻开' : REG.ending[view.ending]?.name ?? view.ending}
        </div>
        {view.crownReached && <div class="st-row bad">👑 有人登上了王冠：现在死了就直接出局</div>}
      </section>
      {(packs.includes('blood_moon') || view.blizzard || view.destroyMagic !== null || lunar.length > 0) && (
        <section>
          <h4>天象</h4>
          {packs.includes('blood_moon') && <div class={`st-row ${view.ext.night ? 'bad' : ''}`}>{view.ext.night ? '🌙 夜晚：敌人的攻击点数 +1' : '☀ 白天：敌人的攻击点数 −1'}</div>}
          {lunar.map((id) => <div class="st-row link" onClick={() => onCard(id)}>🌕 {CARD[id]?.name}</div>)}
          {view.blizzard && <div class="st-row bad">❄ 暴风雪</div>}
          {view.destroyMagic !== null && <div class="st-row bad">✖ 毁灭魔法</div>}
        </section>
      )}
      {packs.includes('harbinger') && (
        <section>
          <h4>末日倒计时</h4>
          <div class={`omen ${om.length <= 3 ? 'bad' : ''}`} onClick={() => om[0] && onCard(om[0])}>
            <b>{om.length}</b>
            <span>{om[0] ? <>当前预兆：<u>{CARD[om[0]]?.name}</u><small>{CARD[om[0]]?.text}</small></> : '预兆已经用光'}</span>
          </div>
        </section>
      )}
      {packs.includes('dragon') && (
        <section>
          <h4>三条巨龙</h4>
          {DRACONIC_LORDS.map((l) => (
            <div class={`lord ${l.id === king ? 'king' : ''}`} onClick={() => onCard(l.card)} title={`力量 ${l.str} · 智力 ${l.craft} · 龙怒：${l.rage}`}>
              <span class="lord-name">{l.id === king ? '👑 ' : ''}{l.name}</span>
              <span class="lord-scales">{[0, 1, 2].map((i) => <i class={i < (ls[l.id] ?? 0) ? 'on' : ''} />)}</span>
              {!!view.ext.dragonOverlay && <span class="lord-life">♥ {lives[l.id] ?? 5}</span>}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

// 倍速作用到所有有限次数的 CSS 动画上（呼吸、扫描这类循环动画不变）
if (typeof document !== 'undefined') {
  document.addEventListener('animationstart', (e) => {
    const k = prefs.value.speed;
    if (!k || k === 1) return;
    for (const a of (e.target as Element).getAnimations?.() ?? []) {
      if ((a as CSSAnimation).animationName === e.animationName && a.effect?.getComputedTiming().iterations !== Infinity) a.playbackRate = 1 / k;
    }
  }, true);
}
/** 离开对局：要确认的先问一句 */
function exit(l: Leave) {
  if (l.confirm && !confirm(l.confirm)) return;
  go(l.to);
}

/** 设置面板里的一行：图标 + 名称，右边是分段选项或开关 */
function SetRow({ icon, label, hint, children }: { icon: string; label: string; hint?: string; children: preact.ComponentChildren }) {
  return (
    <div class="hs-row" title={hint}>
      <i class="hs-ic">{icon}</i>
      <span class="hs-name">{label}</span>
      <span class="hs-ctl">{children}</span>
    </div>
  );
}

/** 窗口在后台时，标签页标题闪“⚔ 轮到你了”，回到窗口就停 */
let titleTimer: ReturnType<typeof setInterval> | undefined;
function flashTitle() {
  if (document.visibilityState === 'visible' || titleTimer) return;
  const base = document.title;
  let on = false;
  titleTimer = setInterval(() => { on = !on; document.title = on ? '⚔ 轮到你了' : base; }, 900);
  const stop = () => {
    if (document.visibilityState !== 'visible') return;
    clearInterval(titleTimer);
    titleTimer = undefined;
    document.title = base;
    document.removeEventListener('visibilitychange', stop);
  };
  document.addEventListener('visibilitychange', stop);
}

/** 悔一步：设置里开了“悔棋前二次确认”时，第一次点只是亮出“再点确认”，3 秒内再点一次才撤回 */
function useUndoConfirm(undo?: () => void): [armed: boolean, press: () => void] {
  const [armed, setArmed] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(t.current), []);
  return [armed, () => {
    if (!undo) return;
    if (!prefs.value.undoConfirm || armed) {
      clearTimeout(t.current);
      setArmed(false);
      undo();
      return;
    }
    setArmed(true);
    clearTimeout(t.current);
    t.current = setTimeout(() => setArmed(false), 3000);
  }];
}

/** 右下角：悔一步 + 倍速 + 齿轮。齿轮点开是向上展开的快捷面板（倍速、声音、悔棋、手册、回首页），
 *  完整设置在“⚙ 设置”里（分页的设置面板，settings/Settings.tsx） */
function Hud({ undo, onManual, leave }: { undo?: () => void; onManual: () => void; leave: Leave }) {
  const [open, setOpen] = useState(false);
  // 快捷菜单开着时 Esc 先合上它（不传给对局：否则会把底下的托盘收起来）
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // 停在与你有关的结算上时，Esc 先是“继续”（交给对局的快捷键处理）
      if (e.key !== 'Escape' || fxHold.peek()) return;
      e.stopImmediatePropagation();
      setOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);
  const [armed, pressUndo] = useUndoConfirm(undo);
  // Ctrl / ⌘ + Z：悔一步（输入框里不抢）
  useEffect(() => {
    if (!undo) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
      const t = (e.target as HTMLElement)?.tagName;
      if (t === 'INPUT' || t === 'TEXTAREA') return;
      e.preventDefault();
      pressUndo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const snd = audioPrefs.value.music || audioPrefs.value.sfx;
  const close = () => setOpen(false);
  // 合上时面板多留一会儿，往齿轮那边翻回去（纸张展开强度 0 时直接消失）
  const closing = useLinger(open, 360);
  return (
    <div class={`hud ${open ? 'open' : ''}`}>
      {open && <div class="hud-scrim" onClick={close} />}
      {(open || closing) && (
        <div class={`hud-panel ${open ? '' : 'lux-out'}`} role="menu" aria-hidden={open ? undefined : 'true'}>
          <h4 class="hs-title">快捷</h4>
          <SetRow icon="⏩" label="倍速" hint="动画和 AI 的节奏。♾️ 超级快进：AI 一路快进到需要你决定为止，你自己的动画按 ×3 播放">
            <Seg label="倍速" value={speedIdx()} list={SPEEDS.map((x, i) => [i, x.label, speedHint(i)])} set={setSpeed} />
          </SetRow>
          <SetRow icon={snd ? '🔊' : '🔇'} label="声音" hint="背景音乐和音效（音量在“⚙ 设置 → 声音”里调）">
            <Seg label="声音" value={snd ? 1 : 0} list={[[1, '开'], [0, '关']]} set={(v) => setAudioPrefs({ music: !!v, sfx: !!v, ambient: !!v })} />
          </SetRow>
          <div class="hs-sep" />
          {undo && <button class={`hs-link ${armed ? 'armed' : ''}`} onClick={() => { pressUndo(); if (armed || !prefs.value.undoConfirm) close(); }}><i class="hs-ic"><Icon name="undo" size={18} /></i><span>{armed ? '再点一次确认悔棋' : '悔一步'}</span><small>撤回你刚才的选择</small></button>}
          <button class="hs-link" onClick={() => { close(); lookOpen.value = true; }}><i class="hs-ic">♛</i><span>装扮</span><small>换骰子、立绘、特效、桌面</small></button>
          <button class="hs-link" onClick={() => { onManual(); close(); }}><i class="hs-ic">📖</i><span>手册</span></button>
          <button class="hs-link" onClick={() => { close(); exit(leave); }}><i class="hs-ic">←</i><span>{leave.label}</span>{leave.note && <small>{leave.note}</small>}</button>
          <button class="hs-main" onClick={() => { close(); openSettings(); }}>⚙ 设置<em>›</em></button>
        </div>
      )}
      {undo && <button class={`hud-undo ${armed ? 'armed' : ''}`} title={armed ? '再点一次确认悔棋' : '撤回你刚才的选择（Ctrl / ⌘ + Z）'} onClick={pressUndo}><Icon name="undo" size={22} /><small>{armed ? '确认？' : '悔一步'}</small></button>}
      <button aria-label={`倍速 ${speedLabel()}`} class={`hud-speed ${undo ? '' : 'solo'} ${prefs.value.turbo && prefs.value.speed ? 'turbo' : ''}`} title="倍速：加快动画和 AI 的动作（点一下切换；♾️ 超级快进）" onClick={nextSpeed}>⏩<small>{speedLabel()}</small></button>
      <button class="hud-gear" title="快捷菜单：倍速、声音、悔棋、装扮、手册、设置" aria-label="快捷菜单" aria-expanded={open} onClick={() => setOpen(!open)}>⚙</button>
    </div>
  );
}

/** 血月：白天左上角挂太阳，夜里整张版图压暗、罩一层夜色，右上角升起月亮；昼夜切换时有过场。
 *  level：设置 → 特效 → 昼夜光影的强度（夜色深浅、星星多少） */
function SkyLayer({ night, level }: { night: boolean; level: number }) {
  const first = useRef(true);
  const [flash, setFlash] = useState<null | 'dusk' | 'dawn'>(null);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setFlash(night ? 'dusk' : 'dawn');
    sfx(night ? 'night' : 'dawn');
    const t = setTimeout(() => setFlash(null), 2600);
    return () => clearTimeout(t);
  }, [night]);
  return (
    <div class={`sky ${night ? 'night' : 'day'}`} style={{ '--sky': String(level) } as Record<string, string>}>
      <div class="sky-shade" />
      {night && <div class="sky-stars">{Array.from({ length: Math.round(18 * level) }, (_, i) => <b style={{ left: `${(i * 53) % 97}%`, top: `${(i * 29) % 40}%`, animationDelay: `${(i % 6) * 0.5}s` }} />)}</div>}
      {flash && <div class={`sky-banner ${flash}`}>{flash === 'dusk' ? '🌙 夜幕降临' : '☀ 天亮了'}<small>{flash === 'dusk' ? '敌人的攻击点数 +1' : '敌人的攻击点数 −1'}</small></div>}
    </div>
  );
}
