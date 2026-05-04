/**
 * AI 对手逻辑
 * 简单规则型 AI：根据患者上下文和当前局势自动选合法卡
 */

import { Card } from './card.js';
import { CardHand } from './card-hand.js';
import { PatientContext } from '../types/patient.js';
import { PackageRule, ValidationResult, Violation } from '../types/consumable.js';
import { PlayableCombination, Player } from './player.js';

export interface AIAction {
  /** 选择的卡牌 */
  selectedCards: Card[];
  /** 决策理由 */
  reason: string;
  /** 预期得分 */
  expectedScore: number;
}

export interface AIConfig {
  /** AI 难度等级：easy, normal, hard */
  difficulty: 'easy' | 'normal' | 'hard';
  /** 是否主动挑战对手违规 */
  challengeEnabled: boolean;
  /** 是否使用策略性出牌 */
  strategicPlay: boolean;
}

/**
 * 简单 AI 对手类
 */
export class SimpleAI {
  private config: AIConfig;
  private name: string;

  constructor(name: string = 'AI-对手', config?: Partial<AIConfig>) {
    this.name = name;
    this.config = {
      difficulty: 'normal',
      challengeEnabled: true,
      strategicPlay: true,
      ...config
    };
  }

  /**
   * 根据手牌和患者上下文决定出牌选择
   */
  decideCardSelection(
    hand: CardHand,
    patientContext: PatientContext,
    rules: PackageRule[]
  ): AIAction {
    const cards = hand.getCards();

    if (cards.length === 0) {
      return {
        selectedCards: [],
        reason: '手牌为空',
        expectedScore: 0
      };
    }

    // 生成所有可能的组合
    const combinations = this.generateCombinations(cards);

    // 根据难度筛选最优组合
    let bestCombo: Card[] = [];
    let bestScore = 0;
    let reason = '未找到有效组合';

    for (const combo of combinations) {
      const matchingRules = this.findMatchingRules(combo, rules, patientContext);
      const expectedScore = this.calculateExpectedScore(combo, matchingRules, patientContext);

      // 根据难度调整选择策略
      const passesFilter = this.config.difficulty === 'easy'
        ? matchingRules.length > 0
        : this.config.difficulty === 'normal'
          ? expectedScore >= 5
          : expectedScore >= 10;

      if (passesFilter && expectedScore > bestScore) {
        bestCombo = combo;
        bestScore = expectedScore;
        reason = matchingRules.length > 0
          ? `匹配 ${matchingRules[0].name} 规则`
          : '单卡出牌';
      }
    }

    // 如果 difficulty 是 hard 且找不到好组合，随机选一张合法卡
    if (this.config.difficulty === 'hard' && bestCombo.length === 0) {
      const validCards = this.filterValidCards(cards, patientContext, rules);
      if (validCards.length > 0) {
        // 随机选一张
        const randomIndex = Math.floor(Math.random() * validCards.length);
        bestCombo = [validCards[randomIndex]];
        reason = '随机策略';
        bestScore = 2;
      }
    }

    return {
      selectedCards: bestCombo,
      reason,
      expectedScore: bestScore
    };
  }

  /**
   * 检测对手是否违规
   */
  decideMutualExclusionChallenge(
    playedCards: Card[],
    validationResult: ValidationResult,
    opponentName: string = '对手'
  ): { shouldChallenge: boolean; reason: string } {
    if (!this.config.challengeEnabled) {
      return { shouldChallenge: false, reason: '挑战功能已关闭' };
    }

    // 检查是否有互斥违规
    const mutualExclusionViolations = validationResult.violations.filter(
      v => v.type === 'mutual_exclusion'
    );

    if (mutualExclusionViolations.length > 0) {
      return {
        shouldChallenge: true,
        reason: `检测到 ${mutualExclusionViolations.length} 条互斥规则违规`
      };
    }

    // 检查是否有剂量超限
    const dosageViolations = validationResult.violations.filter(
      v => v.type === 'dosage_overflow'
    );

    if (dosageViolations.length > 0 && this.config.difficulty !== 'easy') {
      return {
        shouldChallenge: true,
        reason: `检测到剂量超限违规`
      };
    }

    return {
      shouldChallenge: false,
      reason: '未检测到明显违规'
    };
  }

