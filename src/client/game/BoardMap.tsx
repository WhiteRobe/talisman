import { CARD, CHARACTER, SPACE } from '../../data';
import type { GameView } from '../../engine/view';
import { alive, spaceAt } from '../../engine/stats';
import type { GameState } from '../../engine/types';
import { SEAT_COLORS, cardArt, charArt, hasCardArt } from '../art';
import { BOARD_H as MAIN_H, BOARD_W as MAIN_W, RECTS as MAIN_RECTS } from './layout';
import { DUNGEON_H, DUNGEON_RECTS, DUNGEON_W } from './dungeon-layout';
import { CITY_H, CITY_RECTS, CITY_W } from './city-layout';
import { HIGHLAND_H, HIGHLAND_RECTS, HIGHLAND_W } from './highland-layout';
import { WOODLAND_H, WOODLAND_RECTS, WOODLAND_W } from './woodland-layout';
import { TOWER_H, TOWER_RECTS, TOWER_W } from './tower-layout';
import { DEEP_H, DEEP_RECTS, DEEP_W } from './deep-layout';
import { DRACONIC_LORDS, DRAGON_REALM_SPACES, DRAGON_TOWER_SPACES } from '../../data';
import { MANUAL } from '../manual';

const LORD_COLOR: Record<string, string> = { varthrax: '#c0392b', cadorus: '#d4a017', grilipus: '#2e8b57' };
const LORD_NAME: Record<string, string> = Object.fromEntries(DRACONIC_LORDS.map((l) => [l.id, l.name]));

export type BoardId = 'main' | 'dungeon' | 'city' | 'highland' | 'woodland' | 'tower' | 'deep';
/** 格子在哪块版图上 */
export const boardOf = (space: string | undefined): BoardId | null => (!space ? null : /^d\d/.test(space) ? 'dungeon' : /^c\d/.test(space) ? 'city' : /^h\d/.test(space) ? 'highland' : /^w\d/.test(space) ? 'woodland' : /^dt\d/.test(space) ? 'tower' : /^x\d/.test(space) ? 'deep' : 'main');

/** 龙之塔格子下方的简短说明 */
const towerHint = (id: string) => {
  if (id === 'crown') return '与龙王对决';
  if (/^x\d/.test(id)) return ({ x1: '抽 2 张桥牌', x4: '抽 2 张桥牌', x2: '翻 3 张隧道牌', x5: '翻 3 张隧道牌', x3: '与鼠后战斗', x6: '与亡灵领主灵能战斗' } as Record<string, string>)[id] ?? '';
  const t = DRAGON_TOWER_SPACES.find((x) => x.id === (id === 'i0' ? 'dt0' : id));
  return t ? `抽 ${t.draw} 张${t.stairway ? ' · 败则退 1 格' : ''}` : '';
};

const small = typeof window !== 'undefined' && window.innerWidth < 900;

/** 版图：扫描图 + 可点击的格子 + 角色棋子 + 格上的牌 */
type Rect = [number, number, number, number];
/** 可以旋转的版图（有扫描图的；龙之塔、深渊国度是自绘的方格，不用转） */
export const ROTATABLE: BoardId[] = ['main', 'dungeon', 'city', 'highland', 'woodland'];
const LAYOUTS = { main: [MAIN_RECTS, MAIN_W, MAIN_H], dungeon: [DUNGEON_RECTS, DUNGEON_W, DUNGEON_H], city: [CITY_RECTS, CITY_W, CITY_H], highland: [HIGHLAND_RECTS, HIGHLAND_W, HIGHLAND_H], woodland: [WOODLAND_RECTS, WOODLAND_W, WOODLAND_H], tower: [TOWER_RECTS, TOWER_W, TOWER_H], deep: [DEEP_RECTS, DEEP_W, DEEP_H] } as const;
/** 旋转后的格子坐标与画布尺寸（顺时针转 rot 个 90°）；扫描图本身用 imgTransform 转 */
/** 扩展版图是 L 形的，图上空着的那一角（实物里压在主版图下面）。坐标同版图图片 */
const HOLES: Partial<Record<BoardId, Rect>> = {
  highland: [640, 0, 1540, 770],
  woodland: [0, 0, 920, 760],
  dungeon: [620, 0, 1550, 800],
  city: [0, 0, 970, 790],
};

