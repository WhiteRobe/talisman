// 即时预览：改掷骰设置时在面板旁边掷一次骰子（复用 fx/Dice），改屏幕震动时版图（或面板）震一下
import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { DiceRoll } from '../game/fx/Dice';
import { shakeBoard } from '../game/fx/core';
import { DICE_MS } from '../game/fx/timing';
import { fxLevel } from '../fxlevel';
import { prefs } from '../store';

/** 每次要示范掷骰时加一 */
const diceNonce = signal(0);
let diceTimer: ReturnType<typeof setTimeout> | undefined;
/** 拖滑条时会连续触发：停手 200 毫秒后再掷 */
export function previewDice() {
  clearTimeout(diceTimer);
  diceTimer = setTimeout(() => diceNonce.value++, 200);
}

/** 屏幕震动的示范：对局里震版图，不在对局里时震设置面板本身 */
export function previewShake(level: number) {
  shakeBoard(1, level, document.querySelector('.set-book'));
}

/** 面板旁边的掷骰示范区（掷完自己消失） */
export function DicePreview() {
  const n = diceNonce.value;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!n) return;
    setShown(n);
    const sp = prefs.value.speed;
    const t = setTimeout(() => setShown(0), (sp ? DICE_MS * sp : 0) + 900);
    return () => clearTimeout(t);
  }, [n]);
  if (!shown) return null;
  const lv = fxLevel('dice');
  return (
    <div class="set-dice" aria-hidden="true">
      {lv > 0
        ? <DiceRoll key={shown} dice={[1 + (shown * 5) % 6, 1 + (shown * 3 + 2) % 6]} from={[12, 88]} color="#ffe08a" label={`示范掷骰 · 强度 ${Math.round(lv * 100)}%`} amp={lv} />
        : <div class="set-dice-off">{prefs.value.speed ? '掷骰动画已关闭：只在日志里显示点数' : '倍速为“关”：不播放动画'}</div>}
    </div>
  );
}
