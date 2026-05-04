/**
 * 玩家状态管理
 * 管理玩家手牌、得分、历史出牌记录、当前状态
 */

import { Card, CardType } from './card.js';
import { CardHand } from './card-hand.js';
import { PatientContext } from '../types/patient.js';
import { ValidationResult, PackageRule } from '../types/consumable.js';

export enum PlayerState {
  WAITING = 'WAITING',
  SELECTING = 'SELECTING',
  CONFIRMING = 'CONFIRMING',
  SCORING = 'SCORING',
  GAME_OVER = 'GAME_OVER'
}

/**
 * 出牌历史记录
 */
export interface PlayRecord {
  turnNumber: number;
  cards: Card[];
  validationResult: ValidationResult;
  score: number;
  timeSpent: number;
  timestamp: Date;
}

/**
 * 可出组合结果
 */
export interface PlayableCombination {
  cards: Card[];
  isValid: boolean;
  matchingRules: PackageRule[];
  totalValue: number;
}

/**
 * 玩家类
 */
export class Player {
  /** 玩家名称 */
  name: string;
  /** 手牌 */
  hand: CardHand;
  /** 总得分 */
  score: number;
  /** 出牌历史 */
  history: PlayRecord[];
  /** 当前状态 */
  state: PlayerState;
  /** 是否为 AI */
  isAI: boolean;

  constructor(name: string = 'Player', maxHandSize: number = 7, isAI: boolean = false) {
    this.name = name;
    this.hand = new CardHand(maxHandSize);
    this.score = 0;
    this.history = [];
    this.state = PlayerState.WAITING;
    this.isAI = isAI;
  }

  /**
   * 添加卡牌到手牌
   */
  addCard(card: Card): boolean {
    return this.hand.addCard(card);
  }

  /**
   * 添加多张卡牌
   */
  addCards(cards: Card[]): number {
    return this.hand.addCards(cards);
  }

  /**
   * 移除卡牌
   */
  removeCard(cardId: string): Card | null {
    return this.hand.removeCard(cardId);
  }

  /**
   * 清空手牌
   */
  clearHand(): Card[] {
    return this.hand.clear();
  }

  /**
   * 获取所有手牌
   */
  getHand(): Card[] {
    return this.hand.getCards();
  }

  /**
   * 获取手牌数量
   */
  getHandSize(): number {
    return this.hand.size;
  }

  /**
   * 记录出牌
   */
  recordPlay(turnNumber: number, cards: Card[], validationResult: ValidationResult, score: number, timeSpent: number): void {
    this.history.push({
      turnNumber,
      cards: [...cards],
      validationResult,
      score,
      timeSpent,
      timestamp: new Date()
    });
  }

  /**
   * 获取出牌历史
   */
  getHistory(): PlayRecord[] {
    return [...this.history];
  }

  /**
   * 获取总得分
   */
  getScore(): number {
    return this.score;
  }

  /**
   * 增加得分
   */
  addScore(points: number): void {
    this.score += points;
  }

  /**
   * 更新状态
   */
  setState(state: PlayerState): void {
    this.state = state;
  }

  /**
   * 获取状态
   */
  getState(): PlayerState {
    return this.state;
  }

  /**
   * 获取指定回合的历史
   */
  getRecordAtTurn(turn: number): PlayRecord | undefined {
    return this.history.find(r => r.turnNumber === turn);
  }

  /**
   * 计算正确出牌次数
   */
  getCorrectPlayCount(): number {
    return this.history.filter(r => r.validationResult.valid).length;
  }

  /**
   * 计算互斥检测正确次数
   */
  getMutualExclusionCorrectCount(): number {
    return this.history.filter(r => {
      return r.validationResult.violations.some(v => v.type === 'mutual_exclusion');
    }).length;
  }

  /**
   * 获取平均出牌用时
   */
  getAverageTimeSpent(): number {
    if (this.history.length === 0) return 0;
    const total = this.history.reduce((sum, r) => sum + r.timeSpent, 0);
    return total / this.history.length;
  }

  /**
   * 重置玩家状态
   */
  reset(): void {
    this.hand.clear();
    this.score = 0;
    this.history = [];
    this.state = PlayerState.WAITING;
  }

  /**
   * 枚举当前可出组合
   * 根据患者上下文和手牌，枚举所有可能的出牌组合
   */
  getPlayableCombinations(
    patientContext: PatientContext,
    rules: PackageRule[]
  ): PlayableCombination[] {
    const cards = this.hand.getCards();
    const combinations: PlayableCombination[] = [];

    // 单卡组合
    for (const card of cards) {
      const matchingRules = this.findMatchingRules([card], rules, patientContext);
      combinations.push({
        cards: [card],
        isValid: matchingRules.length > 0 || card.cardType !== CardType.CONSUMABLE,
        matchingRules,
        totalValue: card.unitPrice
      });
    }

    // 两卡组合
    for (let i = 0; i < cards.length; i++) {
      for (let j = i + 1; j < cards.length; j++) {
        const pair = [cards[i], cards[j]];
        const matchingRules = this.findMatchingRules(pair, rules, patientContext);
        combinations.push({
          cards: pair,
          isValid: matchingRules.length > 0,
          matchingRules,
          totalValue: cards[i].unitPrice + cards[j].unitPrice
        });
      }
    }

    // 三卡组合（如果手牌足够）
    if (cards.length >= 3) {
      for (let i = 0; i < cards.length; i++) {
        for (let j = i + 1; j < cards.length; j++) {
          for (let k = j + 1; k < cards.length; k++) {
            const triple = [cards[i], cards[j], cards[k]];
            const matchingRules = this.findMatchingRules(triple, rules, patientContext);
            combinations.push({
              cards: triple,
              isValid: matchingRules.length > 0,
              matchingRules,
              totalValue: cards[i].unitPrice + cards[j].unitPrice + cards[k].unitPrice
            });
          }
        }
      }
    }

    return combinations;
  }

  /**
   * 查找匹配的套包规则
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
}

/**
 * 创建玩家实例
 */
export function createPlayer(name: string = 'Player', maxHandSize: number = 7, isAI: boolean = false): Player {
  return new Player(name, maxHandSize, isAI);
}