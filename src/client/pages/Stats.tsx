import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { CHARACTER } from '../../data';
import { api, type MatchRow, type MatchStatRow } from '../api';
import { deleteSave, listSaves } from '../game/offline';
import { buildSaveFile, downloadJson, replayToSave, saveFileName } from '../game/saveio';
import type { OfflineSave } from '../game/session';
import { go, me, toast } from '../store';
import { Seg } from '../ui/controls';
import { StatsView } from '../stats/StatsView';
import { AchievementsView } from './Achievements';
import { VaultView } from './Vault';
import { ShopView } from './Shop';
import { myEquip } from '../cosmetics/store';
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

/** 战绩与成就：在线对局（登录用户）+ 本机已结束的单机对局，都可以复盘；“统计”页签汇总胜率、角色、结局、战斗等；
 *  “成就”页签就是原来的成就页（从 #/achievements 打开）；“宝库”是成就奖励的外观（从 #/vault 打开） */
export function Stats({ tab: routeTab }: { tab?: 'ach' | 'vault' | 'shop' }) {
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
  const cur = routeTab ?? tab.value;
  const wins = rows?.filter((r) => r.winner_user && r.winner_user === mine).length ?? 0;
  return (
    <div class="page">
      <header class="page-top">
        <button type="button" class="btn ghost" onClick={() => go('/')}>← 返回</button>
        <h1>战绩与成就</h1>
        {mine && me.value && (
          <span class="acc-chip" title="头像、头像框、名字颜色和称号在“💎 宝库”里换">
            <AccAvatar look={publicLook(myEquip.value)} name={me.value.name} size={34} />
            <span class="acc-txt"><NameText look={publicLook(myEquip.value)} name={me.value.name} /><TitleTag k={myEquip.value.title} /></span>
          </span>
        )}
        <Seg label="战绩页签" value={cur} set={(v) => {
          if (v === 'ach') return go('/achievements');
          if (v === 'vault') return go('/vault');
          if (v === 'shop') return go('/shop');
          tab.value = v;
          if (routeTab) go('/stats');
        }} list={[['list', '对局列表'], ['stats', '统计'], ['ach', '🏆 成就'], ['vault', '💎 宝库'], ['shop', '🛒 商店']]} />
      </header>
      {cur === 'ach' ? <AchievementsView /> : cur === 'vault' ? <VaultView /> : cur === 'shop' ? <ShopView /> : cur === 'stats' ? <StatsView saves={saves} rows={mine ? statRows : null} myId={mine} /> : (
      <div class="home-grid">
        <section class="panel">
          <h2>在线对局</h2>
          {rows === null ? <div class="empty-hint">加载中……</div> : !mine ? <div class="empty-hint">登录后可以查看在线战绩<br /><button type="button" class="btn small" style={{ marginTop: '10px' }} onClick={() => go('/online')}>去登录</button></div> : (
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
                        <small>{m.winner_user === mine ? '🏆 你赢了' : m.winner_name ? `${m.winner_name}获胜` : '无人获胜'} · {m.rounds} 轮 · {new Date(m.finished_at).toLocaleString()}</small>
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
                  <small>{s.summary.winner ?? '无人'}获胜 · {s.summary.round} 轮 · {new Date(s.updatedAt).toLocaleString()}</small>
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
