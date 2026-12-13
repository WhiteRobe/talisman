// 对局总结：胜者与胜利方式、每位玩家的关键数据、几个高光时刻，以及回放 / 再来一局。
import { CHARACTER } from '../../data';
import { winnersOf, type LogEntry, type SeatTally } from '../../engine/types';
import type { GameView } from '../../engine/view';
import { blankTally } from '../../engine/tally';
import { SEAT_COLORS, hideOnError } from '../art';
import { lookOf, seatCharArt } from '../cosmetics/store';
import { TitleTag } from '../cosmetics/ui';
import { achAccount } from '../achievements/store';
import { go } from '../store';
import { REGION_ZH, endingTitle } from './explain';
import { hoverTipProps } from './Panels';
import type { CoinSettle } from '../../shared/coins';
import { CoinSettleBar } from '../shop/CoinSettle';

/** 旧状态没有 tally 时，从日志里尽量推出来（只有战斗、阵亡、护符这几项） */
function tallyFromLog(log: LogEntry[], view: GameView): SeatTally[] {
  const out = view.players.map(() => blankTally());
  for (const e of log) {
    if (e.fight) {
      for (const p of view.players) {
        const mine = e.fight.a.name === p.name ? 'a' : e.fight.b.name === p.name ? 'b' : null;
        if (!mine) continue;
        const t = out[p.seat];
        const r = mine === 'a' ? e.fight.result : e.fight.result === 'win' ? 'lose' : e.fight.result === 'lose' ? 'win' : 'tie';
        t.fights++;
        if (r === 'win') { t.wins++; if (e.fight.b.card) t.kills++; else t.pvpWins++; }
        if (r === 'lose') t.losses++;
      }
    }
    if (e.seat === undefined) continue;
    if (e.kind === 'warn' && e.t.includes('阵亡了')) out[e.seat].deaths++;
    if (e.kind === 'turn' && e.t.includes('的回合')) out[e.seat].turns++;
  }
  return out;
}

interface Moment { icon: string; title: string; text: string; seat: number }

/** 从统计里挑出高光时刻 */
function moments(view: GameView, tally: SeatTally[]): Moment[] {
  const out: Moment[] = [];
  const ps = view.players;
  const top = (f: (t: SeatTally) => number) => {
    let best = -1;
    let seat = -1;
    tally.forEach((t, i) => { if (t && f(t) > best) { best = f(t); seat = i; } });
    return { best, seat };
  };
  const big = top((t) => t.best?.total ?? 0);
  if (big.best > 0) {
    const b = tally[big.seat].best!;
    out.push({ icon: '⚔', title: '最大一场战斗', seat: big.seat, text: `${ps[big.seat].name} 第 ${b.round} 轮打出 ${b.total} 点，${b.result === 'win' ? '击败了' : b.result === 'tie' ? '与' : '还是输给了'}${b.vs}${b.result === 'tie' ? '打平' : ''}（${b.total} 对 ${b.them}）` });
  }
  const up = top((t) => t.upset?.gap ?? 0);
  if (up.best > 0) {
    const u = tally[up.seat].upset!;
    out.push({ icon: '⚡', title: '以弱胜强', seat: up.seat, text: `第 ${u.round} 轮，${ps[up.seat].name} 基础值比${u.vs}低 ${u.gap} 点，靠一手好骰子赢了下来（${u.me} 对 ${u.them}）` });
  }
  const st = top((t) => t.bestStreak);
  if (st.best >= 3) out.push({ icon: '🔥', title: '最长连胜', seat: st.seat, text: `${ps[st.seat].name} 连赢 ${st.best} 场战斗` });
  const cl = top((t) => t.clutch);
  if (cl.best > 0) out.push({ icon: '♥', title: '绝境反击', seat: cl.seat, text: `${ps[cl.seat].name} 只剩最后 1 条生命时还赢下了 ${cl.best} 场战斗` });
  const w = view.winner;
  if (w != null && tally[w]?.deaths > 0) out.push({ icon: '🜂', title: '浴火重生', seat: w, text: `${ps[w].name} 阵亡过 ${tally[w].deaths} 次，还是笑到了最后` });
  const ex = top((t) => t.regions.length);
  if (ex.best >= 4) out.push({ icon: '🧭', title: '走遍四方', seat: ex.seat, text: `${ps[ex.seat].name} 去过 ${ex.best} 个区域：${tally[ex.seat].regions.map((r) => REGION_ZH[r] ?? r).join('、')}` });
  return out.slice(0, 4);
}

