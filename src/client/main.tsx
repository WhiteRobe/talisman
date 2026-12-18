import { render } from 'preact';
import './styles.css';
import './cosmetics/cosmetics.css';
// 这几份样式原来跟着各自的页面打进同一个包；页面拆成按需加载后仍放在首屏样式里，免得共用的类名在别的块里没样式
import './book.css';
import './achievements/achievements.css';
import './stats/stats.css';
import './tutorial-script/tutorial-script.css';
import { route, toastMsg, go } from './store';
import { Home } from './pages/Home';
import { AchPopup } from './achievements/AchPopup';
import { initAch } from './achievements/store';
import { initCosmetics } from './cosmetics/store';
import { settingsTab } from './settings/state';
import './settings/apply';
import { installLux } from './game/lux/global';
import { TermHost } from './ui/Terms';
import { lazy, whenIdle } from './lazy';
import { benchOpen } from './sound/bench-state';

installLux();
initAch();
initCosmetics();

// ---- 按路由分块：首页之外的页面都按需加载 ----
const Loading = () => <div class="page"><div class="empty-hint">加载中……</div></div>;
const OfflineGame = lazy(() => import('./game/OfflineGame').then((m) => m.OfflineGame), Loading);
const Play = lazy(() => import('./pages/Play').then((m) => m.Play), Loading);
const Online = lazy(() => import('./pages/Online').then((m) => m.Online), Loading);
const Room = lazy(() => import('./pages/Room').then((m) => m.Room), Loading);
const Cards = lazy(() => import('./pages/Cards').then((m) => m.Cards), Loading);
const Replay = lazy(() => import('./pages/Replay').then((m) => m.Replay), Loading);
const Stats = lazy(() => import('./pages/Stats').then((m) => m.Stats), Loading);
const Look = lazy(() => import('./pages/Look').then((m) => m.Look), Loading);
const TutorialGame = lazy(() => import('./tutorial-script/TutorialGame').then((m) => m.TutorialGame), Loading);
const ManualModal = lazy(() => import('./game/Manual').then((m) => m.ManualModal));
const Settings = lazy(() => import('./settings/Settings').then((m) => m.Settings));
// 声音试听台：只在开发模式里有（生产构建里整段被去掉）
const AudioBench = import.meta.env.DEV ? lazy(() => import('./sound/Bench').then((m) => m.AudioBench)) : null;
if (import.meta.env.DEV && location.hash.includes('dev/audio')) benchOpen.value = true;

// 首页空闲下来后，按“下一步最可能用到”的顺序逐个预取其余页面（每块等浏览器再空闲才取下一块）。
// 取过的块由 Service Worker 缓存，所以第一次打开后断网也能开本机对局、翻图鉴（和拆分前整包缓存一样）。
// 省流量模式只预取对局
const PREFETCH = [OfflineGame, Play, Settings, ManualModal, Cards, Stats, TutorialGame, Online, Room, Replay];
const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
let nextPrefetch = 0;
let prefetching = false;
const prefetchNext = () => {
  // 离开首页（进了对局等）就停：对局里不和引擎、动画抢主线程；回到首页再接着取
  if (prefetching || nextPrefetch >= (saveData ? 1 : PREFETCH.length) || (route.value.name !== 'home' && nextPrefetch > 0)) return;
  prefetching = true;
  whenIdle(() => {
    prefetching = false;
    if (route.value.name !== 'home' && nextPrefetch > 0) return;
    void PREFETCH[nextPrefetch++].preload(true).then(prefetchNext);
  }, 4000);
};
if (import.meta.env.PROD) {
  addEventListener('load', () => setTimeout(prefetchNext, 800), { once: true });
  route.subscribe((r) => r.name === 'home' && document.readyState === 'complete' && prefetchNext());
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
  // 商店（金冠币买商店专属外观）：战绩页里宝库旁边的页签
  else if (r.name === 'shop') page = <Stats tab="shop" />;
  // 排行榜：“我的”页的最后一个页签
  else if (r.name === 'rank') page = <Stats tab="rank" />;
  else if (r.name === 'look') page = <Look />;
  else if (r.name === 'tutorial') page = <TutorialGame />;
  else if (r.name === 'replay') page = <Replay id={r.id} key={r.id} />;
  else page = <Home />;
  return (
    <>
      {page}
      {/* 规则说明（#/rules）：首页上摊开同一本游戏手册，合上回到首页（首页标题画面留在底下） */}
      {r.name === 'rules' && <ManualModal onClose={closeRules} />}
      {/* 设置面板第一次打开时才加载；加载过就一直挂着（和原来一样自己管开合动画） */}
      {(settingsTab.value || Settings.ready()) && <Settings />}
      <AchPopup />
      {AudioBench && benchOpen.value && <AudioBench />}
      {/* 术语悬停解释的浮层；点术语时没有打开着的手册 / 对局接手，就在这里摊开手册 */}
      <TermHost />
      {toastMsg.value && <div class="toast">{toastMsg.value}</div>}
    </>
  );
}

render(<App />, document.getElementById('app')!);

// 静态托管版（VITE_NO_SERVER）不带 sw.js：它按根路径写的，放在子目录里注册不上
if ('serviceWorker' in navigator && import.meta.env.PROD && !import.meta.env.VITE_NO_SERVER) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
