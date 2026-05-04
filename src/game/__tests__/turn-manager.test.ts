import { TurnManager, TurnState } from '../turn-manager.js';
import { Card } from '../card.js';

describe('TurnManager', () => {
  let turnManager: TurnManager;

  beforeEach(() => {
    turnManager = new TurnManager(5, 60000);
  });

  describe('initialization', () => {
    it('should start with turn 1', () => {
      expect(turnManager.getCurrentTurn()).toBe(1);
    });

    it('should start in DEALING state', () => {
      expect(turnManager.getState()).toBe(TurnState.DEALING);
    });

    it('should not be game over initially', () => {
      expect(turnManager.isGameOver()).toBe(false);
    });

    it('should be player turn initially', () => {
      expect(turnManager.isPlayerTurnNow()).toBe(true);
    });
  });

  describe('startTurn', () => {
    it('should transition to SELECTING state', async () => {
      turnManager.startTurn();
      await new Promise(resolve => setTimeout(resolve, 150));
      expect(turnManager.getState()).toBe(TurnState.SELECTING);
    });

    it('should increment turn counter on nextTurn', () => {
      turnManager.nextTurn();
      expect(turnManager.getCurrentTurn()).toBe(2);
    });
  });

  describe('state transitions', () => {
    it('should go to GAME_OVER after all turns', () => {
      turnManager.nextTurn(); // turn 2
      turnManager.nextTurn(); // turn 3
      turnManager.nextTurn(); // turn 4
      turnManager.nextTurn(); // turn 5
      turnManager.nextTurn(); // should trigger GAME_OVER
      expect(turnManager.isGameOver()).toBe(true);
    });
  });

  describe('scoring', () => {
    it('should calculate total score from turn results', () => {
      turnManager.nextTurn();
      expect(turnManager.getTotalScore()).toBe(0);
    });

    it('should return empty turn results initially', () => {
      expect(turnManager.getTurnResults()).toEqual([]);
    });
  });

  describe('game result', () => {
    it('should declare player as winner when playerScore > aiScore', () => {
      const result = turnManager.getGameResult(100, 50);
      expect(result.winner).toBe('player');
    });

    it('should declare ai as winner when aiScore > playerScore', () => {
      const result = turnManager.getGameResult(50, 100);
      expect(result.winner).toBe('ai');
    });

    it('should declare tie when scores are equal', () => {
      const result = turnManager.getGameResult(100, 100);
      expect(result.winner).toBe('tie');
    });
  });

  describe('reset', () => {
    it('should reset turn manager to initial state', () => {
      turnManager.nextTurn();
      turnManager.nextTurn();
      turnManager.reset();
      expect(turnManager.getCurrentTurn()).toBe(1);
      expect(turnManager.getState()).toBe(TurnState.DEALING);
      expect(turnManager.getTurnResults()).toEqual([]);
    });
  });
});