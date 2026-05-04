/**
 * 规则详情 TUI 页面
 * 玩家可在任意时刻查看当前关卡的完整规则说明
 * LLM 辅助生成图文规则解释
 */

import chalk from 'chalk';
import { PackageRule, MutualExclusion, DosageLimit } from '../types/consumable.js';
import { explanationGenerator } from '../llm/explanation-generator.js';

/**
 * 规则信息视图类
 */
export class RuleInfoView {
  private ruleEngineConfig: {
    allowedCombinations: PackageRule[];
    mutualExclusions: MutualExclusion[];
    dosageLimits: DosageLimit[];
  };

  constructor(
    allowedCombinations: PackageRule[],
    mutualExclusions: MutualExclusion[],
    dosageLimits: DosageLimit[]
  ) {
    this.ruleEngineConfig = {
      allowedCombinations,
      mutualExclusions,
      dosageLimits
    };
  }

  /**
   * 显示所有规则概览
   */
  async showAllRules(): Promise<void> {
    console.clear();
    console.log(this.renderTitle('耗材套包规则详解'));

    console.log(chalk.cyan('\n  ════════════════════════════════════════════════════════════'));
    console.log(chalk.bold.cyan('  📋 规则总览'));
    console.log(chalk.cyan('  ════════════════════════════════════════════════════════════\n'));

    console.log(chalk.green('  本游戏包含以下三类核心规则：'));
    console.log(chalk.white('  • 允许组合规则：哪些耗材可以同时使用'));
    console.log(chalk.white('  • 互斥规则：哪些耗材不可同时使用'));
    console.log(chalk.white('  • 剂量限制：耗材使用的数量上限\n'));

    console.log(chalk.dim('  按数字键选择查看详情，或按 Q 返回\n'));
  }

  /**
   * 显示允许组合规则
   */
  async showPackageRules(pkg?: PackageRule): Promise<void> {
    if (pkg) {
      await this.showSinglePackageRule(pkg);
    } else {
      await this.showAllPackageRules();
    }
  }

  /**
   * 显示单个套包规则
   */
  private async showSinglePackageRule(pkg: PackageRule): Promise<void> {
    console.clear();
    console.log(this.renderTitle(`套包规则: ${pkg.name}`));

    console.log(chalk.cyan('\n  ════════════════════════════════════════════════════════════\n'));

    console.log(chalk.green(`  规则名称：${pkg.name}`));
    console.log(chalk.white(`  规则描述：${pkg.description}`));
    console.log(chalk.white(`  适用手术：${pkg.applicableSurgery || '通用'}`));
    console.log(chalk.white(`  适用科室：${pkg.applicableDepartment || '通用'}`));
    console.log(chalk.white(`  最小数量：${pkg.minQuantity || 1}`));
    console.log(chalk.white(`  最大数量：${pkg.maxQuantity || '不限'}`));
    console.log(chalk.white(`  优先级：${pkg.priority}`));

    console.log(chalk.cyan('\n  ────────────────────────────────────────────────────────────\n'));
    console.log(chalk.yellow('  允许组合的耗材：'));

    for (const consumableId of pkg.allowedConsumableIds) {
      console.log(chalk.white(`    ✓ ${consumableId}`));
    }

    // Generate LLM explanation if available
    console.log(chalk.cyan('\n  ────────────────────────────────────────────────────────────\n'));
    console.log(chalk.cyan('  📝 LLM 规则解释：'));

    try {
      if (explanationGenerator.isConfigured()) {
        const explanation = await explanationGenerator.generateRuleExplanation(pkg);
        console.log(chalk.white(`    ${explanation}`));
      } else {
        console.log(chalk.dim('    （未配置 API key，使用预设解释）'));
        console.log(chalk.white(`    ${this.getPresetRuleExplanation(pkg)}`));
      }
    } catch (error) {
      console.log(chalk.white(`    ${this.getPresetRuleExplanation(pkg)}`));
    }

    console.log(chalk.dim('\n  按回车返回规则列表...\n'));
  }

