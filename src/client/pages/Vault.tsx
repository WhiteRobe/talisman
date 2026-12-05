// 宝库：外观奖励的收藏图鉴。告诉你有哪些、哪些已经拿到（什么时候、从哪来）、没拿到的怎么拿（带进度）。
// 换装不在这里，在设置 → 装扮。点一件能看示范（骰子掷一次、击杀 / 受击打一场、胜利特效放一遍）。
// 放在“我的”页的“宝库”页签（#/vault）。没登录正式账号时全部当未解锁列出来当预览。
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { CHARACTER, CHARACTERS, PACKS } from '../../data';
import { ACH, TOTAL_POINTS, pointsOf } from '../../shared/achievements';
import { DEFAULT_EQUIP, KIND_ZH, POINT_TIERS, REWARDS, sourceOf, sourceText, type Equip, type RewardDef, type RewardKind } from '../../shared/rewards';
import { charArtV, hasCharArt, hasVariantArt, hideOnError } from '../art';
import { achAccount, achMine, syncAch } from '../achievements/store';
import { cosMine, loadCosmetics } from '../cosmetics/store';
import { DemoLayer, LOOK_GROUPS, Show, Vis, demoOf, isOn, type Demo } from '../cosmetics/Show';
import { debugDo, debugMode } from '../debug';
import { Icon } from '../icons';
import { PackEmblem, packLook } from '../pack-look';
import { go, me } from '../store';
import { AchLoginGuide } from './Achievements';

const TAB_KEY = 'tl.vault.tab';
const PACK_KEY = 'tl.vault.pack';
/** 有角色的扩展，按图鉴顺序 */
const CHAR_PACKS = PACKS.filter((p) => CHARACTERS.some((c) => c.pack === p.id));
/** 每个角色至少排两套替换立绘，没画好的位置先占着 */
const PLANNED = 2;
/** 宝库里列出来的奖励（商店里还在绘制中、也没买的替换立绘先不列） */
const listed = (k: RewardKind, unlocked: Set<string>) => REWARDS.filter((x) => x.kind === k && !(x.art && !unlocked.has(x.id) && !hasVariantArt(x.char!, x.variant)));
const day = (t: number) => new Date(t).toLocaleDateString();

/** 卡片底下一行：拿到的写什么时候、从哪来；没拿到的写怎么拿（角色胜场带进度） */
function condText(r: RewardDef, has: boolean, at: number | undefined, achUnlocked: (id: string) => boolean, charWins: Record<string, number>): string {
  const s = sourceOf(r.id);
  if (!s || s.kind === 'base') return '一开始就有';
  if (!has) return s.kind === 'charwins' ? `${sourceText(r.id)}（${Math.min(charWins[s.char] ?? 0, s.wins)}/${s.wins}）` : sourceText(r.id, achUnlocked);
  const from = s.kind === 'charwins' ? `用${CHARACTER[s.char]?.name}赢 ${s.wins} 局` : s.kind === 'shop' ? '商店买下' : s.kind === 'ach' ? `【${ACH[s.ach]?.name}】` : `点数满 ${s.points}`;
  return at ? `${day(at)} · ${from}` : from;
}

interface Ctx {
  eq: Equip;
  unlocked: Set<string>;
  since: Record<string, number>;
  name: string;
  achUnlocked: (id: string) => boolean;
  charWins: Record<string, number>;
  pick: (r: RewardDef) => void;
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
  const [tab, setTabRaw] = useState(() => { const t = localStorage.getItem(TAB_KEY); return LOOK_GROUPS.some((x) => x.id === t) ? t! : LOOK_GROUPS[0].id; });
  const setTab = (t: string) => { setTabRaw(t); localStorage.setItem(TAB_KEY, t); };
  const cur = LOOK_GROUPS.find((x) => x.id === tab) ?? LOOK_GROUPS[0];
  useEffect(() => {
    if (!account) return;
    void loadCosmetics();
    if (!achMine.value) void syncAch();
  }, [account?.id]);

  // 点一件：有示范就放一遍；没买的商店款去商店看
  const pick = (r: RewardDef) => {
    const d = demoOf(r, eq);
    if (d) return setDemo(d);
    if (r.shop && !unlocked.has(r.id)) go('/shop');
  };
  const ctx: Ctx = { eq, unlocked, since: mine?.since ?? {}, name, achUnlocked, charWins: mine?.charWins ?? {}, pick };
  const tierMax = POINT_TIERS[POINT_TIERS.length - 1].points;

