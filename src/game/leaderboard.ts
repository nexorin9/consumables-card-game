import fs from 'fs';
import path from 'path';

// Resolve data directory relative to project root (not bundled dir)
function getDataPath(fileName: string): string {
  const projectRoot = process.cwd();
  return path.join(projectRoot, 'data', fileName);
}

export interface LeaderboardEntry {
  rank: number;
  playerName: string;
  score: number;
  date: string;
  difficulty: string;
  levelsCompleted: number;
}

export class Leaderboard {
  private filePath: string;
  private entries: LeaderboardEntry[] = [];

  constructor(filePath?: string) {
    this.filePath = filePath || getDataPath('leaderboard.json');
    this.load();
  }

  private load(): void {
    try {
      if (fs.existsSync(this.filePath)) {
        const data = fs.readFileSync(this.filePath, 'utf-8');
        this.entries = JSON.parse(data);
      } else {
        this.entries = [];
      }
    } catch (error) {
      console.warn('Failed to load leaderboard, starting fresh:', error);
      this.entries = [];
    }
  }

  private save(): void {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.filePath, JSON.stringify(this.entries, null, 2), 'utf-8');
    } catch (error) {
      console.error('Failed to save leaderboard:', error);
    }
  }

  addEntry(entry: Omit<LeaderboardEntry, 'rank'>): LeaderboardEntry {
    const newEntry: LeaderboardEntry = {
      ...entry,
      rank: 0 // to be calculated
    };

    this.entries.push(newEntry);
    this.sort();
    this.updateRanks();

    // keep only top 10
    if (this.entries.length > 10) {
      this.entries = this.entries.slice(0, 10);
    }

    this.save();
    return newEntry;
  }

  private sort(): void {
    this.entries.sort((a, b) => b.score - a.score);
  }

  private updateRanks(): void {
    this.entries.forEach((entry, index) => {
      entry.rank = index + 1;
    });
  }

  getTopN(n: number = 10): LeaderboardEntry[] {
    return this.entries.slice(0, n);
  }

  getPlayerRank(playerName: string): number | null {
    const entry = this.entries.find(e => e.playerName === playerName);
    return entry ? entry.rank : null;
  }

  isHighScore(score: number): boolean {
    if (this.entries.length < 10) return true;
    return score > this.entries[this.entries.length - 1].score;
  }

  clear(): void {
    this.entries = [];
    this.save();
  }
}