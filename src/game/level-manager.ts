/**
 * 关卡管理系统
 * 管理游戏关卡的加载、验证、完成条件和解锁逻辑
 */

import type { PatientContext } from '../types/patient.js';
import type { Card } from './card.js';
import type { ValidationResult } from '../types/consumable.js';
import * as fs from 'fs';
import * as path from 'path';

// Resolve data directory relative to project root (not bundled dir)
function getDataPath(fileName: string): string {
  const projectRoot = process.cwd();
  return path.join(projectRoot, 'data', fileName);
}

export interface LevelTargetPackage {
  /** 规则ID */
  ruleId: string;
  /** 套包名称 */
  name: string;
  /** 套包描述 */
  description: string;
  /** 必须包含的耗材ID列表 */
  requiredConsumableIds: string[];
  /** 可选的耗材ID列表 */
  optionalConsumableIds: string[];
  /** 最小数量要求 */
  minQuantity: number;
  /** 最大数量限制 */
  maxQuantity: number;
}

export interface LevelPatientContext {
  /** 诊断编码 */
  diagnosisCode: string;
  /** 诊断名称 */
  diagnosisName: string;
  /** 手术类型 */
  surgeryType?: string;
  /** 科室 */
  department: string;
  /** 年龄 */
  age: number;
  /** 性别 */
  gender: string;
  /** 医保类型 */
  insuranceType: string;
  /** 过敏史 */
  allergyHistory?: string[];
  /** 既往史 */
  pastHistory?: string[];
  /** 特殊备注 */
  specialNote?: string;
  /** 当前用药 */
  currentMedications?: string[];
}

export interface LevelConfig {
  /** 关卡ID */
  levelId: number;
  /** 关卡名称 */
  name: string;
  /** 关卡描述 */
  description: string;
  /** 患者上下文列表 */
  patientContexts: LevelPatientContext[];
  /** 可用卡池（耗材ID列表） */
  availableCardPool: string[];
  /** 目标套包 */
  targetPackage: LevelTargetPackage;
  /** 提示文本 */
  hintText: string;
  /** 难度等级 */
  difficulty: '简单' | '中等' | '困难' | '极难';
  /** 是否已解锁 */
  unlocked: boolean;
  /** 星级阈值 [一星, 二星, 三星] */
  starsThreshold: [number, number, number];
}

export interface LevelResult {
  /** 是否通关 */
  passed: boolean;
  /** 获得的星星数 (0-3) */
  stars: number;
  /** 得分 */
  score: number;
  /** 正确匹配的耗材 */
  matchedConsumables: string[];
  /** 缺失的必需耗材 */
  missingRequired: string[];
  /** 违规的耗材（如有） */
  violations: string[];
  /** 是否触发互斥 */
  triggeredMutualExclusion: boolean;
  /** 是否超出剂量限制 */
  exceededDosageLimit: boolean;
}

/**
 * 关卡管理器
 */
export class LevelManager {
  private levels: LevelConfig[] = [];
  private currentLevelId: number = 0;
  private unlockedLevelIds: Set<number> = new Set([1]); // Level 1 is always unlocked

  constructor() {
    this.loadLevels();
  }

  /**
   * 加载关卡数据
   */
  loadLevels(): void {
    try {
      const levelsPath = getDataPath('levels.json');
      const levelsData = fs.readFileSync(levelsPath, 'utf-8');
      this.levels = JSON.parse(levelsData) as LevelConfig[];
      this.updateUnlockedLevels();
    } catch (error) {
      console.warn(`Failed to load levels.json: ${error}`);
      this.levels = [];
    }
  }

  /**
   * 更新已解锁关卡
   */
  private updateUnlockedLevels(): void {
    this.unlockedLevelIds.clear();
    this.unlockedLevelIds.add(1); // Always unlock level 1
    for (const level of this.levels) {
      if (level.unlocked) {
        this.unlockedLevelIds.add(level.levelId);
      }
    }
  }

  /**
   * 获取所有关卡
   */
  getAllLevels(): LevelConfig[] {
    return [...this.levels];
  }

  /**
   * 获取已解锁的关卡
   */
  getUnlockedLevels(): LevelConfig[] {
    return this.levels.filter(level => this.unlockedLevelIds.has(level.levelId));
  }

  /**
   * 获取指定关卡
   */
  getLevel(levelId: number): LevelConfig | undefined {
    return this.levels.find(level => level.levelId === levelId);
  }

  /**
   * 获取当前关卡
   */
  getCurrentLevel(): LevelConfig | undefined {
    return this.getLevel(this.currentLevelId);
  }

  /**
   * 设置当前关卡
   */
  setCurrentLevel(levelId: number): boolean {
    const level = this.getLevel(levelId);
    if (level && this.unlockedLevelIds.has(levelId)) {
      this.currentLevelId = levelId;
      return true;
    }
    return false;
  }

  /**
   * 检查关卡是否已解锁
   */
  isLevelUnlocked(levelId: number): boolean {
    return this.unlockedLevelIds.has(levelId);
  }

