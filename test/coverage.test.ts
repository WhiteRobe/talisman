// 覆盖率检查：每张牌、每个角色、每个结局都至少被一个逐张测试用到。
// 认定方式（静态读测试源码）：
//   1. 某扩展的测试文件调用了 packSuite('扩展')：该扩展走通用流程的牌（冒险类牌逐张遭遇、法术逐张施放、物品 / 随从逐张使用）算覆盖，
//      但 reactiveSpells 里列出的法术（通用时机放不出去）不算，必须另有写明 id 的测试；
//   2. 测试源码里用 group('键') 取过的分组（见 helpers/plan.ts）：组内的牌算覆盖；
//   3. 测试名里写明了（id）。
// 角色能力：test/char-abilities-*.test.ts 里用（角色 id#能力下标）点名，每名角色的每条能力（abilities 数组下标）都要有。
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CARDS, CHARACTERS, PACKS } from '../src/data';
import { REG } from '../src/engine/registry';
import '../src/engine/game';
import { encounterCards, itemCards, spellCards } from './helpers/suite';
import { GROUPS } from './helpers/plan';

const dir = new URL('./', import.meta.url);
const files = readdirSync(dir).filter((f) => /^(cards-.*|characters|endings)\.test\.ts$/.test(f));
const src = Object.fromEntries(files.map((f) => [f, readFileSync(new URL(f, dir), 'utf8')]));
const all = Object.values(src).join('\n');
const abilityFiles = readdirSync(dir).filter((f) => /^char-abilities-[a-z_]+\.test\.ts$/.test(f));
const abilitySrc = abilityFiles.map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n');

function covered(): Set<string> {
  const out = new Set<string>();
  for (const [, text] of Object.entries(src)) {
    for (const m of text.matchAll(/packSuite\('([a-z_]+)'(?:,\s*\{[^}]*reactiveSpells:\s*\[([^\]]*)\])?/g)) {
      const pack = m[1];
      const reactive = new Set((m[2] ?? '').split(',').map((x) => x.trim().replace(/'/g, '')).filter(Boolean));
      for (const c of [...encounterCards(pack), ...itemCards(pack)]) out.add(c.id);
      for (const c of spellCards(pack)) if (!reactive.has(c.id)) out.add(c.id);
    }
    for (const m of text.matchAll(/group\('([a-z_.]+)'\)/g)) for (const id of GROUPS[m[1]] ?? []) out.add(id);
  }
  for (const c of CARDS) if (all.includes(`（${c.id}）`)) out.add(c.id);
  return out;
}

describe('覆盖率检查', () => {
  it('每个扩展都有逐张测试文件，并调用了通用逐张测试', () => {
    for (const p of PACKS) expect(src[`cards-${p.id}.test.ts`] ?? '', p.id).toContain(`packSuite('${p.id}'`);
  });

  it('每张牌都至少被一个测试用到', () => {
    const got = covered();
    const missing = CARDS.filter((c) => !got.has(c.id)).map((c) => `${c.id}（${c.pack}/${c.deck}）`);
    expect(missing).toEqual([]);
    expect(got.size).toBe(CARDS.length);
  });

  it('测试里引用的分组都存在且非空', () => {
    for (const m of all.matchAll(/group\('([a-z_.]+)'\)/g)) expect(GROUPS[m[1]]?.length, m[1]).toBeGreaterThan(0);
  });

  it('每个角色都有特殊能力测试（测试名写明 id）', () => {
    const text = src['characters.test.ts'];
    const missing = CHARACTERS.filter((c) => !text.includes(`（${c.id}）`)).map((c) => c.id);
    expect(missing).toEqual([]);
    expect(CHARACTERS.length).toBe(69);
  });

  it('每名角色的每条能力都有行为测试（测试名写明（id#下标））', () => {
    const named = new Set([...abilitySrc.matchAll(/（([a-z_]+)#(\d+)）/g)].map((m) => `${m[1]}#${m[2]}`));
    const want = CHARACTERS.flatMap((c) => c.abilities.map((_, i) => `${c.id}#${i}`));
    expect(want.filter((k) => !named.has(k))).toEqual([]);
    // 点名了不存在的能力（下标越界、id 拼错）也算错
    expect([...named].filter((k) => !want.includes(k))).toEqual([]);
    // 每个扩展的角色各有一个测试文件
    for (const pack of new Set(CHARACTERS.map((c) => c.pack))) expect(abilityFiles, pack).toContain(`char-abilities-${pack}.test.ts`);
  });

  it('每个结局都有测试（测试名写明 id）', () => {
    const text = src['endings.test.ts'];
    const ids = Object.keys(REG.ending);
    expect(ids.filter((id) => !text.includes(`（${id}）`))).toEqual([]);
    expect(ids.length).toBe(37);
  });
});
