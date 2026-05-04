/**
 * 患者生成器测试
 */

import { PatientGenerator, generatePatientContextHint } from '../patient-generator.js';
import type { PatientContext } from '../../types/patient.js';
import type { Card, CardRarity } from '../card.js';
import { CardType } from '../card.js';

// 模拟患者数据
const mockPatients: PatientContext[] = [
  {
    patientId: 'P001',
    diagnosisCode: 'I21.900',
    diagnosisName: '急性前壁心肌梗死',
    surgeryType: 'PCI',
    department: '心内科',
    age: 58,
    gender: '男',
    insuranceType: '城镇职工',
    allergyHistory: ['青霉素'],
    pastHistory: ['高血压病史5年', '2型糖尿病3年'],
    specialNote: '急诊绿色通道入院，需紧急介入手术'
  },
  {
    patientId: 'P002',
    diagnosisCode: 'S72.000',
    diagnosisName: '左侧股骨颈骨折',
    surgeryType: '髋关节置换术',
    department: '骨科',
    age: 72,
    gender: '女',
    insuranceType: '城乡居民',
    pastHistory: ['骨质疏松症', '冠心病史']
  },
  {
    patientId: 'P003',
    diagnosisCode: 'N18.900',
    diagnosisName: '慢性肾功能衰竭（尿毒症期）',
    surgeryType: '血液透析',
    department: '肾内科',
    age: 45,
    gender: '男',
    insuranceType: '城镇职工',
    currentMedications: ['碳酸镧', '司维拉姆', '促红素']
  },
  {
    patientId: 'P004',
    diagnosisCode: 'H25.900',
    diagnosisName: '老年性白内障（双眼）',
    surgeryType: '白内障超声乳化术+人工晶体植入术',
    department: '眼科',
    age: 68,
    gender: '女',
    insuranceType: '城乡居民'
  },
  {
    patientId: 'P005',
    diagnosisCode: 'J18.900',
    diagnosisName: '重症肺炎（呼吸衰竭）',
    department: 'ICU',
    age: 65,
    gender: '男',
    insuranceType: '城镇职工',
    pastHistory: ['慢阻肺病史10年', '吸烟史30年'],
    specialNote: '呼吸机辅助通气，需CRRT治疗'
  }
];

// 模拟卡牌数据
function createMockCard(id: string, name: string, surgeries?: string[]): Card {
  return {
    id: `card_${id}`,
    consumableId: id,
    name,
    cardType: CardType.CONSUMABLE,
    rarity: 'common' as CardRarity,
    insuranceCategory: '甲类',
    unitPrice: 100,
    description: `测试卡牌 ${name}`,
    isUsed: false,
    applicableSurgeries: surgeries
  };
}

