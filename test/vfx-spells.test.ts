import { describe, expect, it } from 'vitest';
import { CARD } from '../src/data';
import { SPELL_FX, SPELL_FX_KINDS, SPELL_IDS, attackStyle, inferSpellFx, spellFxOf } from '../src/client/game/vfx/spell-types';

describe('法术特效映射', () => {
  it('覆盖全部扩展的所有法术，每个都有合法类型', () => {
    const all = Object.values(CARD).filter((c) => c.type === 'spell' || c.deck === 'spell');
    expect(all.length).toBeGreaterThan(100);
    expect(SPELL_IDS.length).toBe(all.length);
    for (const c of all) expect(SPELL_FX_KINDS, `${c.id}（${c.name}）`).toContain(SPELL_FX[c.id]);
    // 各个扩展都在里面
    const packs = new Set(all.map((c) => c.pack));
    for (const p of ['base', 'reaper', 'dungeon', 'frostmarch', 'highland', 'woodland', 'sacred_pool', 'blood_moon', 'firelands', 'harbinger', 'cataclysm']) expect(packs).toContain(p);
  });

  it('典型法术归类正确', () => {
    const want: Record<string, string> = {
      fireball: 'attack', lightning_bolt: 'attack', finger_of_death: 'attack', soul_shatter: 'attack',
      healing: 'heal', rejuvenation: 'heal', benediction: 'heal',
      teleport: 'teleport', transference: 'teleport', magic_portal_spell: 'teleport', blink_spell: 'teleport',
      preservation: 'shield', invisibility: 'shield', magic_shell: 'shield', counterspell: 'shield',
      curse_of_the_werewolf: 'curse', hex: 'curse', toadify: 'curse', weakness: 'curse', curse_of_rust: 'curse',
      divination: 'arcane',
    };
    for (const [id, k] of Object.entries(want)) expect(SPELL_FX[id], id).toBe(k);
    // 每一类都有法术
    for (const k of SPELL_FX_KINDS) expect(Object.values(SPELL_FX)).toContain(k);
  });

  it('攻击类弹道样式、未知牌兜底', () => {
    expect(attackStyle('fireball')).toBe('fire');
    expect(attackStyle('lightning_bolt')).toBe('bolt');
    expect(attackStyle('freeze')).toBe('ice');
    expect(spellFxOf('no_such_card')).toBe('arcane');
    expect(spellFxOf(undefined)).toBe('arcane');
    // 新牌按关键词推断
    expect(inferSpellFx({ id: 'x', name: '新法术', text: '传送到任意一格。' })).toBe('teleport');
    expect(inferSpellFx({ id: 'y', name: '新法术', text: '什么也不做。' })).toBe('arcane');
  });
});
