import { Card } from './card.js';
import { CardHand } from './card-hand.js';
import { PatientContext } from '../types/patient.js';
import type { ValidationResult } from '../types/consumable.js';
import { ScoreCalculator } from './score-calculator.js';

export enum TurnState {
  DEALING = 'DEALING',
  SELECTING = 'SELECTING',
  VALIDATING = 'VALIDATING',
  SCORING = 'SCORING',
  GAME_OVER = 'GAME_OVER'
}

export interface TurnResult {
  turnNumber: number;
  cardsPlayed: Card[];
  validationResult: ValidationResult;
  scoreEarned: number;
  timeBonus: number;
  mutualExclusionBonus: number;
  totalScore: number;
  timeSpent: number;
}

export interface GameResult {
  playerScore: number;
  aiScore: number;
  totalTurns: number;
  turnResults: TurnResult[];
  winner: 'player' | 'ai' | 'tie';
  finalTimeBonus: number;
}

export class TurnManager {
  private currentTurn: number;
  private totalTurns: number;
  private state: TurnState;
  private turnTimer!: NodeJS.Timeout | null;
  private turnStartTime!: number;
  private timePerTurn: number;
  private scoreCalculator: ScoreCalculator;
  private turnResults: TurnResult[];
  private isPlayerTurn: boolean;

  constructor(totalTurns: number = 10, timePerTurn: number = 60000) {
    this.currentTurn = 1;
    this.totalTurns = totalTurns;
    this.timePerTurn = timePerTurn;
    this.state = TurnState.DEALING;
    this.scoreCalculator = new ScoreCalculator();
    this.turnResults = [];
    this.isPlayerTurn = true;
  }

  getState(): TurnState {
    return this.state;
  }

  getCurrentTurn(): number {
    return this.currentTurn;
  }

  getTotalTurns(): number {
    return this.totalTurns;
  }

  isGameOver(): boolean {
    return this.state === TurnState.GAME_OVER;
  }

  isPlayerTurnNow(): boolean {
    return this.isPlayerTurn;
  }

  startTurn(): void {
    this.state = TurnState.DEALING;
    this.turnStartTime = Date.now();

    // Simulate dealing phase
    setTimeout(() => {
      this.state = TurnState.SELECTING;
      this.startTurnTimer();
    }, 100);
  }

  private startTurnTimer(): void {
    this.turnTimer = setTimeout(() => {
      this.handleTurnTimeout();
    }, this.timePerTurn);
  }

  private handleTurnTimeout(): void {
    if (this.state === TurnState.SELECTING) {
      this.state = TurnState.SCORING;
      // Time's up, calculate with current selection
      const timeSpent = this.timePerTurn;
      const result = this.calculateTurnScore([], false, timeSpent);
      this.turnResults.push(result);
      this.nextTurn();
    }
  }

  stopTurnTimer(): void {
    if (this.turnTimer) {
      clearTimeout(this.turnTimer);
      this.turnTimer = null;
    }
  }

  selectCard(card: Card, hand: CardHand): void {
    if (this.state !== TurnState.SELECTING) {
      throw new Error(`Cannot select card in state: ${this.state}`);
    }
    hand.addCard(card);
  }

  deselectCard(card: Card, hand: CardHand): void {
    if (this.state !== TurnState.SELECTING) {
      throw new Error(`Cannot deselect card in state: ${this.state}`);
    }
    hand.removeCard(card.id);
  }

  confirmSelection(
    selectedCards: Card[],
    validationResult: ValidationResult,
    hand: CardHand
  ): TurnResult {
    if (this.state !== TurnState.SELECTING) {
      throw new Error(`Cannot confirm selection in state: ${this.state}`);
    }

    this.stopTurnTimer();
    this.state = TurnState.VALIDATING;

    const timeSpent = Date.now() - this.turnStartTime;
    const timeLeft = Math.max(0, this.timePerTurn - timeSpent);

    const result = this.scoreTurn(
      this.currentTurn,
      selectedCards,
      validationResult,
      timeLeft
    );

    // Remove played cards from hand
    for (const card of selectedCards) {
      hand.removeCard(card.id);
    }

    this.state = TurnState.SCORING;
    this.turnResults.push(result);

    return result;
  }

  private scoreTurn(
    turnNumber: number,
    cardsPlayed: Card[],
    validationResult: ValidationResult,
    timeLeft: number
  ): TurnResult {
    const timeSpent = Date.now() - this.turnStartTime;

    // Calculate score based on validation result
    const isValid = validationResult.valid;
    const correctCombos = isValid ? 1 : 0;
    const correctDetections = isValid ? 1 : 0;

    const baseScore = this.scoreCalculator.calculateTurnScore(
      correctCombos,
      correctDetections,
      timeLeft
    );

    const timeBonus = this.scoreCalculator.calculateTimeBonus(timeLeft, this.timePerTurn);
    const mutualExclusionBonus = this.scoreCalculator.calculateMutualExclusionBonus(correctDetections);
    const totalScore = baseScore + timeBonus + mutualExclusionBonus;

    return {
      turnNumber,
      cardsPlayed,
      validationResult,
      scoreEarned: baseScore,
      timeBonus,
      mutualExclusionBonus,
      totalScore,
      timeSpent
    };
  }

  private calculateTurnScore(
    _cards: Card[],
    _isValid: boolean,
    timeSpent: number
  ): TurnResult {
    const timeLeft = Math.max(0, this.timePerTurn - timeSpent);
    const baseScore = 0;
    const timeBonus = this.scoreCalculator.calculateTimeBonus(timeLeft, this.timePerTurn);

    return {
      turnNumber: this.currentTurn,
      cardsPlayed: [],
      validationResult: { valid: true, violations: [], warnings: [], applicableRules: [], timestamp: new Date() },
      scoreEarned: baseScore,
      timeBonus,
      mutualExclusionBonus: 0,
      totalScore: baseScore + timeBonus,
      timeSpent
    };
  }

  nextTurn(): void {
    this.stopTurnTimer();

    if (this.currentTurn >= this.totalTurns) {
      this.state = TurnState.GAME_OVER;
      return;
    }

    this.currentTurn++;
    this.state = TurnState.DEALING;

    // Toggle turn between player and AI
    this.isPlayerTurn = !this.isPlayerTurn;

    setTimeout(() => {
      this.startTurn();
    }, 100);
  }

  getTurnResults(): TurnResult[] {
    return [...this.turnResults];
  }

  getTotalScore(): number {
    return this.turnResults.reduce((sum, r) => sum + r.totalScore, 0);
  }

  getGameResult(playerScore: number, aiScore: number): GameResult {
    let winner: 'player' | 'ai' | 'tie';
    if (playerScore > aiScore) {
      winner = 'player';
    } else if (aiScore > playerScore) {
      winner = 'ai';
    } else {
      winner = 'tie';
    }

    return {
      playerScore,
      aiScore,
      totalTurns: this.totalTurns,
      turnResults: this.turnResults,
      winner,
      finalTimeBonus: 0
    };
  }

  reset(): void {
    this.currentTurn = 1;
    this.state = TurnState.DEALING;
    this.turnResults = [];
    this.isPlayerTurn = true;
    this.stopTurnTimer();
  }
}