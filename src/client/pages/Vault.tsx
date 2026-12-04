// 宝库：成就奖励（外观）一览与装备。放在“战绩与成就”页里，和“成就”并列（#/vault 直接打开）。
// 按类别分组列出全部奖励：已解锁的点一下就装备，并当场示范（骰子掷一次、击杀 / 受击打一场、胜利特效放一遍）；
// 未解锁的显示锁和获得条件。没登录正式账号时全部是默认外观，只能看。
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { CHARACTER, CHARACTERS, PACKS } from '../../data';
import type { FightInfo } from '../../engine/types';
import type { GameView } from '../../engine/view';
import { ACH, TOTAL_POINTS, pointsOf } from '../../shared/achievements';
import { BOARD_SCENE, DEFAULT_EQUIP, KIND_ZH, POINT_TIERS, REWARDS, publicLook, sourceOf, sourceText, type Equip, type RewardDef, type RewardKind } from '../../shared/rewards';
import { SEAT_COLORS, charArtV, hasCharArt, hasVariantArt, hideOnError } from '../art';
import { achAccount, achMine, syncAch } from '../achievements/store';
import { cosMine, equipReward, loadCosmetics, myBoardStyle, myEquip, pickBoardStyle, type BoardStyleKey } from '../cosmetics/store';
import { ART_BOARD } from '../art-manifest';
import { boardArtHref } from '../game/board-art';
import { CosDefs, DiscRim, StandeeRim } from '../cosmetics/svg';
import { AccAvatar, FrameDeco, NameText, TitleTag, avatarSrc } from '../cosmetics/ui';
import { CardBack } from '../game/CardBack';
import { FightFx } from '../game/FightFx';
import { DiceRoll, StaticDie } from '../game/fx/Dice';
import { DICE_MS, fightTimes } from '../game/fx/timing';
import { Finale, DragonShadow } from '../game/lux/Finale';
import { fightTier } from '../fxlevel';
import { go, me, prefs, toast } from '../store';
import { AchLoginGuide } from './Achievements';
import { Icon } from '../icons';
import { packLook } from '../pack-look';
import '../cosmetics/cosmetics.css';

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
function BoardThumb({ k }: { k: string }) {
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

/** 宝库分页：每页几类奖励（「形象」页另有账号头像） */
const VAULT_TABS: { id: string; name: string; icon: string; kinds: RewardKind[] }[] = [
  { id: 'portrait', name: '立绘', icon: '🖼', kinds: ['portrait'] },
  { id: 'look', name: '形象', icon: '👤', kinds: ['avframe', 'name', 'title', 'frame'] },
  { id: 'table', name: '骰子与棋子', icon: '🎲', kinds: ['dice', 'base', 'back'] },
  { id: 'fx', name: '特效', icon: '✨', kinds: ['kill', 'hit', 'finale', 'land', 'aura'] },
  { id: 'board', name: '版图', icon: '🗺', kinds: ['board'] },
];
const TAB_KEY = 'tl.vault.tab';
const PACK_KEY = 'tl.vault.pack';
/** 只有自己看得到的几类（其余在线时别人也看得到） */
const SELF_ONLY = new Set<RewardKind>(['dice', 'board', 'back', 'kill', 'hit', 'finale']);
/** 有角色的扩展，按图鉴顺序 */
const CHAR_PACKS = PACKS.filter((p) => CHARACTERS.some((c) => c.pack === p.id));
/** 每个角色至少排两套替换立绘，没画好的位置先占着 */
const PLANNED = 2;
/** 宝库里列出来的奖励（商店里还在绘制中、也没买的替换立绘先不列） */
const listed = (k: RewardKind, unlocked: Set<string>) => REWARDS.filter((x) => x.kind === k && !(x.art && !unlocked.has(x.id) && !hasVariantArt(x.char!, x.variant)));

/** 当前是否装备着这件 */
function isOn(r: RewardDef, eq: Equip): boolean {
  if (r.kind === 'portrait') return eq.art[r.char!] === r.variant;
  if (r.kind === 'board') return myBoardStyle.value === r.key;
  return eq[r.kind] === r.key;
}

export function VaultView() {
  const account = achAccount.value;
  const mine = account ? cosMine.value : null;
  const eq = mine?.equip ?? DEFAULT_EQUIP;
  const unlocked = new Set(mine?.unlocked ?? REWARDS.filter((x) => x.base).map((x) => x.id));
  const achUnlocked = (id: string) => !!achMine.value?.unlocks[id];
  const pts = mine?.points ?? (achMine.value ? pointsOf(Object.keys(achMine.value.unlocks)) : 0);
  const name = account?.name ?? me.value?.name ?? '冒险者';
  const [demo, setDemo] = useState<Demo | null>(null);
  const [tab, setTabRaw] = useState(() => { const t = localStorage.getItem(TAB_KEY); return VAULT_TABS.some((x) => x.id === t) ? t! : VAULT_TABS[0].id; });
  const setTab = (t: string) => { setTabRaw(t); localStorage.setItem(TAB_KEY, t); };
  const cur = VAULT_TABS.find((x) => x.id === tab) ?? VAULT_TABS[0];
  useEffect(() => {
    if (!account) return;
    void loadCosmetics();
    if (!achMine.value) void syncAch();
  }, [account?.id]);

  const pick = async (r: RewardDef) => {
    // 版图画风：晨雾游客也能用；选了就切到重绘版图
    if (r.kind === 'board') {
      if (await pickBoardStyle(r.key as BoardStyleKey)) toast(`版图换成【${r.name}】`);
      return;
    }
    if (!account) return toast('登录正式账号后才能装备');
    // 商店专属款：没买的点一下去商店
    if (r.shop && !unlocked.has(r.id)) return go('/shop');
    if (!unlocked.has(r.id)) return toast(`还没解锁：${sourceText(r.id, achUnlocked)}`);
    if (r.kind === 'portrait') {
      // 再点一次已装备的立绘：换回默认
      await equipReward('portrait', `${r.char}_${isOn(r, eq) ? '' : r.variant}`);
      return;
    }
    if (r.kind === 'title' && isOn(r, eq)) {
      await equipReward('title', '');
      return;
    }
    const ok = await equipReward(r.kind, r.key);
    if (!ok) return;
    const d = demoOf(r, eq);
    if (d) setDemo(d);
  };

  const tierMax = POINT_TIERS[POINT_TIERS.length - 1].points;
  const avatars: { v: string; label: string }[] = account && mine ? [
    { v: '', label: '名字首字' },
    ...mine.played.filter((c) => CHARACTER[c]).map((c) => ({ v: `char:${c}`, label: CHARACTER[c].name })),
    ...REWARDS.filter((x) => x.kind === 'portrait' && unlocked.has(x.id)).map((x) => ({ v: `portrait:${x.key}`, label: x.name })),
  ] : [];

  return (
    <>
      {!account && <AchLoginGuide what="宝库（成就奖励）" />}
      {account && (
        <section class="panel vault-top">
          <div class="prof-top">
            <AccAvatar look={publicLook(eq)} name={name} size={56} />
            <div class="acc-txt">
              <NameText look={publicLook(eq)} name={name} />
              <TitleTag k={eq.title} />
            </div>
          </div>
          <div class="vault-pts">
            <span class="muted">成就点数</span>
            <b>{pts}</b>
            <small class="muted">满分 {TOTAL_POINTS} · 已解锁 {[...unlocked].filter((id) => !REWARDS.find((x) => x.id === id)?.base).length} / {REWARDS.filter((x) => !x.base).length} 件奖励</small>
          </div>
          <div class="vault-tiers" title="累计成就点数到这些档位时解锁分档奖励">
            <div class="vault-track"><i style={{ width: `${Math.min(100, (pts / tierMax) * 100)}%` }} /></div>
            {POINT_TIERS.map((t) => (
              <span class={`vault-tier ${pts >= t.points ? 'on' : ''}`} style={{ left: `${(t.points / tierMax) * 100}%` }} title={t.rewards.map((id) => REWARDS.find((x) => x.id === id)?.name).join('、')}>
                <i>{pts >= t.points ? '✓' : '🔒'}</i>
                <small>{t.points} 点</small>
              </span>
            ))}
          </div>
        </section>
      )}
      <nav class="vault-tabs" role="tablist" aria-label="奖励分类">
        {VAULT_TABS.map((t) => {
          const all = t.kinds.flatMap((k) => listed(k, unlocked));
          const got = all.filter((x) => unlocked.has(x.id)).length;
          return (
            <button type="button" role="tab" aria-selected={t.id === cur.id} class={`vault-tab ${t.id === cur.id ? 'on' : ''}`} onClick={() => setTab(t.id)}>
              <i>{t.icon}</i><span>{t.name}</span><em>{got}/{all.length}</em>
            </button>
          );
        })}
        <span class="vault-tabs-note" title="外观奖励不改变任何规则和数值">🎭 只换样子，不影响输赢</span>
      </nav>

      {cur.id === 'look' && account && mine && (
        <section class="vault-sec">
          <h2>🖼 账号头像 <small>可以选玩过的角色立绘，或解锁的替换立绘（大厅、房间座位、战绩页显示）</small></h2>
          <div class="vault-avatars">
            {avatars.map((a) => {
              const src = avatarSrc(a.v);
              return (
                <button type="button" class={`vault-ava ${eq.avatar === a.v ? 'on' : ''}`} title={a.label} onClick={() => void equipReward('avatar', a.v)}>
                  <span class="acc-ava-in">{src ? <img decoding="async" src={src} alt="" onError={hideOnError} /> : <b>{name.slice(0, 1)}</b>}</span>
                  <small>{a.label}</small>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {cur.kinds.map((k) => <KindSec k={k} eq={eq} unlocked={unlocked} name={name} pick={pick} achUnlocked={achUnlocked} charWins={mine?.charWins ?? {}} />)}

      <DemoLayer demo={demo} name={name} onDone={() => setDemo(null)} />
    </>
  );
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

/** 已解锁的写来源，未解锁的写获得条件（角色替换立绘带上进度） */
function condText(r: RewardDef, has: boolean, achUnlocked: (id: string) => boolean, charWins: Record<string, number>): string {
  const s = sourceOf(r.id);
  if (!s || s.kind === 'base') return '默认';
  if (s.kind === 'charwins') return has ? `用${CHARACTER[s.char]?.name}赢下 ${s.wins} 局` : `${sourceText(r.id)}（已赢 ${Math.min(charWins[s.char] ?? 0, s.wins)} 局）`;
  if (s.kind === 'shop') return has ? '🛒 商店购入' : sourceText(r.id);
  if (!has) return sourceText(r.id, achUnlocked);
  return s.kind === 'ach' ? `来自【${ACH[s.ach]?.name}】` : `成就点数 ${s.points} 档`;
}

function KindSec({ k, eq, unlocked, name, pick, achUnlocked, charWins }: { k: RewardKind; eq: Equip; unlocked: Set<string>; name: string; pick: (r: RewardDef) => void; achUnlocked: (id: string) => boolean; charWins: Record<string, number> }) {
  const list = listed(k, unlocked);
  const got = list.filter((x) => unlocked.has(x.id)).length;
  const card = (r: RewardDef) => {
    const has = unlocked.has(r.id);
    const on = isOn(r, eq);
    return (
      <button type="button" class={`vault-card ${has ? '' : 'locked'} ${on ? 'on' : ''} ${r.shop ? `shop t-${r.shop}` : ''}`} title={has ? (r.kind === 'portrait' && on ? '再点一次换回默认立绘' : '点一下装备') : sourceText(r.id, achUnlocked)}
        onClick={() => pick(r)} data-reward={r.id}>
        <div class="vault-show"><Show r={r} eq={eq} name={name} /></div>
        {r.shop && <i class="vault-shoptag" title="商店专属">🛒</i>}
        <b>{r.name}</b>
        <p>{r.desc}</p>
        <span class="vault-cond">{condText(r, has, achUnlocked, charWins)}</span>
      </button>
    );
  };
  // 替换立绘：先按扩展分页，再按角色分组；每组先放「默认」原画，再放各套变体，没画好的位置显示「绘制中」
  if (k === 'portrait') return <PortraitSec list={list} got={got} eq={eq} unlocked={unlocked} card={card} />;
  return (
    <section class="vault-sec">
      <h2>{KIND_ZH[k].icon} {KIND_ZH[k].name} <Vis k={k} /> <small>{got} / {list.length} · {KIND_ZH[k].hint}</small></h2>
      <div class="vault-grid">
        {k === 'title' && (
          <button type="button" class={`vault-card ${!eq.title ? 'on' : ''}`} onClick={() => void equipReward('title', '')}>
            <div class="vault-show"><span class="vault-title">{name}</span></div>
            <b>不戴称号</b>
            <p>名字旁边什么都不显示</p>
          </button>
        )}
        {k === 'board' && (
          <button type="button" class={`vault-card ${myBoardStyle.value === 'classic' ? 'on' : ''}`} onClick={() => { void pickBoardStyle('classic'); toast('版图换回【经典】'); }}>
            <div class="vault-show"><BoardThumb k="classic" /></div>
            <b>经典</b>
            <p>原版扫描图</p>
            <span class="vault-cond">始终可选</span>
          </button>
        )}
        {list.map(card)}
      </div>
    </section>
  );
}


/** 这类外观谁看得到：👁 只有自己 / 👥 在线时大家 */
function Vis({ k }: { k: RewardKind }) {
  const self = SELF_ONLY.has(k);
  return <i class={`vault-vis ${self ? 'self' : 'all'}`} title={self ? '只有你自己看得到' : '在线对局里其他玩家也看得到'}>{self ? '👁 自己看' : '👥 大家看'}</i>;
}

function PortraitSec({ list, got, eq, unlocked, card }: { list: RewardDef[]; got: number; eq: Equip; unlocked: Set<string>; card: (r: RewardDef) => JSX.Element }) {
  const [pack, setPackRaw] = useState(() => { const p = localStorage.getItem(PACK_KEY); return CHAR_PACKS.some((x) => x.id === p) ? p! : 'base'; });
  const setPack = (p: string) => { setPackRaw(p); localStorage.setItem(PACK_KEY, p); };
  const chars = CHARACTERS.filter((c) => c.pack === pack);
  return (
    <section class="vault-sec">
      <h2>{KIND_ZH.portrait.icon} {KIND_ZH.portrait.name} <Vis k="portrait" /> <small>{got} / {list.length} · 每个角色单独换，点「默认」换回原画</small></h2>
      <div class="vault-packs" role="tablist" aria-label="扩展">
        {CHAR_PACKS.map((p) => {
          const [ic, col] = packLook(p.id);
          const rs = list.filter((r) => CHARACTER[r.char!]?.pack === p.id);
          const n = CHARACTERS.filter((c) => c.pack === p.id).length;
          return (
            <button type="button" role="tab" aria-selected={p.id === pack} class={`vault-pack ${p.id === pack ? 'on' : ''}`} style={{ '--pk': col } as Record<string, string>}
              title={`${p.name}：${n} 名角色`} onClick={() => setPack(p.id)}>
              <i><Icon name={ic} /></i><span>{p.id === 'base' ? '基础' : p.name}</span>
              <em>{rs.length ? `${rs.filter((r) => unlocked.has(r.id)).length}/${rs.length}` : '🎨'}</em>
            </button>
          );
        })}
      </div>
      <div class="vault-chars">
        {chars.map(({ id: c, name }) => {
          const rs = list.filter((r) => r.char === c);
          const def = !eq.art[c];
          return (
            <div class="vault-char" key={c}>
              <h3>{hasCharArt(c) && <img class="vault-char-ava" decoding="async" src={charArtV(c, undefined, true)} alt="" onError={hideOnError} />}{name}<small>{rs.length ? `${rs.filter((r) => unlocked.has(r.id)).length} / ${rs.length}` : ''}</small></h3>
              <div class="vault-grid">
                <button type="button" class={`vault-card ${def ? 'on' : ''}`} title="原版立绘" onClick={() => { if (!def) void equipReward('portrait', `${c}_`); }}>
                  <div class="vault-show"><span class="vault-portrait">{hasCharArt(c) && <img decoding="async" src={charArtV(c, undefined, true)} alt="" onError={hideOnError} />}</span></div>
                  <b>默认</b>
                  <span class="vault-cond">始终可选</span>
                </button>
                {rs.map(card)}
                {Array.from({ length: Math.max(0, PLANNED - rs.length) }, () => (
                  <div class="vault-card vault-wip" aria-label="绘制中">
                    <div class="vault-show"><span class="vault-portrait"><i>🎨</i></span></div>
                    <b>绘制中</b>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
