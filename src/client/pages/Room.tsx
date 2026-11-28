import { useEffect, useMemo, useState } from 'preact/hooks';
import { api } from '../api';
import { SEAT_COLORS } from '../art';
import { Board } from '../game/Board';
import { onlineSession } from '../game/online';
import { go, me, toast } from '../store';
import { Login } from './Online';
import { OptionsForm } from './Options';

export function Room({ id }: { id: string }) {
  useEffect(() => {
    if (me.value === undefined) api.me().then((u) => (me.value = u)).catch(() => (me.value = null));
  }, []);
  if (me.value === undefined) return <div class="page"><div class="empty-hint">加载中…</div></div>;
  if (!me.value) return <div class="page"><header class="page-top"><button class="btn ghost" onClick={() => go('/online')}>← 大厅</button><h1>加入房间</h1></header><Login /></div>;
  return <RoomInner id={id} key={me.value.id} />;
}

function RoomInner({ id }: { id: string }) {
  const s = useMemo(() => onlineSession(id), [id]);
  useEffect(() => () => s.close(), [s]);
  const room = s.room.value;
  const [chat, setChat] = useState('');
  if (!room) return <div class="page"><div class="empty-hint">{s.status.value === 'closed' ? '连接断开，正在重试…' : '正在进入房间…'}</div></div>;

  if (room.status !== 'waiting') {
    const extra = (
      <>
        {s.status.value !== 'open' && <span class="flag bad">重连中…</span>}
        {s.you.value === null && <span class="flag">观战中</span>}
        <span class="muted">房间码 {room.code}</span>
        <input class="input chat-in" placeholder="聊天…" value={chat} maxLength={100} onInput={(e) => setChat((e.target as HTMLInputElement).value)} onKeyDown={(e) => {
          if (e.key === 'Enter' && chat.trim()) {
            s.send({ type: 'chat', text: chat });
            setChat('');
          }
        }} />
      </>
    );
    return <Board session={s} extra={extra} />;
  }

  const host = s.host.value;
  const link = `${location.origin}/#/room/${room.id}`;
  return (
    <div class="page">
      <header class="page-top">
        <button type="button" class="btn ghost" onClick={() => go('/online')}>← 大厅</button>
        <h1>{room.name}</h1>
        <span class="muted">房间码 <b class="code">{room.code}</b></span>
        <button type="button" class="btn small" onClick={() => navigator.clipboard?.writeText(link).then(() => toast('邀请链接已复制'))}>复制邀请链接</button>
      </header>
      <div class="home-grid">
        <section class="panel">
          <h2>座位</h2>
          <div class="seats">
            {room.seats.map((st, i) => (
              <div class="seat-row" style={{ borderLeft: `6px solid ${SEAT_COLORS[i]}` }}>
                <span class="seat-no">座位 {i + 1}</span>
                {st ? (
                  <span>{st.name}{st.ai ? '' : st.online ? ' 🟢' : ' ⚪'}{st.userId === room.hostId ? '（房主）' : ''}</span>
                ) : <span class="muted">空</span>}
                <span class="spacer" />
                {!st && s.you.value !== i && <button class="btn small" onClick={() => s.send({ type: 'sit', seat: i })}>坐这里</button>}
                {host && st?.userId !== room.hostId && <button class="btn small ghost" onClick={() => s.send({ type: 'kick', seat: i })}>{st ? '清空' : '放 AI'}</button>}
              </div>
            ))}
          </div>
          {s.you.value !== null && !host && <button class="btn ghost" onClick={() => s.send({ type: 'leave' })}>站起来（观战）</button>}
          {host ? (
            <button type="button" class="btn primary big" onClick={() => s.send({ type: 'start' })}>开始游戏</button>
          ) : <p class="note">等待房主开始……</p>}
        </section>
        <section class="panel">
          <h2>设置</h2>
          <div class="field">
            <label>座位数</label>
            <div class="seg">{[2, 3, 4, 5, 6].map((k) => <button type="button" disabled={!host} class={room.config.seats === k ? 'on' : ''} onClick={() => s.send({ type: 'config', config: { ...room.config, seats: k } })}>{k}</button>)}</div>
          </div>
          <label class="check"><input type="checkbox" disabled={!host} checked={room.config.fillAi} onChange={(e) => s.send({ type: 'config', config: { ...room.config, fillAi: (e.target as HTMLInputElement).checked } })} />开局时空位由 AI 补上</label>
          <OptionsForm o={room.config.options} disabled={!host} set={(o) => s.send({ type: 'config', config: { ...room.config, options: o } })} />
          <p class="note">掉线超过 2 分钟，轮到你时由 AI 代打；回来后自动接管。</p>
        </section>
      </div>
    </div>
  );
}
