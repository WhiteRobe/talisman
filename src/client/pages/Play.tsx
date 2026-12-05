import { PageScene } from '../ui/PageScene';
// 单机冒险的开局页（#/play）：玩家、扩展、更多规则，吸底开始栏。版式和在线大厅的“创建房间”一致
import { useState } from 'preact/hooks';
import { DEFAULT_OPTIONS, type GameOptions } from '../../engine/types';
import { SEAT_COLORS } from '../art';
import { newSave } from '../game/offline';
import { go, prefs } from '../store';
import { OptionsForm, optionsSummary } from './Options';
import { setMusicTrack } from '../audio';
import { AiLevelPick, Stepper } from '../ui/controls';
import type { AiLevel } from '../../shared/ai-level';
import { StartBar } from '../ui/StartBar';

const AI_NAMES = ['阿尔德', '贝琳', '卡斯帕', '黛芙妮', '埃德蒙', '菲奥娜'];

export function Play() {
  setMusicTrack('menu');
  const [n, setN] = useState(4);
  const [humans, setHumans] = useState<boolean[]>([true, false, false, false, false, false]);
  const [names, setNames] = useState<string[]>(['你', '玩家 2', '玩家 3', '玩家 4', '玩家 5', '玩家 6']);
  // 每个 AI 座位的难度（默认冒险者）
  const [levels, setLevels] = useState<AiLevel[]>(Array(6).fill('adventurer'));
  const [opts, setOpts] = useState<GameOptions>({ ...DEFAULT_OPTIONS });
  // 新手引导的开关在 ⚙ 设置 → 游戏性 里，这里只在概括里提一句
  const tipsOn = prefs.value.tutorial !== false;

  const start = () => {
    const seats = Array.from({ length: n }, (_, i) => (humans[i] ? { name: names[i] || `玩家 ${i + 1}`, ai: false } : { name: `AI·${AI_NAMES[i]}`, ai: true, ...(levels[i] === 'novice' ? { aiLevel: 'novice' as const } : {}) }));
    if (!seats.some((s) => !s.ai)) seats[0] = { name: names[0] || '你', ai: false };
    const save = newSave(seats, opts);
    go(`/offline/${save.id}`);
  };

  return (
    <div class="page setup-page">
      <PageScene id="play" />
      <header class="page-top">
        <button type="button" class="btn ghost" onClick={() => go('/')}>← 返回首页</button>
        <h1>单机冒险</h1>
        <span class="muted setup-sub">自己和 AI 玩，或者几个人轮流用这台设备玩</span>
      </header>

      <section class="panel newgame">
        <div class="opt-sec first">
          <div class="opt-head">
            <h3>玩家 <span class="muted">{n} 人</span></h3>
            <Stepper label="玩家人数" value={n} min={2} max={6} set={setN} />
          </div>
          <div class="seat-grid">
            {Array.from({ length: n }, (_, i) => (
              <div class={`seat-card ${humans[i] ? 'human' : 'ai'}`} style={{ '--seat': SEAT_COLORS[i] } as Record<string, string>}>
                <span class="seat-dot">{i + 1}</span>
                {humans[i] ? (
                  <input class="input seat-name" value={names[i]} maxLength={8} aria-label={`座位 ${i + 1} 名字`} onInput={(e) => setNames(names.map((x, j) => (j === i ? (e.target as HTMLInputElement).value : x)))} />
                ) : <>
                  {/* 座位卡窄：名字省掉“AI·”前缀（旁边的难度胶囊和 AI 开关已经说明是 AI），完整名字悬停看 */}
                  <span class="seat-name ai-name" title={`AI·${AI_NAMES[i]}`}>{AI_NAMES[i]}</span>
                  <AiLevelPick value={levels[i]} set={(v) => setLevels(levels.map((x, j) => (j === i ? v : x)))} />
                </>}
                <button type="button" class="seat-toggle" title="切换真人 / AI" onClick={() => setHumans(humans.map((h, j) => (j === i ? !h : h)))}>{humans[i] ? '真人' : 'AI'}</button>
              </div>
            ))}
          </div>
        </div>

        <OptionsForm o={opts} set={setOpts} />

        <StartBar label="开始冒险" onStart={start} summary={<>
          <b>{n} 人</b>（{humans.slice(0, n).filter(Boolean).length || 1} 名真人）
          <span class="muted"> · {optionsSummary(opts)}{tipsOn ? '' : ' · 不显示提示'}</span>
        </>} />
      </section>
    </div>
  );
}
