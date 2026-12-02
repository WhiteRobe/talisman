import { useEffect, useRef, useState } from 'preact/hooks';
import { CARD, CHARACTER, DRACONIC_LORDS, SPACE, TOWER_TOP } from '../../data';
import type { GameState, LogEntry } from '../../engine/types';
import type { GameView } from '../../engine/view';
import { alive, spaceAt } from '../../engine/stats';
import { SEAT_COLORS } from '../art';
import { go, prefs, setPrefs } from '../store';
import { BoardMap, CORNERS, ROTATABLE, boardGeometry, boardOf, panoOf, type BoardId } from './BoardMap';
import { CardView, CharacterCard } from './CardView';
import { DIE, DecisionPanel, DecisionWheel, FIGURES, LogPanel, PlayerCard, PlayerMini, hoverCard } from './Panels';
import { DiceThrow } from './Dice3D';
import { camBase, camFollow, camFrom, useAnimatedCam, type Cam, type CamLock } from './camera';
import { FIGHT_T, FightFx } from './FightFx';
import type { GameSession } from './session';
import { setMusicTrack, sfx, type Sfx, type Track } from '../audio';
import { AudioControls } from './AudioMenu';
import { audioPrefs } from '../audio';
import { REG } from '../../engine/registry';
import { ManualModal } from './Manual';
import { nextTip } from '../tutorial';
import { Summary } from './Summary';
import { heraldFor, type Herald } from './explain';
import { pushVfx } from './vfx/bus';
import { AskSettings, RespBar, SkipNote, answered, askOpen, useAutoResponder } from './respond';

/** 动画队列里的一项 */
type Fx = { kind: 'dice'; e: LogEntry } | { kind: 'card'; e: LogEntry } | { kind: 'fight'; e: LogEntry };

/** 背景音乐跟着镜头：正在行动的角色在哪个区域就放哪首（他阵亡时跟着你）；血月的夜里外域换成夜曲 */
function trackFor(v: GameView): Track {
  if (v.phase === 'over') return 'menu';
  const act = v.players[v.active];
  const me = v.me !== null ? v.players[v.me] : null;
  const p = act && alive(act) ? act : me && alive(me) ? me : null;
  if (!p) return 'outer';
  const region = SPACE[p.space]?.region;
  if (p.space === 'crown' || p.space === 'i4' || p.space === TOWER_TOP) return 'crown';
  if (region === 'inner' || region === 'crown') return 'inner';
  if (region === 'rat_lair' || region === 'wraith_domain') return 'deep';
  if (region === 'dungeon') return 'dungeon';
  if (region === 'city') return 'city';
  if (region === 'highland') return 'highland';
  if (region === 'woodland') return 'woodland';
  if (v.ext.night) return 'night';
  if (region === 'middle') return 'middle';
  return 'outer';
}

/** 日志 → 音效（同一批里每种只响一次） */
function soundsFor(entries: LogEntry[], me: number | null): Sfx[] {
  const out = new Set<Sfx>();
  for (const e of entries) {
    const t = e.t;
    const c = e.card ? CARD[e.card] : undefined;
    if (e.fight) out.add('clash');
    else if (e.kind === 'card' && t.includes('施放')) out.add('spell');
    else if (t.includes('变成了蟾蜍')) out.add('toad');
    else if (t.includes('阵亡')) out.add('death');
    else if (t.includes('穿过威能之门') || t.includes('传送')) out.add('portal');
    else if (t.includes('施放谕令术')) out.add('thunder');
    else if (/龙怒|龙袭|龙王|巨龙/.test(t) || (c?.type === 'enemy' && c.sub === 'dragon')) out.add('roar');
    else if (t.includes('狼人') || t.includes('狼化')) out.add('howl');
    else if (/着火|起火|焚毁|火域|熔岩/.test(t)) out.add('fire');
    else if (t.includes('预兆')) out.add('bell');
    else if (/诅咒|受诅咒/.test(t)) out.add('curse');
    else if (c?.type === 'enemy') out.add('growl');
    else if (c?.type === 'event' || /回避|躲开|逃离/.test(t)) out.add('whoosh');
    else if (e.kind === 'loss' && t.includes('生命')) out.add('hit');
    else if (e.kind === 'loss' && /力量|技巧|命运/.test(t)) out.add('curse');
    else if (e.kind === 'gain' && t.includes('金币')) out.add('coin');
    else if (e.kind === 'gain' && (t.includes('生命') || t.includes('治疗'))) out.add('heal');
    else if (e.kind === 'gain' && /力量|技巧/.test(t)) out.add('chime');
    else if (e.kind === 'gain') out.add('gain');
    else if (e.kind === 'card') out.add('card');
    else if (e.kind === 'move') out.add('step');
    else if (e.kind === 'end') out.add(e.seat === me || me === null ? 'victory' : 'defeat');
  }
  return [...out].slice(0, 3);
}

