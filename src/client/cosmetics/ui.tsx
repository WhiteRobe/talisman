// 成就奖励的 HTML 外观小部件：称号小字、玩家卡片边框的装饰层、账号头像（带头像框）、带颜色的名字。
import { CHARACTER } from '../../data/chars';
import { REWARD, titleText, type SeatLook } from '../../shared/rewards';
import { charArt, charArtV, hasCharArt, hideOnError } from '../art';
import { hasUi, uiArt } from '../ui-art';
import { useLayoutEffect, useRef } from 'preact/hooks';
import './cosmetics.css';

/** 字号自适应：放不下时逐步缩小字号（最小 7px），容器尺寸变了重新算；放得下就用 CSS 里的字号 */
export function useFitText(dep: unknown, min = 7) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.fontSize = '';
      let fs = parseFloat(getComputedStyle(el).fontSize);
      while (el.scrollWidth > el.clientWidth + 1 && fs > min) el.style.fontSize = `${(fs -= 0.5)}px`;
    };
    fit();
    // 字体、徽章图片晚到会撑宽：都到了再算一次；容器尺寸变了也重算
    const raf = requestAnimationFrame(fit);
    void document.fonts?.ready.then(fit);
    const imgs = [...el.querySelectorAll('img')];
    imgs.forEach((i) => i.addEventListener('load', fit));
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    if (el.parentElement) ro?.observe(el.parentElement);
    return () => { cancelAnimationFrame(raf); ro?.disconnect(); imgs.forEach((i) => i.removeEventListener('load', fit)); };
  }, [dep]);
  return ref;
}

/** 名字旁边的称号小字（有位图徽章时前面加一枚小徽章） */
export function TitleTag({ k, cls = '' }: { k?: string; cls?: string }) {
  const t = titleText(k);
  if (!t) return null;
  const badge = hasUi('badges', `title_${k}`);
  const ref = useFitText(t);
  return (
    <span class={`ttl ${cls}`} title={`称号：${t}`} ref={ref}>
      {badge && <img src={uiArt('badges', `title_${k}`)} alt="" />}
      {t}
    </span>
  );
}

/** 玩家卡片边框的装饰层（符文流光、小王冠）；羊皮纸（默认）没有 */
export function FrameDeco({ frame }: { frame?: string }) {
  if (!frame || frame === 'parchment') return null;
  if (frame === 'runic') return <i class="pf-deco" aria-hidden="true"><span>ᚠ ᚢ ᚦ ᚨ ᚱ ᚲ ᚷ ᚹ ᚺ ᚾ ᛁ ᛃ ᛇ ᛈ ᛉ ᛊ ᛏ ᛒ ᛖ ᛗ ᛚ ᛜ ᛞ ᛟ</span></i>;
  if (frame === 'crown') {
    const img = hasUi('badges', 'frame_crown');
    return (
      <i class="pf-deco" aria-hidden="true">
        {img ? <img class="pf-crown" src={uiArt('badges', 'frame_crown')} alt="" /> : (
          <svg class="pf-crown" viewBox="0 0 40 22">
            <path d="M3 19 L5 6 L13 13 L20 2 L27 13 L35 6 L37 19 Z" fill="url(#pf-crown-g)" stroke="#3a2008" stroke-width="1.6" stroke-linejoin="round" />
            <circle cx="20" cy="3" r="2.2" fill="#ff5a4a" stroke="#3a2008" stroke-width=".8" />
            <circle cx="5" cy="6" r="1.8" fill="#4ab0ff" stroke="#3a2008" stroke-width=".8" />
            <circle cx="35" cy="6" r="1.8" fill="#4ab0ff" stroke="#3a2008" stroke-width=".8" />
            <rect x="3" y="16" width="34" height="3.5" fill="#b8860b" stroke="#3a2008" stroke-width=".8" />
            <defs><linearGradient id="pf-crown-g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff4b0" /><stop offset=".5" stop-color="#f0c040" /><stop offset="1" stop-color="#a87008" /></linearGradient></defs>
          </svg>
        )}
      </i>
    );
  }
  return <i class="pf-deco" aria-hidden="true" />;
}

