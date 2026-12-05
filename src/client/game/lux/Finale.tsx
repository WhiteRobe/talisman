// 结局揭晓的全屏过场（cinematic）：背景压暗 → 王冠缓缓落下、光芒展开 → 胜者立绘升起 → 金色粒子 →
// 放到约八成时让 Board 弹出对局总结（onDone），过场在总结上面淡出，自然过渡。点一下可以跳过。
// 时长 = fx/timing 的 FINALE_MS × max(0.5, 倍速)，单机 AI 的等待（fxTime）里也算了这一段。
import { useEffect, useMemo, useState } from 'preact/hooks';
import { CHARACTER } from '../../../data';
import type { GameView } from '../../../engine/view';
import { winnersOf } from '../../../engine/types';
import { SEAT_COLORS, charArt, hasCharArt, hideOnError } from '../../art';
import { Icon } from '../../icons';
import { prefs } from '../../store';
import { FINALE_MS } from '../fx/timing';
import { endingTitle } from '../explain';
import { isMySeat, myEquip, seatCharArt } from '../../cosmetics/store';
import { uiArtIf } from '../../ui-art';

/** 粒子数上限（强度 1 时） */
const MAX_MOTES = 34;

/** 龙影：展翅的巨龙剪影（胜利特效“龙影”） */
export function DragonShadow() {
  return (
    <svg viewBox="0 0 400 160" aria-hidden="true">
      <defs><linearGradient id="lf-dg" x1="0" x2="1"><stop offset="0" stop-color="#0a1408" stop-opacity=".2" /><stop offset=".5" stop-color="#14240e" /><stop offset="1" stop-color="#0a1408" /></linearGradient></defs>
      <g fill="url(#lf-dg)" stroke="#c8a040" stroke-width="1.2" stroke-opacity=".55">
        <path class="wing" d="M170 86 C150 40 110 14 60 6 C80 22 88 34 86 46 C70 38 52 36 34 40 C52 48 62 58 64 70 C50 66 36 68 22 76 C70 80 120 88 170 92 Z" />
        <path d="M30 104 C70 96 110 94 150 92 C180 88 210 84 236 86 C262 88 284 82 302 74 C318 68 334 66 352 70 L372 62 L366 76 C380 78 390 84 396 92 C380 90 366 92 352 96 C334 100 316 104 298 104 C276 106 252 104 230 104 C200 106 170 110 140 112 C104 114 66 112 30 104 Z" />
        <path class="wing" d="M200 88 C214 46 250 18 300 10 C284 26 280 38 284 50 C300 42 318 40 336 44 C318 52 310 62 310 74 C290 80 250 86 200 92 Z" />
        <path d="M30 104 C20 106 10 112 2 120 C14 114 24 112 34 112 Z" />
      </g>
      <circle cx="366" cy="80" r="2.4" fill="#ffd860" />
    </svg>
  );
}

/** fx：胜利特效（成就奖励）。缺省：赢的是自己的座位时用自己装备的，别人赢了用默认的金色粒子 */
export function Finale({ view, mul, k, onDone, onClose, fx: fxArg }: { view: GameView; mul: number; k: number; onDone: () => void; onClose: () => void; fx?: string }) {
  const [skip, setSkip] = useState(false);
  // 共享胜利：自己是胜者之一时用自己的特效、立绘；标题列出全部胜者
  const ws = winnersOf(view);
  const mine = ws.find((i) => isMySeat(i));
  const fx = fxArg ?? (mine !== undefined ? myEquip.value.finale : 'gold');
  const w = ws.length ? view.players[mine ?? ws[0]] : null;
  const co = ws.length > 1 ? ws.map((i) => view.players[i].name).join('、') : null;
  const ch = w?.char ? CHARACTER[w.char] : null;
  const end = endingTitle(view);
  // 结局画面（finales/<结局 id>）：龙王覆盖用龙王的，暗置没揭晓按标准结局；没画好就只有光效
  const scene = uiArtIf('finales', view.ending === 'dragon_overlay' ? 'end_dragon_king' : view.ending === 'hidden' || !view.ending ? 'command' : view.ending);
  const sub = end ? `结局 · ${end}` : '登上谕令王冠 · 号令天下';
  const motes = useMemo(() => Array.from({ length: Math.round(MAX_MOTES * k) }, (_, i) => ({
    x: Math.random() * 100, y: Math.random() * 70, d: 0.8 + Math.random() * 2.4, s: 0.5 + Math.random(), dx: (Math.random() - 0.5) * 120, i,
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
    <div class={`lux-finale lf-fx-${fx} ${skip ? 'skip' : ''}`} style={{ '--m': mul.toFixed(3), '--k': k.toFixed(2), '--seat': w ? SEAT_COLORS[w.seat] : '#e8b830' } as Record<string, string>}
      onClick={() => setSkip(true)} title="点击跳过">
      {scene && <div class="lf-scene"><img src={scene} alt="" decoding="async" onError={hideOnError} /></div>}
      <div class={`lf-shade ${scene ? 'over-scene' : ''}`} />
      <div class="lf-rays" />
      {fx === 'fire' && <div class="lf-flames" />}
      {fx === 'dragon' && <div class="lf-dragon"><DragonShadow /></div>}
      {fx === 'aurora' && <div class="lf-aurora" />}
      {fx === 'bloodmoon' && <div class="lf-moon" />}
      {fx === 'stars' && [0.6, 1.5, 2.6].map((t, i) => <div class="lf-shoot" style={{ left: `${8 + i * 22}%`, top: `${6 + i * 9}%`, '--t': `${t}s` } as Record<string, string>} />)}
      <div class="lf-stage">
        <div class="lf-crown"><Icon name="crown" /></div>
        <div class="lf-portrait">
          {w?.char && hasCharArt(w.char) ? <img src={seatCharArt(w.seat, w.char)} alt="" onError={hideOnError} /> : <span>{(ch?.name ?? w?.name ?? '♛').slice(0, 1)}</span>}
        </div>
        <div class="lf-title">
          <small>{co ? '共 同 胜 利' : w ? '胜 者' : '对局结束'}</small>
          <h2>{co ?? (w ? `${w.name}${ch ? ' · ' + ch.name : ''}` : '无人戴上王冠')}</h2>
          <p>{sub}</p>
        </div>
      </div>
      <div class="lf-motes">
        {motes.map((m) => <i style={{ left: `${m.x}%`, '--y': `${m.y.toFixed(1)}%`,'--d': m.d.toFixed(2), '--s': m.s.toFixed(2), '--dx': `${m.dx.toFixed(0)}px` } as Record<string, string>} />)}
      </div>
    </div>
  );
}
