import { useEffect, useState } from 'preact/hooks';
import { ACHIEVEMENTS, CATEGORY_ZH, COUNTERS, RARITY, TOTAL_POINTS, pointsOf, type AchCategory, type AchievementDef, type Rarity } from '../../shared/achievements';
import { api } from '../api';
import { achData, achSync, syncAch } from '../achievements/store';
import { displayTotals } from '../achievements/local';
import { go, me } from '../store';
import { Login } from './Online';
import '../achievements/achievements.css';

const CATS = Object.keys(CATEGORY_ZH) as AchCategory[];

/** 成就页：总进度和点数、按分类的网格；没登录时提示登录后同步 */
export function Achievements() {
  const d = achData.value;
  const totals = displayTotals(d);
  const got = ACHIEVEMENTS.filter((a) => d.unlocks[a.id] !== undefined);
  const pts = pointsOf(got.map((a) => a.id));
  const pct = Math.round((got.length / ACHIEVEMENTS.length) * 100);
  const [cat, setCat] = useState<AchCategory | 'all'>('all');
  const [rates, setRates] = useState<{ players: number; counts: Record<string, number> } | null>(null);
  const [showLogin, setShowLogin] = useState(false);
  useEffect(() => {
    if (me.value === undefined) api.me().then((u) => (me.value = u)).catch(() => (me.value = null));
    api.achievementRates().then(setRates).catch(() => {});
  }, []);
  const u = me.value;
  const account = u && !u.guest ? u : null;
  const waiting = d.pending.unlocks.length + d.pending.progress.length;
  const sync = achSync.value;
  const medal = (r: Rarity) => got.filter((a) => a.rarity === r).length;
  const shown = cat === 'all' ? CATS : [cat];

  return (
    <div class="page">
      <header class="page-top">
        <button type="button" class="btn ghost" onClick={() => history.length > 1 ? history.back() : go('/')}>← 返回</button>
        <h1>成就</h1>
        <button type="button" class="btn small" onClick={() => go('/stats')}>战绩与复盘</button>
      </header>

      <section class="panel ach-top">
        <div class="ach-ring" style={{ '--p': pct } as Record<string, number>}><span><b>{pct}%</b><small>完成度</small></span></div>
        <div class="ach-sum">
          <span class="big">已解锁 <em>{got.length}</em> / {ACHIEVEMENTS.length} · 点数 <em>{pts}</em> / {TOTAL_POINTS}</span>
          <span class="ach-medals">
            {(Object.keys(RARITY) as Rarity[]).map((r) => <span class={`r-${r}`}><i />{RARITY[r].name} {medal(r)}</span>)}
          </span>
          <span class="muted">铜 {RARITY.bronze.points} 点，银 {RARITY.silver.points} 点，金 {RARITY.gold.points} 点。隐藏成就达成后才揭晓。</span>
        </div>
        <div class="ach-sync">
          {account ? (
            <>
              <span>已同步到账号 <b>{account.name}</b></span>
              <span class="note">{sync.state === 'busy' ? '正在同步…' : sync.state === 'error' ? `同步失败：${sync.msg ?? ''}` : waiting ? `还有 ${waiting} 条没传上去` : '本机和账号已经一致'}</span>
              <button type="button" class="btn small" disabled={sync.state === 'busy'} onClick={() => void syncAch()}>立即同步</button>
            </>
          ) : (
            <>
              <span>成就先存在这台设备上</span>
              <span class="note">{u?.guest ? '游客的成就不会同步。' : ''}登录后同步到账号，换设备也不丢。{waiting ? `已攒下 ${waiting} 条待同步。` : ''}</span>
              <button type="button" class="btn small primary" onClick={() => setShowLogin(!showLogin)}>{showLogin ? '收起' : '登录 / 注册'}</button>
            </>
          )}
        </div>
      </section>
      {!account && showLogin && <div class="ach-login"><Login /></div>}

      <div class="ach-tabs">
        <button type="button" class={`chip ${cat === 'all' ? 'on' : ''}`} onClick={() => setCat('all')}>全部</button>
        {CATS.map((c) => {
          const list = ACHIEVEMENTS.filter((a) => a.cat === c);
          return <button type="button" class={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{CATEGORY_ZH[c]} {list.filter((a) => d.unlocks[a.id] !== undefined).length}/{list.length}</button>;
        })}
      </div>

      {shown.map((c) => {
        const list = ACHIEVEMENTS.filter((a) => a.cat === c);
        return (
          <section class="ach-sec">
            <h2>{CATEGORY_ZH[c]} <small>{list.filter((a) => d.unlocks[a.id] !== undefined).length} / {list.length}</small></h2>
            <div class="ach-grid">
              {list.map((a) => <AchCard a={a} at={d.unlocks[a.id]} n={a.counter ? totals[a.counter] ?? 0 : 0} rate={rates && rates.players ? (rates.counts[a.id] ?? 0) / rates.players : null} />)}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function AchCard({ a, at, n, rate }: { a: AchievementDef; at?: number; n: number; rate: number | null }) {
  const done = at !== undefined;
  const secret = !done && a.hidden;
  const rateText = rate === null ? null : `全站 ${rate < 0.01 && rate > 0 ? '<1' : Math.round(rate * 100)}% 解锁`;
  return (
    <div class={`ach-card r-${a.rarity}${done ? '' : ' locked'}${secret ? ' secret' : ''}`}>
      <i class="ach-badge">{secret ? '?' : a.icon}</i>
      <div style={{ minWidth: 0, flex: 1 }}>
        <b>{secret ? '???' : a.name}</b>
        <p>{secret ? '隐藏成就，达成后揭晓' : a.desc}</p>
        {!done && a.counter && (
          <>
            <div class="ach-bar"><i style={{ width: `${Math.min(100, (n / a.goal!) * 100)}%` }} /></div>
            <div class="ach-meta"><span>{COUNTERS[a.counter]} {Math.min(n, a.goal!)} / {a.goal}</span></div>
          </>
        )}
        <div class="ach-meta">
          <span class="ach-rar">{RARITY[a.rarity].name} · {RARITY[a.rarity].points} 点</span>
          {done && <span>{new Date(at).toLocaleDateString()} 解锁</span>}
          {rateText && <span class="ach-rate">{rateText}</span>}
        </div>
      </div>
    </div>
  );
}
