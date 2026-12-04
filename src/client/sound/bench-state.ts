// 试听台开没开（开发模式；设置 → 声音 → 试听台，或地址带 #/dev/audio）
import { signal } from '@preact/signals';

export const benchOpen = signal(false);
