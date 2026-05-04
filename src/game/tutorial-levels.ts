/**
 * 教学模式关卡配置
 * 定义 3 个教学关卡配置，每个关卡有预设规则和提示
 */

import type { PatientContext, PackageRule } from '../types/index.js';

/**
 * 教学关卡配置接口
 */
export interface TutorialLevelConfig {
  /** 关卡 ID */
  id: number;
  /** 关卡名称 */
  name: string;
  /** 关卡描述 */
  description: string;
  /** 规则说明标题 */
  ruleTitle: string;
  /** 规则说明内容 */
  ruleContent: string;
  /** 患者上下文 */
  patientContext: Omit<PatientContext, 'patientId'>;
  /** 可用耗材 ID 列表 */
  availableConsumableIds: string[];
  /** 正确答案（必须选择的耗材 ID） */
  correctAnswers: string[];
  /** 提示文本 */
  hintText: string;
  /** 规则类型 */
  ruleType: 'allowed_combination' | 'mutual_exclusion' | 'dosage_limit';
  /** 关联的规则 ID（用于 LLM 解释） */
  relatedRuleId?: string;
}

/**
 * 教学关卡1：允许组合
 * 介绍基础出牌 - 选择属于同一套包的耗材
 */
export const TUTORIAL_LEVEL_1: TutorialLevelConfig = {
  id: 1,
  name: '教学关卡 1：允许组合',
  description: '学习如何识别属于同一套包的耗材组合',
  ruleTitle: '允许组合规则',
  ruleContent: `某些耗材可以同时使用，它们属于同一个"套包"。

例如：PCI介入手术需要支架+球囊+造影导管。

╔═══════════════════════════════════════════╗
║ PCI介入手术套包允许以下耗材同时使用：     ║
║ • 冠状动脉支架（C001）                    ║
║ • 球囊扩张导管（C015）                    ║
║ • 猪尾型导管（C017）                      ║
╚═══════════════════════════════════════════╝`,
  patientContext: {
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
  availableConsumableIds: ['C001', 'C002', 'C007', 'C015', 'C017'],
  correctAnswers: ['C001', 'C015', 'C017'],
  hintText: '提示：选择 C001、C015、C017 中的2种或以上，它们属于PCI套包',
  ruleType: 'allowed_combination',
  relatedRuleId: 'AC001'
};

/**
 * 教学关卡2：互斥检测
 * 介绍互斥卡识别 - 识别不能同时使用的耗材
 */
export const TUTORIAL_LEVEL_2: TutorialLevelConfig = {
  id: 2,
  name: '教学关卡 2：互斥规则',
  description: '学习如何识别互相排斥的耗材',
  ruleTitle: '互斥检测规则',
  ruleContent: `某些耗材不能同时使用，它们互相"互斥"。

例如：普通支架和药物洗脱支架不能同时使用。

╔═══════════════════════════════════════════╗
║ 以下耗材互斥：                           ║
║ • C001(普通支架) vs C002(药物洗脱支架)    ║
║ • C005(髋关节假体) vs C006(膝关节假体)    ║
║ • C009(透析器) vs C010(滤过器)            ║
╚═══════════════════════════════════════════╝`,
  patientContext: {
    diagnosisCode: 'I21.900',
    diagnosisName: '急性前壁心肌梗死',
    surgeryType: 'PCI',
    department: '心内科',
    age: 58,
    gender: '男',
    insuranceType: '城镇职工',
    pastHistory: ['高血压病史5年']
  },
  availableConsumableIds: ['C001', 'C002', 'C007', 'C008', 'C015'],
  correctAnswers: ['C001', 'C002'],
  hintText: '提示：互斥的耗材是同类型产品 - C001(普通支架) 和 C002(药物洗脱支架) 都是支架，不能同时使用',
  ruleType: 'mutual_exclusion',
  relatedRuleId: 'ME001'
};

/**
 * 教学关卡3：剂量超限
 * 介绍剂量阈值 - 识别超出使用量的耗材
 */
export const TUTORIAL_LEVEL_3: TutorialLevelConfig = {
  id: 3,
  name: '教学关卡 3：剂量限制',
  description: '学习如何识别超出剂量限制的耗材使用',
  ruleTitle: '剂量限制规则',
  ruleContent: `部分耗材有最大使用剂量限制，不能超过阈值。

例如：一次性输液器单次最多5支，全天最多20支。

╔═══════════════════════════════════════════╗
║ 部分剂量限制：                           ║
║ • C007(输液器)：单次≤5支                 ║
║ • C008(注射器)：单次≤10支                ║
║ • C012(气管插管)：单次≤2根               ║
╚═══════════════════════════════════════════╝`,
  patientContext: {
    diagnosisCode: 'J18.900',
    diagnosisName: '重症肺炎',
    surgeryType: undefined,
    department: 'ICU',
    age: 65,
    gender: '男',
    insuranceType: '城镇职工',
    pastHistory: ['慢阻肺病史10年']
  },
  availableConsumableIds: ['C007', 'C008', 'C012', 'C017'],
  correctAnswers: [],
  hintText: '提示：判断以下使用是否合规：C007 单次使用 10 支是否超过限制？',
  ruleType: 'dosage_limit',
  relatedRuleId: 'DL001'
};

/**
 * 所有教学关卡列表
 */
export const TUTORIAL_LEVELS: TutorialLevelConfig[] = [
  TUTORIAL_LEVEL_1,
  TUTORIAL_LEVEL_2,
  TUTORIAL_LEVEL_3
];

/**
 * 获取指定关卡配置
 */
export function getTutorialLevel(levelId: number): TutorialLevelConfig | undefined {
  return TUTORIAL_LEVELS.find(level => level.id === levelId);
}

/**
 * 获取所有教学关卡
 */
export function getAllTutorialLevels(): TutorialLevelConfig[] {
  return [...TUTORIAL_LEVELS];
}

/**
 * 计算教学关卡完成状态
 */
export function checkTutorialAnswer(
  levelId: number,
  selectedIds: string[]
): { correct: boolean; feedback: string } {
  const level = getTutorialLevel(levelId);
  if (!level) {
    return { correct: false, feedback: '未找到该教学关卡' };
  }

  switch (level.ruleType) {
    case 'allowed_combination':
      // For allowed combination: selected must contain at least 2 correct answers
      return checkAllowedCombination(level, selectedIds);

    case 'mutual_exclusion':
      // For mutual exclusion: selected must contain BOTH mutually exclusive items
      return checkMutualExclusion(level, selectedIds);

    case 'dosage_limit':
      // For dosage limit: it's a true/false question
      return checkDosageLimit(level, selectedIds);

    default:
      return { correct: false, feedback: '未知规则类型' };
  }
}

/**
 * 检查允许组合答案
 */
function checkAllowedCombination(
  level: TutorialLevelConfig,
  selectedIds: string[]
): { correct: boolean; feedback: string } {
  const correctCount = selectedIds.filter(id => level.correctAnswers.includes(id)).length;

  if (correctCount >= 2 && selectedIds.every(id => level.availableConsumableIds.includes(id))) {
    return {
      correct: true,
      feedback: '正确！你选择了允许组合的耗材。'
    };
  }

  return {
    correct: false,
    feedback: `不完全正确。PCI套包允许C001、C015、C017同时使用。`
  };
}

/**
 * 检查互斥检测答案
 */
function checkMutualExclusion(
  level: TutorialLevelConfig,
  selectedIds: string[]
): { correct: boolean; feedback: string } {
  // The correct answer is B: C001 + C002 (both exclusive items selected)
  const hasBothExclusive = level.correctAnswers.every(id => selectedIds.includes(id));

  if (hasBothExclusive && selectedIds.length === 2) {
    return {
      correct: true,
      feedback: '正确！C001和C002都是支架，不能同时使用。'
    };
  }

  return {
    correct: false,
    feedback: '错误。答案是B：C001和C002都是支架，互斥。'
  };
}

/**
 * 检查剂量限制答案
 */
function checkDosageLimit(
  level: TutorialLevelConfig,
  selectedIds: string[]
): { correct: boolean; feedback: string } {
  // For dosage limit, the answer is "no" (不合规) because 10 > 5
  // We encode this as selecting "不合规" option
  const isNo = selectedIds.includes('no');

  if (isNo) {
    return {
      correct: true,
      feedback: '正确！10支超过单次最大剂量5支，不合规。'
    };
  }

  return {
    correct: false,
    feedback: '错误。10支 > 5支（单次最大剂量），不合规。'
  };
}

/**
 * 为教学关卡生成 LLM 规则解释
 */
export async function generateTutorialRuleExplanation(
  level: TutorialLevelConfig,
  rule: PackageRule | undefined,
  llmGenerator: { generateRuleExplanation: (rule: PackageRule) => Promise<string> }
): Promise<string> {
  if (!rule) {
    return level.ruleContent;
  }

  try {
    return await llmGenerator.generateRuleExplanation(rule);
  } catch (error) {
    console.warn(`LLM explanation failed for level ${level.id}: ${error}`);
    return level.ruleContent;
  }
}