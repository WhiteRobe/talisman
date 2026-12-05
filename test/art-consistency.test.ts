// 角色卡面与立牌要画同一个人物：立牌生成时自动附卡面原图做参考、条目带关键特征；替换立绘以原角色卡面为参考；
// 人偶立牌以版图上用的那张卡牌插画为参考；今晚的生图队列可以直接执行。见 docs/ART-AUDIT.md。
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../src/data';
import { REWARDS } from '../src/shared/rewards';
import { ART_CHARS, ART_UI } from '../src/client/art-manifest';
import { FIGURE_IDS } from '../src/client/game/pieces';
import { promptOf, refOf, type UiManifest } from '../scripts/artgen/ui-gen';
import { parseQueue, resetTime } from '../scripts/artgen/run-queue';

const ui = JSON.parse(readFileSync('scripts/artgen/ui-assets.json', 'utf8')) as UiManifest;
const standees = ui.items.filter((x) => x.kind === 'standees');
const spec = ui.kinds.standees;
// Standee.tsx 依赖浏览器环境，不直接 import：从源码里读人偶用哪张卡牌插画（FIGURE_LOOK 的 art）
const figArt = Object.fromEntries([...readFileSync('src/client/game/Standee.tsx', 'utf8').matchAll(/^\s+(\w+): \{ name: '[^']+', .*?art: '(\w+)'/gm)].map((x) => [x[1], x[2]]));
const prompts = JSON.parse(readFileSync('scripts/artgen/prompts.json', 'utf8')) as { items: { kind: string; id: string; prompt: string; ref?: string; refNote?: string }[] };

describe('立牌与卡面', () => {
  it('每个角色都有卡面和立牌，id 一一对应', () => {
    for (const c of CHARACTERS) {
      expect(ART_CHARS.has(c.id), c.id).toBe(true);
      expect(ART_UI.has(`standees/${c.id}`), c.id).toBe(true);
    }
  });
  it('立牌类别自动以同一角色的卡面原图为参考，说明里要求画同一个人物', () => {
    expect(spec.ref?.[0]).toBe('art-src/characters/{id}.trim.png');
    expect(spec.ref?.some((t) => t.startsWith('public/art/characters/'))).toBe(true);
    expect(spec.refNote).toMatch(/SAME character/);
    expect(spec.refNote).toContain('{1}');
    expect(spec.batch ?? 6).toBeLessThanOrEqual(4);
  });
  it('每个立牌条目都有关键特征，拼进提示词', () => {
    for (const it of standees) {
      expect(it.traits?.length ?? 0, it.id).toBeGreaterThan(30);
      expect(promptOf(spec, it)).toContain(it.traits!);
    }
  });
  it('角色立牌的参考图模板落到自己的卡面，人偶立牌落到版图上用的卡牌插画', () => {
    const it = standees.find((x) => x.id === 'scout')!;
    expect(it.ref).toBeUndefined();
    expect(Object.keys(figArt).sort()).toEqual([...FIGURE_IDS].sort());
    for (const id of FIGURE_IDS) {
      const f = standees.find((x) => x.id === `fig_${id}`)!;
      expect(refOf(spec, f)).toEqual([`art-src/cards/${figArt[id]}.trim.png`]);
    }
  });
  it('替换立绘以原角色卡面为参考，保持人物身份', () => {
    // 每套替换立绘（第一批 20 套 + 第二批 118 套）都有提示词，参考图是原卡面
    const keys = new Set(REWARDS.filter((r) => r.kind === 'portrait').map((r) => r.key));
    const vs = prompts.items.filter((x) => x.kind === 'characters' && keys.has(x.id));
    expect(vs.length).toBe(keys.size);
    expect(keys.size).toBe(207);
    for (const v of vs) {
      const base = REWARDS.find((r) => r.key === v.id)!.char!;
      expect(v.ref, v.id).toBe(`art-src/characters/${base}.trim.png`);
      expect(v.refNote).toMatch(/same character/);
      expect(v.prompt).toContain('Identity that must match the reference card');
    }
  });
});

describe('今晚的生图队列', () => {
  const cmds = parseQueue(readFileSync('scripts/artgen/queue-tonight.txt', 'utf8'));
  it('每条都是 codex-gen 命令，强制重画的带 --force-before，id 都在清单里', () => {
    expect(cmds.length).toBeGreaterThanOrEqual(6);
    for (const c of cmds) expect(c.startsWith('npx tsx scripts/artgen/codex-gen.ts ')).toBe(true);
    const ids = new Set([...ui.items.map((x) => x.id), ...prompts.items.map((x) => x.id)]);
    for (const c of cmds) {
      if (c.includes('--force')) expect(Number.isNaN(Date.parse(c.match(/--force-before (\S+)/)?.[1] ?? '')), c).toBe(false);
      for (const id of c.match(/--ids (\S+)/)?.[1].split(',') ?? []) expect(ids.has(id), id).toBe(true);
    }
  });
  it('原定的五条都在，排在强制重画之后', () => {
    const forced = cmds.findIndex((c) => c.includes('--force'));
    for (const k of ['--board woodland', '--ids warrior_scarred', '--only badges', '--only textures']) {
      const i = cmds.findIndex((c) => c.includes(k));
      expect(i, k).toBeGreaterThan(forced);
    }
    expect(cmds.at(-1)).toBe('npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/ui-assets.json --only standees');
  });
  it('额度用尽时能读出重置时间', () => {
    expect(resetTime('You have hit your usage limit. Try again at 3:05 AM.')).toBe('3:05 AM');
    expect(resetTime('{"resets_at": 1764800000}')).toBeTruthy();
    expect(resetTime('nothing')).toBe(null);
  });
});
