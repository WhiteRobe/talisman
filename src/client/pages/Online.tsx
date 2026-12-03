import { useEffect, useState } from 'preact/hooks';
import { CHARACTER } from '../../data';
import { DEFAULT_OPTIONS, type GameOptions } from '../../engine/types';
import type { LobbyMsg, RoomSummary } from '../../shared/protocol';
import { api, type MatchRow } from '../api';
import { Conn } from '../net';
import { go, me, toast } from '../store';
import { OptionsForm, optionsSummary } from './Options';
import { Stepper, Toggle } from '../ui/controls';
import { myEquip } from '../cosmetics/store';
import { AccAvatar, NameText, TitleTag } from '../cosmetics/ui';
import { cleanLook, publicLook } from '../../shared/rewards';
import { StartBar } from '../ui/StartBar';

export function Online() {
  useEffect(() => {
    if (me.value === undefined) api.me().then((u) => (me.value = u)).catch(() => (me.value = null));
  }, []);
  const u = me.value;
  return (
    <div class="page">
      <header class="page-top">
        <button type="button" class="btn ghost" onClick={() => go('/')}>← 返回首页</button>
        <h1>在线对局</h1>
        <span class="muted setup-sub">开个房间，叫朋友各用各的设备玩</span>
        {u && (
          <div class="who acc-chip">
            {!u.guest && <AccAvatar look={publicLook(myEquip.value)} name={u.name} size={32} />}
            <NameText look={u.guest ? undefined : publicLook(myEquip.value)} name={u.name} />{u.guest && '（游客）'}
            {!u.guest && <TitleTag k={myEquip.value.title} />}
            <button type="button" class="btn small" onClick={() => api.logout().then(() => (me.value = null))}>退出登录</button>
          </div>
        )}
      </header>
      {u === undefined ? <div class="empty-hint">加载中……</div> : u ? <LobbyBody /> : <Login />}
    </div>
  );
}

export function Login() {
  const [name, setName] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<{ id: string; name: string; guest: boolean }>) => {
    setBusy(true);
    try {
      me.value = await f();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div class="panel login">
      <h2>登录</h2>
      <input class="input" placeholder="用户名（2–16 位）" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} onKeyDown={(e) => e.key === 'Enter' && pw && run(() => api.login(name, pw))} />
      <input class="input" type="password" placeholder="密码（6 位以上）" value={pw} onInput={(e) => setPw((e.target as HTMLInputElement).value)} onKeyDown={(e) => e.key === 'Enter' && run(() => api.login(name, pw))} />
      <div class="row">
        <button type="button" class="btn primary" disabled={busy} onClick={() => run(() => api.login(name, pw))}>登录</button>
        <button type="button" class="btn" disabled={busy} onClick={() => run(() => api.register(name, pw))}>注册</button>
        <button type="button" class="btn" disabled={busy} onClick={() => run(() => api.guest())}>游客进入</button>
      </div>
      <p class="note">游客也能建房和加入，但不记录战绩和成就。</p>
    </div>
  );
}

function LobbyBody() {
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [seats, setSeats] = useState(4);
  const [fillAi, setFillAi] = useState(true);
  const [priv, setPriv] = useState(false);
  const [opts, setOpts] = useState<GameOptions>({ ...DEFAULT_OPTIONS });
  const [matches, setMatches] = useState<MatchRow[]>([]);

  useEffect(() => {
    const conn = new Conn<LobbyMsg, string>('/ws/lobby', (m) => {
      if (m.type === 'rooms') setRooms(m.rooms);
      else if (m.type === 'upsert') setRooms((r) => [m.room, ...r.filter((x) => x.id !== m.room.id)]);
      else if (m.type === 'remove') setRooms((r) => r.filter((x) => x.id !== m.id));
    }, () => {});
    if (!me.value?.guest) api.matches().then(setMatches).catch(() => {});
    return () => conn.close();
  }, []);

  const create = async () => {
    try {
      const r = await api.createRoom(name, { options: opts, seats, fillAi }, priv);
      go(`/room/${r.id}`);
    } catch (e) {
      toast((e as Error).message);
    }
  };
  const join = async () => {
    try {
      const r = await api.joinByCode(code.trim());
      go(`/room/${r.id}`);
    } catch (e) {
      toast((e as Error).message);
    }
  };

  return (
    <div class="home-grid">
      {/* 创建房间和单机开局页同一套版式：分节 + 吸底开始栏，只是多了房间选项 */}
      <section class="panel newgame">
        <div class="ng-head">
          <h2>创建房间</h2>
          <span class="muted">开好房间后把邀请链接发给朋友</span>
        </div>
        <div class="opt-sec">
          <div class="opt-head">
            <h3>房间 <span class="muted">{seats} 个座位</span></h3>
            <Stepper label="座位数" value={seats} min={2} max={6} set={setSeats} />
          </div>
          <input class="input full" placeholder="房间名（可选）" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
          <div class="toggles">
            <Toggle on={fillAi} set={setFillAi}>开局时空位由 AI 补上</Toggle>
            <Toggle on={priv} set={setPriv}>私密房间（不在大厅显示，凭房间码加入）</Toggle>
          </div>
        </div>
        <OptionsForm o={opts} set={setOpts} />
        <StartBar label="创建房间" onStart={create} summary={<>
          <b>{seats} 个座位</b>（{fillAi ? '空位 AI 补上' : '空位不补 AI'}{priv ? '，私密' : ''}）
          <span class="muted"> · {optionsSummary(opts)}</span>
        </>} />
      </section>

      <section class="panel">
        <h2>加入</h2>
        <div class="row left">
          <input class="input" placeholder="6 位房间码" value={code} maxLength={6} onInput={(e) => setCode((e.target as HTMLInputElement).value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && join()} />
          <button type="button" class="btn" onClick={join}>加入</button>
        </div>
        <h3>公开房间</h3>
        {!rooms.length && <div class="empty-hint">暂无公开房间</div>}
        <div class="saves">
          {rooms.map((r) => (
            <button type="button" key={r.id} class="save-main" onClick={() => go(`/room/${r.id}`)}>
              <span>{r.name}</span>
              <small><span class="room-host"><AccAvatar look={cleanLook(r.hostLook)} name={r.host} size={18} /><NameText look={cleanLook(r.hostLook)} name={r.host} /></span> · {r.status === 'waiting' ? `等待中 ${r.humans}/${r.seats}` : '对局中（观战）'}</small>
            </button>
          ))}
        </div>
        {matches.length > 0 && (
          <>
            <h3>我的战绩</h3>
            <div class="saves">
              {matches.map((m) => {
                const ps = JSON.parse(m.players) as { name: string; character: string | null }[];
                return (
                  <div class="save-main static">
                    <span>{ps.map((p) => `${p.name}${p.character ? '·' + (CHARACTER[p.character]?.name ?? '') : ''}`).join('　')}</span>
                    <small>{m.winner_name ? `${m.winner_name}获胜` : '无人获胜'} · {m.rounds} 轮 · {new Date(m.finished_at).toLocaleDateString()}</small>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
