import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { PageScene } from '../ui/PageScene';
import { CHARACTER } from '../../data';
import { NO_SERVER, api, matchWinnerNames, matchWon, type MatchRow, type MatchStatRow } from '../api';
import { deleteSave, listSaves } from '../game/offline';
import { buildSaveFile, downloadJson, replayToSave, saveFileName } from '../game/saveio';
import type { OfflineSave } from '../game/session';
import { go, me, toast } from '../store';
import { Seg } from '../ui/controls';
import { StatsView } from '../stats/StatsView';
import { AchievementsView } from './Achievements';
import { VaultView } from './Vault';
import { ShopView } from './Shop';
import { LeaderboardView } from './Leaderboard';
import { myEquip } from '../cosmetics/store';
import { achAccount } from '../achievements/store';
import { loadShop, shopState } from '../shop/store';
import { Icon } from '../icons';
import { DebugBar } from './DebugBar';
import { isAdmin } from '../debug';
import { AccAvatar, NameText, TitleTag } from '../cosmetics/ui';
import { publicLook } from '../../shared/rewards';
import '../achievements/achievements.css';

/** 当前页签（放在模块里：进复盘再回来还在原来的页签）。成就、宝库、商店页签走路由 #/achievements、#/vault、#/shop，不放在这里 */
const tab = signal<'list' | 'stats'>('list');

/** 导出一局的回放文件（别人导入后能看回放） */
function exportReplay(s: OfflineSave) {
  downloadJson(saveFileName('replay', s), buildSaveFile([s], 'replay'));
}

async function exportOnline(m: MatchRow) {
  try {
    const d = await api.replay(m.room_id);
    exportReplay(replayToSave(d.setup, d.history, m.room_id, m.finished_at));
  } catch (e) {
    toast(`导出失败：${(e as Error).message}`);
  }
}

/** 主页签：战绩（#/stats）、成就（#/achievements）、宝库（#/vault）、商店（#/shop）、排行（#/rank） */
const MAIN: { id: 'rec' | 'ach' | 'vault' | 'shop' | 'rank'; name: string; icon: string; path: string; online?: boolean; scene: string }[] = [
  { id: 'rec', name: '战绩', icon: 'chronicle', path: '/stats', scene: 'stats' },
  { id: 'ach', name: '成就', icon: 'trophy', path: '/achievements', online: true, scene: 'rank' },
  { id: 'vault', name: '宝库', icon: 'reward', path: '/vault', online: true, scene: 'vault' },
  { id: 'shop', name: '商店', icon: 'crown_coin', path: '/shop', online: true, scene: 'shop' },
  { id: 'rank', name: '排行', icon: 'podium', path: '/rank', online: true, scene: 'rank' },
];

/** “我的”：账号相关的唯一入口（首页右上角点头像进来）。
 *  战绩 = 在线对局（登录用户）+ 本机已结束的单机对局，都能复盘，另有“统计”；成就、宝库、商店要登录正式账号（没登录时是登录引导 + 预览） */
