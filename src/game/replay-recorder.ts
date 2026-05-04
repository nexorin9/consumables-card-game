/**
 * 回放录制器
 * 记录每局游戏的出牌序列，用于复盘和教学
 */

import type { ReplayMove, ReplayLog } from '../types/replay.js';
import type { Card } from './card.js';
import type { ValidationResult } from '../types/consumable.js';
import type { GameConfig } from '../types/game-config.js';

/**
 * 游戏配置快照（用于回放）
 */
interface ReplayGameConfig {
  difficulty: string;
  turns: number;
  handSize: number;
}

/**
 * 回放录制器类
 * 记录游戏中每一步出牌操作，并支持保存到文件
 */
export class ReplayRecorder {
  private moves: ReplayMove[] = [];
  private gameConfig: ReplayGameConfig | null = null;
  private finalScore: number = 0;
  private aiScore: number = 0;
  private startTime: number = 0;
  private endTime: number = 0;
  private isRecording: boolean = false;

  /**
   * 开始新回放录制
   */
  startRecording(config: GameConfig): void {
    this.reset();
    this.gameConfig = {
      difficulty: config.difficulty,
      turns: config.turns,
      handSize: config.handSize
    };
    this.startTime = Date.now();
    this.isRecording = true;
  }

  /**
   * 记录单次出牌动作
   */
  recordMove(
    turn: number,
    player: 'human' | 'ai',
    consumableIds: string[],
    validationResult: ValidationResult
  ): void {
    if (!this.isRecording) {
      return;
    }

    const move: ReplayMove = {
      turn,
      player,
      consumableIds,
      validationResult: {
        valid: validationResult.valid,
        violations: validationResult.violations.map(v => ({
          type: v.type,
          message: v.message
        }))
      },
      timestamp: Date.now()
    };

    this.moves.push(move);
  }

  /**
   * 停止录制并设置最终得分
   */
  stopRecording(finalScore: number, aiScore: number): void {
    this.finalScore = finalScore;
    this.aiScore = aiScore;
    this.endTime = Date.now();
    this.isRecording = false;
  }

  /**
   * 生成回放记录
   */
  generateReplayLog(): ReplayLog | null {
    if (!this.gameConfig || this.moves.length === 0) {
      return null;
    }

    return {
      id: this.generateReplayId(),
      gameConfig: this.gameConfig,
      finalScore: this.finalScore,
      aiScore: this.aiScore,
      moves: [...this.moves],
      startTime: this.startTime,
      endTime: this.endTime
    };
  }

  /**
   * 保存回放到文件
   */
  async saveReplay(): Promise<string | null> {
    const replayLog = this.generateReplayLog();
    if (!replayLog) {
      return null;
    }

    try {
      // Dynamic import to avoid circular dependency issues at top level
      const fs = await import('fs');
      const path = await import('path');
      const replayDir = path.join(process.cwd(), 'data', 'replays');

      // Ensure directory exists
      if (!fs.existsSync(replayDir)) {
        fs.mkdirSync(replayDir, { recursive: true });
      }

      const fileName = `replay_${replayLog.id}.json`;
      const filePath = path.join(replayDir, fileName);

      fs.writeFileSync(filePath, JSON.stringify(replayLog, null, 2), 'utf-8');

      return fileName;
    } catch (error) {
      console.error('Failed to save replay:', error);
      return null;
    }
  }

  /**
   * 重置录制器状态
   */
  reset(): void {
    this.moves = [];
    this.gameConfig = null;
    this.finalScore = 0;
    this.aiScore = 0;
    this.startTime = 0;
    this.endTime = 0;
    this.isRecording = false;
  }

  /**
   * 检查是否正在录制
   */
  isCurrentlyRecording(): boolean {
    return this.isRecording;
  }

  /**
   * 获取已录制的动作数量
   */
  getMoveCount(): number {
    return this.moves.length;
  }

  /**
   * 生成唯一回放ID
   */
  private generateReplayId(): string {
    const timestamp = Date.now().toString(36);
    const randomPart = Math.random().toString(36).substring(2, 8);
    return `${timestamp}_${randomPart}`;
  }
}

/**
 * 创建回放录制器实例
 */
export function createReplayRecorder(): ReplayRecorder {
  return new ReplayRecorder();
}