/**
 * ASCII 卡牌渲染器
 * 渲染单张卡牌、玩家手牌区域、患者上下文面板、得分板
 */

import chalk from 'chalk';
import { Card, CardRarity, getRaritySymbol, RARITY_COLORS } from '../game/card.js';
import { PatientContext } from '../types/patient.js';
import { Player, PlayerState } from '../game/player.js';

const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const DIM = '\x1b[2m';

// Unicode box drawing characters
const BOX_TOP_LEFT = '┌';
const BOX_TOP_RIGHT = '┐';
const BOX_BOTTOM_LEFT = '└';
const BOX_BOTTOM_RIGHT = '┘';
const BOX_HORIZONTAL = '─';
const BOX_VERTICAL = '│';

/**
 * 稀有度对应的颜色
 */
const RARITY_CHALK: Record<CardRarity, (text: string) => string> = {
  [CardRarity.COMMON]: (text) => chalk.white(text),
  [CardRarity.RARE]: (text) => chalk.blue(text),
  [CardRarity.EPIC]: (text) => chalk.magenta(text),
  [CardRarity.LEGENDARY]: (text) => chalk.yellow(text)
};

/**
 * 卡牌渲染器类
 */
export class CardRenderer {
  private cardWidth: number;

  constructor(cardWidth: number = 30) {
    this.cardWidth = cardWidth;
  }

  /**
   * 渲染单张卡牌 ASCII 框
   */
  renderCard(card: Card, selected: boolean = false): string {
    const lines: string[] = [];
    const rarityColor = RARITY_CHALK[card.rarity];
    const raritySymbol = getRaritySymbol(card.rarity);

    // Top border
    const topLeft = selected ? '◈' : BOX_TOP_LEFT;
    const topRight = selected ? '◈' : BOX_TOP_RIGHT;
    lines.push(rarityColor(`${topLeft}${BOX_HORIZONTAL.repeat(this.cardWidth - 2)}${topRight}`));

    // Header with name and rarity
    const nameLine = ` ${raritySymbol} ${card.name.substring(0, this.cardWidth - 8)} `;
    lines.push(rarityColor(`${BOX_VERTICAL}${nameLine.padEnd(this.cardWidth - 1)}${BOX_VERTICAL}`));

    // Separator
    lines.push(rarityColor(`${BOX_VERTICAL}${BOX_HORIZONTAL.repeat(this.cardWidth - 2)}${BOX_VERTICAL}`));

    // Category and price
    const categoryLine = ` ${card.insuranceCategory} | ¥${card.unitPrice} `;
    lines.push(rarityColor(`${BOX_VERTICAL}${categoryLine.padEnd(this.cardWidth - 1)}${BOX_VERTICAL}`));

    // Description (wrapped)
    const descLines = this.wrapText(card.description, this.cardWidth - 4);
    for (const descLine of descLines) {
      lines.push(rarityColor(`${BOX_VERTICAL} ${descLine.padEnd(this.cardWidth - 2)} ${BOX_VERTICAL}`));
    }

    // Effect if exists
    if (card.effect) {
      const effectLines = this.wrapText(`⚡ ${card.effect}`, this.cardWidth - 4);
      for (const effectLine of effectLines) {
        lines.push(chalk.cyan(`${BOX_VERTICAL} ${effectLine.padEnd(this.cardWidth - 2)} ${BOX_VERTICAL}`));
      }
    }

    // Card ID at bottom
    lines.push(rarityColor(`${BOX_VERTICAL}${BOX_HORIZONTAL.repeat(this.cardWidth - 2)}${BOX_VERTICAL}`));
    const idLine = ` #${card.id.substring(0, 20)} `;
    lines.push(rarityColor(`${BOX_BOTTOM_LEFT}${BOX_HORIZONTAL.repeat(this.cardWidth - 2)}${BOX_BOTTOM_RIGHT}`));

    return lines.join('\n');
  }

  /**
   * 渲染玩家手牌行
   */
  renderHand(hand: Card[], selectedIndices: number[] = []): string {
    if (hand.length === 0) {
      return chalk.dim('  (空手牌)');
    }

    const cardStrs: string[][] = [];
    for (let i = 0; i < hand.length; i++) {
      const card = hand[i];
      const isSelected = selectedIndices.includes(i);
      const cardLines = this.renderCard(card, isSelected).split('\n');
      cardStrs.push(cardLines);
    }

    // Transpose: combine all cards' lines side by side
    if (cardStrs.length === 0) return '';

    const numLines = cardStrs[0].length;
    const result: string[] = [];

    for (let lineIdx = 0; lineIdx < numLines; lineIdx++) {
      const lineParts = cardStrs.map(cardLines => cardLines[lineIdx] || '');
      result.push(lineParts.join('  '));
    }

    // Add index markers below
    const indexLine = hand.map((_, i) => {
      const marker = `[${i + 1}]`;
      return selectedIndices.includes(i) ? chalk.green(marker) : chalk.dim(marker);
    }).join('   ');

    return result.join('\n') + '\n' + chalk.dim(indexLine);
  }

