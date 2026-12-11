// 即时预览：改掷骰设置时在面板旁边掷一次骰子（复用 fx/Dice），改屏幕震动时版图（或面板）震一下
import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { DiceRoll } from '../game/fx/Dice';
import { shakeBoard } from '../game/fx/core';
import { DICE_MS, fightTimes } from '../game/fx/timing';
import { FightFx } from '../game/FightFx';
import type { FightInfo } from '../../engine/types';
import { fightTier, fxLevel } from '../fxlevel';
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
        : <div class="set-dice-off">{prefs.value.speed ? '掷骰动画已关闭：只在日志里显示点数' : '倍速为“无动画”：不播放动画'}</div>}
    </div>
  );
}

/** 每次要试播战斗动画时加一 */
const fightNonce = signal(0);
export function previewFight() {
  fightNonce.value++;
}

/** 试播战斗动画：用当前设置播一场示范战斗；被设置关掉时直接说明是哪一项 */
export function FightPreview() {
  const n = fightNonce.value;
  const [shown, setShown] = useState(0);
  const tier = fightTier();
  const sp = prefs.value.speed;
  useEffect(() => {
    if (!n) return;
    setShown(n);
    const ms = sp && tier !== 'off' ? fightTimes(false, tier).end * sp + 300 : 2600;
    const t = setTimeout(() => setShown(0), ms);
    return () => clearTimeout(t);
  }, [n]);
  if (!shown) return null;
  const why = !sp ? '倍速是“无动画”：所有动画都不播放（游戏性 → 倍速）'
    : tier === 'off' ? '战斗动画被设为“关”（动画 → 战斗动画）'
    : null;
  const f: FightInfo = {
    psychic: false,
    result: 'win',
    a: { name: '你', base: 5, roll: [5], total: 10, char: 'warrior', parts: [{ src: '基础', n: 4 }, { src: '剑', n: 1 }] },
    b: { name: '巨魔', base: 6, roll: [2], total: 8, char: 'troll', parts: [{ src: '基础', n: 6 }] },
  };
  return (
    <div class="set-fight" onClick={() => setShown(0)}>
      {why
        ? <div class="set-fight-off">{why}</div>
        : <div class="fx"><FightFx key={shown} f={f} text="你 击败了 巨魔" colorA="#d9483b" k={sp} tier={tier === "off" ? "cinema" : tier} pre={tier === "simple" ? undefined : [5]} /></div>}
      {prefs.value.turbo && !why && <div class="set-fight-note">提示：倍速是 ♾️ 超级快进，AI 之间的战斗会被跳过，只播你自己的</div>}
    </div>
  );
}
