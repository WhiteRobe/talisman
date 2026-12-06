import { uiArtIf } from '../ui-art';
// 外观奖励的展示件：卡片上的小样（Show）、示范（掷骰 / 打一场 / 结局过场）、分组和“谁看得到”标签。
// 宝库（收藏图鉴）、商店、设置 → 装扮共用
import { useEffect } from 'preact/hooks';
import type { FightInfo } from '../../engine/types';
import type { GameView } from '../../engine/view';
import { BOARD_SCENE, publicLook, type Equip, type RewardDef, type RewardKind } from '../../shared/rewards';
import { SEAT_COLORS, charArtV, hasCharArt, hasVariantArt, hideOnError } from '../art';
import { myBoardStyle } from './store';
import { ART_BOARD } from '../art-manifest';
import { boardArtHref } from '../game/board-art';
import { CosDefs, DiscRim, StandeeRim } from './svg';
import { AccAvatar, FrameDeco, NameText, TitleTag } from './ui';
import { CardBack } from '../game/CardBack';
import { FightFx } from '../game/FightFx';
import { DiceRoll, StaticDie } from '../game/fx/Dice';
import { DICE_MS, fightTimes } from '../game/fx/timing';
import { Finale, DragonShadow } from '../game/lux/Finale';
import { fightTier } from '../fxlevel';
import { prefs } from '../store';
import './cosmetics.css';

/** 示范：骰子掷一次 / 打一场 / 结局过场 */
export type Demo = { kind: 'dice'; skin: string; n: number } | { kind: 'fight'; kfx: string; hfx: string; kill: boolean; n: number } | { kind: 'finale'; fx: string; n: number };
let demoSeq = 0;

const DEMO_FIGHT_KILL: FightInfo = {
  psychic: false, result: 'win',
  a: { name: '你', base: 6, roll: [5], total: 11, char: 'warrior', parts: [{ src: '基础', n: 4 }, { src: '剑', n: 2 }] },
  b: { name: '巨魔', base: 6, roll: [2], total: 8, card: 'troll', parts: [{ src: '基础', n: 6 }] },
};
const DEMO_FIGHT_HIT: FightInfo = {
  psychic: false, result: 'win',
  a: { name: '你', base: 6, roll: [5], total: 11, char: 'warrior', parts: [{ src: '基础', n: 6 }] },
  b: { name: '刺客', base: 5, roll: [1], total: 6, char: 'assassin', parts: [{ src: '基础', n: 5 }] },
};

/** 版图画风的预览：林地风景（还没画好时只显示这档的色调）；classic = 原版扫描图 */
/** 桌面材质的小样：一块平铺的材质，上面压着一角版图；胡桃木和还没画好的材质用木纹 SVG 底（画好前标 🎨） */
export function TableThumb({ k }: { k: string }) {
  const u = k === 'walnut' ? null : uiArtIf('tables', k, false);
  return (
    <div class={`vault-table ${u || k === 'walnut' ? '' : 'wip'}`} style={u ? { backgroundImage: `url("${u}")` } : undefined}>
      <i class="vault-table-board" aria-hidden="true" />
      {!u && k !== 'walnut' && <em aria-label="绘制中">🎨</em>}
    </div>
  );
}

export function BoardThumb({ k }: { k: string }) {
  const scene = BOARD_SCENE[k];
  const src = k === 'classic' ? '/art/board/woodland.webp' : ART_BOARD.has(`woodland/${scene}`) ? boardArtHref('woodland', scene) : null;
  return <div class={`vault-board vb-${k}`}>{src && <img decoding="async" src={src} alt="" loading="lazy" onError={hideOnError} />}</div>;
}

/** 落地特效的粒子颜色（和 lux/LuxBoard.tsx 的 LAND 对应；预览用 CSS 画） */
const LAND_COLOR: Record<string, string> = { dust: '#a88a5a', gold: '#ffd860', frost: '#d8f4ff', feather: '#f4ecda', petals: '#ffa8c4', void: '#9a5aff', flame: '#ff8a2a', thunder: '#aad2ff', snow: '#ffffff', sapphire: '#6aa8ff', rosegold: '#f6c0a8' };

/** 落地特效的预览：一颗小棋子反复落下，扬起这一档的粒子 */
function LandThumb({ k }: { k: string }) {
  return (
    <div class={`vault-land vl-${k}`} style={{ '--lc': LAND_COLOR[k] ?? '#a88a5a', '--seat': SEAT_COLORS[0] } as Record<string, string>}>
      <i class="vl-ring" />
      {Array.from({ length: 8 }, (_, i) => <i class="vl-p" style={{ '--a': `${180 + i * 25.7}deg`, '--d': `${30 + (i * 13) % 22}px` } as Record<string, string>} />)}
      <i class="vl-tok" />
    </div>
  );
}

