// 装扮（首页右上角按钮进来，pages/Look.tsx）：从已经拥有的外观里挑着换上（还没拿到的去“我的 → 宝库”看怎么拿）。
// 版图风格人人可选（经典、晨雾）；其余要登录正式账号。点一件就换上，带示范的（骰子、击杀 / 受击、胜利特效）当场放一遍
import { useEffect, useState } from 'preact/hooks';
import { CHARACTER } from '../../data';
import { DEFAULT_EQUIP, KIND_ZH, REWARDS, type RewardDef } from '../../shared/rewards';
import { api } from '../api';
import { charArtV, hasCharArt, hideOnError } from '../art';
import { achAccount } from '../achievements/store';
import { BOARD_STYLES, cosMine, equipReward, loadCosmetics, myBoardStyle, pickBoardStyle, type BoardStyleKey } from '../cosmetics/store';
import { BoardThumb, DemoLayer, LOOK_GROUPS, Show, Vis, demoOf, isOn, type Demo } from '../cosmetics/Show';
import { avatarSrc } from '../cosmetics/ui';
import { me, toast } from '../store';
import { Sec } from './controls';

const GROUP_KEY = 'tl.look.group';

export function LookTab() {
  const account = achAccount.value;
  const mine = account ? cosMine.value : null;
  const [demo, setDemo] = useState<Demo | null>(null);
  const [g, setGRaw] = useState(() => { const t = localStorage.getItem(GROUP_KEY); return LOOK_GROUPS.some((x) => x.id === t) ? t! : LOOK_GROUPS[0].id; });
  const setG = (t: string) => { setGRaw(t); localStorage.setItem(GROUP_KEY, t); };
  useEffect(() => { if (account) void loadCosmetics(); }, [account?.id]);
  const name = account?.name ?? me.value?.name ?? '冒险者';

  // 没登录正式账号：只有版图风格能换
  if (!account || !mine) {
    return (
      <>
        <Sec title="版图风格"><BoardCards /></Sec>
        <div class="look-guest">
          <i aria-hidden="true">🔐</i>
          <span>{account ? '正在读取装扮……' : '登录正式账号后，成就和商店拿到的骰子、立绘、特效都在这里换'}</span>
        </div>
      </>
    );
  }

  const eq = mine.equip;
  const owned = new Set(mine.unlocked);
  const grp = LOOK_GROUPS.find((x) => x.id === g) ?? LOOK_GROUPS[0];
  const wear = async (r: RewardDef) => {
    if (r.kind === 'portrait') return void equipReward('portrait', `${r.char}_${isOn(r, eq) ? '' : r.variant}`);
    if (r.kind === 'title' && isOn(r, eq)) return void equipReward('title', '');
    if (!(await equipReward(r.kind, r.key))) return;
    const d = demoOf(r, eq);
    if (d) setDemo(d);
  };
  const tile = (r: RewardDef) => (
    <button type="button" class={`look-tile ${isOn(r, eq) ? 'on' : ''}`} title={r.desc} onClick={() => void wear(r)}>
      <div class="vault-show"><Show r={r} eq={eq} name={name} /></div>
      <b>{r.name}</b>
    </button>
  );

  return (
    <>
      <nav class="look-groups" role="tablist" aria-label="装扮分组">
        {LOOK_GROUPS.map((t) => (
          <button type="button" role="tab" aria-selected={t.id === grp.id} class={`look-group ${t.id === grp.id ? 'on' : ''}`} onClick={() => setG(t.id)}>
            <i>{t.icon}</i>{t.name}
          </button>
        ))}
      </nav>

      {grp.id === 'look' && (
        <Sec title="账号头像">
          <div class="look-grid">
            {[
              { v: '', label: '名字首字' },
              ...mine.played.filter((c) => CHARACTER[c]).map((c) => ({ v: `char:${c}`, label: CHARACTER[c].name })),
              ...REWARDS.filter((x) => x.kind === 'portrait' && owned.has(x.id)).map((x) => ({ v: `portrait:${x.key}`, label: x.name })),
            ].map((a) => {
              const src = avatarSrc(a.v);
              return (
                <button type="button" class={`look-tile ava ${eq.avatar === a.v ? 'on' : ''}`} onClick={() => void equipReward('avatar', a.v)}>
                  <span class="acc-ava-in">{src ? <img decoding="async" src={src} alt="" onError={hideOnError} /> : <b>{name.slice(0, 1)}</b>}</span>
                  <b>{a.label}</b>
                </button>
              );
            })}
          </div>
        </Sec>
      )}

      {grp.kinds.map((k) => {
        if (k === 'board') return <section class="st-sec"><h3 class="st-h"><span>{KIND_ZH.board.name}</span><Vis k="board" /></h3><BoardCards /></section>;
        if (k === 'portrait') return <PortraitPick key="portrait" owned={owned} tile={tile} />;
        const list = REWARDS.filter((x) => x.kind === k && owned.has(x.id));
        return (
          <section class="st-sec">
            <h3 class="st-h"><span>{KIND_ZH[k].name}</span><Vis k={k} /><small class="look-n">{list.length}</small></h3>
            <div class="look-grid">
              {k === 'title' && (
                <button type="button" class={`look-tile ${!eq.title ? 'on' : ''}`} onClick={() => void equipReward('title', '')}>
                  <div class="vault-show"><span class="vault-title">{name}</span></div>
                  <b>不戴</b>
                </button>
              )}
              {list.map(tile)}
            </div>
          </section>
        );
      })}
      <DemoLayer demo={demo} name={name} onDone={() => setDemo(null)} />
    </>
  );
}