const TIPS_KEY = 'tl.tips.v1';

/** extra：右栏顶部的附加内容；top：中间一栏顶部的状态条（在线对局的连接状态、倒计时） */
export function Board({ session, extra, top }: { session: GameSession; extra?: preact.ComponentChildren; top?: preact.ComponentChildren }) {
  const view = session.view.value;
  const log = session.log.value;
  const [hover, setHover] = useState<string | null>(null);
  const [mark, setMark] = useState<string | null>(null);
  const [peek, setPeek] = useState<{ card?: string; char?: string; space?: string } | null>(null);
  const [fx, setFx] = useState<Fx | null>(null);
  const [manual, setManual] = useState<string | null>(null);
  // 新手引导：看过的提示记在本地，以后的对局不再重复
  const [tipsSeen, setTipsSeen] = useState(() => new Set<string>(JSON.parse(localStorage.getItem(TIPS_KEY) || '[]') as string[]));
  const queue = useRef<Fx[]>([]);
  const seen = useRef(-1);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [sideTab, setSideTab] = useState<'log' | 'state' | 'players'>('log');
  // 关键事件的醒目提示（获得护符、阵亡、变蟾蜍、登上王冠、结局揭晓）：排队一条条亮出
  const [herald, setHerald] = useState<(Herald & { id: number }) | null>(null);
  const heralds = useRef<(Herald & { id: number })[]>([]);
  const heraldTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const heraldSeq = useRef(0);
  const fxBusy = useRef(false);
  // 对局总结：结束后稍等片刻再弹出（让最后的动画放完）；可以收起看棋盘，再点开
  const [sumOpen, setSumOpen] = useState(false);
  const [boardTab, setBoardTab] = useState<BoardId>('main');
  const [dockMin, setDockMin] = useState(false);
  // 版图区域的实际宽高比：镜头按它取景，版图铺满中间一栏
  const wrapRef = useRef<HTMLDivElement>(null);
  const [aspect, setAspect] = useState(1.5);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => { const b = el.getBoundingClientRect(); if (b.width && b.height) setAspect(b.width / b.height); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [!!view]);
  // 响应类询问按设置自动应答（这一步不渲染托盘）
  const auto = useAutoResponder(session, view);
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
    const fresh = log.slice(seen.current);
    seen.current = log.length;
    pushVfx(fresh);
    for (const s of soundsFor(fresh, view?.me ?? null)) sfx(s);
    const names = view?.players.map((p) => p.name) ?? [];
    for (const e of fresh) {
      const h = heraldFor(e, names);
      if (h) heralds.current.push({ ...h, id: ++heraldSeq.current });
    }
    if (heralds.current.length > 4) heralds.current = heralds.current.slice(-4);
    // 动画关闭时直接亮出提示；否则等排进动画队列之后再判断（有动画就等它放完）
    if (!prefs.value.speed) {
      if (!herald && heralds.current.length) nextHerald();
      return;
    }
    for (const e of fresh) {
      if (e.fight) queue.current.push({ kind: 'fight', e });
      else if (e.dice && e.kind === 'roll') queue.current.push({ kind: 'dice', e });
      else if (e.kind === 'card' && e.card && CARD[e.card]) queue.current.push({ kind: 'card', e });
    }
    if (queue.current.length > 6) queue.current = queue.current.slice(-6);
    if (!fx) next();
    if (!herald && heralds.current.length) nextHerald();
  }, [log.length]);

  const next = () => {
    clearTimeout(timer.current);
    const f = queue.current.shift() ?? null;
    setFx(f);
    fxBusy.current = !!f;
    if (!f) return;
    if (f.kind === 'dice') sfx('dice');
    else if (f.kind === 'card') sfx('card');
    const sp = prefs.value.speed;
    if (f.kind === 'fight') {
      setTimeout(() => sfx('impact'), FIGHT_T.clash * sp);
      setTimeout(() => sfx('dice'), FIGHT_T.dice * sp);
      setTimeout(() => sfx(f.e.fight!.result === 'win' ? 'win' : f.e.fight!.result === 'tie' ? 'tie' : 'hit'), FIGHT_T.result * sp);
    }
    timer.current = setTimeout(next, (f.kind === 'fight' ? FIGHT_T.end : f.kind === 'dice' ? 1500 : 1100) * sp);
  };

  const nextHerald = () => {
    clearTimeout(heraldTimer.current);
    // 战斗 / 掷骰动画还在放：等它放完再亮出提示，免得叠在一起
    if (fxBusy.current && heralds.current.length) {
      setHerald(null);
      heraldTimer.current = setTimeout(nextHerald, 300);
      return;
    }
    const h = heralds.current.shift() ?? null;
    setHerald(h);
    // 后面还排着别的提示时放快一点，免得拖
    if (h) heraldTimer.current = setTimeout(nextHerald, heralds.current.length ? 1800 : 2800);
  };

  useEffect(() => () => {
    clearTimeout(timer.current);
    clearTimeout(heraldTimer.current);
    setMusicTrack('menu');
  }, []);

  const over = view?.phase === 'over';
  useEffect(() => {
    if (!over) return setSumOpen(false);
    const t = setTimeout(() => setSumOpen(true), 1600 * (prefs.value.speed || 0.3));
    return () => clearTimeout(t);
  }, [over]);

  const track = view ? trackFor(view) : 'menu';
  useEffect(() => setMusicTrack(track), [track]);

  const myTurn = !!view?.decision;
  // 轮到的角色在哪块版图、或要选的格子在哪块版图，就切到哪块
  const focusSpaces = view?.decision?.spaces?.length ? view.decision.spaces : view ? [view.players[view.active]?.space] : [];
  const boards = new Set(focusSpaces.map((x) => panoOf(boardOf(x), view?.options.packs ?? [])));
  const want = boards.size === 1 ? [...boards][0] : null;
  useEffect(() => {
    if (anyBoard && want) setBoardTab(want);
  }, [want, view?.active, view?.decision?.prompt]);
  // 每来一个新选择，轮盘重新展开
  useEffect(() => setDockMin(false), [view?.decision?.prompt, view?.seq]);
  useEffect(() => {
    if (view?.decision && view.decision.tag === 'turnMenu') sfx('turn');
  }, [view?.decision?.prompt, view?.seq]);

  // 快捷键：1–9 选择选项，空格选第一个，Esc 关闭弹窗 / 收起总结 / 收起托盘，L 开关日志，? 打开快捷键说明
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        if (peek || manual) {
          setPeek(null);
          setManual(null);
        } else if (sumOpen) setSumOpen(false);
        else setDockMin(true);
        return;
      }
      if (e.key === 'l' || e.key === 'L') {
        const closed = !!prefs.value.logClosed;
        if (closed || sideTab !== 'log') {
          setSideTab('log');
          setPrefs({ logClosed: false });
        } else setPrefs({ logClosed: true });
        return;
      }
      if (e.key === '?' || e.key === 'h' || e.key === 'H') {
        setManual(manual ? null : 'keys');
        return;
      }
      const d = session.view.value?.decision;
      if (!d || peek || manual) return;
      const n = e.key === ' ' ? 1 : Number(e.key);
      if (n >= 1 && n <= d.options.length) {
        e.preventDefault();
        pick(d.options[n - 1].v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [session, peek, manual, sumOpen, sideTab]);

  if (!view) return <div class="hero"><div class="empty-hint">加载中…</div></div>;
  const names = view.players.map((p) => p.name);
  const d = view.decision;

  // 操作面板贴在版图下沿（选角色那种大面板仍放在右栏）
  const docked = !!d && d.tag !== 'pickChar' && !auto;
  // 右栏收起时只留一条竖边；要在右栏做选择（选角色）时强制展开
  const sideClosed = !!prefs.value.logClosed && !(d && !docked);
  const compact = prefs.value.compactPlayers !== false;
  const active = view.players[view.active];
  const shownBoard: BoardId = anyBoard ? boardTab : 'main';
  const rot = ((prefs.value.rot?.[shownBoard] ?? 0) % 4 + 4) % 4;
  const setRot = (r: number) => setPrefs({ rot: { ...prefs.value.rot, [shownBoard]: ((r % 4) + 4) % 4 } });
  const geo = boardGeometry(shownBoard, rot, view.options.packs, !!view.ext.dragonChallenge);
  const pano = CORNERS.some((b) => view.options.packs.includes(b));

  // 镜头对准正在操作的角色，连同他能选的格子
  const aiPeek = session.ai?.value ?? null;
  const focus = [...new Set([...(active && alive(active) ? [active.space] : []), ...(d?.spaces ?? []), ...(aiPeek?.spaces ?? [])])].map((id) => geo.rects[id]).filter(Boolean);

  const onSpace = (id: string) => {
    if (d && (d.tag === 'move' || d.tag === 'target')) {
      const o = d.options.find((x) => x.v === id) ?? (id === 'm0' ? d.options.find((x) => x.v === 'portal') : undefined);
      if (o) return pick(o.v);
    }
    setPeek({ space: id });
  };

  const winner = view.winner != null ? view.players[view.winner] : null;
  const tip = prefs.value.tutorial !== false && view.phase !== 'over' ? nextTip(view, tipsSeen) : null;
  const dismissTip = (id: string) => {
    const n = new Set(tipsSeen).add(id);
    localStorage.setItem(TIPS_KEY, JSON.stringify([...n]));
    setTipsSeen(n);
  };
  return (
    <div class={`game ${sideClosed ? 'side-closed' : ''} ${compact ? 'compact' : ''}`}>
      <aside class="g-left">
        <div class="g-left-head">
          <button class="back-btn" title="回到首页（单机对局会自动存档）" onClick={() => go('/')}>←</button>
          <span class="g-round">第 <b>{view.round}</b> 轮</span>
          {view.crownReached && <span class="flag bad" title="有人登上了王冠：现在死了就直接出局">👑</span>}
          <button class="pm-toggle" title="快捷键与日志说明（?）" onClick={() => setManual('keys')}>?</button>
          <button class="pm-toggle" title={compact ? '展开成完整角色卡' : '收成紧凑角色条，给版图更多空间'} onClick={() => setPrefs({ compactPlayers: !compact })}>{compact ? '▦' : '▤'}</button>
        </div>
        {view.players.map((p) => compact
          ? <PlayerMini key={p.seat} p={p} view={view} onCard={(id) => setPeek({ card: id })} onChar={(id) => setPeek({ char: id })} />
          : <PlayerCard key={p.seat} p={p} view={view} onCard={(id) => setPeek({ card: id })} onChar={(id) => setPeek({ char: id })} />)}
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
                <button class={`bm ${boardTab === b ? 'on' : ''}`} title={b === 'main' ? '看整张拼好的版图' : `单独放大看${name}`} onClick={() => setBoardTab(b)}>
                  <span>{name}</span>{n > 0 && <i>{n}</i>}
                </button>
              );
            })}
            {view.options.packs.includes('blood_moon') && (
              <div class={`bm-sky ${view.ext.night ? 'night' : 'day'}`} title={view.ext.night ? '夜晚：怪物的攻击 +1' : '白天：怪物的攻击 −1'}>
                <div class="sky-sun"><i /></div>
                <div class="sky-moon"><i /></div>
                <b>{view.ext.night ? '夜' : '昼'}</b>
              </div>
            )}
          </nav>
          {active && view.phase === 'play' && (
            <div key={`${active.seat}-${myTurn}`} class={`turn-banner ${myTurn ? 'mine' : ''}`}>
              {/* 别人回合里问到你（响应、被攻击时重掷……）：写清楚是谁的回合 */}
              <i class="tb-dot" style={{ background: SEAT_COLORS[active.seat], color: SEAT_COLORS[active.seat] }} />{myTurn && active.seat === view.me ? '轮到你了' : `${active.name}${active.char ? '（' + CHARACTER[active.char].name + '）' : ''} 的回合${myTurn ? ' · 等你回应' : ''}`}
            </div>
          )}
          {herald && (
            <div key={herald.id} class={`herald h-${herald.tone}`} style={herald.seat !== undefined ? { '--seat': SEAT_COLORS[herald.seat] } as Record<string, string> : undefined} onClick={nextHerald} title="点击跳过">
              <i class="hd-icon">{herald.icon}</i>
              <div class="hd-text"><b>{herald.title}</b>{herald.sub && <small>{herald.sub}</small>}</div>
            </div>
          )}
          {tip && (
            <div class="coach" key={tip.id}>
              <h3>{tip.title}</h3>
              <p>{tip.text}</p>
              {tip.list && <ul class="coach-list">{tip.list(view).map((x) => <li><b>{x.title}</b>：{x.text}</li>)}</ul>}
              <div class="coach-btns">
                <button class="btn primary" onClick={() => dismissTip(tip.id)}>知道了</button>
                {tip.manual && <button class="btn" onClick={() => setManual(tip.manual!)}>📖 详细</button>}
                <button class="off" title="之后可以在顶栏重新打开" onClick={() => setPrefs({ tutorial: false })}>关闭引导</button>
              </div>
            </div>
          )}
          <CamView geo={geo} focus={focus} aspect={aspect} camKey={`${shownBoard}:${rot}`} extra={ROTATABLE.includes(shownBoard) && <button title="顺时针旋转版图 90°" onClick={() => setRot(rot + 1)}>⟳</button>}>
            {(cam, setLock) => <>
              <BoardMap view={view} onSpace={onSpace} hover={hover} setHover={setHover} mark={mark ?? (aiPeek && aiPeek.pick !== null ? aiPeek.options[aiPeek.pick]?.v ?? null : null)} board={shownBoard} rot={rot} onBoard={anyBoard ? setBoardTab : undefined} cam={cam} onUserCam={setLock} />
            {fx && <FxLayer fx={fx} names={names} onClick={next} from={(() => {
              // 骰子从掷骰角色的棋子位置抛出（不在当前版图上就从下沿中间抛）
              const p = fx.e.seat !== undefined ? view.players[fx.e.seat] : null;
              const r = p ? geo.rects[p.space] : undefined;
              if (!r) return [50, 92] as [number, number];
              const x = (((r[0] + r[2]) / 2 - cam.x) / cam.w) * 100, y = (((r[1] + r[3]) / 2 - cam.y) / cam.h) * 100;
              return x < 0 || x > 100 || y < 0 || y > 100 ? [50, 92] as [number, number] : [x, y] as [number, number];
            })()} />}
            </>}
          </CamView>
          {view.options.packs.includes('blood_moon') && <SkyLayer night={!!view.ext.night} />}
          <SkipNote onOpen={() => (askOpen.value = true)} />
          {!d && aiPeek && aiPeek.options.length <= 24 && view.phase === 'play' && (
            <DecisionWheel key={'ai' + aiPeek.prompt + aiPeek.seat} view={view} choose={() => {}} open setOpen={() => {}} onCard={(id) => setPeek({ card: id })}
              peek={aiPeek} who={view.players[aiPeek.seat]?.name} color={SEAT_COLORS[aiPeek.seat]} />
          )}
          {docked && (d!.options.length <= 24
            ? <DecisionWheel key={d!.prompt + view.seq} view={view} choose={pick} onHoverOpt={setMark} hoverSpace={hover} open={!dockMin} setOpen={(v) => setDockMin(!v)} onCard={(id) => setPeek({ card: id })}
              extra={d!.resp && <RespBar view={view} d={d!} ahead={session.kind === 'offline' ? ahead : undefined} choose={(v, m) => session.choose(v, m)} onCard={(id) => setPeek({ card: id })} />} />
            : <div class={`dock ${dockMin ? 'min' : ''}`}>
              <button class="dock-toggle" title={dockMin ? '展开操作面板' : '收起操作面板，看清版图'} onClick={() => setDockMin(!dockMin)}>{dockMin ? '▲ 展开' : '▼ 收起'}</button>
              {dockMin
                ? <div class="dock-mini" onClick={() => setDockMin(false)}>{d!.prompt}</div>
                : <DecisionPanel view={view} choose={pick} names={names} onHoverOpt={setMark} hoverSpace={hover} />}
            </div>)}
        </div>
      </main>
      <aside class="g-right">
        {extra && <div class="g-extra">{extra}</div>}
        {!docked && !auto && <DecisionPanel view={view} choose={pick} names={names} onHoverOpt={setMark} hoverSpace={hover} />}
        <div class="side-tabs">
          <button class={sideTab === 'log' ? 'on' : ''} title="冒险日志" onClick={() => { setSideTab('log'); setPrefs({ logClosed: false }); }}>📜<span> 日志</span></button>
          <button class={sideTab === 'state' ? 'on' : ''} title="牌堆、昼夜、预兆、巨龙等全局状态" onClick={() => { setSideTab('state'); setPrefs({ logClosed: false }); }}>🧭<span> 局势</span></button>
          <button class={`mobile-only ${sideTab === 'players' ? 'on' : ''}`} onClick={() => setSideTab('players')}>👥<span> 角色</span></button>
          <button class="side-fold" title={sideClosed ? '展开右栏' : '收起右栏，给版图更多空间'} onClick={() => setPrefs({ logClosed: !prefs.value.logClosed })}>{sideClosed ? '⟨' : '⟩'}</button>
        </div>
        {!sideClosed && sideTab === 'log' && <LogPanel log={log} players={view.players} me={view.me} onCard={(id) => setPeek({ card: id })} />}
        {!sideClosed && sideTab === 'state' && <StatePanel view={view} onCard={(id) => setPeek({ card: id })} />}
        {!sideClosed && sideTab === 'players' && <div class="mobile-players show">
          {view.players.map((p) => <PlayerCard key={p.seat} p={p} view={view} onCard={(id) => setPeek({ card: id })} onChar={(id) => setPeek({ char: id })} />)}
        </div>}
      </aside>
      <Hud undo={session.undo && view.phase === 'play' ? () => session.undo!() : undefined} onManual={() => setManual('goal')} />
      {/* 对局总结放在卡牌预览、手册、悬停卡片之前，让它们能叠在总结上面 */}
      {view.phase === 'over' && sumOpen && (
        <Summary view={view} log={log} onClose={() => setSumOpen(false)} onHome={() => go('/')}
          onReplay={session.replay ? () => session.replay!() : undefined} onRematch={session.rematch ? () => session.rematch!() : undefined} />
      )}
      {view.phase === 'over' && !sumOpen && (
        <button class="sum-reopen" onClick={() => setSumOpen(true)}>♛ {winner ? `${winner.name} 获胜` : '对局结束'} · 查看总结</button>
      )}
      {peek && (
        <div class="modal" onClick={() => setPeek(null)}>
          <div class="modal-card" onClick={(e) => e.stopPropagation()}>
            {peek.card && <CardView id={peek.card} size="lg" />}
            {peek.char && <CharacterCard id={peek.char} />}
            {peek.space && <SpaceDetail id={peek.space} view={view} onCard={(id) => setPeek({ card: id })} />}
          </div>
        </div>
      )}
      <HoverCard />
      {manual && <ManualModal packs={view.options.packs} start={manual} onClose={() => setManual(null)} />}
    </div>
  );
}

