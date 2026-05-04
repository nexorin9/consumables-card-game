/**
 * 回放播放器
 * 从文件加载并回放历史对局
 */

import type { ReplayLog, ReplayMove } from '../types/replay.js';
import { Card, CardRarity, CardType } from './card.js';
import type { ValidationResult } from '../types/consumable.js';

/**
 * 回放播放器类
 * 从文件加载回放记录并在 GameUI 中回放
 */
export class ReplayPlayer {
  private currentReplay: ReplayLog | null = null;
  private currentMoveIndex: number = 0;

  /**
   * 从文件加载回放记录
   */
  async loadReplay(replayId: string): Promise<ReplayLog | null> {
    try {
      const fs = await import('fs');
      const path = await import('path');
      const filePath = path.join(process.cwd(), 'data', 'replays', `replay_${replayId}.json`);

      if (!fs.existsSync(filePath)) {
        return null;
      }

      const content = fs.readFileSync(filePath, 'utf-8');
      this.currentReplay = JSON.parse(content) as ReplayLog;
      this.currentMoveIndex = 0;

      return this.currentReplay;
    } catch (error) {
      console.error('Failed to load replay:', error);
      return null;
    }
  }

  /**
   * 获取回放元数据
   */
  getReplayMetadata(): { id: string; date: string; score: number; difficulty: string } | null {
    if (!this.currentReplay) {
      return null;
    }

    return {
      id: this.currentReplay.id,
      date: new Date(this.currentReplay.startTime).toISOString().split('T')[0],
      score: this.currentReplay.finalScore,
      difficulty: this.currentReplay.gameConfig.difficulty
    };
  }

  /**
   * 获取回放中的所有动作
   */
  getAllMoves(): ReplayMove[] {
    if (!this.currentReplay) {
      return [];
    }
    return [...this.currentReplay.moves];
  }

  /**
   * 获取下一个动作
   */
  getNextMove(): ReplayMove | null {
    if (!this.currentReplay) {
      return null;
    }

    if (this.currentMoveIndex >= this.currentReplay.moves.length) {
      return null;
    }

    return this.currentReplay.moves[this.currentMoveIndex++];
  }

  /**
   * 获取当前动作（不推进索引）
   */
  peekNextMove(): ReplayMove | null {
    if (!this.currentReplay) {
      return null;
    }

    if (this.currentMoveIndex >= this.currentReplay.moves.length) {
      return null;
    }

    return this.currentReplay.moves[this.currentMoveIndex];
  }

  /**
   * 重置回放索引到开始
   */
  reset(): void {
    if (this.currentReplay) {
      this.currentMoveIndex = 0;
    }
  }

  /**
   * 检查是否还有更多动作
   */
  hasMoreMoves(): boolean {
    if (!this.currentReplay) {
      return false;
    }
    return this.currentMoveIndex < this.currentReplay.moves.length;
  }

  /**
   * 获取当前动作索引
   */
  getCurrentMoveIndex(): number {
    return this.currentMoveIndex;
  }

  /**
   * 获取总动作数
   */
  getTotalMoves(): number {
    if (!this.currentReplay) {
      return 0;
    }
    return this.currentReplay.moves.length;
  }

  /**
   * 跳转到指定回合
   */
  seekToTurn(turn: number): ReplayMove | null {
    if (!this.currentReplay) {
      return null;
    }

    const moveIndex = this.currentReplay.moves.findIndex(m => m.turn === turn);
    if (moveIndex === -1) {
      return null;
    }

    this.currentMoveIndex = moveIndex;
    return this.currentReplay.moves[moveIndex];
  }

  /**
   * 获取回放总时长（毫秒）
   */
  getReplayDuration(): number {
    if (!this.currentReplay) {
      return 0;
    }
    return this.currentReplay.endTime - this.currentReplay.startTime;
  }

  /**
   * 从 consumables 数据中恢复 Card 对象
   */
  restoreCardsFromIds(
    consumableIds: string[],
    consumablesData: Array<{
      id: string;
      name: string;
      specification?: string;
      insuranceCategory: string;
      insuranceCategoryName: string;
      unitPrice: number;
      unit: string;
      applicableSurgeries?: string[];
      isHighValue: boolean;
    }>
  ): Card[] {
    return consumableIds.map(id => {
      const consumable = consumablesData.find(c => c.id === id);
      if (!consumable) {
        return this.createPlaceholderCard(id);
      }

      const rarity = this.determineCardRarity(consumable);

      return {
        id: `card_${id}_replay`,
        consumableId: id,
        name: consumable.name,
        cardType: CardType.CONSUMABLE,
        rarity,
        insuranceCategory: consumable.insuranceCategoryName,
        unitPrice: consumable.unitPrice,
        description: `${consumable.name} - ${consumable.specification || consumable.insuranceCategoryName}`,
        isUsed: false,
        applicableSurgeries: consumable.applicableSurgeries
      };
    });
  }

  /**
   * 根据耗材数据确定稀有度
   */
  private determineCardRarity(consumable: { isHighValue: boolean; unitPrice: number }): CardRarity {
    if (consumable.isHighValue && consumable.unitPrice >= 10000) {
      return CardRarity.LEGENDARY;
    }
    if (consumable.isHighValue) {
      return CardRarity.EPIC;
    }
    if (consumable.unitPrice >= 5000) {
      return CardRarity.RARE;
    }
    return CardRarity.COMMON;
  }

  /**
   * 创建占位卡牌（当耗材数据缺失时）
   */
  private createPlaceholderCard(consumableId: string): Card {
    return {
      id: `card_${consumableId}_replay`,
      consumableId,
      name: `耗材 ${consumableId}`,
      cardType: CardType.CONSUMABLE,
      rarity: CardRarity.COMMON,
      insuranceCategory: '未知',
      unitPrice: 0,
      description: `未知耗材 (${consumableId})`,
      isUsed: false
    };
  }

  /**
   * 列出所有可用的回放文件
   */
  async listAvailableReplays(): Promise<Array<{ id: string; date: string; score: number }>> {
    try {
      const fs = await import('fs');
      const path = await import('path');
      const replayDir = path.join(process.cwd(), 'data', 'replays');

      if (!fs.existsSync(replayDir)) {
        return [];
      }

      const files = fs.readdirSync(replayDir).filter(f => f.startsWith('replay_') && f.endsWith('.json'));

      const replays: Array<{ id: string; date: string; score: number }> = [];

      for (const file of files) {
        try {
          const content = fs.readFileSync(path.join(replayDir, file), 'utf-8');
          const replay = JSON.parse(content) as ReplayLog;
          replays.push({
            id: replay.id,
            date: new Date(replay.startTime).toISOString().split('T')[0],
            score: replay.finalScore
          });
        } catch {
          // Skip invalid replay files
        }
      }

      return replays.sort((a, b) => b.date.localeCompare(a.date));
    } catch {
      return [];
    }
  }
}

/**
 * 创建回放播放器实例
 */
export function createReplayPlayer(): ReplayPlayer {
  return new ReplayPlayer();
}