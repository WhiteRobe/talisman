import { Icon } from '../icons';
import { PageScene } from '../ui/PageScene';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { RoomConfig } from '../../shared/protocol';
import { api } from '../api';
import { SEAT_COLORS } from '../art';
import { Board } from '../game/Board';
import { onlineSession, type OnlineRoom } from '../game/online';
import { pendingAuto } from '../game/respond';
import { qrMatrix, qrSvgPath } from '../qr';
import { go, me, toast } from '../store';
import { Login } from '../ui/Login';
import { OptionsForm } from './Options';
import { lookOf } from '../cosmetics/store';
import { AccAvatar, FrameDeco, NameText, TitleTag } from '../cosmetics/ui';
import type { SeatLook } from '../../shared/rewards';
import { AiLevelPick, Seg, Stepper, Toggle } from '../ui/controls';

const DEFAULT_TURN = 90;
const DEFAULT_REACT = 20;

export function Room({ id }: { id: string }) {
  useEffect(() => {
    if (me.value === undefined) api.me().then((u) => (me.value = u)).catch(() => (me.value = null));
  }, []);
  if (me.value === undefined) return <div class="page"><div class="empty-hint">加载中……</div></div>;
  if (!me.value) return <div class="page"><header class="page-top"><button class="btn ghost" onClick={() => go('/online')}>← 大厅</button><h1>加入房间</h1></header><Login /></div>;
  return <RoomInner id={id} key={me.value.id} />;
}

/** 邀请链接的地址：本地模式下本机用 localhost 打开时，换成局域网地址，别人才能用 */
function useInviteBase(): { base: string; lan: boolean } {
  const [info, setInfo] = useState<{ local?: boolean; urls?: string[] } | null>(null);
  useEffect(() => {
    fetch('/api/info').then((r) => r.json()).then((x) => setInfo(x as { local?: boolean; urls?: string[] })).catch(() => {});
  }, []);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  if (info?.local && loopback && info.urls?.length) return { base: info.urls[0], lan: true };
  return { base: location.origin, lan: !!info?.local };
}

function copy(text: string, ok: string) {
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => toast(ok), () => toast(text));
  else toast(text); // http 局域网地址下浏览器不给剪贴板权限：直接显示出来
}

