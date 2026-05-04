/**
 * 规则引擎单元测试
 */

import { describe, it, expect, beforeEach } from '@jest/globals';
import { RuleEngine, RuleEngineConfig } from '../rule-engine.js';
import type { Consumable } from '../../types/index.js';
import type { PatientContext } from '../../types/patient.js';

// Mock consumables for testing
const mockConsumables: Consumable[] = [
  {
    id: 'C001',
    name: '冠状动脉支架',
    specification: '直径2.5-4.0mm',
    insuranceCategory: '甲类',
    insuranceCategoryName: '心血管介入类',
    unitPrice: 12000,
    unit: '枚',
    applicableSurgeries: ['PCI', '冠状动脉支架植入术'],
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
    applicableSurgeries: ['PCI', '冠状动脉支架植入术'],
    applicableDepartments: ['心内科'],
    isHighValue: true
  },
  {
    id: 'C015',
    name: '球囊扩张导管',
    specification: '冠状动脉用',
    insuranceCategory: '乙类',
    insuranceCategoryName: '心血管介入类',
    unitPrice: 3800,
    unit: '根',
    applicableSurgeries: ['PCI', '冠状动脉成形术'],
    applicableDepartments: ['心内科'],
    isHighValue: true
  },
  {
    id: 'C017',
    name: '猪尾型导管',
    specification: 'CVP监测用',
    insuranceCategory: '甲类',
    insuranceCategoryName: '监测材料',
    unitPrice: 35,
    unit: '根',
    applicableSurgeries: [],
    applicableDepartments: ['ICU', '心内科'],
    isHighValue: false
  },
  {
    id: 'C005',
    name: '髋关节假体',
    specification: '陶瓷/金属',
    insuranceCategory: '乙类',
    insuranceCategoryName: '骨科材料',
    unitPrice: 28000,
    unit: '套',
    applicableSurgeries: ['髋关节置换术'],
    applicableDepartments: ['骨科'],
    isHighValue: true
  },
  {
    id: 'C006',
    name: '膝关节假体',
    specification: 'CR型/PS型',
    insuranceCategory: '乙类',
    insuranceCategoryName: '骨科材料',
    unitPrice: 25000,
    unit: '套',
    applicableSurgeries: ['膝关节置换术'],
    applicableDepartments: ['骨科'],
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
  },
  {
    id: 'C008',
    name: '一次性使用注射器',
    specification: '5ml',
    insuranceCategory: '甲类',
    insuranceCategoryName: '基础耗材',
    unitPrice: 1.2,
    unit: '支',
    applicableSurgeries: [],
    applicableDepartments: ['全院'],
    isHighValue: false
  },
  {
    id: 'C012',
    name: '气管插管',
    specification: '普通型',
    insuranceCategory: '甲类',
    insuranceCategoryName: '急救材料',
    unitPrice: 45,
    unit: '根',
    applicableSurgeries: ['全身麻醉', '急救气管插管'],
    applicableDepartments: ['麻醉科', '急诊科', 'ICU'],
    isHighValue: false
  },
  {
    id: 'C027',
    name: '一次性使用麻醉穿刺包',
    specification: '硬膜外/腰麻联合包',
    insuranceCategory: '甲类',
    insuranceCategoryName: '麻醉材料',
    unitPrice: 65,
    unit: '个',
    applicableSurgeries: ['椎管内麻醉'],
    applicableDepartments: ['麻醉科', '手术室'],
    isHighValue: false
  }
];

