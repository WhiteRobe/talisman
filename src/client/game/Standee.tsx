// 版图上的角色立牌：圆形底座 + 竖立的角色牌（现有角色插画裁成竖牌）+ 地面阴影。
// Codex 画好全身立牌图（public/art/ui/standees/<角色>.webp，透明底）后改成异形立牌。
// 坐标系与 BoardMap 的 Token 相同：(0,0) 是棋子锚点，外层 Token 负责平移、缩放和逐格移动动画。
// 版图上游荡的人偶（死神、狼人、先驱者）用同一套外观的 FigureStandee（立牌）/ FigureDisc（圆形），在文件末尾。
import { CHARACTER } from '../../data';
import { cardArt, charArt, charArtV, hasCardArt, hasCharArt } from '../art';
import { SvgIcon } from '../icons';
import { prefs } from '../store';
import { hasUi, uiArt } from '../ui-art';
import { StandeeRim } from '../cosmetics/svg';
import type { FigureId } from './pieces';

/** 现在用立牌还是圆形头像（设置里可切换，默认立牌） */
export const useStandee = () => prefs.value.tokenStyle !== 'disc';

export { tokenSlot } from './pieces';

/** base：底座外观（成就奖励，缺省木质）；art：这位玩家给这个角色选的替换立绘变体（没画好时用默认立绘）；aura：行动光环（成就奖励，缺省座位色） */
export function Standee({ seat, char, name, color, active, toad, base, art, aura }: { seat: number; char: string | null; name: string; color: string; active: boolean; toad: boolean; base?: string; art?: string; aura?: string }) {
  // 全身立牌：换了替换立绘且那个变体也有立牌（standees/<角色>_<变体>）时用变体的，和卡面、头像保持同一身打扮
  const cutId = char && art && hasUi('standees', `${char}_${art}`) ? `${char}_${art}` : char;
  const cut = !!cutId && hasUi('standees', cutId);
  const clip = `std-clip-${seat}`;
  const fs = name.length > 4 ? 19 : 24;
  // 名签：异形立牌时贴在底座前面；换了底座外观（成就奖励）就往下挪，露出包边
  const plate = !cut ? 14 : base && base !== 'wood' ? 68 : 44;
  return (
    <g class={`standee ${active ? 'std-active' : ''}`}>
      {/* 地面阴影：一圈接触阴影 + 往右上方拖出去的投影 */}
      <path d="M-42 50 L44 50 L108 14 L30 14 Z" class="std-cast" />
      <ellipse cx="6" cy="62" rx="68" ry="18" class="tok-shadow" />
      {/* 底座：圆柱，顶面插着立牌 */}
      <path d="M-54 46 v12 a54 15 0 0 0 108 0 v-12" fill={color} class="std-base-side" />
      <path d="M-54 46 v12 a54 15 0 0 0 108 0 v-12" class="std-base-shade" />
      <ellipse cx="0" cy="46" rx="54" ry="15" fill={color} class="std-base-top" />
      <StandeeRim kind={base} />
      <ellipse cx="0" cy="46" rx="42" ry="9" class="std-slot" />
      {active && <rect x="-58" y="-120" width="116" height="172" rx="14" fill="none" stroke={color} class={`std-glow ${aura && aura !== 'seat' ? `aura-${aura}` : ''}`} />}
      {cut
        ? <g class={toad ? 'tok-toad' : ''}><image href={uiArt('standees', cutId!)} x="-66" y="-140" width="132" height="190" preserveAspectRatio="xMidYMax meet" /></g>
        : <g>
          {/* 纸板厚度：往右下错开的一层深色 */}
          <rect x="-45" y="-110" width="98" height="158" rx="9" fill="#120a04" />
          <rect x="-49" y="-114" width="98" height="160" rx="9" fill={color} stroke="#1b130c" stroke-width="3" />
          <clipPath id={clip}><rect x="-43" y="-108" width="86" height="120" rx="6" /></clipPath>
          <g clip-path={`url(#${clip})`} class={toad ? 'tok-toad' : ''}>
            {char && hasCharArt(char)
              ? <image href={charArtV(char, art, true)} x="-43" y="-108" width="86" height="120" preserveAspectRatio="xMidYMin slice" />
              : <><rect x="-43" y="-108" width="86" height="120" fill={`url(#tokbg${seat})`} /><text y="-30" class="tok-initial">{(CHARACTER[char ?? '']?.name ?? name).slice(0, 1)}</text></>}
            <path d="M-43 -108 L-10 -108 L-43 -30 Z" fill="#fff" opacity=".13" />
          </g>
          <rect x="-43" y="-108" width="86" height="120" rx="6" fill="none" class="std-inner" />
        </g>}
      {toad && <SvgIcon name="toad" y={-44} size={84} />}
      {/* 名签：印在立牌下沿（异形立牌时贴在底座前面） */}
      <rect x="-50" y={plate} width="100" height="28" rx="7" fill={cut ? color : '#1b130c'} stroke={cut ? '#1b130c' : color} stroke-width="2.5" />
      <text y={plate + 22} class="tok-name std-name" style={{ fontSize: `${fs}px` }}>{name}</text>
    </g>
  );
}