/** 奖励的样子（卡片上方的预览；商店也用） */
export function Show({ r, eq, name }: { r: RewardDef; eq: Equip; name: string }) {
  const look = publicLook(eq);
  switch (r.kind) {
    case 'dice': return <StaticDie skin={r.key} size={44} />;
    case 'board': return <BoardThumb k={r.key} />;
    case 'table': return <TableThumb k={r.key} />;
    case 'back': return <CardBack deck="adventure" theme={r.key === 'classic' ? undefined : r.key} width={54} class="vault-back" />;
    case 'base': return (
      <svg viewBox="-80 -80 290 175" aria-hidden="true">
        <defs><CosDefs /></defs>
        <circle r="66" fill={SEAT_COLORS[0]} />
        <DiscRim kind={r.key} />
        <circle r="57" fill="#1b130c" />
        <text y="18" text-anchor="middle" font-size="52" font-weight="700" fill="#ffd98a" font-family="serif">{name.slice(0, 1)}</text>
        <g transform="translate(140 -10)">
          <path d="M-54 46 v12 a54 15 0 0 0 108 0 v-12" fill={SEAT_COLORS[1]} stroke="#1b130c" stroke-width="3" />
          <ellipse cx="0" cy="46" rx="54" ry="15" fill={SEAT_COLORS[1]} stroke="#1b130c" stroke-width="3" />
          <StandeeRim kind={r.key} />
          <ellipse cx="0" cy="46" rx="42" ry="9" fill="#0005" />
          <rect x="-30" y="-40" width="60" height="84" rx="6" fill={SEAT_COLORS[1]} stroke="#1b130c" stroke-width="3" />
        </g>
      </svg>
    );
    case 'frame': return (
      <div class={`vault-frame pmini ${r.key !== 'parchment' ? `pf-${r.key}` : ''}`} style={{ '--seat': SEAT_COLORS[0] } as Record<string, string>}>
        <FrameDeco frame={r.key} />
        <span class="pm-ava">{name.slice(0, 1)}</span>
        <b>{name}</b>
      </div>
    );
    case 'title': return <span class="vault-title">{name}<TitleTag k={r.key} /></span>;
    case 'portrait': {
      const ready = hasVariantArt(r.char!, r.variant);
      return (
        <div class={`vault-portrait ${ready ? '' : 'wip'}`}>
          {hasCharArt(r.char!) && <img decoding="async" loading="lazy" src={charArtV(r.char!, r.variant, true)} alt="" onError={hideOnError} />}
          {!ready && <em>插画绘制中</em>}
        </div>
      );
    }
    case 'kill': return <div class={`vault-fxs k-${r.key}`}><i>{({ shatter: '💥', ash: '🔥', ice: '❄️', soul: '👻', thunder: '⚡', gold: '🪙', void: '🌀', petals: '🌸', ink: '🖋', prism: '🌈' } as Record<string, string>)[r.key]}</i></div>;
    case 'hit': return <div class={`vault-fxs h-${r.key}`}><i>{({ sparks: '✴', blood: '🩸', gold: '🌟', frost: '❄️', shadow: '🦇', thunder: '⚡', ink: '🖋', petals: '🌸', prism: '🌈' } as Record<string, string>)[r.key]}</i></div>;
    case 'finale': return (
      <div class={`vault-fin f-${r.key}`}>
        {r.key === 'dragon' && <DragonShadow />}
        {Array.from({ length: 9 }, (_, i) => <i style={{ left: `${8 + i * 10.5}%`, top: r.key === 'stars' ? `${10 + ((i * 37) % 70)}%` : ['dragon', 'petals', 'snow', 'rosegold'].includes(r.key) ? '0' : '82%', animationDelay: `${(i * 0.27) % 2}s` }} />)}
      </div>
    );
    case 'avframe': return <AccAvatar look={{ ...look, avframe: r.key }} name={name} size={46} />;
    case 'land': return <LandThumb k={r.key} />;
    case 'aura': return (
      <svg viewBox="-100 -100 200 200" class="vault-aura" aria-hidden="true">
        <circle class={`tok-glow ${r.key !== 'seat' ? `aura-${r.key}` : ''}`} r="80" fill="none" stroke={SEAT_COLORS[0]} stroke-width="8" />
        <circle r="66" fill={SEAT_COLORS[0]} />
        <DiscRim kind={eq.base} />
        <circle r="57" fill="#1b130c" />
        <text y="18" text-anchor="middle" font-size="52" font-weight="700" fill="#ffd98a" font-family="serif">{name.slice(0, 1)}</text>
      </svg>
    );
    case 'name': return (
      <span class="vault-names">
        <span class="vn-dark"><NameText look={{ name: r.key }} name={name} /></span>
        <span class="vn-light"><NameText look={{ name: r.key }} name={name} /></span>
      </span>
    );
  }
}

