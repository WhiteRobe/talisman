import { useEffect, useRef, useState } from 'preact/hooks';
import { CARD, CHARACTER, DRACONIC_LORDS, SPACE } from '../../data';
import type { GameState, LogEntry } from '../../engine/types';
import type { GameView } from '../../engine/view';
import { alive, spaceAt } from '../../engine/stats';
import { SEAT_COLORS, charArt, hideOnError } from '../art';
import { go, prefs, setPrefs } from '../store';
import { BoardMap, ROTATABLE, boardGeometry, boardOf, type BoardId } from './BoardMap';
import { CardView, CharacterCard } from './CardView';
import { DIE, DecisionPanel, LogPanel, PlayerCard, hoverCard } from './Panels';
import { DiceThrow } from './Dice3D';
import type { GameSession } from './session';
import { setMusicTrack, sfx, type Sfx, type Track } from '../audio';
import { AudioMenu } from './AudioMenu';
import { REG } from '../../engine/registry';

/** 动画队列里的一项 */
type Fx = { kind: 'dice'; e: LogEntry } | { kind: 'card'; e: LogEntry } | { kind: 'fight'; e: LogEntry };

/** 按局势选背景音乐：谁走得最远决定曲目 */
function trackFor(v: GameView): Track {
  const live = v.players.filter(alive);
  if (v.phase === 'over') return 'menu';
  if (live.some((p) => p.space === 'crown' || p.space === 'i4')) return 'crown';
  if (live.some((p) => p.space.startsWith('i'))) return 'inner';
  if (live.some((p) => p.space.startsWith('m'))) return 'middle';
  return 'outer';
}

/** 日志 → 音效（同一批里每种只响一次） */
function soundsFor(entries: LogEntry[], me: number | null): Sfx[] {
  const out = new Set<Sfx>();
  for (const e of entries) {
    const t = e.t;
    if (e.fight) out.add('clash');
    else if (e.kind === 'card' && t.includes('施放')) out.add('spell');
    else if (t.includes('变成了蟾蜍')) out.add('toad');
    else if (t.includes('阵亡')) out.add('death');
    else if (t.includes('穿过威能之门') || t.includes('传送')) out.add('portal');
    else if (t.includes('施放谕令术')) out.add('thunder');
    else if (e.kind === 'loss' && t.includes('生命')) out.add('hit');
    else if (e.kind === 'gain' && t.includes('金币')) out.add('coin');
    else if (e.kind === 'gain' && (t.includes('生命') || t.includes('治疗'))) out.add('heal');
    else if (e.kind === 'gain') out.add('gain');
    else if (e.kind === 'move') out.add('step');
    else if (e.kind === 'end') out.add(e.seat === me || me === null ? 'victory' : 'defeat');
  }
  return [...out].slice(0, 3);
}

const GUIDE_KEY = 'tl.guide.v1';

