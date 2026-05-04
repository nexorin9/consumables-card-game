/**
 * 回放系统类型定义
 */

/**
 * 单次出牌动作
 */
export interface ReplayMove {
  /** 回合编号 */
  turn: number;
  /** 出牌玩家 */
  player: 'human' | 'ai';
  /** 出牌的耗材ID列表 */
  consumableIds: string[];
  /** 验证结果 */
  validationResult: {
    valid: boolean;
    violations: Array<{
      type: string;
      message: string;
    }>;
  };
  /** 出牌时间戳 */
  timestamp: number;
}

/**
 * 完整回放记录
 */
export interface ReplayLog {
  /** 回放唯一标识 */
  id: string;
  /** 游戏配置 */
  gameConfig: {
    difficulty: string;
    turns: number;
    handSize: number;
  };
  /** 玩家最终得分 */
  finalScore: number;
  /** AI对手得分 */
  aiScore: number;
  /** 回放动作列表 */
  moves: ReplayMove[];
  /** 游戏开始时间 */
  startTime: number;
  /** 游戏结束时间 */
  endTime: number;
}