export function Stats({ tab: routeTab }: { tab?: 'ach' | 'vault' | 'shop' | 'rank' }) {
  const [rows, setRows] = useState<MatchRow[] | null>(null);
  // 统计用的在线战绩（带统计列）：切到统计页签才拉；未登录为 null
  const [statRows, setStatRows] = useState<MatchStatRow[] | null | undefined>(undefined);
  useEffect(() => {
    api.me().then((u) => {
      me.value = u;
      if (!u.guest) api.matches().then(setRows).catch(() => setRows([]));
      else {
        setRows([]);
        setStatRows(null);
      }
    }).catch(() => {
      setRows([]);
      setStatRows(null);
    });
  }, []);
  const mine = me.value && !me.value.guest ? me.value.id : null;
  useEffect(() => {
    if (tab.value !== 'stats' || !mine || statRows !== undefined) return;
    api.matchStats().then(setStatRows).catch(() => setStatRows([]));
  }, [tab.value, mine]);
  const [saves, setSaves] = useState(listSaves);
  const local = saves.filter((s) => s.summary.over);
  const main = routeTab ?? 'rec';
  const cur = routeTab ?? tab.value;
  const wins = rows?.filter((r) => matchWon(r, mine)).length ?? 0;
  const acc = achAccount.value;
  useEffect(() => { if (acc) void loadShop(); }, [acc?.id]);
  const coins = acc ? shopState.value?.balance : undefined;
  return (
    <div class="page">
      <PageScene id={MAIN.find((t) => t.id === main)?.scene ?? 'stats'} />
      <header class="page-top me-top">
        <button type="button" class="btn ghost" onClick={() => go('/')}>← 返回</button>
        {me.value ? (
          <span class="acc-chip">
            <AccAvatar look={publicLook(myEquip.value)} name={me.value.name} size={40} />
            <span class="acc-txt"><NameText look={publicLook(myEquip.value)} name={me.value.name} /><TitleTag k={myEquip.value.title} /></span>
            {coins !== undefined && <span class="me-coins" title="金冠币"><Icon name="crown_coin" size={18} /><b>{coins}</b></span>}
          </span>
        ) : <h1>我的</h1>}
        <span class="me-tools">
          {isAdmin.value && <DebugBar />}
          {me.value && !NO_SERVER && <button type="button" class="btn small ghost" title="退出登录" onClick={() => api.logout().finally(() => { me.value = null; go('/'); })}>🚪 退出</button>}
        </span>
      </header>
      <nav class="me-tabs" role="tablist" aria-label="我的">
        {MAIN.map((t) => (
          <button type="button" role="tab" aria-selected={t.id === main} class={`me-tab ${t.id === main ? 'on' : ''} ${t.online && !acc ? 'locked' : ''}`}
            title={t.online && !acc ? '登录正式账号后开启' : undefined} onClick={() => go(t.path)}>
            <Icon name={t.icon} size={20} /><span>{t.name}</span>{t.online && !acc && <em aria-hidden="true">🔒</em>}
          </button>
        ))}
      </nav>
      {main === 'rec' && (
        <div class="me-sub">
          <Seg label="战绩" value={cur} set={(v) => (tab.value = v as 'list' | 'stats')} list={[['list', '对局列表'], ['stats', '统计']]} />
        </div>
      )}
      {cur === 'rank' ? <LeaderboardView /> : cur === 'ach' ? <AchievementsView /> : cur === 'vault' ? <VaultView /> : cur === 'shop' ? <ShopView /> : cur === 'stats' ? <StatsView saves={saves} rows={mine ? statRows : null} myId={mine} /> : (
      <div class="home-grid">
        <section class="panel">
          <h2>在线对局</h2>
          {rows === null ? <div class="empty-hint">加载中……</div> : !mine ? <div class="empty-hint">登录后可以查看在线战绩<br /><button type="button" class="btn small" style={{ marginTop: '10px' }} onClick={() => go('/online')}>🔑 去登录</button></div> : (
            <>
              <p class="muted">共 {rows.length} 局，胜 {wins} 局</p>
              {!rows.length && <div class="empty-hint">还没有在线对局记录</div>}
              <div class="saves">
                {rows.map((m) => {
                  const ps = JSON.parse(m.players) as { name: string; character: string | null; userId: string | null }[];
                  return (
                    <div class="save">
                      <div class="save-main static">
                        <span>{ps.map((p) => `${p.name}${p.character ? '·' + (CHARACTER[p.character]?.name ?? '') : ''}`).join('　')}</span>
                        <small>{matchWon(m, mine) ? '🏆 你赢了' : matchWinnerNames(m) ? `${matchWinnerNames(m)}获胜` : '无人获胜'} · {m.rounds} 轮 · {new Date(m.finished_at).toLocaleString()}</small>
                      </div>
                      <button class="btn small" title="导出回放文件" onClick={() => exportOnline(m)}>导出</button>
                      <button class="btn small" onClick={() => go(`/replay/${m.room_id}`)}>复盘</button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
        <section class="panel">
          <h2>本机对局</h2>
          {!local.length && <div class="empty-hint">还没有打完的单机对局</div>}
          <div class="saves">
            {local.map((s) => (
              <div class="save">
                <div class="save-main static">
                  <span>{s.seats.map((x, i) => `${x.name}${s.summary.chars[i] ? '·' + CHARACTER[s.summary.chars[i]!]?.name : ''}`).join('　')}</span>
                  <small>{s.summary.winners?.join('、') ?? s.summary.winner ?? '无人'}获胜 · {s.summary.round} 轮 · {new Date(s.updatedAt).toLocaleString()}</small>
                </div>
                <button class="btn small" title="导出回放文件" onClick={() => exportReplay(s)}>导出</button>
                <button class="btn small" onClick={() => go(`/replay/local:${s.id}`)}>复盘</button>
                <button class="btn small ghost st-del" title="从这台设备上删掉这局" onClick={() => {
                  if (!confirm('删除这局的记录？删了就没法再看回放了。')) return;
                  deleteSave(s.id);
                  setSaves(listSaves());
                }}>删除</button>
              </div>
            ))}
          </div>
        </section>
      </div>
      )}
    </div>
  );
}
