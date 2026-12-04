// “我的”页右上角的调试条（只有本地部署的 admin 账号看得到）：开关调试模式；开着时一键解锁 / 清空、加金冠币，
// 成就和宝库的每张卡片右下角也多出解锁 / 清除开关
import { debugDo, debugMode, setDebugMode } from '../debug';

export function DebugBar() {
  const on = debugMode.value;
  return (
    <span class={`dbg-bar ${on ? 'on' : ''}`}>
      <button type="button" class="dbg-switch" aria-pressed={on} title={on ? '关掉调试模式' : '打开调试模式'} onClick={() => setDebugMode(!on)}>
        <i aria-hidden="true">🛠</i>调试<span class="dbg-knob" aria-hidden="true" />
      </button>
      {on && (
        <>
          <button type="button" class="btn small" title="解锁全部成就" onClick={() => void debugDo('ach-all', { on: true })}>🏆 全部成就</button>
          <button type="button" class="btn small" title="解锁全部外观（含商店款）" onClick={() => void debugDo('reward-all', { on: true })}>🎁 全部外观</button>
          <button type="button" class="btn small" title="加 1000 金冠币" onClick={() => void debugDo('coins', { amount: 1000 })}>🪙 +1000</button>
          <button type="button" class="btn small danger" title="清空成就、计数、金冠币和装备，回到新账号" onClick={() => confirm('清空这个账号的成就、计数、金冠币和装备？') && void debugDo('reset')}>🧹 清空</button>
        </>
      )}
    </span>
  );
}
