// 账号头像：登录正式账号后按设置 → 装扮里选的头像、头像框显示（cosmetics/ui 的 AccAvatar）；
// 游客显示名字首字，没登录时显示默认的兜帽剪影。
import type { Me } from '../../shared/protocol';
import { publicLook } from '../../shared/rewards';
import { AccAvatar } from '../cosmetics/ui';
import { myEquip } from '../cosmetics/store';

export function Avatar({ user, size = 32 }: { user: Me | null | undefined; size?: number }) {
  if (user && !user.guest) return <AccAvatar look={publicLook(myEquip.value)} name={user.name} size={size} />;
  const ch = user?.name?.trim().slice(0, 1);
  return (
    <span class={`avatar${user ? '' : ' anon'}`} style={{ '--ava': `${size}px` } as Record<string, string>} aria-hidden="true">
      {ch ? <i>{ch}</i> : (
        <svg viewBox="0 0 32 32" width="62%" height="62%">
          <path d="M16 4c-5 0-8 4-8 9 0 3 1.4 5.4 3.4 6.8C7.6 21.4 5 24.6 5 28h22c0-3.4-2.6-6.6-6.4-8.2C22.6 18.4 24 16 24 13c0-5-3-9-8-9z" fill="currentColor" />
        </svg>
      )}
    </span>
  );
}
