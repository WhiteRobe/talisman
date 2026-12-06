import { hasUi } from '../ui-art';
// 商店：用金冠币买商店专属外观（成就奖励仍然只挂成就）。放在“我的”页里，和宝库并列（#/shop 直接打开）。
// 顶部是余额和今天的进度；首屏“今日精选”每天换几件、打折；下面按类别列全部商品。点商品看大图 / 试一试，买前确认，买下自动进宝库，详情里可以当场换上（平时换装在设置 → 装扮）。
// 价格、余额、能不能买全以服务端为准；只有登录正式账号能进。
import { useEffect, useState } from 'preact/hooks';
import { COIN_NAME, TIER_ZH, type LedgerRow } from '../../shared/coins';
import { DEFAULT_EQUIP, KIND_ZH, REWARD, SHOP_ITEMS, type Equip, type RewardDef, type RewardKind } from '../../shared/rewards';
import { charArtV, hasCharArt, hasVariantArt, hideOnError } from '../art';
import { achAccount } from '../achievements/store';
import { cosMine, equipReward, loadCosmetics, myBoardStyle } from '../cosmetics/store';
import { Icon } from '../icons';
import { me } from '../store';
import { Seg } from '../ui/controls';
import { buy, ledgerText, loadLedger, loadShop, shopState } from '../shop/store';
import { AchLoginGuide } from './Achievements';
import { DemoLayer, Show, demoOf, type Demo } from '../cosmetics/Show';
import '../shop/shop.css';

const KIND_ORDER = [...new Set(SHOP_ITEMS.map((x) => x.kind))];

/** 这件是不是正装备着 */
function equipped(r: RewardDef, eq: Equip): boolean {
  if (r.kind === 'portrait') return eq.art[r.char!] === r.variant;
  if (r.kind === 'board') return myBoardStyle.value === r.key;
  return eq[r.kind] === r.key;
}

/** 替换立绘没画好：不上架 */
const wip = (r: RewardDef) => !!r.art && (r.char ? !hasVariantArt(r.char, r.variant) : !hasUi('tables', r.key));

function Price({ n, was }: { n: number; was?: number }) {
  return <span class="shop-cost"><Icon name="crown_coin" size={16} /><b>{n}</b>{was && was !== n && <s>{was}</s>}</span>;
}

/** 每日任务三档的星级图标（简单 / 中等 / 困难） */
const DAILY_TIER = ['daily_easy', 'daily_mid', 'daily_hard'];