  /**
   * 显示所有套包规则
   */
  private async showAllPackageRules(): Promise<void> {
    console.clear();
    console.log(this.renderTitle('允许组合规则'));

    const rules = this.ruleEngineConfig.allowedCombinations;

    console.log(chalk.cyan('\n  ════════════════════════════════════════════════════════════\n'));

    console.log(chalk.green(`  共 ${rules.length} 条套包允许组合规则：\n`));

    for (let i = 0; i < rules.length; i++) {
      const rule = rules[i];
      const surgery = rule.applicableSurgery || '通用';
      const dept = rule.applicableDepartment || '通用';

      console.log(chalk.white(`  【${i + 1}】 ${rule.name}`));
      console.log(chalk.dim(`      ${rule.description}`));
      console.log(chalk.dim(`      手术: ${surgery} | 科室: ${dept}`));
      console.log(chalk.dim(`      允许 ${rule.allowedConsumableIds.length} 种耗材`));
      console.log();
    }

    console.log(chalk.dim('\n  按数字键查看规则详情，或按 Q 返回...\n'));
  }

  /**
   * 显示互斥规则
   */
  async showMutualExclusionRules(rules?: MutualExclusion[]): Promise<void> {
    if (rules) {
      await this.showSingleMutualExclusion(rules[0]);
    } else {
      await this.showAllMutualExclusionRules();
    }
  }

  /**
   * 显示单个互斥规则
   */
  private async showSingleMutualExclusion(exclusion: MutualExclusion): Promise<void> {
    console.clear();
    console.log(this.renderTitle(`互斥规则: ${exclusion.groupName}`));

    console.log(chalk.cyan('\n  ════════════════════════════════════════════════════════════\n'));

    console.log(chalk.red(`  互斥组名称：${exclusion.groupName}`));
    console.log(chalk.white(`  互斥描述：${exclusion.description}`));
    console.log(chalk.white(`  互斥原因：${exclusion.reason}`));
    console.log(chalk.white(`  适用场景：${exclusion.applicableContext || '通用'}`));

    console.log(chalk.cyan('\n  ────────────────────────────────────────────────────────────\n'));
    console.log(chalk.red('  互斥的耗材组合：'));

    for (const consumableId of exclusion.consumableIds) {
      console.log(chalk.red(`    ✗ ${consumableId}`));
    }

    // Generate LLM explanation
    console.log(chalk.cyan('\n  ────────────────────────────────────────────────────────────\n'));
    console.log(chalk.cyan('  📝 LLM 规则解释：'));

    try {
      if (explanationGenerator.isConfigured()) {
        const explanation = await explanationGenerator.generateMutualExclusionExplanation(exclusion);
        console.log(chalk.white(`    ${explanation}`));
      } else {
        console.log(chalk.dim('    （未配置 API key，使用预设解释）'));
        console.log(chalk.white(`    ${this.getPresetMutualExclusionExplanation(exclusion)}`));
      }
    } catch (error) {
      console.log(chalk.white(`    ${this.getPresetMutualExclusionExplanation(exclusion)}`));
    }

    console.log(chalk.dim('\n  按回车返回规则列表...\n'));
  }

  /**
   * 显示所有互斥规则
   */
  private async showAllMutualExclusionRules(): Promise<void> {
    console.clear();
    console.log(this.renderTitle('互斥规则'));

    const rules = this.ruleEngineConfig.mutualExclusions;

    console.log(chalk.cyan('\n  ════════════════════════════════════════════════════════════\n'));

    console.log(chalk.red(`  共 ${rules.length} 条互斥规则：\n`));

    for (let i = 0; i < rules.length; i++) {
      const rule = rules[i];

      console.log(chalk.red(`  【${i + 1}】 ${rule.groupName}`));
      console.log(chalk.dim(`      ${rule.description}`));
      console.log(chalk.dim(`      原因：${rule.reason}`));
      console.log(chalk.dim(`      涉及 ${rule.consumableIds.length} 种耗材：${rule.consumableIds.join(', ')}`));
      console.log();
    }

    console.log(chalk.dim('\n  按数字键查看规则详情，或按 Q 返回...\n'));
  }

  /**
   * 显示剂量限制规则
   */
  async showDosageLimits(limits?: DosageLimit[]): Promise<void> {
    if (limits) {
      await this.showSingleDosageLimit(limits[0]);
    } else {
      await this.showAllDosageLimits();
    }
  }