  /**
   * 渲染患者上下文面板
   */
  renderPatientContext(ctx: PatientContext): string {
    const lines: string[] = [];
    const width = 50;

    // Header
    lines.push(chalk.bold.cyan('┌─ 患者信息 ─────────────────────────────┐'));

    // Patient ID and basic info
    const basicInfo = ` 患者ID: ${ctx.patientId.padEnd(15)} 性别: ${ctx.gender} `;
    lines.push(chalk.cyan(`${BOX_VERTICAL}${basicInfo.padEnd(width - 1)}${BOX_VERTICAL}`));

    // Diagnosis
    const diagnosis = ` 诊断: ${ctx.diagnosisName.substring(0, 30)} `;
    lines.push(chalk.cyan(`${BOX_VERTICAL}${diagnosis.padEnd(width - 1)}${BOX_VERTICAL}`));
    lines.push(chalk.cyan(`${BOX_VERTICAL}${'─'.repeat(width - 2)}${BOX_VERTICAL}`));

    // Surgery if exists
    if (ctx.surgeryType) {
      const surgery = ` 手术: ${ctx.surgeryType} `;
      lines.push(chalk.cyan(`${BOX_VERTICAL}${surgery.padEnd(width - 1)}${BOX_VERTICAL}`));
    }

    // Department and age
    const deptAge = ` 科室: ${ctx.department.padEnd(20)} 年龄: ${ctx.age}岁 `;
    lines.push(chalk.cyan(`${BOX_VERTICAL}${deptAge.padEnd(width - 1)}${BOX_VERTICAL}`));

    // Insurance type
    const insurance = ` 医保: ${ctx.insuranceType} `;
    lines.push(chalk.cyan(`${BOX_VERTICAL}${insurance.padEnd(width - 1)}${BOX_VERTICAL}`));

    // Special note if exists
    if (ctx.specialNote) {
      lines.push(chalk.cyan(`${BOX_VERTICAL}${'─'.repeat(width - 2)}${BOX_VERTICAL}`));
      const note = ` 备注: ${ctx.specialNote.substring(0, 35)} `;
      lines.push(chalk.yellow(`${BOX_VERTICAL}${note.padEnd(width - 1)}${BOX_VERTICAL}`));
    }

    lines.push(chalk.bold.cyan('└────────────────────────────────────────┘'));

    return lines.join('\n');
  }

  /**
   * 渲染得分板
   */
  renderScoreBoard(player: Player, ai: Player): string {
    const lines: string[] = [];
    const width = 60;

    lines.push(chalk.bold.yellow('┌─ 得分板 ───────────────────────────────────────┐'));

    const playerScore = player.getScore().toString().padStart(6);
    const aiScore = ai.getScore().toString().padStart(6);

    const playerName = player.isAI ? 'AI对手' : '玩家';
    const playerScoreLine = ` ${playerName}: ${playerScore} 分 `;
    const aiScoreLine = ` AI对手: ${aiScore} 分 `;

    lines.push(chalk.green(`${BOX_VERTICAL}${playerScoreLine.padEnd(width - 1)}${BOX_VERTICAL}`));
    lines.push(chalk.red(`${BOX_VERTICAL}${aiScoreLine.padEnd(width - 1)}${BOX_VERTICAL}`));

    // History summary
    const playerCorrect = player.getCorrectPlayCount();
    const aiCorrect = ai.getCorrectPlayCount();
    const historyLine = ` 正确出牌: 玩家 ${playerCorrect} | AI ${aiCorrect} `;
    lines.push(chalk.dim(`${BOX_VERTICAL}${historyLine.padEnd(width - 1)}${BOX_VERTICAL}`));

    lines.push(chalk.bold.yellow('└──────────────────────────────────────────────────────┘'));

    return lines.join('\n');
  }

  /**
   * 渲染游戏状态条
   */
  renderGameStatus(turn: number, totalTurns: number, timeLeft: number, state: string): string {
    const turnInfo = ` 回合: ${turn}/${totalTurns} `;
    const timeInfo = ` 剩余时间: ${Math.ceil(timeLeft / 1000)}秒 `;
    const stateInfo = ` 状态: ${state} `;

    const width = 70;
    const statusLine = turnInfo + timeInfo + stateInfo;

    return chalk.bold.blue(`┌─ 游戏状态 ${'─'.repeat(Math.max(0, width - 12))}┐\n`) +
      chalk.blue(`${BOX_VERTICAL}${statusLine.padEnd(width - 1)}${BOX_VERTICAL}\n`) +
      chalk.bold.blue(`└${'─'.repeat(width)}┘`);
  }

  /**
   * 渲染分隔线
   */
  renderDivider(): string {
    return chalk.dim('─'.repeat(70));
  }

  /**
   * 渲染标题
   */
  renderTitle(title: string): string {
    const width = 60;
    const padding = Math.max(0, Math.floor((width - title.length) / 2));
    return chalk.bold.cyan('┌' + '─'.repeat(width) + '┐\n') +
      chalk.bold.cyan(`${BOX_VERTICAL}${' '.repeat(padding)}${title}${' '.repeat(width - padding - title.length)}${BOX_VERTICAL}\n`) +
      chalk.bold.cyan('└' + '─'.repeat(width) + '┘');
  }

  /**
   * 包裹文本（自动换行）
   */
  private wrapText(text: string, maxWidth: number): string[] {
    const lines: string[] = [];
    const words = text.split(' ');
    let currentLine = '';

    for (const word of words) {
      if ((currentLine + ' ' + word).length > maxWidth) {
        if (currentLine.length > 0) {
          lines.push(currentLine);
        }
        currentLine = word;
      } else {
        currentLine = currentLine.length > 0 ? currentLine + ' ' + word : word;
      }
    }

    if (currentLine.length > 0) {
      lines.push(currentLine);
    }

    return lines.length > 0 ? lines : [''];
  }
}

/**
 * 创建卡牌渲染器实例
 */
export function createCardRenderer(): CardRenderer {
  return new CardRenderer();
}