export function Board({ session, extra }: { session: GameSession; extra?: preact.ComponentChildren }) {
  const view = session.view.value;
  const log = session.log.value;
  const [hover, setHover] = useState<string | null>(null);
  const [mark, setMark] = useState<string | null>(null);
  const [peek, setPeek] = useState<{ card?: string; char?: string; space?: string } | null>(null);
  const [fx, setFx] = useState<Fx | null>(null);
  const [guide, setGuide] = useState(() => !localStorage.getItem(GUIDE_KEY));
  const queue = useRef<Fx[]>([]);
  const seen = useRef(-1);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [tab, setTab] = useState<'log' | 'players'>('log');
  const [boardTab, setBoardTab] = useState<BoardId>('main');
  const [dockMin, setDockMin] = useState(false);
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
    // 复盘往回跳时日志会变短：只重置位置，不播动画
    if (log.length < seen.current) {
      seen.current = log.length;
      return;
    }
    const fresh = log.slice(seen.current);
    seen.current = log.length;
    for (const s of soundsFor(fresh, view?.me ?? null)) sfx(s);
    if (!prefs.value.speed) return;
    for (const e of fresh) {
      if (e.fight) queue.current.push({ kind: 'fight', e });
      else if (e.dice && e.kind === 'roll') queue.current.push({ kind: 'dice', e });
      else if (e.kind === 'card' && e.card && CARD[e.card]) queue.current.push({ kind: 'card', e });
    }
    if (queue.current.length > 6) queue.current = queue.current.slice(-6);
    if (!fx) next();
  }, [log.length]);

  const next = () => {
    clearTimeout(timer.current);
    const f = queue.current.shift() ?? null;
    setFx(f);
    if (!f) return;
    if (f.kind === 'dice') sfx('dice');
    else if (f.kind === 'card') sfx('card');
    else setTimeout(() => sfx(f.e.fight!.result === 'win' ? 'win' : f.e.fight!.result === 'tie' ? 'tie' : 'hit'), 500);
    const sp = prefs.value.speed;
    timer.current = setTimeout(next, (f.kind === 'fight' ? 1600 : f.kind === 'dice' ? 1500 : 1100) * sp);
  };

  useEffect(() => () => {
    clearTimeout(timer.current);
    setMusicTrack('menu');
  }, []);

  const track = view ? trackFor(view) : 'menu';
  useEffect(() => setMusicTrack(track), [track]);

  const myTurn = !!view?.decision;
  // 轮到的角色在哪块版图、或要选的格子在哪块版图，就切到哪块
  const focusSpaces = view?.decision?.spaces?.length ? view.decision.spaces : view ? [view.players[view.active]?.space] : [];
  const boards = new Set(focusSpaces.map(boardOf));
  const want = boards.size === 1 ? [...boards][0] : null;
  useEffect(() => {
    if (anyBoard && want) setBoardTab(want);
  }, [want, view?.active, view?.decision?.prompt]);
  useEffect(() => {
    if (view?.decision && view.decision.tag === 'turnMenu') sfx('turn');
  }, [view?.decision?.prompt, view?.seq]);

  // 快捷键：1–9 选择选项，空格选第一个，Esc 关闭弹窗
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'Escape') {
        setPeek(null);
        return;
      }
      const d = session.view.value?.decision;
      if (!d || peek || guide) return;
      const n = e.key === ' ' ? 1 : Number(e.key);
      if (n >= 1 && n <= d.options.length) {
        e.preventDefault();
        session.choose(d.options[n - 1].v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [session, peek, guide]);

  if (!view) return <div class="hero"><div class="empty-hint">加载中…</div></div>;
  const names = view.players.map((p) => p.name);
  const d = view.decision;

  // 操作面板贴在版图下沿（选角色那种大面板仍放在右栏）
  const docked = !!d && d.tag !== 'pickChar';
  const shownBoard: BoardId = anyBoard ? boardTab : 'main';
  const rot = ((prefs.value.rot?.[shownBoard] ?? 0) % 4 + 4) % 4;
  const setRot = (r: number) => setPrefs({ rot: { ...prefs.value.rot, [shownBoard]: ((r % 4) + 4) % 4 } });
  const geo = boardGeometry(shownBoard, rot);

  const onSpace = (id: string) => {
    if (d && (d.tag === 'move' || d.tag === 'target')) {
      const o = d.options.find((x) => x.v === id) ?? (id === 'm0' ? d.options.find((x) => x.v === 'portal') : undefined);
      if (o) return session.choose(o.v);
    }
    setPeek({ space: id });
  };

  const active = view.players[view.active];
  const winner = view.winner != null ? view.players[view.winner] : null;
  const closeGuide = () => {
    localStorage.setItem(GUIDE_KEY, '1');
    setGuide(false);
  };
  return (
    <div class="game">
      <header class="g-top">
        <button class="btn ghost" onClick={() => go('/')}>← 返回</button>
        <span class="g-round">第 {view.round} 轮 · 冒险牌 {view.advCount} · 法术 {view.spellCount} · 护符 {view.deckCounts.ctalisman ?? view.talismans}{cityOn ? ` · 城市牌 ${view.deckCounts.city ?? 0}` : ''}</span>
        {view.blizzard && <span class="flag bad">暴风雪</span>}
        {view.options.packs.includes('blood_moon') && <span class={`flag ${view.ext.night ? 'bad' : ''}`}>{view.ext.night ? '🌙 夜晚' : '☀ 白天'}</span>}
        {((view.ext.lunar as string[] | undefined) ?? []).map((id) => <span class="flag" title={CARD[id]?.text} onClick={() => setPeek({ card: id })}>{CARD[id]?.name}</span>)}
        {view.options.packs.includes('harbinger') && (() => {
          const om = (view.ext.omens as string[] | undefined) ?? [];
          return <span class={`flag ${om.length <= 3 ? 'bad' : ''}`} title={om[0] ? `${CARD[om[0]]?.name}：${CARD[om[0]]?.text}` : ''} onClick={() => om[0] && setPeek({ card: om[0] })}>预兆 {om.length}：{om[0] ? CARD[om[0]]?.name : '—'}</span>;
        })()}
        {view.options.packs.includes('dragon') && (() => {
          const ls = (view.ext.lordScales as Record<string, number> | undefined) ?? {};
          const lives = (view.ext.lordLives as Record<string, number> | undefined) ?? {};
          const k = view.ext.dragonKing as string | undefined;
          return DRACONIC_LORDS.map((l) => <span class={`flag ${l.id === k ? 'bad' : ''}`} title={`力量 ${l.str} · 技巧 ${l.craft} · 龙怒：${l.rage}`} onClick={() => setPeek({ card: l.card })}>{l.id === k ? '👑 ' : ''}{l.name} 鳞{ls[l.id] ?? 0}/3{view.ext.dragonOverlay ? ` 命${lives[l.id] ?? 5}` : ''}</span>);
        })()}
        {view.destroyMagic !== null && <span class="flag bad">毁灭魔法</span>}
        {view.crownReached && <span class="flag bad">王冠已被占领：阵亡即出局</span>}
        {view.ending !== 'command' && <span class="flag" title={REG.ending[view.ending]?.text}>结局：{view.ending === 'hidden' ? '暗置' : REG.ending[view.ending]?.name ?? view.ending}</span>}
        <span class="spacer" />
        {extra}
        {session.undo && view.phase === 'play' && <button class="btn ghost" title="退回到你上一次选择之前" onClick={() => session.undo!()}>↶ 悔一步</button>}
        <select value={String(prefs.value.speed)} onChange={(e) => setPrefs({ speed: Number((e.target as HTMLSelectElement).value) })} title="动画速度">
          <option value="1">动画：正常</option>
          <option value="0.5">动画：快</option>
          <option value="0">动画：关</option>
        </select>
        <AudioMenu />
        <button class="btn ghost" title="玩法提示" onClick={() => setGuide(true)}>？</button>
      </header>
      <aside class="g-left">
        {view.players.map((p) => <PlayerCard key={p.seat} p={p} view={view} onCard={(id) => setPeek({ card: id })} onChar={(id) => setPeek({ char: id })} />)}
      </aside>
      <main class="g-center">
        <div class="board-tabs">
          {anyBoard && <>
            <button class={boardTab === 'main' ? 'on' : ''} onClick={() => setBoardTab('main')}>主版图</button>
            {dungeonOn && <button class={boardTab === 'dungeon' ? 'on' : ''} onClick={() => setBoardTab('dungeon')}>地下城（{view.players.filter((p) => alive(p) && boardOf(p.space) === 'dungeon').length} 人）</button>}
            {highlandOn && <button class={boardTab === 'highland' ? 'on' : ''} onClick={() => setBoardTab('highland')}>高地（{view.players.filter((p) => alive(p) && boardOf(p.space) === 'highland').length} 人）</button>}
            {woodlandOn && <button class={boardTab === 'woodland' ? 'on' : ''} onClick={() => setBoardTab('woodland')}>林地（{view.players.filter((p) => alive(p) && boardOf(p.space) === 'woodland').length} 人）</button>}
            {towerOn && <button class={boardTab === 'tower' ? 'on' : ''} onClick={() => setBoardTab('tower')}>龙之塔（{view.players.filter((p) => alive(p) && (boardOf(p.space) === 'tower' || p.space === 'i0')).length} 人）</button>}
            {deepOn && <button class={boardTab === 'deep' ? 'on' : ''} onClick={() => setBoardTab('deep')}>深渊国度（{view.players.filter((p) => alive(p) && boardOf(p.space) === 'deep').length} 人）</button>}
            {cityOn && <button class={boardTab === 'city' ? 'on' : ''} onClick={() => setBoardTab('city')}>城市（{view.players.filter((p) => alive(p) && boardOf(p.space) === 'city').length} 人）</button>}
          </>}
          {ROTATABLE.includes(shownBoard) && (
            <span class="rot-btns">
              <button title="逆时针旋转版图" onClick={() => setRot(rot - 1)}>⟲</button>
              <button title="顺时针旋转版图" onClick={() => setRot(rot + 1)}>⟳</button>
            </span>
          )}
        </div>
        <div class="board-wrap" style={{ maxWidth: `calc((100vh - 200px) * ${(geo.w / geo.h).toFixed(3)})` }}>
          {active && view.phase === 'play' && (
            <div class={`turn-banner ${myTurn ? 'mine' : ''}`} style={{ borderColor: SEAT_COLORS[active.seat] }}>
              {myTurn ? '轮到你了' : `${active.name}${active.char ? '（' + CHARACTER[active.char].name + '）' : ''} 的回合`}
            </div>
          )}
          <BoardMap view={view} onSpace={onSpace} hover={hover} setHover={setHover} mark={mark} board={shownBoard} rot={rot} />
          {fx && <FxLayer fx={fx} names={names} onClick={next} from={(() => {
            // 骰子从掷骰角色的棋子位置抛出（不在当前版图上就从下沿中间抛）
            const p = fx.e.seat !== undefined ? view.players[fx.e.seat] : null;
            const r = p ? geo.rects[p.space] : undefined;
            return r ? [((r[0] + r[2]) / 2 / geo.w) * 100, ((r[1] + r[3]) / 2 / geo.h) * 100] as [number, number] : [50, 92] as [number, number];
          })()} />}
          {docked && (
            <div class={`dock ${dockMin ? 'min' : ''}`}>
              <button class="dock-toggle" title={dockMin ? '展开操作面板' : '收起操作面板，看清版图'} onClick={() => setDockMin(!dockMin)}>{dockMin ? '▲ 展开' : '▼ 收起'}</button>
              {dockMin
                ? <div class="dock-mini" onClick={() => setDockMin(false)}>{d!.prompt}</div>
                : <DecisionPanel view={view} choose={(v) => session.choose(v)} names={names} onHoverOpt={setMark} hoverSpace={hover} />}
            </div>
          )}
        </div>
      </main>
      <aside class="g-right">
        {!docked && <DecisionPanel view={view} choose={(v) => session.choose(v)} names={names} onHoverOpt={setMark} hoverSpace={hover} />}
        <div class="tabs mobile-only">
          <button class={tab === 'log' ? 'on' : ''} onClick={() => setTab('log')}>日志</button>
          <button class={tab === 'players' ? 'on' : ''} onClick={() => setTab('players')}>角色</button>
        </div>
        <div class={`mobile-players ${tab === 'players' ? 'show' : ''}`}>
          {view.players.map((p) => <PlayerCard key={p.seat} p={p} view={view} onCard={(id) => setPeek({ card: id })} onChar={(id) => setPeek({ char: id })} />)}
        </div>
        <LogPanel log={log} onCard={(id) => setPeek({ card: id })} />
      </aside>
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
      {guide && <Guide onClose={closeGuide} />}
      {view.phase === 'over' && (
        <div class="modal over">
          <div class="modal-box">
            <h2>{winner ? `${winner.name} 获胜！` : '对局结束'}</h2>
            {winner?.char && <img class="win-art" src={charArt(winner.char)} alt="" onError={hideOnError} />}
            <p>{winner?.char ? CHARACTER[winner.char].name + ' · ' : ''}{view.winReason}</p>
            <p class="muted">共 {view.round} 轮</p>
            <button class="btn primary" onClick={() => go('/')}>回到首页</button>
          </div>
        </div>
      )}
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

function Guide({ onClose }: { onClose: () => void }) {
  return (
    <div class="modal" onClick={onClose}>
      <div class="modal-box guide" onClick={(e) => e.stopPropagation()}>
        <h2>冒险指南</h2>
        <ol>
          <li><b>目标</b>：拿到<b>护符</b>，穿过威能之门进入内域，经烈焰谷登上中央的<b>谕令王冠</b>，用谕令术淘汰所有对手。</li>
          <li><b>每回合</b>：先移动（右侧点“掷骰移动”，再点版图上发光的格子），然后遭遇落脚的格子。</li>
          <li><b>变强</b>：打败敌人攒战利品（满 7 点换 1 点力量或技巧）、捡装备、找陌生人和地点。力量 8、技巧 8 左右再去闯中域和内域。</li>
          <li><b>看信息</b>：鼠标停在格子上看格子文字，点格子看格上所有的牌；点角色头像看能力；点日志里的牌名看卡面。</li>
          <li><b>快捷键</b>：数字键 1–9 直接选对应选项，空格选第一个，Esc 关闭弹窗。</li>
          <li>左上角“返回”随时离开，单机对局会自动存档。</li>
        </ol>
        <button class="btn primary" onClick={onClose}>开始冒险</button>
      </div>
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
      {fx.kind === 'fight' && (
        <div class="fx-box fx-fight">
          <div class="fx-title">{e.fight!.psychic ? '灵能战斗' : '战斗'}</div>
          <div class="fight-row">
            <FightSide s={e.fight!.a} win={e.fight!.result === 'win'} />
            <span class="vs">VS</span>
            <FightSide s={e.fight!.b} win={e.fight!.result === 'lose'} />
          </div>
          <div class={`fx-result r-${e.fight!.result}`}>{e.t}</div>
        </div>
      )}
    </div>
  );
}

function FightSide({ s, win }: { s: { name: string; base: number; roll: number[]; total: number }; win: boolean }) {
  return (
    <div class={`fside ${win ? 'fwin' : ''}`}>
      <div class="fname">{s.name}</div>
      <div class="ftotal">{s.total}</div>
      <div class="fcalc">{s.base} + {s.roll.length ? s.roll.map((d) => DIE[d]).join('') : '—'}</div>
    </div>
  );
}

/** 悬停预览的卡面（跟着鼠标，贴边时换到另一侧） */
function HoverCard() {
  const h = hoverCard.value;
  if (!h) return null;
  const w = 250;
  const left = h.x + 18 + w > window.innerWidth ? h.x - w - 14 : h.x + 18;
  const top = Math.max(8, Math.min(h.y - 60, window.innerHeight - 420));
  return <div class="hover-card" style={{ left: `${left}px`, top: `${top}px` }}><CardView id={h.id} size="md" /></div>;
}