/**
 * 版图人偶（死神、狼人、先驱者）的外观：主题色（底座 / 外框）、描边亮色、名字，
 * 没有全身立牌图时用哪张卡牌插画（480×360）、裁哪一块：card = [x, y, 宽]（高按竖牌窗口 5:8 算），face = 圆形头像的正方形 [x, y, 边长]
 */
export const FIGURE_LOOK: Record<FigureId, { name: string; color: string; rim: string; art: string; card: [number, number, number]; face: [number, number, number] }> = {
  // 收割者扩展里没有画死神本身的牌，借先驱者扩展“死亡骑士”的死神（黑袍、骷髅、镰刀）
  reaper: { name: '死神', color: '#3c3c44', rim: '#b4b4c0', art: 'horseman_of_death', card: [150, 0, 170], face: [205, 2, 120] },
  werewolf: { name: '狼人', color: '#6a2616', rim: '#d0703c', art: 'werewolf_npc', card: [250, 60, 180], face: [268, 128, 136] },
  harbinger: { name: '先驱者', color: '#4e1f84', rim: '#b884f0', art: 'harbinger_npc', card: [70, 20, 190], face: [112, 40, 136] },
};

/** 把卡牌插画里 [x, y, 宽] 的一块铺满版图上 (wx, wy) 起、宽 ww 的窗口（插画原尺寸 480×360） */
const cropImage = (art: string, [cx, cy, cw]: [number, number, number], wx: number, wy: number, ww: number) => {
  const k = ww / cw;
  return <image href={cardArt(art)} x={wx - cx * k} y={wy - cy * k} width={480 * k} height={360 * k} preserveAspectRatio="none" />;
};

/**
 * 人偶立牌：和角色立牌同一套（底座、纸板、阴影、名签），但更高一点、拱顶外框、底座用人偶的主题色、
 * 底座正面嵌一枚人偶徽记，一眼就能和玩家区分开。Codex 画好 public/art/ui/standees/fig_<id>.webp 后自动换成异形立牌。
 * 坐标系同 Standee：(0,0) 是棋子锚点，外层 Token 负责平移、缩放和逐格移动
 */
