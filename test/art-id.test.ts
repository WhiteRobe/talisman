// 卡牌插画映射（src/client/art.ts 的 artId）：自己有图优先，重复收录的牌用基础卡的图，没画的术士任务牌退回通用任务图
import { describe, expect, it } from 'vitest';
import { artId } from '../src/client/art';
import { CARD } from '../src/data';

describe('artId', () => {
  it('自己有图的直接用（大灾变的 p_ 购买牌、assassin_c 这类本来就有插画的）', () => {
    expect(artId('p_spiked_shield')).toBe('p_spiked_shield');
    expect(artId('assassin_c')).toBe('assassin_c');
    expect(artId('rune_gate_c')).toBe('rune_gate_c');
  });
  it('购买牌、护符牌共用冒险牌插画', () => {
    expect(artId('p_sword')).toBe('sword');
    expect(artId('talisman_card')).toBe('talisman');
  });
  it('扩展里重复收录的牌逐段去掉收录后缀，对上基础卡', () => {
    expect(artId('cave_troll_d')).toBe('cave_troll');
    expect(artId('rune_gate_h_adv')).toBe('rune_gate');
    expect(artId('goblin_marauders_9')).toBe('goblin_marauders_5');
  });
  it('映射过去的基础卡和原卡是同一张牌（英文名一致）', () => {
    for (const id of Object.keys(CARD)) {
      const to = artId(id);
      if (to === id || id.startsWith('q_') || id === 'neutral_alignment_s' || !CARD[to]) continue;
      expect(CARD[to].en, `${id} → ${to}`).toBe(CARD[id].en);
    }
  });
  it('术士任务牌各用自己的图（2026-12-05 起每张单独画了），没画的才退回通用任务图', () => {
    expect(artId('q_life')).toBe('q_life');
    expect(artId('q_fm_dragon')).toBe('q_fm_dragon');
    expect(artId('q_cx_hunt_them_down')).toBe('q_cx_hunt_them_down');
    expect(artId('q_not_drawn_yet')).toBe('warlock_quest');
  });
});
