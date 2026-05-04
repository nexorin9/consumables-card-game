/**
 * 正向链规则引擎
 * 验证耗材套包组合是否满足合规规则
 */

import type {
  Consumable,
  PackageRule,
  MutualExclusion,
  DosageLimit,
  Violation,
  Warning,
  ValidationResult
} from '../types/index.js';
import type { PatientContext } from '../types/patient.js';
import { createValidationResult, createViolation, createWarning } from './package-validator.js';

export interface RuleEngineConfig {
  /** 允许组合规则列表 */
  allowedCombinations: PackageRule[];
  /** 互斥规则列表 */
  mutualExclusions: MutualExclusion[];
  /** 剂量限制定义列表 */
  dosageLimits: DosageLimit[];
  /** 医保适应证限制 */
  insuranceIndications: {
    diagnosisCode: string;
    diagnosisName: string;
    allowedConsumableIds: string[];
    restriction?: string;
  }[];
}

/**
 * 正向链规则引擎主类
 */
export class RuleEngine {
  private config: RuleEngineConfig;

  constructor(config: RuleEngineConfig) {
    this.config = config;
  }

  /**
   * 验证耗材组合是否满足套包合规规则
   */
  validatePackageCombination(
    consumables: Consumable[],
    context?: PatientContext
  ): ValidationResult {
    const violations: Violation[] = [];
    const warnings: Warning[] = [];
    const applicableRules: PackageRule[] = [];

    if (consumables.length === 0) {
      warnings.push(createWarning('hint', '未选择任何耗材'));
      return createValidationResult(violations, warnings, applicableRules);
    }

    // 1. 检查互斥规则
    const exclusionViolations = this.checkAllMutualExclusions(consumables);
    violations.push(...exclusionViolations);

    // 2. 检查剂量超限
    const dosageViolations = this.checkDosageLimits(consumables);
    violations.push(...dosageViolations);

    // 3. 检查医保适应证
    if (context?.diagnosisCode || context?.diagnosisName) {
      const indicationViolations = this.checkInsuranceIndications(consumables, context);
      violations.push(...indicationViolations);
    }

    // 4. 检查手术类型联动
    if (context?.surgeryType) {
      const surgeryViolations = this.checkSurgicalContexts(consumables, context.surgeryType);
      violations.push(...surgeryViolations);
    }

    // 5. 找出适用的套包规则
    const matchedRules = this.findApplicableRules(consumables, context);
    applicableRules.push(...matchedRules);

    // 6. 检查数量限制
    for (const rule of applicableRules) {
      const ruleViolations = this.checkQuantityViolation(consumables, rule);
      violations.push(...ruleViolations);
    }

    return createValidationResult(violations, warnings, applicableRules);
  }

  /**
   * 检查所有互斥关系
   */
  private checkAllMutualExclusions(consumables: Consumable[]): Violation[] {
    const violations: Violation[] = [];
    const consumableIds = consumables.map(c => c.id);

    for (const exclusion of this.config.mutualExclusions) {
      if (!exclusion.isExclusive) continue;

      const foundIds = consumableIds.filter(id => exclusion.consumableIds.includes(id));
      if (foundIds.length > 1) {
        violations.push(createViolation(
          'mutual_exclusion',
          `${exclusion.groupName}：${exclusion.description}`,
          foundIds,
          'error',
          exclusion.id
        ));
      }
    }

    return violations;
  }

  /**
   * 检测两个耗材是否互斥
   */
  checkMutualExclusion(consumableA: Consumable, consumableB: Consumable): MutualExclusion | null {
    for (const exclusion of this.config.mutualExclusions) {
      if (!exclusion.isExclusive) continue;

      const aId = consumableA.id;
      const bId = consumableB.id;

      if (exclusion.consumableIds.includes(aId) && exclusion.consumableIds.includes(bId)) {
        return exclusion;
      }
    }
    return null;
  }

