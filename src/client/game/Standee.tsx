// 版图上的角色立牌：圆形底座 + 竖立的角色牌（现有角色插画裁成竖牌）+ 地面阴影。
// Codex 画好全身立牌图（public/art/ui/standees/<角色>.webp，透明底）后改成异形立牌。
// 坐标系与 BoardMap 的 Token 相同：(0,0) 是棋子锚点，外层 Token 负责平移、缩放和逐格移动动画。
import { CHARACTER } from '../../data';
import { charArtV, hasCharArt } from '../art';
import { SvgIcon } from '../icons';
import { prefs } from '../store';
import { hasUi, uiArt } from '../ui-art';
import { StandeeRim } from '../cosmetics/svg';

/** 现在用立牌还是圆形头像（设置里可切换，默认立牌） */
export const useStandee = () => prefs.value.tokenStyle !== 'disc';

export { tokenSlot } from './pieces';

/** base：底座外观（成就奖励，缺省木质）；art：这位玩家给这个角色选的替换立绘变体（没画好时用默认立绘） */
export function Standee({ seat, char, name, color, active, toad, base, art }: { seat: number; char: string | null; name: string; color: string; active: boolean; toad: boolean; base?: string; art?: string }) {
  const cut = !!char && hasUi('standees', char);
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
      {active && <rect x="-58" y="-120" width="116" height="172" rx="14" fill="none" stroke={color} class="std-glow" />}
      {cut
        ? <g class={toad ? 'tok-toad' : ''}><image href={uiArt('standees', char!)} x="-66" y="-140" width="132" height="190" preserveAspectRatio="xMidYMax meet" /></g>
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