  /**
   * 解锁下一个关卡
   */
  unlockNextLevel(currentLevelId: number): boolean {
    const nextLevelId = currentLevelId + 1;
    const nextLevel = this.getLevel(nextLevelId);
    if (nextLevel) {
      nextLevel.unlocked = true;
      this.unlockedLevelIds.add(nextLevelId);
      return true;
    }
    return false;
  }

  /**
   * 解锁指定关卡
   */
  unlockLevel(levelId: number): boolean {
    const level = this.getLevel(levelId);
    if (level) {
      level.unlocked = true;
      this.unlockedLevelIds.add(levelId);
      return true;
    }
    return false;
  }

  /**
   * 验证关卡完成条件
   */
  checkLevelCompletion(
    playedCards: Card[],
    patientCtx: PatientContext,
    validationResult: ValidationResult
  ): LevelResult {
    const currentLevel = this.getCurrentLevel();
    if (!currentLevel) {
      return this.createFailedResult('未找到当前关卡');
    }

    const target = currentLevel.targetPackage;
    const playedConsumableIds = playedCards.map(card => card.consumableId);

    // Check required consumables
    const matchedRequired = target.requiredConsumableIds.filter(
      id => playedConsumableIds.includes(id)
    );
    const missingRequired = target.requiredConsumableIds.filter(
      id => !playedConsumableIds.includes(id)
    );

    // Check violations
    const violationIds = validationResult.violations
      .filter(v => v.severity === 'error')
      .flatMap(v => v.involvedConsumables);

    // Check mutual exclusion triggered
    const triggeredMutualExclusion = validationResult.violations.some(
      v => v.type === 'mutual_exclusion'
    );

    // Check dosage limit exceeded
    const exceededDosageLimit = validationResult.violations.some(
      v => v.type === 'dosage_overflow'
    );

    // Calculate score
    let score = 0;
    if (matchedRequired.length === target.requiredConsumableIds.length) {
      score += 20; // All required matched
    }

    // Bonus for optional consumables from target package
    const matchedOptional = playedConsumableIds.filter(
      id => target.optionalConsumableIds.includes(id)
    ).length;
    score += matchedOptional * 5;

    // Penalty for violations
    score -= validationResult.violations.filter(v => v.severity === 'error').length * 10;

    // Calculate stars
    let stars = 0;
    if (missingRequired.length === 0 && violationIds.length === 0) {
      // Perfect: all required matched, no violations
      stars = 3;
      if (score >= currentLevel.starsThreshold[2]) {
        stars = 3;
      } else if (score >= currentLevel.starsThreshold[1]) {
        stars = 2;
      } else {
        stars = 1;
      }
    } else if (missingRequired.length <= 2 && violationIds.length === 0) {
      // Passed but incomplete
      stars = 1;
    } else {
      // Failed
      stars = 0;
    }

    const passed = missingRequired.length === 0 && !triggeredMutualExclusion && !exceededDosageLimit;

    return {
      passed,
      stars,
      score: Math.max(0, score),
      matchedConsumables: matchedRequired,
      missingRequired,
      violations: violationIds,
      triggeredMutualExclusion,
      exceededDosageLimit
    };
  }

  /**
   * 根据得分获取星星数
   */
  getStarsForScore(score: number): number {
    const currentLevel = this.getCurrentLevel();
    if (!currentLevel) return 0;

    const [oneStar, twoStar, threeStar] = currentLevel.starsThreshold;
    if (score >= threeStar) return 3;
    if (score >= twoStar) return 2;
    if (score >= oneStar) return 1;
    return 0;
  }

  /**
   * 获取下一关卡
   */
  getNextLevel(): LevelConfig | undefined {
    return this.getLevel(this.currentLevelId + 1);
  }

  /**
   * 检查是否有下一关卡
   */
  hasNextLevel(): boolean {
    return this.getLevel(this.currentLevelId + 1) !== undefined;
  }

  /**
   * 创建失败的关卡结果
   */
  private createFailedResult(reason: string): LevelResult {
    return {
      passed: false,
      stars: 0,
      score: 0,
      matchedConsumables: [],
      missingRequired: [],
      violations: [],
      triggeredMutualExclusion: false,
      exceededDosageLimit: false
    };
  }

  /**
   * 重置关卡进度
   */
  resetProgress(): void {
    this.currentLevelId = 0;
    this.unlockedLevelIds.clear();
    this.unlockedLevelIds.add(1); // Only level 1 is unlocked
    for (const level of this.levels) {
      level.unlocked = level.levelId === 1;
    }
  }

  /**
   * 获取关卡总数
   */
  getTotalLevels(): number {
    return this.levels.length;
  }

  /**
   * 获取已通过的关卡数
   */
  getCompletedLevelsCount(): number {
    return this.levels.filter(level => level.unlocked && level.levelId !== 1).length;
  }
}

/**
 * 创建关卡管理器实例
 */
export function createLevelManager(): LevelManager {
  return new LevelManager();
}