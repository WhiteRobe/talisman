// 完整设置面板：居中的一本书，左侧竖排书签式分页，右侧是这一页的设置项。
// 顶部三个一键预设（性能 / 标准 / 华丽），每页底部“恢复默认”。改动即时生效；Esc 关闭；开合有翻页过渡。
import { useEffect, useRef, useState } from 'preact/hooks';
import '../book.css';
import { applyFxPreset, fxLevel, fxPresetOf, type FxPreset } from '../fxlevel';
import { audioPrefs, setAudioPrefs } from '../audio';
import { usePageTurn } from '../pageturn';
import { prefs } from '../store';
import { AnimTab, resetAnim } from './AnimTab';
import { PlayTab, resetPlay } from './PlayTab';
import { DicePreview, FightPreview } from './Preview';
import { SoundTab, resetSound } from './SoundTab';
import { TABS, closeSettings, openSettings, settingsTab, type SettingsTab } from './state';
import { UiTab, resetUi } from './UiTab';
import { VfxTab, resetVfx } from './VfxTab';
import { ViewTab, resetView } from './ViewTab';
import { LookTab, resetLook } from './LookTab';

const PAGES: Record<SettingsTab, { body: () => preact.JSX.Element; reset: () => void; brief: string }> = {
  play: { body: PlayTab, reset: resetPlay, brief: '节奏、询问、AI 与新手引导' },
  anim: { body: AnimTab, reset: resetAnim, brief: '每种动画有没有、多夸张' },
  vfx: { body: VfxTab, reset: resetVfx, brief: '版图上的粒子、光影与法术光效' },
  view: { body: ViewTab, reset: resetView, brief: '棋子、版图与镜头' },
  look: { body: LookTab, reset: resetLook, brief: '从拥有的外观里挑着换上' },
  sound: { body: SoundTab, reset: resetSound, brief: '音量与音乐' },
  ui: { body: UiTab, reset: resetUi, brief: '文字、缩放、配色与快捷键' },
};

const ORDER = TABS.map((t) => t[0]);

const PRESETS: [FxPreset, string, string][] = [
  ['perf', '性能', '特效降到三成、战斗动画简洁、不震屏：老电脑也流畅'],
  ['standard', '标准', '默认的动画与特效'],
  ['lavish', '华丽', '震屏、光晕、天气、焦点虚化全部拉满'],
];

/** 合上时的过渡时长（毫秒），和 CSS 的 set-close 一致；真正移除再晚一点，免得动画开始得晚、没放完就被删掉 */
const CLOSE_MS = 260;
const CLOSE_SLACK = 50;

export function Settings() {
  const tab = settingsTab.value;
  const [closing, setClosing] = useState(false);
  // 切换分页：和游戏手册同一套翻页（pageturn.ts），书页从中缝翻过去
  const bookRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLElement>(null);
  usePageTurn(tab ?? '', ORDER, () => ({ host: bookRef.current, page: pageRef.current, opposite: tabsRef.current }));

  // 正在合上：用 ref 判断（连按 Esc 时第二次按键可能早于重绘，闭包里的 closing 还是旧值）
  const shutting = useRef(false);
  const close = () => {
    if (shutting.current) return;
    // 设置 → 动画 → 纸张展开为 0（或倍速为“无动画”）时直接消失；倍速下 CSS 过渡也按倍速缩短
    if (!fxLevel('paper')) return closeSettings();
    shutting.current = true;
    setClosing(true);
    setTimeout(() => {
      shutting.current = false;
      closeSettings();
      setClosing(false);
    }, CLOSE_MS * (prefs.value.speed || 1) + CLOSE_SLACK);
  };

  // Esc 关闭；面板开着时其他快捷键（选项编号、L、?）不传给对局
  useEffect(() => {
    if (!tab) return;
    const onKey = (e: KeyboardEvent) => {
      const t = (e.target as HTMLElement)?.tagName;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
        return;
      }
      if (t === 'INPUT' && (e.target as HTMLInputElement).type !== 'range') return;
      if (!e.ctrlKey && !e.metaKey && !e.altKey) e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [tab]);

  if (!tab) return null;
  const page = PAGES[tab];
  const Body = page.body;
  const cur = fxPresetOf();
  const name = TABS.find((t) => t[0] === tab)![1];
  const snd = audioPrefs.value.music || audioPrefs.value.sfx;
  return (
    <div class={`set-modal ${closing ? 'closing' : ''}`} onClick={close}>
      <div ref={bookRef} class="set-book" role="dialog" aria-modal="true" aria-label="设置" onClick={(e) => e.stopPropagation()}>
        <nav ref={tabsRef} class="set-tabs" role="tablist" aria-label="设置分页">
          <div class="set-tabs-h">设 置</div>
          {TABS.map(([id, label, icon]) => (
            <button type="button" role="tab" aria-selected={id === tab} class={`set-tab ${id === tab ? 'on' : ''}`} onClick={() => openSettings(id)}>
              <i>{icon}</i><span>{label}</span>
            </button>
          ))}
        </nav>
        <div class="set-spine" />
        <div ref={pageRef} class="set-page" key={tab} role="tabpanel">
          <header class="set-head">
            <div class="set-title">
              <h2>{name}</h2>
              <small>{page.brief}</small>
            </div>
            {/* 预设只改动画与特效：只在这两页显示，免得在别的页以为它会改这一页的设置 */}
            {(tab === 'anim' || tab === 'vfx') && <div class="set-presets" title="一键预设：只改动画与特效">
              <span>预设</span>
              {PRESETS.map(([id, label, hint]) => (
                <button type="button" class={`set-preset p-${id} ${cur === id ? 'on' : ''}`} title={hint} onClick={() => applyFxPreset(id)}>{label}</button>
              ))}
            </div>}
          </header>
          <div class="set-body"><Body /></div>
          <footer class="set-foot">
            <button type="button" class="st-btn" onClick={() => confirm(`把“${name}”这一页的设置都恢复成默认？`) && page.reset()}>↺ 恢复本页默认</button>
            {/* 一键静音：每一页都能点（原来首页右上角的 🔊 挪到这里）；音量细调在“声音”页 */}
            <button type="button" class="st-btn" aria-pressed={!snd} title={snd ? '关掉音乐、音效和环境音（音量在“声音”页调）' : '打开音乐、音效和环境音'} onClick={() => setAudioPrefs({ music: !snd, sfx: !snd, ambient: !snd })}>{snd ? '🔇 全部静音' : '🔊 打开声音'}</button>
            <span>改动即时生效 · Esc 关闭</span>
          </footer>
        </div>
        <button type="button" class="set-ribbon" title="合上（Esc）" onClick={close}>✕</button>
        <DicePreview />
        <FightPreview />
      </div>
    </div>
  );
}
