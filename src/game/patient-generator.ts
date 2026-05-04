/**
 * 患者生成器
 * 从预设库随机抽取患者上下文，用于游戏
 */

import type { PatientContext } from '../types/patient.js';
import type { Card } from './card.js';
import type { Consumable, ValidationResult } from '../types/consumable.js';
import type { RuleEngine } from '../engine/rule-engine.js';

export interface PatientGeneratorOptions {
  /** 科室过滤（可选） */
  department?: string;
  /** 诊断类型过滤（可选） */
  diagnosisType?: string;
  /** 是否仅选择有手术的患者 */
  withSurgeryOnly?: boolean;
}

/**
 * 患者上下文管理器
 * 管理患者数据，提供随机选择和上下文过滤功能
 */
export class PatientGenerator {
  private patients: PatientContext[] = [];
  private usedPatientIds: Set<string> = new Set();
  private currentPatient: PatientContext | null = null;

  constructor(patients: PatientContext[] = []) {
    if (patients.length > 0) {
      this.patients = patients;
    }
  }

  /**
   * 加载患者数据
   */
  loadPatients(patients: PatientContext[]): void {
    this.patients = patients;
    this.resetUsedHistory();
  }

  /**
   * 重置已使用历史
   */
  resetUsedHistory(): void {
    this.usedPatientIds.clear();
    this.currentPatient = null;
  }

  /**
   * 获取随机患者上下文
   */
  getRandomPatient(options?: PatientGeneratorOptions): PatientContext | null {
    let available = [...this.patients];

    // 应用过滤器
    if (options?.department) {
      available = available.filter(p => p.department === options.department);
    }

    if (options?.withSurgeryOnly) {
      available = available.filter(p => p.surgeryType != null && p.surgeryType !== '');
    }

    // 排除已使用过的患者
    available = available.filter(p => !this.usedPatientIds.has(p.patientId));

    if (available.length === 0) {
      // 如果所有患者都用过了，重置历史
      this.resetUsedHistory();
      available = [...this.patients];
      if (options?.withSurgeryOnly) {
        available = available.filter(p => p.surgeryType != null && p.surgeryType !== '');
      }
    }

    // 随机选择
    const index = Math.floor(Math.random() * available.length);
    const patient = available[index];

    if (patient) {
      this.currentPatient = patient;
      this.usedPatientIds.add(patient.patientId);
    }

    return patient;
  }

  /**
   * 获取指定科室的患者
   */
  getPatientByDepartment(department: string): PatientContext | null {
    const available = this.patients.filter(
      p => p.department === department && !this.usedPatientIds.has(p.patientId)
    );

    if (available.length === 0) {
      return null;
    }

    const index = Math.floor(Math.random() * available.length);
    const patient = available[index];
    this.currentPatient = patient;
    this.usedPatientIds.add(patient.patientId);
    return patient;
  }

  /**
   * 获取当前患者上下文
   */
  getCurrentPatient(): PatientContext | null {
    return this.currentPatient;
  }

  /**
   * 获取所有已加载的患者
   */
  getAllPatients(): PatientContext[] {
    return [...this.patients];
  }

  /**
   * 获取可用患者数量
   */
  getAvailableCount(): number {
    return this.patients.filter(p => !this.usedPatientIds.has(p.patientId)).length;
  }

  /**
   * 按科室分组获取患者列表
   */
  getPatientsByDepartment(): Map<string, PatientContext[]> {
    const grouped = new Map<string, PatientContext[]>();
    for (const patient of this.patients) {
      const list = grouped.get(patient.department) || [];
      list.push(patient);
      grouped.set(patient.department, list);
    }
    return grouped;
  }

  /**
   * 获取所有科室列表
   */
  getDepartments(): string[] {
    const departments = new Set<string>();
    for (const patient of this.patients) {
      departments.add(patient.department);
    }
    return Array.from(departments);
  }

