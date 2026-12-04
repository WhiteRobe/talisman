// 登录 / 注册 / 游客进入（首页账号菜单和在线大厅共用；单独一个文件，首页不必带上大厅和开局选项）
import { useState } from 'preact/hooks';
import { api } from '../api';
import { me, toast } from '../store';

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