/** 格子详情：格子文字、格上的全部牌、在这里的角色 */
function SpaceDetail({ id, view, onCard }: { id: string; view: GameView; onCard: (id: string) => void }) {
  // 地形牌 / 大灾变版图 / 覆盖板改写后的格子
  const sp = spaceAt(view as unknown as GameState, id);
  const st = view.spaces[id];
  const here = view.players.filter((p) => alive(p) && p.space === id);
  return (
    <div class="space-detail">
      <h2>{sp.name}</h2>
      <p class="sd-text">{sp.text}</p>
      {here.length > 0 && <p>在这里：{here.map((p) => <b style={{ color: SEAT_COLORS[p.seat] }}>{p.name} </b>)}</p>}
      {st.gold > 0 && <p>格上金币：{st.gold}</p>}
      {st.cards.length > 0 && (
        <div class="sd-cards">
          {st.cards.map((c) => (c.id === 'hex'
            ? <div class="flag bad">妖咒（还剩 {c.n} 轮）</div>
            : <div onClick={() => onCard(c.id)}><CardView id={c.id} size="sm" extra={c.n !== undefined ? `剩余 ${c.n}` : undefined} /></div>))}
        </div>
      )}
    </div>
  );
}

function FxLayer({ fx, names, onClick, from }: { fx: Fx; names: string[]; onClick: () => void; from: [number, number] }) {
  const e = fx.e;
  const who = e.seat !== undefined ? names[e.seat] : '';
  const color = e.seat !== undefined ? SEAT_COLORS[e.seat] : '#fff';
  return (
    <div class="fx" onClick={onClick}>
      {fx.kind === 'dice' && (
        <DiceThrow key={fx.e.t + String(fx.e.dice)} dice={e.dice!} from={from} color={color} label={`${who} ${e.t.replace(/^.*?掷骰/, '掷骰')}`} />
      )}
      {fx.kind === 'card' && (
        <div class="fx-box fx-card">
          <div class="fx-who" style={{ color }}>{e.t}</div>
          <CardView id={e.card!} size="md" />
        </div>
      )}
      {fx.kind === 'fight' && (() => {
        // 对决角色时，右边也用那名角色的座位颜色
        const seatA = names.indexOf(e.fight!.a.name);
        const seatB = names.indexOf(e.fight!.b.name);
        return <FightFx key={e.t + e.fight!.a.total + e.fight!.b.total} f={e.fight!} text={e.t} colorA={seatA >= 0 ? SEAT_COLORS[seatA] : color} colorB={seatB >= 0 ? SEAT_COLORS[seatB] : undefined} k={prefs.value.speed} />;
      })()}
    </div>
  );
}