/** 头像图片地址：'char:<角色>' 用角色立绘，'portrait:<角色>_<变体>' 用替换立绘（还没画好时用默认立绘）；默认头像返回 null */
export function avatarSrc(avatar?: string): string | null {
  if (!avatar) return null;
  const [k, id] = avatar.split(':');
  if (k === 'char') return CHARACTER[id] && hasCharArt(id) ? charArt(id, true) : null;
  const d = REWARD[`portrait:${id}`];
  return d?.char && hasCharArt(d.char) ? charArtV(d.char, d.variant, true) : null;
}

/** 账号头像 + 头像框（大厅、房间座位、战绩页顶部）。没选头像时显示名字首字 */
export function AccAvatar({ look, name, size = 34, color }: { look?: SeatLook; name: string; size?: number; color?: string }) {
  const src = avatarSrc(look?.avatar);
  const fr = look?.avframe ?? 'plain';
  return (
    <span class={`acc-ava af-${fr}`} style={{ '--as': `${size}px`, ...(color ? { '--seat': color } : {}) } as Record<string, string>} title={fr !== 'plain' ? `头像框：${REWARD[`avframe:${fr}`]?.name ?? ''}` : undefined}>
      <span class="acc-ava-in">{src ? <img decoding="async" src={src} alt="" onError={hideOnError} /> : <b>{name.slice(0, 1)}</b>}</span>
      {fr === 'laurel' && (
        <svg class="af-deco" viewBox="0 0 100 100" aria-hidden="true">
          {[-1, 1].map((d) => (
            <g transform={d < 0 ? '' : 'translate(100 0) scale(-1 1)'}>
              <path d="M30 92 C10 78 4 52 14 26" fill="none" stroke="#c8a040" stroke-width="3" />
              {[0, 1, 2, 3, 4].map((i) => <ellipse cx={21 - i * 2.5 + (i > 2 ? i - 2 : 0)} cy={84 - i * 13} rx="7" ry="3.4" transform={`rotate(${-50 + i * 14} ${21 - i * 2.5} ${84 - i * 13})`} fill="url(#af-leaf)" stroke="#5a3a08" stroke-width=".8" />)}
            </g>
          ))}
          <defs><linearGradient id="af-leaf" x1="0" x2="1"><stop offset="0" stop-color="#fff0a0" /><stop offset="1" stop-color="#c8900a" /></linearGradient></defs>
        </svg>
      )}
      {(fr === 'gem' || fr === 'sapphire') && ['n', 'e', 's', 'w'].map((p) => <i class={`af-gem af-gem-${p}`} />)}
      {fr === 'dragon' && (
        <svg class="af-deco" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="44" fill="none" stroke="url(#af-drg)" stroke-width="5" stroke-dasharray="7 3" />
          <path d="M50 4 C58 2 66 6 68 12 L62 11 L60 16 C56 12 52 12 50 14 Z" fill="#e8b830" stroke="#4a3008" stroke-width="1" />
          <circle cx="61" cy="9" r="1.2" fill="#c0141a" />
          <path d="M50 14 C44 10 38 8 34 10 L40 6 Z" fill="#c8900a" stroke="#4a3008" stroke-width=".8" />
          <defs><linearGradient id="af-drg" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fff0a0" /><stop offset=".5" stop-color="#e8b830" /><stop offset="1" stop-color="#8a5a08" /></linearGradient></defs>
        </svg>
      )}
    </span>
  );
}

/** 带名字颜色的名字（大厅、房间座位、战绩页）。日志里不用这个：日志保留座位色，只加描边和下划线（.nc-log） */
export function NameText({ look, name, cls = '' }: { look?: SeatLook; name: string; cls?: string }) {
  const nc = look?.name && look.name !== 'plain' ? look.name : '';
  return <span class={`acc-name ${nc ? `nc nc-${nc}` : ''} ${cls}`}>{name}</span>;
}
