// 钉住的悬浮（按 X）：卡牌 / 背包 / 说明和术语解释共用一个栈，一层层往上叠。
// 有悬停时按 X 压一层；没有悬停时按 X 或 Esc 收起最上面一层；每层右上角的 ✕ 只收自己。
import { signal } from '@preact/signals';
import type { Term } from '../terms';

/** 卡牌类悬浮的内容（和对局里 hoverCard 的结构一样） */
export type CardPin = { id: string; x: number; y: number; char?: boolean; space?: boolean; figure?: boolean; tip?: string; list?: string[]; title?: string };
export type Pin = { seq: number } & ({ kind: 'card'; h: CardPin } | { kind: 'term'; term: Term; x: number; y: number });

export const pins = signal<Pin[]>([]);
let seq = 0;
export const pushPin = (p: { kind: 'card'; h: CardPin } | { kind: 'term'; term: Term; x: number; y: number }) => { pins.value = [...pins.value, { ...p, seq: ++seq } as Pin]; };
export const popPin = () => { pins.value = pins.value.slice(0, -1); };
export const dropPin = (s: number) => { pins.value = pins.value.filter((p) => p.seq !== s); };

/** 对局里有没有正悬停着卡牌类悬浮（对局挂上时注册；术语那边据此决定按 X 是收起还是交给对局去钉） */
export const cardHover = { active: () => false };
