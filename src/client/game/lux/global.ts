// 全局挂载（main.tsx 引入一次）：把各项强度写成根元素上的 CSS 变量 / 开关类，并装上卡牌倾斜、按钮反馈、弹窗合上的过渡。
// 纯 CSS 的效果（金箔、纸张展开、立牌投影、法术光晕）都读这里写的变量：--lux-<键> 为 0–1，强度 0 时根元素带 lux-<键>-off。
import { effect } from '@preact/signals';
import { ANIM_KEYS, VFX_KEYS, fxLevel, type FxKey } from '../../fxlevel';
import { prefs } from '../../store';
import { installTilt } from './tilt';
import { installPress } from './press';
import { installPaper } from './paper';

const KEYS = [...Object.keys(ANIM_KEYS), ...Object.keys(VFX_KEYS)] as FxKey[];

let done = false;
export function installLux() {
  if (done || typeof document === 'undefined') return;
  done = true;
  const root = document.documentElement;
  effect(() => {
    void prefs.value;
    for (const k of KEYS) {
      const v = fxLevel(k);
      root.style.setProperty(`--lux-${k}`, v.toFixed(2));
      root.classList.toggle(`lux-${k}-off`, v <= 0);
    }
  });
  installTilt();
  installPress();
  installPaper();
}