export function Summary({ view, log, onClose, onReplay, onRematch, onHome, settle }: {
  view: GameView;
  log: LogEntry[];
  onClose: () => void;
  onReplay?: () => void;
  onRematch?: () => void;
  onHome: () => void;
  /** 金冠币结算（登录正式账号、自己有座位时才有） */
  settle?: () => Promise<CoinSettle>;
}) {
  const tally = view.tally?.length ? view.players.map((_, i) => view.tally![i] ?? blankTally()) : tallyFromLog(log, view);
  const ws = winnersOf(view);
  const w = ws.length ? view.players[ws[0]] : null;
  // 共享胜利（屠龙者并列、审判日同阵营……）：标题列出全部胜者
  const co = ws.length > 1 ? ws.map((i) => view.players[i].name).join('、') : null;
  const ending = endingTitle(view);
  const turns = tally.reduce((a, t) => a + t.turns, 0);
  const ms = moments(view, tally);
  // 每列的最高值加金色
  const cols: { key: string; label: string; tip: string; v: (t: SeatTally) => number; show?: (t: SeatTally) => string }[] = [
    { key: 'kills', label: '杀死敌人', tip: '战斗中杀死敌人的次数', v: (t) => t.kills },
    { key: 'pvp', label: '战胜角色', tip: '战胜其他角色的次数', v: (t) => t.pvpWins },
    { key: 'tal', label: '护符', tip: '获得护符的次数（包括抢来的）', v: (t) => t.talismans },
    { key: 'death', label: '阵亡', tip: '角色阵亡的次数', v: (t) => t.deaths },
    { key: 'str', label: '最高力量', tip: '对局中力量达到的最高值（不含战斗时的武器加成）', v: (t) => t.maxStr },
    { key: 'craft', label: '最高智力', tip: '对局中智力达到的最高值', v: (t) => t.maxCraft },
    { key: 'reg', label: '区域', tip: '到过的区域数（悬停看名字）', v: (t) => t.regions.length },
    { key: 'fate', label: '花掉命运', tip: '花命运的次数（重掷等）', v: (t) => t.fateSpent },
    { key: 'rate', label: '胜 / 战', tip: '赢下的战斗 / 参与的战斗', v: (t) => (t.fights ? t.wins / t.fights : 0), show: (t) => `${t.wins}/${t.fights}` },
  ];
  const maxOf = Object.fromEntries(cols.map((c) => [c.key, Math.max(...tally.map((t) => c.v(t)))]));
  return (
    <div class="modal over">
      <div class="summary">
        <button class="sum-x" title="收起总结，看看版图（Esc）" onClick={onClose}>✕</button>
        <div class="sum-head">
          {w?.char && <img class="sum-art" src={seatCharArt(w.seat, w.char)} alt="" onError={hideOnError} />}
          <div class="sum-title">
            <small>{ending ? `结局 · ${ending}` : '谕令王冠'}</small>
            <h2>{co ? `${co} 共同获胜！` : w ? `${w.name} 获胜！` : '对局结束'}</h2>
            <p>{w?.char && !co ? `${CHARACTER[w.char].name} · ` : ''}{view.winReason}</p>
            <p class="muted">共 {view.round} 轮 · {turns} 个回合</p>
          </div>
        </div>
        <div class="sum-scroll"><table class="sum-table">
          <thead>
            <tr><th>玩家</th>{cols.map((c) => <th {...hoverTipProps(`sumc-${c.key}`, `${c.label}\n${c.tip}`)}>{c.label}</th>)}</tr>
          </thead>
          <tbody>
            {view.players.map((p) => {
              const t = tally[p.seat];
              // 外观（成就奖励）：这一行的边框、名字旁的称号
              const look = lookOf(p.seat);
              return (
                <tr class={`${ws.includes(p.seat) ? 'win' : p.out ? 'out' : ''} ${look.frame ? `pf-${look.frame}` : ''}`} style={{ '--seat': SEAT_COLORS[p.seat] } as Record<string, string>}>
                  <td class="sum-who"><i />{p.name}<TitleTag k={look.title} /><small>{p.char ? CHARACTER[p.char]?.name : p.out ? '出局' : '阵亡'}{p.used.length > 1 ? ` · 用过 ${p.used.length} 个角色` : ''}</small></td>
                  {cols.map((c) => (
                    <td class={c.v(t) > 0 && c.v(t) === maxOf[c.key] && c.key !== 'death' ? 'top' : ''} {...(c.key === 'reg' ? hoverTipProps(`sumr-${p.seat}`, `${p.name} 到过\n${t.regions.map((r) => REGION_ZH[r] ?? r).join('、') || '（无记录）'}`) : {})}>
                      {c.show ? c.show(t) : c.v(t)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table></div>
        {ms.length > 0 && (
          <div class="sum-moments">
            <h3>高光时刻</h3>
            <div class="sum-mgrid">
              {ms.map((m) => (
                <div class="sum-m" style={{ '--seat': SEAT_COLORS[m.seat] } as Record<string, string>}>
                  <i>{m.icon}</i>
                  <div><b>{m.title}</b><p>{m.text}</p></div>
                </div>
              ))}
            </div>
          </div>
        )}
        {/* 金冠币：结算明细（服务端算） */}
        {settle && achAccount.value && <CoinSettleBar settle={settle} />}
        {/* 没登录正式账号：轻轻提一句（成就、金冠币只记在账号上） */}
        {!achAccount.value && <p class="sum-ach-hint">登录正式账号后可以记录成就、赚金冠币、解锁外观 · <a onClick={() => go('/achievements')}>去登录</a></p>}
        <div class="sum-btns">
          {onReplay && <button class="btn" onClick={onReplay}>📜 查看回放</button>}
          {onRematch && <button class="btn primary" onClick={onRematch}>⟳ 再来一局<span class="sum-more">（同样设置）</span></button>}
          <button class="btn" onClick={onClose}>看看版图</button>
          <button class="btn ghost" onClick={onHome}>回到首页</button>
        </div>
      </div>
    </div>
  );
}
