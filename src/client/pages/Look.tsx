// 装扮：从已经拥有的外观里挑着换上（首页右上角单独一个按钮进来；还没拿到的去“我的 → 宝库”看怎么拿）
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
