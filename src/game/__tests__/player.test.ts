/**
 * Player 单元测试
 */

import { Player, PlayerState, createPlayer } from '../player';
import { Card, CardType, CardRarity, createCard } from '../card';
import { PatientContext } from '../../types/patient';
import { PackageRule } from '../../types/consumable';

describe('Player', () => {
  let player: Player;
  let testCard: Card;
  let testCard2: Card;
  let patientCtx: PatientContext;
  let testRules: PackageRule[];

  beforeEach(() => {
    player = new Player('TestPlayer', 7, false);

    testCard = createCard(
      'consumable_001',
      '冠脉支架',
      CardType.CONSUMABLE,
      CardRarity.EPIC,
      '支架类',
      12000,
      '冠脉支架测试卡'
    );

    testCard2 = createCard(
      'consumable_002',
      '球囊导管',
      CardType.CONSUMABLE,
      CardRarity.RARE,
      '导管类',
      3500,
      '球囊导管测试卡'
    );

    patientCtx = {
      patientId: 'P001',
      diagnosisCode: 'I21.000',
      diagnosisName: '急性心肌梗死',
      surgeryType: 'PCI手术',
      department: '心内科',
      age: 65,
      gender: '男',
      insuranceType: '城镇职工'
    };

    testRules = [
      {
        id: 'rule_001',
        name: 'PCI手术套包',
        description: 'PCI手术必需的耗材组合',
        allowedConsumableIds: ['consumable_001', 'consumable_002'],
        applicableSurgery: 'PCI手术',
        priority: 10
      }
    ];
  });

  describe('构造函数和初始化', () => {
    it('应该正确初始化玩家属性', () => {
      expect(player.name).toBe('TestPlayer');
      expect(player.score).toBe(0);
      expect(player.state).toBe(PlayerState.WAITING);
      expect(player.isAI).toBe(false);
      expect(player.hand.size).toBe(0);
    });

    it('应该正确识别 AI 玩家', () => {
      const aiPlayer = new Player('AIPlayer', 7, true);
      expect(aiPlayer.isAI).toBe(true);
    });
  });

  describe('手牌管理', () => {
    it('应该能添加单张卡牌', () => {
      const result = player.addCard(testCard);
      expect(result).toBe(true);
      expect(player.hand.size).toBe(1);
    });

    it('不应该添加重复卡牌', () => {
      player.addCard(testCard);
      const result = player.addCard(testCard);
      expect(result).toBe(false);
      expect(player.hand.size).toBe(1);
    });

    it('应该能添加多张卡牌', () => {
      const cards = [testCard, testCard2];
      const count = player.addCards(cards);
      expect(count).toBe(2);
      expect(player.hand.size).toBe(2);
    });

    it('不应该超过手牌上限', () => {
      // 创建7张卡牌
      const cards: Card[] = [];
      for (let i = 0; i < 8; i++) {
        cards.push(createCard(
          `consumable_${i}`,
          `测试耗材${i}`,
          CardType.CONSUMABLE,
          CardRarity.COMMON,
          '测试分类',
          100,
          `测试卡${i}`
        ));
      }

      const count = player.addCards(cards);
      expect(count).toBe(7); // 只能加7张
      expect(player.hand.size).toBe(7);
    });

    it('应该能移除卡牌', () => {
      player.addCard(testCard);
      const removed = player.removeCard(testCard.id);
      expect(removed).not.toBeNull();
      expect(player.hand.size).toBe(0);
    });

    it('应该能清空手牌', () => {
      player.addCard(testCard);
      player.addCard(testCard2);
      const cleared = player.clearHand();
      expect(cleared.length).toBe(2);
      expect(player.hand.size).toBe(0);
    });

    it('应该能获取所有手牌', () => {
      player.addCard(testCard);
      player.addCard(testCard2);
      const hand = player.getHand();
      expect(hand.length).toBe(2);
    });
  });

  describe('得分管理', () => {
    it('初始分数应为 0', () => {
      expect(player.getScore()).toBe(0);
    });

    it('应该能增加分数', () => {
      player.addScore(10);
      expect(player.getScore()).toBe(10);
    });

    it('应该能累计分数', () => {
      player.addScore(10);
      player.addScore(15);
      expect(player.getScore()).toBe(25);
    });
  });

  describe('状态管理', () => {
    it('应该能更新状态', () => {
      player.setState(PlayerState.SELECTING);
      expect(player.getState()).toBe(PlayerState.SELECTING);
    });

    it('应该能获取所有状态', () => {
      const states = Object.values(PlayerState);
      expect(states.length).toBe(5);
    });
  });

  describe('出牌历史记录', () => {
    it('应该能记录出牌', () => {
      player.addCard(testCard);
      player.recordPlay(1, [testCard], { valid: true, violations: [], warnings: [], applicableRules: [], timestamp: new Date() }, 10, 5000);
      expect(player.history.length).toBe(1);
    });

    it('应该能获取历史记录', () => {
      player.addCard(testCard);
      player.recordPlay(1, [testCard], { valid: true, violations: [], warnings: [], applicableRules: [], timestamp: new Date() }, 10, 5000);
      const history = player.getHistory();
      expect(history.length).toBe(1);
      expect(history[0].turnNumber).toBe(1);
    });

    it('应该能获取特定回合记录', () => {
      player.addCard(testCard);
      player.recordPlay(1, [testCard], { valid: true, violations: [], warnings: [], applicableRules: [], timestamp: new Date() }, 10, 5000);
      const record = player.getRecordAtTurn(1);
      expect(record).toBeDefined();
      expect(record?.turnNumber).toBe(1);
    });

    it('获取不存在的回合记录应返回 undefined', () => {
      const record = player.getRecordAtTurn(99);
      expect(record).toBeUndefined();
    });
  });

  describe('统计数据', () => {
    it('应该能计算正确出牌次数', () => {
      player.addCard(testCard);
      player.recordPlay(1, [testCard], { valid: true, violations: [], warnings: [], applicableRules: [], timestamp: new Date() }, 10, 5000);
      player.recordPlay(2, [testCard], { valid: false, violations: [], warnings: [], applicableRules: [], timestamp: new Date() }, 0, 3000);
      expect(player.getCorrectPlayCount()).toBe(1);
    });

    it('应该能计算平均出牌用时', () => {
      player.addCard(testCard);
      player.recordPlay(1, [testCard], { valid: true, violations: [], warnings: [], applicableRules: [], timestamp: new Date() }, 10, 5000);
      player.recordPlay(2, [testCard], { valid: true, violations: [], warnings: [], applicableRules: [], timestamp: new Date() }, 10, 3000);
      const avgTime = player.getAverageTimeSpent();
      expect(avgTime).toBe(4000);
    });

    it('无历史记录时平均用时为 0', () => {
      expect(player.getAverageTimeSpent()).toBe(0);
    });
  });

  describe('重置功能', () => {
    it('应该能重置玩家状态', () => {
      player.addCard(testCard);
      player.addScore(100);
      player.recordPlay(1, [testCard], { valid: true, violations: [], warnings: [], applicableRules: [], timestamp: new Date() }, 10, 5000);

      player.reset();

      expect(player.hand.size).toBe(0);
      expect(player.score).toBe(0);
      expect(player.history.length).toBe(0);
      expect(player.getState()).toBe(PlayerState.WAITING);
    });
  });

  describe('枚举可出组合', () => {
    beforeEach(() => {
      const card3 = createCard(
        'consumable_003',
        '导丝',
        CardType.CONSUMABLE,
        CardRarity.COMMON,
        '导丝类',
        500,
        '导丝测试卡'
      );
      player.addCard(testCard);
      player.addCard(testCard2);
      player.addCard(card3);
    });

    it('应该能枚举所有单卡组合', () => {
      const combinations = player.getPlayableCombinations(patientCtx, testRules);
      const singleCardCombos = combinations.filter(c => c.cards.length === 1);
      expect(singleCardCombos.length).toBe(3);
    });

    it('应该能枚举所有两卡组合', () => {
      const combinations = player.getPlayableCombinations(patientCtx, testRules);
      const twoCardCombos = combinations.filter(c => c.cards.length === 2);
      expect(twoCardCombos.length).toBe(3); // C(3,2) = 3
    });

    it('应该能枚举所有三卡组合', () => {
      const combinations = player.getPlayableCombinations(patientCtx, testRules);
      const threeCardCombos = combinations.filter(c => c.cards.length === 3);
      expect(threeCardCombos.length).toBe(1); // C(3,3) = 1
    });

    it('应该正确识别匹配规则的组合', () => {
      const combinations = player.getPlayableCombinations(patientCtx, testRules);
      const validCombos = combinations.filter(c => c.isValid);
      expect(validCombos.length).toBeGreaterThan(0);
    });

    it('应该正确计算组合总价值', () => {
      const combinations = player.getPlayableCombinations(patientCtx, testRules);
      const combo = combinations.find(c => c.cards.length === 2 && c.cards[0].consumableId === 'consumable_001');
      expect(combo?.totalValue).toBe(15500); // 12000 + 3500
    });
  });

  describe('createPlayer 工厂函数', () => {
    it('应该能创建普通玩家', () => {
      const p = createPlayer('Player1');
      expect(p.name).toBe('Player1');
      expect(p.isAI).toBe(false);
    });

    it('应该能创建 AI 玩家', () => {
      const p = createPlayer('AIPlayer', 7, true);
      expect(p.name).toBe('AIPlayer');
      expect(p.isAI).toBe(true);
    });

    it('应该能设置自定义手牌上限', () => {
      const p = createPlayer('Custom', 10);
      expect(p.hand.capacity).toBe(10);
    });
  });
});