  return (
    <>
      {!account && <AchLoginGuide what="宝库" />}
      {account && (
        <section class="panel vault-top">
          <div class="vault-pts">
            <span class="muted">成就点数</span>
            <b>{pts}</b>
            <small class="muted">满分 {TOTAL_POINTS} · 已收集 {[...unlocked].filter((id) => !REWARDS.find((x) => x.id === id)?.base).length} / {REWARDS.filter((x) => !x.base).length} 件</small>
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
        {LOOK_GROUPS.map((t) => {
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

      {cur.kinds.map((k) => (k === 'portrait' ? <PortraitSec c={ctx} /> : <KindSec k={k} c={ctx} />))}

      <DemoLayer demo={demo} name={name} onDone={() => setDemo(null)} />
    </>
  );
}

/** 一件奖励的卡片 */
function Card({ r, c }: { r: RewardDef; c: Ctx }) {
  const has = c.unlocked.has(r.id);
  const on = has && isOn(r, c.eq);
  const demo = !!demoOf(r, c.eq);
  const dbg = debugMode.value && !r.base;
  return (
    <div class={`vault-card ${has ? 'got' : 'locked'} ${on ? 'on' : ''} ${r.shop ? `shop t-${r.shop}` : ''} ${demo ? 'demo' : ''}`} role={demo ? 'button' : undefined} tabIndex={demo ? 0 : undefined}
      title={demo ? '点一下看示范' : r.shop && !has ? '去商店看看' : undefined} onClick={() => c.pick(r)} data-reward={r.id}>
      <div class="vault-show"><Show r={r} eq={c.eq} name={c.name} />{demo && <i class="vault-play" aria-hidden="true">▶</i>}</div>
      {r.shop && <i class="vault-shoptag" title="商店专属">🛒</i>}
      {!has && <i class="vault-lock" aria-hidden="true">🔒</i>}
      <b>{r.name}</b>
      <p>{r.desc}</p>
      <span class={`vault-cond ${has ? 'ok' : ''}`}>{has && '✓ '}{condText(r, has, c.since[r.id], c.achUnlocked, c.charWins)}</span>
      {dbg && <DebugToggle on={has} label={r.name} flip={() => debugDo('reward', { id: r.id, on: !has })} />}
    </div>
  );
}

/** 调试模式：卡片右下角的解锁 / 清除开关 */
export function DebugToggle({ on, label, flip }: { on: boolean; label: string; flip: () => void }) {
  return (
    <button type="button" class={`dbg-flip ${on ? 'on' : ''}`} title={`${on ? '清除' : '解锁'}：${label}`} onClick={(e) => { e.stopPropagation(); flip(); }}>
      {on ? '🔓' : '🔒'}
    </button>
  );
}

function KindSec({ k, c }: { k: RewardKind; c: Ctx }) {
  const list = listed(k, c.unlocked);
  const got = list.filter((x) => c.unlocked.has(x.id)).length;
  return (
    <section class="vault-sec">
      <h2>{KIND_ZH[k].icon} {KIND_ZH[k].name} <Vis k={k} /> <small>{got} / {list.length}</small></h2>
      <div class="vault-grid">
        {k === 'board' && (
          <div class="vault-card got">
            <div class="vault-show"><Show r={{ id: 'board:classic', kind: 'board', key: 'classic', name: '经典', desc: '' }} eq={c.eq} name={c.name} /></div>
            <b>经典</b>
            <p>原版扫描图</p>
            <span class="vault-cond ok">✓ 一开始就有</span>
          </div>
        )}
        {list.map((r) => <Card r={r} c={c} />)}
      </div>
    </section>
  );
}

// 替换立绘：先按扩展分页，再按角色分组；每组先放原画，再放各套变体，没画好的位置显示「绘制中」
function PortraitSec({ c }: { c: Ctx }) {
  const list = listed('portrait', c.unlocked);
  const got = list.filter((x) => c.unlocked.has(x.id)).length;
  const [pack, setPackRaw] = useState(() => { const p = localStorage.getItem(PACK_KEY); return CHAR_PACKS.some((x) => x.id === p) ? p! : 'base'; });
  const setPack = (p: string) => { setPackRaw(p); localStorage.setItem(PACK_KEY, p); };
  const chars = CHARACTERS.filter((x) => x.pack === pack);
  return (
    <section class="vault-sec">
      <h2>{KIND_ZH.portrait.icon} {KIND_ZH.portrait.name} <Vis k="portrait" /> <small>{got} / {list.length}</small></h2>
      <div class="vault-packs" role="tablist" aria-label="扩展">
        {CHAR_PACKS.map((p) => {
          const col = packLook(p.id)[1];
          const rs = list.filter((r) => CHARACTER[r.char!]?.pack === p.id);
          const n = CHARACTERS.filter((x) => x.pack === p.id).length;
          return (
            <button type="button" role="tab" aria-selected={p.id === pack} class={`vault-pack ${p.id === pack ? 'on' : ''}`} style={{ '--pk': col } as Record<string, string>}
              title={`${p.name}：${n} 名角色`} onClick={() => setPack(p.id)}>
              <i><PackEmblem id={p.id} /></i><span>{p.id === 'base' ? '基础' : p.name}</span>
              <em>{rs.length ? `${rs.filter((r) => c.unlocked.has(r.id)).length}/${rs.length}` : '🎨'}</em>
            </button>
          );
        })}
      </div>
      <div class="vault-chars">
        {chars.map(({ id, name }) => {
          const rs = list.filter((r) => r.char === id);
          return (
            <div class="vault-char" key={id}>
              <h3>{hasCharArt(id) && <img class="vault-char-ava" decoding="async" src={charArtV(id, undefined, true)} alt="" onError={hideOnError} />}{name}<small>{rs.length ? `${rs.filter((r) => c.unlocked.has(r.id)).length} / ${rs.length}` : ''}</small></h3>
              <div class="vault-grid">
                <div class={`vault-card got ${!c.eq.art[id] ? 'on' : ''}`}>
                  <div class="vault-show"><span class="vault-portrait">{hasCharArt(id) && <img decoding="async" src={charArtV(id, undefined, true)} alt="" onError={hideOnError} />}</span></div>
                  <b>原画</b>
                  <span class="vault-cond ok">✓ 一开始就有</span>
                </div>
                {rs.map((r) => <Card r={r} c={c} />)}
                {Array.from({ length: Math.max(0, PLANNED - rs.length) }, (): JSX.Element => (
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