export function boardGeometry(board: BoardId, rot: number): { rects: Record<string, Rect>; w: number; h: number; imgTransform: string; hole?: Rect } {
  const [R, W, H] = LAYOUTS[board] as unknown as [Record<string, Rect>, number, number];
  const k = ROTATABLE.includes(board) ? ((rot % 4) + 4) % 4 : 0;
  const hole = HOLES[board];
  if (!k) return { rects: R, w: W, h: H, imgTransform: '', hole };
  const f = (r: Rect): Rect => (k === 1 ? [H - r[3], r[0], H - r[1], r[2]] : k === 2 ? [W - r[2], H - r[3], W - r[0], H - r[1]] : [r[1], W - r[2], r[3], W - r[0]]);
  const rects = Object.fromEntries(Object.entries(R).map(([id, r]) => [id, f(r)]));
  const t = k === 1 ? `translate(${H},0) rotate(90)` : k === 2 ? `translate(${W},${H}) rotate(180)` : `translate(0,${W}) rotate(270)`;
  return { rects, w: k === 2 ? W : H, h: k === 2 ? H : W, imgTransform: t, hole: hole && f(hole) };
}

const REGION_ICON: Partial<Record<BoardId, string>> = { dungeon: '🗝', city: '🏰', highland: '🦅', woodland: '🌲' };

/** 填在 L 形版图空角里的区域说明牌：简介、牌堆、谁在这里 */
function RegionPlaque({ board, view, r }: { board: BoardId; view: GameView; r: Rect }) {
  const m = MANUAL.find((x) => x.pack === board);
  const here = view.players.filter((p) => alive(p) && boardOf(p.space) === board);
  const left = view.deckCounts[board];
  const pad = 34;
  return (
    <foreignObject x={r[0] + pad} y={r[1] + pad} width={r[2] - r[0] - pad * 2} height={r[3] - r[1] - pad * 2}>
      <div class="plaque">
        <div class="plq-icon">{REGION_ICON[board]}</div>
        <div class="plq-title">{m?.title ?? board}</div>
        <div class="plq-rule" />
        <p class="plq-brief">{m?.plaque ?? m?.brief}</p>
        {left !== undefined && <div class="plq-deck">{m?.title}牌还剩 <b>{left}</b> 张</div>}
        <div class="plq-here">
          {here.length
            ? here.map((p) => (
              <span class="plq-p" style={{ '--seat': SEAT_COLORS[p.seat] } as Record<string, string>}>
                {p.char && <img src={charArt(p.char, true)} alt="" />}
                <b>{p.name}</b><small>{SPACE[p.space]?.name}</small>
              </span>
            ))
            : <span class="plq-none">这里暂时没人</span>}
        </div>
      </div>
    </foreignObject>
  );
}