  /**
   * 决定是否使用道具卡
   */
  shouldUseActionCard(cards: Card[]): { useCard: Card | null; target: string } {
    // 查找动作卡
    const actionCards = cards.filter(c => c.cardType === 'action');

    if (actionCards.length === 0) {
      return { useCard: null, target: '' };
    }

    // 简单策略：随机使用一张
    const randomIndex = Math.floor(Math.random() * actionCards.length);
    return {
      useCard: actionCards[randomIndex],
      target: '全场'
    };
  }

  /**
   * 获取 AI 决策摘要
   */
  getDecisionSummary(): string {
    return `[${this.name}] 难度: ${this.config.difficulty}, 挑战: ${this.config.challengeEnabled ? '开启' : '关闭'}`;
  }

  /**
   * 生成所有可能的卡牌组合
   */
  private generateCombinations(cards: Card[], maxComboSize: number = 3): Card[][] {
    const combinations: Card[][] = [];

    // 单卡
    for (const card of cards) {
      combinations.push([card]);
    }

    // 两卡组合
    if (cards.length >= 2) {
      for (let i = 0; i < cards.length; i++) {
        for (let j = i + 1; j < cards.length; j++) {
          combinations.push([cards[i], cards[j]]);
        }
      }
    }

    // 三卡组合
    if (cards.length >= 3 && maxComboSize >= 3) {
      for (let i = 0; i < cards.length; i++) {
        for (let j = i + 1; j < cards.length; j++) {
          for (let k = j + 1; k < cards.length; k++) {
            combinations.push([cards[i], cards[j], cards[k]]);
          }
        }
      }
    }

    return combinations;
  }

  /**
   * 过滤出合法卡牌
   */
  private filterValidCards(
    cards: Card[],
    patientContext: PatientContext,
    rules: PackageRule[]
  ): Card[] {
    return cards.filter(card => {
      // 检查手术类型限制
      if (card.applicableSurgeries && card.applicableSurgeries.length > 0) {
        if (patientContext.surgeryType) {
          const hasValidSurgery = card.applicableSurgeries.some(
            surgery => patientContext.surgeryType!.includes(surgery)
          );
          if (!hasValidSurgery) return false;
        } else {
          // 有手术限制但患者不需要手术，可能不适合
          return false;
        }
      }
      return true;
    });
  }

  /**
   * 查找匹配的规则
   */
  private findMatchingRules(
    cards: Card[],
    rules: PackageRule[],
    patientContext: PatientContext
  ): PackageRule[] {
    const consumableIds = cards.map(c => c.consumableId);
    return rules.filter(rule => {
      // 检查是否所有卡都在允许列表中
      const allAllowed = consumableIds.every(id => rule.allowedConsumableIds.includes(id));
      if (!allAllowed) return false;

      // 检查手术类型匹配
      if (rule.applicableSurgery && patientContext.surgeryType) {
        if (!patientContext.surgeryType.includes(rule.applicableSurgery)) {
          return false;
        }
      }

      // 检查科室匹配
      if (rule.applicableDepartment && patientContext.department) {
        if (!patientContext.department.includes(rule.applicableDepartment)) {
          return false;
        }
      }

      return true;
    });
  }

  /**
   * 计算预期得分
   */
  private calculateExpectedScore(
    cards: Card[],
    matchingRules: PackageRule[],
    patientContext: PatientContext
  ): number {
    let score = 0;

    // 匹配规则得分
    score += matchingRules.length * 10;

    // 额外奖励：高值耗材组合
    const totalValue = cards.reduce((sum, c) => sum + c.unitPrice, 0);
    if (totalValue > 5000) score += 5;
    if (totalValue > 10000) score += 10;

    // 科室匹配奖励
    const departmentMatch = cards.every(card => {
      return !card.applicableSurgeries ||
        card.applicableSurgeries.length === 0 ||
        patientContext.department.includes('手术室');
    });
    if (departmentMatch) score += 3;

    return score;
  }

  /**
   * 创建 AI 对手实例
   */
  static createChallenger(name: string = 'AI-挑战者', difficulty: 'easy' | 'normal' | 'hard' = 'hard'): SimpleAI {
    return new SimpleAI(name, {
      difficulty,
      challengeEnabled: true,
      strategicPlay: true
    });
  }

  /**
   * 创建陪练 AI（较低难度）
   */
  static createTrainingPartner(name: string = 'AI-陪练'): SimpleAI {
    return new SimpleAI(name, {
      difficulty: 'easy',
      challengeEnabled: false,
      strategicPlay: false
    });
  }
}