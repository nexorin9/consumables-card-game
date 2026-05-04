/**
 * CardRenderer 单元测试
 */

import { CardRenderer } from '../card-renderer';
import { Card, CardType, CardRarity, createCard } from '../../game/card';

describe('CardRenderer', () => {
  let renderer: CardRenderer;

  beforeEach(() => {
    renderer = new CardRenderer(30);
  });

  describe('renderCard', () => {
    it('should render a basic card', () => {
      const card = createCard(
        'consumable_001',
        '冠脉支架',
        CardType.CONSUMABLE,
        CardRarity.LEGENDARY,
        '介入治疗',
        12000,
        '冠状动脉支架，用于冠脉介入手术'
      );

      const result = renderer.renderCard(card);
      expect(result).toContain('冠脉支架');
      expect(result).toContain('介入治疗');
      expect(result).toContain('¥12000');
    });

    it('should render a selected card with different border', () => {
      const card = createCard(
        'consumable_002',
        '止血材料',
        CardType.CONSUMABLE,
        CardRarity.COMMON,
        '外科材料',
        500,
        '外科手术用止血材料'
      );

      const result = renderer.renderCard(card, true);
      expect(result).toContain('◈');
    });

    it('should render card with effect text', () => {
      const card = createCard(
        'consumable_003',
        '抗菌缝线',
        CardType.CONSUMABLE,
        CardRarity.RARE,
        '手术缝线',
        800,
        '含抗菌涂层手术缝线',
        { effect: '降低感染风险 30%' }
      );

      const result = renderer.renderCard(card);
      expect(result).toContain('抗菌缝线');
      expect(result).toContain('降低感染风险');
    });

    it('should handle long names by truncating', () => {
      const longNameCard = createCard(
        'consumable_004',
        '这是一个非常非常长的耗材名称需要被截断',
        CardType.CONSUMABLE,
        CardRarity.COMMON,
        '测试分类',
        100,
        '测试描述'
      );

      const result = renderer.renderCard(longNameCard);
      expect(result).toBeTruthy();
      // Should not throw even with long name
    });
  });

  describe('renderHand', () => {
    it('should render empty hand', () => {
      const result = renderer.renderHand([]);
      expect(result).toContain('空手牌');
    });

    it('should render single card', () => {
      const card = createCard(
        'c001', '测试耗材', CardType.CONSUMABLE, CardRarity.COMMON,
        '测试', 100, '测试描述'
      );

      const result = renderer.renderHand([card]);
      expect(result).toContain('测试耗材');
      expect(result).toContain('[1]');
    });

    it('should render multiple cards with indices', () => {
      const cards = [
        createCard('c001', '耗材A', CardType.CONSUMABLE, CardRarity.COMMON, '分类A', 100, '描述A'),
        createCard('c002', '耗材B', CardType.CONSUMABLE, CardRarity.RARE, '分类B', 200, '描述B'),
        createCard('c003', '耗材C', CardType.CONSUMABLE, CardRarity.EPIC, '分类C', 300, '描述C')
      ];

      const result = renderer.renderHand(cards, [0, 2]);
      expect(result).toContain('耗材A');
      expect(result).toContain('耗材C');
      expect(result).toContain('[1]');
      expect(result).toContain('[2]');
      expect(result).toContain('[3]');
    });
  });

  describe('renderPatientContext', () => {
    it('should render patient context with all fields', () => {
      const ctx = {
        patientId: 'P001',
        diagnosisCode: 'I21.000',
        diagnosisName: '急性心肌梗死',
        surgeryType: '冠状动脉介入治疗',
        department: '心内科',
        age: 65,
        gender: '男' as const,
        insuranceType: '城镇职工' as const,
        specialNote: '对碘造影剂过敏'
      };

      const result = renderer.renderPatientContext(ctx);
      expect(result).toContain('患者ID');
      expect(result).toContain('P001');
      expect(result).toContain('急性心肌梗死');
      expect(result).toContain('冠状动脉介入治疗');
      expect(result).toContain('心内科');
      expect(result).toContain('65岁');
      expect(result).toContain('城镇职工');
      expect(result).toContain('碘造影剂过敏');
    });

    it('should render patient context without optional fields', () => {
      const ctx = {
        patientId: 'P002',
        diagnosisCode: 'J18.900',
        diagnosisName: '肺炎',
        department: '呼吸内科',
        age: 45,
        gender: '女' as const,
        insuranceType: '城乡居民' as const
      };

      const result = renderer.renderPatientContext(ctx);
      expect(result).toContain('P002');
      expect(result).toContain('肺炎');
      expect(result).toContain('呼吸内科');
      expect(result).not.toContain('手术');
    });
  });

  describe('renderScoreBoard', () => {
    it('should render score board for two players', () => {
      const player = new Player('玩家', 7, false);
      const ai = new Player('AI', 7, true);
      player.addScore(100);
      ai.addScore(80);

      const result = renderer.renderScoreBoard(player, ai);
      expect(result).toContain('玩家');
      expect(result).toContain('AI对手');
      expect(result).toContain('100');
      expect(result).toContain('80');
    });
  });

  describe('renderGameStatus', () => {
    it('should render game status with time', () => {
      const result = renderer.renderGameStatus(3, 10, 45000, '选牌中');
      expect(result).toContain('3/10');
      expect(result).toContain('45秒');
      expect(result).toContain('选牌中');
    });

    it('should render game status with zero time', () => {
      const result = renderer.renderGameStatus(5, 10, 0, '结算中');
      expect(result).toContain('5/10');
      expect(result).toContain('0秒');
    });
  });

  describe('renderDivider', () => {
    it('should render a divider line', () => {
      const result = renderer.renderDivider();
      expect(result).toContain('─');
      expect(result.length).toBeGreaterThan(0);
    });
  });

  describe('renderTitle', () => {
    it('should render a title', () => {
      const result = renderer.renderTitle('测试标题');
      expect(result).toContain('测试标题');
      expect(result).toContain('┌');
      expect(result).toContain('┐');
    });
  });
});

// Import Player for test
import { Player } from '../../game/player';