/** 悬停预览的卡面（跟着鼠标，贴边时换到另一侧） */
function HoverCard() {
  const h = hoverCard.value;
  if (!h) return null;
  const w = h.char ? 320 : 250;
  const left = h.x + 18 + w > window.innerWidth ? h.x - w - 14 : h.x + 18;
  const top = Math.max(8, Math.min(h.y - 60, window.innerHeight - (h.char ? 640 : 420)));
  if (h.list) {
    const lw = Math.min(4, Math.max(1, h.list.length)) * 104 + 24;
    return <div class="hover-card hc-list" style={{ left: `${Math.min(h.x + 16, window.innerWidth - lw - 8)}px`, top: `${Math.max(8, Math.min(h.y + 14, window.innerHeight - 260))}px`, width: `${lw}px` }}>
      <b>{h.title}</b>
      {h.list.length ? <div class="hc-grid">{h.list.map((id) => <CardView id={id} size="sm" />)}</div> : <p>空的</p>}
    </div>;
  }
  if (h.tip) {
    return <div class="hover-card hc-tip" style={{ left: `${Math.min(h.x + 16, window.innerWidth - 370)}px`, top: `${Math.max(8, Math.min(h.y + 14, window.innerHeight - 240))}px` }}>{h.tip}</div>;
  }
  if (h.figure) {
    const f = FIGURES[h.id];
    return <div class="hover-card hc-space" style={{ left: `${Math.min(left, window.innerWidth - 280)}px`, top: `${Math.max(8, Math.min(h.y - 20, window.innerHeight - 220))}px` }}><b>{f?.icon} {f?.name}</b><p>{f?.text}</p></div>;
  }
  if (h.space) {
    const sp = SPACE[h.id];
    return <div class="hover-card hc-space" style={{ left: `${Math.min(left, window.innerWidth - 280)}px`, top: `${Math.max(8, Math.min(h.y - 20, window.innerHeight - 220))}px` }}><b>📍 {sp?.name}</b><p>{sp?.text}</p></div>;
  }
  return <div class={`hover-card ${h.char ? 'hc-char' : ''}`} style={{ left: `${left}px`, top: `${top}px` }}>{h.char ? <CharacterCard id={h.id} /> : <CardView id={h.id} size="md" />}</div>;
}

