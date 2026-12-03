import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import './styles.css';
import './cosmetics/cosmetics.css';
import { route, toastMsg, go } from './store';
import { Home } from './pages/Home';
import { Play } from './pages/Play';
import { Board } from './game/Board';
import { getSave, offlineSession } from './game/offline';
import type { GameSession } from './game/session';
import { Online } from './pages/Online';
import { Room } from './pages/Room';
import { Cards } from './pages/Cards';
import { ManualModal } from './game/Manual';
import { Replay } from './pages/Replay';
import { Stats } from './pages/Stats';
import { AchPopup } from './achievements/AchPopup';
import { initAch } from './achievements/store';
import { initCosmetics } from './cosmetics/store';
import { Settings } from './settings/Settings';
import './settings/apply';
import { installLux } from './game/lux/global';
import { TutorialGame } from './tutorial-script/TutorialGame';
import { TermHost } from './ui/Terms';

installLux();
initAch();
initCosmetics();

function OfflineGame({ id }: { id: string }) {
  const [session, setSession] = useState<GameSession | null>(null);
  useEffect(() => {
    const save = getSave(id);
    if (!save) {
      go('/');
      return;
    }
    const s = offlineSession(save);
    setSession(s);
    return () => s.close();
  }, [id]);
  if (!session) return <div class="page"><div class="empty-hint">加载中……</div></div>;
  return <Board session={session} />;
}

const closeRules = () => go('/');

function App() {
  const r = route.value;
  let page;
  if (r.name === 'offline') page = <OfflineGame id={r.id} key={r.id} />;
  else if (r.name === 'play') page = <Play />;
  else if (r.name === 'online') page = <Online />;
  else if (r.name === 'room') page = <Room id={r.id} key={r.id} />;
  else if (r.name === 'cards') page = <Cards />;
  else if (r.name === 'stats') page = <Stats />;
  // 成就并进了战绩页：#/achievements 打开战绩页的“成就”页签
  else if (r.name === 'achievements') page = <Stats tab="ach" />;
  // 宝库（成就奖励的外观）：战绩页里和成就并列的页签
  else if (r.name === 'vault') page = <Stats tab="vault" />;
  else if (r.name === 'tutorial') page = <TutorialGame />;
  else if (r.name === 'replay') page = <Replay id={r.id} key={r.id} />;
  else page = <Home />;
  return (
    <>
      {page}
      {/* 规则说明（#/rules）：首页上摊开同一本游戏手册，合上回到首页（首页标题画面留在底下） */}
      {r.name === 'rules' && <ManualModal onClose={closeRules} />}
      <Settings />
      <AchPopup />
      {/* 术语悬停解释的浮层；点术语时没有打开着的手册 / 对局接手，就在这里摊开手册 */}
      <TermHost />
      {toastMsg.value && <div class="toast">{toastMsg.value}</div>}
    </>
  );
}

render(<App />, document.getElementById('app')!);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
