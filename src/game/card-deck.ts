/**
 * 卡组（牌堆）管理
 * 实现 Fisher-Yates 洗牌算法和抽卡逻辑
 */

import { Card, CardRarity, RARITY_WEIGHTS } from './card.js';
import { Consumable } from '../types/consumable.js';
import { createCardFromConsumable } from './card.js';

/**
 * 卡组类 - 管理一副牌
 */
export class CardDeck {
  /** 卡牌数组 */
  private cards: Card[] = [];
  /** 抽卡历史（用于追踪） */
  private drawHistory: string[] = [];
  /** 初始卡牌数量 */
  private initialSize: number = 0;

  constructor(cards: Card[] = []) {
    this.cards = [...cards];
    this.initialSize = this.cards.length;
  }

  /**
   * 获取卡组大小
   */
  get size(): number {
    return this.cards.length;
  }

  /**
   * 是否为空
   */
  get isEmpty(): boolean {
    return this.cards.length === 0;
  }

  /**
   * 获取抽卡历史
   */
  get history(): string[] {
    return [...this.drawHistory];
  }

  /**
   * Fisher-Yates 洗牌算法
   * 从后向前遍历，随机与当前元素交换
   */
  shuffle(): void {
    const array = this.cards;
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    this.drawHistory = [];
  }

  /**
   * 从卡组顶部抽一张卡
   * @returns 卡牌或 null（如果卡组为空）
   */
  draw(): Card | null {
    if (this.isEmpty) {
      return null;
    }
    const card = this.cards.pop()!;
    this.drawHistory.push(card.id);
    return card;
  }

  /**
   * 抽多张卡
   * @param count 数量
   * @returns 卡牌数组
   */
  drawMultiple(count: number): Card[] {
    const drawn: Card[] = [];
    for (let i = 0; i < count && !this.isEmpty; i++) {
      const card = this.draw();
      if (card) {
        drawn.push(card);
      }
    }
    return drawn;
  }

  /**
   * 将卡牌放回卡组底部
   */
  returnToBottom(card: Card): void {
    card.isUsed = false;
    this.cards.unshift(card); // 放回顶部，实际上是底部
    // 实际上我们需要把卡放到数组开头（索引0）
    // 但 draw() 是从数组末尾 pop，所以我们需要特殊处理
  }

  /**
   * 查看顶部的卡（不抽出）
   */
  peek(): Card | null {
    if (this.isEmpty) {
      return null;
    }
    return this.cards[this.cards.length - 1];
  }

  /**
   * 查看顶部 N 张卡（不抽出）
   */
  peekMultiple(count: number): Card[] {
    return this.cards.slice(-count);
  }

  /**
   * 将卡牌洗入卡组
   */
  addCard(card: Card, toBottom: boolean = true): void {
    if (toBottom) {
      this.cards.unshift(card); // 实际上 unshift 是加到数组开头
    } else {
      this.cards.push(card);
    }
  }

  /**
   * 添加多张卡牌
   */
  addCards(cards: Card[], toBottom: boolean = true): void {
    for (const card of cards) {
      this.addCard(card, toBottom);
    }
  }

  /**
   * 重置卡组（将所有卡放回并洗牌）
   */
  reset(): void {
    this.cards = [];
    this.drawHistory = [];
  }

  /**
   * 获取当前所有卡牌
   */
  getCards(): Card[] {
    return [...this.cards];
  }

  /**
   * 根据稀有度过滤卡牌
   */
  filterByRarity(rarity: CardRarity): Card[] {
    return this.cards.filter(card => card.rarity === rarity);
  }

  /**
   * 获取卡组统计信息
   */
  getStats(): DeckStats {
    const rarityCount: Record<CardRarity, number> = {
      [CardRarity.COMMON]: 0,
      [CardRarity.RARE]: 0,
      [CardRarity.EPIC]: 0,
      [CardRarity.LEGENDARY]: 0
    };

    for (const card of this.cards) {
      rarityCount[card.rarity]++;
    }

    return {
      total: this.cards.length,
      initialSize: this.initialSize,
      drawn: this.drawHistory.length,
      rarityCount
    };
  }
}

/**
 * 卡组统计信息
 */
export interface DeckStats {
  total: number;
  initialSize: number;
  drawn: number;
  rarityCount: Record<CardRarity, number>;
}

/**
 * 从耗材列表创建卡组
 */
export function createDeckFromConsumables(
  consumables: Consumable[],
  options?: {
    rarityOverride?: Record<string, CardRarity>;
    shuffle?: boolean;
  }
): CardDeck {
  const cards: Card[] = consumables.map(c => {
    const rarity = options?.rarityOverride?.[c.id];
    return createCardFromConsumable(c, rarity);
  });

  const deck = new CardDeck(cards);
  if (options?.shuffle !== false) {
    deck.shuffle();
  }
  return deck;
}

/**
 * 创建标准卡组（用于教学/单关卡）
 */
export function createStandardDeck(consumables: Consumable[]): CardDeck {
  return createDeckFromConsumables(consumables, { shuffle: true });
}

/**
 * 创建分级卡池（用于多关卡递进）
 */
export function createTieredDeck(
  consumables: Consumable[],
  tierConfig: {
    commonRatio: number;
    rareRatio: number;
    epicRatio: number;
    legendaryRatio: number;
  }
): CardDeck {
  // 根据配置计算各稀有度数量
  const total = consumables.length;
  const tiers = {
    [CardRarity.COMMON]: Math.floor(total * tierConfig.commonRatio),
    [CardRarity.RARE]: Math.floor(total * tierConfig.rareRatio),
    [CardRarity.EPIC]: Math.floor(total * tierConfig.epicRatio),
    [CardRarity.LEGENDARY]: Math.floor(total * tierConfig.legendaryRatio)
  };

  // 分配稀有度
  const rarityOverride: Record<string, CardRarity> = {};
  let rarityIndex = 0;
  const rarityOrder = [
    CardRarity.LEGENDARY,
    CardRarity.EPIC,
    CardRarity.RARE,
    CardRarity.COMMON
  ];

  for (const rarity of rarityOrder) {
    const count = tiers[rarity];
    for (let i = 0; i < count && rarityIndex < consumables.length; i++) {
      if (consumables[rarityIndex]) {
        rarityOverride[consumables[rarityIndex].id] = rarity;
        rarityIndex++;
      }
    }
  }

  return createDeckFromConsumables(consumables, { rarityOverride, shuffle: true });
}

/**
 * 计算抽卡概率分布
 */
export function calculateDrawProbabilities(deck: CardDeck): Record<CardRarity, number> {
  const stats = deck.getStats();
  const total = stats.total + stats.drawn; // 总牌数（包括已抽的）

  if (total === 0) {
    return {
      [CardRarity.COMMON]: 0,
      [CardRarity.RARE]: 0,
      [CardRarity.EPIC]: 0,
      [CardRarity.LEGENDARY]: 0
    };
  }

  return {
    [CardRarity.COMMON]: (stats.rarityCount[CardRarity.COMMON] / total) * 100,
    [CardRarity.RARE]: (stats.rarityCount[CardRarity.RARE] / total) * 100,
    [CardRarity.EPIC]: (stats.rarityCount[CardRarity.EPIC] / total) * 100,
    [CardRarity.LEGENDARY]: (stats.rarityCount[CardRarity.LEGENDARY] / total) * 100
  };
}