/**
 * ScoreCalculator 单元测试
 */

import { ScoreCalculator } from '../score-calculator';

describe('ScoreCalculator', () => {
  let calculator: ScoreCalculator;

  beforeEach(() => {
    calculator = new ScoreCalculator();
  });

  describe('calculateTurnScore', () => {
    it('应该正确计算基础得分', () => {
      const score = calculator.calculateTurnScore(2, 1, 30000);
      // correctCombos * 10 + mutualExclusions * 5 = 2 * 10 + 1 * 5 = 25
      expect(score).toBe(25);
    });

    it('无正确组合时得分为0', () => {
      const score = calculator.calculateTurnScore(0, 0, 30000);
      expect(score).toBe(0);
    });

    it('仅互斥检测也得分为5', () => {
      const score = calculator.calculateTurnScore(0, 1, 30000);
      expect(score).toBe(5);
    });

    it('组合和互斥检测都计算', () => {
      // 3 correct combos = 30, 2 mutual exclusions = 10, total = 40
      const score = calculator.calculateTurnScore(3, 2, 30000);
      expect(score).toBe(40);
    });
  });

  describe('calculateTimeBonus', () => {
    it('时间剩余 >= 80% 时获得最大奖励 5', () => {
      const bonus = calculator.calculateTimeBonus(50, 60);
      expect(bonus).toBe(5);
    });

    it('时间剩余 >= 50% 且 < 80% 时获得 2', () => {
      const bonus = calculator.calculateTimeBonus(35, 60);
      expect(bonus).toBe(2);
    });

    it('时间剩余 >= 25% 且 < 50% 时获得 1', () => {
      const bonus = calculator.calculateTimeBonus(18, 60);
      expect(bonus).toBe(1);
    });

    it('时间剩余 < 25% 时获得 0', () => {
      const bonus = calculator.calculateTimeBonus(10, 60);
      expect(bonus).toBe(0);
    });

    it('时间剩余为 0 时获得 0', () => {
      const bonus = calculator.calculateTimeBonus(0, 60);
      expect(bonus).toBe(0);
    });

    it('时间剩余为负时获得 0', () => {
      const bonus = calculator.calculateTimeBonus(-10, 60);
      expect(bonus).toBe(0);
    });
  });

  describe('calculateMutualExclusionBonus', () => {
    it('每次正确检测获得 5 分', () => {
      const bonus = calculator.calculateMutualExclusionBonus(3);
      expect(bonus).toBe(15);
    });

    it('无正确检测时得分为 0', () => {
      const bonus = calculator.calculateMutualExclusionBonus(0);
      expect(bonus).toBe(0);
    });
  });

  describe('calculateGameBonus', () => {
    it('完成所有回合时根据完成比例和时间奖励计算', () => {
      const bonus = calculator.calculateGameBonus(10, 10, 5);
      // completedTurns/totalTurns = 1, timeBonus = 5, result = floor(1 * 5) = 5
      expect(bonus).toBe(5);
    });

    it('未完成所有回合时得分为 0', () => {
      const bonus = calculator.calculateGameBonus(8, 10, 5);
      expect(bonus).toBe(0);
    });

    it('完成一半回合时得分为 0（仅完整完成回合才给奖励）', () => {
      // 实际实现：只有完成所有回合才给奖励
      const bonus = calculator.calculateGameBonus(5, 10, 10);
      expect(bonus).toBe(0);
    });

    it('完成 0 回合时得分为 0', () => {
      const bonus = calculator.calculateGameBonus(0, 10, 5);
      expect(bonus).toBe(0);
    });
  });

  describe('综合得分计算', () => {
    it('应该正确整合所有得分项', () => {
      // 正确组合: 2 * 10 = 20
      // 互斥检测: 1 * 5 = 5
      // 时间奖励: 50/60 = 83% >= 80% -> 5
      // 回合完成: 10/10 = 100% -> floor(1 * 5) = 5
      const turnScore = calculator.calculateTurnScore(2, 1, 50000);
      const timeBonus = calculator.calculateTimeBonus(50, 60);
      const gameBonus = calculator.calculateGameBonus(10, 10, 5);

      expect(turnScore).toBe(25);
      expect(timeBonus).toBe(5);
      expect(gameBonus).toBe(5);
      expect(turnScore + timeBonus + gameBonus).toBe(35);
    });
  });
});