// 结局揭晓的全屏过场（cinematic）：背景压暗 → 王冠缓缓落下、光芒展开 → 胜者立绘升起 → 金色粒子 →
// 放到约八成时让 Board 弹出对局总结（onDone），过场在总结上面淡出，自然过渡。点一下可以跳过。
// 时长 = fx/timing 的 FINALE_MS × max(0.5, 倍速)，单机 AI 的等待（fxTime）里也算了这一段。
import { useEffect, useMemo, useState } from 'preact/hooks';
import { CHARACTER } from '../../../data';
import { REG } from '../../../engine/registry';
import type { GameView } from '../../../engine/view';
import { SEAT_COLORS, charArt, hasCharArt, hideOnError } from '../../art';
import { Icon } from '../../icons';
import { prefs } from '../../store';
import { FINALE_MS } from '../fx/timing';

/** 粒子数上限（强度 1 时） */
const MAX_MOTES = 34;

export function Finale({ view, mul, k, onDone, onClose }: { view: GameView; mul: number; k: number; onDone: () => void; onClose: () => void }) {
  const [skip, setSkip] = useState(false);
  const w = view.winner != null ? view.players[view.winner] : null;
  const ch = w?.char ? CHARACTER[w.char] : null;
  const end = REG.ending[view.ending];
  const sub = view.ending !== 'command' && view.ending !== 'hidden' && end ? `结局 · ${end.name}` : '登上谕令王冠 · 号令天下';
  const motes = useMemo(() => Array.from({ length: Math.round(MAX_MOTES * k) }, (_, i) => ({
    x: Math.random() * 100, d: 0.8 + Math.random() * 2.4, s: 0.5 + Math.random(), dx: (Math.random() - 0.5) * 120, i,
  })), []);
  // 用实际时长：CSS 动画会被 Board 按倍速加速，这里的 mul 抵消到“不低于 ×2”
  const T = FINALE_MS * mul * (prefs.value.speed || 1);
  useEffect(() => {
    if (skip) {
      onDone();
      const t = setTimeout(onClose, 380);
      return () => clearTimeout(t);
    }
    const t1 = setTimeout(onDone, T * 0.78);
    const t2 = setTimeout(onClose, T);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [skip]);
  return (
    <div class={`lux-finale ${skip ? 'skip' : ''}`} style={{ '--m': mul.toFixed(3), '--k': k.toFixed(2), '--seat': w ? SEAT_COLORS[w.seat] : '#e8b830' } as Record<string, string>}
      onClick={() => setSkip(true)} title="点击跳过">
      <div class="lf-shade" />
      <div class="lf-rays" />
      <div class="lf-stage">
        <div class="lf-crown"><Icon name="crown" /></div>
        <div class="lf-portrait">
          {w?.char && hasCharArt(w.char) ? <img src={charArt(w.char)} alt="" onError={hideOnError} /> : <span>{(ch?.name ?? w?.name ?? '♛').slice(0, 1)}</span>}
        </div>
        <div class="lf-title">
          <small>{w ? '胜 者' : '对局结束'}</small>
          <h2>{w ? `${w.name}${ch ? ' · ' + ch.name : ''}` : '无人戴上王冠'}</h2>
          <p>{sub}</p>
        </div>
      </div>
      <div class="lf-motes">
        {motes.map((m) => <i style={{ left: `${m.x}%`, '--d': m.d.toFixed(2), '--s': m.s.toFixed(2), '--dx': `${m.dx.toFixed(0)}px` } as Record<string, string>} />)}
      </div>
    </div>
  );
}
