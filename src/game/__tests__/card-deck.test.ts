/**
 * 卡组单元测试
 */

import { CardDeck, createDeckFromConsumables, calculateDrawProbabilities } from '../card-deck.js';
import { Card, CardRarity, CardType, createCard } from '../card.js';
import { Consumable } from '../../types/consumable.js';

describe('CardDeck', () => {
  // 测试数据
  const mockConsumables: Consumable[] = [
    {
      id: 'C001',
      name: '冠状动脉支架',
      specification: '直径2.5-4.0mm',
      insuranceCategory: '甲类',
      insuranceCategoryName: '心血管介入类',
      unitPrice: 12000,
      unit: '枚',
      applicableSurgeries: ['PCI'],
      applicableDepartments: ['心内科'],
      isHighValue: true
    },
    {
      id: 'C002',
      name: '雷帕霉素药物洗脱支架',
      specification: '直径2.5-4.0mm',
      insuranceCategory: '乙类',
      insuranceCategoryName: '心血管介入类',
      unitPrice: 15000,
      unit: '枚',
      applicableSurgeries: ['PCI'],
      applicableDepartments: ['心内科'],
      isHighValue: true
    },
    {
      id: 'C007',
      name: '一次性使用输液器',
      specification: '普通型',
      insuranceCategory: '甲类',
      insuranceCategoryName: '基础耗材',
      unitPrice: 3.5,
      unit: '支',
      applicableSurgeries: [],
      applicableDepartments: ['全院'],
      isHighValue: false
    }
  ];

  describe('构造函数与基础属性', () => {
    test('空构造应创建空卡组', () => {
      const deck = new CardDeck();
      expect(deck.size).toBe(0);
      expect(deck.isEmpty).toBe(true);
    });

    test('传入卡牌数组应正确初始化', () => {
      const cards = [
        createCard('C001', '测试卡1', CardType.CONSUMABLE, CardRarity.COMMON, '甲类', 100, '测试'),
        createCard('C002', '测试卡2', CardType.CONSUMABLE, CardRarity.RARE, '乙类', 200, '测试')
      ];
      const deck = new CardDeck(cards);
      expect(deck.size).toBe(2);
      expect(deck.isEmpty).toBe(false);
    });
  });

  describe('洗牌算法 (Fisher-Yates)', () => {
    test('洗牌后卡组大小不变', () => {
      const deck = createDeckFromConsumables(mockConsumables, { shuffle: false });
      const originalSize = deck.size;
      deck.shuffle();
      expect(deck.size).toBe(originalSize);
    });

    test('洗牌后所有卡牌仍然存在', () => {
      const deck = createDeckFromConsumables(mockConsumables, { shuffle: false });
      const originalCards = deck.getCards().map(c => c.consumableId).sort();
      deck.shuffle();
      const shuffledCards = deck.getCards().map(c => c.consumableId).sort();
      expect(shuffledCards).toEqual(originalCards);
    });

    test('洗牌具有随机性（多次洗牌应有不同结果）', () => {
      const deck = createDeckFromConsumables(mockConsumables, { shuffle: false });
      const sequences: string[][] = [];

      for (let i = 0; i < 10; i++) {
        deck.shuffle();
        sequences.push(deck.getCards().map(c => c.consumableId));
      }

      // 至少有一次是不同的（99.9%概率下10次中有1次以上的不同）
      const first = sequences[0].join(',');
      const allSame = sequences.every(s => s.join(',') === first);
      expect(allSame).toBe(false);
    });

    test('抽卡历史在洗牌后清空', () => {
      const deck = createDeckFromConsumables(mockConsumables);
      deck.draw();
      expect(deck.history.length).toBe(1);
      deck.shuffle();
      expect(deck.history.length).toBe(0);
    });
  });

  describe('抽卡逻辑', () => {
    test('抽卡应从顶部取出', () => {
      const deck = createDeckFromConsumables(mockConsumables, { shuffle: false });
      const topCard = deck.peek();
      const drawnCard = deck.draw();

      expect(drawnCard).not.toBeNull();
      expect(drawnCard?.id).toBe(topCard?.id);
      expect(deck.size).toBe(mockConsumables.length - 1);
    });

    test('空卡组抽卡应返回 null', () => {
      const deck = new CardDeck();
      const card = deck.draw();
      expect(card).toBeNull();
    });

    test('抽多张卡应正确返回', () => {
      const deck = createDeckFromConsumables(mockConsumables);
      const originalSize = deck.size;
      const drawn = deck.drawMultiple(2);

      expect(drawn.length).toBe(2);
      expect(deck.size).toBe(originalSize - 2);
    });

    test('抽多张卡时若卡不足应返回所有剩余卡', () => {
      const deck = createDeckFromConsumables(mockConsumables, { shuffle: false });
      // 抽3张但只有3张
      deck.draw(); deck.draw(); // 剩1张
      const drawn = deck.drawMultiple(5);

      expect(drawn.length).toBe(1);
      expect(deck.isEmpty).toBe(true);
    });
  });

  describe('查看卡牌', () => {
    test('peek 应只看不取', () => {
      const deck = createDeckFromConsumables(mockConsumables);
      const originalSize = deck.size;
      const top = deck.peek();

      expect(top).not.toBeNull();
      expect(deck.size).toBe(originalSize);
    });

    test('peekMultiple 应返回顶部 N 张卡', () => {
      const deck = createDeckFromConsumables(mockConsumables);
      const top2 = deck.peekMultiple(2);

      expect(top2.length).toBe(2);
      expect(deck.size).toBe(mockConsumables.length);
    });
  });

  describe('卡牌管理', () => {
    test('addCard 应正确添加卡牌', () => {
      const deck = new CardDeck();
      const card = createCard('C001', '测试卡', CardType.CONSUMABLE, CardRarity.COMMON, '甲类', 100, '测试');

      deck.addCard(card);
      expect(deck.size).toBe(1);
      expect(deck.peek()?.id).toBe(card.id);
    });

    test('getStats 应返回正确统计', () => {
      const deck = createDeckFromConsumables(mockConsumables);
      deck.draw(); // 抽一张

      const stats = deck.getStats();

      expect(stats.total).toBe(mockConsumables.length - 1);
      expect(stats.drawn).toBe(1);
      expect(stats.initialSize).toBe(mockConsumables.length);
    });
  });

  describe('稀有度过滤', () => {
    test('filterByRarity 应正确过滤', () => {
      const deck = createDeckFromConsumables(mockConsumables);
      const legendaryCards = deck.filterByRarity(CardRarity.LEGENDARY);
      const commonCards = deck.filterByRarity(CardRarity.COMMON);

      // C001 和 C002 是高值（LEGENDARY），C007 是普通
      expect(legendaryCards.length).toBe(2);
      expect(commonCards.length).toBe(1);
    });
  });

  describe('概率计算', () => {
    test('calculateDrawProbabilities 应返回有效百分比', () => {
      const deck = createDeckFromConsumables(mockConsumables);
      const probs = calculateDrawProbabilities(deck);

      const total = Object.values(probs).reduce((sum, p) => sum + p, 0);
      expect(total).toBeCloseTo(100, 0);
    });
  });

  describe('卡组重置', () => {
    test('reset 应清空卡组', () => {
      const deck = createDeckFromConsumables(mockConsumables);
      deck.reset();

      expect(deck.size).toBe(0);
      expect(deck.isEmpty).toBe(true);
    });
  });
});