export function BoardMap({ view, onSpace, hover, setHover, mark, board = 'main', rot = 0 }: {
  view: GameView;
  /** 显示主版图、地下城还是城市 */
  board?: BoardId;
  onSpace: (id: string) => void;
  hover: string | null;
  setHover: (id: string | null) => void;
  /** 决策面板里鼠标悬停的选项对应的格子 */
  mark?: string | null;
  /** 版图旋转（顺时针 90° 的次数） */
  rot?: number;
}) {
  const geo = boardGeometry(board, rot);
  const RECTS = geo.rects;
  const BOARD_W = geo.w;
  const BOARD_H = geo.h;
  const [, IMG_W, IMG_H] = LAYOUTS[board] as unknown as [unknown, number, number];
  const center = (id: string): [number, number] => {
    const r = RECTS[id];
    return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
  };
  const d = view.decision;
  const targets = new Set(d && (d.tag === 'move' || d.tag === 'target') ? d.spaces ?? [] : []);
  // 同一格的棋子错开
  const bySpace = new Map<string, number[]>();
  for (const p of view.players) if (alive(p) && RECTS[p.space]) {
    const list = bySpace.get(p.space) ?? [];
    list.push(p.seat);
    bySpace.set(p.space, list);
  }
  return (
    <div class="map" style={{ aspectRatio: `${BOARD_W} / ${BOARD_H}` }}>
      <svg viewBox={`0 0 ${BOARD_W} ${BOARD_H}`} preserveAspectRatio="xMidYMid meet">
        <defs>
          <clipPath id="tok"><circle r="55" /></clipPath>
          <clipPath id="badge"><rect x="0" y="0" width="70" height="70" rx="10" /></clipPath>
          <clipPath id="frame"><rect x="16" y="26" width={IMG_W - 44} height={IMG_H - 52} rx="18" /></clipPath>
        </defs>
        {board === 'tower' || board === 'deep'
          ? <g>
            <rect width={BOARD_W} height={BOARD_H} fill="#2a1410" />
            {Object.entries(RECTS).map(([id, r]) => (
              <g key={'tw' + id} pointer-events="none">
                <rect x={r[0] + 6} y={r[1] + 6} width={r[2] - r[0] - 12} height={r[3] - r[1] - 12} rx="18" fill={id === 'crown' || id === 'x3' || id === 'x6' ? '#6a4a10' : id.startsWith('dt') && Number(id.slice(2)) % 2 === 1 ? '#4a2a20' : '#3a2018'} stroke="#e8b830" stroke-width="4" />
                <text x={(r[0] + r[2]) / 2} y={r[1] + 70} class="badge-n">{SPACE[id]?.name ?? id}</text>
                <text x={(r[0] + r[2]) / 2} y={r[3] - 40} class="badge-n small">{towerHint(id)}</text>
              </g>
            ))}
          </g>
          : board !== 'main'
          ? <>
            <g transform={geo.imgTransform}><image href={`/art/board/${board}.webp`} width={IMG_W} height={IMG_H} /></g>
            {geo.hole && <RegionPlaque board={board} view={view} r={geo.hole} />}
          </>
          : <g transform={geo.imgTransform}><image href={small ? '/art/board/board-s.webp' : '/art/board/board.webp'} width={IMG_W} height={IMG_H} clip-path="url(#frame)" /></g>}
        {Object.entries(RECTS).map(([id, r]) => {
          const on = targets.has(id);
          const cur = view.players[view.active]?.space === id;
          return (
            <rect
              key={id}
              class={`sp ${on ? 'sp-target' : ''} ${hover === id ? 'sp-hover' : ''} ${cur ? 'sp-cur' : ''} ${mark === id ? 'sp-mark' : ''}`}
              x={r[0] + 4} y={r[1] + 4} width={r[2] - r[0] - 8} height={r[3] - r[1] - 8} rx="14"
              onClick={() => onSpace(id)}
              onMouseEnter={() => setHover(id)}
              onMouseLeave={() => setHover(null)}
            />
          );
        })}
        {Object.entries(view.spaces).map(([id, st]) => {
          if (!st.cards.length && !st.gold) return null;
          const r = RECTS[id];
          if (!r) return null;
          const top = st.cards[st.cards.length - 1];
          return (
            <g key={'c' + id} transform={`translate(${r[2] - 92},${r[1] + 14})`} class="sp-cards" pointer-events="none">
              {st.cards.length > 0 && (
                <>
                  {st.cards.length > 1 && <rect x="8" y="-6" width="70" height="70" rx="10" fill="#2b1d10" stroke="#e8d7a8" stroke-width="3" />}
                  <rect x="0" y="0" width="70" height="70" rx="10" fill={top.id === 'hex' ? '#5a1f6b' : '#3a2814'} stroke={CARD[top.id]?.type === 'enemy' ? '#ff5a3c' : '#f3e2b0'} stroke-width="4" />
                  {top.id === 'hex' ? <text x="35" y="50" class="badge-ic">☠</text> : hasCardArt(top.id) ? <image href={cardArt(top.id, true)} width="70" height="70" clip-path="url(#badge)" preserveAspectRatio="xMidYMid slice" /> : <rect x="4" y="4" width="62" height="62" rx="8" fill="#fff" />}
                  <circle cx="66" cy="66" r="20" fill="#1c130a" stroke="#f3e2b0" stroke-width="3" />
                  <text x="66" y="75" class="badge-n">{st.cards.length}</text>
                </>
              )}
              {st.gold > 0 && (
                <g transform={`translate(${st.cards.length ? -50 : 20},40)`}>
                  <circle r="24" fill="#e8b830" stroke="#7a5a10" stroke-width="4" />
                  <text y="10" class="badge-n dark">{st.gold}</text>
                </g>
              )}
            </g>
          );
        })}
        {board === 'main' && ([['dungeon', 'o20', '地下城'], ['city', 'o12', '城市'], ['highland', 'o8', '高地'], ['woodland', 'o22', '林地']] as const).map(([b, at, name]) => {
          // 入口格旁标出在角落版图里的人数
          const n = view.players.filter((p) => alive(p) && boardOf(p.space) === b).length;
          if (!n) return null;
          const r = RECTS[at];
          return (
            <g key={b} transform={`translate(${r[0] + 60},${r[1] + 50})`} pointer-events="none">
              <rect x="-50" y="-30" width="210" height="56" rx="14" fill="#1b130cdd" stroke="#e8b830" stroke-width="4" />
              <text x="55" y="10" class="badge-n">{name} {n} 人</text>
            </g>
          );
        })}
        {board === 'city' && (() => {
          // 城门上公开的通缉令
          const list = (view.ext.posters as string[] | undefined) ?? [];
          if (!list.length) return null;
          // 放在城门左上方的空白处
          return (
            <g transform={`translate(${RECTS.c1 ? Math.min(RECTS.c1[0], BOARD_W - 270) : 690},${RECTS.c1 ? Math.min(RECTS.c1[3] + 20, BOARD_H - 300) : 520})`} pointer-events="none">
              <rect x="0" y="0" width="250" height={70 + list.length * 44} rx="12" fill="#1b130ce6" stroke="#e8b830" stroke-width="3" />
              <text x="125" y="40" class="badge-n gold">城门通缉榜</text>
              {list.map((id, i) => <text key={i} x="125" y={88 + i * 44} class="badge-n">{CARD[id]?.name.replace('通缉：', '') ?? id}</text>)}
            </g>
          );
        })()}
        {view.reaper && RECTS[view.reaper] && (() => {
          const cy = center(view.reaper)[1];
          const r = RECTS[view.reaper];
          return (
            <g class="token reaper-tok" style={{ transform: `translate(${r[0] + 70}px, ${cy + 40}px)` }}>
              <circle r="52" fill="#120a0a" stroke="#9a2a2a" stroke-width="8" />
              <text y="24" class="reaper-ic">💀</text>
              <rect x="-46" y="38" width="92" height="32" rx="8" fill="#9a2a2a" />
              <text y="62" class="tok-name">死神</text>
            </g>
          );
        })()}
        {/* 火焰之地：地形牌和火域标记 */}
        {Object.entries((view.ext.terrain as Record<string, string> | undefined) ?? {}).map(([id, t]) => {
          const r = RECTS[id];
          if (!r) return null;
          return (
            <g key={'t' + id} transform={`translate(${(r[0] + r[2]) / 2},${r[3] - 30})`} pointer-events="none">
              <rect x="-80" y="-24" width="160" height="40" rx="10" fill="#5a3a1acc" stroke="#e8b830" stroke-width="2" />
              <text y="8" class="badge-n small">{CARD[t]?.name}</text>
            </g>
          );
        })}
        {Object.entries((view.ext.fire as Record<string, number> | undefined) ?? {}).map(([id, n]) => {
          const r = RECTS[id];
          if (!r || !n) return null;
          return (
            <g key={'f' + id} transform={`translate(${r[0] + 40},${r[3] - 44})`} pointer-events="none">
              <text y="0" class="reaper-ic">🔥</text>
              {n > 1 && <text x="30" y="0" class="badge-n">{n}</text>}
            </g>
          );
        })}
        {typeof view.ext.werewolf === 'string' && RECTS[view.ext.werewolf as string] && (() => {
          const ww = view.ext.werewolf as string;
          const r = RECTS[ww];
          const cy = center(ww)[1];
          return (
            <g class="token reaper-tok" style={{ transform: `translate(${r[2] - 70}px, ${cy + 40}px)` }}>
              <circle r="52" fill="#1a1208" stroke="#b5651d" stroke-width="8" />
              <text y="24" class="reaper-ic">🐺</text>
              <rect x="-46" y="38" width="92" height="32" rx="8" fill="#b5651d" />
              <text y="62" class="tok-name">狼人</text>
            </g>
          );
        })()}
        {/* 大灾变：与基础版图不同的格子名、面朝下的遗物 */}
        {board === 'main' && view.options.packs.includes('cataclysm') && Object.keys(RECTS).map((id) => {
          const r = RECTS[id];
          const nm = spaceAt(view as unknown as GameState, id).name;
          const rem = ((view.ext.remnants as Record<string, string[]> | undefined) ?? {})[id]?.length ?? 0;
          if ((nm === SPACE[id]?.name || (view.ext.terrain as Record<string, string> | undefined)?.[id]) && !rem) return null;
          return (
            <g key={'cx' + id} transform={`translate(${(r[0] + r[2]) / 2},${r[1] + 40})`} pointer-events="none">
              {nm !== SPACE[id]?.name && !(view.ext.terrain as Record<string, string> | undefined)?.[id] && <>
                <rect x="-100" y="-26" width="200" height="40" rx="10" fill="#2a2a40dd" stroke="#c0c0ff" stroke-width="2" />
                <text y="4" class="badge-n small">{nm}</text>
              </>}
              {rem > 0 && <>
                <rect x="-70" y="32" width="140" height="40" rx="10" fill="#1b130cdd" stroke="#e8b830" stroke-width="2" />
                <text y="61" class="badge-n small">遗物 ×{rem}</text>
              </>}
            </g>
          );
        })}
        {/* 龙：龙之国度覆盖板的格子名 */}
        {board === 'main' && view.ext.dragonOverlay === 'realm' && DRAGON_REALM_SPACES.map((x) => {
          const r = RECTS[x.id];
          if (!r) return null;
          return (
            <g key={'dr' + x.id} transform={`translate(${(r[0] + r[2]) / 2},${r[1] + 40})`} pointer-events="none">
              <rect x="-110" y="-26" width="220" height="40" rx="10" fill="#4a1010dd" stroke="#e8b830" stroke-width="2" />
              <text y="4" class="badge-n small">{x.name}</text>
            </g>
          );
        })}
        {/* 龙：版图上的龙鳞 */}
        {Object.entries((view.ext.dscales as Record<string, string> | undefined) ?? {}).map(([id, l]) => {
          const r = RECTS[id];
          if (!r) return null;
          return (
            <g key={'ds' + id} transform={`translate(${r[0] + 36},${r[1] + 40})`} pointer-events="none">
              <title>{LORD_NAME[l]}的龙鳞</title>
              <polygon points="0,-26 22,0 0,26 -22,0" fill={LORD_COLOR[l]} stroke={view.ext.dragonKing === l ? '#fff' : '#1b130c'} stroke-width="5" />
            </g>
          );
        })}
        {typeof view.ext.harbinger === 'string' && RECTS[view.ext.harbinger as string] && (() => {
          const hb = view.ext.harbinger as string;
          const r = RECTS[hb];
          const cy = center(hb)[1];
          return (
            <g class="token reaper-tok" style={{ transform: `translate(${r[0] + 70}px, ${cy + 40}px)` }}>
              <circle r="52" fill="#120a1a" stroke="#8a4ad0" stroke-width="8" />
              <text y="24" class="reaper-ic">👁</text>
              <rect x="-46" y="38" width="92" height="32" rx="8" fill="#6a2aa0" />
              <text y="62" class="tok-name">先驱者</text>
            </g>
          );
        })()}
        {[...bySpace.entries()].map(([id, seats]) => seats.map((seat, k) => {
          const p = view.players[seat];
          const [cx, cy] = center(id);
          const n = seats.length;
          // 1 个居中；2 个并排；3–6 个两行
          const sc = n <= 2 ? 1.15 : 0.85;
          const cols = n <= 2 ? n : Math.ceil(n / 2);
          const row = n <= 2 ? 0 : Math.floor(k / cols);
          const col = n <= 2 ? k : k % cols;
          const ox = (col - (cols - 1) / 2) * 150 * sc;
          const oy = n <= 2 ? 0 : (row - 0.5) * 150 * sc;
          const name = CHARACTER[p.char!]?.name ?? '';
          const color = SEAT_COLORS[seat];
          return (
            <g key={'p' + seat} class={`token ${view.active === seat ? 'tok-active' : ''}`} style={{ transform: `translate(${cx + ox}px, ${cy + oy - 6}px) scale(${sc})` }}>
              {view.active === seat && <circle class="tok-glow" r="80" fill="none" stroke={color} stroke-width="8" />}
              <circle r="66" fill={color} />
              <circle r="57" fill="#1b130c" />
              <g clip-path="url(#tok)" class={p.toad > 0 ? 'tok-toad' : ''}>
                <image href={charArt(p.char!, true)} x="-80" y="-60" width="160" height="214" preserveAspectRatio="xMidYMin slice" />
              </g>
              {p.toad > 0 && <text y="24" class="toad">🐸</text>}
              <rect x="-62" y="44" width="124" height="38" rx="10" fill={color} stroke="#1b130c" stroke-width="3" />
              <text y="73" class="tok-name">{name}</text>
            </g>
          );
        }))}
      </svg>
      {hover && RECTS[hover] && <SpaceTip id={hover} view={view} rect={RECTS[hover]} w={BOARD_W} h={BOARD_H} />}
    </div>
  );
}

