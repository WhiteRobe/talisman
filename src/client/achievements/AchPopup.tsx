import { useEffect } from 'preact/hooks';
import { ACH, RARITY } from '../../shared/achievements';
import { stinger } from '../audio';
import { fxLevel } from '../fxlevel';
import { go, route } from '../store';
import { achPopups } from './store';
import { AchIcon } from './AchIcon';
import './achievements.css';

/** 解锁提示：金色徽章从右上角滑入，按稀有度带光效；一次一个。点一下看成就页；对局里点一下只收起（不把人从对局里带走） */
export function AchPopup() {
  const cur = achPopups.value[0];
  useEffect(() => {
    if (!cur) return;
    stinger('achievement');
    const t = setTimeout(() => (achPopups.value = achPopups.value.slice(1)), achPopups.value.length > 1 ? 3200 : 4600);
    return () => clearTimeout(t);
  }, [cur?.key]);
  if (!cur) return null;
  const a = ACH[cur.id];
  if (!a) return null;
  // 强度低时只滑入，不加光效
  const lite = fxLevel('herald') < 0.5;
  const inGame = ['offline', 'room', 'replay'].includes(route.value.name);
  return (
    <div key={cur.key} class={`ach-pop r-${a.rarity}${lite ? ' lite' : ''}`} role="status" title={inGame ? '点一下收起（全部成就在首页的“🏆 成就”里）' : '点开看全部成就'} onClick={() => { achPopups.value = inGame ? achPopups.value.slice(1) : []; if (!inGame) go('/achievements'); }}>
      <AchIcon a={a} />
      <span class="ach-pop-text">
        <small>解锁成就 · {RARITY[a.rarity].name} · {RARITY[a.rarity].points} 点</small>
        <b>{a.name}</b>
        <em>{a.desc}</em>
      </span>
    </div>
  );
}
