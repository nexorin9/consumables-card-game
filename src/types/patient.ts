/**
 * 患者上下文类型定义
 */

/**
 * 患者上下文信息
 */
export interface PatientContext {
  /** 患者 ID（脱敏） */
  patientId: string;
  /** 主要诊断编码 */
  diagnosisCode: string;
  /** 主要诊断名称 */
  diagnosisName: string;
  /** 手术类型（如需手术） */
  surgeryType?: string;
  /** 所在科室 */
  department: string;
  /** 年龄 */
  age: number;
  /** 性别 */
  gender: '男' | '女';
  /** 医保类型 */
  insuranceType: '城镇职工' | '城乡居民' | '自费' | '其他';
  /** 过敏史（可选） */
  allergyHistory?: string[];
  /** 既往史（可选） */
  pastHistory?: string[];
  /** 当前用药（可选） */
  currentMedications?: string[];
  /** 特殊情况说明 */
  specialNote?: string;
}

/**
 * 患者生成器配置
 */
export interface PatientGeneratorConfig {
  /** 科室列表 */
  departments: string[];
  /** 诊断列表 */
  diagnoses: Array<{
    code: string;
    name: string;
    commonSurgeries: string[];
  }>;
}