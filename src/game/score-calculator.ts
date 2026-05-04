export class ScoreCalculator {
  private readonly BASE_SCORE = 10;
  private readonly TIME_BONUS_MAX = 5;
  private readonly MUTUAL_EXCLUSION_BONUS = 5;

  calculateTurnScore(
    correctCombos: number,
    mutualExclusions: number,
    _timeLeft: number
  ): number {
    return correctCombos * this.BASE_SCORE + mutualExclusions * this.MUTUAL_EXCLUSION_BONUS;
  }

  calculateTimeBonus(timeLeft: number, totalTime: number): number {
    if (timeLeft <= 0) return 0;

    const ratio = timeLeft / totalTime;
    if (ratio >= 0.8) return this.TIME_BONUS_MAX;
    if (ratio >= 0.5) return Math.floor(this.TIME_BONUS_MAX / 2);
    if (ratio >= 0.25) return 1;
    return 0;
  }

  calculateMutualExclusionBonus(correctDetections: number): number {
    return correctDetections * this.MUTUAL_EXCLUSION_BONUS;
  }

  calculateGameBonus(completedTurns: number, totalTurns: number, timeBonus: number): number {
    if (completedTurns < totalTurns) return 0;

    const completionRatio = completedTurns / totalTurns;
    return Math.floor(completionRatio * timeBonus);
  }
}