describe('createDeckFromConsumables', () => {
  const mockConsumables: Consumable[] = [
    {
      id: 'C001',
      name: '冠状动脉支架',
      specification: '直径2.5-4.0mm',
      insuranceCategory: '甲类',
      insuranceCategoryName: '心血管介入类',
      unitPrice: 12000,
      unit: '枚',
      isHighValue: true
    },
    {
      id: 'C007',
      name: '一次性使用输液器',
      specification: '普通型',
      insuranceCategory: '甲类',
      insuranceCategoryName: '基础耗材',
      unitPrice: 3.5,
      unit: '支',
      isHighValue: false
    }
  ];

  test('应创建包含所有耗材的卡组', () => {
    const deck = createDeckFromConsumables(mockConsumables, { shuffle: false });
    expect(deck.size).toBe(2);
  });

  test('默认应洗牌', () => {
    const deck = createDeckFromConsumables(mockConsumables);
    const shuffledOrder = deck.getCards().map(c => c.consumableId);

    // 验证洗牌返回了正确数量和类型的卡
    expect(Array.isArray(shuffledOrder)).toBe(true);
    expect(shuffledOrder.length).toBe(2);
    // 验证两张卡的ID都是正确的（顺序可能不同）
    expect(shuffledOrder).toContain('C001');
    expect(shuffledOrder).toContain('C007');
  });

  test('禁用洗牌时应保持顺序', () => {
    const deck = createDeckFromConsumables(mockConsumables, { shuffle: false });
    const cardIds = deck.getCards().map(c => c.consumableId);

    expect(cardIds[0]).toBe('C001');
    expect(cardIds[1]).toBe('C007');
  });
});