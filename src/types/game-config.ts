/**
 * 游戏配置类型定义
 */

/**
 * 游戏难度等级
 */
export type Difficulty = '简单' | '普通' | '困难';

/**
 * 游戏配置
 */
export interface GameConfig {
  /** 难度等级 */
  difficulty: Difficulty;
  /** 总回合数 */
  turns: number;
  /** 每回合限时（秒） */
  timePerTurn: number;
  /** 手牌数量 */
  handSize: number;
  /** 是否包含AI对手 */
  includeAI: boolean;
  /** 是否启用LLM解释 */
  enableLLM: boolean;
  /** 是否启用企业微信推送 */
  enableWeCom: boolean;
}

/**
 * 难度预设
 */
export interface DifficultyPreset {
  name: Difficulty;
  turns: number;
  timePerTurn: number;
  handSize: number;
  description: string;
}