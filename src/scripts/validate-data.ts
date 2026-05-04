#!/usr/bin/env npx tsx
/**
 * 数据验证脚本
 * 验证 consumables.json, package-rules.json, patients.json 的 JSON Schema 合法性
 */

import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

interface ValidationResult {
  file: string;
  valid: boolean;
  error?: string;
  itemCount?: number;
}

// JSON Schema 定义
interface ConsumableSchema {
  id: string;
  name: string;
  specification: string;
  insuranceCategory: string;
  insuranceCategoryName: string;
  unitPrice: number;
  unit: string;
  usageLimit?: string;
  applicableSurgeries: string[];
  applicableDepartments: string[];
  isHighValue: boolean;
  remark?: string;
}

interface PackageRulesSchema {
  allowedCombinations: {
    id: string;
    name: string;
    description: string;
    allowedConsumableIds: string[];
    applicableSurgery: string;
    applicableDepartment: string;
    minQuantity: number;
    maxQuantity: number;
    priority: number;
  }[];
  mutualExclusions: {
    id: string;
    groupName: string;
    description: string;
    consumableIds: string[];
    reason: string;
    isExclusive: boolean;
    applicableContext: string;
  }[];
  dosageLimits: {
    id: string;
    consumableId: string;
    consumableName: string;
    maxSingleDose: number;
    unit: string;
    maxDailyDose: number;
    reason: string;
    applicablePatientType: string;
  }[];
  insuranceIndications: {
    diagnosisCode: string;
    diagnosisName: string;
    allowedConsumableIds: string[];
  }[];
}

interface PatientSchema {
  patientId: string;
  diagnosisCode: string;
  diagnosisName: string;
  surgeryType?: string;
  department: string;
  age: number;
  gender: string;
  insuranceType?: string;
  allergyHistory?: string[];
  pastHistory?: string[];
  specialNote?: string;
  currentMedications?: string[];
}

function validateConsumables(data: unknown): ValidationResult {
  if (!Array.isArray(data)) {
    return { file: 'consumables.json', valid: false, error: '应为数组' };
  }

  const requiredFields = ['id', 'name', 'specification', 'insuranceCategory', 'unitPrice', 'unit', 'applicableDepartments'];
  const validCategories = ['甲类', '乙类', '丙类', '自费'];

  for (let i = 0; i < data.length; i++) {
    const item = data[i] as Record<string, unknown>;

    // 检查必填字段
    for (const field of requiredFields) {
      if (!(field in item)) {
        return { file: 'consumables.json', valid: false, error: `[${i}] 缺少必填字段: ${field}` };
      }
    }

    // 检查数据类型
    if (typeof item.id !== 'string' || !item.id.startsWith('C')) {
      return { file: 'consumables.json', valid: false, error: `[${i}] id 应为 C 开头字符串` };
    }
    if (typeof item.name !== 'string' || item.name.length === 0) {
      return { file: 'consumables.json', valid: false, error: `[${i}] name 应为非空字符串` };
    }
    if (typeof item.unitPrice !== 'number' || item.unitPrice < 0) {
      return { file: 'consumables.json', valid: false, error: `[${i}] unitPrice 应为非负数字` };
    }
    if (!Array.isArray(item.applicableDepartments) || item.applicableDepartments.length === 0) {
      return { file: 'consumables.json', valid: false, error: `[${i}] applicableDepartments 应为非空数组` };
    }

    // 检查医保分类
    if (!validCategories.includes(item.insuranceCategory as string)) {
      return { file: 'consumables.json', valid: false, error: `[${i}] insuranceCategory 应为甲类/乙类/丙类/自费之一` };
    }

    // 检查 isHighValue 为布尔值
    if (typeof item.isHighValue !== 'boolean') {
      return { file: 'consumables.json', valid: false, error: `[${i}] isHighValue 应为布尔值` };
    }
  }

  // 检查 ID 唯一性
  const ids = data.map((item: unknown) => (item as Record<string, unknown>).id);
  const uniqueIds = new Set(ids);
  if (ids.length !== uniqueIds.size) {
    return { file: 'consumables.json', valid: false, error: '存在重复的 id' };
  }

  return { file: 'consumables.json', valid: true, itemCount: data.length };
}

