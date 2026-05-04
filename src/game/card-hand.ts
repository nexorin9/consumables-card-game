/**
 * 手牌管理
 * 玩家手中的卡牌管理，包括添加、移除、出牌等操作
 */

import { Card } from './card.js';

/**
 * 手牌类 - 管理玩家手牌
 */
export class CardHand {
  /** 手牌数组 */
  private cards: Card[] = [];
  /** 最大手牌数 */
  private maxSize: number;
  /** 手牌上限警告阈值（百分比） */
  private warningThreshold: number;

  constructor(maxSize: number = 7, warningThreshold: number = 0.8) {
    this.maxSize = maxSize;
    this.warningThreshold = warningThreshold;
  }

  /**
   * 获取当前手牌数量
   */
  get size(): number {
    return this.cards.length;
  }

  /**
   * 获取最大手牌数
   */
  get capacity(): number {
    return this.maxSize;
  }

  /**
   * 是否已满
   */
  get isFull(): boolean {
    return this.cards.length >= this.maxSize;
  }

  /**
   * 是否接近上限
   */
  get isNearFull(): boolean {
    return this.cards.length >= this.maxSize * this.warningThreshold;
  }

  /**
   * 是否为空
   */
  get isEmpty(): boolean {
    return this.cards.length === 0;
  }

  /**
   * 添加卡牌到手牌
   * @returns 是否添加成功
   */
  addCard(card: Card): boolean {
    if (this.isFull) {
      return false;
    }
    // 防止重复添加同一张卡
    if (this.cards.some(c => c.id === card.id)) {
      return false;
    }
    this.cards.push(card);
    return true;
  }

  /**
   * 添加多张卡牌
   * @returns 实际添加成功的数量
   */
  addCards(newCards: Card[]): number {
    let addedCount = 0;
    for (const card of newCards) {
      if (this.addCard(card)) {
        addedCount++;
      }
    }
    return addedCount;
  }

  /**
   * 移除指定卡牌
   * @returns 被移除的卡牌或 null
   */
  removeCard(cardId: string): Card | null {
    const index = this.cards.findIndex(c => c.id === cardId);
    if (index === -1) {
      return null;
    }
    const [removed] = this.cards.splice(index, 1);
    return removed;
  }

  /**
   * 移除多张卡牌
   * @returns 被移除的卡牌数组
   */
  removeCards(cardIds: string[]): Card[] {
    const removed: Card[] = [];
    for (const id of cardIds) {
      const card = this.removeCard(id);
      if (card) {
        removed.push(card);
      }
    }
    return removed;
  }

  /**
   * 获取指定位置的卡牌
   */
  getCard(index: number): Card | null {
    if (index < 0 || index >= this.cards.length) {
      return null;
    }
    return this.cards[index];
  }

  /**
   * 获取所有手牌
   */
  getCards(): Card[] {
    return [...this.cards];
  }

  /**
   * 根据耗材ID查找卡牌
   */
  findByConsumableId(consumableId: string): Card[] {
    return this.cards.filter(c => c.consumableId === consumableId);
  }

  /**
   * 根据卡牌ID查找
   */
  findById(cardId: string): Card | null {
    return this.cards.find(c => c.id === cardId) || null;
  }

  /**
   * 清空所有手牌
   */
  clear(): Card[] {
    const cleared = [...this.cards];
    this.cards = [];
    return cleared;
  }

  /**
   * 获取手牌中未使用的卡牌
   */
  getUnusedCards(): Card[] {
    return this.cards.filter(c => !c.isUsed);
  }

  /**
   * 获取手牌中已使用的卡牌
   */
  getUsedCards(): Card[] {
    return this.cards.filter(c => c.isUsed);
  }

  /**
   * 标记卡牌为已使用
   */
  markAsUsed(cardId: string): boolean {
    const card = this.findById(cardId);
    if (card) {
      card.isUsed = true;
      return true;
    }
    return false;
  }

  /**
   * 重置所有卡牌为未使用
   */
  resetUsage(): void {
    for (const card of this.cards) {
      card.isUsed = false;
    }
  }

  /**
   * 按索引选择卡牌（出牌时用）
   */
  selectByIndex(indexes: number[]): Card[] {
    const selected: Card[] = [];
    for (const idx of indexes) {
      if (idx >= 0 && idx < this.cards.length) {
        selected.push(this.cards[idx]);
      }
    }
    return selected;
  }

  /**
   * 出牌（从手牌移除）
   */
  playCard(cardId: string): Card | null {
    const card = this.removeCard(cardId);
    return card;
  }

  /**
   * 出牌（多张）
   */
  playCards(cardIds: string[]): Card[] {
    return this.removeCards(cardIds);
  }

  /**
   * 获取手牌总价值
   */
  getTotalValue(): number {
    return this.cards.reduce((sum, card) => sum + card.unitPrice, 0);
  }

  /**
   * 获取手牌按稀有度分布
   */
  getRarityDistribution(): Record<string, number> {
    const dist: Record<string, number> = {};
    for (const card of this.cards) {
      dist[card.rarity] = (dist[card.rarity] || 0) + 1;
    }
    return dist;
  }

  /**
   * 排序手牌
   */
  sortBy(by: 'rarity' | 'price' | 'name' | 'type'): void {
    switch (by) {
      case 'rarity':
        // LEGENDARY > EPIC > RARE > COMMON
        const rarityOrder = { legendary: 0, epic: 1, rare: 2, common: 3 };
        this.cards.sort((a, b) => rarityOrder[a.rarity] - rarityOrder[b.rarity]);
        break;
      case 'price':
        this.cards.sort((a, b) => b.unitPrice - a.unitPrice);
        break;
      case 'name':
        this.cards.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'type':
        this.cards.sort((a, b) => a.cardType.localeCompare(b.cardType));
        break;
    }
  }

  /**
   * 获取手牌摘要
   */
  toSummary(): HandSummary {
    return {
      size: this.size,
      maxSize: this.maxSize,
      totalValue: this.getTotalValue(),
      rarityDistribution: this.getRarityDistribution(),
      unusedCount: this.getUnusedCards().length
    };
  }
}

/**
 * 手牌摘要
 */
export interface HandSummary {
  size: number;
  maxSize: number;
  totalValue: number;
  rarityDistribution: Record<string, number>;
  unusedCount: number;
}

/**
 * 创建指定大小的空手牌
 */
export function createEmptyHand(maxSize: number = 7): CardHand {
  return new CardHand(maxSize);
}