type Geo = ReturnType<typeof boardGeometry>;
/** 版图镜头：跟随正在操作的角色，或锁定在玩家自己调好的位置（滚轮缩放、拖动平移） */
function CamView({ geo, focus, aspect, camKey, extra, children }: {
  geo: Geo;
  aspect: number;
  focus: [number, number, number, number][];
  camKey: string;
  extra?: preact.ComponentChildren;
  children: (cam: Cam, setLock: (l: CamLock) => void) => preact.ComponentChildren;
}) {
  const userCam = useRef(false);
  const camMode = prefs.value.camMode ?? 'follow';
  const lock = prefs.value.cams?.[camKey];
  const target = camMode === 'lock'
    ? camFrom(geo.w, geo.h, lock?.z ?? 1, lock?.cx ?? geo.w / 2, lock?.cy ?? geo.h / 2, aspect)
    : camFollow(geo.w, geo.h, focus, aspect);
  const instant = userCam.current;
  userCam.current = false;
  const cam = useAnimatedCam(target, instant);
  const setLock = (l: CamLock, fromUser = true) => {
    userCam.current = fromUser;
    setPrefs({ camMode: 'lock', cams: { ...prefs.value.cams, [camKey]: l } });
  };
  const cur = (): CamLock => ({ z: camBase(geo.w, geo.h, cam.w / cam.h)[0] / cam.w, cx: cam.x + cam.w / 2, cy: cam.y + cam.h / 2 });
  return (
    <>
      <div class="cam-bar">
        <button class={`cam-mode ${camMode}`} title={camMode === 'follow' ? '跟随：自动对准正在操作的角色。点一下锁定当前视角' : '锁定：视角固定，滚轮缩放、拖动平移。点一下改回跟随'}
          onClick={() => (camMode === 'follow' ? setLock(cur(), false) : setPrefs({ camMode: 'follow' }))}>
          {camMode === 'follow' ? '🎯 跟随' : '🔒 锁定'}
        </button>
        <button title="放大（也可以用滚轮）" onClick={() => setLock({ ...cur(), z: cur().z * 1.3 }, false)}>＋</button>
        <button title="缩小" onClick={() => setLock({ ...cur(), z: cur().z / 1.3 }, false)}>－</button>
        <button title="看整张版图" onClick={() => setLock({ z: 1, cx: geo.w / 2, cy: geo.h / 2 }, false)}>⤢</button>
        {extra}
      </div>
      {children(cam, setLock)}
    </>
  );
}