const mockConfig: RuleEngineConfig = {
  allowedCombinations: [
    {
      id: 'AC001',
      name: 'PCI介入手术套包',
      description: '经皮冠状动脉介入治疗标准耗材组合',
      allowedConsumableIds: ['C001', 'C015', 'C017'],
      applicableSurgery: 'PCI',
      applicableDepartment: '心内科',
      minQuantity: 2,
      maxQuantity: 5,
      priority: 10
    },
    {
      id: 'AC002',
      name: '髋关节置换套包',
      description: '髋关节假体及配套器械组合',
      allowedConsumableIds: ['C005', 'C004', 'C024', 'C008'],
      applicableSurgery: '髋关节置换术',
      applicableDepartment: '骨科',
      minQuantity: 3,
      maxQuantity: 8,
      priority: 9
    },
    {
      id: 'AC005',
      name: '血液透析套包',
      description: '血液透析标准耗材组合',
      allowedConsumableIds: ['C009', 'C018', 'C007', 'C008'],
      applicableSurgery: '血液透析',
      applicableDepartment: '肾内科',
      minQuantity: 2,
      maxQuantity: 6,
      priority: 8
    }
  ],
  mutualExclusions: [
    {
      id: 'ME001',
      groupName: '支架互斥',
      description: '同一患者不能同时使用普通支架和药物洗脱支架',
      consumableIds: ['C001', 'C002'],
      reason: '同类产品不可重复使用，避免过度医疗',
      isExclusive: true,
      applicableContext: '同一手术/同一患者'
    },
    {
      id: 'ME002',
      groupName: '关节假体互斥',
      description: '髋关节和膝关节假体不可混用',
      consumableIds: ['C005', 'C006'],
      reason: '两类假体适用于不同关节，不可替代',
      isExclusive: true,
      applicableContext: '同一患者'
    },
    {
      id: 'ME003',
      groupName: '透析器互斥',
      description: '血液透析器和血液滤过器不可同时使用',
      consumableIds: ['C009', 'C010'],
      reason: '两种治疗模式互斥，无法同时进行',
      isExclusive: true,
      applicableContext: '同一患者同一时间段'
    },
    {
      id: 'ME004',
      groupName: '麻醉穿刺包互斥',
      description: '全身麻醉和椎管内麻醉不可共用穿刺包',
      consumableIds: ['C027', 'C012'],
      reason: '麻醉方式不同，耗材不可混用',
      isExclusive: true,
      applicableContext: '同一台手术'
    }
  ],
  dosageLimits: [
    {
      id: 'DL001',
      consumableId: 'C007',
      consumableName: '一次性使用输液器',
      maxSingleDose: 5,
      unit: '支',
      maxDailyDose: 20,
      reason: '单次输液不超过5组，全天不超过20组',
      applicablePatientType: '成人'
    },
    {
      id: 'DL002',
      consumableId: 'C008',
      consumableName: '一次性使用注射器',
      maxSingleDose: 10,
      unit: '支',
      maxDailyDose: 30,
      reason: '避免过度注射导致皮下硬结',
      applicablePatientType: '成人'
    },
    {
      id: 'DL003',
      consumableId: 'C012',
      consumableName: '气管插管',
      maxSingleDose: 2,
      unit: '根',
      maxDailyDose: 2,
      reason: '气管插管为侵入性操作，重复插管需严格评估',
      applicablePatientType: '成人'
    }
  ],
  insuranceIndications: [
    {
      diagnosisCode: 'I21.900',
      diagnosisName: '急性心肌梗死',
      allowedConsumableIds: ['C001', 'C002', 'C015', 'C016']
    },
    {
      diagnosisCode: 'N18.900',
      diagnosisName: '慢性肾功能衰竭',
      allowedConsumableIds: ['C009', 'C010', 'C014', 'C030']
    }
  ]
};

