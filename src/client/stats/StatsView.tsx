// 战绩页的“统计”页签：总览、角色、结局、扩展、战斗与死亡、对手；点角色 / 结局等下钻看对局，点对局进复盘。
import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { CARD, CHARACTER, PACKS } from '../../data';
import { REG } from '../../engine/registry';
import type { GameDigest } from '../../shared/stats';
import type { MatchStatRow } from '../api';
import type { OfflineSave } from '../game/session';
import { go } from '../store';
import { Seg } from '../ui/controls';
import {
  ALL_FILTER, BASE_ONLY, OVERLAY_SEP, UNKNOWN, applyFilter, drillGames, endingKey, fmt1, fmtDuration, fmtPct, fmtRate, fromMatch, fromSave, summarize,
  type Drill, type StatFilter, type StatGame,
} from './aggregate';
import { countable, fillDigests, knownDigests } from './cache';
import { Bars, Donut, RateRing, Trend, type BarRow } from './charts';
import './stats.css';

// 筛选、排序和下钻放在模块里：进复盘再回来时还停在原处
const filter = signal<StatFilter>(ALL_FILTER);
const charSort = signal<'n' | 'rate'>('n');
const drill = signal<Drill | null>(null);

const charName = (id: string | null) => (id ? CHARACTER[id]?.name ?? id : '（未选角色）');
export function endingName(id: string): string {
  // 龙王覆盖：“原结局 + 龙王覆盖”（键见 endingKey）
  const i = id.indexOf(OVERLAY_SEP);
  if (i > 0) return `${endingName(id.slice(0, i))} + ${endingName(id.slice(i + 1))}覆盖`;
  if (id === 'command') return '谕令术（标准）';
  if (id === UNKNOWN) return '未记录';
  return REG.ending[id]?.name ?? CARD[id]?.name ?? id;
}
const packName = (id: string) => (id === BASE_ONLY ? '只开基础版' : PACKS.find((p) => p.id === id)?.name ?? id);

function drillTitle(d: Drill, rivals: Map<string, string>): string {
  if (d.kind === 'char') return `角色：${charName(d.id)}`;
  if (d.kind === 'ending') return `结局：${endingName(d.id)}`;
  if (d.kind === 'pack') return `扩展：${packName(d.id)}`;
  if (d.kind === 'cause') return `死因：${d.id}`;
  return `同局：${rivals.get(d.id) ?? d.id}`;
}

const dateText = (t: number) => new Date(t).toLocaleDateString();

/** 一局的一行描述（走势提示、下钻列表） */
function gameLine(g: StatGame): string {
  return `${g.won ? '胜' : '负'} · ${charName(g.char)} · ${g.rounds} 轮 · ${g.src === 'online' ? '在线' : '单机'} · ${dateText(g.at)}`;
}

/**
 * 统计页签。saves：本机全部存档；rows：在线战绩（未登录为 null，加载中为 undefined）；myId：账号 id
 */
