// 成就的徽章：Codex 画好奖章（public/art/ui/medals/ach_<id>.webp）就用奖章，没画好的用 emoji；隐藏成就没解锁时是问号
import type { AchievementDef } from '../../shared/achievements';
import { hideOnError } from '../art';
import { uiArtIf } from '../ui-art';

export function AchIcon({ a, secret }: { a: AchievementDef; secret?: boolean }) {
  const src = secret ? null : uiArtIf('medals', `ach_${a.id}`);
  return (
    <i class={`ach-badge ${src ? 'medal' : ''}`}>
      {secret ? '?' : src ? <img decoding="async" loading="lazy" src={src} alt="" onError={hideOnError} /> : a.icon}
    </i>
  );
}