/** 替换立绘：只列有替换立绘的角色，每人一行：原画 + 拥有的几套 */
function PortraitPick({ owned, tile }: { owned: Set<string>; tile: (r: RewardDef) => preact.JSX.Element }) {
  const eq = cosMine.value!.equip;
  const mine = REWARDS.filter((x) => x.kind === 'portrait' && owned.has(x.id));
  const chars = [...new Set(mine.map((r) => r.char!))];
  return (
    <section class="st-sec">
      <h3 class="st-h"><span>{KIND_ZH.portrait.name}</span><Vis k="portrait" /><small class="look-n">{mine.length}</small></h3>
      {!chars.length && <div class="look-empty"><i aria-hidden="true">🖼</i>还没有替换立绘</div>}
      {chars.map((c) => (
        <div class="look-char">
          <span class="look-char-n">{CHARACTER[c]?.name ?? c}</span>
          <div class="look-grid">
            <button type="button" class={`look-tile ${!eq.art[c] ? 'on' : ''}`} onClick={() => void equipReward('portrait', `${c}_`)}>
              <div class="vault-show"><span class="vault-portrait">{hasCharArt(c) && <img decoding="async" src={charArtV(c, undefined, true)} alt="" onError={hideOnError} />}</span></div>
              <b>原画</b>
            </button>
            {mine.filter((r) => r.char === c).map(tile)}
          </div>
        </div>
      ))}
    </section>
  );
}

/** 版图风格：经典 + 拿到的画风（游客也能用经典和晨雾） */
function BoardCards() {
  const cur = myBoardStyle.value;
  const open = BOARD_STYLES.filter((b) => b.key === 'classic' || REWARDS.find((x) => x.id === `board:${b.key}`)?.base || cosMine.value?.unlocked.includes(`board:${b.key}`));
  return (
    <div class="look-grid">
      {open.map((b) => (
        <button type="button" class={`look-tile ${b.key === cur ? 'on' : ''}`} onClick={() => void pickBoardStyle(b.key as BoardStyleKey)}>
          <div class="vault-show"><BoardThumb k={b.key} /></div>
          <b>{b.icon} {b.name}</b>
        </button>
      ))}
    </div>
  );
}

/** 恢复本页默认：全部换回默认外观（版图风格回到晨雾） */
export function resetLook() {
  void pickBoardStyle('mist');
  const cur = cosMine.value;
  if (!achAccount.value || !cur) return;
  const art = Object.fromEntries(Object.keys(cur.equip.art).map((c) => [c, '']));
  const { art: _a, ...slots } = DEFAULT_EQUIP;
  api.saveCosmetics({ ...slots, art } as never).then((c) => (cosMine.value = c)).catch((e) => toast(`没换回来：${(e as Error).message}`));
}

