/**
 * 企业微信机器人推送模块
 * 当玩家完成关卡或打破高分时，推送结果到企业微信群
 */

import chalk from 'chalk';
import { type GameResult } from '../game/turn-manager.js';
import { type LeaderboardEntry } from '../game/leaderboard.js';

export class WeComRobotPusher {
  private webhookUrl: string | undefined;
  private enabled: boolean;

  constructor(webhookUrl?: string) {
    this.webhookUrl = webhookUrl || process.env.WECOM_WEBHOOK_URL;
    this.enabled = !!this.webhookUrl;
  }

  /**
   * 检测 Webhook URL 是否已配置
   */
  checkWebhookConfigured(): boolean {
    return this.enabled && !!this.webhookUrl;
  }

  /**
   * 发送游戏结果到企业微信群
   */
  async sendGameResult(result: GameResult): Promise<boolean> {
    if (!this.checkWebhookConfigured()) {
      console.log(chalk.dim('[WeCom] Webhook 未配置，跳过推送'));
      return false;
    }

    const message = this.formatGameResultMessage(result);
    return this.sendMessage(message);
  }

  /**
   * 发送排行榜更新到企业微信群
   */
  async sendLeaderboardUpdate(entry: LeaderboardEntry): Promise<boolean> {
    if (!this.checkWebhookConfigured()) {
      console.log(chalk.dim('[WeCom] Webhook 未配置，跳过推送'));
      return false;
    }

    const message = this.formatLeaderboardMessage(entry);
    return this.sendMessage(message);
  }

  /**
   * 发送自定义消息
   */
  async sendCustomMessage(content: string): Promise<boolean> {
    if (!this.checkWebhookConfigured()) {
      return false;
    }

    return this.sendMessage(content);
  }

  /**
   * 发送消息到企业微信群
   */
  private async sendMessage(content: string): Promise<boolean> {
    if (!this.webhookUrl) {
      return false;
    }

    try {
      const response = await fetch(this.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          msgtype: 'markdown',
          markdown: {
            content
          }
        })
      });

      if (response.ok) {
        console.log(chalk.green('[WeCom] 消息推送成功'));
        return true;
      } else {
        console.error(`[WeCom] 推送失败: ${response.status} ${response.statusText}`);
        return false;
      }
    } catch (error) {
      console.error(`[WeCom] 推送异常:`, error);
      return false;
    }
  }

  /**
   * 格式化游戏结果消息
   */
  private formatGameResultMessage(result: GameResult): string {
    const winnerText = result.winner === 'player' ? '🎉 玩家获胜！' :
                        result.winner === 'ai' ? 'AI 获胜' : '🤝 平局';

    return `## 🎮 耗材套包卡组谜题器 - 游戏结果

### 游戏概览
- **玩家得分**: ${result.playerScore}
- **AI对手得分**: ${result.aiScore}
- **总回合数**: ${result.totalTurns}
- **最终结果**: ${winnerText}

---
> 数据来源：耗材套包卡组谜题器`;
  }

  /**
   * 格式化排行榜消息
   */
  private formatLeaderboardMessage(entry: LeaderboardEntry): string {
    return `## 🏆 新纪录！

### ${entry.playerName} 登上排行榜！

- **排名**: #${entry.rank}
- **得分**: ${entry.score}
- **难度**: ${entry.difficulty}
- **完成关卡**: ${entry.levelsCompleted} ⭐
- **日期**: ${entry.date}

---
> 数据来源：耗材套包卡组谜题器`;
  }
}

// Export singleton instance
export const weComPusher = new WeComRobotPusher();