describe('PatientGenerator', () => {
  let generator: PatientGenerator;

  beforeEach(() => {
    generator = new PatientGenerator(mockPatients);
  });

  describe('构造函数与数据加载', () => {
    test('应该能通过构造函数加载患者数据', () => {
      const gen = new PatientGenerator(mockPatients);
      expect(gen.getAllPatients()).toHaveLength(5);
    });

    test('应该能通过 loadPatients 方法加载患者数据', () => {
      generator.loadPatients(mockPatients);
      expect(generator.getAllPatients()).toHaveLength(5);
    });

    test('getAllPatients 应该返回所有患者数据副本', () => {
      const patients = generator.getAllPatients();
      expect(patients).toHaveLength(5);
      // 验证返回的是副本而非原引用
      patients.push({} as PatientContext);
      expect(generator.getAllPatients()).toHaveLength(5);
    });
  });

  describe('getRandomPatient', () => {
    test('应该能获取随机患者', () => {
      const patient = generator.getRandomPatient();
      expect(patient).not.toBeNull();
      expect(patient?.patientId).toBeDefined();
    });

    test('获取后应该标记该患者为已使用', () => {
      const patient = generator.getRandomPatient();
      expect(generator.getAvailableCount()).toBe(4);
    });

    test('所有患者用完后应该能重置', () => {
      for (let i = 0; i < 5; i++) {
        generator.getRandomPatient();
      }
      expect(generator.getAvailableCount()).toBe(0);
      // 重置后应该能再次获取
      generator.resetUsedHistory();
      expect(generator.getAvailableCount()).toBe(5);
    });

    test('department 过滤器应该生效', () => {
      const patient = generator.getRandomPatient({ department: '心内科' });
      expect(patient?.department).toBe('心内科');
    });

    test('withSurgeryOnly 过滤器应该生效', () => {
      const patient = generator.getRandomPatient({ withSurgeryOnly: true });
      expect(patient?.surgeryType).toBeTruthy();
    });

    test('getCurrentPatient 应该返回最近一次获取的患者', () => {
      generator.getRandomPatient();
      const current = generator.getCurrentPatient();
      expect(current).not.toBeNull();
    });
  });

  describe('getPatientByDepartment', () => {
    test('应该能获取指定科室的患者', () => {
      const patient = generator.getPatientByDepartment('骨科');
      expect(patient?.department).toBe('骨科');
    });

    test('指定科室没有患者时应该返回 null', () => {
      const patient = generator.getPatientByDepartment('不存在的科室');
      expect(patient).toBeNull();
    });
  });

  describe('getDepartments', () => {
    test('应该返回所有科室列表', () => {
      const departments = generator.getDepartments();
      expect(departments).toContain('心内科');
      expect(departments).toContain('骨科');
      expect(departments).toContain('肾内科');
    });
  });

  describe('getPatientsByDepartment', () => {
    test('应该能按科室分组患者', () => {
      const grouped = generator.getPatientsByDepartment();
      expect(grouped.get('心内科')).toHaveLength(1);
      expect(grouped.get('骨科')).toHaveLength(1);
      expect(grouped.get('肾内科')).toHaveLength(1);
    });
  });

  describe('getContextualValidCards', () => {
    test('应该能过滤出手牌中在当前患者上下文下合法的卡', () => {
      const patient = mockPatients[0]; // 急性前壁心肌梗死，PCI手术
      const hand: Card[] = [
        createMockCard('C001', '冠脉支架', ['PCI', '冠状动脉支架植入术']),
        createMockCard('C002', '普通输液器', ['静脉输液'])
      ];

      const validCards = generator.getContextualValidCards(hand, patient);
      expect(validCards).toHaveLength(1);
      expect(validCards[0].name).toBe('冠脉支架');
    });

    test('应该能识别不适用于当前手术的卡', () => {
      const patient = mockPatients[0]; // PCI手术
      const hand: Card[] = [
        createMockCard('C001', '冠脉支架', ['PCI']),
        createMockCard('C002', '关节假体', ['髋关节置换术'])
      ];

      const invalidCards = generator.getContextualInvalidCards(hand, patient);
      expect(invalidCards).toHaveLength(1);
      expect(invalidCards[0].name).toBe('关节假体');
    });

    test('没有手术限制的卡应该始终可用', () => {
      const patient = mockPatients[0];
      const hand: Card[] = [
        createMockCard('C001', '普通纱布'),
        createMockCard('C002', '消毒液')
      ];

      const validCards = generator.getContextualValidCards(hand, patient);
      expect(validCards).toHaveLength(2);
    });
  });

  describe('getPatientSummary', () => {
    test('应该返回患者信息的简短描述', () => {
      const patient = mockPatients[0];
      const summary = generator.getPatientSummary(patient);
      expect(summary).toContain('急性前壁心肌梗死');
      expect(summary).toContain('PCI');
      expect(summary).toContain('心内科');
      expect(summary).toContain('58岁男');
    });

    test('没有手术的患者也应该有描述', () => {
      const patient = mockPatients[4]; // ICU患者，无手术
      const summary = generator.getPatientSummary(patient);
      expect(summary).toContain('重症肺炎');
      expect(summary).toContain('ICU');
    });
  });

  describe('getPatientRiskHints', () => {
    test('应该返回患者的风险提示', () => {
      const patient = mockPatients[0];
      const hints = generator.getPatientRiskHints(patient);
      expect(hints.length).toBeGreaterThan(0);
      expect(hints.some((h: string) => h.includes('过敏史'))).toBe(true);
    });

    test('没有过敏史的患者应该没有过敏提示', () => {
      const patient = mockPatients[1];
      const hints = generator.getPatientRiskHints(patient);
      expect(hints.some((h: string) => h.includes('过敏史'))).toBe(false);
    });

    test('应该包含既往史信息', () => {
      const patient = mockPatients[0];
      const hints = generator.getPatientRiskHints(patient);
      expect(hints.some((h: string) => h.includes('既往史'))).toBe(true);
    });
  });
});

describe('generatePatientContextHint', () => {
  test('应该生成完整的患者上下文提示', () => {
    const patient = mockPatients[0];
    const hint = generatePatientContextHint(patient);

    expect(hint).toContain('【患者信息】');
    expect(hint).toContain('诊断: 急性前壁心肌梗死 (I21.900)');
    expect(hint).toContain('科室: 心内科');
    expect(hint).toContain('手术: PCI');
    expect(hint).toContain('过敏史: 青霉素');
  });

  test('没有可选字段的患者也应该生成提示', () => {
    const patient: PatientContext = {
      patientId: 'P100',
      diagnosisCode: 'A00.100',
      diagnosisName: '霍乱',
      department: '感染科',
      age: 30,
      gender: '男',
      insuranceType: '自费'
    };

    const hint = generatePatientContextHint(patient);
    expect(hint).toContain('【患者信息】');
    expect(hint).toContain('霍乱');
    expect(hint).not.toContain('手术:');
  });
});