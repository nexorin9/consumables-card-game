/**
 * 耗材基础类型定义
 * 包含耗材、套包规则、互斥关系、剂量限制等核心数据模型
 */

/**
 * 耗材基本信息
 */
export interface Consumable {
  /** 耗材唯一编码 */
  id: string;
  /** 耗材名称 */
  name: string;
  /** 规格型号 */
  specification: string;
  /** 医保分类编码 */
  insuranceCategory: string;
  /** 医保分类名称 */
  insuranceCategoryName: string;
  /** 单价（元） */
  unitPrice: number;
  /** 单位 */
  unit: string;
  /** 限用条件描述 */
  usageLimit?: string;
  /** 适用手术类型列表 */
  applicableSurgeries?: string[];
  /** 适用科室列表 */
  applicableDepartments?: string[];
  /** 是否高值耗材 */
  isHighValue: boolean;
  /** 备注 */
  remark?: string;
}

/**
 * 套包允许组合规则
 */
export interface PackageRule {
  /** 规则唯一标识 */
  id: string;
  /** 规则名称 */
  name: string;
  /** 规则描述 */
  description: string;
  /** 允许组合的耗材 ID 列表（至少包含2个） */
  allowedConsumableIds: string[];
  /** 适用手术类型 */
  applicableSurgery?: string;
  /** 适用科室 */
  applicableDepartment?: string;
  /** 最小数量要求 */
  minQuantity?: number;
  /** 最大数量限制 */
  maxQuantity?: number;
  /** 优先级（数值越大优先级越高） */
  priority: number;
}

/**
 * 互斥关系定义
 */
export interface MutualExclusion {
  /** 互斥唯一标识 */
  id: string;
  /** 互斥组名称 */
  groupName: string;
  /** 互斥描述 */
  description: string;
  /** 互斥的耗材 ID 列表 */
  consumableIds: string[];
  /** 互斥原因 */
  reason: string;
  /** 是否可以同时使用（true=互斥，false=无互斥） */
  isExclusive: boolean;
  /** 适用场景 */
  applicableContext?: string;
}

/**
 * 剂量限制定义
 */
export interface DosageLimit {
  /** 限制唯一标识 */
  id: string;
  /** 耗材 ID */
  consumableId: string;
  /** 耗材名称（冗余存储便于显示） */
  consumableName: string;
  /** 单次最大剂量 */
  maxSingleDose: number;
  /** 单位 */
  unit: string;
  /** 日最大剂量 */
  maxDailyDose: number;
  /** 累计最大剂量 */
  maxTotalDose?: number;
  /** 限制原因 */
  reason: string;
  /** 适用患者类型 */
  applicablePatientType?: string;
}

/**
 * 医保适应证限制
 */
export interface InsuranceIndication {
  /** 诊断编码 */
  diagnosisCode: string;
  /** 诊断名称 */
  diagnosisName: string;
  /** 允许使用的耗材 ID 列表 */
  allowedConsumableIds: string[];
  /** 限制说明 */
  restriction?: string;
}

/**
 * 验证违规项
 */
export interface Violation {
  /** 违规类型 */
  type: 'mutual_exclusion' | 'dosage_overflow' | 'indication_mismatch' | 'surgery_mismatch' | 'quantity_violation';
  /** 违规描述 */
  message: string;
  /** 涉及耗材 */
  involvedConsumables: string[];
  /** 严重程度 */
  severity: 'error' | 'warning';
  /** 违规规则 ID */
  ruleId?: string;
}

/**
 * 警告项
 */
export interface Warning {
  /** 警告类型 */
  type: 'hint' | 'suggestion' | 'info';
  /** 警告消息 */
  message: string;
  /** 建议操作 */
  suggestedAction?: string;
}

/**
 * 验证结果
 */
export interface ValidationResult {
  /** 是否通过验证 */
  valid: boolean;
  /** 违规项列表 */
  violations: Violation[];
  /** 警告项列表 */
  warnings: Warning[];
  /** 适用的套包规则 */
  applicableRules: PackageRule[];
  /** 验证时间戳 */
  timestamp: Date;
}