  /**
   * 检查剂量超限
   */
  private checkDosageLimits(consumables: Consumable[]): Violation[] {
    const violations: Violation[] = [];

    for (const limit of this.config.dosageLimits) {
      const matchingConsumables = consumables.filter(c => c.id === limit.consumableId);
      if (matchingConsumables.length === 0) continue;

      // 假设每次使用1个单位，实际应用中可以从上下文获取真实数量
      const totalDose = matchingConsumables.length;

      if (totalDose > limit.maxSingleDose) {
        violations.push(createViolation(
          'dosage_overflow',
          `${limit.consumableName} 超过单次最大剂量限制（${totalDose} ${limit.unit} > ${limit.maxSingleDose} ${limit.unit}）：${limit.reason}`,
          [limit.consumableId],
          'error',
          limit.id
        ));
      } else if (totalDose > limit.maxSingleDose * 0.8) {
        violations.push(createViolation(
          'dosage_overflow',
          `${limit.consumableName} 接近单次最大剂量限制（${totalDose}/${limit.maxSingleDose}）`,
          [limit.consumableId],
          'warning',
          limit.id
        ));
      }
    }

    return violations;
  }

  /**
   * 检查剂量限制（外部调用接口）
   */
  checkDosageLimit(consumable: Consumable, totalDose: number): Violation | null {
    const limit = this.config.dosageLimits.find(l => l.consumableId === consumable.id);
    if (!limit) return null;

    if (totalDose > limit.maxSingleDose) {
      return createViolation(
        'dosage_overflow',
        `${limit.consumableName} 超过单次最大剂量限制（${totalDose} > ${limit.maxSingleDose}）`,
        [consumable.id],
        'error',
        limit.id
      );
    }
    return null;
  }

  /**
   * 检查医保适应证
   */
  private checkInsuranceIndications(
    consumables: Consumable[],
    context: PatientContext
  ): Violation[] {
    const violations: Violation[] = [];

    for (const indication of this.config.insuranceIndications) {
      // 检查诊断是否匹配
      const diagnosisMatches =
        (context.diagnosisCode && indication.diagnosisCode === context.diagnosisCode) ||
        (context.diagnosisName && indication.diagnosisName === context.diagnosisName);

      if (!diagnosisMatches) continue;

      for (const consumable of consumables) {
        if (!indication.allowedConsumableIds.includes(consumable.id)) {
          violations.push(createViolation(
            'indication_mismatch',
            `${consumable.name}（${consumable.id}）不在诊断「${indication.diagnosisName}」的医保适应证范围内`,
            [consumable.id],
            'error'
          ));
        }
      }
    }

    return violations;
  }

  /**
   * 检查医保适应证（外部调用接口）
   */
  checkInsuranceIndication(consumable: Consumable, diagnosis: { code?: string; name: string }): Violation | null {
    for (const indication of this.config.insuranceIndications) {
      if (diagnosis.code && indication.diagnosisCode !== diagnosis.code) continue;
      if (indication.diagnosisName !== diagnosis.name) continue;

      if (!indication.allowedConsumableIds.includes(consumable.id)) {
        return createViolation(
          'indication_mismatch',
          `${consumable.name} 不在诊断「${indication.diagnosisName}」的医保适应证范围内`,
          [consumable.id],
          'error'
        );
      }
    }
    return null;
  }

  /**
   * 检查手术类型联动
   */
  private checkSurgicalContexts(
    consumables: Consumable[],
    surgeryType: string
  ): Violation[] {
    const violations: Violation[] = [];

    for (const consumable of consumables) {
      if (!consumable.applicableSurgeries || consumable.applicableSurgeries.length === 0) {
        continue;
      }

      const isApplicable = consumable.applicableSurgeries.some(surgery =>
        surgery.toLowerCase().includes(surgeryType.toLowerCase()) ||
        surgeryType.toLowerCase().includes(surgery.toLowerCase())
      );

      if (!isApplicable) {
        violations.push(createViolation(
          'surgery_mismatch',
          `${consumable.name} 不适用于「${surgeryType}」手术类型`,
          [consumable.id],
          'warning'
        ));
      }
    }

    return violations;
  }

