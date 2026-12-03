import { useEffect, useState } from 'preact/hooks';
import { CHARACTER } from '../../data';
import { api, type MatchRow } from '../api';
import { listSaves } from '../game/offline';
import { go, me } from '../store';

/** 战绩：在线对局（登录用户）+ 本机已结束的单机对局，都可以复盘 */
export function Stats() {
  const [rows, setRows] = useState<MatchRow[] | null>(null);
  useEffect(() => {
    api.me().then((u) => {
      me.value = u;
      if (!u.guest) api.matches().then(setRows).catch(() => setRows([]));
      else setRows([]);
    }).catch(() => setRows([]));
  }, []);
  const local = listSaves().filter((s) => s.summary.over);
  const mine = me.value && !me.value.guest ? me.value.id : null;
  const wins = rows?.filter((r) => r.winner_user && r.winner_user === mine).length ?? 0;
  return (
    <div class="page">
      <header class="page-top">
        <button type="button" class="btn ghost" onClick={() => go('/')}>← 返回</button>
        <h1>战绩与复盘</h1>
      </header>
      <div class="home-grid">
        <section class="panel">
          <h2>在线对局</h2>
          {rows === null ? <div class="empty-hint">加载中……</div> : !mine ? <div class="empty-hint">登录后可以查看在线战绩</div> : (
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
                <button class="btn small" onClick={() => go(`/replay/local:${s.id}`)}>复盘</button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