function SpaceTip({ id, view, rect: r, w: BOARD_W, h: BOARD_H }: { id: string; view: GameView; rect: [number, number, number, number]; w: number; h: number }) {
  const sp = spaceAt(view as unknown as GameState, id);
  const st = view.spaces[id];
  const left = ((r[0] + r[2]) / 2 / BOARD_W) * 100;
  // 下半张版图的格子把说明弹到格子上方，免得被底部操作面板和屏幕下沿挡住
  const up = (r[1] + r[3]) / 2 > BOARD_H / 2;
  const pos = up ? { bottom: `${100 - (r[1] / BOARD_H) * 100}%` } : { top: `${(r[3] / BOARD_H) * 100}%` };
  return (
    <div class={`sp-tip ${up ? 'up' : ''}`} style={{ left: `${Math.min(80, Math.max(20, left))}%`, ...pos }}>
      <b>{sp.name}</b>
      <div class="sp-tip-text">{sp.text}</div>
      {st.cards.length > 0 && <div class="sp-tip-cards">格上：{st.cards.map((c) => (c.id === 'hex' ? '妖咒' : CARD[c.id]?.name)).join('、')}</div>}
      {st.gold > 0 && <div class="sp-tip-cards">金币 {st.gold}</div>}
    </div>
  );
}