export function StatsView({ saves, rows, myId }: { saves: OfflineSave[]; rows: MatchStatRow[] | null | undefined; myId: string | null }) {
  const mine = useMemo(() => saves.filter(countable), [saves]);
  const [digests, setDigests] = useState<Map<string, GameDigest>>(() => knownDigests(mine));
  const [left, setLeft] = useState(0);

  // 旧存档没有摘要：逐局重放补算（结果进缓存，下次直接用）
  useEffect(() => {
    const known = knownDigests(mine);
    setDigests(known);
    const todo = mine.filter((s) => !known.has(s.id));
    setLeft(todo.length);
    if (!todo.length) return;
    return fillDigests(todo, (id, g, n) => {
      setLeft(n);
      if (g) setDigests((m) => new Map(m).set(id, g));
    });
  }, [mine]);

  const all = useMemo(() => {
    const list: StatGame[] = [];
    for (const s of mine) {
      const g = fromSave(s, digests.get(s.id) ?? null);
      if (g) list.push(g);
    }
    if (myId) for (const r of rows ?? []) {
      const g = fromMatch(r, myId);
      if (g) list.push(g);
    }
    return list;
  }, [mine, digests, rows, myId]);

  const f = filter.value;
  const games = useMemo(() => applyFilter(all, f), [all, f]);
  const sum = useMemo(() => summarize(games), [games]);
  const seatCounts = useMemo(() => [...new Set(all.filter((g) => f.src === 'all' || g.src === f.src).map((g) => g.players))].sort((a, b) => a - b), [all, f.src]);
  const rivalNames = new Map(sum.rivals.map((r) => [r.id, r.name]));
  const d = drill.value;
  const drilled = d ? drillGames(games, d) : [];
  const pick = (x: Drill) => {
    drill.value = d && d.kind === x.kind && d.id === x.id ? null : x;
    if (drill.value) requestAnimationFrame(() => document.getElementById('st-drill')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  };
  const set = (p: Partial<StatFilter>) => {
    filter.value = { ...f, ...p };
    drill.value = null;
  };

  const filters = (
    <div class="st-filters">
      <Seg small label="对局来源" value={f.src} set={(v) => set({ src: v, players: 0 })} list={[['all', '全部'], ['offline', '单机'], ['online', '在线', myId ? undefined : '登录后才有在线战绩']]} />
      <Seg small label="时间范围" value={f.days} set={(v) => set({ days: v })} list={[[0, '全部时间'], [30, '最近 30 天'], [7, '最近 7 天']]} />
      {seatCounts.length > 1 && <Seg small label="人数" value={f.players} set={(v) => set({ players: v })} list={[[0, '不限人数'], ...seatCounts.map((n): [number, string] => [n, `${n} 人`])]} />}
      {left > 0 && <span class="note st-busy">正在整理旧存档的统计……还剩 {left} 局</span>}
    </div>
  );

  if (!all.length) {
    return (
      <>
        {filters}
        <section class="panel st-empty">
          <div class="st-empty-icon">📜</div>
          <h2>还没有可以统计的对局</h2>
          <p class="muted">{left > 0 ? '正在整理本机存档……' : rows === undefined ? '正在读取在线战绩……' : '打完一局单机或在线对局，这里就会出现你的胜率、常用角色和战斗记录。'}</p>
          {left === 0 && rows !== undefined && <button type="button" class="btn primary" onClick={() => go('/')}>开始冒险</button>}
        </section>
      </>
    );
  }

  const c = sum.combat;
  const charRows = [...sum.chars].sort(charSort.value === 'rate' ? (a, b) => b.wins / b.n - a.wins / a.n || b.n - a.n : (a, b) => b.n - a.n || b.wins - a.wins);
  const maxChar = Math.max(1, ...sum.chars.map((x) => x.n));

  return (
    <>
      {filters}
      {!games.length ? (
        <section class="panel st-empty">
          <h2>这个范围里没有对局</h2>
          <p class="muted">换个筛选条件看看。</p>
          <button type="button" class="btn small" onClick={() => set(ALL_FILTER)}>看全部</button>
        </section>
      ) : (
        <>
          {/* ---------- 总览 ---------- */}
          <section class="panel st-overview">
            <RateRing rate={sum.rate} sub={`${sum.wins} / ${sum.games}`} />
            <div class="st-tiles">
              <Tile label="总局数" value={sum.games} unit="局" />
              <Tile label="胜局" value={sum.wins} unit="局" sub={`胜率 ${fmtPct(sum.rate)}`} />
              <Tile label="总游戏时长" value={sum.timed ? <Dur ms={sum.totalMs} /> : '—'} sub={sum.timed < sum.games ? `${sum.games - sum.timed} 局没记时长` : undefined} />
              <Tile label="平均每局" value={sum.timed ? <Dur ms={sum.totalMs / sum.timed} /> : '—'} sub={`${fmt1(sum.avgRounds)} 轮`} />
              <Tile label="最常玩" value={sum.topChar ? charName(sum.topChar.id) : '—'} sub={sum.topChar ? `${sum.topChar.n} 局` : undefined} onClick={sum.topChar ? () => pick({ kind: 'char', id: sum.topChar!.id }) : undefined} />
            </div>
            <div class="st-recent">
              <h3>最近 {sum.recent.length} 局</h3>
              <Trend games={sum.recent.map((g) => ({ ...g, label: `${gameLine(g)}（点开复盘）` }))} onPick={(g) => go(g.replay)} />
            </div>
          </section>

          {d && (
            <section class="panel st-drill" id="st-drill">
              <h2>{drillTitle(d, rivalNames)} <small>{drilled.length} 局 · 胜 {drilled.filter((g) => g.won).length} 局</small>
                <button type="button" class="btn small ghost" onClick={() => (drill.value = null)}>收起</button>
              </h2>
              <GameList games={drilled} />
            </section>
          )}

          <div class="st-grid">
            <div class="st-col">
              {/* ---------- 角色 ---------- */}
              <section class="panel">
                <h2>角色 <small>{sum.chars.length} 个</small>
                  <Seg small label="角色排序" value={charSort.value} set={(v) => (charSort.value = v)} list={[['n', '按场次'], ['rate', '按胜率']]} />
                </h2>
                <Bars
                  max={charSort.value === 'rate' ? 1 : maxChar}
                  active={d?.kind === 'char' ? d.id : undefined}
                  onPick={(id) => pick({ kind: 'char', id })}
                  rows={charRows.slice(0, 8).map((x): BarRow => ({
                    key: x.id,
                    label: charName(x.id),
                    value: charSort.value === 'rate' ? x.wins / x.n : x.n,
                    text: <>{x.n} 局 · 胜率 {fmtRate(x)}</>,
                    tip: `${charName(x.id)}：${x.n} 局，赢 ${x.wins} 局；${x.known ? `存活率 ${fmtPct(x.alive / x.known)}，平均每局杀死 ${fmt1(x.kills / x.known)} 个敌人` : '没有详细统计'}。点开看对局`,
                  }))}
                />
                
                <table class="st-table">
                  <thead><tr><th>角色</th><th>场次</th><th>胜率</th><th>存活率</th><th>均杀敌</th></tr></thead>
                  <tbody>
                    {charRows.slice(0, 20).map((x) => (
                      <tr class={d?.kind === 'char' && d.id === x.id ? 'on' : ''} onClick={() => pick({ kind: 'char', id: x.id })}>
                        <td>{charName(x.id)}</td><td>{x.n}</td><td>{fmtRate(x)}</td><td>{x.known ? fmtPct(x.alive / x.known) : '—'}</td><td>{x.known ? fmt1(x.kills / x.known) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              {/* ---------- 扩展 ---------- */}
              <section class="panel">
                <h2>扩展</h2>
                <p class="note">一局开了几个扩展就分别记到每个扩展上</p>
                <Bars max={Math.max(1, ...sum.packs.map((p) => p.n))} active={d?.kind === 'pack' ? d.id : undefined} onPick={(id) => pick({ kind: 'pack', id })}
                  rows={sum.packs.map((p): BarRow => ({ key: p.id, label: packName(p.id), value: p.n, text: <>{p.n} 局 · 胜率 {fmtRate(p)}</>, tip: `${packName(p.id)}：${p.n} 局，赢 ${p.wins} 局`, color: p.id === BASE_ONLY ? '#8a6a48' : undefined }))} />
              </section>

              {/* ---------- 对手 ---------- */}
              {f.src !== 'offline' && (
                <section class="panel">
                  <h2>对手 <small>在线对局里的其他真人</small></h2>
                  {!myId ? <div class="empty-hint">登录后可以看和谁一起玩得最多</div> : !sum.rivals.length ? <div class="empty-hint">还没和其他真人玩家同局过</div> : (
                    <table class="st-table">
                      <thead><tr><th>玩家</th><th>同局</th><th>我赢</th><th>他赢</th><th>我的胜率</th></tr></thead>
                      <tbody>
                        {sum.rivals.slice(0, 15).map((r) => (
                          <tr class={d?.kind === 'rival' && d.id === r.id ? 'on' : ''} onClick={() => pick({ kind: 'rival', id: r.id })}>
                            <td>{r.name}</td><td>{r.n}</td><td>{r.myWins}</td><td>{r.theirWins}</td><td>{fmtPct(r.myWins / r.n)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </section>
              )}
            </div>
            <div class="st-col">
              {/* ---------- 结局 ---------- */}
              <section class="panel">
                <h2>结局 <small>{sum.endings.length} 种</small></h2>
                <Donut center="局" active={d?.kind === 'ending' ? d.id : undefined} onPick={(id) => pick({ kind: 'ending', id })}
                  slices={sum.endings.map((e) => ({ key: e.id, label: endingName(e.id), n: e.n }))} />
                <h3>各结局胜率</h3>
                <Bars max={1} active={d?.kind === 'ending' ? d.id : undefined} onPick={(id) => pick({ kind: 'ending', id })}
                  rows={sum.endings.map((e): BarRow => ({ key: e.id, label: endingName(e.id), value: e.wins / e.n, text: <>{fmtRate(e)} · {e.wins}/{e.n}</>, tip: `${endingName(e.id)}：${e.n} 局，赢 ${e.wins} 局` }))} />
              </section>

              {/* ---------- 战斗与死亡 ---------- */}
              <section class="panel">
                <h2>战斗与死亡 {c.known < sum.games && <small>{sum.games - c.known} 局旧在线记录没有战斗统计</small>}</h2>
                {!c.known ? <div class="empty-hint">这些对局没有战斗统计</div> : (
                  <>
                    <div class="st-tiles small">
                      <Tile label="战斗" value={c.fights} unit="场" sub={c.fights ? `赢 ${fmtPct(c.wins / c.fights)}` : undefined} />
                      <Tile label="平均攻击点数" value={c.atkFights ? fmt1(c.atk / c.atkFights) : '—'} />
                      <Tile label="杀死敌人" value={c.kills} unit="个" sub={`平均每局 ${fmt1(c.kills / c.known)}`} />
                      <Tile label="阵亡" value={c.deaths} unit="次" sub={`平均每局 ${fmt1(c.deaths / c.known)}`} />
                      <Tile label="以弱胜强" value={c.upsets} unit="次" sub={c.bigUpset ? `最多差 ${c.bigUpset.gap} 点` : undefined} />
                    </div>
                    {c.fights > 0 && (
                      <div class="st-wlbar" title={`赢 ${c.wins}，输 ${c.losses}，平手 ${c.fights - c.wins - c.losses}`}>
                        <svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
                          <rect x="0" y="0" width={(100 * c.wins) / c.fights} height="8" fill="#e8b830" />
                          <rect x={(100 * c.wins) / c.fights} y="0" width={(100 * (c.fights - c.wins - c.losses)) / c.fights} height="8" fill="#8a7a60" />
                          <rect x={(100 * (c.fights - c.losses)) / c.fights} y="0" width={(100 * c.losses) / c.fights} height="8" fill="#6a3020" />
                        </svg>
                        <span>赢 {c.wins} · 平手 {c.fights - c.wins - c.losses} · 输 {c.losses}</span>
                      </div>
                    )}
                    <div class="st-feats">
                      {c.best && (
                        <button type="button" class="st-feat" onClick={() => go(c.best!.game.replay)} title="点开复盘">
                          <small>最强的一击</small>
                          <b>{c.best.total} 点</b>
                          <span>对 {c.best.vs}（{c.best.them} 点）· {c.best.result === 'win' ? '赢' : c.best.result === 'lose' ? '输' : '平手'} · {dateText(c.best.game.at)}</span>
                        </button>
                      )}
                      {c.bigUpset && (
                        <button type="button" class="st-feat" onClick={() => go(c.bigUpset!.game.replay)} title="点开复盘">
                          <small>最悬殊的翻盘</small>
                          <b>差 {c.bigUpset.gap} 点</b>
                          <span>赢了 {c.bigUpset.vs}（{c.bigUpset.me} 比 {c.bigUpset.them}）· {dateText(c.bigUpset.game.at)}</span>
                        </button>
                      )}
                    </div>
                    <h3>死因</h3>
                    {c.causes.length
                      ? <Donut center="次阵亡" active={d?.kind === 'cause' ? d.id : undefined} onPick={(id) => pick({ kind: 'cause', id })} slices={c.causes.map((x) => ({ key: x.id, label: x.id, n: x.n }))} />
                      : <div class="empty-hint">{c.deaths ? '这些阵亡没有记下死因' : '一次都没阵亡过'}</div>}
                  </>
                )}
              </section>

            </div>
          </div>
        </>
      )}
    </>
  );
}

/** 时长：数字大、单位小（“2 小时 15 分”） */
function Dur({ ms }: { ms: number }) {
  return <>{fmtDuration(ms).split(/(\d+)/).filter(Boolean).map((x) => (/^\d+$/.test(x) ? x : <em>{x}</em>))}</>;
}

function Tile({ label, value, unit, sub, onClick }: { label: string; value: ComponentChildren; unit?: string; sub?: string; onClick?: () => void }) {
  const body = (
    <>
      <small>{label}</small>
      <b>{value}{unit && <em> {unit}</em>}</b>
      {sub && <span>{sub}</span>}
    </>
  );
  return onClick ? <button type="button" class="st-tile link" onClick={onClick} title="点开看对局">{body}</button> : <div class="st-tile">{body}</div>;
}

/** 下钻的对局列表：点“复盘”进回放 */
function GameList({ games }: { games: StatGame[] }) {
  if (!games.length) return <div class="empty-hint">没有对局</div>;
  return (
    <div class="saves st-games">
      {games.slice(0, 50).map((g) => (
        <div class="save">
          <div class="save-main static">
            <span><b class={g.won ? 'st-w' : 'st-l'}>{g.won ? '胜' : '负'}</b> {charName(g.char)} · {g.ending ? endingName(endingKey(g)) : '结局未记录'}</span>
            <small>{g.src === 'online' ? '在线' : '单机'} · {g.players} 人 · {g.rounds} 轮{g.ms !== null ? ` · ${fmtDuration(g.ms)}` : ''}{g.me ? ` · 杀死 ${g.me.kills} · 阵亡 ${g.me.deaths}` : ''}{!g.won && g.winnerName ? ` · ${g.winnerName}获胜` : ''} · {new Date(g.at).toLocaleString()}</small>
          </div>
          <button type="button" class="btn small" onClick={() => go(g.replay)}>复盘</button>
        </div>
      ))}
      {games.length > 50 && <p class="note">只列最近 50 局</p>}
    </div>
  );
}

