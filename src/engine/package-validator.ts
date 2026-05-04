/**
 * 验证结果封装
 * 包含违规项、警告项和验证结果详情
 */

import type { Violation, Warning, PackageRule, ValidationResult } from '../types/index.js';

/**
 * 创建验证结果
 */
export function createValidationResult(
  violations: Violation[],
  warnings: Warning[],
  applicableRules: PackageRule[]
): ValidationResult {
  return {
    valid: violations.filter(v => v.severity === 'error').length === 0,
    violations,
    warnings,
    applicableRules,
    timestamp: new Date()
  };
}

/**
 * 创建违规项
 */
export function createViolation(
  type: Violation['type'],
  message: string,
  involvedConsumables: string[],
  severity: Violation['severity'] = 'error',
  ruleId?: string
): Violation {
  return {
    type,
    message,
    involvedConsumables,
    severity,
    ruleId
  };
}

/**
 * 创建警告项
 */
export function createWarning(
  type: Warning['type'],
  message: string,
  suggestedAction?: string
): Warning {
  return {
    type,
    message,
    suggestedAction
  };
}