  /**
   * 根据患者上下文过滤手牌中合法的卡
   * 返回在当前患者上下文中可以使用的卡
   */
  getContextualValidCards(
    hand: Card[],
    patientContext: PatientContext,
    ruleEngine?: RuleEngine
  ): Card[] {
    return hand.filter(card => {
      // 1. 检查手术类型限制
      if (patientContext.surgeryType && card.applicableSurgeries && card.applicableSurgeries.length > 0) {
        const surgeryMatch = card.applicableSurgeries.some(surgery =>
          surgery.toLowerCase().includes(patientContext.surgeryType!.toLowerCase()) ||
          patientContext.surgeryType!.toLowerCase().includes(surgery.toLowerCase())
        );
        if (!surgeryMatch) {
          return false;
        }
      }
      return true;
    });
  }

  /**
   * 根据患者上下文过滤手牌中不合法的卡
   * 返回在当前患者上下文中不可以使用的卡
   */
  getContextualInvalidCards(
    hand: Card[],
    patientContext: PatientContext
  ): Card[] {
    return hand.filter(card => {
      // 检查手术类型限制
      if (patientContext.surgeryType && card.applicableSurgeries && card.applicableSurgeries.length > 0) {
        const surgeryMatch = card.applicableSurgeries.some(surgery =>
          surgery.toLowerCase().includes(patientContext.surgeryType!.toLowerCase()) ||
          patientContext.surgeryType!.toLowerCase().includes(surgery.toLowerCase())
        );
        if (!surgeryMatch) {
          return true;
        }
      }
      return false;
    });
  }

  /**
   * 获取患者上下文的简短描述
   */
  getPatientSummary(patient: PatientContext): string {
    const parts: string[] = [];

    parts.push(`${patient.diagnosisName}`);
    if (patient.surgeryType) {
      parts.push(`[${patient.surgeryType}]`);
    }
    parts.push(`${patient.department}`);
    parts.push(`${patient.age}岁${patient.gender}`);

    return parts.join(' ');
  }

  /**
   * 获取患者的风险提示
   */
  getPatientRiskHints(patient: PatientContext): string[] {
    const hints: string[] = [];

    if (patient.allergyHistory && patient.allergyHistory.length > 0) {
      hints.push(`过敏史: ${patient.allergyHistory.join(', ')}`);
    }

    if (patient.pastHistory && patient.pastHistory.length > 0) {
      hints.push(`既往史: ${patient.pastHistory.join(', ')}`);
    }

    if (patient.currentMedications && patient.currentMedications.length > 0) {
      hints.push(`当前用药: ${patient.currentMedications.join(', ')}`);
    }

    if (patient.specialNote) {
      hints.push(`特殊情况: ${patient.specialNote}`);
    }

    return hints;
  }
}

/**
 * 从患者数据文件创建患者生成器
 */
export async function createPatientGeneratorFromJson(
  patientsData: PatientContext[]
): Promise<PatientGenerator> {
  const generator = new PatientGenerator();
  generator.loadPatients(patientsData);
  return generator;
}

/**
 * 根据患者上下文生成提示文本
 */
export function generatePatientContextHint(patient: PatientContext): string {
  const lines: string[] = [];

  lines.push(`【患者信息】`);
  lines.push(`  诊断: ${patient.diagnosisName} (${patient.diagnosisCode})`);
  lines.push(`  科室: ${patient.department}`);
  lines.push(`  年龄/性别: ${patient.age}岁 / ${patient.gender}`);

  if (patient.surgeryType) {
    lines.push(`  手术: ${patient.surgeryType}`);
  }

  lines.push(`  医保: ${patient.insuranceType}`);

  if (patient.allergyHistory && patient.allergyHistory.length > 0) {
    lines.push(`  过敏史: ${patient.allergyHistory.join(', ')}`);
  }

  if (patient.pastHistory && patient.pastHistory.length > 0) {
    lines.push(`  既往史: ${patient.pastHistory.join(', ')}`);
  }

  if (patient.currentMedications && patient.currentMedications.length > 0) {
    lines.push(`  当前用药: ${patient.currentMedications.join(', ')}`);
  }

  if (patient.specialNote) {
    lines.push(`  备注: ${patient.specialNote}`);
  }

  return lines.join('\n');
}