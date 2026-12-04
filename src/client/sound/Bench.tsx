// 试听台（只在开发模式出现）：逐个播放全部曲目、动态分层、短乐句、音效和环境音，顶部实时显示调度状态。
// 打开方式：设置 → 声音 → 打开试听台；或地址栏 #/dev/audio
import { useEffect, useState } from 'preact/hooks';
import { audioDebug, audioPrefs, loadEngine, reinitEngine, musicCombat, musicMood, setAmbience, setMusicTrack, sfx, stinger, type FightKind, type Sfx, type SfxOpts, type Stinger, type Track } from '../audio';
import { TRACKS, TRACK_IDS } from './tracks';
import { benchOpen } from './bench-state';
import type { Level } from './measure';

const STINGERS: [Stinger, string][] = [
  ['talisman', '✦ 护符'], ['crown', '♛ 登上王冠'], ['death', '☠ 阵亡'], ['out', '⚰ 出局'], ['toad', '🐸 变蟾蜍'],
  ['levelup', '⬆ 属性提升'], ['achievement', '🏆 成就'], ['reveal', '📜 结局揭晓'], ['victory', '🎉 胜利'], ['defeat', '🥀 落败'],
];

const SFX: [Sfx, string, SfxOpts?][] = [
  ['dice', '🎲 1 颗骰', { n: 1 }], ['dice', '🎲 3 颗骰', { n: 3 }], ['dice', '🎲 6 颗骰', { n: 6 }],
  ['card', '🂠 抽牌'], ['flip', '🂠 翻牌'], ['coin', '🪙 1 金币', { n: 1 }], ['coin', '🪙 5 金币', { n: 5 }],
  ...(['blade', 'brawl', 'psychic', 'magic'] as FightKind[]).map((k): [Sfx, string, SfxOpts] => ['impact', `⚔ 冲撞·${{ blade: '刀剑', brawl: '徒手', psychic: '灵能', magic: '法术' }[k]}`, { kind: k }]),
  ['win', '赢'], ['hit', '挨打'], ['tie', '平手'], ['turn', '📯 回合'], ['step', '👣 走格'],
  ['heal', '治疗'], ['gain', '获得'], ['chime', '钟片'], ['spell', '✨ 法术'], ['portal', '🌀 传送'], ['thunder', '⚡ 谕令术'],
  ['growl', '低吼'], ['roar', '🐉 龙吼'], ['howl', '🐺 狼嚎'], ['wail', '👻 亡灵'], ['elemental', '🌋 元素'], ['demon', '😈 恶魔'],
  ['fire', '🔥 火'], ['bell', '🔔 预兆'], ['whoosh', '💨 回避'], ['curse', '诅咒'], ['toad', '🐸 呱'], ['death', '丧钟'],
  ['night', '🌙 入夜'], ['dawn', '☀ 天亮'], ['click', '点击'], ['hover', '悬停'],
];

