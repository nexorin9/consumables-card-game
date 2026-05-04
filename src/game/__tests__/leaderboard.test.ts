/**
 * Leaderboard 单元测试
 */

import { Leaderboard, type LeaderboardEntry } from '../leaderboard';

// Mock fs module for testing
const mockExistsSync = jest.fn();
const mockReadFileSync = jest.fn();
const mockWriteFileSync = jest.fn();
const mockMkdirSync = jest.fn();

jest.mock('fs', () => ({
  existsSync: (...args: unknown[]) => mockExistsSync(...args),
  readFileSync: (...args: unknown[]) => mockReadFileSync(...args),
  writeFileSync: (...args: unknown[]) => mockWriteFileSync(...args),
  mkdirSync: (...args: unknown[]) => mockMkdirSync(...args)
}));

describe('Leaderboard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockExistsSync.mockReturnValue(false);
    mockReadFileSync.mockReturnValue('[]');
    mockWriteFileSync.mockImplementation(() => {});
    mockMkdirSync.mockImplementation(() => {});
  });

  describe('初始化', () => {
    it('应该初始化空排行榜', () => {
      const leaderboard = new Leaderboard('/test/leaderboard.json');
      expect(leaderboard.getTopN(10)).toEqual([]);
    });

    it('应该处理损坏的 JSON 文件', () => {
      mockExistsSync.mockReturnValue(true);
      mockReadFileSync.mockReturnValue('invalid json');
      const leaderboard = new Leaderboard('/test/leaderboard.json');
      expect(leaderboard.getTopN(10)).toEqual([]);
    });
  });

  describe('addEntry', () => {
    it('应该添加新条目并排序', () => {
      const leaderboard = new Leaderboard('/test/leaderboard.json');
      leaderboard.addEntry({
        playerName: 'Alice',
        score: 100,
        date: '2026-04-28',
        difficulty: '普通',
        levelsCompleted: 3
      });

      const top = leaderboard.getTopN(10);
      expect(top.length).toBe(1);
      expect(top[0].playerName).toBe('Alice');
      expect(top[0].score).toBe(100);
      expect(top[0].rank).toBe(1);
    });

    it('应该按分数降序排序', () => {
      const leaderboard = new Leaderboard('/test/leaderboard.json');
      leaderboard.addEntry({ playerName: 'Bob', score: 50, date: '2026-04-28', difficulty: '普通', levelsCompleted: 1 });
      leaderboard.addEntry({ playerName: 'Alice', score: 100, date: '2026-04-28', difficulty: '普通', levelsCompleted: 3 });
      leaderboard.addEntry({ playerName: 'Charlie', score: 75, date: '2026-04-28', difficulty: '困难', levelsCompleted: 2 });

      const top = leaderboard.getTopN(10);
      expect(top[0].playerName).toBe('Alice');
      expect(top[1].playerName).toBe('Charlie');
      expect(top[2].playerName).toBe('Bob');
    });

    it('应该只保留前10名', () => {
      const leaderboard = new Leaderboard('/test/leaderboard.json');
      for (let i = 0; i < 15; i++) {
        leaderboard.addEntry({
          playerName: `Player${i}`,
          score: 100 - i,
          date: '2026-04-28',
          difficulty: '普通',
          levelsCompleted: 1
        });
      }

      const top = leaderboard.getTopN(10);
      expect(top.length).toBe(10);
    });

    it('应该自动分配排名', () => {
      const leaderboard = new Leaderboard('/test/leaderboard.json');
      leaderboard.addEntry({ playerName: 'Bob', score: 50, date: '2026-04-28', difficulty: '普通', levelsCompleted: 1 });
      leaderboard.addEntry({ playerName: 'Alice', score: 100, date: '2026-04-28', difficulty: '普通', levelsCompleted: 3 });

      const top = leaderboard.getTopN(10);
      expect(top[0].rank).toBe(1);
      expect(top[1].rank).toBe(2);
    });
  });

  describe('getTopN', () => {
    it('应该返回指定数量的条目', () => {
      const leaderboard = new Leaderboard('/test/leaderboard.json');
      for (const entry of [
        { playerName: 'P1', score: 90 },
        { playerName: 'P2', score: 80 },
        { playerName: 'P3', score: 70 },
        { playerName: 'P4', score: 60 },
        { playerName: 'P5', score: 50 },
        { playerName: 'P6', score: 40 },
        { playerName: 'P7', score: 30 },
        { playerName: 'P8', score: 20 },
        { playerName: 'P9', score: 10 },
        { playerName: 'P10', score: 5 },
        { playerName: 'P11', score: 0 }
      ]) {
        leaderboard.addEntry({
          playerName: entry.playerName,
          score: entry.score,
          date: '2026-04-28',
          difficulty: '普通',
          levelsCompleted: 1
        });
      }

      expect(leaderboard.getTopN(5).length).toBe(5);
    });

    it('默认返回前10名', () => {
      const leaderboard = new Leaderboard('/test/leaderboard.json');
      for (let i = 0; i < 12; i++) {
        leaderboard.addEntry({
          playerName: `P${i}`,
          score: 100 - i,
          date: '2026-04-28',
          difficulty: '普通',
          levelsCompleted: 1
        });
      }
      expect(leaderboard.getTopN().length).toBe(10);
    });

    it('请求超过10名时只返回10名', () => {
      const leaderboard = new Leaderboard('/test/leaderboard.json');
      for (let i = 0; i < 15; i++) {
        leaderboard.addEntry({
          playerName: `P${i}`,
          score: 100 - i,
          date: '2026-04-28',
          difficulty: '普通',
          levelsCompleted: 1
        });
      }
      expect(leaderboard.getTopN(20).length).toBe(10);
    });
  });

  describe('getPlayerRank', () => {
    it('应该返回玩家的排名', () => {
      const leaderboard = new Leaderboard('/test/leaderboard.json');
      leaderboard.addEntry({ playerName: 'Alice', score: 100, date: '2026-04-28', difficulty: '普通', levelsCompleted: 3 });
      leaderboard.addEntry({ playerName: 'Bob', score: 50, date: '2026-04-28', difficulty: '普通', levelsCompleted: 1 });

      expect(leaderboard.getPlayerRank('Alice')).toBe(1);
      expect(leaderboard.getPlayerRank('Bob')).toBe(2);
    });

    it('不存在的玩家返回 null', () => {
      const leaderboard = new Leaderboard('/test/leaderboard.json');
      leaderboard.addEntry({ playerName: 'Alice', score: 100, date: '2026-04-28', difficulty: '普通', levelsCompleted: 3 });

      expect(leaderboard.getPlayerRank('Unknown')).toBeNull();
    });
  });

  describe('isHighScore', () => {
    it('排行榜未满时任何分数都是高分', () => {
      const leaderboard = new Leaderboard('/test/leaderboard.json');
      expect(leaderboard.isHighScore(1)).toBe(true);
    });

    it('排行榜已满时高于最低分才算高分', () => {
      const leaderboard = new Leaderboard('/test/leaderboard.json');
      for (let i = 0; i < 10; i++) {
        leaderboard.addEntry({
          playerName: `Player${i}`,
          score: 100 - i,
          date: '2026-04-28',
          difficulty: '普通',
          levelsCompleted: 1
        });
      }

      expect(leaderboard.isHighScore(95)).toBe(true); // 排名第2
      expect(leaderboard.isHighScore(5)).toBe(false); // 排名第11
    });
  });

  describe('clear', () => {
    it('应该清空排行榜', () => {
      const leaderboard = new Leaderboard('/test/leaderboard.json');
      leaderboard.addEntry({ playerName: 'Alice', score: 100, date: '2026-04-28', difficulty: '普通', levelsCompleted: 3 });
      expect(leaderboard.getTopN(10).length).toBe(1);

      leaderboard.clear();
      expect(leaderboard.getTopN(10)).toEqual([]);
    });
  });

  describe('数据持久化', () => {
    it('应该保存到文件', () => {
      const leaderboard = new Leaderboard('/test/leaderboard.json');
      leaderboard.addEntry({ playerName: 'Alice', score: 100, date: '2026-04-28', difficulty: '普通', levelsCompleted: 3 });

      expect(mockWriteFileSync).toHaveBeenCalledWith(
        '/test/leaderboard.json',
        expect.any(String),
        'utf-8'
      );
    });

    it('应该创建目录如果不存在', () => {
      mockExistsSync.mockReturnValue(false);
      const leaderboard = new Leaderboard('/test/leaderboard.json');
      leaderboard.addEntry({ playerName: 'Alice', score: 100, date: '2026-04-28', difficulty: '普通', levelsCompleted: 3 });

      expect(mockMkdirSync).toHaveBeenCalled();
    });
  });
});