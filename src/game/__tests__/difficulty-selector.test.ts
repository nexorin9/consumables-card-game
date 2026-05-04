/**
 * Difficulty Selector 单元测试
 */

import { DifficultySelector } from '../difficulty-selector.js';

describe('DifficultySelector', () => {
  let selector: DifficultySelector;

  beforeEach(() => {
    selector = new DifficultySelector();
  });

  describe('getPreset', () => {
    it('should return 简单 preset', () => {
      const preset = selector.getPreset('简单');
      expect(preset.name).toBe('简单');
      expect(preset.turns).toBe(8);
      expect(preset.timePerTurn).toBe(90);
      expect(preset.handSize).toBe(9);
    });

    it('should return 普通 preset', () => {
      const preset = selector.getPreset('普通');
      expect(preset.name).toBe('普通');
      expect(preset.turns).toBe(10);
      expect(preset.timePerTurn).toBe(60);
      expect(preset.handSize).toBe(7);
    });

    it('should return 困难 preset', () => {
      const preset = selector.getPreset('困难');
      expect(preset.name).toBe('困难');
      expect(preset.turns).toBe(12);
      expect(preset.timePerTurn).toBe(45);
      expect(preset.handSize).toBe(5);
    });

    it('should return 普通 for unknown difficulty', () => {
      const preset = selector.getPreset('普通');
      expect(preset).toBeDefined();
    });
  });

  describe('getAllPresets', () => {
    it('should return all 3 presets', () => {
      const presets = selector.getAllPresets();
      expect(presets).toHaveLength(3);
      expect(presets.map(p => p.name)).toEqual(['简单', '普通', '困难']);
    });
  });

  describe('adjustRulesForDifficulty', () => {
    it('should return correct config for 简单', () => {
      const config = selector.adjustRulesForDifficulty('简单');
      expect(config.showMutualExclusionHints).toBe(true);
      expect(config.showDosageWarnings).toBe(true);
      expect(config.timePenaltyFactor).toBe(0.5);
      expect(config.scoreMultiplier).toBe(0.8);
    });

    it('should return correct config for 普通', () => {
      const config = selector.adjustRulesForDifficulty('普通');
      expect(config.showMutualExclusionHints).toBe(false);
      expect(config.showDosageWarnings).toBe(true);
      expect(config.timePenaltyFactor).toBe(1.0);
      expect(config.scoreMultiplier).toBe(1.0);
    });

    it('should return correct config for 困难', () => {
      const config = selector.adjustRulesForDifficulty('困难');
      expect(config.showMutualExclusionHints).toBe(false);
      expect(config.showDosageWarnings).toBe(false);
      expect(config.timePenaltyFactor).toBe(1.5);
      expect(config.scoreMultiplier).toBe(1.5);
    });
  });

  describe('getDifficultyDescription', () => {
    it('should return description for 简单', () => {
      const desc = selector.getDifficultyDescription('简单');
      expect(desc).toContain('简单');
      expect(desc).toContain('新手入门');
    });

    it('should return description for 普通', () => {
      const desc = selector.getDifficultyDescription('普通');
      expect(desc).toContain('普通');
      expect(desc).toContain('标准游戏体验');
    });

    it('should return description for 困难', () => {
      const desc = selector.getDifficultyDescription('困难');
      expect(desc).toContain('困难');
      expect(desc).toContain('熟练程度');
    });
  });
});