  /**
   * 显示单个剂量限制
   */
  private async showSingleDosageLimit(limit: DosageLimit): Promise<void> {
    console.clear();
    console.log(this.renderTitle(`剂量限制: ${limit.consumableName}`));

    console.log(chalk.cyan('\n  ════════════════════════════════════════════════════════════\n'));

    console.log(chalk.yellow(`  耗材名称：${limit.consumableName}`));
    console.log(chalk.white(`  耗材 ID：${limit.consumableId}`));
    console.log(chalk.white(`  单次最大剂量：${limit.maxSingleDose} ${limit.unit}`));
    console.log(chalk.white(`  日最大剂量：${limit.maxDailyDose} ${limit.unit}`));

    if (limit.maxTotalDose) {
      console.log(chalk.white(`  累计最大剂量：${limit.maxTotalDose} ${limit.unit}`));
    }

    console.log(chalk.white(`  限制原因：${limit.reason}`));
    if (limit.applicablePatientType) {
      console.log(chalk.white(`  适用患者类型：${limit.applicablePatientType}`));
    }

    // Generate LLM explanation
    console.log(chalk.cyan('\n  ────────────────────────────────────────────────────────────\n'));
    console.log(chalk.cyan('  📝 LLM 规则解释：'));

    try {
      if (explanationGenerator.isConfigured()) {
        const explanation = await explanationGenerator.generateDosageLimitExplanation(limit);
        console.log(chalk.white(`    ${explanation}`));
      } else {
        console.log(chalk.dim('    （未配置 API key，使用预设解释）'));
        console.log(chalk.white(`    ${this.getPresetDosageLimitExplanation(limit)}`));
      }
    } catch (error) {
      console.log(chalk.white(`    ${this.getPresetDosageLimitExplanation(limit)}`));
    }

    console.log(chalk.dim('\n  按回车返回规则列表...\n'));
  }

  /**
   * 显示所有剂量限制
   */
  private async showAllDosageLimits(): Promise<void> {
    console.clear();
    console.log(this.renderTitle('剂量限制'));

    const limits = this.ruleEngineConfig.dosageLimits;

    console.log(chalk.cyan('\n  ════════════════════════════════════════════════════════════\n'));

    console.log(chalk.yellow(`  共 ${limits.length} 条剂量限制规则：\n`));

    for (let i = 0; i < limits.length; i++) {
      const limit = limits[i];

      console.log(chalk.yellow(`  【${i + 1}】 ${limit.consumableName}`));
      console.log(chalk.dim(`      单次最大: ${limit.maxSingleDose}${limit.unit} | 日最大: ${limit.maxDailyDose}${limit.unit}`));
      console.log(chalk.dim(`      原因：${limit.reason}`));
      console.log();
    }

    console.log(chalk.dim('\n  按数字键查看规则详情，或按 Q 返回...\n'));
  }

  /**
   * 获取预设规则解释
   */
  private getPresetRuleExplanation(rule: PackageRule): string {
    const details = [
      `规则名称：${rule.name}`,
      `描述：${rule.description}`,
      `适用手术：${rule.applicableSurgery || '通用'}`,
      `适用科室：${rule.applicableDepartment || '通用'}`,
      `允许组合：${rule.allowedConsumableIds.length} 种耗材`
    ].join('\n');

    return details;
  }

  /**
   * 获取预设互斥规则解释
   */
  private getPresetMutualExclusionExplanation(exclusion: MutualExclusion): string {
    return `互斥组「${exclusion.groupName}」：${exclusion.consumableIds.join('、')} 不可同时使用。原因：${exclusion.reason}`;
  }

  /**
   * 获取预设剂量限制解释
   */
  private getPresetDosageLimitExplanation(limit: DosageLimit): string {
    return `${limit.consumableName}单次最大${limit.maxSingleDose}${limit.unit}，日最大${limit.maxDailyDose}${limit.unit}。原因：${limit.reason}`;
  }

  /**
   * 渲染标题
   */
  private renderTitle(title: string): string {
    const width = 60;
    const padding = Math.max(0, Math.floor((width - title.length) / 2));
    return chalk.bold.cyan('┌' + '─'.repeat(width) + '┐\n') +
      chalk.bold.cyan(`│${' '.repeat(padding)}${title}${' '.repeat(width - padding - title.length)}│\n`) +
      chalk.bold.cyan('└' + '─'.repeat(width) + '┘');
  }

  /**
   * 获取规则引擎配置（用于外部访问）
   */
  getConfig() {
    return this.ruleEngineConfig;
  }
}

/**
 * 创建规则信息视图实例
 */
export function createRuleInfoView(
  allowedCombinations: PackageRule[],
  mutualExclusions: MutualExclusion[],
  dosageLimits: DosageLimit[]
): RuleInfoView {
  return new RuleInfoView(allowedCombinations, mutualExclusions, dosageLimits);
}