import { useEffect, useState } from 'preact/hooks';
import { ACHIEVEMENTS, BASE_CHARS, CATEGORY_ZH, COUNTERS, RARITY, TOTAL_POINTS, charWinKey, pointsOf, type AchCategory, type AchievementDef, type Rarity } from '../../shared/achievements';
import { KIND_ZH, REWARD } from '../../shared/rewards';
import { CHARACTER } from '../../data/chars';
import { charArt, hasCharArt, hideOnError } from '../art';
import { StaticDie } from '../game/fx/Dice';
import { NameText, TitleTag } from '../cosmetics/ui';
import { api } from '../api';
import { achAccount, achMine, achSync, syncAch } from '../achievements/store';
import { me } from '../store';
import { Login } from './Online';
import { Seg } from '../ui/controls';
import { debugDo, debugMode } from '../debug';
import { AchIcon } from '../achievements/AchIcon';
import { DebugToggle } from './Vault';
import '../achievements/achievements.css';

const CATS = Object.keys(CATEGORY_ZH) as AchCategory[];

/** 成就只在登录正式账号后开启：没登录 / 游客时的引导（带登录框），下面照样列出全部成就当预览 */
export function AchLoginGuide({ what = '成就', note }: { what?: string; note?: string }) {
  const u = me.value;
  return (
    <section class="panel ach-guide">
      <i class="ach-guide-ic">🏆</i>
      <div class="ach-guide-text">
        <b>登录后开启{what}</b>
        <span class="note">{u?.guest ? `游客没有${what}。` : ''}{note ?? '注册或登录正式账号后，单机和在线对局里达成的成就都记在账号上，换设备也不丢；解锁的成就还能换来骰子、底座、边框、称号等外观奖励。'}</span>
      </div>
      <div class="ach-login"><Login /></div>
    </section>
  );
}

/** 成就：总进度和点数、按分类的网格；没登录正式账号时显示登录引导。放在“我的”页的“成就”页签里（#/achievements 直接打开这一页签） */
export function AchievementsView() {
  const account = achAccount.value;
  const d = account ? achMine.value : null;
  const unlocks = d?.unlocks ?? {};
  const totals = d?.totals ?? {};
  const got = ACHIEVEMENTS.filter((a) => unlocks[a.id] !== undefined);
  const pts = pointsOf(got.map((a) => a.id));
  const pct = Math.round((got.length / ACHIEVEMENTS.length) * 100);
  const [cat, setCat] = useState<AchCategory | 'all'>('all');
  const [rates, setRates] = useState<{ players: number; counts: Record<string, number> } | null>(null);
  useEffect(() => {
    if (me.value === undefined) api.me().then((u) => (me.value = u)).catch(() => (me.value = null));
    api.achievementRates().then(setRates).catch(() => {});
  }, []);
  // 打开页面时以服务端为准：再拉一次
  useEffect(() => {
    if (account) void syncAch();
  }, [account?.id]);
  const sync = achSync.value;
  const medal = (r: Rarity) => got.filter((a) => a.rarity === r).length;
  const shown = cat === 'all' ? CATS : [cat];

  return (
    <>
      {!account ? <AchLoginGuide /> : (
        <section class="panel ach-top">
          <div class="ach-ring" style={{ '--p': pct } as Record<string, number>}><span><b>{pct}%</b><small>完成度</small></span></div>
          <div class="ach-sum">
            <span class="big">已解锁 <em>{got.length}</em> / {ACHIEVEMENTS.length} · 点数 <em>{pts}</em> / {TOTAL_POINTS}</span>
            <span class="ach-medals">
              {(Object.keys(RARITY) as Rarity[]).map((r) => <span class={`r-${r}`}><i />{RARITY[r].name} {medal(r)}</span>)}
            </span>
            <span class="muted">铜 {RARITY.bronze.points} 点，银 {RARITY.silver.points} 点，金 {RARITY.gold.points} 点。隐藏成就达成后才揭晓。点数和部分成就送外观奖励。</span>
          </div>
          <div class="ach-sync">
            <span>记在账号 <b>{account.name}</b> 上</span>
            <span class="note">{sync.state === 'busy' ? '正在同步…' : sync.state === 'error' ? `同步失败：${sync.msg ?? ''}` : '和服务器一致'}</span>
            <span class="ach-sync-btns">
              <button type="button" class="btn small" disabled={sync.state === 'busy'} onClick={() => void syncAch()}>刷新</button>
            </span>
          </div>
        </section>
      )}

      <div class="ach-tabs">
        <Seg label="成就分类" value={cat} set={setCat} list={[['all', '全部'], ...CATS.map((c): [typeof cat, string] => {
          const list = ACHIEVEMENTS.filter((a) => a.cat === c);
          return [c, `${CATEGORY_ZH[c]} ${list.filter((a) => unlocks[a.id] !== undefined).length}/${list.length}`];
        })]} />
      </div>

      {shown.map((c) => {
        const list = ACHIEVEMENTS.filter((a) => a.cat === c);
        return (
          <section class="ach-sec">
            <h2>{CATEGORY_ZH[c]} <small>{list.filter((a) => unlocks[a.id] !== undefined).length} / {list.length}</small></h2>
            <div class="ach-grid">
              {list.map((a) => <AchCard a={a} at={unlocks[a.id]} n={a.counter ? totals[a.counter] ?? 0 : 0} totals={totals} rate={rates && rates.players ? (rates.counts[a.id] ?? 0) / rates.players : null} />)}
            </div>
          </section>
        );
      })}
    </>
  );
}