/** 右栏“局势”：牌堆剩余、昼夜、预兆、巨龙、结局等全局状态 */
function StatePanel({ view, onCard }: { view: GameView; onCard: (id: string) => void }) {
  const packs = view.options.packs;
  const decks: [string, number | undefined][] = [
    ['冒险牌', view.advCount], ['法术', view.spellCount], ['护符', view.deckCounts.ctalisman ?? view.talismans],
    ...(['city', 'dungeon', 'highland', 'woodland', 'harbinger', 'nether', 'denizen'] as const)
      .filter((k) => view.deckCounts[k] !== undefined)
      .map((k): [string, number] => [({ city: '城市牌', dungeon: '地下城牌', highland: '高地牌', woodland: '林地牌', harbinger: '先驱者牌', nether: '冥界牌', denizen: '居民牌' } as Record<string, string>)[k], view.deckCounts[k]]),
  ];
  const om = (view.ext.omens as string[] | undefined) ?? [];
  const ls = (view.ext.lordScales as Record<string, number> | undefined) ?? {};
  const lives = (view.ext.lordLives as Record<string, number> | undefined) ?? {};
  const king = view.ext.dragonKing as string | undefined;
  const lunar = (view.ext.lunar as string[] | undefined) ?? [];
  return (
    <div class="state-panel">
      <section>
        <h4>第 {view.round} 轮 · 牌堆还剩</h4>
        <div class="deck-grid">{decks.map(([n, v]) => <div class="deck-tile"><b>{v ?? 0}</b><small>{n}</small></div>)}</div>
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
          {packs.includes('blood_moon') && <div class={`st-row ${view.ext.night ? 'bad' : ''}`}>{view.ext.night ? '🌙 夜晚：怪的攻击 +1' : '☀ 白天：怪的攻击 −1'}</div>}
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
            <div class={`lord ${l.id === king ? 'king' : ''}`} onClick={() => onCard(l.card)} title={`力量 ${l.str} · 技巧 ${l.craft} · 龙怒：${l.rage}`}>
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

/** 倍速：prefs.speed 是动画 / AI 等待时间的倍数，越小越快，0 = 关闭动画 */
const SPEEDS: [number, string][] = [[1, '×1'], [0.67, '×1.5'], [0.5, '×2'], [0.33, '×3'], [0, '关']];
const nextSpeed = (sp: number) => SPEEDS[(SPEEDS.findIndex((x) => Math.abs(x[0] - sp) < 0.01) + 1) % SPEEDS.length][0];
const speedLabel = (sp: number) => SPEEDS.find((x) => Math.abs(x[0] - sp) < 0.01)?.[1] ?? '×1';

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
const AMBIENT_LABEL = { full: '开', lite: '简', off: '关' } as const;
/** 右下角：悔一步 + 齿轮（点开是一圈轮盘：返回、手册、引导、动画、声音） */
function Hud({ undo, onManual }: { undo?: () => void; onManual: () => void }) {
  const [open, setOpen] = useState(false);
  const [audio, setAudio] = useState(false);
  // 询问设置：也能从“已自动跳过”的提示直接打开
  const ask = askOpen.value;
  const setAsk = (v: boolean) => (askOpen.value = v);
  const sp = prefs.value.speed;
  const tut = prefs.value.tutorial !== false;
  const amb = prefs.value.ambient ?? 'full';
  const items: { icon: string; label: string; on?: boolean; act: () => void }[] = [
    { icon: '←', label: '回首页', act: () => go('/') },
    { icon: '📖', label: '手册', act: () => { onManual(); setOpen(false); } },
    { icon: '💡', label: tut ? '引导：开' : '引导：关', on: tut, act: () => setPrefs({ tutorial: !tut }) },
    { icon: '✨', label: `环境特效：${AMBIENT_LABEL[amb]}`, on: amb !== 'off', act: () => setPrefs({ ambient: amb === 'full' ? 'lite' : amb === 'lite' ? 'off' : 'full' }) },
    { icon: '⏩', label: `倍速 ${speedLabel(sp)}`, on: sp > 0 && sp < 1, act: () => setPrefs({ speed: nextSpeed(sp) }) },
    { icon: audioPrefs.value.music || audioPrefs.value.sfx ? '🔊' : '🔇', label: '声音', on: audio, act: () => { setAudio(!audio); setAsk(false); } },
    { icon: '🔔', label: '询问', on: ask, act: () => { setAsk(!ask); setAudio(false); } },
  ];
  // 按钮多了就把那一圈放大，免得挤在一起
  const hudR = Math.round(118 * Math.max(1, (items.length - 1) / 5));
  return (
    <div class={`hud ${open || ask ? 'open' : ''}`}>
      {(open || ask) && <div class="hud-scrim" onClick={() => { setOpen(false); setAudio(false); setAsk(false); }} />}
      {items.map((it, i) => {
        // 从正左（180°）到正上（270°）铺成四分之一圈
        const a = Math.PI * (1 + (i / (items.length - 1)) * 0.5);
        return (
          <button class={`hud-item ${it.on ? 'on' : ''}`} title={it.label} style={{ '--x': `${Math.cos(a) * hudR}px`, '--y': `${Math.sin(a) * hudR}px`, transitionDelay: open ? `${i * 30}ms` : '0ms' } as Record<string, string>} onClick={it.act} tabIndex={open ? 0 : -1}>
            <span>{it.icon}</span><small>{it.label}</small>
          </button>
        );
      })}
      {open && audio && <div class="hud-audio"><AudioControls /></div>}
      {ask && <div class="hud-audio hud-ask"><AskSettings /></div>}
      {undo && <button class="hud-undo" title="撤回你刚才的选择" onClick={undo}>↶<small>悔一步</small></button>}
      <button class={`hud-speed ${undo ? '' : 'solo'}`} title="倍速：加快动画和 AI 的动作（点一下切换）" onClick={() => setPrefs({ speed: nextSpeed(sp) })}>⏩<small>{speedLabel(sp)}</small></button>
      <button class="hud-gear" title="设置" onClick={() => { setOpen(!(open || ask)); setAudio(false); setAsk(false); }}>⚙</button>
    </div>
  );
}

/** 血月：白天左上角挂太阳，夜里整张版图压暗、罩一层夜色，右上角升起月亮；昼夜切换时有过场 */
function SkyLayer({ night }: { night: boolean }) {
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
    <div class={`sky ${night ? 'night' : 'day'}`}>
      <div class="sky-shade" />
      {night && <div class="sky-stars">{Array.from({ length: 18 }, (_, i) => <b style={{ left: `${(i * 53) % 97}%`, top: `${(i * 29) % 40}%`, animationDelay: `${(i % 6) * 0.5}s` }} />)}</div>}
      {flash && <div class={`sky-banner ${flash}`}>{flash === 'dusk' ? '🌙 夜幕降临' : '☀ 天亮了'}<small>{flash === 'dusk' ? '怪物的攻击 +1' : '怪物的攻击 −1'}</small></div>}
    </div>
  );
}
