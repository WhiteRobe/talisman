// 账号头像：圆形，先用名字的第一个字，没登录时显示默认的兜帽剪影。
// 占位实现：账号外观（头像框、奖励头像）做好之后只换这个组件，调用方不用动
import type { Me } from '../../shared/protocol';

export function Avatar({ user, size = 32 }: { user: Me | null | undefined; size?: number }) {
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