export function ShopView() {
  const account = achAccount.value;
  const st = account ? shopState.value : null;
  const eq = (account && cosMine.value?.equip) || DEFAULT_EQUIP;
  const name = account?.name ?? me.value?.name ?? '冒险者';
  const [kind, setKind] = useState<RewardKind | 'all'>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [demo, setDemo] = useState<Demo | null>(null);
  const [ledger, setLedger] = useState<LedgerRow[] | null>(null);
  const [showLedger, setShowLedger] = useState(false);
  useEffect(() => {
    if (!account) return;
    void loadShop();
    void loadCosmetics();
  }, [account?.id]);
  useEffect(() => {
    if (showLedger && account) loadLedger().then(setLedger).catch(() => setLedger([]));
  }, [showLedger, st?.balance]);

  if (!account) return <AchLoginGuide what="商店" note="商店只在正式账号里有：单机和在线对局打完都会结算金冠币（按胜负、表现和难度），攒够了来换商店专属的骰子、卡背、底座、特效和替换立绘。" />;
  if (!st) return <div class="empty-hint">打开商店……</div>;

  const owned = new Set(st.owned);
  const deals = new Map(st.deals.map((d) => [d.id, d.was]));
  const list = SHOP_ITEMS.filter((r) => kind === 'all' || r.kind === kind);
  const card = (r: RewardDef, deal = false) => {
    const has = owned.has(r.id);
    const price = st.prices[r.id];
    const w = wip(r) && !has;
    const poor = !has && !w && price !== undefined && price > st.balance;
    return (
      <button type="button" class={`shop-card t-${r.shop} ${has ? 'owned' : ''} ${poor ? 'poor' : ''} ${w ? 'wip' : ''} ${deal ? 'deal' : ''}`} onClick={() => setOpen(r.id)} data-item={r.id}
        title={has ? '已拥有：点开装备' : w ? '插画还在绘制中，画好了才上架' : poor ? `还差 ${price - st.balance} ${COIN_NAME}` : '点开看看'}>
        <span class="shop-tier">{TIER_ZH[r.shop!]}</span>
        {deal && <span class="shop-off">七折</span>}
        <div class="vault-show"><Show r={r} eq={eq} name={name} /></div>
        <b>{r.name}</b>
        <span class="shop-kind">{KIND_ZH[r.kind].icon} {KIND_ZH[r.kind].name}</span>
        <span class="shop-price">
          {has ? (equipped(r, eq) ? <em class="on">✓ 已装备</em> : <em>✓ 已拥有</em>) : w ? <em>🎨 绘制中</em> : <Price n={price} was={deals.get(r.id)} />}
        </span>
      </button>
    );
  };
  const pct = Math.min(100, (st.today / st.cap) * 100);

  return (
    <>
      <section class="panel shop-top">
        <span class="shop-bal" title={`${COIN_NAME}余额`}>
          <Icon name="crown_coin" size={40} />
          <b key={st.balance} class="shop-bal-n">{st.balance}</b>
          <small>{COIN_NAME}</small>
        </span>
        <div class="shop-today" title={`今天从对局里拿到 ${st.today}，每天最多 ${st.cap}`}>
          <span class="shop-today-l"><Icon name="fight" size={14} /> 今日 <b>{st.today}</b> / {st.cap}</span>
          <div class="shop-track"><i style={{ width: `${pct}%` }} /></div>
        </div>
        <button type="button" class={`btn small ${showLedger ? 'on' : ''}`} onClick={() => setShowLedger(!showLedger)} title="收支记录">📜 记录</button>
      </section>

      {st.daily && (
        <section class="panel shop-daily" aria-label="今日任务">
          <h3><Icon name="daily" size={22} />今日任务<small>每天 0 点换新 · 奖励不占对局上限</small></h3>
          <div class="sd-list">
            {st.daily.quests.map((q, i) => (
              <div class={`sd-q ${q.done ? 'done' : ''}`}>
                <i class="sd-ic" aria-hidden="true">{q.done ? '✓' : q.icon}</i>
                <span class="sd-t"><Icon name={DAILY_TIER[i] ?? 'daily'} size={18} class="sd-tier" />{q.text}</span>
                <div class="sd-bar"><i style={{ width: `${(q.progress / q.goal) * 100}%` }} /></div>
                <span class="sd-n">{q.progress}/{q.goal}</span>
                <span class="sd-r"><Icon name="crown_coin" size={14} />{q.reward}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {showLedger && (
        <section class="panel shop-ledger">
          {!ledger ? <div class="empty-hint">加载中……</div> : !ledger.length ? <div class="empty-hint">还没有收支，打完一局就有了</div> : (
            <ul>
              {ledger.map((x) => (
                <li class={x.kind}>
                  <span class="sl-ic">{x.kind === 'buy' ? '🛒' : x.ref.startsWith('r:') ? '🌐' : '🏠'}</span>
                  <span class="sl-t">{ledgerText(x)}{x.kind === 'earn' && x.total !== undefined && x.total > x.amount && <small title="被每日上限扣掉"> ⛔−{x.total - x.amount}</small>}</span>
                  <time>{new Date(x.at).toLocaleString()}</time>
                  <b>{x.amount > 0 ? '+' : ''}{x.amount}</b>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {st.deals.length > 0 && (
        <section class="vault-sec shop-deals">
          <h2>✨ 今日精选 <small>每天换 {st.deals.length} 件 · 七折</small></h2>
          <div class="vault-grid">{st.deals.map((d) => REWARD[d.id] && card(REWARD[d.id], true))}</div>
        </section>
      )}

      <section class="vault-sec">
        <h2>🛒 全部商品 <small>{SHOP_ITEMS.filter((r) => owned.has(r.id)).length} / {SHOP_ITEMS.length} 已拥有</small></h2>
        <div class="shop-filter">
          <Seg label="商品类别" value={kind} set={setKind} small wrap
            list={[['all', '全部'] as [RewardKind | 'all', string], ...KIND_ORDER.map((k) => [k, `${KIND_ZH[k].icon} ${KIND_ZH[k].name}`] as [RewardKind | 'all', string])]} />
        </div>
        <div class="vault-grid">{list.map((r) => card(r))}</div>
      </section>

      {open && REWARD[open] && <Preview r={REWARD[open]} eq={eq} name={name} owned={owned.has(open)} price={st.prices[open]} was={deals.get(open)} balance={st.balance}
        onClose={() => setOpen(null)} onDemo={(d) => setDemo(d)} />}
      <DemoLayer demo={demo} name={name} onDone={() => setDemo(null)} />
    </>
  );
}

/** 商品详情：大图 / 试一试，买前确认，买下后一键装备 */
function Preview({ r, eq, name, owned, price, was, balance, onClose, onDemo }: {
  r: RewardDef; eq: Equip; name: string; owned: boolean; price?: number; was?: number; balance: number; onClose: () => void; onDemo: (d: Demo) => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bought, setBought] = useState(false);
  const w = wip(r) && !owned;
  const on = equipped(r, eq);
  const short = price !== undefined ? price - balance : 0;
  const d = demoOf(r, eq);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  const doBuy = async () => {
    setBusy(true);
    const ok = await buy(r.id);
    setBusy(false);
    setConfirm(false);
    if (ok) setBought(true);
  };
  const equip = () => {
    if (r.kind === 'portrait') void equipReward('portrait', `${r.char}_${on ? '' : r.variant}`);
    else if (r.kind === 'title' && on) void equipReward('title', '');
    else void equipReward(r.kind, r.key);
    if (!on && d) onDemo(d);
  };
  return (
    <div class="modal shop-modal" onClick={onClose}>
      <div class={`shop-pv t-${r.shop} ${bought ? 'bought' : ''}`} onClick={(e) => e.stopPropagation()}>
        <button type="button" class="sum-x" title="关闭（Esc）" onClick={onClose}>✕</button>
        <div class="shop-pv-show">
          {r.kind === 'portrait'
            ? <div class={`shop-pv-art ${w ? 'wip' : ''}`}>{hasCharArt(r.char!) && <img src={charArtV(r.char!, r.variant)} alt="" onError={hideOnError} />}{w && <em>🎨 插画绘制中</em>}</div>
            : <div class="vault-show big"><Show r={r} eq={eq} name={name} /></div>}
          {bought && <div class="shop-burst" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i style={{ '--a': `${i * 36}deg` } as Record<string, string>}><Icon name="crown_coin" size={16} /></i>)}</div>}
        </div>
        <div class="shop-pv-info">
          <span class="shop-tier">{TIER_ZH[r.shop!]}</span>
          <h3>{r.name}</h3>
          <p class="shop-pv-kind">{KIND_ZH[r.kind].icon} {KIND_ZH[r.kind].name}</p>
          <p>{r.desc}</p>
          <p class="note">{KIND_ZH[r.kind].hint}</p>
          {bought && <p class="shop-got">🎉 已放进宝库</p>}
          <div class="shop-pv-btns">
            {d && <button type="button" class="btn" onClick={() => onDemo(demoOf(r, eq)!)}>▶ 试一试</button>}
            {owned ? (
              <button type="button" class={`btn primary ${on ? 'on' : ''}`} onClick={equip} title={on && (r.kind === 'portrait' || r.kind === 'title') ? '再点一次换回默认' : undefined}>
                {on ? '✓ 已装备' : '✨ 装备'}
              </button>
            ) : w ? (
              <button type="button" class="btn" disabled>🎨 绘制中</button>
            ) : price === undefined ? null : confirm ? (
              <span class="shop-confirm">
                <span>花 <Price n={price} /> 买下？</span>
                <button type="button" class="btn primary" disabled={busy} onClick={doBuy}>✓ 买下</button>
                <button type="button" class="btn ghost" disabled={busy} onClick={() => setConfirm(false)}>✕ 算了</button>
              </span>
            ) : (
              <button type="button" class="btn primary" disabled={short > 0} onClick={() => setConfirm(true)} title={short > 0 ? `还差 ${short} ${COIN_NAME}` : undefined}>
                🛒 <Price n={price} was={was} />{short > 0 && <small class="shop-short">还差 {short}</small>}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
