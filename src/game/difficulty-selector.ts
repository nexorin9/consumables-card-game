/**
 * 难度选择器
 * 根据难度调整游戏规则集
 */

import inquirer from 'inquirer';
import chalk from 'chalk';
import type { GameConfig, Difficulty, DifficultyPreset } from '../types/game-config.js';

// Difficulty presets data
const DIFFICULTY_PRESETS: DifficultyPreset[] = [
  {
    name: '简单',
    turns: 8,
    timePerTurn: 90,
    handSize: 9,
    description: '适合新手入门，回合时间充足，手牌较多'
  },
  {
    name: '普通',
    turns: 10,
    timePerTurn: 60,
    handSize: 7,
    description: '标准游戏体验，平衡挑战与乐趣'
  },
  {
    name: '困难',
    turns: 12,
    timePerTurn: 45,
    handSize: 5,
    description: '考验你对耗材规则的熟练程度，时间紧迫'
  }
];

export class DifficultySelector {
  /**
   * 获取难度预设
   */
  getPreset(difficulty: Difficulty): DifficultyPreset {
    return DIFFICULTY_PRESETS.find(p => p.name === difficulty) || DIFFICULTY_PRESETS[1];
  }

  /**
   * 获取所有预设
   */
  getAllPresets(): DifficultyPreset[] {
    return DIFFICULTY_PRESETS;
  }

  /**
   * 交互式难度选择
   */
  async selectDifficulty(): Promise<GameConfig> {
    console.clear();
    console.log(chalk.cyan('\n  ╔════════════════════════════════════════════╗'));
    console.log(chalk.cyan('  ║           游 戏 难 度 选 择                 ║'));
    console.log(chalk.cyan('  ╚════════════════════════════════════════════╝\n'));

    const choices = DIFFICULTY_PRESETS.map(preset => ({
      name: `${preset.name} - ${preset.description}`,
      value: preset.name
    }));

    const { difficulty } = await inquirer.prompt([
      {
        type: 'list',
        name: 'difficulty',
        message: chalk.yellow('  请选择游戏难度：'),
        choices,
        default: '普通'
      }
    ]);

    const preset = this.getPreset(difficulty);

    // Ask for additional options
    const { enableLLM, enableWeCom } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'enableLLM',
        message: '是否启用LLM合规解释（需要 ANTHROPIC_API_KEY）？',
        default: false
      },
      {
        type: 'confirm',
        name: 'enableWeCom',
        message: '是否启用企业微信推送（需要 WECOM_WEBHOOK_URL）？',
        default: false
      }
    ]);

    return {
      difficulty,
      turns: preset.turns,
      timePerTurn: preset.timePerTurn * 1000, // Convert to milliseconds
      handSize: preset.handSize,
      includeAI: true,
      enableLLM,
      enableWeCom
    };
  }

  /**
   * 根据配置调整规则集
   * 困难模式下可以增加更多互斥规则或减少提示
   */
  adjustRulesForDifficulty(difficulty: Difficulty): {
    showMutualExclusionHints: boolean;
    showDosageWarnings: boolean;
    timePenaltyFactor: number;
    scoreMultiplier: number;
  } {
    switch (difficulty) {
      case '简单':
        return {
          showMutualExclusionHints: true,
          showDosageWarnings: true,
          timePenaltyFactor: 0.5,
          scoreMultiplier: 0.8
        };
      case '普通':
        return {
          showMutualExclusionHints: false,
          showDosageWarnings: true,
          timePenaltyFactor: 1.0,
          scoreMultiplier: 1.0
        };
      case '困难':
        return {
          showMutualExclusionHints: false,
          showDosageWarnings: false,
          timePenaltyFactor: 1.5,
          scoreMultiplier: 1.5
        };
      default:
        return {
          showMutualExclusionHints: false,
          showDosageWarnings: true,
          timePenaltyFactor: 1.0,
          scoreMultiplier: 1.0
        };
    }
  }

  /**
   * 获取难度描述
   */
  getDifficultyDescription(difficulty: Difficulty): string {
    const preset = this.getPreset(difficulty);
    return `${preset.name}：${preset.description}`;
  }
}

// Export singleton instance
export const difficultySelector = new DifficultySelector();

export default difficultySelector;