function validatePackageRules(data: unknown): ValidationResult {
  if (!data || typeof data !== 'object') {
    return { file: 'package-rules.json', valid: false, error: '应为对象' };
  }

  const rules = data as Record<string, unknown>;

  // 检查必填字段
  if (!Array.isArray(rules.allowedCombinations)) {
    return { file: 'package-rules.json', valid: false, error: '缺少 allowedCombinations 数组' };
  }
  if (!Array.isArray(rules.mutualExclusions)) {
    return { file: 'package-rules.json', valid: false, error: '缺少 mutualExclusions 数组' };
  }
  if (!Array.isArray(rules.dosageLimits)) {
    return { file: 'package-rules.json', valid: false, error: '缺少 dosageLimits 数组' };
  }
  if (!Array.isArray(rules.insuranceIndications)) {
    return { file: 'package-rules.json', valid: false, error: '缺少 insuranceIndications 数组' };
  }

  // 验证 allowedCombinations
  for (let i = 0; i < rules.allowedCombinations.length; i++) {
    const ac = rules.allowedCombinations[i] as Record<string, unknown>;
    if (!ac.id || !ac.name || !Array.isArray(ac.allowedConsumableIds)) {
      return { file: 'package-rules.json', valid: false, error: `[allowedCombinations[${i}]] 格式错误` };
    }
    if (typeof ac.minQuantity !== 'number' || typeof ac.maxQuantity !== 'number') {
      return { file: 'package-rules.json', valid: false, error: `[allowedCombinations[${i}]] minQuantity/maxQuantity 应为数字` };
    }
    if (ac.minQuantity > ac.maxQuantity) {
      return { file: 'package-rules.json', valid: false, error: `[allowedCombinations[${i}]] minQuantity 不应大于 maxQuantity` };
    }
  }

  // 验证 mutualExclusions
  for (let i = 0; i < rules.mutualExclusions.length; i++) {
    const me = rules.mutualExclusions[i] as Record<string, unknown>;
    if (!me.id || !me.groupName || !Array.isArray(me.consumableIds)) {
      return { file: 'package-rules.json', valid: false, error: `[mutualExclusions[${i}]] 格式错误` };
    }
    if (me.consumableIds.length < 2) {
      return { file: 'package-rules.json', valid: false, error: `[mutualExclusions[${i}]] consumableIds 至少需要 2 个元素` };
    }
  }

  // 验证 dosageLimits
  for (let i = 0; i < rules.dosageLimits.length; i++) {
    const dl = rules.dosageLimits[i] as Record<string, unknown>;
    if (!dl.id || !dl.consumableId || typeof dl.maxSingleDose !== 'number' || typeof dl.maxDailyDose !== 'number') {
      return { file: 'package-rules.json', valid: false, error: `[dosageLimits[${i}]] 格式错误` };
    }
    if (dl.maxSingleDose > dl.maxDailyDose) {
      return { file: 'package-rules.json', valid: false, error: `[dosageLimits[${i}]] maxSingleDose 不应大于 maxDailyDose` };
    }
  }

  const totalRules = rules.allowedCombinations.length + rules.mutualExclusions.length + rules.dosageLimits.length;
  return {
    file: 'package-rules.json',
    valid: true,
    itemCount: totalRules
  };
}