describe('RuleEngine', () => {
  let engine: RuleEngine;

  beforeEach(() => {
    engine = new RuleEngine(mockConfig);
  });

  describe('validatePackageCombination', () => {
    it('应返回有效的验证结果当没有违规', () => {
      // PCI手术套包：C001 + C015 合法
      const consumables = [
        mockConsumables[0], // C001 冠状动脉支架
        mockConsumables[2]  // C015 球囊扩张导管
      ];

      const result = engine.validatePackageCombination(consumables);
      expect(result.valid).toBe(true);
      expect(result.violations.filter(v => v.severity === 'error')).toHaveLength(0);
    });

    it('应检测互斥规则违规', () => {
      // 同时使用 C001 和 C002（支架互斥）
      const consumables = [
        mockConsumables[0], // C001 冠状动脉支架
        mockConsumables[1]  // C002 雷帕霉素药物洗脱支架
      ];

      const result = engine.validatePackageCombination(consumables);
      expect(result.valid).toBe(false);

      const errorViolations = result.violations.filter(v => v.severity === 'error');
      expect(errorViolations.length).toBeGreaterThan(0);
      expect(errorViolations[0].type).toBe('mutual_exclusion');
      expect(errorViolations[0].involvedConsumables).toContain('C001');
      expect(errorViolations[0].involvedConsumables).toContain('C002');
    });

    it('应检测关节假体互斥', () => {
      const consumables = [
        mockConsumables[4], // C005 髋关节假体
        mockConsumables[5]  // C006 膝关节假体
      ];

      const result = engine.validatePackageCombination(consumables);
      expect(result.valid).toBe(false);

      const mutualExclusionViolation = result.violations.find(
        v => v.type === 'mutual_exclusion' && v.involvedConsumables.includes('C005')
      );
      expect(mutualExclusionViolation).toBeDefined();
    });

    it('应检测剂量超限', () => {
      // 超过输液器单次最大剂量（5支）
      const consumables = Array(6).fill(mockConsumables[6]); // C007 x 6

      const result = engine.validatePackageCombination(consumables);
      expect(result.valid).toBe(false);

      const dosageViolation = result.violations.find(v => v.type === 'dosage_overflow');
      expect(dosageViolation).toBeDefined();
    });

    it('应检测接近剂量阈值时的警告', () => {
      // 超过80%阈值时应有警告 (5 * 0.8 = 4, so 5 items should warn)
      const consumables = Array(5).fill(mockConsumables[6]); // C007 x 5 (100% of 5, exceeds 80%)

      const result = engine.validatePackageCombination(consumables);
      const warningViolations = result.violations.filter(v => v.severity === 'warning');
      expect(warningViolations.length).toBeGreaterThan(0);
    });

    it('应检测医保适应证不匹配', () => {
      // 使用急性心肌梗死诊断（心梗在医保适应证配置中）
      // 但髋关节假体不在心梗的适应证耗材列表中
      const consumables = [mockConsumables[4]]; // C005 髋关节假体

      const context: PatientContext = {
        patientId: 'P001',
        diagnosisCode: 'I21.900', // 急性心肌梗死 - 在适应证配置中
        diagnosisName: '急性心肌梗死',
        surgeryType: '冠状动脉支架植入术',
        department: '心内科',
        age: 70,
        gender: '男',
        insuranceType: '城镇职工'
      };

      // 髋关节假体不在心梗的医保适应证内，应返回违规
      const result = engine.validatePackageCombination(consumables, context);
      const indicationViolation = result.violations.find(v => v.type === 'indication_mismatch');
      expect(indicationViolation).toBeDefined();
    });

    it('应检测手术类型不匹配', () => {
      // 骨科耗材用于心脏手术
      const consumables = [mockConsumables[4]]; // C005 髋关节假体

      const context: PatientContext = {
        patientId: 'P002',
        diagnosisCode: 'I25.100',
        diagnosisName: '冠心病',
        surgeryType: 'PCI',
        department: '心内科',
        age: 65,
        gender: '男',
        insuranceType: '城镇职工'
      };

      // 髋关节假体不适用于 PCI 手术，应返回警告
      const result = engine.validatePackageCombination(consumables, context);
      const surgeryWarning = result.violations.find(v => v.type === 'surgery_mismatch');
      expect(surgeryWarning).toBeDefined();
    });

    it('应匹配适用的套包规则', () => {
      const consumables = [
        mockConsumables[0], // C001
        mockConsumables[2]  // C015
      ];

      const context: PatientContext = {
        patientId: 'P003',
        diagnosisCode: 'I21.900',
        diagnosisName: '急性心肌梗死',
        surgeryType: 'PCI',
        department: '心内科',
        age: 60,
        gender: '男',
        insuranceType: '城镇职工'
      };

      const result = engine.validatePackageCombination(consumables, context);
      expect(result.applicableRules.length).toBeGreaterThan(0);
      expect(result.applicableRules[0].id).toBe('AC001');
    });

    it('应处理空耗材列表', () => {
      const result = engine.validatePackageCombination([]);
      expect(result.valid).toBe(true);
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('应检测数量超过最大限制', () => {
      // PCI套包最多5个，现使用6个
      const consumables = Array(6).fill(mockConsumables[0]); // C001 x 6

      const context: PatientContext = {
        patientId: 'P004',
        diagnosisCode: 'I21.900',
        diagnosisName: '急性心肌梗死',
        surgeryType: 'PCI',
        department: '心内科',
        age: 60,
        gender: '男',
        insuranceType: '城镇职工'
      };

      const result = engine.validatePackageCombination(consumables, context);
      const quantityViolation = result.violations.find(v => v.type === 'quantity_violation');
      expect(quantityViolation).toBeDefined();
    });
  });

  describe('checkMutualExclusion', () => {
    it('应返回互斥信息当两耗材互斥', () => {
      const result = engine.checkMutualExclusion(mockConsumables[0], mockConsumables[1]);
      expect(result).not.toBeNull();
      expect(result?.id).toBe('ME001');
    });

    it('应返回null当两耗材不互斥', () => {
      const result = engine.checkMutualExclusion(mockConsumables[0], mockConsumables[2]);
      expect(result).toBeNull();
    });
  });

  describe('checkDosageLimit', () => {
    it('应返回null当剂量在限制内', () => {
      const result = engine.checkDosageLimit(mockConsumables[6], 3);
      expect(result).toBeNull();
    });

    it('应返回违规当剂量超限', () => {
      const result = engine.checkDosageLimit(mockConsumables[6], 10);
      expect(result).not.toBeNull();
      expect(result?.type).toBe('dosage_overflow');
    });
  });

  describe('checkInsuranceIndication', () => {
    it('应返回null当耗材在适应证内', () => {
      const result = engine.checkInsuranceIndication(
        mockConsumables[0], // C001
        { code: 'I21.900', name: '急性心肌梗死' }
      );
      expect(result).toBeNull();
    });

    it('应返回违规当耗材不在适应证内', () => {
      const result = engine.checkInsuranceIndication(
        mockConsumables[0], // C001
        { code: 'N18.900', name: '慢性肾功能衰竭' }
      );
      expect(result).not.toBeNull();
      expect(result?.type).toBe('indication_mismatch');
    });
  });

  describe('checkSurgicalContext', () => {
    it('应返回null当耗材适用于手术类型', () => {
      const result = engine.checkSurgicalContext(mockConsumables[0], 'PCI');
      expect(result).toBeNull();
    });

    it('应返回违规当耗材不适用于手术类型', () => {
      const result = engine.checkSurgicalContext(mockConsumables[4], 'PCI');
      expect(result).not.toBeNull();
      expect(result?.type).toBe('surgery_mismatch');
    });
  });

  describe('getMutualExclusions', () => {
    it('应返回所有互斥规则', () => {
      const exclusions = engine.getMutualExclusions();
      expect(exclusions.length).toBe(4);
    });
  });

  describe('getDosageLimits', () => {
    it('应返回所有剂量限制', () => {
      const limits = engine.getDosageLimits();
      expect(limits.length).toBe(3);
    });
  });

  describe('getAllowedCombinations', () => {
    it('应返回所有允许组合规则', () => {
      const combinations = engine.getAllowedCombinations();
      expect(combinations.length).toBe(3);
    });
  });

  describe('updateConfig', () => {
    it('应更新配置并反映在验证结果中', () => {
      engine.updateConfig({
        mutualExclusions: [
          ...mockConfig.mutualExclusions,
          {
            id: 'ME005',
            groupName: '测试互斥',
            description: '测试用途',
            consumableIds: ['C001', 'C005'],
            reason: '测试',
            isExclusive: true
          }
        ]
      });

      const result = engine.checkMutualExclusion(mockConsumables[0], mockConsumables[4]);
      expect(result).not.toBeNull();
      expect(result?.id).toBe('ME005');
    });
  });
});