/** 外观分组：宝库分页、设置 → 装扮的分组都按这个（「形象」组另有账号头像） */
export const LOOK_GROUPS: { id: string; name: string; icon: string; kinds: RewardKind[] }[] = [
  { id: 'portrait', name: '立绘', icon: '🖼', kinds: ['portrait'] },
  { id: 'look', name: '形象', icon: '👤', kinds: ['avframe', 'name', 'title', 'frame'] },
  { id: 'table', name: '骰子与棋子', icon: '🎲', kinds: ['dice', 'base', 'back'] },
  { id: 'fx', name: '特效', icon: '✨', kinds: ['kill', 'hit', 'finale', 'land', 'aura'] },
  { id: 'board', name: '版图与桌面', icon: '🗺', kinds: ['board', 'table'] },
];
/** 只有自己看得到的几类（其余在线时别人也看得到） */
export const SELF_ONLY = new Set<RewardKind>(['dice', 'board', 'back', 'kill', 'hit', 'finale', 'table']);
/** 当前是否装备着这件 */
export function isOn(r: RewardDef, eq: Equip): boolean {
  if (r.kind === 'portrait') return eq.art[r.char!] === r.variant;
  if (r.kind === 'board') return myBoardStyle.value === r.key;
  return eq[r.kind] === r.key;
}

/** 这件奖励有没有示范（骰子掷一次、击杀 / 受击打一场、胜利特效放一遍）；没有返回 null */
export function demoOf(r: RewardDef, eq: Equip): Demo | null {
  if (r.kind === 'dice') return { kind: 'dice', skin: r.key, n: ++demoSeq };
  if (r.kind === 'kill') return { kind: 'fight', kfx: r.key, hfx: eq.hit, kill: true, n: ++demoSeq };
  if (r.kind === 'hit') return { kind: 'fight', kfx: eq.kill, hfx: r.key, kill: false, n: ++demoSeq };
  if (r.kind === 'finale') return { kind: 'finale', fx: r.key, n: ++demoSeq };
  return null;
}

/** 示范的浮层：放完自己收起（宝库、商店共用） */
export function DemoLayer({ demo, name, onDone }: { demo: Demo | null; name: string; onDone: () => void }) {
  useEffect(() => {
    if (!demo) return;
    const sp = prefs.value.speed || 1;
    const ms = demo.kind === 'dice' ? DICE_MS * sp + 900 : demo.kind === 'fight' ? fightTimes(false, fightTier() === 'standard' ? 'standard' : 'cinema').end * sp + 400 : 5200 * sp;
    const t = setTimeout(onDone, ms);
    return () => clearTimeout(t);
  }, [demo?.n]);
  const setDemo = (_: null) => onDone();
  return (
    <>
      {demo?.kind === 'dice' && (
        <div class="vault-dice" aria-hidden="true">
          <DiceRoll key={demo.n} dice={[1 + (demo.n * 5) % 6, 1 + (demo.n * 3 + 2) % 6]} from={[10, 90]} color="#ffe08a" label="示范掷骰" amp={1} skin={demo.skin} />
        </div>
      )}
      {demo?.kind === 'fight' && (
        <div class="set-fight" onClick={() => setDemo(null)}>
          <div class="fx">
            <FightFx key={demo.n} f={demo.kill ? DEMO_FIGHT_KILL : DEMO_FIGHT_HIT} text={demo.kill ? '你 杀死了 巨魔' : '你 击败了 刺客'} colorA={SEAT_COLORS[0]} colorB={demo.kill ? undefined : SEAT_COLORS[1]}
              k={prefs.value.speed || 1} tier={fightTier() === 'standard' ? 'standard' : 'cinema'} kfx={demo.kfx} hfx={demo.hfx} seatB={demo.kill ? -1 : 1} />
          </div>
        </div>
      )}
      {demo?.kind === 'finale' && (
        <Finale key={demo.n} fx={demo.fx} mul={1} k={1} onDone={() => {}} onClose={() => setDemo(null)}
          view={{ winner: 0, ending: 'command', players: [{ seat: 0, name, char: 'warrior' }] } as unknown as GameView} />
      )}
    </>
  );
}

/** 这类外观谁看得到：👁 只有自己 / 👥 在线时大家 */
export function Vis({ k }: { k: RewardKind }) {
  const self = SELF_ONLY.has(k);
  return <i class={`vault-vis ${self ? 'self' : 'all'}`} title={self ? '只有你自己看得到' : '在线对局里其他玩家也看得到'}>{self ? '👁 自己看' : '👥 大家看'}</i>;
}
