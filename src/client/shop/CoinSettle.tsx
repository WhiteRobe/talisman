// 结局页的金冠币结算明细：一排小牌子依次飞入（图标 + 数字），最后是到账总数滚动上涨、几枚金冠币从总数里弹出来。
// 只有登录正式账号时显示；数字全是服务端算的（单机交给服务端回放后结算，在线取服务端已经写好的结果）。
import { useEffect, useState } from 'preact/hooks';
import { COIN_NAME, DAILY_CAP, type CoinSettle } from '../../shared/coins';
import { achAccount } from '../achievements/store';
import { Icon } from '../icons';
import { go } from '../store';
import { noteSettle } from './store';
import './shop.css';

/** 同一局只请求一次（总结收起再打开不重复请求） */
const cache = new Map<() => Promise<CoinSettle>, Promise<CoinSettle>>();

function useCount(to: number, delay: number) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now() + delay;
    const step = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - t0) / 900));
      setN(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, delay]);
  return n;
}

export function CoinSettleBar({ settle }: { settle: () => Promise<CoinSettle> }) {
  const [r, setR] = useState<CoinSettle | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    let p = cache.get(settle);
    if (!p) cache.set(settle, (p = settle()));
    p.then((x) => {
      if (!live) return;
      setR(x);
      noteSettle(x);
    }, (e) => {
      cache.delete(settle);
      if (live) setErr((e as Error).message);
    });
    return () => { live = false; };
  }, [settle, tries]);
  if (!achAccount.value) return null;
  if (err) {
    return (
      <div class="coin-settle cs-err">
        <Icon name="crown_coin" size={22} />
        <span title={err}>⚠ {err.length > 24 ? '没结算上' : err}</span>
        <button type="button" class="btn small ghost" title="再试一次" onClick={() => { setErr(null); setTries(tries + 1); }}>↻ 重试</button>
      </div>
    );
  }
  if (!r) return <div class="coin-settle cs-wait" aria-label="结算中"><Icon name="crown_coin" size={22} class="cs-spin" /><span class="muted">结算中……</span></div>;
  return <SettleView r={r} />;
}

function SettleView({ r }: { r: CoinSettle }) {
  const lines = r.calc.lines;
  const step = 160;
  const totalAt = (lines.length + (r.capped ? 1 : 0)) * step + 200;
  const n = useCount(r.amount, totalAt);
  return (
    <div class="coin-settle" title={`${COIN_NAME}：对局结束时按胜负、表现和难度结算，每天最多 ${DAILY_CAP}`}>
      <div class="cs-lines">
        {lines.map((l, i) => (
          <span class={`cs-chip ${l.mul ? 'mul' : ''} ${l.k === 'short' ? 'dim' : ''}`} style={{ '--i': String(i) } as Record<string, string>} title={l.label}>
            <i aria-hidden="true">{l.icon}</i>
            <span class="cs-lab">{l.label}{l.n ? ` ${l.n}` : ''}</span>
            {l.add !== undefined && <b>+{l.add}</b>}
            {l.mul !== undefined && <b>×{l.mul}</b>}
          </span>
        ))}
        {r.daily?.map((d, i) => (
          <span class="cs-chip daily" style={{ '--i': String(lines.length + i) } as Record<string, string>} title={`每日任务完成：${d.text}`}>
            <Icon name="daily" size={16} /><span class="cs-lab">{d.text}</span><b>+{d.reward}</b>
          </span>
        ))}
        {r.capped > 0 && (
          <span class="cs-chip cap" style={{ '--i': String(lines.length) } as Record<string, string>} title={`每天从对局里最多拿 ${DAILY_CAP}，超出的不发`}>
            <i aria-hidden="true">⛔</i><span class="cs-lab">今日上限</span><b>−{r.capped}</b>
          </span>
        )}
      </div>
      <div class="cs-total" style={{ '--d': `${totalAt}ms` } as Record<string, string>}>
        <span class="cs-coin">
          <Icon name="crown_coin" size={30} />
          {r.amount > 0 && [0, 1, 2, 3, 4].map((i) => <i class="cs-pop" style={{ '--j': String(i) } as Record<string, string>}><Icon name="crown_coin" size={14} /></i>)}
        </span>
        <b class="cs-n">+{n}</b>
        <span class="cs-bal" title="余额">
          <Icon name="crown_coin" size={14} /> {r.balance}
        </span>
        {r.dup && <small class="muted" title="这局之前已经结算过">已结算</small>}
        <button type="button" class="btn small ghost cs-shop" title="去商店" onClick={() => go('/shop')}>🛒 商店</button>
      </div>
    </div>
  );
}
