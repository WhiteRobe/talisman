// 装扮：从已经拥有的外观里挑着换上（首页右上角单独一个按钮进来；还没拿到的去“我的 → 宝库”看怎么拿）
import { signal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { LookTab, resetLook } from '../settings/LookTab';
import { PageScene } from '../ui/PageScene';
import { go } from '../store';

export function Look() {
  return (
    <div class="page look-page">
      <PageScene id="vault" />
      <header class="page-top">
        <button type="button" class="btn ghost" onClick={() => go('/')}>← 返回</button>
        <h1>装扮</h1>
        <span class="look-page-tools">
          <button type="button" class="btn small ghost" title="宝库里看还没拿到的外观、怎么拿" onClick={() => go('/vault')}>💎 宝库</button>
          <button type="button" class="btn small ghost" title="全部换回默认外观" onClick={() => void resetLook()}>↺ 恢复默认</button>
        </span>
      </header>
      <div class="look-sheet"><LookTab /></div>
    </div>
  );
}

/** 局内换装：快捷菜单里点「装扮」弹出同一张羊皮纸，换完马上生效（自己的座位用自己最新的装备；在线时别人下次刷新房间信息看到） */
export const lookOpen = signal(false);

export function LookModal() {
  useEffect(() => {
    if (!lookOpen.value) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); lookOpen.value = false; } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [lookOpen.value]);
  if (!lookOpen.value) return null;
  return (
    <div class="modal look-modal" title="点空白处或按 Esc 关闭" onClick={() => (lookOpen.value = false)}>
      <div class="look-sheet look-pop" onClick={(e) => e.stopPropagation()}>
        <header class="look-pop-head">
          <h2>♛ 装扮</h2>
          <button type="button" class="btn small ghost" title="全部换回默认外观" onClick={() => void resetLook()}>↺ 恢复默认</button>
          <button type="button" class="sum-x" title="关闭（Esc）" onClick={() => (lookOpen.value = false)}>✕</button>
        </header>
        <LookTab />
      </div>
    </div>
  );
}
