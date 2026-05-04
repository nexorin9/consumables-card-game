/**
 * 游戏统计面板 - ASCII 表格渲染
 */

import chalk from 'chalk';
import { GameStats, getGameStats, type SessionStats } from '../game/game-stats.js';

export class StatsPanel {
  private stats: GameStats;

  constructor(stats?: GameStats) {
    this.stats = stats || getGameStats();
  }

  /**
   * 渲染统计面板标题
   */
  renderTitle(): string {
    const border = '═'.repeat(50);
    return `
${chalk.cyan('╔' + border + '╗')}
${chalk.cyan('║')}         游 戏 统 计 面 板                 ${chalk.cyan('║')}
${chalk.cyan('╚' + border + '╝')}`;
  }

  /**
   * 渲染主要统计卡片
   */
  renderMainStats(stats: SessionStats): string {
    const winRate = this.stats.getWinRate();
    const avgScore = this.stats.getAverageScore();
    const highScore = this.stats.getHighScore();
    const avgTime = this.stats.getAverageGameTime();
    const formattedTime = this.stats.getFormattedTime();

    return `
${chalk.yellow('  ┌────────────────────────────────────────────┐')}
${chalk.yellow('  │')}          📊 本会话统计                    ${chalk.yellow('│')}
${chalk.yellow('  ├────────────────────────────────────────────┤')}
${chalk.yellow('  │')}  总场次: ${chalk.white(stats.totalGames.toString().padEnd(8))}  玩家胜利: ${chalk.green(stats.playerWins.toString().padEnd(4))}    ${chalk.yellow('│')}
${chalk.yellow('  │')}  AI胜利: ${chalk.red(stats.aiWins.toString().padEnd(8))}  平局: ${chalk.cyan(stats.ties.toString().padEnd(6))}      ${chalk.yellow('│')}
${chalk.yellow('  ├────────────────────────────────────────────┤')}
${chalk.yellow('  │')}  胜率: ${winRate > 0 ? chalk.green(winRate + '%') : chalk.gray('0%')}                              ${chalk.yellow('│')}
${chalk.yellow('  │')}  平均得分: ${chalk.white(avgScore.toString().padEnd(6))}  最高分: ${chalk.yellow(highScore.toString().padEnd(6))}  ${chalk.yellow('│')}
${chalk.yellow('  │')}  平均用时: ${chalk.white(this.formatTime(avgTime).padEnd(8))}  总用时: ${chalk.cyan(formattedTime.padEnd(8))}  ${chalk.yellow('│')}
${chalk.yellow('  └────────────────────────────────────────────┘')}`;
  }

  /**
   * 渲染简略统计行
   */
  renderBriefStats(): string {
    const winRate = this.stats.getWinRate();
    const avgScore = this.stats.getAverageScore();
    const totalGames = this.stats.getTotalGames();

    return chalk.cyan(`  胜率: ${winRate}% | 平均得分: ${avgScore} | 总场次: ${totalGames}`);
  }

  /**
   * 渲染近期战绩表
   */
  renderRecentRecords(): string {
    const records = this.stats.getRecentRecords(5);

    if (records.length === 0) {
      return chalk.dim('  暂无近期记录');
    }

    let table = `
${chalk.magenta('  ╔════════════════════════════════════════════════╗')}
${chalk.magenta('  ║')}              最 近 战 绩                    ${chalk.magenta('║')}
${chalk.magenta('  ╠════════════════════════════════════════════════╣')}
${chalk.magenta('  ║  日期       玩家得分   AI得分   难度   结果  ║')}
${chalk.magenta('  ╠════════════════════════════════════════════════╣')}`;

    for (const record of records) {
      const date = record.date.toISOString().split('T')[0].slice(5); // MM-DD
      const playerScore = record.playerScore.toString().padStart(7);
      const aiScore = record.aiScore.toString().padStart(7);
      const difficulty = record.difficulty.slice(0, 4).padEnd(4);
      const result = record.won ? '胜' : '负';

      const resultColor = record.won ? chalk.green('胜') : chalk.red('负');
      table += `\n${chalk.magenta('  ║')} ${chalk.white(date)}  ${chalk.yellow(playerScore)}  ${chalk.red(aiScore)}   ${chalk.cyan(difficulty)}   ${resultColor}     ${chalk.magenta('║')}`;
    }

    table += `\n${chalk.magenta('  ╚════════════════════════════════════════════════╝')}`;
    return table;
  }

  /**
   * 渲染完整统计面板
   */
  renderFullPanel(): string {
    const stats = this.stats.getSessionStats();

    let output = this.renderTitle();
    output += this.renderMainStats(stats);
    output += this.renderRecentRecords();

    return output;
  }

  /**
   * 渲染游戏间统计（单行显示）
   */
  renderInlineStats(): string {
    const winRate = this.stats.getWinRate();
    const avgScore = this.stats.getAverageScore();
    const highScore = this.stats.getHighScore();

    return chalk.white(`  胜率: ${winRate}% | 均分: ${avgScore} | 最高: ${highScore}`);
  }

  /**
   * 格式化时间（秒转为 MM:SS）
   */
  private formatTime(seconds: number): string {
    if (seconds === 0) return '0s';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${mins}m${secs}s` : `${secs}s`;
  }
}

// 快捷函数
export function renderStatsPanel(): string {
  const panel = new StatsPanel();
  return panel.renderFullPanel();
}

export function renderBriefStats(): string {
  const panel = new StatsPanel();
  return panel.renderBriefStats();
}