const box = { position: 'fixed', inset: '4vh 4vw', zIndex: 90, background: '#fbf3dc', color: '#3a2410', border: '2px solid #b8862a', borderRadius: '12px', padding: '14px 18px', overflow: 'auto', boxShadow: '0 10px 40px #0008', font: '13px var(--serif)' } as const;
const h3 = { color: '#5a2a08', font: '700 14px var(--serif)', margin: '10px 0 2px' } as const;
const grid = { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0 12px' } as const;

export function AudioBench() {
  const [st, setSt] = useState(audioDebug());
  const [tension, setTension] = useState(false);
  const [low, setLow] = useState(false);
  const [auto, setAuto] = useState<string | null>(null);
  useEffect(() => {
    void loadEngine();
    const t = setInterval(() => setSt(audioDebug()), 250);
    return () => clearInterval(t);
  }, []);
  const close = () => {
    musicMood({ tension: false, low: false });
    benchOpen.value = false;
    if (location.hash.includes('dev/audio')) history.replaceState(null, '', '#/');
  };
  /** 全部过一遍：短乐句、音效依次播（无头测试用来检查调度不报错） */
  const runAll = async () => {
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    for (const [s, label] of STINGERS) { setAuto(label); stinger(s); await wait(1200); }
    for (const [s, label, o] of SFX) { setAuto(label); sfx(s, o); await wait(350); }
    setAuto(null);
  };
  const [lv, setLv] = useState<Level[] | null>(null);
  /** 测响度：离线渲染每首曲子、短乐句、音效，量峰值和均方根电平 */
  const measure = async () => {
    const e = await loadEngine();
    if (!e) return;
    const { measureAll } = await import('./measure');
    try {
      setLv(await measureAll(() => audioPrefs.value, (x) => setAuto(`测响度 ${x}`)));
    } finally {
      reinitEngine();
      setAuto(null);
    }
  };
  const mix = st?.mix;
  return (
    <div style={box} role="dialog" aria-label="试听台" class="audio-bench">
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <h2 style={{ margin: 0, font: '700 20px var(--serif)' }}>🎧 试听台</h2>
        <small style={{ flex: 1 }}>
          {st ? `${st.state} · ${st.time.toFixed(1)}s · ${st.track ? TRACKS[st.track].name : '无曲目'}${st.phrase ? ` · ${st.phrase.section} 段 / ${st.phrase.variation} / ${st.phrase.lead} / 第 ${st.phrase.bar + 1} 小节` : ''}` : '引擎未加载（点一下页面）'}
          {mix && ` · 主体 ${mix.base.toFixed(2)} 战斗 ${mix.combat.toFixed(2)} 紧张 ${mix.tension.toFixed(2)} 心跳 ${mix.heart.toFixed(2)}`}
        </small>
        {auto && <b data-bench-auto>▶ {auto}</b>}
        <button type="button" class="st-btn" onClick={() => void runAll()} data-bench="all">全部过一遍</button>
        <button type="button" class="st-btn" onClick={() => void measure()} data-bench="measure">测响度</button>
        <button type="button" class="st-btn" onClick={close}>关闭</button>
      </div>

      {lv && (
        <pre data-bench-levels style={{ font: '11px monospace', columns: 3, background: '#fff8e6', padding: '6px', margin: '8px 0' }}>
          {lv.map((x) => `${x.name.padEnd(16)} 峰值 ${x.peak.toFixed(1).padStart(6)}  均方根 ${x.rms.toFixed(1).padStart(6)} dBFS${x.peak > -0.5 ? '  ⚠爆' : x.rms < -45 ? '  ⚠轻' : ''}`).join('\n')}
        </pre>
      )}

      <h3 style={h3}>曲目（在小节线上交叉淡入淡出）</h3>
      <div style={grid}>
        {TRACK_IDS.map((t: Track) => (
          <button type="button" class={`chip small ${st?.track === t ? 'on' : ''}`} data-track={t} onClick={() => { setMusicTrack(t); setAmbience(t); }}>{TRACKS[t].name}</button>
        ))}
        <button type="button" class="chip small" onClick={() => { setMusicTrack(null); setAmbience(null); }}>⏹ 停</button>
      </div>

      <h3 style={h3}>动态分层</h3>
      <div style={grid}>
        <button type="button" class="chip small" data-layer="combat" onClick={() => musicCombat(8)}>🥁 打一场（8 秒后回落）</button>
        <button type="button" class={`chip small ${tension ? 'on' : ''}`} data-layer="tension" onClick={() => { setTension(!tension); musicMood({ tension: !tension }); }}>⚠ 紧张：{tension ? '开' : '关'}</button>
        <button type="button" class={`chip small ${low ? 'on' : ''}`} data-layer="low" onClick={() => { setLow(!low); musicMood({ low: !low }); }}>💓 只剩 1 条生命：{low ? '开' : '关'}</button>
      </div>

      <h3 style={h3}>短乐句（播放时音乐让开）</h3>
      <div style={grid}>
        {STINGERS.map(([s, label]) => <button type="button" class="chip small" data-stinger={s} onClick={() => stinger(s)}>{label}</button>)}
      </div>

      <h3 style={h3}>音效（每次都有一点随机）</h3>
      <div style={grid}>
        {SFX.map(([s, label, o]) => <button type="button" class="chip small" data-sfx={s} onClick={() => sfx(s, o)}>{label}</button>)}
      </div>

      <h3 style={h3}>环境音</h3>
      <div style={grid}>
        {TRACK_IDS.filter((t) => t !== 'menu').map((t) => <button type="button" class="chip small" onClick={() => setAmbience(t)}>{TRACKS[t].name.split(' · ')[0]}</button>)}
        <button type="button" class="chip small" onClick={() => setAmbience(null)}>⏹ 关</button>
      </div>
    </div>
  );
}
