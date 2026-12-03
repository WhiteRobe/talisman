// 吸底开始栏：左边一句话概括当前设置，右边醒目的开始按钮；表单再长，滚动时也一直贴在可视区底部（单机开局页“开始冒险”、在线“创建房间”共用）
import type { ComponentChildren } from 'preact';

export function StartBar({ summary, label, onStart, disabled, children }: {
  /** 左边的一句话概括 */
  summary: ComponentChildren;
  /** 按钮文字 */
  label: string;
  onStart: () => void;
  disabled?: boolean;
  /** 按钮左边的附加控件（可选；首页和建房现在都只留概括和开始按钮） */
  children?: ComponentChildren;
}) {
  return (
    <div class="start-bar">
      <div class="start-sum">{summary}</div>
      {children}
      <button type="button" class="btn primary start-btn" disabled={disabled} onClick={onStart}>{label}</button>
    </div>
  );
}