  /**
   * 检查手术类型联动（外部调用接口）
   */
  checkSurgicalContext(consumable: Consumable, surgeryType: string): Violation | null {
    if (!consumable.applicableSurgeries || consumable.applicableSurgeries.length === 0) {
      return null;
    }

    const isApplicable = consumable.applicableSurgeries.some(surgery =>
      surgery.toLowerCase().includes(surgeryType.toLowerCase()) ||
      surgeryType.toLowerCase().includes(surgery.toLowerCase())
    );

    if (!isApplicable) {
      return createViolation(
        'surgery_mismatch',
        `${consumable.name} 不适用于「${surgeryType}」手术类型`,
        [consumable.id],
        'warning'
      );
    }
    return null;
  }

  /**
   * 找出适用的套包规则
   */
  private findApplicableRules(
    consumables: Consumable[],
    context?: PatientContext
  ): PackageRule[] {
    const matchedRules: PackageRule[] = [];
    const consumableIds = consumables.map(c => c.id);

    for (const rule of this.config.allowedCombinations) {
      // 检查手术类型匹配
      if (context?.surgeryType && rule.applicableSurgery) {
        if (!context.surgeryType.toLowerCase().includes(rule.applicableSurgery.toLowerCase()) &&
            !rule.applicableSurgery.toLowerCase().includes(context.surgeryType.toLowerCase())) {
          continue;
        }
      }

      // 检查科室匹配
      if (context?.department && rule.applicableDepartment) {
        if (context.department !== rule.applicableDepartment) {
          continue;
        }
      }

      // 检查是否有足够的耗材符合此规则
      const matchedCount = consumableIds.filter(id => rule.allowedConsumableIds.includes(id)).length;
      if (matchedCount >= (rule.minQuantity || 2)) {
        matchedRules.push(rule);
      }
    }

    // 按优先级排序
    return matchedRules.sort((a, b) => b.priority - a.priority);
  }

  /**
   * 检查数量违规
   */
  private checkQuantityViolation(consumables: Consumable[], rule: PackageRule): Violation[] {
    const violations: Violation[] = [];
    const matchedCount = consumables.filter(c => rule.allowedConsumableIds.includes(c.id)).length;

    if (rule.maxQuantity && matchedCount > rule.maxQuantity) {
      violations.push(createViolation(
        'quantity_violation',
        `超出「${rule.name}」的最大数量限制（${matchedCount} > ${rule.maxQuantity}）`,
        consumables.filter(c => rule.allowedConsumableIds.includes(c.id)).map(c => c.id),
        'error',
        rule.id
      ));
    }

    return violations;
  }

  /**
   * 获取所有互斥规则
   */
  getMutualExclusions(): MutualExclusion[] {
    return this.config.mutualExclusions;
  }

  /**
   * 获取所有剂量限制
   */
  getDosageLimits(): DosageLimit[] {
    return this.config.dosageLimits;
  }

  /**
   * 获取所有允许组合规则
   */
  getAllowedCombinations(): PackageRule[] {
    return this.config.allowedCombinations;
  }

  /**
   * 更新配置
   */
  updateConfig(newConfig: Partial<RuleEngineConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }
}

/**
 * 从规则数据文件创建规则引擎
 */
export async function createRuleEngineFromData(
  allowedCombinations: PackageRule[],
  mutualExclusions: MutualExclusion[],
  dosageLimits: DosageLimit[],
  insuranceIndications: RuleEngineConfig['insuranceIndications']
): Promise<RuleEngine> {
  return new RuleEngine({
    allowedCombinations,
    mutualExclusions,
    dosageLimits,
    insuranceIndications
  });
}