export function FigureStandee({ id }: { id: FigureId }) {
  const look = FIGURE_LOOK[id];
  const cut = hasUi('standees', `fig_${id}`);
  const clip = `fig-clip-${id}`;
  // 竖牌窗口：拱顶，宽 90、高 144（5:8）
  const win = 'M-45 12 V-90 A45 42 0 0 1 45 -90 V12 Z';
  const frame = 'M-52 44 V-92 A52 48 0 0 1 52 -92 V44 Z';
  return (
    <g class={`standee fig-std fig-${id}`}>
      {/* 地面阴影 */}
      <path d="M-46 50 L48 50 L114 12 L32 12 Z" class="std-cast" />
      <ellipse cx="6" cy="63" rx="74" ry="19" class="tok-shadow" />
      {/* 底座：比角色的宽一圈，主题色 + 一道亮色金属边 */}
      <path d="M-60 46 v13 a60 16 0 0 0 120 0 v-13" fill={look.color} class="std-base-side" />
      <path d="M-60 46 v13 a60 16 0 0 0 120 0 v-13" class="std-base-shade" />
      <ellipse cx="0" cy="46" rx="60" ry="16" fill={look.color} class="std-base-top" />
      <ellipse cx="0" cy="46" rx="57" ry="14" fill="none" stroke={look.rim} stroke-width="2" opacity=".6" />
      <ellipse cx="0" cy="46" rx="46" ry="10" class="std-slot" />
      {cut
        ? <image href={uiArt('standees', `fig_${id}`)} x="-72" y="-150" width="144" height="200" preserveAspectRatio="xMidYMax meet" />
        : <g>
          {/* 纸板厚度：往右下错开的一层深色；外框是主题色的拱顶 */}
          <path d="M-48 48 V-92 A52 48 0 0 1 56 -92 V48 Z" fill="#0c0806" />
          <path d={frame} fill={look.color} stroke="#120c08" stroke-width="3" />
          <clipPath id={clip}><path d={win} /></clipPath>
          <g clip-path={`url(#${clip})`}>
            {hasCardArt(look.art)
              ? cropImage(look.art, look.card, -45, -132, 90)
              : <><rect x="-45" y="-132" width="90" height="144" fill={look.color} /><SvgIcon name={id} y={-60} size={80} /></>}
            {/* 下沿压暗一点，名签更清楚；左上一道反光 */}
            <rect x="-45" y="-24" width="90" height="36" fill="url(#fig-fade)" />
            <path d="M-45 -132 L-8 -132 L-45 -40 Z" fill="#fff" opacity=".1" />
          </g>
          <path d={win} fill="none" stroke={look.rim} stroke-width="2.5" />
        </g>}
      {/* 底座正面的人偶徽记 */}
      <circle cx="0" cy="62" r="15" fill="#120c08" stroke={look.rim} stroke-width="2.5" />
      <SvgIcon name={id} y={62} size={24} />
      {/* 名签：印在竖牌下沿（异形立牌时贴在底座上方） */}
      <rect x="-50" y={cut ? 20 : 14} width="100" height="28" rx="7" fill={cut ? look.color : '#120c08'} stroke={cut ? '#120c08' : look.rim} stroke-width="2.5" />
      <text y={cut ? 42 : 36} class="tok-name std-name" style={{ fontSize: `${look.name.length > 2 ? 21 : 24}px` }}>{look.name}</text>
    </g>
  );
}

/**
 * 设置里棋子选“圆形”时的人偶：卡牌插画裁成圆形头像 + 主题色双圈描边 + 右上角的人偶徽记 + 名签，
 * 和角色的圆形棋子大小相当，描边和徽记一看就不是玩家
 */
export function FigureDisc({ id }: { id: FigureId }) {
  const look = FIGURE_LOOK[id];
  const clip = `fig-disc-${id}`;
  return (
    <g class={`fig-disc fig-${id}`}>
      <ellipse cx="0" cy="70" rx="60" ry="15" class="tok-shadow" />
      <circle r="64" fill={look.color} stroke="#120c08" stroke-width="3" />
      <circle r="58.5" fill="none" stroke={look.rim} stroke-width="2.5" opacity=".85" />
      <clipPath id={clip}><circle r="53" /></clipPath>
      <g clip-path={`url(#${clip})`}>
        {hasCardArt(look.art)
          ? cropImage(look.art, look.face, -53, -53, 106)
          : <><circle r="53" fill="#120c08" /><SvgIcon name={id} size={74} /></>}
        <circle r="53" fill="url(#fig-vig)" />
      </g>
      <circle r="53" fill="none" stroke="#120c08" stroke-width="2" />
      <circle cx="45" cy="-43" r="19" fill="#120c08" stroke={look.rim} stroke-width="3" />
      <SvgIcon name={id} x={45} y={-43} size={30} />
      <rect x="-58" y="42" width="116" height="36" rx="10" fill={look.color} stroke={look.rim} stroke-width="2.5" />
      <text y="70" class="tok-name">{look.name}</text>
    </g>
  );
}

/** 人偶共用的渐变（放进 BoardMap 的 <defs>） */
export function FigureDefs() {
  return (
    <>
      <linearGradient id="fig-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0" /><stop offset="1" stop-color="#000" stop-opacity=".6" /></linearGradient>
      <radialGradient id="fig-vig" cx="50%" cy="45%" r="55%"><stop offset=".62" stop-color="#000" stop-opacity="0" /><stop offset="1" stop-color="#000" stop-opacity=".45" /></radialGradient>
    </>
  );
}
