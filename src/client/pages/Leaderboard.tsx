// 排行榜：四张榜（胜场、击败、成就点数、金冠币累计）切换；前三名站上领奖台，其余列表；自己的名次钉在底部。
// 放在“我的”页的“排行”页签（#/rank），要登录正式账号
import { useEffect, useState } from 'preact/hooks';
import { BOARDS, type BoardData, type BoardId, type BoardRow } from '../../shared/leaderboard';
import { api } from '../api';
import { achAccount } from '../achievements/store';
import { AccAvatar, NameText, TitleTag } from '../cosmetics/ui';
import { AchLoginGuide } from './Achievements';

const KEY = 'tl.rank.board';
const MEDAL = ['🥇', '🥈', '🥉'];

export function LeaderboardView() {
  const account = achAccount.value;
  const [board, setBoardRaw] = useState<BoardId>(() => (BOARDS.find((b) => b.id === localStorage.getItem(KEY))?.id ?? 'wins'));
  const setBoard = (b: BoardId) => { setBoardRaw(b); localStorage.setItem(KEY, b); };
  const [data, setData] = useState<BoardData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!account) return;
    let live = true;
    setErr(null);
    api.leaderboard(board).then((d) => live && setData(d), (e) => live && setErr((e as Error).message));
    return () => { live = false; };
  }, [board, account?.id]);
  if (!account) return <AchLoginGuide what="排行榜" note="登录正式账号后，单机和在线打出的胜场、击败、成就点数和金冠币都会参加排行。" />;
  const def = BOARDS.find((b) => b.id === board)!;
  const cur = data?.board === board ? data : null;
  const podium = cur?.top.filter((r) => r.rank <= 3).slice(0, 3) ?? [];
  const rest = cur?.top.slice(podium.length) ?? [];
  return (
    <>
      <nav class="rank-tabs" role="tablist" aria-label="排行榜">
        {BOARDS.map((b) => (
          <button type="button" role="tab" aria-selected={b.id === board} class={`rank-tab ${b.id === board ? 'on' : ''}`} title={b.hint} onClick={() => setBoard(b.id)}>
            <i>{b.icon}</i>{b.name}
          </button>
        ))}
        {cur && <span class="rank-total">{cur.total} 人上榜</span>}
      </nav>
      {err && <div class="empty-hint">⚠ {err}</div>}
      {!cur && !err && <div class="empty-hint">读取排行……</div>}
      {cur && !cur.top.length && <div class="empty-hint rank-empty"><i aria-hidden="true">{def.icon}</i>还没有人上榜，打完一局就有了</div>}
      {podium.length > 0 && (
        <div class="rank-podium">
          {[1, 0, 2].map((i) => podium[i] && <Podium r={podium[i]} unit={def.unit} place={i} />)}
        </div>
      )}
      {rest.length > 0 && <ol class="rank-list">{rest.map((r) => <Row r={r} unit={def.unit} />)}</ol>}
      {cur?.mine && !cur.top.some((r) => r.me) && <ol class="rank-list rank-mine"><Row r={cur.mine} unit={def.unit} /></ol>}
      {cur && !cur.mine && cur.top.length > 0 && <div class="rank-none">你还没上这张榜：{def.hint}</div>}
    </>
  );
}

function Podium({ r, unit, place }: { r: BoardRow; unit: string; place: number }) {
  return (
    <div class={`rank-pod p${place + 1} ${r.me ? 'me' : ''}`} style={{ '--i': String(place) } as Record<string, string>}>
      <span class="rp-medal" aria-hidden="true">{MEDAL[r.rank - 1] ?? r.rank}</span>
      <AccAvatar look={r.look ?? {}} name={r.name} size={place === 0 ? 64 : 52} />
      <NameText look={r.look ?? {}} name={r.name} />
      {r.look?.title && <TitleTag k={r.look.title} />}
      <b class="rp-n">{r.n}<small>{unit}</small></b>
      <div class="rp-step">{r.rank}</div>
    </div>
  );
}

function Row({ r, unit }: { r: BoardRow; unit: string }) {
  return (
    <li class={`rank-row ${r.me ? 'me' : ''}`}>
      <span class="rr-rank">{r.rank}</span>
      <AccAvatar look={r.look ?? {}} name={r.name} size={30} />
      <span class="rr-name"><NameText look={r.look ?? {}} name={r.name} />{r.look?.title && <TitleTag k={r.look.title} />}</span>
      <b class="rr-n">{r.n}<small>{unit}</small></b>
    </li>
  );
}
