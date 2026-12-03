// 首页右上角的账号入口：头像 + 名字。登录了点开是小菜单（我的战绩与成就、退出登录）；
// 没登录点开是登录 / 注册浮层，表单直接用在线大厅的那一份（Login），登录态共用 store 里的 me
import { useEffect, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { api } from '../api';
import { go, me } from '../store';
import { Login } from '../pages/Online';
import { Avatar } from './Avatar';
import { Menu } from './Menu';

/** 首次进首页时问一下服务器登录了没有（在线大厅也是这么做的）；连不上就当没登录 */
export function useMe() {
  useEffect(() => {
    if (me.value === undefined) api.me().then((u) => (me.value = u)).catch(() => (me.value = null));
  }, []);
  return me.value;
}

export function Account() {
  const u = useMe();
  const [login, setLogin] = useState(false);
  // 登录成功（me 有值了）就合上浮层
  useEffect(() => { if (u && login) setLogin(false); }, [u, login]);
  useEffect(() => {
    if (!login) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setLogin(false); } };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [login]);

  if (u) {
    return (
      <Menu label={`账号：${u.name}`} title="账号" class="acct" items={[
        { icon: '🏆', label: '我的战绩与成就', hint: u.guest ? '游客不记录在线战绩，单机战绩照常' : undefined, onClick: () => go('/stats') },
        { icon: '🚪', label: '退出登录', onClick: () => api.logout().finally(() => (me.value = null)) },
      ]}>
        <Avatar user={u} />
        <span class="acct-name">{u.name}{u.guest && <small>游客</small>}</span>
      </Menu>
    );
  }
  return (
    <>
      <button type="button" class="menu-btn acct-login" title={u === undefined ? '正在确认登录状态……' : '登录或注册；在线对局要先登录'} onClick={() => setLogin(true)}>
        <Avatar user={null} />
        <span class="acct-name">登录</span>
      </button>
      {/* 浮层挂到 body 上：工具区有入场动画（transform），fixed 定位会被它困住 */}
      {login && createPortal(
        <div class="modal acct-modal" onClick={(e) => { if (e.target === e.currentTarget) setLogin(false); }}>
          <div class="modal-card acct-card">
            <button type="button" class="io-x" title="关闭" onClick={() => setLogin(false)}>✕ 关闭</button>
            <Login />
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