function validatePatients(data: unknown): ValidationResult {
  if (!Array.isArray(data)) {
    return { file: 'patients.json', valid: false, error: '应为数组' };
  }

  const requiredFields = ['patientId', 'diagnosisCode', 'diagnosisName', 'department', 'age', 'gender'];
  const validGenders = ['男', '女'];
  const validSurgeryTypes = ['PCI', '髋关节置换术', '膝关节置换术', '血液透析', '白内障超声乳化术+人工晶体植入术',
    '腹腔镜胆囊切除术', '取栓术', '胸腔镜左上肺叶切除术', '腹腔镜横结肠癌根治术', '肱骨骨折切开复位内固定术',
    '输尿管镜碎石术', '择期PCI', '二次剖宫产术', '颅脑手术', '眼科手术', '骨折内固定术'];

  for (let i = 0; i < data.length; i++) {
    const item = data[i] as Record<string, unknown>;

    // 检查必填字段
    for (const field of requiredFields) {
      if (!(field in item)) {
        return { file: 'patients.json', valid: false, error: `[${i}] 缺少必填字段: ${field}` };
      }
    }

    // 检查数据类型
    if (typeof item.patientId !== 'string' || !item.patientId.startsWith('P')) {
      return { file: 'patients.json', valid: false, error: `[${i}] patientId 应为 P 开头字符串` };
    }
    if (typeof item.diagnosisCode !== 'string' || !item.diagnosisCode.match(/^[A-Z]\d{2}\.\d{3}$/)) {
      return { file: 'patients.json', valid: false, error: `[${i}] diagnosisCode 应为 ICD-10 格式 (如 I21.900)` };
    }
    if (typeof item.age !== 'number' || item.age < 0 || item.age > 120) {
      return { file: 'patients.json', valid: false, error: `[${i}] age 应为 0-120 之间的数字` };
    }
    if (!validGenders.includes(item.gender as string)) {
      return { file: 'patients.json', valid: false, error: `[${i}] gender 应为 男 或 女` };
    }

    // 检查可选字段格式
    if (item.allergyHistory && !Array.isArray(item.allergyHistory)) {
      return { file: 'patients.json', valid: false, error: `[${i}] allergyHistory 应为数组` };
    }
    if (item.pastHistory && !Array.isArray(item.pastHistory)) {
      return { file: 'patients.json', valid: false, error: `[${i}] pastHistory 应为数组` };
    }
  }

  // 检查 ID 唯一性
  const ids = data.map((item: unknown) => (item as Record<string, unknown>).patientId);
  const uniqueIds = new Set(ids);
  if (ids.length !== uniqueIds.size) {
    return { file: 'patients.json', valid: false, error: '存在重复的 patientId' };
  }

  return { file: 'patients.json', valid: true, itemCount: data.length };
}

function loadJsonFile(filename: string): unknown {
  const filepath = join(__dirname, '..', '..', 'data', filename);
  const content = readFileSync(filepath, 'utf-8');
  return JSON.parse(content);
}

function main() {
  console.log('='.repeat(50));
  console.log('耗材套包卡组谜题器 - 数据验证脚本');
  console.log('='.repeat(50));
  console.log();

  const results: ValidationResult[] = [];

  // 验证 consumables.json
  try {
    const consumables = loadJsonFile('consumables.json');
    results.push(validateConsumables(consumables));
  } catch (e) {
    results.push({ file: 'consumables.json', valid: false, error: (e as Error).message });
  }

  // 验证 package-rules.json
  try {
    const packageRules = loadJsonFile('package-rules.json');
    results.push(validatePackageRules(packageRules));
  } catch (e) {
    results.push({ file: 'package-rules.json', valid: false, error: (e as Error).message });
  }

  // 验证 patients.json
  try {
    const patients = loadJsonFile('patients.json');
    results.push(validatePatients(patients));
  } catch (e) {
    results.push({ file: 'patients.json', valid: false, error: (e as Error).message });
  }

  // 输出结果
  let allValid = true;
  for (const result of results) {
    if (result.valid) {
      console.log(`✅ ${result.file}: 验证通过 (${result.itemCount} 条记录)`);
    } else {
      console.log(`❌ ${result.file}: 验证失败 - ${result.error}`);
      allValid = false;
    }
  }

  console.log();
  console.log('='.repeat(50));

  if (allValid) {
    console.log('✅ 所有数据文件验证通过!');
    process.exit(0);
  } else {
    console.log('❌ 数据验证失败，请检查上述错误');
    process.exit(1);
  }
}

main();