const KIND_SHORT: Record<string, string> = { dice: '骰子', back: '卡背', base: '底座', frame: '边框', title: '称号', portrait: '立绘', kill: '击杀特效', hit: '受击特效', finale: '胜利特效', avframe: '头像框', name: '名字颜色', land: '落地特效', aura: '行动光环', board: '版图画风' };

/** 奖励的小样：骰子摆一颗、名字颜色和称号直接写出来，其余用类别图标 */
function RewardChip({ id }: { id: string }) {
  const r = REWARD[id];
  if (!r) return null;
  const mini = r.kind === 'dice' ? <StaticDie skin={r.key} size={14} />
    : r.kind === 'name' ? <NameText look={{ name: r.key }} name={r.name} />
    : r.kind === 'title' ? <TitleTag k={r.key} cls="ach-rw-ttl" />
    : <i>{KIND_ZH[r.kind].icon}</i>;
  const label = r.kind === 'name' || r.kind === 'title' ? `${KIND_SHORT[r.kind]}·` : `${KIND_SHORT[r.kind]}·${r.name}`;
  return <span class={`ach-rw k-${r.kind}`} title={`${KIND_ZH[r.kind].name}：${r.name}——${r.desc}`}>{r.kind === 'name' || r.kind === 'title' ? <><span>{label}</span>{mini}</> : <>{mini}<span>{label}</span></>}</span>;
}

/** 集章：基础版角色一格一格点亮（赢过的亮起） */
function Stamps({ totals }: { totals: Partial<Record<string, number>> }) {
  return (
    <div class="ach-stamps">
      {BASE_CHARS.map((c) => {
        const on = (totals[charWinKey(c)] ?? 0) > 0;
        return (
          <span class={`ach-stamp ${on ? 'on' : ''}`} title={`${CHARACTER[c]?.name ?? c}${on ? '：赢过' : '：还没赢过'}`}>
            {hasCharArt(c) ? <img decoding="async" loading="lazy" src={charArt(c, true)} alt="" onError={hideOnError} /> : <b>{(CHARACTER[c]?.name ?? c).slice(0, 1)}</b>}
          </span>
        );
      })}
    </div>
  );
}

function AchCard({ a, at, n, rate, totals }: { a: AchievementDef; at?: number; n: number; rate: number | null; totals: Partial<Record<string, number>> }) {
  const done = at !== undefined;
  const secret = !done && a.hidden;
  const rateText = rate === null ? null : `全站 ${rate < 0.01 && rate > 0 ? '<1' : Math.round(rate * 100)}% 解锁`;
  return (
    <div class={`ach-card r-${a.rarity}${done ? '' : ' locked'}${secret ? ' secret' : ''}`}>
      <AchIcon a={a} secret={secret} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <b>{secret ? '???' : a.name}</b>
        <p>{secret ? '隐藏成就，达成后揭晓' : a.desc}</p>
        {!done && a.counter && (
          <>
            <div class="ach-bar"><i style={{ width: `${Math.min(100, (n / a.goal!) * 100)}%` }} /></div>
            <div class="ach-meta"><span>{COUNTERS[a.counter]} {Math.min(n, a.goal!)} / {a.goal}</span></div>
          </>
        )}
        {a.counter === 'wonchars_base' && <Stamps totals={totals} />}
        {a.reward && !secret && <div class="ach-reward" title="解锁后得到的外观奖励（在 设置 → 装扮 里换上）">🎁 {a.reward.map((id) => <RewardChip id={id} />)}</div>}
        <div class="ach-meta">
          <span class="ach-rar">{RARITY[a.rarity].name} · {RARITY[a.rarity].points} 点</span>
          {done && <span>{new Date(at).toLocaleDateString()} 解锁</span>}
          {rateText && <span class="ach-rate">{rateText}</span>}
        </div>
      </div>
      {debugMode.value && <DebugToggle on={done} label={a.name} flip={() => debugDo('ach', { id: a.id, on: !done })} />}
    </div>
  );
}
