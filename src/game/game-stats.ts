/**
 * 游戏统计数据管理
 * 跟踪当前会话的游戏胜率、平均得分、用时统计
 */

export interface SessionStats {
  totalGames: number;
  playerWins: number;
  aiWins: number;
  ties: number;
  totalScore: number;
  totalTimePlayed: number; // in seconds
}

export interface GameRecord {
  date: Date;
  playerScore: number;
  aiScore: number;
  difficulty: string;
  won: boolean;
  timePlayed: number;
}

export class GameStats {
  private records: GameRecord[];
  private currentSession: SessionStats;

  constructor() {
    this.records = [];
    this.currentSession = {
      totalGames: 0,
      playerWins: 0,
      aiWins: 0,
      ties: 0,
      totalScore: 0,
      totalTimePlayed: 0
    };
  }

  /**
   * 记录本次游戏会话
   */
  trackSession(record: GameRecord): void {
    this.records.push(record);
    this.currentSession.totalGames++;
    this.currentSession.totalScore += record.playerScore;
    this.currentSession.totalTimePlayed += record.timePlayed;

    if (record.won) {
      this.currentSession.playerWins++;
    } else if (record.playerScore === record.aiScore) {
      this.currentSession.ties++;
    } else {
      this.currentSession.aiWins++;
    }
  }

  /**
   * 获取平均得分
   */
  getAverageScore(): number {
    if (this.currentSession.totalGames === 0) {
      return 0;
    }
    return Math.round(this.currentSession.totalScore / this.currentSession.totalGames);
  }

  /**
   * 获取玩家胜率（对AI）
   */
  getWinRate(): number {
    const validGames = this.currentSession.playerWins + this.currentSession.aiWins;
    if (validGames === 0) {
      return 0;
    }
    return Math.round((this.currentSession.playerWins / validGames) * 100);
  }

  /**
   * 获取总游戏次数
   */
  getTotalGames(): number {
    return this.currentSession.totalGames;
  }

  /**
   * 获取玩家胜利次数
   */
  getPlayerWins(): number {
    return this.currentSession.playerWins;
  }

  /**
   * 获取AI胜利次数
   */
  getAiWins(): number {
    return this.currentSession.aiWins;
  }

  /**
   * 获取平局次数
   */
  getTies(): number {
    return this.currentSession.ties;
  }

  /**
   * 获取总用时（秒）
   */
  getTotalTimePlayed(): number {
    return this.currentSession.totalTimePlayed;
  }

  /**
   * 获取格式化用时
   */
  getFormattedTime(): string {
    const totalSeconds = this.currentSession.totalTimePlayed;
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
      return `${hours}小时${minutes}分钟`;
    } else if (minutes > 0) {
      return `${minutes}分钟${seconds}秒`;
    } else {
      return `${seconds}秒`;
    }
  }

  /**
   * 获取最高分
   */
  getHighScore(): number {
    if (this.records.length === 0) {
      return 0;
    }
    return Math.max(...this.records.map(r => r.playerScore));
  }

  /**
   * 获取平均游戏时长（秒）
   */
  getAverageGameTime(): number {
    if (this.currentSession.totalGames === 0) {
      return 0;
    }
    return Math.round(this.currentSession.totalTimePlayed / this.currentSession.totalGames);
  }

  /**
   * 获取会话统计
   */
  getSessionStats(): SessionStats {
    return { ...this.currentSession };
  }

  /**
   * 获取最近N场游戏记录
   */
  getRecentRecords(n: number = 5): GameRecord[] {
    return this.records.slice(-n).reverse();
  }

  /**
   * 重置统计数据
   */
  reset(): void {
    this.records = [];
    this.currentSession = {
      totalGames: 0,
      playerWins: 0,
      aiWins: 0,
      ties: 0,
      totalScore: 0,
      totalTimePlayed: 0
    };
  }
}

// 全局单例
let statsInstance: GameStats | null = null;

export function getGameStats(): GameStats {
  if (!statsInstance) {
    statsInstance = new GameStats();
  }
  return statsInstance;
}