function Qr({ text }: { text: string }) {
  const m = useMemo(() => qrMatrix(text), [text]);
  if (!m) return null;
  const { d, size } = qrSvgPath(m);
  return (
    <svg class="qr" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" role="img" aria-label="邀请二维码">
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}

/** 顶部状态条：连接状态 + 当前在等谁和倒计时 */
/** 对局中断线（断开超过 2.5 秒才显示）：盖一层半透明遮罩挡住操作，转圈 + 立即重连；连回来闪一下“已连回” */
function ReconnectMask({ s }: { s: OnlineRoom }) {
  const st = s.status.value;
  const [back, setBack] = useState(false);
  const was = useRef(st);
  useEffect(() => {
    if (was.current === 'closed' && st === 'open') {
      setBack(true);
      const t = setTimeout(() => setBack(false), 1600);
      was.current = st;
      return () => clearTimeout(t);
    }
    was.current = st;
  }, [st]);
  if (back) return <div class="reconn-ok" role="status"><Icon name="reconnect" size={18} /> 已连回</div>;
  if (st !== 'closed') return null;
  return (
    <div class="reconn-mask" role="alert">
      <div class="reconn-card">
        <span class="reconn-spin" aria-hidden="true"><Icon name="reconnect" size={44} /></span>
        <b>断线了，正在重连</b>
        <button type="button" class="btn small primary" onClick={() => s.reconnect()}><Icon name="reconnect" size={16} /> 立即重连</button>
      </div>
    </div>
  );
}

function OnlineHud({ s, names }: { s: OnlineRoom; names: string[] }) {
  const [, setTick] = useState(0);
  const waits = s.turn.value;
  const timed = waits.some((w) => w.deadline);
  useEffect(() => {
    if (!timed) return;
    const t = setInterval(() => setTick((x) => x + 1), 500);
    return () => clearInterval(t);
  }, [timed]);
  const st = s.status.value;
  const room = s.room.value;
  const view = s.view.value;
  const now = Date.now() + s.clockSkew.value;
  const me = s.you.value;
  const left = (dl: number | null) => (dl ? Math.max(0, Math.ceil((dl - now) / 1000)) : null);
  const mine = waits.find((w) => w.seat === me);
  // 这次响应会被自动跳过（客户端等动画放完就替你选“不发动”，不弹托盘）：不显示红色倒计时，免得以为要赶紧操作
  const auto = mine?.react && view ? pendingAuto(view) : null;
  const others = waits.filter((w) => w.seat !== me);
  const soonest = others.filter((w) => w.deadline).sort((a, b) => a.deadline! - b.deadline!)[0];
  const proxy = room?.seats.filter((x) => x?.proxy).map((x) => x!.name) ?? [];
  return (
    <div class="online-hud">
      <span class={`conn ${st}`} title="连接状态">{st === 'open' ? '● 已连接' : st === 'connecting' ? '◌ 重连中……' : '○ 断线，重连中……'}</span>
      {view?.phase !== 'over' && mine && auto && <span class="turn-me">自动跳过【{auto.name}】…</span>}
      {view?.phase !== 'over' && mine && !auto && (
        <span class={`turn-me${mine.deadline && left(mine.deadline)! <= 10 ? ' urgent' : ''}`}>
          轮到你{mine.react ? '（可选响应）' : ''}{mine.deadline ? ` · 剩 ${left(mine.deadline)} 秒${mine.react ? '，超时不发动' : '，超时由 AI 代选'}` : ''}
        </span>
      )}
      {view?.phase !== 'over' && others.length > 0 && (
        <span class="turn-wait">
          <span class="thinking" />等待 {others.map((w) => names[w.seat] ?? `座位 ${w.seat + 1}`).join('、')} 选择……
          {soonest && ` ${left(soonest.deadline)} 秒`}
        </span>
      )}
      {proxy.map((n) => <span class="flag bad">{n} 掉线，AI 代打中</span>)}
    </div>
  );
}

function TimeoutFields({ config, disabled, set }: { config: RoomConfig; disabled?: boolean; set: (c: RoomConfig) => void }) {
  const turn = config.turnTimeout ?? DEFAULT_TURN;
  const react = config.reactTimeout ?? DEFAULT_REACT;
  return (
    <>
      <div class="field">
        <label>主决策限时</label>
        <Seg label="主决策限时" value={turn} disabled={disabled} list={[0, 60, 90, 180].map((k) => [k, k ? `${k} 秒` : '不限'])} set={(k) => set({ ...config, turnTimeout: k })} />
      </div>
      <div class="field">
        <label>响应限时</label>
        <Seg label="响应限时" value={react} disabled={disabled} list={[0, 10, 20, 30].map((k) => [k, k ? `${k} 秒` : '不限'])} set={(k) => set({ ...config, reactTimeout: k })} />
      </div>
      <p class="note">主决策（移动、战斗、拿取……）超时由 AI 代选；“是否发动 / 重掷 / 施放”这类可选响应超时按不发动处理。房间里只有一位真人时不计时。掉线 20 秒后由 AI 代打，重连后自动交还。</p>
    </>
  );
}

function RoomInner({ id }: { id: string }) {
  const s = useMemo(() => onlineSession(id), [id]);
  useEffect(() => () => s.close(), [s]);
  const room = s.room.value;
  const [chat, setChat] = useState('');
  const invite = useInviteBase();
  if (!room) return <div class="page"><div class="empty-hint">{s.status.value === 'closed' ? '连接断开，正在重试……' : '正在进入房间……'}</div></div>;

  const host = s.host.value;
  const spect = room.spectators ?? [];

  if (room.status !== 'waiting') {
    const names = s.view.value?.players.map((p) => p.name) ?? room.seats.map((x) => x?.name ?? '');
    // 房主可以把掉线的真人座位永久交给 AI
    const away = host && room.status === 'playing' ? room.seats.map((x, i) => ({ x, i })).filter(({ x }) => x && !x.ai && !x.online) : [];
    const extra = (
      <>
        {s.you.value === null && <span class="flag">观战中</span>}
        <span class="muted">房间码 {room.code}</span>
        {spect.length > 0 && <span class="muted" title={spect.join('、')}> · {spect.length} 人观战</span>}
        {away.map(({ x, i }) => <button type="button" class="btn small ghost" onClick={() => confirm(`让 AI 永久接管 ${x!.name} 的座位？`) && s.send({ type: 'kick', seat: i })}>AI 接管 {x!.name}</button>)}
        <input class="input chat-in" placeholder="聊天……" value={chat} maxLength={100} onInput={(e) => setChat((e.target as HTMLInputElement).value)} onKeyDown={(e) => {
          if (e.key === 'Enter' && chat.trim()) {
            s.send({ type: 'chat', text: chat });
            setChat('');
          }
        }} />
      </>
    );
    // 离开：坐着的真人在对局中离开要确认（座位掉线 20 秒后由 AI 代打，回来自动交还）
    const seated = s.you.value !== null && s.view.value?.phase !== 'over';
    const leave = seated
      ? { to: '/online', label: '回大厅', note: '离开后 AI 代打', hint: '回到大厅（对局继续，你的座位由 AI 代打，回到房间就能接着玩）', confirm: '离开这局？你的座位 20 秒后由 AI 代打，从大厅回到这个房间就能接着玩。' }
      : { to: '/online', label: '回大厅', hint: '回到大厅' };
    return (
      <>
        <Board session={s} extra={extra} top={<OnlineHud s={s} names={names} />} leave={leave} />
        <ReconnectMask s={s} />
      </>
    );
  }

  const link = `${invite.base}/#/room/${room.id}`;
  // 座位外观（成就奖励）：自己的座位用本机最新的装备，别人的用服务端发来的
  const look = (i: number, l?: SeatLook) => (s.you.value === i ? lookOf(i) : l);
  const setConfig = (config: RoomConfig) => s.send({ type: 'config', config });
  return (
    <div class="page">
      <PageScene id="room" />
      <header class="page-top">
        <button type="button" class="btn ghost" onClick={() => go('/online')}>← 大厅</button>
        <h1>{room.name}</h1>
        <span class="muted">房间码 <b class="code">{room.code}</b></span>
        <button type="button" class="btn small" onClick={() => copy(link, '邀请链接已复制')}>复制邀请链接</button>
        <span class={`conn ${s.status.value}`}>{s.status.value === 'open' ? '● 已连接' : '○ 重连中……'}</span>
      </header>
      <div class="home-grid">
        <section class="panel">
          <h2>座位</h2>
          <div class="seats">
            {room.seats.map((st, i) => (
              <div class={`seat-row ${st && look(i, st.look)?.frame ? `pf-${look(i, st.look)!.frame}` : ''}`} style={{ borderLeft: `6px solid ${SEAT_COLORS[i]}` }}>
                {st && <FrameDeco frame={look(i, st.look)?.frame} />}
                <span class="seat-no">座位 {i + 1}</span>
                {st ? (
                  <span class="seat-who">
                    {!st.ai && <AccAvatar look={look(i, st.look)} name={st.name} size={30} />}
                    <NameText look={look(i, st.look)} name={st.name} />
                    <TitleTag k={look(i, st.look)?.title} />
                    {st.ai && <AiLevelPick value={st.aiLevel} set={host ? (level) => s.send({ type: 'aiLevel', seat: i, level }) : undefined} />}
                    <span>{st.ai ? '' : st.online ? ' 🟢' : ' ⚪'}{st.userId === room.hostId ? '（房主）' : ''}{s.you.value === i ? '（你）' : ''}</span>
                  </span>
                ) : <span class="muted">空</span>}
                <span class="spacer" />
                {(!st || (host && st.ai)) && s.you.value !== i && <button class="btn small" onClick={() => s.send({ type: 'sit', seat: i })}>坐这里</button>}
                {host && st?.userId !== room.hostId && <button class="btn small ghost" onClick={() => (!st || st.ai || confirm(`请 ${st.name} 离开座位？`)) && s.send({ type: 'kick', seat: i })}>{!st ? '放 AI' : st.ai ? '清空' : '请离'}</button>}
              </div>
            ))}
          </div>
          {spect.length > 0 && <p class="note">观战：{spect.join('、')}</p>}
          {s.you.value === null && <p class="note">你正在观战{room.seats.some((x) => !x) ? '，点空座位旁的“坐这里”入座' : '（座位已满）'}。</p>}
          {s.you.value !== null && !host && <button class="btn ghost" onClick={() => s.send({ type: 'leave' })}>站起来（观战）</button>}
          {host ? (
            <button type="button" class="btn primary big" onClick={() => s.send({ type: 'start' })}>开始游戏</button>
          ) : <p class="note">等待房主开始……</p>}
          <div class="invite">
            <Qr text={link} />
            <div>
              <p class="note">{invite.lan ? '同一局域网里的设备扫码或打开：' : '把链接发给朋友：'}</p>
              <code class="invite-link" onClick={() => copy(link, '邀请链接已复制')}>{link}</code>
              <p class="note">或在大厅输入房间码 <b class="code">{room.code}</b></p>
            </div>
          </div>
        </section>
        <section class="panel">
          <h2>房间设置</h2>
          {!host && <p class="note">只有房主能改，改动会实时同步过来。</p>}
          <div class="field">
            <label>座位数</label>
            <Stepper label="座位数" value={room.config.seats} min={2} max={6} disabled={!host} set={(k) => setConfig({ ...room.config, seats: k })} />
          </div>
          <div class="field">
            <Toggle on={room.config.fillAi} disabled={!host} set={(v) => setConfig({ ...room.config, fillAi: v })}>开局时空位由 AI 补上</Toggle>
            <AiLevelPick value={room.config.aiLevel} set={host ? (v) => setConfig({ ...room.config, aiLevel: v }) : undefined} />
          </div>
          <TimeoutFields config={room.config} disabled={!host} set={setConfig} />
          <OptionsForm o={room.config.options} disabled={!host} set={(o) => setConfig({ ...room.config, options: o })} />
        </section>
      </div>
    </div>
  );
}
